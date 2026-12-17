// DevOrbit · tests/webhook.test.js · Pha 2: webhook GitHub công khai POST /api/webhooks/github
// Chữ ký HMAC-SHA256 trên byte thô (đúng/sai/thiếu), thiếu secret => 503 (test lẫn prod), chống trùng/replay theo
// X-GitHub-Delivery (có cửa sổ thời gian), chỉ đồng bộ repo chủ đã chọn, không cần phiên chủ, không nằm dưới /api/admin.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../apps/api/server.js';
import { createMockGitHubAdapter } from '../packages/domain/adapters.js';

const SECRET = 'whsec-test-' + randomUUID();
const OWNER_TOKEN = 'devorbit-owner-token';
// Repo có id số như GitHub thật (webhook chỉ mang repository.id).
const REPOS = [
  { provider_repo_id: 'gh:4242', name: 'hook-repo', url: 'https://github.com/me/hook-repo', is_private: 1, default_branch: 'main' },
  { provider_repo_id: 'gh:4343', name: 'chua-chon', url: 'https://github.com/me/chua-chon', is_private: 1, default_branch: 'main' }
];
const sign = (body, secret = SECRET) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');

async function boot(env = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-wh-'));
  const dbFile = join(dir, 'w.db');
  const adapter = createMockGitHubAdapter({ repos: REPOS });
  const { server, close } = await start({ env: { APP_MODE: 'test', PORT: '0', GITHUB_WEBHOOK_SECRET: SECRET, ...env }, dbFile, seed: true, adapter });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = async (method, path, { body, token, headers = {} } = {}) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  const hook = (payload, { event = 'push', delivery = randomUUID(), sig, contentType = 'application/json', raw } = {}) => {
    const body = raw ?? (contentType.includes('form') ? 'payload=' + encodeURIComponent(JSON.stringify(payload)) : JSON.stringify(payload));
    const headers = { 'content-type': contentType, 'x-github-event': event, 'x-github-delivery': delivery };
    if (sig !== null) headers['x-hub-signature-256'] = sig ?? sign(body);
    return api('POST', '/api/webhooks/github', { body, headers });
  };
  const db = () => new DatabaseSync(dbFile);
  const jobsCount = () => { const d = db(); try { return d.prepare('SELECT COUNT(*) n FROM sync_run').get().n; } finally { d.close(); } };
  const waitIdle = async () => { for (let i = 0; i < 300; i++) { const d = db(); const n = d.prepare("SELECT COUNT(*) n FROM sync_run WHERE state IN ('queued','running','retrying')").get().n; d.close(); if (!n) return; await new Promise(r => setTimeout(r, 10)); } throw new Error('job treo'); };
  return { api, hook, db, jobsCount, waitIdle, close: async () => { await close(); rmSync(dir, { recursive: true, force: true }); } };
}

