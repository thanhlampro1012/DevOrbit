// DevOrbit · Admin · tab Lộ trình & ý tưởng
import { $, icon, esc, today, emptyHtml, req, conflictMsg, flash, ask, dirtyProjects, ensureProject, projPicker, view, switchTab, render } from './core.js';

const ITEM_ST = { todo: 'Cần làm', doing: 'Đang làm', review: 'Chờ nghiệm thu', blocked: 'Bị chặn', accepted: 'Đã nghiệm thu', cancelled: 'Đã hủy' };

// ==================== LỘ TRÌNH: mốc + ý tưởng ====================
export async function renderRoadmap(el) {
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
        const tasks = m.items || [];
        return `<li><div class="grow"><b>${esc(m.title)}</b>
          <div class="row note"><span class="badge ${m.status === 'done' ? 'ok' : 'info'}">${m.status === 'done' ? 'Đã xong' : 'Đang mở'}</span>
            <span>${icon('clock')} Hạn: ${m.due ? esc(m.due) : 'chưa đặt'}</span>${late ? '<span class="badge bad">Quá hạn</span>' : ''}
            <span>${pct == null ? 'chưa có việc' : pct + '%'}</span></div>
          <progress max="100" value="${pct ?? 0}" aria-label="Tiến độ mốc ${esc(m.title)}"></progress>
          ${tasks.length ? `<details class="ms-items"><summary>Danh sách việc (${tasks.length})</summary><ul class="plain">${tasks.map(t =>
            `<li><span class="grow">${esc(t.title)}</span><span class="pill">w${t.weight}</span><span class="badge ${t.state === 'accepted' ? 'ok' : t.state === 'blocked' ? 'bad' : 'info'}">${esc(ITEM_ST[t.state] || t.state)}</span></li>`).join('')}</ul></details>` : ''}</div>
          <div class="row">
            <button type="button" class="sm" data-ms-kanban="${esc(m.id)}">${icon('kanban')} Kanban</button>
            <button type="button" class="sm" data-ms-edit="${esc(m.id)}">Sửa</button>
            <button type="button" class="sm" data-ms-toggle="${esc(m.id)}">${m.status === 'done' ? 'Mở lại' : 'Đóng mốc'}</button></div></li>`;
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
      if (b.dataset.msKanban) {
        view.p = pid; view.m = b.dataset.msKanban; view.qs.kanban = ''; view.bugs = '';
        return switchTab('kanban');
      } else if (b.dataset.msToggle) {
        const m = ms.find(x => x.id === b.dataset.msToggle), next = m.status === 'done' ? 'open' : 'done';
        await req('PATCH', `/milestones/${m.id}`, { status: next }, { ifMatch: m.revision });
        flash(next === 'done' ? 'Đã đóng mốc ' + m.title : 'Đã mở lại mốc ' + m.title); render();
      } else if (b.dataset.msEdit) {
        const m = ms.find(x => x.id === b.dataset.msEdit);
        const a = await ask({ title: 'Sửa mốc', ok: 'Lưu', fields: [
          { name: 'title', label: 'Tên mốc', required: true, value: m.title, max: 160 },
          { name: 'due', label: 'Hạn chót', type: 'date', value: m.due || '' }] });
        if (!a) return;
        await req('PATCH', `/milestones/${m.id}`, { title: a.title, due: a.due || null }, { ifMatch: m.revision });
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
        if (b.id === 'ideaToBacklog') dirtyProjects();
        flash(b.id === 'ideaToBacklog' ? 'Đã lưu ý tưởng + tạo việc trong backlog' : 'Đã lưu ý tưởng'); render();
      }
    } catch (e2) { flash(conflictMsg(e2, 'Mốc'), false); if (e2.status === 409) render(); }
  };
}
