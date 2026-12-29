import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp, start } from '../apps/api/server.js';
import { loadConfig } from '../packages/domain/config.js';
import { scanArtifactFiles } from '../apps/ops/ops.js';
import { minifyCss, minifyHtml, minifyJs } from '../packages/domain/minify.js';
import { penalty } from '../packages/domain/qr.js';

test('TRYME: tuyến /try/ và /en/try/ hoạt động, lazy-load riêng biệt, không rò vào trang chủ', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-tryme-'));
  const { server, close } = await start({
    env: { APP_MODE: 'test', PORT: '0', PUBLIC_BASE_URL: 'https://example.test/DevOrbit' },
    dbFile: join(dir, 't.db'),
    seed: true
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const get = async (path) => {
    const res = await fetch(base + path, { redirect: 'manual' });
    return { status: res.status, headers: res.headers, text: await res.text() };
  };
  try {
    const home = await get('/');
    assert.equal(home.status, 200);
    assert.doesNotMatch(home.text, /tryme\.js/);
    assert.doesNotMatch(home.text, /tryme\.css/);

    const vi = await get('/try/');
    assert.equal(vi.status, 200);
    assert.match(vi.text, /<tryme-stage\b/);
    assert.match(vi.text, /tryme\.js/);
    assert.match(vi.text, /tryme\.css/);
    assert.match(vi.text, /assets\/tryme\/pet-atlas\.png/);
    assert.doesNotMatch(vi.text, /\bstyle\s*=\s*["']/);

    const en = await get('/en/try/');
    assert.equal(en.status, 200);
    assert.match(en.text, /lang="en"/);
    assert.match(en.text, /<tryme-stage\b/);

    const redir = await get('/try?app=piewheel');
    assert.equal(redir.status, 301);
    assert.equal(redir.headers.get('location'), 'https://example.test/DevOrbit/try/?app=piewheel');

    const atlas = await fetch(base + '/assets/tryme/pet-atlas.png');
    assert.equal(atlas.status, 200);
    assert.equal(atlas.headers.get('content-type'), 'image/png');
    const atlasEtag = atlas.headers.get('etag');
    assert.match(atlasEtag, /^"[\w-]{22}"$/);
    const atlas304 = await fetch(base + '/assets/tryme/pet-atlas.png', { headers: { 'if-none-match': `W/${atlasEtag}` } });
    assert.equal(atlas304.status, 304);
    assert.equal(atlas304.headers.get('content-length'), null);
    assert.equal(atlas304.headers.get('content-type'), null);

    // Kiểm tra ?v= cache-busting trên pet-atlas.png trả về Cache-Control immutable
    const atlasMatch = /atlas-url="[^"]*pet-atlas\.png\?v=([0-9a-f]{8})"/.exec(vi.text);
    assert.ok(atlasMatch, 'atlas-url phải gắn ?v=<hash8>');
    const atlasPinned = await fetch(base + '/assets/tryme/pet-atlas.png?v=' + atlasMatch[1]);
    assert.equal(atlasPinned.status, 200);
    assert.match(atlasPinned.headers.get('cache-control') || '', /immutable/);

    // Kiểm tra server nén gzip + Vary + ETag 304 chuẩn (kể cả khi không nén hoặc gzip;q=0)
    const plainRes = await fetch(base + '/tryme.js', { headers: { 'accept-encoding': 'gzip;q=0' } });
    assert.equal(plainRes.status, 200);
    assert.equal(plainRes.headers.get('content-encoding'), null);
    assert.match(plainRes.headers.get('vary') || '', /Accept-Encoding/i);

    const gzRes = await fetch(base + '/tryme.js', { headers: { 'accept-encoding': 'gzip' } });
    assert.equal(gzRes.status, 200);
    assert.equal(gzRes.headers.get('content-encoding'), 'gzip');
    assert.match(gzRes.headers.get('vary') || '', /Accept-Encoding/i);
    const gzEtag = gzRes.headers.get('etag');
    assert.match(gzEtag, /^"[\w-]{22}"$/);
    const gz304 = await fetch(base + '/tryme.js', { headers: { 'accept-encoding': 'gzip', 'if-none-match': `"other", ${gzEtag}` } });
    assert.equal(gz304.status, 304);
    assert.equal(gz304.headers.get('content-length'), null);

    const sm = await get('/sitemap.xml');
    assert.match(sm.text, /\/try\/<\/loc>/);
    assert.match(sm.text, /\/en\/try\/<\/loc>/);
  } finally {
    await close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('TRYME: buildStaticSite đóng gói đủ try/index.html, tryme.js, tryme.css, pet-atlas.png và vượt qua scanArtifactFiles', async () => {
  const config = loadConfig({ APP_MODE: 'test', PUBLIC_BASE_URL: 'https://example.test/DevOrbit' });
  const app = createApp(config, { dbFile: ':memory:', seed: true, resumeSync: false });
  try {
    const { files } = app.buildStaticSite();
    assert.ok(files.has('try/index.html'));
    assert.ok(files.has('en/try/index.html'));
    assert.ok(files.has('tryme.js'));
    assert.ok(files.has('tryme.css'));
    assert.ok(files.has('assets/tryme/pet-atlas.png'));
    const problems = scanArtifactFiles(files);
    assert.deepEqual(problems, []);
  } finally {
    app.closeStore();
  }
});

test('minifyHtml, minifyCss, minifyJs và QR penalty xử lý đúng mọi trường hợp biên', () => {
  const html = '<!-- <script>fake</script> -->\r\n  <div>\r\n    <p>A</p>\r\n    <pre>  keep\n    indent  </pre>\r\n    <script>const x = "  a  ";</script>\r\n  </div>\r\n';
  const mHtml = minifyHtml(html);
  assert.ok(!mHtml.includes('fake'));
  assert.ok(mHtml.includes('<pre>  keep\n    indent  </pre>'));
  assert.ok(mHtml.includes('<script>const x = "  a  ";</script>'));

  const css = '/* cmt */ .a/*x*/.b { width: calc(100% - 16px); content: "/* giữ */"; color: #fff; }';
  const mCss = minifyCss(css);
  assert.equal(mCss, '.a.b{width: calc(100% - 16px);content: "/* giữ */";color: #fff}');

  // Backtick nằm trong chuỗi hoặc comment cuối dòng không làm đảo trạng thái template literal
  const js = "  const q = '`';\n  // bỏ dòng này\n  const y = 1; // comment `\n  // cũng bỏ\n  f(q, y);\n";
  assert.equal(minifyJs(js), "const q = '`';\nconst y = 1; // comment `\nf(q, y);\n");

  // QR penalty quy tắc 4 không âm khi tỷ lệ dark = đúng 50%
  const balanced = [
    [true, false, true, false],
    [false, true, false, true],
    [true, false, true, false],
    [false, true, false, true]
  ];
  assert.equal(penalty(balanced), 0);
});

test('DevOrbit nâng cấp: bảng so sánh /c/windows/, hướng dẫn PowerShell SHA-256 ở #tai, liên kết dynamic-island-windows và gzip response cache', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-upg-'));
  const { server, close } = await start({
    env: { APP_MODE: 'test', PORT: '0', PUBLIC_BASE_URL: 'https://example.test/DevOrbit', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org' },
    dbFile: join(dir, 't.db'),
    seed: true
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (m, p, body, h = {}) => {
    const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...h }, body: body !== undefined ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json() };
  };
  try {
    const tok = (await call('POST', '/api/admin/auth/login', { token: 'devorbit-owner-token' })).json.sessionId;
    const A = { authorization: 'Bearer ' + tok };
    const mk = async (slug, name, file) => {
      const created = await call('POST', '/api/admin/drafts', {
        slug,
        content: {
          name, summary: 'Mô tả ' + name, platform: 'windows', status: 'released', stack: ['Rust', 'Win32'],
          downloads: [{ os: 'windows', arch: 'x64', version: '1.10.0', channel: 'stable', date: '2026-12-12', size: 123456, url: 'https://dl.example.org/' + file, sha256: 'a'.repeat(64) }]
        }
      }, A);
      const d = (await call('GET', '/api/admin/drafts/' + created.json.id, undefined, A)).json;
      await call('POST', `/api/admin/drafts/${d.id}/approve`, {}, { ...A, 'if-match': String(d.revision) });
    };
    await mk('piewheel', 'PieWheel', 'PieWheel-x64.exe');
    await mk('dynamic-island-windows', 'Dynamic Island Windows', 'Dynamic-Island-Windows-v1.10.0-x64.exe');

    // /c/windows/ hiển thị bảng so sánh nhanh + nén gzip qua pubRespCache
    const winRes = await fetch(base + '/c/windows/', { headers: { 'accept-encoding': 'gzip' } });
    assert.equal(winRes.status, 200);
    assert.equal(winRes.headers.get('content-encoding'), 'gzip');
    assert.match(winRes.headers.get('vary') || '', /Accept-Encoding/i);
    const winHtml = await winRes.text();
    assert.match(winHtml, /class="win-compare"/);
    assert.match(winHtml, /Dynamic Island Windows/);
    assert.match(winHtml, /\/try\/\?app=piewheel/);
    assert.doesNotMatch(winHtml, /\?app=dynamic-island/);

    // /p/dynamic-island-windows/ không còn nút TRYME (bản mô phỏng đã bỏ viên thuốc cũ), vẫn có hướng dẫn 2 bước SmartScreen + lệnh Get-FileHash PowerShell
    const diHtml = await (await fetch(base + '/p/dynamic-island-windows/')).text();
    assert.doesNotMatch(diHtml, /try-sandbox|\?app=dynamic-island/);
    const pwHtml = await (await fetch(base + '/p/piewheel/')).text();
    assert.match(pwHtml, /class="btn ghost try-sandbox" href="[^"]*\/try\/\?app=piewheel"/);
    assert.match(diHtml, /class="verify-guide"/);
    assert.match(diHtml, /Get-FileHash -LiteralPath &#39;\.\\Dynamic-Island-Windows-v1\.10\.0-x64\.exe&#39; -Algorithm SHA256/);
    assert.match(diHtml, /class="copy-ps-sha"/);

    // /try/ trỏ CTA của PieWheel về /p/piewheel/#tai và KHÔNG lộ URL repo riêng tư Desktop-Pet
    const tryHtml = await (await fetch(base + '/try/')).text();
    assert.match(tryHtml, /\/p\/piewheel\/#tai/);
    assert.match(tryHtml, /id="tryme-config">(?:(?!<\/script>).)*<\/script>/s);
    assert.doesNotMatch(tryHtml.match(/id="tryme-config">(.*?)<\/script>/s)[1], /dynamic-island/);
    assert.doesNotMatch(tryHtml, /thanhlampro1012\/Desktop-Pet/i);

    // Gọi lại trang / khi DB đổi phải vô hiệu hóa pubRespCache đúng lúc
    const before = await (await fetch(base + '/')).text();
    assert.ok(!before.includes('App Mới Cache'));
    await mk('app-moi-cache', 'App Mới Cache', 'AppMoi.exe');
    const after = await (await fetch(base + '/')).text();
    assert.ok(after.includes('App Mới Cache'));
  } finally {
    await close();
    rmSync(dir, { recursive: true, force: true });
  }
});
