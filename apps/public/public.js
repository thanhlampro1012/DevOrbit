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
      var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && document.startViewTransition) {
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
  // tiêu đề, trang dẫn tới, cỡ màn hình — không cookie, không định danh. Bỏ qua khi khách bật DNT/GPC hoặc chạy trên máy local.
  // Trình duyệt tự động gửi kèm b=153 để GoatCounter loại khỏi thống kê (như count.js chính thức).
  var gc = document.body.getAttribute('data-gc');
  function countView() {
    if (!gc || optOut || /^(localhost|127\.|\[::1\]$)/.test(location.hostname)) return;
    var q = { p: location.pathname, t: document.title, r: document.referrer, s: [screen.width, screen.height, window.devicePixelRatio || 1].join(','), rnd: Math.random().toString(36).slice(2, 8) };
    if (navigator.webdriver) q.b = 153;
    try { new Image().src = gc + '?' + new URLSearchParams(q).toString(); } catch (x) { /* đo lường không được làm hỏng trang */ }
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

  function currentBox() {
    var id = location.hash.slice(1);
    var el = id && document.getElementById(id);
    return el && el.classList.contains('lightbox') ? el : null;
  }
  // location.replace cập nhật :target (history.replaceState thì không) và không thêm mục lịch sử:
  // xem 10 ảnh rồi bấm Back => về trang trước ngay, không phải lùi qua từng ảnh.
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
    var box = currentBox(); if (box) { var c = box.querySelector('.lb-close'); if (c) c.focus(); }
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
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Máy yếu (≤ 4 luồng) hoặc khách bật Tiết kiệm dữ liệu: nền tĩnh — trời sao vẽ 1 khung, không hạt phim, không parallax.
  var lite = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) || !!(navigator.connection && navigator.connection.saveData);
  if (lite) root.classList.add('lite');

  // Thanh tiến độ cuộn + thu gọn header + tạm dừng canvas/hover khi đang cuộn nhanh (không đọc scrollHeight mỗi khung)
  var bar = document.querySelector('.progress'), siteHead = document.querySelector('header.site');
  var ticking = false, maxScroll = 0, cachedScrollY = window.scrollY || 0, isScrolling = false, scrollStopT = 0;
  var lastUserAct = Date.now(), IDLE_SLEEP_MS = 15000, idleT = 0;
  var syncMaxScroll = function () { maxScroll = Math.max(0, root.scrollHeight - root.clientHeight); };
  var armIdle = function () {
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
    }, 180);
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      if (bar) bar.style.setProperty('--p', maxScroll > 0 ? Math.min(1, cachedScrollY / maxScroll).toFixed(4) : 0);
      if (siteHead) siteHead.classList.toggle('scrolled', cachedScrollY > 36);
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
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    if (location.hash === '#top') history.replaceState(history.state, '', location.pathname + location.search);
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
        if (hero && heroInView && !lite) {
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
        if (!pmRaf && (hotCard || (hero && heroInView && !lite))) pmRaf = requestAnimationFrame(flushPointer);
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

    // Thiên hà tối: cấp phát LƯỜI (chỉ tạo khi ở Dark), giới hạn DPR <= 1.25 (giảm >60% VRAM), gom lô sao theo màu,
    // vẽ sẵn sprite quầng sao sáng (0 cấp phát GC/khung), chạy ~18fps, tự tạm dừng khi cuộn hoặc nhàn rỗi > 15 giây.
    starsCtl = (function () {
      if (!cosmos || !document.createElement('canvas').getContext) return null;
      var COL = ['205,217,229', '160,196,250', '185,155,240', '255,214,170'];
      var cv = null, g = null, sky = null, sg = null, sprites = null;
      var stars = [], W = 0, H = 0, dpr = 1, meteor = null, last = 0, looping = false, tickT = 0, rafId = 0, warped = false, warp = 0, warpFrom = 0;
      var gauss = function () { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; };
      var buildSprites = function () {
        if (sprites) return;
        sprites = COL.map(function (c) {
          var s = document.createElement('canvas'); s.width = 24; s.height = 24;
          var x = s.getContext('2d');
          var hg = x.createRadialGradient(12, 12, 0, 12, 12, 11);
          hg.addColorStop(0, 'rgba(' + c + ',.85)'); hg.addColorStop(0.28, 'rgba(' + c + ',.32)'); hg.addColorStop(1, 'rgba(' + c + ',0)');
          x.fillStyle = hg; x.fillRect(0, 0, 24, 24);
          x.strokeStyle = 'rgba(' + c + ',.6)'; x.lineWidth = 0.8;
          x.beginPath(); x.moveTo(2, 12); x.lineTo(22, 12); x.moveTo(12, 2); x.lineTo(12, 22); x.stroke();
          return s;
        });
      };
      var paintSky = function () {
        // Dải ngân hà nền mềm: vẽ ở tỉ lệ 0.75x (không khác bằng mắt thường nhưng tiết kiệm ~86% VRAM)
        var sScale = 0.75;
        sky.width = Math.max(1, Math.round(W * sScale)); sky.height = Math.max(1, Math.round(H * sScale));
        sg.setTransform(sScale, 0, 0, sScale, 0, 0);
        var ang = -0.42, len = Math.hypot(W, H), cx = W * 0.5, cy = H * 0.52, ux = Math.cos(ang), uy = Math.sin(ang), wd = Math.max(W, H) * 0.11;
        sg.save(); sg.translate(cx, cy); sg.rotate(ang);
        var band = sg.createLinearGradient(0, -wd * 2.2, 0, wd * 2.2);
        band.addColorStop(0, 'rgba(83,155,245,0)'); band.addColorStop(0.42, 'rgba(120,150,230,.07)'); band.addColorStop(0.5, 'rgba(190,200,240,.11)');
        band.addColorStop(0.58, 'rgba(152,110,226,.07)'); band.addColorStop(1, 'rgba(152,110,226,0)');
        sg.fillStyle = band; sg.fillRect(-len / 2, -wd * 2.2, len, wd * 4.4); sg.restore();
        var clouds = [['152,110,226', .2], ['83,155,245', .18], ['219,97,162', .11], ['87,171,190', .09], ['152,110,226', .14]];
        for (var c = 0; c < clouds.length; c++) {
          var t = (c / (clouds.length - 1) - 0.5) * 0.85 * len, off = gauss() * wd * 0.55, r = wd * (1.1 + Math.random() * 1.1);
          var x = cx + ux * t - uy * off, y = cy + uy * t + ux * off, rg = sg.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, 'rgba(' + clouds[c][0] + ',' + clouds[c][1] + ')'); rg.addColorStop(1, 'rgba(' + clouds[c][0] + ',0)');
          sg.fillStyle = rg; sg.fillRect(x - r, y - r, r * 2, r * 2);
        }
        var n = Math.min(1400, Math.round(W * H / 850));
        for (var i = 0; i < n; i++) {
          var tt = (Math.random() - 0.5) * len, o = gauss() * wd * 1.05, px = cx + ux * tt - uy * o, py = cy + uy * tt + ux * o;
          sg.fillStyle = 'rgba(' + COL[i % COL.length] + ',' + (0.14 + Math.random() * 0.36) * (1 - Math.min(1, Math.abs(o) / (wd * 2))) + ')';
          sg.fillRect(px, py, Math.random() < 0.85 ? 0.9 : 1.5, Math.random() < 0.85 ? 0.9 : 1.5);
        }
      };
      var resize = function () {
        if (!cv) return;
        dpr = Math.min(window.devicePixelRatio || 1, 1.25); W = innerWidth; H = innerHeight;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.min(240, Math.round(W * H / 5800)); stars = [];
        for (var i = 0; i < n; i++) {
          var z = Math.random() * 0.8 + 0.2;
          stars.push({ x: Math.random() * W, y: Math.random() * H, z: z, t: Math.random() * 6.28, s: Math.random() * 0.018 + 0.005,
            ci: (Math.random() * COL.length) | 0, big: z > 0.96 });
        }
        paintSky();
      };
      var drawFrame = function (dt, now) {
        g.clearRect(0, 0, W, H);
        var w = 0;
        if (warp) { if (!warpFrom) warpFrom = now; var p = Math.min(1, (now - warpFrom) / 1100); w = Math.pow(1 - p, 3); if (p >= 1) warp = 0; }
        if (w < 0.99) { g.globalAlpha = 1 - w; g.drawImage(sky, 0, 0, W, H); g.globalAlpha = 1; }
        var sy = cachedScrollY, cx = W / 2, cy = H * 0.45;
        if (w > 0.01) {
          for (var i = 0; i < stars.length; i++) {
            var s = stars[i], y = ((s.y - sy * s.z * 0.14) % H + H) % H, dx = s.x - cx, dy = y - cy, k = 1 - w * 0.58;
            var x2 = cx + dx * k, y2 = cy + dy * k;
            g.strokeStyle = 'rgba(' + COL[s.ci] + ',.75)'; g.lineWidth = s.z * 1.3;
            g.beginPath(); g.moveTo(x2 - dx * w * 0.32 * s.z, y2 - dy * w * 0.32 * s.z); g.lineTo(x2, y2); g.stroke();
          }
          return;
        }
        // Gom lô vẽ sao thường theo 4 màu bằng fillRect (nhanh hơn 5-8 lần so với hàng trăm arc+fill rời rạc)
        for (var c = 0; c < COL.length; c++) {
          g.fillStyle = 'rgba(' + COL[c] + ',.78)';
          for (var j = 0; j < stars.length; j++) {
            var st = stars[j];
            if (st.ci !== c) continue;
            st.x -= st.z * dt * 0.005; if (st.x < -2) st.x = W + 2;
            st.t += st.s * dt * 0.05;
            var sy2 = ((st.y - sy * st.z * 0.14) % H + H) % H;
            if (st.big) {
              var sz = 14 + 6 * Math.abs(Math.sin(st.t));
              g.drawImage(sprites[c], st.x - sz / 2, sy2 - sz / 2, sz, sz);
            } else {
              var r = st.z * 2.1;
              g.fillRect(st.x, sy2, r, r);
            }
          }
        }
        if (!meteor && Math.random() < 0.003) meteor = { x: Math.random() * W * 0.8 + W * 0.2, y: Math.random() * H * 0.45, l: 0 };
        if (meteor) {
          meteor.l += dt * 0.85; var mx = meteor.x - meteor.l, my = meteor.y + meteor.l * 0.45;
          g.strokeStyle = 'rgba(180,210,255,.78)'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 140, my - 63); g.stroke();
          if (meteor.l > W * 0.65) meteor = null;
        }
      };
      var scheduleNext = function () {
        if (!looping) return;
        if (warp) { rafId = requestAnimationFrame(frame); return; }
        // Không giữ rAF ở 60–144Hz: chờ 65ms (~15fps) rồi mới gọi rAF => luồng chính ngủ hoàn toàn giữa các khung
        tickT = setTimeout(function () { tickT = 0; if (looping) rafId = requestAnimationFrame(frame); }, 65);
      };
      var frame = function (now) {
        rafId = 0;
        if (document.hidden || isLight() || isScrolling || (!warp && Date.now() - lastUserAct > IDLE_SLEEP_MS)) { looping = false; return; }
        var dt = Math.min(90, now - (last || now)); last = now;
        drawFrame(dt, now);
        if (lite) { looping = false; return; }
        scheduleNext();
      };
      var on = function () {
        if (isLight()) return;
        if (!cv) {
          cv = document.createElement('canvas'); g = cv.getContext('2d');
          sky = document.createElement('canvas'); sg = sky.getContext('2d');
          buildSprites();
          cosmos.insertBefore(cv, cosmos.firstChild);
          resize();
          window.addEventListener('resize', function () { if (cv && !isLight()) { resize(); drawFrame(0, performance.now()); } }, { passive: true });
          document.addEventListener('visibilitychange', function () { if (!document.hidden && !isLight()) wake(); });
        } else if (!cv.width || cv.width < 4) resize();
        if (!warped) {
          warped = true;
          try { if (hero && !lite && innerWidth >= 760 && !sessionStorage.getItem('warped')) { warp = 1; sessionStorage.setItem('warped', '1'); } } catch (e) { /* riêng tư */ }
        }
        drawFrame(0, performance.now());
        if (!lite && !looping) { looping = true; last = 0; scheduleNext(); }
      };
      var wake = function () {
        if (!cv || isLight() || document.hidden || isScrolling || lite) return;
        if (!looping) { looping = true; last = 0; scheduleNext(); }
      };
      var sleep = function (release) {
        looping = false; clearTimeout(tickT); tickT = 0; cancelAnimationFrame(rafId); rafId = 0;
        if (release && cv) { cv.width = 0; cv.height = 0; if (sky) { sky.width = 0; sky.height = 0; } }
      };
      return { on: on, wake: wake, sleep: sleep };
    })();
    if (starsCtl && !isLight()) {
      var idleStart = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 180); })(starsCtl.on, { timeout: 1200 }); };
      if (hero) requestAnimationFrame(starsCtl.on);
      else if (document.readyState === 'complete') idleStart(); else window.addEventListener('load', idleStart, { once: true });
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
    var quickTrigger;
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
      var stop = function () { clearTimeout(hoverTimer); stopClip(playing); playing = null; };
      button.hidden = false;
      if (clip && !still && !(navigator.connection && navigator.connection.saveData) && matchMedia('(hover:hover) and (pointer:fine)').matches) {
        card.addEventListener('pointerenter', function (e) {
          if (e.pointerType === 'touch' || quick.open) return;
          stop();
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
        document.addEventListener('visibilitychange', stop);
      }
      button.addEventListener('click', function () {
        stop();
        var art = quick.querySelector('.preview-art'), cover = coverOf(card);
        art.replaceChildren();
        if (cover) art.appendChild(cover.closest('picture') ? cover.closest('picture').cloneNode(true) : cover.cloneNode(true));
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
  // Chuyển cảnh bị trình duyệt bỏ qua => cả 3 promise reject; đánh dấu đã xử lý để không thành lỗi console.
  // pagereveal/pageswap (chuyển giữa 2 trang) nằm ở theme.js: có mặt trước lần vẽ đầu mà public.js không phải chặn vẽ.
  function quiet(vt) { [vt.ready, vt.updateCallbackDone, vt.finished].forEach(function (p) { if (p) p.catch(function () {}); }); }
  // Khi trang được khôi phục từ bfcache: xóa tên đã gán lúc bấm (tránh trùng ở lần bấm sau).
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    Array.prototype.forEach.call(document.querySelectorAll('.card .media img'), function (i) { i.style.viewTransitionName = ''; });
  });

  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'); };

  // ---- Tìm sản phẩm ngay trên trang + lọc trạng thái + sắp xếp (cả bản tĩnh GitHub Pages) ----
  // Lọc theo data-k (máy chủ đã bỏ dấu sẵn) => "tom tat" khớp "tóm tắt". URL giữ ?q= để gửi link/tải lại vẫn đúng.
  var form = document.querySelector('form.search[data-live]');
  if (form) {
    var input = form.querySelector('input[name="q"]');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.grid > .card[data-k]'));
    var gridEl = cards[0] && cards[0].parentElement;
    var count = document.querySelector('.count[data-total]'), empty = document.querySelector('.empty');
    var pinnedNote = document.querySelector('.pinned-note');
    var filterLinks = document.querySelectorAll('.filters a');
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
    var cardMeta = function (c) { var a = c.querySelector('h3 > a'); return a ? a.dataset : {}; };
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
          now();
        });
        activeChipsEl.appendChild(btn);
      });
    };
    var update = function () {
      var raw = input.value.trim().slice(0, 80), q = norm(raw), n = 0;
      var sortMode = sortSel ? sortSel.value : 'default';
      var needVal = needSel ? needSel.value : '';
      var hasActiveFilter = !!(q || activeStatus || needVal || sortMode !== 'default');
      if (gridEl && cards.length > 1) {
        var ordered = cards.slice().sort(function (a, b) {
          var ma = cardMeta(a), mb = cardMeta(b);
          if (sortMode === 'updated') return (mb.upd || '').localeCompare(ma.upd || '') || Number(ma.ord || 0) - Number(mb.ord || 0);
          if (sortMode === 'name') return (ma.name || '').localeCompare(mb.name || '', document.documentElement.lang || 'vi');
          return Number(ma.ord || 0) - Number(mb.ord || 0);
        });
        ordered.forEach(function (c) { gridEl.appendChild(c); });
      }
      var bySt = {}, byNeed = {};
      cards.forEach(function (c) {
        var m = cardMeta(c);
        var matchQ = !q || c.getAttribute('data-k').indexOf(q) >= 0;
        var matchSt = !activeStatus || m.st === activeStatus;
        var matchNeed = !needVal || m.need === needVal;
        if (matchQ && matchNeed) { bySt[m.st] = (bySt[m.st] || 0) + 1; bySt[''] = (bySt[''] || 0) + 1; }
        if (matchQ && matchSt) { byNeed[m.need] = (byNeed[m.need] || 0) + 1; byNeed[''] = (byNeed[''] || 0) + 1; }
        var on = matchQ && matchSt && matchNeed;
        c.hidden = !on;
        if (on) n++;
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
      if (count) count.textContent = n + ' / ' + count.getAttribute('data-total') + ' ' + (count.getAttribute('data-unit') || 'sản phẩm');
      if (empty) empty.hidden = n > 0;
      renderActiveChips();
      syncDrawer();
      syncMaxScroll();
      var u = new URL(location.href);
      if (raw) u.searchParams.set('q', raw); else u.searchParams.delete('q');
      if (needVal) u.searchParams.set('need', needVal); else u.searchParams.delete('need');
      if (activeStatus) u.searchParams.set('st', activeStatus); else u.searchParams.delete('st');
      if (u.href !== location.href) history.replaceState(history.state, '', u);
      // Chuyển nền tảng giữ vị trí #danh-muc, hiển thị số kết quả khớp nhu cầu hiện tại và tránh kẹt 0 kết quả
      Array.prototype.forEach.call(filterLinks, function (a) {
        var l = new URL(a.href);
        if (raw) l.searchParams.set('q', raw); else l.searchParams.delete('q');
        var needsMap = null;
        try { needsMap = JSON.parse(a.getAttribute('data-pf-needs') || 'null'); } catch (e) { needsMap = null; }
        var pfCount = Number(a.getAttribute('data-pf-total') || 0);
        if (needVal && needsMap) {
          pfCount = Number(needsMap[needVal] || 0);
          // Nếu nền tảng đích có sản phẩm khớp nhu cầu này thì giữ need; nếu = 0 thì vẫn báo (0) và không giữ filter xung đột để tránh trang trắng bất ngờ
          if (pfCount > 0) l.searchParams.set('need', needVal); else l.searchParams.delete('need');
        } else l.searchParams.delete('need');
        l.hash = 'danh-muc';
        a.href = l.href;
        var cntEl = a.querySelector('.f-cnt');
        if (cntEl) cntEl.textContent = '(' + pfCount + ')';
        a.classList.toggle('is-zero', !!(needVal && pfCount === 0));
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
    if (input.value || activeStatus || (needSel && needSel.value)) update();
    else {
      // Đảm bảo link bộ lọc nền tảng luôn mang #danh-muc khi chuyển trang (giữ đúng vị trí cuộn, không đưa về đầu trang)
      Array.prototype.forEach.call(filterLinks, function (a) {
        var l = new URL(a.href); l.hash = 'danh-muc'; a.href = l.href;
      });
      syncDrawer();
    }
    sync();
  }

  // ---- Trang chi tiết: mục lục sáng theo mục đang đọc; nút chính dính đáy chỉ hiện khi nút ở hero đã khuất ----
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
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
      var cur = -1, atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
      secs.forEach(function (s, i) { if (!s) return; var r = s.getBoundingClientRect(); if (r.top <= 170 || (atEnd && r.top < root.clientHeight)) cur = i; });
      tocLinks.forEach(function (a, i) {
        if (i !== cur) { a.removeAttribute('aria-current'); return; }
        if (a.getAttribute('aria-current')) return;
        a.setAttribute('aria-current', 'location');
        // Hàng mục lục cuộn ngang (điện thoại): kéo mục đang đọc vào giữa, không đụng tới cuộn dọc của trang
        if (tocUl && tocUl.scrollWidth > tocUl.clientWidth) tocUl.scrollTo({ left: a.offsetLeft - (tocUl.clientWidth - a.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
      });
    };
    window.addEventListener('scroll', function () { if (!tocBusy) { tocBusy = true; requestAnimationFrame(mark); } }, { passive: true });
    window.addEventListener('resize', mark, { passive: true });
    mark();
  }
  var dock = document.querySelector('.dock'), heroActions = document.querySelector('.p-hero .actions');
  if (dock && heroActions && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      var en = es[0]; dock.classList.toggle('on', !en.isIntersecting && en.boundingClientRect.top < 0);
      if (!dock.classList.contains('ready')) requestAnimationFrame(function () { dock.classList.add('ready'); });
    }).observe(heroActions);
  }

  // ---- Tìm nhanh toàn site (Ctrl+K, nút kính lúp trên header, hoặc phím "/" khi không ở danh mục) ----
  // Đọc dữ liệu nhúng từ <script type="application/json" id="pub-search"> (0 request mạng, giữ nguyên CSP không mở connect-src).
  var openQuickSearch = null;
  var searchBtn = document.querySelector('.site-search-btn');
  var searchDataEl = document.getElementById('pub-search');
  if (searchBtn && searchDataEl) {
    var searchItems = [];
    try { searchItems = JSON.parse(searchDataEl.textContent || '[]'); } catch (e) { searchItems = []; }
    if (searchItems.length) {
      searchBtn.hidden = false;
      var dlg = null, pcIn = null, pcList = null, pcEmpty = null, activeIdx = 0, visibleItems = [], returnFocus = null;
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
        pcList = document.createElement('ul'); pcList.className = 'pc-list'; pcList.setAttribute('role', 'listbox');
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
          if (!visibleItems.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = (activeIdx + 1) % visibleItems.length; markActive(); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = (activeIdx - 1 + visibleItems.length) % visibleItems.length; markActive(); }
          else if (e.key === 'Enter') { e.preventDefault(); var cur = visibleItems[activeIdx]; if (cur) location.href = cur.u; }
        });
      };
      var markActive = function () {
        Array.prototype.forEach.call(pcList.children, function (li, idx) {
          li.classList.toggle('is-on', idx === activeIdx);
          if (idx === activeIdx && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
        });
      };
      var renderMatches = function () {
        var q = norm(pcIn.value.trim());
        visibleItems = q ? searchItems.filter(function (it) { return it.k.indexOf(q) >= 0; }) : searchItems;
        pcList.textContent = '';
        pcEmpty.hidden = visibleItems.length > 0;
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
          li.addEventListener('pointerenter', function () { activeIdx = idx; markActive(); });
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
    if (document.querySelector('.library[open], .universe[open], .preview-dialog[open]')) return;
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
    var applyCl = function () {
      var prod = clSel ? clSel.value : '';
      var total = 0;
      clItems.forEach(function (li) {
        var ok = (!clPf || li.getAttribute('data-pf') === clPf) && (!prod || li.getAttribute('data-slug') === prod);
        li.hidden = !ok || (versions && versions.checked && !li.hasAttribute('data-versioned'));
        if (!li.hidden) total++;
      });
      clGroups.forEach(function (g) { g.hidden = !g.querySelector('.cl-item:not([hidden])'); });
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
  var lc = document.querySelector('.launch-console[data-os-tpl]');
  if (lc) {
    var dlRows = Array.prototype.slice.call(document.querySelectorAll('#tai tbody tr[data-os]'));
    var distinctOs = {};
    dlRows.forEach(function (r) { distinctOs[r.getAttribute('data-os')] = 1; });
    if (Object.keys(distinctOs).length >= 2) {
      var ua = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || '').toLowerCase();
      var myOs = /android/.test(ua) ? 'android' : /iphone|ipad|ipod/.test(ua) ? 'ios' : /mac/.test(ua) ? 'macos' : /linux|x11/.test(ua) ? 'linux' : /win/.test(ua) ? 'windows' : '';
      var pick = myOs && (dlRows.find(function (r) { return r.getAttribute('data-os') === myOs && r.getAttribute('data-ch') === 'stable'; }) || dlRows.find(function (r) { return r.getAttribute('data-os') === myOs; }));
      if (pick) {
        var kEl = lc.querySelector('.lc-kicker'), tEl = lc.querySelector('.lc-title'), sEl = lc.querySelector('.lc-sub'), aEl = lc.querySelector('.dl-cta');
        var osLbl = pick.getAttribute('data-oslabel') || myOs;
        if (kEl) kEl.textContent = (lc.getAttribute('data-os-tpl') || '').replace('{os}', osLbl);
        if (tEl) tEl.textContent = osLbl + ' · ' + pick.getAttribute('data-arch') + ' · ' + pick.getAttribute('data-ver');
        if (sEl) {
          var metaTxt = pick.getAttribute('data-meta') || '';
          var shaNode = sEl.querySelector('.lc-sha-ok');
          var firstSpan = sEl.querySelector('span:not(.lc-sha-ok)');
          if (firstSpan) firstSpan.textContent = metaTxt;
          if (shaNode) shaNode.hidden = pick.getAttribute('data-sha') !== '1';
        }
        if (aEl) {
          aEl.href = pick.getAttribute('data-url');
          var sp = aEl.querySelector('span');
          var lbl = pick.getAttribute('data-lbl');
          if (sp) sp.textContent = (lc.getAttribute('data-dl-lbl') || 'Tải') + (lbl ? ' · ' + lbl : '');
        }
      }
    }
  }

  // ---- Bản đồ sao (giao diện sáng): bầu trời vẽ bằng mực trên giấy — lưới tọa độ quanh thiên cực (ngoài khung, trên-phải),
  // sao theo cấp sáng (chấm / chấm có vòng / chữ thập), vài chòm sao nối nét mảnh. Cả trời quay rất chậm quanh thiên cực;
  // giảm chuyển động => vẽ tĩnh một lần. Chỉ chạy khi đang ở giao diện sáng và tab đang hiện.
  atlasCtl = (function () {
    var cosmos = document.querySelector('.cosmos');
    if (!cosmos || !document.createElement('canvas').getContext) return null;
    var INK = '29,45,82', cv = null, g = null, W = 0, H = 0, P = null, A0 = 0, SPAN = 0, stars = [], links = [], rot = 0, last = 0, looping = false, tickT = 0, rafId = 0;
    var build = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.25); W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      P = { x: W * 0.86, y: -H * 0.45 };
      // Vùng quạt quanh thiên cực phủ kín khung hình (+ lề) => sao trôi ra mép này thì vòng lại ở mép kia, ngoài tầm nhìn
      var cs = [[0, 0], [W, 0], [0, H], [W, H]].map(function (c) { return [Math.hypot(c[0] - P.x, c[1] - P.y), Math.atan2(c[1] - P.y, c[0] - P.x)]; });
      var rMin = Math.max(0, Math.min.apply(null, cs.map(function (c) { return c[0]; })) - 40), rMax = Math.max.apply(null, cs.map(function (c) { return c[0]; })) + 40;
      var aMin = Math.min.apply(null, cs.map(function (c) { return c[1]; })), aMax = Math.max.apply(null, cs.map(function (c) { return c[1]; }));
      A0 = aMin - 0.5; SPAN = aMax - aMin + 1;
      var n = Math.min(220, Math.round(W * H / 6200)); stars = [];
      for (var i = 0; i < n; i++) {
        var m = Math.pow(Math.random(), 3.2); // phần lớn sao mờ, ít sao sáng — như cấp sao thật
        stars.push({ r: Math.sqrt(rMin * rMin + Math.random() * (rMax * rMax - rMin * rMin)), a: A0 + Math.random() * SPAN, m: m });
      }
      // Chòm sao: mỗi sao sáng nối tới 1–2 sao sáng gần nhất (khoảng cách không đổi khi quay)
      var bright = stars.filter(function (s) { return s.m > 0.42; }), lim = Math.min(W, H) * 0.22; links = [];
      bright.forEach(function (s, i) {
        var near = bright.map(function (o, j) { return [j, Math.hypot(s.r * Math.cos(s.a) - o.r * Math.cos(o.a), s.r * Math.sin(s.a) - o.r * Math.sin(o.a))]; })
          .filter(function (d) { return d[0] > i && d[1] < lim; }).sort(function (x, y) { return x[1] - y[1]; }).slice(0, i % 3 === 0 ? 2 : 1);
        near.forEach(function (d) { links.push([s, bright[d[0]], d[1]]); });
      });
    };
    var pos = function (s) {
      var a = A0 + ((s.a - A0 + rot) % SPAN + SPAN) % SPAN;
      return [P.x + s.r * Math.cos(a), P.y + s.r * Math.sin(a)];
    };
    var draw = function () {
      g.clearRect(0, 0, W, H); g.lineCap = 'round';
      // Lưới: vòng xích vĩ (nét đứt) + đường xích kinh mỗi 15° (quay cùng trời) — tăng nhẹ độ rõ để giữ chất bản đồ sao
      g.strokeStyle = 'rgba(' + INK + ',.15)'; g.lineWidth = 1; g.setLineDash([2, 6]);
      var step = Math.max(W, H) * 0.16;
      for (var k = 1; k * step < Math.hypot(W, H) * 1.6; k++) { g.beginPath(); g.arc(P.x, P.y, k * step, 0, 6.2832); g.stroke(); }
      g.setLineDash([]); g.strokeStyle = 'rgba(' + INK + ',.1)';
      for (var q = 0; q < 24; q++) { var ang = q * 0.2618 + rot; g.beginPath(); g.moveTo(P.x, P.y); g.lineTo(P.x + Math.cos(ang) * 4000, P.y + Math.sin(ang) * 4000); g.stroke(); }
      // Chòm sao
      g.strokeStyle = 'rgba(' + INK + ',.3)'; g.lineWidth = 0.9;
      links.forEach(function (l) {
        var p1 = pos(l[0]), p2 = pos(l[1]);
        if (Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) > l[2] + 2) return; // một đầu vừa vòng sang mép kia: bỏ nét
        g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
      });
      // Sao: cấp mờ = chấm nhỏ; sáng = chấm + vòng; rất sáng = thêm chữ thập
      stars.forEach(function (s) {
        var p = pos(s), x = p[0], y = p[1];
        if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
        g.fillStyle = 'rgba(' + INK + ',' + (0.28 + s.m * 0.6) + ')';
        g.beginPath(); g.arc(x, y, 0.6 + s.m * 2.2, 0, 6.2832); g.fill();
        if (s.m > 0.42) { g.strokeStyle = 'rgba(' + INK + ',.45)'; g.lineWidth = 0.7; g.beginPath(); g.arc(x, y, 3.2 + s.m * 2.6, 0, 6.2832); g.stroke(); }
        if (s.m > 0.8) { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); }
      });
    };
    var scheduleNext = function () {
      if (!looping) return;
      // Chờ 90ms (~11fps) trước khi gọi rAF: xoay cực chậm nên mắt không thấy khác, luồng chính hoàn toàn rảnh
      tickT = setTimeout(function () { tickT = 0; if (looping) rafId = requestAnimationFrame(frame); }, 90);
    };
    var frame = function (now) {
      rafId = 0;
      if (!isLight() || document.hidden || isScrolling || Date.now() - lastUserAct > IDLE_SLEEP_MS) { looping = false; return; }
      if (last) rot += Math.min(180, now - last) * 0.000006;
      last = now;
      draw();
      scheduleNext();
    };
    var on = function () {
      if (!isLight()) return;
      if (!cv) {
        cv = document.createElement('canvas'); cv.className = 'atlas'; g = cv.getContext('2d');
        cosmos.insertBefore(cv, cosmos.firstChild); build();
        window.addEventListener('resize', function () { if (cv && isLight()) { build(); draw(); } }, { passive: true });
        document.addEventListener('visibilitychange', function () { if (!document.hidden && isLight()) on(); });
      } else if (!cv.width || cv.width < 4) build();
      draw();
      if (still || lite) return;
      if (!looping && isLight()) { looping = true; last = 0; scheduleNext(); }
    };
    var wake = function () {
      if (!cv || !isLight() || document.hidden || isScrolling || still || lite) return;
      if (!looping) { looping = true; last = 0; scheduleNext(); }
    };
    var sleep = function (release) {
      looping = false; clearTimeout(tickT); tickT = 0; cancelAnimationFrame(rafId); rafId = 0;
      if (release && cv) { cv.width = 0; cv.height = 0; }
    };
    return { on: on, wake: wake, sleep: sleep };
  })();
  if (atlasCtl && isLight()) atlasCtl.on();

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

  // ---- B4 · Thẻ bento: tách số phiên bản (v1.x) thành pill riêng và từng công nghệ thành .stack-item (SSR vẫn giữ chuỗi gọn) ----
  Array.prototype.forEach.call(document.querySelectorAll('.card .spec'), function (el) {
    var parts = (el.textContent || '').split(' · ').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!parts.length) return;
    var hasVer = /^v\d/i.test(parts[0]);
    el.textContent = '';
    if (hasVer) {
      var ver = document.createElement('span'); ver.className = 'ver-pill'; ver.textContent = parts[0];
      el.appendChild(ver);
    }
    var start = hasVer ? 1 : 0;
    for (var i = start; i < parts.length; i++) {
      if (i > start) { var sep = document.createElement('span'); sep.className = 'stack-sep'; sep.setAttribute('aria-hidden', 'true'); sep.textContent = '·'; el.appendChild(sep); }
      var st = document.createElement('span'); st.className = 'stack-item'; st.textContent = parts[i]; el.appendChild(st);
    }
  });

  // ---- C1 · Quỹ đạo tương tác: Desktop hiện thẻ xem trước (thumbnail + tên + tóm tắt) và cuộn tới thẻ khi bấm;
  // Mobile dựng dải hành tinh vuốt ngang dưới chỉ số. Tắt JS => giữ nguyên link sản phẩm ở lưới và quỹ đạo tĩnh. ----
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

      // Mobile: dải hành tinh vuốt ngang dưới chỉ số (ẩn trên màn rộng bằng CSS)
      var strip = document.createElement('nav');
      strip.className = 'orbit-strip';
      strip.setAttribute('aria-label', heroBox.getAttribute('data-orbit-strip') || 'DevOrbit');
      var seen = {};
      sats.slice(0, 10).forEach(function (sat) {
        var sl = sat.getAttribute('data-slug');
        if (!sl || seen[sl]) return; seen[sl] = 1;
        var a = document.createElement('a');
        var pfCls = (sat.className.match(/pf-[a-z]+/) || ['pf-web'])[0];
        a.className = 'orbit-pill ' + pfCls;
        a.href = sat.getAttribute('href');
        var dot = document.createElement('i'); dot.setAttribute('aria-hidden', 'true');
        var txt = document.createElement('span'); var bEl = sat.querySelector('b'); txt.textContent = bEl ? bEl.textContent : sl;
        a.appendChild(dot); a.appendChild(txt);
        a.addEventListener('click', function (e) { jumpToSlug(sl, e); });
        strip.appendChild(a);
      });
      var anchor = heroBox.querySelector('.stats') || heroBox.querySelector('.hero-actions');
      if (anchor && strip.children.length) anchor.insertAdjacentElement('afterend', strip);
    }
  }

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
