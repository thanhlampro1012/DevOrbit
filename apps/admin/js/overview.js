// DevOrbit · Admin · tab Tổng quan (Q19)
import { $, $$, icon, esc, fold, when, emptyHtml, req, conflictMsg, flash, ask, projects, dirtyProjects, GROUPS, view, writeHash, switchTab, render } from './core.js';

// ==================== TỔNG QUAN (Q19) ====================
export const KPI = [
  { key: 'review', count: 'pendingAcceptance', field: 'review', label: 'Chờ nghiệm thu', tab: 'kanban', chip: 'chờ nghiệm thu' },
  { key: 'blocked', count: 'blocked', field: 'blocked', label: 'Bị chặn', tab: 'kanban', chip: 'bị chặn' },
  { key: 'critical', count: 'p0p1', field: 'critical', label: 'Lỗi P0/P1', tab: 'quality', chip: 'lỗi P0/P1' },
  { key: 'ci', count: 'ciFailure', field: 'ciFailure', label: 'CI thất bại', tab: 'quality', chip: 'CI thất bại' },
  { key: 'stale', count: 'staleReports', field: 'staleReports', label: 'Report cũ (>24 giờ)', tab: 'agents', chip: 'report cũ' }
];
// Pha 6: khối cảnh báo vận hành (sync lỗi, dữ liệu cũ, link hỏng, backup cũ, artifact chưa qua smoke) từ GET /health.
export function alertsHtml(h, idp) {
  if (!h) return '<p class="note alerts">Không đọc được sức khỏe hệ thống (GET /api/admin/health).</p>';
  if (!h.alerts.length) return `<p class="alerts ok" role="status"><span class="badge ok">Ổn</span> Không có cảnh báo vận hành · kiểm lúc ${when(h.at)}</p>`;
  return `<section class="alerts" aria-labelledby="${idp}AlH"><h2 id="${idp}AlH">Cảnh báo vận hành (${h.alerts.length})</h2><ul class="plain">${h.alerts.map(a =>
    `<li class="alert-item ${a.level === 'bad' ? 'bad' : 'warn'}" data-alert="${esc(a.id)}"><span class="badge ${a.level === 'bad' ? 'bad' : 'warn'}">${a.level === 'bad' ? 'Lỗi' : 'Cảnh báo'}</span>
      <span class="grow"><b>${esc(a.text)}</b><br><span class="note">Cách xử lý: ${esc(a.action)}</span></span></li>`).join('')}</ul></section>`;
}

