// DevOrbit · apps/admin · Developer Workbench (Pha 5) — vanilla, 0 dependency
// Mọi thao tác qua /api/admin bằng cookie phiên HttpOnly (JS không đọc được token). Chỉ dữ liệu của chủ sở hữu hiện tại.
// API ở origin khác (hiếm): khai báo <meta name="devorbit-api" content="https://api…"> — gửi kèm cookie (credentials).
// CSP: không dùng thuộc tính style nội tuyến — độ rộng thanh biểu đồ đặt qua CSSOM (el.style.width), mọi trình bày ở app.css.
// Không dùng hộp hỏi gốc của trình duyệt: mọi câu hỏi dùng <dialog> (nhãn, kiểm tra, giữ focus; Esc = hủy hẳn, không gửi gì).
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const api = { base: ($('meta[name="devorbit-api"]')?.content || '').replace(/\/+$/, ''), authed: false, settings: null, projectsP: null, projectsAt: 0 };
localStorage.removeItem('devorbit-token'); // bản cũ lưu token ở đây (trước Pha 1) — dọn đi
const BACKUP = 'devorbit:draft:';
const THEME_KEY = 'devorbit-admin-theme'; // tách khỏi 'devorbit-theme' của trang công khai (cùng origin khi chạy local)

// ---------- icon SVG nội tuyến (thay emoji) ----------
const ICONS = {
  overview: '<rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>',
  kanban: '<rect x="2" y="2.5" width="3.2" height="11" rx="1"/><rect x="6.4" y="2.5" width="3.2" height="7" rx="1"/><rect x="10.8" y="2.5" width="3.2" height="9" rx="1"/>',
  roadmap: '<path d="M3.5 14.5v-13M3.5 2.5h8l-1.8 2.75L11.5 8h-8"/>',
  agents: '<rect x="3" y="5" width="10" height="8" rx="2"/><path d="M8 2.5V5M6 9h.01M10 9h.01M1.5 8.5v2M14.5 8.5v2"/>',
  repos: '<circle cx="4.5" cy="3.5" r="1.5"/><circle cx="4.5" cy="12.5" r="1.5"/><circle cx="11.5" cy="5" r="1.5"/><path d="M4.5 5v6M11.5 6.5c0 2.5-7 2-7 4.5"/>',
  quality: '<path d="M8 1.5 2.75 3.5v4c0 3.1 2.2 5.4 5.25 7 3.05-1.6 5.25-3.9 5.25-7v-4z"/><path d="m5.6 8 1.7 1.7 3.2-3.4"/>',
  docs: '<path d="M4 1.5h5.5l3 3v10h-8.5z"/><path d="M9.5 1.5v3h3M6 8h4.5M6 11h4.5"/>',
  studio: '<path d="M10.8 2.2a1.5 1.5 0 0 1 2.1 2.1L5.5 11.7l-3 .8.8-3z"/><path d="M9.5 3.5l2.1 2.1"/>',
  insights: '<path d="M2 14h12M4.5 11.5V8M8 11.5V4M11.5 11.5V6.5"/>',
  settings: '<path d="M2 4h4.5M9.5 4H14M2 12h7.5M12.5 12H14M2 8h1.5M6.5 8H14"/><circle cx="8" cy="4" r="1.5"/><circle cx="11" cy="12" r="1.5"/><circle cx="5" cy="8" r="1.5"/>',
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
  clock: '<circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.5 1.5"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${ICONS[n] || ''}</svg>`;

// ---------- tiện ích ----------
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// So khớp không dấu: "lọc" = "loc", "Đ" = "d".
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const when = iso => iso ? `<time datetime="${esc(iso)}">${esc(String(iso).slice(0, 16).replace('T', ' '))}</time>` : '—';
const today = () => new Date().toISOString().slice(0, 10);
const LOADING = '<div class="loading" role="status" aria-label="Đang tải"><i></i><i></i><i></i></div>';
const emptyHtml = (title, hint = '') => `<div class="empty"><p><b>${esc(title)}</b></p>${hint ? `<p class="note">${esc(hint)}</p>` : ''}</div>`;
const failHtml = msg => `<div class="failed" role="alert"><p>${icon('alert')} Không tải được: ${esc(msg)}</p><button type="button" data-retry>${icon('refresh')} Thử lại</button></div>`;

// Trạng thái mạng (Q09): luôn thấy rõ khi đang mất kết nối.
function netStatus() { const n = $('#netStatus'); if (n) n.hidden = navigator.onLine !== false; }
addEventListener('online', netStatus); addEventListener('offline', netStatus); netStatus();
addEventListener('unhandledrejection', e => { if (e.reason?.message) flash(e.reason.message, false); });

async function req(method, path, body, { idempotencyKey, ifMatch } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (ifMatch != null) headers['If-Match'] = String(ifMatch);
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  let r;
  for (let attempt = 0; ; attempt++) {
    try {
      r = await fetch(api.base + '/api/admin' + path, { method, headers, body: body ? JSON.stringify(body) : undefined, credentials: api.base ? 'include' : 'same-origin' });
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
const conflictMsg = (e, what) => e.status === 409 ? `${what} đã được sửa ở nơi khác — KHÔNG ghi đè. Tải lại để xem bản mới.` : e.message;

// Thông báo: góc trên phải, dưới thanh đầu — không che thanh thao tác ở đáy.
function flash(msg, ok = true) {
  const f = $('#flash');
  f.textContent = msg; f.className = 'toast' + (ok ? '' : ' bad'); f.hidden = !msg;
  f.setAttribute('aria-live', ok ? 'polite' : 'assertive');
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { f.hidden = true; }, ok ? 5000 : 9000);
}

// ---------- giao diện sáng/tối ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
const themePref = () => { const s = localStorage.getItem(THEME_KEY); return s === 'dark' || s === 'light' ? s : ''; };
function applyTheme() {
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
  localStorage.setItem(THEME_KEY, document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  applyTheme();
});
applyTheme();

// ---------- hộp thoại dùng chung ----------
function fieldHtml(f, prefix = 'dlg-') {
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
function ask({ title, text = '', fields = [], ok = 'Xác nhận', danger = false, extra = '' }) {
  const dlg = $('#dlg'), back = document.activeElement;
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
const confirmAsk = (title, text, ok, danger = true) => ask({ title, text, ok, danger });

// ---------- tải theo khu vực: đang tải / lỗi + Thử lại ----------
async function load(el, fn) {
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
function paged(key, list, size = 10) {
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
function projects(force = false) {
  if (force || !api.projectsP || Date.now() - api.projectsAt > 15000) {
    api.projectsAt = Date.now();
    api.projectsP = req('GET', '/projects').then(r => r.projects).catch(e => { api.projectsP = null; throw e; });
  }
  return api.projectsP;
}
const dirtyProjects = () => { api.projectsP = null; };
async function ensureProject() {
  const list = await projects();
  if (!list.some(p => p.id === view.p)) view.p = list[0]?.id || null;
  return list;
}
const projPicker = list => `<div class="field"><label for="projPick">Dự án</label><select id="projPick" data-projpick>${list.map(p =>
  `<option value="${esc(p.id)}"${p.id === view.p ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>`;
const GROUPS = { product: 'Sản phẩm', game: 'Game', study: 'Học tập', personal: 'Cá nhân' };

// ---------- điều hướng + URL ----------
const TABS = {
  overview: { label: 'Tổng quan', keys: ['q', 'g', 'sort', 'f'] },
  kanban: { label: 'Kanban', keys: ['p', 'q', 'bugs'] },
  roadmap: { label: 'Lộ trình & ý tưởng', keys: ['p'] },
  agents: { label: 'Agent & report', keys: ['p'] },
  repos: { label: 'Repo & đồng bộ', keys: [] },
  quality: { label: 'Chất lượng', keys: ['p'] },
  docs: { label: 'Tài liệu', keys: ['p', 'q', 'doc'] },
  studio: { label: 'Studio', keys: ['d', 'sec'] },
  insights: { label: 'Thống kê', keys: ['from', 'to', 'slug', 'camp'] },
  settings: { label: 'Cài đặt', keys: [] }
};
// URL dạng #/kanban?p=p-happy&q=loc&bugs=1 — tải lại/chia sẻ link quay về đúng chỗ; Back/Forward hoạt động.
const view = { tab: 'overview', p: null, qs: {}, bugs: '', g: '', sort: '', f: '', doc: '', d: '', sec: '', from: '', to: '', slug: '', camp: '', pages: {} };
function readHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const tab = TABS[path] ? path : 'overview', sp = new URLSearchParams(qs || '');
  view.tab = tab;
  for (const k of TABS[tab].keys) {
    const v = sp.get(k) || '';
    if (k === 'q') view.qs[tab] = v;
    else if (k === 'p') { if (v) view.p = v; }
    else view[k] = v;
  }
}
function writeHash(replace = false) {
  const sp = new URLSearchParams();
  for (const k of TABS[view.tab].keys) { const v = k === 'q' ? view.qs[view.tab] : view[k]; if (v) sp.set(k, v); }
  const h = '#/' + view.tab + (sp.toString() ? '?' + sp : '');
  if (location.hash !== h) history[replace ? 'replaceState' : 'pushState'](null, '', h);
}
function switchTab(name, { push = true } = {}) {
  view.tab = name;
  if (push) view.pages = {};
  $$('.tabs [role=tab]').forEach(b => { const on = b.dataset.tab === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  $$('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + name));
  if (push) writeHash();
  document.title = TABS[name].label + ' · DevOrbit';
  return render();
}
const render = () => load($('#tab-' + view.tab), RENDER[view.tab]);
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
const wide = matchMedia('(min-width: 960px)');
const orient = () => $('.tabs').setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
wide.addEventListener?.('change', orient); orient();
addEventListener('popstate', () => { if (!api.authed || $('#mainView').hidden) return; readHash(); switchTab(view.tab, { push: false }); });
// Ủy quyền chung trong vùng nội dung: đổi dự án, phân trang.
$('#content').addEventListener('change', e => {
  if (e.target.matches('[data-projpick]')) { view.p = e.target.value; view.pages = {}; view.doc = ''; writeHash(); render(); }
});
$('#content').addEventListener('click', e => {
  const b = e.target.closest('[data-page]');
  if (b) { view.pages[b.dataset.page] = Number(b.dataset.to); render(); }
});

// ---------- đăng nhập / phiên ----------
function logout() {
  api.authed = false; dirtyProjects();
  Object.keys(localStorage).filter(k => k.startsWith(BACKUP)).forEach(k => localStorage.removeItem(k));
  $('#mainView').hidden = true; $('#loginView').hidden = false;
  $('#logoutBtn').hidden = true; $('#publicLink').hidden = true;
  $$('.tab').forEach(s => { s.dataset.ready = ''; s.innerHTML = ''; });
}
async function doLogout() {
  try { await req('POST', '/auth/logout'); } catch { /* phiên có thể hết rồi */ }
  logout();
}
$('#logoutBtn').addEventListener('click', doLogout);
$('#loginForm').addEventListener('submit', e => { e.preventDefault(); loginWith($('#token').value.trim()); });
async function loginWith(token) {
  try {
    await req('POST', '/auth/login', { token }); // máy chủ đặt cookie HttpOnly; không lưu token phía JS
    api.authed = true;
    $('#loginErr').textContent = '';
    await enter();
  } catch (err) { $('#loginErr').textContent = err.message; }
}
// Google (M8): chỉ hiện nút khi máy chủ có GOOGLE_CLIENT_ID; tải thư viện GIS lúc cần, ID token gửi về máy chủ xác minh.
async function setupGoogle() {
  let cfg;
  try { cfg = await (await fetch(api.base + '/api/admin/auth/config')).json(); } catch { return; }
  $('#loginForm').hidden = !cfg.mockLogin;
  if (!cfg.googleClientId) return;
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onerror = () => { $('#loginErr').textContent = 'Không tải được nút Google (mạng hoặc trình chặn).'; };
  s.onload = () => {
    google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: r => loginWith(r.credential), use_fedcm_for_button: true });
    google.accounts.id.renderButton($('#gsiBtn'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'vi' });
    $('#gsiBox').hidden = false;
  };
  document.head.appendChild(s);
}
async function enter() {
  $('#loginView').hidden = true; $('#mainView').hidden = false;
  $('#logoutBtn').hidden = false;
  const s = api.settings = await req('GET', '/settings');
  if (s.demo) {
    // Có token/GitHub App thì repo là thật — không ghi "Chưa kết nối GitHub" sai sự thật.
    if (s.github && s.github.name !== 'mock') $('#demoLabel').textContent = 'Bản cục bộ · GitHub thật (chỉ đọc) · ' + s.github.name;
    $('#demoLabel').title = $('#demoLabel').textContent; $('#demoLabel').hidden = false;
  }
  if (s.publicBaseUrl) { const a = $('#publicLink'); a.href = s.publicBaseUrl; a.innerHTML = icon('external'); a.hidden = false; }
  readHash();
  await switchTab(view.tab, { push: false });
}

// ==================== TỔNG QUAN (Q19) ====================
const KPI = [
  { key: 'review', count: 'pendingAcceptance', field: 'review', label: 'Chờ nghiệm thu', tab: 'kanban', chip: 'chờ nghiệm thu' },
  { key: 'blocked', count: 'blocked', field: 'blocked', label: 'Bị chặn', tab: 'kanban', chip: 'bị chặn' },
  { key: 'critical', count: 'p0p1', field: 'critical', label: 'Lỗi P0/P1', tab: 'quality', chip: 'lỗi P0/P1' },
  { key: 'ci', count: 'ciFailure', field: 'ciFailure', label: 'CI thất bại', tab: 'quality', chip: 'CI thất bại' },
  { key: 'stale', count: 'staleReports', field: 'staleReports', label: 'Report cũ (>24 giờ)', tab: 'agents', chip: 'report cũ' }
];
// Pha 6: khối cảnh báo vận hành (sync lỗi, dữ liệu cũ, link hỏng, backup cũ, artifact chưa qua smoke) từ GET /health.
function alertsHtml(h, idp) {
  if (!h) return '<p class="note alerts">Không đọc được sức khỏe hệ thống (GET /api/admin/health).</p>';
  if (!h.alerts.length) return `<p class="alerts ok" role="status"><span class="badge ok">Ổn</span> Không có cảnh báo vận hành · kiểm lúc ${when(h.at)}</p>`;
  return `<section class="alerts" aria-labelledby="${idp}AlH"><h2 id="${idp}AlH">Cảnh báo vận hành (${h.alerts.length})</h2><ul class="plain">${h.alerts.map(a =>
    `<li class="alert-item ${a.level === 'bad' ? 'bad' : 'warn'}" data-alert="${esc(a.id)}"><span class="badge ${a.level === 'bad' ? 'bad' : 'warn'}">${a.level === 'bad' ? 'Lỗi' : 'Cảnh báo'}</span>
      <span class="grow"><b>${esc(a.text)}</b><br><span class="note">Cách xử lý: ${esc(a.action)}</span></span></li>`).join('')}</ul></section>`;
}

async function renderOverview(el) {
  const [ov, list, health] = await Promise.all([req('GET', '/overview'), projects(true), req('GET', '/health').catch(() => null)]);
  const groups = [...new Set(list.map(p => p.group_type).filter(Boolean))];
  el.innerHTML = `
    <div class="page-head"><h1>Tổng quan</h1>
      <span class="note">Đồng bộ mới nhất: ${ov.syncedAt ? when(ov.syncedAt) : 'chưa đồng bộ'} · Nguồn: ${esc(ov.source.repos)}</span></div>
    ${alertsHtml(health, 'ov')}
    <div class="kpis" role="group" aria-label="Chỉ số — bấm để lọc dự án">${KPI.map(k => {
      const n = ov.counts[k.count] ?? 0;
      return `<button type="button" class="kpi${n ? ' alert' : ''}" data-kpi="${k.key}" aria-pressed="${view.f === k.key}"><b>${n}</b><span>${esc(k.label)}</span></button>`;
    }).join('')}</div>
    <div class="cols"><section class="card" aria-labelledby="ovProj">
      <header><h2 id="ovProj">Dự án</h2><span class="note" id="ovCount" role="status"></span></header>
      <div class="toolbar">
        <div class="field grow"><label for="ovQ">Tìm dự án</label><input id="ovQ" type="search" placeholder="Tên, mô tả… (gõ không dấu cũng được)" value="${esc(view.qs.overview || '')}"></div>
        <div class="field"><label for="ovG">Nhóm</label><select id="ovG"><option value="">Tất cả</option>${groups.map(g =>
          `<option value="${esc(g)}"${g === view.g ? ' selected' : ''}>${esc(GROUPS[g] || g)}</option>`).join('')}</select></div>
        <div class="field"><label for="ovSort">Sắp xếp</label><select id="ovSort">${[['', 'Ghim trước'], ['activity', 'Hoạt động gần nhất'], ['progress', 'Tiến độ thấp trước'], ['name', 'Tên A–Z']].map(([v, l]) =>
          `<option value="${v}"${v === view.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div id="ovList"></div></section>
      <div><section class="card"><h2>Hành động tiếp theo</h2>
        <p>${ov.nextStep ? `${esc(ov.nextStep.project)} · ${esc(ov.nextStep.title)}` : 'Chưa có việc đang làm'}</p></section>
      <section class="card"><h2>Hoạt động gần đây</h2>${ov.activity.length ? `<ul class="plain">${ov.activity.map(a =>
        `<li><b>${esc(a.action)}</b><span>${esc(a.subject || '')}</span><span class="note">${esc(a.actor)} · ${when(a.at)}</span></li>`).join('')}</ul>`
        : emptyHtml('Chưa có hoạt động', 'Thao tác của bạn và agent sẽ hiện ở đây.')}</section></div></div>`;
  const draw = () => {
    const q = fold(view.qs.overview || ''), k = KPI.find(x => x.key === view.f);
    let ps = list.filter(p => (!q || fold(`${p.name} ${p.description || ''} ${p.group_type}`).includes(q))
      && (!view.g || p.group_type === view.g) && (!k || (p[k.field] || 0) > 0));
    const pct = p => p.progress?.percent ?? -1;
    const sorts = {
      '': (a, b) => (b.star || 0) - (a.star || 0) || a.name.localeCompare(b.name, 'vi'),
      activity: (a, b) => String(b.lastActivity || '').localeCompare(String(a.lastActivity || '')),
      progress: (a, b) => pct(a) - pct(b),
      name: (a, b) => a.name.localeCompare(b.name, 'vi')
    };
    ps = ps.sort(sorts[view.sort] || sorts['']);
    $('#ovCount').textContent = `Đang hiện ${ps.length}/${list.length} dự án` + (k ? ` · lọc: ${k.label}` : '');
    $('#ovList').innerHTML = ps.length ? `<div class="proj-grid">${ps.map(p => projCard(p, k)).join('')}</div>`
      : emptyHtml('Không có dự án khớp bộ lọc', k ? `Không dự án nào có "${k.label}". Bấm lại ô chỉ số để bỏ lọc.` : 'Thử bỏ bớt điều kiện tìm/lọc.');
  };
  draw();
  let t;
  $('#ovQ').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { view.qs.overview = e.target.value.trim(); writeHash(true); draw(); }, 150); });
  $('#ovG').addEventListener('change', e => { view.g = e.target.value; writeHash(true); draw(); });
  $('#ovSort').addEventListener('change', e => { view.sort = e.target.value; writeHash(true); draw(); });
  el.onclick = async e => {
    const kb = e.target.closest('[data-kpi]');
    if (kb) {
      view.f = view.f === kb.dataset.kpi ? '' : kb.dataset.kpi; writeHash();
      $$('[data-kpi]', el).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kpi === view.f)));
      return draw();
    }
    const open = e.target.closest('[data-open]');
    if (open) { view.p = open.dataset.proj; view.qs[open.dataset.open] = ''; view.bugs = ''; return switchTab(open.dataset.open); }
    const pin = e.target.closest('[data-pin]');
    if (pin) {
      const p = list.find(x => x.id === pin.dataset.pin);
      try {
        const r = await req('PATCH', '/projects/' + p.id, { star: p.star ? 0 : 1 }, { ifMatch: p.revision });
        p.star = p.star ? 0 : 1; p.revision = r.revision; dirtyProjects();
        flash(p.star ? 'Đã ghim ' + p.name : 'Đã bỏ ghim ' + p.name); draw();
        $(`[data-pin="${CSS.escape(p.id)}"]`, el)?.focus();
      } catch (e2) { flash(conflictMsg(e2, 'Dự án'), false); if (e2.status === 409) render(); }
    }
  };
}
function projCard(p, k) {
  const pct = p.progress?.percent;
  const chips = KPI.filter(x => p[x.field] > 0).map(x =>
    `<span class="badge ${x.key === 'review' ? 'info' : x.key === 'stale' ? 'warn' : 'bad'}">${p[x.field]} ${esc(x.chip)}</span>`).join('');
  const go = [['kanban', 'Kanban'], ['roadmap', 'Lộ trình'], ['quality', 'Chất lượng'], ['agents', 'Agent']];
  return `<article class="card proj">
    <div class="head"><h3>${esc(p.name)}</h3>
      <button type="button" class="ghost sm pin" data-pin="${esc(p.id)}" aria-pressed="${!!p.star}" aria-label="${p.star ? 'Bỏ ghim' : 'Ghim'} ${esc(p.name)}" title="${p.star ? 'Bỏ ghim' : 'Ghim lên đầu'}">${icon('pin')}</button></div>
    <div class="chips"><span class="pill">${esc(GROUPS[p.group_type] || p.group_type || '—')}</span>${chips}</div>
    <progress max="100" value="${pct ?? 0}" aria-label="Tiến độ ${esc(p.name)}: ${pct == null ? 'chưa có việc' : pct + '%'}"></progress>
    <p class="note">${pct == null ? 'Chưa có việc tính tiến độ' : `Tiến độ ${pct}%`} · ${p.repoCount || 0} repo · hoạt động ${when(p.lastActivity)}</p>
    ${p.description ? `<p class="note">${esc(p.description)}</p>` : ''}
    <div class="foot">${go.map(([t, l]) => `<button type="button" class="sm${k && k.tab === t ? ' primary' : ''}" data-open="${t}" data-proj="${esc(p.id)}">${l}</button>`).join('')}</div>
  </article>`;
}

// ==================== KANBAN (Q06 Q09) ====================
const STATES = ['todo', 'doing', 'review', 'blocked', 'accepted'];
const STATE_LABEL = { todo: 'Cần làm', doing: 'Đang làm', review: 'Chờ nghiệm thu', blocked: 'Bị chặn', accepted: 'Đã nghiệm thu', cancelled: 'Đã hủy' };
async function renderKanban(el) {
  const list = await ensureProject();
  if (!view.p) { el.innerHTML = `<div class="page-head"><h1>Kanban</h1></div>${emptyHtml('Chưa có dự án', 'Nhập repo ở tab Repo & đồng bộ rồi gắn vào dự án.')}`; return; }
  const pid = view.p, q = view.qs.kanban || '';
  const items = await req('GET', `/projects/${pid}/items`);
  const all = items.board.flatMap(c => c.items);
  api.items = new Map(all.map(i => [i.id, i]));
  const isBug = i => (i.labels || []).some(l => /^(bug|lỗi|loi)$/i.test(l)) || /^\s*\[?(bug|lỗi)\]?\b/i.test(i.title);
  const match = i => (!q || fold(i.title + ' ' + (i.labels || []).join(' ')).includes(fold(q))) && (!view.bugs || isBug(i));
  let shown = 0, total = 0;
  const cols = STATES.map(st => {
    const all2 = items.board.find(b => b.state === st)?.items || [], vis = all2.filter(match);
    shown += vis.length; total += all2.length;
    return `<div class="col" data-state="${st}" role="group" aria-label="${STATE_LABEL[st]}: ${vis.length} việc">
      <h3>${STATE_LABEL[st]} <span class="n">${vis.length === all2.length ? all2.length : vis.length + '/' + all2.length}</span></h3>
      ${vis.map(i => cardHtml(i, st)).join('') || '<p class="note">Trống</p>'}</div>`;
  }).join('');
  const cancelled = (items.board.find(b => b.state === 'cancelled')?.items || []).filter(match);
  el.innerHTML = `
    <div class="page-head"><h1>Kanban</h1><span class="pill">Tiến độ ${items.progress.percent ?? 0}%</span></div>
    <div class="toolbar">${projPicker(list)}
      <div class="field grow"><label for="kFilter">Lọc việc</label><input id="kFilter" type="search" placeholder="Gõ không dấu cũng được, Enter để lọc" value="${esc(q)}"></div>
      <label class="check"><input id="kBugs" type="checkbox"${view.bugs ? ' checked' : ''}> Chỉ lỗi</label>
      <span class="note" role="status">Đang hiện ${shown}/${total} việc</span></div>
    <p id="kHelp" class="note">Bàn phím: ←/→ chọn thẻ, Shift+←/→ chuyển thẻ sang cột bên cạnh. Cảm ứng: dùng ô "Chuyển sang" trên thẻ. Chặn, hủy, nghiệm thu và mở lại đều hỏi lý do/bằng chứng.</p>
    <div class="board" id="board">${cols}</div>
    ${cancelled.length ? `<details class="card"><summary>Đã hủy (${cancelled.length}) — không tính vào tiến độ</summary><ul class="plain">${cancelled.map(i =>
      `<li><span>${esc(i.title)}</span><span class="note">${esc(i.cancel_reason || '')}</span>
        <button type="button" class="sm" data-reopen="${esc(i.id)}">Mở lại (về Cần làm)</button></li>`).join('')}</ul></details>` : ''}
    <section class="card"><h2>Thêm việc</h2>
      <div class="fields three">
        <div class="field wide"><label for="itemTitle">Tên việc</label><input id="itemTitle" maxlength="200"></div>
        <div class="field"><label for="itemWeight">Trọng số</label><select id="itemWeight">${[1, 2, 3, 5, 8, 13].map(w => `<option value="${w}">${w}</option>`).join('')}</select></div>
        <div class="field"><label for="itemLabels">Nhãn</label><input id="itemLabels" placeholder="bug, ui" aria-describedby="itemLabelsH"><p class="hint" id="itemLabelsH">Cách nhau dấu phẩy; nhãn "bug" hiện ở bộ lọc Chỉ lỗi.</p></div>
        <div class="field"><label for="itemDeps">Phụ thuộc</label><input id="itemDeps" placeholder="i-1,i-2" aria-describedby="itemDepsH"><p class="hint" id="itemDepsH">Mã việc phải xong trước, cách nhau dấu phẩy.</p></div>
      </div>
      <div class="row"><button type="button" id="itemAdd" class="primary">${icon('plus')} Thêm việc</button></div></section>`;

  const board = $('#board');
  let dragging = null;
  board.addEventListener('dragstart', e => { dragging = e.target.closest('.card-item')?.dataset.id || null; });
  board.addEventListener('dragover', e => { e.preventDefault(); $$('.col', board).forEach(c => c.classList.toggle('drop', c === e.target.closest('.col'))); });
  board.addEventListener('dragend', () => $$('.col', board).forEach(c => c.classList.remove('drop')));
  board.addEventListener('drop', e => {
    e.preventDefault(); $$('.col', board).forEach(c => c.classList.remove('drop'));
    const col = e.target.closest('.col');
    if (col && dragging) moveItem(dragging, col.dataset.state);
  });
  board.addEventListener('keydown', e => {
    const card = e.target.closest('.card-item');
    if (!card || e.target.tagName === 'SELECT') return;
    if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const to = STATES[STATES.indexOf(card.closest('.col').dataset.state) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (to) moveItem(card.dataset.id, to);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const cards = $$('.card-item', board), ix = cards.indexOf(card);
      cards[e.key === 'ArrowRight' ? Math.min(cards.length - 1, ix + 1) : Math.max(0, ix - 1)]?.focus();
    }
    if (e.key === 'Enter' && e.target === card) card.classList.toggle('selected');
  });
  board.addEventListener('change', e => { const s = e.target.closest('select.move'); if (s) moveItem(s.dataset.move, s.value, s); });
  if (api.focusId) { $(`.card-item[data-id="${CSS.escape(api.focusId)}"]`, board)?.focus(); api.focusId = null; }
  const refilter = () => { view.qs.kanban = $('#kFilter').value.trim(); view.bugs = $('#kBugs').checked ? '1' : ''; writeHash(true); };
  $('#kFilter').addEventListener('change', () => { refilter(); render(); });
  $('#kFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); refilter(); render().then(() => $('#kFilter')?.focus()); } });
  $('#kBugs').addEventListener('change', () => { refilter(); render().then(() => $('#kBugs')?.focus()); });
  $$('[data-reopen]', el).forEach(b => b.addEventListener('click', () => moveItem(b.dataset.reopen, 'todo')));
  $('#itemAdd').addEventListener('click', async () => {
    const title = $('#itemTitle').value.trim();
    if (!title) { flash('Thiếu tên việc', false); return $('#itemTitle').focus(); }
    const split = s => s.split(',').map(x => x.trim()).filter(Boolean);
    const body = { title, weight: Number($('#itemWeight').value), labels: split($('#itemLabels').value) };
    const deps = split($('#itemDeps').value);
    if (deps.length) body.dependencies = deps;
    try { await req('POST', `/projects/${pid}/items`, body); dirtyProjects(); flash('Đã thêm việc'); render(); }
    catch (e2) { flash(e2.message, false); }
  });
}
function cardHtml(i, st) {
  const labels = (i.labels || []).map(l => `<span class="pill">${esc(l)}</span>`).join('');
  return `<div class="card-item" draggable="true" tabindex="0" data-id="${esc(i.id)}" data-rev="${i.revision}" aria-describedby="kHelp">
    <b>${esc(i.title)}</b>
    <div class="meta"><span class="mono">${esc(i.id)}</span><span>w${i.weight}</span>${labels}${i.evidence ? `<span class="badge ok">${icon('check')} có bằng chứng</span>` : ''}</div>
    ${i.blocked_reason && st === 'blocked' ? `<p class="reason">${icon('block')}<span>${esc(i.blocked_reason)}${i.handler ? ' · xử lý: ' + esc(i.handler) : ''}</span></p>` : ''}
    <select class="move" data-move="${esc(i.id)}" aria-label="Chuyển «${esc(i.title)}» sang">${[...STATES, 'cancelled'].map(s =>
      `<option value="${s}"${s === st ? ' selected' : ''}>${STATE_LABEL[s]}</option>`).join('')}</select></div>`;
}
// Chuyển cột: blocked/cancelled cần lý do, accepted cần bằng chứng + người nghiệm thu, mở lại từ accepted cần lý do (Q05).
async function moveItem(id, to, select) {
  const item = api.items.get(id);
  if (!item || item.state === to) return;
  const body = { state: to };
  let a = true;
  if (to === 'blocked') {
    a = await ask({ title: `Chặn «${item.title}»`, ok: 'Chuyển sang Bị chặn', fields: [
      { name: 'blockedReason', label: 'Lý do bị chặn', type: 'textarea', required: true, max: 500 },
      { name: 'handler', label: 'Ai/việc gì gỡ chặn', hint: 'Tùy chọn', max: 120 }] });
    if (a) { body.blockedReason = a.blockedReason; if (a.handler) body.handler = a.handler; }
  } else if (to === 'cancelled') {
    a = await ask({ title: `Hủy «${item.title}»`, ok: 'Hủy việc', danger: true, text: 'Việc hủy rời mẫu số tiến độ, lý do được ghi lịch sử.',
      fields: [{ name: 'cancelReason', label: 'Lý do hủy', type: 'textarea', required: true, max: 500 }] });
    if (a) body.cancelReason = a.cancelReason;
  } else if (to === 'accepted') {
    a = await ask({ title: `Nghiệm thu «${item.title}»`, ok: 'Nghiệm thu', fields: [
      { name: 'evidence', label: 'Bằng chứng', type: 'textarea', required: true, max: 1000, hint: 'Link PR/commit, tên test, ảnh hay video kiểm thử…' },
      { name: 'reviewer', label: 'Người nghiệm thu', required: true, max: 80, value: api.settings?.session?.name || '' }] });
    if (a) { body.evidence = a.evidence; body.reviewer = a.reviewer; }
  } else if (item.state === 'accepted') {
    a = await ask({ title: `Mở lại «${item.title}»`, ok: 'Mở lại', text: 'Mở lại việc đã nghiệm thu làm giảm tiến độ.',
      fields: [{ name: 'reopenReason', label: 'Lý do mở lại', type: 'textarea', required: true, max: 500 }] });
    if (a) body.reopenReason = a.reopenReason;
  }
  if (!a) { if (select) select.value = item.state; flash('Đã hủy thao tác — không có gì thay đổi'); return; }
  try {
    await req('PATCH', `/items/${id}`, body, { ifMatch: item.revision });
    flash(`Đã chuyển «${item.title}» → ${STATE_LABEL[to]}`);
    api.focusId = id; dirtyProjects(); render();
  } catch (e) {
    if (e.status === 409) { flash('Thẻ đã đổi ở nơi khác (If-Match) — đã tải lại', false); render(); return; }
    if (select) select.value = item.state;
    flash(e.message, false);
  }
}

// ==================== LỘ TRÌNH: mốc + ý tưởng ====================
async function renderRoadmap(el) {
  const list = await ensureProject();
  if (!view.p) { el.innerHTML = emptyHtml('Chưa có dự án'); return; }
  const pid = view.p;
  const [ms, ideas] = await Promise.all([req('GET', `/projects/${pid}/milestones`), req('GET', `/projects/${pid}/ideas`)]);
  const ord = m => (m.status === 'done' ? '1' : '0') + (m.due || '9999');
  ms.sort((a, b) => ord(a).localeCompare(ord(b)));
  el.innerHTML = `
    <div class="page-head"><h1>Lộ trình & ý tưởng</h1></div>
    <div class="toolbar">${projPicker(list)}</div>
    <div class="cols"><section class="card" aria-labelledby="msH"><header><h2 id="msH">Mốc</h2><span class="note">${ms.filter(m => m.status !== 'done').length} đang mở</span></header>
      ${ms.length ? `<ul class="plain">${ms.map(m => {
        const pct = m.progress?.percent, late = m.status !== 'done' && m.due && m.due < today();
        return `<li><div class="grow"><b>${esc(m.title)}</b>
          <div class="row note"><span class="badge ${m.status === 'done' ? 'ok' : 'info'}">${m.status === 'done' ? 'Đã xong' : 'Đang mở'}</span>
            <span>${icon('clock')} Hạn: ${m.due ? esc(m.due) : 'chưa đặt'}</span>${late ? '<span class="badge bad">Quá hạn</span>' : ''}
            <span>${pct == null ? 'chưa có việc' : pct + '%'}</span></div>
          <progress max="100" value="${pct ?? 0}" aria-label="Tiến độ mốc ${esc(m.title)}"></progress></div>
          <button type="button" class="sm" data-ms-edit="${esc(m.id)}">Sửa</button>
          <button type="button" class="sm" data-ms-toggle="${esc(m.id)}">${m.status === 'done' ? 'Mở lại' : 'Đóng mốc'}</button></li>`;
      }).join('')}</ul>` : emptyHtml('Chưa có mốc', 'Thêm mốc với hạn chót để theo dõi tiến độ theo đợt.')}
      <h3>Thêm mốc</h3>
      <div class="fields two"><div class="field"><label for="msTitle">Tên mốc</label><input id="msTitle" maxlength="160"></div>
        <div class="field"><label for="msDue">Hạn chót</label><input id="msDue" type="date"></div></div>
      <div class="row"><button type="button" id="msAdd" class="primary">${icon('plus')} Thêm mốc</button></div></section>
    <section class="card" aria-labelledby="ideaH"><h2 id="ideaH">Ý tưởng</h2>
      <div class="field"><label for="ideaTitle">Ý tưởng mới</label><input id="ideaTitle" maxlength="200"></div>
      <div class="row"><button type="button" id="ideaAdd" class="primary">Lưu ý tưởng</button><button type="button" id="ideaToBacklog">Lưu + vào backlog</button></div>
      ${ideas.length ? `<ul class="plain">${ideas.map(i => `<li><span class="grow">${esc(i.title)}</span>
        ${i.state === 'backlog' ? '<span class="badge ok">Đã vào backlog</span>' : `<span class="pill">mới</span><button type="button" class="sm" data-idea="${esc(i.id)}">Vào backlog</button>`}</li>`).join('')}</ul>`
        : emptyHtml('Chưa có ý tưởng', 'Ghi nhanh ý tưởng; khi chắc chắn thì chuyển thành việc trong backlog.')}</section></div>`;
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.msToggle) {
        const m = ms.find(x => x.id === b.dataset.msToggle), next = m.status === 'done' ? 'open' : 'done';
        await req('PATCH', `/milestones/${m.id}`, { status: next }, { ifMatch: m.revision });
        flash(next === 'done' ? 'Đã đóng mốc ' + m.title : 'Đã mở lại mốc ' + m.title); render();
      } else if (b.dataset.msEdit) {
        const m = ms.find(x => x.id === b.dataset.msEdit);
        const a = await ask({ title: 'Sửa mốc', ok: 'Lưu', fields: [
          { name: 'title', label: 'Tên mốc', required: true, value: m.title, max: 160 },
          { name: 'due', label: 'Hạn chót', type: 'date', value: m.due || '' }] });
        if (!a) return;
        await req('PATCH', `/milestones/${m.id}`, { title: a.title, ...(a.due ? { due: a.due } : {}) }, { ifMatch: m.revision });
        flash('Đã lưu mốc'); render();
      } else if (b.dataset.idea) {
        const r = await req('POST', `/ideas/${b.dataset.idea}/to-backlog`, {});
        flash(r.duplicate ? 'Ý tưởng đã có trong backlog' : 'Ý tưởng đã vào backlog (' + r.itemId + ')'); dirtyProjects(); render();
      } else if (b.id === 'msAdd') {
        const t = $('#msTitle').value.trim();
        if (!t) { flash('Thiếu tên mốc', false); return $('#msTitle').focus(); }
        await req('POST', `/projects/${pid}/milestones`, { title: t, ...($('#msDue').value ? { due: $('#msDue').value } : {}) });
        flash('Đã thêm mốc'); render();
      } else if (b.id === 'ideaAdd' || b.id === 'ideaToBacklog') {
        const t = $('#ideaTitle').value.trim();
        if (!t) { flash('Thiếu nội dung ý tưởng', false); return $('#ideaTitle').focus(); }
        await req('POST', `/projects/${pid}/ideas`, { title: t, ...(b.id === 'ideaToBacklog' ? { toBacklog: true } : {}) });
        flash(b.id === 'ideaToBacklog' ? 'Đã lưu ý tưởng + tạo việc trong backlog' : 'Đã lưu ý tưởng'); render();
      }
    } catch (e2) { flash(conflictMsg(e2, 'Mốc'), false); if (e2.status === 409) render(); }
  };
}

// ==================== AGENT & REPORT (M3.1, Q07) ====================
const STALE = { fresh: ['ok', 'Mới'], stale: ['warn', 'Báo cáo cũ'], never: ['bad', 'Chưa báo cáo'] };
async function renderAgents(el) {
  const list = await ensureProject();
  if (!view.p) { el.innerHTML = emptyHtml('Chưa có dự án'); return; }
  const pid = view.p;
  const [agents, reps] = await Promise.all([req('GET', `/projects/${pid}/agents`), req('GET', `/projects/${pid}/reports`)]);
  const pending = reps.filter(r => r.review_state === 'pending'), done = reps.filter(r => r.review_state !== 'pending');
  const hist = paged('reports', done, 8);
  const repLine = r => `<li><div class="grow"><b>${esc(r.agent_name)}</b> <span class="badge ${r.status === 'done' || r.status === 'ok' ? 'ok' : r.status === 'blocked' ? 'bad' : 'info'}">${esc(r.status)}</span>
      ${r.review_state !== 'pending' ? `<span class="badge ${r.review_state === 'approved' ? 'ok' : 'bad'}">${r.review_state === 'approved' ? 'Đã duyệt' : 'Đã từ chối'}</span>` : ''}
      <p>${esc(r.summary)}</p><p class="note">${r.sha ? `<span class="sha">${esc(r.sha.slice(0, 10))}</span> · ` : ''}báo cáo ${when(r.reported_at)}</p>
      ${(r.checks?.length || r.blockers?.length || r.next?.length) ? `<details><summary>Chi tiết</summary>
        ${[['Kiểm tra', r.checks], ['Vướng mắc', r.blockers], ['Tiếp theo', r.next]].filter(([, v]) => v?.length).map(([h, v]) =>
          `<h4>${h}</h4><ul>${v.map(x => `<li>${esc(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>`).join('')}</details>` : ''}</div>
    ${r.review_state === 'pending' ? `<button type="button" class="sm primary" data-approve="${esc(r.id)}">Duyệt</button><button type="button" class="sm danger" data-reject="${esc(r.id)}">Từ chối</button>` : ''}</li>`;
  el.innerHTML = `
    <div class="page-head"><h1>Agent & report</h1></div>
    <div class="toolbar">${projPicker(list)}</div>
    <section class="card" aria-labelledby="agH"><header><h2 id="agH">Agent (${agents.length})</h2></header>
      ${agents.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Agent</th><th scope="col">Phạm vi</th><th scope="col">Nhánh · worktree</th><th scope="col">SHA</th><th scope="col">Prompt</th><th scope="col">Báo cáo cuối</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>${agents.map(a => {
          const [cls, lab] = STALE[a.staleState] || STALE.never;
          return `<tr><td><b>${esc(a.name)}</b><br><span class="pill">${esc(a.role || '—')}</span></td><td>${esc(a.scope || '—')}</td>
            <td>${esc(a.branch || '—')}${a.worktree ? `<br><span class="note mono">${esc(a.worktree)}</span>` : ''}</td>
            <td class="sha">${esc(a.sha ? a.sha.slice(0, 10) : '—')}</td><td>${a.promptVersion ? 'v' + a.promptVersion : '—'}</td>
            <td>${when(a.last_report_at)}<br><span class="badge ${cls}">${lab}</span> <span class="note">ngưỡng ${a.stale_hours || 24} giờ</span></td>
            <td class="actions"><button type="button" class="sm" data-agent-edit="${esc(a.id)}">Sửa</button><button type="button" class="sm" data-agent-prompt="${esc(a.id)}">Prompt</button></td></tr>`;
        }).join('')}</tbody></table></div>` : emptyHtml('Chưa có agent', 'Thêm agent để nhận report (POST /projects/:id/reports có Idempotency-Key).')}
      <p class="note">Không hiện "đang chạy" khi không có tín hiệu trực tiếp — chỉ thời điểm report cuối.</p>
      <h3>Thêm agent</h3>
      <div class="fields two"><div class="field"><label for="agentName">Tên agent</label><input id="agentName" maxlength="80"></div>
        <div class="field"><label for="agentRole">Vai trò</label><input id="agentRole" list="roleList" value="developer" maxlength="60">
          <datalist id="roleList"><option value="developer"><option value="reviewer"><option value="tester"><option value="designer"><option value="docs"></datalist></div></div>
      <div class="row"><button type="button" id="agentAdd" class="primary">${icon('plus')} Thêm agent</button></div></section>
    <section class="card" aria-labelledby="rpH"><h2 id="rpH">Report chờ nghiệm thu (${pending.length})</h2>
      ${pending.length ? `<ul class="plain">${pending.map(repLine).join('')}</ul>` : emptyHtml('Không có report chờ', 'Report mới từ agent sẽ hiện ở đây; report không tự duyệt.')}</section>
    <section class="card" aria-labelledby="rhH"><h2 id="rhH">Lịch sử report (${done.length})</h2>
      ${done.length ? `<ul class="plain">${hist.items.map(repLine).join('')}</ul>${hist.html}` : emptyHtml('Chưa có report đã xử lý')}</section>`;
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.approve || b.dataset.reject) {
        const r = reps.find(x => x.id === (b.dataset.approve || b.dataset.reject));
        if (b.dataset.reject && !await confirmAsk('Từ chối report?', `Report của ${r.agent_name}: "${r.summary.slice(0, 120)}"`, 'Từ chối')) return;
        await req('POST', `/reports/${r.id}/approve`, { approve: !!b.dataset.approve }, { ifMatch: r.revision }); // revision thật của report
        flash(b.dataset.approve ? 'Đã duyệt report' : 'Đã từ chối report'); dirtyProjects(); render();
      } else if (b.dataset.agentEdit) {
        const a = agents.find(x => x.id === b.dataset.agentEdit);
        const v = await ask({ title: 'Sửa agent ' + a.name, ok: 'Lưu', fields: [
          { name: 'name', label: 'Tên', required: true, value: a.name, max: 80 },
          { name: 'role', label: 'Vai trò', value: a.role || '', max: 60 },
          { name: 'scope', label: 'Phạm vi', value: a.scope || '', max: 200, hint: 'Thư mục/tính năng agent được giao' },
          { name: 'branch', label: 'Nhánh', value: a.branch || '', max: 120 },
          { name: 'worktree', label: 'Worktree', value: a.worktree || '', max: 200 },
          { name: 'sha', label: 'SHA đang làm', value: a.sha || '', pattern: '^[0-9a-fA-F]{7,40}$', patternMsg: 'SHA là 7–40 ký tự hex' },
          { name: 'staleHours', label: 'Ngưỡng báo cáo cũ (giờ)', type: 'number', required: true, value: a.stale_hours || 24, min: 1, maxNum: 720 }] });
        if (!v) return;
        const n = s => s || null;
        await req('PATCH', `/agents/${a.id}`, { name: v.name, role: n(v.role), scope: n(v.scope), branch: n(v.branch), worktree: n(v.worktree), sha: n(v.sha), staleHours: Number(v.staleHours) }, { ifMatch: a.revision });
        flash('Đã lưu agent'); render();
      } else if (b.dataset.agentPrompt) {
        const a = agents.find(x => x.id === b.dataset.agentPrompt);
        const hist2 = await req('GET', `/agents/${a.id}/prompts`);
        const v = await ask({ title: 'Prompt của ' + a.name, ok: `Lưu thành v${(hist2[0]?.version || 0) + 1}`,
          extra: hist2.length ? `<div class="prompt-history" tabindex="0" aria-label="Lịch sử prompt">${hist2.map(p =>
            `<p><b>v${p.version}</b> · ${when(p.created_at)}</p><pre>${esc(p.body)}</pre>`).join('')}</div>` : '<p class="note">Chưa có phiên bản prompt nào.</p>',
          fields: [{ name: 'body', label: 'Prompt mới (bản cũ được giữ nguyên)', type: 'textarea', rows: 8, required: true, max: 20000, value: hist2[0]?.body || '' }] });
        if (!v) return;
        const r = await req('POST', `/agents/${a.id}/prompts`, { body: v.body });
        flash('Đã lưu prompt v' + r.version); render();
      } else if (b.id === 'agentAdd') {
        const name = $('#agentName').value.trim();
        if (!name) { flash('Thiếu tên agent', false); return $('#agentName').focus(); }
        await req('POST', `/projects/${pid}/agents`, { name, role: $('#agentRole').value.trim() || 'developer', source: 'report' });
        flash('Đã thêm agent'); render();
      }
    } catch (e2) { flash(conflictMsg(e2, 'Bản ghi'), false); if (e2.status === 409) render(); }
  };
}

// ==================== REPO · ĐỒNG BỘ (Q03 Q04) ====================
async function renderRepos(el) {
  const [repos, available, list, jobs] = await Promise.all([
    req('GET', '/repos'),
    req('POST', '/repos/import', {}).catch(() => ({ available: [] })),
    projects(),
    req('GET', '/jobs?limit=15').catch(() => [])
  ]);
  const ACTIVE = ['queued', 'running', 'retrying'];
  const PERM = { checks: 'Checks', contents: 'Contents', pull_requests: 'Pull requests', dependabot_alerts: 'Dependabot alerts' };
  const pname = id => list.find(p => p.id === id)?.name || '';
  // Pha 2: không tuyên bố dữ liệu đầy đủ khi bị cắt hoặc thiếu quyền.
  const dataNote = r => [
    r.truncated ? '<span class="badge bad">BỊ CẮT</span> <span class="note">chạm GITHUB_MAX_PAGES — dữ liệu chưa đầy đủ</span>' : '',
    r.missingPermissions?.length ? `<span class="badge warn">THIẾU QUYỀN</span> <span class="note">${esc(r.missingPermissions.map(p => PERM[p] || p).join(', '))}</span>` : ''
  ].filter(Boolean).join(' ');
  const jobLine = j => j ? `<span class="pill">${esc(j.state)}</span>${j.attempt > 1 ? ` <span class="note">lần ${esc(String(j.attempt))}</span>` : ''}` : '';
  const av = available.available || [];
  el.innerHTML = `
    <div class="page-head"><h1>Repo & đồng bộ</h1></div>
    <section class="card"><h2>Repo đã kết nối (${repos.length})</h2>
      ${repos.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Repo</th><th scope="col">Dự án</th><th scope="col">Đồng bộ</th><th scope="col">Thao tác</th></tr></thead><tbody>
      ${repos.map(r => `<tr><td><b>${esc(r.name)}</b> <span class="badge">${r.is_private ? 'Riêng tư' : 'Công khai'}</span><br><span class="note mono">${esc(r.provider_repo_id)}</span></td>
        <td>${esc(pname(r.linkedProject) || '—')}</td>
        <td>${r.last_sync ? when(r.last_sync) : 'chưa đồng bộ'}${r.disconnected ? ' <span class="badge bad">ĐÃ NGẮT</span>' : ''} ${jobLine(r.lastJob)} ${dataNote(r)}</td>
        <td class="actions"><button type="button" class="sm" data-sync="${esc(r.id)}">${icon('refresh')} Đồng bộ</button>
          ${r.disconnected ? `<button type="button" class="sm primary" data-reconnect="${esc(r.id)}">Nối lại</button>`
            : `<button type="button" class="sm danger" data-disconnect="${esc(r.id)}" data-name="${esc(r.name)}">Ngắt</button>`}</td></tr>`).join('')}
      </tbody></table></div>` : emptyHtml('Chưa kết nối repo nào', 'Chọn repo ở mục "Repo có thể nhập" bên dưới.')}</section>
    <section class="card"><h2>Job đồng bộ gần đây</h2>
      ${jobs.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Job</th><th scope="col">Repo</th><th scope="col">Trạng thái</th><th scope="col">Lần thử</th><th scope="col">Ghi chú</th><th scope="col">Thao tác</th></tr></thead><tbody>
      ${jobs.map(j => `<tr><td class="sha">${esc(j.id)}</td><td>${esc(j.repo_id || '')}</td><td><span class="pill">${esc(j.state)}</span></td>
        <td>${esc(String(j.attempt ?? 0))}</td>
        <td>${j.truncated ? '<span class="badge bad">BỊ CẮT</span> ' : ''}${esc(j.incomplete_reason || j.error || '')}${j.next_run_at && ACTIVE.includes(j.state) ? ` <span class="note">chạy lại lúc ${when(j.next_run_at)}</span>` : ''}</td>
        <td>${ACTIVE.includes(j.state) ? `<button type="button" class="sm danger" data-cancel="${esc(j.id)}">Hủy</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>` : emptyHtml('Chưa có job', 'Bấm Đồng bộ ở một repo để tạo job.')}</section>
    <section class="card"><h2>Repo có thể nhập (${av.length})</h2>
      ${av.length ? `<fieldset><legend>Chọn repo (mặc định nhập là riêng tư trong DevOrbit)</legend><div class="row">${av.map(a =>
        `<label class="check"><input type="checkbox" class="pickRepo" value="${esc(a.provider_repo_id)}"> ${esc(a.name)}${a.is_private ? ' (riêng tư)' : ''}</label>`).join('')}</div></fieldset>
        <div class="row"><button type="button" id="importPicks" class="primary">Nhập những mục đã chọn</button></div>` : emptyHtml('Không còn repo mới để nhập')}
      <h3>Gắn repo cho dự án</h3>
      ${repos.length && list.length ? `<div class="fields two"><div class="field"><label for="assignRepo">Repo</label><select id="assignRepo">${repos.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="assignProj">Dự án</label><select id="assignProj">${list.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div></div>
        <div class="row"><button type="button" id="assignBtn">Gắn</button></div>` : '<p class="note">Cần ít nhất một repo và một dự án.</p>'}
      <p class="note">Ngắt kết nối: ngừng đọc, giữ dữ liệu cũ, không tự xóa hay xuất bản (Q03).</p></section>`;
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.sync) {
        const out = await req('POST', `/repos/${b.dataset.sync}/sync`);
        flash('Job ' + out.jobId + ' · ' + out.state);
        if (out.jobId) setTimeout(() => req('GET', `/jobs/${out.jobId}`).then(j => {
          flash('Job ' + j.id + ' → ' + j.state + (j.error ? ' · ' + j.error : '') + (j.incomplete_reason ? ' · ' + j.incomplete_reason : ''), !['failed', 'permission-lost', 'throttled', 'timeout'].includes(j.state));
          dirtyProjects(); render();
        }).catch(() => {}), 700);
      } else if (b.dataset.cancel) {
        const j = await req('POST', `/jobs/${b.dataset.cancel}/cancel`); flash('Job ' + j.id + ' → ' + j.state); render();
      } else if (b.dataset.disconnect) {
        if (!await confirmAsk('Ngắt repo ' + b.dataset.name + '?', 'DevOrbit ngừng đọc repo này, giữ dữ liệu cũ. Có thể nối lại sau.', 'Ngắt')) return;
        await req('POST', `/repos/${b.dataset.disconnect}/disconnect`); flash('Đã ngắt ' + b.dataset.name); render();
      } else if (b.dataset.reconnect) {
        await req('POST', `/repos/${b.dataset.reconnect}/reconnect`); flash('Đã nối lại'); render();
      } else if (b.id === 'importPicks') {
        const picked = $$('.pickRepo:checked', el).map(c => c.value);
        if (!picked.length) return flash('Chưa chọn repo nào', false);
        const r = await req('POST', '/repos/import', { only: picked }); flash('Đã nhập ' + r.imported + ' repo'); render();
      } else if (b.id === 'assignBtn') {
        await req('POST', '/repos/assign', { repoIds: [$('#assignRepo').value], projectId: $('#assignProj').value });
        dirtyProjects(); flash('Đã gắn repo cho dự án'); render();
      }
    } catch (e2) { flash(e2.message, false); }
  };
}

// ==================== CHẤT LƯỢNG (Q08) ====================
const BUG_STATE = { open: ['bad', 'Mở'], fixing: ['warn', 'Đang sửa'], resolved: ['info', 'Đã sửa'], closed: ['ok', 'Đã đóng'], rejected: ['', 'Từ chối'] };
async function renderQuality(el) {
  const list = await ensureProject();
  if (!view.p) { el.innerHTML = emptyHtml('Chưa có dự án'); return; }
  const pid = view.p;
  const [q, bugs] = await Promise.all([req('GET', `/projects/${pid}/quality`), req('GET', `/projects/${pid}/bugs`)]);
  // Pha 2: loại dữ liệu không đọc được (thiếu quyền / chưa đồng bộ / chưa gắn repo) => nói rõ, không hiện "không có".
  const cov = kind => q.coverage?.[kind] && q.coverage[kind].state !== 'ok' ? q.coverage[kind] : null;
  const missingNote = kind => `<p class="note" data-coverage="${esc(kind)}">${icon('alert')} ${esc(cov(kind).text)}</p>`;
  const showAll = view.bugFilter === 'all';
  const bl = paged('bugs', showAll ? bugs : bugs.filter(b => ['open', 'fixing'].includes(b.state)), 10);
  const ci = paged('checks', q.checks, 10);
  // Dòng thời gian gộp commit / PR / release, mới nhất trước.
  const tl = [
    ...(cov('commits') ? [] : q.timeline.map(t => ({ at: t.ts, kind: 'commit', html: `<span class="sha">${esc(t.sha?.slice(0, 8))}</span> ${esc(t.msg || '')} <span class="note">— ${esc(t.author || '')}</span>` }))),
    ...(cov('pulls') ? [] : q.pulls.map(p => ({ at: p.updated_at, kind: 'PR', html: `#${esc(String(p.number))} ${esc(p.title || '')} <span class="pill">${esc(p.state || '')}</span>` }))),
    ...(cov('releases') ? [] : q.releases.map(r => ({ at: r.created_at, kind: 'release', html: `<b>${esc(r.tag)}</b> <span class="pill">${esc(r.channel)}</span> ${esc(String(r.assets))} tệp${r.unverified ? ` <span class="badge warn">${esc(String(r.unverified))} chưa kiểm chứng</span>` : ''}` })))
  ].sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const tlp = paged('timeline', tl, 12);
  const ciState = s => s === 'success' ? 'ok' : s === 'failure' ? 'bad' : 'info';
  el.innerHTML = `
    <div class="page-head"><h1>Chất lượng</h1><span class="badge ${q.gate.ok ? 'ok' : 'bad'}">GATE: ${q.gate.ok ? 'ĐẠT' : 'CHƯA ĐẠT'}</span></div>
    <div class="toolbar">${projPicker(list)}</div>
    <section class="card"><h2>Gate phát hành</h2><div class="row">${q.gate.reasons.map(r => `<span class="pill">${esc(r)}</span>`).join('') || '<span class="note">Không có lý do chặn</span>'}</div>
      <p class="note">Xét: lỗi P0/P1 mở, CI trên SHA mới nhất, test bỏ qua, quyền đọc dữ liệu, bản tải chưa kiểm chứng (Q08).</p></section>
    ${q.truncatedRepos?.length ? `<p class="card warn"><span class="badge bad">DỮ LIỆU BỊ CẮT</span> ${esc(q.truncatedRepos.join(', '))} chạm GITHUB_MAX_PAGES — số liệu dưới đây chưa đầy đủ.</p>` : ''}
    <div class="kpis">
      <div class="kpi"><b>${q.openBugs.length}</b><span>Lỗi mở</span></div>
      <div class="kpi${q.criticalBugs ? ' alert' : ''}"><b>${q.criticalBugs}</b><span>P0/P1</span></div>
      <div class="kpi"><b>${cov('checks') ? '—' : q.checks.length}</b><span>Lần chạy CI</span></div>
      <div class="kpi"><b>${cov('alerts') ? '—' : q.alerts.length}</b><span>Cảnh báo thư viện</span></div>
      <div class="kpi"><b>${q.tests.length}</b><span>Bộ test</span></div></div>
    <section class="card" aria-labelledby="bugH"><header><h2 id="bugH">Lỗi</h2>
      <div class="field"><label for="bugFilter">Hiện</label><select id="bugFilter"><option value="">Đang mở / đang sửa</option><option value="all"${showAll ? ' selected' : ''}>Tất cả</option></select></div></header>
      ${bl.items.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Lỗi</th><th scope="col">Mức</th><th scope="col">Trạng thái</th><th scope="col">Sửa ở</th><th scope="col">Thao tác</th></tr></thead><tbody>
      ${bl.items.map(b => { const [c, l] = BUG_STATE[b.state] || ['', b.state]; return `<tr><td>${esc(b.title)}${b.regression_check ? `<br><span class="note">Kiểm hồi quy: ${esc(b.regression_check)}</span>` : ''}</td>
        <td><span class="badge ${['P0', 'P1'].includes(b.severity) ? 'bad' : ''}">${esc(b.severity)}</span></td><td><span class="badge ${c}">${l}</span></td>
        <td class="sha">${esc(b.fix_sha ? b.fix_sha.slice(0, 10) : '—')}</td>
        <td class="actions">${b.state === 'open' ? `<button type="button" class="sm" data-bug-fixing="${esc(b.id)}">Bắt đầu sửa</button>` : ''}
          ${['open', 'fixing', 'resolved'].includes(b.state) ? `<button type="button" class="sm primary" data-fixbug="${esc(b.id)}">Sửa xong (đóng)</button>` : ''}
          ${['open', 'fixing'].includes(b.state) ? `<button type="button" class="sm danger" data-bug-reject="${esc(b.id)}">Từ chối</button>` : ''}
          ${['closed', 'rejected', 'resolved'].includes(b.state) ? `<button type="button" class="sm" data-bug-reopen="${esc(b.id)}">Mở lại</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div>${bl.html}` : emptyHtml(showAll ? 'Chưa ghi nhận lỗi nào' : 'Không có lỗi đang mở', 'Lỗi do bạn ghi nhận ở form bên dưới; lỗi đóng cần SHA sửa + cách kiểm hồi quy.')}
      <h3>Ghi nhận lỗi</h3>
      <div class="fields two"><div class="field"><label for="newBugTitle">Tiêu đề lỗi</label><input id="newBugTitle" maxlength="200"></div>
        <div class="field"><label for="newBugSev">Mức nghiêm trọng</label><select id="newBugSev"><option>P0</option><option>P1</option><option selected>P2</option><option>P3</option></select></div></div>
      <details><summary>Chi tiết tái hiện (tùy chọn)</summary><div class="fields two">
        <div class="field"><label for="newBugRepro">Các bước tái hiện</label><textarea id="newBugRepro" rows="3"></textarea></div>
        <div class="field"><label for="newBugEnv">Môi trường</label><textarea id="newBugEnv" rows="3" placeholder="Trình duyệt, OS, phiên bản"></textarea></div>
        <div class="field"><label for="newBugExpected">Mong đợi</label><textarea id="newBugExpected" rows="2"></textarea></div>
        <div class="field"><label for="newBugActual">Thực tế</label><textarea id="newBugActual" rows="2"></textarea></div></div></details>
      <div class="row"><button type="button" id="newBug" class="primary">${icon('plus')} Thêm lỗi</button></div></section>
    <div class="cols"><section class="card"><h2>CI (check-run)</h2>
      ${cov('checks') ? missingNote('checks') : ci.items.length ? `<ul class="plain">${ci.items.map(c =>
        `<li><span class="badge ${ciState(c.status)}">${esc(c.status)}</span> ${esc(c.name)} <span class="sha">${esc(c.sha?.slice(0, 8))}</span></li>`).join('')}</ul>${ci.html}`
        : emptyHtml('Chưa có lần chạy CI nào', 'Đồng bộ repo để đọc check-run trên nhánh mặc định.')}
      <p class="note">SHA mới nhất: <span class="sha">${esc(q.ciOnSha ? q.ciOnSha.slice(0, 10) : '—')}</span></p></section>
    <section class="card"><h2>Cảnh báo thư viện</h2>
      ${cov('alerts') ? missingNote('alerts') : q.alerts.length ? `<ul class="plain">${q.alerts.map(a =>
        `<li><span class="badge ${['critical', 'high'].includes(a.severity) ? 'bad' : 'warn'}">${esc(a.severity)}</span> <span class="pill">${esc(a.pkg)}</span> ${esc(a.message || '')}</li>`).join('')}</ul>`
        : emptyHtml('Không có cảnh báo đang mở', 'Đã đọc đủ quyền Dependabot.')}</section></div>
    <section class="card"><h2>Dòng thời gian commit · PR · release</h2>
      ${['commits', 'pulls', 'releases'].filter(cov).map(missingNote).join('')}
      ${tl.length ? `<ul class="plain">${tlp.items.map(t => `<li><span class="badge info">${t.kind}</span> ${t.html} <span class="note">${when(t.at)}</span></li>`).join('')}</ul>${tlp.html}`
        : emptyHtml('Chưa có dữ liệu dòng thời gian')}</section>`;
  $('#bugFilter').addEventListener('change', e => { view.bugFilter = e.target.value; view.pages.bugs = 1; render(); });
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const bug = id => bugs.find(x => x.id === id);
    const patch = async (x, body, msg) => { await req('PATCH', `/bugs/${x.id}`, body, { ifMatch: x.revision }); dirtyProjects(); flash(msg); render(); };
    try {
      if (b.dataset.fixbug) {
        const x = bug(b.dataset.fixbug);
        const v = await ask({ title: 'Đóng lỗi «' + x.title + '»', ok: 'Đóng lỗi', fields: [
          { name: 'fixSha', label: 'SHA commit sửa', required: true, value: x.fix_sha || '', pattern: '^[0-9a-fA-F]{7,40}$', patternMsg: 'SHA là 7–40 ký tự hex' },
          { name: 'regressionCheck', label: 'Kiểm hồi quy', type: 'textarea', required: true, value: x.regression_check || '', max: 500, hint: 'Test hoặc bước kiểm chứng lỗi không quay lại, vd. tests/kanban.test.js' },
          { name: 'state', label: 'Trạng thái sau khi lưu', type: 'select', value: 'closed', options: [['closed', 'Đóng (đã kiểm hồi quy)'], ['resolved', 'Đã sửa — chờ xác nhận']] }] });
        if (!v) return;
        await patch(x, { state: v.state, fixSha: v.fixSha, regressionCheck: v.regressionCheck }, v.state === 'closed' ? 'Đã đóng lỗi' : 'Đã đánh dấu đã sửa');
      } else if (b.dataset.bugFixing) await patch(bug(b.dataset.bugFixing), { state: 'fixing' }, 'Đang sửa');
      else if (b.dataset.bugReopen) await patch(bug(b.dataset.bugReopen), { state: 'open' }, 'Đã mở lại lỗi');
      else if (b.dataset.bugReject) {
        const x = bug(b.dataset.bugReject);
        if (!await confirmAsk('Từ chối lỗi?', `«${x.title}» sẽ không tính vào gate (không phải lỗi / không sửa).`, 'Từ chối')) return;
        await patch(x, { state: 'rejected' }, 'Đã từ chối lỗi');
      } else if (b.id === 'newBug') {
        const t = $('#newBugTitle').value.trim();
        if (!t) { flash('Thiếu tiêu đề lỗi', false); return $('#newBugTitle').focus(); }
        const opt = k => $('#newBug' + k).value.trim() || undefined;
        await req('POST', `/projects/${pid}/bugs`, { title: t, severity: $('#newBugSev').value, repro: opt('Repro'), expected: opt('Expected'), actual: opt('Actual'), env: opt('Env') });
        dirtyProjects(); flash('Đã thêm lỗi'); render();
      }
    } catch (e2) { flash(conflictMsg(e2, 'Lỗi'), false); if (e2.status === 409) render(); }
  };
}

// ==================== TÀI LIỆU (Q19) ====================
async function renderDocs(el) {
  const list = await ensureProject();
  if (!view.p) { el.innerHTML = emptyHtml('Chưa có dự án'); return; }
  const pid = view.p, q = view.qs.docs || '';
  const docs = await req('GET', `/projects/${pid}/docs${q ? '?q=' + encodeURIComponent(q) : ''}`);
  const pg = paged('docs', docs, 10);
  let doc = null;
  if (view.doc && view.doc !== 'new') { try { doc = await req('GET', '/docs/' + encodeURIComponent(view.doc)); } catch { view.doc = ''; writeHash(true); } }
  el.innerHTML = `
    <div class="page-head"><h1>Tài liệu</h1><button type="button" id="docNew" class="primary">${icon('plus')} Tài liệu mới</button></div>
    <div class="toolbar">${projPicker(list)}
      <div class="field grow"><label for="docQ">Tìm trong tài liệu</label><input id="docQ" type="search" value="${esc(q)}" placeholder="Tiêu đề, nội dung, revision… (Enter)"></div></div>
    <div class="cols"><section class="card" aria-labelledby="dlH"><h2 id="dlH">${q ? `Kết quả cho “${esc(q)}” (${docs.length})` : `Danh sách (${docs.length})`}</h2>
      ${docs.length ? `<ul class="plain">${pg.items.map(d => `<li><div class="grow"><button type="button" class="ghost sm" data-doc="${esc(d.id)}"${d.id === view.doc ? ' aria-current="true"' : ''}><b>${esc(d.title)}</b></button>
        ${d.revision_ref ? `<span class="pill mono">${esc(d.revision_ref)}</span>` : ''}<p class="note">${esc(d.excerpt)}</p><p class="note">Cập nhật ${when(d.updated_at)}</p></div></li>`).join('')}</ul>${pg.html}`
        : emptyHtml(q ? 'Không có tài liệu khớp' : 'Chưa có tài liệu', q ? 'Thử từ khóa khác (không dấu cũng được).' : 'Bấm "Tài liệu mới" để ghi quyết định, hướng dẫn, ghi chú phát hành…')}</section>
      <section class="card" id="docPane" aria-live="polite">${view.doc === 'new' ? docForm(null) : doc ? docViewHtml(doc) : emptyHtml('Chọn một tài liệu để xem', 'Markdown được làm sạch ở máy chủ trước khi hiển thị.')}</section></div>`;
  const open = id => { view.doc = id; writeHash(); render(); };
  $('#docQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); view.qs.docs = e.target.value.trim(); view.pages.docs = 1; writeHash(true); render().then(() => $('#docQ')?.focus()); } });
  bindCounters(el);
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.doc) open(b.dataset.doc);
      else if (b.id === 'docNew') open('new');
      else if (b.id === 'docEdit') { $('#docPane').innerHTML = docForm(doc); bindCounters($('#docPane')); $('#docTitle').focus(); }
      else if (b.id === 'docCancel') { if (view.doc === 'new') open(''); else { $('#docPane').innerHTML = docViewHtml(doc); } }
      else if (b.id === 'docDelete') {
        if (!await confirmAsk('Xóa tài liệu «' + doc.title + '»?', 'Không hoàn tác được.', 'Xóa')) return;
        await req('DELETE', '/docs/' + doc.id, null, { ifMatch: doc.revision });
        flash('Đã xóa tài liệu'); open('');
      } else if (b.id === 'docSave') {
        const body = { title: $('#docTitle').value.trim(), revisionRef: $('#docRef').value.trim(), note: $('#docNote').value.trim(), markdown: $('#docMd').value };
        if (!body.title) { flash('Thiếu tiêu đề', false); return $('#docTitle').focus(); }
        if (doc) { await req('PATCH', '/docs/' + doc.id, body, { ifMatch: doc.revision }); flash('Đã lưu tài liệu'); render(); }
        else { const r = await req('POST', `/projects/${pid}/docs`, body); flash('Đã tạo tài liệu'); open(r.id); }
      }
    } catch (e2) { flash(e2.status === 409 ? 'Tài liệu đã được sửa ở nơi khác — KHÔNG ghi đè. Nội dung bạn gõ vẫn còn trong ô; mở lại tài liệu để xem bản mới.' : e2.message, false); }
  };
}
function docViewHtml(d) {
  return `<header><h2>${esc(d.title)}</h2><div class="row"><button type="button" id="docEdit" class="sm">Sửa</button><button type="button" id="docDelete" class="sm danger">${icon('trash')} Xóa</button></div></header>
    <p class="note">${d.revision_ref ? `Revision <span class="mono">${esc(d.revision_ref)}</span> · ` : ''}cập nhật ${when(d.updated_at)} · phiên bản ${d.revision}</p>
    ${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    <div class="doc-view">${d.html || '<p class="note">(trống)</p>'}</div>`; // html: safeMarkdown ở máy chủ (đã thoát, chỉ link host cho phép)
}
function docForm(d) {
  return `<h2>${d ? 'Sửa tài liệu' : 'Tài liệu mới'}</h2><div class="fields">
    ${fld('docTitle', 'Tiêu đề', { value: d?.title, max: 160 })}
    <div class="fields two">${fld('docRef', 'revision_ref', { value: d?.revision_ref, max: 80, hint: 'Commit/tag/PR liên quan, vd. v1.2.0 hoặc a1b2c3d' })}
      ${fld('docNote', 'Ghi chú', { value: d?.note, max: 500 })}</div>
    ${fld('docMd', 'Nội dung (Markdown)', { type: 'textarea', rows: 14, value: d?.markdown, max: 50000 })}</div>
    <div class="row"><button type="button" id="docSave" class="primary">Lưu</button><button type="button" id="docCancel">Hủy</button></div>`;
}

// ---------- trường nhập có nhãn + bộ đếm ký tự ----------
function fld(id, label, { type = 'text', value = '', max, rows, hint, options, wide, placeholder, min, data = true } = {}) {
  const desc = [hint ? id + '-h' : '', max ? id + '-c' : ''].filter(Boolean).join(' ');
  const attrs = `id="${id}"${data ? ' data-f' : ''}${max && type !== 'number' ? ` maxlength="${max}"` : ''}${placeholder ? ` placeholder="${esc(placeholder)}"` : ''}${desc ? ` aria-describedby="${desc}"` : ''}`;
  let ctl;
  if (type === 'textarea') ctl = `<textarea ${attrs} rows="${rows || 3}">${esc(value ?? '')}</textarea>`;
  else if (type === 'select') ctl = `<select ${attrs}>${options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else ctl = `<input ${attrs} type="${type}" value="${esc(value ?? '')}"${min != null ? ` min="${min}" step="1"` : ''} autocomplete="off">`;
  return `<div class="field${wide ? ' wide' : ''}"><label for="${id}">${esc(label)}</label>${ctl}
    ${max ? `<span class="counter" id="${id}-c" data-max="${max}">0/${max}</span>` : ''}${hint ? `<p class="hint" id="${id}-h">${esc(hint)}</p>` : ''}</div>`;
}
function updateCounter(input) {
  const c = $('#' + CSS.escape(input.id) + '-c');
  if (!c || !c.dataset.max) return;
  const n = input.value.length, max = Number(c.dataset.max);
  c.textContent = `${n}/${max}`; c.classList.toggle('over', n > max);
}
function bindCounters(root) {
  $$('[maxlength]', root).forEach(updateCounter);
  root.addEventListener('input', e => { if (e.target.id) updateCounter(e.target); });
}

// ==================== STUDIO (Q10 Q11 Q20) ====================
const DRAFT_STATUS = { published: 'Đang công khai', changed: 'Có sửa chưa duyệt', draft: 'Nháp' };
const SECTIONS = [['basic', 'Cơ bản & SEO'], ['media', 'Video & Media'], ['tech', 'Kỹ thuật'], ['en', 'Tiếng Anh'], ['publish', 'Xuất bản & chia sẻ']];
let editing = null; // { id, rev, content, slug, summary }
async function renderStudio(el) {
  const drafts = api.drafts = await req('GET', '/drafts');
  if (view.d && !drafts.some(d => d.id === view.d)) view.d = '';
  el.innerHTML = `
    <div class="page-head"><h1>Studio nội dung</h1><button type="button" id="exportSite">Xuất toàn bộ site tĩnh</button></div>
    <section class="card"><div class="toolbar">
      <div class="field grow"><label for="draftPick">Bản nháp</label><select id="draftPick" aria-describedby="draftPickH">
        <option value="">— Chọn bản nháp (${drafts.length}) —</option>${drafts.map(d =>
          `<option value="${esc(d.id)}"${d.id === view.d ? ' selected' : ''}>${esc(d.name)} · ${esc(d.slug)} · ${DRAFT_STATUS[d.status] || d.status}</option>`).join('')}</select>
        <p class="hint" id="draftPickH">Duyệt tạo revision mới — sửa sau duyệt phải duyệt lại (Q20). Xuất site tĩnh: thư mục mới trong dist/site/, không tự deploy.</p></div></div>
      <details><summary>${icon('plus')} Tạo bản nháp mới</summary><div class="row">
        <div class="field grow"><label for="slug">Slug (a-z, 0-9, -)</label><input id="slug" pattern="^[a-z0-9]+(-[a-z0-9]+)*$" maxlength="72"></div>
        <button type="button" id="newDraft" class="primary">Tạo từ mẫu</button></div></details></section>
    <div id="editorWrap">${drafts.length ? '' : emptyHtml('Chưa có bản nháp', 'Tạo bản nháp mới từ mẫu ở trên.')}</div>`;
  $('#draftPick').addEventListener('change', e => { view.d = e.target.value; view.sec = view.sec || ''; writeHash(); openDraft(); });
  $('#newDraft').addEventListener('click', async () => {
    const slug = $('#slug').value.trim();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) { flash('Slug phải dạng a-z, 0-9, -', false); return $('#slug').focus(); }
    try { const r = await req('POST', '/drafts', { content: null, slug }); flash('Đã tạo bản nháp ' + slug); view.d = r.id; writeHash(); render(); }
    catch (e2) { flash(e2.message, false); }
  });
  $('#exportSite').addEventListener('click', async () => {
    try { const r = await req('POST', '/site/export', {}); flash(`Đã xuất ${r.files} tệp vào ${r.dir}`); } catch (e2) { flash(e2.message, false); }
  });
  if (view.d) await openDraft();
}
async function openDraft() {
  const wrap = $('#editorWrap');
  if (!view.d) { editing = null; wrap.innerHTML = ''; return; }
  wrap.innerHTML = LOADING;
  const want = view.d;
  let d;
  try { d = await req('GET', '/drafts/' + encodeURIComponent(want)); }
  catch (e) { if (!wrap.isConnected || view.d !== want) return; wrap.innerHTML = failHtml(e.message); $('[data-retry]', wrap).addEventListener('click', openDraft); return; }
  // Trong lúc chờ mạng, tab Studio có thể đã vẽ lại hoặc chủ đã chọn bản nháp khác: bỏ kết quả cũ
  // (trước đây ghi vào khung đã tách khỏi trang rồi $('#editor') = null => lỗi JS, CI đỏ 26dd382).
  if (!wrap.isConnected || view.d !== want) return;
  const sum = api.drafts.find(x => x.id === d.id) || {};
  editing = { id: d.id, rev: d.revision, content: d.content || {}, slug: d.slug, summary: sum, media: d.media || [], published: (d.revisions || []).some(r => r.state === 'published') };
  const c = editing.content, en = c.en || {};
  const lines = a => (a || []).join('\n');
  const sec = SECTIONS.some(([k]) => k === view.sec) ? view.sec : 'basic';
  const panel = (k, html) => `<div role="tabpanel" id="sp-${k}" aria-labelledby="st-${k}"${k === sec ? '' : ' hidden'}>${html}</div>`;
  wrap.innerHTML = `<section class="card" id="editor" aria-labelledby="edH">
    <header><h2 id="edH">${esc(c.name || d.slug)} <span class="pill mono">${esc(d.slug)}</span></h2>
      <span class="badge ${sum.status === 'published' ? 'ok' : sum.status === 'changed' ? 'warn' : ''}">${DRAFT_STATUS[sum.status] || 'Nháp'}</span></header>
    <div class="subtabs" role="tablist" aria-label="Nhóm trường">${SECTIONS.map(([k, l]) =>
      `<button type="button" role="tab" id="st-${k}" aria-controls="sp-${k}" aria-selected="${k === sec}" tabindex="${k === sec ? 0 : -1}" data-sec="${k}">${l}</button>`).join('')}</div>
    ${panel('basic', `<div class="fields two">
      ${fld('eName', 'Tên sản phẩm', { value: c.name, max: 80 })}${fld('eCat', 'Danh mục', { value: c.category, max: 30 })}
      ${fld('eSummary', 'Tóm tắt (meta description)', { type: 'textarea', rows: 2, value: c.summary, max: 200, wide: true })}
      ${fld('eBody', 'Giới thiệu', { type: 'textarea', rows: 6, value: c.body, max: 3000, wide: true, hint: 'Để trống một dòng giữa hai đoạn — dòng trống được giữ nguyên.' })}
      ${fld('ePlatform', 'Nền tảng', { type: 'select', value: c.platform || 'other', options: [['web', 'Web'], ['windows', 'Windows'], ['game', 'Game'], ['other', 'Khác']] })}
      ${fld('eStatus', 'Trạng thái', { type: 'select', value: c.status || 'released', options: [['released', 'Đã phát hành'], ['beta', 'Thử nghiệm'], ['in-development', 'Đang phát triển']] })}
      ${fld('eTone', 'Tông màu trang', { type: 'select', value: c.tone || 'blue', options: [['blue', 'Xanh dương'], ['green', 'Xanh lá'], ['gold', 'Vàng cam'], ['purple', 'Tím'], ['rose', 'Hồng'], ['teal', 'Xanh ngọc']] })}
      ${fld('eOrder', 'Thứ tự trong danh mục', { type: 'number', value: c.order ?? '', min: 0, hint: 'Số nhỏ đứng trước; trống = cuối' })}
      <div class="field"><span class="label-like note">Nổi bật</span><label class="check"><input type="checkbox" id="eFeatured" data-f${c.featured === true ? ' checked' : ''}> Hiện ở khu nổi bật trang chủ</label></div>
      ${fld('eSource', 'Mã nguồn (https)', { type: 'url', value: c.source })}
      ${fld('eDemo', 'Link dùng thử (https, host cho phép)', { type: 'url', value: c.demo })}
      ${fld('eDownload', 'Link tải chính (https, host cho phép)', { type: 'url', value: c.download })}
      ${fld('eDownloadLabel', 'Nhãn nút tải', { value: c.downloadLabel, max: 80 })}
      ${fld('eCover', 'Ảnh bìa 1600×900 (https)', { type: 'url', value: c.cover, wide: true })}</div>`)}
    ${panel('media', `<div class="fields two">
      ${fld('eVideo', 'Video', { value: c.video || c.videoId, hint: 'ID YouTube 11 ký tự hoặc MP4/WebM HTTPS' })}
      ${fld('ePoster', 'Ảnh poster video (https)', { type: 'url', value: c.poster })}
      ${fld('eVideoDuration', 'Thời lượng video (giây)', { type: 'number', value: c.videoDuration ?? '', min: 1 })}
      ${fld('eVideoCaption', 'Chú thích video', { type: 'textarea', rows: 2, value: c.videoCaption, max: 500 })}</div>
      <h3>Thư viện ảnh</h3><div id="mediaPanel"></div>
      <div class="fields two"><div class="field"><label for="mUrl">URL ảnh (https, host cho phép)</label><input id="mUrl" type="url"></div>
        <div class="field"><label for="mDesc">Mô tả ảnh (alt) — bắt buộc</label><input id="mDesc" maxlength="200"></div></div>
      <div class="row"><button type="button" id="addMedia">${icon('plus')} Thêm ảnh</button></div>`)}
    ${panel('tech', `<p class="note">Mỗi dòng một mục. Trống = không hiện mục đó trên trang.</p><div class="fields two">
      ${fld('eStack', 'Công nghệ (≤ 8, mỗi mục ≤ 40 ký tự)', { type: 'textarea', rows: 4, value: lines(c.stack) })}
      ${fld('eFeatures', 'Tính năng (≤ 6, mỗi dòng ≤ 160)', { type: 'textarea', rows: 4, value: lines(c.features) })}
      ${fld('eGettingStarted', 'Bắt đầu nhanh (≤ 8 bước)', { type: 'textarea', rows: 4, value: lines(c.gettingStarted) })}
      ${fld('eRequirements', 'Yêu cầu (≤ 8)', { type: 'textarea', rows: 4, value: lines(c.requirements) })}
      ${fld('eLimits', 'Giới hạn đã biết (≤ 8)', { type: 'textarea', rows: 4, value: lines(c.limits) })}
      ${fld('eChangelog', 'Thay đổi (≤ 10)', { type: 'textarea', rows: 4, value: (c.changelog || []).map(x => [x.version || '', x.date || '', x.notes || ''].join(' | ')).join('\n'), hint: 'Mỗi dòng: phiên bản | YYYY-MM-DD | ghi chú (có thể bỏ phiên bản)' })}
      ${fld('eFaq', 'Hỏi đáp (≤ 10)', { type: 'textarea', rows: 6, value: faqText(c.faq), wide: true, hint: 'Mỗi mục: dòng đầu là câu hỏi, các dòng sau là trả lời; cách mục bằng một dòng trống.' })}
      ${fld('eDownloads', 'Bản tải', { type: 'textarea', rows: 3, value: (c.downloads || []).map(x => [x.os, x.arch, x.version, x.channel || 'stable', x.url, x.sha256 || ''].join(', ')).join('\n'), wide: true, placeholder: 'windows, x64, 1.0.0, stable, https://github.com/o/r/releases/download/v1.0.0/app.exe', hint: 'Mỗi dòng: os, arch, phiên bản, kênh (stable/beta), URL, SHA-256 (tùy chọn)' })}</div>`)}
    ${panel('en', `<p class="note">Bản dịch cho trang /en/. Ô trống = dùng chữ tiếng Việt. URL, ảnh, trạng thái dùng chung bản gốc.</p><div class="fields two">
      ${fld('enName', 'Name', { value: en.name, max: 80 })}${fld('enCat', 'Category', { value: en.category, max: 30 })}
      ${fld('enSummary', 'Summary', { type: 'textarea', rows: 2, value: en.summary, max: 200, wide: true })}
      ${fld('enBody', 'About', { type: 'textarea', rows: 6, value: en.body, max: 3000, wide: true })}
      ${fld('enVideoCaption', 'Video caption', { type: 'textarea', rows: 2, value: en.videoCaption, max: 500 })}
      ${fld('enStack', 'Stack (mỗi dòng)', { type: 'textarea', rows: 3, value: lines(en.stack) })}
      ${fld('enFeatures', 'Features (mỗi dòng)', { type: 'textarea', rows: 4, value: lines(en.features) })}
      ${fld('enGettingStarted', 'Getting started (mỗi dòng)', { type: 'textarea', rows: 4, value: lines(en.gettingStarted) })}
      ${fld('enRequirements', 'Requirements (mỗi dòng)', { type: 'textarea', rows: 3, value: lines(en.requirements) })}
      ${fld('enLimits', 'Known limits (mỗi dòng)', { type: 'textarea', rows: 3, value: lines(en.limits) })}
      ${fld('enMedia', 'Mô tả ảnh (theo thứ tự thư viện)', { type: 'textarea', rows: 3, value: lines(en.media), hint: 'Dòng 1 = ảnh 1… ' + editing.media.map((m, i) => `${i + 1}: ${m.description || ''}`).join(' · ').slice(0, 300) })}
      ${fld('enChangelog', 'Changelog notes (theo thứ tự mục thay đổi)', { type: 'textarea', rows: 3, value: lines(en.changelog) })}
      ${fld('enFaq', 'FAQ', { type: 'textarea', rows: 6, value: faqText(en.faq), wide: true, hint: 'Cùng định dạng mục Hỏi đáp.' })}</div>`)}
    ${panel('publish', `<div id="comparePanel"></div>
      <h3>Revision</h3><div id="revList"></div>
      <h3>Liên kết & bản tải</h3><div id="linkPanel"></div>
      <h3>Đổi slug</h3><p class="note">URL công khai đổi sau lần duyệt kế; slug cũ đã duyệt tự chuyển hướng 301.</p>
      <div class="row"><div class="field grow"><label for="newSlug">Slug mới</label><input id="newSlug" placeholder="slug-moi" maxlength="72"></div><button type="button" id="renameDraft">Đổi slug</button></div>
      <h3>Chia sẻ & chiến dịch</h3><p class="note">Chỉ dùng bản đang công khai. DevOrbit không tự đăng bài hay mua quảng cáo.</p>
      <div class="fields three"><div class="field"><label for="uSource">utm_source</label><input id="uSource" placeholder="facebook" maxlength="40"></div>
        <div class="field"><label for="uMedium">utm_medium</label><input id="uMedium" placeholder="social, qr" maxlength="40"></div>
        <div class="field"><label for="uCampaign">utm_campaign</label><input id="uCampaign" placeholder="ra-mat" maxlength="40"></div></div>
      <div class="row"><button type="button" id="genShare">Tạo caption + QR</button><button type="button" id="saveCampaign">Lưu chiến dịch</button></div>
      <div id="sharePanel" aria-live="polite"></div><div id="campaignList"></div>`)}
    <div class="actionbar">
      <button type="button" id="saveDraft" class="primary">Lưu draft</button>
      <button type="button" id="previewDraft">Xem trước (không công bố)</button>
      <button type="button" id="compareDraft">So sánh với bản đang hiển thị</button>
      <button type="button" id="approveDraft">Duyệt &amp; tạo revision</button>
      <span class="spacer"></span>
      <button type="button" id="deleteDraft" class="danger" aria-describedby="deleteWhy">${icon('trash')} Xóa bản nháp</button>
      <p class="why" id="deleteWhy"></p></div></section>`;
  const ed = $('#editor');
  bindCounters(ed);
  ed.addEventListener('input', backupEditor);
  ed.addEventListener('change', backupEditor);
  $('.subtabs', ed).addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) showSec(b.dataset.sec); });
  $('.subtabs', ed).addEventListener('keydown', e => {
    const list = $$('[data-sec]', ed), i = list.indexOf(document.activeElement), k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (i < 0 || !k) return;
    e.preventDefault(); const n = list[(i + k + list.length) % list.length]; n.focus(); showSec(n.dataset.sec);
  });
  offerRestore(d);
  renderMedia(); renderLinks(); renderCampaigns(); renderRevisions(d.revisions || []); deleteState();
  $('#saveDraft').addEventListener('click', saveDraft);
  $('#approveDraft').addEventListener('click', approveDraft);
  $('#deleteDraft').addEventListener('click', deleteDraft);
  $('#previewDraft').addEventListener('click', () => act(async () => { const r = await req('POST', `/drafts/${editing.id}/preview`, {}); flash('Xem trước: ' + r.previewDir + ' — chưa công bố'); }));
  $('#compareDraft').addEventListener('click', () => act(async () => {
    const c2 = await req('GET', `/drafts/${editing.id}/compare`);
    const show = v => esc(typeof v === 'string' ? v : JSON.stringify(v));
    $('#comparePanel').innerHTML = '<h3>So sánh</h3>' + (!c2.liveRevision ? '<p class="note">Chưa có bản đang hiển thị — duyệt lần đầu sẽ công khai toàn bộ.</p>'
      : !c2.draftValid ? `<p class="badge bad">Bản nháp chưa hợp lệ: ${esc(c2.draftError)}</p>`
      : c2.unchanged ? '<p class="note">Không khác bản đang hiển thị.</p>'
      : `<div class="table-wrap"><table><thead><tr><th scope="col">Trường</th><th scope="col">Đang hiển thị</th><th scope="col">Bản nháp</th></tr></thead><tbody>${c2.changes.map(x =>
        `<tr><td>${esc(x.field)}</td><td>${show(x.live)}</td><td>${show(x.draft)}</td></tr>`).join('')}</tbody></table></div>`);
    showSec('publish'); $('#comparePanel').scrollIntoView({ block: 'nearest' });
  }));
  $('#renameDraft').addEventListener('click', () => act(async () => {
    const cur = await req('GET', '/drafts/' + editing.id);
    const r = await req('POST', `/drafts/${editing.id}/rename`, { slug: $('#newSlug').value.trim() }, { ifMatch: cur.revision });
    flash('Đã đổi slug thành ' + r.slug + ' — duyệt lại để áp dụng'); render();
  }));
  const utm = () => { const p = { source: $('#uSource').value.trim(), medium: $('#uMedium').value.trim(), campaign: $('#uCampaign').value.trim() }; return p.source || p.medium || p.campaign ? p : null; };
  $('#genShare').addEventListener('click', async () => {
    try { const p = utm(); renderShare(await req('GET', `/drafts/${editing.id}/share${p ? '?' + new URLSearchParams(p) : ''}`)); }
    catch (e2) { $('#sharePanel').innerHTML = ''; flash(e2.message, false); }
  });
  $('#saveCampaign').addEventListener('click', () => act(async () => {
    const r = await req('POST', `/drafts/${editing.id}/campaigns`, { source: $('#uSource').value, medium: $('#uMedium').value, campaign: $('#uCampaign').value });
    flash(r.duplicate ? 'Chiến dịch đã có sẵn' : 'Đã lưu chiến dịch'); renderCampaigns();
  }));
  $('#addMedia').addEventListener('click', () => act(async () => {
    await req('POST', `/drafts/${editing.id}/media`, { kind: 'image', url: $('#mUrl').value.trim(), description: $('#mDesc').value.trim() });
    $('#mUrl').value = ''; $('#mDesc').value = '';
    editing.media = (await req('GET', '/drafts/' + editing.id)).media || []; renderMedia();
    flash('Đã thêm ảnh — ra public sau lần duyệt kế');
  }));
}
const act = async fn => { try { await fn(); } catch (e) { flash(e.message, false); } };
function showSec(k) {
  view.sec = k === 'basic' ? '' : k; writeHash(true);
  $$('#editor [data-sec]').forEach(b => { const on = b.dataset.sec === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  $$('#editor [role=tabpanel]').forEach(p => { p.hidden = p.id !== 'sp-' + k; });
}
// ---- chuyển đổi trường nhiều dòng ----
const faqText = list => (list || []).map(f => `${f.q || ''}\n${f.a || ''}`).join('\n\n');
const parseFaq = t => t.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => { const [q, ...a] = b.split('\n'); return { q: q.trim(), a: a.join('\n').trim() }; });
const linesOf = id => $('#' + id).value.split('\n').map(s => s.trim()).filter(Boolean);
const val = id => $('#' + id).value.trim();
const intOrNull = id => { const v = val(id); if (v === '') return null; const n = Number(v); if (!Number.isInteger(n)) throw new Error('Ô "' + $(`label[for="${id}"]`).textContent + '" cần số nguyên'); return n; };
function collect() {
  const changelog = linesOf('eChangelog').map(l => { const [version = '', date = '', ...notes] = l.split('|').map(s => s.trim()); return { version, date, notes: notes.join(' | ') }; });
  const downloads = linesOf('eDownloads').map(l => {
    const [os, arch, version, channel, url, sha256] = l.split(',').map(s => s.trim());
    return { os, arch, version, channel: channel || 'stable', url, ...(sha256 ? { sha256 } : {}) };
  });
  const en = {};
  for (const [k, id] of [['name', 'enName'], ['category', 'enCat'], ['summary', 'enSummary'], ['body', 'enBody'], ['videoCaption', 'enVideoCaption']]) if (val(id)) en[k] = val(id);
  for (const [k, id] of [['stack', 'enStack'], ['features', 'enFeatures'], ['gettingStarted', 'enGettingStarted'], ['requirements', 'enRequirements'], ['limits', 'enLimits'], ['media', 'enMedia'], ['changelog', 'enChangelog']]) {
    const l = linesOf(id); if (l.length) en[k] = l;
  }
  const enFaq = parseFaq($('#enFaq').value); if (enFaq.length) en.faq = enFaq;
  return {
    name: val('eName'), category: val('eCat'), summary: val('eSummary'), body: $('#eBody').value.trim(), // trim 2 đầu, giữ "\n\n" giữa các đoạn
    platform: $('#ePlatform').value, status: $('#eStatus').value, tone: $('#eTone').value, featured: $('#eFeatured').checked,
    order: intOrNull('eOrder'), source: val('eSource'), demo: val('eDemo'), download: val('eDownload'), downloadLabel: val('eDownloadLabel'), cover: val('eCover'),
    video: val('eVideo'), videoId: '', poster: val('ePoster'), videoDuration: intOrNull('eVideoDuration'), videoCaption: val('eVideoCaption'),
    stack: linesOf('eStack'), features: linesOf('eFeatures'), gettingStarted: linesOf('eGettingStarted'), requirements: linesOf('eRequirements'), limits: linesOf('eLimits'),
    faq: parseFaq($('#eFaq').value), changelog, downloads,
    en: Object.keys(en).length ? en : null // null = bỏ bản dịch (undefined sẽ bị merge giữ bản cũ)
  };
}
async function saveDraft() {
  if (!editing) return;
  const cur = editing;
  let content;
  try { content = collect(); } catch (e) { return flash(e.message, false); }
  try {
    const r = await req('PATCH', '/drafts/' + cur.id, { content }, { ifMatch: cur.rev });
    localStorage.removeItem(BACKUP + cur.id);
    flash('Đã lưu draft (revision ' + r.revision + ') — cần duyệt lại nếu đã công khai');
    await render();
  } catch (e) {
    backupEditor();
    flash(e.status === 409 ? 'Bản nháp đã được sửa ở nơi khác — KHÔNG ghi đè. Nội dung của bạn được giữ trên máy này: chọn lại bản nháp để xem bản mới và khôi phục phần của bạn.' : e.message, false);
  }
}
async function approveDraft() {
  if (!editing) return;
  try {
    // duyệt đúng bản đang xem; nơi khác vừa sửa => 409, không duyệt nhầm nội dung chưa xem
    const r = await req('POST', `/drafts/${editing.id}/approve`, {}, { ifMatch: editing.rev });
    const bad = (r.links || []).filter(l => l.state !== 'ok');
    flash('Revision ' + r.revisionId + ' đã duyệt.' + (bad.length ? ` ${bad.length} link lỗi/thu hồi bị ẩn ở trang public.` : '')
      + (r.linkChecker && !r.linkChecker.verified ? ' (Kiểm link: giả lập/chưa xác minh)' : ''), !bad.length);
    render();
  } catch (e) { flash(e.status === 409 ? 'Bản nháp đã đổi ở nơi khác — chọn lại bản nháp, xem bản mới rồi mới duyệt.' : e.message, false); }
}
function deleteState() {
  const b = $('#deleteDraft'), why = $('#deleteWhy');
  if (!b) return;
  const n = editing.summary.campaigns || 0;
  const reason = editing.published ? 'Không xóa được: bản nháp đang công khai — bấm "Rút" ở mục Revision (tab Xuất bản) trước.'
    : n ? `Không xóa được: còn ${n} chiến dịch — xóa chiến dịch ở tab Xuất bản trước.` : '';
  b.disabled = !!reason;
  why.textContent = reason || 'Xóa hẳn bản nháp, ảnh và lịch sử revision — không hoàn tác được.';
}
async function deleteDraft() {
  if (!editing) return;
  const { id, slug } = editing;
  const a = await ask({ title: 'Xóa bản nháp «' + slug + '»?', ok: 'Xóa vĩnh viễn', danger: true, text: 'Xóa bản nháp, thư viện ảnh và lịch sử revision. Không hoàn tác được.',
    fields: [{ name: 'confirm', label: `Gõ "${slug}" để xác nhận`, required: true, validate: v => v === slug ? '' : 'Chưa khớp slug' }] });
  if (!a) return;
  try {
    await req('DELETE', '/drafts/' + id, null, { ifMatch: editing.rev });
    localStorage.removeItem(BACKUP + id);
    flash('Đã xóa bản nháp ' + slug); view.d = ''; editing = null; writeHash(true); render();
  } catch (e) { flash(e.status === 409 && /phiên bản/i.test(e.message) ? 'Bản nháp đã đổi ở nơi khác — chọn lại rồi thử xóa.' : e.message, false); }
}
// ---- sao lưu cục bộ khi đang sửa (Q09): mọi trường có data-f ----
const editorFields = () => $$('#editor [data-f]');
function backupEditor() {
  if (!editing) return;
  const v = {}; for (const x of editorFields()) v[x.id] = x.type === 'checkbox' ? x.checked : x.value;
  localStorage.setItem(BACKUP + editing.id, JSON.stringify({ at: new Date().toISOString(), rev: editing.rev, v }));
}
function offerRestore(d) {
  $('#restoreBar')?.remove();
  let b; try { b = JSON.parse(localStorage.getItem(BACKUP + d.id) || 'null'); } catch { b = null; }
  if (!b?.v) return;
  const same = editorFields().every(x => !(x.id in b.v) || String(x.type === 'checkbox' ? x.checked : x.value) === String(b.v[x.id]));
  if (same) { localStorage.removeItem(BACKUP + d.id); return; }
  const bar = document.createElement('div');
  bar.id = 'restoreBar'; bar.className = 'card warn'; bar.setAttribute('role', 'alert');
  bar.innerHTML = `<p>${icon('alert')} Có nội dung chưa lưu trên máy này (${esc(new Date(b.at).toLocaleString('vi-VN'))}, dựa trên revision ${esc(b.rev)}${b.rev !== d.revision ? ' — máy chủ đã có revision ' + esc(d.revision) + ', kiểm tra trước khi lưu' : ''}).</p>
    <div class="row"><button type="button" id="doRestore" class="primary">Khôi phục vào ô sửa</button><button type="button" id="dropRestore">Bỏ bản sao lưu</button></div>`;
  $('#editor .subtabs').before(bar);
  $('#doRestore').addEventListener('click', () => {
    for (const x of editorFields()) if (x.id in b.v) { if (x.type === 'checkbox') x.checked = b.v[x.id]; else { x.value = b.v[x.id]; updateCounter(x); } }
    bar.remove(); flash('Đã khôi phục — kiểm tra rồi bấm Lưu');
  });
  $('#dropRestore').addEventListener('click', () => { localStorage.removeItem(BACKUP + d.id); bar.remove(); });
}
function renderRevisions(revs) {
  $('#revList').innerHTML = revs.length ? `<ul class="plain">${revs.map(r => `<li><span class="badge ${r.state === 'published' ? 'ok' : ''}">${esc(r.state)}</span>
    <span class="sha">${esc(String(r.content_hash || '').slice(0, 12))}</span><span class="note">duyệt ${when(r.approved_at)}</span>
    ${r.state === 'published' ? `<button type="button" class="sm" data-export="${esc(r.id)}">Xuất tĩnh</button><button type="button" class="sm danger" data-withdraw="${esc(r.id)}">Rút</button>`
      : `<button type="button" class="sm" data-restore="${esc(r.id)}">Khôi phục bản này</button>`}</li>`).join('')}</ul>`
    : emptyHtml('Chưa có revision', 'Bấm "Duyệt & tạo revision" để công khai bản này.');
  $('#revList').onclick = e => act(async () => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.restore) { const r = await req('POST', `/revisions/${b.dataset.restore}/restore`, {}); flash('Đã khôi phục — revision mới ' + r.revisionId + ' đang công khai'); render(); }
    if (b.dataset.export) { const r = await req('POST', `/revisions/${b.dataset.export}/export`, {}); flash('Đã xuất: ' + r.dir + ' (tĩnh, chỉ dữ liệu công khai)'); }
    if (b.dataset.withdraw) {
      if (!await confirmAsk('Rút bản đang công khai?', 'Trang sản phẩm thành 404/410; giữ lịch sử để khôi phục sau (Q20).', 'Rút')) return;
      await req('POST', `/revisions/${b.dataset.withdraw}/withdraw`, {}); flash('Đã rút revision — giữ lịch sử để khôi phục'); render();
    }
  });
}
function svgDataUrl(svg) {
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'data:image/svg+xml;base64,' + btoa(bin);
}
function renderShare(s) {
  const qr = svgDataUrl(s.qrSvg);
  $('#sharePanel').innerHTML = `
    ${s.localOnly ? '<p class="badge bad">URL đang là địa chỉ máy cục bộ — đặt PUBLIC_BASE_URL trước khi in QR.</p>' : ''}
    <p>Đích: <code>${esc(s.target)}</code> <button type="button" class="sm" data-copy="${esc(s.target)}">Sao chép</button></p>
    <div class="qr"><figure><img src="${qr}" alt="Mã QR tới ${esc(s.target)}" width="200" height="200">
        <figcaption><a href="${qr}" download="qr.svg">Tải QR (SVG)</a></figcaption></figure>
      <div class="caps">${s.captions.map((c, i) => `<div class="field"><label for="cap${i}">${esc(c.label)} · ${c.length} ký tự</label>
        <textarea id="cap${i}" rows="${c.kind === 'short' ? 3 : 7}" readonly>${esc(c.text)}</textarea>
        <button type="button" class="sm" data-copy="${esc(c.text)}">Sao chép</button></div>`).join('')}</div></div><p class="note">${esc(s.note)}</p>`;
  $$('#sharePanel [data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); flash('Đã sao chép'); }
    catch { flash('Trình duyệt chặn sao chép — chọn và copy thủ công', false); }
  }));
}
async function renderCampaigns() {
  const id = editing.id, box = $('#campaignList');
  let list;
  try { list = await req('GET', `/drafts/${id}/campaigns`); } catch (e) { box.innerHTML = failHtml(e.message); $('[data-retry]', box).onclick = renderCampaigns; return; }
  if (!editing || editing.id !== id) return;
  editing.summary.campaigns = list.length; deleteState();
  box.innerHTML = list.length ? `<h4>Chiến dịch đã lưu</h4><ul class="plain">${list.map(c => `<li><span class="pill">${esc(c.source)} / ${esc(c.medium)} / ${esc(c.campaign)}</span>
    ${c.url ? `<code>${esc(c.url)}</code>` : ''}${c.live ? '' : ' <span class="note">(chưa công khai)</span>'}
    <button type="button" class="sm danger" data-delcmp="${esc(c.id)}">Xóa</button></li>`).join('')}</ul>` : '';
  box.onclick = e => { const b = e.target.closest('[data-delcmp]'); if (b) act(async () => { await req('DELETE', '/campaigns/' + b.dataset.delcmp); renderCampaigns(); }); };
}
function renderMedia() {
  const box = $('#mediaPanel'), media = editing.media;
  box.innerHTML = media.length ? `<ul class="thumbs">${media.map(m => `<li>${m.kind === 'image'
    ? `<img src="${esc(m.url)}" alt="${esc(m.description || '')}" loading="lazy" decoding="async" width="320" height="180">` : `<span class="pill">${esc(m.kind)}</span>`}
    <div class="cap"><span>${esc(m.description || '(không mô tả)')}</span><button type="button" class="sm danger" data-delmedia="${esc(m.id)}" aria-label="Xóa ảnh ${esc(m.description || m.url)}">${icon('trash')} Xóa</button></div></li>`).join('')}</ul>`
    : emptyHtml('Chưa có ảnh', 'Ưu tiên ảnh màn hình thật, có mô tả.');
  $$('img', box).forEach(img => img.addEventListener('error', () => { img.alt = 'Không tải được ảnh: ' + img.alt; img.classList.add('img-fail'); }, { once: true }));
  box.onclick = e => {
    const b = e.target.closest('[data-delmedia]');
    if (b) act(async () => { await req('DELETE', '/media/' + b.dataset.delmedia); editing.media = editing.media.filter(m => m.id !== b.dataset.delmedia); renderMedia(); flash('Đã xóa ảnh khỏi thư viện'); });
  };
}
async function renderLinks() {
  const id = editing.id, box = $('#linkPanel');
  let data;
  try { data = await req('GET', `/drafts/${id}/links`); } catch (e) { box.innerHTML = failHtml(e.message); $('[data-retry]', box).onclick = renderLinks; return; }
  const label = { ok: 'ok', broken: 'hỏng', revoked: 'đã thu hồi', unchecked: 'chờ kiểm' };
  box.innerHTML = `<p class="note">Bộ kiểm: ${esc(data.checker.name)}${data.checker.verified ? '' : ' · chưa xác minh trên mạng thật'}</p>
    ${data.links.length ? `<ul class="plain">${data.links.map(l => `<li><span class="pill">${esc(l.kind)}</span>
      <span class="badge ${l.state === 'ok' ? 'ok' : l.state === 'unchecked' ? '' : 'bad'}">${esc(label[l.state] || l.state)}</span> <span class="mono">${esc(l.url)}</span>
      <span class="note">${esc(l.note || '')} · ${when(l.checked_at)}</span>
      ${l.state === 'revoked' ? `<button type="button" class="sm" data-unrevoke="${esc(l.url)}">Bật lại</button>` : `<button type="button" class="sm danger" data-revoke="${esc(l.url)}">Gỡ link này</button>`}</li>`).join('')}</ul>`
      : emptyHtml('Chưa có link', 'Duyệt hoặc bấm Kiểm tra link.')}
    <button type="button" id="checkLinks">Kiểm tra link ngay</button>`;
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    act(async () => {
      if (b.dataset.revoke) await req('POST', `/drafts/${id}/links/revoke`, { url: b.dataset.revoke });
      else if (b.dataset.unrevoke) await req('POST', `/drafts/${id}/links/restore`, { url: b.dataset.unrevoke });
      else if (b.id === 'checkLinks') await req('POST', `/drafts/${id}/check-links`, {});
      renderLinks();
    });
  };
}

