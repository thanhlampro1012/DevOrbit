// DevOrbit · packages/domain · cấu hình theo môi trường
// local: chạy 1 lệnh, loopback, demo. test: fixture + rules. prod: thiếu cấu hình => từ chối khởi động.
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const DEFAULT_DB = () => fileURLToPath(new URL('../../.local/devorbit.db', import.meta.url));
const DEFAULT_PROFILE = () => fileURLToPath(new URL('../../site-profile.json', import.meta.url));
const DEFAULT_VARIANTS = () => fileURLToPath(new URL('../../media/variants.json', import.meta.url));

// Bản WebP nhiều cỡ (do scripts/media_variants.py tạo). Chỉ ảnh có trong manifest mới được thêm srcset;
// thiếu file => null (trang dùng thẳng ảnh gốc). Bề rộng phải là số nguyên dương tăng dần.
export function loadMediaVariants(file) {
  if (!file || !existsSync(file)) return null;
  const m = JSON.parse(readFileSync(file, 'utf8'));
  if (typeof m.base !== 'string' || !/^https:\/\/[^\s"'<>]+\/$/.test(m.base)) throw new Error('media/variants.json: base phải là URL https kết thúc bằng /');
  const images = new Map();
  images.heights = new Map();
  for (const [rel, ws] of Object.entries(m.images || {})) {
    if (!/^[a-z0-9/_-]+\.jpg$/.test(rel) || !Array.isArray(ws) || !ws.length || ws.some((w, i) => !Number.isInteger(w) || w <= 0 || (i && w <= ws[i - 1])))
      throw new Error('media/variants.json: mục không hợp lệ ' + rel.slice(0, 60));
    images.set(m.base + rel, ws);
    const height = m.heights?.[rel];
    if (Number.isInteger(height) && height > 0) images.heights.set(m.base + rel, height);
  }
  images.base = m.base; // gốc URL media (Pha 3: ảnh dưới gốc này được đóng gói vào artifact)
  return images;
}

// Hồ sơ công khai của tác giả (câu giới thiệu + kênh liên hệ chủ dự án tự cung cấp). Không phải bí mật.
// SITE_PROFILE = đường dẫn file; local/prod mặc định đọc site-profile.json ở gốc repo nếu có; test chỉ đọc khi chỉ định.
// Sai định dạng => từ chối khởi động (không âm thầm đăng nội dung lạ).
export function validateSiteProfile(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('site-profile: phải là đối tượng JSON');
  const text = (v, max, what) => {
    if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error(`site-profile: ${what} trống hoặc dài quá ${max} ký tự`);
    return v.trim();
  };
  const tagline = raw.tagline ? text(raw.tagline, 160, 'tagline') : '';
  const contacts = (Array.isArray(raw.contacts) ? raw.contacts : []).slice(0, 5).map(c => {
    const url = text(c?.url, 200, 'url');
    if (!/^(https:\/\/[^\s"'<>]+|mailto:[^\s"'<>@]+@[^\s"'<>@]+)$/.test(url)) throw new Error('site-profile: liên hệ chỉ nhận https:// hoặc mailto:');
    return { label: text(c.label, 20, 'label'), url };
  });
  // about: đoạn giới thiệu, chuỗi cách nhau bởi dòng trống hoặc mảng đoạn; tối đa 3 đoạn, mỗi đoạn ≤ 400 ký tự.
  const paras = (v, what) => {
    const src = Array.isArray(v) ? v.map(s => String(s ?? '').trim()).filter(Boolean).join('\n\n') : v;
    const out = src ? text(src, 1200, what).split(/\n\s*\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
    if (out.length > 3 || out.some(s => s.length > 400)) throw new Error(`site-profile: ${what} tối đa 3 đoạn, mỗi đoạn ≤ 400 ký tự`);
    return out;
  };
  const about = paras(raw.about, 'about');
  // uses: danh sách công cụ/môi trường (tùy chọn), tối đa 6 nhóm, mỗi nhóm ≤ 10 mục.
  const parseUses = (arr, what) => {
    if (!Array.isArray(arr) || !arr.length) return null;
    if (arr.length > 6) throw new Error(`site-profile: ${what} tối đa 6 nhóm`);
    return arr.map((g, gi) => {
      if (!g || typeof g !== 'object') throw new Error(`site-profile: ${what}[${gi}] không hợp lệ`);
      const items = Array.isArray(g.items) ? g.items : [];
      if (!items.length || items.length > 10) throw new Error(`site-profile: ${what}[${gi}].items cần 1–10 mục`);
      return {
        group: text(g.group, 40, `${what}[${gi}].group`),
        items: items.map((it, ii) => ({
          name: text(it?.name, 60, `${what}[${gi}].items[${ii}].name`),
          ...(it?.note ? { note: text(it.note, 160, `${what}[${gi}].items[${ii}].note`) } : {})
        }))
      };
    });
  };
  const uses = parseUses(raw.uses, 'uses');
  // en: bản tiếng Anh cho trang /en/ (chủ dự án duyệt trong tệp này); thiếu => trang /en/ dùng chữ gốc.
  const enUses = raw.en && typeof raw.en === 'object' ? parseUses(raw.en.uses, 'en.uses') : null;
  const enTagline = raw.en && typeof raw.en === 'object' && raw.en.tagline ? text(raw.en.tagline, 160, 'en.tagline') : '';
  const enAbout = raw.en && typeof raw.en === 'object' ? paras(raw.en.about, 'en.about') : [];
  const en = raw.en && typeof raw.en === 'object' && (enTagline || enAbout.length || enUses)
    ? { tagline: enTagline, about: enAbout, ...(enUses ? { uses: enUses } : {}) } : null;
  // goatcounter: mã site GoatCounter (đếm lượt xem ẩn danh, không cookie); trống => không đếm. Thành tên miền <mã>.goatcounter.com nên chỉ nhận ký tự an toàn.
  const goatcounter = raw.goatcounter ? String(raw.goatcounter).trim().toLowerCase() : '';
  if (goatcounter && !/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/.test(goatcounter)) throw new Error('site-profile: goatcounter chỉ gồm chữ thường, số, gạch ngang');
  return { tagline, contacts, about, goatcounter, ...(uses ? { uses } : {}), ...(en ? { en } : {}) };
}

export function serializeSiteProfile(p) {
  const out = {};
  if (p.tagline) out.tagline = p.tagline;
  if (p.about?.length) out.about = p.about.join('\n\n');
  if (p.contacts?.length) out.contacts = p.contacts;
  if (p.goatcounter) out.goatcounter = p.goatcounter;
  if (p.uses?.length) out.uses = p.uses;
  if (p.en) {
    const en = {};
    if (p.en.tagline) en.tagline = p.en.tagline;
    if (p.en.about?.length) en.about = p.en.about.join('\n\n');
    if (p.en.uses?.length) en.uses = p.en.uses;
    if (Object.keys(en).length) out.en = en;
  }
  return out;
}

export function loadSiteProfile(file) {
  if (!file || !existsSync(file)) return { tagline: '', contacts: [], about: [], goatcounter: '' };
  return validateSiteProfile(JSON.parse(readFileSync(file, 'utf8')));
}

export function loadConfig(env = process.env) {
  const mode = env.APP_MODE || 'local';
  const port = Number(env.PORT || 4173);
  const bind = env.BIND_HOST || '127.0.0.1';
  const errors = [];
  const fail = () => {
    const e = new Error(`${mode} từ chối khởi động: ` + errors.join('; '));
    e.configErrors = errors;
    throw e;
  };

  if (mode === 'local') {
    // Chế độ demo có đăng nhập mock => tuyệt đối không mở ra ngoài máy.
    if (bind !== '127.0.0.1' && bind !== 'localhost') errors.push('APP_MODE=local chỉ bind loopback (127.0.0.1)');
    if (errors.length) fail();
    const normOrigin = o => { try { return new URL(o).origin; } catch { return String(o || '').replace(/\/+$/, ''); } };
    return {
      mode, port, bind, demo: true,
      publicBaseUrl: env.PUBLIC_BASE_URL || `http://127.0.0.1:${port}`,
      adminOrigin: normOrigin(env.ADMIN_ORIGIN || `http://127.0.0.1:${port}`),
      dbFile: env.DB_FILE || DEFAULT_DB(),
      ...optional(env),
      demoLabel: 'Bản mẫu cục bộ · Dữ liệu giả lập · Chưa kết nối GitHub'
    };
  }
  if (mode === 'test') {
    return { mode, port, bind, demo: true, dbFile: ':memory:', publicBaseUrl: env.PUBLIC_BASE_URL || 'http://127.0.0.1:4173', adminOrigin: 'http://127.0.0.1:4173', ...optional(env) };
  }
  if (mode === 'prod') {
    const required = ['OWNER_UID', 'PUBLIC_BASE_URL', 'ADMIN_ORIGIN', 'GOOGLE_CLIENT_ID'];
    for (const k of required) if (!env[k]) errors.push(`Thiếu ${k} cho APP_MODE=prod`);
    if (env.DEMO === 'true') errors.push('prod không chạy chế độ giả lập');
    const originOk = (o) => o.startsWith('https://');
    if (env.ADMIN_ORIGIN && !originOk(env.ADMIN_ORIGIN)) errors.push('ADMIN_ORIGIN phải HTTPS trong prod');
    if (env.PUBLIC_BASE_URL && !originOk(env.PUBLIC_BASE_URL)) errors.push('PUBLIC_BASE_URL phải HTTPS trong prod');
    if (env.ANALYTICS_ENDPOINT && !originOk(env.ANALYTICS_ENDPOINT)) errors.push('ANALYTICS_ENDPOINT phải HTTPS trong prod');
    if (env.API_BASE_URL && !originOk(env.API_BASE_URL)) errors.push('API_BASE_URL phải HTTPS trong prod');
    // Pha 1: prod KHÔNG BAO GIỜ âm thầm dùng GitHub mock. Thiếu credential => từ chối, trừ khi chủ dự án tắt rõ ràng.
    const hasGitHub = !!(env.GITHUB_TOKEN || (env.GITHUB_APP_ID && env.GITHUB_INSTALLATION_ID && env.GITHUB_APP_PRIVATE_KEY_PATH));
    const githubDisabled = env.GITHUB_DISABLED === 'true';
    if (!hasGitHub && !githubDisabled) errors.push('Thiếu GITHUB_TOKEN hoặc GitHub App (GITHUB_APP_ID + GITHUB_INSTALLATION_ID + GITHUB_APP_PRIVATE_KEY_PATH); đặt GITHUB_DISABLED=true nếu cố ý chạy không có GitHub');
    if (errors.length) fail();
    return {
      mode, port, bind: env.BIND_HOST || '0.0.0.0', demo: false,
      publicBaseUrl: env.PUBLIC_BASE_URL, adminOrigin: new URL(env.ADMIN_ORIGIN).origin,
      dbFile: env.DB_FILE || DEFAULT_DB(),
      ownerUid: env.OWNER_UID,
      githubDisabled,
      ...optional(env)
    };
  }
  throw new Error('APP_MODE chưa hợp lệ: ' + mode);
}

// Pha 3: media. MEDIA_BASE = gốc URL ảnh/video trên repo (mặc định lấy từ media/variants.json); MEDIA_DIR = thư mục chứa
// đúng các tệp đó trên máy build (mặc định thư mục của variants.json). Bản tĩnh đóng gói ảnh dưới MEDIA_BASE từ MEDIA_DIR.
function mediaOptions(env) {
  const file = env.MEDIA_VARIANTS || (env.APP_MODE === 'test' ? '' : DEFAULT_VARIANTS());
  const mediaVariants = loadMediaVariants(file);
  const mediaBase = (env.MEDIA_BASE || mediaVariants?.base || '').trim();
  if (mediaBase && !/^https:\/\/[^\s"'<>]+\/$/.test(mediaBase)) throw new Error('MEDIA_BASE phải là URL https kết thúc bằng /');
  return { mediaVariants, mediaBase, mediaDir: env.MEDIA_DIR || (file && existsSync(file) ? dirname(file) : '') };
}

// Tùy chọn chung mọi chế độ.
// - Host được duyệt cho media/bản tải (rỗng => mọi URL ngoài bị từ chối, trang chỉ hiện giới thiệu).
// - Đo lường mặc định TẮT; ANALYTICS_ENDPOINT dùng khi site tĩnh nằm ở miền khác máy chủ đếm.
function optional(env) {
  const list = v => (v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return {
    allowedMediaHosts: list(env.ALLOWED_MEDIA_HOSTS),
    allowedDownloadHosts: list(env.ALLOWED_DOWNLOAD_HOSTS),
    analyticsEnabled: env.ANALYTICS_ENABLED === 'true',
    analyticsEndpoint: env.ANALYTICS_ENDPOINT || '',
    syncRetryBaseMs: Math.max(0, Number(env.SYNC_RETRY_BASE_MS ?? 1000) || 0), // backoff gốc khi đồng bộ gặp 429/5xx/timeout
    // Trần sự kiện / phút cho mỗi (slug, loại) — chống bơm số liệu, không cần IP.
    analyticsRatePerMin: Math.max(1, Number(env.ANALYTICS_RATE_PER_MIN) || 300),
    siteAuthor: env.SITE_AUTHOR || '',
    siteProfilePath: env.SITE_PROFILE || (env.APP_MODE === 'test' ? '' : DEFAULT_PROFILE()),
    siteProfile: loadSiteProfile(env.SITE_PROFILE || (env.APP_MODE === 'test' ? '' : DEFAULT_PROFILE())),
    ...mediaOptions(env),
    // Đăng nhập Google (M8): Client ID web từ Google Cloud Console. Chủ sở hữu khớp theo OWNER_UID (sub Google);
    // ở local được dùng OWNER_EMAIL (email đã xác minh) khi chưa biết sub. Không có => chỉ token mock (local).
    googleClientId: (env.GOOGLE_CLIENT_ID || '').trim(),
    ownerSub: env.OWNER_UID || '', // chỉ để khớp tài khoản Google; chủ dữ liệu ở prod vẫn là config.ownerUid
    ownerEmail: (env.OWNER_EMAIL || '').trim().toLowerCase(),
    // Chỉ cho test: thay endpoint tokeninfo bằng máy giả lập. prod luôn dùng Google.
    googleTokenInfoUrl: env.APP_MODE === 'prod' ? '' : (env.GOOGLE_TOKENINFO_URL || ''),
    // Chỉ cho test: JWKS giả (khóa tự sinh). prod luôn dùng khóa công khai của Google.
    googleJwksUrl: env.APP_MODE === 'prod' ? 'https://www.googleapis.com/oauth2/v3/certs' : (env.GOOGLE_JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs'),
    // Pha 1: thời hạn phiên (giờ), mặc định 7 ngày, trong khoảng 1 giờ – 30 ngày.
    sessionTtlHours: Math.min(720, Math.max(1, Math.round(Number(env.SESSION_TTL_HOURS) || 168))),
    // Sau reverse proxy HTTPS (Nginx/Caddy/Cloudflare Tunnel): đọc IP khách từ X-Forwarded-For. Mặc định tắt (tin socket).
    trustProxy: env.TRUST_PROXY === 'true',
    // Admin ở origin khác API (vd. admin.x.com gọi api.x.com): khai báo rõ; CORS chỉ mở cho đúng ADMIN_ORIGIN.
    apiBaseUrl: (env.API_BASE_URL || '').replace(/\/+$/, ''),
    // Pha 2: BÍ MẬT ký webhook GitHub (HMAC-SHA256). Trống => POST /api/webhooks/github trả 503 (mọi chế độ).
    githubWebhookSecret: env.GITHUB_WEBHOOK_SECRET || '',
    // Cửa sổ chống trùng/replay theo X-GitHub-Delivery (ngày), 1..30, mặc định 7.
    webhookReplayDays: Math.min(30, Math.max(1, Math.round(Number(env.WEBHOOK_REPLAY_DAYS) || 7))),
    // Pha 3: kiểm link HTTP thật cả ở local (mặc định local/test dùng checker giả lập; prod luôn kiểm thật).
    linkCheckReal: env.LINK_CHECK_REAL === 'true'
  };
}
