// DevOrbit · tests/hardening.test.js · M6.1 gia cố HTTP (Q02 Q11 Q12)
// Body UTF-8 qua nhiều chunk, giới hạn kích thước trả 413 thật, xác thực trước khi đọc body,
// giới hạn đăng nhập, header an toàn, ETag/304, nội dung lạ không thành mã chạy.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../apps/api/server.js';

let srv, close, base, dir, port, token;
const api = async (method, path, { body, raw, tok, headers = {} } = {}) => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}), ...headers }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, json, text, headers: res.headers };
};
// Gửi body thành từng mảnh byte tùy ý (cắt giữa ký tự nhiều byte).
const rawSend = (method, path, pieces, headers = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, method, path, headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked', ...headers } }, res => {
    let d = ''; res.on('data', c => d += c); res.on('end', () => resolve({ status: res.statusCode, text: d }));
  });
  req.on('error', reject);
  (async () => { for (const p of pieces) { req.write(p); await new Promise(r => setTimeout(r, 5)); } req.end(); })();
});
const rev = async id => (await api('GET', '/api/admin/drafts/' + id, { tok: token })).json.revision;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'devorbit-hard-'));
  ({ server: srv, close } = await start({ env: { APP_MODE: 'test', PORT: '0', ALLOWED_MEDIA_HOSTS: 'cdn.example.org' }, dbFile: join(dir, 'h.db'), seed: true }));
  port = srv.address().port; base = 'http://127.0.0.1:' + port;
  token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
});
after(async () => { await close(); rmSync(dir, { recursive: true, force: true }); });

describe('M6.1 body & giới hạn', () => {
  test('UTF-8 bị cắt giữa ký tự qua 2 chunk vẫn lưu đúng tiếng Việt', async () => {
    const bytes = Buffer.from(JSON.stringify({ slug: 'tieng-viet', content: { name: 'Ứng dụng Đẹp – thử' } }), 'utf8');
    const cut = bytes.indexOf(Buffer.from('Ứ')) + 1; // giữa 2 byte của "Ứ"
    const r = await rawSend('POST', '/api/admin/drafts', [bytes.subarray(0, cut), bytes.subarray(cut)], { authorization: 'Bearer ' + token });
    assert.equal(r.status, 201, r.text);
    const d = (await api('GET', '/api/admin/drafts/' + JSON.parse(r.text).id, { tok: token })).json;
    assert.equal(d.content.name, 'Ứng dụng Đẹp – thử');
  });
  test('quá giới hạn: client nhận được 413 (không bị cắt kết nối)', async () => {
    const ev = await api('POST', '/api/public/events', { raw: 'x'.repeat(3000) });
    assert.equal(ev.status, 413);
    const big = await api('POST', '/api/admin/drafts', { tok: token, raw: JSON.stringify({ slug: 'to', content: { name: 'x'.repeat(1_100_000) } }) });
    assert.equal(big.status, 413);
    assert.match(big.json.error, /quá lớn/);
    assert.equal((await api('GET', '/api/admin/drafts', { tok: token })).status, 200); // server vẫn sống
  });
  test('khách chưa đăng nhập gửi body lớn vào route quản trị: 401 ngay, không đọc body', async () => {
    const r = await api('POST', '/api/admin/drafts', { raw: JSON.stringify({ pad: 'x'.repeat(500_000) }) });
    assert.equal(r.status, 401);
  });
  test('URL sai cú pháp trả 400 và không làm sập máy chủ', async () => {
    const bad = await rawSend('GET', 'http://[bad', []);
    assert.equal(bad.status, 400);
    assert.equal((await api('GET', '/healthz')).status, 200);
  });
  test('đăng nhập: quá 20 lần/phút từ một địa chỉ => 429', async () => {
    const codes = [];
    for (let i = 0; i < 22; i++) codes.push((await api('POST', '/api/admin/auth/login', { body: { token: 'sai-' + i } })).status);
    assert.equal(codes.at(-1), 429);
    assert.equal(codes.filter(c => c === 429).length, 22 - 19); // 1 lần ở before() + 19 lần ở đây được qua
  });
});

