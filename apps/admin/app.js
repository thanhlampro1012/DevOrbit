// DevOrbit · apps/admin · SPA quản trị (vanilla, 0 dependency)
// Mọi thao tác qua /api/admin bằng cookie phiên HttpOnly (JS không đọc được token). Chỉ dữ liệu của chủ sở hữu hiện tại.
// API ở origin khác (hiếm): khai báo <meta name="devorbit-api" content="https://api…"> trong index.html — gửi kèm cookie (credentials).
// Kanban: kéo/thả + điều hướng bàn phím (Q06). Xung đột If-Match => tải lại thẻ.
const $ = (sel, el = document) => el.querySelector(sel);
const api = { base: (document.querySelector('meta[name="devorbit-api"]')?.content || '').replace(/\/+$/, ''), authed: false, rev: {}, projectId: null };
localStorage.removeItem('devorbit-token'); // bản cũ lưu token ở đây (trước Pha 1) — dọn đi

const el = {
  top: document.body, loginView: $('#loginView'), mainView: $('#mainView'),
  flash: $('#flash'), demoLabel: $('#demoLabel')
};

// Trạng thái mạng (Q09): luôn thấy rõ khi đang mất kết nối.
const BACKUP = 'devorbit:draft:';
function netStatus() { const n = $('#netStatus'); if (n) n.hidden = navigator.onLine !== false; }
addEventListener('online', netStatus); addEventListener('offline', netStatus); netStatus();
addEventListener('unhandledrejection', e => { if (e.reason?.message) flash(e.reason.message, false); });

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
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
    } catch (e) {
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
  if (r.status === 401 && path !== '/auth/login') { logout(); throw new Error('Phiên hết hạn — đăng nhập lại'); }
  if (!r.ok) { const err = new Error(data?.error || ('HTTP ' + r.status)); err.status = r.status; throw err; }
  return data;
}
function flash(msg, ok = true) {
  el.flash.hidden = !msg;
  el.flash.textContent = msg;
  el.flash.style.color = ok ? 'var(--ok)' : 'var(--bad)';
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { el.flash.hidden = true; }, 5000);
}
function logout() {
  api.authed = false; api.rev = {};
  Object.keys(localStorage).filter(k => k.startsWith(BACKUP)).forEach(k => localStorage.removeItem(k));
  el.mainView.hidden = true; el.loginView.hidden = false;
  $('#logoutBtn').hidden = true;
}
$('#logoutBtn').addEventListener('click', async () => {
  try { await req('POST', '/auth/logout'); } catch { /* session có thể hết rồi */ }
  logout();
});
$('#themeBtn').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? '' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('devorbit-theme', next);
});
document.documentElement.dataset.theme = localStorage.getItem('devorbit-theme') || '';

// ---------- tabs ----------
const tabs = ['overview', 'kanban', 'repos', 'studio', 'quality'];
const tabHandlers = {};
document.querySelectorAll('.tabs button').forEach(b => {
  b.addEventListener('click', () => switchTab(b.dataset.tab));
});
// URL dạng #/kanban?p=p-happy&q=loc&bugs=1 — tải lại/chia sẻ link quay về đúng chỗ; Back/Forward hoạt động.
const view = { q: '', bugs: false };
function routeHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const p = new URLSearchParams(qs || '');
  return { tab: tabs.includes(path) ? path : 'overview', project: p.get('p'), q: p.get('q') || '', bugs: p.get('bugs') === '1' };
}
function writeHash(name, replace = false) {
  const p = new URLSearchParams();
  if (name === 'kanban') { if (api.projectId) p.set('p', api.projectId); if (view.q) p.set('q', view.q); if (view.bugs) p.set('bugs', '1'); }
  const h = '#/' + name + (p.toString() ? '?' + p : '');
  if (location.hash !== h) history[replace ? 'replaceState' : 'pushState'](null, '', h);
}
function switchTab(name, { push = true } = {}) {
  document.querySelectorAll('.tabs button').forEach(b =>
    b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('active', s.id === 'tab-' + name));
  if (push) writeHash(name);
  tabHandlers[name]?.();
}
addEventListener('popstate', () => { if (!api.authed || el.mainView.hidden) return; const r = routeHash(); if (r.project) api.projectId = r.project; view.q = r.q; view.bugs = r.bugs; switchTab(r.tab, { push: false }); });
// So khớp không dấu: "lọc" = "loc", "Đ" = "d".
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// ---------- auth ----------
$('#loginForm').addEventListener('submit', (e) => { e.preventDefault(); loginWith($('#token').value.trim()); });
async function loginWith(token) {
  try {
    await req('POST', '/auth/login', { token }); // máy chủ đặt cookie HttpOnly; không lưu token phía JS
    api.authed = true;
    $('#loginErr').textContent = '';
    await enter();
  } catch (err) {
    $('#loginErr').textContent = err.message;
  }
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
  el.loginView.hidden = true; el.mainView.hidden = false;
  $('#logoutBtn').hidden = false;
  const settings = await req('GET', '/settings');
  if (settings.demo) {
    // Có token/GitHub App thì repo là thật — không ghi "Chưa kết nối GitHub" sai sự thật.
    if (settings.github && settings.github.name !== 'mock') el.demoLabel.textContent = 'Bản cục bộ · GitHub thật (chỉ đọc) · ' + settings.github.name;
    el.demoLabel.hidden = false;
  }
  tabHandlers.overview = loadOverview;
  tabHandlers.kanban = loadKanban;
  tabHandlers.repos = loadRepos;
  tabHandlers.studio = loadStudio;
  tabHandlers.quality = loadQuality;
  const r = routeHash();
  if (r.project) api.projectId = r.project;
  view.q = r.q; view.bugs = r.bugs;
  switchTab(r.tab, { push: false });
}

// ---------- TỔNG QUAN (Q19) ----------
async function loadOverview() {
  const [ov, proj] = await Promise.all([req('GET', '/overview'), req('GET', '/projects')]);
  const next = ov.nextStep ? `${esc(ov.nextStep.project)} · ${esc(ov.nextStep.title)}` : 'Chưa có việc đang làm';
  const act = ov.activity.map(a =>
    `<li><b>${esc(a.action)}</b> · ${esc(a.subject || '')} — ${esc(a.actor)} · ${esc(a.at?.slice(0, 16).replace('T', ' '))}</li>`).join('') || '<li>Chưa có hoạt động</li>';
  const cards = proj.projects.map(p => {
    const pct = p.progress?.percent ?? 0;
    return `<div class="card"><div class="row"><b>${esc(p.name)}</b>
      <span class="pill">${esc(p.group_type)}</span>${p.blocked ? `<span class="badge bad">${p.blocked} chặn</span>` : ''}</span></div>
      <div class="progress" aria-label="Tiến độ ${pct}%" style="margin:8px 0"><i style="width:${pct}%"></i></div>
      <p class="note">Tiến độ ${pct}% · ${esc(p.description || '')}</p>
      <button data-proj="${esc(p.id)}" data-open="kanban">Mở dự án</button></div>`;
  }).join('');
  $('#tab-overview').innerHTML = `
    <div class="grid">
      <div class="card kpi"><b>${ov.counts.pendingAcceptance}</b><span>Chờ nghiệm thu</span></div>
      <div class="card kpi"><b>${ov.counts.blocked}</b><span>Bị chặn</span></div>
      <div class="card kpi"><b>${ov.counts.p0p1}</b><span>Lỗi P0/P1</span></div>
      <div class="card kpi"><b>${ov.counts.staleReports}</b><span>Report cũ</span></div>
    </div>
    <h2>Dự án</h2>${cards}
    <div class="card"><h2>Hành động tiếp theo</h2><p>${next}</p>
      <p class="note">Đồng bộ mới nhất: ${esc(ov.syncedAt || 'chưa đồng bộ')} · Nguồn: ${esc(ov.source.repos)}</p></div>
    <div class="card"><h2>Hoạt động gần đây</h2><ul>${act}</ul></div>`;
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openProject(b.dataset.proj, b.dataset.open)));
}
async function openProject(id, tab = 'kanban') {
  api.projectId = id; view.q = ''; view.bugs = false;
  switchTab(tab);
}