describe('Pha 2 · webhook GitHub: chữ ký và cấu hình', () => {
  let app, token;
  before(async () => {
    app = await boot();
    token = (await app.api('POST', '/api/admin/auth/login', { body: { token: OWNER_TOKEN } })).json.token;
    // Chủ chọn kết nối đúng 1 repo (gh:4242), gán vào dự án.
    assert.equal((await app.api('POST', '/api/admin/repos/import', { token, body: { only: ['gh:4242'] } })).status, 201);
    const repo = (await app.api('GET', '/api/admin/repos', { token })).json.find(r => r.provider_repo_id === 'gh:4242');
    assert.equal((await app.api('POST', '/api/admin/repos/assign', { token, body: { repoIds: [repo.id], projectId: 'p-happy' } })).status, 201);
  });
  after(async () => { await app.close(); });

  test('chữ ký đúng => 202, tạo job đồng bộ cho repo đã chọn; không cần phiên chủ', async () => {
    const before = app.jobsCount();
    const r = await app.hook({ repository: { id: 4242 } });
    assert.equal(r.status, 202, JSON.stringify(r.json));
    assert.match(r.json.jobId, /^job-/);
    assert.equal(app.jobsCount(), before + 1);
    await app.waitIdle();
    const d = app.db();
    try {
      const job = d.prepare('SELECT * FROM sync_run WHERE id = ?').get(r.json.jobId);
      assert.equal(job.actor, 'webhook');
      assert.ok(['success', 'stale'].includes(job.state), job.state); // mock báo stale ở lần gọi đầu
      assert.equal(job.request_id, 'gh:' + d.prepare('SELECT delivery_id FROM webhook_delivery WHERE result = ?').get('queued: ' + job.id).delivery_id);
    } finally { d.close(); }
  });
  test('chữ ký sai, thiếu, ký bằng secret khác, body bị sửa sau khi ký => 401, không tạo job', async () => {
    const before = app.jobsCount();
    const body = JSON.stringify({ repository: { id: 4242 } });
    for (const [label, opts] of [
      ['sai hex', { sig: 'sha256=' + '0'.repeat(64) }],
      ['thiếu header', { sig: null }],
      ['secret khác', { sig: sign(body, 'khac') }],
      ['sha1 kiểu cũ', { sig: 'sha1=' + createHmac('sha1', SECRET).update(body).digest('hex') }],
      ['body sửa', { raw: JSON.stringify({ repository: { id: 4242 }, x: 1 }), sig: sign(body) }]
    ]) {
      const r = await app.hook({ repository: { id: 4242 } }, opts);
      assert.equal(r.status, 401, label);
    }
    assert.equal(app.jobsCount(), before);
  });
  test('ký trên byte thô: payload UTF-8 tiếng Việt + dạng form (content_type=form) vẫn khớp', async () => {
    const r1 = await app.hook({ repository: { id: 4242 }, head_commit: { message: 'Sửa lỗi đồng bộ — ổn định' } });
    assert.equal(r1.status, 202);
    await app.waitIdle();
    const r2 = await app.hook({ repository: { id: 4242 } }, { contentType: 'application/x-www-form-urlencoded' });
    assert.equal(r2.status, 202, JSON.stringify(r2.json));
    await app.waitIdle();
  });
  test('delivery trùng (replay) => 200 duplicate, không tạo job mới; delivery mới thì nhận', async () => {
    const delivery = randomUUID();
    const a = await app.hook({ repository: { id: 4242 } }, { delivery });
    assert.equal(a.status, 202);
    await app.waitIdle();
    const n = app.jobsCount();
    const b = await app.hook({ repository: { id: 4242 } }, { delivery });
    assert.equal(b.status, 200);
    assert.equal(b.json.duplicate, true);
    assert.equal(app.jobsCount(), n, 'replay không tạo job');
  });
  test('cửa sổ chống replay: bản ghi delivery cũ hơn 7 ngày bị dọn (bảng không phình); replay cũ vẫn không tạo job (job giữ request_id)', async () => {
    const delivery = randomUUID();
    assert.equal((await app.hook({ repository: { id: 4242 } }, { delivery })).status, 202);
    await app.waitIdle();
    const d = app.db();
    try { d.prepare('UPDATE webhook_delivery SET received_at = ? WHERE delivery_id = ?').run(new Date(Date.now() - 8 * 86_400_000).toISOString(), delivery); }
    finally { d.close(); }
    const n = app.jobsCount();
    const again = await app.hook({ repository: { id: 4242 } }, { delivery });
    assert.equal(again.status, 200);
    assert.equal(again.json.duplicate, true);
    assert.equal(app.jobsCount(), n, 'replay sau cửa sổ không tạo job mới');
    const d2 = app.db();
    try {
      assert.equal(d2.prepare('SELECT COUNT(*) n FROM webhook_delivery WHERE received_at < ?').get(new Date(Date.now() - 7 * 86_400_000).toISOString()).n, 0, 'bản ghi quá hạn đã dọn');
    } finally { d2.close(); }
  });
  test('đang có job cho repo => webhook gộp vào job đó (200), không chạy chồng', async () => {
    const d = app.db();
    try {
      const repoId = d.prepare("SELECT id FROM repository WHERE provider_repo_id = 'gh:4242'").get().id;
      const now = new Date().toISOString();
      d.prepare("INSERT INTO sync_run(owner_id,id,repo_id,state,attempt,runner,started_at,created_at,updated_at) VALUES ('owner-local','job-giu-cho',?, 'running', 1, ?, ?, ?, ?)").run(repoId, process.pid + ':khac', now, now, now);
    } finally { d.close(); }
    const before = app.jobsCount();
    const r = await app.hook({ repository: { id: 4242 } });
    assert.equal(r.status, 200);
    assert.equal(r.json.jobId, 'job-giu-cho');
    assert.equal(app.jobsCount(), before);
    const d2 = app.db(); d2.prepare("UPDATE sync_run SET state = 'failed' WHERE id = 'job-giu-cho'").run(); d2.close();
  });
  test('repo chưa chọn / không có repository / repo đã ngắt => 200 ignored, không tạo job', async () => {
    const before = app.jobsCount();
    const a = await app.hook({ repository: { id: 4343 } });
    assert.equal(a.status, 200); assert.equal(a.json.ignored, true);
    const b = await app.hook({ zen: 'không có repo' });
    assert.equal(b.status, 200); assert.equal(b.json.ignored, true);
    const repo = (await app.api('GET', '/api/admin/repos', { token })).json.find(r => r.provider_repo_id === 'gh:4242');
    await app.api('POST', `/api/admin/repos/${repo.id}/disconnect`, { token });
    const c = await app.hook({ repository: { id: 4242 } });
    assert.equal(c.status, 200); assert.equal(c.json.ignored, true);
    await app.api('POST', `/api/admin/repos/${repo.id}/reconnect`, { token });
    assert.equal(app.jobsCount(), before);
  });
  test('ping => pong; sự kiện không dùng => ignored; thiếu X-GitHub-Delivery => 400; JSON hỏng (ký đúng) => 400', async () => {
    const p = await app.hook({ zen: 'hi', repository: { id: 4242 } }, { event: 'ping' });
    assert.equal(p.status, 200); assert.equal(p.json.pong, true);
    const s = await app.hook({ repository: { id: 4242 } }, { event: 'star' });
    assert.equal(s.status, 200); assert.equal(s.json.ignored, true);
    const nd = await app.hook({ repository: { id: 4242 } }, { delivery: '' });
    assert.equal(nd.status, 400);
    const bad = await app.hook(null, { raw: '{không phải json' });
    assert.equal(bad.status, 400);
  });
  test('route webhook cũ dưới /api/admin vẫn đòi phiên; route mới chỉ nhận POST', async () => {
    assert.equal((await app.api('POST', '/api/admin/repos/webhook', { body: { repoId: 'r-meal' } })).status, 401);
    assert.equal((await app.api('GET', '/api/webhooks/github')).status, 405);
  });
});

