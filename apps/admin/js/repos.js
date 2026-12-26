// DevOrbit · Admin · tab Repo & đồng bộ (Q03 Q04)
import { $, $$, api, icon, esc, when, emptyHtml, req, flash, confirmAsk, projects, dirtyProjects, view, render } from './core.js';

let pollTimer = 0;

// ==================== REPO · ĐỒNG BỘ (Q03 Q04) ====================
export async function renderRepos(el) {
  clearTimeout(pollTimer);
  const [repos, available, list, jobs] = await Promise.all([
    req('GET', '/repos'),
    req('POST', '/repos/import', {}).catch(() => ({ available: [] })),
    projects(),
    req('GET', '/jobs?limit=15').catch(() => [])
  ]);
  const ACTIVE = ['queued', 'running', 'retrying'];
  const activeCount = jobs.filter(j => ACTIVE.includes(j.state)).length;
  const connectedCount = repos.filter(r => !r.disconnected).length;
  const PERM = { checks: 'Checks', contents: 'Contents', pull_requests: 'Pull requests', dependabot_alerts: 'Dependabot alerts' };
  const pname = id => list.find(p => p.id === id)?.name || '';
  const pnames = r => {
    const ids = Array.isArray(r.linkedProjects) && r.linkedProjects.length ? r.linkedProjects : (r.linkedProject ? [r.linkedProject] : []);
    return ids.map(pname).filter(Boolean).join(', ');
  };
  // Pha 2: không tuyên bố dữ liệu đầy đủ khi bị cắt hoặc thiếu quyền.
  const dataNote = r => [
    r.truncated ? '<span class="badge bad">BỊ CẮT</span> <span class="note">chạm GITHUB_MAX_PAGES — dữ liệu chưa đầy đủ</span>' : '',
    r.missingPermissions?.length ? `<span class="badge warn">THIẾU QUYỀN</span> <span class="note">${esc(r.missingPermissions.map(p => PERM[p] || p).join(', '))}</span>` : ''
  ].filter(Boolean).join(' ');
  const jobLine = j => j ? `<span class="pill">${esc(j.state)}</span>${j.attempt > 1 ? ` <span class="note">lần ${esc(String(j.attempt))}</span>` : ''}` : '';
  const av = available.available || [];
  el.innerHTML = `
    <div class="page-head"><h1>Repo & đồng bộ</h1>
      ${activeCount ? `<span class="badge info">Đang đồng bộ (${activeCount}) · tự cập nhật…</span>` : ''}
      <span class="spacer"></span>
      <button type="button" id="syncAllBtn" class="primary"${connectedCount ? '' : ' disabled'}>${icon('refresh')} Đồng bộ tất cả (${connectedCount})</button></div>
    <section class="card"><h2>Repo đã kết nối (${repos.length})</h2>
      ${repos.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Repo</th><th scope="col">Dự án</th><th scope="col">Đồng bộ</th><th scope="col">Thao tác</th></tr></thead><tbody>
      ${repos.map(r => `<tr><td><b>${esc(r.name)}</b> <span class="badge">${r.is_private ? 'Riêng tư' : 'Công khai'}</span><br><span class="note mono">${esc(r.provider_repo_id)}</span></td>
        <td>${esc(pnames(r) || '—')}</td>
        <td>${r.last_sync ? when(r.last_sync) : 'chưa đồng bộ'}${r.disconnected ? ' <span class="badge bad">ĐÃ NGẮT</span>' : ''} ${jobLine(r.lastJob)} ${dataNote(r)}</td>
        <td class="actions"><button type="button" class="sm" data-sync="${esc(r.id)}"${r.disconnected ? ' disabled' : ''}>${icon('refresh')} Đồng bộ</button>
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
  if (activeCount) {
    pollTimer = setTimeout(() => {
      if (api.authed && view.tab === 'repos' && el.isConnected) { dirtyProjects(); render(); }
    }, 1500);
  }
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.id === 'syncAllBtn') {
        const r = await req('POST', '/repos/sync-all', {});
        flash(`Đã kích hoạt đồng bộ ${r.total} repo`);
        dirtyProjects(); render();
      } else if (b.dataset.sync) {
        const out = await req('POST', `/repos/${b.dataset.sync}/sync`);
        flash('Job ' + out.jobId + ' · ' + out.state);
        dirtyProjects(); render();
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
