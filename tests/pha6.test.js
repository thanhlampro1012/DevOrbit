// DevOrbit · tests/pha6.test.js · Pha 6: vận hành, sao lưu ngoài máy, health check, log có cấu trúc, CI.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../apps/api/server.js';
import { migrate } from '../packages/domain/schema.js';
import { computeAlerts, syncHealth, stagingStatus, latestBackup, brokenLinks, dbHealth, SCHEMA_EXPECTED } from '../packages/domain/health.js';
import { logEvent, setLogSink, redact, auditEvent, setLogSilent, droppedLogs } from '../packages/domain/logger.js';
import { backupDb, pruneBackups, backupCopy, release, opsStatus, OpsError, backupAgeWarning } from '../apps/ops/ops.js';
import { syncChangelog } from '../apps/ops/changelog.js';
import { scanTexts } from '../scripts/scan-secrets.mjs';
import { linkCheck, extractExternal, classify } from '../scripts/link-check.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'devorbit-p6-'));
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const H = 36e5;
function memDb() {
  const db = new DatabaseSync(':memory:');
  migrate(db);
  return db;
}
function addRepo(db, id, lastSync) {
  db.prepare('INSERT INTO repository(owner_id,id,provider_repo_id,name,last_sync,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
    .run('o', id, 'gh:' + id, 'repo-' + id, lastSync, iso(0), iso(0));
}
let runN = 0;
function addRun(db, repo, state, msAgo, error = null) {
  const at = iso(msAgo);
  db.prepare('INSERT INTO sync_run(owner_id,id,repo_id,state,started_at,finished_at,error,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('o', 'job-' + (++runN), repo, state, at, at, error, at, at);
}
function tinyDb(dir) {
  const f = join(dir, 'src.db');
  const db = new DatabaseSync(f); migrate(db); db.close();
  return f;
}

describe('health.js: sync, link, backup, staging, cảnh báo', () => {
  test('sync lỗi liên tiếp ≥ 2 và repo lâu chưa đồng bộ => cảnh báo; thành công gần nhất cắt chuỗi lỗi', () => {
    const db = memDb();
    addRepo(db, 'r1', iso(1 * H)); addRepo(db, 'r2', iso(100 * H)); addRepo(db, 'r3', iso(2 * H));
    addRun(db, 'r1', 'success', 5 * H); addRun(db, 'r1', 'failed', 3 * H, 'HTTP 500'); addRun(db, 'r1', 'timeout', 1 * H, 'timeout ghp_' + 'a'.repeat(36));
    addRun(db, 'r3', 'failed', 4 * H); addRun(db, 'r3', 'success', 2 * H);
    const s = syncHealth(db, 'o');
    assert.equal(s.repos, 3);
    assert.deepEqual(s.failing.map(f => [f.repo, f.streak]), [['r1', 2]], 'r3 đã thành công sau lỗi => không tính');
    assert.deepEqual(s.stale.map(x => x.repo), ['r2']);
    const alerts = computeAlerts({ db: dbHealth(db), sync: s, links: [], backup: { state: 'ok' }, staging: { state: 'none' } });
    assert.deepEqual(alerts.map(a => a.id).sort(), ['sync-failing:r1', 'sync-stale']);
    assert.equal(alerts.find(a => a.id === 'sync-failing:r1').level, 'bad');
  });

  test('link hỏng chỉ tính sản phẩm ĐANG published', () => {
    const db = memDb();
    const now = iso(0);
    for (const [id, slug, state] of [['d1', 'mot', 'published'], ['d2', 'hai', 'withdrawn']]) {
      db.prepare('INSERT INTO product_draft(owner_id,id,slug,content,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('o', id, slug, '{}', now, now);
      db.prepare('INSERT INTO public_revision(owner_id,draft_id,id,content_hash,state,created_at) VALUES (?,?,?,?,?,?)').run('o', id, 'rev-' + id, 'h', state, now);
      db.prepare('INSERT INTO link_state(owner_id,draft_id,url,kind,state,checked_at) VALUES (?,?,?,?,?,?)').run('o', id, 'https://x.example/' + id, 'demo', 'broken', now);
    }
    const links = brokenLinks(db, 'o');
    assert.deepEqual(links.map(l => l.slug), ['mot']);
    const a = computeAlerts({ links });
    assert.equal(a[0].id, 'links-broken');
    assert.equal(a[0].level, 'bad');
  });

  test('backup: none / ok / old (> 7 ngày); dbHealth: integrity + schema', () => {
    const dir = tmp();
    try {
      assert.equal(latestBackup(join(dir, 'khong-co')).state, 'none');
      writeFileSync(join(dir, 'a.db.json'), JSON.stringify({ kind: 'devorbit-backup', file: 'a.db', createdAt: iso(8 * 24 * H) }));
      const old = latestBackup(dir);
      assert.equal(old.state, 'old');
      assert.match(computeAlerts({ backup: old })[0].id, /backup-old/);
      writeFileSync(join(dir, 'b.db.json'), JSON.stringify({ kind: 'devorbit-backup', file: 'b.db', createdAt: iso(H) }));
      assert.equal(latestBackup(dir).state, 'ok');
      assert.equal(latestBackup(dir).file, 'b.db');
      assert.equal(computeAlerts({ backup: latestBackup(dir) }).length, 0);
      assert.equal(computeAlerts({ backup: latestBackup(join(dir, 'x')) })[0].id, 'backup-none');
    } finally { rmSync(dir, { recursive: true, force: true }); }
    const d = dbHealth(memDb());
    assert.equal(d.state, 'ok'); assert.equal(d.integrity, 'ok'); assert.equal(d.schema, SCHEMA_EXPECTED);
    const old = new DatabaseSync(':memory:'); old.exec('PRAGMA user_version = 1');
    assert.equal(dbHealth(old).state, 'warn');
    assert.equal(computeAlerts({ db: dbHealth(old) })[0].id, 'schema');
  });

  test('staging: smoke chưa chạy / trượt / đạt — chỉ tính smoke của ĐÚNG bản đang chạy', () => {
    const t = tmp();
    try {
      assert.equal(stagingStatus(t).state, 'none');
      writeFileSync(join(t, 'current.json'), JSON.stringify({ id: 'site-2', deployedAt: iso(0), approvedBy: 'Chủ' }));
      const log = e => appendFileSync(join(t, 'smoke-log.jsonl'), JSON.stringify({ at: iso(0), action: 'smoke', checks: 9, ...e }) + '\n');
      log({ id: 'site-1', failed: [] }); // bản cũ đạt không tính cho bản mới
      let s = stagingStatus(t);
      assert.equal(s.smoke.state, 'not-run');
      assert.equal(computeAlerts({ staging: s })[0].level, 'warn');
      log({ id: 'site-2', failed: ['sitemap'] });
      s = stagingStatus(t);
      assert.equal(s.smoke.state, 'failed');
      assert.match(computeAlerts({ staging: s })[0].text, /trượt smoke.*sitemap/);
      log({ id: 'site-2', failed: [] });
      assert.equal(stagingStatus(t).smoke.state, 'passed');
      assert.equal(computeAlerts({ staging: stagingStatus(t) }).length, 0);
    } finally { rmSync(t, { recursive: true, force: true }); }
  });
});

describe('API: /api/admin/health (chủ) và /healthz (công khai, tối giản)', () => {
  let s, dir, lines = [], restore;
  before(async () => {
    dir = tmp();
    process.env.BACKUP_DIR = join(dir, 'backups');
    process.env.STAGING_DIR = join(dir, 'staging');
    restore = setLogSink(line => lines.push(line));
    const { server, close } = await start({ env: { APP_MODE: 'test', PORT: '0', GITHUB_WEBHOOK_SECRET: 'whsec-test-' + 'x'.repeat(20) }, dbFile: join(dir, 't.db'), seed: true });
    const base = 'http://127.0.0.1:' + server.address().port;
    const api = async (method, path, { body, token, headers = {} } = {}) => {
      const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch { /* không phải JSON */ }
      return { status: res.status, json, text, headers: res.headers };
    };
    const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
    s = { api, token, close };
  });
  after(async () => { await s.close(); restore(); delete process.env.BACKUP_DIR; delete process.env.STAGING_DIR; rmSync(dir, { recursive: true, force: true }); });

  test('/api/admin/health cần đăng nhập; trả DB, schema, dung lượng, GitHub, sync, backup, staging, cảnh báo', async () => {
    assert.equal((await s.api('GET', '/api/admin/health')).status, 401);
    const r = await s.api('GET', '/api/admin/health', { token: s.token });
    assert.equal(r.status, 200);
    const h = r.json;
    for (const k of ['at', 'ok', 'db', 'github', 'sync', 'links', 'backup', 'staging', 'alerts']) assert.ok(k in h, 'thiếu ' + k);
    assert.equal(h.db.integrity, 'ok');
    assert.equal(h.db.schema, h.db.schemaExpected);
    assert.ok(h.db.bytes > 0);
    assert.equal(h.github.name, 'mock');
    assert.equal(h.backup.state, 'none');
    assert.ok(h.alerts.some(a => a.id === 'backup-none'), 'chưa có backup => cảnh báo');
    assert.equal(h.staging.state, 'none');
    assert.equal(r.headers.get('cache-control'), 'no-store');
  });

  test('/healthz: không cần đăng nhập, chỉ ok/db/schemaOk/at — không lộ đường dẫn, số liệu hay tên repo', async () => {
    const r = await s.api('GET', '/healthz');
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.json).sort(), ['at', 'db', 'ok', 'schemaOk']);
    assert.equal(r.json.ok, true); assert.equal(r.json.schemaOk, true);
    assert.ok(!r.text.includes(dir.slice(0, 12)) && !/backup|repo|sha|bytes|token/i.test(r.text));
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal((await s.api('HEAD', '/healthz')).status, 200);
  });

  test('log JSON có cấu trúc: auth không lộ mã phiên; webhook bị từ chối được ghi; mọi dòng là JSON', async () => {
    lines.length = 0;
    const login = await s.api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } });
    const sid = login.json.sessionId;
    const wh = await s.api('POST', '/api/webhooks/github', { body: { x: 1 }, headers: { 'x-hub-signature-256': 'sha256=sai', 'x-github-event': 'push', 'x-github-delivery': 'abc12345-dead' } });
    assert.equal(wh.status, 401);
    const entries = lines.map(l => JSON.parse(l));
    const auth = entries.find(e => e.event === 'auth' && e.action === 'auth.login');
    assert.ok(auth, 'có sự kiện auth.login');
    assert.ok(!lines.join('\n').includes(sid), 'mã phiên đầy đủ không có trong log');
    const w = entries.find(e => e.event === 'webhook');
    assert.equal(w.result, 'rejected'); assert.equal(w.status, 401); assert.equal(w.level, 'warn');
    for (const e of entries) { assert.ok(e.ts && e.level && e.event); }
  });
});