describe('Pha 2 · webhook GitHub: thiếu secret', () => {
  test('test/local không có GITHUB_WEBHOOK_SECRET => 503 kể cả khi có chữ ký', async () => {
    const app = await boot({ GITHUB_WEBHOOK_SECRET: '' });
    try {
      const r = await app.hook({ repository: { id: 4242 } });
      assert.equal(r.status, 503);
      assert.match(r.json.error, /GITHUB_WEBHOOK_SECRET/);
      assert.equal(app.jobsCount(), 0);
    } finally { await app.close(); }
  });
  test('prod không có secret => 503; có secret mà chữ ký sai => 401', async () => {
    const PROD = { APP_MODE: 'prod', OWNER_UID: 'owner-local', PUBLIC_BASE_URL: 'https://x.example.org/', ADMIN_ORIGIN: 'https://admin.example.org', GOOGLE_CLIENT_ID: 'c.apps.googleusercontent.com', GITHUB_TOKEN: 'khong-dung', BIND_HOST: '127.0.0.1' };
    for (const [secret, code] of [['', 503], [SECRET, 401]]) {
      const dir = mkdtempSync(join(tmpdir(), 'devorbit-whp-'));
      const { server, close } = await start({ env: { ...PROD, PORT: '0', GITHUB_WEBHOOK_SECRET: secret }, dbFile: join(dir, 'p.db'), adapter: createMockGitHubAdapter({ repos: REPOS }) });
      try {
        const body = JSON.stringify({ repository: { id: 4242 } });
        const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/webhooks/github', { method: 'POST', body,
          headers: { 'content-type': 'application/json', 'x-github-event': 'push', 'x-github-delivery': randomUUID(), 'x-hub-signature-256': sign(body, 'khac') } });
        assert.equal(r.status, code, 'secret=' + (secret ? 'có' : 'trống'));
      } finally { await close(); rmSync(dir, { recursive: true, force: true }); }
    }
  });
});
