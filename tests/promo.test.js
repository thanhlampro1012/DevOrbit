// DevOrbit · tests/promo.test.js · M5.1: UTM, caption, QR qua API, đổi slug + chuyển hướng, trang danh mục, xuất site tĩnh (Q11 Q14 Q19)
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../apps/api/server.js';
import { utmValue, campaignUrl, captions } from '../packages/domain/promo.js';
import { projectPublic } from '../packages/domain/rules.js';
import { decode, matrixFromSvg } from './helpers/qr-reader.js';

const ENV = { APP_MODE: 'test', PORT: '0', SITE_AUTHOR: 'Tác giả', ALLOWED_MEDIA_HOSTS: 'cdn.example.org', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org' };

async function boot(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-promo-'));
  const dbFile = join(dir, 't.db');
  const { server, close } = await start({ env: { ...ENV, ...extra }, dbFile, seed: true });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = async (method, path, { body, token, headers = {}, redirect = 'manual' } = {}) => {
    const res = await fetch(base + path, { method, redirect, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
  const t = { token };
  const rev = async id => (await api('GET', '/api/admin/drafts/' + id, t)).json.revision;
  const app = {
    api, token, dbFile,
    create: (slug, content = {}) => api('POST', '/api/admin/drafts', { ...t, body: { slug, content: { name: slug, summary: 'Tóm tắt ' + slug, ...content } } }),
    approve: async id => api('POST', `/api/admin/drafts/${id}/approve`, { ...t, headers: { 'if-match': String(await rev(id)) } }),
    rename: async (id, slug) => api('POST', `/api/admin/drafts/${id}/rename`, { ...t, headers: { 'if-match': String(await rev(id)) }, body: { slug } }),
    patch: async (id, content) => api('PATCH', '/api/admin/drafts/' + id, { ...t, headers: { 'if-match': String(await rev(id)) }, body: { content } }),
    published: async id => (await api('GET', '/api/admin/drafts/' + id, t)).json.revisions.find(r => r.state === 'published'),
    close: async () => { await close(); rmSync(dir, { recursive: true, force: true }); }
  };
  return app;
}

// ---------- Domain ----------
describe('M5.1 domain: UTM + caption', () => {
  test('utmValue: bỏ dấu, chữ thường, khoảng trắng → "-", giới hạn 40, chặn ký tự lạ', () => {
    assert.equal(utmValue('  Ra Mắt Đợt 1 '), 'ra-mat-dot-1');
    assert.equal(utmValue('a'.repeat(40)).length, 40);
    for (const bad of ['', '   ', 'a'.repeat(41), 'a/b', '<x>', 'a&b=c', 'utm?x']) assert.throws(() => utmValue(bad), /chỉ gồm/);
  });
  test('campaignUrl: thay query cũ, đủ 3 tham số, mã hóa an toàn', () => {
    const u = campaignUrl('https://a.vn/p/x/?old=1', { source: 'Facebook', medium: 'social', campaign: 'Tết 2027' });
    assert.equal(u, 'https://a.vn/p/x/?utm_source=facebook&utm_medium=social&utm_campaign=tet-2027');
    assert.throws(() => campaignUrl('https://a.vn/p/x/', { source: 'fb', medium: '', campaign: 'x' }), /utm_medium/);
  });
  test('caption: ngắn ≤ 280 ký tự kể cả tóm tắt dài, có URL + CTA, không bịa số liệu', () => {
    const [pub] = projectPublic([{ slug: 'happy', name: 'Happy Meal', category: 'App', summary: 'x'.repeat(200), body: 'b', features: ['Lọc quán', 'Quay món', 'Chỉ đường', 'Thứ tư'], platform: 'web', demo: 'https://dl.example.org/app', state: 'published', approved: true, sample: false }], ['dl.example.org']);
    const url = 'https://me.github.io/DevOrbit/p/happy/?utm_source=facebook&utm_medium=social&utm_campaign=ra-mat-thang-12';
    const [short, long] = captions(pub, url, { author: 'Tác giả' });
    assert.ok(short.length <= 280, 'độ dài ' + short.length);
    assert.ok(short.text.includes(url) && short.text.includes('Dùng thử'));
    assert.match(long.text, /• Lọc quán\n• Quay món\n• Chỉ đường$/m);
    assert.doesNotMatch(long.text, /Thứ tư/);
    assert.doesNotMatch(short.text + long.text, /★|\d+\s*(người dùng|lượt tải|đánh giá)/);
  });
});

// ---------- API: chia sẻ, QR, chiến dịch ----------
describe('M5.1 chia sẻ: caption + QR từ bản ĐÃ DUYỆT', () => {
  let app, id;
  before(async () => {
    app = await boot();
    id = (await app.create('happy-meal', { name: 'Happy Meal', platform: 'web', demo: 'https://dl.example.org/app' })).json.id;
  });
  after(async () => { await app.close(); });

  test('chưa công khai: không có caption/QR (409)', async () => {
    assert.equal((await app.api('GET', `/api/admin/drafts/${id}/share`, { token: app.token })).status, 409);
    assert.equal((await app.api('GET', `/api/admin/drafts/${id}/qr.svg`, { token: app.token })).status, 409);
  });
  test('đã duyệt: URL chuẩn, caption, QR giải mã ra đúng URL; dùng bản đã duyệt chứ không phải bản nháp', async () => {
    await app.approve(id);
    await app.patch(id, { name: 'TEN-CHUA-DUYET' });
    const r = await app.api('GET', `/api/admin/drafts/${id}/share`, { token: app.token });
    assert.equal(r.status, 200);
    assert.equal(r.json.url, 'http://127.0.0.1:4173/p/happy-meal/');
    assert.equal(r.json.localOnly, true);
    assert.equal(decode(matrixFromSvg(r.json.qrSvg)).text, r.json.url);
    assert.ok(r.json.captions.every(c => c.text.includes('Happy Meal') && !c.text.includes('TEN-CHUA-DUYET')));
  });
  test('kèm UTM: QR + caption trỏ link chiến dịch; UTM sai → 422', async () => {
    const r = await app.api('GET', `/api/admin/drafts/${id}/share?source=Poster&medium=qr&campaign=Hoi%20cho`, { token: app.token });
    assert.equal(r.json.target, 'http://127.0.0.1:4173/p/happy-meal/?utm_source=poster&utm_medium=qr&utm_campaign=hoi-cho');
    assert.equal(decode(matrixFromSvg(r.json.qrSvg)).text, r.json.target);
    assert.ok(r.json.captions[0].text.includes(r.json.target));
    assert.equal((await app.api('GET', `/api/admin/drafts/${id}/share?source=a/b&medium=qr&campaign=x`, { token: app.token })).status, 422);
  });
  test('tải QR dạng SVG: đúng kiểu, tải về, không script, giải mã đúng', async () => {
    const r = await app.api('GET', `/api/admin/drafts/${id}/qr.svg?source=poster&medium=qr&campaign=x`, { token: app.token });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /image\/svg\+xml/);
    assert.match(r.headers.get('content-disposition'), /attachment; filename="qr-happy-meal\.svg"/);
    assert.doesNotMatch(r.text, /<script/i);
    assert.equal(decode(matrixFromSvg(r.text)).text, 'http://127.0.0.1:4173/p/happy-meal/?utm_source=poster&utm_medium=qr&utm_campaign=x');
  });
  test('chiến dịch: tạo, trùng thì idempotent, liệt kê có URL, xóa; khách 401', async () => {
    const c = await app.api('POST', `/api/admin/drafts/${id}/campaigns`, { token: app.token, body: { source: 'Facebook', medium: 'social', campaign: 'Ra mắt' } });
    assert.equal(c.status, 201);
    assert.equal(c.json.url, 'http://127.0.0.1:4173/p/happy-meal/?utm_source=facebook&utm_medium=social&utm_campaign=ra-mat');
    const dup = await app.api('POST', `/api/admin/drafts/${id}/campaigns`, { token: app.token, body: { source: 'facebook', medium: 'Social', campaign: 'ra mat' } });
    assert.equal(dup.status, 200);
    assert.equal(dup.json.id, c.json.id);
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/campaigns`, { token: app.token, body: { source: 'x' } })).status, 422);
    assert.equal((await app.api('GET', `/api/admin/drafts/${id}/campaigns`, { token: app.token })).json.length, 1);
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/campaigns`, { body: { source: 'a', medium: 'b', campaign: 'c' } })).status, 401);
    assert.equal((await app.api('DELETE', '/api/admin/campaigns/' + c.json.id, { token: app.token })).status, 200);
    assert.equal((await app.api('GET', `/api/admin/drafts/${id}/campaigns`, { token: app.token })).json.length, 0);
  });
  test('khách mở link có UTM: trang vẫn 200, canonical không mang UTM', async () => {
    const r = await app.api('GET', '/p/happy-meal/?utm_source=facebook&utm_medium=social&utm_campaign=ra-mat');
    assert.equal(r.status, 200);
    assert.match(r.text, /rel="canonical" href="http:\/\/127\.0\.0\.1:4173\/p\/happy-meal\/">/);
  });
});

