// DevOrbit · packages/domain · quy tắc nghiệp vụ
// Không phụ thuộc thư viện. Dùng chung cho API, bộ xuất tĩnh và kiểm thử.

export function progress(tasks) {
  let total = 0, accepted = 0;
  for (const task of tasks) {
    if (task.state === 'cancelled') continue;
    if (!Number.isInteger(task.weight) || task.weight < 1 || task.weight > 13) throw Error('Trọng số từ 1 đến 13');
    total += task.weight;
    if (task.state === 'accepted' && task.evidence?.trim() && task.reviewer?.trim()) accepted += task.weight;
  }
  return { total, accepted, percent: total ? Math.floor(100 * accepted / total) : null };
}

// Tiến độ phạm vi (mốc hoặc cả dự án): chỉ tính việc lá, loại việc hủy,
// accepted cần bằng chứng và người nghiệm thu.
export function scopeProgress(items, { milestoneId = null } = {}) {
  const parentId = i => i.parentId ?? i.parent_id;
  const isLeaf = i => !items.some(c => parentId(c) === i.id);
  let total = 0, accepted = 0;
  for (const i of items) {
    if (milestoneId != null && (i.milestoneId ?? i.milestone_id) !== milestoneId) continue;
    if (i.state === 'cancelled') continue;
    if (!isLeaf(i)) continue;
    if (!Number.isInteger(i.weight) || i.weight < 1 || i.weight > 13) throw Error('Trọng số từ 1 đến 13');
    total += i.weight;
    if (i.state === 'accepted' && i.evidence?.trim() && i.reviewer?.trim()) accepted += i.weight;
  }
  return { total, accepted, percent: total ? Math.floor(100 * accepted / total) : null };
}

// Chặn phụ thuộc vòng: trả về chuỗi vòng nếu phát hiện, ngược lại ''.
// edges là mảng cặp [từ, đến].
export function findCycle(edges, fromId, toId) {
  const next = new Map();
  const addEdge = (a, b) => {
    if (a === b) return a;
    (next.get(a) ?? next.set(a, []).get(a)).push(b);
  };
  for (const [a, b] of edges) {
    const self = addEdge(a, b);
    if (self) return self;
  }
  if (fromId != null && toId != null) {
    if (fromId === toId) return fromId;
    addEdge(fromId, toId);
  }
  const color = new Map(); // 1: đang duyệt, 2: xong
  const stack = [];
  const dfs = id => {
    color.set(id, 1); stack.push(id);
    for (const t of next.get(id) ?? []) {
      const c = color.get(t) ?? 0;
      if (c === 1) {
        const ix = stack.lastIndexOf(t);
        return stack.slice(ix).join(' → ');
      }
      if (c === 0) {
        const found = dfs(t);
        if (found) return found;
      }
    }
    stack.pop(); color.set(id, 2);
    return '';
  };
  for (const start of next.keys()) {
    if ((color.get(start) ?? 0) === 0) {
      const found = dfs(start);
      if (found) return found;
    }
  }
  return '';
}

export function cleanUrl(value, hosts) {
  if (!value) return '';
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.port || u.username || u.password || !hosts.includes(u.hostname) || u.search || u.hash)
    throw Error('Liên kết chưa được phép');
  return u.href;
}

export function videoSourceOk(value, hosts) {
  if (!value) return '';
  if (/^youtube:[A-Za-z0-9_-]{11}$/.test(value)) return value;
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return 'youtube:' + value;
  let u;
  try { u = new URL(value); } catch { throw Error('Video chỉ nhận ID YouTube hoặc MP4/WebM HTTPS hợp lệ'); }
  const href = cleanUrl(u, hosts);
  if (!/\.(mp4|webm)$/i.test(u.pathname)) throw Error('Video chỉ nhận ID YouTube hoặc MP4/WebM HTTPS');
  return href;
}

function field(s, max) {
  if (typeof s !== 'string' || !s.trim() || s.length > max) throw Error('Thiếu nội dung hoặc vượt giới hạn');
  return s.trim();
}

