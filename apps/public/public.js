// DevOrbit · trang công khai · tăng cường tùy chọn (trang vẫn dùng được khi tắt JS)
// - Video: chỉ tạo trình phát SAU khi khách bấm; không autoplay khi mở trang.
// - Lightbox: ←/→ chuyển ảnh, Esc đóng và trả focus về ảnh nhỏ, vuốt trên cảm ứng.
// - Chia sẻ: Web Share API nếu có, dự phòng sao chép URL chuẩn.
// - Trang trí: trường sao canvas, hiện dần khi cuộn, card nghiêng theo chuột, thanh tiến độ (tắt khi giảm chuyển động).
(function () {
  'use strict';
  // ---- Giao diện sáng/tối: lựa chọn đã lưu > cài đặt hệ thống. Tắt JS => giao diện tối mặc định, nút ẩn. ----
  var THEME_KEY = 'devorbit-theme', html = document.documentElement, wakeStars = null, atlasCtl = null;
  var lightMq = window.matchMedia && matchMedia('(prefers-color-scheme: light)');
  var savedTheme = function () { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } };
  var isLight = function () { return html.getAttribute('data-theme') === 'light'; };
  var themeBtn = document.querySelector('.theme');
  // theme.js (script chặn trong <head>) đã đặt data-theme trước khi trang vẽ; ở đây chỉ đổi khi bấm nút/hệ thống đổi.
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
    if (t === 'dark' && wakeStars) wakeStars();
    if (t === 'light' && atlasCtl) atlasCtl.on();
  };
  setTheme(html.getAttribute('data-theme') || savedTheme() || (lightMq && lightMq.matches ? 'light' : 'dark'));
  if (lightMq && lightMq.addEventListener) lightMq.addEventListener('change', function (e) { if (!savedTheme()) setTheme(e.matches ? 'light' : 'dark'); });
  if (themeBtn) {
    themeBtn.hidden = false;
    themeBtn.addEventListener('click', function () {
      var t = isLight() ? 'dark' : 'light';
      try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* chế độ riêng tư: chỉ đổi cho trang này */ }
      setTheme(t);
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
    } else if (/^https:\/\//.test(src)) {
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
    var box = currentBox(); if (box) { var c = box.querySelector('.lb-close'); if (c) c.focus(); }
  });
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('.lb-close');
    if (c) { e.preventDefault(); close(c.closest('.lightbox')); return; }
    // Trước/Sau cũng thay mục lịch sử (như phím ←/→) thay vì chồng thêm một mục cho mỗi ảnh
    var n = e.target.closest && e.target.closest('.lb-prev, .lb-next');
    if (n && n.closest('.lightbox')) { e.preventDefault(); location.replace(n.getAttribute('href')); return; }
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

  // Thanh tiến độ cuộn
  var bar = document.querySelector('.progress'), ticking = false;
  function onScroll() {
    if (ticking || !bar) return; ticking = true;
    requestAnimationFrame(function () {
      var max = root.scrollHeight - root.clientHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, root.scrollTop / max).toFixed(4) : 0);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  if (!still) {
    root.classList.add('js');
    // Hiện dần khi cuộn tới; so le theo vị trí trong lưới
    var targets = document.querySelectorAll('main h2, .grid > .card, .features li, .thumbs li, .video-poster, details, .table-wrap, .share-url');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      Array.prototype.forEach.call(targets, function (el) {
        var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
        el.style.setProperty('--i', Math.min(sib, 6));
        el.classList.add('rv'); io.observe(el);
      });
    }

    // Ánh sáng nền theo con trỏ + card nghiêng/đèn rọi (chỉ chuột, không cảm ứng)
    var cosmos = document.querySelector('.cosmos');
    var hero = document.querySelector('.hero');
    if (finePointer) {
      document.addEventListener('pointermove', function (e) {
        if (cosmos && !lite) { cosmos.style.setProperty('--px', e.clientX + 'px'); cosmos.style.setProperty('--py', e.clientY + 'px'); }
        // Hành tinh trong hero lệch nhẹ ngược chiều chuột: cảm giác chiều sâu (parallax)
        if (hero && !lite) { hero.style.setProperty('--hx', (e.clientX / innerWidth - 0.5).toFixed(3)); hero.style.setProperty('--hy', (e.clientY / innerHeight - 0.5).toFixed(3)); }
        var c = e.target.closest && e.target.closest('.card');
        if (!c) return;
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        var k = Math.min(1, 420 / r.width); // card lớn nghiêng ít hơn
        c.style.setProperty('--rx', ((0.5 - y) * 7 * k).toFixed(2) + 'deg'); c.style.setProperty('--ry', ((x - 0.5) * 9 * k).toFixed(2) + 'deg');
      }, { passive: true });
      document.addEventListener('pointerout', function (e) {
        var c = e.target.closest && e.target.closest('.card');
        if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }
      });
    }

    // Ánh nền ửng theo tông của thẻ đang rê chuột / focus bàn phím (màu lấy từ lớp tone-* do server gắn)
    if (cosmos) {
      var lit = null;
      var glow = function (c) {
        if (c === lit) return; lit = c;
        var t = c && getComputedStyle(c).getPropertyValue('--tone').trim();
        cosmos.style.setProperty('--amb', t ? 'rgba(' + t + ',.3)' : 'rgba(83,155,245,0)');
      };
      var cardOf = function (e) { var c = e.target.closest && e.target.closest('.card'); return c && !c.hidden ? c : null; };
      if (finePointer) document.addEventListener('pointerover', function (e) { glow(cardOf(e)); }, { passive: true });
      document.addEventListener('focusin', function (e) { glow(cardOf(e)); });
      document.addEventListener('focusout', function (e) { if (!e.relatedTarget) glow(null); });
    }

    // Thiên hà: dải Ngân Hà + tinh vân vẽ sẵn 1 lần vào canvas ẩn (mỗi lần đổi cỡ), mỗi khung chỉ vẽ sao:
    // 3 lớp độ sâu trôi chậm, nhiều màu, vài sao sáng lóe chữ thập, sao băng có đầu sáng. Dừng khi tab ẩn.
    // Trang chủ, lần đầu trong phiên: "nhảy siêu tốc" ~1,3 s (sao vụt ra từ tâm rồi lắng lại).
    var startStars = function () {
    if (cosmos && document.createElement('canvas').getContext) {
      var cv = document.createElement('canvas'), g = cv.getContext('2d'), sky = document.createElement('canvas'), sg = sky.getContext('2d');
      cosmos.insertBefore(cv, cosmos.firstChild);
      var COL = ['205,217,229', '205,217,229', '160,196,250', '185,155,240', '255,214,170'];
      var stars = [], W = 0, H = 0, dpr = 1, meteor = null, last = 0, run = true, looping = true;
      var warp = 0, warpFrom = 0;
      try { if (hero && !lite && !sessionStorage.getItem('warped')) { warp = 1; sessionStorage.setItem('warped', '1'); } } catch (e) { /* chế độ riêng tư: bỏ qua */ }
      var gauss = function () { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; };
      var paintSky = function () {
        sky.width = cv.width; sky.height = cv.height; sg.setTransform(dpr, 0, 0, dpr, 0, 0);
        // Dải Ngân Hà chéo từ trái-dưới lên phải-trên: quầng sáng + mây màu + bụi sao + vệt bụi tối
        var ang = -0.42, len = Math.hypot(W, H), cx = W * 0.5, cy = H * 0.52, ux = Math.cos(ang), uy = Math.sin(ang), wd = Math.max(W, H) * 0.11;
        sg.save(); sg.translate(cx, cy); sg.rotate(ang);
        var band = sg.createLinearGradient(0, -wd * 2.2, 0, wd * 2.2);
        band.addColorStop(0, 'rgba(83,155,245,0)'); band.addColorStop(0.42, 'rgba(120,150,230,.07)'); band.addColorStop(0.5, 'rgba(190,200,240,.11)');
        band.addColorStop(0.58, 'rgba(152,110,226,.07)'); band.addColorStop(1, 'rgba(152,110,226,0)');
        sg.fillStyle = band; sg.fillRect(-len / 2, -wd * 2.2, len, wd * 4.4); sg.restore();
        var clouds = [['152,110,226', .22], ['83,155,245', .2], ['219,97,162', .12], ['87,171,190', .1], ['152,110,226', .16], ['83,155,245', .14]];
        for (var c = 0; c < clouds.length; c++) {
          var t = (c / (clouds.length - 1) - 0.5) * 0.9 * len, off = gauss() * wd * 0.6, r = wd * (1.1 + Math.random() * 1.3);
          var x = cx + ux * t - uy * off, y = cy + uy * t + ux * off, rg = sg.createRadialGradient(x, y, 0, x, y, r);
          rg.addColorStop(0, 'rgba(' + clouds[c][0] + ',' + clouds[c][1] + ')'); rg.addColorStop(1, 'rgba(' + clouds[c][0] + ',0)');
          sg.fillStyle = rg; sg.fillRect(x - r, y - r, r * 2, r * 2);
        }
        var n = Math.min(2600, Math.round(W * H / 520));
        for (var i = 0; i < n; i++) {
          var tt = (Math.random() - 0.5) * len, o = gauss() * wd * 1.1, px = cx + ux * tt - uy * o, py = cy + uy * tt + ux * o;
          sg.fillStyle = 'rgba(' + COL[i % COL.length] + ',' + (0.12 + Math.random() * 0.4) * (1 - Math.min(1, Math.abs(o) / (wd * 2))) + ')';
          sg.fillRect(px, py, Math.random() < 0.85 ? 0.8 : 1.4, Math.random() < 0.85 ? 0.8 : 1.4);
        }
        sg.save(); sg.translate(cx, cy); sg.rotate(ang); // vệt bụi tối chạy dọc lõi dải
        var dust = sg.createLinearGradient(0, -wd * 0.5, 0, wd * 0.5);
        dust.addColorStop(0, 'rgba(10,12,18,0)'); dust.addColorStop(0.5, 'rgba(10,12,18,.32)'); dust.addColorStop(1, 'rgba(10,12,18,0)');
        sg.fillStyle = dust; sg.fillRect(-len / 2, -wd * 0.5, len, wd); sg.restore();
      };
      var resize = function () {
        // Màn hẹp (< 760px, thường là điện thoại): tối đa 1,5× — đỡ ~44% điểm ảnh phải vẽ mỗi khung, mắt khó thấy khác.
        dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2); W = innerWidth; H = innerHeight;
        cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.min(420, Math.round(W * H / 4200)); stars = [];
        for (var i = 0; i < n; i++) {
          var z = Math.random() * 0.8 + 0.2;
          stars.push({ x: Math.random() * W, y: Math.random() * H, z: z, t: Math.random() * 6.28, s: Math.random() * 0.02 + 0.005,
            c: COL[(Math.random() * COL.length) | 0], big: z > 0.97 });
        }
        paintSky();
      };
      var frame = function (now) {
        if (!run || isLight()) { looping = false; return; } // giao diện sáng: không có trời sao, dừng vẽ
        // ~30 khung/giây là đủ cho sao trôi chậm: bỏ qua khung đến sớm => GPU/pin bớt một nửa việc trên màn 60–120 Hz
        if (last && now - last < 31) { requestAnimationFrame(frame); return; }
        var dt = Math.min(64, now - (last || now)); last = now;
        g.clearRect(0, 0, W, H);
        var w = 0;
        if (warp) { if (!warpFrom) warpFrom = now; var p = Math.min(1, (now - warpFrom) / 1300); w = Math.pow(1 - p, 3); if (p >= 1) warp = 0; }
        g.globalAlpha = 1 - w; g.drawImage(sky, 0, 0, W, H); g.globalAlpha = 1;
        var sy = root.scrollTop, cx = W / 2, cy = H * 0.45;
        for (var i = 0; i < stars.length; i++) {
          var s = stars[i];
          s.x -= s.z * dt * 0.006; if (s.x < -2) s.x = W + 2;
          s.t += s.s * dt * 0.06;
          var y = ((s.y - sy * s.z * 0.15) % H + H) % H, x = s.x;
          var a = 0.35 + 0.65 * Math.abs(Math.sin(s.t)) * s.z;
          if (w > 0.01) { // nhảy siêu tốc: sao bung ra từ tâm, kéo vệt dài rồi thu lại
            var dx = x - cx, dy = y - cy, k = 1 - w * 0.6;
            x = cx + dx * k; y = cy + dy * k;
            g.strokeStyle = 'rgba(' + s.c + ',' + Math.min(1, a + w * 0.4) + ')'; g.lineWidth = s.z * 1.4;
            g.beginPath(); g.moveTo(x - dx * w * 0.35 * s.z, y - dy * w * 0.35 * s.z); g.lineTo(x, y); g.stroke();
            continue;
          }
          g.fillStyle = 'rgba(' + s.c + ',' + a + ')';
          g.beginPath(); g.arc(x, y, s.z * (s.big ? 1.7 : 1.3), 0, 6.283); g.fill();
          if (s.big) { // sao sáng: quầng + lóe chữ thập
            var L = 7 + 5 * Math.abs(Math.sin(s.t));
            g.strokeStyle = 'rgba(' + s.c + ',' + a * 0.55 + ')'; g.lineWidth = 0.8;
            g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke();
            var hg = g.createRadialGradient(x, y, 0, x, y, 9); hg.addColorStop(0, 'rgba(' + s.c + ',' + a * 0.35 + ')'); hg.addColorStop(1, 'rgba(' + s.c + ',0)');
            g.fillStyle = hg; g.fillRect(x - 9, y - 9, 18, 18);
          }
        }
        if (!meteor && !warp && Math.random() < 0.0035) meteor = { x: Math.random() * W * 0.8 + W * 0.2, y: Math.random() * H * 0.45, l: 0 };
        if (meteor) {
          meteor.l += dt * 0.9; var mx = meteor.x - meteor.l, my = meteor.y + meteor.l * 0.45;
          var gr = g.createLinearGradient(mx, my, mx + 160, my - 72);
          gr.addColorStop(0, 'rgba(200,220,255,.95)'); gr.addColorStop(1, 'rgba(143,188,249,0)');
          g.strokeStyle = gr; g.lineWidth = 1.8; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 160, my - 72); g.stroke();
          var mh = g.createRadialGradient(mx, my, 0, mx, my, 6); mh.addColorStop(0, 'rgba(230,240,255,.9)'); mh.addColorStop(1, 'rgba(143,188,249,0)');
          g.fillStyle = mh; g.fillRect(mx - 6, my - 6, 12, 12);
          if (meteor.l > W * 0.7) meteor = null;
        }
        if (lite) { looping = false; return; } // máy yếu: một khung tĩnh là đủ
        requestAnimationFrame(frame);
      };
      wakeStars = function () { if (!looping && run) { looping = true; last = 0; requestAnimationFrame(frame); } };
      resize(); window.addEventListener('resize', function () { resize(); if (lite) wakeStars(); }, { passive: true });
      document.addEventListener('visibilitychange', function () {
        run = !document.hidden; if (run && !looping) { looping = true; last = 0; requestAnimationFrame(frame); }
      });
      requestAnimationFrame(frame);
    }
    };
    // Trang chủ: dựng ngay để màn mở đầu có hiệu ứng; trang khác: chờ trình duyệt rảnh sau "load" (không tranh tài nguyên nội dung).
    var idle = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(startStars, { timeout: 1500 }); };
    if (hero) requestAnimationFrame(startStars);
    else if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
  }

  // ---- Chuyển trang điện ảnh (View Transitions giữa 2 trang; CSS bật trong prefers-reduced-motion: no-preference) ----
  // Ảnh bìa của ĐÚNG thẻ được bấm mang tên "cover" => bay/phóng thành ảnh bìa trang chi tiết.
  // Tên phải duy nhất trên trang (thẻ nổi bật và thẻ trong lưới cùng sản phẩm), nên chỉ gán lúc bấm.
  function coverOf(card) { return card && card.querySelector('.media img'); }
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

  // ---- Tìm sản phẩm ngay trên trang (cả bản tĩnh GitHub Pages, nơi không có máy chủ xử lý ?q=) ----
  // Lọc theo data-k (máy chủ đã bỏ dấu sẵn) => "tom tat" khớp "tóm tắt". URL giữ ?q= để gửi link/tải lại vẫn đúng.
  var form = document.querySelector('form.search[data-live]');
  if (form) {
    var input = form.querySelector('input[name="q"]');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.grid > .card[data-k]'));
    var count = document.querySelector('.count[data-total]'), empty = document.querySelector('.empty');
    var filterLinks = document.querySelectorAll('.filters a');
    var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'); };
    var update = function () {
      var raw = input.value.trim().slice(0, 80), q = norm(raw), n = 0;
      cards.forEach(function (c) { var on = !q || c.getAttribute('data-k').indexOf(q) >= 0; c.hidden = !on; if (on) n++; });
      if (cards[0]) cards[0].parentElement.classList.toggle('flat', n < cards.length); // đang lọc => lưới đều, hết lọc => bento
      if (count) count.textContent = n + ' / ' + count.getAttribute('data-total') + ' ' + (count.getAttribute('data-unit') || 'sản phẩm');
      if (empty) empty.hidden = n > 0;
      var u = new URL(location.href);
      if (raw) u.searchParams.set('q', raw); else u.searchParams.delete('q');
      if (u.href !== location.href) history.replaceState(history.state, '', u);
      // Chuyển nền tảng vẫn giữ từ khóa đang tìm
      Array.prototype.forEach.call(filterLinks, function (a) {
        var l = new URL(a.href); if (raw) l.searchParams.set('q', raw); else l.searchParams.delete('q'); a.href = l.href;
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
      e.preventDefault(); input.value = ''; now(); input.focus();
    });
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
    if (input.value) update();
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

  // ---- Phím tắt: "/" tới ô tìm; ←/→ sang sản phẩm trước/tiếp theo (trang chi tiết) ----
  // Bỏ qua khi đang gõ chữ, giữ phím bổ trợ (Alt+← là Back của trình duyệt), hoặc lightbox đang mở (←/→ dành cho ảnh).
  root.classList.add('kbd-js');
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (typing) return;
    if (e.key === '/') {
      var q = document.querySelector('form.search:not([hidden]) input[name="q"]');
      if (!q) return;
      e.preventDefault();
      q.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
      q.focus({ preventScroll: true }); q.select();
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

  // ---- Bản đồ sao (giao diện sáng): bầu trời vẽ bằng mực trên giấy — lưới tọa độ quanh thiên cực (ngoài khung, trên-phải),
  // sao theo cấp sáng (chấm / chấm có vòng / chữ thập), vài chòm sao nối nét mảnh. Cả trời quay rất chậm quanh thiên cực;
  // giảm chuyển động => vẽ tĩnh một lần. Chỉ chạy khi đang ở giao diện sáng và tab đang hiện.
  atlasCtl = (function () {
    var cosmos = document.querySelector('.cosmos');
    if (!cosmos || !document.createElement('canvas').getContext) return null;
    var INK = '29,45,82', cv = null, g = null, W = 0, H = 0, P = null, A0 = 0, SPAN = 0, stars = [], links = [], rot = 0, last = 0, drawn = 0, looping = false;
    var build = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      P = { x: W * 0.86, y: -H * 0.45 };
      // Vùng quạt quanh thiên cực phủ kín khung hình (+ lề) => sao trôi ra mép này thì vòng lại ở mép kia, ngoài tầm nhìn
      var cs = [[0, 0], [W, 0], [0, H], [W, H]].map(function (c) { return [Math.hypot(c[0] - P.x, c[1] - P.y), Math.atan2(c[1] - P.y, c[0] - P.x)]; });
      var rMin = Math.max(0, Math.min.apply(null, cs.map(function (c) { return c[0]; })) - 40), rMax = Math.max.apply(null, cs.map(function (c) { return c[0]; })) + 40;
      var aMin = Math.min.apply(null, cs.map(function (c) { return c[1]; })), aMax = Math.max.apply(null, cs.map(function (c) { return c[1]; }));
      A0 = aMin - 0.5; SPAN = aMax - aMin + 1;
      var n = Math.min(320, Math.round(W * H / 4600)); stars = [];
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
    var frame = function (now) {
      if (!isLight() || document.hidden) { looping = false; return; }
      if (last) rot += Math.min(100, now - last) * 0.000006; // ~0,34°/giây: thấy trôi khi để ý, không gây chú ý
      last = now;
      if (now - drawn > 50) { drawn = now; draw(); } // ~20 khung/giây là đủ cho chuyển động chậm thế này
      requestAnimationFrame(frame);
    };
    var on = function () {
      if (!cv) {
        cv = document.createElement('canvas'); cv.className = 'atlas'; g = cv.getContext('2d');
        cosmos.insertBefore(cv, cosmos.firstChild); build();
        window.addEventListener('resize', function () { build(); draw(); }, { passive: true });
        document.addEventListener('visibilitychange', function () { if (!document.hidden) on(); });
      }
      if (still || lite) { draw(); return; }
      if (!looping && isLight()) { looping = true; last = 0; drawn = 0; requestAnimationFrame(frame); }
    };
    return { on: on };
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
        if (cosmosEl && rgb) cosmosEl.style.setProperty('--amb', 'rgba(' + rgb + ',.32)');
      };
      var hideSat = function () {
        clearTimeout(hideT);
        hideT = setTimeout(function () {
          if (activeSat) { activeSat.classList.remove('is-hot'); activeSat = null; }
          orbits.classList.remove('card-open');
          oCard.classList.remove('on');
          if (cosmosEl) cosmosEl.style.setProperty('--amb', 'rgba(83,155,245,0)');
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
