// DevOrbit · tests/google.test.js · M8 đăng nhập Google (tokeninfo giả lập cục bộ, không gọi Google)
// Kiểm: aud phải là GOOGLE_CLIENT_ID, iss Google, còn hạn; khớp chủ theo sub (OWNER_UID) hoặc email đã xác minh (local);
// trang đăng nhập chỉ mở đúng URL GIS trong CSP; prod bắt buộc GOOGLE_CLIENT_ID, tự tạo hồ sơ chủ, từ chối token mock.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../apps/api/server.js';
import { loadConfig } from '../packages/domain/config.js';

const CID = '1234-abc.apps.googleusercontent.com';
const SUB = '109876543210';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const claims = (over = {}) => ({ aud: CID, iss: 'https://accounts.google.com', sub: SUB, email: 'chu@example.com', email_verified: 'true', name: 'Chủ', exp: String(Math.floor(Date.now() / 1000) + 600), ...over });
const tok = (over) => 'h.' + b64(claims(over)) + '.sig';

let info, infoUrl, hits = 0, dir;
before(async () => {
  // tokeninfo giả: giải mã phần giữa của "token"; token "bad.x.y" => 400 như Google khi token sai/hết hạn.
  // Pha 1: token gửi bằng POST form (không nằm trên URL) — server giả từ chối nếu token xuất hiện ở query.
  info = createServer((req, res) => {
    hits++;
    let raw = ''; req.on('data', c => raw += c); req.on('end', () => {
      if (new URL(req.url, 'http://x').searchParams.has('id_token')) { res.writeHead(400); return res.end('{"error":"token_in_url"}'); }
      const t = new URLSearchParams(raw).get('id_token') || '';
      if (t.startsWith('bad.')) { res.writeHead(400); return res.end('{"error":"invalid_token"}'); }
      try { res.writeHead(200, { 'content-type': 'application/json' }); res.end(Buffer.from(t.split('.')[1], 'base64url').toString()); }
      catch { res.writeHead(400); res.end('{}'); }
    });
  });
  await new Promise(r => info.listen(0, '127.0.0.1', r));
  infoUrl = `http://127.0.0.1:${info.address().port}/tokeninfo`;
  dir = mkdtempSync(join(tmpdir(), 'devorbit-google-'));
});
after(async () => { await new Promise(r => info.close(r)); rmSync(dir, { recursive: true, force: true }); });

async function boot(env) {
  const s = await start({ env: { APP_MODE: 'test', PORT: '0', GOOGLE_TOKENINFO_URL: infoUrl, ...env }, dbFile: join(dir, Math.random().toString(36).slice(2) + '.db'), seed: true });
  const base = 'http://127.0.0.1:' + s.server.address().port;
  const login = async token => { const r = await fetch(base + '/api/admin/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) }); return { status: r.status, json: await r.json() }; };
  return { ...s, base, login };
}

describe('M8 Google: xác minh ID token', () => {
  test('chưa cấu hình GOOGLE_CLIENT_ID => 401 rõ lý do; token mock local vẫn dùng được', async () => {
    const s = await boot({});
    try {
      const r = await s.login(tok());
      assert.equal(r.status, 401); assert.match(r.json.error, /GOOGLE_CLIENT_ID/);
      assert.equal((await s.login('devorbit-owner-token')).status, 200);
    } finally { await s.close(); }
  });
  test('khớp sub = OWNER_UID => phiên chủ, đọc được dữ liệu', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_UID: SUB });
    try {
      const r = await s.login(tok());
      assert.equal(r.status, 200, JSON.stringify(r.json));
      const ov = await fetch(s.base + '/api/admin/overview', { headers: { authorization: 'Bearer ' + r.json.sessionId } });
      assert.equal(ov.status, 200);
    } finally { await s.close(); }
  });
  test('token cấp cho app KHÁC (aud khác) bị từ chối dù đúng tài khoản', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_UID: SUB });
    try {
      const r = await s.login(tok({ aud: 'app-khac.apps.googleusercontent.com' }));
      assert.equal(r.status, 401); assert.match(r.json.error, /không cấp cho ứng dụng này/);
    } finally { await s.close(); }
  });
  test('iss lạ, hết hạn, token sai (tokeninfo 400), dạng hỏng => 401', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_UID: SUB });
    try {
      assert.equal((await s.login(tok({ iss: 'https://evil.example' }))).status, 401);
      assert.equal((await s.login(tok({ exp: String(Math.floor(Date.now() / 1000) - 5) }))).status, 401);
      assert.equal((await s.login('bad.x.y')).status, 401);
      const before = hits;
      assert.equal((await s.login('khong-phai-jwt')).status, 401);
      assert.equal((await s.login({ token: 'object' })).status, 401);
      assert.equal(hits, before, 'token hỏng bị chặn trước khi gọi Google');
    } finally { await s.close(); }
  });
  test('tài khoản Google khác => 403, báo UID để chủ cấu hình; không tạo phiên', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_UID: SUB });
    try {
      const r = await s.login(tok({ sub: '999', email: 'nguoi-la@example.com' }));
      assert.equal(r.status, 403); assert.match(r.json.error, /UID Google: 999/);
      assert.equal(r.json.sessionId, undefined);
    } finally { await s.close(); }
  });
  test('local chưa biết UID: OWNER_EMAIL khớp + email đã xác minh => vào; chưa xác minh/email khác => 403', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_EMAIL: 'Chu@Example.com' });
    try {
      assert.equal((await s.login(tok({ sub: '555' }))).status, 200);
      assert.equal((await s.login(tok({ sub: '555', email_verified: 'false' }))).status, 403);
      assert.equal((await s.login(tok({ sub: '555', email: 'khac@example.com' }))).status, 403);
    } finally { await s.close(); }
  });
  test('Google không phản hồi => 503 (không lộ chi tiết, không cho vào)', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID, OWNER_UID: SUB, GOOGLE_TOKENINFO_URL: 'http://127.0.0.1:9/tokeninfo' });
    try { assert.equal((await s.login(tok())).status, 503); } finally { await s.close(); }
  });
});

