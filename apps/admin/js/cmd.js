// DevOrbit · Admin · Bảng lệnh nhanh Ctrl+K (Command Palette)
// Nhảy tức thì tới 10 tab, dự án, bản nháp Studio và thao tác nhanh; lọc không dấu, điều hướng bàn phím hoàn chỉnh.
import { $, $$, api, icon, esc, fold, req, projects, GROUPS, TABS, view, switchTab, applyTheme, THEME_KEY, lsSet } from './core.js';

let bound = false;

export function setupCmd() {
  if (bound) return;
  bound = true;
  const btn = $('#cmdBtn');
  if (btn) btn.addEventListener('click', () => openCmd());
  document.addEventListener('keydown', e => {
    if (!api.authed || $('#mainView').hidden) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
      if ($('#dlg')?.open) return; // không mở đè lên hộp thoại đang hỏi người dùng
      e.preventDefault();
      const d = $('#cmdDlg');
      if (d?.open) d.close(); else openCmd();
    }
  });
}

async function buildItems() {
  const items = [];
  // 1. 13 khu vực chính
  for (const [k, meta] of Object.entries(TABS)) {
    items.push({ id: 'tab:' + k, group: 'Khu vực', icon: k, title: meta.label, sub: '#/' + k, keys: meta.label + ' ' + k, run: () => switchTab(k) });
  }
  // 2. Thao tác nhanh
  items.push({
    id: 'act:new-proj', group: 'Thao tác nhanh', icon: 'plus',
    title: 'Tạo dự án mới', sub: 'Mở hộp thoại thêm dự án ở Tổng quan', keys: 'tao du an moi new project create',
    run: async () => { await switchTab('overview'); $('#newProjBtn')?.click(); }
  });
  items.push({
    id: 'act:backup', group: 'Thao tác nhanh', icon: 'releases',
    title: 'Phát hành, sao lưu & Staging', sub: 'Backup DB, kiểm link, tạo bản staging', keys: 'phat hanh backup sao luu staging release smoke deploy',
    run: () => switchTab('releases')
  });
  items.push({
    id: 'act:profile', group: 'Thao tác nhanh', icon: 'profile',
    title: 'Chỉnh sửa Hồ sơ & /uses/', sub: 'Cập nhật site-profile.json (VI + EN)', keys: 'ho so profile uses gioi thieu lien he',
    run: () => switchTab('profile')
  });
  items.push({
    id: 'act:activity', group: 'Thao tác nhanh', icon: 'activity',
    title: 'Xem Nhật ký & Kiểm toán', sub: 'Tra cứu audit log và xuất JSON/CSV', keys: 'nhat ky audit log kiem toan lich su',
    run: () => switchTab('activity')
  });
  items.push({
    id: 'act:theme', group: 'Thao tác nhanh', icon: document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon',
    title: 'Đổi giao diện Sáng / Tối', sub: 'Cài đặt giao diện quản trị', keys: 'theme sang toi dark light giao dien',
    run: () => { lsSet(THEME_KEY, document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); applyTheme(); }
  });
  if (api.settings?.publicBaseUrl) {
    items.push({
      id: 'act:public', group: 'Thao tác nhanh', icon: 'external',
      title: 'Mở trang công khai', sub: api.settings.publicBaseUrl, keys: 'public trang cong khai live web',
      run: () => { window.open(api.settings.publicBaseUrl, '_blank', 'noopener'); }
    });
  }
  // 3. Dự án & Bản nháp Studio (tải song song, có cache, không chặn nếu lỗi mạng)
  const [projs, drafts] = await Promise.all([
    projects().catch(() => []),
    api.drafts ? Promise.resolve(api.drafts) : req('GET', '/drafts').then(r => (api.drafts = r)).catch(() => [])
  ]);
  for (const p of projs) {
    const grp = GROUPS[p.group_type] || p.group_type || 'Dự án';
    items.push({
      id: 'proj:' + p.id, group: 'Dự án (Kanban)', icon: 'kanban',
      title: p.name, sub: `${grp} · Mở bảng Kanban`, keys: `du an kanban ${p.name} ${p.id}`,
      run: () => { view.p = p.id; switchTab('kanban'); }
    });
    items.push({
      id: 'qual:' + p.id, group: 'Dự án (Chất lượng)', icon: 'quality',
      title: p.name + ' · Chất lượng', sub: 'Gate, lỗi, CI và dòng thời gian', keys: `chat luong quality bug ci ${p.name}`,
      run: () => { view.p = p.id; switchTab('quality'); }
    });
  }
  const stLabel = { published: 'Đang công khai', changed: 'Có sửa chưa duyệt', draft: 'Nháp' };
  for (const d of drafts) {
    items.push({
      id: 'draft:' + d.id, group: 'Studio · Bản nháp', icon: 'studio',
      title: d.name || d.slug, sub: `${d.slug} · ${stLabel[d.status] || d.status}`, keys: `studio nhap draft ${d.name || ''} ${d.slug}`,
      run: () => { view.d = d.id; switchTab('studio'); }
    });
  }
  return items;
}

