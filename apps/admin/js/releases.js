// DevOrbit · Admin · tab Phát hành & Vận hành (Pipeline staging, sao lưu, kiểm link — KHÔNG bao giờ tự push GitHub)
import { $, api, icon, esc, when, emptyHtml, req, flash, ask, switchTab, render } from './core.js';

const fmtBytes = b => !b ? '—' : b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : Math.ceil(b / 1024) + ' KB';
const shortId = s => { const m = /-([0-9a-f]{6})(?:\.db)?$/i.exec(String(s || '')); return m ? '#' + m[1] : String(s || '—'); };

export async function renderReleases(el) {
  const data = await req('GET', '/releases');
  const { health, drafts, backups, deploys, pages, dbWritable, pushCommand } = data;
  const bk = health?.backup || { state: 'none' };
  const st = health?.staging || { state: 'none' };
  const broken = health?.links || [];
  const smokeOk = st.smoke?.state === 'passed';
  const bkBadge = bk.state === 'ok' ? '<span class="badge ok">Mới</span>'
    : bk.state === 'old' ? '<span class="badge warn">Quá 7 ngày</span>'
    : '<span class="badge warn">Chưa có</span>';
  const stBadge = st.state !== 'ok' ? '<span class="badge">Chưa có staging</span>'
    : smokeOk ? '<span class="badge ok">Smoke đạt</span>'
    : st.smoke?.state === 'failed' ? '<span class="badge bad">Smoke trượt</span>'
    : '<span class="badge warn">Chưa smoke</span>';

  el.innerHTML = `
    <div class="page-head"><h1>Phát hành &amp; Vận hành</h1>
      <span class="note">Mọi bước staging chạy cục bộ · KHÔNG tự đẩy lên GitHub Pages</span></div>

    <section class="card" aria-labelledby="pipeH">
      <header><h2 id="pipeH">Quy trình phát hành an toàn</h2>
        <span class="badge ${health?.ok ? 'ok' : 'warn'}">${health?.ok ? 'Hệ thống ổn' : 'Cần chú ý'}</span></header>
      <div class="pipe-grid">
        <article class="pipe-step">
          <div class="row"><b>1. Nội dung Studio</b><span class="badge ${drafts.changed ? 'warn' : 'ok'}">${drafts.published} công khai</span></div>
          <p class="note">${drafts.changed ? `${drafts.changed} bản có sửa chưa duyệt (${esc(drafts.changedSlugs.slice(0, 3).join(', '))})` : 'Mọi bản đã duyệt khớp bản nháp'} · ${drafts.draft} nháp</p>
          <div class="row"><button type="button" class="sm" id="goStudioBtn">${icon('studio')} Mở Studio</button></div>
        </article>
        <article class="pipe-step">
          <div class="row"><b>2. Sao lưu SQLite</b>${bkBadge}</div>
          <p class="note">${bk.file ? `${esc(bk.file)} (${fmtBytes(bk.bytes)}) · ${when(bk.createdAt)}` : 'Chưa tạo bản sao lưu nào.'}</p>
          <div class="row"><button type="button" class="sm" id="btnRunBackup"${dbWritable ? '' : ' disabled'}>${icon('refresh')} Tạo backup ngay</button></div>
        </article>
        <article class="pipe-step">
          <div class="row"><b>3. Liên kết công khai</b><span class="badge ${broken.length ? 'bad' : 'ok'}">${broken.length ? broken.length + ' lỗi' : '0 lỗi'}</span></div>
          <p class="note">${broken.length ? esc(broken.slice(0, 2).map(x => x.slug + ': ' + x.kind).join('; ')) : 'Kiểm lại toàn bộ demo, tải, mã nguồn và video.'}</p>
          <div class="row"><button type="button" class="sm" id="btnCheckLinks">${icon('check')} Kiểm mọi link</button></div>
        </article>
        <article class="pipe-step">
          <div class="row"><b>4. Staging &amp; Smoke</b>${stBadge}</div>
          <p class="note">${st.id ? `${esc(st.id)} · duyệt bởi ${esc(st.approvedBy || '—')} · ${when(st.deployedAt)}` : 'Build artifact, phê duyệt, deploy staging và kiểm smoke.'}</p>
          <div class="row"><button type="button" class="sm primary" id="btnRunStage"${dbWritable ? '' : ' disabled'}>${icon('releases')} Tạo &amp; kiểm Staging</button></div>
        </article>
      </div>
      <div id="relActionOut" aria-live="polite"></div>
    </section>

    <section class="card" aria-labelledby="pushH">
      <header><h2 id="pushH">Đẩy lên GitHub Pages (chủ dự án tự xác nhận)</h2><span class="badge info">Thủ công qua CLI</span></header>
      <p class="note">Vì nguyên tắc an toàn, giao diện quản trị chỉ dừng ở bước Staging + Smoke. Khi đã kiểm xong staging, hãy chạy lệnh sau trong terminal:</p>
      <div class="cmd-copy">
        <code id="pushCmdText">${esc(pushCommand)}</code>
        <button type="button" class="sm" id="btnCopyPush">${icon('copy')} Sao chép lệnh</button>
      </div>
      ${pages.length ? `<p class="note">Lần chuẩn bị/đẩy Pages gần nhất: <b>${esc(pages[0].action)}</b> · <code>${esc(pages[0].id)}</code> · ${when(pages[0].at)}</p>` : ''}
    </section>

    <div class="cols even">
      <section class="card" aria-labelledby="bkHistH"><header><h2 id="bkHistH">Bản sao lưu (${backups.length})</h2></header>
        ${backups.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Bản</th><th scope="col">Nhãn</th><th scope="col">Thời điểm</th><th scope="col">Cỡ</th><th scope="col">SHA-256</th></tr></thead><tbody>
          ${backups.map(b => `<tr><td><span class="mono nowrap" title="${esc(b.file)}">${esc(shortId(b.file))}</span></td><td><span class="pill">${esc(b.label || 'manual')}</span></td><td class="nowrap">${when(b.createdAt)}</td><td class="nowrap">${fmtBytes(b.bytes)}</td><td class="sha">${esc(String(b.sha256 || '').slice(0, 10))}</td></tr>`).join('')}
        </tbody></table></div>` : emptyHtml('Chưa có bản sao lưu', 'Bấm "Tạo backup ngay" hoặc chạy npm run backup.')}
      </section>
      <section class="card" aria-labelledby="depHistH"><header><h2 id="depHistH">Lịch sử Staging (${deploys.length})</h2></header>
        ${deploys.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">Thao tác</th><th scope="col">Bản</th><th scope="col">Thời điểm</th><th scope="col">Người duyệt</th></tr></thead><tbody>
          ${deploys.map(d => `<tr><td><span class="badge ${d.action === 'rollback' ? 'warn' : 'ok'}">${esc(d.action)}</span></td><td><span class="mono nowrap" title="${esc(d.id)}">${esc(shortId(d.id))}</span></td><td class="nowrap">${when(d.at)}</td><td>${esc(d.approvedBy || '—')}</td></tr>`).join('')}
        </tbody></table></div>` : emptyHtml('Chưa có lịch sử staging', 'Chạy "Tạo & kiểm Staging" để tạo bản artifact đầu tiên.')}
      </section>
    </div>`;

  $('#goStudioBtn', el).addEventListener('click', () => switchTab('studio'));
  $('#btnCopyPush', el).addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pushCommand);
      flash('Đã sao chép lệnh: ' + pushCommand);
    } catch {
      flash('Hãy bôi đen và chép lệnh: ' + pushCommand);
    }
  });
  $('#btnRunBackup', el).addEventListener('click', async () => {
    const b = $('#btnRunBackup', el);
    b.disabled = true;
    try {
      const r = await req('POST', '/releases/backup', { label: 'admin' });
      flash('Đã sao lưu: ' + r.file);
      render();
    } catch (e) { flash(e.message, false); b.disabled = false; }
  });
  $('#btnCheckLinks', el).addEventListener('click', async () => {
    const b = $('#btnCheckLinks', el);
    b.disabled = true;
    try {
      const r = await req('POST', '/releases/check-links', {});
      const out = $('#relActionOut', el);
      out.innerHTML = `<div class="rel-result ${r.ok ? 'ok' : 'warn'}"><p><b>Kiểm liên kết:</b> ${r.products} sản phẩm · ${r.links} link · ${r.broken.length} lỗi (${esc(r.checker?.name || '—')})</p>
        ${r.broken.length ? `<ul class="plain">${r.broken.map(x => `<li><b>${esc(x.slug)}</b> <span class="pill">${esc(x.kind)}</span> <span class="mono">${esc(x.url)}</span> <span class="note">${esc(x.note || '')}</span></li>`).join('')}</ul>` : ''}</div>`;
      flash(r.ok ? `Đã kiểm ${r.links} link — không phát hiện lỗi` : `Phát hiện ${r.broken.length} link lỗi`, r.ok);
    } catch (e) { flash(e.message, false); } finally { b.disabled = false; }
  });
  $('#btnRunStage', el).addEventListener('click', async () => {
    const a = await ask({
      title: 'Build, duyệt & chạy Smoke trên Staging',
      text: 'Hệ thống sẽ tạo artifact từ các bản đã duyệt trong DB, ký phê duyệt, deploy lên thư mục staging cục bộ và chạy smoke test. Không đẩy lên GitHub Pages.',
      ok: 'Chạy Staging',
      fields: [{ name: 'by', label: 'Tên người phê duyệt', required: true, max: 80, value: api.settings?.session?.name || 'Chủ dự án' }]
    });
    if (!a) return;
    const b = $('#btnRunStage', el);
    b.disabled = true;
    try {
      const r = await req('POST', '/releases/stage', { by: a.by });
      flash(r.ok ? `Staging ${r.id} đạt smoke (${r.smoke?.checks || 0} kiểm tra)` : `Staging ${r.id} trượt smoke`, r.ok);
      render();
    } catch (e) { flash(e.message, false); b.disabled = false; }
  });
}
