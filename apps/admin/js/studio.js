// DevOrbit · Admin · tab Studio (Q10 Q11 Q20): soạn, duyệt, bản sửa, chia sẻ, chiến dịch, media, link
import { $, $$, api, BACKUP, icon, esc, when, LOADING, emptyHtml, failHtml, req, flash, ask, confirmAsk, projects, dirtyProjects, view, writeHash, render, wide, fld, updateCounter, bindCounters } from './core.js';

// ==================== STUDIO (Q10 Q11 Q20) ====================
export const DRAFT_STATUS = { published: 'Đang công khai', changed: 'Có sửa chưa duyệt', draft: 'Nháp' };
export const SECTIONS = [['basic', 'Cơ bản & SEO'], ['media', 'Video & Media'], ['tech', 'Kỹ thuật'], ['en', 'Tiếng Anh'], ['publish', 'Xuất bản & chia sẻ']];
export let editing = null; // { id, rev, content, slug, summary }
const SPLIT_KEY = 'devorbit-studio-split';
let previewLang = 'vi';
const PV_PF = { vi: { web: 'Web', windows: 'Windows', game: 'Game', other: 'Khác' }, en: { web: 'Web', windows: 'Windows', game: 'Game', other: 'Other' } };
const PV_ST = { vi: { released: 'Đã phát hành', beta: 'Thử nghiệm', 'in-development': 'Đang phát triển' }, en: { released: 'Released', beta: 'Beta', 'in-development': 'In development' } };
function cmpVer(a, b) {
  const parse = s => {
    const m = /^v?(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?$/i.exec(String(s || '').trim());
    return m ? { nums: m[1].split('.').map(Number), pre: m[2] || '' } : null;
  };
  const pa = parse(a), pb = parse(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < Math.max(pa.nums.length, pb.nums.length); i++) {
    const d = (pa.nums[i] || 0) - (pb.nums[i] || 0);
    if (d !== 0) return d;
  }
  if (!pa.pre && pb.pre) return 1;
  if (pa.pre && !pb.pre) return -1;
  return pa.pre.localeCompare(pb.pre, undefined, { numeric: true });
}
export async function renderStudio(el) {
  const drafts = api.drafts = await req('GET', '/drafts');
  if (view.d && !drafts.some(d => d.id === view.d)) view.d = '';
  el.innerHTML = `
    <div class="page-head"><h1>Studio nội dung</h1><button type="button" id="exportSite">Xuất toàn bộ site tĩnh</button></div>
    <section class="card"><div class="toolbar">
      <div class="field grow"><label for="draftPick">Bản nháp</label><select id="draftPick" aria-describedby="draftPickH">
        <option value="">— Chọn bản nháp (${drafts.length}) —</option>${drafts.map(d =>
          `<option value="${esc(d.id)}"${d.id === view.d ? ' selected' : ''}>${esc(d.name)} · ${esc(d.slug)} · ${DRAFT_STATUS[d.status] || d.status}</option>`).join('')}</select>
        <p class="hint" id="draftPickH">Duyệt tạo revision mới — sửa sau duyệt phải duyệt lại (Q20). Xuất site tĩnh: thư mục mới trong dist/site/, không tự deploy.</p></div></div>
      <details><summary>${icon('plus')} Tạo bản nháp mới</summary><div class="row">
        <div class="field grow"><label for="slug">Slug (a-z, 0-9, -)</label><input id="slug" pattern="^[a-z0-9]+(-[a-z0-9]+)*$" maxlength="72"></div>
        <button type="button" id="newDraft" class="primary">Tạo từ mẫu</button></div></details></section>
    <div id="editorWrap">${drafts.length ? '' : emptyHtml('Chưa có bản nháp', 'Tạo bản nháp mới từ mẫu ở trên.')}</div>`;
  $('#draftPick').addEventListener('change', e => { view.d = e.target.value; view.sec = view.sec || ''; writeHash(); openDraft(); });
  $('#newDraft').addEventListener('click', async () => {
    const slug = $('#slug').value.trim();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) { flash('Slug phải dạng a-z, 0-9, -', false); return $('#slug').focus(); }
    try { const r = await req('POST', '/drafts', { content: null, slug }); flash('Đã tạo bản nháp ' + slug); view.d = r.id; writeHash(); render(); }
    catch (e2) { flash(e2.message, false); }
  });
  $('#exportSite').addEventListener('click', async () => {
    try { const r = await req('POST', '/site/export', {}); flash(`Đã xuất ${r.files} tệp vào ${r.dir}`); } catch (e2) { flash(e2.message, false); }
  });
  if (view.d) await openDraft();
}
export async function openDraft() {
  const wrap = $('#editorWrap');
  if (!view.d) { editing = null; wrap.innerHTML = ''; return; }
  wrap.innerHTML = LOADING;
  const want = view.d;
  let d, projList = [];
  try { [d, projList] = await Promise.all([req('GET', '/drafts/' + encodeURIComponent(want)), projects().catch(() => [])]); }
  catch (e) { if (!wrap.isConnected || view.d !== want) return; wrap.innerHTML = failHtml(e.message); $('[data-retry]', wrap).addEventListener('click', openDraft); return; }
  // Trong lúc chờ mạng, tab Studio có thể đã vẽ lại hoặc chủ đã chọn bản nháp khác: bỏ kết quả cũ
  // (trước đây ghi vào khung đã tách khỏi trang rồi $('#editor') = null => lỗi JS, CI đỏ 26dd382).
  if (!wrap.isConnected || view.d !== want) return;
  const sum = api.drafts.find(x => x.id === d.id) || {};
  editing = { id: d.id, rev: d.revision, content: d.content || {}, slug: d.slug, summary: sum, media: d.media || [], published: (d.revisions || []).some(r => r.state === 'published') };
  const c = editing.content, en = c.en || {};
  const lines = a => (a || []).join('\n');
  const sec = SECTIONS.some(([k]) => k === view.sec) ? view.sec : 'basic';
  const panel = (k, html) => `<div role="tabpanel" id="sp-${k}" aria-labelledby="st-${k}"${k === sec ? '' : ' hidden'}>${html}</div>`;
  wrap.innerHTML = `<div class="studio-layout" id="studioLayout"><section class="card" id="editor" aria-labelledby="edH">
    <header><h2 id="edH">${esc(c.name || d.slug)} <span class="pill mono">${esc(d.slug)}</span></h2>
      <div class="row"><button type="button" id="toggleSplit" class="sm" aria-pressed="false">${icon('eye')} Xem trước trực tiếp</button>
      <span class="badge ${sum.status === 'published' ? 'ok' : sum.status === 'changed' ? 'warn' : ''}">${DRAFT_STATUS[sum.status] || 'Nháp'}</span></div></header>
    <div class="subtabs" role="tablist" aria-label="Nhóm trường">${SECTIONS.map(([k, l]) =>
      `<button type="button" role="tab" id="st-${k}" aria-controls="sp-${k}" aria-selected="${k === sec}" tabindex="${k === sec ? 0 : -1}" data-sec="${k}">${l}</button>`).join('')}</div>
    ${panel('basic', `<div class="fields two">
      ${fld('eName', 'Tên sản phẩm', { value: c.name, max: 80 })}${fld('eCat', 'Danh mục', { value: c.category, max: 30 })}
      ${fld('eSummary', 'Tóm tắt (meta description)', { type: 'textarea', rows: 2, value: c.summary, max: 200, wide: true })}
      ${fld('eBody', 'Giới thiệu', { type: 'textarea', rows: 6, value: c.body, max: 3000, wide: true, hint: 'Để trống một dòng giữa hai đoạn — dòng trống được giữ nguyên.' })}
      ${fld('ePlatform', 'Nền tảng', { type: 'select', value: c.platform || 'other', options: [['web', 'Web'], ['windows', 'Windows'], ['game', 'Game'], ['other', 'Khác']] })}
      ${fld('eStatus', 'Trạng thái', { type: 'select', value: c.status || 'released', options: [['released', 'Đã phát hành'], ['beta', 'Thử nghiệm'], ['in-development', 'Đang phát triển']] })}
      ${fld('eTone', 'Tông màu trang', { type: 'select', value: c.tone || 'blue', options: [['blue', 'Xanh dương'], ['green', 'Xanh lá'], ['gold', 'Vàng cam'], ['purple', 'Tím'], ['rose', 'Hồng'], ['teal', 'Xanh ngọc']] })}
      ${fld('eOrder', 'Thứ tự trong danh mục', { type: 'number', value: c.order ?? '', min: 0, hint: 'Số nhỏ đứng trước; trống = cuối' })}
      <div class="field"><span class="label-like note">Nổi bật</span><label class="check"><input type="checkbox" id="eFeatured" data-f${c.featured === true ? ' checked' : ''}> Ưu tiên trong danh mục</label><p class="note">Trang chủ hiển thị tối đa hai sản phẩm nổi bật. Khi được ghim, our little universe đứng đầu. Các sản phẩm còn lại theo thứ tự danh mục.</p></div>
      ${fld('eSource', 'Mã nguồn (https)', { type: 'url', value: c.source })}
      ${fld('eDemo', 'Link dùng thử (https, host cho phép)', { type: 'url', value: c.demo })}
      ${fld('eDownload', 'Link tải chính (https, host cho phép)', { type: 'url', value: c.download })}
      ${fld('eDownloadLabel', 'Nhãn nút tải', { value: c.downloadLabel, max: 80 })}
      ${fld('eCover', 'Ảnh bìa 1600×900 (https)', { type: 'url', value: c.cover, wide: true })}</div>`)}
    ${panel('media', `<div class="fields two">
      ${fld('eVideo', 'Video', { value: c.video || c.videoId, hint: 'ID YouTube 11 ký tự hoặc MP4/WebM HTTPS' })}
      ${fld('ePoster', 'Ảnh poster video (https)', { type: 'url', value: c.poster })}
      ${fld('eVideoDuration', 'Thời lượng video (giây)', { type: 'number', value: c.videoDuration ?? '', min: 1 })}
      ${fld('eVideoCaption', 'Chú thích video', { type: 'textarea', rows: 2, value: c.videoCaption, max: 500 })}</div>
      <h3>Thư viện ảnh</h3><div id="mediaPanel"></div>
      <div class="fields two"><div class="field"><label for="mUrl">URL ảnh (https, host cho phép)</label><input id="mUrl" type="url"></div>
        <div class="field"><label for="mDesc">Mô tả ảnh (alt) — bắt buộc</label><input id="mDesc" maxlength="200"></div></div>
      <div class="row"><button type="button" id="addMedia">${icon('plus')} Thêm ảnh</button></div>`)}
    ${panel('tech', `<p class="note">Mỗi dòng một mục. Trống = không hiện mục đó trên trang.</p><div class="fields two">
      ${fld('eStack', 'Công nghệ (≤ 8, mỗi mục ≤ 40 ký tự)', { type: 'textarea', rows: 4, value: lines(c.stack) })}
      ${fld('eFeatures', 'Tính năng (≤ 6, mỗi dòng ≤ 160)', { type: 'textarea', rows: 4, value: lines(c.features) })}
      ${fld('eGettingStarted', 'Bắt đầu nhanh (≤ 8 bước)', { type: 'textarea', rows: 4, value: lines(c.gettingStarted) })}
      ${fld('eRequirements', 'Yêu cầu (≤ 8)', { type: 'textarea', rows: 4, value: lines(c.requirements) })}
      ${fld('eLimits', 'Giới hạn đã biết (≤ 8)', { type: 'textarea', rows: 4, value: lines(c.limits) })}</div>
      <h3>Bài toán &amp; Giải pháp (Case Study — tùy chọn)</h3>
      <div class="fields three">
        ${fld('eCsProblem', 'Thách thức', { type: 'textarea', rows: 3, value: c.caseStudy?.problem || '', max: 600 })}
        ${fld('eCsSolution', 'Giải pháp', { type: 'textarea', rows: 3, value: c.caseStudy?.solution || '', max: 600 })}
        ${fld('eCsResult', 'Kết quả', { type: 'textarea', rows: 3, value: c.caseStudy?.result || '', max: 600 })}
      </div>
      <div class="row sec-bar"><h3>Thay đổi phiên bản (Changelog ≤ 10)</h3>
        <button type="button" class="sm" id="pullRelBtn">${icon('refresh')} Kéo release từ GitHub</button>
        <button type="button" class="sm" id="addClRow">${icon('plus')} Thêm dòng</button></div>
      <div id="clRows" class="row-list"></div>
      <details class="raw-fold"><summary>Chỉnh Changelog dạng văn bản thô</summary>
        ${fld('eChangelog', 'Thay đổi (≤ 10)', { type: 'textarea', rows: 4, value: (c.changelog || []).map(x => [x.version || '', x.date || '', x.notes || ''].join(' | ')).join('\n'), hint: 'Mỗi dòng: phiên bản | YYYY-MM-DD | ghi chú (có thể bỏ phiên bản)' })}</details>
      <div class="row sec-bar"><h3>Câu hỏi thường gặp (FAQ ≤ 10)</h3>
        <button type="button" class="sm" id="addFaqRow">${icon('plus')} Thêm câu hỏi</button></div>
      <div id="faqRows" class="row-list"></div>
      <details class="raw-fold"><summary>Chỉnh FAQ dạng văn bản thô</summary>
        ${fld('eFaq', 'Hỏi đáp (≤ 10)', { type: 'textarea', rows: 5, value: faqText(c.faq), hint: 'Mỗi mục: dòng đầu là câu hỏi, các dòng sau là trả lời; cách mục bằng một dòng trống.' })}</details>
      <div class="row sec-bar"><h3>Bản tải (Downloads ≤ 20)</h3>
        <button type="button" class="sm" id="addDlRow">${icon('plus')} Thêm bản tải</button></div>
      <div class="fields two">
        ${fld('ePreviewVersion', 'Phiên bản minh họa trong ảnh (nếu mới hơn bản tải)', { value: c.previewVersion || '', max: 30, hint: 'Để trống hoặc khớp bản tải => tự ẩn cảnh báo.' })}
        ${fld('ePreviewNote', 'Ghi chú lệch phiên bản tải (VI)', { value: c.previewNote || '', max: 240, hint: 'Hiện ngay cạnh nút tải khi ảnh thuộc bản mới hơn file tải.' })}
      </div>
      <div id="dlRows" class="row-list"></div>
      <details class="raw-fold"><summary>Chỉnh Bản tải dạng văn bản thô</summary>
        ${fld('eDownloads', 'Bản tải', { type: 'textarea', rows: 3, value: (c.downloads || []).map(x => [x.os, x.arch, x.version, x.channel || 'stable', x.url, x.sha256 || ''].join(', ')).join('\n'), placeholder: 'windows, x64, 1.0.0, stable, https://github.com/o/r/releases/download/v1.0.0/app.exe', hint: 'Mỗi dòng: os, arch, phiên bản, kênh (stable/beta), URL, SHA-256 (tùy chọn)' })}</details>`)}
    ${panel('en', `<p class="note">Bản dịch cho trang /en/. Ô trống = dùng chữ tiếng Việt. URL, ảnh, trạng thái dùng chung bản gốc.</p><div class="fields two">
      ${fld('enName', 'Name', { value: en.name, max: 80 })}${fld('enCat', 'Category', { value: en.category, max: 30 })}
      ${fld('enSummary', 'Summary', { type: 'textarea', rows: 2, value: en.summary, max: 200, wide: true })}
      ${fld('enBody', 'About', { type: 'textarea', rows: 6, value: en.body, max: 3000, wide: true })}
      ${fld('enVideoCaption', 'Video caption', { type: 'textarea', rows: 2, value: en.videoCaption, max: 500 })}
      ${fld('enPreviewNote', 'Download version mismatch note (EN)', { value: en.previewNote || '', max: 240 })}
      ${fld('enStack', 'Stack (mỗi dòng)', { type: 'textarea', rows: 3, value: lines(en.stack) })}
      ${fld('enFeatures', 'Features (mỗi dòng)', { type: 'textarea', rows: 4, value: lines(en.features) })}
      ${fld('enGettingStarted', 'Getting started (mỗi dòng)', { type: 'textarea', rows: 4, value: lines(en.gettingStarted) })}
      ${fld('enRequirements', 'Requirements (mỗi dòng)', { type: 'textarea', rows: 3, value: lines(en.requirements) })}
      ${fld('enLimits', 'Known limits (mỗi dòng)', { type: 'textarea', rows: 3, value: lines(en.limits) })}
      ${fld('enMedia', 'Mô tả ảnh (theo thứ tự thư viện)', { type: 'textarea', rows: 3, value: lines(en.media), hint: 'Dòng 1 = ảnh 1… ' + editing.media.map((m, i) => `${i + 1}: ${m.description || ''}`).join(' · ').slice(0, 300) })}
      ${fld('enChangelog', 'Changelog notes (theo thứ tự mục thay đổi)', { type: 'textarea', rows: 3, value: lines(en.changelog) })}
      ${fld('enFaq', 'FAQ', { type: 'textarea', rows: 6, value: faqText(en.faq), wide: true, hint: 'Cùng định dạng mục Hỏi đáp.' })}</div>
      <h3>Case Study (EN — optional)</h3>
      <div class="fields three">
        ${fld('enCsProblem', 'Challenge', { type: 'textarea', rows: 3, value: en.caseStudy?.problem || '', max: 600 })}
        ${fld('enCsSolution', 'Solution', { type: 'textarea', rows: 3, value: en.caseStudy?.solution || '', max: 600 })}
        ${fld('enCsResult', 'Outcome', { type: 'textarea', rows: 3, value: en.caseStudy?.result || '', max: 600 })}
      </div>`)}
    ${panel('publish', `<div id="comparePanel"></div>
      <h3>Revision</h3><div id="revList"></div>
      <h3>Liên kết & bản tải</h3><div id="linkPanel"></div>
      <h3>Gắn dự án Workbench</h3><p class="note">Liên kết bản nháp này với một dự án nội bộ; không làm thay đổi slug, URL hay revision đang công khai.</p>
      <div class="row"><div class="field grow"><label for="draftProject">Dự án liên kết</label><select id="draftProject"><option value="">— Chưa gắn dự án —</option>${projList.map(p =>
        `<option value="${esc(p.id)}"${p.id === d.project_id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
        <button type="button" id="linkDraftProject">Lưu liên kết dự án</button></div>
      <h3>Đổi slug</h3><p class="note">URL công khai đổi sau lần duyệt kế; slug cũ đã duyệt tự chuyển hướng 301.</p>
      <div class="row"><div class="field grow"><label for="newSlug">Slug mới</label><input id="newSlug" placeholder="slug-moi" maxlength="72"></div><button type="button" id="renameDraft">Đổi slug</button></div>
      <h3>Chia sẻ & chiến dịch</h3><p class="note">Chỉ dùng bản đang công khai. DevOrbit không tự đăng bài hay mua quảng cáo.</p>
      <div class="fields three"><div class="field"><label for="uSource">utm_source</label><input id="uSource" placeholder="facebook" maxlength="40"></div>
        <div class="field"><label for="uMedium">utm_medium</label><input id="uMedium" placeholder="social, qr" maxlength="40"></div>
        <div class="field"><label for="uCampaign">utm_campaign</label><input id="uCampaign" placeholder="ra-mat" maxlength="40"></div></div>
      <div class="row"><button type="button" id="genShare">Tạo caption + QR</button><button type="button" id="saveCampaign">Lưu chiến dịch</button></div>
      <div id="sharePanel" aria-live="polite"></div><div id="campaignList"></div>`)}
    <div class="actionbar">
      <button type="button" id="saveDraft" class="primary">Lưu draft</button>
      <button type="button" id="previewDraft">Xem trước (không công bố)</button>
      <button type="button" id="compareDraft">So sánh với bản đang hiển thị</button>
      <button type="button" id="approveDraft">Duyệt &amp; tạo revision</button>
      <span class="spacer"></span>
      <button type="button" id="deleteDraft" class="danger" aria-describedby="deleteWhy">${icon('trash')} Xóa bản nháp</button>
      <p class="why" id="deleteWhy"></p></div></section>
    <aside class="card studio-preview" id="livePreview" aria-label="Xem trước trang sản phẩm trực tiếp" hidden></aside></div>`;
  const ed = $('#editor');
  bindCounters(ed);
  const onEdit = () => { backupEditor(); updateLivePreview(); };
  ed.addEventListener('input', e => {
    if (['eChangelog', 'eFaq', 'eDownloads'].includes(e.target.id)) syncBuilders();
    onEdit();
  });
  ed.addEventListener('change', onEdit);
  bindRowBuilders(onEdit);
  syncBuilders();
  $('#pullRelBtn').addEventListener('click', () => act(async () => {
    const r = await req('POST', `/drafts/${editing.id}/pull-changelog`, {});
    if (!r.entries?.length) return flash(r.note || 'Không có bản phát hành mới');
    const add = r.entries.map(x => [x.version || '', x.date || '', x.notes || ''].join(' | ')).join('\n');
    const cur = $('#eChangelog').value.trim();
    $('#eChangelog').value = cur ? add + '\n' + cur : add;
    syncBuilders(); onEdit();
    flash(r.note);
  }));
  $('#toggleSplit').addEventListener('click', () => {
    const on = $('#toggleSplit').getAttribute('aria-pressed') !== 'true';
    try { localStorage.setItem(SPLIT_KEY, on ? '1' : '0'); } catch { /* chế độ riêng tư */ }
    setSplit(on);
  });
  let wantSplit = false;
  try { wantSplit = localStorage.getItem(SPLIT_KEY) === '1'; } catch { /* bỏ qua */ }
  if (wantSplit) setSplit(true);
  $('.subtabs', ed).addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) showSec(b.dataset.sec); });
  $('.subtabs', ed).addEventListener('keydown', e => {
    const list = $$('[data-sec]', ed), i = list.indexOf(document.activeElement), k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (i < 0 || !k) return;
    e.preventDefault(); const n = list[(i + k + list.length) % list.length]; n.focus(); showSec(n.dataset.sec);
  });
  offerRestore(d);
  renderMedia(); renderLinks(); renderCampaigns(); renderRevisions(d.revisions || []); deleteState();
  $('#saveDraft').addEventListener('click', saveDraft);
  $('#approveDraft').addEventListener('click', approveDraft);
  $('#deleteDraft').addEventListener('click', deleteDraft);
  $('#previewDraft').addEventListener('click', () => act(async () => { const r = await req('POST', `/drafts/${editing.id}/preview`, {}); flash('Xem trước: ' + r.previewDir + ' — chưa công bố'); }));
  $('#compareDraft').addEventListener('click', () => act(async () => {
    const c2 = await req('GET', `/drafts/${editing.id}/compare`);
    const show = v => esc(typeof v === 'string' ? v : JSON.stringify(v));
    $('#comparePanel').innerHTML = '<h3>So sánh</h3>' + (!c2.liveRevision ? '<p class="note">Chưa có bản đang hiển thị — duyệt lần đầu sẽ công khai toàn bộ.</p>'
      : !c2.draftValid ? `<p class="badge bad">Bản nháp chưa hợp lệ: ${esc(c2.draftError)}</p>`
      : c2.unchanged ? '<p class="note">Không khác bản đang hiển thị.</p>'
      : `<div class="table-wrap"><table><thead><tr><th scope="col">Trường</th><th scope="col">Đang hiển thị</th><th scope="col">Bản nháp</th></tr></thead><tbody>${c2.changes.map(x =>
        `<tr><td>${esc(x.field)}</td><td>${show(x.live)}</td><td>${show(x.draft)}</td></tr>`).join('')}</tbody></table></div>`);
    showSec('publish'); $('#comparePanel').scrollIntoView({ block: 'nearest' });
  }));
  $('#linkDraftProject').addEventListener('click', () => act(async () => {
    const pid = $('#draftProject').value || null;
    const r = await req('PATCH', `/drafts/${editing.id}/project`, { projectId: pid }, { ifMatch: editing.rev });
    editing.rev = r.revision;
    dirtyProjects();
    flash(r.unchanged ? 'Liên kết dự án không thay đổi' : (pid ? 'Đã gắn bản nháp vào dự án (URL công khai giữ nguyên)' : 'Đã gỡ liên kết dự án'));
    render();
  }));
  $('#renameDraft').addEventListener('click', () => act(async () => {
    const r = await req('POST', `/drafts/${editing.id}/rename`, { slug: $('#newSlug').value.trim() }, { ifMatch: editing.rev });
    flash('Đã đổi slug thành ' + r.slug + ' — duyệt lại để áp dụng'); render();
  }));
  const utm = () => { const p = { source: $('#uSource').value.trim(), medium: $('#uMedium').value.trim(), campaign: $('#uCampaign').value.trim() }; return p.source || p.medium || p.campaign ? p : null; };
  $('#genShare').addEventListener('click', async () => {
    try { const p = utm(); renderShare(await req('GET', `/drafts/${editing.id}/share${p ? '?' + new URLSearchParams(p) : ''}`)); }
    catch (e2) { $('#sharePanel').innerHTML = ''; flash(e2.message, false); }
  });
  $('#saveCampaign').addEventListener('click', () => act(async () => {
    const r = await req('POST', `/drafts/${editing.id}/campaigns`, { source: $('#uSource').value, medium: $('#uMedium').value, campaign: $('#uCampaign').value });
    flash(r.duplicate ? 'Chiến dịch đã có sẵn' : 'Đã lưu chiến dịch'); renderCampaigns();
  }));
  $('#addMedia').addEventListener('click', () => act(async () => {
    await req('POST', `/drafts/${editing.id}/media`, { kind: 'image', url: $('#mUrl').value.trim(), description: $('#mDesc').value.trim() });
    $('#mUrl').value = ''; $('#mDesc').value = '';
    editing.media = (await req('GET', '/drafts/' + editing.id)).media || []; renderMedia();
    flash('Đã thêm ảnh — ra public sau lần duyệt kế');
  }));
}
export const act = async fn => { try { await fn(); } catch (e) { flash(e.message, false); } };
export function showSec(k) {
  view.sec = k === 'basic' ? '' : k; writeHash(true);
  $$('#editor [data-sec]').forEach(b => { const on = b.dataset.sec === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  $$('#editor [role=tabpanel]').forEach(p => { p.hidden = p.id !== 'sp-' + k; });
  if (k === 'en') { previewLang = 'en'; updateLivePreview(); }
  else if (k === 'basic') { previewLang = 'vi'; updateLivePreview(); }
}
// ---- Split-view xem trước trực tiếp (chỉ hiển thị bản nháp cục bộ, không xuất bản) ----
function setSplit(on) {
  const lay = $('#studioLayout'), pv = $('#livePreview'), btn = $('#toggleSplit');
  if (!lay || !pv || !btn) return;
  lay.classList.toggle('is-split', on);
  pv.hidden = !on;
  btn.setAttribute('aria-pressed', String(on));
  if (on) updateLivePreview();
}
function updateLivePreview() {
  const pv = $('#livePreview');
  if (!pv || pv.hidden || !editing) return;
  const en = previewLang === 'en';
  const pick = (viId, enId) => (en ? val(enId) : '') || val(viId);
  const pickLines = (viId, enId) => { const l = en ? linesOf(enId) : []; return l.length ? l : linesOf(viId); };
  const name = pick('eName', 'enName') || editing.slug;
  const cat = pick('eCat', 'enCat');
  const summary = pick('eSummary', 'enSummary');
  const bodyRaw = (en && $('#enBody').value.trim()) ? $('#enBody').value.trim() : $('#eBody').value.trim();
  const paras = bodyRaw.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const platform = $('#ePlatform').value || 'other';
  const status = $('#eStatus').value || 'released';
  const tone = ['blue', 'green', 'gold', 'purple', 'rose', 'teal'].includes($('#eTone').value) ? $('#eTone').value : 'blue';
  const cover = val('eCover');
  const safeCover = /^https:\/\/[^\s"'<>]+$/.test(cover) ? cover : '';
  const feats = pickLines('eFeatures', 'enFeatures');
  const stack = pickLines('eStack', 'enStack');
  const cs = { problem: pick('eCsProblem', 'enCsProblem'), solution: pick('eCsSolution', 'enCsSolution'), result: pick('eCsResult', 'enCsResult') };
  const hasCs = !!(cs.problem || cs.solution || cs.result);
  const demo = val('eDemo'), dl = val('eDownload'), src = val('eSource');
  const pvVer = val('ePreviewVersion').replace(/^v(?=\d)/i, '');
  const pvNote = en ? val('enPreviewNote') : val('ePreviewNote');
  const firstDlVer = (linesOf('eDownloads')[0]?.split(',')[2] || '').trim().replace(/^v(?=\d)/i, '');
  const verCmp = pvVer && firstDlVer ? cmpVer(firstDlVer, pvVer) : null;
  const showVerNote = Boolean(pvVer && firstDlVer && (verCmp !== null ? verCmp < 0 : firstDlVer.toLowerCase() !== pvVer.toLowerCase()));
  const pfLabel = PV_PF[previewLang][platform] || platform, stLabel = PV_ST[previewLang][status] || status;
  // Cảnh báo biên tập không chặn lưu nháp hay duyệt dự án chỉ giới thiệu.
  const hints = [];
  const previewOnly = editing.slug === 'our-little-universe';
  if (status === 'released' && !demo && !dl && !val('eDownloads') && !previewOnly) {
    hints.push('Chưa có bản dùng thử hoặc link tải. Hãy ghi rõ cách tiếp cận trong phần giới thiệu.');
  }
  if ((dl || val('eDownloads')) && !val('eRequirements')) hints.push('Bổ sung hệ điều hành và yêu cầu máy cho bản tải.');
  if (!val('enSummary') || !val('enBody')) hints.push('Chưa đủ tóm tắt và nội dung tiếng Anh.');
  if (previewOnly || editing.media.length) hints.push('Kiểm tra tên, ảnh riêng tư và dữ liệu cá nhân trên từng ảnh trước khi duyệt.');
  if (previewOnly && (demo || src || dl || val('eDownloads'))) hints.push('Dự án riêng đang có đường dẫn ra ngoài. Kiểm tra quyền truy cập trước khi duyệt.');
  const dates = linesOf('eChangelog').map(s => s.split('|')[1]?.trim()).filter(Boolean).sort();
  const lastUpdate = Date.parse(dates.at(-1));
  if (Number.isFinite(lastUpdate) && Date.now() - lastUpdate > 180 * 86400000) hints.push('Hơn 6 tháng chưa cập nhật. Kiểm tra lại dữ liệu, liên kết và phiên bản.');
  pv.innerHTML = `<div class="pv-bar">
      <span class="badge warn">XEM TRƯỚC NHÁP · CHƯA CÔNG BỐ</span>
      <div class="row" role="group" aria-label="Ngôn ngữ xem trước">
        <button type="button" class="sm" data-pvlang="vi" aria-pressed="${previewLang === 'vi'}">VI</button>
        <button type="button" class="sm" data-pvlang="en" aria-pressed="${previewLang === 'en'}">EN</button>
      </div>
    </div>
    ${hints.length ? `<details class="pv-checks"><summary>Kiểm tra trước khi đăng · ${hints.length}</summary><ul>${hints.map(note => `<li>${esc(note)}</li>`).join('')}</ul></details>` : ''}
    <div class="pv-stage pv-tone-${tone}">
      <div class="pv-hero">
        ${safeCover ? `<img class="pv-cover" src="${esc(safeCover)}" alt="Ảnh bìa ${esc(name)}" loading="lazy" decoding="async">` : `<div class="pv-cover-txt" aria-hidden="true">${esc(name.slice(0, 1).toUpperCase())}</div>`}
        <div class="pv-badges"><span class="pill">${esc(pfLabel)}</span><span class="badge ${status === 'released' ? 'ok' : status === 'beta' ? 'info' : 'warn'}">${esc(stLabel)}</span>${cat ? `<span class="pill">${esc(cat)}</span>` : ''}</div>
        <h3 class="pv-title">${esc(name)}</h3>
        ${summary ? `<p class="pv-lead">${esc(summary)}</p>` : '<p class="note">(Chưa nhập tóm tắt)</p>'}
        ${showVerNote ? `<p class="note"><strong>${en ? `You will download v${esc(firstDlVer)}.` : `Bạn sẽ tải v${esc(firstDlVer)}.`}</strong> ${esc(pvNote || (en ? `Screenshots show v${pvVer}, not released yet.` : `Ảnh minh họa thuộc v${pvVer}, chưa phát hành.`))}</p>` : ''}
        ${demo || dl || src ? `<div class="pv-actions">
          ${demo ? `<span class="pv-btn primary">${en ? 'Try it' : 'Dùng thử'}</span>` : ''}
          ${dl ? `<span class="pv-btn">${esc(val('eDownloadLabel') || (en ? 'Download' : 'Tải xuống'))}</span>` : ''}
          ${src ? `<span class="pv-btn">${en ? 'Source code' : 'Mã nguồn'}</span>` : ''}
        </div>` : ''}
      </div>
      ${feats.length ? `<div class="pv-sec"><h4>${en ? 'Highlights' : 'Lợi ích'}</h4><ul class="pv-feats">${feats.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
      ${paras.length ? `<div class="pv-sec"><h4>${en ? 'Overview' : 'Giới thiệu'}</h4>${paras.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
      ${hasCs ? `<div class="pv-sec"><h4>${en ? 'Case Study' : 'Bài toán & Giải pháp'}</h4><div class="pv-cs">
        ${cs.problem ? `<div><b>${en ? 'Challenge' : 'Thách thức'}:</b> ${esc(cs.problem)}</div>` : ''}
        ${cs.solution ? `<div><b>${en ? 'Solution' : 'Giải pháp'}:</b> ${esc(cs.solution)}</div>` : ''}
        ${cs.result ? `<div><b>${en ? 'Outcome' : 'Kết quả'}:</b> ${esc(cs.result)}</div>` : ''}
      </div></div>` : ''}
      ${stack.length ? `<div class="pv-sec"><h4>${en ? 'Tech stack' : 'Công nghệ'}</h4><div class="pv-chips">${stack.map(x => `<span class="pill mono">${esc(x)}</span>`).join('')}</div></div>` : ''}
    </div>`;
  const img = $('.pv-cover', pv);
  if (img) img.addEventListener('error', () => { img.classList.add('img-fail'); }, { once: true });
  pv.onclick = e => {
    const b = e.target.closest('[data-pvlang]');
    if (b) { previewLang = b.dataset.pvlang; updateLivePreview(); }
  };
}
// ---- Trình dựng dòng trực quan cho Changelog, FAQ, Bản tải (đồng bộ 2 chiều với ô văn bản thô [data-f]) ----
function syncBuilders() {
  const clBox = $('#clRows'), faqBox = $('#faqRows'), dlBox = $('#dlRows');
  if (!clBox || !faqBox || !dlBox) return;
  const cls = linesOf('eChangelog').map(l => { const [v = '', d = '', ...n] = l.split('|').map(s => s.trim()); return { v, d, n: n.join(' | ') }; });
  clBox.innerHTML = cls.length ? cls.map((x, i) => clRowHtml(x, i)).join('') : '<p class="note">Chưa có dòng thay đổi nào. Bấm "+ Thêm dòng" hoặc "Kéo release từ GitHub".</p>';
  const faqs = parseFaq($('#eFaq').value);
  faqBox.innerHTML = faqs.length ? faqs.map((x, i) => faqRowHtml(x, i)).join('') : '<p class="note">Chưa có câu hỏi nào.</p>';
  const dls = linesOf('eDownloads').map(l => {
    const [os, arch, ver = '', ch, url = '', sha = ''] = l.split(',').map(s => s.trim());
    return { os: os || 'windows', arch: arch || 'x64', ver, ch: ch || 'stable', url, sha };
  });
  dlBox.innerHTML = dls.length ? dls.map((x, i) => dlRowHtml(x, i)).join('') : '<p class="note">Chưa có bản tải chi tiết nào.</p>';
}
const clRowHtml = (x, i) => `<div class="row-item cl-row" data-row>
  <input type="text" data-k="v" value="${esc(x.v)}" placeholder="v1.0.0" maxlength="30" aria-label="Phiên bản dòng ${i + 1}">
  <input type="date" data-k="d" value="${esc(x.d)}" aria-label="Ngày phát hành dòng ${i + 1}">
  <input type="text" data-k="n" class="grow" value="${esc(x.n)}" placeholder="Ghi chú thay đổi…" maxlength="400" aria-label="Ghi chú dòng ${i + 1}">
  <button type="button" class="sm danger" data-rm aria-label="Xóa dòng thay đổi ${i + 1}">${icon('trash')}</button></div>`;
const faqRowHtml = (x, i) => `<div class="row-item faq-row" data-row>
  <div class="grow fields">
    <input type="text" data-k="q" value="${esc(x.q)}" placeholder="Câu hỏi…" maxlength="160" aria-label="Câu hỏi ${i + 1}">
    <textarea data-k="a" rows="2" placeholder="Trả lời…" maxlength="600" aria-label="Trả lời ${i + 1}">${esc(x.a)}</textarea>
  </div>
  <button type="button" class="sm danger" data-rm aria-label="Xóa câu hỏi ${i + 1}">${icon('trash')}</button></div>`;
const dlRowHtml = (x, i) => `<div class="row-item dl-row" data-row>
  <select data-k="os" aria-label="Hệ điều hành bản tải ${i + 1}">${['windows', 'macos', 'linux', 'android', 'ios'].map(o => `<option value="${o}"${o === x.os ? ' selected' : ''}>${o}</option>`).join('')}</select>
  <select data-k="arch" aria-label="Kiến trúc bản tải ${i + 1}">${['x64', 'arm64', 'x86', 'universal'].map(a => `<option value="${a}"${a === x.arch ? ' selected' : ''}>${a}</option>`).join('')}</select>
  <input type="text" data-k="ver" value="${esc(x.ver)}" placeholder="1.0.0" maxlength="30" aria-label="Phiên bản tải ${i + 1}">
  <select data-k="ch" aria-label="Kênh bản tải ${i + 1}">${['stable', 'beta'].map(c => `<option value="${c}"${c === x.ch ? ' selected' : ''}>${c}</option>`).join('')}</select>
  <input type="url" data-k="url" class="grow" value="${esc(x.url)}" placeholder="https://github.com/..." aria-label="URL tải ${i + 1}">
  <input type="text" data-k="sha" value="${esc(x.sha)}" placeholder="SHA-256 (tùy chọn)" maxlength="64" aria-label="SHA-256 tải ${i + 1}">
  <button type="button" class="sm danger" data-rm aria-label="Xóa bản tải ${i + 1}">${icon('trash')}</button></div>`;

function bindRowBuilders(onEdit) {
  const flushCl = () => {
    $('#eChangelog').value = $$('#clRows [data-row]').map(r => {
      const v = $('[data-k=v]', r).value.trim(), d = $('[data-k=d]', r).value.trim(), n = $('[data-k=n]', r).value.trim();
      return (v || d || n) ? [v, d, n].join(' | ') : '';
    }).filter(Boolean).join('\n');
    onEdit();
  };
  const flushFaq = () => {
    $('#eFaq').value = $$('#faqRows [data-row]').map(r => {
      const q = $('[data-k=q]', r).value.replace(/\r?\n+/g, ' ').trim();
      const a = $('[data-k=a]', r).value.replace(/\r?\n\s*\r?\n+/g, '\n').trim();
      return (q && a) ? `${q}\n${a}` : q ? `${q}\n` : '';
    }).filter(Boolean).join('\n\n');
    onEdit();
  };
  const flushDl = () => {
    $('#eDownloads').value = $$('#dlRows [data-row]').map(r => {
      const os = $('[data-k=os]', r).value, arch = $('[data-k=arch]', r).value, ver = $('[data-k=ver]', r).value.trim();
      const ch = $('[data-k=ch]', r).value, url = $('[data-k=url]', r).value.trim(), sha = $('[data-k=sha]', r).value.trim();
      return (ver || url) ? [os, arch, ver, ch, url, sha].filter((x, i) => i < 5 || x).join(', ') : '';
    }).filter(Boolean).join('\n');
    onEdit();
  };
  const wire = (boxId, addId, makeHtml, emptyObj, flush) => {
    const box = $('#' + boxId);
    $('#' + addId).addEventListener('click', () => {
      if (!$('[data-row]', box)) box.innerHTML = '';
      box.insertAdjacentHTML('beforeend', makeHtml(emptyObj, $$('[data-row]', box).length));
      box.lastElementChild?.querySelector('input,select,textarea')?.focus();
    });
    box.addEventListener('input', flush);
    box.addEventListener('change', flush);
    box.addEventListener('click', e => {
      const rm = e.target.closest('[data-rm]');
      if (!rm) return;
      rm.closest('[data-row]').remove();
      flush();
    });
  };
  wire('clRows', 'addClRow', clRowHtml, { v: '', d: new Date().toISOString().slice(0, 10), n: '' }, flushCl);
  wire('faqRows', 'addFaqRow', faqRowHtml, { q: '', a: '' }, flushFaq);
  wire('dlRows', 'addDlRow', dlRowHtml, { os: 'windows', arch: 'x64', ver: '', ch: 'stable', url: '', sha: '' }, flushDl);
}

// ---- chuyển đổi trường nhiều dòng ----
export const faqText = list => (list || []).map(f => `${f.q || ''}\n${f.a || ''}`).join('\n\n');
export const parseFaq = t => t.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => { const [q, ...a] = b.split('\n'); return { q: q.trim(), a: a.join('\n').trim() }; });
export const linesOf = id => $('#' + id).value.split('\n').map(s => s.trim()).filter(Boolean);
export const val = id => $('#' + id).value.trim();
export const intOrNull = id => { const v = val(id); if (v === '') return null; const n = Number(v); if (!Number.isInteger(n)) throw new Error('Ô "' + $(`label[for="${id}"]`).textContent + '" cần số nguyên'); return n; };
function collectCs(pId, sId, rId) {
  const cs = {};
  if (val(pId)) cs.problem = val(pId);
  if (val(sId)) cs.solution = val(sId);
  if (val(rId)) cs.result = val(rId);
  return Object.keys(cs).length ? cs : null;
}
export function collect() {
  const changelog = linesOf('eChangelog').map(l => { const [version = '', date = '', ...notes] = l.split('|').map(s => s.trim()); return { version, date, notes: notes.join(' | ') }; });
  const prevDlByUrl = new Map((editing?.content?.downloads || []).filter(x => x?.url).map(x => [x.url, x]));
  const downloads = linesOf('eDownloads').map(l => {
    const [os, arch, version, channel, url, sha256] = l.split(',').map(s => s.trim());
    const prev = prevDlByUrl.get(url);
    const preserved = prev ? {
      ...(prev.size != null ? { size: prev.size } : {}),
      ...(prev.date ? { date: prev.date } : {}),
      ...(prev.label ? { label: prev.label } : {})
    } : {};
    return { ...preserved, os, arch, version, channel: channel || 'stable', url, ...(sha256 ? { sha256 } : {}) };
  });
  const en = {};
  for (const [k, id] of [['name', 'enName'], ['category', 'enCat'], ['summary', 'enSummary'], ['body', 'enBody'], ['videoCaption', 'enVideoCaption'], ['previewNote', 'enPreviewNote']]) if (val(id)) en[k] = val(id);
  for (const [k, id] of [['stack', 'enStack'], ['features', 'enFeatures'], ['gettingStarted', 'enGettingStarted'], ['requirements', 'enRequirements'], ['limits', 'enLimits'], ['media', 'enMedia'], ['changelog', 'enChangelog']]) {
    const l = linesOf(id); if (l.length) en[k] = l;
  }
  const enFaq = parseFaq($('#enFaq').value); if (enFaq.length) en.faq = enFaq;
  const enCs = collectCs('enCsProblem', 'enCsSolution', 'enCsResult'); if (enCs) en.caseStudy = enCs;
  return {
    name: val('eName'), category: val('eCat'), summary: val('eSummary'), body: $('#eBody').value.trim(), // trim 2 đầu, giữ "\n\n" giữa các đoạn
    platform: $('#ePlatform').value, status: $('#eStatus').value, tone: $('#eTone').value, featured: $('#eFeatured').checked,
    order: intOrNull('eOrder'), source: val('eSource'), demo: val('eDemo'), download: val('eDownload'), downloadLabel: val('eDownloadLabel'), cover: val('eCover'),
    video: val('eVideo'), videoId: '', poster: val('ePoster'), videoDuration: intOrNull('eVideoDuration'), videoCaption: val('eVideoCaption'),
    stack: linesOf('eStack'), features: linesOf('eFeatures'), gettingStarted: linesOf('eGettingStarted'), requirements: linesOf('eRequirements'), limits: linesOf('eLimits'),
    caseStudy: collectCs('eCsProblem', 'eCsSolution', 'eCsResult'),
    faq: parseFaq($('#eFaq').value), changelog, downloads,
    previewVersion: val('ePreviewVersion') || null, previewNote: val('ePreviewNote') || null,
    en: Object.keys(en).length ? en : null // null = bỏ bản dịch (undefined sẽ bị merge giữ bản cũ)
  };
}
export async function saveDraft() {
  if (!editing) return;
  const cur = editing;
  let content;
  try { content = collect(); } catch (e) { return flash(e.message, false); }
  try {
    const r = await req('PATCH', '/drafts/' + cur.id, { content }, { ifMatch: cur.rev });
    localStorage.removeItem(BACKUP + cur.id);
    flash('Đã lưu draft (revision ' + r.revision + ') — cần duyệt lại nếu đã công khai');
    await render();
  } catch (e) {
    backupEditor();
    flash(e.status === 409 ? 'Bản nháp đã được sửa ở nơi khác — KHÔNG ghi đè. Nội dung của bạn được giữ trên máy này: chọn lại bản nháp để xem bản mới và khôi phục phần của bạn.' : e.message, false);
  }
}
let approveWarnUntil = 0, approveWarnId = '';
export async function approveDraft() {
  if (!editing) return;
  // Cảnh báo nếu bản nháp đang có bản sao lưu cục bộ chưa bấm Lưu (2-nhấn an toàn, vẫn để server báo 409 nếu xung đột revision).
  let hasLocalBackup = false;
  try {
    const raw = localStorage.getItem(BACKUP + editing.id);
    if (raw) {
      const b = JSON.parse(raw);
      if (b?.v && b.rev === editing.rev) hasLocalBackup = true;
    }
  } catch {}
  const now = Date.now();
  if (hasLocalBackup && !(approveWarnId === editing.id && now < approveWarnUntil)) {
    approveWarnId = editing.id;
    approveWarnUntil = now + 8000;
    flash('Còn thay đổi cục bộ chưa bấm "Lưu draft" — hãy bấm Lưu trước, hoặc bấm "Duyệt" lại trong 8 giây nếu muốn duyệt bản cũ trên máy chủ.', false);
    return;
  }
  approveWarnId = ''; approveWarnUntil = 0;
  try {
    // duyệt đúng bản đang xem; nơi khác vừa sửa => 409, không duyệt nhầm nội dung chưa xem
    const r = await req('POST', `/drafts/${editing.id}/approve`, {}, { ifMatch: editing.rev });
    const bad = (r.links || []).filter(l => l.state !== 'ok');
    flash('Revision ' + r.revisionId + ' đã duyệt.' + (bad.length ? ` ${bad.length} link lỗi/thu hồi bị ẩn ở trang public.` : '')
      + (r.linkChecker && !r.linkChecker.verified ? ' (Kiểm link: giả lập/chưa xác minh)' : ''), !bad.length);
    render();
  } catch (e) { flash(e.status === 409 ? 'Bản nháp đã đổi ở nơi khác — chọn lại bản nháp, xem bản mới rồi mới duyệt.' : e.message, false); }
}
export function deleteState() {
  const b = $('#deleteDraft'), why = $('#deleteWhy');
  if (!b) return;
  const n = editing.summary.campaigns || 0;
  const reason = editing.published ? 'Không xóa được: bản nháp đang công khai — bấm "Rút" ở mục Revision (tab Xuất bản) trước.'
    : n ? `Không xóa được: còn ${n} chiến dịch — xóa chiến dịch ở tab Xuất bản trước.` : '';
  b.disabled = !!reason;
  why.textContent = reason || 'Xóa hẳn bản nháp, ảnh và lịch sử revision — không hoàn tác được.';
}
export async function deleteDraft() {
  if (!editing) return;
  const { id, slug } = editing;
  const a = await ask({ title: 'Xóa bản nháp «' + slug + '»?', ok: 'Xóa vĩnh viễn', danger: true, text: 'Xóa bản nháp, thư viện ảnh và lịch sử revision. Không hoàn tác được.',
    fields: [{ name: 'confirm', label: `Gõ "${slug}" để xác nhận`, required: true, validate: v => v === slug ? '' : 'Chưa khớp slug' }] });
  if (!a) return;
  try {
    await req('DELETE', '/drafts/' + id, null, { ifMatch: editing.rev });
    localStorage.removeItem(BACKUP + id);
    flash('Đã xóa bản nháp ' + slug); view.d = ''; editing = null; writeHash(true); render();
  } catch (e) { flash(e.status === 409 && /phiên bản/i.test(e.message) ? 'Bản nháp đã đổi ở nơi khác — chọn lại rồi thử xóa.' : e.message, false); }
}
// ---- sao lưu cục bộ khi đang sửa (Q09): mọi trường có data-f ----
export const editorFields = () => $$('#editor [data-f]');
export function backupEditor() {
  if (!editing) return;
  const v = {}; for (const x of editorFields()) v[x.id] = x.type === 'checkbox' ? x.checked : x.value;
  try { localStorage.setItem(BACKUP + editing.id, JSON.stringify({ at: new Date().toISOString(), rev: editing.rev, v })); } catch {}
}
export function offerRestore(d) {
  $('#restoreBar')?.remove();
  let b; try { b = JSON.parse(localStorage.getItem(BACKUP + d.id) || 'null'); } catch { b = null; }
  if (!b?.v) return;
  const same = editorFields().every(x => !(x.id in b.v) || String(x.type === 'checkbox' ? x.checked : x.value) === String(b.v[x.id]));
  if (same) { localStorage.removeItem(BACKUP + d.id); return; }
  const bar = document.createElement('div');
  bar.id = 'restoreBar'; bar.className = 'card warn'; bar.setAttribute('role', 'alert');
  bar.innerHTML = `<p>${icon('alert')} Có nội dung chưa lưu trên máy này (${esc(new Date(b.at).toLocaleString('vi-VN'))}, dựa trên revision ${esc(b.rev)}${b.rev !== d.revision ? ' — máy chủ đã có revision ' + esc(d.revision) + ', kiểm tra trước khi lưu' : ''}).</p>
    <div class="row"><button type="button" id="doRestore" class="primary">Khôi phục vào ô sửa</button><button type="button" id="dropRestore">Bỏ bản sao lưu</button></div>`;
  $('#editor .subtabs').before(bar);
  $('#doRestore').addEventListener('click', () => {
    for (const x of editorFields()) if (x.id in b.v) { if (x.type === 'checkbox') x.checked = b.v[x.id]; else { x.value = b.v[x.id]; updateCounter(x); } }
    bar.remove(); syncBuilders(); updateLivePreview(); flash('Đã khôi phục — kiểm tra rồi bấm Lưu');
  });
  $('#dropRestore').addEventListener('click', () => { localStorage.removeItem(BACKUP + d.id); bar.remove(); });
}
export function renderRevisions(revs) {
  $('#revList').innerHTML = revs.length ? `<ul class="plain">${revs.map(r => `<li><span class="badge ${r.state === 'published' ? 'ok' : ''}">${esc(r.state)}</span>
    <span class="sha">${esc(String(r.content_hash || '').slice(0, 12))}</span><span class="note">duyệt ${when(r.approved_at)}</span>
    ${r.state === 'published' ? `<button type="button" class="sm" data-export="${esc(r.id)}">Xuất tĩnh</button><button type="button" class="sm danger" data-withdraw="${esc(r.id)}">Rút</button>`
      : `<button type="button" class="sm" data-restore="${esc(r.id)}">Khôi phục bản này</button>`}</li>`).join('')}</ul>`
    : emptyHtml('Chưa có revision', 'Bấm "Duyệt & tạo revision" để công khai bản này.');
  $('#revList').onclick = e => act(async () => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.restore) { const r = await req('POST', `/revisions/${b.dataset.restore}/restore`, {}); flash('Đã khôi phục — revision mới ' + r.revisionId + ' đang công khai'); render(); }
    if (b.dataset.export) { const r = await req('POST', `/revisions/${b.dataset.export}/export`, {}); flash('Đã xuất: ' + r.dir + ' (tĩnh, chỉ dữ liệu công khai)'); }
    if (b.dataset.withdraw) {
      if (!await confirmAsk('Rút bản đang công khai?', 'Trang sản phẩm thành 404/410; giữ lịch sử để khôi phục sau (Q20).', 'Rút')) return;
      await req('POST', `/revisions/${b.dataset.withdraw}/withdraw`, {}); flash('Đã rút revision — giữ lịch sử để khôi phục'); render();
    }
  });
}
export function svgDataUrl(svg) {
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'data:image/svg+xml;base64,' + btoa(bin);
}
export function renderShare(s) {
  const qr = svgDataUrl(s.qrSvg);
  $('#sharePanel').innerHTML = `
    ${s.localOnly ? '<p class="badge bad">URL đang là địa chỉ máy cục bộ — đặt PUBLIC_BASE_URL trước khi in QR.</p>' : ''}
    <p>Đích: <code>${esc(s.target)}</code> <button type="button" class="sm" data-copy="${esc(s.target)}">Sao chép</button></p>
    <div class="qr"><figure><img src="${qr}" alt="Mã QR tới ${esc(s.target)}" width="200" height="200">
        <figcaption><a href="${qr}" download="qr.svg">Tải QR (SVG)</a></figcaption></figure>
      <div class="caps">${s.captions.map((c, i) => `<div class="field"><label for="cap${i}">${esc(c.label)} · ${c.length} ký tự</label>
        <textarea id="cap${i}" rows="${c.kind === 'short' ? 3 : 7}" readonly>${esc(c.text)}</textarea>
        <button type="button" class="sm" data-copy="${esc(c.text)}">Sao chép</button></div>`).join('')}</div></div><p class="note">${esc(s.note)}</p>`;
  $$('#sharePanel [data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); flash('Đã sao chép'); }
    catch { flash('Trình duyệt chặn sao chép — chọn và copy thủ công', false); }
  }));
}
export async function renderCampaigns() {
  const id = editing.id, box = $('#campaignList');
  let list;
  try { list = await req('GET', `/drafts/${id}/campaigns`); } catch (e) { box.innerHTML = failHtml(e.message); $('[data-retry]', box).onclick = renderCampaigns; return; }
  if (!editing || editing.id !== id) return;
  editing.summary.campaigns = list.length; deleteState();
  box.innerHTML = list.length ? `<h4>Chiến dịch đã lưu</h4><ul class="plain">${list.map(c => `<li><span class="pill">${esc(c.source)} / ${esc(c.medium)} / ${esc(c.campaign)}</span>
    ${c.url ? `<code>${esc(c.url)}</code>` : ''}${c.live ? '' : ' <span class="note">(chưa công khai)</span>'}
    <button type="button" class="sm danger" data-delcmp="${esc(c.id)}">Xóa</button></li>`).join('')}</ul>` : '';
  box.onclick = e => { const b = e.target.closest('[data-delcmp]'); if (b) act(async () => { await req('DELETE', '/campaigns/' + b.dataset.delcmp); renderCampaigns(); }); };
}
export function renderMedia() {
  const box = $('#mediaPanel'), media = editing.media;
  box.innerHTML = media.length ? `<ul class="thumbs">${media.map(m => `<li>${m.kind === 'image'
    ? `<img src="${esc(m.url)}" alt="${esc(m.description || '')}" loading="lazy" decoding="async" width="320" height="180">` : `<span class="pill">${esc(m.kind)}</span>`}
    <div class="cap"><span>${esc(m.description || '(không mô tả)')}</span><button type="button" class="sm danger" data-delmedia="${esc(m.id)}" aria-label="Xóa ảnh ${esc(m.description || m.url)}">${icon('trash')} Xóa</button></div></li>`).join('')}</ul>`
    : emptyHtml('Chưa có ảnh', 'Ưu tiên ảnh màn hình thật, có mô tả.');
  $$('img', box).forEach(img => img.addEventListener('error', () => { img.alt = 'Không tải được ảnh: ' + img.alt; img.classList.add('img-fail'); }, { once: true }));
  box.onclick = e => {
    const b = e.target.closest('[data-delmedia]');
    if (b) act(async () => { await req('DELETE', '/media/' + b.dataset.delmedia); editing.media = editing.media.filter(m => m.id !== b.dataset.delmedia); renderMedia(); flash('Đã xóa ảnh khỏi thư viện'); });
  };
}
export async function renderLinks() {
  const id = editing.id, box = $('#linkPanel');
  let data;
  try { data = await req('GET', `/drafts/${id}/links`); } catch (e) { box.innerHTML = failHtml(e.message); $('[data-retry]', box).onclick = renderLinks; return; }
  if (!editing || editing.id !== id || !box.isConnected) return;
  const label = { ok: 'ok', broken: 'hỏng', revoked: 'đã thu hồi', unchecked: 'chờ kiểm' };
  box.innerHTML = `<p class="note">Bộ kiểm: ${esc(data.checker.name)}${data.checker.verified ? '' : ' · chưa xác minh trên mạng thật'}</p>
    ${data.links.length ? `<ul class="plain">${data.links.map(l => `<li><span class="pill">${esc(l.kind)}</span>
      <span class="badge ${l.state === 'ok' ? 'ok' : l.state === 'unchecked' ? '' : 'bad'}">${esc(label[l.state] || l.state)}</span> <span class="mono">${esc(l.url)}</span>
      <span class="note">${esc(l.note || '')} · ${when(l.checked_at)}</span>
      ${l.state === 'revoked' ? `<button type="button" class="sm" data-unrevoke="${esc(l.url)}">Bật lại</button>` : `<button type="button" class="sm danger" data-revoke="${esc(l.url)}">Gỡ link này</button>`}</li>`).join('')}</ul>`
      : emptyHtml('Chưa có link', 'Duyệt hoặc bấm Kiểm tra link.')}
    <button type="button" id="checkLinks">Kiểm tra link ngay</button>`;
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    b.disabled = true;
    act(async () => {
      try {
        if (b.dataset.revoke) await req('POST', `/drafts/${id}/links/revoke`, { url: b.dataset.revoke });
        else if (b.dataset.unrevoke) await req('POST', `/drafts/${id}/links/restore`, { url: b.dataset.unrevoke });
        else if (b.id === 'checkLinks') await req('POST', `/drafts/${id}/check-links`, {});
        await renderLinks();
      } finally { if (b.isConnected) b.disabled = false; }
    });
  };
}