export async function openCmd() {
  const dlg = $('#cmdDlg');
  if (!dlg || !api.authed) return;
  if (dlg.open) dlg.close();
  const back = document.activeElement;
  dlg.innerHTML = `<div class="cmd-box">
    <div class="cmd-head">
      <h2 id="cmdTitle" class="sr-only">Bảng lệnh nhanh</h2>
      <label for="cmdInput" class="sr-only">Tìm tab, dự án hoặc bản nháp</label>
      ${icon('search')}
      <input id="cmdInput" type="text" role="combobox" aria-expanded="true" placeholder="Nhảy tới tab, dự án, bản nháp Studio… (gõ không dấu)" autocomplete="off" aria-autocomplete="list" aria-controls="cmdList">
      <button type="button" class="sm ghost" id="cmdClose" aria-label="Đóng bảng lệnh"><kbd class="cmd-kbd">Esc</kbd></button>
    </div>
    <ul id="cmdList" class="cmd-list" role="listbox" aria-label="Kết quả lệnh"></ul>
    <p class="cmd-foot note"><span>↑/↓ chọn</span><span>Enter mở</span><span>Esc đóng</span></p>
  </div>`;
  const input = $('#cmdInput', dlg), listEl = $('#cmdList', dlg);
  let all = [], shown = [], idx = 0, closed = false;

  const close = (restore = true) => {
    if (closed) return; closed = true;
    if (dlg.open) dlg.close();
    if (restore && back?.isConnected) back.focus();
  };

  const paint = () => {
    const q = fold(input.value.trim());
    shown = q ? all.filter(x => fold(x.title + ' ' + x.sub + ' ' + x.keys).includes(q)) : all.slice(0, 18);
    if (idx >= shown.length) idx = Math.max(0, shown.length - 1);
    if (!shown.length) {
      input.removeAttribute('aria-activedescendant');
      listEl.innerHTML = '<li class="cmd-empty note">Không thấy mục phù hợp.</li>';
      return;
    }
    let curGroup = '';
    listEl.innerHTML = shown.map((x, i) => {
      const gh = x.group !== curGroup ? (curGroup = x.group, `<li class="cmd-group" role="presentation">${esc(x.group)}</li>`) : '';
      return `${gh}<li role="option" id="cmd-o-${i}" data-i="${i}" aria-selected="${i === idx}">
        <span class="cmd-ic">${icon(x.icon)}</span>
        <span class="cmd-main"><b>${esc(x.title)}</b><span class="cmd-sub">${esc(x.sub)}</span></span>
      </li>`;
    }).join('');
    input.setAttribute('aria-activedescendant', 'cmd-o-' + idx);
    const sel = $(`#cmd-o-${idx}`, listEl);
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  };

  const runIdx = i => {
    const item = shown[i];
    if (!item) return;
    close(false);
    item.run();
  };

  input.addEventListener('input', () => { idx = 0; paint(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (shown.length) { idx = (idx + 1) % shown.length; paint(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (shown.length) { idx = (idx - 1 + shown.length) % shown.length; paint(); } }
    else if (e.key === 'Enter') { e.preventDefault(); runIdx(idx); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
  });
  listEl.addEventListener('click', e => {
    const li = e.target.closest('li[data-i]');
    if (li) runIdx(Number(li.dataset.i));
  });
  $('#cmdClose', dlg).addEventListener('click', () => close(true));
  dlg.onclick = e => { if (e.target === dlg) close(true); };
  dlg.oncancel = e => { e.preventDefault(); close(true); };
  dlg.onclose = () => { closed = true; };

  dlg.showModal();
  input.focus();
  all = await buildItems();
  if (!closed) paint();
}