// Chỉ trường cho phép ra công khai. Bản mẫu cũ giữ nguyên hành vi.
export function projectPublic(rows, hosts = []) {
  const seen = new Set();
  return rows.filter(p => p.approved === true && p.state === 'published' && p.sample === false).map(p => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug) || typeof p.slug !== 'string' || p.slug.length > 72 || seen.has(p.slug))
      throw Error('Slug trùng hoặc không hợp lệ');
    seen.add(p.slug);
    const video = videoSourceOk(p.video || p.videoId || '', hosts);
    const download = cleanUrl(p.download, hosts);
    return {
      slug: p.slug, name: field(p.name, 80), category: field(p.category, 30),
      summary: field(p.summary, 200), body: field(p.body, 3000),
      features: (p.features ?? []).slice(0, 6).map(f => field(f, 160)),
      demo: cleanUrl(p.demo, hosts),
      video,
      download,
      downloadLabel: download ? field(p.downloadLabel, 80) : '',
      poster: cleanUrl(p.poster, hosts),
      media: (p.media ?? []).map(m => ({ url: cleanUrl(m.url, hosts), description: field(m.description ?? 'Ảnh', 200) })),
      // M4: trường mở rộng, đều tùy chọn — thiếu thì trang chỉ hiện phần giới thiệu.
      platform: oneOf(p.platform, PLATFORMS, 'other'),
      status: oneOf(p.status, STATUSES, 'released'),
      featured: p.featured === true,
      // Tông màu trang (chọn theo màu chủ đạo ảnh bìa) — chỉ giá trị trong danh sách, CSS có class sẵn (CSP chặn style inline).
      tone: oneOf(p.tone, TONES, 'blue'),
      order: Number.isInteger(p.order) ? p.order : 1000,
      cover: cleanUrl(p.cover, hosts),
      videoDuration: Number.isInteger(p.videoDuration) && p.videoDuration > 0 ? p.videoDuration : null,
      videoCaption: p.videoCaption ? field(p.videoCaption, 500) : '',
      source: cleanUrl(p.source, hosts),
      gettingStarted: (p.gettingStarted ?? []).slice(0, 8).map(s => field(s, 200)),
      requirements: (p.requirements ?? []).slice(0, 8).map(s => field(s, 160)),
      limits: (p.limits ?? []).slice(0, 8).map(s => field(s, 200)),
      faq: (p.faq ?? []).slice(0, 10).map(f => ({ q: field(f.q, 160), a: field(f.a, 600) })),
      // Web app không đánh số phiên bản: cho phép chỉ có ngày (nhưng phải có ít nhất một trong hai).
      changelog: (p.changelog ?? []).slice(0, 10).map(c => {
        if (!c?.version && !c?.date) throw Error('Mục thay đổi cần phiên bản hoặc ngày');
        return { version: c.version ? field(c.version, 30) : '', date: isoDate(c.date), notes: field(c.notes, 400) };
      }),
      // Thông số kỹ thuật: ngôn ngữ / framework / nền tảng đọc từ repo, mỗi mục ngắn.
      stack: (p.stack ?? []).slice(0, 8).map(s => field(s, 40)),
      downloads: (p.downloads ?? []).slice(0, 20).map(d => publicDownload(d, hosts)),
      // Phiên bản minh họa trong ảnh (tùy chọn): chỉ thêm khi có để giữ nguyên hash bản cũ; dùng hiện cảnh báo gần nút tải khi mới hơn bản tải.
      ...(p.previewVersion && String(p.previewVersion).trim() ? { previewVersion: field(String(p.previewVersion), 30) } : {}),
      ...(p.previewNote && String(p.previewNote).trim() ? { previewNote: field(String(p.previewNote), 240) } : {}),
      // Case study kỹ thuật (tùy chọn): chỉ thêm khóa khi có ít nhất 1 mục để hash các bản cũ không đổi.
      ...(parseCaseStudy(p.caseStudy) ? { caseStudy: parseCaseStudy(p.caseStudy) } : {}),
      // Bản dịch tiếng Anh (trang /en/) đi cùng lần duyệt. Chỉ thêm khóa khi có, để hash các bản đã duyệt trước đó không đổi.
      ...(p.en ? { en: localeText(p.en) } : {})
    };
  });
}
function parseCaseStudy(cs) {
  if (cs == null) return null;
  if (typeof cs !== 'object' || Array.isArray(cs)) throw Error('Case study phải là object');
  const out = {};
  for (const k of ['problem', 'solution', 'result']) {
    if (cs[k] != null && String(cs[k]).trim()) out[k] = field(String(cs[k]), 600);
  }
  return Object.keys(out).length ? out : null;
}
// Chỉ trường chữ, cùng giới hạn như bản gốc. URL, ảnh, trạng thái dùng chung bản gốc.
// media/changelog: mảng chữ theo đúng thứ tự ảnh / mục thay đổi của bản gốc (thiếu => giữ chữ gốc).
function localeText(t) {
  if (typeof t !== 'object' || Array.isArray(t)) throw Error('Bản dịch phải là object');
  const one = (k, max) => t[k] == null ? {} : { [k]: field(t[k], max) };
  const many = (k, n, max) => t[k] == null ? {} : { [k]: (Array.isArray(t[k]) ? t[k] : []).slice(0, n).map(s => field(s, max)) };
  const cs = parseCaseStudy(t.caseStudy);
  return {
    ...one('name', 80), ...one('category', 30), ...one('summary', 200), ...one('body', 3000), ...one('videoCaption', 500), ...one('previewNote', 240),
    ...many('features', 6, 160), ...many('stack', 8, 40), ...many('gettingStarted', 8, 200), ...many('requirements', 8, 160), ...many('limits', 8, 200),
    ...many('media', 20, 200), ...many('changelog', 10, 400),
    ...(t.faq == null ? {} : { faq: (Array.isArray(t.faq) ? t.faq : []).slice(0, 10).map(f => ({ q: field(f?.q, 160), a: field(f?.a, 600) })) }),
    ...(cs ? { caseStudy: cs } : {})
  };
}

