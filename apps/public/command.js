// Dùng chung chỉ mục trong HTML với bộ lọc. Chỉ tạo hộp tìm khi người đọc cần.
export function createSearch({ searchBtn, searchItems, norm, rank, suggest }) {
  var dlg = null, pcIn = null, pcList = null, pcEmpty = null, resultStatus = null, activeIdx = 0, visibleItems = [], returnFocus = null;
  var buildModal = function () {
    if (dlg) return;
    dlg = document.createElement('dialog');
    dlg.className = 'pub-cmd';
    dlg.setAttribute('aria-label', searchBtn.getAttribute('aria-label') || 'Tìm nhanh');
    var head = document.createElement('div'); head.className = 'pc-head';
    head.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>');
    pcIn = document.createElement('input');
    pcIn.type = 'text'; pcIn.className = 'pc-in'; pcIn.autocomplete = 'off'; pcIn.spellcheck = false;
    pcIn.placeholder = searchBtn.getAttribute('data-ph') || '';
    pcIn.setAttribute('aria-label', searchBtn.getAttribute('aria-label') || 'Tìm nhanh');
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button'; closeBtn.className = 'pc-close';
    closeBtn.setAttribute('aria-label', searchBtn.getAttribute('data-close') || 'Đóng');
    closeBtn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>');
    closeBtn.addEventListener('click', function () { dlg.close(); });
    head.appendChild(pcIn); head.appendChild(closeBtn);
    pcList = document.createElement('ul'); pcList.className = 'pc-list'; pcList.id = 'pc-results';
    pcIn.setAttribute('aria-controls', pcList.id);
    resultStatus = document.createElement('span');
    resultStatus.className = 'sr-only'; resultStatus.setAttribute('role', 'status');
    head.appendChild(resultStatus);
    pcEmpty = document.createElement('p'); pcEmpty.className = 'pc-empty'; pcEmpty.hidden = true;
    pcEmpty.textContent = searchBtn.getAttribute('data-empty') || '';
    var foot = document.createElement('div'); foot.className = 'pc-foot';
    foot.textContent = searchBtn.getAttribute('data-hint') || '';
    dlg.appendChild(head); dlg.appendChild(pcList); dlg.appendChild(pcEmpty); dlg.appendChild(foot);
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { if (returnFocus && returnFocus.focus) returnFocus.focus(); returnFocus = null; });
    pcIn.addEventListener('input', function () { activeIdx = 0; renderMatches(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); dlg.close(); return; }
      // Tab tới nút đóng hoặc liên kết thì Enter phải kích hoạt đúng phần tử đó.
      if (e.target !== pcIn || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || !visibleItems.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = (activeIdx + 1) % visibleItems.length; markActive(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = (activeIdx - 1 + visibleItems.length) % visibleItems.length; markActive(); }
      else if (e.key === 'Enter') { e.preventDefault(); var cur = visibleItems[activeIdx]; if (cur) location.href = cur.u; }
    });
  };
  var markActive = function () {
    if (document.activeElement === pcIn) announceResult();
    Array.prototype.forEach.call(pcList.children, function (li, idx) {
      li.classList.toggle('is-on', idx === activeIdx);
      if (idx === activeIdx && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    });
  };
  var announceResult = function () {
    var current = visibleItems[activeIdx];
    resultStatus.textContent = current ? (activeIdx + 1) + ' / ' + visibleItems.length + ' · ' + current.n : searchBtn.dataset.empty;
  };
  var renderMatches = function () {
    var q = norm(pcIn.value.trim());
    visibleItems = q ? searchItems
      .map(item => ({ item, score: rank(item.n, item.k, q) }))
      .filter(hit => Number.isFinite(hit.score))
      .sort((a, b) => a.score - b.score)
      .map(hit => hit.item) : searchItems;
    pcList.textContent = '';
    pcEmpty.hidden = visibleItems.length > 0;
    if (!pcEmpty.hidden && !pcEmpty.childElementCount) {
      suggest(pcEmpty, searchItems, label => {
        pcIn.value = label; activeIdx = 0; renderMatches(); pcIn.focus();
      });
    }
    dlg.querySelector('.pc-foot').hidden = !pcEmpty.hidden;
    announceResult();
    visibleItems.forEach(function (it, idx) {
      var li = document.createElement('li'); li.className = 'pc-item tone-' + (it.t || 'blue') + (idx === activeIdx ? ' is-on' : '');
      var a = document.createElement('a'); a.href = it.u;
      var top = document.createElement('span'); top.className = 'pc-top';
      var dot = document.createElement('i'); dot.className = 'pc-dot'; dot.setAttribute('aria-hidden', 'true');
      var nm = document.createElement('span'); nm.className = 'pc-name'; nm.textContent = it.n;
      var pf = document.createElement('span'); pf.className = 'badge'; pf.textContent = it.pf;
      top.appendChild(dot); top.appendChild(nm); top.appendChild(pf);
      var sm = document.createElement('p'); sm.className = 'pc-sum'; sm.textContent = it.s;
      a.appendChild(top); a.appendChild(sm); li.appendChild(a);
      a.addEventListener('focus', function () { activeIdx = idx; markActive(); });
      li.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'mouse' && activeIdx !== idx && document.activeElement === pcIn) {
          activeIdx = idx; markActive();
        }
      });
      pcList.appendChild(li);
    });
    // Mỗi truy vấn chọn lại mục đầu, kể cả khi vừa mở lại hộp tìm.
    pcList.scrollTop = 0;
  };
  return function () {
    buildModal();
    if (dlg.open) return;
    returnFocus = document.activeElement;
    pcIn.value = ''; activeIdx = 0;
    dlg.showModal(); renderMatches(); pcIn.focus();
  };
}
