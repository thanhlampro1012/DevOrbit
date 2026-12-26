// DevOrbit · tests/jobs.test.js · Pha 2: job đồng bộ bền vững trong SQLite
// - Restart server (start → close → start trên cùng file DB): job queued/running/retrying được nhận lại, không bỏ rơi.
// - Hủy job (API + engine), chống chạy đồng thời trên một repo kể cả giữa 2 tiến trình (server + CLI).
// - truncated/missingPermissions đi vào sync_run, repository, Quality (gate + "Chưa có dữ liệu (thiếu quyền …)").
// - CLI: npm run ops -- sync [--repo].
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../apps/api/server.js';
import { openStore } from '../apps/api/store.js';
import { createSyncEngine } from '../apps/api/sync.js';
import { createMockGitHubAdapter } from '../packages/domain/adapters.js';

const O = 'owner-local';
const tmp = () => mkdtempSync(join(tmpdir(), 'devorbit-jobs-'));
const ok = (over = {}) => ({
  repo: { name: 'meal-happy', lastSync: new Date().toISOString() },
  items: [{ id: 'gh-j-1', title: 'Việc', state: 'todo', weight: 1 }],
  checks: [{ sha: 'd'.repeat(40), name: 'ci', status: 'success', concludedAt: new Date().toISOString() }],
  commits: [{ sha: 'd'.repeat(40), msg: 'Commit', author: 'x', ts: new Date().toISOString() }],
  pulls: [], releases: [], alerts: [], missingPermissions: [], incompleteReason: null, truncated: false, truncatedParts: [],
  cursor: 'c', stale: false, ...over
});
// Adapter treo tới khi bị hủy (mô phỏng server tắt giữa lúc đang gọi GitHub).
const hanging = () => ({ name: 'hang', repos: () => [], syncRepo: (id, o, { signal } = {}) => new Promise((_, rej) => signal?.addEventListener('abort', () => rej(Object.assign(new Error('Đã hủy'), { name: 'AbortError' })))) });
const scripted = steps => { const calls = []; return { calls, name: 'script', repos: () => [], async syncRepo(id, o, ctx) { calls.push(ctx); const s = steps[Math.min(calls.length - 1, steps.length - 1)]; const v = typeof s === 'function' ? await s(ctx) : s; if (v instanceof Error) throw v; return v; } }; };
const until = async (fn, ms = 3000) => { const end = Date.now() + ms; for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error('quá thời gian chờ'); await new Promise(r => setTimeout(r, 10)); } };
const readJob = (dbFile, id) => { const d = new DatabaseSync(dbFile); try { return d.prepare('SELECT * FROM sync_run WHERE id = ?').get(id); } finally { d.close(); } };

async function server(dbFile, adapter, seed) {
  const { server: srv, close } = await start({ env: { APP_MODE: 'test', PORT: '0', SYNC_RETRY_BASE_MS: '5' }, dbFile, seed, adapter });
  const base = 'http://127.0.0.1:' + srv.address().port;
  const api = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b && JSON.stringify(b) }); return { status: r.status, json: await r.json().catch(() => null) }; };
  const tok = (await api('POST', '/api/admin/auth/login', { token: 'devorbit-owner-token' })).json.token;
  return { api, tok, close };
}

