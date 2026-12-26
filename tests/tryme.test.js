import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp, start } from '../apps/api/server.js';
import { loadConfig } from '../packages/domain/config.js';
import { scanArtifactFiles } from '../apps/ops/ops.js';
import { minifyCss, minifyHtml } from '../packages/domain/minify.js';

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
    const atlas304 = await fetch(base + '/assets/tryme/pet-atlas.png', { headers: { 'if-none-match': atlasEtag } });
    assert.equal(atlas304.status, 304);

    // Kiểm tra server nén gzip + Vary + ETag 304 chuẩn khi trình duyệt chấp nhận gzip
    const gzRes = await fetch(base + '/tryme.js', { headers: { 'accept-encoding': 'gzip' } });
    assert.equal(gzRes.status, 200);
    assert.equal(gzRes.headers.get('content-encoding'), 'gzip');
    assert.match(gzRes.headers.get('vary') || '', /Accept-Encoding/i);
    const gzEtag = gzRes.headers.get('etag');
    assert.match(gzEtag, /^"[\w-]{22}"$/);
    const gz304 = await fetch(base + '/tryme.js', { headers: { 'accept-encoding': 'gzip', 'if-none-match': gzEtag } });
    assert.equal(gz304.status, 304);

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

test('minifyHtml và minifyCss bảo toàn thẻ thô/calc/chuỗi và giảm khoảng trắng thừa', () => {
  const html = '<!-- comment -->\n  <div>\n    <p>A</p>\n    <pre>  keep\n    indent  </pre>\n    <script>const x = "  a  ";</script>\n  </div>\n';
  const mHtml = minifyHtml(html);
  assert.ok(!mHtml.includes('<!-- comment -->'));
  assert.ok(mHtml.includes('<pre>  keep\n    indent  </pre>'));
  assert.ok(mHtml.includes('<script>const x = "  a  ";</script>'));

  const css = '/* cmt */ .a { width: calc(100% - 16px); content: "/* giữ */"; color: #fff; }';
  const mCss = minifyCss(css);
  assert.equal(mCss, '.a{width: calc(100% - 16px);content: "/* giữ */";color: #fff}');
});