// ==================== THỐNG KÊ (Q15) ====================
async function renderInsights(el) {
  const p = new URLSearchParams();
  for (const [k, v] of [['from', view.from], ['to', view.to], ['slug', view.slug], ['campaign', view.camp]]) if (v) p.set(k, v);
  const [q, drafts] = await Promise.all([req('GET', '/insights?' + p), api.drafts ? Promise.resolve(api.drafts) : req('GET', '/drafts').catch(() => [])]);
  const slugs = [...new Set(drafts.map(d => d.slug))];
  const t = q.totals, cols = ['page_view', 'demo_click', 'download_click', 'video_start', 'source_click', 'share'];
  const table = (title, key, rows) => rows.length ? `<section class="card"><h2>${title}</h2><div class="table-wrap"><table><thead><tr><th scope="col">${key}</th>${cols.map(c => `<th scope="col">${c}</th>`).join('')}<th scope="col">CTR</th></tr></thead>
    <tbody>${rows.map(([k, v]) => `<tr><td>${esc(k || '(không)')}</td>${cols.map(c => `<td>${v[c] || 0}</td>`).join('')}<td>${esc(v.ctr)}</td></tr>`).join('')}</tbody></table></div></section>` : '';
  const days = q.byDay || [];
  const max = Math.max(1, ...days.map(d => Math.max(d.page_view || 0, (d.demo_click || 0) + (d.download_click || 0))));
  el.innerHTML = `
    <div class="page-head"><h1>Thống kê</h1><span class="badge ${q.enabled ? 'ok' : 'warn'}">${q.enabled ? 'Đo lường đang bật' : 'Đo lường đang tắt (ANALYTICS_ENABLED)'}</span></div>
    <form class="toolbar" id="iForm">
      <div class="field"><label for="iFrom">Từ ngày</label><input id="iFrom" type="date" value="${esc(q.range.from)}"></div>
      <div class="field"><label for="iTo">Đến ngày</label><input id="iTo" type="date" value="${esc(q.range.to)}"></div>
      <div class="field"><label for="iSlug">Sản phẩm</label><select id="iSlug"><option value="">Tất cả</option>${slugs.map(s => `<option${s === view.slug ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      <div class="field"><label for="iCamp">Chiến dịch</label><input id="iCamp" value="${esc(view.camp)}" placeholder="(tất cả)"></div>
      <button type="submit" id="iLoad" class="primary">Xem</button></form>
    <p class="note">${esc(q.range.from)} → ${esc(q.range.to)} (${esc(q.range.timeZone)}) · ${esc(q.definitions?.ctr || '')}</p>
    <div class="kpis"><div class="kpi"><b>${t.page_view || 0}</b><span>Lượt xem</span></div><div class="kpi"><b>${t.clicks}</b><span>Nhấp demo + tải</span></div><div class="kpi"><b>${esc(t.ctr)}</b><span>CTR</span></div></div>
    ${t.page_view || t.clicks ? `<section class="card"><h2>Theo ngày</h2>
      <p class="legend"><span><i></i>Lượt xem</span><span><i class="alt"></i>Nhấp demo + tải</span></p>
      <div class="bars" role="img" aria-label="Biểu đồ lượt xem và lượt nhấp theo ngày; số liệu chi tiết ở bảng bên dưới">${days.map(d => { const c = (d.demo_click || 0) + (d.download_click || 0); return `
        <div class="bar-row"><span>${esc(d.date)}</span><div><div class="bar-track"><span class="bar-fill" data-w="${Math.round((d.page_view || 0) / max * 100)}"></span></div>
          <div class="bar-track"><span class="bar-fill alt" data-w="${Math.round(c / max * 100)}"></span></div></div><span class="v">${d.page_view || 0} / ${c}</span></div>`; }).join('')}</div></section>
      ${table('Theo sản phẩm', 'Slug', Object.entries(q.bySlug))}${table('Theo chiến dịch', 'Chiến dịch', Object.entries(q.byCampaign))}${table('Bảng theo ngày', 'Ngày', days.map(d => [d.date, d]))}`
      : emptyHtml('Chưa có sự kiện trong khoảng này', 'Không lưu IP, định danh hay referrer; bỏ qua bot, prefetch và bản chưa công khai.')}
    <ul class="note">${(q.definitions?.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  $$('.bar-fill[data-w]', el).forEach(b => { b.style.width = b.dataset.w + '%'; }); // CSSOM — không vi phạm CSP style-src
  $('#iForm').addEventListener('submit', e => {
    e.preventDefault();
    view.from = $('#iFrom').value; view.to = $('#iTo').value; view.slug = $('#iSlug').value; view.camp = $('#iCamp').value.trim();
    writeHash(); render();
  });
}

// ==================== CÀI ĐẶT ====================
const BACKUP_STATE = { ok: ['ok', 'Mới (≤ 7 ngày)'], old: ['warn', 'Cũ hơn 7 ngày'], none: ['bad', 'Chưa có bản sao lưu'], error: ['bad', 'Không đọc được'] };
async function renderSettings(el) {
  const [s, sessions, h] = await Promise.all([req('GET', '/settings'), req('GET', '/auth/sessions').catch(() => null), req('GET', '/health').catch(() => null)]);
  api.settings = s;
  const bk = s.backup || { state: 'none' }, [bc, bl] = BACKUP_STATE[bk.state] || BACKUP_STATE.error;
  el.innerHTML = `
    <div class="page-head"><h1>Cài đặt</h1></div>
    ${alertsHtml(h, 'set')}
    <div class="cols"><div>
    <section class="card"><h2>Giao diện</h2><fieldset><legend>Chế độ màu (chỉ trang quản trị)</legend><div class="row">
      ${[['', 'Theo hệ thống'], ['light', 'Sáng (Bình minh)'], ['dark', 'Tối (Dark Dimmed)']].map(([v, l]) =>
        `<label class="check"><input type="radio" name="themePref" value="${v}"${themePref() === v ? ' checked' : ''}> ${l}</label>`).join('')}</div></fieldset>
      <p class="note">Lưu ở khóa riêng "${THEME_KEY}", không ảnh hưởng trang công khai.</p></section>
    <section class="card"><h2>Kết nối</h2><dl class="settings-list">
      <dt>GitHub</dt><dd><span class="badge ${s.github.name === 'mock' ? 'warn' : s.github.verified ? 'ok' : 'info'}">${esc(s.github.name)}</span> ${esc(s.github.note)}${s.github.lastVerifiedAt ? ' · ' + when(s.github.lastVerifiedAt) : ''}</dd>
      <dt>Google</dt><dd><span class="badge ${s.google?.configured ? 'ok' : 'warn'}">${s.google?.configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</span> ${esc(s.google?.note || '')}</dd>
      <dt>Chế độ</dt><dd>${esc(s.mode)}${s.demo ? ' · <span class="badge warn">dữ liệu giả lập</span>' : ''}</dd>
      <dt>Đo lường</dt><dd>${s.analyticsEnabled ? 'Đang bật' : 'Đang tắt'}</dd>
      <dt>Trang công khai</dt><dd>${s.publicBaseUrl ? `<a href="${esc(s.publicBaseUrl)}" target="_blank" rel="noopener">${esc(s.publicBaseUrl)} ${icon('external')}<span class="sr-only"> (tab mới)</span></a>` : 'Chưa đặt PUBLIC_BASE_URL'}</dd></dl></section>
    <section class="card"><h2>Sao lưu gần nhất</h2><dl class="settings-list">
      <dt>Trạng thái</dt><dd><span class="badge ${bc}">${bl}</span></dd>
      ${bk.file ? `<dt>Tệp</dt><dd class="mono">${esc(bk.file)}</dd><dt>Thời điểm</dt><dd>${when(bk.createdAt)}</dd><dt>Kích thước</dt><dd>${bk.bytes != null ? (bk.bytes / 1024).toFixed(1) + ' KB' : '—'}</dd>
        <dt>SHA-256</dt><dd class="sha">${esc(String(bk.sha256 || '').slice(0, 16))}…</dd><dt>Toàn vẹn</dt><dd>${esc(bk.integrity || '—')}</dd>` : ''}
      <dt>Thư mục</dt><dd class="mono">${esc(bk.dir || 'backups')} · ${bk.count || 0} bản</dd></dl>
      <p class="note">Tạo bản mới bằng lệnh <code>npm run backup</code>, chép ra ngoài máy bằng <code>npm run ops -- backup-copy --dest "&lt;thư mục&gt;"</code>; khôi phục theo docs/05-runbook.md §10.</p></section>
    ${h ? `<section class="card"><h2>Sức khỏe hệ thống</h2><dl class="settings-list">
      <dt>Cơ sở dữ liệu</dt><dd><span class="badge ${h.db.state === 'ok' ? 'ok' : h.db.state === 'warn' ? 'warn' : 'bad'}">${esc(h.db.integrity || h.db.state)}</span> schema v${esc(h.db.schema)}/${esc(h.db.schemaExpected)}${h.db.bytes != null ? ' · ' + (h.db.bytes / 1048576).toFixed(2) + ' MB' : ''}</dd>
      <dt>Đồng bộ</dt><dd>${h.sync ? `${h.sync.repos} repo · lần cuối ${h.sync.lastRun ? esc(h.sync.lastRun.state) + ' ' + when(h.sync.lastRun.at) : 'chưa chạy'} · thành công gần nhất ${when(h.sync.lastSuccess)}` : '—'}</dd>
      <dt>Link công khai hỏng</dt><dd>${h.links.length ? `<span class="badge bad">${h.links.length}</span> ${h.links.slice(0, 5).map(l => esc(l.slug + ' · ' + l.kind)).join(', ')}` : '<span class="badge ok">0</span>'}</dd>
      <dt>Staging</dt><dd>${h.staging.state === 'ok' ? `<span class="mono">${esc(h.staging.id)}</span> · smoke <span class="badge ${h.staging.smoke.state === 'passed' ? 'ok' : h.staging.smoke.state === 'failed' ? 'bad' : 'warn'}">${esc({ passed: 'đạt', failed: 'trượt', 'not-run': 'chưa chạy' }[h.staging.smoke.state] || h.staging.smoke.state)}</span>${h.staging.smoke.at ? ' ' + when(h.staging.smoke.at) : ''}` : esc(h.staging.note || h.staging.state)}</dd>
      <dt>Kiểm lúc</dt><dd>${when(h.at)}</dd></dl>
      <p class="note">Từ terminal: <code>npm run ops -- status</code>. Uptime monitor dùng <code>/healthz</code> (chỉ ok/không ok).</p></section>` : ''}</div>
    <section class="card"><h2>Phiên đăng nhập</h2><dl class="settings-list">
      <dt>Chủ sở hữu</dt><dd>${esc(s.session?.name || '—')}</dd><dt>Phiên này</dt><dd class="mono">${esc(s.session?.id || '—')}…</dd><dt>Hết hạn</dt><dd>${when(s.session?.expiresAt)}</dd></dl>
      ${sessions ? `<h3>Mọi phiên còn hạn (${sessions.length})</h3><ul class="plain">${sessions.map(x => `<li><span class="grow"><span class="mono">${esc(String(x.id).slice(0, 8))}…</span> ${esc(x.name || '')}
        <span class="note">tạo ${when(x.created_at)} · hết hạn ${when(x.expires_at)}</span></span>
        ${x.current ? '<span class="badge ok">Phiên này</span>' : `<button type="button" class="sm danger" data-revoke-session="${esc(x.id)}">Thu hồi</button>`}</li>`).join('')}</ul>` : '<p class="note">Không đọc được danh sách phiên.</p>'}
      <div class="row"><button type="button" id="setLogout">Đăng xuất</button><button type="button" id="setLogoutAll" class="danger">Đăng xuất mọi thiết bị</button></div></section></div>`;
  el.onchange = e => { if (e.target.name === 'themePref') { if (e.target.value) localStorage.setItem(THEME_KEY, e.target.value); else localStorage.removeItem(THEME_KEY); applyTheme(); } };
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.revokeSession) {
        if (!await confirmAsk('Thu hồi phiên?', 'Thiết bị dùng phiên này phải đăng nhập lại.', 'Thu hồi')) return;
        await req('DELETE', '/auth/sessions/' + encodeURIComponent(b.dataset.revokeSession)); flash('Đã thu hồi phiên'); render();
      } else if (b.id === 'setLogout') doLogout();
      else if (b.id === 'setLogoutAll') {
        if (!await confirmAsk('Đăng xuất mọi thiết bị?', 'Thu hồi MỌI phiên, kể cả phiên đang dùng. Dùng khi mất máy hoặc lộ token.', 'Đăng xuất tất cả')) return;
        await req('POST', '/auth/logout-all'); logout(); $('#loginErr').textContent = 'Đã thu hồi mọi phiên.';
      }
    } catch (e2) { flash(e2.message, false); }
  };
}

const RENDER = { overview: renderOverview, kanban: renderKanban, roadmap: renderRoadmap, agents: renderAgents, repos: renderRepos, quality: renderQuality, docs: renderDocs, studio: renderStudio, insights: renderInsights, settings: renderSettings };

// ---------- khởi động ----------
setupGoogle();
// Còn cookie phiên hợp lệ => vào thẳng. Dò bằng fetch riêng: 401 lúc mở trang KHÔNG được gọi logout()
// (logout xóa bản sao lưu nháp cục bộ — chỉ làm khi phiên hết giữa chừng hoặc bấm Đăng xuất).
(async () => {
  let ok = false;
  try { ok = (await fetch(api.base + '/api/admin/settings', { credentials: api.base ? 'include' : 'same-origin' })).ok; } catch { ok = false; }
  if (ok) { api.authed = true; try { await enter(); return; } catch { api.authed = false; } }
  $('#loginView').hidden = false;
})();