describe('M8 Google: trang đăng nhập', () => {
  test('/api/admin/auth/config công khai, chỉ có Client ID (không bí mật)', async () => {
    const s = await boot({ GOOGLE_CLIENT_ID: CID });
    try {
      const r = await fetch(s.base + '/api/admin/auth/config');
      assert.equal(r.status, 200);
      assert.deepEqual(await r.json(), { googleClientId: CID, mockLogin: true });
    } finally { await s.close(); }
  });
  test('có Google: CSP chỉ thêm đúng URL GIS, COOP cho popup, Referrer gửi origin; không có Google: giữ chặt', async () => {
    const on = await boot({ GOOGLE_CLIENT_ID: CID });
    const off = await boot({});
    try {
      const h1 = (await fetch(on.base + '/admin')).headers, h0 = (await fetch(off.base + '/admin')).headers;
      const csp = h1.get('content-security-policy');
      assert.match(csp, /script-src 'self' https:\/\/accounts\.google\.com\/gsi\/client;/);
      assert.match(csp, /frame-src https:\/\/accounts\.google\.com\/gsi\/;/);
      assert.match(csp, /connect-src 'self' https:\/\/accounts\.google\.com\/gsi\/;/);
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/);
      assert.equal(h1.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
      assert.equal(h1.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.doesNotMatch(h0.get('content-security-policy'), /google/);
      assert.equal(h0.get('cross-origin-opener-policy'), 'same-origin');
      assert.equal(h0.get('referrer-policy'), 'no-referrer');
      // Trang công khai không bị nới theo
      assert.doesNotMatch((await fetch(on.base + '/')).headers.get('content-security-policy') || '', /accounts\.google/);
    } finally { await on.close(); await off.close(); }
  });
});

describe('M8 Google: prod', () => {
  const PROD = { APP_MODE: 'prod', OWNER_UID: SUB, PUBLIC_BASE_URL: 'https://owner.github.io/DevOrbit/', ADMIN_ORIGIN: 'https://admin.example.org', GOOGLE_CLIENT_ID: CID, GITHUB_DISABLED: 'true', PORT: '0' };
  test('thiếu GOOGLE_CLIENT_ID => từ chối khởi động', () => {
    assert.throws(() => loadConfig({ ...PROD, GOOGLE_CLIENT_ID: '' }), /GOOGLE_CLIENT_ID/);
  });
  test('prod: tự tạo hồ sơ chủ theo OWNER_UID, không nhận token mock, không cho thay endpoint tokeninfo', async () => {
    const s = await start({ env: { ...PROD, GOOGLE_TOKENINFO_URL: infoUrl }, dbFile: join(dir, 'prod.db') });
    try {
      assert.equal(s.config.googleTokenInfoUrl, '', 'prod luôn dùng Google thật');
      const base = 'http://127.0.0.1:' + s.server.address().port;
      const cfg = await (await fetch(base + '/api/admin/auth/config')).json();
      assert.deepEqual(cfg, { googleClientId: CID, mockLogin: false });
      const r = await fetch(base + '/api/admin/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"token":"devorbit-owner-token"}' });
      assert.equal(r.status, 401);
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(join(dir, 'prod.db'), { readOnly: true });
      try { assert.ok(db.prepare('SELECT 1 x FROM owner WHERE id = ?').get(SUB)); } finally { db.close(); }
    } finally { await s.close(); }
  });
});
