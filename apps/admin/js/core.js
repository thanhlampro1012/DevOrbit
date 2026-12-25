// DevOrbit · apps/admin/js/core.js — tiện ích dùng chung: DOM, gọi API, thông báo, theme, hộp thoại, tải theo khu vực, điều hướng/URL, phiên.

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const api = { base: ($('meta[name="devorbit-api"]')?.content || '').replace(/\/+$/, ''), authed: false, settings: null, projectsP: null, projectsAt: 0 };
export const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
export const lsDel = k => { try { localStorage.removeItem(k); } catch {} };
export const lsKeys = () => { try { return Object.keys(localStorage); } catch { return []; } };
lsDel('devorbit-token'); // bản cũ lưu token ở đây (trước Pha 1) — dọn đi
export const BACKUP = 'devorbit:draft:';
export const THEME_KEY = 'devorbit-admin-theme'; // tách khỏi 'devorbit-theme' của trang công khai (cùng origin khi chạy local)

// ---------- icon SVG nội tuyến (thay emoji) ----------
export const ICONS = {
  overview: '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>',
  kanban: '<rect x="2" y="2.5" width="3.2" height="11" rx="1"/><rect x="6.4" y="2.5" width="3.2" height="7" rx="1"/><rect x="10.8" y="2.5" width="3.2" height="9" rx="1"/>',
  roadmap: '<path d="M3.5 14.5v-13M3.5 2.5h8l-1.8 2.75L11.5 8h-8"/>',
  agents: '<rect x="3" y="5" width="10" height="8" rx="2"/><path d="M8 2.5V5M6 9h.01M10 9h.01M1.5 8.5v2M14.5 8.5v2"/>',
  repos: '<circle cx="4.5" cy="3.5" r="1.5"/><circle cx="4.5" cy="12.5" r="1.5"/><circle cx="11.5" cy="5" r="1.5"/><path d="M4.5 5v6M11.5 6.5c0 2.5-7 2-7 4.5"/>',
  quality: '<path d="M8 1.5 2.75 3.5v4c0 3.1 2.2 5.4 5.25 7 3.05-1.6 5.25-3.9 5.25-7v-4z"/><path d="m5.6 8 1.7 1.7 3.2-3.4"/>',
  docs: '<path d="M4 1.5h5.5l3 3v10h-8.5z"/><path d="M9.5 1.5v3h3M6 8h4.5M6 11h4.5"/>',
  studio: '<path d="M10.8 2.2a1.5 1.5 0 0 1 2.1 2.1L5.5 11.7l-3 .8.8-3z"/><path d="M9.5 3.5l2.1 2.1"/>',
  releases: '<path d="M8 2v9M4.5 5.5 8 2l3.5 3.5M2.5 11.5v2h11v-2"/>',
  profile: '<circle cx="8" cy="5.2" r="2.8"/><path d="M2.5 14a5.5 5.5 0 0 1 11 0"/>',
  insights: '<path d="M2 14h12M4.5 11.5V8M8 11.5V4M11.5 11.5V6.5"/>',
  activity: '<path d="M2 8h2.5l1.8-4.5 3.4 9L11.5 8H14"/>',
  settings: '<path d="M2 4h4.5M9.5 4H14M2 12h7.5M12.5 12H14M2 8h1.5M6.5 8H14"/><circle cx="8" cy="4" r="1.5"/><circle cx="11" cy="12" r="1.5"/><circle cx="5" cy="8" r="1.5"/>',
  edit: '<path d="M11 2.2a1.4 1.4 0 0 1 2 2L5.5 11.7l-3 .8.8-3z"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"/>',
  sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3 3l1 1M12 12l1 1M3 13l1-1M12 4l1-1"/>',
  moon: '<path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z"/>',
  external: '<path d="M9 2.5h4.5V7M13.5 2.5 7 9M11.5 9.5v4h-9v-9h4"/>',
  pin: '<path d="m8 1.8 1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/>',
  block: '<circle cx="8" cy="8" r="6"/><path d="M3.8 12.2 12.2 3.8"/>',
  check: '<path d="m3 8.5 3 3 7-7"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  refresh: '<path d="M13 3v3.5H9.5"/><path d="M12.6 6.3A5 5 0 1 0 13 9"/>',
  alert: '<path d="M8 2 1.5 13.5h13z"/><path d="M8 6.5v3M8 11.5h.01"/>',
  trash: '<path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4"/>',
  clock: '<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.5 1.5"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/>',
  eye: '<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>'
};
export const icon = n => `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;

// ---------- tiện ích ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// So khớp không dấu: "lọc" = "loc", "Đ" = "d".
export const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const when = iso => iso ? `<time datetime="${esc(iso)}">${esc(String(iso).slice(0, 16).replace('T', ' '))}</time>` : '—';
export const today = () => new Date().toISOString().slice(0, 10);
export const LOADING = '<div class="loading" role="status" aria-label="Đang tải"><i></i><i></i><i></i></div>';
export const emptyHtml = (title, hint = '') => `<div class="empty"><p><b>${esc(title)}</b></p>${hint ? `<p class="note">${esc(hint)}</p>` : ''}</div>`;
export const failHtml = msg => `<div class="failed" role="alert"><p>${icon('alert')} Không tải được: ${esc(msg)}</p><button type="button" data-retry>${icon('refresh')} Thử lại</button></div>`;

// Trạng thái mạng (Q09): luôn thấy rõ khi đang mất kết nối.
export function netStatus() { const n = $('#netStatus'); if (n) n.hidden = navigator.onLine !== false; }
addEventListener('online', netStatus); addEventListener('offline', netStatus); netStatus();
addEventListener('unhandledrejection', e => { if (e.reason?.message) flash(e.reason.message, false); });

export async function req(method, path, body, { idempotencyKey, ifMatch } = {}) {
  const headers = {};
  if (body !== undefined && body !== null) headers['Content-Type'] = 'application/json';
  if (ifMatch != null) headers['If-Match'] = String(ifMatch);
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  let r;
  for (let attempt = 0; ; attempt++) {
    r = null;
    try {
      r = await fetch(api.base + '/api/admin' + path, { method, headers, body: body != null ? JSON.stringify(body) : undefined, credentials: api.base ? 'include' : 'same-origin' });
      if (method === 'GET' && [502, 503, 504].includes(r.status) && attempt < 2) throw new Error('retry');
      break;
    } catch {
      if (method === 'GET' && attempt < 2) { await new Promise(ok => setTimeout(ok, 400 * (attempt + 1))); continue; }
      if (r) break;
      const err = new Error(method === 'GET' ? 'Mất mạng — không tải được dữ liệu, thử lại khi có mạng'
        : 'Mất mạng — CHƯA lưu. Nội dung vẫn còn trên máy này; bấm lại khi có mạng');
      err.offline = true; throw err;
    }
  }
  let data = null;
  try { data = await r.json(); } catch { /* 204 */ }
  // Lúc đăng nhập, 401 là token sai (không phải hết phiên): hiện đúng lý do từ máy chủ.
  if (r.status === 401 && path !== '/auth/login') { logout(); const e = new Error('Phiên hết hạn — đăng nhập lại'); e.status = 401; throw e; }
  if (!r.ok) { const err = new Error(data?.error || ('HTTP ' + r.status)); err.status = r.status; throw err; }
  return data;
}
export const conflictMsg = (e, what) => e.status === 409 ? `${what} đã được sửa ở nơi khác — KHÔNG ghi đè. Tải lại để xem bản mới.` : e.message;

// Thông báo: góc trên phải, dưới thanh đầu — không che thanh thao tác ở đáy.
export function flash(msg, ok = true) {
  const f = $('#flash');
  f.textContent = msg; f.className = 'toast' + (ok ? '' : ' bad'); f.hidden = !msg;
  f.setAttribute('aria-live', ok ? 'polite' : 'assertive');
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { f.hidden = true; }, ok ? 5000 : 9000);
}

// ---------- giao diện sáng/tối ----------
export const mq = matchMedia('(prefers-color-scheme: dark)');
export const themePref = () => { const s = lsGet(THEME_KEY); return s === 'dark' || s === 'light' ? s : ''; };
export function applyTheme() {
  const t = themePref() || (mq.matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t; // luôn 'dark' hoặc 'light'
  const b = $('#themeBtn');
  b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
  const label = t === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
  b.setAttribute('aria-label', label); b.title = label;
  $$('input[name="themePref"]').forEach(r => { r.checked = r.value === themePref(); });
}
mq.addEventListener?.('change', applyTheme);
$('#themeBtn').addEventListener('click', () => {
  lsSet(THEME_KEY, document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  applyTheme();
});
applyTheme();

// ---------- hộp thoại dùng chung ----------
export function fieldHtml(f, prefix = 'dlg-') {
  const id = prefix + f.name, need = f.required ? ' required aria-required="true"' : '';
  const desc = `aria-describedby="${id}-e${f.hint ? ' ' + id + '-h' : ''}"`;
  const max = f.max ? ` maxlength="${f.max}"` : '';
  let ctl;
  if (f.type === 'textarea') ctl = `<textarea id="${id}" name="${f.name}" rows="${f.rows || 3}"${max}${need} ${desc}>${esc(f.value ?? '')}</textarea>`;
  else if (f.type === 'select') ctl = `<select id="${id}" name="${f.name}"${need} ${desc}>${f.options.map(([v, l]) =>
    `<option value="${esc(v)}"${String(v) === String(f.value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else ctl = `<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}"${max}${f.min != null ? ` min="${f.min}"` : ''}${f.maxNum != null ? ` max="${f.maxNum}"` : ''}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''} autocomplete="off"${need} ${desc}>`;
  return `<div class="field"><label for="${id}">${esc(f.label)}${f.required ? ' <span aria-hidden="true">*</span>' : ''}</label>${ctl}
    ${f.hint ? `<p class="hint" id="${id}-h">${esc(f.hint)}</p>` : ''}<p class="field-err" id="${id}-e" hidden></p></div>`;
}
// Trả về object giá trị, hoặc null nếu hủy (nút Hủy, Esc, đóng). Không có giá trị mặc định nào được gửi khi hủy.
export function ask({ title, text = '', fields = [], ok = 'Xác nhận', danger = false, extra = '' }) {
  const dlg = $('#dlg'), back = document.activeElement;
  if (dlg.open) dlg.close();
  return new Promise(resolve => {
    dlg.innerHTML = `<form method="dialog" novalidate>
      <h2 id="dlgTitle">${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${extra}
      ${fields.map(f => fieldHtml(f)).join('')}
      <div class="dlg-actions"><button type="button" data-cancel>Hủy</button>
        <button type="submit" class="${danger ? 'danger' : 'primary'}">${esc(ok)}</button></div></form>`;
    let done = false;
    const finish = v => {
      if (done) return; done = true;
      if (dlg.open) dlg.close();
      if (back?.isConnected) back.focus();
      resolve(v);
    };
    const form = $('form', dlg);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const out = {}; let first = null;
      for (const f of fields) {
        const el = $('#dlg-' + f.name), err = $('#dlg-' + f.name + '-e');
        const v = el.value.trim();
        let msg = '';
        if (f.required && !v) msg = 'Bắt buộc nhập';
        else if (v && f.pattern && !new RegExp(f.pattern).test(v)) msg = f.patternMsg || 'Sai định dạng';
        else if (v && f.type === 'number' && (!Number.isInteger(Number(v)) || (f.min != null && +v < f.min) || (f.maxNum != null && +v > f.maxNum))) msg = `Số nguyên ${f.min ?? ''}–${f.maxNum ?? ''}`;
        else if (f.validate) msg = f.validate(v) || '';
        err.hidden = !msg; err.textContent = msg;
        el.setAttribute('aria-invalid', String(!!msg));
        if (msg && !first) first = el;
        out[f.name] = v;
      }
      if (first) { first.focus(); return; }
      finish(out);
    });
    $('[data-cancel]', dlg).addEventListener('click', () => finish(null));
    dlg.oncancel = e => { e.preventDefault(); finish(null); }; // Esc
    dlg.onclose = () => finish(null);
    dlg.showModal(); // modal: phần còn lại của trang trơ (inert) => focus nằm trong hộp thoại
    ($('input, textarea, select', form) || $('button[type=submit]', form)).focus();
  });
}
export const confirmAsk = (title, text, ok, danger = true) => ask({ title, text, ok, danger });

