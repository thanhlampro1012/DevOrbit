// DevOrbit · trang công khai · tăng cường tùy chọn (trang vẫn dùng được khi tắt JS)
// - Video: chỉ tạo trình phát SAU khi khách bấm; không autoplay khi mở trang.
// - Lightbox: ←/→ chuyển ảnh, Esc đóng và trả focus về ảnh nhỏ, vuốt trên cảm ứng.
// - Chia sẻ: Web Share API nếu có, dự phòng sao chép URL chuẩn.
// - Trang trí: trường sao canvas, hiện dần khi cuộn, card nghiêng theo chuột, thanh tiến độ (tắt khi giảm chuyển động).
(function () {
  'use strict';
  // ---- Giao diện sáng/tối: lựa chọn đã lưu > cài đặt hệ thống. Tắt JS => giao diện tối mặc định, nút ẩn. ----
  var THEME_KEY = 'devorbit-theme', html = document.documentElement, starsCtl = null, atlasCtl = null;
  var lightMq = window.matchMedia && matchMedia('(prefers-color-scheme: light)');
  var savedTheme = function () { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } };
  var isLight = function () { return html.getAttribute('data-theme') === 'light'; };
  var themeBtn = document.querySelector('.theme');
  // theme.js (script chặn trong <head>) đã đặt data-theme trước khi trang vẽ; ở đây chỉ đổi khi bấm nút/hệ thống đổi.
  // Khi đổi sang giao diện kia: giải phóng bộ đệm canvas của giao diện ẩn (thu gọn về 0×0 => trả lại VRAM ngay).
  var setTheme = function (t) {
    if (html.getAttribute('data-theme') !== t) {
      // Đổi tức thì: tắt transition trong lúc đổi, ép tính lại style rồi bật lại — không có nút/nền "chuyển màu dần"
      html.classList.add('theme-swap'); html.setAttribute('data-theme', t);
      void document.body.offsetHeight; html.classList.remove('theme-swap');
    }
    if (themeBtn) {
      // Nhãn nói việc nút SẼ làm (chuyển sang giao diện kia)
      var label = themeBtn.getAttribute(t === 'light' ? 'data-dark' : 'data-light');
      themeBtn.setAttribute('aria-label', label); themeBtn.title = label;
    }
    if (t === 'dark') { if (atlasCtl) atlasCtl.sleep(true); if (starsCtl) starsCtl.on(); }
    if (t === 'light') { if (starsCtl) starsCtl.sleep(true); if (atlasCtl) atlasCtl.on(); }
  };
  setTheme(html.getAttribute('data-theme') || savedTheme() || (lightMq && lightMq.matches ? 'light' : 'dark'));
  if (lightMq && lightMq.addEventListener) lightMq.addEventListener('change', function (e) { if (!savedTheme()) setTheme(e.matches ? 'light' : 'dark'); });
  if (themeBtn) {
    themeBtn.hidden = false;
    themeBtn.addEventListener('click', function () {
      var t = isLight() ? 'dark' : 'light';
      try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* chế độ riêng tư: chỉ đổi cho trang này */ }
      if (!still && document.startViewTransition) {
        var r = themeBtn.getBoundingClientRect();
        var tx = r.left + r.width / 2, ty = r.top + r.height / 2;
        var tr = Math.hypot(Math.max(tx, innerWidth - tx), Math.max(ty, innerHeight - ty));
        html.style.setProperty('--tx', tx.toFixed(1) + 'px');
        html.style.setProperty('--ty', ty.toFixed(1) + 'px');
        html.style.setProperty('--tr', tr.toFixed(1) + 'px');
        html.classList.add('vt-theme');
        var vt = document.startViewTransition(function () { setTheme(t); });
        [vt.ready, vt.updateCallbackDone, vt.finished].forEach(function (p) { if (p) p.catch(function () {}); });
        var cleanup = function () { html.classList.remove('vt-theme'); };
        vt.finished.then(cleanup, cleanup);
      } else setTheme(t);
    });
  }
  // ---- Đo lường tùy chọn (M5.2) ----
  // Chỉ chạy khi trang có data-analytics (chủ sở hữu bật đo lường; preview không bao giờ có).
  // Gửi {slug, loại, mã chiến dịch}; không cookie, không định danh. Tôn trọng Do-Not-Track / GPC.
  var ep = document.body.getAttribute('data-analytics');
  var slug = document.body.getAttribute('data-slug');
  var optOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  try { if (localStorage.getItem('devorbit.noViews') === '1') optOut = true; } catch (e) { optOut = true; }
  var campaign = '';
  try { campaign = (new URLSearchParams(location.search).get('utm_campaign') || '').slice(0, 40); } catch (x) { /* bỏ qua */ }
  function track(kind) {
    if (!ep || !slug || optOut) return;
    var body = JSON.stringify({ slug: slug, kind: kind, campaign: campaign });
    try {
      // Gửi chuỗi (không phải Blob): WebKit đọc Blob bất đồng bộ, chuyển trang sớm => beacon gửi đi với thân rỗng (mất lượt).
      if (navigator.sendBeacon && navigator.sendBeacon(ep, body)) return;
      fetch(ep, { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (x) { /* đo lường không được làm hỏng trang */ }
  }
  // ---- Đếm lượt xem (GoatCounter) ----
  // data-gc chỉ có khi chủ dự án điền mã site; preview không bao giờ có. Mỗi lần xem trang tải một ảnh 1×1 kèm đường dẫn,
  // tiêu đề và cỡ màn hình — không cookie, không định danh. Bỏ qua khi khách bật DNT/GPC hoặc chạy trên máy local.
  // Trình duyệt tự động gửi kèm b=153 để GoatCounter loại khỏi thống kê (như count.js chính thức).
  var gc = document.body.getAttribute('data-gc');
  function countView() {
    if (!gc || optOut || /^(localhost|127\.|\[::1\]$)/.test(location.hostname)) return;
    var q = { p: location.pathname, t: document.title, s: [screen.width, screen.height, window.devicePixelRatio || 1].join(','), rnd: Math.random().toString(36).slice(2, 8) };
    if (navigator.webdriver) q.b = 153;
    try {
      var pixel = new Image();
      pixel.referrerPolicy = 'no-referrer';
      pixel.src = gc + '?' + new URLSearchParams(q).toString();
    } catch (x) { /* đo lường không được làm hỏng trang */ }
  }
  function pageView() { track('page_view'); countView(); }
  if (document.prerendering) document.addEventListener('prerenderingchange', pageView, { once: true }); // không đếm trang tải trước
  else pageView();
  // capture: ghi nhận trước khi poster video bị thay bằng trình phát
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ev]');
    if (t) track(t.getAttribute('data-ev'));
  }, true);

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.video-poster');
    if (!a) return;
    var src = a.getAttribute('data-video') || '';
    var el;
    if (src.indexOf('youtube:') === 0) {
      var id = src.slice(8);
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
      el = document.createElement('iframe');
      el.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      el.title = 'Video: ' + (a.getAttribute('data-title') || '');
      el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      el.allowFullscreen = true;
      el.className = 'video-frame';
    } else if (/^https:\/\//.test(src) || (src.startsWith(location.origin + '/') && src.includes('/assets/clips/'))) {
      el = document.createElement('video');
      el.src = src; el.controls = true; el.autoplay = true; el.preload = 'metadata';
      el.playsInline = true; // iPhone: phát ngay trong khung, không bật toàn màn hình
      var img = a.querySelector('img');
      if (img) el.poster = img.currentSrc || img.src; // giữ khung hình trong lúc tải
      el.className = 'video-frame';
      el.addEventListener('error', function () { el.replaceWith(a); }); // lỗi phát => về poster + link nguồn
    } else return;
    e.preventDefault();
    a.replaceWith(el);
    el.focus && el.focus();
  });

  var alternate = document.querySelector('header.site a.lang');
  function preserveSection() {
    const section = document.getElementById(location.hash.slice(1));
    const fold = section?.closest('details');
    if (fold) fold.open = true;
    if (location.hash === '#sample') {
      const letter = document.querySelector('.letter-demo');
      if (letter) letter.open = true;
    }
    if (alternate && !document.getElementById('catalog-module')) {
      alternate.hash = document.getElementById(location.hash.slice(1)) ? location.hash : '';
    }
  }
  preserveSection();
  window.addEventListener('hashchange', preserveSection);
  var missing = document.querySelector('[data-missing]');
  if (missing && /\/en\//.test(location.pathname) && document.documentElement.lang === 'vi') {
    document.documentElement.lang = 'en';
    document.title = 'Page not found · DevOrbit';
    missing.querySelector('.eyebrow').textContent = 'Off course';
    missing.querySelector('h1 + p').textContent = 'This page does not exist or has moved.';
    var homeUrl = new URL('en/', missing.querySelector('.btn').href);
    missing.querySelectorAll('.btn').forEach(function (a, i) {
      a.href = new URL(['', '#danh-muc', 'labs/'][i], homeUrl).href;
      a.textContent = ['Home', 'Projects', 'Labs'][i];
    });
  }

  function currentBox() {
    var id = location.hash.slice(1);
    var el = id && document.getElementById(id);
    return el && el.classList.contains('lightbox') ? el : null;
  }
  // location.replace cập nhật :target (history.replaceState thì không) và không thêm mục lịch sử:
  // xem 10 ảnh rồi bấm Back => về trang trước ngay, không phải lùi qua từng ảnh.
  var strip = document.querySelector('.lightbox .lb-strip');
  function syncStrip(box) {
    if (!strip || !box) return;
    box.insertBefore(strip, box.querySelector('.lb-nav'));
    strip.querySelectorAll('a').forEach(function (a) {
      if (a.hash === location.hash) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  syncStrip(currentBox());
  function go(box, sel) { var l = box.querySelector(sel); if (l) location.replace(l.getAttribute('href')); }
  function close(box) {
    box.classList.remove('zoomed');
    var id = box.getAttribute('data-thumb');
    location.replace('#' + id);
    var thumb = document.getElementById(id);
    if (thumb) thumb.focus();
  }
  document.addEventListener('keydown', function (e) {
    var box = currentBox(); if (!box) return;
    if (e.key === 'ArrowRight') go(box, '.lb-next');
    else if (e.key === 'ArrowLeft') go(box, '.lb-prev');
    else if (e.key === 'Escape') { e.preventDefault(); close(box); }
    else if (e.key === 'Tab') { // giữ focus trong hộp thoại đang mở (aria-modal)
      var f = box.querySelectorAll('a[href]'); if (!f.length) return;
      // Tự chuyển focus: Safari mặc định bỏ qua link khi Tab nên không dựa vào hành vi gốc.
      var i = Array.prototype.indexOf.call(f, document.activeElement), n = f.length;
      e.preventDefault();
      f[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
    }
  });
  window.addEventListener('hashchange', function () {
    Array.prototype.forEach.call(document.querySelectorAll('.lightbox.zoomed'), function (b) { b.classList.remove('zoomed'); });
    var box = currentBox(); syncStrip(box); if (box) { var c = box.querySelector('.lb-close'); if (c) c.focus(); }
  });
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('.lb-close');
    if (c) { e.preventDefault(); close(c.closest('.lightbox')); return; }
    // Trước/Sau và dải ảnh thu nhỏ thay mục lịch sử (như phím ←/→) thay vì chồng thêm mục cho mỗi ảnh
    var n = e.target.closest && e.target.closest('.lb-prev, .lb-next, .lb-strip a');
    if (n && n.closest('.lightbox')) { e.preventDefault(); location.replace(n.getAttribute('href')); return; }
    // Bấm vào ảnh trong lightbox: bật/tắt phóng to 1:1 (không đóng lightbox)
    var lbImg = e.target.closest && e.target.closest('.lightbox figure img');
    if (lbImg) { var lb = lbImg.closest('.lightbox'); if (lb) lb.classList.toggle('zoomed'); return; }
    // Bấm vùng nền tối (không phải ảnh, chú thích hay nút) => đóng, trả focus về ảnh nhỏ
    var box = e.target.closest && e.target.closest('.lightbox');
    if (box && !e.target.closest('img, figcaption, a')) close(box);
  });
  var x0 = null;
  document.addEventListener('touchstart', function (e) { if (currentBox()) x0 = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var box = currentBox(); if (!box || x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) go(box, dx < 0 ? '.lb-next' : '.lb-prev');
  }, { passive: true });

  // ---- Hiệu ứng điện ảnh (chỉ trang trí; tắt hết khi người dùng xin giảm chuyển động) ----
  var root = document.documentElement;
  var connection = navigator.connection;
  var lite = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2) ||
    !!(connection && (connection.saveData || /^(slow-)?2g$/.test(connection.effectiveType)));
  var still = lite || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches);
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (still) root.classList.add('lite');

  // Thanh tiến độ cuộn + thu gọn header + tạm dừng canvas/hover khi đang cuộn nhanh (không đọc scrollHeight mỗi khung)
  var bar = document.querySelector('.progress'), siteHead = document.querySelector('header.site');
  // Giữ khoảng cách giữa hai ngưỡng lớn hơn chênh lệch chiều cao header.
  // Trình duyệt có thể tự bù scrollY khi thanh hai hàng thu gọn.
  var scrollEdge = 0;
  var moreNav = document.querySelector('.nav-expand');
  if (siteHead && moreNav) {
    moreNav.hidden = false;
    const setNav = expanded => {
      siteHead.classList.toggle('expanded', expanded);
      moreNav.setAttribute('aria-expanded', String(expanded));
    };
    moreNav.addEventListener('click', () => {
      // WebKit có thể giữ focus ở body khi nhấn nút. Giữ phím Escape trong header.
      moreNav.focus({ preventScroll:true });
      setNav(!siteHead.classList.contains('expanded'));
    });
    siteHead.addEventListener('keydown', e => {
      if (e.key === 'Escape' && siteHead.classList.contains('expanded')) {
        setNav(false);
        moreNav.focus({ preventScroll:true });
      }
    });
    siteHead.addEventListener('focusout', e => {
      if (e.relatedTarget && !siteHead.contains(e.relatedTarget)) setNav(false);
    });
    document.addEventListener('pointerdown', e => {
      if (siteHead.classList.contains('expanded') && !siteHead.contains(e.target)) setNav(false);
    }, { passive:true });
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        root.style.setProperty('--header-h', siteHead.offsetHeight + 'px');
      }).observe(siteHead);
    }
  }
  var ticking = false, maxScroll = 0, cachedScrollY = window.scrollY || 0, isScrolling = false, scrollStopT = 0;
  var lastUserAct = Date.now(), IDLE_SLEEP_MS = 15000, idleT = 0;
  var syncMaxScroll = function () { maxScroll = Math.max(0, root.scrollHeight - root.clientHeight); };
  var armIdle = function () {
    if (still) return;
    clearTimeout(idleT);
    root.classList.remove('idle');
    idleT = setTimeout(function () { root.classList.add('idle'); }, IDLE_SLEEP_MS);
  };
  var wakeActiveCanvas = function () {
    lastUserAct = Date.now();
    armIdle();
    if (isScrolling) return;
    if (isLight()) { if (atlasCtl) atlasCtl.wake(); }
    else { if (starsCtl) starsCtl.wake(); }
  };
  armIdle();
  function onScroll() {
    cachedScrollY = window.scrollY || root.scrollTop || 0;
    lastUserAct = Date.now();
    if (root.classList.contains('idle')) armIdle();
    if (!isScrolling) { isScrolling = true; root.classList.add('is-scrolling'); }
    clearTimeout(scrollStopT);
    scrollStopT = setTimeout(function () {
      isScrolling = false; root.classList.remove('is-scrolling'); wakeActiveCanvas();
      // Đổi chiều cao sau khi dừng cuộn để không ngắt cuộn mượt trong Firefox.
      if (!siteHead) return;
      var compact = siteHead.classList.contains('scrolled');
      scrollEdge = compact ? Math.max(scrollEdge, cachedScrollY) : Math.min(scrollEdge, cachedScrollY);
      if (compact && (cachedScrollY <= 12 || scrollEdge - cachedScrollY > 124)) {
        siteHead.classList.remove('scrolled', 'expanded');
        if (moreNav) moreNav.setAttribute('aria-expanded', 'false');
        scrollEdge = cachedScrollY;
      } else if (!compact && cachedScrollY - scrollEdge > 124 && !siteHead.matches(':focus-within')) {
        siteHead.classList.add('scrolled');
        scrollEdge = cachedScrollY;
      }
    }, 180);
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      if (bar) bar.style.setProperty('--p', maxScroll > 0 ? Math.min(1, cachedScrollY / maxScroll).toFixed(4) : 0);
      ticking = false;
    });
  }
  syncMaxScroll();
  window.addEventListener('resize', syncMaxScroll, { passive: true });
  window.addEventListener('load', syncMaxScroll, { once: true });
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Nút "Về đầu trang ↑": cuộn mượt lên top=0, không giữ #top trên URL (khi tắt JS, <body id="top"> + href="#top" tự xử lý)
  document.addEventListener('click', function (e) {
    var topBtn = e.target.closest && e.target.closest('a.to-top');
    if (!topBtn) return;
    e.preventDefault();
    document.querySelector('main')?.focus({ preventScroll:true });
    requestAnimationFrame(function () { window.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' }); });
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  });

  if (!still) {
    root.classList.add('js');
    // Hiện dần khi cuộn tới; so le theo vị trí trong lưới (loại trừ phần tử trong <dialog> để mở modal không bị tàng hình)
    var targets = document.querySelectorAll('main h2, .grid > .card, .features li, .thumbs li, .video-poster, details, .table-wrap, .share-url');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px 40px 0px', threshold: 0.01 });
      Array.prototype.forEach.call(targets, function (el) {
        if (el.closest && el.closest('dialog')) return;
        var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        el.style.setProperty('--i', Math.min(sib, 6));
        el.classList.add('rv'); io.observe(el);
      });
    }

    // Theo dõi vùng Hero: ra khỏi khung nhìn => tạm dừng toàn bộ animation quỹ đạo & ngừng tính parallax chuột
    var cosmos = document.querySelector('.cosmos');
    var hero = document.querySelector('.hero');
    var heroInView = !!hero;
    if (hero && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        heroInView = es[0].isIntersecting;
        hero.classList.toggle('offscreen', !heroInView);
      }, { threshold: 0 }).observe(hero);
    }

    // Nghiêng nhẹ thẻ & parallax hành tinh (gộp 1 lần/rAF, lưu sẵn kích thước thẻ lúc vào, bỏ repaint nền toàn màn hình)
    if (finePointer) {
      var hotCard = null, hotRect = null, pmX = 0, pmY = 0, pmRaf = 0;
      var flushPointer = function () {
        pmRaf = 0;
        if (isScrolling) return;
        if (hero && heroInView) {
          hero.style.setProperty('--hx', (pmX / innerWidth - 0.5).toFixed(3));
          hero.style.setProperty('--hy', (pmY / innerHeight - 0.5).toFixed(3));
        }
        if (hotCard && hotRect && hotRect.width > 0) {
          var x = (pmX - hotRect.left) / hotRect.width, y = (pmY - hotRect.top) / hotRect.height;
          var k = Math.min(1, 420 / hotRect.width);
          hotCard.style.setProperty('--rx', ((0.5 - y) * 6 * k).toFixed(2) + 'deg');
          hotCard.style.setProperty('--ry', ((x - 0.5) * 8 * k).toFixed(2) + 'deg');
        }
      };
      document.addEventListener('pointerover', function (e) {
        var c = e.target.closest && e.target.closest('.card');
        if (c === hotCard) return;
        if (hotCard) { hotCard.classList.remove('tilting'); hotCard.style.setProperty('--rx', '0deg'); hotCard.style.setProperty('--ry', '0deg'); }
        hotCard = c && !c.hidden ? c : null;
        if (hotCard) { hotCard.classList.add('tilting'); hotRect = hotCard.getBoundingClientRect(); }
        else hotRect = null;
      }, { passive: true });
      document.addEventListener('pointerout', function (e) {
        if (hotCard && !hotCard.contains(e.relatedTarget)) {
          hotCard.classList.remove('tilting'); hotCard.style.setProperty('--rx', '0deg'); hotCard.style.setProperty('--ry', '0deg');
          hotCard = null; hotRect = null;
        }
      }, { passive: true });
      document.addEventListener('pointermove', function (e) {
        pmX = e.clientX; pmY = e.clientY;
        if (Date.now() - lastUserAct > 2000) wakeActiveCanvas();
        if (!pmRaf && (hotCard || (hero && heroInView))) pmRaf = requestAnimationFrame(flushPointer);
      }, { passive: true });
    }
    document.addEventListener('keydown', wakeActiveCanvas, { passive: true });

    // Ánh nền ửng theo tông thẻ đang rê chuột / focus (đổi bằng opacity GPU, không repaint vị trí chuột)
    if (cosmos) {
      var lit = null;
      var glow = function (c) {
        if (c === lit) return; lit = c;
        if (!c) { cosmos.classList.remove('amb-on'); return; }
        var t = getComputedStyle(c).getPropertyValue('--tone').trim();
        if (t) cosmos.style.setProperty('--amb-rgb', t);
        cosmos.classList.add('amb-on');
      };
      var cardOf = function (e) { var c = e.target.closest && e.target.closest('.card'); return c && !c.hidden ? c : null; };
      if (finePointer) document.addEventListener('pointerover', function (e) { glow(cardOf(e)); }, { passive: true });
      document.addEventListener('focusin', function (e) { glow(cardOf(e)); });
      document.addEventListener('focusout', function (e) { if (!e.relatedTarget) glow(null); });
    }

    if (cosmos && cosmos.dataset.sky) {
      import(cosmos.dataset.sky).then(function (sky) {
        var controls = sky.createSky({
          cosmos, hero, isLight,
          scrolling: () => isScrolling,
          idle: () => Date.now() - lastUserAct > IDLE_SLEEP_MS,
          scrollTop: () => cachedScrollY
        });
        starsCtl = controls.starsCtl;
        atlasCtl = controls.atlasCtl;
        if (isLight()) { if (atlasCtl) atlasCtl.on(); }
        else if (starsCtl) requestAnimationFrame(starsCtl.on);
      }).catch(function () { root.classList.add('lite'); });
    }
  }

  // ---- Chuyển trang điện ảnh (View Transitions giữa 2 trang; CSS bật trong prefers-reduced-motion: no-preference) ----
  // Ảnh bìa của ĐÚNG thẻ được bấm mang tên "cover" => bay/phóng thành ảnh bìa trang chi tiết.
  // Tên phải duy nhất trên trang (thẻ nổi bật và thẻ trong lưới cùng sản phẩm), nên chỉ gán lúc bấm.
  function coverOf(card) { return card && card.querySelector('.media img'); }
  // Xem nhanh dùng chung một hộp thoại. Chỉ tải clip sau khi người xem dừng chuột.
  var quick = document.querySelector('.preview-dialog');
  if (quick && quick.showModal) {
    var stopClip = function (video) {
      if (!video) return;
      video.pause(); video.removeAttribute('src'); video.load(); video.remove();
    };
    var quickTrigger, stopHover;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && stopHover) stopHover();
    });
    var closeQuick = function () { quick.close(); };
    quick.querySelector('.preview-close').addEventListener('click', closeQuick);
    quick.addEventListener('click', function (e) { if (e.target === quick) closeQuick(); });
    quick.addEventListener('cancel', function (e) { e.preventDefault(); closeQuick(); });
    quick.addEventListener('close', function () {
      stopClip(quick.querySelector('video'));
      if (document.querySelector('.universe[open]')) document.querySelector('#star-pick').focus();
      else if (quickTrigger) quickTrigger.focus({ preventScroll: true });
    });
    document.querySelectorAll('.quick-open').forEach(function (button) {
      var card = button.closest('.card'), link = card.querySelector('h3 a');
      var clip = button.dataset.clip, hoverTimer, playing;
      var stop = function () {
        clearTimeout(hoverTimer);
        stopClip(playing); playing = null;
        if (stopHover === stop) stopHover = null;
      };
      button.hidden = false;
      if (clip && !still && finePointer) {
        card.addEventListener('pointerenter', function (e) {
          if (e.pointerType === 'touch' || quick.open) return;
          if (stopHover) stopHover();
          stopHover = stop;
          hoverTimer = setTimeout(function () {
            var v = document.createElement('video');
            v.muted = true; v.playsInline = true; v.src = clip;
            v.setAttribute('aria-hidden', 'true');
            v.addEventListener('playing', function () { v.classList.add('playing'); });
            v.addEventListener('ended', stop);
            playing = v; card.querySelector('.media').appendChild(v);
            v.play().catch(function () { if (playing === v) stop(); });
            hoverTimer = setTimeout(stop, 10000);
          }, 400);
        });
        card.addEventListener('pointerleave', stop);
      }
      button.addEventListener('click', function () {
        stop();
        var art = quick.querySelector('.preview-art'), cover = coverOf(card);
        art.replaceChildren();
        if (cover && !clip) {
          var preview = (cover.closest('picture') || cover).cloneNode(true);
          var source = preview.querySelector('source');
          if (source) source.sizes = '(min-width:575px) 502px, calc(94vw - 38px)';
          art.appendChild(preview);
        }
        if (clip) {
          var v = document.createElement('video');
          v.preload = 'none'; v.playsInline = true; v.controls = true;
          v.setAttribute('aria-label', link.textContent);
          if (cover) v.poster = cover.currentSrc || cover.src;
          v.src = clip; art.appendChild(v);
          v.addEventListener('error', function () { v.remove(); });
        }
        quick.querySelector('h2').textContent = link.textContent;
        quick.querySelector('.eyebrow').textContent = button.dataset.info;
        quick.querySelector('.preview-summary').textContent = card.querySelector('.card-sum, .poster-sum').textContent;
        var specsEl = quick.querySelector('.preview-specs');
        if (specsEl) {
          specsEl.replaceChildren();
          var sp = [];
          try { sp = JSON.parse(button.dataset.specs || '[]'); } catch (e) { sp = []; }
          specsEl.hidden = !sp.length;
          sp.forEach(function (txt, idx) {
            var span = document.createElement('span');
            span.className = idx === 0 && /^v\d/i.test(txt) ? 'ver-pill' : 'pv-chip';
            span.textContent = txt;
            specsEl.appendChild(span);
          });
        }
        var goLink = quick.querySelector('a.preview-go') || quick.querySelector('a');
        if (goLink) goLink.href = link.href;
        var demoLink = quick.querySelector('a.preview-demo');
        if (demoLink) {
          var dUrl = button.dataset.demo || '';
          demoLink.hidden = !dUrl;
          if (dUrl) demoLink.href = dUrl;
        }
        var list = quick.querySelector('ul'); list.replaceChildren();
        JSON.parse(button.dataset.highlights).forEach(function (text) {
          var li = document.createElement('li'); li.textContent = text; list.appendChild(li);
        });
        quickTrigger = button;
        quick.showModal(); quick.scrollTop = 0;
      });
    });
  }

  // Bản đồ có cả bộ chọn tên để dùng trên màn hình nhỏ và bằng bàn phím.
  var universe = document.querySelector('.universe');
  if (universe && universe.showModal) {
    var launch = document.querySelector('.universe-open'), pick = universe.querySelector('select');
    var map = universe.querySelector('.star-map'), nodes = [], ownsScreen = false;
    var selectPlanet = function () {
      var opt = pick.options[pick.selectedIndex], img = universe.querySelector('img');
      nodes.forEach(function (node, i) { node.setAttribute('aria-pressed', String(i === pick.selectedIndex)); });
      universe.querySelector('h2').textContent = opt.text;
      universe.querySelector('.eyebrow').textContent = opt.dataset.info;
      universe.querySelector('.preview-summary').textContent = opt.dataset.summary;
      universe.querySelector('a').href = opt.value;
      img.hidden = !opt.dataset.cover;
      if (opt.dataset.cover) img.src = opt.dataset.cover;
    };
    var layoutMap = function () {
      if (nodes.length) return;
      [0, 1, 2].forEach(function (r) {
        var ring = document.createElement('div'); ring.className = 'star-ring';
        map.appendChild(ring);
        var options = pick.querySelectorAll('[data-ring="' + r + '"]');
        options.forEach(function (opt, i) {
          var node = document.createElement('button');
          node.type = 'button'; node.className = 'star-node pf-' + opt.dataset.platform;
          node.title = opt.text; node.setAttribute('aria-label', opt.text);
          var angle = 2 * Math.PI * i / options.length + r * .57;
          node.style.left = (50 + 50 * Math.cos(angle)) + '%';
          node.style.top = (50 + 50 * Math.sin(angle)) + '%';
          node.addEventListener('click', function () { pick.selectedIndex = opt.index; selectPlanet(); });
          ring.appendChild(node); nodes.push(node);
        });
      });
    };
    pick.addEventListener('change', selectPlanet);
    launch.hidden = false;
    var openMap = function () {
      universe.showModal(); universe.scrollTop = 0;
    };
    launch.addEventListener('click', function () {
      layoutMap(); selectPlanet();
      // Mở dialog sau fullscreen để WebKit không đặt trang nền lên trên bản đồ.
      if (!document.fullscreenElement && document.fullscreenEnabled && root.requestFullscreen) {
        root.requestFullscreen().then(function () {
          ownsScreen = document.fullscreenElement === root;
          openMap();
        }, openMap);
      } else openMap();
    });
    var leaveScreen = function () {
      if (ownsScreen && document.fullscreenElement === root) document.exitFullscreen().catch(function () {});
      ownsScreen = false;
    };
    universe.querySelector('.preview-close').addEventListener('click', function () { universe.close(); });
    universe.addEventListener('close', function () {
      leaveScreen(); launch.focus({ preventScroll: true });
    });
    document.addEventListener('fullscreenchange', function () {
      if (ownsScreen && !document.fullscreenElement && universe.open) universe.close();
    });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.card h3 a');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var hero = document.querySelector('.p-hero .cover'); // từ trang chi tiết sang sản phẩm liên quan
    if (hero) hero.style.viewTransitionName = 'none';
    var img = coverOf(a.closest('.card'));
    if (img) img.style.viewTransitionName = 'cover';
  });
  // Khi trang được khôi phục từ bfcache: xóa tên đã gán lúc bấm (tránh trùng ở lần bấm sau).
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    Array.prototype.forEach.call(document.querySelectorAll('.card .media img'), function (i) { i.style.viewTransitionName = ''; });
  });

  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim().replace(/\s+/g, ' '); };
  function rank(name, key, q) {
    if (!q) return 0;
    if (!key) return Infinity;
    const title = norm(name);
    if (title.includes(q)) return title === q ? 0 : title.startsWith(q) ? 1 : 2;
    const offset = key.indexOf(q);
    if (offset !== -1) return 3 + offset;
    const parts = q.split(/[\s-]+/).filter(Boolean);
    if (parts.length < 2) return Infinity;
    const tokens = new Set(key.split(/[^a-z0-9+#.]+/));
    return parts.every(part => tokens.has(part)) ? 10000 : Infinity;
  }

  var searchDataEl = document.getElementById('pub-search');
  var searchItems = [];
  if (searchDataEl) {
    try { searchItems = searchDataEl.products || JSON.parse(searchDataEl.textContent || '[]'); } catch (e) { searchItems = []; }
  }

  var catalog = document.getElementById('catalog-module');
  if (catalog) {
    import(catalog.href).then(function (mod) {
      mod.initCatalog({ root, still, norm, rank, syncMaxScroll, searchItems });
    }, function () {
      // Không có bộ lọc JS, giữ liên kết danh mục và thẻ sản phẩm.
    });
  }

  // ---- Trang chi tiết: mục lục sáng theo mục đang đọc; nút chính dính đáy chỉ hiện khi nút ở hero đã khuất ----
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  // Giữ focus trong vùng nhìn thấy cả khi thanh đầu trang vừa đổi chiều cao.
  var focusFrame = 0, focusCheck = 0;
  function keepFocusVisible() {
    const el = document.activeElement;
    if (!el || !el.closest('main, footer') || el.closest('dialog, .lightbox, .dock') || !el.matches(':focus-visible')) return;
    const r = el.getBoundingClientRect();
    const toc = document.querySelector('.toc-frame');
    const headerEnd = siteHead ? siteHead.getBoundingClientRect().bottom : 0;
    const top = toc && !el.closest('.toc') && toc.getBoundingClientRect().top <= headerEnd + 12
      ? toc.getBoundingClientRect().bottom : headerEnd;
    const bottom = window.innerHeight - (dock && dock.classList.contains('on') && dock.offsetHeight ? dock.offsetHeight + 18 : 0);
    if (r.height < bottom - top - 12 && (r.top < top + 4 || r.bottom > bottom - 4)) {
      window.scrollBy({ top:Math.round(r.top - top - (bottom - top - r.height) / 2), behavior:'instant' });
    }
  }
  document.addEventListener('focusin', e => {
    if (e.target.closest('.toc a')) e.target.scrollIntoView({ block:'nearest', inline:'center', behavior:'instant' });
    cancelAnimationFrame(focusFrame);
    clearTimeout(focusCheck);
    focusFrame = requestAnimationFrame(keepFocusVisible);
    focusCheck = setTimeout(keepFocusVisible, 280);
  });
  if (tocLinks.length) {
    var tocUl = document.querySelector('.toc ul'), tocBusy = false;
    // Fade mép mục lục cuộn ngang: báo hiệu vẫn còn mục bên trái/phải thay vì cắt cụt chữ.
    var syncTocFade = function () {
      if (!tocUl) return;
      var max = tocUl.scrollWidth - tocUl.clientWidth;
      tocUl.classList.toggle('has-l', max > 4 && tocUl.scrollLeft > 4);
      tocUl.classList.toggle('has-r', max > 4 && tocUl.scrollLeft < max - 4);
    };
    if (tocUl) {
      tocUl.addEventListener('scroll', syncTocFade, { passive: true });
      window.addEventListener('resize', syncTocFade, { passive: true });
      syncTocFade();
    }
    var secs = tocLinks.map(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); return t && (t.closest('section') || t); });
    // Mục đang đọc = mục cuối cùng đã chạm dưới thanh dính (~170px). Đã cuộn tới đáy trang => mục cuối còn thấy
    // (mục ngắn ở cuối trang không bao giờ cuộn lên tới thanh dính được).
    var mark = function () {
      tocBusy = false;
      var cur = -1, boundary = Math.max((siteHead?.offsetHeight || 70) + 100, Math.min(230, innerHeight * .3)), atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
      secs.forEach(function (s, i) { if (!s) return; var r = s.getBoundingClientRect(); if (r.top <= boundary || (atEnd && r.top < root.clientHeight)) cur = i; });
      tocLinks.forEach(function (a, i) {
        if (i !== cur) { a.removeAttribute('aria-current'); return; }
        if (a.getAttribute('aria-current')) return;
        a.setAttribute('aria-current', 'location');
        // Hàng mục lục cuộn ngang (điện thoại): kéo mục đang đọc vào giữa, không đụng tới cuộn dọc của trang
        if (tocUl && !tocUl.contains(document.activeElement) && tocUl.scrollWidth > tocUl.clientWidth) tocUl.scrollTo({ left: a.offsetLeft - (tocUl.clientWidth - a.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
      });
    };
    window.addEventListener('scroll', function () { if (!tocBusy) { tocBusy = true; requestAnimationFrame(mark); } }, { passive: true });
    window.addEventListener('resize', mark, { passive: true });
    mark();
  }
  // Đừng đưa khách dùng điện thoại tới một bộ cài dành cho máy tính.
  const touchMac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1;
  const device = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '').toLowerCase();
  const myOs = /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad|ipod/i.test(navigator.userAgent) || touchMac
    ? 'ios' : /mac/.test(device) ? 'macos' : /linux|x11/.test(device) ? 'linux' : /win/.test(device) ? 'windows' : '';
  const download = document.querySelector('.p-hero .btn.primary[data-ev="download_click"]');
  const dlRows = Array.from(document.querySelectorAll('#tai tbody tr[data-os]'));
  const selectedDownload = dlRows.find(row => row.dataset.os === myOs);
  if (download && dlRows.length && !selectedDownload) {
    const en = root.lang === 'en';
    const trial = document.querySelector('.p-hero .lab-trial') ||
      document.querySelector('.p-hero [href="#sample"]') || document.querySelector('.p-hero [href="#video"]');
    const other = document.querySelector('.p-hero [href="#tai"]');
    const hint = document.querySelector('.p-hero .product-hint');
    if (hint) hint.hidden = true;
    const info = document.querySelector('.build-info');
    if (info) {
      const share = document.createElement('a');
      share.href = '#chia-se';
      share.textContent = en ? 'Copy the link for your computer' : 'Chép liên kết để mở trên máy tính';
      info.replaceChildren(share);
    }
    download.href = '#tai';
    download.removeAttribute('data-ev');
    download.textContent = en ? 'View downloads' : 'Xem bản tải';
    if (other) other.remove();
    if (trial) {
      download.classList.replace('primary', 'ghost');
      trial.classList.replace('ghost', 'primary');
      trial.parentElement.prepend(trial);
    }
    const mobileDock = document.querySelector('.dock .btn');
    if (mobileDock) mobileDock.replaceWith((trial || download).cloneNode(true));
  }
  var dock = document.querySelector('.dock'), heroActions = document.querySelector('.p-hero .actions');
  if (dock && heroActions && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var en = es[0]; dock.classList.toggle('on', !en.isIntersecting && en.boundingClientRect.top < 0);
      if (!dock.classList.contains('ready')) requestAnimationFrame(function () { dock.classList.add('ready'); });
    }).observe(heroActions);
    const occupied = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) occupied.add(entry.target);
        else occupied.delete(entry.target);
      }
      dock.classList.toggle('obstructs', occupied.size > 0);
    });
    document.querySelectorAll('#tai,.product-tools,.share-row').forEach(el => observer.observe(el));
  }

  // ---- Tìm nhanh toàn site (Ctrl+K, nút kính lúp trên header, hoặc phím "/" khi không ở danh mục) ----
  // Đọc dữ liệu nhúng từ <script type="application/json" id="pub-search"> (0 request mạng, giữ nguyên CSP không mở connect-src).
  var openQuickSearch = null;
  var searchBtn = document.querySelector('.site-search-btn');
  if (searchBtn && searchDataEl) {
    if (searchItems.length) {
      searchBtn.hidden = false;
      var dlg = null, pcIn = null, pcList = null, pcEmpty = null, resultStatus = null, activeIdx = 0, visibleItems = [], returnFocus = null;
      var buildModal = function () {
        if (dlg) return;
        // Trang chủ đã có từ khóa và mô tả trên từng thẻ. Đọc một lần khi mở tìm nhanh.
        if (searchItems[0].k == null) {
          var index = new Map(searchItems.map(function (it) { return [it.u, it]; }));
          document.querySelectorAll('.grid.bento > .card[data-k]').forEach(function (card) {
            var item = index.get(card.querySelector('h3 a').href);
            if (!item) return;
            item.k = card.dataset.k;
            var summary = card.querySelector('.card-sum').textContent;
            item.s = summary.length > 90 ? summary.slice(0, 89) + '…' : summary;
          });
        }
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
        resultStatus.textContent = current ? (activeIdx + 1) + ' / ' + visibleItems.length + ' · ' + current.n : pcEmpty.textContent;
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
        dlg.querySelector('.pc-foot').textContent = pcEmpty.hidden ? searchBtn.dataset.hint :
          (root.lang === 'en' ? 'Try a topic, such as “study” or “game”.' : 'Thử tìm theo chủ đề, như “học tập” hoặc “game”.');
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
      };
      openQuickSearch = function () {
        buildModal();
        if (dlg.open) return;
        returnFocus = document.activeElement;
        pcIn.value = ''; activeIdx = 0; renderMatches();
        dlg.showModal(); pcIn.focus();
      };
      searchBtn.addEventListener('click', openQuickSearch);
    }
  }

  // ---- Phím tắt: Ctrl+K mở tìm nhanh; "/" tới ô tìm danh mục (hoặc tìm nhanh trên trang khác); ←/→ sang sản phẩm kế ----
  root.classList.add('kbd-js');
  document.addEventListener('keydown', function (e) {
    if (document.querySelector('dialog[open]')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' && openQuickSearch) {
      e.preventDefault(); openQuickSearch(); return;
    }
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (typing) return;
    if (e.key === '/') {
      var q = document.querySelector('form.search:not([hidden]) input[name="q"]');
      if (q) {
        e.preventDefault();
        q.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
        q.focus({ preventScroll: true }); q.select();
      } else if (openQuickSearch) {
        e.preventDefault(); openQuickSearch();
      }
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey && !currentBox() && !(t.closest && t.closest('.toc'))) {
      var l = document.querySelector(e.key === 'ArrowRight' ? 'a[rel="next"]' : 'a[rel="prev"]');
      if (!l) return;
      e.preventDefault();
      // Có ảnh bìa trong thẻ "tiếp theo" => bay thành ảnh bìa trang sau, giống khi bấm chuột
      var hc = document.querySelector('.p-hero .cover'), img = l.closest('.card') && coverOf(l.closest('.card'));
      if (img) { if (hc) hc.style.viewTransitionName = 'none'; img.style.viewTransitionName = 'cover'; }
      location.href = l.href;
    }
  });

  // ---- Trang /changelog/: lọc dòng thời gian theo nền tảng và sản phẩm ----
  var clTools = document.querySelector('.cl-tools');
  if (clTools) {
    clTools.hidden = false;
    var clPf = '', clSel = document.getElementById('cl-prod');
    var versions = document.getElementById('cl-versions'), result = document.querySelector('.cl-result');
    var clBtns = Array.prototype.slice.call(clTools.querySelectorAll('.st-pill[data-pf]'));
    var clItems = Array.prototype.slice.call(document.querySelectorAll('.cl-item'));
    var clGroups = Array.prototype.slice.call(document.querySelectorAll('.cl-group'));
    function openMonth() {
      var target = document.getElementById(location.hash.slice(1));
      if (target && target.classList.contains('cl-group')) target.open = true;
    }
    openMonth();
    window.addEventListener('hashchange', openMonth);
    var applyCl = function () {
      var prod = clSel ? clSel.value : '';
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
        clBtns.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        applyCl();
      });
    });
    if (clSel) clSel.addEventListener('change', applyCl);
    if (versions) versions.addEventListener('change', applyCl);
    applyCl();
  }

  // ---- Trang chi tiết: tự nhận diện hệ điều hành cho Launch Console khi sản phẩm có nhiều nền tảng ----
  const lc = document.querySelector('.launch-console');
  if (lc && dlRows.length) {
    const row = selectedDownload || dlRows[0];
    const d = row.dataset;
    const name = d.oslabel || d.os;
    if (selectedDownload) {
      const info = document.querySelector('.build-info');
      if (info) info.textContent = [name, d.arch, d.meta, myOs === 'windows' && lc.querySelector('.lc-sign-note')?.textContent].filter(Boolean).join(' · ');
      document.querySelectorAll('.p-hero .btn.primary[data-ev="download_click"], .dock .btn[data-ev="download_click"]').forEach(action => {
        action.href = d.url;
        action.textContent = (root.lang === 'en' ? 'Download for ' : 'Tải cho ') + name;
      });
      lc.querySelector('.lc-kicker').textContent = lc.dataset.osTpl.replace('{os}', name);
    }
    const title = lc.querySelector('.lc-title');
    title.textContent = [name, d.arch, d.ver].join(' · ');
    const beta = row.querySelector('.badge');
    if (beta) title.append(beta.cloneNode(true));
    lc.querySelector('.lc-label').textContent = d.lbl;
    lc.querySelector('.lc-details').textContent = d.meta;
    const signed = lc.querySelector('.lc-sign-note');
    if (signed) signed.hidden = d.os !== 'windows';
    const verified = lc.querySelector('.lc-sha-ok');
    if (verified) verified.hidden = d.sha !== '1';
    lc.querySelector('.dl-cta').href = d.url;
    const checksum = row.querySelector('.sha-cell');
    if (checksum) lc.append(checksum);
    const table = row.closest('.table-wrap');
    row.hidden = true;
    if (dlRows.length === 1) table.hidden = true;
    else {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = table.dataset.options + ' (' + (dlRows.length - 1) + ')';
      table.before(details);
      details.append(summary, table);
    }
  }


  // ---- Sao chép: nút đổi nhãn ("Đã chép") rồi tự về nhãn gốc sau 2 giây. Clipboard API bị chặn/không có
  // (http, quyền, trình duyệt cũ) => bôi chọn sẵn chữ để khách tự nhấn Ctrl+C, và nói đúng như vậy (data-sel). ----
  function flash(el, text) {
    var label = el.querySelector('[aria-live]') || el;
    if (!el.hasAttribute('data-label')) el.setAttribute('data-label', label.textContent);
    label.textContent = text;
    clearTimeout(el._t);
    el._t = setTimeout(function () { label.textContent = el.getAttribute('data-label'); }, 2000);
  }
  function selectText(node) {
    if (node.select) { node.focus(); node.select(); return; }
    var r = document.createRange(); r.selectNodeContents(node);
    var s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  function copy(el, text, target) {
    var fallback = function () { selectText(target); flash(el, el.getAttribute('data-sel') || el.getAttribute('data-done')); };
    if (!navigator.clipboard || !navigator.clipboard.writeText) { fallback(); return; }
    navigator.clipboard.writeText(text).then(function () { flash(el, el.getAttribute('data-done')); }, fallback);
  }
  var share = document.querySelector('.share-btn');
  if (share) {
    share.hidden = false;
    share.addEventListener('click', function () {
      var url = share.getAttribute('data-url'), box = document.getElementById('share-url');
      if (navigator.share) { navigator.share({ title: share.getAttribute('data-title'), url: url }).catch(function () {}); return; }
      copy(share, url, box);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.copy-sha'), function (b) {
    b.hidden = false;
    var code = b.parentNode && b.parentNode.querySelector('.sha');
    if (code && !code.title) code.title = b.getAttribute('data-sha') || '';
    b.addEventListener('click', function () { copy(b, b.getAttribute('data-sha'), code); });
  });

  // Chỉ phiên bản được hiển thị trên thẻ. Stack chi tiết đã có trong Xem nhanh.
  document.querySelectorAll('.card .spec').forEach(function (el) {
    var version = el.textContent.split(' · ', 1)[0];
    if (!/^v\d/i.test(version)) return;
    var pill = document.createElement('span');
    pill.className = 'ver-pill'; pill.textContent = version;
    el.replaceChildren(pill);
  });


  // ---- C4 · Nhật ký "Mission Log": cập nhật khung xem trước dính bên phải khi rê chuột hoặc focus dòng nhật ký ----
  var logGrid = document.querySelector('.log-grid');
  var logStage = logGrid && logGrid.querySelector('.log-stage');
  if (logGrid && logStage) {
    var logItems = Array.prototype.slice.call(logGrid.querySelectorAll('.log > li[data-href]'));
    var sMedia = logStage.querySelector('.log-stage-media'), sMeta = logStage.querySelector('.log-stage-meta');
    var sTitle = logStage.querySelector('.log-stage-title'), sSum = logStage.querySelector('.log-stage-sum');
    var sNote = logStage.querySelector('.log-stage-note'), sGo = logStage.querySelector('.log-stage-go');
    var showLog = function (li) {
      if (!li) return;
      logItems.forEach(function (x) { x.classList.toggle('is-active', x === li); });
      var tone = li.getAttribute('data-tone') || 'blue';
      logStage.className = 'log-stage tone-' + tone;
      var name = li.getAttribute('data-name') || '', cover = li.getAttribute('data-cover') || '';
      if (sMedia) {
        sMedia.textContent = '';
        if (cover) {
          var im = document.createElement('img'); im.src = cover; im.alt = ''; im.decoding = 'async'; im.width = 400; im.height = 225;
          sMedia.appendChild(im);
        } else {
          var tx = document.createElement('div'); tx.className = 'cover-text'; tx.setAttribute('aria-hidden', 'true'); tx.textContent = name.slice(0, 1);
          sMedia.appendChild(tx);
        }
      }
      if (sMeta) {
        sMeta.textContent = '';
        var pf = document.createElement('span'); pf.className = 'badge'; pf.textContent = li.getAttribute('data-pf') || '';
        sMeta.appendChild(pf);
        var ver = li.getAttribute('data-ver');
        if (ver) { var vp = document.createElement('span'); vp.className = 'ver-pill'; vp.textContent = ver; sMeta.appendChild(vp); }
        var tm = document.createElement('time'); tm.setAttribute('datetime', li.getAttribute('data-iso') || ''); tm.textContent = li.getAttribute('data-date') || '';
        sMeta.appendChild(tm);
      }
      if (sTitle) sTitle.textContent = name;
      if (sSum) sSum.textContent = li.getAttribute('data-sum') || '';
      if (sNote) sNote.textContent = li.getAttribute('data-note') || '';
      if (sGo) sGo.href = li.getAttribute('data-href') || '#';
    };
    logItems.forEach(function (li) {
      li.addEventListener('pointerenter', function () { showLog(li); });
      li.addEventListener('focusin', function () { showLog(li); });
    });
  }

  // ---- Ảnh/video lỗi mạng: thay khoảng trống vỡ bằng ô dự phòng gọn (CSS .img-fail), chữ thay thế vẫn ở alt ----
  var imgFail = function (t) {
    t.classList.add('broken');
    var box = t.closest('.media, .thumbs a, .video-poster, .p-hero, .poster-bg, .backdrop, .pn a, .lightbox figure');
    if (box) box.classList.add('img-fail');
  };
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') imgFail(e.target); }, true);
  // Ảnh tải ngay (không lazy) có thể đã lỗi TRƯỚC khi script defer này chạy
  Array.prototype.forEach.call(document.querySelectorAll('img:not([loading="lazy"])'), function (i) { if (i.complete && !i.naturalWidth && i.getAttribute('src')) imgFail(i); });
  document.addEventListener('error', function (e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO') return;
    // video-poster đã quay lại thay trình phát (xử lý ở trên); ghi chú lý do để khách biết vì sao
    requestAnimationFrame(function () {
      var a = document.querySelector('a.video-poster');
      if (a && !a.classList.contains('failed')) { a.classList.add('failed'); var p = a.querySelector('.play'); if (p) p.textContent = a.getAttribute('data-fail') || p.textContent; }
    });
  }, true);
})();