export const PLATFORMS = ['web', 'windows', 'game', 'other'];
export const STATUSES = ['released', 'beta', 'in-development'];
export const TONES = ['blue', 'green', 'gold', 'purple', 'rose', 'teal'];
const OSES = ['windows', 'macos', 'linux', 'android', 'ios'];
const ARCHES = ['x64', 'arm64', 'x86', 'universal'];
function oneOf(v, list, dflt) {
  if (v == null || v === '') return dflt;
  if (!list.includes(v)) throw Error('Giá trị không hợp lệ: ' + String(v).slice(0, 30));
  return v;
}
function isoDate(v) {
  if (!v) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw Error('Ngày phải dạng YYYY-MM-DD');
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== v) throw Error('Ngày không tồn tại: ' + v);
  return v;
}
// Một bản tải: URL HTTPS trên host được duyệt (cleanUrl đã chặn query => không token/link hết hạn).
export function publicDownload(d, hosts) {
  const url = cleanUrl(d?.url, hosts);
  if (!url) throw Error('Bản tải thiếu URL');
  const sha = d.sha256 ? String(d.sha256).toLowerCase() : '';
  if (sha && !/^[a-f0-9]{64}$/.test(sha)) throw Error('SHA-256 phải gồm 64 ký tự hex');
  if (d.size != null && !(Number.isInteger(d.size) && d.size > 0)) throw Error('Dung lượng phải là số byte nguyên dương');
  return {
    url, version: field(d.version, 30),
    channel: oneOf(d.channel, ['stable', 'beta'], 'stable'),
    os: oneOf(d.os, OSES, 'windows'), arch: oneOf(d.arch, ARCHES, 'x64'),
    size: d.size ?? null, sha256: sha, date: isoDate(d.date),
    label: d.label ? field(d.label, 80) : '',
    viaGithubReleases: new URL(url).hostname === 'github.com' && /\/releases\//.test(new URL(url).pathname)
  };
}

// CTA chính theo docs/02-showcase.md §1. `downloads` là danh sách bản tải ĐÃ kiểm link (đang hiển thị).
// Web → Dùng thử; Windows → Tải cho Windows (bản stable); đang làm → Xem video; còn lại lấy cái có; thiếu hết => null.
export function primaryCta(pub, downloads = []) {
  const win = downloads.find(d => d.os === 'windows' && d.channel === 'stable');
  const any = downloads.find(d => d.channel === 'stable') || downloads[0];
  const demo = pub.demo ? { kind: 'demo', label: 'Dùng thử', href: pub.demo } : null;
  const dl = win ? { kind: 'download', label: 'Tải cho Windows', href: win.url }
    : any ? { kind: 'download', label: 'Tải xuống', href: any.url } : null;
  const video = pub.video ? { kind: 'video', label: 'Xem video', href: '#video' } : null;
  if (pub.platform === 'web' && demo) return demo;
  if (pub.platform === 'windows' && dl) return dl;
  if (pub.status === 'in-development' && video) return video;
  return demo || dl || video || null;
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Markdown giới hạn: bỏ toàn bộ HTML tag (mở và đóng), cho phép **đậm**,
// *nghiêng*, `câu lệnh`, danh sách, tiêu đề bậc 2 và link https.
// Không tạo iframe/script.
export function safeMarkdown(text, { hosts = [] } = {}) {
  const lines = String(text ?? '').replace(/<\s*\/?\s*[a-zA-Z][^>]*>/g, '').split(/\r?\n/);
  const text2 = lines.map(l => esc(l)).join('\n');
  const lines2 = text2.split('\n');
  const link = (m, label, raw) => {
    let url;
    try { url = new URL(raw); } catch { return label; }
    if (url.protocol !== 'https:' || !hosts.includes(url.hostname)) return label;
    return `<a href="${url.href}" rel="noopener noreferrer">${label}</a>`;
  };
  const inline = s => s
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, l, r) => link(m, l, r));
  let out = '', list = false;
  for (const raw of lines2) {
    const line = inline(raw.trim());
    const isLi = line.startsWith('- ');
    if (isLi && !list) { out += '<ul>'; list = true; }
    if (!isLi && list) { out += '</ul>'; list = false; }
    if (line.startsWith('## ')) out += `<h2>${line.slice(3)}</h2>`;
    else if (isLi) out += `<li>${line.slice(2)}</li>`;
    else if (line) out += `<p>${line}</p>`;
  }
  if (list) out += '</ul>';
  return out;
}