describe('M6.1 header & cache', () => {
  test('header an toàn trên JSON, trang public, trang admin', async () => {
    for (const p of ['/api/public/projects', '/', '/admin']) {
      const r = await api('GET', p);
      assert.equal(r.headers.get('x-frame-options'), 'DENY', p);
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff', p);
      assert.equal(r.headers.get('cross-origin-opener-policy'), 'same-origin', p);
      assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/, p);
      assert.ok(!r.headers.get('strict-transport-security'), 'không bật HSTS khi không phải prod HTTPS');
    }
    assert.equal((await api('GET', '/api/admin/drafts', { tok: token })).headers.get('cache-control'), 'no-store');
    assert.equal((await api('GET', '/admin')).headers.get('referrer-policy'), 'no-referrer');
  });
  test('file tĩnh có ETag; gửi lại If-None-Match => 304 không body', async () => {
    for (const p of ['/public.css', '/public.js', '/app.js', '/admin']) {
      const a = await api('GET', p);
      const etag = a.headers.get('etag');
      assert.match(etag, /^"[\w-]{22}"$/, p);
      const b = await api('GET', p, { headers: { 'if-none-match': etag } });
      assert.equal(b.status, 304, p);
      assert.equal(b.text, '');
    }
    assert.equal((await api('GET', '/app.js')).headers.get('cache-control'), 'no-cache');
  });
});

describe('M6.1 nội dung lạ (Q12) & chuỗi mồi (Q11)', () => {
  test('HTML/Markdown/URL lạ trong bản duyệt không thành mã chạy trên trang public', async () => {
    const id = (await api('POST', '/api/admin/drafts', { tok: token, body: { slug: 'la', content: {
      name: '<img src=x onerror=alert(1)>', summary: '"><script>alert(1)</script>', features: ['[x](javascript:alert(1))'],
      faq: [{ q: '<svg onload=alert(1)>', a: '<iframe src=//evil.example>' }]
    } } })).json.id;
    const ap = await api('POST', `/api/admin/drafts/${id}/approve`, { tok: token, headers: { 'if-match': String(await rev(id)) } });
    assert.ok(ap.status < 300, ap.text);
    const page = (await api('GET', '/p/la/')).text;
    const body = page.slice(page.indexOf('<body'));
    assert.doesNotMatch(body, /<script>alert|<img src=x|<svg onload|<iframe src=\/\/evil|href="javascript:/i);
    assert.match(body, /&lt;img src=x onerror=alert\(1\)&gt;/);
    assert.doesNotMatch(page.slice(page.indexOf('ld+json'), page.indexOf('</script>', page.indexOf('ld+json'))), /<\/|<script|<img/i);
  });
  test('URL media lạ (http, host ngoài danh sách, javascript:) bị từ chối khi duyệt', async () => {
    for (const cover of ['http://cdn.example.org/a.png', 'https://evil.example/a.png', 'javascript:alert(1)']) {
      const id = (await api('POST', '/api/admin/drafts', { tok: token, body: { slug: 'm-' + Math.random().toString(36).slice(2, 8), content: { name: 'M', cover } } })).json.id;
      const r = await api('POST', `/api/admin/drafts/${id}/approve`, { tok: token, headers: { 'if-match': String(await rev(id)) } });
      assert.equal(r.status, 422, cover);
    }
  });
  test('file tĩnh phục vụ ra ngoài không có source map hay chuỗi bí mật', async () => {
    for (const p of ['/public.js', '/public.css', '/app.js', '/app.css', '/admin']) {
      const t = (await api('GET', p)).text;
      assert.doesNotMatch(t, /sourceMappingURL|ghp_[A-Za-z0-9]{20}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY/, p);
    }
  });
});
