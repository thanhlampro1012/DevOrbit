// DevOrbit · apps/api · render trang công khai (M4.2, M5.1 một phần)
// Đầu vào CHỈ là nội dung đã qua projectPublic (đã duyệt, đã lọc trường) + bản tải đã kiểm link.
// HTML đọc được khi tắt JavaScript; /public.js chỉ tăng cường (video bấm mới tải, lightbox phím/vuốt).
import { esc as h, primaryCta } from '../../packages/domain/rules.js';

export const PLATFORM_LABEL = { web: 'Web', windows: 'Windows', game: 'Game', other: 'Khác' };
export const STATUS_LABEL = { released: 'Đã phát hành', beta: 'Thử nghiệm', 'in-development': 'Đang phát triển' };
// Loại sự kiện đo lường gắn với CTA chính (nút "Xem video" chỉ cuộn tới khối video, video_start tính khi bấm phát).
const CTA_EVENT = { demo: 'demo_click', download: 'download_click' };
const OS_LABEL = { windows: 'Windows', macos: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS' };

// URL tuyệt đối, giữ đường dẫn con (vd. https://x.github.io/DevOrbit/).
export function abs(base, path = '/') {
  const b = String(base || '').replace(/\/+$/, '');
  return b + (path.startsWith('/') ? path : '/' + path);
}

// CSP cho trang public: ảnh/video chỉ từ host được duyệt; iframe chỉ youtube-nocookie (sau khi khách bấm).
// speculation: chỉ khi trang có luật tải trước (site HTTPS) — Safari chưa biết từ khóa này và báo lỗi console.
// Đếm lượt xem ẩn danh qua GoatCounter (mã site trong site-profile.json): public.js tải một ảnh 1×1 từ <mã>.goatcounter.com/count,
// không cookie, không script ngoài => CSP chỉ cần thêm host đó vào img-src. Trống => không đếm, trang không có data-gc.
let COUNTER = '';
export function setSiteCounter(code) { COUNTER = code ? `https://${code}.goatcounter.com` : ''; }
export function publicCsp(mediaHosts = [], connectOrigins = [], { speculation = false } = {}) {
  const hs = mediaHosts.map(x => 'https://' + x).join(' ');
  return ["default-src 'none'", `script-src 'self'${speculation ? " 'inline-speculation-rules'" : ''}`, "style-src 'self'", `img-src 'self' data:${hs ? ' ' + hs : ''}${COUNTER ? ' ' + COUNTER : ''}`,
    `media-src ${hs || "'none'"}`, 'frame-src https://www.youtube-nocookie.com', "form-action 'self'",
    "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
    ...(connectOrigins.length ? ['connect-src ' + connectOrigins.join(' ')] : [])].join('; ');
}

// Tải trước trang đích khi khách sắp bấm (rê chuột / chạm) để chuyển trang không phải chờ mạng.
// Chỉ link nội bộ dưới base, không mở tab mới; chỉ tải HTML (prefetch), không chạy JS trang đích.
// Chỉ khi site chạy HTTPS (Safari từ chối prefetch trên http và báo lỗi console).
export const usesPrefetch = base => /^https:\/\//i.test(String(base || ''));
function prefetchRules(base) {
  if (!usesPrefetch(base)) return '';
  const rules = { prefetch: [{ where: { and: [{ href_matches: abs(base, '/') + '*' }, { selector_matches: 'a[href]:not([target]):not([download])' }] }, eagerness: 'moderate' }] };
  return `<script type="speculationrules">${JSON.stringify(rules).replace(/</g, '\\u003c')}</script>`;
}

// Logo trang trí (aria-hidden): lõi gradient + vệ tinh quay trên quỹ đạo nghiêng.
const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><defs><linearGradient id="og" x1="0" y1="0" x2="1" y2="1">'
  + '<stop offset="0" stop-color="#8fbcf9"/><stop offset="1" stop-color="#986ee2"/></linearGradient></defs>'
  + '<g transform="rotate(-25 16 16)"><ellipse class="ring" cx="16" cy="16" rx="14" ry="6"/></g><circle class="core" cx="16" cy="16" r="6"/>'
  + '<g transform="rotate(-25 16 16)"><g class="orbit"><circle class="moon" cx="30" cy="16" r="2.2"/></g></g></svg>';
const ORBITS = '<div class="orbits" aria-hidden="true"><span></span><span></span><span></span><b class="planet"></b></div>';
// Trang chủ: 3 quỹ đạo = 3 nhóm nền tảng (ngoài Web, giữa Windows, trong Game; "Khác" đi cùng Web), mỗi chấm là một sản phẩm đã duyệt.
// Thêm sản phẩm chỉ thêm chấm trên vòng sẵn có; mỗi vòng hiện tối đa RING_MAX chấm (thứ tự trang chủ), chú thích ghi đủ số lượng.
// Vị trí chấm theo class a0..a23 (bước 15°) vì CSP không cho style inline. Cả khối là trang trí (aria-hidden, tabindex=-1):
// danh sách sản phẩm đầy đủ, dùng được bằng bàn phím/trình đọc màn hình nằm ở lưới bên dưới.
const RINGS = [['web', 'other'], ['windows'], ['game']];
const RING_MAX = 8;
export function orbitRings(items) {
  return RINGS.map(kinds => catalogOrder(items).filter(p => kinds.includes(p.platform)));
}
function productOrbits(items, base) {
  const rings = orbitRings(items);
  const spans = rings.map((list, r) => {
    const shown = list.slice(0, RING_MAX);
    return `<span class="r${r}${shown.length ? ' on' : ''}">${shown.map((p, i) => `<i class="arm a${(Math.round(i * 24 / shown.length) + r * 5) % 24}"><a class="sat pf-${h(p.platform)}" href="${h(abs(base, '/p/' + p.slug))}" tabindex="-1"><b>${h(p.name)}</b></a></i>`).join('')}</span>`;
  }).join('');
  const label = r => RINGS[r].filter(k => rings[r].some(p => p.platform === k)).map(k => PLATFORM_LABEL[k]).join(' · ');
  const key = rings.map((list, r) => list.length ? `<li class="pf-${RINGS[r][0]}">${h(label(r))} <b>${list.length}</b></li>` : '').join('');
  return `<div class="orbits live" aria-hidden="true">${spans}<b class="planet"></b><ul class="orbit-key"><li class="cap">Mỗi chấm là một sản phẩm ·</li>${key}</ul></div>`;
}
// Favicon nhúng (data: — CSP img-src cho phép), không thêm tệp/không request /favicon.ico 404.
const FAVICON = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>`
  + `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%238fbcf9'/><stop offset='1' stop-color='%23986ee2'/></linearGradient></defs>`
  + `<ellipse cx='16' cy='16' rx='14.5' ry='5.5' fill='none' stroke='%238fbcf9' stroke-width='2.2' transform='rotate(-25 16 16)'/>`
  + `<circle cx='16' cy='16' r='8.5' fill='url(%23g)'/></svg>">`;

// Trang đặt trên <user>.github.io => hồ sơ GitHub của chính chủ (suy từ địa chỉ thật, không cấu hình thêm). Nơi khác: không có link.
function ghProfile(base) {
  const m = /^https:\/\/([a-z0-9-]+)\.github\.io(\/|$)/i.exec(String(base || ''));
  return m ? 'https://github.com/' + m[1] : '';
}
function shell({ title, desc, canonical, base, image, jsonLd, body, robots = 'index,follow', preview = false, analytics = null, tone = '', author = '' }) {
  const gh = ghProfile(base);
  const meta = [
    `<title>${h(title)}</title>`,
    `<meta name="description" content="${h(desc)}">`,
    `<link rel="canonical" href="${h(canonical)}">`,
    `<meta name="robots" content="${preview ? 'noindex,nofollow' : robots}">`,
    `<meta property="og:type" content="website"><meta property="og:title" content="${h(title)}">`,
    `<meta property="og:description" content="${h(desc)}"><meta property="og:url" content="${h(canonical)}">`,
    image ? `<meta property="og:image" content="${h(image)}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${h(title)}"><meta name="twitter:description" content="${h(desc)}">`,
    image ? `<meta name="twitter:image" content="${h(image)}">` : '',
    // JSON-LD: escape "<" để chuỗi không đóng được thẻ script.
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''
  ].filter(Boolean).join('\n');
  // blocking="render" (Chromium): trang đích chỉ vẽ khi public.js đã chạy => handler pagereveal có mặt trước khi chuyển cảnh
  // bắt đầu/bị hủy (không còn promise bị reject mà chưa ai xử lý). Trình duyệt khác bỏ qua thuộc tính, vẫn là defer.
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${meta}
${FAVICON}
<link rel="stylesheet" href="${h(abs(base, '/public.css'))}"><script src="${h(abs(base, '/public.js'))}" defer blocking="render"></script>${preview ? '' : prefetchRules(base)}</head>
<body${tone ? ` class="tone-${h(tone)}"` : ''}${analytics && !preview ? ` data-analytics="${h(analytics.endpoint)}" data-slug="${h(analytics.slug)}"` : ''}${COUNTER && !preview ? ` data-gc="${h(COUNTER + '/count')}"` : ''}><a class="skip" href="#main">Bỏ qua tới nội dung</a>
<div class="cosmos" aria-hidden="true"><i class="aurora a1"></i><i class="aurora a2"></i><i class="aurora a3"></i><i class="amb"></i></div><div class="progress" aria-hidden="true"></div>
${preview ? '<p class="preview-banner" role="status">[PREVIEW — chưa công bố] Bản xem thử, khách chưa nhìn thấy.</p>' : ''}
<header class="site"><div class="bar"><a class="brand" href="${h(abs(base, '/'))}">${LOGO}<span>DevOrbit</span><span class="brand-sub"> — nơi trưng bày sản phẩm mình tự làm</span></a>
<nav class="site-nav" aria-label="Điều hướng chính"><a href="${h(abs(base, '/'))}#danh-muc">Sản phẩm</a>${gh ? `<a href="${h(gh)}" rel="noopener noreferrer me">GitHub</a>` : ''}</nav></div></header>
<main id="main">${body}</main>
<footer class="site"><p><span>© ${new Date().getFullYear()} ${h(author || 'DevOrbit')}</span>${gh ? ` · <a href="${h(gh)}" rel="noopener noreferrer me">GitHub</a>` : ''}</p></footer></body></html>`;
}

// Dòng mã nhỏ trên thẻ: phiên bản mới nhất (nếu có) + 2 công nghệ đầu — chỉ dữ liệu đã duyệt.
function specLine(p) {
  const v = (p.changelog || []).find(c => c.version)?.version;
  const parts = [v ? 'v' + v.replace(/^v/i, '') : '', ...(p.stack || []).slice(0, 2)].filter(Boolean);
  return parts.length ? `<p class="spec" aria-label="Thông số">${parts.map(h).join(' · ')}</p>` : '';
}
function vnDate(d) { return d.split('-').reverse().join('/'); }
function clip(s, n) { return s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n) > n * 0.6 ? s.lastIndexOf(' ', n) : n).replace(/[,;:.\s]+$/, '') + '…'; }
// Nhật ký phát triển: mục thay đổi có ngày của các sản phẩm đã duyệt, mới nhất trước.
function devLog(items, base, max = 6) {
  // Mỗi sản phẩm một dòng (mục có ngày mới nhất) => nhật ký phủ nhiều sản phẩm thay vì lặp một cái.
  const rows = items.map(p => ({ p, c: (p.changelog || []).filter(c => c.date).sort((a, b) => b.date.localeCompare(a.date))[0] })).filter(r => r.c)
    .sort((a, b) => b.c.date.localeCompare(a.c.date) || a.p.name.localeCompare(b.p.name, 'vi')).slice(0, max);
  if (!rows.length) return '';
  return `<section aria-labelledby="nhat-ky"><h2 id="nhat-ky">Nhật ký phát triển</h2><ol class="log">${rows.map(({ p, c }) => `<li class="tone-${h(p.tone || 'blue')}">
    <time datetime="${h(c.date)}">${h(vnDate(c.date))}</time><p><a href="${h(abs(base, '/p/' + p.slug))}#thay-doi">${h(p.name)}</a>${c.version ? ` <code>v${h(c.version.replace(/^v/i, ''))}</code>` : ''}</p>
    <p>${h(clip(c.notes, 150))}</p></li>`).join('')}</ol></section>`;
}
// Về mình: công nghệ dò trong stack đã duyệt theo danh sách cố định (không đoán từ chuỗi lạ), đếm số sản phẩm dùng.
// Đoạn giới thiệu chỉ có khi chủ dự án tự viết trong site-profile.json (about) — không có thì khối chỉ là "Công nghệ đã dùng".
const TECH = [
  ['Web', [['TypeScript', /typescript/i], ['JavaScript', /javascript/i], ['React', /\breact\b/i], ['Next.js', /next\.js/i], ['Vite', /\bvite\b/i],
    ['Tailwind CSS', /tailwind/i], ['PWA', /\bpwa\b/i], ['IndexedDB', /indexeddb|dexie/i], ['Firebase', /firebase/i], ['Supabase', /supabase/i]]],
  ['Ứng dụng máy tính', [['Rust', /\brust\b/i], ['C# / .NET', /c#|\.net\b/i], ['WPF', /\bwpf\b/i], ['Win32', /win32/i], ['Direct2D', /direct2d/i], ['macOS AppKit', /appkit/i]]],
  ['Game', [['Godot', /godot/i], ['GDScript', /gdscript/i], ['GDShader', /gdshader/i]]]];
export function techGroups(items) {
  return TECH.map(([group, list]) => [group, list.map(([name, re]) => [name, items.filter(p => (p.stack || []).some(s => re.test(s))).length])
    .filter(([, n]) => n).sort((a, b) => b[1] - a[1])]).filter(([, l]) => l.length);
}
// Mọi đoạn dạng "Nhãn: nội dung" (vd. Học vấn, Kinh nghiệm) => ô thông tin gọn; còn lại là đoạn văn.
function bio(about) {
  if (!about.length) return '';
  const facts = about.map(t => t.match(/^([^:]{2,24}):\s+(.+)$/));
  return facts.every(Boolean)
    ? `<dl class="facts">${facts.map(m => `<div><dt>${h(m[1])}</dt><dd>${h(m[2])}</dd></div>`).join('')}</dl>`
    : `<div class="bio">${about.map(t => `<p>${h(t)}</p>`).join('')}</div>`;
}
function aboutBlock(items, profile) {
  const groups = techGroups(items), about = profile?.about || [];
  if (!groups.length && !about.length) return '';
  const tech = groups.length ? `<div class="tech">${groups.map(([g, l]) => `<div><h3>${h(g)}</h3><ul class="chips">${l.map(([name, n]) =>
    `<li>${h(name)} <span class="n">${n} dự án</span></li>`).join('')}</ul></div>`).join('')}</div>` : '';
  return `<section class="about" aria-labelledby="ve-minh"><h2 id="ve-minh">${about.length ? 'Về mình' : 'Công nghệ đã dùng'}</h2>
    ${bio(about)}${tech}</section>`;
}
// Liên hệ: chỉ link chủ dự án tự khai (https/mailto đã kiểm ở config).
function contactList(contacts) {
  if (!contacts?.length) return '';
  return `<ul class="contact" aria-label="Liên hệ">${contacts.map(c => `<li><a class="btn ghost" href="${h(c.url)}"${c.url.startsWith('mailto:') ? '' : ' rel="noopener noreferrer me"'}>${h(c.label)}</a></li>`).join('')}</ul>`;
}

// Ảnh nhẹ: ảnh có trong media/variants.json được bọc <picture> với bản WebP nhiều cỡ (srcset + sizes);
// trình duyệt không đọc WebP dùng ảnh JPG gốc trong <img>. CSS đặt picture{display:contents} nên bố cục/selector giữ nguyên.
let VARIANTS = null;
export function setMediaVariants(map) { VARIANTS = map instanceof Map ? map : null; }
function srcsetOf(url) {
  const ws = VARIANTS?.get(url);
  if (!ws) return '';
  const stem = url.slice(0, -4), full = ws[ws.length - 1];
  return ws.map(w => `${stem}${w === full ? '' : '-' + w}.webp ${w}w`).join(', ');
}
function pic(url, attrs, sizes) {
  const tag = `<img src="${h(url)}"${attrs}>`;
  const ss = srcsetOf(url);
  return ss ? `<picture><source type="image/webp" srcset="${h(ss)}" sizes="${sizes}">${tag}</picture>` : tag;
}
const SZ = { card: '(min-width:1000px) 540px, (min-width:640px) 50vw, 92vw', blur: '240px', poster: '(min-width:860px) 620px, 92vw',
  hero: '(min-width:900px) 600px, 92vw', first: '(min-width:1120px) 1088px, 94vw', thumb: '(min-width:640px) 270px, 46vw', box: '100vw', pn: '120px' };

function badge(text, cls = '') { return `<span class="badge ${cls}">${h(text)}</span>`; }
function card(p, base, extra = '', linkAttr = '', cls = '') {
  // "Stretched link": link chỉ bọc tên (trình đọc màn hình đọc gọn), lớp phủ CSS làm cả card bấm được.
  return `<li class="card tone-${h(p.tone || 'blue')}${cls}"${extra}><div class="media">${p.cover ? pic(p.cover, ' alt="" loading="lazy" width="400" height="225"', SZ.card) : '<div class="cover-text" aria-hidden="true">' + h(p.name.slice(0, 1)) + '</div>'}</div>
    <h3><a href="${h(abs(base, '/p/' + p.slug))}"${linkAttr}>${h(p.name)}</a></h3>
    <p>${h(p.summary)}</p>
    ${specLine(p)}<p>${badge(PLATFORM_LABEL[p.platform])} ${badge(STATUS_LABEL[p.status], 'st-' + p.status)}</p></li>`;
}

// Banner "Nổi bật" kiểu poster phim: nền là chính ảnh bìa phóng lớn + làm mờ (trải hết bề ngang), ảnh bìa nét đứng nguyên
// tỉ lệ 16:9 (bìa có chữ — không cắt). Vẫn là .card: dùng chung link phủ cả khối, viền focus, ảnh bìa bay khi chuyển trang.
// "Xem chi tiết" chỉ là hình dáng nút (aria-hidden) nằm dưới link phủ => bấm vào đâu cũng mở trang sản phẩm.
function poster(p, base, cls = '') {
  return `<div class="card poster tone-${h(p.tone || 'blue')}${cls}">${p.cover ? `<div class="poster-bg" aria-hidden="true">${pic(p.cover, ' alt="" loading="lazy" width="400" height="225"', SZ.blur)}</div>` : ''}
    <div class="poster-body">${p.category ? `<p class="eyebrow">${h(p.category)}</p>` : ''}
    <h3><a href="${h(abs(base, '/p/' + p.slug))}">${h(p.name)}</a></h3>
    <p class="poster-sum">${h(p.summary)}</p>
    <p>${badge(PLATFORM_LABEL[p.platform])} ${badge(STATUS_LABEL[p.status], 'st-' + p.status)}</p>
    <span class="btn primary" aria-hidden="true">Xem chi tiết</span></div>
    <div class="media">${p.cover ? pic(p.cover, ' alt="" width="1600" height="900"', SZ.poster) : '<div class="cover-text" aria-hidden="true">' + h(p.name.slice(0, 1)) + '</div>'}</div></div>`;
}
// Lưới bento (màn rộng, 6 cột): hàng 2 thẻ lớn (3+3) xen hàng 3 thẻ nhỏ (2+2+2), luôn lấp kín hàng cuối.
// Kích thước tính theo đủ danh sách; khi đang lọc (một số thẻ ẩn) lưới mang .flat => trở về cột đều.
export function bentoSizes(n) {
  if (n < 2) return n ? ['w'] : [];
  const rows = [];
  for (let left = n; left > 0;) {
    const want = rows.length % 2 ? 3 : 2;
    if (left >= want) { rows.push(want); left -= want; }
    else if (left === 2) { rows.push(2); left = 0; }
    else { rows.push(...(rows.pop() === 3 ? [2, 2] : [3])); left = 0; } // dư 1: gộp với hàng trước (3+1 = 2+2, 2+1 = 3)
  }
  return rows.flatMap(r => Array(r).fill(r === 2 ? 'l' : 's'));
}

// ---------- Trang chủ / danh mục ----------
// staticSite: bản xuất tĩnh — không có máy chủ xử lý ?q=: ô tìm để hidden, /public.js bật và lọc ngay trên trang
// (tắt JS => không có ô tìm vô tác dụng). Lọc nền tảng dùng trang /c/<nền tảng>/ dựng sẵn.
// Lưới luôn chứa mọi sản phẩm của danh mục; thẻ không khớp ?q= mang hidden. data-k = chữ đã bỏ dấu để JS lọc giống máy chủ.
// Thứ tự hiển thị chung: nổi bật trước, rồi theo order, rồi tên (trang chủ và nút "trước / tiếp theo" dùng chung).
const FEATURE_MAX = 2;
export function catalogOrder(items) {
  return [...items].sort((a, b) => (b.featured - a.featured) || (a.order - b.order) || a.name.localeCompare(b.name, 'vi'));
}
export function renderCatalog({ items, author, base, cat = '', q = '', normalize, staticSite = false, profile = null }) {
  const sorted = catalogOrder(items);
  // Ghim tối đa FEATURE_MAX sản phẩm lên khối "Nổi bật" (ngang hàng nhau, banner thứ hai đảo bên ảnh/chữ).
  const featured = sorted.filter(p => p.featured).slice(0, FEATURE_MAX);
  const nq = staticSite ? '' : normalize(q || '');
  const key = p => normalize(`${p.name} ${p.summary} ${p.category}`);
  const inCat = sorted.filter(p => !cat || p.platform === cat);
  const hit = p => !nq || key(p).includes(nq);
  const shown = inCat.filter(hit).length;
  // Trang chủ đang hiện banner => thẻ của sản phẩm nổi bật ẩn khỏi lưới bento (không lặp), vẫn ở trong lưới để tìm/lọc ra được.
  const dupOf = p => !cat && !q && featured.includes(p);
  const sizes = bentoSizes(inCat.filter(p => !dupOf(p)).length);
  let si = 0;
  const catPath = k => (k ? `/c/${k}/` : '/');
  // Chỉ hiện bộ lọc có sản phẩm (không tạo trang rỗng/liên kết chết ở bản tĩnh).
  const present = new Set(items.map(p => p.platform));
  const filters = [['', 'Tất cả'], ...Object.entries(PLATFORM_LABEL).filter(([k]) => present.has(k) || k === cat)].map(([k, label]) => {
    const href = abs(base, catPath(k)) + (q && !staticSite ? '?' + new URLSearchParams({ q }).toString() : '');
    return `<li><a href="${h(href)}"${k === cat ? ' aria-current="page"' : ''}>${h(label)}</a></li>`;
  }).join('');
  // Số liệu đếm thẳng từ danh sách đã duyệt — không số ước đoán.
  const released = items.filter(p => p.status === 'released').length;
  const stats = items.length ? `<ul class="stats" aria-label="Tổng quan"><li><b>${items.length}</b>sản phẩm</li><li><b>${present.size}</b>nền tảng</li>${released ? `<li><b>${released}</b>đã phát hành</li>` : ''}</ul>` : '';
  const body = `<section class="hero${items.length ? ' orbiting' : ''}">${items.length ? productOrbits(items, base) : ORBITS}<p class="eyebrow">Trưng bày sản phẩm mình tự làm</p><h1 class="glow-title">${h(author || 'Sản phẩm')}</h1><p class="role">${h(profile?.tagline || 'Các sản phẩm đã phát hành và đang phát triển.')}</p>${contactList(profile?.contacts)}${stats}<span class="cue" aria-hidden="true"></span></section>
  ${featured.length && !cat && !q ? `<section class="feature" aria-labelledby="noi-bat"><h2 id="noi-bat">Nổi bật</h2>${featured.map((p, i) => poster(p, base, i % 2 ? ' alt' : '')).join('')}</section>` : ''}
  <section aria-labelledby="danh-muc"><h2 id="danh-muc">Danh mục</h2>
  <nav aria-label="Lọc theo nền tảng"><ul class="filters">${filters}</ul></nav>
  <form class="search" method="get" action="${h(abs(base, catPath(cat)))}" role="search" data-live${staticSite ? ' hidden' : ''}>
    <label for="q">Tìm sản phẩm<kbd class="kbd" aria-hidden="true">/</kbd></label><input id="q" name="q" type="search" value="${h(q)}" maxlength="80" autocomplete="off" aria-keyshortcuts="/">
    <button type="submit">Tìm</button></form>
  <p class="count" role="status" data-total="${items.length}">${shown} / ${items.length} sản phẩm</p>
  ${inCat.length ? `<ul class="grid bento${shown < inCat.length ? ' flat' : ''}">${inCat.map(p => card(p, base, ` data-k="${h(key(p))}"${hit(p) ? '' : ' hidden'}`, '', dupOf(p) ? ' b-s dup' : ' b-' + sizes[si++])).join('')}</ul>` : ''}
  <p class="empty"${shown ? ' hidden' : ''}>Chưa có sản phẩm phù hợp.</p>
  </section>
  ${!cat && !q ? devLog(items, base) + aboutBlock(items, profile) : ''}`;
  const desc = items.length ? `${items.length} sản phẩm của ${author || 'tác giả'}` : 'Chưa có sản phẩm nào được công bố.';
  const title = (author || 'DevOrbit') + ' · ' + (cat ? 'Sản phẩm ' + PLATFORM_LABEL[cat] : 'Sản phẩm');
  // Ảnh khi chia sẻ link (Messenger, Zalo…): ảnh bìa thật của sản phẩm nổi bật / sản phẩm đầu tiên của danh mục.
  const ogImage = (cat ? inCat : sorted).find(p => p.cover)?.cover || '';
  return shell({ title, desc, canonical: abs(base, catPath(cat)), base, body, image: ogImage, robots: q ? 'noindex,follow' : 'index,follow', author });
}

// Trang chuyển hướng tĩnh cho slug cũ đã duyệt (hosting tĩnh không có 301).
export function renderRedirect(base, path) {
  const to = abs(base, path);
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Đã chuyển địa chỉ</title>
<link rel="canonical" href="${h(to)}"><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0; url=${h(to)}"></head>
<body><p>Trang đã chuyển tới <a href="${h(to)}">${h(to)}</a>.</p></body></html>`;
}

function fmtSize(n) { if (!n) return ''; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB'; }
function fmtDuration(s) { return s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''; }
function list(title, id, arr) {
  return arr.length ? `<section aria-labelledby="${id}"><h2 id="${id}">${h(title)}</h2><ul>${arr.map(x => `<li>${h(x)}</li>`).join('')}</ul></section>` : '';
}
// Mục phụ: gập sẵn để trang gọn; tiêu đề vẫn là h2 (trong summary) để trình đọc màn hình duyệt theo tiêu đề.
function folded(id, title, inner) {
  return `<section aria-labelledby="${id}" class="fold"><details><summary><h2 id="${id}">${h(title)}</h2></summary>${inner}</details></section>`;
}

function videoBlock(p) {
  if (!p.video) return '';
  const yt = p.video.startsWith('youtube:') ? p.video.slice(8) : null;
  const sourceUrl = yt ? `https://www.youtube.com/watch?v=${yt}` : p.video;
  const dur = fmtDuration(p.videoDuration);
  // Không iframe/video khi tải trang: chỉ poster + link. JS thay bằng trình phát sau khi khách bấm.
  return `<section id="video" aria-labelledby="video-h"><h2 id="video-h">Video demo${dur ? ` <small>(${dur})</small>` : ''}</h2>
    <a class="video-poster" data-ev="video_start" href="${h(sourceUrl)}" data-video="${h(p.video)}" data-title="${h(p.name)}" rel="noopener noreferrer">
      ${p.poster ? pic(p.poster, ` alt="Ảnh xem trước video ${h(p.name)}" loading="lazy" width="800" height="450"`, SZ.first) : ''}
      <span class="play">▶ Phát video</span></a>
    <p><a href="${h(sourceUrl)}" data-ev="video_start" rel="noopener noreferrer">Mở video ở nguồn</a></p>
    ${p.videoCaption ? `<details><summary>Nội dung video (thay thế)</summary><p>${h(p.videoCaption)}</p></details>` : ''}
  </section>`;
}

function galleryBlock(p) {
  if (!p.media.length) return '';
  const n = p.media.length;
  // Ảnh đầu lớn trải hết bề ngang, các ảnh còn lại xếp một dải đều bên dưới (c<số ảnh còn lại> => số cột, không ảnh lẻ hàng).
  const thumbs = p.media.map((m, i) => `<li><a id="thumb-${i + 1}" href="#anh-${i + 1}">${pic(m.url, ` alt="${h(m.description)}" loading="lazy" width="${i ? 320 : 1600}" height="${i ? 180 : 900}"`, i ? SZ.thumb : SZ.first)}</a></li>`).join('');
  // Lightbox bằng :target — chạy cả khi tắt JS. JS thêm phím ←/→/Esc, vuốt và trả focus.
  const boxes = p.media.map((m, i) => `<div class="lightbox" id="anh-${i + 1}" role="dialog" aria-modal="true" aria-label="Ảnh ${i + 1}/${n}: ${h(m.description)}" data-thumb="thumb-${i + 1}">
      <figure>${pic(m.url, ` alt="${h(m.description)}" loading="lazy"`, SZ.box)}<figcaption>${h(m.description)} · ${i + 1}/${n}</figcaption></figure>
      <nav class="lb-nav">${i > 0 ? `<a class="lb-prev" href="#anh-${i}">← Trước</a>` : ''}
      <a class="lb-close" href="#thumb-${i + 1}">Đóng (Esc)</a>${i < n - 1 ? `<a class="lb-next" href="#anh-${i + 2}">Sau →</a>` : ''}</nav></div>`).join('');
  return `<section id="gallery" aria-labelledby="gallery-h"><h2 id="gallery-h">Ảnh sản phẩm</h2><ul class="thumbs c${Math.min(n - 1, 9)}">${thumbs}</ul>${boxes}</section>`;
}

function downloadsBlock(downloads) {
  if (!downloads.length) return '';
  const rows = [...downloads].sort((a, b) => (a.channel === 'stable' ? 0 : 1) - (b.channel === 'stable' ? 0 : 1)).map(d => `<tr>
    <td data-label="Nền tảng">${h(OS_LABEL[d.os] || d.os)} · ${h(d.arch)}</td><td data-label="Phiên bản">${h(d.version)} ${d.channel === 'beta' ? badge('Thử nghiệm', 'st-beta') : ''}</td>
    <td data-label="Dung lượng">${h(fmtSize(d.size))}</td><td data-label="Ngày">${h(d.date)}</td>
    <td data-label="Tải"><a class="btn" data-ev="download_click" href="${h(d.url)}" rel="noopener noreferrer">Tải${d.label ? ' · ' + h(d.label) : ''}</a>${d.viaGithubReleases ? '<br><small>Dẫn ra GitHub Releases</small>' : ''}</td>
    <td data-label="SHA-256">${d.sha256 ? `<code class="sha">${h(d.sha256)}</code><br><small>Do chủ sở hữu khai báo — đối chiếu sau khi tải</small>` : '<small>Chưa có</small>'}</td></tr>`).join('');
  return `<section id="tai" aria-labelledby="tai-h"><h2 id="tai-h">Bản tải</h2>
    <div class="table-wrap"><table><thead><tr><th scope="col">Nền tảng</th><th scope="col">Phiên bản</th><th scope="col">Dung lượng</th><th scope="col">Ngày</th><th scope="col">Tải</th><th scope="col">SHA-256</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <p><small>Chỉ hiển thị liên kết đã kiểm tra. Nhấp tải không đảm bảo cài đặt thành công trên mọi máy.</small></p></section>`;
}

// Thông số kỹ thuật: bảng ngắn từ dữ liệu đã duyệt (nền tảng, công nghệ, phiên bản, mã nguồn).
function specsBlock(p) {
  if (!p.stack?.length) return '';
  const last = (p.changelog || []).find(c => c.version || c.date);
  const rows = [
    ['Nền tảng', h(PLATFORM_LABEL[p.platform]) + ' · ' + h(STATUS_LABEL[p.status])],
    ['Công nghệ', `<ul class="chips">${p.stack.map(x => `<li>${h(x)}</li>`).join('')}</ul>`],
    last ? ['Cập nhật gần nhất', [last.version && 'v' + h(last.version.replace(/^v/i, '')), last.date && `<time datetime="${h(last.date)}">${h(vnDate(last.date))}</time>`].filter(Boolean).join(' · ')] : null,
    p.source ? ['Mã nguồn', `<a href="${h(p.source)}" rel="noopener noreferrer">${h(p.source.replace(/^https:\/\//, ''))}</a>`] : null
  ].filter(Boolean);
  return `<section aria-labelledby="thong-so"><h2 id="thong-so">Thông số kỹ thuật</h2><dl class="specs">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`;
}

// Thẻ nhỏ "← Trước / Tiếp theo →" (ảnh bìa + tên). Thứ tự thuộc tính giữ nguyên để phím ←/→ và test cũ tìm được.
function pnLink(p, base, dir) {
  const href = h(abs(base, '/p/' + p.slug));
  const attrs = dir === 'next' ? `href="${href}" rel="next" aria-keyshortcuts="ArrowRight"` : `rel="prev" aria-keyshortcuts="ArrowLeft" href="${href}"`;
  return `<a ${attrs} class="pn-${dir} tone-${h(p.tone || 'blue')}">${p.cover ? pic(p.cover, ' alt="" loading="lazy" width="160" height="90"', SZ.pn) : ''}<span><small>${dir === 'next' ? 'Tiếp theo →' : '← Trước'}</small><b>${h(p.name)}</b></span></a>`;
}

// ---------- Trang chi tiết ----------
export function renderDetail({ pub, downloads = [], related = [], prev = null, next = null, base, author, rev, preview = false, analyticsEndpoint = null }) {
  const url = abs(base, '/p/' + pub.slug);
  const cta = primaryCta(pub, downloads);
  // "Liên quan" không lặp lại sản phẩm đã có ở thẻ trước / tiếp theo ngay phía trên.
  const moreRelated = related.filter(p => p.slug !== next?.slug && p.slug !== prev?.slug);
  const secondary = [
    pub.demo && cta?.kind !== 'demo' ? `<a class="btn ghost" data-ev="demo_click" href="${h(pub.demo)}" rel="noopener noreferrer">Dùng thử</a>` : '',
    pub.video && cta?.kind !== 'video' ? `<a class="btn ghost" href="#video">Xem video</a>` : '',
    downloads.length && cta?.kind !== 'download' ? `<a class="btn ghost" href="#tai">Bản tải khác</a>` : (downloads.length > 1 ? `<a class="btn ghost" href="#tai">Chọn nền tảng khác</a>` : ''),
    pub.source ? `<a class="btn ghost" data-ev="source_click" href="${h(pub.source)}" rel="noopener noreferrer">Mã nguồn</a>` : ''
  ].join('');
  const oses = [...new Set(downloads.map(d => OS_LABEL[d.os] || d.os))];
  // JSON-LD chỉ dữ liệu thật: không rating, không số người dùng.
  const jsonLd = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: pub.name, description: pub.summary, url,
    applicationCategory: pub.platform === 'game' ? 'GameApplication' : 'Application',
    ...(oses.length ? { operatingSystem: oses.join(', ') } : pub.platform === 'web' ? { operatingSystem: 'Web' } : {}),
    ...(author ? { author: { '@type': 'Person', name: author } } : {}),
    ...(pub.cover ? { image: pub.cover } : {}) };
  // Mục lục dính: chỉ các mục thật sự có trên trang; ít hơn 3 mục thì không cần.
  const tocItems = [
    pub.video && ['video', 'Video'], pub.media.length && ['gallery', 'Ảnh'], pub.features.length && ['loi-ich', 'Lợi ích'], ['gioi-thieu', 'Giới thiệu'],
    pub.stack?.length && ['thong-so', 'Thông số'], pub.gettingStarted.length && ['bat-dau', 'Bắt đầu'], downloads.length && ['tai', 'Bản tải'], pub.faq.length && ['faq', 'Hỏi đáp']
  ].filter(Boolean);
  const toc = tocItems.length >= 3 ? `<nav class="toc" aria-label="Mục trong trang"><ul>${tocItems.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('')}</ul></nav>` : '';
  // Nút chính dính đáy màn hình trên điện thoại (cùng link, cùng sự kiện đo với nút ở hero).
  const dock = cta ? `<div class="dock"><a class="btn primary"${CTA_EVENT[cta.kind] ? ` data-ev="${CTA_EVENT[cta.kind]}"` : ''} href="${h(cta.href)}"${cta.kind === 'video' ? '' : ' rel="noopener noreferrer"'}>${h(cta.label)}</a></div>` : '';
  const body = `<article class="product">
  ${pub.cover ? `<div class="backdrop" aria-hidden="true">${pic(pub.cover, ' alt="" width="1600" height="900"', SZ.blur)}</div>` : ''}
  <header class="p-hero">
    ${pub.cover ? pic(pub.cover, ` class="cover" alt="Ảnh bìa ${h(pub.name)}" width="1600" height="900"`, SZ.hero) : ''}
    <p>${badge(PLATFORM_LABEL[pub.platform])} ${badge(STATUS_LABEL[pub.status], 'st-' + pub.status)}${pub.category && pub.category.toLowerCase() !== PLATFORM_LABEL[pub.platform].toLowerCase() ? ' ' + badge(pub.category, 'cat') : ''}</p>
    <h1>${h(pub.name)}</h1>
    <p class="lead">${h(pub.summary)}</p>
    ${cta || secondary ? `<div class="actions">${cta ? `<a class="btn primary"${CTA_EVENT[cta.kind] ? ` data-ev="${CTA_EVENT[cta.kind]}"` : ''} href="${h(cta.href)}"${cta.kind === 'video' ? '' : ' rel="noopener noreferrer"'}>${h(cta.label)}</a>` : ''}${secondary}</div>` : ''}
  </header>
  ${toc}
  ${videoBlock(pub)}
  ${galleryBlock(pub)}
  ${pub.features.length ? `<section aria-labelledby="loi-ich"><h2 id="loi-ich">Lợi ích</h2><ul class="features">${pub.features.map(f => `<li>${h(f)}</li>`).join('')}</ul></section>` : ''}
  <section aria-labelledby="gioi-thieu"><h2 id="gioi-thieu">Giới thiệu</h2>${pub.body.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).map(s => `<p>${h(s)}</p>`).join('')}</section>
  ${specsBlock(pub)}
  ${list('Cách bắt đầu', 'bat-dau', pub.gettingStarted)}
  ${pub.requirements.length ? folded('yeu-cau', 'Yêu cầu máy', `<ul>${pub.requirements.map(x => `<li>${h(x)}</li>`).join('')}</ul>`) : ''}
  ${list('Giới hạn hiện tại', 'gioi-han', pub.limits)}
  ${downloadsBlock(downloads)}
  ${pub.faq.length ? `<section aria-labelledby="faq"><h2 id="faq">Câu hỏi thường gặp</h2>${pub.faq.map(f => `<details><summary>${h(f.q)}</summary><p>${h(f.a)}</p></details>`).join('')}</section>` : ''}
  ${pub.changelog.length ? folded('thay-doi', 'Thay đổi phiên bản', `<ul>${pub.changelog.map(c => `<li>${c.version ? `<strong>${h(c.version)}</strong>` : ''}${c.version && c.date ? ' · ' : ''}${c.date ? `<time datetime="${h(c.date)}">${h(vnDate(c.date))}</time>` : ''} — ${h(c.notes)}</li>`).join('')}</ul>`) : ''}
  <section aria-labelledby="chia-se"><h2 id="chia-se">Chia sẻ</h2>
    <label for="share-url">Đường dẫn</label> <input id="share-url" class="share-url" readonly value="${h(url)}">
    <button type="button" class="share-btn" data-ev="share" data-url="${h(url)}" data-title="${h(pub.name)}" hidden>Chia sẻ / sao chép</button></section>
  ${rev && !preview && /^\d{4}-\d{2}-\d{2}/.test(String(rev.approved_at || '')) ? `<p class="rev"><small>Cập nhật ${h(String(rev.approved_at).slice(0, 10).split('-').reverse().join('/'))}</small></p>` : ''}
  ${dock}
  </article>
  ${next ? `<nav class="pn" aria-label="Sản phẩm trước và tiếp theo">${prev && prev.slug !== next.slug ? pnLink(prev, base, 'prev') : ''}${pnLink(next, base, 'next')}</nav>` : ''}
  ${moreRelated.length ? `<section aria-labelledby="lien-quan"><h2 id="lien-quan">Sản phẩm liên quan</h2><ul class="grid${moreRelated.length === 1 ? ' one' : moreRelated.length === 2 ? ' c2' : ''}">${moreRelated.map(p => card(p, base)).join('')}</ul></section>` : ''}`;
  return shell({ title: `${pub.name} · ${author || 'DevOrbit'}`, desc: pub.summary, canonical: url, base, image: pub.cover || '', jsonLd, body, preview,
    analytics: analyticsEndpoint ? { endpoint: analyticsEndpoint, slug: pub.slug } : null, tone: pub.tone || 'blue', author });
}

export function render404(base) {
  return shell({ title: 'Không tìm thấy · DevOrbit', desc: 'Trang không tồn tại hoặc đã bị gỡ.', canonical: abs(base, '/'), base, robots: 'noindex',
    body: `<section class="hero">${ORBITS}<p class="eyebrow">Lạc quỹ đạo</p><h1 class="glow-title">404</h1><p>Trang không tồn tại hoặc đã bị gỡ.</p><p><a class="btn" href="${h(abs(base, '/'))}">Về trang chủ</a></p></section>` });
}
