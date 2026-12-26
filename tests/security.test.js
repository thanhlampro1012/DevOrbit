// DevOrbit · tests/security.test.js · Pha 1: biên production, phiên, CSRF, owner isolation, rate limit
// Không gọi mạng ngoài: JWKS Google được thay bằng máy chủ cục bộ với khóa RSA tự sinh (chỉ ngoài prod).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeyPairSync, createSign, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../apps/api/server.js';
import { createAuthService, hashToken } from '../apps/api/auth.js';
import { openStore } from '../apps/api/store.js';
import { loadConfig } from '../packages/domain/config.js';

const OWNER_TOKEN = 'devorbit-owner-token';
let dir;
before(() => { dir = mkdtempSync(join(tmpdir(), 'devorbit-sec-')); });
after(() => rmSync(dir, { recursive: true, force: true }));

async function boot(env = {}, opts = {}) {
  const dbFile = join(dir, Math.random().toString(36).slice(2) + '.db');
  const s = await start({ env: { APP_MODE: 'test', PORT: '0', ...env }, dbFile, seed: true, ...opts });
  const base = 'http://127.0.0.1:' + s.server.address().port;
  const call = async (method, path, { body, headers = {} } = {}) => {
    const r = await fetch(base + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
    let json = null; try { json = await r.json(); } catch { /* không phải JSON */ }
    return { status: r.status, json, headers: r.headers };
  };
  const login = async (headers = {}) => call('POST', '/api/admin/auth/login', { body: { token: OWNER_TOKEN }, headers });
  const db = () => new DatabaseSync(dbFile);
  return { ...s, base, call, login, db, dbFile };
}
const bearer = t => ({ authorization: 'Bearer ' + t });
const cookieOf = r => (r.headers.get('set-cookie') || '').split(';')[0];

describe('Pha 1 · phiên: token 256-bit, DB chỉ lưu hash', () => {
  let app; before(async () => { app = await boot(); }); after(() => app.close());
  test('token ngẫu nhiên 256-bit, DB lưu SHA-256, id công khai khác token, audit không chứa token', async () => {
    const a = (await app.login()).json, b = (await app.login()).json;
    assert.match(a.token, /^[A-Za-z0-9_-]{43}$/, '32 byte base64url');
    assert.notEqual(a.token, b.token);
    assert.equal(a.sessionId, a.token, 'giữ trường cũ cho CLI/test');
    assert.match(a.id, /^ses-/); assert.notEqual(a.id, a.token);
    const db = app.db();
    try {
      const rows = db.prepare('SELECT * FROM session').all();
      const row = rows.find(r => r.id === a.id);
      assert.equal(row.token_hash, createHash('sha256').update(a.token).digest('hex'));
      const dump = JSON.stringify(rows) + JSON.stringify(db.prepare('SELECT * FROM audit_event').all());
      assert.ok(!dump.includes(a.token) && !dump.includes(b.token), 'token thô không nằm trong DB');
    } finally { db.close(); }
  });
  test('auth.js không còn Math.random()', () => {
    const src = readFileSync(new URL('../apps/api/auth.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /Math\.random/);
  });
  test('SESSION_TTL_HOURS rút ngắn hạn phiên; giới hạn 1 giờ – 30 ngày', async () => {
    const short = await boot({ SESSION_TTL_HOURS: '2' });
    try {
      const s = (await short.login()).json;
      const ms = Date.parse(s.expiresAt) - Date.now();
      assert.ok(ms > 1.9 * 36e5 && ms <= 2 * 36e5, String(ms));
      assert.match((await short.login()).headers.get('set-cookie'), /Max-Age=7200/);
    } finally { await short.close(); }
    assert.equal(loadConfig({ APP_MODE: 'test', SESSION_TTL_HOURS: '99999' }).sessionTtlHours, 720);
    assert.equal(loadConfig({ APP_MODE: 'test', SESSION_TTL_HOURS: '0' }).sessionTtlHours, 168, 'không hợp lệ => mặc định 7 ngày');
  });
});

describe('Pha 1 · cookie HttpOnly + chống CSRF', () => {
  let app, cookie; before(async () => { app = await boot(); cookie = cookieOf(await app.login()); }); after(() => app.close());
  test('đăng nhập đặt cookie HttpOnly; SameSite=Lax; Path=/api/admin (không Secure ngoài prod)', async () => {
    const sc = (await app.login()).headers.get('set-cookie');
    assert.match(sc, /^devorbit_session=[A-Za-z0-9_-]{43}; Path=\/api\/admin; HttpOnly; SameSite=Lax; Max-Age=\d+$/);
    assert.doesNotMatch(sc, /Secure/);
  });
  test('đọc bằng cookie không cần Origin', async () => {
    assert.equal((await app.call('GET', '/api/admin/overview', { headers: { cookie } })).status, 200);
  });
  test('ghi bằng cookie: thiếu Origin/Sec-Fetch-Site hoặc Origin lạ => 403; đúng nguồn => qua', async () => {
    const body = { title: 'Ý tưởng CSRF' };
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie } })).status, 403);
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie, origin: 'https://evil.example' } })).status, 403);
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie, origin: 'null' } })).status, 403);
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie, 'sec-fetch-site': 'cross-site' } })).status, 403);
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie, origin: 'http://127.0.0.1:4173' } })).status, 201, 'ADMIN_ORIGIN');
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie, origin: app.base } })).status, 201, 'cùng host');
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body, headers: { cookie, 'sec-fetch-site': 'same-origin' } })).status, 201);
  });
  test('Bearer không bị kiểm CSRF (trình duyệt không tự gửi); đăng nhập từ Origin lạ => 403', async () => {
    const t = (await app.login()).json.token;
    assert.equal((await app.call('POST', '/api/admin/projects/p-happy/ideas', { body: { title: 'CLI' }, headers: bearer(t) })).status, 201);
    assert.equal((await app.login({ origin: 'https://evil.example' })).status, 403);
  });
});

