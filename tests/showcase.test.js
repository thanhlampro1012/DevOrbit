// DevOrbit · tests/showcase.test.js · M4 Studio + trang công khai + bản tải (Q10 Q12 Q13 Q14 Q18 Q20)
// Server thật trên loopback, SQLite file tạm, kiểm link bằng adapter giả lập (không gọi mạng).
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../apps/api/server.js';
import { primaryCta, projectPublic, publicDownload } from '../packages/domain/rules.js';
import { createHttpLinkChecker } from '../packages/domain/adapters.js';

const ENV = {
  APP_MODE: 'test', PORT: '0', SITE_AUTHOR: 'Tác giả Thử',
  ALLOWED_MEDIA_HOSTS: 'cdn.example.org', ALLOWED_DOWNLOAD_HOSTS: 'github.com,dl.example.org'
};
const SHA = 'a'.repeat(64);

async function boot(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-show-'));
  const { server, close } = await start({ env: { ...ENV, ...extra }, dbFile: join(dir, 't.db'), seed: true });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = async (method, path, { body, token, headers = {} } = {}) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
  const create = async (slug, content) => (await api('POST', '/api/admin/drafts', { token, body: { slug, content: { name: slug, summary: 'Tóm tắt ' + slug, ...content } } }));
  const rev = async (id) => (await api('GET', '/api/admin/drafts/' + id, { token })).json.revision;
  const approve = async (id) => api('POST', `/api/admin/drafts/${id}/approve`, { token, headers: { 'if-match': String(await rev(id)) } });
  const patch = async (id, content) => api('PATCH', '/api/admin/drafts/' + id, { token, headers: { 'if-match': String(await rev(id)) }, body: { content } });
  return { api, base, token, create, approve, patch, rev, close: async () => { await close(); rmSync(dir, { recursive: true, force: true }); } };
}

// ---------- Domain ----------
describe('M4 domain: CTA chính, bản tải', () => {
  const base = { slug: 'a', name: 'A', category: 'X', summary: 'S', body: 'B', state: 'published', approved: true, sample: false };
  test('tông màu: mặc định blue, chỉ nhận giá trị trong danh sách (không chèn CSS/class lạ)', () => {
    assert.equal(projectPublic([base])[0].tone, 'blue');
    assert.equal(projectPublic([{ ...base, tone: 'gold' }])[0].tone, 'gold');
    assert.throws(() => projectPublic([{ ...base, tone: 'x" onmouseover="a' }]), /Giá trị không hợp lệ/);
  });
  test('CTA theo nền tảng/trạng thái; thiếu hết => null', () => {
    const dl = [{ os: 'windows', channel: 'stable', url: 'https://dl.example.org/a.exe' }];
    assert.equal(primaryCta({ platform: 'web', demo: 'https://x', video: 'youtube:abcdefghijk' }, dl).label, 'Dùng thử');
    assert.equal(primaryCta({ platform: 'windows', demo: 'https://x' }, dl).label, 'Tải cho Windows');
    assert.equal(primaryCta({ platform: 'windows', demo: 'https://x' }, []).label, 'Dùng thử');
    assert.equal(primaryCta({ platform: 'game', status: 'in-development', video: 'youtube:abcdefghijk' }, []).label, 'Xem video');
    assert.equal(primaryCta({ platform: 'other', status: 'released' }, []), null);
  });
  test('bản tải: chặn URL có token/query, http, SHA sai, size âm; nhận GitHub Releases', () => {
    const hosts = ['github.com', 'dl.example.org'];
    for (const url of ['https://dl.example.org/a.exe?token=x', 'http://dl.example.org/a.exe', 'https://evil.test/a.exe'])
      assert.throws(() => publicDownload({ url, version: '1.0' }, hosts));
    assert.throws(() => publicDownload({ url: 'https://dl.example.org/a.exe', version: '1', sha256: 'xyz' }, hosts), /SHA/);
    assert.throws(() => publicDownload({ url: 'https://dl.example.org/a.exe', version: '1', size: -5 }, hosts), /Dung lượng/);
    const d = publicDownload({ url: 'https://github.com/o/r/releases/download/v1/a.exe', version: '1.0', sha256: SHA.toUpperCase() }, hosts);
    assert.equal(d.viaGithubReleases, true);
    assert.equal(d.sha256, SHA);
  });
  test('projectPublic: trường mở rộng tùy chọn, nền tảng lạ bị từ chối', () => {
    const [p] = projectPublic([base]);
    assert.equal(p.platform, 'other');
    assert.deepEqual(p.downloads, []);
    assert.throws(() => projectPublic([{ ...base, platform: 'nintendo' }]), /không hợp lệ/);
  });
});

describe('M4.3 adapter kiểm link HTTP (fetch giả lập)', () => {
  const resp = (status, location) => ({ status, headers: { get: k => (k === 'location' ? location : null) } });
  test('200 ok, 404 broken, redirect ngoài miền broken, redirect trong miền ok, lỗi mạng broken', async () => {
    const hosts = ['github.com', 'objects.githubusercontent.com'];
    const mk = (seq) => { let i = 0; return createHttpLinkChecker({ fetchImpl: async () => { const r = seq[i++]; if (r instanceof Error) throw r; return r; } }); };
    assert.equal((await mk([resp(200)]).check('https://github.com/a', hosts)).state, 'ok');
    assert.equal((await mk([resp(404)]).check('https://github.com/a', hosts)).state, 'broken');
    assert.equal((await mk([resp(302, 'https://evil.test/x')]).check('https://github.com/a', hosts)).state, 'broken');
    assert.equal((await mk([resp(302, 'https://objects.githubusercontent.com/f?sig=1'), resp(200)]).check('https://github.com/a', hosts)).state, 'ok');
    assert.equal((await mk([new Error('ECONNREFUSED')]).check('https://github.com/a', hosts)).state, 'broken');
  });
});