// ---------- tải theo khu vực: đang tải / lỗi + Thử lại ----------
export async function load(el, fn) {
  el.setAttribute('aria-busy', 'true');
  if (el.dataset.ready !== '1') el.innerHTML = LOADING;
  try { await fn(el); el.dataset.ready = '1'; }
  catch (e) {
    if (e.status === 401) return;
    el.dataset.ready = '';
    el.innerHTML = failHtml(e.message);
    $('[data-retry]', el).addEventListener('click', () => load(el, fn));
  } finally { el.removeAttribute('aria-busy'); }
}
export function paged(key, list, size = 10) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(Math.max(1, view.pages[key] || 1), pages);
  view.pages[key] = p;
  return {
    items: list.slice((p - 1) * size, p * size),
    html: pages > 1 ? `<nav class="pager" aria-label="Phân trang"><button type="button" class="sm" data-page="${key}" data-to="${p - 1}"${p === 1 ? ' disabled' : ''}>Trước</button>
      <span>Trang ${p}/${pages}</span><button type="button" class="sm" data-page="${key}" data-to="${p + 1}"${p === pages ? ' disabled' : ''}>Sau</button></nav>` : ''
  };
}

// Danh sách dự án dùng chung (trước đây mỗi tab gọi /projects nhiều lần).
export function projects(force = false) {
  if (force || !api.projectsP || Date.now() - api.projectsAt > 15000) {
    api.projectsAt = Date.now();
    api.projectsP = req('GET', '/projects').then(r => r.projects).catch(e => { api.projectsP = null; throw e; });
  }
  return api.projectsP;
}
export const dirtyProjects = () => { api.projectsP = null; };
export async function ensureProject() {
  const list = await projects();
  if (!list.some(p => p.id === view.p)) view.p = list[0]?.id || null;
  return list;
}
export const projPicker = list => `<div class="field"><label for="projPick">Dự án</label><select id="projPick" data-projpick>${list.map(p =>
  `<option value="${esc(p.id)}"${p.id === view.p ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>`;
export const GROUPS = { product: 'Sản phẩm', tool: 'Công cụ', game: 'Game', service: 'Dịch vụ', study: 'Học tập', personal: 'Cá nhân', other: 'Khác' };

// ---------- điều hướng + URL ----------
export const TABS = {
  overview: { label: 'Tổng quan', keys: ['q', 'g', 'sort', 'f'] },
  kanban: { label: 'Kanban', keys: ['p', 'q', 'bugs', 'm'] },
  roadmap: { label: 'Lộ trình & ý tưởng', keys: ['p'] },
  agents: { label: 'Agent & report', keys: ['p'] },
  repos: { label: 'Repo & đồng bộ', keys: [] },
  quality: { label: 'Chất lượng', keys: ['p'] },
  docs: { label: 'Tài liệu', keys: ['p', 'q', 'doc'] },
  studio: { label: 'Studio', keys: ['d', 'sec'] },
  releases: { label: 'Phát hành', keys: [] },
  profile: { label: 'Hồ sơ', keys: [] },
  insights: { label: 'Thống kê', keys: ['from', 'to', 'slug', 'camp'] },
  activity: { label: 'Nhật ký', keys: ['q', 'act', 'actor', 'from', 'to'] },
  settings: { label: 'Cài đặt', keys: [] }
};
// URL dạng #/kanban?p=p-happy&q=loc&bugs=1 — tải lại/chia sẻ link quay về đúng chỗ; Back/Forward hoạt động.
export const view = { tab: 'overview', p: null, qs: {}, bugs: '', m: '', g: '', sort: '', f: '', doc: '', d: '', sec: '', insFrom: '', insTo: '', actFrom: '', actTo: '', slug: '', camp: '', act: '', actor: '', bugFilter: '', pages: {} };
const dateKey = (tab, k) => (tab === 'insights' ? (k === 'from' ? 'insFrom' : 'insTo') : (k === 'from' ? 'actFrom' : 'actTo'));
export function readHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const tab = TABS[path] ? path : 'overview', sp = new URLSearchParams(qs || '');
  view.tab = tab;
  for (const k of TABS[tab].keys) {
    const v = sp.get(k) || '';
    if (k === 'q') view.qs[tab] = v;
    else if (k === 'p') { if (v) view.p = v; }
    else if (k === 'from' || k === 'to') view[dateKey(tab, k)] = v;
    else view[k] = v;
  }
}
export function writeHash(replace = false) {
  const sp = new URLSearchParams();
  for (const k of TABS[view.tab].keys) {
    const v = k === 'q' ? view.qs[view.tab] : (k === 'from' || k === 'to') ? view[dateKey(view.tab, k)] : view[k];
    if (v) sp.set(k, v);
  }
  const h = '#/' + view.tab + (sp.toString() ? '?' + sp : '');
  if (location.hash !== h) history[replace ? 'replaceState' : 'pushState'](null, '', h);
}
export function switchTab(name, { push = true } = {}) {
  view.tab = name;
  if (push) view.pages = {};
  $$('.tabs [role=tab]').forEach(b => { const on = b.dataset.tab === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  $$('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + name));
  if (push) writeHash();
  document.title = TABS[name].label + ' · DevOrbit';
  return render();
}
export const RENDER = {}; // app.js đăng ký hàm vẽ của từng tab
export const render = () => load($('#tab-' + view.tab), RENDER[view.tab]);
$$('.tabs [role=tab]').forEach(b => {
  b.innerHTML = `${icon(b.dataset.tab)}<span>${esc(TABS[b.dataset.tab].label)}</span>`;
  b.addEventListener('click', () => switchTab(b.dataset.tab));
});
// Danh sách tab: mũi tên lên/xuống/trái/phải, Home/End (roving tabindex).
$('.tabs').addEventListener('keydown', e => {
  const list = $$('.tabs [role=tab]'), i = list.indexOf(document.activeElement);
  if (i < 0) return;
  const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  let n = null;
  if (k) n = (i + k + list.length) % list.length; else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = list.length - 1;
  if (n == null) return;
  e.preventDefault(); list[n].focus(); switchTab(list[n].dataset.tab);
});
export const wide = matchMedia('(min-width: 960px)');
export const orient = () => $('.tabs').setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
wide.addEventListener?.('change', orient); orient();
addEventListener('popstate', () => { if (!api.authed || $('#mainView').hidden) return; readHash(); switchTab(view.tab, { push: false }); });
// Ủy quyền chung trong vùng nội dung: đổi dự án, phân trang.
$('#content').addEventListener('change', e => {
  if (e.target.matches('[data-projpick]')) { view.p = e.target.value; view.pages = {}; view.doc = ''; view.m = ''; writeHash(); render(); }
});
$('#content').addEventListener('click', e => {
  const b = e.target.closest('[data-page]');
  if (b) { view.pages[b.dataset.page] = Number(b.dataset.to); render(); }
});

// ---------- đăng nhập / phiên ----------
export function logout() {
  api.authed = false; dirtyProjects();
  api.drafts = null; api.items = null; api.focusId = null; view.bugFilter = '';
  lsKeys().filter(k => k.startsWith(BACKUP)).forEach(k => lsDel(k));
  $('#mainView').hidden = true; $('#loginView').hidden = false;
  $('#logoutBtn').hidden = true; $('#publicLink').hidden = true;
  const dl = $('#demoLabel'); if (dl) dl.hidden = true;
  const tok = $('#token'); if (tok) tok.value = '';
  const cb = $('#cmdBtn'); if (cb) cb.hidden = true;
  const cd = $('#cmdDlg'); if (cd?.open) cd.close();
  $$('.tab').forEach(s => { s.dataset.ready = ''; s.innerHTML = ''; });
}
export async function doLogout() {
  try { await req('POST', '/auth/logout'); } catch { /* phiên có thể hết rồi */ }
  logout();
}
// ---------- trường nhập có nhãn + bộ đếm ký tự ----------
export function fld(id, label, { type = 'text', value = '', max, rows, hint, options, wide, placeholder, min, data = true } = {}) {
  const desc = [hint ? id + '-h' : '', max ? id + '-c' : ''].filter(Boolean).join(' ');
  const attrs = `id="${id}"${data ? ' data-f' : ''}${max && type !== 'number' ? ` maxlength="${max}"` : ''}${placeholder ? ` placeholder="${esc(placeholder)}"` : ''}${desc ? ` aria-describedby="${desc}"` : ''}`;
  let ctl;
  if (type === 'textarea') ctl = `<textarea ${attrs} rows="${rows || 3}">${esc(value ?? '')}</textarea>`;
  else if (type === 'select') ctl = `<select ${attrs}>${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else ctl = `<input ${attrs} type="${type}" value="${esc(value ?? '')}"${min != null ? ` min="${min}" step="1"` : ''} autocomplete="off">`;
  return `<div class="field${wide ? ' wide' : ''}"><label for="${id}">${esc(label)}</label>${ctl}
    ${max ? `<span class="counter" id="${id}-c" data-max="${max}">0/${max}</span>` : ''}${hint ? `<p class="hint" id="${id}-h">${esc(hint)}</p>` : ''}</div>`;
}
export function updateCounter(input) {
  const c = $('#' + CSS.escape(input.id) + '-c');
  if (!c || !c.dataset.max) return;
  const n = input.value.length, max = Number(c.dataset.max);
  c.textContent = `${n}/${max}`; c.classList.toggle('over', n > max);
}
const boundCounterRoots = new WeakSet();
export function bindCounters(root) {
  $$('[maxlength]', root).forEach(updateCounter);
  if (boundCounterRoots.has(root)) return;
  boundCounterRoots.add(root);
  root.addEventListener('input', e => { if (e.target.id) updateCounter(e.target); });
}