describe('Pha 1 · đăng xuất, thu hồi từng phiên, thu hồi toàn bộ', () => {
  let app; before(async () => { app = await boot(); }); after(() => app.close());
  test('logout xóa phiên + xóa cookie; token cũ => 401', async () => {
    const t = (await app.login()).json.token;
    const r = await app.call('POST', '/api/admin/auth/logout', { headers: bearer(t) });
    assert.equal(r.json.ok, true);
    assert.match(r.headers.get('set-cookie'), /devorbit_session=; .*Max-Age=0/);
    assert.equal((await app.call('GET', '/api/admin/overview', { headers: bearer(t) })).status, 401);
  });
  test('liệt kê phiên (đánh dấu phiên hiện tại), thu hồi một phiên khác', async () => {
    const a = (await app.login()).json, b = (await app.login()).json;
    const list = (await app.call('GET', '/api/admin/auth/sessions', { headers: bearer(a.token) })).json;
    assert.ok(list.find(s => s.id === a.id).current && !list.find(s => s.id === b.id).current);
    assert.ok(list.every(s => !('token_hash' in s)), 'không lộ hash');
    assert.equal((await app.call('DELETE', '/api/admin/auth/sessions/' + b.id, { headers: bearer(a.token) })).status, 200);
    assert.equal((await app.call('GET', '/api/admin/overview', { headers: bearer(b.token) })).status, 401);
    assert.equal((await app.call('GET', '/api/admin/overview', { headers: bearer(a.token) })).status, 200);
    assert.equal((await app.call('DELETE', '/api/admin/auth/sessions/ses-khong-co', { headers: bearer(a.token) })).status, 404);
  });
  test('logout-all thu hồi mọi phiên của chủ sở hữu (2 máy)', async () => {
    const a = (await app.login()).json.token, b = (await app.login()).json.token;
    const r = await app.call('POST', '/api/admin/auth/logout-all', { headers: bearer(a) });
    assert.equal(r.status, 200); assert.ok(r.json.revoked >= 2);
    for (const t of [a, b]) assert.equal((await app.call('GET', '/api/admin/overview', { headers: bearer(t) })).status, 401);
  });
  test('phiên hết hạn => 401 và bị xóa', async () => {
    const t = (await app.login()).json.token;
    const db = app.db(); db.prepare('UPDATE session SET expires_at = ? WHERE token_hash = ?').run('2000-01-01T00:00:00.000Z', hashToken(t)); db.close();
    assert.equal((await app.call('GET', '/api/admin/overview', { headers: bearer(t) })).status, 401);
    const db2 = app.db(); try { assert.equal(db2.prepare('SELECT COUNT(*) n FROM session WHERE token_hash = ?').get(hashToken(t)).n, 0); } finally { db2.close(); }
  });
});

