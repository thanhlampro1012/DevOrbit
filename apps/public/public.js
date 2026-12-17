// DevOrbit · trang công khai · tăng cường tùy chọn (trang vẫn dùng được khi tắt JS)
// - Video: chỉ tạo trình phát SAU khi khách bấm; không autoplay khi mở trang.
// - Lightbox: ←/→ chuyển ảnh, Esc đóng và trả focus về ảnh nhỏ, vuốt trên cảm ứng.
// - Chia sẻ: Web Share API nếu có, dự phòng sao chép URL chuẩn.
// - Trang trí: trường sao canvas, hiện dần khi cuộn, card nghiêng theo chuột, thanh tiến độ (tắt khi giảm chuyển động).
(function () {
  'use strict';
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
      if (navigator.sendBeacon && navigator.sendBeacon(ep, new Blob([body], { type: 'text/plain' }))) return;
      fetch(ep, { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (x) { /* đo lường không được làm hỏng trang */ }
  }
  function pageView() { track('page_view'); }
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
  function go(box, sel) { var l = box.querySelector(sel); if (l) { location.hash = l.getAttribute('href'); } }
  // location.replace cập nhật :target (history.replaceState thì không) và không thêm mục lịch sử.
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
    if (c) { e.preventDefault(); close(c.closest('.lightbox')); }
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
        if (cosmos) { cosmos.style.setProperty('--px', e.clientX + 'px'); cosmos.style.setProperty('--py', e.clientY + 'px'); }
        // Hành tinh trong hero lệch nhẹ ngược chiều chuột: cảm giác chiều sâu (parallax)
        if (hero) { hero.style.setProperty('--hx', (e.clientX / innerWidth - 0.5).toFixed(3)); hero.style.setProperty('--hy', (e.clientY / innerHeight - 0.5).toFixed(3)); }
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

    // Trường sao: 3 lớp độ sâu, trôi chậm + lấp lánh + thỉnh thoảng sao băng. Dừng khi tab ẩn.
    // Dựng khi trình duyệt rảnh sau "load": trang trí không tranh tài nguyên với nội dung/đo lường.
    var startStars = function () {
    if (cosmos && document.createElement('canvas').getContext) {
      var cv = document.createElement('canvas'), g = cv.getContext('2d');
      cosmos.insertBefore(cv, cosmos.firstChild);
      var stars = [], W = 0, H = 0, dpr = 1, meteor = null, last = 0, run = true, looping = true;
      var resize = function () {
        dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
        cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        var n = Math.min(260, Math.round(W * H / 6500)); stars = [];
        for (var i = 0; i < n; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 0.8 + 0.2, t: Math.random() * 6.28, s: Math.random() * 0.02 + 0.005 });
      };
      var frame = function (now) {
        if (!run) { looping = false; return; }
        var dt = Math.min(64, now - (last || now)); last = now;
        g.clearRect(0, 0, W, H);
        var sy = root.scrollTop;
        for (var i = 0; i < stars.length; i++) {
          var s = stars[i];
          s.x -= s.z * dt * 0.006; if (s.x < -2) s.x = W + 2;
          s.t += s.s * dt * 0.06;
          var y = ((s.y - sy * s.z * 0.15) % H + H) % H;
          var a = 0.35 + 0.65 * Math.abs(Math.sin(s.t)) * s.z;
          g.fillStyle = s.z > 0.75 ? 'rgba(185,155,240,' + a + ')' : 'rgba(205,217,229,' + a + ')';
          g.beginPath(); g.arc(s.x, y, s.z * 1.3, 0, 6.283); g.fill();
        }
        if (!meteor && Math.random() < 0.002) meteor = { x: Math.random() * W * 0.8 + W * 0.2, y: Math.random() * H * 0.4, l: 0 };
        if (meteor) {
          meteor.l += dt * 0.9; var mx = meteor.x - meteor.l, my = meteor.y + meteor.l * 0.45;
          var gr = g.createLinearGradient(mx, my, mx + 120, my - 54);
          gr.addColorStop(0, 'rgba(143,188,249,.9)'); gr.addColorStop(1, 'rgba(143,188,249,0)');
          g.strokeStyle = gr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 120, my - 54); g.stroke();
          if (meteor.l > W * 0.7) meteor = null;
        }
        requestAnimationFrame(frame);
      };
      resize(); window.addEventListener('resize', resize, { passive: true });
      document.addEventListener('visibilitychange', function () {
        run = !document.hidden; if (run && !looping) { looping = true; last = 0; requestAnimationFrame(frame); }
      });
      requestAnimationFrame(frame);
    }
    };
    var idle = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 200); })(startStars, { timeout: 1500 }); };
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
  }

  // ---- Chuyển trang điện ảnh (View Transitions giữa 2 trang; CSS bật trong prefers-reduced-motion: no-preference) ----
  // Ảnh bìa của ĐÚNG thẻ được bấm mang tên "cover" => bay/phóng thành ảnh bìa trang chi tiết.
  // Tên phải duy nhất trên trang (thẻ nổi bật và thẻ trong lưới cùng sản phẩm), nên chỉ gán lúc bấm.
  function coverOf(card) { return card && card.querySelector('.media img'); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.card h3 a');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var hero = document.querySelector('.p-hero > .cover'); // từ trang chi tiết sang sản phẩm liên quan
    if (hero) hero.style.viewTransitionName = 'none';
    var img = coverOf(a.closest('.card'));
    if (img) img.style.viewTransitionName = 'cover';
  });
  // Chuyển cảnh bị trình duyệt bỏ qua (tab ẩn…) => cả 3 promise reject; đánh dấu đã xử lý để không thành lỗi console.
  function quiet(vt) { [vt.ready, vt.updateCallbackDone, vt.finished].forEach(function (p) { if (p) p.catch(function () {}); }); }
  window.addEventListener('pageswap', function (e) { if (e.viewTransition) quiet(e.viewTransition); });
  // Quay lại (Back): ảnh bìa trang chi tiết bay về đúng thẻ của sản phẩm đó.
  window.addEventListener('pagereveal', function (e) {
    if (!e.viewTransition) return;
    quiet(e.viewTransition);
    root.classList.add('vt');
    // then(f, f) chứ không finally: chuyển cảnh bị bỏ qua (tab ẩn…) thì finished reject — không để thành lỗi chưa xử lý.
    var vtDone = function (f) { e.viewTransition.finished.then(f, f); };
    vtDone(function () { root.classList.remove('vt'); });
    var from = window.navigation && navigation.activation && navigation.activation.from;
    if (!from || !from.url || document.querySelector('.p-hero > .cover')) return;
    var path = new URL(from.url).pathname.replace(/\/?$/, '');
    var link = Array.prototype.find.call(document.querySelectorAll('.grid:not(.one) .card h3 a'), function (l) {
      return new URL(l.href).pathname.replace(/\/?$/, '') === path;
    });
    var img = link && coverOf(link.closest('.card'));
    if (!img) return;
    img.style.viewTransitionName = 'cover';
    vtDone(function () { img.style.viewTransitionName = ''; });
  });
  // Khi trang được khôi phục từ bfcache: xóa tên đã gán lúc bấm (tránh trùng ở lần bấm sau).
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    Array.prototype.forEach.call(document.querySelectorAll('.card .media img'), function (i) { i.style.viewTransitionName = ''; });
  });

  var share = document.querySelector('.share-btn');
  if (share) {
    share.hidden = false;
    share.addEventListener('click', function () {
      var url = share.getAttribute('data-url');
      if (navigator.share) { navigator.share({ title: share.getAttribute('data-title'), url: url }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { share.textContent = 'Đã sao chép'; });
      else { var i = document.getElementById('share-url'); i.select(); }
    });
  }
})();
