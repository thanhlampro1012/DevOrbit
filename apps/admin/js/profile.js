// DevOrbit · Admin · tab Hồ sơ & Trang cá nhân (chỉnh site-profile.json VI + EN với xem trước trực tiếp)
import { $, $$, icon, esc, req, flash, fld, bindCounters } from './core.js';

let pvLang = 'vi';

const contactRowHtml = (c, i) => `<div class="row-item contact-row" data-crow>
  <input type="text" data-k="label" value="${esc(c.label || '')}" placeholder="vd. GitHub" maxlength="20" aria-label="Nhãn liên hệ ${i + 1}">
  <input type="text" data-k="url" class="grow" value="${esc(c.url || '')}" placeholder="https://... hoặc mailto:..." maxlength="200" aria-label="URL liên hệ ${i + 1}">
  <button type="button" class="sm danger" data-rm-c aria-label="Xóa liên hệ ${i + 1}">${icon('trash')}</button></div>`;

const usesItemHtml = (it, gi, ii) => `<div class="row-item uses-ed-item" data-uitem>
  <input type="text" data-k="name" value="${esc(it.name || '')}" placeholder="Tên công cụ / công nghệ" maxlength="60" aria-label="Tên mục ${ii + 1} nhóm ${gi + 1}">
  <input type="text" data-k="note" class="grow" value="${esc(it.note || '')}" placeholder="Ghi chú ngắn (tùy chọn)" maxlength="160" aria-label="Ghi chú mục ${ii + 1} nhóm ${gi + 1}">
  <button type="button" class="sm danger" data-rm-ui aria-label="Xóa mục ${ii + 1} nhóm ${gi + 1}">${icon('trash')}</button></div>`;

const usesGroupHtml = (g, gi) => `<div class="uses-ed-group" data-ugroup>
  <div class="row">
    <input type="text" data-k="group" class="grow" value="${esc(g.group || '')}" placeholder="Tên nhóm (vd. Web & Frontend)" maxlength="40" aria-label="Tên nhóm công cụ ${gi + 1}">
    <button type="button" class="sm" data-add-ui>${icon('plus')} Thêm mục</button>
    <button type="button" class="sm danger" data-rm-ug aria-label="Xóa nhóm ${gi + 1}">${icon('trash')}</button>
  </div>
  <div class="row-list" data-uitems>${(g.items || []).map((it, ii) => usesItemHtml(it, gi, ii)).join('')}</div></div>`;