// ---------- Đổi slug + chuyển hướng ----------
describe('M5.1 đổi slug: 301 từ slug cũ ĐÃ DUYỆT, không chuyển hướng bản đã gỡ', () => {
  let app, id, other;
  before(async () => {
    app = await boot();
    id = (await app.create('meal-cu', { name: 'Happy Meal' })).json.id;
    other = (await app.create('khac', { name: 'Khác' })).json.id;
    await app.approve(id); await app.approve(other);
  });
  after(async () => { await app.close(); });

  test('slug sai/trùng bị từ chối; PATCH không được đổi slug', async () => {
    assert.equal((await app.rename(id, 'Có Dấu')).status, 422);
    assert.equal((await app.rename(id, '../x')).status, 422);
    assert.equal((await app.rename(id, 'khac')).status, 409);
    assert.equal((await app.rename(id, 'meal-cu')).status, 422);
    assert.equal((await app.patch(id, { slug: 'lach-luat' })).status, 422);
  });
  test('đổi tên: URL công khai giữ nguyên tới khi duyệt; slug cũ vẫn bị giữ chỗ', async () => {
    assert.equal((await app.rename(id, 'happy-meal')).status, 200);
    assert.equal((await app.api('GET', '/p/meal-cu/')).status, 200);
    assert.equal((await app.api('GET', '/p/happy-meal/')).status, 404);
    assert.equal((await app.create('meal-cu', { name: 'Chiếm chỗ' })).status, 409); // vẫn đang công khai
  });
  test('duyệt: slug mới 200, slug cũ 301 → slug mới; sitemap chỉ có slug mới', async () => {
    assert.equal((await app.approve(id)).status, 201);
    assert.equal((await app.api('GET', '/p/happy-meal/')).status, 200);
    const r = await app.api('GET', '/p/meal-cu/');
    assert.equal(r.status, 301);
    assert.equal(r.headers.get('location'), 'http://127.0.0.1:4173/p/happy-meal/');
    const sm = (await app.api('GET', '/sitemap.xml')).text;
    assert.match(sm, /\/p\/happy-meal\/</);
    assert.doesNotMatch(sm, /meal-cu/);
    assert.equal((await app.create('meal-cu', { name: 'Chiếm chỗ' })).status, 409); // slug cũ đang chuyển hướng
  });
  test('đổi ngược về slug cũ: được phép, chuyển hướng đảo chiều', async () => {
    assert.equal((await app.rename(id, 'meal-cu')).status, 200);
    await app.approve(id);
    assert.equal((await app.api('GET', '/p/meal-cu/')).status, 200);
    const r = await app.api('GET', '/p/happy-meal/');
    assert.equal(r.status, 301);
    assert.equal(r.headers.get('location'), 'http://127.0.0.1:4173/p/meal-cu/');
  });
  test('gỡ: slug hiện tại và slug cũ đều 404 (không chuyển hướng bản đã gỡ)', async () => {
    const live = await app.published(id);
    assert.equal((await app.api('POST', `/api/admin/revisions/${live.id}/withdraw`, { token: app.token })).status, 200);
    assert.equal((await app.api('GET', '/p/meal-cu/')).status, 404);
    assert.equal((await app.api('GET', '/p/happy-meal/')).status, 404);
  });
});