// ---------- Trang công khai ----------
describe('M4.2 trang chủ danh mục + trang chi tiết', () => {
  let app;
  before(async () => {
    app = await boot();
    const web = await app.create('happy-meal', { name: 'Happy Meal', platform: 'web', status: 'released', featured: true, category: 'Ứng dụng', demo: 'https://dl.example.org/app', cover: 'https://cdn.example.org/cover.png', video: 'abcdefghijk', videoDuration: 30, poster: 'https://cdn.example.org/poster.png', videoCaption: 'Lọc khu vực, quay món.' });
    const win = await app.create('desktop-pet', { name: 'Desktop Pet', platform: 'windows', status: 'beta', category: 'Tiện ích',
      downloads: [
        { url: 'https://dl.example.org/pet-1.0.exe', version: '1.0.0', os: 'windows', arch: 'x64', size: 5242880, sha256: SHA, date: '2026-12-01' },
        { url: 'https://dl.example.org/broken/pet-0.9.exe', version: '0.9.0', os: 'windows', arch: 'x64' },
        { url: 'https://github.com/o/pet/releases/download/v1.1/pet-arm.exe', version: '1.1.0-beta', channel: 'beta', os: 'windows', arch: 'arm64' }
      ] });
    const game = await app.create('eclipse', { name: 'Eclipse', platform: 'game', status: 'in-development', category: 'Game', video: 'abcdefghij2' });
    await app.create('chua-duyet', { name: 'Chưa duyệt', platform: 'web' });
    for (const d of [web, win, game]) assert.equal((await app.approve(d.json.id)).status, 201);
  });
  after(async () => { await app.close(); });

  test('/ là danh mục SSR (đọc được khi tắt JS), có nổi bật, không lộ bản chưa duyệt', async () => {
    const r = await app.api('GET', '/');
    assert.equal(r.status, 200);
    assert.match(r.text, /Tác giả Thử/);
    assert.match(r.text, /Nổi bật/);
    for (const n of ['Happy Meal', 'Desktop Pet', 'Eclipse']) assert.match(r.text, new RegExp(n));
    assert.doesNotMatch(r.text, /Chưa duyệt/);
    assert.match(r.text, /2 dự án khác · 1 nổi bật/);
    assert.match(r.text, /class="btn primary hero-go" href="#noi-bat"/);
    const csp = r.headers.get('content-security-policy');
    assert.match(csp, /img-src 'self' data: https:\/\/cdn\.example\.org/);
    assert.match(csp, /script-src 'self'/);
    assert.doesNotMatch(csp, /unsafe-inline/);
  });
  test('trước / tiếp theo đúng thứ tự trang chủ, quay vòng; có ảnh riêng để chia sẻ trang chủ', async () => {
    // Thứ tự trang chủ: Happy Meal (nổi bật) → Desktop Pet → Eclipse
    const nav = async slug => { const t = (await app.api('GET', '/p/' + slug + '/')).text;
      return [t.match(/<a href="[^"]*\/p\/([a-z-]+)\/" rel="next"/)?.[1], t.match(/<a rel="prev"[^>]*href="[^"]*\/p\/([a-z-]+)\/"/)?.[1]]; };
    assert.deepEqual(await nav('desktop-pet'), ['eclipse', 'happy-meal']);
    assert.deepEqual(await nav('eclipse'), ['happy-meal', 'desktop-pet']); // cuối danh sách => quay về đầu
    assert.deepEqual(await nav('happy-meal'), ['desktop-pet', 'eclipse']);
    const home = (await app.api('GET', '/')).text;
    assert.match(home, /<meta property="og:image" content="http:\/\/127\.0\.0\.1:4173\/assets\/share\/home\.jpg">/);
    assert.match(home, /<meta name="twitter:card" content="summary_large_image">/);
  });
  test('trang chi tiết: "liên quan" không lặp thẻ trước/tiếp theo; footer có tên tác giả, không chữ "Bản duyệt"', async () => {
    const t = (await app.api('GET', '/p/desktop-pet/')).text;
    const pn = t.match(/<nav class="pn"[^>]*>(.*?)<\/nav>/s)?.[1] || '';
    const pnSlugs = [...pn.matchAll(/\/p\/([a-z-]+)\/"/g)].map(m => m[1]);
    assert.ok(pnSlugs.length >= 1, 'có thẻ trước/tiếp theo');
    const rel = t.match(/<section aria-labelledby="lien-quan">(.*?)<\/section>/s)?.[1] || '';
    for (const s of pnSlugs) assert.doesNotMatch(rel, new RegExp(`/p/${s}/"`), 'liên quan lặp ' + s);
    assert.match(t, /<footer class="site"><p><span>© \d{4} /);
    assert.doesNotMatch(t, /Bản duyệt|chủ sở hữu duyệt/);
  });
  test('trang chi tiết: mục lục chỉ trỏ tới mục có thật; nút dính trùng CTA; mục phụ gập sẵn vẫn là h2', async () => {
    const t = (await app.api('GET', '/p/desktop-pet/')).text;
    const toc = t.match(/<nav class="toc"[^>]*>(.*?)<\/nav>/s)[1];
    const ids = [...toc.matchAll(/href="#([a-z-]+)"/g)].map(m => m[1]);
    assert.ok(ids.length >= 3, ids.join());
    for (const id of ids) assert.match(t, new RegExp(`id="${id}"`), 'mục lục trỏ tới #' + id);
    const hero = t.match(/<a class="btn primary"[^>]*>[^<]*<\/a>/)[0];
    assert.match(t, new RegExp(`<div class="dock">${hero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</div>`));
  });
  test('lọc theo nền tảng + tìm không dấu; số đếm khớp danh sách', async () => {
    const w = await app.api('GET', '/?cat=windows');
    assert.match(w.text, /1 \/ 3 sản phẩm/);
    assert.match(w.text, /Desktop Pet/);
    assert.doesNotMatch(w.text, /<h3>Happy Meal/);
    assert.match(w.text, /aria-current="page">Windows/);
    const s = await app.api('GET', '/?q=' + encodeURIComponent('tom tat eclipse'));
    assert.match(s.text, /1 \/ 3 sản phẩm/);
    // Lưới vẫn đủ thẻ (để JS lọc lại tức thì), thẻ không khớp mang hidden; data-k đã bỏ dấu, chữ thường
    const grid = s.text.slice(s.text.indexOf('<ul class="grid bento flat">')); // đang lọc => lưới đều (.flat)
    assert.ok(s.text.includes('<ul class="grid bento flat">'));
    assert.doesNotMatch(s.text, /class="feature"/); // đang tìm => không banner Nổi bật
    assert.equal((grid.match(/<li class="card/g) || []).length, 3);
    assert.equal((grid.match(/<li class="card[^>]* hidden>/g) || []).length, 2);
    assert.doesNotMatch(grid.match(/data-k="([^"]*)"/g).join(' '), /[A-ZÀ-ỹđ]/);
    assert.match(s.text, /<p class="empty" hidden>/);
    assert.match((await app.api('GET', '/?cat=hack')).text, /2 dự án khác · 1 nổi bật/); // giá trị lạ bị bỏ qua
  });
  test('web: CTA theo nhu cầu; video chỉ là poster + link (không iframe/video khi tải trang)', async () => {
    const r = await app.api('GET', '/p/happy-meal/');
    assert.equal(r.status, 200);
    assert.match(r.text, /class="btn primary"[^>]*href="https:\/\/dl\.example\.org\/app"[^>]*>Tìm món theo ngân sách/);
    assert.match(r.text, /data-video="youtube:abcdefghijk"/);
    assert.match(r.text, /\(0:30\)/);
    assert.doesNotMatch(r.text, /<iframe|<video/);
    assert.match(r.text, /Nội dung video \(thay thế\)/);
    assert.match(r.text, /loading="lazy"/);
  });
  test('SEO: canonical tuyệt đối, OG/Twitter, JSON-LD chỉ dữ liệu thật', async () => {
    const r = await app.api('GET', '/p/happy-meal/');
    assert.match(r.text, /<link rel="canonical" href="http:\/\/127\.0\.0\.1:4173\/p\/happy-meal\/">/);
    assert.match(r.text, /property="og:image" content="https:\/\/cdn\.example\.org\/cover\.png"/);
    assert.match(r.text, /name="twitter:card" content="summary_large_image"/);
    const ld = JSON.parse(r.text.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(ld['@type'], 'SoftwareApplication');
    assert.equal(ld.operatingSystem, 'Web');
    assert.ok(!('aggregateRating' in ld) && !('review' in ld));
  });
  test('windows: CTA "Tải cho Windows"; link hỏng bị ẩn; SHA + GitHub Releases ghi rõ', async () => {
    const r = await app.api('GET', '/p/desktop-pet/');
    assert.match(r.text, /class="btn primary"[^>]*href="https:\/\/dl\.example\.org\/pet-1\.0\.exe"[^>]*>Tải cho Windows/);
    assert.doesNotMatch(r.text, /broken\/pet-0\.9/);
    assert.match(r.text, new RegExp(SHA));
    assert.match(r.text, /5\.0 MiB/);
    assert.match(r.text, /Dẫn ra GitHub Releases/);
    assert.match(r.text, /Thử nghiệm/);
  });
  test('game đang phát triển: CTA "Xem video"', async () => {
    assert.match((await app.api('GET', '/p/eclipse/')).text, /class="btn primary" href="#video">Xem video/);
  });
  test('404 có giao diện + noindex; robots, sitemap XML', async () => {
    const r = await app.api('GET', '/p/chua-duyet/');
    assert.equal(r.status, 404);
    assert.match(r.text, /noindex/);
    assert.match(r.text, /public\.css/);
    assert.match((await app.api('GET', '/robots.txt')).text, /Disallow: \/admin/);
    const sm = await app.api('GET', '/sitemap.xml');
    assert.match(sm.headers.get('content-type'), /application\/xml/);
    assert.match(sm.text, /\/p\/desktop-pet/);
    assert.doesNotMatch(sm.text, /chua-duyet/);
  });
  test('/admin phục vụ app quản trị; /public.css, /public.js có sẵn', async () => {
    assert.match((await app.api('GET', '/admin')).text, /app\.js/);
    assert.equal((await app.api('GET', '/public.css')).status, 200);
    assert.match((await app.api('GET', '/public.js')).headers.get('content-type'), /javascript/);
    assert.match((await app.api('GET', '/theme.js')).headers.get('content-type'), /javascript/);
  });
  test('HEAD trả cùng mã như GET, không body (uptime monitor/link checker)', async () => {
    for (const [path, code] of [['/', 200], ['/admin', 200], ['/public.css', 200], ['/robots.txt', 200], ['/p/desktop-pet/', 200], ['/p/khong-co/', 404]]) {
      const r = await app.api('HEAD', path);
      assert.equal(r.status, code, 'HEAD ' + path);
      assert.equal(r.text, '', 'HEAD ' + path + ' không có body');
    }
    assert.equal((await app.api('HEAD', '/api/admin/overview')).status, 401);
  });
  test('API public trả bản tải đã lọc', async () => {
    const p = (await app.api('GET', '/api/public/projects')).json.projects.find(x => x.slug === 'desktop-pet');
    assert.equal(p.downloads.length, 2);
    assert.ok(!JSON.stringify(p).includes('broken'));
  });
});

describe('Q14 đường dẫn con /DevOrbit/', () => {
  test('link, canonical và asset giữ tiền tố đường dẫn con', async () => {
    const app = await boot({ PUBLIC_BASE_URL: 'https://me.github.io/DevOrbit/' });
    try {
      const d = await app.create('sub-path', { name: 'Sub Path', platform: 'web' });
      await app.approve(d.json.id);
      const home = (await app.api('GET', '/')).text;
      assert.match(home, /href="https:\/\/me\.github\.io\/DevOrbit\/p\/sub-path\/"/);
      assert.match(home, /href="https:\/\/me\.github\.io\/DevOrbit\/public\.css\?v=[0-9a-f]{8}"/);
      assert.match((await app.api('GET', '/p/sub-path/')).text, /rel="canonical" href="https:\/\/me\.github\.io\/DevOrbit\/p\/sub-path\/"/);
    } finally { await app.close(); }
  });
});

// ---------- Studio ----------
describe('M4.1 thư viện media, so sánh, khôi phục', () => {
  let app, id;
  before(async () => { app = await boot(); id = (await app.create('studio', { name: 'Studio v1', platform: 'web' })).json.id; });
  after(async () => { await app.close(); rmSync(join('dist', 'preview', id), { recursive: true, force: true }); });

  test('media: cần alt, chỉ HTTPS host duyệt, không trùng; chưa duyệt thì chưa ra public', async () => {
    const add = (b) => app.api('POST', `/api/admin/drafts/${id}/media`, { token: app.token, body: b });
    assert.equal((await add({ kind: 'image', url: 'https://cdn.example.org/1.png' })).status, 422);
    assert.equal((await add({ kind: 'image', url: 'http://cdn.example.org/1.png', description: 'x' })).status, 422);
    assert.equal((await add({ kind: 'image', url: 'https://evil.test/1.png', description: 'x' })).status, 422);
    assert.equal((await add({ kind: 'iframe', url: 'https://cdn.example.org/x', description: 'x' })).status, 422);
    assert.equal((await add({ kind: 'image', url: 'https://cdn.example.org/1.png', description: 'Màn hình lọc quán' })).status, 201);
    assert.equal((await add({ kind: 'image', url: 'https://cdn.example.org/1.png', description: 'trùng' })).status, 409);
    assert.equal((await add({ kind: 'image', url: 'https://cdn.example.org/2.png', description: 'Vòng quay món' })).status, 201);
    assert.equal((await app.approve(id)).status, 201);
    const page = (await app.api('GET', '/p/studio/')).text;
    assert.match(page, /id="anh-1"[^>]*role="dialog"/);
    assert.match(page, /alt="Màn hình lọc quán"/);
    assert.match(page, /href="#anh-2">Sau →/);
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/media`, { token: app.token, body: { kind: 'image', url: 'https://cdn.example.org/3.png', description: 'Ảnh mới' } })).status, 201);
    assert.doesNotMatch((await app.api('GET', '/p/studio/')).text, /3\.png/);
  });
  test('so sánh: liệt kê trường khác với bản đang hiển thị', async () => {
    await app.patch(id, { name: 'Studio v2' });
    const c = (await app.api('GET', `/api/admin/drafts/${id}/compare`, { token: app.token })).json;
    assert.ok(c.liveRevision);
    const name = c.changes.find(x => x.field === 'name');
    assert.deepEqual([name.live, name.draft], ['Studio v1', 'Studio v2']);
    assert.ok(c.changes.some(x => x.field === 'media'));
  });
  test('preview không xuất bản và có noindex + banner', async () => {
    const r = await app.api('POST', `/api/admin/drafts/${id}/preview`, { token: app.token });
    assert.equal(r.status, 200);
    assert.match((await app.api('GET', '/p/studio/')).text, /Studio v1/);
  });
  test('khôi phục revision cũ (rollback)', async () => {
    const v1 = (await app.api('GET', '/api/admin/drafts/' + id, { token: app.token })).json.revisions.find(r => r.state === 'published');
    assert.equal((await app.approve(id)).status, 201);
    assert.match((await app.api('GET', '/p/studio/')).text, /Studio v2/);
    assert.equal((await app.api('POST', `/api/admin/revisions/${v1.id}/restore`, { token: app.token })).status, 201);
    assert.match((await app.api('GET', '/p/studio/')).text, /Studio v1/);
    const revs = (await app.api('GET', '/api/admin/drafts/' + id, { token: app.token })).json.revisions;
    assert.equal(revs.filter(r => r.state === 'published').length, 1);
    const cur = revs.find(r => r.state === 'published');
    assert.equal((await app.api('POST', `/api/admin/revisions/${cur.id}/restore`, { token: app.token })).status, 409);
  });
});

describe('M4.3 bản tải: kiểm link, thu hồi riêng, bật lại', () => {
  let app, id;
  const url = 'https://dl.example.org/tool-2.0.exe';
  before(async () => {
    app = await boot();
    id = (await app.create('tool', { name: 'Tool', platform: 'windows', downloads: [{ url, version: '2.0', os: 'windows' }, { url: 'https://dl.example.org/tool-2.0-mac.dmg', version: '2.0', os: 'macos', arch: 'arm64' }] })).json.id;
  });
  after(async () => { await app.close(); });

  test('duyệt trả báo cáo link + checker chưa xác minh (giả lập)', async () => {
    const r = await app.approve(id);
    assert.equal(r.status, 201);
    assert.equal(r.json.links.length, 2);
    assert.equal(r.json.linkChecker.verified, false);
  });
  test('URL có token hoặc SHA sai: không cho duyệt (422)', async () => {
    const bad = (await app.create('bad-dl', { name: 'Bad', downloads: [{ url: 'https://dl.example.org/a.exe?X-Amz-Signature=1', version: '1' }] })).json.id;
    assert.equal((await app.approve(bad)).status, 422);
    const bad2 = (await app.create('bad-sha', { name: 'Bad2', downloads: [{ url: 'https://dl.example.org/b.exe', version: '1', sha256: '123' }] })).json.id;
    assert.equal((await app.approve(bad2)).status, 422);
  });
  test('thu hồi một bản tải: biến mất ngay, trang và bản còn lại vẫn hiện', async () => {
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/links/revoke`, { token: app.token, body: { url, reason: 'Lỗi cài đặt' } })).status, 200);
    const page = await app.api('GET', '/p/tool/');
    assert.equal(page.status, 200);
    assert.doesNotMatch(page.text, /tool-2\.0\.exe/);
    assert.match(page.text, /tool-2\.0-mac\.dmg/);
    assert.match(page.text, /class="btn primary"[^>]*>Tải xuống/); // không còn bản Windows stable
    assert.doesNotMatch(page.text, /SmartScreen/); // chỉ còn bản macOS => không nhắc SmartScreen
    // kiểm link định kỳ không tự bật lại bản đã thu hồi
    await app.api('POST', `/api/admin/drafts/${id}/check-links`, { token: app.token });
    assert.doesNotMatch((await app.api('GET', '/p/tool/')).text, /tool-2\.0\.exe/);
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/links/revoke`, { token: app.token, body: { url: 'https://dl.example.org/khac.exe' } })).status, 404);
  });
  test('bật lại: chờ kiểm, chỉ hiện sau check-links', async () => {
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/links/restore`, { token: app.token, body: { url } })).status, 200);
    assert.doesNotMatch((await app.api('GET', '/p/tool/')).text, /tool-2\.0\.exe/);
    const chk = await app.api('POST', `/api/admin/drafts/${id}/check-links`, { token: app.token });
    assert.ok(chk.json.links.every(l => l.state === 'ok'));
    const back = (await app.api('GET', '/p/tool/')).text;
    assert.match(back, /Tải cho Windows/);
    assert.match(back, /class="smartscreen"><small>Windows có thể hiện cảnh báo SmartScreen[^<]*SHA-256/);
    assert.doesNotMatch(back, /Run anyway|Vẫn chạy/); // bản Windows chưa ký số
    const st = (await app.api('GET', `/api/admin/drafts/${id}/links`, { token: app.token })).json.links;
    assert.ok(st.every(l => l.checked_at));
  });
  test('khách không gọi được API quản trị bản tải', async () => {
    assert.equal((await app.api('POST', `/api/admin/drafts/${id}/links/revoke`, { body: { url } })).status, 401);
  });
});

test('tải trước trang đích: chỉ site HTTPS, chỉ link dưới base, không preview; CSP chỉ thêm inline-speculation-rules', async () => {
  const { renderCatalog, renderDetail, publicCsp } = await import('../apps/api/public-site.js');
  const { normalize } = await import('../packages/domain/rules.js');
  const items = projectPublic([{ slug: 'a', name: 'A', category: 'X', summary: 'S', body: 'B', platform: 'web', state: 'published', approved: true, sample: false }]);
  const https = renderCatalog({ items, base: 'https://me.github.io/DevOrbit/', normalize, staticSite: true });
  const rules = JSON.parse(https.match(/<script type="speculationrules">(.*?)<\/script>/s)[1]);
  assert.deepEqual(rules.prefetch[0].where.and[0], { href_matches: 'https://me.github.io/DevOrbit/*' });
  assert.equal(rules.prefetch[0].eagerness, 'moderate');
  assert.doesNotMatch(renderCatalog({ items, base: 'http://127.0.0.1:4173', normalize }), /speculationrules/);
  assert.doesNotMatch(renderDetail({ pub: items[0], base: 'https://me.github.io/DevOrbit/', preview: true }), /speculationrules/);
  const csp = publicCsp([], [], { speculation: true });
  assert.match(csp, /script-src 'self' 'inline-speculation-rules';/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.match(publicCsp(), /script-src 'self';/); // site http (không có luật tải trước) => không thêm từ khóa
});

test('đếm lượt xem GoatCounter: chỉ khi có mã site; mọi trang công khai có data-gc, preview thì không; CSP thêm đúng host', async () => {
  const { renderCatalog, renderDetail, render404, publicCsp, setSiteCounter } = await import('../apps/api/public-site.js');
  const { normalize } = await import('../packages/domain/rules.js');
  const [pub] = projectPublic([{ slug: 'a', name: 'A', category: 'X', summary: 'S', body: 'B', platform: 'web', state: 'published', approved: true, sample: false }]);
  const base = 'https://me.github.io/DevOrbit/';
  const pages = () => [renderCatalog({ items: [pub], base, normalize, staticSite: true }), renderDetail({ pub, base }), render404(base)];
  try {
    for (const t of pages()) assert.doesNotMatch(t, /data-gc/);
    assert.doesNotMatch(publicCsp(), /goatcounter/);
    setSiteCounter('lam-dev');
    for (const t of pages()) {
      assert.match(t, /<body[^>]* data-gc="https:\/\/lam-dev\.goatcounter\.com\/count">/);
      assert.doesNotMatch(t, /goatcounter\.com(?!\/count")/); // chỉ chủ dự án xem số liệu: trang không hiện số, không link bảng thống kê
    }
    assert.doesNotMatch(renderDetail({ pub, base, preview: true }), /data-gc/); // bản xem trước không bao giờ đếm
    assert.match(publicCsp(['cdn.example.org']), /img-src 'self' data: https:\/\/cdn\.example\.org https:\/\/lam-dev\.goatcounter\.com;/);
    assert.doesNotMatch(publicCsp(), /connect-src|script-src[^;]*goatcounter/); // chỉ ảnh, không script/kết nối ngoài
  } finally { setSiteCounter(''); }
});

test('mục phụ (yêu cầu máy, thay đổi phiên bản) gập trong details, tiêu đề vẫn là h2 có id', async () => {
  const { renderDetail } = await import('../apps/api/public-site.js');
  const [pub] = projectPublic([{ slug: 'a', name: 'A', category: 'X', summary: 'S', body: 'B', platform: 'windows', state: 'published', approved: true, sample: false,
    requirements: ['Windows 10'], changelog: [{ version: '1.0', date: '2026-12-01', notes: 'Bản đầu' }], limits: ['Chưa có macOS'] }]);
  const t = renderDetail({ pub, base: 'https://me.github.io/DevOrbit/' });
  assert.match(t, /<section aria-labelledby="yeu-cau" class="fold"><details><summary><h2 id="yeu-cau">Yêu cầu máy<\/h2><\/summary><ul><li>Windows 10<\/li>/);
  assert.match(t, /<details><summary><h2 id="thay-doi">Thay đổi phiên bản<\/h2><\/summary>/);
  assert.match(t, /<section aria-labelledby="gioi-han"><h2 id="gioi-han">Giới hạn hiện tại<\/h2>/); // giới hạn: luôn mở (minh bạch)
  assert.doesNotMatch(t, /rel="next"|class="dock"/); // không có sản phẩm khác / không có CTA
  assert.doesNotMatch(t, /class="toc"/); // chỉ 1 mục chính (Giới thiệu) => không cần mục lục
});

test('khám phá sản phẩm: clip trực tiếp, lộ trình và timeline chỉ dùng bản công khai', async () => {
  const { renderCatalog, renderChangelog, relatedProducts } = await import('../apps/api/public-site.js');
  const { normalize } = await import('../packages/domain/rules.js');
  const base = 'https://me.github.io/DevOrbit/';
  const row = (slug, extra = {}) => ({ slug, name: slug, category: 'Game', summary: 'Game', body: 'B',
    platform: 'game', state: 'published', approved: true, sample: false, ...extra });
  const items = projectPublic([
    row('alpha', { status: 'beta', video: 'https://cdn.example.org/demo.mp4', features: ['A & "B"'],
      changelog: [{ version: '1.0', date: '2026-12-01', notes: 'First' }] }),
    row('beta', { video: 'abcdefghijk', changelog: [{ date: '2026-12-02', notes: 'Second' }] }),
    row('gamma'), row('delta'), row('studyos', { platform: 'web' }), row('private', { approved: false })
  ], ['cdn.example.org']);
  const options = { base, items, normalize, lang: 'en', staticSite: true };
  const home = renderCatalog(options), log = renderChangelog(options);
  assert.match(home, /data-clip="https:\/\/cdn\.example\.org\/demo\.mp4"/);
  assert.doesNotMatch(home, /<video|data-clip="youtube:|\/p\/private\//);
  assert.match(home, /id="cat-need".*value="learn">Learning/);
  assert.match(home, /\/DevOrbit\/en\/changelog\/#roadmap/);
  assert.equal((home.match(/data-ring="/g) || []).length, 5);
  assert.match(log, /id="timeline"[\s\S]*Second[\s\S]*First[\s\S]*id="roadmap"/);
  assert.equal((log.match(/data-versioned/g) || []).length, 1);
  assert.doesNotMatch(log, /\/p\/private\//);
  const [a, b, c, d] = items;
  assert.deepEqual(relatedProducts(a, items, b, c), [d]);
});

test('Từ khóa nhu cầu dùng chung cho danh mục, Ctrl+K và chỉ mục tĩnh', async () => {
  const { renderCatalog, renderSearchIndex } = await import('../apps/api/public-site.js');
  const { normalize } = await import('../packages/domain/rules.js');
  const base = 'https://me.github.io/DevOrbit/';
  const cases = [
    ['linh-lam-english', 'học tiếng Anh'], ['remote-intern-finder', 'tìm việc'], ['piewheel', 'pie wheel'],
    ['make-tour-plan', 'du lịch'], ['money-management', 'quản lý tiền'], ['happy-meal', 'đồ ăn'],
    ['desktop-pet', 'thú cưng'], ['studyos', 'app cho sinh viên']
  ];
  const items = projectPublic(cases.map(([slug]) => ({ slug, name: slug, category:'App', summary: 'Test', body:'A', platform:'web', state:'published', approved:true, sample:false })));
  for (const lang of ['vi','en']) {
    const catalog = q => renderCatalog({ items, base, lang, q, normalize });
    const index = JSON.parse(renderSearchIndex({ items, base, lang, normalize }));
    const home = catalog('');
    const embedded = JSON.parse(renderCatalog({ items, base, lang, cat:'web', normalize }).match(/id="pub-search">([^<]+)</)[1]);
    assert.ok(!JSON.parse(home.match(/id="pub-search">([^<]+)</)[1]).some(row => row.k));
    for (const [slug, word] of cases) {
      const key = index.find(p => p.slug === slug).k;
      assert.ok(key.includes(normalize(word)), word);
      assert.ok(home.includes('data-k="' + key + '"'));
      assert.equal(embedded.find(p => p.id === slug).k, key);
      assert.match(catalog(word.replace(' ', '   ')), /1 \/ 8 /);
    }
    assert.match(catalog('not-a-real-match'), /0 \/ 8 /);
  }
});

test('Nhãn English phân biệt bản cài chính và dự phòng của Motion Control Studio', async () => {
  const { downloadLabel } = await import('../apps/api/project-guides.js');
  assert.equal(downloadLabel('Native Lite ZIP (14.6 MiB, cần .NET 10 Runtime)', 'vi', 15309210), 'Native Lite ZIP (cần .NET 10 Runtime)');
  assert.equal(downloadLabel('Native Setup (khuyên dùng, 53.7 MiB)', 'en', 56308531), 'Native Setup (recommended)');
  assert.equal(downloadLabel('Native Setup C++20 ONNX (khuyên dùng, 53.7 MiB)'), 'Native Setup C++20 ONNX (recommended, 53.7 MiB)');
  assert.equal(downloadLabel('Setup bản chuẩn Python MediaPipe CPU (dự phòng)'), 'Standard Setup · Python MediaPipe CPU (fallback)');
});

test('Trang sản phẩm có hành động phù hợp và không hứa quyền truy cập riêng', async () => {
  const { renderDetail } = await import('../apps/api/public-site.js');
  const base = 'https://me.github.io/DevOrbit/';
  const render = (slug, extra, lang = 'vi') => renderDetail({ base, lang, pub: projectPublic([{
    slug, name:slug, category:'App', summary:'Test', body:'Intro', platform:'web', state:'published', approved:true, sample:false, ...extra
  }], ['cdn.example.org'])[0] });
  const media = [1,2,3].map(i => ({ url:'https://cdn.example.org/' + i + '.jpg', description:'sample ' + i }));
  const oldFaq = (q, a) => ({ faq:[{ q, a }, { q:'Offline?', a:'Ứng dụng vẫn chạy khi không có mạng.' }] });
  const pie = render('piewheel', oldFaq('SmartScreen?', 'Chưa ký số EV. Hãy đối chiếu SHA-256 trước khi chọn Thông tin thêm → Vẫn chạy.'));
  const pet = render('desktop-pet', oldFaq('Signed?', 'Unsigned beta. Verify the SHA-256 checksum first, then click More info → Run anyway if Windows SmartScreen prompts.'), 'en');
  assert.match(pie, /Chưa ký số EV\. Hãy đối chiếu nguồn phát hành/);
  assert.match(pie, /Ứng dụng vẫn chạy khi không có mạng/);
  assert.match(pet, /Unsigned beta\. Check the publisher/);
  assert.doesNotMatch(pet + pie, /Run anyway|Vẫn chạy/);
  const privatePage = render('our-little-universe', { media });
  assert.match(privatePage, /href="#gallery"[^>]*>Xem 3 ảnh mẫu/);
  assert.equal((privatePage.match(/class="lb-strip"/g) || []).length, 1);
  assert.match(privatePage, /Lá thư hư cấu/);
  assert.doesNotMatch(privatePage, /data-ev="demo_click"/);
  const studio = render('night-shift-anomaly', { platform:'game', gettingStarted:['Open .rbxlx in Roblox Studio'] }, 'en');
  assert.match(studio, /href="#bat-dau"[^>]*>Open in Roblox Studio/);
  assert.match(studio, /product\.css\?v=/);
  const jobs = render('remote-intern-finder', { summary:'ATS ✓ chống lừa đảo', features:['huy hiệu tin cậy ATS ✓ chống lừa đảo'] });
  assert.doesNotMatch(jobs, /chống lừa đảo/);
  assert.match(jobs, /nhãn nguồn ATS/);
});

test('bento lấp kín hàng (6 cột: lớn = 3, nhỏ = 2); banner Nổi bật kiểu poster vẫn là thẻ bấm được', async () => {
  const { bentoSizes, renderCatalog } = await import('../apps/api/public-site.js');
  const { normalize } = await import('../packages/domain/rules.js');
  assert.deepEqual(bentoSizes(0), []);
  assert.deepEqual(bentoSizes(1), ['w']);
  for (let n = 2; n <= 30; n++) {
    const sz = bentoSizes(n);
    assert.equal(sz.length, n);
    let col = 0;
    for (const x of sz) { col += x === 'l' ? 3 : 2; assert.ok(col <= 6, 'thẻ không vắt qua hàng (n=' + n + ')'); if (col === 6) col = 0; }
    assert.equal(col, 0, 'hàng cuối kín (n=' + n + ')');
  }
  const row = (slug, extra = {}) => ({ slug, name: slug.toUpperCase(), category: 'Công cụ', summary: 'Tóm tắt ' + slug, body: 'B', platform: 'web', state: 'published', approved: true, sample: false, ...extra });
  const items = projectPublic([row('a', { featured: true, cover: 'https://cdn.example.org/a.png' }), row('b'), row('c'), row('d'), row('e')], ['cdn.example.org']);
  const t = renderCatalog({ items, base: 'https://me.github.io/DevOrbit/', normalize, staticSite: true });
  const feat = t.slice(t.indexOf('<section class="feature"'), t.indexOf('<section aria-labelledby="danh-muc"'));
  assert.match(feat, /<h2 id="noi-bat">Nổi bật<\/h2><div class="card poster tone-/);
  assert.match(feat, /<h3><a href="https:\/\/me\.github\.io\/DevOrbit\/p\/a\/">A<\/a><\/h3>/);
  assert.match(feat, /<span class="btn primary" aria-hidden="true">Xem chi tiết<\/span>/); // hình nút dưới link phủ, không phải nút riêng
  assert.match(feat, /<div class="poster-bg" aria-hidden="true"><img [^>]*alt=""/);
  assert.match(feat, /<div class="media"><img src="https:\/\/cdn\.example\.org\/a\.png" alt=""/);
  assert.equal((feat.match(/<a /g) || []).length, 1, 'banner chỉ có một link');
  // Ghim 2 sản phẩm => 2 banner ngang hàng (banner 2 đảo bên); ghim thứ 3 không lên banner; cả hai ẩn khỏi lưới bento (không lặp)
  const universe = row('our-little-universe', { featured: true, order: 99 });
  const wheel = row('piewheel', { featured: true, order: 1 });
  function pinned(product, lang) {
    const html = renderCatalog({ items: projectPublic([wheel, product]), base: 'https://me.github.io/DevOrbit/', normalize, staticSite: true, lang });
    const section = html.slice(html.indexOf('<section class="feature"'), html.indexOf('<section aria-labelledby="danh-muc"'));
    return [...section.matchAll(/<h3><a href="[^"]*\/p\/([^/]+)\/"/g)].map(m => m[1]);
  }
  for (const lang of ['vi', 'en']) {
    assert.deepEqual(pinned(universe, lang), ['our-little-universe', 'piewheel']);
    assert.deepEqual(pinned({ ...universe, featured: false }, lang), ['piewheel']);
    assert.deepEqual(pinned({ ...universe, state: 'draft' }, lang), ['piewheel']);
  }
  const many = projectPublic([row('a', { featured: true, order: 1 }), row('b', { featured: true, order: 2 }), row('c', { featured: true, order: 3 }), row('d'), row('e')]);
  const t2 = renderCatalog({ items: many, base: 'https://me.github.io/DevOrbit/', normalize, staticSite: true });
  const f2 = t2.slice(t2.indexOf('<section class="feature"'), t2.indexOf('<section aria-labelledby="danh-muc"'));
  assert.deepEqual([...f2.matchAll(/<div class="card poster tone-\w+( alt)?">[\s\S]*?<h3><a [^>]*>(\w+)<\/a>/g)].map(m => m[2] + (m[1] || '')), ['A', 'B alt']);
  assert.deepEqual([...t2.matchAll(/<li class="card tone-\w+ b-s dup"[^>]*>[\s\S]*?\/p\/(\w)\/"/g)].map(m => m[1]), ['a', 'b']);
  assert.match(t2, /<span>DevOrbit<\/span><span class="brand-sub"> — nơi trưng bày sản phẩm mình tự làm<\/span><\/a>/);
  assert.ok(t.includes('<ul class="grid bento">'));
  assert.deepEqual([...t.matchAll(/<li class="card tone-\w+ b-(\w)"/g)].map(m => m[1]), bentoSizes(4)); // thẻ của sản phẩm ở banner ẩn khỏi bento
  assert.equal((t.match(/ b-s dup"/g) || []).length, 1, 'đúng một thẻ trùng banner, chỉ hiện khi lọc');
  assert.match(t, /<div class="cosmos" aria-hidden="true" data-sky="https:\/\/me\.github\.io\/DevOrbit\/sky\.js(?:\?v=[a-f0-9]{8})?">.*<i class="amb"><\/i><\/div>/);
});

describe('M9.9 hồ sơ tác giả, thông số kỹ thuật, nhật ký phát triển', () => {
  let app, dir;
  before(async () => {
    const { writeFileSync } = await import('node:fs');
    dir = mkdtempSync(join(tmpdir(), 'devorbit-prof-'));
    const file = join(dir, 'p.json');
    writeFileSync(file, JSON.stringify({ tagline: 'Làm web app và game <b>indie</b>.', contacts: [
      { label: 'Email', url: 'mailto:a@example.org' }, { label: 'GitHub', url: 'https://github.com/a' }] }));
    app = await boot({ SITE_PROFILE: file });
    const a = await app.create('cong-cu', { platform: 'windows', status: 'released', tone: 'gold', stack: ['Rust', 'Win32 · Direct2D', 'macOS AppKit'],
      changelog: [{ version: '2.9.2', date: '2026-12-12', notes: 'Bản sửa lỗi.' }, { version: '2.9.1', date: '2026-12-01', notes: 'Bản cũ.' }] });
    const b = await app.create('web-app', { platform: 'web', status: 'released', stack: ['React 19'],
      changelog: [{ date: '2026-12-16', notes: 'Đồng bộ đa tab.' }] });
    const c = await app.create('khong-stack', { platform: 'game', status: 'in-development' });
    for (const d of [a, b, c]) assert.equal((await app.approve(d.json.id)).status, 201);
  });
  after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });

  test('hero: câu vai trò (đã escape) + nút liên hệ; mailto không mang rel, link ngoài có rel="me"', async () => {
    const t = (await app.api('GET', '/')).text;
    assert.match(t, /<p class="role">Làm web app và game &lt;b&gt;indie&lt;\/b&gt;\.<\/p>/);
    assert.match(t, /<ul class="contact" aria-label="Liên hệ"><li><a class="btn ghost" href="mailto:a@example.org">Email<\/a><\/li><li><a class="btn ghost" href="https:\/\/github.com\/a" rel="noopener noreferrer me">GitHub<\/a>/);
  });
  test('nhật ký: mỗi sản phẩm một dòng (mục có ngày mới nhất), mới nhất trước, link tới #thay-doi; không có ở trang lọc', async () => {
    const t = (await app.api('GET', '/')).text;
    const log = t.match(/<ol class="log">(.*?)<\/ol>/s)[1];
    assert.deepEqual([...log.matchAll(/datetime="([\d-]+)"/g)].map(m => m[1]), ['2026-12-16', '2026-12-12']);
    assert.match(log, /\/p\/cong-cu\/#thay-doi">cong-cu<\/a> <code>v2\.9\.2<\/code>/);
    assert.doesNotMatch((await app.api('GET', '/?cat=web')).text, /class="log"/);
  });
  test('thẻ: dòng mã phiên bản + 2 công nghệ đầu; thiếu dữ liệu thì không có dòng', async () => {
    const t = (await app.api('GET', '/')).text;
    assert.match(t, /<p class="spec" aria-label="Thông số">v2\.9\.2 · Rust · Win32 · Direct2D<\/p>/);
    assert.match(t, /<p class="spec" aria-label="Thông số">React 19<\/p>/);
    const card = t.match(/<li class="card[^"]*"[^>]*>(?:(?!<\/li>).)*\/p\/khong-stack(?:(?!<\/li>).)*<\/li>/s)[0];
    assert.doesNotMatch(card, /class="spec"/);
  });
  test('chi tiết: khối Thông số kỹ thuật + mục lục; changelog không phiên bản chỉ hiện ngày', async () => {
    const t = (await app.api('GET', '/p/cong-cu/')).text;
    const specs = t.match(/<dl class="specs">(.*?)<\/dl>/s)[1];
    assert.match(specs, /<dt>Nền tảng<\/dt><dd>Windows · Đã phát hành<\/dd>/);
    assert.match(specs, /<ul class="chips"><li>Rust<\/li><li>Win32 · Direct2D<\/li><li>macOS AppKit<\/li><\/ul>/);
    assert.match(specs, /<dt>Cập nhật gần nhất<\/dt><dd>v2\.9\.2 · <time datetime="2026-12-12">12\/12\/2026<\/time><\/dd>/);
    const w = (await app.api('GET', '/p/web-app/')).text;
    assert.match(w, /<li id="release-0"><time datetime="2026-12-16">16\/12\/2026<\/time> — Đồng bộ đa tab\.<\/li>/);
    assert.doesNotMatch((await app.api('GET', '/p/khong-stack/')).text, /id="thong-so"/);
  });
  test('M10 công nghệ đã dùng: dò theo danh sách cố định, đếm sản phẩm, nhóm trống bị bỏ; chưa có giới thiệu => không tiêu đề "Về mình"', async () => {
    const t = (await app.api('GET', '/')).text;
    const about = t.match(/<section class="about"[^>]*>(.*?)<\/section>/s)[1];
    assert.match(about, /<h2 id="ve-minh">Công nghệ đã dùng<\/h2>/);
    assert.doesNotMatch(about, /class="bio"|<h3>Game<\/h3>/);
    assert.match(about, /<h3>Web<\/h3><ul class="chips"><li data-q="React">React <span class="n">1 dự án<\/span><\/li><\/ul>/);
    assert.deepEqual([...about.matchAll(/<li data-q="[^"]+">([^<]+) <span/g)].map(m => m[1]), ['React', 'Rust', 'Win32', 'Direct2D', 'macOS AppKit']);
    assert.doesNotMatch((await app.api('GET', '/?cat=web')).text, /class="about"/);
  });
  test('M10 quỹ đạo sản phẩm: vòng theo nền tảng, chấm là link tới sản phẩm (không nhận Tab), chú thích đếm đúng; mục đích trang ghi rõ', async () => {
    const t = (await app.api('GET', '/')).text;
    assert.match(t, /<p class="eyebrow">Trưng bày sản phẩm mình tự làm<\/p><h1 class="glow-title">/);
    const o = t.match(/<div class="orbits live" aria-hidden="true" data-script="[^"]+orbit\.js[^"]*" data-style="[^"]+orbit\.css[^"]*">(.*?)<\/div>/s)[1];
    const ring = r => [...o.match(new RegExp(`<span class="r${r}(?: on)?">(.*?)</span>`, 's'))[1].matchAll(/href="[^"]*\/p\/([a-z-]+)\/"/g)].map(m => m[1]);
    assert.deepEqual([ring(0), ring(1), ring(2)], [['web-app'], ['cong-cu'], ['khong-stack']]);
    assert.equal((o.match(/tabindex="-1"/g) || []).length, 3);
    assert.match(o, /<ul class="orbit-key"><li class="cap">Mỗi chấm là một sản phẩm ·<\/li><li class="pf-web">Web <b>1<\/b><\/li><li class="pf-windows">Windows <b>1<\/b><\/li><li class="pf-game">Game <b>1<\/b><\/li><\/ul>/);
    assert.doesNotMatch((await app.api('GET', '/khong-co')).text, /orbits live/); // 404 giữ quỹ đạo trang trí
  });
  test('M10 quỹ đạo: tối đa 8 chấm mỗi vòng nhưng chú thích ghi đủ; vòng rỗng không có chấm; vị trí chia đều theo class', async () => {
    const { renderCatalog } = await import('../apps/api/public-site.js');
    const mk = (i, platform) => ({ slug: 's' + i, name: 'S' + i, platform, summary: 's', category: 'c', status: 'released', featured: false, order: i, stack: [], changelog: [] });
    const items = [...Array(11)].map((_, i) => mk(i, 'web')).concat([mk(20, 'other')]);
    const t = renderCatalog({ items, author: 'A', base: '', normalize: s => s, profile: null });
    const o = t.match(/<div class="orbits live"[^>]*>(.*?)<\/div>/s)[1];
    assert.equal((o.match(/<span class="r0 on">(.*?)<\/span>/s)[1].match(/class="sat/g) || []).length, 8);
    assert.match(o, /<span class="r1"><\/span><span class="r2"><\/span>/);
    assert.match(o, /<li class="pf-web">Web · Khác <b>12<\/b><\/li><\/ul>/);
    assert.deepEqual([...o.matchAll(/class="arm a(\d+)"/g)].map(m => +m[1]), [0, 3, 6, 9, 12, 15, 18, 21]);
  });
  test('M10 có đoạn giới thiệu (chủ dự án tự viết) => tiêu đề "Về mình", nội dung đã escape', async () => {
    const { renderCatalog, techGroups } = await import('../apps/api/public-site.js');
    const t = renderCatalog({ items: [], author: 'A', base: '', normalize: s => s, profile: { about: ['Mình <b>học</b> lớp 12.', 'Đoạn hai.'] } });
    assert.match(t, /<h2 id="ve-minh">Về mình<\/h2>\s*<div class="bio"><p>Mình &lt;b&gt;học&lt;\/b&gt; lớp 12\.<\/p><p>Đoạn hai\.<\/p><\/div>/);
    assert.doesNotMatch(renderCatalog({ items: [], author: 'A', base: '', normalize: s => s, profile: null }), /class="about"/);
    const f = renderCatalog({ items: [], author: 'A', base: '', normalize: s => s, profile: { about: ['Học vấn: Khoa CNTT <x>', 'Kinh nghiệm: 2 năm'] } });
    assert.match(f, /<dl class="facts"><div><dt>Học vấn<\/dt><dd>Khoa CNTT &lt;x&gt;<\/dd><\/div><div><dt>Kinh nghiệm<\/dt><dd>2 năm<\/dd><\/div><\/dl>/);
    assert.deepEqual(techGroups([{ stack: ['Next.js 16 · React 19', 'TypeScript'] }, { stack: ['React 19 · TypeScript', 'Dexie (IndexedDB)'] }, { stack: ['Pixel-art · MIT'] }]),
      [['Web', [['TypeScript', 2], ['React', 2], ['Next.js', 1], ['IndexedDB', 1]]]]);
  });
});

describe('M9.9 kiểm tra dữ liệu hồ sơ / thông số', () => {
  test('site-profile: chỉ https/mailto, nhãn ngắn; thiếu file => rỗng', async () => {
    const { loadSiteProfile } = await import('../packages/domain/config.js');
    const { writeFileSync } = await import('node:fs');
    const d = mkdtempSync(join(tmpdir(), 'devorbit-p-')), f = join(d, 'p.json');
    assert.deepEqual(loadSiteProfile(join(d, 'none.json')), { tagline: '', contacts: [], about: [], goatcounter: '' });
    writeFileSync(f, JSON.stringify({ goatcounter: ' Lam-Dev ' })); assert.equal(loadSiteProfile(f).goatcounter, 'lam-dev');
    for (const goatcounter of ['a.evil.com/x', 'x"><b', '-ab', 'ab-', 'x'.repeat(51)])
      { writeFileSync(f, JSON.stringify({ goatcounter })); assert.throws(() => loadSiteProfile(f), /goatcounter/, goatcounter); }
    writeFileSync(f, JSON.stringify({ about: 'Đoạn một\n  tiếp.\n\nĐoạn hai.' })); assert.deepEqual(loadSiteProfile(f).about, ['Đoạn một tiếp.', 'Đoạn hai.']);
    writeFileSync(f, JSON.stringify({ about: 'a\n\nb\n\nc\n\nd' })); assert.throws(() => loadSiteProfile(f), /about/);
    writeFileSync(f, JSON.stringify({ about: 'x'.repeat(401) })); assert.throws(() => loadSiteProfile(f), /about/);
    for (const url of ['javascript:alert(1)', 'http://x.org', 'https://x.org/" onclick="a', 'mailto:khong-co-a-cong'])
      { writeFileSync(f, JSON.stringify({ contacts: [{ label: 'X', url }] })); assert.throws(() => loadSiteProfile(f), /site-profile/, url); }
    writeFileSync(f, JSON.stringify({ tagline: 'x'.repeat(161) })); assert.throws(() => loadSiteProfile(f), /tagline/);
    rmSync(d, { recursive: true, force: true });
  });
  test('stack ≤ 40 ký tự; mục thay đổi cần phiên bản hoặc ngày', () => {
    const base = { slug: 'a', name: 'A', category: 'X', summary: 'S', body: 'B', state: 'published', approved: true, sample: false };
    assert.deepEqual(projectPublic([{ ...base, stack: [' Rust '] }])[0].stack, ['Rust']);
    assert.throws(() => projectPublic([{ ...base, stack: ['x'.repeat(41)] }]));
    assert.throws(() => projectPublic([{ ...base, changelog: [{ notes: 'n' }] }]), /phiên bản hoặc ngày/);
    assert.equal(projectPublic([{ ...base, changelog: [{ date: '2026-01-02', notes: 'n' }] }])[0].changelog[0].version, '');
  });
});

describe('Ảnh WebP nhiều cỡ (media/variants.json)', () => {
  let app, dir;
  before(async () => {
    const { writeFileSync } = await import('node:fs');
    dir = mkdtempSync(join(tmpdir(), 'devorbit-var-'));
    const file = join(dir, 'v.json');
    writeFileSync(file, JSON.stringify({ base: 'https://cdn.example.org/media/', images: { 'covers/a.jpg': [480, 960, 1600], 'screens/a/01.jpg': [480, 1280], 'videos/a-poster.jpg': [480, 1280] } }));
    app = await boot({ MEDIA_VARIANTS: file });
    const a = await app.create('anh-nhe', { platform: 'web', status: 'released', cover: 'https://cdn.example.org/media/covers/a.jpg',
      video: 'https://cdn.example.org/media/videos/a.mp4', poster: 'https://cdn.example.org/media/videos/a-poster.jpg' });
    await app.api('POST', `/api/admin/drafts/${a.json.id}/media`, { token: app.token, body: { kind: 'image', url: 'https://cdn.example.org/media/screens/a/01.jpg', description: 'Ảnh một' } });
    await app.api('POST', `/api/admin/drafts/${a.json.id}/media`, { token: app.token, body: { kind: 'image', url: 'https://cdn.example.org/khac.png', description: 'Ảnh ngoài manifest' } });
    const b = await app.create('khong-manifest', { platform: 'web', status: 'released', cover: 'https://cdn.example.org/cover.png' });
    for (const d of [a, b]) assert.equal((await app.approve(d.json.id)).status, 201);
  });
  after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });

  test('ảnh trong manifest: <picture> + WebP srcset + sizes, <img> giữ JPG gốc làm dự phòng', async () => {
    const t = (await app.api('GET', '/')).text;
    assert.match(t, /<picture><source type="image\/webp" srcset="https:\/\/cdn\.example\.org\/media\/covers\/a-480\.webp 480w, https:\/\/cdn\.example\.org\/media\/covers\/a-960\.webp 960w, https:\/\/cdn\.example\.org\/media\/covers\/a\.webp 1600w" sizes="[^"]+"><img src="https:\/\/cdn\.example\.org\/media\/covers\/a\.jpg" alt="" loading="lazy" decoding="async" width="400" height="225"><\/picture>/);
    const d = (await app.api('GET', '/p/anh-nhe/')).text;
    assert.match(d, /<picture><source type="image\/webp" srcset="[^"]*a-480\.webp 480w[^"]*"[^>]*><img src="[^"]*covers\/a\.jpg" class="cover" alt="Ảnh bìa anh-nhe"/);
    assert.match(d, /screens\/a\/01-480\.webp 480w, https:\/\/cdn\.example\.org\/media\/screens\/a\/01\.webp 1280w/);
    // Poster video cũng nhẹ đi; video vẫn chỉ tải khi khách bấm (không có thẻ <video> trong HTML).
    assert.match(d, /<a class="video-poster"[^>]*>\s*<picture><source type="image\/webp" srcset="[^"]*videos\/a-poster-480\.webp 480w[^"]*"[^>]*><img src="[^"]*videos\/a-poster\.jpg" alt="Ảnh xem trước video/);
    assert.doesNotMatch(d, /<video/);
  });
  test('ảnh ngoài manifest giữ nguyên <img> (không đoán tên tệp WebP)', async () => {
    const d = (await app.api('GET', '/p/anh-nhe/')).text;
    assert.match(d, /<a id="thumb-2" href="#anh-2"><img src="https:\/\/cdn\.example\.org\/khac\.png"/);
    const t = (await app.api('GET', '/p/khong-manifest/')).text;
    assert.match(t, /<div class="backdrop" aria-hidden="true"><img src="https:\/\/cdn\.example\.org\/cover\.png"/);
    assert.match(t, /<header class="p-hero">\s*<img src="https:\/\/cdn\.example\.org\/cover\.png" class="cover"/);
  });
  test('manifest sai (URL không https, bề rộng giảm dần, tên lạ) => từ chối', async () => {
    const { loadMediaVariants } = await import('../packages/domain/config.js');
    const { writeFileSync } = await import('node:fs');
    const f = join(dir, 'bad.json');
    for (const m of [{ base: 'http://x.org/', images: {} }, { base: 'https://x.org/', images: { 'a.jpg': [960, 480] } }, { base: 'https://x.org/', images: { '../a.jpg': [480] } }])
      { writeFileSync(f, JSON.stringify(m)); assert.throws(() => loadMediaVariants(f), /variants\.json/); }
  });
  test('repo: mọi ảnh JPG trong media/ có đủ bản WebP đã khai báo', async () => {
    const { readFileSync, existsSync, readdirSync } = await import('node:fs');
    const root = new URL('../media/', import.meta.url);
    const m = JSON.parse(readFileSync(new URL('variants.json', root), 'utf8'));
    const walk = d => readdirSync(new URL(d, root), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + e.name + '/') : e.name.endsWith('.jpg') ? [d + e.name] : []);
    const jpgs = [...walk('covers/'), ...walk('screens/')];
    assert.deepEqual(jpgs.filter(r => !m.images[r]), [], 'ảnh chưa có bản WebP: chạy python scripts/media_variants.py');
    for (const [rel, ws] of Object.entries(m.images)) for (const w of ws)
      assert.ok(existsSync(new URL(rel.slice(0, -4) + (w === ws.at(-1) ? '' : '-' + w) + '.webp', root)), rel + ' ' + w);
  });
});

// ---------- Hai ngôn ngữ: /en/ ----------
describe('Song ngữ: tiếng Việt ở gốc, tiếng Anh dưới /en/', () => {
  let app;
  before(async () => { app = await boot(); });
  after(async () => { await app.close(); });
  test('bản dịch đi cùng lần duyệt; thiếu bản dịch thì trang /en/ giữ chữ gốc; hreflang + nút đổi ngôn ngữ', async () => {
    const a = (await app.create('song-ngu', { platform: 'web', status: 'released', features: ['Lợi ích một'], changelog: [{ date: '2026-12-17', notes: 'Ghi chú gốc' }],
      en: { summary: 'English summary', features: ['First benefit'], changelog: ['English note'] } })).json.id;
    const b = (await app.create('chua-dich', { platform: 'web', status: 'released' })).json.id;
    assert.equal((await app.approve(a)).status, 201);
    assert.equal((await app.approve(b)).status, 201);
    const vi = (await app.api('GET', '/p/song-ngu/')).text, en = (await app.api('GET', '/en/p/song-ngu/')).text;
    assert.match(vi, /<html lang="vi">/); assert.match(vi, /Tóm tắt song-ngu/); assert.match(vi, /Lợi ích một/);
    assert.match(en, /<html lang="en">/); assert.match(en, /English summary/); assert.match(en, /First benefit/); assert.match(en, /English note/);
    assert.match(en, /Dec 17, 2026/); assert.doesNotMatch(en, /Tóm tắt song-ngu/);
    // M10.5: nút sáng/tối ẩn khi tắt JS (không thành nút vô tác dụng), nhãn theo ngôn ngữ trang
    assert.match(vi, /<button class="theme" type="button" hidden aria-label="Chuyển sang giao diện sáng"/);
    assert.match(en, /<button class="theme" type="button" hidden aria-label="Switch to light theme" data-light="Switch to light theme" data-dark="Switch to dark theme"/);
    for (const [page, other] of [[vi, '/en/p/song-ngu/'], [en, '/p/song-ngu/']]) {
      assert.match(page, /hreflang="vi" href="[^"]*\/p\/song-ngu\/"/); assert.match(page, /hreflang="en" href="[^"]*\/en\/p\/song-ngu\/"/);
      assert.match(page, new RegExp(`<a class="lang" href="[^"]*${other.replace(/\//g, '\\/')}"`));
    }
    // Link nội bộ trên trang /en/ giữ ở /en/ (không văng về bản tiếng Việt), trừ nút đổi ngôn ngữ và hreflang.
    const internal = [...en.matchAll(/<a (?!class="lang")[^>]*href="(http:\/\/[^"]+)"/g)].map(m => new URL(m[1]).pathname).filter(p => !/\.(css|js)$/.test(p));
    assert.ok(internal.length && internal.every(p => p.startsWith('/en/')), internal.join(' '));
    assert.match((await app.api('GET', '/en/p/chua-dich/')).text, /Tóm tắt chua-dich/);
    const home = (await app.api('GET', '/en/')).text;
    assert.match(home, /Featured|Catalog/); assert.match(home, /data-unit="products"/);
    assert.equal((await app.api('GET', '/en/p/khong-co/')).status, 404);
    assert.match((await app.api('GET', '/en/p/khong-co/')).text, /<html lang="en">[\s\S]*Lost in orbit/);
    assert.match((await app.api('GET', '/sitemap.xml')).text, /\/en\/p\/song-ngu/);
  });
  test('bản dịch sai kiểu / quá dài => không duyệt được (422), bản dịch không làm đổi hash bản cũ', () => {
    const base = { slug: 'a', name: 'A', category: 'X', summary: 'S', body: 'B', state: 'published', approved: true, sample: false };
    assert.equal('en' in projectPublic([base])[0], false);
    assert.throws(() => projectPublic([{ ...base, en: 'x' }]), /object/);
    assert.throws(() => projectPublic([{ ...base, en: { summary: 'x'.repeat(201) } }]));
    assert.deepEqual(projectPublic([{ ...base, en: { summary: 'Hi', features: ['F'], stack: ['Rust'] } }])[0].en, { summary: 'Hi', features: ['F'], stack: ['Rust'] });
    assert.throws(() => projectPublic([{ ...base, en: { stack: ['x'.repeat(41)] } }]));
  });
  test('site-profile: en.tagline / en.about dùng luật như bản gốc; thiếu en => không có khóa', async () => {
    const { loadSiteProfile } = await import('../packages/domain/config.js');
    const { writeFileSync } = await import('node:fs');
    const d = mkdtempSync(join(tmpdir(), 'devorbit-prof-')), f = join(d, 'p.json');
    try {
      writeFileSync(f, JSON.stringify({ tagline: 'Gốc', about: 'Học vấn: X', en: { tagline: 'Root', about: 'Education: X' } }));
      assert.deepEqual(loadSiteProfile(f).en, { tagline: 'Root', about: ['Education: X'] });
      writeFileSync(f, JSON.stringify({ tagline: 'Gốc' })); assert.equal('en' in loadSiteProfile(f), false);
      writeFileSync(f, JSON.stringify({ en: { about: 'a\n\nb\n\nc\n\nd' } })); assert.throws(() => loadSiteProfile(f), /en\.about/);
      writeFileSync(f, JSON.stringify({ uses: [{ group: 'Môi trường', items: [{ name: 'Node 24', note: 'Không dependency' }] }] }));
      assert.deepEqual(loadSiteProfile(f).uses, [{ group: 'Môi trường', items: [{ name: 'Node 24', note: 'Không dependency' }] }]);
      writeFileSync(f, JSON.stringify({ uses: [{ group: 'X', items: [] }] })); assert.throws(() => loadSiteProfile(f), /uses/);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
  test('RSS /feed.xml + /en/feed.xml, trang /uses/ + /en/uses/, Mission Log 2 cột và Poster Credits', async () => {
    const app = await boot();
    try {
      const a = (await app.create('du-an-a', { name: 'Dự án A', featured: true, platform: 'web', status: 'released', category: 'Công cụ', stack: ['TypeScript', 'React'],
        changelog: [{ version: '1.2.0', date: '2026-12-18', notes: 'Bản cập nhật lớn.' },
          { version: '1.1.0', date: '2026-12-18', notes: 'Ra mắt & cải tiến.' }],
        en: { name: 'Project A', summary: 'English summary', changelog: ['Major update.'] } })).json.id;
      await app.create('nhap-rieng', { name: 'Bản nháp bí mật', platform: 'web' });
      assert.equal((await app.approve(a)).status, 201);
      const home = (await app.api('GET', '/')).text;
      assert.match(home, /<link rel="alternate" type="application\/rss\+xml"/);
      assert.match(home, /class="poster-credits"/);
      assert.match(home, /class="log-grid"[\s\S]*class="log-stage/);
      const feedVi = await app.api('GET', '/feed.xml');
      assert.equal(feedVi.status, 200);
      assert.match(feedVi.headers.get('content-type'), /application\/rss\+xml/);
      assert.match(feedVi.text, /<rss version="2\.0"/);
      assert.match(feedVi.text, /Dự án A v1\.2\.0/);
      assert.doesNotMatch(feedVi.text, /Bản nháp bí mật/);
      const feedEn = await app.api('GET', '/en/feed.xml');
      assert.equal(feedEn.status, 200);
      assert.match(feedEn.text, /Project A v1\.2\.0/);
      const ids = xml => Array.from(xml.matchAll(/<guid [^>]+>([^<]+)<\/guid>/g), m => m[1]);
      for (const prefix of ['', '/en']) {
        const rss = await app.api('GET', prefix + '/p/du-an-a/feed.xml');
        assert.equal(rss.status, 200);
        assert.equal(new Set(ids(rss.text)).size, 2);
        assert.deepEqual(ids(rss.text), ids(prefix ? feedEn.text : feedVi.text));
        assert.equal((await app.api('GET', prefix + '/p/nhap-rieng/feed.xml')).status, 404);
        for (const path of ['/labs/', '/devlog/']) {
          const page = await app.api('GET', prefix + path);
          assert.equal(page.status, 200);
          assert.doesNotMatch(page.text, /Bản nháp bí mật|nhap-rieng/);
        }
      }
      assert.match(feedEn.text, /\/en\/p\/du-an-a\/#thay-doi/);
      const usesVi = await app.api('GET', '/uses/');
      assert.equal(usesVi.status, 200);
      assert.match(usesVi.text, /<title>Về mình · [^<]+<\/title>[\s\S]*aria-current="page">Về mình<\/span>/);
      assert.match(usesVi.text, /TypeScript/);
      assert.match(usesVi.text, /Dự án A/);
      const usesEn = await app.api('GET', '/en/uses/');
      assert.equal(usesEn.status, 200);
      assert.match(usesEn.text, /<html lang="en">[\s\S]*<title>About · [^<]+<\/title>[\s\S]*aria-current="page">About<\/span>/);
      assert.match((await app.api('GET', '/sitemap.xml')).text, /\/uses\/<\/loc>[\s\S]*\/en\/uses\/<\/loc>/);
    } finally { await app.close(); }
  });
  test('Đợt 3 Public: /changelog/, /search-index.json, Case Study (VI+EN) và mã QR trên trang chi tiết', async () => {
    const baseRow = { slug: 'cs-test', name: 'CS', category: 'App', summary: 'S', body: 'B', state: 'published', approved: true, sample: false };
    assert.equal('caseStudy' in projectPublic([baseRow])[0], false, 'không có caseStudy => bỏ khóa để giữ hash cũ');
    assert.throws(() => projectPublic([{ ...baseRow, caseStudy: { problem: 'x'.repeat(601) } }]));
    assert.deepEqual(projectPublic([{ ...baseRow, caseStudy: { problem: 'Vấn đề', solution: 'Giải pháp', result: 'Kết quả' } }])[0].caseStudy,
      { problem: 'Vấn đề', solution: 'Giải pháp', result: 'Kết quả' });

    const app = await boot();
    try {
      const a = (await app.create('du-an-cs', {
        name: 'Công cụ đo', platform: 'windows', status: 'released', category: 'Tiện ích', stack: ['Rust'],
        caseStudy: { problem: 'Khởi động chậm trên máy cũ', solution: 'Viết lại bằng Rust + Win32', result: 'Giảm 80% RAM' },
        changelog: [{ version: '2.0.0', date: '2026-12-10', notes: 'Bản 2.0 tối ưu bộ nhớ.' }, { version: '1.0.0', date: '2026-11-01', notes: 'Ra mắt bản đầu.' }],
        en: { name: 'Bench Tool', caseStudy: { problem: 'Slow startup', solution: 'Rewrote in Rust', result: '80% less RAM' }, changelog: ['v2.0 memory boost.', 'Initial release.'] }
      })).json.id;
      await app.create('nhap-chua-duyet', { name: 'Nháp ẩn', changelog: [{ version: '0.1', date: '2026-12-12', notes: 'Bí mật' }] });
      assert.equal((await app.approve(a)).status, 201);

      const clVi = await app.api('GET', '/changelog/');
      assert.equal(clVi.status, 200);
      assert.match(clVi.text, /Tháng 12, 2026/);
      assert.match(clVi.text, /Tháng 11, 2026/);
      assert.match(clVi.text, /Bản 2\.0 tối ưu bộ nhớ/);
      assert.doesNotMatch(clVi.text, /Nháp ẩn/);
      assert.equal((await fetch(app.base + '/changelog', { redirect: 'manual' })).status, 301);

      const clEn = await app.api('GET', '/en/changelog/');
      assert.equal(clEn.status, 200);
      assert.match(clEn.text, /Dec 2026|December 2026/);
      assert.match(clEn.text, /v2\.0 memory boost/);

      const idxVi = await app.api('GET', '/search-index.json');
      assert.equal(idxVi.status, 200);
      assert.equal(idxVi.json.length, 1);
      assert.equal(idxVi.json[0].slug, 'du-an-cs');
      assert.match(idxVi.json[0].k, /cong cu do/);

      const idxEn = await app.api('GET', '/en/search-index.json');
      assert.equal(idxEn.status, 200);
      assert.equal(idxEn.json[0].name, 'Bench Tool');

      const detVi = await app.api('GET', '/p/du-an-cs/');
      assert.match(detVi.text, /<body id="top"/);
      assert.doesNotMatch(detVi.text, /<header class="site" id="top"/);
      assert.match(detVi.text, /id="bai-toan"/);
      assert.match(detVi.text, /Giảm 80% RAM/);
      assert.match(detVi.text, /class="qr-fold"[\s\S]*<svg[^>]*role="img"/);
      assert.match(detVi.text, /<script type="application\/json" id="pub-search">/);
      assert.doesNotMatch(detVi.headers.get('content-security-policy'), /connect-src/);

      const detEn = await app.api('GET', '/en/p/du-an-cs/');
      assert.match(detEn.text, /80% less RAM/);
      assert.match((await app.api('GET', '/sitemap.xml')).text, /\/changelog\/<\/loc>[\s\S]*\/en\/changelog\/<\/loc>/);
    } finally { await app.close(); }
  });
  test('Pha 8–13: SEO riêng từng nền tảng, ItemList JSON-LD, chú giải bản đồ, Quick View specs/demo, bộ lọc mobile và lý do liên quan', async () => {
    const { renderCatalog, renderDetail } = await import('../apps/api/public-site.js');
    const { normalize } = await import('../packages/domain/rules.js');
    const base = 'https://me.github.io/DevOrbit/';
    const row = (slug, extra = {}) => ({ slug, name: slug, category: 'App', summary: 'Tóm tắt ' + slug, body: 'B',
      platform: 'web', status: 'released', state: 'published', approved: true, sample: false, ...extra });
    const items = projectPublic([
      row('studyos', { name: 'StudyOS', featured: true, stack: ['React 19', 'TypeScript'], demo: 'https://dl.example.org/study', changelog: [{ version: '1.2.0', date: '2026-12-10', notes: 'Up' }] }),
      row('linh-lam-english', { name: 'Linh Lam', stack: ['JavaScript'], demo: 'https://dl.example.org/eng' }),
      row('piewheel', { name: 'PieWheel', platform: 'windows', stack: ['Rust'], downloads: [{ url: 'https://dl.example.org/pw.exe', version: '2.9.2', os: 'windows', arch: 'x64' }] }),
      row('eclipse-ascension', { name: 'Eclipse', platform: 'game', status: 'beta', stack: ['Godot'] })
    ], ['dl.example.org']);

    const home = renderCatalog({ items, author: 'Tác giả', base, normalize, staticSite: true, lang: 'vi' });
    const webCat = renderCatalog({ items, author: 'Tác giả', base, cat: 'web', normalize, staticSite: true, lang: 'vi' });
    const winCat = renderCatalog({ items, author: 'Tác giả', base, cat: 'windows', normalize, staticSite: true, lang: 'vi' });
    const homeDesc = home.match(/<meta name="description" content="([^"]+)">/)[1];
    const webDesc = webCat.match(/<meta name="description" content="([^"]+)">/)[1];
    const winDesc = winCat.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.notEqual(homeDesc, webDesc, 'mô tả SEO trang Web khác trang chủ');
    assert.notEqual(webDesc, winDesc, 'mô tả SEO trang Windows khác trang Web');
    assert.match(webDesc, /2 sản phẩm Web/);
    assert.match(winDesc, /1 sản phẩm Windows/);

    const lds = [...webCat.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(m => JSON.parse(m[1]));
    assert.deepEqual(lds.map(x => x['@type']), ['ItemList', 'BreadcrumbList']);
    assert.equal(lds[0].numberOfItems, 2);

    // Chú giải bản đồ vũ trụ, nút lọc mobile, ghi chú mục nổi bật, Quick View specs & demo
    assert.match(home, /class="star-legend"/);
    assert.match(home, /class="filter-toggle"/);
    assert.match(home, /class="pinned-note"><a href="#noi-bat">Xem mục Nổi bật ↑<\/a> · StudyOS/);
    assert.match(home, /data-specs="\[&quot;v1\.2\.0&quot;,&quot;React 19&quot;,&quot;TypeScript&quot;\]"/);
    assert.match(home, /data-demo="https:\/\/dl\.example\.org\/study"/);
    assert.match(home, /class="btn ghost preview-demo"/);
    const platformIndex = JSON.parse(webCat.match(/id="pub-search">([^<]+)</)[1]);
    assert.equal(platformIndex.filter(p => p.platform === 'web' && p.need === 'learn').length, 2);
    assert.ok(platformIndex.every(p => p.status && p.k));

    // Trang chi tiết: lý do gợi ý sản phẩm liên quan + ghi chú chưa ký số EV gần nút tải Windows
    const detStudy = renderDetail({ pub: items[0], related: [items[1]], base, author: 'Tác giả', lang: 'vi' });
    assert.match(detStudy, /class="rel-reason">Cùng mục đích &amp; nền tảng · Học tập/);
    const detWin = renderDetail({ pub: items[2], downloads: items[2].downloads, base, author: 'Tác giả', lang: 'vi' });
    assert.match(detWin, /class="lc-sign-note">Chưa ký số EV/);
  });

  test('Newsfeed trang Nhật ký: chọn 1–3 sản phẩm mới nhất ưu tiên đa dạng nền tảng, hiện tính năng mới (VI/EN)', async () => {
    const { renderChangelog } = await import('../apps/api/public-site.js');
    const base = 'https://me.github.io/DevOrbit/';
    const row = (slug, extra = {}) => ({ slug, name: slug, category: 'App', summary: 'Tóm tắt ' + slug, body: 'B',
      platform: 'web', status: 'released', state: 'published', approved: true, sample: false, ...extra });
    const items = projectPublic([
      row('web-a', { name: 'Alpha Web', platform: 'web', features: ['Tính năng A1', 'Tính năng A2'],
        changelog: [{ version: '2.0', date: '2026-12-23', notes: 'Sửa giao diện mới cho Web A.' }],
        en: { name: 'Alpha Web', features: ['Feature A1', 'Feature A2'], changelog: ['Refreshed UI for Web A.'] } }),
      row('web-b', { name: 'Beta Web', platform: 'web', features: ['Tính năng B1'],
        changelog: [{ version: '1.5', date: '2026-12-23', notes: 'Nâng cấp tìm kiếm Web B.' }] }),
      row('win-a', { name: 'Win Tool', platform: 'windows', features: ['Chạy offline', 'Ít RAM'],
        changelog: [{ version: '1.1', date: '2026-12-23', notes: 'Bản sửa lỗi taskbar Windows.' }] }),
      row('game-a', { name: 'Space Game', platform: 'game', features: ['Chặn đòn mới', 'Leo tháp'],
        changelog: [{ version: '0.3', date: '2026-12-23', notes: 'Thêm 5 tầng tháp mới.' }] }),
      row('old-app', { name: 'Old App', platform: 'web', features: ['Cũ'],
        changelog: [{ version: '1.0', date: '2026-11-01', notes: 'Bản cũ.' }] })
    ]);

    const viHtml = renderChangelog({ items, author: 'Tác giả', base, lang: 'vi' });
    assert.match(viHtml, /<section class="newsfeed"/);
    assert.match(viHtml, /Gần đây có gì mới\?/);
    // Chọn đúng 3 thẻ trong ngày mới nhất và ưu tiên đa dạng nền tảng (Web, Game, Windows theo tên A–Z trước khi lặp Web).
    const cardSlugs = [...viHtml.matchAll(/<article class="nf-card[^"]*" data-slug="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(cardSlugs, ['web-a', 'game-a', 'win-a']);
    assert.match(viHtml, /Sửa giao diện mới cho Web A\./);
    assert.match(viHtml, /Tính năng A1/);
    assert.match(viHtml, /Chặn đòn mới/);
    assert.match(viHtml, /data-nf-scope="today"[\s\S]*data-nf-scope="week"[\s\S]*data-nf-scope="recent"/);
    const feedJson = JSON.parse(viHtml.match(/id="cl-newsfeed-data">([^<]+)</)[1]);
    assert.equal(feedJson.length, 5);
    assert.equal(feedJson[0].features.length, 2);

    const enHtml = renderChangelog({ items, author: 'Author', base, lang: 'en' });
    assert.match(enHtml, /What’s new recently\?/);
    assert.match(enHtml, /Refreshed UI for Web A\./);
    assert.match(enHtml, /Feature A1/);
    assert.match(enHtml, /New &amp; notable features/);

    // Không có bản cập nhật nào => không vẽ khung newsfeed rỗng
    const emptyHtml = renderChangelog({ items: [], author: 'Tác giả', base, lang: 'vi' });
    assert.doesNotMatch(emptyHtml, /<section class="newsfeed"/);
  });

  test('Tinh chỉnh UI trang chủ: tách card-badges, gộp catalog-links và thu gọn mặc định 10 thẻ khi >10 dự án', async () => {
    const { renderCatalog } = await import('../apps/api/public-site.js');
    const { normalize } = await import('../packages/domain/rules.js');
    const base = 'https://me.github.io/DevOrbit/';
    const items = projectPublic(Array.from({ length: 14 }, (_, i) => ({
      slug: `app-${i + 1}`, name: `App ${i + 1}`, category: 'Game', summary: `Tóm tắt ${i + 1}`, body: 'B',
      platform: 'game', status: 'beta', state: 'published', approved: true, sample: false, featured: i < 2
    })));
    const homeVi = renderCatalog({ items, base, normalize, lang: 'vi' });
    const homeEn = renderCatalog({ items, base, normalize, lang: 'en' });
    const catGame = renderCatalog({ items, base, normalize, cat: 'game', lang: 'vi' });
    assert.match(homeVi, /<ul class="grid bento" data-fold-limit="10">/);
    assert.match(homeVi, /class="catalog-more" hidden><button type="button" class="btn ghost catalog-more-btn"/);
    assert.match(homeVi, /data-more-tpl="Xem thêm \{n\} dự án khác/);
    assert.match(homeEn, /data-more-tpl="Show \{n\} more projects/);
    assert.doesNotMatch(catGame, /data-fold-limit/);
    assert.match(homeVi, /<p class="card-badges"><span class="badge ?">Game<\/span> <span class="badge st-beta">Thử nghiệm<\/span><\/p>/);
    assert.match(homeVi, /<p class="card-tags"><button type="button" class="quick-open"/);
    assert.match(homeVi, /<div class="catalog-status">[\s\S]*?<div class="catalog-links" hidden><\/div><\/div>/);
  });

  test('Pha 2.3 + 3.1 + 3.3: Labs Phóng hành tinh, Devlog 2 Flagship, nút GitHub Issues an toàn và chuẩn OG Cards', async () => {
    const { renderDetail, renderDiscovery, renderCatalog, renderChangelog, renderUses } = await import('../apps/api/public-site.js');
    const { normalize } = await import('../packages/domain/rules.js');
    const base = 'https://me.github.io/DevOrbit/';
    const items = projectPublic([
      { slug: 'celestia-lab', name: 'Celestia Lab', category: 'Web', summary: 'Nhà chiếu hình', body: 'B',
        platform: 'web', state: 'published', approved: true, sample: false,
        cover: 'https://me.github.io/DevOrbit/assets/covers/celestia-lab.jpg',
        caseStudy: { problem: 'P', solution: 'S', result: 'R' },
        source: 'https://github.com/me/Celestia_Lab' },
      { slug: 'eclipse-ascension', name: 'ECLIPSE: Ascension', category: 'Game', summary: 'Boss fight', body: 'B',
        platform: 'game', state: 'published', approved: true, sample: false,
        source: 'https://github.com/me/EclipseAscension' },
      { slug: 'our-little-universe', name: 'our little universe', category: 'Web', summary: 'Riêng tư', body: 'B',
        platform: 'web', state: 'published', approved: true, sample: false }
    ], ['me.github.io', 'github.com']);

    // Pha 2.3: Labs có #orbit-lab khi có celestia-lab; Devlog có 2 bài mới + mốc 25/12/2026
    const labsVi = renderDiscovery({ page: 'labs', items, author: 'Lâm', base, lang: 'vi' });
    const labsNoCel = renderDiscovery({ page: 'labs', items: items.slice(2), author: 'Lâm', base, lang: 'vi' });
    assert.match(labsVi, /id="orbit-lab"[\s\S]*id="orbit-launch"[\s\S]*id="orbit-reverse"/);
    assert.doesNotMatch(labsNoCel, /id="orbit-lab"/);
    const devlogVi = renderDiscovery({ page: 'devlog', items, author: 'Lâm', base, lang: 'vi' });
    assert.match(devlogVi, /datetime="2026-12-25"/);
    assert.match(devlogVi, /id="celestia-lab"[\s\S]*id="case-celestia-lab"/);
    assert.match(devlogVi, /id="eclipse-ascension"[\s\S]*id="case-eclipse-ascension"[\s\S]*Cách cơ chế hoạt động/);

    // Pha 3.1: nút GitHub Issues chỉ hiện trên repo GitHub công khai, ẩn ở bản riêng tư và preview
    const detPubVi = renderDetail({ pub: items[0], base, lang: 'vi' });
    const detPubEn = renderDetail({ pub: items[0], base, lang: 'en' });
    const detPriv = renderDetail({ pub: items[2], base, lang: 'vi' });
    const detPrev = renderDetail({ pub: items[0], base, lang: 'vi', preview: true });
    assert.match(detPubVi, /class="issue-link" href="https:\/\/github\.com\/me\/Celestia_Lab\/issues\/new\?title=%5Bcelestia-lab%5D%20"/);
    assert.match(detPubVi, /class="btn ghost lab-trial" href="https:\/\/me\.github\.io\/DevOrbit\/labs\/#orbit-lab"/);
    assert.match(detPubVi, /href="#bai-toan"/);
    assert.match(detPubVi, /Hậu trường thiết kế Celestia Lab/);
    const usesVi = renderUses({ items, author: 'Lâm', base, lang: 'vi' });
    assert.match(usesVi, /\/devlog\/#celestia-lab/);
    assert.match(usesVi, /\/devlog\/#eclipse-ascension/);
    assert.match(detPubEn, /Report an issue \(GitHub\)/);
    assert.doesNotMatch(detPriv, /class="issue-link"/);
    assert.doesNotMatch(detPrev, /class="issue-link"/);

    // Pha 3.3: chuẩn hóa OG site_name, locale:alternate, image width/height và fallback share image
    const homeVi = renderCatalog({ items, base, normalize, lang: 'vi' });
    const clEn = renderChangelog({ items, author: 'Lam', base, lang: 'en' });
    assert.match(homeVi, /property="og:site_name" content="DevOrbit"/);
    assert.match(homeVi, /property="og:locale:alternate" content="en_US"/);
    assert.match(homeVi, /property="og:image:width" content="1200"><meta property="og:image:height" content="630"/);
    assert.match(clEn, /property="og:locale:alternate" content="vi_VN"/);
    assert.match(clEn, /property="og:image:width" content="1200"><meta property="og:image:height" content="630"/);
    assert.match(detPubVi, /property="og:image:width" content="1600"><meta property="og:image:height" content="900"/);
    assert.match(detPriv, /property="og:image" content="https:\/\/me\.github\.io\/DevOrbit\/assets\/share\/home\.jpg"/);
    assert.match(detPriv, /property="og:image:width" content="1200"><meta property="og:image:height" content="630"/);
  });

  test('cảnh báo lệch phiên bản tải hiện ngay cạnh nút tải và bảng tải (VI/EN) và tự ẩn khi khớp', async () => {
    const { renderDetail } = await import('../apps/api/public-site.js');
    const base = 'https://me.github.io/DevOrbit/';
    const [pub] = projectPublic([{
      slug: 'desktop-pet', name: 'Desktop Pet', category: 'Windows', summary: 'Thú cưng', body: 'Thú cưng desktop.',
      platform: 'windows', status: 'beta', state: 'published', approved: true, sample: false,
      previewVersion: '1.1.0-rc.1',
      previewNote: 'Phòng riêng và nhật ký trong ảnh thuộc v1.1.0-rc.1, chưa phát hành.',
      downloads: [{ os: 'windows', arch: 'x64', version: '1.0.0-rc.1', channel: 'beta', url: 'https://github.com/me/DevOrbit/releases/download/desktop-pet-v1.0.0-rc.1/pet.zip' }],
      en: { previewNote: 'Private room and diary in screenshots belong to v1.1.0-rc.1, not released yet.' }
    }], ['github.com']);

    const viHtml = renderDetail({ pub, downloads: pub.downloads, base, lang: 'vi' });
    const enHtml = renderDetail({ pub, downloads: pub.downloads, base, lang: 'en' });
    assert.equal((viHtml.match(/class="dl-ver-note"/g) || []).length, 2, 'VI phải hiện ở cả hero lẫn #tai');
    assert.equal((enHtml.match(/class="dl-ver-note"/g) || []).length, 2, 'EN phải hiện ở cả hero lẫn #tai');
    assert.match(viHtml, /<header class="p-hero">[\s\S]*class="dl-ver-note"[^>]*><strong>Bạn sẽ tải v1\.0\.0-rc\.1\.<\/strong> Phòng riêng và nhật ký trong ảnh thuộc v1\.1\.0-rc\.1, chưa phát hành\.<\/p>[\s\S]*<div class="actions">/);
    assert.match(viHtml, /<section id="tai"[\s\S]*class="dl-ver-note"[\s\S]*class="launch-console"/);
    assert.match(enHtml, /<strong>You will download v1\.0\.0-rc\.1\.<\/strong> Private room and diary in screenshots belong to v1\.1\.0-rc\.1, not released yet\./);

    // Tự ẩn hoàn toàn khi phiên bản tải đã khớp previewVersion.
    const matchedDl = [{ ...pub.downloads[0], version: '1.1.0-rc.1' }];
    const matchedVi = renderDetail({ pub, downloads: matchedDl, base, lang: 'vi' });
    const matchedEn = renderDetail({ pub, downloads: matchedDl, base, lang: 'en' });
    assert.doesNotMatch(matchedVi, /class="dl-ver-note"/);
    assert.doesNotMatch(matchedEn, /class="dl-ver-note"/);

    // Khi thiếu en.previewNote, bản EN dùng câu mặc định tiếng Anh, không trộn câu tiếng Việt;
    // khi bản khuyến nghị Windows đã khớp còn macOS cũ hơn, SSR đặt hidden để tránh câu mâu thuẫn.
    const [pubMixed] = projectPublic([{
      slug: 'multi-os', name: 'Multi OS', category: 'Windows', summary: 'Đa nền tảng', body: 'Đa nền tảng.',
      platform: 'windows', status: 'beta', state: 'published', approved: true, sample: false,
      previewVersion: '1.1.0',
      previewNote: 'Ghi chú tiếng Việt riêng.',
      downloads: [
        { os: 'windows', arch: 'x64', version: '1.1.0', channel: 'stable', url: 'https://github.com/me/app/releases/download/v1.1.0/win.exe' },
        { os: 'macos', arch: 'arm64', version: '1.0.0', channel: 'stable', url: 'https://github.com/me/app/releases/download/v1.0.0/mac.dmg' }
      ]
    }], ['github.com']);
    const mixedEn = renderDetail({ pub: pubMixed, downloads: pubMixed.downloads, base, lang: 'en' });
    assert.doesNotMatch(mixedEn, /Ghi chú tiếng Việt riêng/);
    assert.match(mixedEn, /class="dl-ver-note"[^>]*hidden><strong>You will download v1\.1\.0\.<\/strong> Screenshots on this page show v1\.1\.0/);
  });
});
