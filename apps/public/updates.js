export function initUpdates({ alternate, syncMaxScroll }) {
  // ---- Trang /changelog/: lọc dòng thời gian theo nền tảng và sản phẩm ----
  var clTools = document.querySelector('.cl-tools');
  if (clTools) {
    clTools.hidden = false;
    var clPf = '', clSel = document.getElementById('cl-prod');
    var versions = document.getElementById('cl-versions'), result = document.querySelector('.cl-result');
    var clBtns = Array.prototype.slice.call(clTools.querySelectorAll('.st-pill[data-pf]'));
    var clItems = Array.prototype.slice.call(document.querySelectorAll('.cl-item'));
    var clGroups = Array.prototype.slice.call(document.querySelectorAll('.cl-group'));
    const filters = new URL(location.href);
    const selected = filters.searchParams.get('project');
    if (clSel && selected && Array.from(clSel.options).some(o => o.value === selected)) clSel.value = selected;
    if (versions) versions.checked = filters.searchParams.get('versions') === '1';
    if (clBtns.some(b => b.dataset.pf === filters.searchParams.get('pf'))) clPf = filters.searchParams.get('pf');
    var applyCl = function () {
      var prod = clSel ? clSel.value : '';
      clBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pf === clPf)));
      const url = new URL(location.href);
      const fields = { project:prod, pf:clPf, versions:versions?.checked ? '1' : '' };
      for (const [key, value] of Object.entries(fields)) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      if (alternate) alternate.search = url.search;
      var total = 0;
      clItems.forEach(function (li) {
        var ok = (!clPf || li.getAttribute('data-pf') === clPf) && (!prod || li.getAttribute('data-slug') === prod);
        li.hidden = !ok || (versions && versions.checked && !li.hasAttribute('data-versioned'));
        if (!li.hidden) total++;
      });
      clGroups.forEach(function (g) {
        g.hidden = !g.querySelector('.cl-item:not([hidden])');
        var jump = document.querySelector('.month-nav a[href="#' + g.id + '"]');
        if (jump) jump.hidden = g.hidden;
        if (!g.hidden && (prod || clPf || (versions && versions.checked))) g.open = true;
      });
      result.hidden = total === clItems.length;
      result.textContent = total ? total + ' / ' + clItems.length : result.dataset.empty;
      syncMaxScroll();
    };
    clBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        clPf = b.getAttribute('data-pf') || '';
        applyCl();
      });
    });
    if (clSel) clSel.addEventListener('change', applyCl);
    if (versions) versions.addEventListener('change', applyCl);
    applyCl();
  }
}

// Các đề xuất chỉ rời trình duyệt khi người đọc chủ động gửi email.
export function enableFeedback({ feedback, one, all, w, read, change, metric }) {
  const select = one('#project-vote', feedback);
  const mail = one('[data-feedback]', feedback);
  const status = one('[role="status"]', feedback);
  const comment = one('textarea', feedback);
  const sync = () => {
    const { vote, nominee } = read();
    all('input[name=idea]', feedback).forEach(el => { el.checked = el.value === vote; });
    if (select) select.value = nominee || '';
    status.textContent = '';
    if (mail) mail.href = mail.dataset.feedback;
  };
  function openVote() { if (location.hash === '#vote') feedback.open = true; }
  openVote();
  window.addEventListener('hashchange', openVote);
  const message = () => {
    const choice = one('input:checked + span', feedback);
    const project = select?.value && select.selectedOptions[0].textContent;
    return [project && w('Dự án mình muốn ưu tiên · ', 'My project pick · ') + project,
      choice && 'DevOrbit Labs · ' + choice.textContent, comment.value.trim()].filter(Boolean).join('\n\n');
  };
  one('.feedback-input', feedback).hidden = false;
  sync();
  comment.oninput = () => { status.textContent = ''; };
  const confirm = () => {
    const saved = change(one('input:checked', feedback)?.value || '', select?.value || '');
    status.textContent = (saved ? w('Đã lưu lựa chọn trên máy. ', 'Saved on this device. ') : w('Lựa chọn chỉ có trong phiên này. ', 'This choice is temporary. ')) +
      (mail ? w('Nhấn Gửi trong ứng dụng email để Lâm nhận được.', 'Press Send in your email app to share it.') : w('Sao chép để chia sẻ.', 'Copy to share.'));
  };
  all('input,select', feedback).forEach(el => { el.onchange = confirm; });
  const reset = one('[data-reset-vote]', feedback);
  reset.onclick = () => { change('', ''); sync(); };
  if (mail) mail.onclick = () => {
    mail.href = mail.dataset.feedback + '?subject=DevOrbit&body=' + encodeURIComponent(message());
    metric('feedback-draft');
  };
  const copy = one('[data-copy-vote]', feedback);
  copy.hidden = false;
  copy.onclick = async () => {
    const text = message();
    if (!text) { status.textContent = w('Chọn dự án, ý tưởng hoặc viết góp ý.', 'Pick a project, idea or enter feedback.'); return; }
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = w('Đã sao chép.', 'Copied.');
    } catch { status.textContent = text; }
  };
  return sync;
}
