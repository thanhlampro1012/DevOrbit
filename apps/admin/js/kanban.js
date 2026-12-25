// DevOrbit · Admin · tab Kanban (Q06 Q09)
import { $, $$, api, icon, esc, fold, emptyHtml, req, conflictMsg, flash, ask, dirtyProjects, ensureProject, projPicker, view, writeHash, render } from './core.js';

// ==================== KANBAN (Q06 Q09) ====================
export const STATES = ['todo', 'doing', 'review', 'blocked', 'accepted'];
export const STATE_LABEL = { todo: 'Cần làm', doing: 'Đang làm', review: 'Chờ nghiệm thu', blocked: 'Bị chặn', accepted: 'Đã nghiệm thu', cancelled: 'Đã hủy' };
export async function renderKanban(el) {
  const list = await ensureProject();
  if (!view.p) { el.innerHTML = `<div class="page-head"><h1>Kanban</h1></div>${emptyHtml('Chưa có dự án', 'Nhập repo ở tab Repo & đồng bộ rồi gắn vào dự án.')}`; return; }
  const pid = view.p;
  const [items, milestones] = await Promise.all([
    req('GET', `/projects/${pid}/items`),
    req('GET', `/projects/${pid}/milestones`).catch(() => [])
  ]);
  const all = items.board.flatMap(c => c.items);
  api.items = new Map(all.map(i => [i.id, i]));
  const depMap = new Map();
  for (const d of items.dependencies || []) {
    if (!depMap.has(d.a)) depMap.set(d.a, []);
    depMap.get(d.a).push(d.b);
  }
  const msMap = new Map(milestones.map(m => [m.id, m]));
  if (view.m && !msMap.has(view.m)) view.m = '';
  const q0 = view.qs.kanban || '';
  const isBug = i => (i.labels || []).some(l => /^(bug|lỗi|loi)$/i.test(l)) || /^\s*\[?(bug|lỗi)\]?\b/i.test(i.title);

  el.innerHTML = `
    <div class="page-head"><h1>Kanban</h1><span class="pill">Tiến độ ${items.progress.percent == null ? 'chưa có việc' : items.progress.percent + '%'}</span></div>
    <div class="toolbar">${projPicker(list)}
      <div class="field grow"><label for="kFilter">Lọc việc</label><input id="kFilter" type="search" placeholder="Gõ không dấu để lọc tức thì…" value="${esc(q0)}"></div>
      <div class="field"><label for="kMilestone">Mốc</label><select id="kMilestone"><option value="">Tất cả mốc</option>${milestones.map(m =>
        `<option value="${esc(m.id)}"${m.id === view.m ? ' selected' : ''}>${esc(m.title)}</option>`).join('')}</select></div>
      <label class="check"><input id="kBugs" type="checkbox"${view.bugs ? ' checked' : ''}> Chỉ lỗi</label>
      <span class="note" id="kCount" role="status"></span></div>
    <p id="kHelp" class="note">Bàn phím: ←/→ chọn thẻ, Shift+←/→ chuyển thẻ sang cột bên cạnh. Cảm ứng: dùng ô "Chuyển sang" trên thẻ. Chặn, hủy, nghiệm thu và mở lại đều hỏi lý do/bằng chứng.</p>
    <div class="board" id="board"></div>
    <div id="kCancelled"></div>
    <section class="card"><h2>Thêm việc</h2>
      <div class="fields three">
        <div class="field wide"><label for="itemTitle">Tên việc</label><input id="itemTitle" maxlength="160"></div>
        <div class="field"><label for="itemWeight">Trọng số</label><select id="itemWeight">${[1, 2, 3, 5, 8, 13].map(w => `<option value="${w}">${w}</option>`).join('')}</select></div>
        <div class="field"><label for="itemMilestone">Thuộc mốc</label><select id="itemMilestone"><option value="">— Không gắn mốc —</option>${milestones.map(m =>
          `<option value="${esc(m.id)}"${m.id === view.m ? ' selected' : ''}>${esc(m.title)}</option>`).join('')}</select></div>
        <div class="field"><label for="itemLabels">Nhãn</label><input id="itemLabels" placeholder="bug, ui" aria-describedby="itemLabelsH"><p class="hint" id="itemLabelsH">Cách nhau dấu phẩy; nhãn "bug" hiện ở bộ lọc Chỉ lỗi.</p></div>
        <div class="field wide"><label for="itemDeps">Phụ thuộc</label><input id="itemDeps" placeholder="i-1,i-2" aria-describedby="itemDepsH"><p class="hint" id="itemDepsH">Mã việc phải xong trước, cách nhau dấu phẩy.</p></div>
      </div>
      <div class="row"><button type="button" id="itemAdd" class="primary">${icon('plus')} Thêm việc</button></div></section>`;

  const board = $('#board');
  const drawBoard = () => {
    const q = view.qs.kanban || '';
    const match = i => (!q || fold(i.title + ' ' + (i.labels || []).join(' ')).includes(fold(q)))
      && (!view.bugs || isBug(i))
      && (!view.m || i.milestone_id === view.m);
    let shown = 0, total = 0;
    board.innerHTML = STATES.map(st => {
      const all2 = items.board.find(b => b.state === st)?.items || [], vis = all2.filter(match);
      shown += vis.length; total += all2.length;
      return `<div class="col" data-state="${st}" role="group" aria-label="${STATE_LABEL[st]}: ${vis.length} việc">
        <h3>${STATE_LABEL[st]} <span class="n">${vis.length === all2.length ? all2.length : vis.length + '/' + all2.length}</span></h3>
        ${vis.map(i => cardHtml(i, st, msMap)).join('') || '<p class="note">Trống</p>'}</div>`;
    }).join('');
    $('#kCount').textContent = `Đang hiện ${shown}/${total} việc` + (view.m && msMap.get(view.m) ? ` · mốc: ${msMap.get(view.m).title}` : '');
    const cancelled = (items.board.find(b => b.state === 'cancelled')?.items || []).filter(match);
    $('#kCancelled').innerHTML = cancelled.length ? `<details class="card"><summary>Đã hủy (${cancelled.length}) — không tính vào tiến độ</summary><ul class="plain">${cancelled.map(i =>
      `<li><span>${esc(i.title)}</span><span class="note">${esc(i.cancel_reason || '')}</span>
        <button type="button" class="sm" data-reopen="${esc(i.id)}">Mở lại (về Cần làm)</button></li>`).join('')}</ul></details>` : '';
  };
  drawBoard();

  let dragging = null;
  board.addEventListener('dragstart', e => { dragging = e.target.closest('.card-item')?.dataset.id || null; });
  board.addEventListener('dragover', e => { e.preventDefault(); $$('.col', board).forEach(c => c.classList.toggle('drop', c === e.target.closest('.col'))); });
  board.addEventListener('dragend', () => { dragging = null; $$('.col', board).forEach(c => c.classList.remove('drop')); });
  board.addEventListener('drop', e => {
    e.preventDefault(); $$('.col', board).forEach(c => c.classList.remove('drop'));
    const col = e.target.closest('.col');
    if (col && dragging) moveItem(dragging, col.dataset.state);
  });
  board.addEventListener('keydown', e => {
    const card = e.target.closest('.card-item');
    if (!card || e.target.tagName === 'SELECT' || e.target.tagName === 'BUTTON') return;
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
  board.addEventListener('click', async e => {
    const eb = e.target.closest('[data-edit]');
    if (!eb) return;
    const item = api.items.get(eb.dataset.edit);
    if (!item) return;
    const curDeps = (depMap.get(item.id) || []).join(', ');
    const a = await ask({ title: 'Sửa thẻ «' + item.title + '»', ok: 'Lưu thay đổi', fields: [
      { name: 'title', label: 'Tên việc', required: true, max: 160, value: item.title },
      { name: 'weight', label: 'Trọng số', type: 'select', value: String(item.weight || 1), options: [1, 2, 3, 5, 8, 13].map(w => [String(w), String(w)]) },
      { name: 'milestoneId', label: 'Thuộc mốc', type: 'select', value: item.milestone_id || '', options: [['', '— Không gắn mốc —'], ...milestones.map(m => [m.id, m.title])] },
      { name: 'labels', label: 'Nhãn (cách nhau dấu phẩy)', value: (item.labels || []).join(', '), placeholder: 'bug, ui' },
      { name: 'dependencies', label: 'Phụ thuộc (mã việc, cách nhau dấu phẩy)', value: curDeps, placeholder: 'i-1, i-2', hint: 'Xóa trắng để bỏ phụ thuộc; máy chủ kiểm tra vòng lặp.' }
    ] });
    if (!a) return;
    const split = s => s.split(',').map(x => x.trim()).filter(Boolean);
    try {
      await req('PATCH', `/items/${item.id}`, {
        title: a.title,
        weight: Number(a.weight),
        milestoneId: a.milestoneId || null,
        labels: split(a.labels),
        replaceDependencies: split(a.dependencies)
      }, { ifMatch: item.revision });
      flash('Đã cập nhật «' + a.title + '»');
      api.focusId = item.id; dirtyProjects(); render();
    } catch (e2) { flash(conflictMsg(e2, 'Thẻ'), false); if (e2.status === 409) render(); }
  });
  if (api.focusId) { $(`.card-item[data-id="${CSS.escape(api.focusId)}"]`, board)?.focus(); api.focusId = null; }

  const applyFilter = () => {
    view.qs.kanban = $('#kFilter').value.trim();
    view.bugs = $('#kBugs').checked ? '1' : '';
    view.m = $('#kMilestone').value;
    writeHash(true);
    drawBoard();
  };
  let ft = 0;
  $('#kFilter').addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(applyFilter, 120); });
  $('#kFilter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(ft); applyFilter(); } });
  $('#kBugs').addEventListener('change', applyFilter);
  $('#kMilestone').addEventListener('change', applyFilter);
  $('#kCancelled').addEventListener('click', e => { const b = e.target.closest('[data-reopen]'); if (b) moveItem(b.dataset.reopen, 'todo'); });
  $('#itemAdd').addEventListener('click', async () => {
    const title = $('#itemTitle').value.trim();
    if (!title) { flash('Thiếu tên việc', false); return $('#itemTitle').focus(); }
    const split = s => s.split(',').map(x => x.trim()).filter(Boolean);
    const body = { title, weight: Number($('#itemWeight').value), labels: split($('#itemLabels').value) };
    if ($('#itemMilestone').value) body.milestoneId = $('#itemMilestone').value;
    const deps = split($('#itemDeps').value);
    if (deps.length) body.dependencies = deps;
    try { await req('POST', `/projects/${pid}/items`, body); dirtyProjects(); flash('Đã thêm việc'); render(); }
    catch (e2) { flash(e2.message, false); }
  });
}
export function cardHtml(i, st, msMap = new Map()) {
  const labels = (i.labels || []).map(l => `<span class="pill">${esc(l)}</span>`).join('');
  const ms = i.milestone_id && msMap.get(i.milestone_id);
  return `<div class="card-item" draggable="true" tabindex="0" data-id="${esc(i.id)}" data-rev="${i.revision}" aria-describedby="kHelp">
    <div class="card-top"><b>${esc(i.title)}</b>
      <button type="button" class="sm ghost card-edit" data-edit="${esc(i.id)}" aria-label="Sửa «${esc(i.title)}»" title="Sửa thẻ">${icon('edit')}</button></div>
    <div class="meta"><span class="mono">${esc(i.id)}</span><span>w${i.weight}</span>${ms ? `<span class="badge info">${esc(ms.title)}</span>` : ''}${labels}${i.evidence ? `<span class="badge ok">${icon('check')} có bằng chứng</span>` : ''}</div>
    ${i.blocked_reason && st === 'blocked' ? `<p class="reason">${icon('block')}<span>${esc(i.blocked_reason)}${i.handler ? ' · xử lý: ' + esc(i.handler) : ''}</span></p>` : ''}
    <select class="move" data-move="${esc(i.id)}" aria-label="Chuyển «${esc(i.title)}» sang">${[...STATES, 'cancelled'].map(s =>
      `<option value="${s}"${s === st ? ' selected' : ''}>${STATE_LABEL[s]}</option>`).join('')}</select></div>`;
}
// Chuyển cột: blocked/cancelled cần lý do, accepted cần bằng chứng + người nghiệm thu, mở lại từ accepted cần lý do (Q05).
export async function moveItem(id, to, select) {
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