// ---------- KANBAN (Q06 Q09) ----------
async function loadKanban() {
  if (!api.projectId) {
    const proj = await req('GET', '/projects');
    api.projectId = proj.projects[0]?.id || null;
    if (!api.projectId) { $('#tab-kanban').innerHTML = '<p>Chưa có dự án.</p>'; return; }
  }
  const pid = api.projectId;
  const [items, ms, ideas, agents, reps, pov] = await Promise.all([
    req('GET', `/projects/${pid}/items`),
    req('GET', `/projects/${pid}/milestones`),
    req('GET', `/projects/${pid}/ideas`),
    req('GET', `/projects/${pid}/agents`),
    req('GET', `/projects/${pid}/reports`),
    req('GET', `/projects/${pid}/overview`).catch(() => ({ docs: [] }))
  ]);
  api.items = items;
  const states = ['todo', 'doing', 'review', 'blocked', 'accepted'];
  const isBug = i => (i.labels || []).some(l => /^(bug|lỗi|loi)$/i.test(l)) || /^\s*\[?(bug|lỗi)\]?\b/i.test(i.title);
  const match = i => (!view.q || fold(i.title + ' ' + (i.labels || []).join(' ')).includes(fold(view.q))) && (!view.bugs || isBug(i));
  let shown = 0, total = 0;
  const colHtml = st => {
    const list = items.board.find(b => b.state === st).items, vis = list.filter(match);
    shown += vis.length; total += list.length;
    return `<div class="col" data-state="${st}" role="group" aria-label="${st}: ${vis.length} việc"><h3>${st} · ${vis.length === list.length ? list.length : vis.length + '/' + list.length}</h3>
      ${vis.map(i => cardHtml(i, st)).join('')}</div>`;
  };
  function cardHtml(i, st) {
    return `<div class="card-item" draggable="true" tabindex="0" data-id="${esc(i.id)}" data-rev="${i.revision}" aria-describedby="kHelp"
      data-labels="${esc(JSON.stringify(i.labels || []).replace(/"/g, '&quot;'))}">
      <b>${esc(i.title)}</b>
      <div class="meta">w${i.weight}${(i.labels || []).length ? ' · ' + i.labels.map(esc).join(', ') : ''}${i.blocked_reason ? ' · 🚫 ' + esc(i.blocked_reason) : ''}${i.evidence ? ' · ✅ bằng chứng' : ''}</div>
      <select class="move" data-move="${esc(i.id)}" aria-label="Chuyển «${esc(i.title)}» sang">${states.map(s2 => `<option value="${s2}"${s2 === st ? ' selected' : ''}>${s2}</option>`).join('')}</select></div>`;
  }
  const boardHtml = states.map(colHtml).join('');
  $('#tab-kanban').innerHTML = `
    <div class="row"><h2>Kanban · ${esc(pid)}</h2>
      <select id="projPick" aria-label="Chọn dự án">${(await projectOptions()).join('')}</select>
      <span class="pill">Tiến độ ${items.progress.percent ?? 0}%</span></div>
    <div class="row"><input id="kFilter" type="search" aria-label="Lọc việc (gõ không dấu cũng được)" placeholder="Lọc việc…" value="${esc(view.q)}" style="flex:1">
      <label class="row" style="width:auto"><input id="kBugs" type="checkbox" style="width:auto"${view.bugs ? ' checked' : ''}> Chỉ lỗi</label>
      <span class="note" role="status">Đang hiện ${shown}/${total} việc</span></div>
    <p id="kHelp" class="note">Bàn phím: ←/→ chọn thẻ, Shift+←/→ chuyển thẻ sang cột bên cạnh. Cảm ứng: dùng ô "Chuyển sang" trên thẻ.</p>
    <div class="board" id="board">${boardHtml}</div>
    <h2>Ý tưởng</h2>
    <div class="card"><div class="row">
      <input id="ideaTitle" aria-label="Ý tưởng mới" placeholder="Ý tưởng mới" style="flex:1">
      <button id="ideaToBacklog" class="ghost">Lưu + vào backlog</button>
      <button id="ideaAdd" class="primary">Lưu ý tưởng</button></div>
      <ul>${ideas.map(i => `<li>${esc(i.title)} <span class="pill">${esc(i.state)}</span>
        ${i.state === 'backlog' ? '' : `<button data-idea="${esc(i.id)}">Vào backlog</button>`}</li>`).join('') || '<li class="note">Chưa có</li>'}</ul></div>
    <h2>Phân công agent (M3.1)</h2>
    <div class="card"><div class="row"><input id="agentName" aria-label="Tên agent" placeholder="Tên agent" style="flex:1">
      <button id="agentAdd" class="primary">Thêm</button></div>
      <ul>${agents.map(a => `<li>${esc(a.name)} <span class="pill">${esc(a.role)}</span>
        · báo cáo cuối: ${esc(a.lastReportAt || a.last_report_at || 'chưa có')}</li>`).join('') || '<li class="note">Chưa có agent</li>'}</ul>
      ${reps.length ? `<h3>Report cần chủ nghiệm thu</h3><ul>${reps.filter(r => r.review_state === 'pending')
        .map(r => `<li><b>${esc(r.agent_name)}</b> · ${esc(r.status)} — ${esc(r.summary)}
        <button data-approve="${esc(r.id)}" data-approve-id="${esc(r.id)}">Duyệt</button>
        <button data-reject="${esc(r.id)}">Từ chối</button></li>`).join('') || '<li class="note">Không có report chờ</li>'}</ul>` : ''}</div>
    <div class="card"><h2>Mốc</h2>
      <div class="row"><input id="msTitle" aria-label="Tên mốc mới" placeholder="Mốc mới" style="flex:1"><button id="msAdd">Thêm mốc</button></div>
      <ul>${ms.map(m => `<li>${esc(m.title)} <span class="pill">${esc(m.status)}</span> · ${m.progress?.percent ?? 0}%
        <button data-ms="${esc(m.id)}" data-ms-title="${esc(m.title)}" data-ms-rev="${m.revision}">đóng</button></li>`).join('') || '<li class="note">Chưa có mốc</li>'}</ul></div>
    <h2>Tài liệu (Q19)</h2>
    <div class="card"><ul>${(pov.docs || []).map(d => `<li>${esc(d.title)}${d.revision_ref ? ` <span class="pill">${esc(d.revision_ref)}</span>` : ''}</li>`).join('') || '<li class="note">Chưa có tài liệu cho dự án này</li>'}</ul></div>
    <h2>Thêm việc / phụ thuộc</h2>
    <div class="card"><div class="row">
      <input id="itemTitle" aria-label="Tên việc mới" placeholder="Việc mới" style="flex:1">
      <select id="itemWeight" aria-label="Trọng số việc">${[1, 2, 3, 5, 8, 13].map(w => `<option value="${w}">w${w}</option>`).join('')}</select>
      <button id="itemAdd" class="primary">Thêm</button>
      <span class="note">Phụ thuộc: nhập id việc, ví dụ <code>i-1,i-2</code></span>
      <input id="itemDeps" aria-label="Phụ thuộc (mã việc, cách nhau dấu phẩy)" placeholder="i-1,i-2" style="max-width:160px">
      <button id="itemDep">Thêm việc + phụ thuộc</button></div></div>`;

  // kéo/thả + điều hướng bàn phím (Q06)
  let dragging = null;
  const board = $('#board');
  board.addEventListener('dragstart', e => {
    dragging = e.target.closest('.card-item')?.dataset.id || null;
  });
  board.addEventListener('drop', async e => {
    e.preventDefault();
    const col = e.target.closest('.col');
    if (!col || !dragging) return;
    await moveItem(dragging, col.dataset.state);
  });
  board.addEventListener('keydown', e => {
    const card = e.target.closest('.card-item');
    if (!card || e.target.tagName === 'SELECT') return;
    if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const from = states.indexOf(card.closest('.col').dataset.state);
      const to = states[from + (e.key === 'ArrowRight' ? 1 : -1)];
      if (to) moveItem(card.dataset.id, to);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const cards = [...board.querySelectorAll('.card-item')];
      const ix = cards.indexOf(card);
      const nx = e.key === 'ArrowRight' ? Math.min(cards.length - 1, ix + 1) : Math.max(0, ix - 1);
      cards[nx]?.focus();
    }
    if (e.key === 'Enter') { card.classList.toggle('selected'); e.target.closest('.col')?.classList; }
  });
  board.addEventListener('change', e => { const s2 = e.target.closest('select.move'); if (s2) moveItem(s2.dataset.move, s2.value); });
  board.addEventListener('dragover', e => e.preventDefault());
  if (api.focusId) { board.querySelector(`.card-item[data-id="${CSS.escape(api.focusId)}"]`)?.focus(); api.focusId = null; }
  const refilter = () => { view.q = $('#kFilter').value.trim(); view.bugs = $('#kBugs').checked; writeHash('kanban', true); };
  $('#kFilter').addEventListener('change', () => { refilter(); loadKanban(); });
  $('#kFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { refilter(); loadKanban().then(() => $('#kFilter').focus()); } });
  $('#kBugs').addEventListener('change', () => { refilter(); loadKanban().then(() => $('#kBugs').focus()); });
  $('#projPick').addEventListener('change', async e => { api.projectId = e.target.value; writeHash('kanban'); loadKanban(); });
  $('#itemAdd').addEventListener('click', () => addItem());
  $('#itemDep').addEventListener('click', () => addItem(true));
  async function addItem(withDeps) {
    const title = $('#itemTitle').value.trim();
    if (!title) return flash('Thiếu tiêu đề việc', false);
    try {
      const body = { title, weight: Number($('#itemWeight').value) };
      if (withDeps) {
        const deps = $('#itemDeps').value.split(',').map(s => s.trim()).filter(Boolean);
        if (deps.length) body.dependencies = deps;
      }
      await req('POST', `/projects/${pid}/items`, body);
      flash('Đã thêm việc'); loadKanban();
    } catch (e2) { flash(e2.message, false); }
  }
  async function moveItem(id, toState) {
    const card = board.querySelector(`.card-item[data-id="${id}"]`);
    const from = card?.closest('.col')?.dataset.state;
    if (from === toState) return;
    let body = { state: toState };
    // server bắt lý do: blocked/cancelled; accepted cần bằng chứng + nghiệm thu (Q05)
    if (toState === 'blocked') body.blockedReason = prompt('Lý do chặn:') || 'Chưa có lý do';
    if (toState === 'cancelled') body.cancelReason = prompt('Lý do hủy (rời mẫu số):') || 'Hủy';
    if (toState === 'accepted') {
      body.evidence = prompt('Bằng chứng (bắt buộc):') || '';
      body.reviewer = prompt('Người nghiệm thu:') || 'owner-local';
    }
    try {
      const r = await req('PATCH', `/items/${id}`, body, { ifMatch: card?.dataset.rev || api.rev[id] });
      api.rev[id] = r.revision;
      flash('Đã chuyển: ' + id + ' → ' + toState);
      api.focusId = id; // giữ focus trên thẻ vừa chuyển sau khi vẽ lại
      loadKanban();
    } catch (e2) {
      if (String(e2.message).includes('Xung đột')) { flash('Trùng phiên bản (If-Match) — tải lại thẻ', false); loadKanban(); return; }
      flash(e2.message, false);
    }
  }
  // Ủy quyền ở cấp tab (nút ý tưởng/report/mốc nằm NGOÀI #board). Gán onclick để không cộng dồn listener khi vẽ lại.
  $('#tab-kanban').onclick = async e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    try {
      if (btn.dataset.approve) {
        const r = await req('POST', `/reports/${btn.dataset.approve}/approve`, { approve: true }, { ifMatch: 1 });
        flash('Đã duyệt report ' + btn.dataset.approve); loadKanban();
      }
      if (btn.dataset.reject) {
        await req('POST', `/reports/${btn.dataset.reject}/approve`, { approve: false }, { ifMatch: 1 });
        flash('Đã từ chối report'); loadKanban();
      }
      if (btn.dataset.ms) {
        const m = await req('PATCH', `/milestones/${btn.dataset.ms}`, { status: btn.dataset.msTitle === 'Đã xong' ? 'done' : 'done' }, { ifMatch: btn.dataset.msRev });
        flash('Đã đóng mốc'); loadKanban();
      }
      if (btn.dataset.idea) {
        const r = await req('POST', `/ideas/${btn.dataset.idea}/to-backlog`, {});
        flash(r.duplicate ? 'Ý tưởng đã có trong backlog' : 'Ý tưởng đã vào backlog (' + r.itemId + ')'); loadKanban();
      }
    } catch (e2) { flash(e2.message, false); }
  };
  $('#ideaAdd').addEventListener('click', async () => {
    const t = $('#ideaTitle').value.trim();
    if (!t) return;
    await req('POST', `/projects/${pid}/ideas`, { title: t });
    flash('Đã lưu ý tưởng'); loadKanban();
  });
  $('#ideaToBacklog').addEventListener('click', async () => {
    const t = $('#ideaTitle').value.trim();
    if (!t) return;
    await req('POST', `/projects/${pid}/ideas`, { title: t, toBacklog: true });
    flash('Ý tưởng + việc trong backlog'); loadKanban();
  });
  $('#msAdd').addEventListener('click', async () => {
    const t = $('#msTitle').value.trim();
    if (!t) return;
    await req('POST', `/projects/${pid}/milestones`, { title: t });
    flash('Đã thêm mốc'); loadKanban();
  });
  $('#agentAdd').addEventListener('click', async () => {
    const n = $('#agentName').value.trim();
    if (!n) return;
    await req('POST', `/projects/${pid}/agents`, { name: n, role: 'developer', source: 'report' });
    flash('Đã thêm agent'); loadKanban();
  });
}
async function projectOptions() {
  const proj = await req('GET', '/projects');
  return proj.projects.map(p =>
    `<option value="${esc(p.id)}" ${p.id === api.projectId ? 'selected' : ''}>${esc(p.name)}</option>`);
}

