// DevOrbit · trang công khai · tăng cường tùy chọn (trang vẫn dùng được khi tắt JS)
// - Video: chỉ tạo trình phát SAU khi khách bấm; không autoplay khi mở trang.
// - Lightbox: ←/→ chuyển ảnh, Esc đóng và trả focus về ảnh nhỏ, vuốt trên cảm ứng.
// - Chia sẻ: Web Share API nếu có, dự phòng sao chép URL chuẩn.
// - Trang trí: trường sao canvas, hiện dần khi cuộn, card nghiêng theo chuột, thanh tiến độ (tắt khi giảm chuyển động).
(function () {
  'use strict';
  // ---- Giao diện sáng/tối: lựa chọn đã lưu > cài đặt hệ thống. Tắt JS => giao diện tối mặc định, nút ẩn. ----
  var THEME_KEY = 'devorbit-theme', html = document.documentElement, starsCtl = null, atlasCtl = null;
  const fallback = document.getElementById('missing-en');
  if (fallback) {
    const home = document.querySelector('a.brand').pathname;
    if (location.pathname.startsWith(home + 'en/')) {
      const { title, description, rss } = fallback.dataset;
      html.lang = 'en';
      document.title = title;
      document.querySelectorAll('meta[name="description"], meta[name="twitter:description"], meta[property="og:description"]').forEach(m => { m.content = description; });
      document.querySelectorAll('meta[name="twitter:title"], meta[property="og:title"]').forEach(m => { m.content = title; });
      document.querySelector('meta[property="og:locale"]').content = 'en_US';
      const feed = document.querySelector('link[type="application/rss+xml"]');
      feed.href = new URL('en/feed.xml', document.querySelector('a.brand').href);
      feed.title = rss;
      document.body.replaceChildren(fallback.content);
    } else fallback.remove();
  }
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
  // Nạp kiểu hộp thoại khi khách sắp dùng. Giữ sẵn liên kết gốc nếu tắt JavaScript.
  function prepareDialogs(e) {
    if (e.type === 'keydown') {
      if (e.key !== '/' && !((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) return;
    } else if (!e.target.closest?.('.quick-open,.universe-open,.lib-open,.site-search-btn,.news-open,.catalog-links,.save-star')) return;
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = document.body.dataset.dialogs;
    document.head.append(sheet);
    for (const type of dialogIntents) document.removeEventListener(type, prepareDialogs, true);
  }
  const dialogIntents = ['pointerover', 'pointerdown', 'focusin', 'keydown', 'click'];
  for (const type of dialogIntents) document.addEventListener(type, prepareDialogs, true);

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
  var alternate = document.querySelector('header.site a.lang');
  function revealSection() {
    const section = document.getElementById(location.hash.slice(1));
    const fold = section?.closest('details');
    if (fold) fold.open = true;
    if (location.hash === '#sample') {
      const letter = document.querySelector('.letter-demo');
      if (letter) letter.open = true;
    }
  }
  function preserveSection() {
    revealSection();
    if (alternate) alternate.hash = document.getElementById(location.hash.slice(1)) ? location.hash : '';
  }
  preserveSection();
  window.addEventListener('hashchange', preserveSection);
  // Bấm lại cùng liên kết sau khi gấp mục không phát hashchange.
  document.addEventListener('click', e => {
    if (!location.hash || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (a && a.href === location.href && !a.target) revealSection();
  });

  // ---- Hiệu ứng điện ảnh (chỉ trang trí; tắt hết khi người dùng xin giảm chuyển động) ----
  var root = document.documentElement;
  var connection = navigator.connection;
  var lite = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2) ||
    !!(connection && (connection.saveData || /^(slow-)?2g$/.test(connection.effectiveType)));
  var still = lite || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches);
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (still) root.classList.add('lite');

  // Thanh tiến độ cuộn + thu gọn header + tạm dừng hiệu ứng nghiêng thẻ khi cuộn (không đọc scrollHeight mỗi khung)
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
  var ticking = false, resizeRaf = 0, maxScroll = 0, cachedScrollY = 0, isScrolling = false, scrollStopT = 0;
  var lastUserAct = Date.now(), IDLE_SLEEP_MS = 15000, idleT = 0;
  var syncMaxScroll = function () { maxScroll = Math.max(0, root.scrollHeight - root.clientHeight); };
  var scheduleMaxScroll = function () {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(function () { resizeRaf = 0; syncMaxScroll(); });
  };
  var armIdle = function () {
    if (still) return;
    clearTimeout(idleT);
    root.classList.remove('idle');
    if (!isScrolling) idleT = setTimeout(function () { root.classList.add('idle'); }, IDLE_SLEEP_MS);
  };
  var wakeActiveCanvas = function () {
    lastUserAct = Date.now();
    armIdle();
    if (isLight()) { if (atlasCtl) atlasCtl.wake(); }
    else { if (starsCtl) starsCtl.wake(); }
  };
  armIdle();
  function onScroll() {
    cachedScrollY = window.scrollY || root.scrollTop || 0;
    if (!isScrolling) {
      isScrolling = true;
      root.classList.add('is-scrolling');
      if (hotCard) pointAt(null);
      wakeActiveCanvas();
    } else lastUserAct = Date.now();
    clearTimeout(scrollStopT);
    scrollStopT = setTimeout(function () {
      isScrolling = false; root.classList.remove('is-scrolling'); armIdle();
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
  window.addEventListener('resize', scheduleMaxScroll, { passive: true });
  window.addEventListener('load', syncMaxScroll, { once: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  // Đọc vị trí cuộn sau khung vẽ đầu. Đọc ngay khi script chạy ép trình duyệt layout cả trang sớm,
  // rồi phải layout lại sau khi script sửa DOM.
  requestAnimationFrame(function () {
    setTimeout(function () {
      syncMaxScroll();
      if ((window.scrollY || root.scrollTop || 0) > 0) onScroll();
    }, 0);
  });

  // Nút "Về đầu trang ↑": cuộn mượt lên top=0, không giữ #top trên URL (khi tắt JS, <body id="top"> + href="#top" tự xử lý)
  document.addEventListener('click', function (e) {
    var topBtn = e.target.closest && e.target.closest('a.to-top');
    if (!topBtn) return;
    e.preventDefault();
    document.querySelector('main')?.focus({ preventScroll:true });
    requestAnimationFrame(function () { window.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' }); });
    if (location.hash) {
      history.replaceState(history.state, '', location.pathname + location.search);
      preserveSection();
    }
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
      // Cuộn dưới con trỏ đứng yên cũng phát pointerover. Chỉ đổi góc và ánh nền khi chuột di chuyển.
      var pointAt = function (c) {
        if (c === hotCard) return;
        if (hotCard) {
          hotCard.classList.remove('tilting');
          hotCard.style.removeProperty('--rx');
          hotCard.style.removeProperty('--ry');
        }
        hotCard = c;
        hotRect = c ? c.getBoundingClientRect() : null;
        if (c) c.classList.add('tilting');
        if (glow) glow(c);
      };
      document.addEventListener('pointerout', function (e) {
        if (hotCard && !hotCard.contains(e.relatedTarget)) pointAt(null);
      }, { passive: true });
      document.addEventListener('pointermove', function (e) {
        if (isScrolling) return;
        pointAt(cardOf(e));
        pmX = e.clientX; pmY = e.clientY;
        if (Date.now() - lastUserAct > 2000) wakeActiveCanvas();
        if (!pmRaf && (hotCard || (hero && heroInView))) pmRaf = requestAnimationFrame(flushPointer);
      }, { passive: true });
    }
    document.addEventListener('keydown', wakeActiveCanvas, { passive: true });

    // Ánh nền ửng theo tông thẻ đang rê chuột / focus (đổi bằng opacity GPU, cache --tone theo thẻ để tránh getComputedStyle lặp lại)
    var cardOf = function (e) { var c = e.target.closest && e.target.closest('.card'); return c && !c.hidden ? c : null; };
    if (cosmos) {
      var lit = null, toneCache = new WeakMap();
      var glow = function (c) {
        if (c === lit) return; lit = c;
        if (!c) { cosmos.classList.remove('amb-on'); return; }
        var t = toneCache.get(c);
        if (t === undefined) {
          t = getComputedStyle(c).getPropertyValue('--tone').trim();
          toneCache.set(c, t);
        }
        if (t) cosmos.style.setProperty('--amb-rgb', t);
        cosmos.classList.add('amb-on');
      };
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
      if (clip && !button.hasAttribute('data-click-only') && !still && finePointer) {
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
        art.classList.remove('img-fail');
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
          v.addEventListener('error', function () {
            v.remove();
            if (cover && !art.children.length) art.appendChild((cover.closest('picture') || cover).cloneNode(true));
          });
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
      const item = homeItems.get(opt.value);
      universe.querySelector('.eyebrow').textContent = item ? item.pf + ' · ' + item.st : '';
      universe.querySelector('.preview-summary').textContent = item?.summary || '';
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
      if (ownsScreen && !document.fullscreenElement && universe.open) {
        if (quick && quick.open) quick.close();
        universe.close();
      }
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
    if (/^(ai|it|ui|ux|vr|ar)$/.test(q) && !key.split(/[^a-z0-9]+/).includes(q)) return Infinity;
    if (title.includes(q)) return title === q ? 0 : title.startsWith(q) ? 1 : 2;
    const offset = key.indexOf(q);
    if (offset !== -1) return 3 + offset;
    const phrase = q.includes('-') ? key.indexOf(q.replace(/-/g, ' ')) : -1;
    if (phrase !== -1) return 3 + phrase;
    // Sau “ ; ” là văn xuôi. Chỉ ghép từ rời trong tên và các trường đã biên tập.
    if (!/[\s-]/.test(q)) return Infinity;
    const parts = [...new Set(q.split(/[\s-]+/).filter(Boolean))];
    if (parts.length < 2) return Infinity;
    const tokens = new Set(key.split(' ; ', 1)[0].split(/[^a-z0-9+#.]+/));
    return parts.every(word => tokens.has(word)) ? 10000 : Infinity;
  }

  // Chỉ gợi ý dự án có mặt trong danh sách đang mở. Không yêu cầu tải thêm chỉ mục.
  function suggest(container, items, choose) {
    const topics = [
      ['linh-lam-english', 'Học từ vựng', 'Learn English'],
      ['our-little-universe', 'Lá thư', 'Love letter'],
      ['piewheel', 'Menu chuột', 'Radial menu'],
      ['night-bus-express', 'Game co-op', 'Co-op game'],
      ['voice-studio', 'Đổi giọng', 'Voice changer'],
      ['desktop-pet', 'Thú cưng', 'Virtual pet']
    ];
    const available = new Set(items.map(item => item.id));
    const labels = [];
    for (const [id, vi, en] of topics) {
      if (available.delete(id)) labels.push(root.lang === 'en' ? en : vi);
    }
    for (const item of items) {
      if (labels.length >= 3) break;
      if (available.has(item.id)) labels.push(item.n);
    }
    const group = document.createElement('span');
    group.className = 'search-ideas';
    for (const label of labels.slice(0, 3)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'st-pill'; b.textContent = label;
      b.addEventListener('click', () => choose(label));
      group.append(b);
    }
    container.append(group);
  }

  var searchDataEl = document.getElementById('pub-search');
  var searchItems = [];
  if (searchDataEl) {
    try { searchItems = searchDataEl.products || JSON.parse(searchDataEl.textContent || '[]'); } catch (e) { searchItems = []; }
  }

  // Cả bản đồ, quỹ đạo và ô tìm dùng chung dữ liệu đã có trên thẻ trang chủ.
  const homeItems = new Map();
  if (searchItems.length && searchItems[0].k == null) {
    for (const p of searchItems) homeItems.set(p.u, p);
    document.querySelectorAll('.grid.bento > .card[data-k]').forEach(card => {
      const p = homeItems.get(card.querySelector('h3 a').href);
      if (!p) return;
      p.k = card.dataset.k;
      p.summary = card.querySelector('.card-sum').textContent;
      p.s = p.summary.length > 90 ? p.summary.slice(0, 89) + '…' : p.summary;
    });
  }

  var catalog = document.getElementById('catalog-module');
  if (catalog) {
    import(catalog.href).then(function (mod) {
      mod.initCatalog({ root, still, norm, rank, suggest, syncMaxScroll, searchItems, homeItems });
    }, function () {
      // Không có bộ lọc JS, giữ liên kết danh mục và thẻ sản phẩm.
    });
  }

  const dock = document.querySelector('.dock');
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
  // ---- Tìm nhanh toàn site (Ctrl+K, nút kính lúp trên header, hoặc phím "/" khi không ở danh mục) ----
  // Đọc dữ liệu nhúng từ <script type="application/json" id="pub-search"> (0 request mạng, giữ nguyên CSP không mở connect-src).
  var openQuickSearch = null;
  var searchBtn = document.querySelector('.site-search-btn');
  if (searchBtn && searchDataEl) {
    if (searchItems.length) {
      searchBtn.hidden = false;
      let open, loading;
      openQuickSearch = async function () {
        if (loading) return;
        if (!open) {
          loading = true;
          try {
            const cmd = await import(document.body.dataset.command);
            open = cmd.createSearch({ searchBtn, searchItems, norm, rank, suggest });
          } catch {
            const input = document.querySelector('form.search input[name=q]');
            if (input) input.focus();
            else location.href = document.querySelector('.brand').href + '#danh-muc';
            return;
          } finally { loading = false; }
        }
        if (!document.querySelector('dialog[open],.lightbox:target')) open();
      };
      searchBtn.addEventListener('click', openQuickSearch);
    }
  }

  // ---- Phím tắt: Ctrl+K mở tìm nhanh; "/" tới ô tìm danh mục (hoặc tìm nhanh trên trang khác); ←/→ sang sản phẩm kế ----
  root.classList.add('kbd-js');
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.isComposing || !['/', 'k', 'K', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    if (document.querySelector('.lightbox:target,dialog[open]')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' && openQuickSearch) {
      e.preventDefault(); openQuickSearch(); return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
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
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey) {
      if (t.closest('video, audio, button, summary, [role="slider"], [role="button"], .toc, .thumbs, .product-sample, .lab-stage')) return;
      var l = document.querySelector(e.key === 'ArrowRight' ? 'a[rel="next"]' : 'a[rel="prev"]');
      if (!l) return;
      e.preventDefault();
      // Có ảnh bìa trong thẻ "tiếp theo" => bay thành ảnh bìa trang sau, giống khi bấm chuột
      var hc = document.querySelector('.p-hero .cover'), img = l.closest('.card') && coverOf(l.closest('.card'));
      if (img) { if (hc) hc.style.viewTransitionName = 'none'; img.style.viewTransitionName = 'cover'; }
      location.href = l.href;
    }
  });

  const updates = document.getElementById('updates-module');
  if (updates) import(updates.href).then(m => m.initUpdates({ alternate, syncMaxScroll }), () => {});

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
        sMedia.classList.remove('img-fail');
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

  // ---- Ảnh lỗi mạng: thay khoảng trống vỡ bằng ô dự phòng gọn (CSS .img-fail), chữ thay thế vẫn ở alt ----
  var imgFail = function (t) {
    t.classList.add('broken');
    var box = t.closest('.media, .thumbs a, .video-poster, .p-hero, .poster-bg, .backdrop, .pn a, .lightbox figure, .nf-media, .log-stage-media, .log-mini, .preview-art');
    if (box) box.classList.add('img-fail');
  };
  document.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'IMG') imgFail(e.target); }, true);
  // Ảnh tải ngay (không lazy) có thể đã lỗi TRƯỚC khi script defer này chạy
  Array.prototype.forEach.call(document.querySelectorAll('img:not([loading="lazy"])'), function (i) { if (i.complete && !i.naturalWidth && i.getAttribute('src')) imgFail(i); });
})();
