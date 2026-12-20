// Chỉ tải trên các trang danh mục. Tìm nhanh toàn site vẫn do public.js xử lý.
export function initCatalog({ root, still, norm, rank, syncMaxScroll, searchItems }) {
  // Chuyển cảnh bị trình duyệt bỏ qua => cả 3 promise reject; đánh dấu đã xử lý để không thành lỗi console.
  // pagereveal/pageswap (chuyển giữa 2 trang) nằm ở theme.js: có mặt trước lần vẽ đầu mà public.js không phải chặn vẽ.
  function quiet(vt) { [vt.ready, vt.updateCallbackDone, vt.finished].forEach(function (p) { if (p) p.catch(function () {}); }); }
  // ---- Tìm sản phẩm ngay trên trang + lọc trạng thái + sắp xếp (cả bản tĩnh GitHub Pages) ----
  // Lọc theo data-k (máy chủ đã bỏ dấu sẵn) => "tom tat" khớp "tóm tắt". URL giữ ?q= để gửi link/tải lại vẫn đúng.
  var form = document.querySelector('form.search[data-live]');
  if (form) {
    var input = form.querySelector('input[name="q"]');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.grid > .card[data-k]'));
    var gridEl = cards[0] && cards[0].parentElement;
    var count = document.querySelector('.count[data-total]'), empty = document.querySelector('.empty');
    var pinnedNote = document.querySelector('.pinned-note');
    var initialCount = count && count.textContent;
    var filterLinks = document.querySelectorAll('.filters a');
    var current = document.querySelector('.filters a[aria-current]');
    var platform = current && current.dataset.pfKey;
    var otherProducts = platform ? searchItems.filter(function (p) { return p.platform && p.platform !== platform; }) : [];
    var tools = document.querySelector('.catalog-tools');
    var filterBtn = form.querySelector('.filter-toggle');
    var filterBadge = filterBtn && filterBtn.querySelector('.ft-badge');
    var activeChipsEl = document.querySelector('.active-chips');
    var stBtns = tools ? Array.prototype.slice.call(tools.querySelectorAll('.st-pill[data-st]')) : [];
    var sortSel = document.getElementById('cat-sort');
    var needSel = document.getElementById('cat-need');
    var activeStatus = '';
    var mobileDrawerMq = window.matchMedia && matchMedia('(max-width: 759px)');
    var drawerOpen = false;
    var cardMeta = new Map(cards.map(card => {
      var link = card.querySelector('h3 > a');
      return [card, link ? link.dataset : {}];
    }));
    var syncDrawer = function () {
      if (!tools || !filterBtn) return;
      var isMob = !!(mobileDrawerMq && mobileDrawerMq.matches);
      var activeN = (activeStatus ? 1 : 0) + (needSel && needSel.value ? 1 : 0) + (sortSel && sortSel.value !== 'default' ? 1 : 0);
      filterBtn.hidden = !isMob;
      if (filterBadge) { filterBadge.textContent = String(activeN); filterBadge.hidden = activeN === 0; }
      filterBtn.setAttribute('aria-expanded', String(isMob ? drawerOpen : true));
      tools.hidden = isMob && !drawerOpen;
    };
    var renderActiveChips = function () {
      if (!activeChipsEl) return;
      activeChipsEl.replaceChildren();
      var chipsOut = [];
      if (needSel && needSel.value) {
        var selOpt = needSel.options[needSel.selectedIndex];
        var lbl = (selOpt && selOpt.dataset.lbl) || (selOpt && selOpt.textContent) || needSel.value;
        chipsOut.push({ kind: 'need', text: lbl, aria: activeChipsEl.dataset.clearNeed || 'Xóa lọc' });
      }
      if (activeStatus) {
        var sb = stBtns.find(function (b) { return b.getAttribute('data-st') === activeStatus; });
        var sl = (sb && sb.getAttribute('data-lbl')) || activeStatus;
        chipsOut.push({ kind: 'st', text: sl, aria: activeChipsEl.dataset.clearSt || 'Xóa lọc' });
      }
      activeChipsEl.hidden = !chipsOut.length;
      chipsOut.forEach(function (ch) {
        var btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'active-chip';
        btn.setAttribute('aria-label', ch.aria + ': ' + ch.text);
        btn.textContent = ch.text + ' ×';
        btn.addEventListener('click', function () {
          if (ch.kind === 'need' && needSel) needSel.value = '';
          if (ch.kind === 'st') {
            activeStatus = '';
            stBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-st') === '')); });
          }
          now(function () {
            var next = activeChipsEl.querySelector('button');
            (next || input).focus();
          });
        });
        activeChipsEl.appendChild(btn);
      });
    };
    var update = function () {
      var raw = input.value.trim().slice(0, 80), q = norm(raw), n = 0;
      var sortMode = sortSel ? sortSel.value : 'default';
      var needVal = needSel ? needSel.value : '';
      var hasActiveFilter = !!(q || activeStatus || needVal || sortMode !== 'default');
      // Xếp hạng một lần cho mỗi thẻ, dùng chung cho sắp xếp và đếm bộ lọc.
      var scores = q ? new Map(cards.map(c => [c, rank(cardMeta.get(c).name, c.dataset.k, q)])) : null;
      if (gridEl && cards.length > 1) {
        var ordered = cards.slice().sort(function (a, b) {
          var ma = cardMeta.get(a), mb = cardMeta.get(b);
          if (sortMode === 'updated') return (mb.upd || '').localeCompare(ma.upd || '') || Number(ma.ord || 0) - Number(mb.ord || 0);
          if (sortMode === 'name') return (ma.name || '').localeCompare(mb.name || '', document.documentElement.lang || 'vi');
          if (scores) return scores.get(a) - scores.get(b);
          return Number(ma.ord || 0) - Number(mb.ord || 0);
        });
        ordered.forEach(function (c, i) { if (gridEl.children[i] !== c) gridEl.insertBefore(c, gridEl.children[i]); });
      }
      var bySt = {}, byNeed = {}, byPlatform = {};
      var recordMatch = function (k) {
        byPlatform[k] = (byPlatform[k] || 0) + 1;
        byPlatform[''] = (byPlatform[''] || 0) + 1;
      };
      otherProducts.forEach(function (p) {
        if (Number.isFinite(rank(p.n, p.k, q)) && (!activeStatus || p.status === activeStatus) && (!needVal || p.need === needVal)) recordMatch(p.platform);
      });
      cards.forEach(function (c) {
        var m = cardMeta.get(c);
        var matchQ = !scores || Number.isFinite(scores.get(c));
        var matchSt = !activeStatus || m.st === activeStatus;
        var matchNeed = !needVal || m.need === needVal;
        if (matchQ && matchNeed) { bySt[m.st] = (bySt[m.st] || 0) + 1; bySt[''] = (bySt[''] || 0) + 1; }
        if (matchQ && matchSt) { byNeed[m.need] = (byNeed[m.need] || 0) + 1; byNeed[''] = (byNeed[''] || 0) + 1; }
        var on = matchQ && matchSt && matchNeed;
        c.hidden = !on;
        if (on) { n++; recordMatch(m.platform); }
      });
      // Cập nhật số lượng động trên từng lựa chọn trạng thái / nhu cầu để khách thấy ngay trước khi bấm
      stBtns.forEach(function (b) {
        var k = b.getAttribute('data-st') || '';
        var cEl = b.querySelector('.f-cnt');
        if (cEl) cEl.textContent = '(' + (bySt[k] || 0) + ')';
      });
      if (needSel) {
        Array.prototype.forEach.call(needSel.options, function (opt) {
          var k = opt.value;
          var baseLbl = opt.dataset.lbl || opt.textContent.replace(/\s*\(\d+\)\s*$/, '');
          if (!opt.dataset.lbl) opt.dataset.lbl = baseLbl;
          opt.textContent = baseLbl + ' (' + (byNeed[k] || 0) + ')';
        });
      }
      if (gridEl) gridEl.classList.toggle('flat', hasActiveFilter);
      if (pinnedNote) pinnedNote.hidden = hasActiveFilter;
      if (count) count.textContent = !hasActiveFilter && pinnedNote ? initialCount : n + ' / ' + count.getAttribute('data-total') + ' ' + (count.getAttribute('data-unit') || 'sản phẩm');
      if (empty) empty.hidden = n > 0;
      renderActiveChips();
      syncDrawer();
      syncMaxScroll();
      var u = new URL(location.href);
      if (raw) u.searchParams.set('q', raw); else u.searchParams.delete('q');
      if (needVal) u.searchParams.set('need', needVal); else u.searchParams.delete('need');
      if (activeStatus) u.searchParams.set('st', activeStatus); else u.searchParams.delete('st');
      if (sortMode !== 'default') u.searchParams.set('sort', sortMode); else u.searchParams.delete('sort');
      var langLink = document.querySelector('header.site .lang');
      if (langLink) {
        var other = new URL(langLink.href);
        other.search = u.search; other.hash = hasActiveFilter ? 'danh-muc' : '';
        langLink.href = other.href;
      }
      if (u.href !== location.href) history.replaceState(history.state, '', u);
      // Mỗi liên kết giữ cùng truy vấn và bộ lọc, kể cả khi nhóm đó có 0 kết quả.
      Array.prototype.forEach.call(filterLinks, function (a) {
        var l = new URL(a.href);
        var pfCount = byPlatform[a.dataset.pfKey] || 0;
        ['q', 'need', 'sort', 'st'].forEach(function (key) {
          if (u.searchParams.has(key)) l.searchParams.set(key, u.searchParams.get(key));
          else l.searchParams.delete(key);
        });
        l.hash = 'danh-muc';
        a.href = l.href;
        var cntEl = a.querySelector('.f-cnt');
        if (cntEl) cntEl.textContent = '(' + pfCount + ')';
        a.classList.toggle('is-zero', pfCount === 0);
      });
    };
    // Thẻ trượt về chỗ mới thay vì nhảy cóc (View Transition trong trang; không hỗ trợ / giảm chuyển động => đổi ngay)
    // Gõ nhanh: chuyển cảnh mới thay chuyển cảnh cũ; chỉ lần mới nhất được dọn tên/lớp (seq).
    var seq = 0;
    // after: chạy khi danh sách đã đổi xong (bố cục mới) — vd. cuộn tới danh mục sau khi bấm chip
    var animate = function (after) {
      if (typeof after !== 'function') after = null;
      if (still || !document.startViewTransition) { update(); if (after) after(); return; }
      var my = ++seq;
      var name = function () { cards.forEach(function (c, i) { c.style.viewTransitionName = c.hidden ? '' : 'k' + i; }); };
      name(); root.classList.add('vt-local');
      var vt = document.startViewTransition(function () { update(); name(); });
      quiet(vt);
      var done = function () { if (my !== seq) return; cards.forEach(function (c) { c.style.viewTransitionName = ''; }); root.classList.remove('vt-local'); };
      vt.finished.then(done, done);
      if (after) vt.updateCallbackDone.then(after, after);
    };
    // Nút ×: chỉ hiện khi ô có chữ. Chip công nghệ: sáng (aria-pressed) khi từ khóa đúng bằng tên chip.
    // Đánh dấu html.live-search để CSS ẩn nút "Tìm" thừa (khi tắt JS nút vẫn hiện để gửi lên máy chủ).
    root.classList.add('live-search');
    var clear = form.querySelector('.q-clear'), qWrap = form.querySelector('.q-wrap'), chips = [];
    var sync = function () {
      if (clear) clear.hidden = !input.value;
      if (qWrap) qWrap.classList.toggle('has-val', !!input.value);
      var q = norm(input.value.trim());
      chips.forEach(function (b) { b.setAttribute('aria-pressed', String(!!q && norm(b.getAttribute('data-q')) === q)); });
    };
    // Gõ nhanh: chờ ~120ms ngừng gõ mới lọc + chuyển cảnh (một chuyển cảnh cho cả cụm phím, không giật từng chữ)
    var timer = 0;
    var later = function () { sync(); clearTimeout(timer); timer = setTimeout(animate, 120); };
    var now = function (after) { clearTimeout(timer); sync(); animate(after); };
    form.hidden = false;
    input.addEventListener('input', later);
    form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); update(); sync(); });
    if (clear) clear.addEventListener('click', function () { input.value = ''; now(); input.focus(); });
    // "Xóa bộ lọc · Hiện tất cả" trong trạng thái trống: cùng trang => xóa từ khóa tại chỗ; trang nền tảng => link tới trang chủ (cũng là đường dùng khi tắt JS)
    var showAll = empty && empty.querySelector('.show-all');
    if (showAll) showAll.addEventListener('click', function (e) {
      if (new URL(showAll.href).pathname !== location.pathname) return;
      e.preventDefault(); input.value = ''; activeStatus = '';
      stBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-st') === '')); });
      if (sortSel) sortSel.value = 'default';
      if (needSel) needSel.value = '';
      now(); input.focus();
    });
    if (tools) {
      if (filterBtn) {
        filterBtn.addEventListener('click', function () {
          drawerOpen = !drawerOpen;
          syncDrawer();
          syncMaxScroll();
        });
      }
      if (mobileDrawerMq && mobileDrawerMq.addEventListener) mobileDrawerMq.addEventListener('change', syncDrawer);
      syncDrawer();
      stBtns.forEach(function (b) {
        b.addEventListener('click', function () {
          activeStatus = b.getAttribute('data-st') || '';
          stBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          now();
        });
      });
      if (sortSel) sortSel.addEventListener('change', function () { now(); });
      if (needSel) needSel.addEventListener('change', function () { now(); });
    }
    // Chip "Công nghệ đã dùng" => nút lọc (chỉ khi có JS; tắt JS chip là chữ thường, không thành nút vô tác dụng)
    Array.prototype.forEach.call(document.querySelectorAll('.about .chips li[data-q]'), function (li) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip-q'; b.setAttribute('data-q', li.getAttribute('data-q'));
      while (li.firstChild) b.appendChild(li.firstChild);
      li.appendChild(b); chips.push(b);
      b.addEventListener('click', function () {
        input.value = b.getAttribute('aria-pressed') === 'true' ? '' : b.getAttribute('data-q');
        // Cuộn SAU khi lọc xong: lưới co lại làm trang ngắn đi — cuộn sớm thì đích tính theo bố cục cũ (lệch)
        now(function () {
          var cat = document.getElementById('danh-muc');
          if (cat) cat.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
        });
      });
    });
    var hint = document.querySelector('.tech-hint');
    if (hint && chips.length) hint.hidden = false;
    var q0 = new URLSearchParams(location.search).get('q');
    if (q0 && !input.value) input.value = q0.slice(0, 80);
    var st0 = new URLSearchParams(location.search).get('st');
    if (st0 && stBtns.some(function (b) { return b.getAttribute('data-st') === st0; })) {
      activeStatus = st0;
      stBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-st') === st0)); });
    }
    if (needSel) {
      needSel.value = new URLSearchParams(location.search).get('need') || '';
      if (needSel.selectedIndex < 0) needSel.value = '';
    }
    if (sortSel) {
      sortSel.value = new URLSearchParams(location.search).get('sort') || 'default';
      if (sortSel.selectedIndex < 0) sortSel.value = 'default';
    }
    if (input.value || activeStatus || (needSel && needSel.value) || (sortSel && sortSel.value !== 'default')) update();
    else {
      // Đảm bảo link bộ lọc nền tảng luôn mang #danh-muc khi chuyển trang (giữ đúng vị trí cuộn, không đưa về đầu trang)
      Array.prototype.forEach.call(filterLinks, function (a) {
        var l = new URL(a.href); l.hash = 'danh-muc'; a.href = l.href;
      });
      syncDrawer();
    }
    sync();
  }

  // ---- C1 · Quỹ đạo tương tác: Desktop hiện thẻ xem trước (thumbnail + tên + tóm tắt) và cuộn tới thẻ khi bấm;
  // Tắt JS => giữ nguyên link sản phẩm ở lưới và quỹ đạo tĩnh. ----
  var orbits = document.querySelector('.orbits.live');
  var heroBox = orbits && orbits.closest('.hero');
  if (orbits && heroBox) {
    var sats = Array.prototype.slice.call(orbits.querySelectorAll('.sat[data-slug]'));
    // Tìm poster hoặc thẻ tương ứng của một slug ngay trên trang chủ rồi cuộn mượt tới và nháy viền định vị.
    var jumpToSlug = function (slug, e) {
      if (!slug || (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0))) return;
      var suffix = '/p/' + slug + '/';
      var target = null;
      Array.prototype.forEach.call(document.querySelectorAll('.feature .card.poster, .grid > .card'), function (card) {
        if (target || card.hidden || !card.offsetParent) return;
        var a = card.querySelector('h3 a[href]');
        if (a && a.getAttribute('href').slice(-suffix.length) === suffix) target = card;
      });
      if (!target) return;
      if (e) e.preventDefault();
      target.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
      target.classList.remove('orbit-ping');
      void target.offsetWidth;
      target.classList.add('orbit-ping');
      clearTimeout(target._pt);
      target._pt = setTimeout(function () { target.classList.remove('orbit-ping'); }, 1700);
    };

    // Desktop: thẻ xem trước kính lỏng khi rê chuột vào chấm vệ tinh + chiếu sáng vòng khi rê chú thích
    if (sats.length) {
      orbits.classList.add('has-card');
      var oCard = document.createElement('div');
      oCard.className = 'orbit-card no-img';
      oCard.setAttribute('aria-hidden', 'true');
      var oImg = document.createElement('img'); oImg.alt = ''; oImg.decoding = 'async';
      var oBody = document.createElement('div'); oBody.className = 'orbit-card-body';
      var oMeta = document.createElement('p'); oMeta.className = 'orbit-card-meta';
      var oDot = document.createElement('i'); oDot.className = 'orbit-card-dot';
      var oPf = document.createElement('span');
      oMeta.appendChild(oDot); oMeta.appendChild(oPf);
      var oName = document.createElement('p'); oName.className = 'orbit-card-name';
      var oSum = document.createElement('p'); oSum.className = 'orbit-card-sum';
      var oHint = document.createElement('p'); oHint.className = 'orbit-card-hint';
      oHint.textContent = heroBox.getAttribute('data-orbit-hint') || '';
      oBody.appendChild(oMeta); oBody.appendChild(oName); oBody.appendChild(oSum); oBody.appendChild(oHint);
      oCard.appendChild(oImg); oCard.appendChild(oBody);
      heroBox.appendChild(oCard);

      var toneRgb = { blue: '83,155,245', green: '87,171,90', gold: '226,165,74', purple: '152,110,226', rose: '224,110,140', teal: '57,197,187' };
      var cosmosEl = document.querySelector('.cosmos'), hideT = 0, activeSat = null;
      var showSat = function (sat) {
        clearTimeout(hideT);
        if (activeSat && activeSat !== sat) activeSat.classList.remove('is-hot');
        activeSat = sat; sat.classList.add('is-hot');
        var pfCls = (sat.className.match(/pf-[a-z]+/) || ['pf-web'])[0];
        orbits.classList.add('card-open');
        oCard.className = 'orbit-card ' + pfCls + (sat.getAttribute('data-cover') ? '' : ' no-img') + ' on';
        var cov = sat.getAttribute('data-cover');
        if (cov && oImg.getAttribute('src') !== cov) oImg.src = cov;
        var bEl = sat.querySelector('b');
        oName.textContent = bEl ? bEl.textContent : '';
        oPf.textContent = [sat.getAttribute('data-pf'), sat.getAttribute('data-st')].filter(Boolean).join(' · ');
        oSum.textContent = sat.getAttribute('data-sum') || '';
        var rgb = toneRgb[sat.getAttribute('data-tone') || 'blue'];
        if (cosmosEl && rgb) { cosmosEl.style.setProperty('--amb-rgb', rgb); cosmosEl.classList.add('amb-on'); }
      };
      var hideSat = function () {
        clearTimeout(hideT);
        hideT = setTimeout(function () {
          if (activeSat) { activeSat.classList.remove('is-hot'); activeSat = null; }
          orbits.classList.remove('card-open');
          oCard.classList.remove('on');
          if (cosmosEl) cosmosEl.classList.remove('amb-on');
        }, 120);
      };
      sats.forEach(function (sat) {
        sat.addEventListener('pointerenter', function () { showSat(sat); });
        sat.addEventListener('pointerleave', hideSat);
        sat.addEventListener('click', function (e) { jumpToSlug(sat.getAttribute('data-slug'), e); });
      });

      // Chú thích nền tảng dưới quỹ đạo: rê chuột làm nổi bật vòng quỹ đạo tương ứng
      var ringMap = { 'pf-web': '0', 'pf-other': '0', 'pf-windows': '1', 'pf-game': '2' };
      Array.prototype.forEach.call(orbits.querySelectorAll('.orbit-key li'), function (li) {
        var m = li.className.match(/pf-[a-z]+/);
        if (!m || !(m[0] in ringMap)) return;
        var r = ringMap[m[0]];
        li.setAttribute('data-r', r);
        li.addEventListener('pointerenter', function () { orbits.setAttribute('data-ring', r); });
        li.addEventListener('pointerleave', function () { orbits.removeAttribute('data-ring'); });
      });


    }
  }
}