// ---------- REPO · ĐỒNG BỘ (Q03 Q04) ----------
async function loadRepos() {
  const [repos, available, proj, jobs] = await Promise.all([
    req('GET', '/repos'),
    req('POST', '/repos/import', {}).catch(() => ({ available: [] })),
    req('GET', '/projects'),
    req('GET', '/jobs?limit=15').catch(() => [])
  ]);
  const projList = proj.projects;
  const ACTIVE = ['queued', 'running', 'retrying'];
  const PERM = { checks: 'Checks', contents: 'Contents', pull_requests: 'Pull requests', dependabot_alerts: 'Dependabot alerts' };
  // Pha 2: không tuyên bố dữ liệu đầy đủ khi bị cắt hoặc thiếu quyền.
  const dataNote = r => [
    r.truncated ? '<span class="badge bad">BỊ CẮT</span> <span class="note">chạm GITHUB_MAX_PAGES — dữ liệu chưa đầy đủ</span>' : '',
    r.missingPermissions?.length ? `<span class="badge warn">THIẾU QUYỀN</span> <span class="note">${esc(r.missingPermissions.map(p => PERM[p] || p).join(', '))}</span>` : ''
  ].filter(Boolean).join(' ');
  const jobLine = j => j ? `<span class="pill">${esc(j.state)}</span>${j.attempt > 1 ? ` <span class="note">lần ${esc(String(j.attempt))}</span>` : ''}` : '';
  $('#tab-repos').innerHTML = `
    <h2>Repo đã kết nối (${repos.length})</h2>
    <div class="card table-wrap"><table><tr><th>Repo</th><th>Tên</th><th>Riêng tư</th><th>Trạng thái</th><th>Thao tác</th></tr>
    ${repos.map(r => `<tr><td><b>${esc(r.name)}</b> <span class="note">${esc(r.provider_repo_id)}</span></td>
      <td>${esc(r.name)}</td><td>${r.is_private ? 'Riêng tư' : 'Công khai'}</td>
      <td>${r.last_sync ? esc(r.last_sync) : 'chưa đồng bộ'}${r.disconnected ? ' <span class="badge bad">ĐÃ NGẮT</span>' : ''}
        ${jobLine(r.lastJob)} ${dataNote(r)}</td>
      <td class="row">
        <button data-sync="${esc(r.id)}" data-job="${esc(r.id)}">Đồng bộ</button>
        ${r.disconnected
          ? `<button data-reconnect="${esc(r.id)}" class="primary">Nối lại</button>`
          : `<button data-disconnect="${esc(r.id)}" class="danger">Ngắt</button>`}
      </td></tr>`).join('')}</table></div>
    <h2>Job đồng bộ gần đây</h2>
    <div class="card table-wrap"><table><tr><th>Job</th><th>Repo</th><th>Trạng thái</th><th>Lần thử</th><th>Ghi chú</th><th>Thao tác</th></tr>
    ${jobs.map(j => `<tr><td><code>${esc(j.id)}</code></td><td>${esc(j.repo_id || '')}</td><td><span class="pill">${esc(j.state)}</span></td>
      <td>${esc(String(j.attempt ?? 0))}</td>
      <td>${j.truncated ? '<span class="badge bad">BỊ CẮT</span> ' : ''}${esc(j.incomplete_reason || j.error || '')}${j.next_run_at && ACTIVE.includes(j.state) ? ` <span class="note">chạy lại lúc ${esc(j.next_run_at)}</span>` : ''}</td>
      <td>${ACTIVE.includes(j.state) ? `<button data-cancel="${esc(j.id)}" class="danger">Hủy</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="note">Chưa có job</td></tr>'}
    </table></div>
    <h2>Repo có thể nhập (${available.available?.length ?? 0})</h2>
    <div class="card"><div class="row">
      ${available.available?.map(a => `<label class="row" style="width:auto"><input type="checkbox" class="pickRepo" value="${esc(a.provider_repo_id)}" style="width:auto"> ${esc(a.name)}${a.is_private ? ' (riêng tư)' : ''}</label>`).join('') || '<span class="note">Hết</span>'}
      <button id="importPicks" class="primary">Nhập những mục đã chọn</button></div>
      <h3>Gắn repo cho dự án</h3>
      <div class="row"><select id="assignRepo" aria-label="Repo cần gán">${repos.map(r => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select>
        <select id="assignProj" aria-label="Gán vào dự án">${projList.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
        <button id="assignBtn">Gắn</button></div>
      <p class="note">Ngắt kết nối: ngừng đọc, giữ dữ liệu cũ, không tự xóa hay xuất bản (Q03).</p></div>`;
  document.querySelectorAll('[data-sync]').forEach(b => b.addEventListener('click', async () => {
    const out = await req('POST', `/repos/${b.dataset.sync}/sync`);
    flash('Job ' + out.jobId + ' · ' + out.state, true);
    if (out.jobId) setTimeout(() => {
      req('GET', `/jobs/${out.jobId}`).then(j => {
        flash('Job ' + j.id + ' → ' + j.state + (j.error ? ' · ' + j.error : '') + (j.incomplete_reason ? ' · ' + j.incomplete_reason : ''), !['failed', 'permission-lost', 'throttled', 'timeout'].includes(j.state));
        loadRepos();
      }).catch(() => {});
    }, 700);
  }));
  document.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', async () => {
    const j = await req('POST', `/jobs/${b.dataset.cancel}/cancel`); flash('Job ' + j.id + ' → ' + j.state, true); loadRepos();
  }));
  document.querySelectorAll('[data-disconnect]').forEach(b => b.addEventListener('click', async () => {
    await req('POST', `/repos/${b.dataset.disconnect}/disconnect`); flash('Đã ngắt ' + b.dataset.disconnect); loadRepos();
  }));
  document.querySelectorAll('[data-reconnect]').forEach(b => b.addEventListener('click', async () => {
    await req('POST', `/repos/${b.dataset.reconnect}/reconnect`); flash('Đã nối lại'); loadRepos();
  }));
  $('#importPicks').addEventListener('click', async () => {
    const picked = [...document.querySelectorAll('.pickRepo:checked')].map(c => c.value);
    if (!picked.length) return flash('Chưa chọn repo nào', false);
    const r = await req('POST', '/repos/import', { only: picked });
    flash('Đã nhập ' + r.imported + ' repo'); loadRepos();
  });
  $('#assignBtn').addEventListener('click', async () => {
    await req('POST', '/repos/assign', { repoIds: [$('#assignRepo').value], projectId: $('#assignProj').value });
    flash('Đã gắn repo cho dự án'); loadRepos();
  });
}

