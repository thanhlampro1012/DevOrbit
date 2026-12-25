// DevOrbit · Admin · tab Nhật ký & Kiểm toán (audit log lọc đa chiều + xuất JSON/CSV)
import { $, esc, when, emptyHtml, req, flash, view, writeHash } from './core.js';

const PAGE_SIZE = 50;

function actionTone(act) {
  if (/delete|withdraw|revoke|fail|reject/.test(act)) return 'bad';
  if (/approve|create|restore|backup|stage|publish/.test(act)) return 'ok';
  if (/update|rename|sync|profile/.test(act)) return 'info';
  return '';
}

function downloadBlob(name, mime, text) {
  const blob = new Blob([text], { type: mime });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}

export async function renderActivity(el) {
  let offset = 0, reqSeq = 0;

  const queryParams = (extra = {}) => {
    const sp = new URLSearchParams();
    if (view.qs.activity) sp.set('q', view.qs.activity);
    if (view.act) sp.set('action', view.act);
    if (view.actor) sp.set('actor', view.actor);
    if (view.actFrom) sp.set('from', view.actFrom);
    if (view.actTo) sp.set('to', view.actTo);
    sp.set('limit', String(extra.limit || PAGE_SIZE));
    sp.set('offset', String(extra.offset ?? offset));
    return sp.toString();
  };

  el.innerHTML = `
    <div class="page-head"><h1>Nhật ký &amp; Kiểm toán</h1>
      <span class="note" id="actCount" role="status"></span>
      <span class="spacer"></span>
      <div class="row">
        <button type="button" class="sm" id="actJsonBtn">Xuất JSON</button>
        <button type="button" class="sm" id="actCsvBtn">Xuất CSV</button>
      </div></div>
    <section class="card">
      <div class="toolbar">
        <div class="field grow"><label for="actQ">Tìm nhanh</label><input id="actQ" type="search" placeholder="Hành động, đối tượng, chi tiết…" value="${esc(view.qs.activity || '')}"></div>
        <div class="field"><label for="actAction">Hành động</label><select id="actAction"><option value="">Tất cả</option></select></div>
        <div class="field"><label for="actActor">Tác nhân</label><select id="actActor"><option value="">Tất cả</option></select></div>
        <div class="field"><label for="actFrom">Từ ngày</label><input id="actFrom" type="date" value="${esc(view.actFrom || '')}"></div>
        <div class="field"><label for="actTo">Đến ngày</label><input id="actTo" type="date" value="${esc(view.actTo || '')}"></div>
        <button type="button" id="actReset">Xóa lọc</button>
      </div>
      <div id="actBody"></div>
    </section>`;

  const loadList = async (nextOffset = offset) => {
    const seq = ++reqSeq;
    const data = await req('GET', '/activity?' + queryParams({ offset: nextOffset }));
    if (seq !== reqSeq || !el.isConnected) return;
    offset = nextOffset;
    const actSel = $('#actAction', el), actorSel = $('#actActor', el);
    const groups = [['draft.', 'Nhóm: Bản nháp (draft.*)'], ['revision.', 'Nhóm: Phiên bản công khai (revision.*)'], ['item.', 'Nhóm: Việc Kanban (item.*)'], ['project.', 'Nhóm: Dự án (project.*)'], ['repo.', 'Nhóm: Repo & Sync (repo.*)'], ['ops.', 'Nhóm: Vận hành (ops.*)']];
    actSel.innerHTML = '<option value="">Tất cả</option>'
      + groups.map(([v, l]) => `<option value="${esc(v)}"${v === view.act ? ' selected' : ''}>${esc(l)}</option>`).join('')
      + (data.actions || []).map(a => `<option value="${esc(a)}"${a === view.act ? ' selected' : ''}>${esc(a)}</option>`).join('');
    actorSel.innerHTML = '<option value="">Tất cả</option>'
      + (data.actors || []).map(a => `<option value="${esc(a)}"${a === view.actor ? ' selected' : ''}>${esc(a)}</option>`).join('');

    const total = data.total || 0;
    const fromN = total ? offset + 1 : 0, toN = Math.min(total, offset + (data.items?.length || 0));
    $('#actCount', el).textContent = total ? `Hiển thị ${fromN}–${toN} / ${total} bản ghi` : '0 bản ghi';

    const body = $('#actBody', el);
    if (!data.items?.length) {
      body.innerHTML = emptyHtml('Không có bản ghi kiểm toán nào', 'Thử nới lỏng bộ lọc hoặc thực hiện một thao tác quản trị.');
      return;
    }
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const curPage = Math.floor(offset / PAGE_SIZE) + 1;
    body.innerHTML = `<div class="table-wrap"><table><thead><tr><th scope="col">Thời điểm</th><th scope="col">Hành động</th><th scope="col">Đối tượng</th><th scope="col">Tác nhân</th><th scope="col">Chi tiết</th></tr></thead><tbody>
      ${data.items.map(e => `<tr>
        <td>${when(e.at)}</td>
        <td><span class="badge ${actionTone(e.action)}">${esc(e.action)}</span></td>
        <td class="mono">${esc(e.subject || '—')}</td>
        <td>${esc(e.actor)}</td>
        <td class="note">${esc(e.detail || '—')}</td>
      </tr>`).join('')}
    </tbody></table></div>
    ${pages > 1 ? `<nav class="pager" aria-label="Phân trang nhật ký">
      <button type="button" class="sm" id="actPrev"${curPage <= 1 ? ' disabled' : ''}>Trước</button>
      <span>Trang ${curPage}/${pages}</span>
      <button type="button" class="sm" id="actNext"${curPage >= pages ? ' disabled' : ''}>Sau</button>
    </nav>` : ''}`;

    $('#actPrev', body)?.addEventListener('click', () => loadList(Math.max(0, offset - PAGE_SIZE)).catch(e => flash(e.message, false)));
    $('#actNext', body)?.addEventListener('click', () => loadList(offset + PAGE_SIZE).catch(e => flash(e.message, false)));
  };

  await loadList(0);

  const apply = () => {
    if (!$('#actQ', el)) return;
    view.qs.activity = $('#actQ', el).value.trim();
    view.act = $('#actAction', el).value;
    view.actor = $('#actActor', el).value;
    view.actFrom = $('#actFrom', el).value;
    view.actTo = $('#actTo', el).value;
    writeHash(true);
    loadList(0).catch(e => flash(e.message, false));
  };
  let tm = 0;
  $('#actQ', el).addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(apply, 180); });
  $('#actAction', el).addEventListener('change', apply);
  $('#actActor', el).addEventListener('change', apply);
  $('#actFrom', el).addEventListener('change', apply);
  $('#actTo', el).addEventListener('change', apply);
  $('#actReset', el).addEventListener('click', () => {
    $('#actQ', el).value = ''; $('#actAction', el).value = ''; $('#actActor', el).value = '';
    $('#actFrom', el).value = ''; $('#actTo', el).value = '';
    apply();
  });
  $('#actJsonBtn', el).addEventListener('click', async () => {
    try {
      const full = await req('GET', '/activity?' + queryParams({ limit: 200, offset: 0 }));
      downloadBlob(`devorbit-activity-${new Date().toISOString().slice(0, 10)}.json`, 'application/json;charset=utf-8', JSON.stringify(full.items, null, 2));
      flash(`Đã xuất ${full.items.length} bản ghi JSON` + (full.total > 200 ? ` (giới hạn 200/${full.total})` : ''));
    } catch (e) { flash(e.message, false); }
  });
  $('#actCsvBtn', el).addEventListener('click', async () => {
    try {
      const full = await req('GET', '/activity?' + queryParams({ limit: 200, offset: 0 }));
      const safe = v => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };
      const cell = v => '"' + safe(v).replace(/"/g, '""') + '"';
      const csv = '\ufeff' + ['at,action,subject,actor,detail', ...full.items.map(e => [e.at, e.action, e.subject, e.actor, e.detail].map(cell).join(','))].join('\n');
      downloadBlob(`devorbit-activity-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8', csv);
      flash(`Đã xuất ${full.items.length} bản ghi CSV` + (full.total > 200 ? ` (giới hạn 200/${full.total})` : ''));
    } catch (e) { flash(e.message, false); }
  });
}