// Quét bí mật cho artifact xuất bản (Q11, Q12).
const SECRET_PATTERNS = [
  ['private_key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['google_api_key', /AIza[0-9A-Za-z_-]{35}/],
  ['github_token', /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,})\b/],
  ['openai_key', /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ['slack_token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['secret_field', /\b(api[_-]?key|token|secret|password)\b\s*[:=]\s*["']?[A-Za-z0-9+\/_-]{16,}/i],
  ['fixture_marker', /\b(INTERNAL-ONLY|DO-NOT-SHIP)\b/],
];
export function scanSecrets(text) {
  const found = [];
  for (const [name, re] of SECRET_PATTERNS) if (re.test(text)) found.push(name);
  return found;
}

// So sánh hai chuỗi phiên bản theo SemVer (bỏ tiền tố v và +build, phân biệt prerelease < bản chính).
// Trả -1 (a < b), 0 (a == b), 1 (a > b), hoặc null nếu không thể xếp thứ tự.
export function compareVersion(a, b) {
  const norm = v => String(v || '').trim().replace(/^v(?=\d)/i, '').replace(/\+.*$/, '');
  const na = norm(a), nb = norm(b);
  if (!na || !nb) return null;
  if (na.toLowerCase() === nb.toLowerCase()) return 0;
  const parse = s => {
    const m = /^(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?$/.exec(s);
    if (!m) return null;
    return { core: m[1].split('.').map(Number), pre: m[2] ? m[2].split('.') : [] };
  };
  const pa = parse(na), pb = parse(nb);
  if (!pa || !pb) return null;
  const len = Math.max(pa.core.length, pb.core.length);
  for (let i = 0; i < len; i++) {
    const da = pa.core[i] ?? 0, db = pb.core[i] ?? 0;
    if (da !== db) return da < db ? -1 : 1;
  }
  if (!pa.pre.length && !pb.pre.length) return 0;
  if (!pa.pre.length) return 1;
  if (!pb.pre.length) return -1;
  const plen = Math.max(pa.pre.length, pb.pre.length);
  for (let i = 0; i < plen; i++) {
    if (i >= pa.pre.length) return -1;
    if (i >= pb.pre.length) return 1;
    const sa = pa.pre[i], sb = pb.pre[i];
    const ia = /^\d+$/.test(sa), ib = /^\d+$/.test(sb);
    if (ia && ib) {
      const diff = Number(sa) - Number(sb);
      if (diff !== 0) return diff < 0 ? -1 : 1;
    } else if (ia !== ib) {
      return ia ? -1 : 1;
    } else {
      const la = sa.toLowerCase(), lb = sb.toLowerCase();
      if (la !== lb) return la < lb ? -1 : 1;
    }
  }
  return 0;
}

// Cổng phát hành: tách rõ lý do chặn cứng (blockers) và lý do thiếu dữ liệu/chưa xác minh (unverified),
// vẫn giữ ok=false và đủ reasons khi bất kỳ nhóm nào chưa thỏa.
export function releaseGate({ openCriticalBugs, ciStatus, skippedTests, missingPermissions, assets, truncated = false }) {
  const blockers = [];
  const unverified = [];
  if (openCriticalBugs > 0) blockers.push(`Còn ${openCriticalBugs} lỗi P0/P1 đang mở`);
  if (ciStatus === 'failure' || ciStatus === 'pending') blockers.push(`CI ${ciStatus} trên SHA ứng viên`);
  else if (ciStatus !== 'success') unverified.push('Chưa có kết quả CI trên SHA ứng viên');
  if (skippedTests > 0) blockers.push(`Có ${skippedTests} kiểm thử bị bỏ qua`);
  if (missingPermissions.length) unverified.push(`Thiếu quyền: ${missingPermissions.join(', ')}`);
  // Pha 2: dữ liệu đồng bộ bị cắt (chạm GITHUB_MAX_PAGES) => không đủ căn cứ để nói "sẵn sàng".
  if (truncated) unverified.push('Dữ liệu đồng bộ chưa đầy đủ (bị cắt ở GITHUB_MAX_PAGES)');
  const badAssets = assets.filter(a => a.state === 'unverified' || a.state === 'broken');
  if (badAssets.length) blockers.push(`Có ${badAssets.length} bản tải chưa kiểm chứng hoặc hỏng`);
  const reasons = [...blockers, ...unverified];
  const state = blockers.length ? 'blocked' : unverified.length ? 'unverified' : 'ready';
  return { ok: reasons.length === 0, state, blockers, unverified, reasons };
}

export function normalize(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}