describe('Pha 1 · auth service: owner thật trong audit, chủ đã mất => 401', () => {
  test('audit auth.logout ghi đúng owner_id của phiên (không gán cứng owner-local)', () => {
    const store = openStore(':memory:', { seed: false });
    store.db.prepare('INSERT INTO owner(id, display_name) VALUES (?, ?)').run('owner-x', 'X');
    const auth = createAuthService(store, { mode: 'test', ownerUid: 'owner-x', sessionTtlHours: 1 });
    const s = auth.issueSession('uid-x', 'X');
    assert.equal(auth.logout(store, s.token), true);
    const ev = store.db.prepare("SELECT owner_id, actor FROM audit_event WHERE action = 'auth.logout'").get();
    assert.deepEqual({ ...ev }, { owner_id: 'owner-x', actor: 'uid-x' });
    store.db.close();
  });
  test('requireSession: hồ sơ chủ của phiên không còn => 401 (trước đây lọt qua)', () => {
    const store = openStore(':memory:', { seed: false });
    store.db.prepare('INSERT INTO owner(id, display_name) VALUES (?, ?)').run('owner-x', 'X');
    const auth = createAuthService(store, { mode: 'test', ownerUid: 'owner-x' });
    const s = auth.issueSession('uid-x', 'X');
    store.db.exec('PRAGMA foreign_keys = OFF'); store.db.prepare('DELETE FROM owner').run();
    assert.throws(() => auth.requireSession(store, { authorization: 'Bearer ' + s.token }), e => e.status === 401);
    store.db.close();
  });
  test('busy_timeout = 5000 ms', () => {
    const store = openStore(':memory:', { seed: false });
    assert.equal(Number(Object.values(store.db.prepare('PRAGMA busy_timeout').get())[0]), 5000);
    store.db.close();
  });
});