describe('Pha 2 · job bền vững qua restart server', () => {
  test('server tắt giữa lúc job đang chạy => khởi động lại tự nhận job, chạy tiếp tới success (lần thử bị gián đoạn vẫn tính)', async () => {
    const dir = tmp(), dbFile = join(dir, 'r.db');
    try {
      const s1 = await server(dbFile, hanging(), true);
      const { jobId } = (await s1.api('POST', '/api/admin/repos/r-meal/sync', null, s1.tok)).json;
      await until(() => readJob(dbFile, jobId)?.state === 'running');
      await s1.close(); // "sập" khi job đang chạy
      assert.equal(readJob(dbFile, jobId).state, 'running', 'sau khi tắt, job vẫn nằm trong DB ở trạng thái dở dang');

      const s2 = await server(dbFile, createMockGitHubAdapter(), false);
      try {
        const j = await until(() => { const r = readJob(dbFile, jobId); return ['success', 'stale'].includes(r.state) && r; });
        assert.equal(j.attempt, 2, 'lần 1 bị gián đoạn + lần 2 sau restart');
        assert.equal(j.truncated, 0);
        const d = new DatabaseSync(dbFile);
        try { assert.ok(d.prepare("SELECT 1 FROM audit_event WHERE action = 'sync.resume' AND detail = ?").get(jobId), 'ghi audit resume'); }
        finally { d.close(); }
        // Job đã xong được trả qua API, có trường Pha 2.
        const viaApi = (await s2.api('GET', '/api/admin/jobs/' + jobId, null, s2.tok)).json;
        assert.ok('next_run_at' in viaApi && 'missingPermissions' in viaApi && typeof viaApi.truncated === 'boolean');
      } finally { await s2.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('job queued và retrying (chờ tới next_run_at) đều được nhận lại; retrying đợi đúng hẹn', async () => {
    const dir = tmp(), dbFile = join(dir, 'q.db');
    try {
      const st = openStore(dbFile, { seed: true });
      const now = Date.now(), iso = t => new Date(t).toISOString();
      st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,next_run_at,runner,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(O, 'job-q', 'r-meal', 'queued', 0, iso(now), null, iso(now), iso(now), iso(now));
      st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,next_run_at,runner,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(O, 'job-r', 'r-pet', 'retrying', 1, iso(now + 300), '999999:chet', iso(now), iso(now), iso(now));
      st.db.close();
      const st2 = openStore(dbFile, { seed: false });
      const ad = scripted([ok()]);
      const e = createSyncEngine(st2, ad, { isAlive: () => false });
      try {
        assert.equal(e.resume(), 2);
        await until(() => !['queued', 'running', 'retrying'].includes(e.getJob(O, 'job-q').state));
        assert.equal(e.getJob(O, 'job-q').state, 'success');
        const early = e.getJob(O, 'job-r');
        assert.equal(early.state, 'queued', 'retrying: chưa tới next_run_at thì chưa chạy');
        await until(() => e.getJob(O, 'job-r').state === 'success');
        assert.equal(e.getJob(O, 'job-r').attempt, 2, 'giữ số lần thử cũ, cộng tiếp');
      } finally { e.stop(); st2.db.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('đang chạy mà đã hết lượt thử => failed khi resume; job của tiến trình khác CÒN SỐNG thì không giành', async () => {
    const st = openStore(':memory:', { seed: true });
    const t = new Date().toISOString();
    st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,runner,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").run(O, 'job-het', 'r-meal', 'running', 4, '1:chet', t, t, t);
    st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,runner,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").run(O, 'job-song', 'r-pet', 'running', 1, '2:song', t, t, t);
    const e = createSyncEngine(st, scripted([ok()]), { retries: 3, isAlive: r => r === '2:song' });
    try {
      assert.equal(e.resume(), 0);
      assert.equal(e.getJob(O, 'job-het').state, 'failed');
      assert.match(e.getJob(O, 'job-het').error, /hết lượt thử/);
      assert.equal(e.getJob(O, 'job-song').state, 'running');
    } finally { e.stop(); }
  });
  test('repo đã ngắt trong lúc server tắt => job dở được đóng (cancelled), không đọc tiếp', async () => {
    const st = openStore(':memory:', { seed: true });
    const t = new Date().toISOString();
    st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)").run(O, 'job-ngat', 'r-meal', 'queued', 0, t, t, t);
    st.db.prepare("UPDATE repository SET disconnected = 1 WHERE id = 'r-meal'").run();
    const ad = scripted([ok()]);
    const e = createSyncEngine(st, ad, { isAlive: () => false });
    try {
      e.resume();
      assert.equal(e.getJob(O, 'job-ngat').state, 'cancelled');
      await new Promise(r => setTimeout(r, 30));
      assert.equal(ad.calls.length, 0);
    } finally { e.stop(); }
  });
});

describe('Pha 2 · hủy job, không chạy chồng', () => {
  test('hủy khi đang chạy: ngắt request (signal), bỏ kết quả về sau, trạng thái cancelled; hủy lần 2 => 409', async () => {
    const st = openStore(':memory:', { seed: true });
    let release; const gate = new Promise(r => { release = r; });
    const ad = scripted([async ctx => { await Promise.race([gate, new Promise(r => ctx.signal.addEventListener('abort', r))]); return ok({ items: [{ id: 'gh-khong-ghi', title: 'Không được ghi', state: 'todo', weight: 1 }] }); }]);
    const e = createSyncEngine(st, ad);
    try {
      const { jobId } = e.startSync(O, 'r-meal');
      await until(() => e.getJob(O, jobId).state === 'running' && ad.calls.length === 1);
      const c = e.cancel(O, jobId, 'owner-local');
      assert.equal(c.state, 'cancelled');
      assert.equal(ad.calls[0].signal.aborted, true, 'request đang chạy bị ngắt');
      release();
      await new Promise(r => setTimeout(r, 30));
      assert.equal(e.getJob(O, jobId).state, 'cancelled', 'kết quả về muộn không ghi đè');
      assert.equal(st.db.prepare("SELECT COUNT(*) n FROM work_item WHERE id = 'gh-khong-ghi'").get().n, 0);
      assert.throws(() => e.cancel(O, jobId), e2 => e2.status === 409);
      assert.notEqual(e.startSync(O, 'r-meal').jobId, jobId, 'đã hủy => chạy mới được');
    } finally { e.stop(); }
  });
  test('hủy khi đang chờ thử lại (retrying): không gọi adapter lần nữa', async () => {
    const st = openStore(':memory:', { seed: true });
    const ad = scripted([Object.assign(new Error('502'), { status: 502 }), ok()]);
    const e = createSyncEngine(st, ad, { retryBaseMs: 60_000 });
    try {
      const { jobId } = e.startSync(O, 'r-meal');
      await until(() => e.getJob(O, jobId).state === 'retrying');
      assert.ok(e.getJob(O, jobId).next_run_at > new Date().toISOString(), 'có next_run_at');
      e.cancel(O, jobId);
      await new Promise(r => setTimeout(r, 30));
      assert.equal(ad.calls.length, 1);
      assert.equal(e.getJob(O, jobId).state, 'cancelled');
    } finally { e.stop(); }
  });
  test('hai tiến trình (server + CLI) cùng DB: repo đang có job thì tiến trình kia gộp vào, không chạy chồng', async () => {
    const dir = tmp(), dbFile = join(dir, 'c.db');
    try {
      const a = openStore(dbFile, { seed: true }), b = openStore(dbFile, { seed: false });
      const ea = createSyncEngine(a, hanging()), eb = createSyncEngine(b, scripted([ok()]));
      try {
        const ja = ea.startSync(O, 'r-meal');
        const jb = eb.startSync(O, 'r-meal');
        assert.equal(jb.jobId, ja.jobId);
        assert.equal(jb.duplicate, true);
      } finally { ea.stop(); eb.stop(); a.db.close(); b.db.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('job treo của tiến trình đã chết, quá lease => đóng là failed, cho chạy mới', async () => {
    const st = openStore(':memory:', { seed: true });
    const old = new Date(Date.now() - 3_600_000).toISOString();
    st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,runner,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").run(O, 'job-treo', 'r-meal', 'running', 1, '1:chet', old, old, old);
    const e = createSyncEngine(st, scripted([ok()]), { isAlive: () => false });
    try {
      const out = e.startSync(O, 'r-meal');
      assert.notEqual(out.jobId, 'job-treo');
      assert.equal(e.getJob(O, 'job-treo').state, 'failed');
    } finally { e.stop(); }
  });
  test('repo đã ngắt kết nối => đồng bộ bị từ chối 409 (trước đây kiểm nhầm cột nên vẫn chạy)', () => {
    const st = openStore(':memory:', { seed: true });
    st.db.prepare("UPDATE repository SET disconnected = 1 WHERE id = 'r-meal'").run();
    const e = createSyncEngine(st, scripted([ok()]));
    try { assert.throws(() => e.startSync(O, 'r-meal'), x => x.status === 409); } finally { e.stop(); }
  });
  test('API: GET /jobs liệt kê của chủ; POST /jobs/:id/cancel; job đã xong => 409; job lạ => 404', async () => {
    const dir = tmp(), dbFile = join(dir, 'a.db');
    try {
      const s = await server(dbFile, hanging(), true);
      try {
        const { jobId } = (await s.api('POST', '/api/admin/repos/r-meal/sync', null, s.tok)).json;
        const list = (await s.api('GET', '/api/admin/jobs', null, s.tok)).json;
        assert.ok(list.some(j => j.id === jobId));
        assert.equal((await s.api('POST', `/api/admin/jobs/${jobId}/cancel`, null, s.tok)).json.state, 'cancelled');
        assert.equal((await s.api('POST', `/api/admin/jobs/${jobId}/cancel`, null, s.tok)).status, 409);
        assert.equal((await s.api('POST', '/api/admin/jobs/job-khong-co/cancel', null, s.tok)).status, 404);
        assert.equal((await s.api('POST', `/api/admin/jobs/${jobId}/cancel`)).status, 401, 'không phiên => 401');
      } finally { await s.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('Pha 2 · dữ liệu Quality thật + minh bạch dữ liệu thiếu', () => {
  test('đồng bộ đủ: commit, PR, release/asset, alert vào DB; Quality hiển thị; asset có digest không chặn gate', async () => {
    const dir = tmp(), dbFile = join(dir, 'ql.db');
    try {
      const s = await server(dbFile, createMockGitHubAdapter(), true);
      try {
        for (let i = 0; i < 2; i++) { // lần 2: mock hết "stale"
          const { jobId } = (await s.api('POST', '/api/admin/repos/r-meal/sync', null, s.tok)).json;
          await until(() => !['queued', 'running', 'retrying'].includes(readJob(dbFile, jobId).state));
        }
        const q = (await s.api('GET', '/api/admin/projects/p-happy/quality', null, s.tok)).json;
        assert.ok(q.timeline.length >= 3 && q.pulls.length >= 1 && q.releases.length >= 1 && q.alerts.length >= 1);
        assert.equal(q.releases[0].unverified, 0, 'asset có SHA-256 => digest');
        for (const k of ['checks', 'commits', 'pulls', 'releases', 'alerts']) assert.equal(q.coverage[k].state, 'ok', k);
        assert.equal(q.ciOnSha, q.timeline[0].sha);
        assert.ok(!q.gate.reasons.some(r => /Thiếu quyền|bị cắt|bản tải/.test(r)), q.gate.reasons.join('; '));
      } finally { await s.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('thiếu quyền: Quality báo "Chưa có dữ liệu (thiếu quyền …)", gate CHƯA ĐẠT, không hiện "không có cảnh báo"', async () => {
    const dir = tmp(), dbFile = join(dir, 'qm.db');
    try {
      const s = await server(dbFile, createMockGitHubAdapter(), true);
      try {
        const { jobId } = (await s.api('POST', '/api/admin/repos/r-pet/sync', null, s.tok)).json;
        const j = await until(() => { const r = readJob(dbFile, jobId); return !['queued', 'running', 'retrying'].includes(r.state) && r; });
        assert.deepEqual(JSON.parse(j.missing_permissions), ['checks', 'dependabot_alerts']);
        assert.match(j.incomplete_reason, /thiếu quyền Checks, Dependabot alerts/);
        const q = (await s.api('GET', '/api/admin/projects/p-pet/quality', null, s.tok)).json;
        assert.equal(q.coverage.alerts.state, 'missing');
        assert.match(q.coverage.alerts.text, /^Chưa có dữ liệu \(thiếu quyền Dependabot alerts/);
        assert.match(q.coverage.checks.text, /thiếu quyền Checks/);
        assert.equal(q.coverage.commits.state, 'ok');
        assert.equal(q.gate.ok, false);
        assert.ok(q.gate.reasons.some(r => /Thiếu quyền: Checks, Dependabot alerts/.test(r)), q.gate.reasons.join('; '));
        const repos = (await s.api('GET', '/api/admin/repos', null, s.tok)).json;
        assert.deepEqual(repos.find(r => r.id === 'r-pet').missingPermissions, ['checks', 'dependabot_alerts']);
        // Dự án chưa đồng bộ: "chưa đồng bộ", không phải "không có".
        const q2 = (await s.api('GET', '/api/admin/projects/p-happy/quality', null, s.tok)).json;
        assert.equal(q2.coverage.alerts.state, 'never');
      } finally { await s.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('2 repo với 2 HEAD khác nhau (1 pass mới hơn, 1 fail cũ hơn): Quality vẫn bắt đúng CI failure', async () => {
    const dir = tmp(), dbFile = join(dir, 'q-multi.db');
    try {
      const st = openStore(dbFile, { seed: true });
      try {
        const now = '2026-12-26T00:00:00Z';
        st.db.prepare("INSERT OR IGNORE INTO project_repo(owner_id,project_id,repo_id) VALUES ('owner-local','p-happy','r-pet')").run();
        st.db.prepare("UPDATE repository SET last_sync = ?, missing_permissions = '[]', disconnected = 0 WHERE id IN ('r-meal','r-pet')").run(now);
        st.db.prepare("INSERT INTO commit_log(owner_id,repo_id,sha,msg,author,ts) VALUES ('owner-local','r-meal','aaaa1111','feat A','dev','2026-12-26T10:00:00Z')").run();
        st.db.prepare("INSERT INTO commit_log(owner_id,repo_id,sha,msg,author,ts) VALUES ('owner-local','r-pet','bbbb2222','fix B','dev','2026-12-26T09:00:00Z')").run();
        st.db.prepare("INSERT INTO check_run(owner_id,repo_id,id,sha,name,status,concluded_at) VALUES ('owner-local','r-meal','cr-a','aaaa1111','ci-a','success',?)").run(now);
        st.db.prepare("INSERT INTO check_run(owner_id,repo_id,id,sha,name,status,concluded_at) VALUES ('owner-local','r-pet','cr-b','bbbb2222','ci-b','failure',?)").run(now);
      } finally { st.db.close(); }
      const s = await server(dbFile, createMockGitHubAdapter(), false);
      try {
        const q = (await s.api('GET', '/api/admin/projects/p-happy/quality', null, s.tok)).json;
        assert.equal(q.repoHeads.length, 2);
        assert.equal(q.repoHeads.find(h => h.repoId === 'r-meal').status, 'success');
        assert.equal(q.repoHeads.find(h => h.repoId === 'r-pet').status, 'failure');
        assert.equal(q.gate.ok, false);
        assert.equal(q.gate.state, 'blocked');
        assert.ok(q.gate.blockers.some(r => /CI failure/.test(r)), q.gate.blockers.join('; '));
        const repos = (await s.api('GET', '/api/admin/repos', null, s.tok)).json;
        assert.deepEqual(repos.find(r => r.id === 'r-pet').linkedProjects, ['p-happy', 'p-pet']);
        // Overview KPI ciFailure khớp đúng số dự án có lỗi CI trên HEAD, không đếm nhầm lỗi cũ đã xanh.
        const ovFail = (await s.api('GET', '/api/admin/overview', null, s.tok)).json;
        const psFail = (await s.api('GET', '/api/admin/projects', null, s.tok)).json.projects;
        assert.equal(psFail.find(p => p.id === 'p-happy').ciFailure, 1);
        assert.equal(ovFail.counts.ciFailure, psFail.filter(p => p.ciFailure > 0).length);
      } finally { await s.close(); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('chạm trần trang: sync_run.truncated + repository.truncated, Quality cảnh báo, gate CHƯA ĐẠT, watermark không tiến', async () => {
    const st = openStore(':memory:', { seed: true });
    const e = createSyncEngine(st, createMockGitHubAdapter({ pageSize: 1, maxPages: 1 }));
    try {
      st.db.prepare("UPDATE repository SET sync_watermark = '2026-01-01T00:00:00.000Z' WHERE id = 'r-meal'").run();
      const { jobId } = e.startSync(O, 'r-meal');
      await until(() => !['queued', 'running', 'retrying'].includes(e.getJob(O, jobId).state));
      const j = e.getJob(O, jobId);
      assert.equal(j.truncated, true);
      assert.match(j.incomplete_reason, /GITHUB_MAX_PAGES/);
      const r = st.db.prepare("SELECT truncated, sync_watermark FROM repository WHERE id = 'r-meal'").get();
      assert.equal(r.truncated, 1);
      assert.equal(r.sync_watermark, '2026-01-01T00:00:00.000Z', 'dữ liệu chưa đủ => không tiến watermark');
    } finally { e.stop(); }
  });
  test('watermark: lần đủ dữ liệu => tiến watermark và lần sau gửi since; cảnh báo biến mất ở nguồn => fixed', async () => {
    const st = openStore(':memory:', { seed: true });
    const alert = { id: 'al-1', pkg: 'lodash', severity: 'high', message: 'x', url: null, state: 'open' };
    const ad = scripted([ok({ alerts: [alert] }), ok({ alerts: [] })]);
    const e = createSyncEngine(st, ad);
    try {
      for (let i = 0; i < 2; i++) { const { jobId } = e.startSync(O, 'r-meal'); await until(() => e.getJob(O, jobId).state === 'success'); }
      assert.equal(ad.calls[0].since, null);
      assert.ok(ad.calls[1].since, 'lần 2 có since = watermark lần 1');
      assert.equal(st.db.prepare("SELECT state FROM package_alert WHERE id = 'al-1'").get().state, 'fixed');
      // checks = null (thiếu quyền) => KHÔNG xóa check cũ.
      const before = st.db.prepare("SELECT COUNT(*) n FROM check_run WHERE repo_id = 'r-meal'").get().n;
      const e2 = createSyncEngine(st, scripted([ok({ checks: null, alerts: null, missingPermissions: ['checks', 'dependabot_alerts'] })]));
      const { jobId } = e2.startSync(O, 'r-meal'); await until(() => e2.getJob(O, jobId).state === 'success');
      assert.equal(st.db.prepare("SELECT COUNT(*) n FROM check_run WHERE repo_id = 'r-meal'").get().n, before);
      e2.stop();
    } finally { e.stop(); }
  });
  test('watermark: thiếu quyền checks/dependabot vẫn tiến (đọc lại toàn bộ mỗi lần); thiếu contents/pull_requests thì giữ nguyên', async () => {
    const st = openStore(':memory:', { seed: true });
    const wm = () => st.db.prepare("SELECT sync_watermark w FROM repository WHERE id = 'r-meal'").get().w;
    const run1 = async (res) => { const e = createSyncEngine(st, scripted([ok(res)])); try { const { jobId } = e.startSync(O, 'r-meal'); await until(() => e.getJob(O, jobId).state === 'success'); } finally { e.stop(); } };
    await run1({ checks: null, alerts: null, missingPermissions: ['checks', 'dependabot_alerts'] });
    const w1 = wm();
    assert.ok(w1, 'thiếu Dependabot/Checks không chặn watermark của commit/issue/PR');
    await run1({ commits: null, missingPermissions: ['contents', 'dependabot_alerts'] });
    assert.equal(wm(), w1, 'thiếu contents => commit chưa đọc => không tiến');
    await run1({ pulls: null, missingPermissions: ['pull_requests'] });
    assert.equal(wm(), w1, 'thiếu pull_requests => không tiến');
  });
});

describe('Pha 2 · CLI npm run ops -- sync', () => {
  const run = (args, env = {}) => spawnSync(process.execPath, ['apps/ops/cli.js', 'sync', ...args], { encoding: 'utf8', env: { ...process.env, GITHUB_TOKEN: '', GITHUB_APP_ID: '', APP_MODE: 'local', OWNER_UID: '', ...env } });
  test('đồng bộ mọi repo đang kết nối (mock khi chưa có credential, ghi rõ), exit 0; --repo chỉ một repo', () => {
    const dir = tmp(), dbFile = join(dir, 'cli.db');
    try {
      openStore(dbFile, { seed: true }).db.close();
      const r = run(['--db', dbFile]);
      assert.equal(r.status, 0, r.stderr);
      const out = JSON.parse(r.stdout);
      assert.match(out.adapter, /mock.*giả lập/);
      assert.deepEqual(out.results.map(x => x.repo).sort(), ['r-meal', 'r-pet']);
      assert.ok(out.results.every(x => ['success', 'stale'].includes(x.state)));
      assert.deepEqual(out.results.find(x => x.repo === 'r-pet').missingPermissions, ['checks', 'dependabot_alerts']);
      const one = JSON.parse(run(['--db', dbFile, '--repo', 'r-meal']).stdout);
      assert.deepEqual(one.results.map(x => x.repo), ['r-meal']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('repo không kết nối => exit 1 có lý do; prod không credential => từ chối (không dùng mock)', () => {
    const dir = tmp(), dbFile = join(dir, 'cli2.db');
    try {
      openStore(dbFile, { seed: true }).db.close();
      const bad = run(['--db', dbFile, '--repo', 'r-khong-co']);
      assert.equal(bad.status, 1);
      assert.match(bad.stderr, /Repo không kết nối/);
      const prod = run(['--db', dbFile], { APP_MODE: 'prod' });
      assert.equal(prod.status, 1);
      assert.match(prod.stderr, /Prod: thiếu GITHUB_TOKEN/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('CLI nhận lại job dở dang của tiến trình đã chết và chạy xong', () => {
    const dir = tmp(), dbFile = join(dir, 'cli3.db');
    try {
      const st = openStore(dbFile, { seed: true });
      const t = new Date().toISOString();
      st.db.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,runner,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").run(O, 'job-mo-coi', 'r-pet', 'running', 1, '999999:chet', t, t, t);
      st.db.close();
      const r = run(['--db', dbFile, '--repo', 'r-meal']);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(JSON.parse(r.stdout).resumed, 1);
      assert.ok(['success', 'stale'].includes(readJob(dbFile, 'job-mo-coi').state));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
