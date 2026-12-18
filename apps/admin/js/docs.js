// DevOrbit · Admin · tab Tài liệu (Q19)
import { $, icon, esc, when, emptyHtml, req, flash, confirmAsk, paged, ensureProject, projPicker, view, writeHash, render, fld, bindCounters } from './core.js';

// ==================== TÀI LIỆU (Q19) ====================
export async function renderDocs(el) {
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
export function docViewHtml(d) {
  return `<header><h2>${esc(d.title)}</h2><div class="row"><button type="button" id="docEdit" class="sm">Sửa</button><button type="button" id="docDelete" class="sm danger">${icon('trash')} Xóa</button></div></header>
    <p class="note">${d.revision_ref ? `Revision <span class="mono">${esc(d.revision_ref)}</span> · ` : ''}cập nhật ${when(d.updated_at)} · phiên bản ${d.revision}</p>
    ${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    <div class="doc-view">${d.html || '<p class="note">(trống)</p>'}</div>`; // html: safeMarkdown ở máy chủ (đã thoát, chỉ link host cho phép)
}
export function docForm(d) {
  return `<h2>${d ? 'Sửa tài liệu' : 'Tài liệu mới'}</h2><div class="fields">
    ${fld('docTitle', 'Tiêu đề', { value: d?.title, max: 160 })}
    <div class="fields two">${fld('docRef', 'revision_ref', { value: d?.revision_ref, max: 80, hint: 'Commit/tag/PR liên quan, vd. v1.2.0 hoặc a1b2c3d' })}
      ${fld('docNote', 'Ghi chú', { value: d?.note, max: 500 })}</div>
    ${fld('docMd', 'Nội dung (Markdown)', { type: 'textarea', rows: 14, value: d?.markdown, max: 50000 })}</div>
    <div class="row"><button type="button" id="docSave" class="primary">Lưu</button><button type="button" id="docCancel">Hủy</button></div>`;
}