export async function renderProfile(el) {
  const data = await req('GET', '/profile');
  const p = data.profile || {};
  const en = p.en || {};

  el.innerHTML = `
    <div class="page-head"><h1>Hồ sơ &amp; Trang cá nhân</h1>
      <span class="note">${data.writable ? 'Tệp: ' + esc(data.file || 'site-profile.json') : 'Chế độ thử nghiệm (chỉ lưu trong bộ nhớ)'}</span>
      <span class="spacer"></span>
      <button type="button" id="btnSaveProfile" class="primary">${icon('check')} Lưu hồ sơ</button></div>
    <div class="profile-layout">
      <section class="card" id="pfForm" aria-labelledby="pfViH">
        <h2 id="pfViH">Nội dung tiếng Việt</h2>
        <div class="fields">
          ${fld('pfTagline', 'Câu giới thiệu ngắn (Hero)', { value: p.tagline || '', max: 160 })}
          ${fld('pfAbout', 'Về mình (tối đa 3 đoạn, cách nhau bởi dòng trống)', { type: 'textarea', rows: 4, value: (p.about || []).join('\n\n'), max: 1200, hint: 'Mỗi đoạn dạng "Nhãn: nội dung" sẽ hiển thị thành thẻ thông tin gọn.' })}
          ${fld('pfGc', 'Mã GoatCounter (đếm lượt xem ẩn danh — tùy chọn)', { value: p.goatcounter || '', max: 50, placeholder: 'vd. thanhlam (để trống để tắt)' })}
        </div>

        <div class="row sec-bar"><h3>Kênh liên hệ (≤ 5)</h3>
          <button type="button" class="sm" id="addContactBtn">${icon('plus')} Thêm liên hệ</button></div>
        <div id="pfContacts" class="row-list">${(p.contacts || []).map((c, i) => contactRowHtml(c, i)).join('') || '<p class="note">Chưa có liên hệ nào.</p>'}</div>

        <div class="row sec-bar"><h3>Công cụ &amp; thiết lập (/uses/ — ≤ 6 nhóm)</h3>
          <button type="button" class="sm" id="addUsesGrpBtn">${icon('plus')} Thêm nhóm</button></div>
        <div id="pfUses" class="row-list">${(p.uses || []).map((g, gi) => usesGroupHtml(g, gi)).join('') || '<p class="note">Chưa có nhóm công cụ nào.</p>'}</div>

        <details class="raw-fold pf-en-fold">
          <summary>Bản tiếng Anh (/en/ và /en/uses/)</summary>
          <div class="fields">
            ${fld('pfEnTagline', 'Tagline (EN)', { value: en.tagline || '', max: 160 })}
            ${fld('pfEnAbout', 'About (EN — blank line between paragraphs)', { type: 'textarea', rows: 4, value: (en.about || []).join('\n\n'), max: 1200 })}
          </div>
          <div class="row sec-bar"><h3>Tools &amp; setup (EN — ≤ 6 groups)</h3>
            <button type="button" class="sm" id="addEnUsesGrpBtn">${icon('plus')} Add group</button></div>
          <div id="pfEnUses" class="row-list">${(en.uses || []).map((g, gi) => usesGroupHtml(g, gi)).join('') || '<p class="note">Chưa có bản dịch Uses (sẽ dùng danh sách công nghệ tự động).</p>'}</div>
        </details>
      </section>

      <aside class="card studio-preview" id="pfPreview" aria-label="Xem trước hồ sơ trực tiếp"></aside>
    </div>`;

  bindCounters($('#pfForm', el));

  const readUses = boxId => $$('#' + boxId + ' [data-ugroup]', el).map(g => {
    const group = $('[data-k=group]', g).value.trim();
    const items = $$('[data-uitem]', g).map(it => {
      const name = $('[data-k=name]', it).value.trim(), note = $('[data-k=note]', it).value.trim();
      return name ? { name, ...(note ? { note } : {}) } : null;
    }).filter(Boolean);
    return group && items.length ? { group, items } : null;
  }).filter(Boolean);

  const collectProfile = () => {
    const contacts = $$('#pfContacts [data-crow]', el).map(r => {
      const label = $('[data-k=label]', r).value.trim(), url = $('[data-k=url]', r).value.trim();
      return (label || url) ? { label, url } : null;
    }).filter(Boolean);
    const uses = readUses('pfUses');
    const enUses = readUses('pfEnUses');
    const enTag = $('#pfEnTagline', el).value.trim(), enAb = $('#pfEnAbout', el).value.trim();
    const out = {
      tagline: $('#pfTagline', el).value.trim(),
      about: $('#pfAbout', el).value.trim(),
      contacts,
      goatcounter: $('#pfGc', el).value.trim()
    };
    if (uses.length) out.uses = uses;
    if (enTag || enAb || enUses.length) {
      out.en = { tagline: enTag, about: enAb, ...(enUses.length ? { uses: enUses } : {}) };
    }
    return out;
  };

  const paintPreview = () => {
    const cur = collectProfile();
    const isEn = pvLang === 'en';
    const tag = (isEn && cur.en?.tagline) || cur.tagline || '(Chưa nhập câu giới thiệu)';
    const abText = (isEn && cur.en?.about) || cur.about || '';
    const paras = abText.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    const uList = (isEn && cur.en?.uses?.length ? cur.en.uses : cur.uses) || [];
    const pv = $('#pfPreview', el);
    pv.innerHTML = `<div class="pv-bar">
        <span class="badge info">XEM TRƯỚC HERO &amp; /USES/</span>
        <div class="row" role="group" aria-label="Ngôn ngữ xem trước hồ sơ">
          <button type="button" class="sm" data-pflang="vi" aria-pressed="${pvLang === 'vi'}">VI</button>
          <button type="button" class="sm" data-pflang="en" aria-pressed="${pvLang === 'en'}">EN</button>
        </div>
      </div>
      <div class="pv-stage">
        <p class="note">${isEn ? 'HERO TAGLINE' : 'CÂU GIỚI THIỆU HERO'}</p>
        <p class="pv-lead">${esc(tag)}</p>
        ${cur.contacts.length ? `<div class="pv-actions">${cur.contacts.map(c => `<span class="pv-btn">${esc(c.label || '?')}</span>`).join('')}</div>` : ''}
        ${paras.length ? `<div class="pv-sec"><h4>${isEn ? 'About me' : 'Về mình'}</h4>${paras.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : ''}
        ${uList.length ? `<div class="pv-sec"><h4>${isEn ? 'Tools & setup (/uses/)' : 'Công cụ & thiết lập (/uses/)'}</h4>
          ${uList.map(g => `<div class="pv-uses-g"><b>${esc(g.group)}</b><ul class="pv-feats">${g.items.map(it =>
            `<li><b>${esc(it.name)}</b>${it.note ? ' — ' + esc(it.note) : ''}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}
      </div>`;
  };
  paintPreview();

  const wireUsesBox = (boxId, addBtnId) => {
    const box = $('#' + boxId, el);
    $('#' + addBtnId, el).addEventListener('click', () => {
      const count = $$('[data-ugroup]', box).length;
      if (count >= 6) return flash('Tối đa 6 nhóm công cụ', false);
      if (!count) box.innerHTML = '';
      box.insertAdjacentHTML('beforeend', usesGroupHtml({ group: '', items: [{ name: '', note: '' }] }, count));
      box.lastElementChild?.querySelector('input')?.focus();
      paintPreview();
    });
    box.addEventListener('click', e => {
      const addUi = e.target.closest('[data-add-ui]');
      if (addUi) {
        const g = addUi.closest('[data-ugroup]');
        const list = $('[data-uitems]', g);
        const cnt = $$('[data-uitem]', list).length;
        if (cnt >= 10) return flash('Mỗi nhóm tối đa 10 mục', false);
        const grpIdx = Math.max(0, $$('[data-ugroup]', box).indexOf(g));
        list.insertAdjacentHTML('beforeend', usesItemHtml({ name: '', note: '' }, grpIdx, cnt));
        list.lastElementChild?.querySelector('input')?.focus();
        return;
      }
      const rmUi = e.target.closest('[data-rm-ui]');
      if (rmUi) { rmUi.closest('[data-uitem]').remove(); paintPreview(); return; }
      const rmUg = e.target.closest('[data-rm-ug]');
      if (rmUg) { rmUg.closest('[data-ugroup]').remove(); paintPreview(); }
    });
  };
  wireUsesBox('pfUses', 'addUsesGrpBtn');
  wireUsesBox('pfEnUses', 'addEnUsesGrpBtn');

  $('#addContactBtn', el).addEventListener('click', () => {
    const box = $('#pfContacts', el);
    const cnt = $$('[data-crow]', box).length;
    if (cnt >= 5) return flash('Tối đa 5 kênh liên hệ', false);
    if (!cnt) box.innerHTML = '';
    box.insertAdjacentHTML('beforeend', contactRowHtml({ label: '', url: '' }, cnt));
    box.lastElementChild?.querySelector('input')?.focus();
  });
  $('#pfContacts', el).addEventListener('click', e => {
    const rm = e.target.closest('[data-rm-c]');
    if (rm) { rm.closest('[data-crow]').remove(); paintPreview(); }
  });
  $('#pfForm', el).addEventListener('input', paintPreview);
  $('#pfPreview', el).addEventListener('click', e => {
    const b = e.target.closest('[data-pflang]');
    if (b) { pvLang = b.dataset.pflang; paintPreview(); }
  });
  $('#btnSaveProfile', el).addEventListener('click', async () => {
    const btn = $('#btnSaveProfile', el);
    btn.disabled = true;
    try {
      const r = await req('PATCH', '/profile', collectProfile());
      flash(r.note || 'Đã lưu hồ sơ');
    } catch (e) { flash(e.message, false); } finally { btn.disabled = false; }
  });
}
