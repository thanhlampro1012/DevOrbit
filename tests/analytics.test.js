// DevOrbit · tests/analytics.test.js · M5.2 đo lường tùy chọn (Q15)
// Tắt/bật, bấm lặp, preview, mẫu số 0, bot/prefetch, quyền riêng tư (không IP/UA/referrer), giới hạn tốc độ, múi giờ.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { start } from '../apps/api/server.js';
import { isBot, localDate, ctr, summarize, createRateLimiter } from '../packages/domain/analytics.js';
import { utmValue } from '../packages/domain/promo.js';
import { loadConfig } from '../packages/domain/config.js';

const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 DevOrbitTestUA';

async function boot(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-an-'));
  const dbFile = join(dir, 't.db');
  const { server, close } = await start({ env: { APP_MODE: 'test', PORT: '0', ...extra }, dbFile, seed: true });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = async (method, path, { body, raw, token, headers = {} } = {}) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
  const rev = async id => (await api('GET', '/api/admin/drafts/' + id, { token })).json.revision;
  const publish = async (slug, content = {}) => {
    const id = (await api('POST', '/api/admin/drafts', { token, body: { slug, content: { name: slug, ...content } } })).json.id;
    await api('POST', `/api/admin/drafts/${id}/approve`, { token, headers: { 'if-match': String(await rev(id)) } });
    return id;
  };
  // Sự kiện như trình duyệt gửi bằng sendBeacon: text/plain, không cookie, không phiên.
  const ev = (slug, kind, { campaign, ua = BROWSER, headers = {} } = {}) =>
    api('POST', '/api/public/events', { raw: JSON.stringify({ slug, kind, ...(campaign !== undefined ? { campaign } : {}) }), headers: { 'content-type': 'text/plain', 'user-agent': ua, ...headers } });
  const insights = (qs = '') => api('GET', '/api/admin/insights' + qs, { token }).then(r => r.json);
  return { api, token, publish, ev, insights, dbFile, rev, close: async () => { await close(); rmSync(dir, { recursive: true, force: true }); } };
}

