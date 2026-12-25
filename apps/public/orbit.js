// Xem trước và chọn dự án trên quỹ đạo bằng chuột ở màn hình rộng.
export function initOrbits(homeItems, still) {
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
        if (target || card.hidden) return;
        if (!card.offsetParent && !card.classList.contains('is-folded')) return;
        var a = card.querySelector('h3 a[href]');
        if (a && a.getAttribute('href').slice(-suffix.length) === suffix) target = card;
      });
      if (!target) return;
      if (target.classList.contains('is-folded')) {
        var grid = target.closest('.grid');
        if (grid) grid.dispatchEvent(new CustomEvent('devorbit:unfold'));
      }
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
        const item = homeItems.get(sat.href);
        if (!item) return;
        clearTimeout(hideT);
        if (activeSat && activeSat !== sat) activeSat.classList.remove('is-hot');
        activeSat = sat; sat.classList.add('is-hot');
        var pfCls = (sat.className.match(/pf-[a-z]+/) || ['pf-web'])[0];
        orbits.classList.add('card-open');
        oCard.className = 'orbit-card ' + pfCls + (item.thumb ? '' : ' no-img') + ' on';
        var cov = item.thumb;
        if (cov && oImg.getAttribute('src') !== cov) oImg.src = cov;
        var bEl = sat.querySelector('b');
        oName.textContent = bEl ? bEl.textContent : '';
        oPf.textContent = [item.pf, item.st].filter(Boolean).join(' · ');
        oSum.textContent = item.s || '';
        var rgb = toneRgb[item.t || 'blue'];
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
