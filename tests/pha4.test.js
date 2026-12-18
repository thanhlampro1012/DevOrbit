// Pha 4 — giao diện public: không chặn vẽ, ưu tiên ảnh đầu, tìm theo công nghệ, chip lọc, breadcrumb + JSON-LD,
// nút chép SHA-256, trạng thái trống có lối ra, minify nhẹ khi build tĩnh (?v= khớp đúng tệp đóng gói).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { start } from '../apps/api/server.js';
import { buildArtifact } from '../apps/ops/ops.js';
import { minifyCss, minifyJs } from '../packages/domain/minify.js';

const BASE = 'https://me.github.io/DevOrbit';
const ENV = { APP_MODE: 'test', PORT: '0', SITE_AUTHOR: 'Tác giả', ALLOWED_MEDIA_HOSTS: 'cdn.example.org', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org', PUBLIC_BASE_URL: BASE };
const SHA = 'b'.repeat(64);
const sha8 = t => createHash('sha256').update(t).digest('hex').slice(0, 8);

describe('Pha 4 · trang public', () => {
  let dir, app, base, api;
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'devorbit-p4-'));
    app = await start({ env: ENV, dbFile: join(dir, 't.db'), seed: true });
    base = 'http://127.0.0.1:' + app.server.address().port;
    api = async (method, path, { body, token, headers = {} } = {}) => {
      const res = await fetch(base + path, { method, redirect: 'manual', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch { /* html */ }
      return { status: res.status, json, text };
    };
    const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
    const publish = async (slug, content) => {
      const id = (await api('POST', '/api/admin/drafts', { token, body: { slug, content: { summary: 'Tóm tắt ' + slug, body: 'Mô tả đủ dài cho trang.', ...content } } })).json.id;
      const rev = (await api('GET', '/api/admin/drafts/' + id, { token })).json.revision;
      assert.equal((await api('POST', `/api/admin/drafts/${id}/approve`, { token, headers: { 'if-match': String(rev) } })).status, 201);
    };
    await publish('rust-tool', { name: 'Công cụ Rust', platform: 'windows', stack: ['Rust', 'Win32'], featured: true, cover: 'https://cdn.example.org/r.png',
      downloads: [{ os: 'windows', arch: 'x64', version: '1.0.0', channel: 'stable', url: 'https://dl.example.org/r.exe', sha256: SHA, size: 1024, date: '2026-12-01' }] });
    await publish('godot-game', { name: 'Trò chơi', platform: 'game', stack: ['Godot 4', 'GDScript'], cover: 'https://cdn.example.org/g.png' });
    await publish('dotnet-app', { name: 'Ứng dụng WPF', platform: 'windows', stack: ['C# / .NET 8', 'WPF'] });
  });
  after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });
  const visible = html => [...html.matchAll(/<li class="card[^"]*" data-k="[^"]*">\s*<div class="media">[\s\S]*?<h3><a href="[^"]*\/p\/([^/]+)\//g)].map(m => m[1]);

  test('public.js không chặn vẽ; pagereveal/pageswap (bắt reject chuyển cảnh) nằm trong theme.js chặn nhỏ', async () => {
    const page = (await api('GET', '/p/rust-tool/')).text;
    assert.doesNotMatch(page, /blocking="render"/);
    assert.match(page, /<script src="[^"]*\/theme\.js\?v=[0-9a-f]{8}"><\/script><script src="[^"]*\/public\.js\?v=[0-9a-f]{8}" defer><\/script>/);
    const theme = (await api('GET', '/theme.js')).text, pub = (await api('GET', '/public.js')).text;
    assert.match(theme, /addEventListener\('pagereveal'/);
    assert.match(theme, /addEventListener\('pageswap'/);
    assert.match(theme, /\.catch\(function \(\) \{\}\)/);
    assert.doesNotMatch(pub, /addEventListener\('page(reveal|swap)'/);
    assert.ok(Buffer.byteLength(minifyJs(theme)) < 2048, 'theme.js (chặn vẽ) vẫn rất nhỏ');
  });

  test('ảnh đầu được ưu tiên (fetchpriority=high), ảnh thẻ/thumbnail giải mã bất đồng bộ', async () => {
    const detail = (await api('GET', '/p/rust-tool/')).text;
    assert.match(detail, /<img src="https:\/\/cdn\.example\.org\/r\.png" class="cover" alt="[^"]+" fetchpriority="high"/);
    const home = (await api('GET', '/')).text;
    assert.equal((home.match(/fetchpriority="high"/g) || []).length, 1, 'trang chủ: chỉ ảnh poster nổi bật đầu tiên');
    assert.match(home, /<div class="media"><img src="https:\/\/cdn\.example\.org\/r\.png" alt="" fetchpriority="high"/);
    const cards = [...home.matchAll(/<li class="card[^>]*><div class="media"><img [^>]*>/g)].map(m => m[0]);
    assert.ok(cards.length >= 2 && cards.every(c => /decoding="async"/.test(c) && /loading="lazy"/.test(c)), 'ảnh card lazy + decoding async');
  });

  test('tìm theo công nghệ (stack): "Rust", "Godot", ".NET", "TypeScript" — cả máy chủ (?q=) lẫn chỉ mục data-k', async () => {
    const home = (await api('GET', '/')).text;
    const keys = Object.fromEntries([...home.matchAll(/data-k="([^"]*)"[^>]*>\s*<div class="media">[\s\S]*?\/p\/([^/]+)\//g)].map(m => [m[2], m[1]]));
    assert.match(keys['rust-tool'], /rust/);
    assert.match(keys['godot-game'], /godot/);
    assert.match(keys['dotnet-app'], /\.net/);
    assert.match(keys['dotnet-app'], /c# \/ \.net/, 'tên chuẩn của chip có trong chỉ mục');
    assert.deepEqual(visible((await api('GET', '/?q=Rust')).text), ['rust-tool']);
    assert.deepEqual(visible((await api('GET', '/?q=godot')).text), ['godot-game']);
    assert.deepEqual(visible((await api('GET', '/?q=.NET')).text), ['dotnet-app']);
    assert.match((await api('GET', '/?q=TypeScript')).text, /<p class="empty">/);
  });

  test('chip "Công nghệ đã dùng" mang data-q (JS biến thành nút lọc); gợi ý ẩn khi tắt JS', async () => {
    const home = (await api('GET', '/')).text;
    const about = home.match(/<section class="about"[^>]*>([\s\S]*?)<\/section>/)[1];
    assert.match(about, /<p class="tech-hint" hidden>/);
    for (const n of ['Rust', 'Godot', 'C# \\/ \\.NET', 'WPF']) assert.match(about, new RegExp(`<li data-q="${n}">`));
    assert.doesNotMatch(about, /<button/, 'không có nút khi tắt JS');
    // Bấm chip = điền đúng tên chip => máy chủ lọc ra đúng sản phẩm (cùng chỉ mục với JS)
    assert.deepEqual(visible((await api('GET', '/?q=' + encodeURIComponent('C# / .NET'))).text), ['dotnet-app']);
  });

  test('ô tìm: nút × ẩn sẵn có tên truy cập; trạng thái trống có lối "Hiện tất cả" (link thật khi tắt JS)', async () => {
    const r = (await api('GET', '/?q=khongco')).text;
    assert.match(r, /<button type="button" class="q-clear" aria-label="Xóa từ khóa" title="Xóa từ khóa" hidden><svg viewBox="0 0 24 24" aria-hidden="true"/);
    assert.match(r, /<p class="empty">Chưa có sản phẩm phù hợp\. <a class="btn ghost show-all" href="https:\/\/me\.github\.io\/DevOrbit\/#danh-muc">Xóa bộ lọc · Hiện tất cả<\/a><\/p>/);
    assert.match((await api('GET', '/en/?q=khongco')).text, /class="btn ghost show-all" href="https:\/\/me\.github\.io\/DevOrbit\/en\/#danh-muc">Clear filters · Show all</);
  });

  test('breadcrumb: nav có ngữ nghĩa + JSON-LD BreadcrumbList (VI/EN), khối SoftwareApplication giữ nguyên', async () => {
    const vi = (await api('GET', '/p/godot-game/')).text;
    assert.match(vi, /<nav class="crumb" aria-label="Vị trí trang"><ol><li><a href="https:\/\/me\.github\.io\/DevOrbit\/">Trang chủ<\/a><\/li><li><a href="https:\/\/me\.github\.io\/DevOrbit\/c\/game\/">Game<\/a><\/li><li><span aria-current="page">Trò chơi<\/span><\/li><\/ol><\/nav>/);
    const lds = [...vi.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(m => JSON.parse(m[1]));
    assert.deepEqual(lds.map(x => x['@type']), ['SoftwareApplication', 'BreadcrumbList']);
    assert.deepEqual(lds[1].itemListElement.map(x => [x.position, x.name, x.item]), [
      [1, 'Trang chủ', BASE + '/'], [2, 'Game', BASE + '/c/game/'], [3, 'Trò chơi', BASE + '/p/godot-game/']]);
    const en = (await api('GET', '/en/p/godot-game/')).text;
    assert.match(en, /<nav class="crumb" aria-label="Breadcrumb"><ol><li><a href="https:\/\/me\.github\.io\/DevOrbit\/en\/">Home<\/a>/);
    assert.match(en, /"item":"https:\/\/me\.github\.io\/DevOrbit\/en\/c\/game\/"/);
  });

  test('nút chép SHA-256 cạnh mã băm (ẩn khi tắt JS, có vùng aria-live); nút chia sẻ có nhãn dự phòng', async () => {
    const r = (await api('GET', '/p/rust-tool/')).text;
    assert.match(r, new RegExp(`<code class="sha">${SHA}</code> <button type="button" class="copy-sha" data-sha="${SHA}" data-done="Đã chép" data-sel="[^"]+" hidden><svg[^>]*aria-hidden="true"[\\s\\S]*?</svg><span aria-live="polite">Chép SHA-256</span></button>`));
    assert.match(r, /class="share-btn"[^>]*data-done="Đã sao chép" data-sel="[^"]+" aria-live="polite" hidden>/);
    assert.match((await api('GET', '/en/p/rust-tool/')).text, /<span aria-live="polite">Copy SHA-256<\/span>/);
  });

  test('build tĩnh: CSS/JS minify nhẹ, ?v= khớp ĐÚNG tệp đóng gói; máy chủ dev giữ ?v= của tệp gốc', async () => {
    const { dir: art } = buildArtifact({ dbFile: join(dir, 't.db'), env: ENV, outDir: join(dir, 'arts') });
    const site = join(art, 'site');
    const css = readFileSync(join(site, 'public.css'), 'utf8'), js = readFileSync(join(site, 'public.js'), 'utf8'), theme = readFileSync(join(site, 'theme.js'), 'utf8');
    const src = f => readFileSync(join('apps/public', f), 'utf8');
    assert.ok(css.length < src('public.css').length * 0.9 && !css.includes('/*'), 'CSS bỏ chú thích');
    assert.ok(js.length < src('public.js').length * 0.9 && !/^\s*\/\//m.test(js), 'JS bỏ dòng chú thích');
    new Script(js); new Script(theme); // vẫn là JS hợp lệ
    const html = readFileSync(join(site, 'p/rust-tool/index.html'), 'utf8');
    for (const [f, t] of [['public.css', css], ['public.js', js], ['theme.js', theme]]) assert.ok(html.includes(`/${f}?v=${sha8(t)}`), f + ' ?v= = hash tệp đóng gói');
    const dev = (await api('GET', '/p/rust-tool/')).text;
    assert.ok(dev.includes('/public.css?v=' + sha8(src('public.css'))), 'sau build, máy chủ dev vẫn dùng ?v= của tệp gốc');
  });

  test('minifyCss không đụng chuỗi (data: URI), giữ nguyên số luật; minifyJs giữ // trong chuỗi', () => {
    const css = '/* c */ a , b { color : red ; }\n.x::after { content:"/* giữ */ ;  {"; background:url("data:image/svg+xml,%3Csvg  a=\'1\'%3E"); }\n@media (min-width:640px) { .y { margin : 0 } }';
    const m = minifyCss(css);
    assert.equal(m, 'a , b{color : red}.x::after{content:"/* giữ */ ;  {";background:url("data:image/svg+xml,%3Csvg  a=\'1\'%3E")}@media (min-width:640px){.y{margin : 0}}');
    assert.equal(minifyJs("  // bỏ\n  var u = 'https://x'; // giữ\n\n  f();\n"), "var u = 'https://x'; // giữ\nf();\n");
  });

  test('minify JS giữ nguyên template literal nhiều dòng (thụt lề, dòng trống, "//" là nội dung)', () => {
    const src = "  // chú thích có ` lẻ\n  const h = `<ul>\n    <li>a</li>\n\n    // không phải chú thích\n  </ul>`;\n    g(`một dòng`);\n";
    const m = minifyJs(src);
    assert.equal(m, "const h = `<ul>\n    <li>a</li>\n\n    // không phải chú thích\n  </ul>`;\ng(`một dòng`);\n");
    // Kết quả chạy được và chuỗi y hệt bản gốc.
    const evalH = code => { const o = {}; new Script(code.replace('const h', 'o.h').replace(/g\(.*\);/, '')).runInNewContext({ o }); return o.h; };
    assert.equal(evalH(m), evalH(src));
  });
});