// ---------- STUDIO (Q10 Q11 Q20) ----------
async function loadStudio() {
  const drafts = await listDrafts();
  const q = await insightsSafe('');
  $('#tab-studio').innerHTML = `
    <h2>Bản nháp &amp; phiên bản</h2>
    <div class="card"><div class="row">
      <input id="slug" aria-label="Slug bản nháp mới" placeholder="slug (a-z, 0-9, -)" style="flex:1" pattern="^[a-z0-9]+(-[a-z0-9]+)*$">
      <button id="newDraft" class="primary">Tạo draft từ mẫu</button>
      <input id="draftPick" aria-label="Chọn bản nháp" list="draftList" placeholder="Chọn draft" style="flex:1">
      <datalist id="draftList">${drafts.map(d => `<option value="${esc(d.id)}" label="${esc(d.slug)}"></option>`).join('')}</datalist></div>
      <div id="draftBody">${drafts.length ? '<p class="note">Chọn draft để chỉnh. Duyệt tạo revision mới — sửa sau duyệt phải tạo revision khác (Q20).</p>' : ''}</div>
      <div id="editor" hidden>
        <h3>Nội dung</h3>
        <div class="row"><input id="eName" placeholder="Tên"><input id="eCat" placeholder="Danh mục"></div>
        <div class="row"><input id="eSummary" placeholder="Tóm tắt (<=200)"><input id="eBody" placeholder="Nội dung (<=3000)"></div>
        <div class="row"><input id="eDemo" placeholder="Link dùng thử (https host cho phép)"><input id="eDownload" placeholder="Link tải (https host cho phép)"></div>
        <div class="row"><input id="eFeatures" placeholder="Tính năng, chia dấu ;"></div>
        <div class="row">
          <label>Nền tảng <select id="ePlatform"><option value="web">Web</option><option value="windows">Windows</option><option value="game">Game</option><option value="other">Khác</option></select></label>
          <label>Trạng thái <select id="eStatus"><option value="released">Đã phát hành</option><option value="beta">Thử nghiệm</option><option value="in-development">Đang phát triển</option></select></label>
          <label>Tông màu <select id="eTone"><option value="blue">Xanh dương</option><option value="green">Xanh lá</option><option value="gold">Vàng cam</option><option value="purple">Tím</option><option value="rose">Hồng</option><option value="teal">Xanh ngọc</option></select></label>
          <label style="width:auto"><input type="checkbox" id="eFeatured" style="width:auto"> Nổi bật</label>
        </div>
        <div class="row"><input id="eVideo" aria-label="Video" placeholder="Video: ID YouTube 11 ký tự hoặc MP4/WebM HTTPS"><input id="eCover" aria-label="Ảnh bìa" placeholder="Ảnh bìa 1600×900 (https host cho phép)"></div>
        <label for="eDownloads">Bản tải — mỗi dòng: os, arch, phiên bản, kênh (stable/beta), URL, SHA-256 (tùy chọn)</label>
        <textarea id="eDownloads" rows="3" placeholder="windows, x64, 1.0.0, stable, https://github.com/o/r/releases/download/v1.0.0/app.exe"></textarea>
        <button id="saveDraft" class="primary">Lưu draft</button>
        <button id="previewDraft">Xem trước (không công bố)</button>
        <button id="compareDraft">So sánh với bản đang hiển thị</button>
        <button id="approveDraft" class="primary">Duyệt &amp; tạo revision</button>
        <div id="comparePanel"></div>
        <h3>Thư viện ảnh</h3>
        <div id="mediaPanel"></div>
        <div class="row"><input id="mUrl" aria-label="URL ảnh" placeholder="URL ảnh https (host cho phép)"><input id="mDesc" aria-label="Mô tả ảnh" placeholder="Mô tả (alt) — bắt buộc"><button id="addMedia">Thêm ảnh</button></div>
        <h3>Liên kết &amp; bản tải</h3>
        <div id="linkPanel"></div>
        <h3>Đổi slug</h3>
        <p class="note">URL công khai đổi sau lần duyệt kế; slug cũ đã duyệt tự chuyển hướng 301.</p>
        <div class="row"><input id="newSlug" aria-label="Slug mới" placeholder="slug-moi (a-z, 0-9, -)"><button id="renameDraft">Đổi slug</button></div>
        <h3>Chia sẻ &amp; chiến dịch</h3>
        <p class="note">Chỉ dùng bản đang công khai. DevOrbit không tự đăng bài hay mua quảng cáo.</p>
        <div class="row"><input id="uSource" aria-label="utm_source" placeholder="utm_source (vd. facebook)" maxlength="40">
          <input id="uMedium" aria-label="utm_medium" placeholder="utm_medium (vd. social, qr)" maxlength="40">
          <input id="uCampaign" aria-label="utm_campaign" placeholder="utm_campaign (vd. ra-mat)" maxlength="40"></div>
        <button id="genShare">Tạo caption + QR</button> <button id="saveCampaign">Lưu chiến dịch</button>
        <div id="sharePanel" aria-live="polite"></div>
        <div id="campaignList"></div>
      </div>
      <div id="revList"></div>
      <h3>Xuất site tĩnh</h3>
      <p class="note">Tạo thư mục mới trong dist/site/ với mọi trang đang công khai (đọc được khi tắt JS). Không tự deploy.</p>
      <button id="exportSite">Xuất toàn bộ site</button>
      <h3>Thống kê (Q15)</h3>
      <div class="row"><label>Từ <input id="iFrom" type="date"></label><label>Đến <input id="iTo" type="date"></label>
        <label>Slug <input id="iSlug" placeholder="(tất cả)"></label><label>Chiến dịch <input id="iCamp" placeholder="(tất cả)"></label>
        <button id="iLoad">Xem</button></div>
      <div id="insights" aria-live="polite">${renderInsights(q)}</div>
    </div>`;
  const openEditor = (d) => {
    $('#editor').hidden = false;
    editing = { id: d.id, rev: d.revision, content: d.content || {} };
    $('#eName').value = d.content?.name || ''; $('#eCat').value = d.content?.category || '';
    $('#eSummary').value = d.content?.summary || ''; $('#eBody').value = d.content?.body || '';
    $('#eDemo').value = d.content?.demo || ''; $('#eDownload').value = d.content?.download || '';
    $('#eFeatures').value = (d.content?.features || []).join('; ');
    $('#ePlatform').value = d.content?.platform || 'other';
    $('#eStatus').value = d.content?.status || 'released';
    $('#eFeatured').checked = d.content?.featured === true;
    $('#eTone').value = d.content?.tone || 'blue';
    $('#eVideo').value = d.content?.video || d.content?.videoId || '';
    $('#eCover').value = d.content?.cover || '';
    $('#eDownloads').value = (d.content?.downloads || []).map(x => [x.os, x.arch, x.version, x.channel || 'stable', x.url, x.sha256 || ''].join(', ')).join('\n');
    $('#comparePanel').innerHTML = '';
    $('#sharePanel').innerHTML = '';
    $('#newSlug').value = '';
    offerRestore(d);
    renderMedia(d.id, d.media || []);
    renderLinks(d.id);
    renderCampaigns(d.id);
    $('#revList').innerHTML = '<h3>Revision</h3><ul>' + (d.revisions?.map(r =>
      `<li><span class="pill">${esc(r.state)}</span> ${esc(r.content_hash)} · duyệt ${esc(r.approved_at || '')}
        ${r.state === 'published' ? `<button data-export="${esc(r.id)}">Xuất tĩnh</button>
        <button data-withdraw="${esc(r.id)}" class="danger">Rút</button>` : `<button data-restore="${esc(r.id)}">Khôi phục bản này</button>`}</li>`).join('') || '<li class="note">Chưa có revision</li>') + '</ul>';
    document.querySelectorAll('[data-restore]').forEach(b => b.addEventListener('click', async () => {
      try {
        const r = await req('POST', `/revisions/${b.dataset.restore}/restore`, {});
        flash('Đã khôi phục — revision mới ' + r.revisionId + ' đang công khai'); loadStudio();
      } catch (e2) { flash(e2.message, false); }
    }));
    document.querySelectorAll('[data-export]').forEach(b => b.addEventListener('click', async () => {
      const r = await req('POST', `/revisions/${b.dataset.export}/export`, {});
      flash('Đã xuất: ' + r.dir + ' (tĩnh, chỉ dữ liệu công khai)'); loadStudio();
    }));
    document.querySelectorAll('[data-withdraw]').forEach(b => b.addEventListener('click', async () => {
      await req('POST', `/revisions/${b.dataset.withdraw}/withdraw`, {});
      flash('Đã rút revision — trang thành 410, giữ lịch sử để khôi phục (Q20)'); loadStudio();
    }));
  };
  $('#newDraft').addEventListener('click', async () => {
    const slug = $('#slug').value.trim();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return flash('Slug phải dạng a-z, 0-9, -', false);
    try {
      const r = await req('POST', '/drafts', { content: null, slug });
      flash('Đã tạo draft ' + r.id); loadStudio();
    } catch (e2) { flash(e2.message, false); }
  });
  $('#draftPick').addEventListener('change', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    const d = await req('GET', '/drafts/' + id);
    openEditor(d);
  });
  $('#editor').addEventListener('input', backupEditor);
  $('#editor').addEventListener('change', backupEditor);
  $('#saveDraft').addEventListener('click', async () => {
    if (!editing) return;
    const id = editing.id, cur = editing;
    const content = {
      ...cur.content,
      name: $('#eName').value.trim() || cur.content?.name,
      category: $('#eCat').value.trim() || cur.content?.category,
      summary: $('#eSummary').value.trim(), body: $('#eBody').value.trim(),
      demo: $('#eDemo').value.trim(), download: $('#eDownload').value.trim(),
      features: $('#eFeatures').value.split(';').map(s => s.trim()).filter(Boolean),
      platform: $('#ePlatform').value, status: $('#eStatus').value, featured: $('#eFeatured').checked, tone: $('#eTone').value,
      video: $('#eVideo').value.trim(), cover: $('#eCover').value.trim(),
      downloads: $('#eDownloads').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const [os, arch, version, channel, url, sha256] = l.split(',').map(s => s.trim());
        return { os, arch, version, channel: channel || 'stable', url, ...(sha256 ? { sha256 } : {}) };
      })
    };
    try {
      const r = await req('PATCH', '/drafts/' + id, { content }, { ifMatch: cur.rev });
      localStorage.removeItem(BACKUP + id);
      flash('Đã lưu draft (revision ' + r.revision + ') — cần duyệt lại nếu đã public'); loadStudio();
    } catch (e2) {
      backupEditor();
      flash(e2.status === 409 ? 'Bản nháp đã được sửa ở nơi khác — KHÔNG ghi đè. Nội dung của bạn được giữ trên máy này: chọn lại bản nháp để xem bản mới và khôi phục phần của bạn.' : e2.message, false);
    }
  });
  $('#previewDraft').addEventListener('click', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    const r = await req('POST', `/drafts/${id}/preview`, {});
    flash('Preview: ' + r.previewDir + ' — chưa công bố'); loadStudio();
  });
  $('#approveDraft').addEventListener('click', async () => {
    if (!editing) return;
    const id = editing.id;
    try {
      // duyệt đúng bản đang xem; nơi khác vừa sửa => 409, không duyệt nhầm nội dung chưa xem
      const r = await req('POST', `/drafts/${id}/approve`, {}, { ifMatch: editing.rev });
      const bad = (r.links || []).filter(l => l.state !== 'ok');
      flash('Revision ' + r.revisionId + ' đã duyệt.' + (bad.length ? ` ${bad.length} link lỗi/thu hồi bị ẩn ở trang public.` : '')
        + (r.linkChecker && !r.linkChecker.verified ? ' (Kiểm link: giả lập/chưa xác minh)' : ''), !bad.length);
      loadStudio();
    } catch (e2) { flash(e2.message, false); }
  });
  $('#compareDraft').addEventListener('click', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    const c = await req('GET', `/drafts/${id}/compare`);
    const show = v => esc(typeof v === 'string' ? v : JSON.stringify(v));
    $('#comparePanel').innerHTML = !c.liveRevision ? '<p class="note">Chưa có bản đang hiển thị — duyệt lần đầu sẽ công khai toàn bộ.</p>'
      : !c.draftValid ? `<p class="badge bad">Bản nháp chưa hợp lệ: ${esc(c.draftError)}</p>`
      : c.unchanged ? '<p class="note">Không khác bản đang hiển thị.</p>'
      : `<table><thead><tr><th scope="col">Trường</th><th scope="col">Đang hiển thị</th><th scope="col">Bản nháp</th></tr></thead><tbody>${c.changes.map(x =>
        `<tr><td>${esc(x.field)}</td><td>${show(x.live)}</td><td>${show(x.draft)}</td></tr>`).join('')}</tbody></table>`;
  });
  $('#renameDraft').addEventListener('click', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    try {
      const cur = await req('GET', '/drafts/' + id);
      const r = await req('POST', `/drafts/${id}/rename`, { slug: $('#newSlug').value.trim() }, { ifMatch: cur.revision });
      flash('Đã đổi slug thành ' + r.slug + ' — duyệt lại để áp dụng'); loadStudio();
    } catch (e2) { flash(e2.message, false); }
  });
  const utmQuery = () => {
    const p = { source: $('#uSource').value.trim(), medium: $('#uMedium').value.trim(), campaign: $('#uCampaign').value.trim() };
    return p.source || p.medium || p.campaign ? '?' + new URLSearchParams(p).toString() : '';
  };
  $('#genShare').addEventListener('click', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    try { renderShare(await req('GET', `/drafts/${id}/share${utmQuery()}`)); }
    catch (e2) { $('#sharePanel').innerHTML = ''; flash(e2.message, false); }
  });
  $('#saveCampaign').addEventListener('click', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    try {
      const r = await req('POST', `/drafts/${id}/campaigns`, { source: $('#uSource').value, medium: $('#uMedium').value, campaign: $('#uCampaign').value });
      flash(r.duplicate ? 'Chiến dịch đã có sẵn' : 'Đã lưu chiến dịch'); renderCampaigns(id);
    } catch (e2) { flash(e2.message, false); }
  });
  $('#iLoad').addEventListener('click', async () => {
    const p = new URLSearchParams();
    for (const [k, el] of [['from', '#iFrom'], ['to', '#iTo'], ['slug', '#iSlug'], ['campaign', '#iCamp']]) if ($(el).value.trim()) p.set(k, $(el).value.trim());
    try { $('#insights').innerHTML = renderInsights(await req('GET', '/insights?' + p)); } catch (e2) { flash(e2.message, false); }
  });
  $('#exportSite').addEventListener('click', async () => {
    try { const r = await req('POST', '/site/export', {}); flash(`Đã xuất ${r.files} tệp vào ${r.dir}`); }
    catch (e2) { flash(e2.message, false); }
  });
  $('#addMedia').addEventListener('click', async () => {
    const id = $('#draftPick').value;
    if (!id) return;
    try {
      await req('POST', `/drafts/${id}/media`, { kind: 'image', url: $('#mUrl').value.trim(), description: $('#mDesc').value.trim() });
      $('#mUrl').value = ''; $('#mDesc').value = '';
      const d = await req('GET', '/drafts/' + id);
      renderMedia(id, d.media || []);
      flash('Đã thêm ảnh — ra public sau lần duyệt kế');
    } catch (e2) { flash(e2.message, false); }
  });
}
let editing = null;
const EDITOR_FIELDS = ['eName', 'eCat', 'eSummary', 'eBody', 'eDemo', 'eDownload', 'eFeatures', 'ePlatform', 'eStatus', 'eTone', 'eFeatured', 'eVideo', 'eCover', 'eDownloads'];
function backupEditor() {
  if (!editing) return;
  const v = {}; for (const k of EDITOR_FIELDS) { const x = $('#' + k); if (x) v[k] = x.type === 'checkbox' ? x.checked : x.value; }
  localStorage.setItem(BACKUP + editing.id, JSON.stringify({ at: new Date().toISOString(), rev: editing.rev, v }));
}
function offerRestore(d) {
  $('#restoreBar')?.remove();
  let b; try { b = JSON.parse(localStorage.getItem(BACKUP + d.id) || 'null'); } catch { b = null; }
  if (!b?.v) return;
  const same = EDITOR_FIELDS.every(k => { const x = $('#' + k); return !x || String(x.type === 'checkbox' ? x.checked : x.value) === String(b.v[k]); });
  if (same) { localStorage.removeItem(BACKUP + d.id); return; }
  const bar = document.createElement('div');
  bar.id = 'restoreBar'; bar.className = 'card warn'; bar.setAttribute('role', 'alert');
  bar.innerHTML = `<p>Có nội dung chưa lưu trên máy này (${esc(new Date(b.at).toLocaleString('vi-VN'))}, dựa trên revision ${esc(b.rev)}${b.rev !== d.revision ? ' — máy chủ đã có revision ' + esc(d.revision) + ', kiểm tra trước khi lưu' : ''}).</p>
    <button id="doRestore" class="primary">Khôi phục vào ô sửa</button> <button id="dropRestore">Bỏ bản sao lưu</button>`;
  $('#editor').prepend(bar);
  $('#doRestore').addEventListener('click', () => {
    for (const k of EDITOR_FIELDS) { const x = $('#' + k); if (x && k in b.v) { if (x.type === 'checkbox') x.checked = b.v[k]; else x.value = b.v[k]; } }
    bar.remove(); flash('Đã khôi phục — kiểm tra rồi bấm Lưu');
  });
  $('#dropRestore').addEventListener('click', () => { localStorage.removeItem(BACKUP + d.id); bar.remove(); });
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
    <p>Đích: <code>${esc(s.target)}</code> <button data-copy="${esc(s.target)}">Sao chép</button></p>
    <div class="row" style="align-items:flex-start">
      <figure style="margin:0"><img src="${qr}" alt="Mã QR tới ${esc(s.target)}" width="200" height="200">
        <figcaption><a href="${qr}" download="qr.svg">Tải QR (SVG)</a></figcaption></figure>
      <div style="flex:1">${s.captions.map(c => `<label>${esc(c.label)} · ${c.length} ký tự
        <textarea rows="${c.kind === 'short' ? 3 : 7}" readonly>${esc(c.text)}</textarea></label>
        <button data-copy="${esc(c.text)}">Sao chép</button>`).join('')}</div>
    </div><p class="note">${esc(s.note)}</p>`;
  document.querySelectorAll('#sharePanel [data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); flash('Đã sao chép'); }
    catch { flash('Trình duyệt chặn sao chép — chọn và copy thủ công', false); }
  }));
}
async function renderCampaigns(draftId) {
  let list;
  try { list = await req('GET', `/drafts/${draftId}/campaigns`); } catch { return; }
  $('#campaignList').innerHTML = list.length ? `<h4>Chiến dịch đã lưu</h4><ul>${list.map(c => `<li><span class="pill">${esc(c.source)} / ${esc(c.medium)} / ${esc(c.campaign)}</span>
    ${c.url ? `<code>${esc(c.url)}</code>` : ''}${c.live ? '' : ' <span class="note">(chưa công khai)</span>'}
    <button data-delcmp="${esc(c.id)}" class="danger">Xóa</button></li>`).join('')}</ul>` : '';
  document.querySelectorAll('[data-delcmp]').forEach(b => b.addEventListener('click', async () => {
    try { await req('DELETE', '/campaigns/' + b.dataset.delcmp); renderCampaigns(draftId); } catch (e2) { flash(e2.message, false); }
  }));
}
function renderMedia(draftId, media) {
  $('#mediaPanel').innerHTML = media.length ? `<ul>${media.map(m => `<li><span class="pill">${esc(m.kind)}</span> ${esc(m.description || '(không mô tả)')}
    <span class="note">${esc(m.url)}</span> <button data-delmedia="${esc(m.id)}" class="danger">Xóa</button></li>`).join('')}</ul>`
    : '<p class="note">Chưa có ảnh. Ưu tiên ảnh màn hình thật, có mô tả.</p>';
  document.querySelectorAll('[data-delmedia]').forEach(b => b.addEventListener('click', async () => {
    try {
      await req('DELETE', '/media/' + b.dataset.delmedia);
      const d = await req('GET', '/drafts/' + draftId);
      renderMedia(draftId, d.media || []);
    } catch (e2) { flash(e2.message, false); }
  }));
}
async function renderLinks(draftId) {
  let data;
  try { data = await req('GET', `/drafts/${draftId}/links`); } catch { return; }
  const label = { ok: 'ok', broken: 'hỏng', revoked: 'đã thu hồi', unchecked: 'chờ kiểm' };
  $('#linkPanel').innerHTML = `<p class="note">Bộ kiểm: ${esc(data.checker.name)}${data.checker.verified ? '' : ' · chưa xác minh trên mạng thật'}</p>
    ${data.links.length ? `<ul>${data.links.map(l => `<li><span class="pill">${esc(l.kind)}</span>
      <span class="badge ${l.state === 'ok' ? '' : 'bad'}">${esc(label[l.state] || l.state)}</span> ${esc(l.url)}
      <span class="note">${esc(l.note || '')} · ${esc((l.checked_at || '').slice(0, 16).replace('T', ' '))}</span>
      ${l.state === 'revoked' ? `<button data-unrevoke="${esc(l.url)}">Bật lại</button>` : `<button data-revoke="${esc(l.url)}" class="danger">Gỡ link này</button>`}</li>`).join('')}</ul>`
      : '<p class="note">Chưa có link — duyệt hoặc bấm Kiểm tra.</p>'}
    <button id="checkLinks">Kiểm tra link ngay</button>`;
  const act = (sel, attr, path) => document.querySelectorAll(sel).forEach(b => b.addEventListener('click', async () => {
    try { await req('POST', `/drafts/${draftId}/${path}`, { url: b.dataset[attr] }); renderLinks(draftId); }
    catch (e2) { flash(e2.message, false); }
  }));
  act('[data-revoke]', 'revoke', 'links/revoke');
  act('[data-unrevoke]', 'unrevoke', 'links/restore');
  $('#checkLinks').addEventListener('click', async () => {
    try { await req('POST', `/drafts/${draftId}/check-links`, {}); renderLinks(draftId); }
    catch (e2) { flash(e2.message, false); }
  });
}
async function listDrafts() {
  // chưa có route list drafts => dựng từ public + local; fallback rỗng
  try { return await req('GET', '/drafts'); } catch { return []; }
}
async function insightsSafe(qs) {
  try { return await req('GET', '/insights' + qs); } catch { return null; }
}
// Số liệu tổng hợp theo ngày địa phương; CTR = (demo+tải)/lượt xem, mẫu số 0 => "Chưa có dữ liệu".
function renderInsights(q) {
  if (!q) return '<p class="note">Không tải được số liệu.</p>';
  const head = `<p class="note">${q.enabled ? 'Đo lường đang bật' : 'Đo lường đang tắt (ANALYTICS_ENABLED)'} · ${esc(q.range.from)} → ${esc(q.range.to)} (${esc(q.range.timeZone)}) · ${esc(q.definitions?.ctr || '')}</p>`;
  const cols = ['page_view', 'demo_click', 'download_click', 'video_start', 'source_click', 'share'];
  const table = (title, key, rows) => rows.length ? `<h4>${title}</h4><div class="table-wrap"><table><thead><tr><th scope="col">${key}</th>${cols.map(c => `<th scope="col">${c}</th>`).join('')}<th scope="col">CTR</th></tr></thead>
    <tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td>${cols.map(c => `<td>${v[c] || 0}</td>`).join('')}<td>${esc(v.ctr)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const t = q.totals;
  return head + `<p><span class="pill">Lượt xem ${t.page_view || 0}</span> <span class="pill">Nhấp demo+tải ${t.clicks}</span> <span class="pill">CTR ${esc(t.ctr)}</span></p>`
    + (t.page_view || t.clicks ? table('Theo sản phẩm', 'Slug', Object.entries(q.bySlug)) + table('Theo chiến dịch', 'Chiến dịch', Object.entries(q.byCampaign))
      + table('Theo ngày', 'Ngày', q.byDay.map(d => [d.date, d])) : '<p class="note">Chưa có sự kiện trong khoảng này.</p>');
}

// ---------- CHẤT LƯỢNG (Q08) ----------
async function loadQuality() {
  const proj = await req('GET', '/projects');
  const pid = api.projectId || proj.projects[0]?.id;
  const q = await req('GET', `/projects/${pid}/quality`);
  // Pha 2: loại dữ liệu không đọc được (thiếu quyền / chưa đồng bộ / chưa gắn repo) => nói rõ, không hiện "không có".
  const cov = kind => q.coverage?.[kind] && q.coverage[kind].state !== 'ok' ? q.coverage[kind] : null;
  const missingNote = kind => `<p class="note" data-coverage="${esc(kind)}">${esc(cov(kind).text)}</p>`;
  $('#tab-quality').innerHTML = `
    <h2>Chất lượng · ${esc(pid)}</h2>
    <div class="card"><div class="row">
      <span class="badge ${q.gate.ok ? 'ok' : 'bad'}">GATE: ${q.gate.ok ? 'ĐẠT' : 'CHƯA ĐẠT'}</span>
      ${q.gate.reasons.map(r => `<span class="pill">${esc(r)}</span>`).join('')}</div></div>
    ${q.truncatedRepos?.length ? `<p class="card"><span class="badge bad">DỮ LIỆU BỊ CẮT</span> ${esc(q.truncatedRepos.join(', '))} chạm GITHUB_MAX_PAGES — số liệu dưới đây chưa đầy đủ.</p>` : ''}
    <div class="grid">
      <div class="card kpi"><b>${q.openBugs.length}</b><span>Lỗi mở</span></div>
      <div class="card kpi"><b>${q.criticalBugs}</b><span>P0/P1</span></div>
      <div class="card kpi"><b>${cov('checks') ? '—' : q.checks.length}</b><span>CI chạy</span></div>
      <div class="card kpi"><b>${cov('alerts') ? '—' : q.alerts.length}</b><span>Cảnh báo thư viện</span></div>
      <div class="card kpi"><b>${q.tests.length}</b><span>Bộ test</span></div>
    </div>
    <h2>CI trên SHA mới nhất</h2>
    ${cov('checks') ? missingNote('checks') : `<ul>${q.checks.slice(0, 20).map(c => `<li><span class="state ${c.status === 'success' ? 'done' : c.status === 'failure' ? 'blocked' : 'doing'}">${esc(c.status)}</span> ${esc(c.name)} <code>${esc(c.sha?.slice(0, 8))}</code></li>`).join('') || '<li class="note">Chưa có lần chạy CI nào trên nhánh mặc định</li>'}</ul>`}
    <h2>Lỗi</h2>
    <div class="card"><table><tr><th>Câu</th><th>Độ nghiêm</th><th>Trạng thái</th><th>Thao tác</th></tr>
    ${q.openBugs.map(b => `<tr><td>${esc(b.title)}</td><td><span class="pill">${esc(b.severity)}</span></td>
      <td><span class="state ${b.state === 'open' ? 'blocked' : 'done'}">${esc(b.state)}</span></td>
      <td><button data-fixbug="${esc(b.id)}">Sửa xong (đóng)</button></td></tr>`).join('') || '<tr><td colspan="4" class="note">Không có lỗi mở</td></tr>'}
    </table>
    <div class="row" style="margin-top:10px"><input id="newBugTitle" aria-label="Tiêu đề lỗi mới" placeholder="Lỗi mới" style="flex:1">
      <select id="newBugSev" aria-label="Mức nghiêm trọng"><option>P0</option><option>P1</option><option selected>P2</option><option>P3</option></select>
      <button id="newBug">Thêm lỗi</button></div></div>
    <h2>Cảnh báo thư viện</h2>
    ${cov('alerts') ? missingNote('alerts') : `<ul>${q.alerts.map(a => `<li><span class="pill">${esc(a.pkg)}</span> ${esc(a.severity)} — ${esc(a.message || '')}</li>`).join('') || '<li class="note">Không có cảnh báo đang mở (đã đọc đủ quyền)</li>'}</ul>`}
    <h2>Pull request (cập nhật gần nhất)</h2>
    ${cov('pulls') ? missingNote('pulls') : `<ul>${q.pulls.map(p => `<li><span class="pill">${esc(p.state || '')}</span> #${esc(String(p.number))} ${esc(p.title || '')}</li>`).join('') || '<li class="note">Không có pull request</li>'}</ul>`}
    <h2>Bản phát hành</h2>
    ${cov('releases') ? missingNote('releases') : `<ul>${q.releases.map(r => `<li><b>${esc(r.tag)}</b> <span class="pill">${esc(r.channel)}</span> ${esc(String(r.assets))} tệp${r.unverified ? ` · <span class="badge warn">${esc(String(r.unverified))} chưa kiểm chứng</span>` : ''}</li>`).join('') || '<li class="note">Chưa có bản phát hành</li>'}</ul>`}
    <h2>Timeline commit (gần nhất)</h2>
    ${cov('commits') ? missingNote('commits') : `<ul>${q.timeline.map(t => `<li><code>${esc(t.sha?.slice(0, 8))}</code> ${esc(t.msg || '')} — ${esc(t.author || '')} · ${esc(t.ts || '')}</li>`).join('') || '<li class="note">Không có commit</li>'}</ul>`}
    <p class="note">Gate release: P0/P1 mở, CI SHA, test bỏ qua, quyền, bản tải chưa kiểm chứng (Q08).</p>`;
  document.querySelectorAll('[data-fixbug]').forEach(b => b.addEventListener('click', async () => {
    // cập nhật state bug (route PATCH /bugs/:id chưa có -> dùng bug create + note)
    flash('Ghi nhận: đóng lỗi qua report + bằng chứng (route PATCH /bugs sẽ có ở M3.2)', false);
  }));
  $('#newBug').addEventListener('click', async () => {
    const t = $('#newBugTitle').value.trim();
    if (!t) return;
    await req('POST', `/projects/${pid}/bugs`, { title: t, severity: $('#newBugSev').value });
    flash('Đã thêm lỗi'); loadQuality();
  });
}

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