describe('logger.js: che bí mật', () => {
  test('khóa nhạy cảm => [REDACTED]; token/Bearer/PEM/URL có mật khẩu trong chuỗi bị che', () => {
    const gh = 'ghp_' + 'A1b2C3d4'.repeat(5);
    const r = redact({ token: 'abc', GITHUB_TOKEN: gh, password: 'x', cookie: 'sid=1', nested: { authorization: 'Bearer zzz', note: 'lỗi khi gọi với ' + gh },
      header: 'Authorization: Bearer abcdefghijklmnop', url: 'https://user:pa55word@example.org/x', pem: '-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----', kv: 'api_key=sk' + 'x'.repeat(20) });
    const out = JSON.stringify(r);
    assert.equal(r.token, '[REDACTED]'); assert.equal(r.GITHUB_TOKEN, '[REDACTED]'); assert.equal(r.password, '[REDACTED]'); assert.equal(r.cookie, '[REDACTED]');
    assert.equal(r.nested.authorization, '[REDACTED]');
    for (const bad of [gh, 'abcdefghijklmnop', 'pa55word', 'MIIabc', 'x'.repeat(20)]) assert.ok(!out.includes(bad), 'còn lộ: ' + bad.slice(0, 6));
    assert.match(r.nested.note, /lỗi khi gọi với \[REDACTED\]/);
  });

  test('logEvent: {ts, level, event} + mức mặc định; ánh xạ audit => sự kiện', () => {
    const got = [];
    const undo = setLogSink((line, e) => got.push(e));
    try {
      logEvent('integration_error', { where: 'sync', error: new Error('HTTP 502 token=' + 'q'.repeat(20)) });
      logEvent('deploy', { id: 'site-1' });
    } finally { undo(); }
    assert.equal(got[0].level, 'error'); assert.equal(got[0].event, 'integration_error');
    assert.ok(!JSON.stringify(got[0]).includes('q'.repeat(20)));
    assert.equal(got[1].level, 'info');
    assert.deepEqual(['auth.login', 'sync.failed', 'revision.approve', 'revision.withdraw', 'db.restore', 'revision.restore', 'draft.update'].map(auditEvent),
      ['auth', 'sync', 'approve', 'withdraw', 'restore', 'restore', null]);
  });
});