// ---------- Danh mục theo đường dẫn ----------
describe('Q19 trang danh mục /c/<nền tảng>/', () => {
  let app;
  before(async () => {
    app = await boot();
    for (const [slug, platform] of [['web-a', 'web'], ['win-a', 'windows']]) await app.approve((await app.create(slug, { platform })).json.id);
  });
  after(async () => { await app.close(); });
  test('chỉ hiện bộ lọc có sản phẩm; link dạng /c/…/; trang lạ 404; canonical riêng', async () => {
    const home = (await app.api('GET', '/')).text;
    assert.match(home, /href="http:\/\/127\.0\.0\.1:4173\/c\/web\/"/);
    assert.match(home, /href="http:\/\/127\.0\.0\.1:4173\/c\/windows\/"/);
    assert.doesNotMatch(home, /\/c\/game\//);
    const w = await app.api('GET', '/c/windows/');
    assert.equal(w.status, 200);
    assert.match(w.text, /1 \/ 2 sản phẩm/);
    assert.match(w.text, /rel="canonical" href="http:\/\/127\.0\.0\.1:4173\/c\/windows\/"/);
    assert.equal((await app.api('GET', '/c/windows')).status, 200);
    assert.equal((await app.api('GET', '/c/hack/')).status, 404);
    assert.match((await app.api('GET', '/sitemap.xml')).text, /\/c\/web\//);
  });
});

// ---------- Xuất site tĩnh ----------
describe('M5.1 xuất site tĩnh', () => {
  let app, created = [];
  const read = (dir, p) => readFileSync(join(dir, p), 'utf8');
  before(async () => {
    app = await boot({ PUBLIC_BASE_URL: 'https://me.github.io/DevOrbit/' });
    const a = (await app.create('happy-meal', { name: 'Happy Meal', platform: 'web' })).json.id;
    await app.approve(a);
    await app.rename(a, 'happy'); await app.approve(a); // tạo chuyển hướng happy-meal → happy
    const b = (await app.create('pet', { name: 'Desktop Pet', platform: 'windows' })).json.id;
    await app.approve(b);
    await app.create('nhap-rieng', { name: 'Bản nháp riêng' });
    const g = (await app.create('go-roi', { name: 'Đã gỡ' })).json.id;
    await app.approve(g);
    await app.api('POST', `/api/admin/revisions/${(await app.published(g)).id}/withdraw`, { token: app.token });
  });
  after(async () => {
    await app.close();
    for (const d of created) rmSync(d, { recursive: true, force: true });
    if (existsSync(join('dist', 'site')) && !readdirSync(join('dist', 'site')).length) rmSync(join('dist', 'site'), { recursive: true });
  });

  test('đủ tệp, chỉ bản đang công khai, manifest khớp SHA-256, đường dẫn con đúng', async () => {
    const r = await app.api('POST', '/api/admin/site/export', { token: app.token });
    assert.equal(r.status, 201);
    created.push(r.json.dir);
    const dir = r.json.dir;
    for (const f of ['index.html', 'c/web/index.html', 'c/windows/index.html', 'p/happy/index.html', 'p/pet/index.html', 'p/happy-meal/index.html', '404.html', 'public.css', 'public.js', 'theme.js', 'sitemap.xml', 'robots.txt', 'manifest.json'])
      assert.ok(existsSync(join(dir, f)), f);
    assert.ok(!existsSync(join(dir, 'p/nhap-rieng/')) && !existsSync(join(dir, 'p/go-roi/')));
    assert.ok(!existsSync(dir + '.tmp'));
    const all = readdirSync(dir, { recursive: true }).filter(f => /\.(html|xml|txt|json)$/.test(f)).map(f => read(dir, f)).join('\n');
    assert.doesNotMatch(all, /Bản nháp riêng|Đã gỡ|devorbit-owner-token|owner-local/);
    assert.match(read(dir, 'p/happy-meal/index.html'), /http-equiv="refresh" content="0; url=https:\/\/me\.github\.io\/DevOrbit\/p\/happy\/"/);
    assert.match(read(dir, 'index.html'), /href="https:\/\/me\.github\.io\/DevOrbit\/public\.css\?v=[0-9a-f]{8}"/);
    // Bản tĩnh: ô tìm ẩn sẵn (tắt JS => không có nút vô tác dụng), JS lọc trên trang theo data-k đã bỏ dấu.
    assert.match(read(dir, 'index.html'), /<form class="search"[^>]*role="search" data-live hidden>/);
    assert.match(read(dir, 'index.html'), /<li class="card[^"]*" data-k="[a-z0-9 .,:;\-–·!?()/&#;]+">/);
    const m = JSON.parse(read(dir, 'manifest.json'));
    assert.deepEqual(m.products.map(p => p.slug).sort(), ['happy', 'pet']);
    for (const f of m.files) assert.equal(createHash('sha256').update(readFileSync(join(dir, f.path))).digest('hex'), f.sha256, f.path);
  });
  test('Q19: phục vụ bản tĩnh dưới /DevOrbit/ và crawl — không có liên kết nội bộ chết', async () => {
    const r = await app.api('POST', '/api/admin/site/export', { token: app.token });
    created.push(r.json.dir);
    const root = r.json.dir;
    // Server tĩnh kiểu GitHub Pages: /DevOrbit/<path>, thư mục => index.html, thiếu => 404.html
    const srv = createServer((req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (!p.startsWith('/DevOrbit/')) { res.writeHead(404); return res.end(); }
      let f = join(root, p.slice('/DevOrbit/'.length));
      if (!p.includes('..') && existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
      if (p.includes('..') || !existsSync(f)) { res.writeHead(404); return res.end(read(root, '404.html')); }
      res.writeHead(200); res.end(readFileSync(f));
    });
    await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
    const local = 'http://127.0.0.1:' + srv.address().port + '/DevOrbit/';
    const PUB = 'https://me.github.io/DevOrbit/';
    try {
      const seen = new Set(), queue = [local], bad = [];
      while (queue.length) {
        const u = queue.shift();
        if (seen.has(u)) continue;
        seen.add(u);
        const res = await fetch(u, { redirect: 'manual' });
        if (res.status !== 200) { bad.push(`${res.status} ${u}`); continue; }
        if (!/\.html$|\/$/.test(new URL(u).pathname)) continue;
        const html = await res.text();
        for (const [, href] of html.matchAll(/(?:href|src|content)="([^"#]+)/g)) {
          const abs = href.replace(/&amp;/g, '&');
          if (abs.startsWith(PUB)) queue.push(local + abs.slice(PUB.length).split('?')[0]);
          else if (/^https?:\/\/me\.github\.io\/(?!DevOrbit\/)/.test(abs)) bad.push('ngoài base: ' + abs);
          if (/\/(admin|api)\//.test(abs)) bad.push('lộ khu quản trị: ' + abs);
        }
      }
      assert.deepEqual(bad, []);
      assert.deepEqual([...seen].map(u => u.slice(local.length)).sort(),
        ['', 'assets/share/changelog.jpg', 'assets/share/devlog.jpg', 'assets/share/home.jpg', 'assets/share/labs.jpg', 'assets/share/uses.jpg', 'c/web/', 'c/windows/', 'catalog.css', 'catalog.js', 'changelog/', 'devlog/', 'discovery.css', 'discovery.js', 'en/', 'en/c/web/', 'en/c/windows/', 'en/changelog/', 'en/devlog/', 'en/feed.xml', 'en/labs/', 'en/p/happy/', 'en/p/happy/feed.xml', 'en/p/pet/', 'en/p/pet/feed.xml', 'en/try/', 'en/uses/', 'feed.xml', 'labs.css', 'labs.js', 'labs/', 'p/happy/', 'p/happy/feed.xml', 'p/pet/', 'p/pet/feed.xml', 'product.css', 'product.js', 'profile.css', 'public.css', 'public.js', 'stories.css', 'theme.js', 'try/', 'tryme.css', 'tryme.js', 'updates.css', 'updates.js', 'uses/']);
      // slug cũ đã duyệt (không được link tới) vẫn mở được và chuyển sang slug mới
      const old = await fetch(local + 'p/happy-meal/');
      assert.equal(old.status, 200);
      assert.match(await old.text(), /url=https:\/\/me\.github\.io\/DevOrbit\/p\/happy\/"/);
      assert.equal((await fetch(local + 'p/khong-co/')).status, 404);
    } finally { await new Promise(ok => srv.close(ok)); }
  });
  test('mỗi lần xuất là thư mục mới, nội dung trang giống nhau (tất định)', async () => {
    const r1 = await app.api('POST', '/api/admin/site/export', { token: app.token });
    const r2 = await app.api('POST', '/api/admin/site/export', { token: app.token });
    created.push(r1.json.dir, r2.json.dir);
    assert.notEqual(r1.json.dir, r2.json.dir);
    for (const f of ['index.html', 'p/happy/index.html', 'sitemap.xml']) assert.equal(read(r1.json.dir, f), read(r2.json.dir, f), f);
  });
  test('Q11: duyệt chặn chuỗi mồi; dữ liệu bẩn lọt vào DB thì xuất bị chặn, không tạo thư mục', async () => {
    const bad = (await app.create('moi', { name: 'Mồi', body: 'Ghi chú INTERNAL-ONLY' })).json.id;
    assert.equal((await app.approve(bad)).status, 422);
    // giả lập dữ liệu bẩn đã nằm trong bản công khai (vd. từ phiên bản cũ)
    const db = new DatabaseSync(app.dbFile);
    const row = db.prepare("SELECT id, content FROM public_revision WHERE state = 'published' AND content LIKE '%\"pet\"%'").get();
    db.prepare('UPDATE public_revision SET content = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(row.content), body: 'DO-NOT-SHIP' }), row.id);
    db.close();
    const before = existsSync(join('dist', 'site')) ? readdirSync(join('dist', 'site')).length : 0;
    const r = await app.api('POST', '/api/admin/site/export', { token: app.token });
    assert.equal(r.status, 422);
    assert.match(r.json.error, /fixture_marker/);
    assert.equal(existsSync(join('dist', 'site')) ? readdirSync(join('dist', 'site')).length : 0, before);
  });
});
