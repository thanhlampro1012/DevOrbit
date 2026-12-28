// DevOrbit · apps/api · server HTTP (Node thuần, 0 dependency)
// - /api/admin/* : mọi thao tác cần phiên chủ sở hữu (Bearer token)
// - /api/public/*, /p/:slug : chỉ nội dung đã duyệt / dữ liệu công khai
// - preview: HTML tạm trong dist/preview — không phải công bố
// - prod: loadConfig từ chối khởi động khi thiếu cấu hình (Q01)
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, rmSync, statSync, appendFileSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { openStore, HttpError, audit, nowIso, checkIfMatch, listItems } from './store.js';
import { createAuthService, tokenFrom, SESSION_COOKIE } from './auth.js';
import { createSyncEngine } from './sync.js';
import { loadConfig, validateSiteProfile, serializeSiteProfile } from '../../packages/domain/config.js';
import {
  projectPublic, releaseGate, scopeProgress, findCycle, normalize, esc as h, scanSecrets, cleanUrl, videoSourceOk, safeMarkdown
} from '../../packages/domain/rules.js';
import { packStaticMedia, gitMediaResolver } from '../../packages/domain/media-pack.js';
import { hasClip } from './discovery.js';
import { minifyAsset, minifyHtml } from '../../packages/domain/minify.js';
import { createMockGitHubAdapter, createDisabledGitHubAdapter, createGitHubAdapter, createMockLinkChecker, createHttpLinkChecker, permissionLabel } from '../../packages/domain/adapters.js';
import { readTemplate } from './template.js';
import { renderCatalog, renderDiscovery, renderTryMe, renderDetail, render404, renderRedirect, renderUses, renderChangelog, renderSearchIndex, renderFeed, publicCsp, abs, catalogOrder, relatedProducts, usesPrefetch, setMediaVariants, setSiteCounter, setAssetVersions, LANGS, langPath, pPath, sharePages, SHOW_CV } from './public-site.js';
import { PLATFORMS as PLATFORM_KEYS } from '../../packages/domain/rules.js';
import { campaignUrl, campaignParams, captions, utmValue } from '../../packages/domain/promo.js';
import { qrSvg } from '../../packages/domain/qr.js';
import { logEvent, setLogSilent } from '../../packages/domain/logger.js';
import { latestBackup, collectHealth, dbHealth } from '../../packages/domain/health.js';
import { EVENT_KINDS, isBot, localDate, summarize, createRateLimiter } from '../../packages/domain/analytics.js';

export const dbLockPath = dbFile => dbFile + '.lock';
export const withdrawLedgerPath = dbFile => dbFile + '.withdrawn.jsonl';

// UI quản trị (SPA tĩnh) nằm ở apps/admin; trang công khai ở apps/public — chỉ dữ liệu đã duyệt mới ra public.
const ADMIN_DIR = fileURLToPath(new URL('../admin/', import.meta.url));
// Module của Admin (apps/admin/js/*.js) phục vụ tại /admin-js/<tên>.js — danh sách cố định lúc khởi động, không nhận đường dẫn tùy ý.
const ADMIN_MODULES = Object.fromEntries(readdirSync(join(ADMIN_DIR, 'js')).filter(f => /^[a-z-]+\.js$/.test(f)).map(f => ['/admin-js/' + f, [join(ADMIN_DIR, 'js'), f]]));
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const PUBLIC_ASSETS = ['sky.js', 'catalog.js', 'catalog.css', 'orbit.css', 'orbit.js', 'dialogs.css', 'map.js', 'command.js', 'updates.js', 'updates.css', 'profile.css', 'product.js', 'product.css', ...(SHOW_CV ? ['profile.js'] : []), 'stories.css', 'video.js', 'samples.css', 'samples.js', 'labs.css', 'labs.js', 'tryme.css', 'tryme.js', 'discovery.css', 'discovery.js', 'public.css', 'public.js', 'theme.js'];
const PUBLIC_ROUTES = Object.fromEntries(PUBLIC_ASSETS.map(file => ['/' + file, [PUBLIC_DIR, file]]));