describe('Pha 1 · owner isolation: repos/assign', () => {
  let app, t; before(async () => { app = await boot(); t = (await app.login()).json.token;
    const db = app.db(); const now = new Date().toISOString();
    db.prepare('INSERT INTO owner(id, display_name) VALUES (?, ?)').run('owner-khac', 'Người khác');
    db.prepare('INSERT INTO project(owner_id,id,name,created_at,updated_at) VALUES (?,?,?,?,?)').run('owner-khac', 'p-la', 'Dự án lạ', now, now);
    db.prepare('INSERT INTO repository(owner_id,id,provider_repo_id,name,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('owner-khac', 'r-la', 'gh:khac/la', 'la', now, now);
    db.close(); });
  after(() => app.close());
  const assign = (projectId, repoIds) => app.call('POST', '/api/admin/repos/assign', { body: { projectId, repoIds }, headers: bearer(t) });
  test('repo của chủ khác => 403, không ghi gì', async () => {
    assert.equal((await assign('p-happy', ['r-la'])).status, 403);
    assert.equal((await assign('p-happy', ['r-meal', 'r-la'])).status, 403, 'một repo lạ trong danh sách cũng chặn cả lệnh');
    const db = app.db(); try { assert.equal(db.prepare("SELECT COUNT(*) n FROM project_repo WHERE repo_id = 'r-la'").get().n, 0); } finally { db.close(); }
  });
  test('dự án của chủ khác => 403; id không tồn tại => 404; sai kiểu => 422', async () => {
    assert.equal((await assign('p-la', ['r-meal'])).status, 403);
    assert.equal((await assign('p-khong-co', ['r-meal'])).status, 404);
    assert.equal((await assign('p-happy', 'r-meal')).status, 422);
  });
  test('đúng chủ => 201', async () => {
    assert.equal((await assign('p-pet', ['r-meal'])).status, 201);
  });
});

describe('Pha 1 · rate limit route nhạy cảm + TRUST_PROXY', () => {
  test('đồng bộ repo: quá 60 lần/phút => 429', async () => {
    const app = await boot();
    try {
      const t = (await app.login()).json.token;
      const codes = [];
      for (let i = 0; i < 61; i++) codes.push((await app.call('POST', '/api/admin/repos/r-meal/sync', { headers: bearer(t) })).status);
      assert.ok(codes.slice(0, 60).every(c => c !== 429), codes.join(','));
      assert.equal(codes[60], 429);
    } finally { await app.close(); }
  });
  test('đăng nhập: mặc định không tin X-Forwarded-For (khách đổi header không lách được)', async () => {
    const app = await boot();
    try {
      const codes = [];
      for (let i = 0; i < 21; i++) codes.push((await app.login({ 'x-forwarded-for': '10.0.0.' + i })).status);
      assert.equal(codes[20], 429);
    } finally { await app.close(); }
  });
  test('TRUST_PROXY=true: IP lấy từ X-Forwarded-For (phải nhất), mỗi khách một hạn mức', async () => {
    const app = await boot({ TRUST_PROXY: 'true' });
    try {
      for (let i = 0; i < 20; i++) assert.equal((await app.login({ 'x-forwarded-for': '1.1.1.1' })).status, 200);
      assert.equal((await app.login({ 'x-forwarded-for': '1.1.1.1' })).status, 429);
      assert.equal((await app.login({ 'x-forwarded-for': '2.2.2.2' })).status, 200, 'khách khác vẫn đăng nhập được');
      assert.equal((await app.login({ 'x-forwarded-for': '9.9.9.9, 1.1.1.1' })).status, 429, 'giả IP ở đầu chuỗi không lách được');
    } finally { await app.close(); }
  });
});

describe('Pha 1 · biên APP_MODE=prod', () => {
  const PROD = { APP_MODE: 'prod', OWNER_UID: 'g-sub-1', PUBLIC_BASE_URL: 'https://owner.github.io/DevOrbit/', ADMIN_ORIGIN: 'https://admin.example.org', GOOGLE_CLIENT_ID: 'cid.apps.googleusercontent.com', PORT: '0' };
  test('thiếu GitHub credential => từ chối khởi động, trừ khi GITHUB_DISABLED=true', () => {
    assert.throws(() => loadConfig(PROD), /GITHUB_DISABLED=true/);
    assert.equal(loadConfig({ ...PROD, GITHUB_DISABLED: 'true' }).githubDisabled, true);
    assert.equal(loadConfig({ ...PROD, GITHUB_TOKEN: 'x' }).githubDisabled, false);
    assert.doesNotThrow(() => loadConfig({ ...PROD, GITHUB_APP_ID: '1', GITHUB_INSTALLATION_ID: '2', GITHUB_APP_PRIVATE_KEY_PATH: 'k.pem' }));
    assert.throws(() => loadConfig({ ...PROD, GITHUB_DISABLED: 'true', API_BASE_URL: 'http://api.example.org' }), /API_BASE_URL phải HTTPS/);
    // Sau reverse proxy nên bind loopback (để không ai gọi thẳng cổng app mà giả X-Forwarded-For); mặc định vẫn 0.0.0.0.
    assert.equal(loadConfig({ ...PROD, GITHUB_DISABLED: 'true' }).bind, '0.0.0.0');
    assert.equal(loadConfig({ ...PROD, GITHUB_DISABLED: 'true', BIND_HOST: '127.0.0.1' }).bind, '127.0.0.1');
  });
  test('prod: không seed demo, không mock GitHub (503), không nhận token mock, cookie Secure', async () => {
    const dbFile = join(dir, 'prod.db');
    const s = await start({ env: { ...PROD, GITHUB_DISABLED: 'true' }, dbFile });
    const base = 'http://127.0.0.1:' + s.server.address().port;
    try {
      const mock = await fetch(base + '/api/admin/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: OWNER_TOKEN }) });
      assert.equal(mock.status, 401);
      // Không đăng nhập Google thật được trong test: tạo phiên trực tiếp (token thô chỉ test biết, DB lưu hash).
      const token = 'prod-test-token-' + 'x'.repeat(30);
      const db = new DatabaseSync(dbFile);
      try {
        assert.equal(db.prepare('SELECT COUNT(*) n FROM project').get().n, 0, 'không seed dự án demo');
        assert.equal(db.prepare("SELECT COUNT(*) n FROM owner WHERE id = 'owner-local'").get().n, 0, 'không có chủ demo');
        db.prepare('INSERT INTO session(owner_id,id,token_hash,uid,name,created_at,expires_at) VALUES (?,?,?,?,?,?,?)')
          .run('g-sub-1', 'ses-t', hashToken(token), 'g-sub-1', 'Chủ', new Date().toISOString(), new Date(Date.now() + 36e5).toISOString());
      } finally { db.close(); }
      const imp = await fetch(base + '/api/admin/repos/import', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: '{}' });
      assert.equal(imp.status, 503, 'GitHub tắt: báo rõ, không trả repo giả');
      assert.match((await imp.json()).error, /GITHUB_DISABLED/);
      const settings = await (await fetch(base + '/api/admin/settings', { headers: { authorization: 'Bearer ' + token } })).json();
      assert.notEqual(settings.github?.name, 'mock');
    } finally { await s.close(); }
  });
  test('cookie ở prod có Secure', async () => {
    const s = await start({ env: { ...PROD, GITHUB_DISABLED: 'true' }, dbFile: join(dir, 'prod2.db') });
    try {
      const { createAuthService: _ } = await import('../apps/api/auth.js'); // bảo đảm module nạp được ở prod
      // Không có Google thật: kiểm chuỗi cookie qua logout (luôn đặt cookie xóa, cùng cấu hình thuộc tính).
      const base = 'http://127.0.0.1:' + s.server.address().port;
      const token = 'prod-cookie-token-' + 'y'.repeat(30);
      const db = new DatabaseSync(join(dir, 'prod2.db'));
      db.prepare('INSERT INTO session(owner_id,id,token_hash,uid,name,created_at,expires_at) VALUES (?,?,?,?,?,?,?)')
        .run('g-sub-1', 'ses-c', hashToken(token), 'g-sub-1', 'Chủ', new Date().toISOString(), new Date(Date.now() + 36e5).toISOString());
      db.close();
      const r = await fetch(base + '/api/admin/auth/logout', { method: 'POST', headers: { authorization: 'Bearer ' + token } });
      assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax; Max-Age=0; Secure$/);
    } finally { await s.close(); }
  });
  test('cookie phiên cross-origin dùng SameSite=None; Secure', async () => {
    const dbFile = join(dir, 'prod3.db');
    const s = await start({ env: { ...PROD, GITHUB_DISABLED: 'true', API_BASE_URL: 'https://api.example.org' }, dbFile });
    try {
      const base = 'http://127.0.0.1:' + s.server.address().port;
      const token = 'prod-xorigin-token-' + 'z'.repeat(28);
      const db = new DatabaseSync(dbFile);
      db.prepare('INSERT INTO session(owner_id,id,token_hash,uid,name,created_at,expires_at) VALUES (?,?,?,?,?,?,?)')
        .run('g-sub-1', 'ses-x', hashToken(token), 'g-sub-1', 'Chủ', new Date().toISOString(), new Date(Date.now() + 36e5).toISOString());
      db.close();
      const r = await fetch(base + '/api/admin/auth/logout', { method: 'POST', headers: { authorization: 'Bearer ' + token } });
      assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=None; Max-Age=0; Secure$/);
    } finally { await s.close(); }
  });
});