// ---------- Domain ----------
describe('M5.2 domain', () => {
  test('isBot: bắt crawler/công cụ xem trước, không bắt nhầm trình duyệt hay điện thoại "Cubot"', () => {
    for (const ua of ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)',
      'facebookexternalhit/1.1', 'curl/8.4.0', 'Mozilla/5.0 HeadlessChrome/120.0', 'GPTBot/1.0', 'Slackbot-LinkExpanding 1.0', '', 'python-requests/2.31'])
      assert.equal(isBot(ua), true, ua);
    for (const ua of [BROWSER, 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Linux; Android 12; Cubot X30) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'])
      assert.equal(isBot(ua), false, ua);
  });
  test('localDate theo múi giờ chủ sở hữu (không theo UTC)', () => {
    const t = new Date('2026-12-16T18:30:00Z');
    assert.equal(localDate(t, 'Asia/Ho_Chi_Minh'), '2026-12-17');
    assert.equal(localDate(t, 'UTC'), '2026-12-16');
  });
  test('CTR: mẫu số 0 => "Chưa có dữ liệu"; có thể vượt 100%', () => {
    assert.equal(ctr(5, 0), 'Chưa có dữ liệu');
    assert.equal(ctr(3, 2), '150%');
    assert.equal(ctr(1, 3), '33.3%');
  });
  test('summarize: gộp theo slug/ngày/chiến dịch, chỉ demo+download tính là nhấp', () => {
    const s = summarize([
      { date: '2026-12-01', slug: 'a', kind: 'page_view', campaign: '', n: 4 },
      { date: '2026-12-01', slug: 'a', kind: 'demo_click', campaign: 'fb', n: 1 },
      { date: '2026-12-02', slug: 'a', kind: 'source_click', campaign: '', n: 9 },
      { date: '2026-12-02', slug: 'b', kind: 'download_click', campaign: 'fb', n: 2 }
    ]);
    assert.equal(s.bySlug.a.clicks, 1);
    assert.equal(s.bySlug.a.ctr, '25%');
    assert.equal(s.bySlug.b.ctr, 'Chưa có dữ liệu');
    assert.deepEqual(s.byDay.map(d => d.date), ['2026-12-01', '2026-12-02']);
    assert.equal(s.byCampaign.fb.clicks, 3);
    assert.equal(s.byCampaign['(không có)'].page_view, 4);
    assert.equal(s.totals.ctr, '75%');
  });
  test('summarize & utmValue: chống prototype pollution với khóa __proto__/constructor', () => {
    const s = summarize([
      { date: '2026-12-25', slug: '__proto__', kind: 'page_view', campaign: '__proto__', n: 5 },
      { date: '2026-12-25', slug: 'a', kind: 'demo_click', campaign: 'constructor', n: 2 }
    ]);
    assert.equal(({}).page_view, undefined);
    assert.equal(({}).clicks, undefined);
    assert.equal(s.totals.page_view, 5);
    assert.equal(s.totals.clicks, 2);
    for (const bad of ['__proto__', 'constructor', 'prototype']) assert.throws(() => utmValue(bad), /utm/);
  });
  test('rate limiter: vượt trần bị chặn, cửa sổ mới mở lại', () => {
    let t = 0;
    const allow = createRateLimiter({ max: 2, windowMs: 1000, now: () => t });
    assert.deepEqual([allow('k'), allow('k'), allow('k'), allow('x')], [true, true, false, true]);
    t = 1000;
    assert.equal(allow('k'), true);
  });
  test('config: ANALYTICS_ENDPOINT phải HTTPS ở prod; local không được bind ra ngoài', () => {
    assert.throws(() => loadConfig({ APP_MODE: 'prod', OWNER_UID: 'u', PUBLIC_BASE_URL: 'https://a', ADMIN_ORIGIN: 'https://b', ANALYTICS_ENDPOINT: 'http://c' }), /ANALYTICS_ENDPOINT phải HTTPS/);
    assert.throws(() => loadConfig({ APP_MODE: 'local', BIND_HOST: '0.0.0.0' }), /chỉ bind loopback/);
    assert.equal(loadConfig({ APP_MODE: 'local' }).analyticsEnabled, false); // mặc định tắt
  });
});

// ---------- Tắt ----------
describe('Q15 đo lường TẮT (mặc định)', () => {
  let app;
  before(async () => { app = await boot(); await app.publish('happy', { platform: 'web' }); });
  after(async () => { await app.close(); });
  test('trang không chèn mã gửi, CSP không mở connect-src; endpoint 404; route admin cũ đã gỡ', async () => {
    const page = await app.api('GET', '/p/happy/');
    assert.doesNotMatch(page.text, /data-analytics/);
    assert.doesNotMatch(page.headers.get('content-security-policy'), /connect-src/);
    assert.equal((await app.ev('happy', 'page_view')).status, 404);
    assert.equal((await app.api('POST', '/api/admin/events', { token: app.token, body: { slug: 'happy', kind: 'page_view' } })).status, 404);
    const ins = await app.insights();
    assert.equal(ins.enabled, false);
    assert.equal(ins.totals.page_view, 0);
    assert.equal(ins.totals.ctr, 'Chưa có dữ liệu');
  });
});