export async function renderOverview(el) {
  const [ov, list, health] = await Promise.all([req('GET', '/overview'), projects(true), req('GET', '/health').catch(() => null)]);
  const groups = [...new Set(list.map(p => p.group_type).filter(Boolean))];
  el.innerHTML = `
    <div class="page-head"><h1>Tổng quan</h1>
      <span class="note">Đồng bộ mới nhất: ${ov.syncedAt ? when(ov.syncedAt) : 'chưa đồng bộ'} · Nguồn: ${esc(ov.source.repos)}</span>
      <span class="spacer"></span>
      <button type="button" id="newProjBtn" class="primary">${icon('plus')} Dự án mới</button></div>
    ${alertsHtml(health, 'ov')}
    <div class="kpis" role="group" aria-label="Chỉ số — bấm để lọc dự án">${KPI.map(k => {
      const n = ov.counts[k.count] ?? 0;
      return `<button type="button" class="kpi${n ? ' alert' : ''}" data-kpi="${k.key}" aria-pressed="${view.f === k.key}"><b>${n}</b><span>${esc(k.label)}</span></button>`;
    }).join('')}</div>
    <div class="cols"><section class="card" aria-labelledby="ovProj">
      <header><h2 id="ovProj">Dự án</h2><span class="note" id="ovCount" role="status"></span></header>
      <div class="toolbar">
        <div class="field grow"><label for="ovQ">Tìm dự án</label><input id="ovQ" type="search" placeholder="Tên, mô tả… (không dấu)" value="${esc(view.qs.overview || '')}"></div>
        <div class="field"><label for="ovG">Nhóm</label><select id="ovG"><option value="">Tất cả</option>${groups.map(g =>
          `<option value="${esc(g)}"${g === view.g ? ' selected' : ''}>${esc(GROUPS[g] || g)}</option>`).join('')}</select></div>
        <div class="field"><label for="ovSort">Sắp xếp</label><select id="ovSort">${[['', 'Ghim trước'], ['activity', 'Hoạt động gần nhất'], ['progress', 'Tiến độ thấp trước'], ['name', 'Tên A–Z']].map(([v, l]) =>
          `<option value="${v}"${v === view.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>
      <div id="ovList"></div></section>
      <div><section class="card"><h2>Hành động tiếp theo</h2>
        <p>${ov.nextStep ? `${esc(ov.nextStep.project)} · ${esc(ov.nextStep.title)}` : 'Chưa có việc đang làm'}</p></section>
      ${ov.coverage ? `<section class="card" aria-labelledby="ovCov">
        <h2 id="ovCov">Độ phủ dữ liệu Hub</h2>
        <ul class="plain">
          <li><span>Repo hoạt động đã gắn dự án</span><b>${ov.coverage.linkedActiveRepos}/${ov.coverage.activeRepos}</b></li>
          <li><span>Bản nháp đã gắn dự án</span><b>${ov.coverage.linkedDrafts}/${ov.coverage.totalDrafts}</b></li>
          ${ov.coverage.missingPermRepos ? `<li><span>Repo thiếu quyền GitHub</span><span class="badge warn">${ov.coverage.missingPermRepos}/${ov.coverage.activeRepos}</span></li>` : ''}
          ${ov.coverage.truncatedRepos?.length ? `<li><span>Repo bị cắt lịch sử</span><span class="badge bad">${esc(ov.coverage.truncatedRepos.join(', '))}</span></li>` : ''}
          ${ov.coverage.disconnectedRepos ? `<li><span>Repo lịch sử đã ngắt</span><span class="pill">${ov.coverage.disconnectedRepos}</span></li>` : ''}
        </ul>
        <div class="row"><button type="button" class="sm" data-go-tab="repos">Xem Repo &amp; quyền</button><button type="button" class="sm" data-go-tab="quality">Xem Chất lượng</button></div>
      </section>` : ''}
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
    const goTab = e.target.closest('[data-go-tab]');
    if (goTab) return switchTab(goTab.dataset.goTab);
    const newBtn = e.target.closest('#newProjBtn');
    if (newBtn) {
      const a = await ask({ title: 'Tạo dự án mới', ok: 'Tạo dự án', fields: [
        { name: 'name', label: 'Tên dự án', required: true, max: 80, placeholder: 'vd. DevOrbit Studio' },
        { name: 'groupType', label: 'Nhóm', type: 'select', value: 'product', options: [['product', 'Sản phẩm'], ['tool', 'Công cụ'], ['game', 'Game'], ['service', 'Dịch vụ'], ['other', 'Khác']] },
        { name: 'description', label: 'Mô tả ngắn', type: 'textarea', rows: 3, max: 400, hint: 'Tùy chọn' }
      ] });
      if (!a) return;
      try {
        await req('POST', '/projects', { name: a.name, groupType: a.groupType, description: a.description || null });
        dirtyProjects(); flash('Đã tạo dự án ' + a.name); render();
      } catch (e2) { flash(e2.message, false); }
      return;
    }
    const editBtn = e.target.closest('[data-edit-proj]');
    if (editBtn) {
      const p = list.find(x => x.id === editBtn.dataset.editProj);
      if (!p) return;
      const a = await ask({ title: 'Sửa dự án «' + p.name + '»', ok: 'Lưu thay đổi', fields: [
        { name: 'name', label: 'Tên dự án', required: true, max: 80, value: p.name },
        { name: 'groupType', label: 'Nhóm', type: 'select', value: p.group_type || 'product', options: [['product', 'Sản phẩm'], ['tool', 'Công cụ'], ['game', 'Game'], ['service', 'Dịch vụ'], ['other', 'Khác']] },
        { name: 'description', label: 'Mô tả ngắn', type: 'textarea', rows: 3, max: 400, value: p.description || '' }
      ] });
      if (!a) return;
      try {
        await req('PATCH', '/projects/' + p.id, { name: a.name, groupType: a.groupType, description: a.description }, { ifMatch: p.revision });
        dirtyProjects(); flash('Đã cập nhật dự án ' + a.name); render();
      } catch (e2) { flash(conflictMsg(e2, 'Dự án'), false); if (e2.status === 409) render(); }
      return;
    }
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
export function projCard(p, k) {
  const pct = p.progress?.percent;
  const chips = KPI.filter(x => p[x.field] > 0).map(x =>
    `<span class="badge ${x.key === 'review' ? 'info' : x.key === 'stale' ? 'warn' : 'bad'}">${p[x.field]} ${esc(x.chip)}</span>`).join('');
  const go = [['kanban', 'Kanban'], ['roadmap', 'Lộ trình'], ['quality', 'Chất lượng'], ['agents', 'Agent']];
  return `<article class="card proj">
    <div class="head"><h3>${esc(p.name)}</h3>
      <div class="row">
        <button type="button" class="ghost sm" data-edit-proj="${esc(p.id)}" aria-label="Sửa dự án ${esc(p.name)}" title="Sửa dự án">${icon('edit')}</button>
        <button type="button" class="ghost sm pin" data-pin="${esc(p.id)}" aria-pressed="${!!p.star}" aria-label="${p.star ? 'Bỏ ghim' : 'Ghim'} ${esc(p.name)}" title="${p.star ? 'Bỏ ghim' : 'Ghim lên đầu'}">${icon('pin')}</button></div></div>
    <div class="chips"><span class="pill">${esc(GROUPS[p.group_type] || p.group_type || '—')}</span>${chips}</div>
    <progress max="100" value="${pct ?? 0}" aria-label="Tiến độ ${esc(p.name)}: ${pct == null ? 'chưa có việc' : pct + '%'}"></progress>
    <p class="note">${pct == null ? 'Chưa có việc tính tiến độ' : `Tiến độ ${pct}%`} · ${p.repoCount || 0} repo${p.disconnectedRepoCount ? ` (+${p.disconnectedRepoCount} đã ngắt)` : ''}${p.linkedDrafts?.length ? ` · public: ${esc(p.linkedDrafts.map(d => d.slug).join(', '))}` : ''} · hoạt động ${when(p.lastActivity)}</p>
    ${p.description ? `<p class="note">${esc(p.description)}</p>` : ''}
    <div class="foot">${go.map(([t, l]) => `<button type="button" class="sm${k && k.tab === t ? ' primary' : ''}" data-open="${t}" data-proj="${esc(p.id)}">${l}</button>`).join('')}</div>
  </article>`;
}