describe('Pha 1 · Google ID token: xác minh chữ ký JWKS (không gửi token qua URL)', () => {
  const CID = 'cid-test.apps.googleusercontent.com', SUB = '1122334455';
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  let jwks, url, hits = 0, seenUrls = [];
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sign = (claims, { key = privateKey, header = { alg: 'RS256', kid: 'k1', typ: 'JWT' } } = {}) => {
    const unsigned = b64(header) + '.' + b64(claims);
    return unsigned + '.' + createSign('RSA-SHA256').update(unsigned).sign(key, 'base64url');
  };
  const claims = (o = {}) => ({ aud: CID, iss: 'https://accounts.google.com', sub: SUB, email: 'chu@example.com', email_verified: true, name: 'Chủ', exp: Math.floor(Date.now() / 1000) + 600, ...o });
  let app;
  before(async () => {
    jwks = createServer((req, res) => { hits++; seenUrls.push(req.url); res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' }); res.end(JSON.stringify({ keys: [jwk] })); });
    await new Promise(r => jwks.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${jwks.address().port}/certs`;
    app = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_UID: SUB, GOOGLE_JWKS_URL: url });
  });
  after(async () => { await app.close(); await new Promise(r => jwks.close(r)); });
  const login = token => app.call('POST', '/api/admin/auth/login', { body: { token } });
  test('token ký đúng => vào; khóa được cache (không tải lại mỗi lần)', async () => {
    const r = await login(sign(claims()));
    assert.equal(r.status, 200, JSON.stringify(r.json));
    await login(sign(claims()));
    assert.equal(hits, 1, 'JWKS cache theo max-age');
    assert.ok(seenUrls.every(u => !u.includes('eyJ')), 'ID token không nằm trên URL');
  });
  test('sửa payload, ký bằng khóa khác, alg none/HS256, kid lạ => 401', async () => {
    const good = sign(claims());
    const [h, , s] = good.split('.');
    assert.equal((await login(h + '.' + b64(claims({ sub: 'ke-gia' })) + '.' + s)).status, 401, 'payload bị sửa');
    assert.equal((await login(sign(claims(), { key: other.privateKey }))).status, 401, 'khóa khác');
    assert.equal((await login(b64({ alg: 'none', kid: 'k1' }) + '.' + b64(claims()) + '.x')).status, 401);
    assert.equal((await login(sign(claims(), { header: { alg: 'HS256', kid: 'k1' } }))).status, 401);
    assert.equal((await login(sign(claims(), { header: { alg: 'RS256', kid: 'k-la' } }))).status, 401);
  });
  test('aud khác, iss lạ, hết hạn, sub khác chủ => từ chối', async () => {
    assert.equal((await login(sign(claims({ aud: 'app-khac' })))).status, 401);
    assert.equal((await login(sign(claims({ iss: 'https://evil.example' })))).status, 401);
    assert.equal((await login(sign(claims({ exp: Math.floor(Date.now() / 1000) - 5 })))).status, 401);
    assert.equal((await login(sign(claims({ sub: '999' })))).status, 403);
  });
  test('prod luôn dùng JWKS của Google, không cho thay URL', () => {
    const c = loadConfig({ APP_MODE: 'prod', OWNER_UID: 'u', PUBLIC_BASE_URL: 'https://a', ADMIN_ORIGIN: 'https://b', GOOGLE_CLIENT_ID: 'c', GITHUB_DISABLED: 'true', GOOGLE_JWKS_URL: 'http://evil/certs' });
    assert.equal(c.googleJwksUrl, 'https://www.googleapis.com/oauth2/v3/certs');
  });
});

describe('Pha 1 · CORS khi admin ở origin khác', () => {
  test('mặc định cùng origin: không phát header CORS', async () => {
    const app = await boot();
    try {
      const r = await app.call('OPTIONS', '/api/admin/overview', { headers: { origin: 'http://127.0.0.1:4173', 'access-control-request-method': 'POST' } });
      assert.equal(r.headers.get('access-control-allow-origin'), null);
    } finally { await app.close(); }
  });
  test('API_BASE_URL khác ADMIN_ORIGIN: chỉ đúng ADMIN_ORIGIN, có credentials, không "*"', async () => {
    const app = await boot({ API_BASE_URL: 'https://api.example.org' });
    try {
      const ok = await app.call('OPTIONS', '/api/admin/overview', { headers: { origin: 'http://127.0.0.1:4173', 'access-control-request-method': 'POST' } });
      assert.equal(ok.status, 204);
      assert.equal(ok.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4173');
      assert.equal(ok.headers.get('access-control-allow-credentials'), 'true');
      assert.match(ok.headers.get('access-control-allow-headers'), /If-Match/);
      const evil = await app.call('OPTIONS', '/api/admin/overview', { headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } });
      assert.equal(evil.headers.get('access-control-allow-origin'), null);
      const get = await app.call('GET', '/api/admin/auth/config', { headers: { origin: 'http://127.0.0.1:4173' } });
      assert.equal(get.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4173');
    } finally { await app.close(); }
  });
});
