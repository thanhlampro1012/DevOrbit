// DevOrbit · Admin · tab Agent & report (M3.1, Q07)
import { $, icon, esc, when, emptyHtml, req, conflictMsg, flash, ask, confirmAsk, paged, dirtyProjects, ensureProject, projPicker, view, render } from './core.js';

// ==================== AGENT & REPORT (M3.1, Q07) ====================
export const STALE = { fresh: ['ok', 'Mới'], stale: ['warn', 'Báo cáo cũ'], never: ['bad', 'Chưa báo cáo'] };
export async function renderAgents(el) {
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