export function createApp(config, { dbFile, seed = true, adapter, linkChecker, mediaResolver, resumeSync = true } = {}) {
  setMediaVariants(config.mediaVariants); // ảnh WebP nhiều cỡ (null => chỉ ảnh gốc)
  if (config.mode === 'test' && process.env.LOG_JSON !== '1') setLogSilent(true); // Pha 7: test không xả log (pipe đầy => treo)
  setSiteCounter(config.siteProfile.goatcounter); // đếm lượt xem GoatCounter (trống => tắt)
  // Pha 3: ?v=<hash> cho CSS/JS công khai (cache-busting). Tính lại khi build bản tĩnh để luôn khớp nội dung đóng gói.
  const versionsOf = src => Object.fromEntries(Object.entries(src).map(([f, t]) => [f, createHash('sha256').update(t).digest('hex').slice(0, 8)]));
  const assetVersions = () => versionsOf({
    ...Object.fromEntries(PUBLIC_ASSETS.map(f => [f, readFileSync(join(PUBLIC_DIR, f))])),
    'assets/tryme/pet-atlas.png': readFileSync(join(PUBLIC_DIR, 'tryme', 'pet-atlas.png'))
  });
  setAssetVersions(assetVersions());
  const DB_PATH = dbFile || config.dbFile;
  const store = openStore(DB_PATH, { seed });
  // Sổ gỡ (M7.1, Q17): ghi NGOÀI DB, chỉ nối thêm. Khôi phục backup cũ đọc sổ này để không làm sản phẩm đã gỡ sống lại.
  const LEDGER = DB_PATH === ':memory:' ? null : withdrawLedgerPath(DB_PATH);
  const db = store.db;
  // prod (M8): DB không seed => tạo hồ sơ chủ sở hữu theo OWNER_UID một lần (không đổi dữ liệu có sẵn).
  if (config.mode === 'prod' && config.ownerUid)
    db.prepare('INSERT OR IGNORE INTO owner(id, display_name) VALUES (?, ?)').run(config.ownerUid, process.env.OWNER_NAME || 'Chủ dự án');
  const auth = createAuthService(store, config);
  // prod: không bao giờ rơi về mock (Pha 1). Thiếu adapter ở prod chỉ xảy ra khi GITHUB_DISABLED=true (config đã chặn trường hợp khác).
  const fallbackAdapter = () => config.mode === 'prod' ? createDisabledGitHubAdapter() : createMockGitHubAdapter();
  const repoSource = adapter?.repos ? adapter : fallbackAdapter();
  const engine = createSyncEngine(store, adapter || repoSource, { retryBaseMs: config.syncRetryBaseMs ?? 1000 });
  // Pha 2: job đồng bộ dở dang (server tắt giữa chừng) được nhận lại khi khởi động — không bị bỏ rơi.
  if (resumeSync) engine.resume();
  const TEMPLATE = readTemplate();
  // local/test: kiểm link giả lập (không gọi mạng). prod: HEAD thật — chưa xác minh trên mạng thật.
  // Pha 3: LINK_CHECK_REAL=true => kiểm HTTP thật cả ở local; prod luôn kiểm thật.
  const links = linkChecker || (config.demo && !config.linkCheckReal ? createMockLinkChecker() : createHttpLinkChecker());
  const mediaHosts = () => config.allowedMediaHosts || [];
  const hosts = () => [...new Set([...(config.allowedMediaHosts || []), ...(config.allowedDownloadHosts || [])])];
  const siteOwner = () => config.ownerUid || 'owner-local';
  const author = () => config.siteAuthor || db.prepare('SELECT display_name n FROM owner WHERE id = ?').get(siteOwner())?.n || '';

  // Header an toàn chung (M6.1): chống nhúng khung, chống đoán MIME, cô lập cửa sổ; HSTS chỉ khi chạy HTTPS ở prod.
  const SEC = {
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    ...(config.mode === 'prod' && String(config.publicBaseUrl).startsWith('https:') ? { 'Strict-Transport-Security': 'max-age=31536000' } : {})
  };
  function json(res, code, obj, extra = {}) {
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
      ...SEC, ...extra
    });
    res.end(JSON.stringify(obj, null, 1));
  }
  const connectOrigins = () => { const ep = analyticsEndpoint(false); return !ep ? [] : ep.startsWith('/') ? ["'self'"] : [new URL(ep).origin]; };
  const acceptsGzip = req => String(req?.headers?.['accept-encoding'] || '')
    .split(',')
    .some(part => {
      const [enc, ...params] = part.trim().toLowerCase().split(';').map(s => s.trim());
      if (enc !== 'gzip' && enc !== 'x-gzip') return false;
      const qp = params.find(p => /^q\s*=/.test(p));
      return !qp || Number(qp.replace(/^q\s*=\s*/, '')) > 0;
    });
  function etagMatches(header, etag) {
    const raw = String(header || '').trim();
    if (!raw) return false;
    if (raw === '*') return true;
    const norm = s => s.trim().replace(/^W\//, '');
    const target = norm(etag);
    return raw.split(',').some(part => norm(part) === target);
  }
  function sendText(req, res, code, headers, body) {
    const raw = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
    const vary = headers.Vary ? `${headers.Vary}, Accept-Encoding` : 'Accept-Encoding';
    if (acceptsGzip(req) && raw.length >= 1024) {
      const gz = gzipSync(raw, { level: 6 });
      res.writeHead(code, { ...headers, 'Content-Encoding': 'gzip', Vary: vary, 'Content-Length': gz.length });
      res.end(gz);
      return;
    }
    res.writeHead(code, { ...headers, ...(raw.length >= 1024 ? { Vary: vary } : {}), 'Content-Length': raw.length });
    res.end(raw);
  }
  function publicHtmlHeaders() {
    return {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache',
      'Content-Security-Policy': publicCsp(mediaHosts(), connectOrigins(), { speculation: usesPrefetch(config.publicBaseUrl) }),
      'Referrer-Policy': 'strict-origin-when-cross-origin', ...SEC
    };
  }
  function publicHtml(res, code, body) {
    sendText(res._req, res, code, publicHtmlHeaders(), body);
  }
  const pubRespCache = { key: null, map: new Map() };
  function sendCachedText(req, res, cacheKey, headers, renderFn) {
    publishedItems(); // đồng bộ pubCache.key với total_changes + data_version trước khi tra cache
    if (pubRespCache.key !== pubCache.key) {
      pubRespCache.map.clear();
      pubRespCache.key = pubCache.key;
    }
    let entry = pubRespCache.map.get(cacheKey);
    if (!entry) {
      const raw = Buffer.from(String(renderFn()), 'utf8');
      const etag = '"' + createHash('sha256').update(raw).digest('base64url').slice(0, 22) + '"';
      entry = { raw, gz: null, etag, etagGz: null };
      if (pubRespCache.map.size >= 128) pubRespCache.map.delete(pubRespCache.map.keys().next().value);
      pubRespCache.map.set(cacheKey, entry);
    }
    const vary = headers.Vary ? `${headers.Vary}, Accept-Encoding` : 'Accept-Encoding';
    if (acceptsGzip(req) && entry.raw.length >= 1024) {
      if (!entry.gz) {
        entry.gz = gzipSync(entry.raw, { level: 6 });
        entry.etagGz = '"' + createHash('sha256').update(entry.gz).digest('base64url').slice(0, 22) + '"';
      }
      if (etagMatches(req.headers['if-none-match'], entry.etagGz)) {
        res.writeHead(304, { ...headers, 'Content-Encoding': 'gzip', Vary: vary, ETag: entry.etagGz });
        return res.end();
      }
      res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: vary, ETag: entry.etagGz, 'Content-Length': entry.gz.length });
      res.end(entry.gz);
      return;
    }
    if (etagMatches(req.headers['if-none-match'], entry.etag)) {
      res.writeHead(304, { ...headers, ...(entry.raw.length >= 1024 ? { Vary: vary } : {}), ETag: entry.etag });
      return res.end();
    }
    res.writeHead(200, { ...headers, ...(entry.raw.length >= 1024 ? { Vary: vary } : {}), ETag: entry.etag, 'Content-Length': entry.raw.length });
    res.end(entry.raw);
  }
  function sendCachedPublicHtml(req, res, cacheKey, renderFn) {
    sendCachedText(req, res, cacheKey, publicHtmlHeaders(), renderFn);
  }

  // ---------- nội dung công khai (M4) ----------
  // Trạng thái link của draft: Map url => state. URL chưa kiểm coi như chưa được hiện.
  const linkStates = (o, draftId) => new Map(db.prepare('SELECT url, state FROM link_state WHERE owner_id = ? AND draft_id = ?').all(o, draftId).map(r => [r.url, r.state]));
  // Bản công khai của một draft đang published: snapshot đã duyệt + chỉ link đã kiểm "ok".
  function livePublic(o, draft) {
    const rev = db.prepare("SELECT * FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published'").get(o, draft.id);
    if (!rev) return null;
    let content;
    try { content = revContent(rev, draft, hosts()); } catch { return null; }
    if (!content) return null;
    let pub;
    try { pub = toPublic(content, hosts()); } catch { return null; } // host bị gỡ khỏi danh sách duyệt => không hiện
    return { rev, ...filterLinks(pub, linkStates(o, draft.id)) };
  }
  // Q13: link hỏng/thu hồi bị ẩn; trang giới thiệu vẫn hiện nếu còn hợp lệ.
  function filterLinks(pub, states) {
    const ok = u => u && states.get(u) === 'ok';
    const downloads = pub.downloads.filter(d => ok(d.url));
    if (pub.download && ok(pub.download)) downloads.push({ url: pub.download, version: pub.downloadLabel, channel: 'stable', os: 'windows', arch: 'x64', size: null, sha256: '', date: '', label: pub.downloadLabel, viaGithubReleases: false });
    return { pub: { ...pub, demo: ok(pub.demo) ? pub.demo : '', source: ok(pub.source) ? pub.source : '' }, downloads };
  }
  // Danh sách URL cần kiểm của một nội dung công khai.
  function linkTargets(pub) {
    return [
      ...pub.downloads.map(d => ({ url: d.url, kind: 'download' })),
      ...(pub.download ? [{ url: pub.download, kind: 'download' }] : []),
      ...(pub.demo ? [{ url: pub.demo, kind: 'demo' }] : []),
      ...(pub.source ? [{ url: pub.source, kind: 'source' }] : []),
      // Pha 3: video MP4/WebM ngoài (không phải youtube:) cũng được kiểm MIME + kích thước + byte đầu.
      ...(/^https:\/\//.test(pub.video || '') ? [{ url: pub.video, kind: 'video' }] : [])
    ];
  }
  // Kiểm link (không động tới URL đã thu hồi — thu hồi chỉ gỡ khi chủ sở hữu bật lại).
  async function checkLinks(o, draftId, pub) {
    const targets = linkTargets(pub);
    const keepUrls = new Set(targets.map(t => t.url));
    const out = [];
    for (const t of targets) {
      const prev = db.prepare('SELECT state FROM link_state WHERE owner_id = ? AND draft_id = ? AND url = ?').get(o, draftId, t.url);
      if (prev?.state === 'revoked') { out.push({ ...t, state: 'revoked', note: 'Đã thu hồi' }); continue; }
      const r = await links.check(t.url, hosts(), { kind: t.kind });
      db.prepare(`INSERT INTO link_state(owner_id,draft_id,url,kind,state,note,checked_at) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(owner_id,draft_id,url) DO UPDATE SET state = excluded.state, note = excluded.note, checked_at = excluded.checked_at, kind = excluded.kind`)
        .run(o, draftId, t.url, t.kind, r.state, r.note ?? null, nowIso());
      out.push({ ...t, ...r });
    }
    // Dọn trạng thái link cũ không còn xuất hiện trên bản công khai (trừ link đã thu hồi) để không kẹt cảnh báo broken mãi.
    for (const old of db.prepare("SELECT url FROM link_state WHERE owner_id = ? AND draft_id = ? AND state <> 'revoked'").all(o, draftId)) {
      if (!keepUrls.has(old.url)) db.prepare('DELETE FROM link_state WHERE owner_id = ? AND draft_id = ? AND url = ?').run(o, draftId, old.url);
    }
    return out;
  }
  // Nội dung draft kèm media trong thư viện (ảnh) — dùng cho preview, so sánh và duyệt.
  function draftContent(o, row) {
    const content = { ...JSON.parse(row.content), sample: false };
    const media = db.prepare("SELECT url, description FROM media WHERE owner_id = ? AND draft_id = ? AND kind = 'image' ORDER BY created_at").all(o, row.id);
    if (media.length) content.media = media.map(m => ({ url: m.url, description: m.description }));
    return content;
  }
  // ---------- site công khai: dùng chung cho server và bản xuất tĩnh ----------
  const platformsWithItems = (pubs) => PLATFORM_KEYS.filter(k => pubs.some(p => p.platform === k));
  function sitemapXml(items) {
    const pubs = items.map(x => x.pub), base = config.publicBaseUrl;
    const paths = ['/', '/changelog/', '/uses/', '/labs/', '/try/', '/devlog/', ...platformsWithItems(pubs).map(k => `/c/${k}/`), ...pubs.map(p => pPath(p.slug))];
    const urls = LANGS.flatMap(l => paths.map(x => abs(base, langPath(l, x))));
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
      + urls.map(u => `<url><loc>${h(u)}</loc></url>`).join('\n') + '\n</urlset>\n';
  }
  // Không index khu quản trị và API; preview nằm ngoài server (dist/preview).
  const robotsTxt = () => `User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${abs(config.publicBaseUrl, '/sitemap.xml')}\n`;
  // Đo lường (M5.2): trang của máy chủ gửi về /api/public/events cùng origin; bản tĩnh chỉ khi có ANALYTICS_ENDPOINT.
  const analyticsEndpoint = (staticSite) => !config.analyticsEnabled ? null
    : config.analyticsEndpoint || (staticSite ? null : '/api/public/events');
  function detailPage(x, items, { staticSite = false, lang = 'vi' } = {}) {
    // Trước / tiếp theo theo đúng thứ tự trang chủ, quay vòng (chỉ khi có từ 2 sản phẩm).
    const order = catalogOrder(items.map(i => i.pub)), i = order.findIndex(p => p.slug === x.pub.slug), n = order.length;
    const nav = n > 1 && i >= 0 ? { prev: order[(i - 1 + n) % n], next: order[(i + 1) % n] } : {};
    const related = relatedProducts(x.pub, order, nav.prev, nav.next);
    return renderDetail({ pub: x.pub, downloads: x.downloads, related, ...nav, base: config.publicBaseUrl, author: author(), rev: x.rev, analyticsEndpoint: analyticsEndpoint(staticSite), lang, profile: config.siteProfile, allItems: items.map(i => i.pub) });
  }
  function buildStaticSite() {
    // Pha 4: bản tĩnh dùng CSS/JS đã minify nhẹ; ?v= tính trên ĐÚNG nội dung được đóng gói. Xong (kể cả lỗi) trả lại
    // phiên bản của tệp gốc cho máy chủ dev đang chạy — nó vẫn phục vụ tệp gốc.
    const built = Object.fromEntries(PUBLIC_ASSETS.map(f => [f, minifyAsset(f, readFileSync(join(PUBLIC_DIR, f), 'utf8'))]));
    setAssetVersions(versionsOf({ ...built, 'assets/tryme/pet-atlas.png': readFileSync(join(PUBLIC_DIR, 'tryme', 'pet-atlas.png')) }));
    try { return buildStaticFiles(built); } finally { setAssetVersions(assetVersions()); }
  }
  function buildStaticFiles(built) {
    const base = config.publicBaseUrl, items = publishedItems(), pubs = items.map(x => x.pub);
    const files = new Map();
    // Mỗi ngôn ngữ một cây trang: tiếng Việt ở gốc, tiếng Anh dưới en/ (cùng bản đã duyệt).
    for (const lang of LANGS) {
      const dir = langPath(lang, '/').slice(1);
      files.set(dir + 'index.html', renderCatalog({ items: pubs, author: author(), base, normalize, staticSite: true, profile: config.siteProfile, lang }));
      files.set(dir + 'changelog/index.html', renderChangelog({ items: pubs, author: author(), base, profile: config.siteProfile, lang }));
      files.set(dir + 'uses/index.html', renderUses({ items: pubs, author: author(), base, profile: config.siteProfile, lang }));
      files.set(dir + 'search-index.json', renderSearchIndex({ items: pubs, base, lang, normalize }));
      files.set(dir + 'feed.xml', renderFeed({ items: pubs, author: author(), base, lang }));
      for (const page of ['labs', 'devlog']) files.set(dir + page + '/index.html', renderDiscovery({ page, items: pubs, author: author(), base, profile: config.siteProfile, lang }));
      const downloadsMap = Object.fromEntries(items.map(x => [x.pub.slug, x.downloads]));
      files.set(dir + 'try/index.html', renderTryMe({ items: pubs, downloadsMap, author: author(), base, profile: config.siteProfile, lang }));
      for (const p of pubs) files.set(dir + 'p/' + p.slug + '/feed.xml', renderFeed({ product: p.slug, items: [p], author: author(), base, lang }));
      for (const k of platformsWithItems(pubs)) files.set(`${dir}c/${k}/index.html`, renderCatalog({ items: pubs, downloadsMap, author: author(), base, cat: k, normalize, staticSite: true, profile: config.siteProfile, lang }));
      for (const x of items) files.set(`${dir}p/${x.pub.slug}/index.html`, detailPage(x, items, { staticSite: true, lang }));
      // Slug cũ đã duyệt: trang chuyển hướng (meta refresh + canonical), chỉ khi sản phẩm còn công khai.
      for (const r of db.prepare('SELECT slug, draft_id FROM slug_redirect WHERE owner_id = ?').all(siteOwner())) {
        const to = items.find(x => x.rev.draft_id === r.draft_id);
        if (to && !files.has(`${dir}p/${r.slug}/index.html`)) files.set(`${dir}p/${r.slug}/index.html`, renderRedirect(base, langPath(lang, pPath(to.pub.slug))));
      }
    }
    files.set('404.html', render404(base));
    for (const f of PUBLIC_ASSETS) files.set(f, built[f]);
    files.set('sitemap.xml', sitemapXml(items));
    files.set('robots.txt', robotsTxt());
    if (pubs.some(p => p.slug === 'voice-studio')) {
      files.set('assets/clips/voice-example.wav', readFileSync(join(PUBLIC_DIR, 'clips', 'voice-example.wav')));
    }
    for (const p of pubs.filter(hasClip)) {
      const name = p.slug + '.webm';
      files.set('assets/clips/' + name, readFileSync(join(PUBLIC_DIR, 'clips', name)));
    }
    for (const page of sharePages) {
      const name = page + '.jpg';
      files.set('assets/share/' + name, readFileSync(join(PUBLIC_DIR, 'share', name)));
    }
    files.set('assets/tryme/pet-atlas.png', readFileSync(join(PUBLIC_DIR, 'tryme', 'pet-atlas.png')));
    const media = finishStatic(files);
    const manifest = {
      generatedAt: nowIso(), base, media,
      products: items.map(x => ({ slug: x.pub.slug, revision: x.rev.id, hash: x.rev.content_hash })),
      files: [...files].map(([path, c]) => ({ path, bytes: Buffer.byteLength(c), sha256: createHash('sha256').update(c).digest('hex') }))
    };
    files.set('manifest.json', JSON.stringify(manifest, null, 1) + '\n');
    return { files, manifest };
  }
  // Pha 3: ảnh đã duyệt => assets/ trong artifact; video => URL ghim commit + metadata; meta CSP cho hosting tĩnh
  // (GitHub Pages không đặt header): giống header của máy chủ, bỏ frame-ancestors (không có hiệu lực trong <meta>).
  function finishStatic(files) {
    const resolver = mediaResolver || (config.mediaDir ? gitMediaResolver({ repoDir: config.mediaDir, mediaBase: config.mediaBase }) : null);
    let media;
    try { media = packStaticMedia(files, { base: config.publicBaseUrl, mediaBase: config.mediaBase, mediaDir: config.mediaDir, resolver }); }
    catch (e) { throw Object.assign(e, { status: 422, expose: true }); } // ảnh thiếu/sai định dạng, video không ghim => từ chối build, nói rõ lý do
    const ep = analyticsEndpoint(true);
    // Chỉ host media còn được dùng sau khi đóng gói (gồm cả host video vừa ghim sang cdn.jsdelivr.net).
    const html = [...files].filter(([p]) => p.endsWith('.html')).map(([, c]) => String(c)).join('\n');
    const pinnedHosts = (media.videos || []).map(v => { try { return new URL(v.url).hostname; } catch { return ''; } }).filter(Boolean);
    const used = [...new Set([...mediaHosts(), ...pinnedHosts])].filter(x => html.includes('https://' + x + '/'));
    const epOrigins = !ep ? [] : ep.startsWith('/') ? ["'self'"] : [new URL(ep).origin];
    const csp = publicCsp(used, epOrigins, { speculation: usesPrefetch(config.publicBaseUrl) })
      .split('; ').filter(d => !d.startsWith('frame-ancestors')).join('; ');
    const meta = `<meta http-equiv="Content-Security-Policy" content="${h(csp)}">`;
    // Danh mục lặp rất nhiều đường dẫn ảnh. Giữ nguyên thư mục con của Pages và URL chia sẻ.
    const origin = new URL(config.publicBaseUrl).origin;
    for (const [path, content] of files) {
      if (!path.endsWith('.html')) continue;
      let page = String(content).replace('<meta charset="utf-8">', '<meta charset="utf-8">' + meta);
      if (page.includes('id="catalog-module"') || page.includes('id="updates-module"')) {
        page = page.replace(/\b(?:srcset|data-cover|src)="[^"]*"/g, attr =>
          attr.replaceAll(origin + '/', '/'));
      }
      files.set(path, minifyHtml(page));
    }
    return media;
  }

  // Giao dịch nguyên khối: lỗi giữa chừng => ROLLBACK, không để 0 hoặc 2 bản published.
  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  // Slug mới không được trùng draft khác hoặc slug cũ đang chuyển hướng của draft khác.
  function assertSlugFree(o, slug, draftId) {
    if (typeof slug !== 'string' || slug.length > 72 || !SLUG_RE.test(slug)) throw new HttpError(422, 'Slug chỉ gồm a-z, 0-9 và "-" (tối đa 72 ký tự)');
    const d = db.prepare('SELECT id FROM product_draft WHERE owner_id = ? AND slug = ?').get(o, slug);
    if (d && d.id !== draftId) throw new HttpError(409, 'Slug đã dùng');
    const r = db.prepare('SELECT draft_id FROM slug_redirect WHERE owner_id = ? AND slug = ?').get(o, slug);
    if (r && r.draft_id !== draftId) throw new HttpError(409, 'Slug đang chuyển hướng tới sản phẩm khác');
    for (const p of db.prepare("SELECT draft_id, content FROM public_revision WHERE owner_id = ? AND state = 'published' AND content IS NOT NULL").all(o))
      if (p.draft_id !== draftId && JSON.parse(p.content).slug === slug) throw new HttpError(409, 'Slug đang được một sản phẩm khác dùng công khai');
  }
  // Thay bản công khai: superseded bản cũ, ghi chuyển hướng nếu slug đã duyệt đổi, chèn snapshot mới.
  function publishRevision(o, draftId, content, hash, actor) {
    return tx(() => {
      const prev = db.prepare("SELECT content FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published'").get(o, draftId);
      const prevSlug = prev?.content ? JSON.parse(prev.content).slug : null;
      if (prevSlug && prevSlug !== content.slug)
        db.prepare('INSERT OR REPLACE INTO slug_redirect(owner_id,slug,draft_id,created_at) VALUES (?,?,?,?)').run(o, prevSlug, draftId, nowIso());
      db.prepare('DELETE FROM slug_redirect WHERE owner_id = ? AND slug = ? AND draft_id = ?').run(o, content.slug, draftId);
      db.prepare("UPDATE public_revision SET state = 'superseded' WHERE owner_id = ? AND draft_id = ? AND state = 'published'").run(o, draftId);
      const revId = 'rev-' + Math.random().toString(36).slice(2, 10);
      db.prepare('INSERT INTO public_revision(owner_id,draft_id,id,content_hash,approved_by,approved_at,published_at,state,created_at,content) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(o, draftId, revId, hash, actor, nowIso(), nowIso(), 'published', nowIso(), JSON.stringify(content));
      return revId;
    });
  }
  // Slug cũ => slug hiện công khai của cùng draft (null nếu draft đã gỡ: không chuyển hướng).
  function redirectTarget(o, slug, items) {
    const r = db.prepare('SELECT draft_id FROM slug_redirect WHERE owner_id = ? AND slug = ?').get(o, slug);
    if (!r) return null;
    return items.find(x => x.rev.draft_id === r.draft_id)?.pub.slug ?? null;
  }
  function publishedItems() {
    // Cache theo trạng thái DB: total_changes() đổi khi chính server ghi, data_version đổi khi kết nối khác ghi.
    // Không cần nhớ xóa cache ở từng route; dữ liệu trả về là bản sao chỉ đọc (đóng băng nông).
    const key = db.prepare('SELECT total_changes() t').get().t + ':' + db.prepare('PRAGMA data_version').get().data_version;
    if (pubCache.key === key) return pubCache.items;
    const o = siteOwner();
    const items = db.prepare('SELECT * FROM product_draft WHERE owner_id = ? ORDER BY id').all(o).map(d => livePublic(o, d)).filter(Boolean);
    for (const x of items) Object.freeze(x);
    pubCache.key = key; pubCache.items = Object.freeze(items);
    return items;
  }
  const pubCache = { key: null, items: null };

  // Ghép Buffer rồi mới giải mã UTF-8 (ghép chuỗi theo chunk làm vỡ ký tự tiếng Việt nằm giữa 2 chunk).
  // Quá giới hạn: bỏ phần thừa nhưng vẫn đọc hết để client nhận được 413; quá 8 lần mới cắt kết nối.
  function readBody(req, limit) { return readBodyBuf(req, limit).then(b => b.toString('utf8')); }
  // Bytes thô (webhook: HMAC phải tính trên đúng byte GitHub gửi, không qua giải mã/mã hóa lại).
  function readBodyBuf(req, limit) {
    return new Promise((resolve, reject) => {
      const chunks = []; let size = 0;
      req.on('data', c => {
        size += c.length;
        if (size <= limit) chunks.push(c);
        else if (size > limit * 8) { req.destroy(); reject(new HttpError(413, 'Nội dung quá lớn')); }
      });
      req.on('end', () => size > limit ? reject(new HttpError(413, 'Nội dung quá lớn')) : resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }
  const staticCache = new Map();
  function staticFile(full) {
    let st; try { st = statSync(full); } catch { return null; }
    const hit = staticCache.get(full);
    if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit;
    const body = readFileSync(full);
    const hex = createHash('sha256').update(body).digest('hex');
    const etag = '"' + Buffer.from(hex, 'hex').toString('base64url').slice(0, 22) + '"';
    const f = { body, mtime: st.mtimeMs, size: st.size, etag, hash8: hex.slice(0, 8), gz: null, etagGz: null };
    staticCache.set(full, f);
    return f;
  }
  function staticGzip(f) {
    if (!f.gz) {
      f.gz = gzipSync(f.body, { level: 6 });
      f.etagGz = '"' + createHash('sha256').update(f.gz).digest('base64url').slice(0, 22) + '"';
    }
    return f;
  }
  function sendBinaryCached(req, res, f, ctype, { pinned = false } = {}) {
    const cacheCtrl = pinned ? 'public, max-age=31536000, immutable' : 'public, max-age=300';
    if (etagMatches(req.headers['if-none-match'], f.etag)) {
      res.writeHead(304, { 'Cache-Control': cacheCtrl, ETag: f.etag, 'X-Content-Type-Options': 'nosniff' });
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': ctype, 'Content-Length': f.body.length, 'Cache-Control': cacheCtrl, ETag: f.etag, 'X-Content-Type-Options': 'nosniff' });
    res.end(f.body);
  }
  const bodyLimit = path => path === '/api/public/events' ? 2048 : path === '/api/admin/auth/login' ? 16384 : 1e6;
  const allowLogin = createRateLimiter({ max: 20 });
  // Pha 1: giới hạn tần suất các route nhạy cảm (theo IP khách + nhóm route). Đủ rộng cho dùng tay, chặn vòng lặp/bơm.
  const SENSITIVE = [
    ['POST', /^\/api\/admin\/repos\/sync-all$/, 'sync-all', createRateLimiter({ max: 20 })],
    ['POST', /^\/api\/admin\/repos\/[^/]+\/sync$/, 'sync', createRateLimiter({ max: 60 })],
    ['POST', /^\/api\/admin\/repos\/webhook$/, 'webhook', createRateLimiter({ max: 300 })],
    ['POST', /^\/api\/admin\/drafts\/[^/]+\/approve$/, 'approve', createRateLimiter({ max: 60 })],
    ['POST', /^\/api\/admin\/site\/export$/, 'export', createRateLimiter({ max: 20 })],
    ['POST', /^\/api\/admin\/releases\/(backup|check-links|stage)$/, 'ops', createRateLimiter({ max: 15 })],
    ['POST', /^\/api\/admin\/auth\/logout-all$/, 'logout-all', createRateLimiter({ max: 10 })]
  ];
  // IP khách: mặc định socket (không tin header do khách gửi). TRUST_PROXY=true (sau reverse proxy HTTPS của mình):
  // lấy địa chỉ PHẢI NHẤT trong X-Forwarded-For — địa chỉ do proxy tin cậy ghi, khách không giả được.
  function clientIp(req) {
    if (config.trustProxy) {
      const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
      if (xff.length) return xff[xff.length - 1];
    }
    return req.socket.remoteAddress || '?';
  }
  // Chống CSRF (cookie): request ghi phải đến từ chính admin — Origin là ADMIN_ORIGIN / API_BASE_URL / cùng host,
  // hoặc (không có Origin) Sec-Fetch-Site = same-origin. Bearer không tự gửi theo trình duyệt nên không cần kiểm.
  const trustedOrigins = new Set([config.adminOrigin, config.apiBaseUrl ? new URL(config.apiBaseUrl).origin : ''].filter(Boolean));
  function sameOriginRequest(req) {
    const origin = req.headers.origin;
    if (origin) {
      if (trustedOrigins.has(origin)) return true;
      try {
        const u = new URL(origin);
        if (config.mode === 'prod' && u.protocol !== 'https:') return false;
        return u.host === req.headers.host;
      } catch { return false; }
    }
    return req.headers['sec-fetch-site'] === 'same-origin';
  }
  // Admin ở origin khác API (API_BASE_URL đặt và khác ADMIN_ORIGIN): CORS chỉ cho đúng ADMIN_ORIGIN, kèm credentials. Không bao giờ "*".
  const crossOriginAdmin = !!config.apiBaseUrl && new URL(config.apiBaseUrl).origin !== config.adminOrigin;
  const sessionCookie = (token, maxAgeSec) => `${SESSION_COOKIE}=${token}; Path=/api/admin; HttpOnly; SameSite=${crossOriginAdmin ? 'None' : 'Lax'}; Max-Age=${maxAgeSec}`
    + (config.mode === 'prod' || crossOriginAdmin ? '; Secure' : '');

  // ---------- router ----------
  const routes = [];
  const route = (method, pattern, fn) => {
    const names = [...pattern.matchAll(/:([\w]+)/g)].map(m => m[1]);
    const re = new RegExp('^' + pattern.replace(/:[\w]+/g, '([^/]+)') + '$');
    routes.push({ method, re, names, fn });
  };

  function principalOf(req) {
    const s = auth.requireSession(store, req.headers);
    if (s.session.via === 'cookie' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !sameOriginRequest(req))
      throw new HttpError(403, 'Yêu cầu ghi từ nguồn khác bị chặn (CSRF)');
    return s;
  }

  // ==================== AUTH (M1.1) ====================
  // Đăng nhập: trình duyệt nhận cookie HttpOnly (token không chạm JS); body vẫn trả token cho CLI/test dùng Bearer.
  // prod (config.demo = false) không bao giờ nhận token mock.
  route('POST', '/api/admin/auth/login', async (req, res, ctx, body) => {
    const token = body?.token;
    const s = config.demo && token === 'devorbit-owner-token'
      ? auth.issueSession('owner-local-mock', 'Chủ dự án (mock)')
      : (info => auth.issueSession(info.uid, info.name))(await auth.verifyGoogleToken(token, process.env));
    res.setHeader('Set-Cookie', sessionCookie(s.token, Math.round((config.sessionTtlHours || 168) * 3600)));
    json(res, 200, s);
  });
  // Công khai (không cần phiên): trang đăng nhập cần biết có nút Google không. Client ID không phải bí mật.
  route('GET', '/api/admin/auth/config', (req, res) => {
    json(res, 200, { googleClientId: config.googleClientId || null, mockLogin: !!config.demo });
  });
  route('POST', '/api/admin/auth/logout', (req, res) => {
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    json(res, 200, { ok: auth.logout(store, tokenFrom(req.headers).token) });
  });
  // Thu hồi MỌI phiên của chủ sở hữu (mất máy, lộ token…): kể cả phiên đang dùng.
  route('POST', '/api/admin/auth/logout-all', (req, res, ctx) => {
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    json(res, 200, { revoked: auth.logoutAll(ctx.principal.id, ctx.principal.uid) });
  });
  route('GET', '/api/admin/auth/sessions', (req, res, ctx) => {
    json(res, 200, auth.listSessions(ctx.principal.id, ctx.session.id));
  });
  route('DELETE', '/api/admin/auth/sessions/:id', (req, res, ctx) => {
    auth.revokeSession(ctx.principal.id, ctx.params.id, ctx.principal.uid);
    json(res, 200, { ok: true });
  });

  // Tính trạng thái CI trên HEAD mới nhất của từng repo đang hoạt động (dùng chung cho Overview, Projects và Quality).
  const repoHeadOf = (o, r) => {
    let missing = [];
    try { missing = r.missing_permissions ? JSON.parse(r.missing_permissions) : []; } catch { missing = []; }
    const repoChecks = db.prepare('SELECT sha, status FROM check_run WHERE owner_id = ? AND repo_id = ? ORDER BY concluded_at DESC, rowid DESC').all(o, r.id);
    // Nếu thiếu quyền contents thì không ghim vào commit_log cũ trong DB.
    const latestCommit = missing.includes('contents')
      ? null
      : db.prepare('SELECT sha, ts FROM commit_log WHERE owner_id = ? AND repo_id = ? ORDER BY ts DESC LIMIT 1').get(o, r.id);
    const headSha = latestCommit?.sha ?? repoChecks[0]?.sha ?? null;
    const headChecks = headSha ? repoChecks.filter(c => c.sha === headSha) : [];
    const status = missing.includes('checks') ? 'unknown'
      : !headChecks.length ? 'unknown'
      : headChecks.some(c => c.status === 'failure') ? 'failure'
      : headChecks.some(c => c.status === 'pending') ? 'pending'
      : headChecks.every(c => c.status === 'success') ? 'success' : 'unknown';
    return { repoId: r.id, name: r.name, sha: headSha, status, checks: headChecks.length, missing };
  };
  const projectRepoHeads = (o, projectId) => {
    const active = db.prepare(`SELECT r.id, r.name, r.last_sync, r.missing_permissions, r.truncated
      FROM project_repo pr JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
      WHERE pr.owner_id = ? AND pr.project_id = ? AND (r.disconnected IS NULL OR r.disconnected = 0)
      ORDER BY r.name`).all(o, projectId);
    return active.map(r => repoHeadOf(o, r));
  };

  // ==================== DASHBOARD / OVERVIEW (M1.3, Q19) ====================
  route('GET', '/api/admin/overview', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const projects = db.prepare('SELECT * FROM project WHERE owner_id = ?').all(o);
    const nextStep = db.prepare(`SELECT p.name AS project, wi.title FROM work_item wi JOIN project p ON p.id = wi.project_id
      WHERE wi.owner_id = ? AND wi.state = 'doing' ORDER BY wi.updated_at DESC LIMIT 1`).get(o) || null;
    // KPI ciFailure đồng nhất với bộ lọc dự án: chỉ đếm dự án có ít nhất 1 repo hoạt động lỗi CI trên HEAD hiện tại.
    const ciFailureCount = projects.filter(p => projectRepoHeads(o, p.id).some(h => h.status === 'failure')).length;
    const counts = {
      pendingAcceptance: db.prepare("SELECT COUNT(*) n FROM work_item WHERE owner_id = ? AND state = 'review'").get(o).n,
      p0p1: db.prepare("SELECT COUNT(*) n FROM bug WHERE owner_id = ? AND state = 'open' AND severity IN ('P0','P1')").get(o).n,
      ciFailure: ciFailureCount,
      blocked: db.prepare("SELECT COUNT(*) n FROM work_item WHERE owner_id = ? AND state = 'blocked'").get(o).n,
      staleReports: db.prepare("SELECT COUNT(*) n FROM agent_report r WHERE r.owner_id = ? AND r.reported_at < ?").get(o, new Date(Date.now() - 24 * 36e5).toISOString()).n
    };
    const activity = db.prepare('SELECT action, subject, at, actor FROM audit_event WHERE owner_id = ? ORDER BY at DESC LIMIT 12').all(o);
    const syncedAt = db.prepare('SELECT MAX(last_sync) v FROM repository WHERE owner_id = ? AND (disconnected IS NULL OR disconnected = 0)').get(o).v;
    const activeRepos = db.prepare('SELECT id, name, missing_permissions, truncated FROM repository WHERE owner_id = ? AND (disconnected IS NULL OR disconnected = 0)').all(o);
    const disconnectedRepos = db.prepare('SELECT COUNT(*) n FROM repository WHERE owner_id = ? AND disconnected = 1').get(o).n;
    const linkedActiveRepos = db.prepare(`SELECT COUNT(DISTINCT pr.repo_id) n FROM project_repo pr
      JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
      WHERE pr.owner_id = ? AND (r.disconnected IS NULL OR r.disconnected = 0)`).get(o).n;
    const totalDrafts = db.prepare('SELECT COUNT(*) n FROM product_draft WHERE owner_id = ?').get(o).n;
    const linkedDrafts = db.prepare("SELECT COUNT(*) n FROM product_draft WHERE owner_id = ? AND project_id IS NOT NULL AND project_id != ''").get(o).n;
    const missingPermRepos = activeRepos.filter(r => { try { return (r.missing_permissions ? JSON.parse(r.missing_permissions) : []).length > 0; } catch { return false; } }).length;
    const truncatedRepos = activeRepos.filter(r => !!r.truncated).map(r => r.name);
    const coverage = { activeRepos: activeRepos.length, disconnectedRepos, linkedActiveRepos, linkedDrafts, totalDrafts, missingPermRepos, truncatedRepos };
    json(res, 200, { projects, nextStep, counts, activity, syncedAt, coverage, source: { repos: repoSource.name === 'mock' ? 'github-mock' : repoSource.name, admin: 'sqlite-local' } });
  });

  // ==================== REPOS (M1.2, Q03 Q04) ====================
  route('GET', '/api/admin/repos', (req, res, ctx) => {
    const o = ctx.principal.id;
    // Một repo gắn nhiều dự án vẫn chỉ là MỘT dòng (kèm đủ danh sách linkedProjects, giữ linkedProject cho tương thích cũ).
    const repos = db.prepare(`SELECT r.*, MIN(pr.project_id) AS linkedProject, MIN(pr.label) AS repoLabel
      FROM repository r LEFT JOIN project_repo pr ON pr.repo_id = r.id AND pr.owner_id = r.owner_id
      WHERE r.owner_id = ? GROUP BY r.id`).all(o);
    const linksStmt = db.prepare('SELECT project_id FROM project_repo WHERE owner_id = ? AND repo_id = ? ORDER BY project_id');
    // Pha 2: kèm job gần nhất + quyền thiếu + cờ bị cắt để UI cảnh báo, không tuyên bố dữ liệu đầy đủ.
    const lastJob = db.prepare('SELECT id, state, attempt, truncated, error, incomplete_reason, finished_at FROM sync_run WHERE owner_id = ? AND repo_id = ? ORDER BY created_at DESC LIMIT 1');
    json(res, 200, repos.map(r => ({
      ...r,
      linkedProjects: linksStmt.all(o, r.id).map(x => x.project_id),
      truncated: !!r.truncated,
      missingPermissions: r.missing_permissions ? JSON.parse(r.missing_permissions) : [],
      lastJob: lastJob.get(o, r.id) || null
    })));
  });
  route('POST', '/api/admin/repos/import', async (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const source = await repoSource.repos();
    const available = source.filter(r =>
      !db.prepare('SELECT id FROM repository WHERE owner_id = ? AND provider_repo_id = ?').get(o, r.provider_repo_id));
    if (body?.only?.length) {
      const ids = new Set(body.only);
      const picked = available.filter(r => ids.has(r.provider_repo_id));
      if (picked.length !== ids.size) throw new HttpError(422, 'Chỉ được chọn repo có trong danh sách');
      for (const r of picked) {
        db.prepare('INSERT INTO repository(owner_id,id,provider_repo_id,name,url,is_private,default_branch,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
          .run(o, repoIdOf(r.provider_repo_id), r.provider_repo_id, r.name, r.url, r.is_private, r.default_branch, nowIso(), nowIso());
      }
      audit(db, o, ctx.principal.id, 'repo.import', picked.map(r => r.name).join(', '));
      json(res, 201, { imported: picked.length });
    } else json(res, 200, { available });
  });
  route('POST', '/api/admin/repos/assign', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (!Array.isArray(body?.repoIds) || !body.repoIds.length || typeof body?.projectId !== 'string') throw new HttpError(422, 'Cần repoIds và projectId');
    // Owner isolation: dự án và TỪNG repo phải thuộc chủ sở hữu hiện tại (trước đây gán được repo/dự án của người khác).
    assertOwner(db, 'project', body.projectId, o);
    for (const rid of body.repoIds) assertOwner(db, 'repository', String(rid), o);
    for (const rid of body.repoIds) db.prepare('INSERT OR IGNORE INTO project_repo(owner_id,project_id,repo_id) VALUES (?,?,?)').run(o, body.projectId, rid);
    audit(db, o, ctx.principal.id, 'repo.assign', body.projectId);
    json(res, 201, { ok: true });
  });
  route('POST', '/api/admin/repos/sync-all', (req, res, ctx) => {
    const o = ctx.principal.id;
    const repos = db.prepare('SELECT id, name FROM repository WHERE owner_id = ? AND (disconnected IS NULL OR disconnected = 0) ORDER BY id').all(o);
    const jobs = repos.map(r => {
      const out = engine.startSync(o, r.id, { actor: ctx.principal.id, manual: true });
      return { repoId: r.id, name: r.name, ...out };
    });
    audit(db, o, ctx.principal.id, 'repo.sync-all', String(repos.length) + ' repo');
    json(res, 202, { total: repos.length, jobs });
  });
  route('POST', '/api/admin/repos/:repoId/sync', (req, res, ctx) => {
    const o = ctx.principal.id;
    const out = engine.startSync(o, ctx.params.repoId, { actor: ctx.principal.id, manual: true });
    json(res, out.state === 'duplicate-ignored' ? 200 : 202, out);
  });
  route('POST', '/api/admin/repos/:repoId/disconnect', (req, res, ctx) => {
    engine.disconnect(ctx.principal.id, ctx.params.repoId, ctx.principal.id);
    json(res, 200, { ok: true });
  });
  route('POST', '/api/admin/repos/:repoId/reconnect', (req, res, ctx) => {
    engine.reconnect(ctx.principal.id, ctx.params.repoId, ctx.principal.id);
    json(res, 200, { ok: true });
  });
  route('GET', '/api/admin/jobs', (req, res, ctx) => {
    json(res, 200, engine.listJobs(ctx.principal.id, { limit: Number(ctx.query.get('limit')) || 30 }));
  });
  route('GET', '/api/admin/jobs/:jobId', (req, res, ctx) => {
    const row = engine.getJob(ctx.principal.id, ctx.params.jobId);
    json(res, 200, row);
  });
  // Pha 2: hủy job đang chờ/chạy/thử lại. Đã kết thúc => 409.
  route('POST', '/api/admin/jobs/:jobId/cancel', (req, res, ctx) => {
    json(res, 200, engine.cancel(ctx.principal.id, ctx.params.jobId, ctx.principal.id));
  });
  route('GET', '/api/admin/repos/:repoId/syncs', (req, res, ctx) => {
    json(res, 200, engine.syncHistory(ctx.principal.id, ctx.params.repoId));
  });
  // Kích hoạt đồng bộ thủ công bằng phiên chủ (Q03): trùng request_id thì bỏ qua. Webhook THẬT của GitHub đi
  // route công khai riêng POST /api/webhooks/github (ký HMAC) — xem githubWebhook().
  route('POST', '/api/admin/repos/webhook', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const requestId = body?.requestId || ctx.rawBodyKey;
    const repo = body?.providerRepoId
      ? db.prepare('SELECT * FROM repository WHERE owner_id = ? AND provider_repo_id = ?').get(o, body.providerRepoId)
      : db.prepare('SELECT * FROM repository WHERE owner_id = ? AND id = ?').get(o, body?.repoId);
    if (!repo) throw new HttpError(404, 'Repo không kết nối');
    const out = engine.startSync(o, repo.id, { requestId, actor: 'webhook' });
    json(res, out.duplicate ? 200 : 202, out);
  });

  // ==================== PROJECTS (M1.3) ====================
  route('GET', '/api/admin/projects', (req, res, ctx) => {
    const o = ctx.principal.id;
    const projects = db.prepare(`SELECT p.*,
        (SELECT COUNT(*) FROM project_repo pr JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
          WHERE pr.project_id = p.id AND pr.owner_id = p.owner_id AND (r.disconnected IS NULL OR r.disconnected = 0)) repoCount,
        (SELECT COUNT(*) FROM project_repo pr JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
          WHERE pr.project_id = p.id AND pr.owner_id = p.owner_id AND r.disconnected = 1) disconnectedRepoCount
      FROM project p WHERE p.owner_id = ?`).all(o);
    for (const p of projects) {
      const items = db.prepare('SELECT * FROM work_item WHERE owner_id = ? AND project_id = ?').all(o, p.id);
      try { p.progress = scopeProgress(items); } catch { p.progress = { percent: null, total: 0, accepted: 0 }; }
      p.blocked = items.filter(i => i.state === 'blocked').length;
      p.review = items.filter(i => i.state === 'review').length;
      p.lastActivity = items.reduce((m, i) => (i.updated_at > m ? i.updated_at : m), p.updated_at);
      // Pha 5: số theo dự án để KPI tổng quan bấm vào lọc đúng chỗ (chỉ tính lỗi CI trên HEAD hiện tại của repo hoạt động).
      p.critical = db.prepare("SELECT COUNT(*) n FROM bug WHERE owner_id = ? AND project_id = ? AND state = 'open' AND severity IN ('P0','P1')").get(o, p.id).n;
      p.ciFailure = projectRepoHeads(o, p.id).filter(h => h.status === 'failure').length;
      p.staleReports = db.prepare('SELECT COUNT(*) n FROM agent_report WHERE owner_id = ? AND project_id = ? AND reported_at < ?').get(o, p.id, new Date(Date.now() - 24 * 36e5).toISOString()).n;
      p.linkedDrafts = db.prepare('SELECT id, slug FROM product_draft WHERE owner_id = ? AND project_id = ? ORDER BY slug').all(o, p.id);
    }
    const q = normalize(ctx.query.get('q') || '');
    const list = q ? projects.filter(p => normalize(`${p.name} ${p.description || ''} ${p.group_type}`).includes(q)) : projects;
    json(res, 200, { projects: list, total: projects.length });
  });
  route('GET', '/api/admin/projects/:id/overview', (req, res, ctx) => {
    const o = ctx.principal.id;
    const p = db.prepare('SELECT * FROM project WHERE id = ?').get(ctx.params.id);
    if (!p) throw new HttpError(404, 'Dự án không tồn tại');
    if (p.owner_id !== o) throw new HttpError(403, 'Dự án của chủ khác');
    const items = db.prepare('SELECT * FROM work_item WHERE owner_id = ? AND project_id = ?').all(o, p.id);
    const milestones = db.prepare('SELECT * FROM milestone WHERE owner_id = ? AND project_id = ?').all(o, p.id);
    const nextMilestone = db.prepare("SELECT * FROM milestone WHERE owner_id = ? AND project_id = ? AND status = 'open' ORDER BY COALESCE(due, '9999') LIMIT 1").get(o, p.id);
    const docs = db.prepare('SELECT id, title, revision_ref FROM doc WHERE owner_id = ? AND project_id = ?').all(o, p.id);
    const history = db.prepare('SELECT action, subject, at, actor FROM audit_event WHERE owner_id = ? ORDER BY at DESC LIMIT 20').all(o);
    const bugs = db.prepare("SELECT * FROM bug WHERE owner_id = ? AND project_id = ? AND state = 'open'").all(o, p.id);
    json(res, 200, {
      project: p, progress: scopeProgress(items), milestones, nextMilestone, docs, history,
      status: projectStatus(items, bugs),
      hasRepos: !!db.prepare(`SELECT 1 x FROM project_repo pr JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
        WHERE pr.project_id = ? AND pr.owner_id = ? AND (r.disconnected IS NULL OR r.disconnected = 0)`).get(p.id, o)
    });
  });
  route('POST', '/api/admin/projects', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const name = String(body?.name ?? '').trim();
    if (!name || name.length > 80) throw new HttpError(422, 'Tên dự án cần 1–80 ký tự');
    const group = String(body?.groupType ?? body?.group_type ?? 'product').trim();
    if (!['product', 'tool', 'game', 'service', 'other'].includes(group)) throw new HttpError(422, 'Nhóm dự án không hợp lệ');
    const description = body?.description != null ? String(body.description).trim().slice(0, 400) || null : null;
    const star = body?.star ? 1 : 0;
    const id = 'p-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO project(owner_id,id,name,description,group_type,star,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(o, id, name, description, group, star, nowIso(), nowIso());
    audit(db, o, ctx.principal.id, 'project.create', id, name);
    json(res, 201, { id, revision: 1 });
  });
  route('PATCH', '/api/admin/projects/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    checkIfMatch(db, 'project', ctx.params.id, o, ctx.headers?.['if-match']);
    assertOwner(db, 'project', ctx.params.id, o);
    const sets = {};
    if (body?.name !== undefined) {
      const name = String(body.name ?? '').trim();
      if (!name || name.length > 80) throw new HttpError(422, 'Tên dự án cần 1–80 ký tự');
      sets.name = name;
    }
    if (body?.description !== undefined) sets.description = body.description === null ? null : String(body.description).trim().slice(0, 400) || null;
    const gt = body?.groupType !== undefined ? body.groupType : body?.group_type;
    if (gt !== undefined) {
      const group = String(gt).trim();
      if (!['product', 'tool', 'game', 'service', 'other'].includes(group)) throw new HttpError(422, 'Nhóm dự án không hợp lệ');
      sets.group_type = group;
    }
    if (body?.star !== undefined) sets.star = body.star ? 1 : 0;
    if (body?.next_step !== undefined) sets.next_step = body.next_step === null ? null : String(body.next_step).trim().slice(0, 200) || null;
    const cols = Object.keys(sets);
    if (cols.length) {
      db.prepare(`UPDATE project SET ${cols.map(f => f + ' = ?').join(', ')}, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
        .run(...cols.map(f => sets[f]), nowIso(), ctx.params.id, o);
      audit(db, o, ctx.principal.id, 'project.update', ctx.params.id, cols.join(','));
    }
    json(res, 200, { ok: true, revision: db.prepare('SELECT revision FROM project WHERE id = ?').get(ctx.params.id).revision });
  });

  // ==================== WORK ITEMS / BOARD / DEPS / IDEAS (M2.1, M2.2, Q05 Q06) ====================
  route('GET', '/api/admin/projects/:id/items', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const items = listItems(db, o, ctx.params.id); // labels đã parse thành mảng (trước: chuỗi JSON làm vỡ board)
    const dependencies = db.prepare('SELECT from_id a, to_id b FROM dependency WHERE owner_id = ? AND project_id = ?').all(o, ctx.params.id);
    const board = ['todo', 'doing', 'review', 'accepted', 'blocked', 'cancelled'].map(s => ({ state: s, items: items.filter(i => i.state === s) }));
    json(res, 200, { board, dependencies, progress: scopeProgress(items) });
  });
  const ITEM_STATES = new Set(['todo', 'doing', 'review', 'accepted', 'blocked', 'cancelled']);
  route('POST', '/api/admin/projects/:id/items', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    if (!body || typeof body !== 'object' || typeof body.title !== 'string' || !body.title.trim()) throw new HttpError(422, 'Thiếu tiêu đề');
    const state = body.state ?? 'todo';
    if (!ITEM_STATES.has(state)) throw new HttpError(422, 'Trạng thái việc không hợp lệ');
    if (body.weight != null && !validWeight(body.weight)) throw new HttpError(422, 'Trọng số phải là nguyên 1-13');
    if (state === 'accepted' && (!String(body.evidence ?? '').trim() || !String(body.reviewer ?? '').trim())) throw new HttpError(422, 'accepted cần bằng chứng và người nghiệm thu');
    if (state === 'blocked' && !String(body.blockedReason ?? '').trim()) throw new HttpError(422, 'blocked cần lý do');
    if (body.milestoneId && !db.prepare('SELECT 1 x FROM milestone WHERE id = ? AND owner_id = ? AND project_id = ?').get(body.milestoneId, o, ctx.params.id))
      throw new HttpError(422, 'Mốc không thuộc dự án này');
    const id = 'i-' + Math.random().toString(36).slice(2, 10);
    tx(() => {
      db.prepare('INSERT INTO work_item(owner_id,project_id,milestone_id,id,title,state,weight,blocked_reason,handler,priority,due,labels,issue_ref,evidence,reviewer,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(o, ctx.params.id, body.milestoneId ?? null, id, body.title.trim(), state, validWeight(body.weight) ? body.weight : 1,
          body.blockedReason ?? null, body.handler ?? null, body.priority ?? null, body.due ?? null,
          JSON.stringify(Array.isArray(body.labels) ? body.labels : []), body.issueRef ?? null, body.evidence ?? null, body.reviewer ?? null, nowIso(), nowIso());
      for (const dep of body.dependencies ?? []) addDependency(db, o, ctx.params.id, id, dep, ctx.principal.id);
      audit(db, o, ctx.principal.id, 'item.create', id);
    });
    json(res, 201, { id });
  });
  route('PATCH', '/api/admin/items/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (!body || typeof body !== 'object') throw new HttpError(400, 'Body phải là JSON object');
    const row = checkIfMatch(db, 'work_item', ctx.params.id, o, ctx.headers['if-match']);
    const sets = {}; // cột => giá trị
    if (body.state != null && !ITEM_STATES.has(body.state)) throw new HttpError(422, 'Trạng thái việc không hợp lệ');
    if (body.state && body.state !== row.state) {
      if (body.state === 'blocked' && !String(body.blockedReason ?? '').trim()) throw new HttpError(422, 'blocked cần lý do và người xử lý');
      if (body.state === 'cancelled' && !String(body.cancelReason ?? '').trim()) throw new HttpError(422, 'cancelled cần lý do (rời mẫu số, ghi lịch sử)');
      if (body.state === 'accepted' && (!String(body.evidence ?? '').trim() || !String(body.reviewer ?? '').trim())) throw new HttpError(422, 'accepted cần bằng chứng + người nghiệm thu');
      if (row.state === 'accepted' && ['todo', 'doing', 'review'].includes(body.state))
        sets.reopen_reason = body.reopenReason || 'Mở lại từ accepted (giảm tiến độ)';
    }
    if (body.blockedReason != null) sets.blocked_reason = body.blockedReason;
    if (body.handler != null) sets.handler = body.handler;
    if (body.title != null) {
      const t = String(body.title).trim();
      if (!t || t.length > 160) throw new HttpError(422, 'Tiêu đề cần 1–160 ký tự');
      sets.title = t;
    }
    if (body.weight != null) { if (!validWeight(body.weight)) throw new HttpError(422, 'Trọng số phải là nguyên 1-13'); sets.weight = body.weight; }
    if (body.labels != null) {
      if (!Array.isArray(body.labels)) throw new HttpError(422, 'labels phải là mảng');
      sets.labels = JSON.stringify(body.labels.map(s => String(s ?? '').trim().slice(0, 30)).filter(Boolean).slice(0, 10));
    }
    if (body.milestoneId !== undefined) {
      const mid = body.milestoneId ? String(body.milestoneId).trim() : null;
      if (mid && !db.prepare('SELECT 1 x FROM milestone WHERE id = ? AND owner_id = ? AND project_id = ?').get(mid, o, row.project_id))
        throw new HttpError(422, 'Mốc không thuộc dự án này');
      sets.milestone_id = mid;
    }
    if (body.evidence != null) sets.evidence = body.evidence;
    if (body.reviewer != null) sets.reviewer = body.reviewer;
    if (body.cancelReason != null) sets.cancel_reason = body.cancelReason;
    if (body.state != null) sets.state = body.state;
    const cols = Object.keys(sets);
    if (Array.isArray(body.replaceDependencies)) {
      const nextDeps = [...new Set(body.replaceDependencies.map(s => String(s ?? '').trim()).filter(Boolean))];
      for (const toId of nextDeps) {
        if (toId === ctx.params.id) throw new HttpError(422, 'Việc không thể phụ thuộc chính nó');
        if (!db.prepare('SELECT 1 x FROM work_item WHERE id = ? AND owner_id = ? AND project_id = ?').get(toId, o, row.project_id))
          throw new HttpError(422, 'Việc phụ thuộc không tồn tại trong dự án: ' + toId);
      }
      const otherEdges = db.prepare('SELECT from_id a, to_id b FROM dependency WHERE owner_id = ? AND project_id = ? AND from_id != ?').all(o, row.project_id, ctx.params.id).map(r => [r.a, r.b]);
      const testEdges = [...otherEdges, ...nextDeps.map(toId => [ctx.params.id, toId])];
      const cycle = findCycle(testEdges);
      if (cycle) throw new HttpError(409, 'Phụ thuộc tạo vòng: ' + cycle);
      tx(() => {
        db.prepare('DELETE FROM dependency WHERE owner_id = ? AND project_id = ? AND from_id = ?').run(o, row.project_id, ctx.params.id);
        for (const toId of nextDeps) db.prepare('INSERT OR IGNORE INTO dependency(owner_id,project_id,from_id,to_id) VALUES (?,?,?,?)').run(o, row.project_id, ctx.params.id, toId);
      });
      if (!cols.length) db.prepare('UPDATE work_item SET revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), ctx.params.id, o);
    }
    if (cols.length) {
      db.prepare(`UPDATE work_item SET ${cols.map(c => c + ' = ?').join(', ')}, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
        .run(...cols.map(c => sets[c]), nowIso(), ctx.params.id, o);
    }
    for (const dep of body.dependencies ?? []) addDependency(db, o, row.project_id, ctx.params.id, dep, ctx.principal.id);
    audit(db, o, ctx.principal.id, 'item.update', ctx.params.id, cols.join(',') || (Array.isArray(body.replaceDependencies) ? 'dependencies' : 'không thay đổi'));
    json(res, 200, { ok: true, revision: db.prepare('SELECT revision FROM work_item WHERE id = ?').get(ctx.params.id).revision });
  });
  route('DELETE', '/api/admin/dependencies/:from/:to', (req, res, ctx) => {
    const o = ctx.principal.id;
    const r = db.prepare('DELETE FROM dependency WHERE owner_id = ? AND from_id = ? AND to_id = ?').run(o, ctx.params.from, ctx.params.to);
    audit(db, o, ctx.principal.id, 'dependency.remove', `${ctx.params.from}->${ctx.params.to}`);
    json(res, 200, { removed: r.changes });
  });
  route('GET', '/api/admin/projects/:id/ideas', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    json(res, 200, db.prepare('SELECT * FROM idea WHERE owner_id = ? AND project_id = ?').all(o, ctx.params.id));
  });
  route('POST', '/api/admin/projects/:id/ideas', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    if (!body?.title?.trim()) throw new HttpError(422, 'Thiếu tiêu đề ý tưởng');
    const id = 'idea-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO idea(owner_id,project_id,id,title,body,state,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(o, ctx.params.id, id, body.title, body.body ?? null, body.toBacklog ? 'backlog' : 'new', nowIso(), nowIso());
    if (body.toBacklog) {
      db.prepare('INSERT INTO work_item(owner_id,project_id,id,title,state,weight,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(o, ctx.params.id, 'i-' + id.slice(5), body.title, 'todo', 1, nowIso(), nowIso());
      audit(db, o, ctx.principal.id, 'idea.to-backlog', id);
    }
    json(res, 201, { id });
  });

  // Chuyển ý tưởng có sẵn vào backlog (Q06): tạo đúng 1 việc, bấm lặp không nhân bản.
  route('POST', '/api/admin/ideas/:id/to-backlog', (req, res, ctx) => {
    const o = ctx.principal.id;
    const idea = assertOwner(db, 'idea', ctx.params.id, o);
    const itemId = 'i-' + idea.id.replace(/^idea-/, '');
    if (db.prepare('SELECT 1 x FROM work_item WHERE owner_id = ? AND id = ?').get(o, itemId)) return json(res, 200, { itemId, duplicate: true });
    tx(() => {
      db.prepare('INSERT INTO work_item(owner_id,project_id,id,title,state,weight,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(o, idea.project_id, itemId, idea.title, 'todo', 1, nowIso(), nowIso());
      db.prepare("UPDATE idea SET state = 'backlog', revision = revision + 1, updated_at = ? WHERE id = ?").run(nowIso(), idea.id);
      audit(db, o, ctx.principal.id, 'idea.to-backlog', idea.id, itemId);
    });
    json(res, 201, { itemId });
  });

  // ==================== MILESTONES (M2.1, Q05) ====================
  route('GET', '/api/admin/projects/:id/milestones', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const milestones = db.prepare('SELECT * FROM milestone WHERE owner_id = ? AND project_id = ?').all(o, ctx.params.id);
    const items = db.prepare('SELECT * FROM work_item WHERE owner_id = ? AND project_id = ?').all(o, ctx.params.id);
    json(res, 200, milestones.map(m => ({
      ...m,
      progress: scopeProgress(items, { milestoneId: m.id }),
      items: items.filter(i => i.milestone_id === m.id).map(i => ({ id: i.id, title: i.title, state: i.state, weight: i.weight }))
    })));
  });
  route('POST', '/api/admin/projects/:id/milestones', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    if (!body?.title?.trim()) throw new HttpError(422, 'Thiếu tiêu đề mốc');
    const id = 'm-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO milestone(owner_id,project_id,id,title,due,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(o, ctx.params.id, id, body.title, body.due ?? null, body.status ?? 'open', nowIso(), nowIso());
    audit(db, o, ctx.principal.id, 'milestone.create', id);
    json(res, 201, { id });
  });
  route('PATCH', '/api/admin/milestones/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (!body || typeof body !== 'object') throw new HttpError(400, 'Body phải là JSON object');
    checkIfMatch(db, 'milestone', ctx.params.id, o, ctx.headers['if-match']);
    assertOwner(db, 'milestone', ctx.params.id, o);
    const sets = {};
    if (body.title != null) sets.title = String(body.title).trim();
    if (body.due !== undefined) sets.due = body.due ? String(body.due).trim() : null;
    if (body.status != null) sets.status = body.status;
    const cols = Object.keys(sets);
    if (cols.length) db.prepare(`UPDATE milestone SET ${cols.map(c => c + ' = ?').join(', ')}, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
      .run(...cols.map(c => sets[c]), nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'milestone.update', ctx.params.id, cols.join(','));
    json(res, 200, { ok: true, revision: db.prepare('SELECT revision FROM milestone WHERE id = ?').get(ctx.params.id).revision });
  });

  // ==================== AGENTS + REPORTS + BUGS (M3.1, M3.2, Q07, Q08) ====================
  route('GET', '/api/admin/projects/:id/agents', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const agents = db.prepare('SELECT * FROM agent WHERE owner_id = ? AND project_id = ?').all(o, ctx.params.id);
    // không hiện "đang chạy" nếu thiếu tín hiệu trực tiếp
    const ver = db.prepare('SELECT MAX(version) v FROM prompt_revision WHERE owner_id = ? AND agent_id = ?');
    json(res, 200, agents.map(a => ({ ...a, running: false, lastReport: a.last_report_at, promptVersion: ver.get(o, a.id).v ?? null,
      // Cũ = quá ngưỡng riêng của agent (mặc định 24 giờ); chưa từng báo cáo => "never", không đoán.
      staleState: !a.last_report_at ? 'never' : Date.parse(a.last_report_at) < Date.now() - (a.stale_hours || 24) * 36e5 ? 'stale' : 'fresh' })));
  });
  // Pha 5: sửa agent (vai trò, phạm vi, nhánh/worktree, SHA, ngưỡng báo cáo cũ) — If-Match bắt buộc như mọi bản ghi sửa được.
  route('PATCH', '/api/admin/agents/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (ctx.headers['if-match'] == null) throw new HttpError(428, 'Thiếu If-Match');
    checkIfMatch(db, 'agent', ctx.params.id, o, ctx.headers['if-match']);
    const sets = {};
    for (const [k, col] of [['name', 'name'], ['role', 'role'], ['scope', 'scope'], ['branch', 'branch'], ['worktree', 'worktree'], ['sha', 'sha']]) {
      if (body?.[k] === undefined) continue;
      const v = body[k] === null ? null : String(body[k]).trim().slice(0, 200);
      if (k === 'name' && !v) throw new HttpError(422, 'Thiếu tên agent');
      if (k === 'sha' && v && !/^[0-9a-f]{7,40}$/i.test(v)) throw new HttpError(422, 'SHA phải là 7–40 ký tự hex');
      sets[col] = v || null;
    }
    if (body?.staleHours !== undefined) {
      if (!Number.isInteger(body.staleHours) || body.staleHours < 1 || body.staleHours > 720) throw new HttpError(422, 'Ngưỡng báo cáo cũ: số giờ nguyên 1–720');
      sets.stale_hours = body.staleHours;
    }
    const cols = Object.keys(sets);
    if (cols.length) db.prepare(`UPDATE agent SET ${cols.map(c => c + ' = ?').join(', ')}, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
      .run(...cols.map(c => sets[c]), nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'agent.update', ctx.params.id, cols.join(',') || 'không thay đổi');
    json(res, 200, { ok: true, revision: db.prepare('SELECT revision FROM agent WHERE id = ?').get(ctx.params.id).revision });
  });
  // Prompt có phiên bản: chỉ thêm bản mới, không sửa/xóa bản cũ (lịch sử giao việc giữ nguyên).
  route('GET', '/api/admin/agents/:id/prompts', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'agent', ctx.params.id, o);
    json(res, 200, db.prepare('SELECT id, version, body, created_at FROM prompt_revision WHERE owner_id = ? AND agent_id = ? ORDER BY version DESC').all(o, ctx.params.id));
  });
  route('POST', '/api/admin/agents/:id/prompts', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'agent', ctx.params.id, o);
    const text = String(body?.body ?? '').trim();
    if (!text) throw new HttpError(422, 'Prompt trống');
    if (text.length > 20000) throw new HttpError(422, 'Prompt quá dài (tối đa 20000 ký tự)');
    const v = db.prepare('SELECT COALESCE(MAX(version), 0) n FROM prompt_revision WHERE owner_id = ? AND agent_id = ?').get(o, ctx.params.id).n + 1;
    db.prepare('INSERT INTO prompt_revision(owner_id,agent_id,id,version,body,created_at) VALUES (?,?,?,?,?,?)').run(o, ctx.params.id, `pr-${ctx.params.id}-${v}`, v, text, nowIso());
    audit(db, o, ctx.principal.id, 'agent.prompt', ctx.params.id, 'v' + v);
    json(res, 201, { version: v });
  });

  // ==================== DOCS (Pha 5): tài liệu theo dự án, Markdown render an toàn ở máy chủ ====================
  const docOut = d => ({ ...d, html: safeMarkdown(d.markdown || '', { hosts: hosts() }) });
  route('GET', '/api/admin/projects/:id/docs', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const rows = db.prepare('SELECT id, project_id, title, markdown, revision_ref, note, revision, created_at, updated_at FROM doc WHERE owner_id = ? AND project_id = ? ORDER BY updated_at DESC').all(o, ctx.params.id);
    const q = normalize(ctx.query.get('q') || '');
    json(res, 200, (q ? rows.filter(d => normalize(`${d.title} ${d.markdown || ''} ${d.note || ''} ${d.revision_ref || ''}`).includes(q)) : rows)
      .map(d => ({ id: d.id, title: d.title, revision_ref: d.revision_ref, revision: d.revision, updated_at: d.updated_at, excerpt: String(d.markdown || '').slice(0, 160) })));
  });
  const docBody = (body, partial) => {
    const out = {};
    if (!partial || body?.title !== undefined) { const t = String(body?.title ?? '').trim(); if (!t) throw new HttpError(422, 'Thiếu tiêu đề tài liệu'); out.title = t.slice(0, 160); }
    if (body?.markdown !== undefined) { const m = String(body.markdown ?? ''); if (m.length > 50000) throw new HttpError(422, 'Tài liệu quá dài (tối đa 50000 ký tự)'); out.markdown = m; }
    if (body?.note !== undefined) out.note = String(body.note ?? '').slice(0, 500) || null;
    if (body?.revisionRef !== undefined) {
      const r = String(body.revisionRef ?? '').trim();
      if (r && !/^[\w.\-/@#:]{1,80}$/.test(r)) throw new HttpError(422, 'revision_ref chỉ gồm chữ, số và . - _ / @ # : (tối đa 80)');
      out.revision_ref = r || null;
    }
    return out;
  };
  route('POST', '/api/admin/projects/:id/docs', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const d = docBody(body, false), id = 'doc-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO doc(owner_id,project_id,id,title,markdown,revision_ref,note,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(o, ctx.params.id, id, d.title, d.markdown ?? '', d.revision_ref ?? null, d.note ?? null, nowIso(), nowIso());
    audit(db, o, ctx.principal.id, 'doc.create', id);
    json(res, 201, { id, revision: 1 });
  });
  route('GET', '/api/admin/docs/:id', (req, res, ctx) => {
    json(res, 200, docOut(checkIfMatch(db, 'doc', ctx.params.id, ctx.principal.id)));
  });
  route('PATCH', '/api/admin/docs/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (ctx.headers['if-match'] == null) throw new HttpError(428, 'Thiếu If-Match');
    checkIfMatch(db, 'doc', ctx.params.id, o, ctx.headers['if-match']);
    const sets = docBody(body, true), cols = Object.keys(sets);
    if (cols.length) db.prepare(`UPDATE doc SET ${cols.map(c => c + ' = ?').join(', ')}, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
      .run(...cols.map(c => sets[c]), nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'doc.update', ctx.params.id, cols.join(',') || 'không thay đổi');
    json(res, 200, docOut(db.prepare('SELECT * FROM doc WHERE id = ?').get(ctx.params.id)));
  });
  route('DELETE', '/api/admin/docs/:id', (req, res, ctx) => {
    const o = ctx.principal.id;
    if (ctx.headers['if-match'] == null) throw new HttpError(428, 'Thiếu If-Match');
    const row = checkIfMatch(db, 'doc', ctx.params.id, o, ctx.headers['if-match']);
    db.prepare('DELETE FROM doc WHERE id = ? AND owner_id = ?').run(ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'doc.delete', ctx.params.id, row.title);
    json(res, 200, { ok: true, deleted: ctx.params.id });
  });
  route('POST', '/api/admin/projects/:id/agents', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    if (!body?.name?.trim()) throw new HttpError(422, 'Thiếu tên agent');
    const id = 'ag-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO agent(owner_id,project_id,id,name,role,scope,branch,worktree,sha,stale_hours,source,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(o, ctx.params.id, id, body.name, body.role ?? 'developer', body.scope ?? null, body.branch ?? null, body.worktree ?? null, body.sha ?? null, body.staleHours ?? 24, body.source ?? 'report', nowIso(), nowIso());
    if (body.prompt?.body) {
      const v = db.prepare('SELECT COALESCE(MAX(version), 0) n FROM prompt_revision WHERE owner_id = ? AND agent_id = ?').get(o, id).n + 1;
      db.prepare('INSERT INTO prompt_revision(owner_id,agent_id,id,version,body,created_at) VALUES (?,?,?,?,?,?)').run(o, id, `pr-${id}-${v}`, v, body.prompt.body, nowIso());
    }
    json(res, 201, { id });
  });
  route('POST', '/api/admin/projects/:id/reports', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const key = ctx.rawBodyKey; // idempotency-key (ghi ở layer router)
    if (!key) throw new HttpError(422, 'Thiếu idempotency-key');
    const dup = db.prepare('SELECT * FROM agent_report WHERE owner_id = ? AND report_id = ?').get(o, key);
    if (dup) return json(res, 200, { id: dup.id, note: 'Trùng (idempotent), không xử lý lại' });
    if (!body?.reportId || !body.reportedAt || !body.status || !body.summary) throw new HttpError(422, 'Sai schema report');
    const agent = db.prepare('SELECT * FROM agent WHERE owner_id = ? AND project_id = ? AND name = ?').get(o, ctx.params.id, body.agent || body.role);
    if (!agent) throw new HttpError(404, 'Agent chưa đăng ký');
    const banned = scanReport(JSON.stringify(body));
    if (banned.length) throw new HttpError(422, 'Report chứa nội dung cấm (không thực thi): ' + banned.join(', '));
    const id = 'rep-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO agent_report(owner_id,project_id,agent_id,assignment_id,id,report_id,sha,status,summary,checks,blockers,next,reported_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(o, ctx.params.id, agent.id, body.assignmentId ?? null, id, key, body.sha ?? body.commit ?? null, body.status, body.summary,
        JSON.stringify(body.checks ?? []), JSON.stringify(body.blockers ?? []), JSON.stringify(body.next ?? []), body.reportedAt, nowIso(), nowIso());
    db.prepare('UPDATE agent SET last_report_at = ?, sha = COALESCE(?, sha), updated_at = ? WHERE id = ?').run(body.reportedAt, body.sha ?? body.commit ?? null, nowIso(), agent.id);
    audit(db, o, 'agent:' + (body.agent || 'unknown'), 'report.receive', id, key);
    json(res, 201, { id, requiresOwnerReview: body.requiresOwnerReview !== false, note: 'Report không tự duyệt — cần chủ sở hữu' });
  });
  route('POST', '/api/admin/reports/:id/approve', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const row = checkIfMatch(db, 'agent_report', ctx.params.id, o, ctx.headers['if-match']);
    if (row.review_state !== 'pending') throw new HttpError(409, 'Report đã được xử lý (' + row.review_state + ')');
    const verdict = body?.approve === true ? 'approved' : 'rejected';
    db.prepare('UPDATE agent_report SET review_state = ?, reviewed_by = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(verdict, ctx.principal.id, nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'report.' + verdict, ctx.params.id);
    json(res, 200, { ok: true, verdict });
  });
  route('GET', '/api/admin/projects/:id/reports', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const rows = db.prepare(`SELECT r.*, a.name AS agent_name FROM agent_report r JOIN agent a ON a.id = r.agent_id
      WHERE r.owner_id = ? AND r.project_id = ? ORDER BY r.reported_at DESC LIMIT 50`).all(o, ctx.params.id);
    json(res, 200, rows.map(r => ({ ...r, checks: JSON.parse(r.checks), blockers: JSON.parse(r.blockers), next: JSON.parse(r.next) })));
  });

  // ==================== QUALITY (M3.2, Q08) ====================
  route('GET', '/api/admin/projects/:id/quality', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    // Tách riêng repo đang hoạt động khỏi repo lịch sử đã ngắt kết nối (không xóa lịch sử nhưng không trộn vào gate).
    const linkedRepos = db.prepare(`SELECT r.id, r.name, r.last_sync, r.missing_permissions, r.truncated, r.disconnected
      FROM project_repo pr JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
      WHERE pr.owner_id = ? AND pr.project_id = ? ORDER BY r.name`).all(o, ctx.params.id);
    const activeRepos = linkedRepos.filter(r => !r.disconnected);
    const disconnectedRepos = linkedRepos.filter(r => !!r.disconnected).map(r => ({ id: r.id, name: r.name, last_sync: r.last_sync }));
    const repoIds = activeRepos.map(r => r.id);
    const ph = repoIds.length ? repoIds.map(() => '?').join(',') : null;
    const checks = ph ? db.prepare(`SELECT * FROM check_run WHERE owner_id = ? AND repo_id IN (${ph}) ORDER BY concluded_at DESC, rowid DESC`).all(o, ...repoIds) : [];
    const tests = db.prepare('SELECT * FROM test_run WHERE owner_id = ? AND project_id = ?').all(o, ctx.params.id);
    const bugs = db.prepare("SELECT * FROM bug WHERE owner_id = ? AND project_id = ? AND state = 'open'").all(o, ctx.params.id);
    const critical = bugs.filter(b => b.severity === 'P0' || b.severity === 'P1');
    const alerts = ph ? db.prepare(`SELECT * FROM package_alert WHERE owner_id = ? AND repo_id IN (${ph}) AND state = 'open' ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END`).all(o, ...repoIds) : [];
    const timeline = ph ? db.prepare(`SELECT sha, msg, author, ts, repo_id FROM commit_log WHERE owner_id = ? AND repo_id IN (${ph}) ORDER BY ts DESC LIMIT 20`).all(o, ...repoIds) : [];
    const pulls = ph ? db.prepare(`SELECT number, title, state, head_sha, url, updated_at, repo_id FROM pull_request WHERE owner_id = ? AND repo_id IN (${ph}) ORDER BY updated_at DESC LIMIT 20`).all(o, ...repoIds) : [];
    const releases = ph ? db.prepare(`SELECT r.id, r.tag, r.channel, r.created_at, r.repo_id,
        (SELECT COUNT(*) FROM asset a WHERE a.release_id = r.id) assets,
        (SELECT COUNT(*) FROM asset a WHERE a.release_id = r.id AND a.state IN ('unverified','broken')) unverified
      FROM release r WHERE r.owner_id = ? AND r.repo_id IN (${ph}) ORDER BY r.created_at DESC LIMIT 10`).all(o, ...repoIds) : [];
    const repos = activeRepos.map(r => ({ ...r, missing: r.missing_permissions ? JSON.parse(r.missing_permissions) : [] }));
    // Đánh giá CI theo từng repo trên HEAD mới nhất của CHÍNH repo đó (dùng chung helper repoHeadOf).
    const repoHeads = activeRepos.map(r => {
      const h = repoHeadOf(o, r);
      return { repoId: h.repoId, name: h.name, sha: h.sha, status: h.status, checks: h.checks };
    });
    const latestSha = timeline[0]?.sha ?? repoHeads.find(h => h.sha)?.sha ?? null;
    const ciStatus = !repoHeads.length ? 'unknown'
      : repoHeads.some(h => h.status === 'failure') ? 'failure'
      : repoHeads.some(h => h.status === 'pending') ? 'pending'
      : repoHeads.every(h => h.status === 'success') ? 'success' : 'unknown';
    // Bản tải của CHÍNH dự án này (trước đây lấy mọi asset của chủ).
    const assets = ph ? db.prepare(`SELECT a.state FROM asset a JOIN release r ON r.id = a.release_id WHERE a.owner_id = ? AND r.repo_id IN (${ph})`).all(o, ...repoIds) : [];
    // Pha 2: độ phủ dữ liệu theo từng loại — thiếu quyền/chưa đồng bộ thì nói rõ, KHÔNG hiện "không có lỗi".
    const PERM = { checks: 'checks', commits: 'contents', pulls: 'pull_requests', releases: 'contents', alerts: 'dependabot_alerts' };
    const coverage = Object.fromEntries(Object.entries(PERM).map(([kind, perm]) => {
      if (!repos.length) return [kind, { state: 'no-repo', text: 'Chưa có dữ liệu (chưa gắn repo đang hoạt động)' }];
      const lacking = repos.filter(r => r.missing.includes(perm));
      if (lacking.length) return [kind, { state: 'missing', permission: perm, text: `Chưa có dữ liệu (thiếu quyền ${permissionLabel(perm)} ở ${lacking.map(r => r.name).join(', ')})` }];
      const never = repos.filter(r => !r.last_sync);
      if (never.length === repos.length) return [kind, { state: 'never', text: 'Chưa có dữ liệu (chưa đồng bộ)' }];
      if (never.length) return [kind, { state: 'partial', text: 'Thiếu một phần (chưa đồng bộ: ' + never.map(r => r.name).join(', ') + ')' }];
      return [kind, { state: 'ok', text: null }];
    }));
    const missingPermissions = [...new Set(repos.flatMap(r => r.missing))].map(permissionLabel);
    const truncatedRepos = repos.filter(r => r.truncated).map(r => r.name);
    const gate = releaseGate({
      openCriticalBugs: critical.length,
      ciStatus,
      skippedTests: tests.reduce((s, t) => s + (Number(t.skipped) || 0), 0),
      missingPermissions: repoIds.length ? missingPermissions : ['repository (chưa gắn repo)'],
      truncated: truncatedRepos.length > 0,
      assets
    });
    json(res, 200, { checks, tests, openBugs: bugs, criticalBugs: critical.length, alerts, timeline, pulls, releases, ciOnSha: latestSha,
      repoHeads, disconnectedRepos, coverage, missingPermissions, truncatedRepos, gate });
  });
  route('GET', '/api/admin/projects/:id/bugs', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    const rows = db.prepare('SELECT * FROM bug WHERE owner_id = ? AND project_id = ? ORDER BY CASE severity WHEN \'P0\' THEN 0 WHEN \'P1\' THEN 1 ELSE 2 END, updated_at DESC').all(o, ctx.params.id);
    json(res, 200, rows);
  });
  route('POST', '/api/admin/projects/:id/bugs', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'project', ctx.params.id, o);
    if (!body?.title?.trim()) throw new HttpError(422, 'Thiếu tiêu đề lỗi');
    const id = 'bug-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO bug(owner_id,project_id,id,title,severity,repro,expected,actual,env,fix_sha,regression_check,state,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(o, ctx.params.id, id, body.title, body.severity ?? 'P2', body.repro ?? null, body.expected ?? null, body.actual ?? null,
        body.env ?? null, body.fixSha ?? null, body.regressionCheck ?? null, 'open', nowIso(), nowIso());
    json(res, 201, { id });
  });
  route('PATCH', '/api/admin/bugs/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const row = checkIfMatch(db, 'bug', ctx.params.id, o, ctx.headers['if-match']);
    const sets = {};
    if (body.state != null) {
      if (!['open', 'fixing', 'resolved', 'closed', 'rejected'].includes(body.state)) throw new HttpError(422, 'Trạng thái lỗi không hợp lệ');
      sets.state = body.state;
    }
    if (body.fixSha != null) sets.fix_sha = body.fixSha;
    if (body.regressionCheck != null) sets.regression_check = body.regressionCheck;
    if (body.severity != null) sets.severity = body.severity;
    const cols = Object.keys(sets);
    if (cols.length) db.prepare(`UPDATE bug SET ${cols.map(c => c + ' = ?').join(', ')}, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
      .run(...cols.map(c => sets[c]), nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'bug.update', ctx.params.id, cols.join(','));
    json(res, 200, { ok: true, revision: db.prepare('SELECT revision FROM bug WHERE id = ?').get(ctx.params.id).revision });
  });
  // ==================== STUDIO: drafts / revisions / preview / export / withdraw (M2.3, M4) ====================
  route('POST', '/api/admin/drafts', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const draft = { ...JSON.parse(TEMPLATE), ...(body?.content || {}) };
    if (body?.slug) draft.slug = body.slug;
    if (!draft.slug || !draft.name) throw new HttpError(422, 'Thiếu slug hoặc name');
    assertSlugFree(o, draft.slug, null);
    const createProjId = body?.projectId == null ? null : (String(body.projectId).trim() || null);
    if (createProjId !== null) assertOwner(db, 'project', createProjId, o);
    const id = 'd-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO product_draft(owner_id,project_id,id,slug,content,created_at,updated_at) VALUES (?,?,?,?,?,?,?)')
      .run(o, createProjId, id, draft.slug, JSON.stringify(draft), nowIso(), nowIso());
    for (const m of body.media ?? []) addMedia(o, id, m);
    audit(db, o, ctx.principal.id, 'draft.create', id);
    json(res, 201, { id, slug: draft.slug });
  });
  route('GET', '/api/admin/drafts', (req, res, ctx) => {
    const o = ctx.principal.id;
    const rows = db.prepare('SELECT * FROM product_draft WHERE owner_id = ? ORDER BY updated_at DESC').all(o);
    // Pha 5: kèm trạng thái để Studio hiện "Tên · slug · trạng thái" (không bắt chủ dự án nhớ id d-xxxx).
    const live = db.prepare("SELECT approved_at FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published' ORDER BY approved_at DESC LIMIT 1");
    const cmp = db.prepare('SELECT COUNT(*) n FROM campaign WHERE owner_id = ? AND draft_id = ?');
    json(res, 200, rows.map(r => {
      const content = JSON.parse(r.content), pub = live.get(o, r.id);
      const status = !pub ? 'draft' : r.updated_at > (pub.approved_at || '') ? 'changed' : 'published';
      return { id: r.id, slug: r.slug, project_id: r.project_id ?? null, name: content.name || r.slug, revision: r.revision, updated_at: r.updated_at, content, status, published: !!pub, campaigns: cmp.get(o, r.id).n };
    }));
  });
  // Gắn/gỡ bản nháp vào dự án Workbench: kiểm quyền sở hữu + If-Match + audit, KHÔNG đổi slug/URL/nội dung/revision đã duyệt.
  route('PATCH', '/api/admin/drafts/:id/project', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const row = checkIfMatch(db, 'product_draft', ctx.params.id, o, ctx.headers?.['if-match']);
    if (!body || !('projectId' in body)) throw new HttpError(422, 'Thiếu projectId (chuỗi ID dự án hoặc null để gỡ)');
    const rawPid = body.projectId === null ? '' : String(body.projectId).trim();
    const nextProjectId = rawPid === '' ? null : rawPid;
    if (nextProjectId !== null) assertOwner(db, 'project', nextProjectId, o);
    const prevProjectId = row.project_id ?? null;
    if (prevProjectId !== nextProjectId) {
      db.prepare('UPDATE product_draft SET project_id = ?, revision = revision + 1 WHERE id = ? AND owner_id = ?')
        .run(nextProjectId, row.id, o);
      audit(db, o, ctx.principal.id, 'draft.link-project', row.id, `${prevProjectId || 'none'} -> ${nextProjectId || 'none'}`);
    }
    const after = db.prepare('SELECT revision, project_id FROM product_draft WHERE id = ? AND owner_id = ?').get(row.id, o);
    json(res, 200, { ok: true, id: row.id, slug: row.slug, projectId: after.project_id ?? null, revision: after.revision, unchanged: prevProjectId === nextProjectId });
  });
  route('GET', '/api/admin/drafts/:id', (req, res, ctx) => {
    const o = ctx.principal.id;
    const row = checkIfMatch(db, 'product_draft', ctx.params.id, o);
    json(res, 200, {
      ...row, content: JSON.parse(row.content),
      media: db.prepare('SELECT * FROM media WHERE owner_id = ? AND draft_id = ?').all(o, row.id),
      revisions: db.prepare('SELECT id, state, content_hash, approved_at, published_at, withdrawn_at FROM public_revision WHERE owner_id = ? AND draft_id = ?').all(o, row.id)
    });
  });
  route('PATCH', '/api/admin/drafts/:id', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    checkIfMatch(db, 'product_draft', ctx.params.id, o, ctx.headers?.['if-match']);
    const row = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(ctx.params.id, o);
    if (!body?.content || typeof body.content !== 'object') throw new HttpError(422, 'Thiếu content');
    if (body.content.slug !== undefined && body.content.slug !== row.slug) throw new HttpError(422, 'Đổi slug dùng POST /drafts/:id/rename (giữ chuyển hướng slug cũ đã duyệt)');
    const merged = { ...JSON.parse(row.content), ...body.content };
    db.prepare('UPDATE product_draft SET content = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?')
      .run(JSON.stringify(merged), nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'draft.update', ctx.params.id);
    json(res, 200, { ok: true, revision: db.prepare('SELECT revision FROM product_draft WHERE id = ?').get(ctx.params.id).revision, note: 'Sửa sau duyệt phải tạo revision mới' });
  });
  // Xoá hẳn bản nháp (vd. bản mẫu tạo thử). Chỉ khi không còn bản đang công khai và không gắn chiến dịch: gỡ trước rồi mới xoá.
  route('DELETE', '/api/admin/drafts/:id', (req, res, ctx) => {
    const o = ctx.principal.id;
    checkIfMatch(db, 'product_draft', ctx.params.id, o, ctx.headers?.['if-match']);
    const id = ctx.params.id;
    if (db.prepare("SELECT 1 FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published'").get(o, id)) throw new HttpError(409, 'Bản nháp đang công khai: gỡ (withdraw) trước khi xoá');
    if (db.prepare('SELECT 1 FROM campaign WHERE owner_id = ? AND draft_id = ?').get(o, id)) throw new HttpError(409, 'Bản nháp đang gắn chiến dịch: xoá chiến dịch trước');
    const slug = db.prepare('SELECT slug FROM product_draft WHERE id = ? AND owner_id = ?').get(id, o).slug;
    db.exec('BEGIN');
    try {
      for (const t of ['media', 'link_state', 'slug_redirect', 'public_revision']) db.prepare(`DELETE FROM ${t} WHERE owner_id = ? AND draft_id = ?`).run(o, id);
      db.prepare('DELETE FROM product_draft WHERE id = ? AND owner_id = ?').run(id, o);
      audit(db, o, ctx.principal.id, 'draft.delete', id, JSON.stringify({ slug }));
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    json(res, 200, { ok: true, deleted: id });
  });
  route('POST', '/api/admin/drafts/:id/pull-changelog', (req, res, ctx) => {
    const o = ctx.principal.id;
    const row = assertOwner(db, 'product_draft', ctx.params.id, o);
    const content = JSON.parse(row.content || '{}');
    const repoIds = new Set();
    if (row.project_id) {
      for (const r of db.prepare(`SELECT pr.repo_id FROM project_repo pr JOIN repository rp ON rp.id = pr.repo_id AND rp.owner_id = pr.owner_id
        WHERE pr.owner_id = ? AND pr.project_id = ? AND (rp.disconnected IS NULL OR rp.disconnected = 0)`).all(o, row.project_id)) repoIds.add(r.repo_id);
    }
    if (!repoIds.size && content.source) {
      const cleanSrc = String(content.source).replace(/\/+$/, '').toLowerCase();
      for (const r of db.prepare('SELECT id, url, name FROM repository WHERE owner_id = ? AND (disconnected IS NULL OR disconnected = 0)').all(o)) {
        if ((r.url && r.url.replace(/\/+$/, '').toLowerCase() === cleanSrc) || (r.name && cleanSrc.endsWith('/' + r.name.toLowerCase()))) repoIds.add(r.id);
      }
    }
    const ids = [...repoIds];
    if (!ids.length) return json(res, 200, { entries: [], linkedRepos: 0, note: 'Chưa có repo gắn dự án hoặc khớp link mã nguồn — hãy đồng bộ repo trước' });
    const ph = ids.map(() => '?').join(',');
    const rels = db.prepare(`SELECT r.tag, r.sha, r.channel, r.created_at, c.msg FROM release r
      LEFT JOIN commit_log c ON c.owner_id = r.owner_id AND c.sha = r.sha
      WHERE r.owner_id = ? AND r.repo_id IN (${ph}) ORDER BY r.created_at DESC LIMIT 15`).all(o, ...ids);
    const normVer = v => String(v || '').trim().toLowerCase().replace(/^v/, '');
    const existing = new Set((content.changelog || []).map(c => normVer(c.version)).filter(Boolean));
    const entries = rels
      .filter(r => !existing.has(normVer(r.tag)))
      .map(r => ({
        version: String(r.tag || '').slice(0, 30),
        date: /^\d{4}-\d{2}-\d{2}/.test(r.created_at || '') ? r.created_at.slice(0, 10) : '',
        notes: (r.msg ? String(r.msg).split('\n')[0].trim() : `Phát hành ${r.tag}${r.channel && r.channel !== 'stable' ? ' (' + r.channel + ')' : ''}`).slice(0, 400)
      }));
    json(res, 200, {
      entries, linkedRepos: ids.length, totalReleases: rels.length,
      note: entries.length ? `Tìm thấy ${entries.length} bản phát hành mới từ GitHub (chưa tự lưu hay duyệt)` : 'Mọi release đã đồng bộ đều có trong changelog'
    });
  });
  route('POST', '/api/admin/drafts/:id/preview', (req, res, ctx) => {
    const o = ctx.principal.id;
    const row = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(ctx.params.id, o);
    if (!row) throw new HttpError(404, 'Draft không tồn tại');
    const pub = toPublic(draftContent(o, row), hosts());
    // Preview: hiện mọi link khai báo kèm trạng thái kiểm gần nhất; trang có noindex + banner PREVIEW.
    const { downloads } = filterLinks(pub, new Map(linkTargets(pub).map(t => [t.url, 'ok'])));
    const dir = join('dist', 'preview', ctx.params.id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), renderDetail({ pub, downloads, base: config.publicBaseUrl, author: author(), preview: true }));
    json(res, 200, { previewDir: dir, note: 'Chỉ xem thử — xem trước không được xuất bản. Không lộ ra /p/' + row.slug + ' cho tới khi approve.' });
  });
  route('POST', '/api/admin/drafts/:id/approve', async (req, res, ctx, body) => {
    const o = ctx.principal.id;
    checkIfMatch(db, 'product_draft', ctx.params.id, o, ctx.headers?.['if-match']);
    const row = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(ctx.params.id, o);
    const content = draftContent(o, row);
    const publicContent = toPublic(content, hosts()); // kiểm tra hợp lệ (URL, slug, video, bản tải)
    if (content.slug !== row.slug) throw new HttpError(409, 'Slug nội dung lệch slug bản nháp — dùng rename');
    assertSlugFree(o, content.slug, row.id);
    // Q11: nội dung công khai không được chứa bí mật/chuỗi mồi nội bộ.
    const leaked = scanSecrets(JSON.stringify(publicContent));
    if (leaked.length) throw new HttpError(422, 'Nội dung chứa bí mật/chuỗi nội bộ: ' + leaked.join(', '));
    const hash = sha256(JSON.stringify(publicContent));
    // M4.3: kiểm link khi duyệt. Link hỏng không chặn duyệt nhưng bị ẩn ở trang public (Q13).
    const linkReport = await checkLinks(o, row.id, publicContent);
    const revId = publishRevision(o, row.id, content, hash, ctx.principal.id);
    audit(db, o, ctx.principal.id, 'revision.approve', revId, hash);
    json(res, 201, { revisionId: revId, hash, links: linkReport, linkChecker: { name: links.name, verified: links.verified },
      note: 'Revision đã duyệt. Bản tĩnh chỉ tạo khi export; link hỏng/thu hồi bị ẩn ở trang public.' });
  });
  route('POST', '/api/admin/revisions/:id/export', (req, res, ctx) => {
    const o = ctx.principal.id;
    const rev = checkIfMatch(db, 'public_revision', ctx.params.id, o);
    if (rev.state !== 'published') throw new HttpError(409, 'Chỉ export bản đang công khai (' + rev.state + ')');
    const draft = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(rev.draft_id, o);
    const live = livePublic(o, draft);
    if (!live) throw new HttpError(409, 'Hash nội dung khác bản đã duyệt — không cho export (cần revision mới)');
    const pubSlug = live.pub.slug;
    const dir = join('dist', 'published', ctx.params.id, 'p', pubSlug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), renderDetail({ pub: live.pub, downloads: live.downloads, base: config.publicBaseUrl, author: author(), rev }));
    db.prepare('UPDATE public_revision SET export_dir = ? WHERE id = ?').run(dir, ctx.params.id);
    audit(db, o, ctx.principal.id, 'revision.export', ctx.params.id, dir);
    json(res, 200, { dir, slug: pubSlug, note: 'Bản xuất tĩnh, chỉ dữ liệu công khai' });
  });
  route('POST', '/api/admin/revisions/:id/withdraw', (req, res, ctx) => {
    const o = ctx.principal.id;
    checkIfMatch(db, 'public_revision', ctx.params.id, o);
    const rev = db.prepare('SELECT * FROM public_revision WHERE id = ? AND owner_id = ?').get(ctx.params.id, o);
    if (rev.state !== 'published') throw new HttpError(409, 'Chỉ gỡ được bản đang công khai (bản này: ' + rev.state + ')');
    const at = nowIso();
    db.prepare('UPDATE public_revision SET state = ?, withdrawn_at = ? WHERE id = ? AND owner_id = ?').run('withdrawn', at, ctx.params.id, o);
    const draft = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(rev.draft_id, o);
    const pubSlug = (rev.content ? JSON.parse(rev.content).slug : null) || draft.slug;
    if (LEDGER) appendFileSync(LEDGER, JSON.stringify({ at, ownerId: o, draftId: rev.draft_id, revisionId: rev.id, slug: pubSlug }) + '\n');
    // gỡ: thay URL + tài sản liên quan bằng trang 410; giữ bản nháp và lịch sử để khôi phục
    const dir = join('dist', 'published', ctx.params.id, 'p', pubSlug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Đã gỡ</title><meta http-equiv="refresh" content="0; url=/"></head><body><h1>Đã gỡ</h1><p>Sản phẩm ' + h(pubSlug) + ' không còn được công bố.</p></body></html>');
    audit(db, o, ctx.principal.id, 'revision.withdraw', ctx.params.id, dir);
    json(res, 200, { ok: true, note: 'Đã gỡ bản + tài sản liên quan. Không hứa thu hồi bản người khác đã lưu.' });
  });

  // ==================== STUDIO M4.1: thư viện media, so sánh, khôi phục ====================
  function addMedia(o, draftId, m) {
    const kind = m?.kind;
    if (!['image', 'video'].includes(kind)) throw new HttpError(422, 'kind chỉ nhận image hoặc video');
    let url;
    try { url = kind === 'video' ? rulesVideo(m.url) : cleanUrlOnly(m.url); }
    catch (e) { throw new HttpError(422, e.message); }
    const description = String(m.description ?? '').trim();
    if (kind === 'image' && !description) throw new HttpError(422, 'Ảnh cần mô tả (alt text)');
    if (description.length > 200) throw new HttpError(422, 'Mô tả tối đa 200 ký tự');
    if (db.prepare('SELECT 1 x FROM media WHERE owner_id = ? AND draft_id = ? AND url = ?').get(o, draftId, url)) throw new HttpError(409, 'Media đã có trong thư viện');
    const id = 'med-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO media(owner_id,draft_id,id,kind,url,description,created_at) VALUES (?,?,?,?,?,?,?)').run(o, draftId, id, kind, url, description, nowIso());
    return id;
  }
  const cleanUrlOnly = (u) => { const v = cleanUrl(u, mediaHosts()); if (!v) throw new Error('Thiếu URL'); return v; };
  const rulesVideo = (u) => { const v = videoSourceOk(u, mediaHosts()); if (!v) throw new Error('Thiếu video'); return v; };
  route('GET', '/api/admin/drafts/:id/media', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    json(res, 200, db.prepare('SELECT * FROM media WHERE owner_id = ? AND draft_id = ? ORDER BY created_at').all(o, ctx.params.id));
  });
  route('POST', '/api/admin/drafts/:id/media', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    const id = addMedia(o, ctx.params.id, body);
    db.prepare('UPDATE product_draft SET updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'media.add', id);
    json(res, 201, { id, note: 'Media chỉ ra public sau lần duyệt kế tiếp' });
  });
  route('DELETE', '/api/admin/media/:id', (req, res, ctx) => {
    const o = ctx.principal.id;
    const med = assertOwner(db, 'media', ctx.params.id, o);
    db.prepare('DELETE FROM media WHERE id = ? AND owner_id = ?').run(ctx.params.id, o);
    db.prepare('UPDATE product_draft SET updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), med.draft_id, o);
    audit(db, o, ctx.principal.id, 'media.remove', ctx.params.id);
    json(res, 200, { ok: true, note: 'Bản đang công khai giữ nguyên tới lần duyệt kế (gỡ ngay: dùng withdraw)' });
  });
  // So sánh bản nháp hiện tại với bản đang hiển thị (từng trường công khai).
  route('GET', '/api/admin/drafts/:id/compare', (req, res, ctx) => {
    const o = ctx.principal.id;
    const row = assertOwner(db, 'product_draft', ctx.params.id, o);
    let draftPub = null, draftError = null;
    try { draftPub = toPublic(draftContent(o, row), hosts()); } catch (e) { draftError = e.message; }
    const rev = db.prepare("SELECT * FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published'").get(o, row.id);
    let livePub = null;
    if (rev) { try { const c = revContent(rev, row, hosts()); if (c) livePub = toPublic(c, hosts()); } catch { livePub = null; } }
    const fields = [...new Set([...Object.keys(draftPub || {}), ...Object.keys(livePub || {})])];
    const changes = fields.filter(f => JSON.stringify(draftPub?.[f]) !== JSON.stringify(livePub?.[f]))
      .map(f => ({ field: f, live: livePub?.[f] ?? null, draft: draftPub?.[f] ?? null }));
    json(res, 200, { liveRevision: rev?.id ?? null, draftValid: !draftError, draftError, changes, unchanged: rev ? changes.length === 0 : false });
  });
  // Khôi phục (rollback) một revision đã duyệt trước đó, nếu nội dung còn hợp lệ với cấu hình hiện tại.
  route('POST', '/api/admin/revisions/:id/restore', async (req, res, ctx) => {
    const o = ctx.principal.id;
    const old = assertOwner(db, 'public_revision', ctx.params.id, o);
    if (old.state === 'published') throw new HttpError(409, 'Revision đang công khai');
    if (!old.content) throw new HttpError(409, 'Revision cũ không có snapshot — không khôi phục được');
    const content = JSON.parse(old.content);
    const pub = toPublic(content, hosts()); // 422 nếu không còn hợp lệ (vd. host bị gỡ khỏi danh sách)
    const leaked = scanSecrets(JSON.stringify(pub));
    if (leaked.length) throw new HttpError(422, 'Nội dung chứa bí mật/chuỗi nội bộ: ' + leaked.join(', '));
    const draft = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(old.draft_id, o);
    if (pub.slug !== draft.slug) throw new HttpError(409, 'Slug đã đổi — không khôi phục sang URL khác');
    assertSlugFree(o, pub.slug, draft.id);
    const linkReport = await checkLinks(o, draft.id, pub);
    const revId = publishRevision(o, draft.id, content, old.content_hash, ctx.principal.id);
    audit(db, o, ctx.principal.id, 'revision.restore', revId, 'from ' + old.id);
    json(res, 201, { revisionId: revId, restoredFrom: old.id, links: linkReport });
  });

  // ==================== M4.3: kiểm link, thu hồi từng bản tải ====================
  route('GET', '/api/admin/drafts/:id/links', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    json(res, 200, { links: db.prepare('SELECT url, kind, state, note, checked_at FROM link_state WHERE owner_id = ? AND draft_id = ? ORDER BY kind, url').all(o, ctx.params.id),
      checker: { name: links.name, verified: links.verified } });
  });
  // Kiểm lại link của bản đang công khai (định kỳ hoặc thủ công).
  route('POST', '/api/admin/drafts/:id/check-links', async (req, res, ctx) => {
    const o = ctx.principal.id;
    const row = assertOwner(db, 'product_draft', ctx.params.id, o);
    const rev = db.prepare("SELECT * FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published'").get(o, row.id);
    const content = rev ? revContent(rev, row, hosts()) : draftContent(o, row);
    if (!content) throw new HttpError(409, 'Không đọc được nội dung đã duyệt');
    const out = await checkLinks(o, row.id, toPublic(content, hosts()));
    audit(db, o, ctx.principal.id, 'links.check', row.id, out.filter(l => l.state !== 'ok').length + ' lỗi');
    json(res, 200, { links: out, checker: { name: links.name, verified: links.verified } });
  });
  // Gỡ riêng một bản tải/link (revoked) hoặc bật lại (về unchecked => cần kiểm lại mới hiện).
  route('POST', '/api/admin/drafts/:id/links/revoke', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    if (!body?.url) throw new HttpError(422, 'Thiếu url');
    const r = db.prepare("UPDATE link_state SET state = 'revoked', note = ?, checked_at = ? WHERE owner_id = ? AND draft_id = ? AND url = ?")
      .run(String(body.reason || 'Chủ sở hữu thu hồi').slice(0, 200), nowIso(), o, ctx.params.id, body.url);
    if (!r.changes) throw new HttpError(404, 'Link không thuộc bản này');
    audit(db, o, ctx.principal.id, 'link.revoke', ctx.params.id, body.url);
    json(res, 200, { ok: true, note: 'Đã gỡ khỏi trang công khai ngay. Không thu hồi được bản người khác đã tải.' });
  });
  route('POST', '/api/admin/drafts/:id/links/restore', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    const r = db.prepare("UPDATE link_state SET state = 'unchecked', note = 'Bật lại — chờ kiểm', checked_at = ? WHERE owner_id = ? AND draft_id = ? AND url = ? AND state = 'revoked'")
      .run(nowIso(), o, ctx.params.id, body?.url ?? '');
    if (!r.changes) throw new HttpError(404, 'Link không ở trạng thái thu hồi');
    audit(db, o, ctx.principal.id, 'link.restore', ctx.params.id, body.url);
    json(res, 200, { ok: true, note: 'Chạy check-links để hiện lại' });
  });

  // ==================== M5.1: đổi slug, chia sẻ, QR, chiến dịch, xuất site tĩnh ====================
  route('POST', '/api/admin/drafts/:id/rename', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    const row = checkIfMatch(db, 'product_draft', ctx.params.id, o, ctx.headers['if-match']);
    const slug = String(body?.slug ?? '');
    if (slug === row.slug) throw new HttpError(422, 'Slug mới trùng slug hiện tại');
    assertSlugFree(o, slug, row.id);
    const content = { ...JSON.parse(row.content), slug };
    db.prepare('UPDATE product_draft SET slug = ?, content = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?')
      .run(slug, JSON.stringify(content), nowIso(), row.id, o);
    audit(db, o, ctx.principal.id, 'draft.rename', row.id, `${row.slug} -> ${slug}`);
    json(res, 200, { ok: true, slug, revision: row.revision + 1, note: 'URL công khai đổi sau lần duyệt kế; slug cũ đã duyệt sẽ chuyển hướng 301.' });
  });
  // Đích chia sẻ: URL chuẩn của bản ĐANG CÔNG KHAI (+ UTM nếu có). Chưa công khai => 409.
  function shareTarget(o, draftId, q) {
    const row = assertOwner(db, 'product_draft', draftId, o);
    const live = livePublic(o, row);
    if (!live) throw new HttpError(409, 'Chưa có bản công khai — chỉ chia sẻ URL đã duyệt');
    const url = abs(config.publicBaseUrl, pPath(live.pub.slug));
    const p = { source: q.get('source') || '', medium: q.get('medium') || '', campaign: q.get('campaign') || '' };
    let target = url;
    if (p.source || p.medium || p.campaign) {
      try { target = campaignUrl(url, p); } catch (e) { throw new HttpError(422, e.message); }
    }
    return { live, url, target };
  }
  route('GET', '/api/admin/drafts/:id/share', (req, res, ctx) => {
    const { live, url, target } = shareTarget(ctx.principal.id, ctx.params.id, ctx.query);
    const host = new URL(url).hostname;
    let svg;
    try { svg = qrSvg(target, { title: 'Mã QR tới ' + live.pub.name }); }
    catch (e) { throw new HttpError(422, e.message); }
    json(res, 200, {
      url, target, captions: captions(live.pub, target, { author: author(), downloads: live.downloads }),
      qrSvg: svg,
      localOnly: host === '127.0.0.1' || host === 'localhost',
      note: 'Mẫu để bạn tự chỉnh và tự đăng. DevOrbit không gửi bài, không mua quảng cáo.'
    });
  });
  route('GET', '/api/admin/drafts/:id/qr.svg', (req, res, ctx) => {
    const { live, target } = shareTarget(ctx.principal.id, ctx.params.id, ctx.query);
    let svg;
    try { svg = qrSvg(target, { title: 'Mã QR tới ' + live.pub.name }); }
    catch (e) { throw new HttpError(422, e.message); }
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Disposition': `attachment; filename="qr-${live.pub.slug}.svg"`,
      'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.end(svg);
  });
  const campaignOut = (o, c) => {
    const d = db.prepare('SELECT * FROM product_draft WHERE id = ? AND owner_id = ?').get(c.draft_id, o);
    const live = d ? livePublic(o, d) : null;
    const slug = live?.pub.slug ?? d?.slug;
    return { ...c, url: slug ? campaignUrl(abs(config.publicBaseUrl, pPath(slug)), c) : null, live: !!live };
  };
  route('GET', '/api/admin/drafts/:id/campaigns', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    json(res, 200, db.prepare('SELECT * FROM campaign WHERE owner_id = ? AND draft_id = ? ORDER BY created_at DESC').all(o, ctx.params.id).map(c => campaignOut(o, c)));
  });
  route('POST', '/api/admin/drafts/:id/campaigns', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    assertOwner(db, 'product_draft', ctx.params.id, o);
    let p;
    try { p = campaignParams(body || {}); } catch (e) { throw new HttpError(422, e.message); }
    const dup = db.prepare('SELECT * FROM campaign WHERE owner_id = ? AND draft_id = ? AND source = ? AND medium = ? AND campaign = ?').get(o, ctx.params.id, p.source, p.medium, p.campaign);
    if (dup) return json(res, 200, { ...campaignOut(o, dup), duplicate: true });
    const id = 'cmp-' + Math.random().toString(36).slice(2, 10);
    db.prepare('INSERT INTO campaign(owner_id,id,draft_id,source,medium,campaign,created_at) VALUES (?,?,?,?,?,?,?)').run(o, id, ctx.params.id, p.source, p.medium, p.campaign, nowIso());
    audit(db, o, ctx.principal.id, 'campaign.create', id, `${p.source}/${p.medium}/${p.campaign}`);
    json(res, 201, campaignOut(o, db.prepare('SELECT * FROM campaign WHERE id = ?').get(id)));
  });
  route('DELETE', '/api/admin/campaigns/:id', (req, res, ctx) => {
    const o = ctx.principal.id;
    assertOwner(db, 'campaign', ctx.params.id, o);
    db.prepare('DELETE FROM campaign WHERE id = ? AND owner_id = ?').run(ctx.params.id, o);
    audit(db, o, ctx.principal.id, 'campaign.remove', ctx.params.id);
    json(res, 200, { ok: true, note: 'Link đã phát tán vẫn mở được trang (UTM chỉ là nhãn thống kê).' });
  });
  // Xuất toàn bộ site tĩnh (đọc được khi tắt JS) vào thư mục mới mỗi lần. Chỉ bản đang công khai.
  route('POST', '/api/admin/site/export', (req, res, ctx) => {
    const o = ctx.principal.id;
    const out = buildStaticSite();
    const leaks = [];
    for (const [path, content] of out.files) if (typeof content === 'string') for (const s of scanSecrets(content)) leaks.push(`${path}: ${s}`); // ảnh đóng gói (Buffer) đã kiểm byte đầu
    if (leaks.length) throw new HttpError(422, 'Chặn xuất bản vì nghi chứa bí mật/mồi: ' + leaks.slice(0, 5).join('; '));
    const stamp = nowIso().replace(/[:.]/g, '-');
    const dir = join('dist', 'site', stamp + '-' + Math.random().toString(36).slice(2, 6));
    const tmp = dir + '.tmp';
    try {
      for (const [path, content] of out.files) { const full = join(tmp, path); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, content); }
      renameSync(tmp, dir); // nguyên khối: không để thư mục xuất dở
    } catch (e) { rmSync(tmp, { recursive: true, force: true }); throw e; }
    audit(db, o, ctx.principal.id, 'site.export', dir, out.manifest.files.length + ' tệp');
    json(res, 201, { dir, files: out.manifest.files.length, products: out.manifest.products, note: 'Bản xuất tĩnh trên máy; DevOrbit không tự deploy.' });
  });

  // ==================== ANALYTICS (M5.2, Q15) ====================
  // Endpoint công khai cho khách — không cần phiên. Không đọc/lưu IP, User-Agent (chỉ dùng tức thời để lọc bot),
  // referrer hay định danh. Luôn trả 204 (trừ khi tắt/sai dạng) để không lộ việc có được đếm hay không.
  const allowEvent = createRateLimiter({ max: config.analyticsRatePerMin });
  const ownerTz = () => db.prepare('SELECT tz FROM owner WHERE id = ?').get(siteOwner())?.tz || 'Asia/Ho_Chi_Minh';
  const insertEvent = db.prepare('INSERT INTO daily_metric(owner_id,date,slug,kind,campaign,count) VALUES (?,?,?,?,?,1) ON CONFLICT(owner_id,date,slug,kind,campaign) DO UPDATE SET count = count + 1');
  route('POST', '/api/public/events', (req, res, ctx) => {
    if (config.analyticsEnabled !== true) throw new HttpError(404, 'Đo lường đang tắt');
    if (ctx.rawBody.length > 1024) throw new HttpError(413, 'Sự kiện quá lớn');
    let ev;
    try { ev = JSON.parse(ctx.rawBody || '{}'); } catch { throw new HttpError(400, 'Sự kiện không phải JSON'); }
    if (!ev || typeof ev.slug !== 'string' || !EVENT_KINDS.includes(ev.kind)) throw new HttpError(400, 'slug/kind không hợp lệ');
    const done = (reason) => { res.writeHead(204, { 'Cache-Control': 'no-store', ...(config.demo ? { 'X-DevOrbit-Event': reason } : {}) }); res.end(); };
    // Bỏ qua: bot đã nhận diện, tải trước/prefetch, slug không đang công khai (preview/bản nháp/đã gỡ), vượt ngưỡng.
    if (isBot(req.headers['user-agent'])) return done('ignored-bot');
    if (/prefetch|prerender/i.test(String(req.headers['sec-purpose'] || req.headers.purpose || ''))) return done('ignored-prefetch');
    if (!publishedItems().some(x => x.pub.slug === ev.slug)) return done('ignored-unpublished');
    if (!allowEvent(ev.slug + '|' + ev.kind)) return done('ignored-rate');
    let campaign = '';
    if (ev.campaign) { try { campaign = utmValue(ev.campaign); } catch { campaign = ''; } }
    insertEvent.run(siteOwner(), localDate(new Date(), ownerTz()), ev.slug, ev.kind, campaign);
    done('counted');
  });
  // Dashboard: lọc khoảng ngày (theo múi giờ chủ sở hữu), sản phẩm, chiến dịch.
  route('GET', '/api/admin/insights', (req, res, ctx) => {
    const o = ctx.principal.id;
    const q = ctx.query;
    const day = /^\d{4}-\d{2}-\d{2}$/;
    const today = localDate(new Date(), ownerTz());
    const to = q.get('to') || today;
    const from = q.get('from') || localDate(new Date(Date.now() - 29 * 864e5), ownerTz());
    if (!day.test(from) || !day.test(to) || from > to) throw new HttpError(422, 'from/to phải dạng YYYY-MM-DD và from ≤ to');
    const where = ['owner_id = ?', 'date >= ?', 'date <= ?'], args = [o, from, to];
    if (q.get('slug')) { where.push('slug = ?'); args.push(q.get('slug')); }
    if (q.has('campaign')) { where.push('campaign = ?'); args.push(q.get('campaign')); }
    const rows = db.prepare(`SELECT date, slug, kind, campaign, SUM(count) n FROM daily_metric WHERE ${where.join(' AND ')} GROUP BY date, slug, kind, campaign`).all(...args);
    json(res, 200, {
      range: { from, to, timeZone: ownerTz() }, enabled: config.analyticsEnabled, ...summarize(rows),
      definitions: {
        clicks: 'demo_click + download_click', ctr: 'lượt nhấp / page_view; mẫu số 0 => "Chưa có dữ liệu"; có thể vượt 100% khi một người bấm nhiều lần',
        notes: ['Nhấp tải không chứng minh tải xong hay cài thành công', 'Không lưu IP, định danh hay referrer; bỏ qua bot, prefetch và bản chưa công khai']
      }
    });
  });

  // ==================== PROFILE (Hồ sơ & /uses/) ====================
  route('GET', '/api/admin/profile', (req, res) => {
    json(res, 200, {
      profile: config.siteProfile,
      writable: !!config.siteProfilePath,
      file: config.siteProfilePath ? basename(config.siteProfilePath) : null
    });
  });
  route('PATCH', '/api/admin/profile', (req, res, ctx, body) => {
    const o = ctx.principal.id;
    let validated;
    try { validated = validateSiteProfile(body); }
    catch (e) { throw new HttpError(422, e.message); }
    const leaked = scanSecrets(JSON.stringify(validated));
    if (leaked.length) throw new HttpError(422, 'Hồ sơ chứa bí mật/chuỗi nội bộ: ' + leaked.join(', '));
    config.siteProfile = validated;
    setSiteCounter(validated.goatcounter);
    let persisted = false;
    if (config.siteProfilePath) {
      const tmp = config.siteProfilePath + '.tmp';
      mkdirSync(dirname(config.siteProfilePath), { recursive: true });
      writeFileSync(tmp, JSON.stringify(serializeSiteProfile(validated), null, 2) + '\n', 'utf8');
      renameSync(tmp, config.siteProfilePath);
      persisted = true;
    }
    audit(db, o, ctx.principal.id, 'profile.update', 'site-profile', persisted ? basename(config.siteProfilePath) : 'memory');
    json(res, 200, { ok: true, profile: validated, persisted, note: persisted ? 'Đã lưu site-profile.json — chạy tạo artifact mới để cập nhật site tĩnh' : 'Đã cập nhật trong bộ nhớ phiên này' });
  });

  // ==================== ACTIVITY (Nhật ký & Kiểm toán) ====================
  route('GET', '/api/admin/activity', (req, res, ctx) => {
    const o = ctx.principal.id;
    const q = ctx.query;
    const action = (q.get('action') || '').trim();
    const actor = (q.get('actor') || '').trim();
    const text = normalize(q.get('q') || '');
    const from = (q.get('from') || '').trim();
    const to = (q.get('to') || '').trim();
    const day = /^\d{4}-\d{2}-\d{2}$/;
    if ((from && !day.test(from)) || (to && !day.test(to))) throw new HttpError(422, 'from/to phải dạng YYYY-MM-DD');
    const limit = Math.min(200, Math.max(1, Number(q.get('limit')) || 50));
    const offset = Math.max(0, Number(q.get('offset')) || 0);
    const actions = db.prepare('SELECT DISTINCT action FROM audit_event WHERE owner_id = ? ORDER BY action').all(o).map(e => e.action);
    const actors = db.prepare('SELECT DISTINCT actor FROM audit_event WHERE owner_id = ? ORDER BY actor').all(o).map(e => e.actor);
    const where = ['owner_id = ?'];
    const params = [o];
    if (action) {
      if (action.endsWith('.')) {
        where.push("action LIKE ? ESCAPE '\\'");
        params.push(action.replace(/[\\%_]/g, '\\$&') + '%');
      } else {
        where.push('action = ?');
        params.push(action);
      }
    }
    if (actor) { where.push('actor = ?'); params.push(actor); }
    if (from) { where.push('substr(at, 1, 10) >= ?'); params.push(from); }
    if (to) { where.push('substr(at, 1, 10) <= ?'); params.push(to); }
    const rows = db.prepare(`SELECT id, actor, action, subject, at, detail FROM audit_event WHERE ${where.join(' AND ')} ORDER BY at DESC, rowid DESC LIMIT 2000`).all(...params);
    const filtered = text
      ? rows.filter(e => normalize(`${e.action} ${e.actor} ${e.subject || ''} ${e.detail || ''}`).includes(text))
      : rows;
    json(res, 200, { items: filtered.slice(offset, offset + limit), total: filtered.length, limit, offset, actions, actors });
  });

  // ==================== RELEASES & OPS (Phát hành & Vận hành — không bao giờ tự git push) ====================
  const readJsonlSafe = file => {
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  };
  route('GET', '/api/admin/releases', (req, res, ctx) => {
    const o = ctx.principal.id;
    const backupDir = process.env.BACKUP_DIR || 'backups';
    const stagingDir = process.env.STAGING_DIR || 'dist/staging';
    const health = healthOf();
    const rows = db.prepare('SELECT id, slug, content, updated_at FROM product_draft WHERE owner_id = ? ORDER BY updated_at DESC').all(o);
    const liveStmt = db.prepare("SELECT approved_at FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published' ORDER BY approved_at DESC LIMIT 1");
    let published = 0, changed = 0, draftOnly = 0;
    const changedSlugs = [];
    for (const r of rows) {
      const pub = liveStmt.get(o, r.id);
      if (!pub) draftOnly++;
      else if (r.updated_at > (pub.approved_at || '')) { changed++; changedSlugs.push(r.slug); }
      else published++;
    }
    const backups = existsSync(backupDir)
      ? readdirSync(backupDir).filter(f => f.endsWith('.db.json')).map(f => { try { return JSON.parse(readFileSync(join(backupDir, f), 'utf8')); } catch { return null; } })
        .filter(m => m?.kind === 'devorbit-backup').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 15)
      : [];
    const deploys = readJsonlSafe(join(stagingDir, 'deploy-log.jsonl')).reverse().slice(0, 20);
    const pages = readJsonlSafe(join(stagingDir, 'pages-log.jsonl')).reverse().slice(0, 10);
    json(res, 200, {
      health,
      drafts: { total: rows.length, published, changed, draft: draftOnly, changedSlugs },
      backups, deploys, pages,
      dbWritable: DB_PATH !== ':memory:' && existsSync(DB_PATH),
      pushCommand: 'npm run pages -- --push'
    });
  });
  route('POST', '/api/admin/releases/backup', async (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (DB_PATH === ':memory:' || !existsSync(DB_PATH)) throw new HttpError(409, 'DB đang chạy trên bộ nhớ (:memory:) — không tạo file backup được');
    const ops = await import('../ops/ops.js');
    const label = String(body?.label || 'admin').replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || 'admin';
    try {
      const r = await ops.backupDb({ dbFile: DB_PATH, outDir: process.env.BACKUP_DIR || 'backups', label });
      audit(db, o, ctx.principal.id, 'ops.backup', basename(r.file), r.manifest.sha256.slice(0, 12));
      json(res, 201, { ok: true, file: basename(r.file), manifest: r.manifest });
    } catch (e) {
      if (e instanceof ops.OpsError) throw new HttpError(409, e.message);
      throw e;
    }
  });
  route('POST', '/api/admin/releases/check-links', async (req, res, ctx) => {
    const o = ctx.principal.id;
    const results = await handle.checkPublishedLinks(o);
    const broken = results.flatMap(p => p.links.filter(l => l.state !== 'ok' && l.state !== 'revoked').map(l => ({ slug: p.slug, url: l.url, kind: l.kind, note: l.note })));
    const total = results.reduce((n, p) => n + p.links.length, 0);
    audit(db, o, ctx.principal.id, 'ops.check-links', 'all', `${broken.length} lỗi / ${total} link`);
    json(res, 200, { ok: !broken.length, checker: { name: links.name, verified: links.verified }, products: results.length, links: total, broken, results });
  });
  route('POST', '/api/admin/releases/stage', async (req, res, ctx, body) => {
    const o = ctx.principal.id;
    if (DB_PATH === ':memory:' || !existsSync(DB_PATH)) throw new HttpError(409, 'DB đang chạy trên bộ nhớ (:memory:) — không tạo staging artifact được');
    const ops = await import('../ops/ops.js');
    const approver = String(body?.by || ctx.principal.name || ctx.principal.uid || 'owner').trim().slice(0, 80);
    const target = process.env.STAGING_DIR || 'dist/staging';
    const artifactsDir = process.env.ARTIFACTS_DIR || 'dist/artifacts';
    const buildEnv = {
      ...process.env,
      APP_MODE: config.mode,
      PUBLIC_BASE_URL: config.publicBaseUrl,
      ALLOWED_MEDIA_HOSTS: (config.allowedMediaHosts || []).join(','),
      ALLOWED_DOWNLOAD_HOSTS: (config.allowedDownloadHosts || []).join(','),
      ...(config.siteAuthor ? { SITE_AUTHOR: config.siteAuthor } : {}),
      ...(config.siteProfilePath ? { SITE_PROFILE: config.siteProfilePath } : {}),
      ...(config.mediaBase ? { MEDIA_BASE: config.mediaBase } : {}),
      ...(config.mediaDir ? { MEDIA_DIR: config.mediaDir, MEDIA_VARIANTS: join(config.mediaDir, 'variants.json') } : {})
    };
    try {
      let built;
      try {
        built = ops.buildArtifact({ dbFile: DB_PATH, env: buildEnv, outDir: artifactsDir });
      } finally {
        // Luôn khôi phục trạng thái render cấp module cho server đang sống kể cả khi buildArtifact ném lỗi.
        setMediaVariants(config.mediaVariants);
        setSiteCounter(config.siteProfile.goatcounter);
        setAssetVersions(assetVersions());
        if (config.mode !== 'test' || process.env.LOG_JSON === '1') setLogSilent(false);
      }
      const approval = ops.approveArtifact(built.dir, approver);
      const deployed = ops.deployArtifact({ dir: built.dir, target, dbFile: DB_PATH });
      const sm = await ops.smoke({ target, dbFile: DB_PATH });
      audit(db, o, ctx.principal.id, 'ops.stage', deployed.id, sm.ok ? `smoke ok (${sm.checks})` : `smoke failed (${sm.failed.length})`);
      json(res, 201, {
        ok: sm.ok, id: deployed.id, approvedBy: approval.by, smoke: sm, pushed: false,
        pushCommand: 'npm run pages -- --push',
        note: 'Đã tạo artifact, duyệt và smoke test trên staging. DevOrbit không tự đẩy lên GitHub Pages — hãy chạy lệnh bên dưới khi sẵn sàng.'
      });
    } catch (e) {
      if (e instanceof ops.OpsError) throw new HttpError(422, e.message);
      throw e;
    }
  });

  // ==================== SETTINGS ====================
  route('GET', '/api/admin/settings', (req, res, ctx) => {
    json(res, 200, {
      mode: config.mode, demo: config.demo, analyticsEnabled: config.analyticsEnabled,
      publicBaseUrl: config.publicBaseUrl, adminOrigin: config.adminOrigin,
      google: { configured: !!config.googleClientId, note: config.googleClientId ? 'Đăng nhập Google đã cấu hình (GOOGLE_CLIENT_ID)' : 'Chưa cấu hình GOOGLE_CLIENT_ID — chỉ đăng nhập token cục bộ' },
      session: { id: ctx.session?.id ? String(ctx.session.id).slice(0, 8) : null, name: ctx.principal.name || null, expiresAt: ctx.session?.expires_at || null },
      backup: latestBackup(),
      github: { name: repoSource.name, verified: repoSource.verified ?? false, lastVerifiedAt: repoSource.lastVerifiedAt || null,
        note: repoSource.name === 'mock' ? 'GitHub thật CHƯA KẾT NỐI (thiếu GITHUB_TOKEN/GitHub App) — đang dùng mock'
          : repoSource.verified ? 'GitHub thật: lần gọi API gần nhất thành công' : 'GitHub thật đã cấu hình, chưa gọi API lần nào trong phiên này' }
    });
  });

  // ==================== HEALTH (Pha 6) ====================
  // Chi tiết cho chủ (đã đăng nhập): DB, schema, dung lượng, GitHub, sync, backup, staging + smoke, cảnh báo.
  const healthOf = () => collectHealth({ db, dbFile: DB_PATH, owner: siteOwner(), backupDir: process.env.BACKUP_DIR || 'backups', stagingDir: process.env.STAGING_DIR || 'dist/staging',
    github: { name: repoSource.name, verified: repoSource.verified ?? false, lastVerifiedAt: repoSource.lastVerifiedAt || null } });
  route('GET', '/api/admin/health', (req, res) => json(res, 200, healthOf()));
  // Công khai cho uptime monitor: chỉ ok/không ok — không đường dẫn, không số liệu, không tên repo.
  route('GET', '/healthz', (req, res) => {
    const d = dbHealth(db);
    json(res, d.state === 'error' ? 503 : 200, { ok: d.state !== 'error', db: d.state === 'error' ? 'error' : 'ok', schemaOk: d.schema === d.schemaExpected, at: new Date().toISOString() });
  });

  // ==================== PUBLIC: chỉ nội dung đã duyệt (M4.2) ====================
  route('GET', '/api/public/projects', (req, res) => {
    const projects = publishedItems().map(x => ({ ...x.pub, downloads: x.downloads, revision: x.rev.content_hash }));
    json(res, 200, { projects, preview: config.demo });
  });
  // Mỗi trang công khai có hai bản: tiếng Việt ở gốc, tiếng Anh dưới /en (cùng nội dung đã duyệt).
  const homePage = lang => (req, res, ctx) => {
    // ?cat= giữ tương thích cũ; đường dẫn chuẩn là /c/<nền tảng>/
    const cat = ctx.query.get('cat') || '';
    const q = (ctx.query.get('q') || '').slice(0, 80);
    const validCat = PLATFORM_KEYS.includes(cat) ? cat : '';
    const render = () => {
      const all = publishedItems();
      const downloadsMap = validCat === 'windows' ? Object.fromEntries(all.map(x => [x.pub.slug, x.downloads])) : {};
      return renderCatalog({ items: all.map(x => x.pub), downloadsMap, author: author(), base: config.publicBaseUrl, cat: validCat, q, normalize, profile: config.siteProfile, lang });
    };
    if (!q) return sendCachedPublicHtml(req, res, `home:${lang}:${validCat}`, render);
    publicHtml(res, 200, render());
  };
  const categoryPage = lang => (req, res, ctx) => {
    if (!PLATFORM_KEYS.includes(ctx.params.cat)) return publicHtml(res, 404, render404(config.publicBaseUrl, lang));
    const q = (ctx.query.get('q') || '').slice(0, 80);
    const render = () => {
      const all = publishedItems();
      const downloadsMap = ctx.params.cat === 'windows' ? Object.fromEntries(all.map(x => [x.pub.slug, x.downloads])) : {};
      return renderCatalog({ items: all.map(x => x.pub), downloadsMap, author: author(), base: config.publicBaseUrl, cat: ctx.params.cat, q, normalize, profile: config.siteProfile, lang });
    };
    if (!q) return sendCachedPublicHtml(req, res, `cat:${lang}:${ctx.params.cat}`, render);
    publicHtml(res, 200, render());
  };
  const productPage = lang => (req, res, ctx) => {
    const o = siteOwner();
    const items = publishedItems();
    // Tra theo slug của bản ĐÃ DUYỆT (snapshot), không theo slug bản nháp.
    const live = items.find(x => x.pub.slug === ctx.params.slug);
    if (!live) {
      // Slug cũ đã duyệt => 301 sang slug mới. Bản đã gỡ hoặc slug lạ => 404 (Q14/Q20), không lộ bản nháp.
      const to = redirectTarget(o, ctx.params.slug, items);
      if (to) { res.writeHead(301, { Location: abs(config.publicBaseUrl, langPath(lang, pPath(to))), 'Cache-Control': 'public, max-age=300' }); return res.end(); }
      return publicHtml(res, 404, render404(config.publicBaseUrl, lang));
    }
    sendCachedPublicHtml(req, res, `p:${lang}:${live.pub.slug}`, () => detailPage(live, items, { lang }));
  };
  route('GET', '/assets/share/:file', (req, res, ctx) => {
    const name = ctx.params.file;
    if (!sharePages.some(page => page + '.jpg' === name)) { res.writeHead(404); return res.end(); }
    const image = staticFile(join(PUBLIC_DIR, 'share', name));
    if (!image) { res.writeHead(404); return res.end(); }
    sendBinaryCached(req, res, image, 'image/jpeg');
  });
  route('GET', '/assets/tryme/pet-atlas.png', (req, res, ctx) => {
    const img = staticFile(join(PUBLIC_DIR, 'tryme', 'pet-atlas.png'));
    if (!img) { res.writeHead(404); return res.end(); }
    sendBinaryCached(req, res, img, 'image/png', { pinned: ctx.query.get('v') === img.hash8 });
  });
  route('GET', '/assets/clips/:file', (req, res, ctx) => {
    const file = ctx.params.file;
    const voice = file === 'voice-example.wav';
    const item = publishedItems().find(x => voice ? x.pub.slug === 'voice-studio' : file === x.pub.slug + '.webm' && hasClip(x.pub));
    if (!item) { res.writeHead(404); return res.end(); }
    const clip = staticFile(join(PUBLIC_DIR, 'clips', file));
    if (!clip) { res.writeHead(404); return res.end(); }
    sendBinaryCached(req, res, clip, voice ? 'audio/wav' : 'video/webm');
  });
  const usesPage = lang => (req, res) => {
    sendCachedPublicHtml(req, res, `uses:${lang}`, () => renderUses({ items: publishedItems().map(x => x.pub), author: author(), base: config.publicBaseUrl, profile: config.siteProfile, lang }));
  };
  const changelogPage = lang => (req, res) => {
    sendCachedPublicHtml(req, res, `changelog:${lang}`, () => renderChangelog({ items: publishedItems().map(x => x.pub), author: author(), base: config.publicBaseUrl, profile: config.siteProfile, lang }));
  };
  const searchIndexPage = lang => (req, res) => {
    sendCachedText(req, res, `search:${lang}`, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' }, () => renderSearchIndex({ items: publishedItems().map(x => x.pub), base: config.publicBaseUrl, lang, normalize }));
  };
  const feedPage = lang => (req, res, ctx) => {
    const product = ctx.params?.slug;
    const items = publishedItems().map(x => x.pub);
    if (product && !items.some(p => p.slug === product)) return publicHtml(res, 404, render404(config.publicBaseUrl, lang));
    sendCachedText(req, res, `feed:${lang}:${product || '*'}`, { 'Content-Type': 'application/rss+xml; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' }, () => renderFeed({ product, items, author: author(), base: config.publicBaseUrl, lang }));
  };
  for (const lang of LANGS) {
    const pre = langPath(lang, '');
    route('GET', pre || '/', homePage(lang));
    if (pre) route('GET', pre + '/', homePage(lang));
    route('GET', pre + '/changelog/', changelogPage(lang));
    route('GET', pre + '/changelog', (req, res) => { res.writeHead(301, { Location: abs(config.publicBaseUrl, langPath(lang, '/changelog/')), 'Cache-Control': 'public, max-age=300' }); res.end(); });
    route('GET', pre + '/uses/', usesPage(lang));
    route('GET', pre + '/uses', (req, res) => { res.writeHead(301, { Location: abs(config.publicBaseUrl, langPath(lang, '/uses/')), 'Cache-Control': 'public, max-age=300' }); res.end(); });
    route('GET', pre + '/search-index.json', searchIndexPage(lang));
    route('GET', pre + '/feed.xml', feedPage(lang));
    route('GET', pre + '/p/:slug/feed.xml', feedPage(lang));
    for (const page of ['labs', 'devlog']) {
      route('GET', pre + '/' + page + '/', (req, res) => {
        sendCachedPublicHtml(req, res, `${page}:${lang}`, () => renderDiscovery({ page, items: publishedItems().map(x => x.pub), author: author(), base: config.publicBaseUrl, profile: config.siteProfile, lang }));
      });
      route('GET', pre + '/' + page, (req, res) => { res.writeHead(301, { Location: abs(config.publicBaseUrl, langPath(lang, '/' + page + '/')), 'Cache-Control': 'public, max-age=300' }); res.end(); });
    }
    route('GET', pre + '/try/', (req, res) => {
      sendCachedPublicHtml(req, res, `try:${lang}`, () => {
        const all = publishedItems();
        const downloadsMap = Object.fromEntries(all.map(x => [x.pub.slug, x.downloads]));
        return renderTryMe({ items: all.map(x => x.pub), downloadsMap, author: author(), base: config.publicBaseUrl, profile: config.siteProfile, lang });
      });
    });
    route('GET', pre + '/try', (req, res, ctx) => {
      const qs = ctx.query.toString();
      res.writeHead(301, { Location: abs(config.publicBaseUrl, langPath(lang, '/try/')) + (qs ? '?' + qs : ''), 'Cache-Control': 'public, max-age=300' });
      res.end();
    });
    route('GET', pre + '/c/:cat', categoryPage(lang));
    route('GET', pre + '/c/:cat/', categoryPage(lang));
    route('GET', pre + '/p/:slug/', productPage(lang));
    // Pha 3: dạng thiếu / cuối => 301 sang dạng chuẩn (giữ query, vd. ?utm_*), giống GitHub Pages.
    route('GET', pre + '/p/:slug', (req, res, ctx) => {
      const qs = ctx.query.toString();
      res.writeHead(301, { Location: abs(config.publicBaseUrl, langPath(lang, pPath(ctx.params.slug))) + (qs ? '?' + qs : ''), 'Cache-Control': 'public, max-age=300' });
      res.end();
    });
  }
  route('GET', '/sitemap.xml', (req, res) => {
    sendCachedText(req, res, 'sitemap', { 'Content-Type': 'application/xml; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' }, () => sitemapXml(publishedItems()));
  });
  route('GET', '/robots.txt', (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(robotsTxt());
  });

  // ==================== ROUTER ====================
  // ==================== WEBHOOK GITHUB (Pha 2) ====================
  // Công khai (GitHub gọi, không có phiên chủ) nên mọi thứ dựa vào chữ ký:
  // 1. Thiếu GITHUB_WEBHOOK_SECRET => 503 (không bao giờ nhận webhook không ký). 2. X-Hub-Signature-256 = HMAC-SHA256
  // trên BYTE THÔ, so bằng timingSafeEqual. 3. X-GitHub-Delivery chưa thấy trong cửa sổ chống replay (sau khi ký đúng mới
  // ghi, để kẻ lạ không "chiếm" trước mã delivery). 4. Chỉ đồng bộ repo chủ đã nhập + đang kết nối. Payload là dữ liệu
  // không tin cậy: chỉ đọc repository.id, không thực thi/không lưu nội dung.
  const WEBHOOK_EVENTS = new Set(['push', 'issues', 'issue_comment', 'pull_request', 'check_run', 'check_suite', 'workflow_run', 'release', 'dependabot_alert', 'repository', 'create', 'delete', 'label']);
  const allowWebhook = createRateLimiter({ max: 300 });
  async function githubWebhook(req, res) {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { error: 'Chỉ nhận POST' }); }
    if (!allowWebhook(clientIp(req) + '|gh-webhook')) throw new HttpError(429, 'Webhook quá nhiều, đợi 1 phút');
    const secret = config.githubWebhookSecret;
    if (!secret) throw new HttpError(503, 'Webhook GitHub chưa cấu hình (thiếu GITHUB_WEBHOOK_SECRET)');
    const raw = await readBodyBuf(req, 2 * 1024 * 1024);
    const given = Buffer.from(String(req.headers['x-hub-signature-256'] || ''));
    const expected = Buffer.from('sha256=' + createHmac('sha256', secret).update(raw).digest('hex'));
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'Chữ ký webhook không hợp lệ');
    const delivery = String(req.headers['x-github-delivery'] || '');
    if (!/^[A-Za-z0-9-]{8,100}$/.test(delivery)) throw new HttpError(400, 'Thiếu hoặc sai X-GitHub-Delivery');
    const event = String(req.headers['x-github-event'] || '').slice(0, 50);
    let payload;
    try {
      const text = raw.toString('utf8');
      // GitHub gửi JSON hoặc form (content_type=form: payload=<json>) — cả hai đều đã được ký ở trên.
      payload = /application\/x-www-form-urlencoded/i.test(String(req.headers['content-type'] || '')) ? JSON.parse(new URLSearchParams(text).get('payload') || '') : JSON.parse(text);
    } catch { throw new HttpError(400, 'Payload webhook không phải JSON hợp lệ'); }
    const now = Date.now();
    db.prepare('DELETE FROM webhook_delivery WHERE received_at < ?').run(new Date(now - config.webhookReplayDays * 86_400_000).toISOString());
    const owner = siteOwner();
    const fresh = db.prepare('INSERT OR IGNORE INTO webhook_delivery(delivery_id, owner_id, event, received_at, result) VALUES (?,?,?,?,?)')
      .run(delivery, owner, event, new Date(now).toISOString(), 'received');
    if (!fresh.changes) return json(res, 200, { duplicate: true, note: 'Delivery đã nhận trong cửa sổ chống replay — bỏ qua' });
    const note = (result, repoId = null) => { db.prepare('UPDATE webhook_delivery SET result = ?, repo_id = ? WHERE delivery_id = ?').run(result, repoId, delivery); logEvent('webhook', { delivery, event, result, repo: repoId }); };
    if (event === 'ping') { note('pong'); return json(res, 200, { ok: true, pong: true }); }
    if (!WEBHOOK_EVENTS.has(event)) { note('ignored: sự kiện ' + event); return json(res, 200, { ignored: true, reason: 'Sự kiện không dùng: ' + event }); }
    const ghId = Number(payload?.repository?.id);
    const repo = Number.isSafeInteger(ghId) && ghId > 0
      ? db.prepare('SELECT * FROM repository WHERE owner_id = ? AND provider_repo_id = ?').get(owner, 'gh:' + ghId) : null;
    if (!repo || repo.disconnected) { note('ignored: repo chưa chọn'); return json(res, 200, { ignored: true, reason: 'Repo chưa được chọn kết nối' }); }
    const out = engine.startSync(owner, repo.id, { requestId: 'gh:' + delivery, actor: 'webhook' });
    note(out.duplicate ? 'merged: ' + out.jobId : 'queued: ' + out.jobId, repo.id);
    json(res, out.duplicate ? 200 : 202, out);
  }

  const handle = function handle(req, res) {
    res._req = req;
    let url;
    try { url = new URL(req.url, 'http://localhost'); }
    catch { return json(res, 400, { error: 'URL không hợp lệ' }); }
    const path = url.pathname;
    (async () => {
      try {
        // CORS (chỉ khi admin ở origin khác, khai báo bằng API_BASE_URL): đúng ADMIN_ORIGIN, có credentials.
        if (path.startsWith('/api/admin') && crossOriginAdmin && req.headers.origin === config.adminOrigin) {
          res.setHeader('Access-Control-Allow-Origin', config.adminOrigin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
          res.setHeader('Vary', 'Origin');
          if (req.method === 'OPTIONS') {
            res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE',
              'Access-Control-Allow-Headers': 'Content-Type, Authorization, If-Match, Idempotency-Key', 'Access-Control-Max-Age': '600' });
            return res.end();
          }
        }
        if (path === '/api/webhooks/github') {
          try { return await githubWebhook(req, res); }
          catch (e) { logEvent('webhook', { result: 'rejected', status: e.status || 500, error: e.message }, 'warn'); throw e; }
        }
        // Xác thực trước khi đọc body: khách lạ không đẩy được 1 MB vào route quản trị.
        let principal = null, owner = null, session = null;
        if (path.startsWith('/api/admin') && path !== '/api/admin/auth/login' && path !== '/api/admin/auth/config') {
          ({ owner, principal, session } = principalOf(req));
          const hit = SENSITIVE.find(([m, re]) => m === req.method && re.test(path));
          if (hit && !hit[3](clientIp(req) + '|' + hit[2])) throw new HttpError(429, 'Thao tác quá nhiều lần, đợi 1 phút');
        } else if (path === '/api/admin/auth/login') {
          if (!allowLogin(clientIp(req))) throw new HttpError(429, 'Thử đăng nhập quá nhiều, đợi 1 phút');
          // Login CSRF: trình duyệt luôn gửi Origin khi POST — khác nguồn thì từ chối (CLI/test không gửi Origin).
          if (req.headers.origin && !sameOriginRequest(req)) throw new HttpError(403, 'Đăng nhập từ nguồn khác bị chặn');
        }
        let rawBody = '';
        if (['POST', 'PATCH', 'PUT'].includes(req.method)) rawBody = await readBody(req, bodyLimit(path));
        // HEAD = GET không body (RFC 9110); Node tự bỏ body. Uptime monitor/link checker hay dùng HEAD.
        const method = req.method === 'HEAD' ? 'GET' : req.method;
        for (const r of routes) {
          if (r.method !== method) continue;
          const m = path.match(r.re);
          if (!m) continue;
          const params = {};
          m.slice(1).forEach((v, i) => params[r.names[i]] = v);
          let body;
          if (['POST', 'PATCH', 'PUT'].includes(req.method) && rawBody) {
            try { body = JSON.parse(rawBody); } catch { throw new HttpError(400, 'Body không phải JSON hợp lệ'); }
          }
          const ctx = { params, query: url.searchParams, principal, owner, session, rawBody, rawBodyKey: req.headers['idempotency-key'], headers: req.headers };
          await r.fn(req, res, ctx, body);
          return;
        }
        if (path.startsWith('/api/admin') && !path.startsWith('/api/admin/auth/login')) { json(res, 404, { error: 'Không tìm thấy route' }); return; }
        // UI quản trị (SPA tĩnh, 0 dependency) — chạy trong browser của chủ sở hữu.
        // Trang công khai: CSS/JS tăng cường. Trang chủ "/" là danh mục công khai (route ở trên).
        const STATIC = {
          '/admin': [ADMIN_DIR, 'index.html'], '/admin/': [ADMIN_DIR, 'index.html'],
          '/app.js': [ADMIN_DIR, 'app.js'], '/app.css': [ADMIN_DIR, 'app.css'], '/admin-theme.js': [ADMIN_DIR, 'theme.js'], ...ADMIN_MODULES,
          ...PUBLIC_ROUTES
        };
        if (method === 'GET' && STATIC[path]) {
          const [dir, file] = STATIC[path];
          const full = join(dir, file);
          const f = staticFile(full);
          if (f) {
            const ctype = file.endsWith('.html') ? 'text/html; charset=utf-8'
              : file.endsWith('.js') ? 'text/javascript; charset=utf-8'
              : 'text/css; charset=utf-8';
            // Bật Google (M8): chỉ mở đúng các URL GIS theo tài liệu Google; COOP cho phép popup đăng nhập (khi FedCM tắt).
            const gis = config.googleClientId && file === 'index.html' && dir === ADMIN_DIR;
            // Pha 5: Studio xem trước ảnh thư viện — chỉ host media đã duyệt (cùng danh sách với trang public).
            const adminImgHosts = (config.allowedMediaHosts || []).map(x => ' https://' + x).join('');
            const csp = file === 'index.html'
              ? (gis
                ? "default-src 'none'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' https://accounts.google.com/gsi/style; img-src 'self' data:" + adminImgHosts + "; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'"
                : "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:" + adminImgHosts + "; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
              : "default-src 'none'";
            // Admin (kể cả module apps/admin/js): luôn hỏi lại (no-cache + ETag) để bản sửa có hiệu lực ngay; public: cache 5 phút.
            // ?v= khớp hash hiện tại => nội dung bất biến theo URL, cache dài; khác/không có => 5 phút như cũ.
            const pinned = dir === PUBLIC_DIR && url.searchParams.get('v') === f.hash8;
            const compressible = f.body.length >= 512;
            const useGz = compressible && acceptsGzip(req);
            const payload = useGz ? staticGzip(f).gz : f.body;
            const etag = useGz ? f.etagGz : f.etag;
            const baseHead = {
              'Cache-Control': dir.startsWith(ADMIN_DIR) ? 'no-cache' : pinned ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
              ETag: etag, 'Content-Security-Policy': csp,
              'Referrer-Policy': dir.startsWith(ADMIN_DIR) && !gis ? 'no-referrer' : 'strict-origin-when-cross-origin', ...SEC,
              ...(compressible ? { Vary: 'Accept-Encoding' } : {}),
              ...(useGz ? { 'Content-Encoding': 'gzip' } : {}),
              ...(gis ? { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' } : {})
            };
            if (etagMatches(req.headers['if-none-match'], etag)) { res.writeHead(304, baseHead); return res.end(); }
            res.writeHead(200, { 'Content-Type': ctype, 'Content-Length': payload.length, ...baseHead });
            res.end(payload);
            return;
          }
        }
        publicHtml(res, 404, render404(config.publicBaseUrl));
      } catch (e) {
        if (res.headersSent) { res.destroy(); return; }
        if (e instanceof HttpError) json(res, e.status, { error: e.message });
        else if (e?.expose && Number.isInteger(e.status) && e.status >= 400 && e.status < 600) json(res, e.status, { error: e.message });
        else { logEvent('integration_error', { where: 'http', method: req.method, path, error: e, stack: String(e?.stack || '').split('\n').slice(0, 6).join('\n') }); json(res, 500, { error: 'Lỗi nội bộ' }); }
      }
    })();
  };
  handle.closeStore = () => { engine.stop(); try { db.close(); } catch { /* đã đóng */ } };
  handle.engine = engine;
  handle.buildStaticSite = buildStaticSite; // dùng cho pipeline artifact (apps/ops) — chỉ dữ liệu đã duyệt
  // Pha 3: npm run ops -- check-links — kiểm mọi link công khai (demo, tải, mã nguồn, video) của sản phẩm ĐANG published,
  // ghi link_state như nút "Kiểm link" (link hỏng bị ẩn, link đã thu hồi giữ nguyên). Trả [{slug, links}].
  handle.checkPublishedLinks = async (o = siteOwner()) => {
    const out = [];
    for (const d of db.prepare('SELECT * FROM product_draft WHERE owner_id = ? ORDER BY id').all(o)) {
      const rev = db.prepare("SELECT * FROM public_revision WHERE owner_id = ? AND draft_id = ? AND state = 'published'").get(o, d.id);
      let content;
      try { content = rev && revContent(rev, d, hosts()); } catch { continue; }
      if (!content) continue;
      let pub;
      try { pub = toPublic(content, hosts()); } catch { continue; }
      out.push({ slug: pub.slug, links: await checkLinks(o, d.id, pub) });
    }
    return out;
  };
  handle.linkCheckerInfo = { name: links.name, verified: links.verified };
  handle.dbPath = DB_PATH;
  return handle;
}

// ---------- helpers ----------
function assertOwner(db, table, id, ownerId) {
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!row) throw new HttpError(404, 'Không tìm thấy');
  if (row.owner_id !== ownerId) throw new HttpError(403, 'Không có quyền với bản ghi này');
  return row;
}
function validWeight(w) { return Number.isInteger(w) && w >= 1 && w <= 13; }
function addDependency(db, o, projectId, fromId, toId, actor) {
  if (fromId === toId) throw new HttpError(422, 'Việc không thể phụ thuộc chính nó');
  if (!db.prepare('SELECT 1 x FROM work_item WHERE id = ? AND owner_id = ? AND project_id = ?').get(toId, o, projectId))
    throw new HttpError(422, 'Việc phụ thuộc không tồn tại trong dự án: ' + toId);
  const edges = db.prepare('SELECT from_id a, to_id b FROM dependency WHERE owner_id = ? AND project_id = ?').all(o, projectId).map(r => [r.a, r.b]);
  const cycle = findCycle(edges, fromId, toId);
  if (cycle) throw new HttpError(409, 'Phụ thuộc tạo vòng: ' + cycle);
  db.prepare('INSERT OR IGNORE INTO dependency(owner_id,project_id,from_id,to_id) VALUES (?,?,?,?)').run(o, projectId, fromId, toId);
  audit(db, o, actor, 'dependency.add', `${fromId}->${toId}`);
}
function scanReport(raw) {
  // không thực thi nội dung report; chặn chuỗi bí mật/mồi (Q07, Q11)
  return scanSecrets(raw).filter(s => s !== 'secret_field');
}
function toPublic(content, hs) {
  // Q12: nội dung không hợp lệ (URL cấm, video lỗi…) => 422 cho chủ sở hữu, không phải 500.
  try { return projectPublic([{ ...content, sample: false, state: 'published', approved: true }], hs)[0]; }
  catch (e) { throw e instanceof HttpError ? e : new HttpError(422, 'Nội dung chưa hợp lệ để công bố: ' + e.message); }
}
// Nội dung công khai của một revision: snapshot lúc duyệt (migration v4).
// Revision cũ chưa có snapshot: chỉ dùng draft khi hash còn khớp bản đã duyệt, ngược lại trả null.
function revContent(rev, draft, hs) {
  if (rev.content) return { ...JSON.parse(rev.content), sample: false };
  const content = { ...JSON.parse(draft.content), sample: false };
  return sha256(JSON.stringify(toPublic(content, hs))) === rev.content_hash ? content : null;
}
function repoIdOf(providerRepoId) {
  return 'r-' + String(providerRepoId).replace(/^gh:/, '').replace(/[^A-Za-z0-9_-]+/g, '-').slice(-40);
}
function sha256(s) { return createHash('sha256').update(s).digest('hex').slice(0, 16); }
function projectStatus(items, bugs) {
  const critical = bugs.filter(b => b.severity === 'P0' || b.severity === 'P1');
  if (critical.length) return { label: 'Bị chặn', reason: `Còn ${critical.length} lỗi P0/P1 đã biết` };
  if (items.some(i => i.state === 'blocked')) return { label: 'Thiếu dữ liệu', reason: 'Có việc bị chặn' };
  if (items.some(i => i.state === 'review')) return { label: 'Cảnh báo', reason: 'Đang chờ nghiệm thu' };
  return { label: 'Ổn', reason: 'Kiểm tra bắt buộc đạt' };
}
// ---------- server entry ----------
export async function start({ env, adapter, seed, dbFile, linkChecker, mediaResolver } = {}) {
  const config = loadConfig(env || process.env);
  // prod: không seed dữ liệu demo, không mock (Pha 1); local/test giữ như cũ.
  const prod = config.mode === 'prod';
  const handle = createApp(config, {
    dbFile,
    seed: prod ? false : (seed ?? !dbFile),
    adapter: adapter ?? (prod ? undefined : createMockGitHubAdapter()),
    linkChecker, mediaResolver
  });
  // Khóa DB (M7.1): restore từ chối chạy khi server còn mở file DB này.
  const lock = handle.dbPath === ':memory:' ? null : dbLockPath(handle.dbPath);
  if (lock) writeFileSync(lock, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
  const releaseLock = () => { if (lock) { try { const l = JSON.parse(readFileSync(lock, 'utf8')); if (l.pid === process.pid) rmSync(lock, { force: true }); } catch { /* đã xóa */ } } };
  const server = createServer(handle);
  // Chống client treo kết nối (slowloris): header phải xong trong 15 s, cả request trong 30 s.
  server.headersTimeout = 15_000; server.requestTimeout = 30_000;
  await new Promise(res => server.listen(config.port, config.bind, res));
  console.log(`DevOrbit · mode=${config.mode}${config.demo ? ' · DEMO' : ''} · http://${config.bind}:${config.port}`);
  return { server, config, close: () => new Promise(r => { server.closeAllConnections?.(); server.close(() => { handle.closeStore(); releaseLock(); r(); }); }) };
}