// ---------- Bật ----------
describe('Q15 đo lường BẬT', () => {
  let app, petId;
  before(async () => {
    app = await boot({ ANALYTICS_ENABLED: 'true', ANALYTICS_RATE_PER_MIN: '50', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org' });
    await app.publish('happy', { platform: 'web', demo: 'https://dl.example.org/app' });
    petId = await app.publish('pet', { platform: 'windows' });
    await app.api('POST', '/api/admin/drafts', { token: app.token, body: { slug: 'nhap', content: { name: 'Nháp' } } });
  });
  after(async () => { await app.close(); });

  test('trang công khai có mã gửi + connect-src self; nút hành động gắn loại sự kiện', async () => {
    const page = await app.api('GET', '/p/happy/');
    assert.match(page.text, /<body[^>]* data-analytics="\/api\/public\/events" data-slug="happy">/);
    assert.match(page.headers.get('content-security-policy'), /connect-src 'self'/);
    assert.match(page.text, /class="btn primary" data-ev="demo_click"/);
    assert.match(page.text, /class="share-btn" data-ev="share"/);
    assert.doesNotMatch((await app.api('GET', '/')).text, /data-analytics/); // trang danh mục không đếm page_view
  });
  test('preview không bao giờ gắn mã đo lường', async () => {
    const d = (await app.api('POST', '/api/admin/drafts', { token: app.token, body: { slug: 'xem-thu', content: { name: 'Xem thử' } } })).json.id;
    const r = await app.api('POST', `/api/admin/drafts/${d}/preview`, { token: app.token });
    const html = readFileSync(join(r.json.previewDir, 'index.html'), 'utf8');
    rmSync(r.json.previewDir, { recursive: true, force: true });
    assert.match(html, /PREVIEW/);
    assert.doesNotMatch(html, /data-analytics/);
  });
  test('khách gửi không cần phiên; bấm lặp được đếm từng lần (CTR có thể > 100%)', async () => {
    for (let i = 0; i < 2; i++) assert.equal((await app.ev('happy', 'page_view')).headers.get('x-devorbit-event'), 'counted');
    for (let i = 0; i < 3; i++) await app.ev('happy', 'demo_click');
    const ins = await app.insights('?slug=happy');
    assert.equal(ins.bySlug.happy.page_view, 2);
    assert.equal(ins.bySlug.happy.clicks, 3);
    assert.equal(ins.bySlug.happy.ctr, '150%');
    assert.equal(ins.byDay[0].date, localDate(new Date(), 'Asia/Ho_Chi_Minh'));
    assert.equal(ins.range.timeZone, 'Asia/Ho_Chi_Minh');
  });
  test('bỏ qua: bot, prefetch, slug chưa công khai/không tồn tại — vẫn trả 204', async () => {
    const cases = [
      [await app.ev('pet', 'page_view', { ua: 'Mozilla/5.0 (compatible; Googlebot/2.1)' }), 'ignored-bot'],
      [await app.ev('pet', 'page_view', { headers: { 'sec-purpose': 'prefetch;prerender' } }), 'ignored-prefetch'],
      [await app.ev('nhap', 'page_view'), 'ignored-unpublished'],
      [await app.ev('khong-co', 'page_view'), 'ignored-unpublished']
    ];
    for (const [r, why] of cases) { assert.equal(r.status, 204); assert.equal(r.headers.get('x-devorbit-event'), why); }
    assert.equal((await app.insights('?slug=pet')).totals.page_view, 0);
  });
  test('dữ liệu sai: kind lạ / không phải JSON 400; quá 1 KB 413', async () => {
    assert.equal((await app.ev('happy', 'hack')).status, 400);
    assert.equal((await app.api('POST', '/api/public/events', { raw: 'not json', headers: { 'content-type': 'text/plain', 'user-agent': BROWSER } })).status, 400);
    assert.equal((await app.api('POST', '/api/public/events', { raw: JSON.stringify({ slug: 'happy', kind: 'share', pad: 'x'.repeat(1100) }), headers: { 'user-agent': BROWSER } })).status, 413);
  });
  test('mã chiến dịch: chuẩn hóa; mã sai bị bỏ (vẫn đếm, không gán chiến dịch); lọc theo chiến dịch', async () => {
    await app.ev('pet', 'page_view', { campaign: 'Ra Mắt' });
    await app.ev('pet', 'download_click', { campaign: 'Ra Mắt' });
    await app.ev('pet', 'page_view', { campaign: '<script>' });
    const all = await app.insights('?slug=pet');
    assert.equal(all.byCampaign['ra-mat'].ctr, '100%');
    assert.equal(all.byCampaign['(không có)'].page_view, 1);
    assert.equal((await app.insights('?campaign=ra-mat')).totals.page_view, 1);
  });
  test('lọc ngày: ngoài khoảng => 0; khoảng sai => 422', async () => {
    assert.equal((await app.insights('?from=2000-01-01&to=2000-01-31')).totals.page_view, 0);
    assert.equal((await app.api('GET', '/api/admin/insights?from=2026-12-31&to=2026-01-01', { token: app.token })).status, 422);
    assert.equal((await app.api('GET', '/api/admin/insights?from=hom-qua', { token: app.token })).status, 422);
  });
  test('quyền riêng tư: bảng chỉ có cột tổng hợp; file DB không chứa User-Agent, IP hay referrer', async () => {
    await app.ev('happy', 'share', { headers: { referer: 'https://ban-be.example/bai-viet?id=REF-SECRET' } });
    const db = new DatabaseSync(app.dbFile);
    const cols = db.prepare('PRAGMA table_info(daily_metric)').all().map(c => c.name);
    db.close();
    assert.deepEqual(cols.sort(), ['campaign', 'count', 'date', 'kind', 'owner_id', 'slug']);
    for (const f of [app.dbFile, app.dbFile + '-wal'].filter(existsSync)) {
      const bytes = readFileSync(f).toString('latin1');
      assert.ok(!bytes.includes('DevOrbitTestUA') && !bytes.includes('REF-SECRET'), f);
    }
  });
  test('giới hạn tốc độ theo (slug, loại): vượt trần bị bỏ qua', async () => {
    const seen = [];
    for (let i = 0; i < 52; i++) seen.push((await app.ev('pet', 'share')).headers.get('x-devorbit-event'));
    assert.equal(seen.filter(x => x === 'counted').length, 50);
    assert.equal(seen.at(-1), 'ignored-rate');
    assert.equal((await app.ev('pet', 'source_click')).headers.get('x-devorbit-event'), 'counted'); // loại khác không bị ảnh hưởng
  });
  test('gỡ sản phẩm: sự kiện sau đó bị bỏ qua', async () => {
    const live = (await app.api('GET', '/api/admin/drafts/' + petId, { token: app.token })).json.revisions.find(r => r.state === 'published');
    await app.api('POST', `/api/admin/revisions/${live.id}/withdraw`, { token: app.token });
    assert.equal((await app.ev('pet', 'page_view')).headers.get('x-devorbit-event'), 'ignored-unpublished');
  });
});

// ---------- Bản xuất tĩnh ----------
describe('Q15 đo lường trong bản xuất tĩnh', () => {
  const exportAndRead = async (env) => {
    const app = await boot(env);
    try {
      await app.publish('happy');
      const r = await app.api('POST', '/api/admin/site/export', { token: app.token });
      const html = readFileSync(join(r.json.dir, 'p', 'happy', 'index.html'), 'utf8');
      rmSync(r.json.dir, { recursive: true, force: true });
      if (existsSync(join('dist', 'site')) && !readdirSync(join('dist', 'site')).length) rmSync(join('dist', 'site'), { recursive: true });
      return html;
    } finally { await app.close(); }
  };
  test('bật nhưng không có ANALYTICS_ENDPOINT: bản tĩnh không gắn mã gửi (hosting tĩnh không có máy đếm)', async () => {
    assert.doesNotMatch(await exportAndRead({ ANALYTICS_ENABLED: 'true' }), /data-analytics/);
  });
  test('có ANALYTICS_ENDPOINT: bản tĩnh gửi về đúng endpoint tuyệt đối', async () => {
    assert.match(await exportAndRead({ ANALYTICS_ENABLED: 'true', ANALYTICS_ENDPOINT: 'https://stats.example.org/api/public/events' }),
      /data-analytics="https:\/\/stats\.example\.org\/api\/public\/events" data-slug="happy"/);
  });
});
