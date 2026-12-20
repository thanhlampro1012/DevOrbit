// Pha 3 — bảo toàn nội dung (ảnh đóng gói trong artifact), video ghim commit, SEO (/p/<slug>/), cache-busting,
// 404 không canonical, meta CSP bản tĩnh, LINK_CHECK_REAL, checker HTTP (MIME/kích thước/byte đầu), check-links, smoke.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { start, createApp } from '../apps/api/server.js';
import { loadConfig } from '../packages/domain/config.js';
import { createHttpLinkChecker, createMockLinkChecker } from '../packages/domain/adapters.js';
import { packStaticMedia, isPinnedVideoUrl, sniffImage, gitMediaResolver } from '../packages/domain/media-pack.js';
import { spawnSync } from 'node:child_process';
import { buildArtifact, verifyArtifact, approveArtifact, deployArtifact, smoke, checkPublicLinks, scanArtifactFiles } from '../apps/ops/ops.js';

const sha = b => createHash('sha256').update(b).digest('hex');
const JPG = tag => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('jpg-' + tag)]);
const WEBP = tag => Buffer.concat([Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'), Buffer.from('vp8-' + tag)]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(8)]);
const MEDIA_BASE = 'https://cdn.example.org/media/';
const BASE = 'https://me.github.io/DevOrbit';
const ENV = { APP_MODE: 'test', PORT: '0', SITE_AUTHOR: 'Tác giả', ALLOWED_MEDIA_HOSTS: 'cdn.example.org,cdn.jsdelivr.net', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org', PUBLIC_BASE_URL: BASE, MEDIA_BASE };

async function boot(dir, extra = {}) {
  const dbFile = join(dir, 't.db');
  const { server, close } = await start({ env: { ...ENV, ...extra }, dbFile, seed: true });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = async (method, path, { body, token, headers = {} } = {}) => {
    // Các bước build đồng bộ có thể vượt thời gian chờ của socket cũ khi CI chạy song song.
    const res = await fetch(base + path, { method, redirect: 'manual', headers: { connection: 'close', 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
  const t = { token };
  const rev = async id => (await api('GET', '/api/admin/drafts/' + id, t)).json.revision;
  return {
    api, token, dbFile, close,
    create: (slug, content = {}) => api('POST', '/api/admin/drafts', { ...t, body: { slug, content: { name: slug, summary: 'Tóm tắt ' + slug, body: 'Mô tả đủ dài cho trang.', ...content } } }),
    approve: async id => api('POST', `/api/admin/drafts/${id}/approve`, { ...t, headers: { 'if-match': String(await rev(id)) } }),
    published: async id => (await api('GET', '/api/admin/drafts/' + id, t)).json.revisions.find(r => r.state === 'published')
  };
}
const walk = d => readdirSync(d, { recursive: true }).map(String).map(p => p.split('\\').join('/'));

describe('Pha 3 · artifact đóng gói ảnh đã duyệt', () => {
  let dir, media, app, a, b;
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'devorbit-p3-'));
    media = join(dir, 'media');
    mkdirSync(join(media, 'covers'), { recursive: true }); mkdirSync(join(media, 'screens'), { recursive: true });
    writeFileSync(join(media, 'covers/a.jpg'), JPG('a1')); writeFileSync(join(media, 'covers/a-480.webp'), WEBP('a480'));
    writeFileSync(join(media, 'covers/a.webp'), WEBP('afull'));
    writeFileSync(join(media, 'screens/a-1.jpg'), JPG('s1'));
    writeFileSync(join(media, 'covers/b.jpg'), JPG('b1'));
    writeFileSync(join(media, 'variants.json'), JSON.stringify({ base: MEDIA_BASE, images: { 'covers/a.jpg': [480, 1600] } }));
    app = await boot(dir, { MEDIA_DIR: media, MEDIA_VARIANTS: join(media, 'variants.json') });
    const ca = await app.create('anh-a', { name: 'Sản phẩm A', platform: 'web', cover: MEDIA_BASE + 'covers/a.jpg', poster: MEDIA_BASE + 'screens/a-1.jpg', video: 'abcdefghijk', demo: 'https://dl.example.org/demo' }); a = ca.json.id;
    assert.equal((await app.approve(a)).status, 201);
    b = (await app.create('anh-b', { name: 'Sản phẩm B', platform: 'windows', cover: MEDIA_BASE + 'covers/b.jpg' })).json.id;
    assert.equal((await app.approve(b)).status, 201);
  });
  after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });
  const env = () => ({ ...ENV, MEDIA_DIR: media, MEDIA_VARIANTS: join(media, 'variants.json') });

  test('ảnh trùng bìa dùng chung srcset khi JPG và mọi cỡ WebP trùng byte, giữ nguyên tệp và URL cũ', () => {
    const stem = 'screens/clone';
    const originals = { '.jpg': JPG('a1'), '-480.webp': WEBP('a480'), '.webp': WEBP('afull') };
    writeFileSync(join(media, 'covers/a-1200.webp'), WEBP('a1200'));
    const picture = (name, sizes, extra = '') => {
      const url = MEDIA_BASE + name;
      return `<picture><source type="image/webp" srcset="${url}-480.webp 480w, ${extra}${url}.webp 1600w" sizes="${sizes}"><img src="${url}.jpg"></picture>`;
    };
    const cover = picture('covers/a', '526px', MEDIA_BASE + 'covers/a-1200.webp 1200w, ');
    const gallery = picture(stem, '94vw');
    for (const changed of ['', '.jpg', '-480.webp', '.webp']) {
      for (const [suffix, bytes] of Object.entries(originals)) {
        writeFileSync(join(media, stem + suffix), changed === suffix ? Buffer.concat([bytes, Buffer.from('x')]) : bytes);
      }
      const files = new Map([['p/a/index.html', cover + gallery], ['p/b/index.html', gallery]]);
      const meta = packStaticMedia(files, { base: BASE, mediaBase: MEDIA_BASE, mediaDir: media });
      const page = files.get('p/a/index.html');
      assert.equal(page.split('covers/a-1200.webp 1200w').length - 1, changed ? 1 : 2);
      assert.ok(page.includes(`sizes="94vw"><img src="${BASE}/assets/${stem}.jpg"`));
      assert.ok(files.get('p/b/index.html').includes('/screens/clone-480.webp 480w'));
      assert.equal(meta.images.length, 7);
      for (const img of meta.images) assert.equal(sha(files.get(img.path)), img.sha256);
    }
  });

  test('ảnh (JPG + WebP srcset) nằm trong assets/, HTML trỏ vào artifact, manifest + digest phủ cả media', () => {
    const { dir: art } = buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') });
    const site = join(art, 'site'), files = walk(site);
    for (const f of ['assets/covers/a.jpg', 'assets/covers/a-480.webp', 'assets/covers/a.webp', 'assets/screens/a-1.jpg', 'assets/covers/b.jpg']) assert.ok(files.includes(f), f);
    assert.deepEqual(readFileSync(join(site, 'assets/covers/a.jpg')), JPG('a1'));
    const html = readFileSync(join(site, 'p/anh-a/index.html'), 'utf8');
    assert.ok(html.includes(BASE + '/assets/covers/a.jpg') && html.includes(BASE + '/assets/covers/a-480.webp 480w'), 'src + srcset trỏ vào artifact');
    assert.ok(!files.filter(f => f.endsWith('.html')).some(f => readFileSync(join(site, f), 'utf8').includes(MEDIA_BASE)), 'không còn URL media gốc (nhánh main)');
    const meta = JSON.parse(readFileSync(join(art, 'artifact.json'), 'utf8'));
    for (const img of meta.media.images) assert.equal(meta.files.find(f => f.path === img.path)?.sha256, img.sha256, img.path);
    assert.ok(meta.files.some(f => f.path === 'assets/covers/a.jpg' && f.sha256 === sha(JPG('a1'))));
    assert.deepEqual(meta.media.streams, ['youtube:abcdefghijk']);
    verifyArtifact(art); // digest + quét: ảnh nhị phân được kiểm byte đầu, không lỗi
  });

  test('sửa ảnh trên "main" sau khi build: artifact đã build giữ nguyên byte; bản mới mang ảnh mới', () => {
    const { dir: old } = buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') });
    const before = readFileSync(join(old, 'site/assets/covers/a.jpg'));
    writeFileSync(join(media, 'covers/a.jpg'), JPG('a2-da-sua'));
    try {
      verifyArtifact(old); // vẫn khớp digest
      assert.deepEqual(readFileSync(join(old, 'site/assets/covers/a.jpg')), before);
      const { dir: neu } = buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') });
      assert.deepEqual(readFileSync(join(neu, 'site/assets/covers/a.jpg')), JPG('a2-da-sua'));
    } finally { writeFileSync(join(media, 'covers/a.jpg'), JPG('a1')); }
  });

  test('ảnh đã duyệt bị xóa khỏi media/ => build thất bại, nói rõ tệp (không đăng trang hỏng ảnh)', () => {
    const f = join(media, 'screens/a-1.jpg'), keep = readFileSync(f);
    rmSync(f);
    try { assert.throws(() => buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') }), /không có trong media\/: screens\/a-1\.jpg/); }
    finally { writeFileSync(f, keep); }
  });

  test('ảnh giả (HTML đổi đuôi .jpg) => build thất bại; quét artifact chặn tệp nhị phân lạ', () => {
    const f = join(media, 'covers/b.jpg');
    writeFileSync(f, '<html><script>alert(1)</script></html>');
    try { assert.throws(() => buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') }), /covers\/b\.jpg: nội dung .* không khớp đuôi \.jpg/); }
    finally { writeFileSync(f, JPG('b1')); }
    const probs = scanArtifactFiles([['assets/x.jpg', Buffer.from('<html>')], ['assets/y.exe', Buffer.from('MZ')], ['assets/ok.jpg', JPG('ok')]]);
    assert.equal(probs.length, 2, probs.join('; '));
  });

  test('gỡ sản phẩm B => artifact mới không còn ảnh nào của B', async () => {
    const result = await app.api('POST', `/api/admin/revisions/${(await app.published(b)).id}/withdraw`, { token: app.token });
    assert.equal(result.status, 200, result.text);
    const { dir: art } = buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') });
    const files = walk(join(art, 'site'));
    assert.ok(!files.includes('assets/covers/b.jpg'), 'không sót ảnh của sản phẩm đã gỡ');
    assert.ok(files.includes('assets/covers/a.jpg'));
    assert.ok(!files.some(f => f.startsWith('p/anh-b')));
  });

  test('smoke: media đóng gói khớp SHA; --check-external gọi checker cho link ngoài', async () => {
    const { dir: art } = buildArtifact({ dbFile: app.dbFile, env: env(), outDir: join(dir, 'arts') });
    approveArtifact(art, 'Chủ dự án (test)');
    const target = join(dir, 'staging');
    deployArtifact({ dir: art, target, dbFile: app.dbFile });
    const r = await smoke({ target, dbFile: app.dbFile });
    assert.ok(r.ok, JSON.stringify(r.failed));
    const calls = [];
    const fake = { name: 'fake', verified: false, async check(url, hosts, o) { calls.push([url, o?.kind]); return { state: 'ok', note: 'giả' }; } };
    const r2 = await smoke({ target, dbFile: app.dbFile, checkExternal: true, checker: fake, env: ENV });
    assert.ok(r2.ok && r2.checks > r.checks, 'thêm kiểm link ngoài');
    assert.ok(calls.some(([u, k]) => u === 'https://dl.example.org/demo' && k === 'link'), JSON.stringify(calls));
    // Sửa ảnh trong bản live => smoke phát hiện lệch SHA.
    writeFileSync(join(target, 'live/assets/covers/a.jpg'), JPG('bi-sua'));
    const r3 = await smoke({ target, dbFile: app.dbFile });
    assert.ok(!r3.ok && r3.failed.some(f => f.name.includes('assets/covers/a.jpg')));
  });
});

describe('Pha 3 · video ghim phiên bản (packStaticMedia)', () => {
  const page = v => new Map([['p/x/index.html', `<a data-video="${v}" href="${v}">v</a>`]]);
  test('video trỏ vào nhánh (MEDIA_BASE) => ghim jsDelivr @commit + MIME/kích thước/SHA-256', () => {
    const files = page(MEDIA_BASE + 'videos/demo.mp4');
    const resolver = { pin: rel => ({ url: 'https://cdn.jsdelivr.net/gh/o/r@' + 'a'.repeat(40) + '/media/' + rel, commit: 'a'.repeat(40), body: MP4 }) };
    const out = packStaticMedia(files, { base: BASE, mediaBase: MEDIA_BASE, mediaDir: '', resolver });
    assert.equal(out.videos.length, 1);
    assert.deepEqual({ ...out.videos[0], url: undefined }, { url: undefined, from: MEDIA_BASE + 'videos/demo.mp4', mime: 'video/mp4', bytes: MP4.length, sha256: sha(MP4), commit: 'a'.repeat(40) });
    assert.ok(files.get('p/x/index.html').includes('cdn.jsdelivr.net/gh/o/r@' + 'a'.repeat(40) + '/media/videos/demo.mp4'));
    assert.ok(!files.get('p/x/index.html').includes(MEDIA_BASE));
  });
  test('video ngoài không ghim => từ chối; @commit và GitHub Releases => nhận', () => {
    assert.throws(() => packStaticMedia(page('https://cdn.example.org/v/demo.mp4'), { base: BASE, mediaBase: MEDIA_BASE }), /không ghim phiên bản/);
    assert.throws(() => packStaticMedia(page('https://cdn.jsdelivr.net/gh/o/r@main/v.mp4'), { base: BASE, mediaBase: MEDIA_BASE }), /không ghim/);
    for (const u of ['https://cdn.jsdelivr.net/gh/o/r@8b2e553/media/v.mp4', 'https://github.com/o/r/releases/download/v1/v.mp4']) {
      assert.ok(isPinnedVideoUrl(u));
      assert.equal(packStaticMedia(page(u), { base: BASE, mediaBase: MEDIA_BASE }).videos[0].url, u);
    }
    assert.throws(() => packStaticMedia(page(MEDIA_BASE + 'videos/x.mp4'), { base: BASE, mediaBase: MEDIA_BASE }), /resolver git/);
  });
  test('gitMediaResolver (git thật, repo tạm): đã push => ghim commit; sửa dở hoặc chưa push => từ chối', () => {
    const d = mkdtempSync(join(tmpdir(), 'devorbit-git-'));
    const g = (cwd, ...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'init.defaultBranch=main', ...a], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    try {
      const remote = join(d, 'remote.git'), repo = join(d, 'repo');
      g(d, 'init', '-q', '--bare', remote); g(d, 'init', '-q', repo);
      mkdirSync(join(repo, 'media/videos'), { recursive: true });
      writeFileSync(join(repo, 'media/videos/v.mp4'), MP4);
      g(repo, 'add', '-A'); g(repo, 'commit', '-q', '-m', 'v'); g(repo, 'remote', 'add', 'origin', remote); g(repo, 'push', '-q', 'origin', 'main');
      g(repo, 'fetch', '-q', 'origin');
      const head = g(repo, 'rev-parse', 'HEAD');
      const r = gitMediaResolver({ repoDir: join(repo, 'media'), mediaBase: 'https://raw.githubusercontent.com/o/r/main/media/' });
      const pin = r.pin('videos/v.mp4');
      assert.equal(pin.url, `https://cdn.jsdelivr.net/gh/o/r@${head}/media/videos/v.mp4`);
      assert.deepEqual(pin.body, MP4);
      assert.deepEqual(r.read(pin.url).body, MP4);
      writeFileSync(join(repo, 'media/videos/v.mp4'), Buffer.concat([MP4, Buffer.from('x')]));
      assert.throws(() => r.pin('videos/v.mp4'), /đang sửa chưa commit/);
      g(repo, 'commit', '-q', '-am', 'v2');
      assert.throws(() => r.pin('videos/v.mp4'), /chưa có trên origin\/(HEAD|main)/);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
  test('đường dẫn ra ngoài media/ bị chặn', () => {
    const files = new Map([['index.html', `<img src="${MEDIA_BASE}../secret/a.jpg">`]]);
    assert.throws(() => packStaticMedia(files, { base: BASE, mediaBase: MEDIA_BASE, mediaDir: tmpdir() }), /đường dẫn lạ/);
  });
  test('nhận dạng ảnh theo byte đầu', () => {
    assert.equal(sniffImage(JPG('x')), 'image/jpeg');
    assert.equal(sniffImage(WEBP('x')), 'image/webp');
    assert.equal(sniffImage(Buffer.from('<svg onload=alert(1)>')), null);
  });
});

describe('Pha 3 · SEO: /p/<slug>/, cache-busting, 404, meta', () => {
  let dir, app;
  before(async () => {
    dir = mkdtempSync(join(tmpdir(), 'devorbit-p3s-'));
    app = await boot(dir);
    await app.approve((await app.create('seo-x', { name: 'SEO X', platform: 'web' })).json.id);
  });
  after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });

  test('/p/<slug> => 301 sang /p/<slug>/ (giữ query); /p/<slug>/ 200; cả /en/', async () => {
    const r = await app.api('GET', '/p/seo-x?utm_source=fb');
    assert.equal(r.status, 301);
    assert.equal(r.headers.get('location'), BASE + '/p/seo-x/?utm_source=fb');
    assert.equal((await app.api('GET', '/en/p/seo-x')).headers.get('location'), BASE + '/en/p/seo-x/');
    assert.equal((await app.api('GET', '/p/seo-x/')).status, 200);
    assert.equal((await app.api('GET', '/en/p/seo-x/')).status, 200);
  });
  test('sitemap, canonical, hreflang, og:url, JSON-LD, link chia sẻ và link nội bộ đều có / cuối', async () => {
    const sm = (await app.api('GET', '/sitemap.xml')).text;
    const prod = [...sm.matchAll(/<loc>([^<]+\/p\/[^<]+)<\/loc>/g)].map(m => m[1]);
    assert.ok(prod.length >= 2 && prod.every(u => u.endsWith('/')), prod.join(' '));
    const t = (await app.api('GET', '/p/seo-x/')).text;
    for (const re of [/rel="canonical" href="([^"]+)"/, /hreflang="en" href="([^"]+)"/, /og:url" content="([^"]+)"/, /"url":"([^"]+)"/, /data-url="([^"]+)"/])
      assert.match(t.match(re)?.[1] || '', /\/p\/seo-x\/$/, String(re));
    const home = (await app.api('GET', '/')).text;
    const links = [...home.matchAll(/href="([^"]*\/p\/[^"]*)"/g)].map(m => m[1]);
    assert.ok(links.length && links.every(u => /\/p\/[a-z0-9-]+\/(#.*)?$/.test(u)), links.join(' '));
    const share = (await app.api('GET', '/api/admin/drafts', { token: app.token })).json;
    assert.ok(share);
  });
  test('?v=<8 hex = SHA-256 nội dung> cho public.css / public.js / theme.js; đúng v => cache dài immutable', async () => {
    const t = (await app.api('GET', '/')).text;
    for (const f of ['public.css', 'public.js', 'theme.js']) {
      const v = t.match(new RegExp(f.replace('.', '\\.') + '\\?v=([0-9a-f]{8})'))?.[1];
      assert.equal(v, sha(readFileSync(join('apps/public', f))).slice(0, 8), f);
      const ok = await app.api('GET', `/${f}?v=${v}`);
      assert.equal(ok.status, 200);
      assert.match(ok.headers.get('cache-control'), /max-age=31536000, immutable/);
      assert.equal((await app.api('GET', `/${f}?v=00000000`)).headers.get('cache-control'), 'public, max-age=300');
    }
  });
  test('404: noindex, KHÔNG canonical/og:url; mọi trang có meta referrer', async () => {
    const nf = await app.api('GET', '/p/khong-co/');
    assert.equal(nf.status, 404);
    assert.match(nf.text, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(nf.text, /rel="canonical"|og:url/);
    for (const t of [nf.text, (await app.api('GET', '/')).text]) assert.match(t, /<meta name="referrer" content="strict-origin-when-cross-origin">/);
  });
  test('bản tĩnh: meta CSP (không frame-ancestors), sitemap/links có /, 404.html không canonical', async () => {
    const r = await app.api('POST', '/api/admin/site/export', { token: app.token });
    assert.equal(r.status, 201, r.text);
    try {
      const d = r.json.dir, read = p => readFileSync(join(d, p), 'utf8');
      for (const p of ['index.html', 'p/seo-x/index.html', '404.html']) {
        const csp = read(p).match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1].replace(/&#39;/g, "'");
        assert.ok(csp, p);
        assert.match(csp, /default-src 'none'/);
        assert.doesNotMatch(csp, /frame-ancestors/);
      }
      assert.ok(read('index.html').indexOf('http-equiv="Content-Security-Policy"') < read('index.html').indexOf('<link rel="stylesheet"'), 'CSP trước tài nguyên');
      assert.doesNotMatch(read('404.html'), /rel="canonical"/);
      assert.match(read('sitemap.xml'), /\/p\/seo-x\/<\/loc>/);
    } finally { rmSync(r.json.dir, { recursive: true, force: true }); }
  });
});

describe('Pha 3 · kiểm link HTTP thật', () => {
  test('LINK_CHECK_REAL=true bật checker HTTP cả ở local/test; mặc định giả lập', () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-p3l-'));
    try {
      for (const [env, want] of [[{}, 'link-mock'], [{ LINK_CHECK_REAL: 'true' }, 'link-http']]) {
        const app = createApp(loadConfig({ APP_MODE: 'test', ...env }), { dbFile: join(dir, want + '.db'), seed: false });
        try { assert.equal(app.linkCheckerInfo.name, want); } finally { app.closeStore(); }
      }
      assert.equal(loadConfig({ APP_MODE: 'local', LINK_CHECK_REAL: 'true' }).linkCheckReal, true);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  // fetch giả: routes[url] = { status, headers, body } hoặc hàm (opts) => ...
  const fakeFetch = routes => async (url, opts = {}) => {
    const r = typeof routes[url] === 'function' ? routes[url](opts) : routes[url];
    if (!r) throw new TypeError('fetch failed');
    const body = r.body ?? Buffer.alloc(0);
    return { status: r.status ?? 200, headers: new Headers(r.headers || {}), arrayBuffer: async () => body };
  };
  const H = ['cdn.example.org', 'dl.example.org', 'objects.example.org'];
  test('ảnh: MIME + byte đầu đúng => ok; SVG, HTML giả ảnh, quá lớn => broken', async () => {
    const img = (type, body, len = body.length) => ({ headers: { 'content-type': type, 'content-length': String(len) }, body });
    const ck = createHttpLinkChecker({ fetchImpl: fakeFetch({
      'https://cdn.example.org/ok.jpg': img('image/jpeg', JPG('ok')),
      'https://cdn.example.org/x.svg': img('image/svg+xml', Buffer.from('<svg><script/></svg>')),
      'https://cdn.example.org/fake.jpg': img('image/jpeg', Buffer.from('<!doctype html><html>')),
      'https://cdn.example.org/big.jpg': img('image/jpeg', JPG('b'), 50 * 1024 * 1024)
    }) });
    assert.equal((await ck.check('https://cdn.example.org/ok.jpg', H, { kind: 'image' })).state, 'ok');
    assert.match((await ck.check('https://cdn.example.org/x.svg', H, { kind: 'image' })).note, /MIME không hợp lệ/);
    assert.match((await ck.check('https://cdn.example.org/fake.jpg', H, { kind: 'image' })).note, /byte đầu sai/);
    assert.match((await ck.check('https://cdn.example.org/big.jpg', H, { kind: 'image' })).note, /Quá lớn/);
  });
  test('video + tải về: HEAD 405 => GET Range; tải về trả HTML => broken; redirect ra host lạ => broken', async () => {
    const ck = createHttpLinkChecker({ fetchImpl: fakeFetch({
      'https://cdn.example.org/v.mp4': o => o.method === 'HEAD' ? { status: 405 } : { status: 206, headers: { 'content-type': 'video/mp4', 'content-range': 'bytes 0-63/6000000' }, body: MP4 },
      'https://dl.example.org/app.zip': { status: 302, headers: { location: 'https://objects.example.org/f?sig=1' } },
      'https://objects.example.org/f?sig=1': { headers: { 'content-type': 'application/octet-stream', 'content-length': '1000' } },
      'https://dl.example.org/login': { headers: { 'content-type': 'text/html; charset=utf-8' } },
      'https://dl.example.org/evil': { status: 302, headers: { location: 'https://evil.example.net/x' } }
    }) });
    assert.equal((await ck.check('https://cdn.example.org/v.mp4', H, { kind: 'video' })).state, 'ok');
    assert.equal((await ck.check('https://dl.example.org/app.zip', H, { kind: 'download' })).state, 'ok');
    assert.match((await ck.check('https://dl.example.org/login', H, { kind: 'download' })).note, /trang HTML/);
    assert.match((await ck.check('https://dl.example.org/evil', H, { kind: 'download' })).note, /ngoài miền được duyệt/);
    assert.equal((await ck.check('https://dl.example.org/login', H, { kind: 'demo' })).state, 'ok', 'demo là trang web: HTML hợp lệ');
  });
  test('GitHub Releases redirect sang CDN của GitHub (release-assets / objects.githubusercontent.com) => ok; chỉ áp dụng cho link Releases', async () => {
    const cdn = { headers: { 'content-type': 'application/octet-stream', 'content-length': '5000' } };
    const ck = createHttpLinkChecker({ fetchImpl: fakeFetch({
      'https://github.com/o/r/releases/download/v1/a.zip': { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/x?sig=1' } },
      'https://release-assets.githubusercontent.com/x?sig=1': cdn,
      'https://github.com/o/r/archive/main.zip': { status: 302, headers: { location: 'https://release-assets.githubusercontent.com/y' } },
      'https://release-assets.githubusercontent.com/y': cdn
    }) });
    assert.equal((await ck.check('https://github.com/o/r/releases/download/v1/a.zip', ['github.com'], { kind: 'download' })).state, 'ok');
    assert.equal((await ck.check('https://github.com/o/r/archive/main.zip', ['github.com'], { kind: 'download' })).state, 'broken', 'không phải link Releases => vẫn cần host được duyệt');
  });

  test('check-links: kiểm mọi link công khai của sản phẩm published, ghi trạng thái, ok=false khi có link hỏng', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-p3c-'));
    const app = await boot(dir);
    try {
      const id = (await app.create('co-link', { name: 'Có link', platform: 'web', demo: 'https://dl.example.org/demo', source: 'https://dl.example.org/broken/src', video: 'https://cdn.jsdelivr.net/gh/o/r@8b2e553/v.mp4' })).json.id;
      await app.approve(id);
      await app.close();
      const seen = [];
      const checker = { name: 'link-fake', verified: false, async check(url, hosts, o) { seen.push(o?.kind); return /broken/.test(url) ? { state: 'broken', note: 'HTTP 404' } : { state: 'ok', note: 'HTTP 200' }; } };
      const r = await checkPublicLinks({ dbFile: app.dbFile, env: ENV, checker });
      assert.equal(r.ok, false);
      assert.deepEqual(r.broken.map(b => [b.slug, b.kind]), [['co-link', 'source']]);
      assert.ok(seen.includes('video') && seen.includes('demo'), seen.join(','));
      const db = new DatabaseSync(app.dbFile, { readOnly: true });
      try { assert.equal(db.prepare("SELECT state FROM link_state WHERE url = 'https://dl.example.org/broken/src'").get().state, 'broken'); } finally { db.close(); }
      const ok = await checkPublicLinks({ dbFile: app.dbFile, env: ENV, checker: createMockLinkChecker() });
      assert.equal(ok.checker.name, 'link-mock');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
