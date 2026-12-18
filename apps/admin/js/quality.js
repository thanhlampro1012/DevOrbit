// DevOrbit · Admin · tab Chất lượng (Q08)
import { $, icon, esc, when, emptyHtml, req, conflictMsg, flash, ask, confirmAsk, paged, dirtyProjects, ensureProject, projPicker, view, render } from './core.js';

// ==================== CHẤT LƯỢNG (Q08) ====================
export const BUG_STATE = { open: ['bad', 'Mở'], fixing: ['warn', 'Đang sửa'], resolved: ['info', 'Đã sửa'], closed: ['ok', 'Đã đóng'], rejected: ['', 'Từ chối'] };
export async function renderQuality(el) {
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