describe('Pha 7 hồi quy: log không bao giờ làm treo server', () => {
  test('server APP_MODE=test (qua config) không ghi log ra stderr; stderr nghẽn => bỏ dòng, không chặn', async () => {
    const saved = process.env.APP_MODE; delete process.env.APP_MODE;
    const writes = [];
    const orig = process.stderr.write.bind(process.stderr);
    process.stderr.write = (c, ...r) => { if (String(c).startsWith('{"ts"')) { writes.push(String(c)); return true; } return orig(c, ...r); };
    const dir = tmp();
    try {
      const { server, close } = await start({ env: { APP_MODE: 'test', PORT: '0' }, dbFile: join(dir, 'q.db'), seed: true });
      const base = 'http://127.0.0.1:' + server.address().port;
      for (let i = 0; i < 3; i++) await (await fetch(base + '/api/admin/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: 'devorbit-owner-token' }) })).text();
      await close();
      assert.equal(writes.length, 0, 'server test im lặng dù process.env không có APP_MODE');
      setLogSilent(false);
      const desc = Object.getOwnPropertyDescriptor(process.stderr, 'writableNeedDrain') || Object.getOwnPropertyDescriptor(Object.getPrototypeOf(process.stderr), 'writableNeedDrain');
      Object.defineProperty(process.stderr, 'writableNeedDrain', { configurable: true, get: () => true });
      const before = droppedLogs();
      logEvent('deploy', { id: 'x' });
      delete process.stderr.writableNeedDrain;
      if (desc && Object.prototype.hasOwnProperty.call(process.stderr, 'writableNeedDrain')) Object.defineProperty(process.stderr, 'writableNeedDrain', desc);
      assert.equal(droppedLogs(), before + 1, 'pipe đầy => bỏ dòng');
      assert.equal(writes.length, 0);
    } finally {
      process.stderr.write = orig; setLogSilent(false);
      if (saved !== undefined) process.env.APP_MODE = saved;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('ops: retention, backup-copy, release, status', () => {
  test('prune --keep 2: giữ 2 bản mới nhất + bản pre-restore/pre-migrate mới nhất; --include-safety xóa cả; xóa trọn bộ tệp', async () => {
    const dir = tmp();
    try {
      const src = tinyDb(dir), out = join(dir, 'backups');
      writeFileSync(src + '.withdrawn.jsonl', '');
      for (const label of ['manual', 'pre-migrate', 'pre-migrate', 'manual', 'pre-restore', 'manual', 'manual']) {
        await backupDb({ dbFile: src, outDir: out, label });
        await new Promise(r => setTimeout(r, 5)); // createdAt tăng dần
      }
      assert.throws(() => pruneBackups({ outDir: out, keep: 0 }), OpsError);
      const dry = pruneBackups({ outDir: out, keep: 2, dryRun: true });
      assert.equal(readdirSync(out).filter(f => f.endsWith('.db')).length, 7, 'dry-run không xóa');
      assert.equal(dry.removed.length, 3);
      const r = pruneBackups({ outDir: out, keep: 2 });
      assert.equal(r.kept.length, 4);
      assert.equal(r.protected.length, 2);
      const left = readdirSync(out);
      assert.equal(left.filter(f => f.endsWith('.db')).length, 4);
      assert.equal(left.filter(f => f.endsWith('.db.json')).length, 4, 'manifest đi cùng');
      assert.equal(left.filter(f => f.endsWith('.withdrawn.jsonl')).length, 4, 'sổ gỡ đi cùng');
      const r2 = pruneBackups({ outDir: out, keep: 2, includeSafety: true });
      assert.equal(r2.kept.length, 2);
      assert.equal(backupAgeWarning(out), null);
      assert.match(backupAgeWarning(join(dir, 'trong')), /Chưa có bản sao lưu/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test('backup-copy: chép .db + .json + sổ gỡ ra đích ngoài repo, verify SHA-256 tại đích; chặn đích trong repo; nguồn hỏng bị chặn', async () => {
    const dir = tmp();
    try {
      const src = tinyDb(dir), out = join(dir, 'backups'), dest = join(dir, 'onedrive', 'DevOrbit');
      writeFileSync(src + '.withdrawn.jsonl', JSON.stringify({ at: iso(0), draftId: 'd1', slug: 'mot' }) + '\n');
      const b = await backupDb({ dbFile: src, outDir: out });
      const r = backupCopy({ outDir: out, dest });
      assert.equal(r.ok, true);
      assert.equal(r.sha256, b.manifest.sha256);
      assert.deepEqual(r.copied.sort(), [r.file, r.file + '.json', r.file + '.withdrawn.jsonl'].sort());
      assert.equal(readFileSync(join(dest, r.file + '.withdrawn.jsonl'), 'utf8'), readFileSync(b.file + '.withdrawn.jsonl', 'utf8'));
      assert.deepEqual(backupCopy({ outDir: out, dest }).copied, [], 'lần 2: không chép lại tệp trùng');
      writeFileSync(join(dest, r.file), 'hong');                     // bản ở đích bị hỏng => chép lại + verify
      assert.deepEqual(backupCopy({ outDir: out, dest }).copied, [r.file]);
      assert.throws(() => backupCopy({ outDir: out, dest: resolve('dist', 'p6-cam') }), /trong repo/);
      assert.throws(() => backupCopy({ outDir: out, dest: join(out, 'con') }), /trùng thư mục backup/);
      assert.throws(() => backupCopy({ outDir: out }), /--dest/);
      assert.ok(!existsSync(resolve('dist', 'p6-cam')));
      writeFileSync(b.file, 'sua-tay');                              // nguồn bị sửa => từ chối chép
      assert.throws(() => backupCopy({ outDir: out, dest: join(dir, 'usb') }), /SHA-256 không khớp/);
      assert.throws(() => backupCopy({ outDir: join(dir, 'rong'), dest: join(dir, 'usb2') }), /Chưa có backup/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test('release: dừng ở bước lỗi đầu tiên, KHÔNG bao giờ push; thiếu --by bị từ chối', async () => {
    const dir = tmp();
    try {
      const src = tinyDb(dir);
      await assert.rejects(release({ dbFile: src }), /--by/);
      const r = await release({ dbFile: src, by: 'Kiểm thử', env: { APP_MODE: 'test', PUBLIC_BASE_URL: 'https://owner.example.io/DevOrbit/' },
        backupDir: join(dir, 'b'), artifactsDir: join(dir, 'a'), target: join(dir, 's'), pagesDir: join(dir, 'p'), expectBase: 'https://owner.example.io/DevOrbit/' });
      assert.equal(r.ok, false);
      assert.equal(r.pushed, false);
      assert.equal(r.steps[0].step, 'backup'); assert.equal(r.steps[0].ok, true);
      assert.equal(r.steps.at(-1).ok, false, 'dừng ở bước lỗi');
      assert.equal(r.steps.filter(x => !x.ok).length, 1);
      assert.ok(!existsSync(join(dir, 'p')) || !readdirSync(join(dir, 'p')).length || r.failedAt === 'pages');
      const srcText = readFileSync('apps/ops/ops.js', 'utf8');
      const rel = srcText.slice(srcText.indexOf('export async function release('), srcText.indexOf('export function opsStatus('));
      assert.match(rel, /push: false/); assert.doesNotMatch(rel, /push: true|push: push/);
      const cli = spawnSync(process.execPath, ['apps/ops/cli.js', 'release', '--by', 'X', '--push', '--db', src], { encoding: 'utf8', env: { ...process.env, APP_MODE: 'test' } });
      assert.equal(cli.status, 1);
      assert.match(cli.stderr, /không bao giờ đẩy/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test('ops status: chạy không cần server, đọc DB chỉ đọc, trả cảnh báo; --strict exit 1 khi có cảnh báo "bad"', () => {
    const dir = tmp();
    try {
      const src = tinyDb(dir);
      mkdirSync(join(dir, 's'));
      writeFileSync(join(dir, 's', 'current.json'), JSON.stringify({ id: 'site-x', deployedAt: iso(0) }));
      appendFileSync(join(dir, 's', 'smoke-log.jsonl'), JSON.stringify({ action: 'smoke', id: 'site-x', failed: ['404'] }) + '\n');
      const h = opsStatus({ dbFile: src, backupDir: join(dir, 'b'), stagingDir: join(dir, 's'), env: {} });
      assert.equal(h.db.integrity, 'ok');
      assert.deepEqual(h.alerts.map(a => a.id).sort(), ['backup-none', 'smoke']);
      assert.equal(h.ok, false);
      const cli = spawnSync(process.execPath, ['apps/ops/cli.js', 'status', '--db', src, '--out', join(dir, 'b'), '--target', join(dir, 's'), '--strict'], { encoding: 'utf8', env: { ...process.env, APP_MODE: 'test' } });
      assert.equal(cli.status, 1);
      assert.match(cli.stderr, /LỖI: Artifact site-x trượt smoke/);
      assert.equal(JSON.parse(cli.stdout).staging.smoke.state, 'failed');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test('changelog: không còn hardcode slug — mọi bản nháp có repo GitHub được xét, --skip để bỏ qua', async () => {
    assert.doesNotMatch(readFileSync('apps/ops/changelog.js', 'utf8'), /slug != 'abc'/);
    const dir = tmp();
    try {
      const f = join(dir, 'c.db'), db = new DatabaseSync(f); migrate(db);
      for (const slug of ['abc', 'xyz']) db.prepare('INSERT INTO product_draft(owner_id,id,slug,content,created_at,updated_at) VALUES (?,?,?,?,?,?)')
        .run('o', 'd-' + slug, slug, JSON.stringify({ name: slug, source: 'https://github.com/someone/' + slug }), iso(0), iso(0));
      db.close();
      const seen = [];
      const gh = { releases: async repo => { seen.push(repo); return []; }, commits: async () => [] };
      const r = await syncChangelog({ dbFile: f, gh });
      assert.deepEqual(r.products.map(p => p.slug), ['abc', 'xyz']);
      seen.length = 0;
      await syncChangelog({ dbFile: f, gh, skip: ['abc'] });
      assert.deepEqual(seen, ['someone/xyz']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('CI: quét bí mật repo, link-check, workflow', () => {
  test('scan-secrets: bắt token/khóa, tệp .env/DB/.local bị commit; bỏ qua mẫu trong tests/ và .env.example', () => {
    const f = scanTexts([
      ['src/a.js', 'const t = "ghp_' + 'Z'.repeat(36) + '";'],
      ['docs/b.md', 'ok\n-----BEGIN PRIVATE KEY-----'],
      ['.env', null], ['.env.example', 'GITHUB_TOKEN='], ['.local/devorbit.db', null],
      ['tests/x.test.js', 'ghp_' + 'Z'.repeat(36)],
      ['README.md', "đăng nhập demo: token: 'devorbit-owner-token'"]
    ]);
    assert.deepEqual(f.map(x => x.path + ':' + x.kind).sort(), ['.env:forbidden_path', '.local/devorbit.db:forbidden_path', '.local/devorbit.db:forbidden_path', 'docs/b.md:private_key', 'src/a.js:github_token'].sort());
    assert.equal(f.find(x => x.path === 'docs/b.md').line, 2);
  });

  test('scan-secrets trên repo thật: sạch', () => {
    const p = spawnSync(process.execPath, ['scripts/scan-secrets.mjs'], { encoding: 'utf8' });
    assert.equal(p.status, 0, p.stderr);
  });

  test('link-check: trang + sitemap + link ngoài; 404 => hỏng (fail); 403/429 => bị chặn (không fail); HEAD 405 => thử GET', async () => {
    const base = 'https://owner.example.io/DevOrbit/';
    const pages = {
      [base]: '<a data-ev="demo_click" href="https://demo.example.org/app?a=1&amp;b=2">Demo</a><a href="/DevOrbit/p/x/">x</a>',
      [base + 'sitemap.xml']: `<urlset><url><loc>${base}</loc></url><url><loc>${base}p/x/</loc></url></urlset>`,
      [base + 'p/x/']: '<a class="btn" data-ev="download_click" href="https://dl.example.org/x.zip">Tải</a><a data-ev="source_click" href="https://github.com/o/x">src</a>'
        + '<a class="video-poster" data-ev="video_start" href="https://www.youtube.com/watch?v=abc" data-video="https://www.youtube.com/embed/abc">v</a><a data-ev="share" href="https://share.example/">s</a>'
    };
    const status = { 'https://demo.example.org/app?a=1&b=2': 200, 'https://dl.example.org/x.zip': 404, 'https://github.com/o/x': 429, 'https://www.youtube.com/watch?v=abc': 200, 'https://www.youtube.com/embed/abc': 200 };
    const calls = [];
    const fetchFn = async (url, o) => {
      calls.push(o.method + ' ' + url);
      if (pages[url] !== undefined) return new Response(pages[url], { status: 200 });
      if (url === 'https://www.youtube.com/embed/abc' && o.method === 'HEAD') return new Response(null, { status: 405 });
      return new Response(o.method === 'HEAD' ? null : 'x', { status: status[url] ?? 404 });
    };
    const r = await linkCheck({ base, fetchFn });
    assert.equal(r.pages, 2);
    assert.equal(r.external, 5, 'demo + tải + mã nguồn + video (watch + embed); không tính share');
    assert.equal(r.ok, false);
    assert.deepEqual(r.broken.map(b => b.url), ['https://dl.example.org/x.zip']);
    assert.deepEqual(r.blocked.map(b => b.url), ['https://github.com/o/x']);
    assert.ok(calls.includes('GET https://www.youtube.com/embed/abc'), 'HEAD 405 => GET');
    status['https://dl.example.org/x.zip'] = 200;
    assert.equal((await linkCheck({ base, fetchFn })).ok, true);
    const down = await linkCheck({ base, fetchFn: async () => { throw new TypeError('fetch failed'); } });
    assert.equal(down.ok, false);
    assert.equal(classify(503), 'broken'); assert.equal(classify(301), 'ok'); assert.equal(classify(0, 'timeout'), 'broken');
    assert.deepEqual(extractExternal('<a data-ev="demo_click" href="/DevOrbit/noi-bo">x</a>', base), [], 'link nội bộ không tính là link ngoài');
    const demo = '<a data-ev="demo_click" href="/MyDemo/">Mở</a><a data-ev="video_start" href="/DevOrbit/assets/clips/a.webm">Xem</a>';
    assert.deepEqual(extractExternal(demo, base + 'p/a/', base), [{ kind: 'demo', url: 'https://owner.example.io/MyDemo/' }]);
  });

  test('workflow: ci.yml có quét bí mật, media --check, upload bằng chứng cho cả cross-browser; không deploy/push', () => {
    const ci = readFileSync('.github/workflows/ci.yml', 'utf8').replace(/\r\n/g, '\n');
    const cross = ci.slice(ci.indexOf('cross-browser:'));
    assert.match(cross, /scripts\/scan-secrets\.mjs/);
    assert.match(cross, /media_variants\.py --check/);
    assert.match(cross, /upload-artifact@v4[\s\S]*ci-evidence-\$\{\{ matrix\.browser \}\}/);
    assert.match(cross, /set -o pipefail/);
    assert.match(ci.slice(0, ci.indexOf('cross-browser:')), /upload-artifact@v4/);
    assert.match(readFileSync('scripts/ci.mjs', 'utf8'), /scan-secrets\.mjs[\s\S]*media_variants\.py/);
    for (const wf of ['ci.yml', 'link-check.yml']) {
      const t = readFileSync('.github/workflows/' + wf, 'utf8');
      assert.match(t, /permissions:\s*\n\s*contents: read/);
      assert.doesNotMatch(t, /contents: write|pages: write|id-token: write|deploy-pages|gh-pages|--push|\$\{\{\s*secrets\./, wf + ' không được deploy/push/dùng secrets');
      assert.doesNotMatch(t, /\t/, 'YAML không dùng tab');
    }
  });

  test('workflow link-check.yml: chạy hằng tuần + workflow_dispatch, gọi scripts/link-check.mjs, tải báo cáo', () => {
    const t = readFileSync('.github/workflows/link-check.yml', 'utf8');
    assert.match(t, /schedule:\s*\n\s*- cron: '[\d*]+ [\d*]+ \* \* [0-6]'/);
    assert.match(t, /workflow_dispatch:/);
    assert.match(t, /node scripts\/link-check\.mjs --base/);
    assert.match(t, /upload-artifact@v4/);
  });

  test('drill có backup-copy, prune, release chạy thử, status, khôi phục sau mất ổ', () => {
    const d = readFileSync('scripts/drill.mjs', 'utf8');
    for (const k of ["'backup-copy'", "'prune'", "'release'", "'status'", 'Mất ổ đĩa']) assert.ok(d.includes(k), 'drill thiếu ' + k);
  });
});
