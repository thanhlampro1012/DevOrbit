// DevOrbit · trang công khai · tăng cường tùy chọn (trang vẫn dùng được khi tắt JS)
// - Video: chỉ tạo trình phát SAU khi khách bấm; không autoplay khi mở trang.
// - Lightbox: ←/→ chuyển ảnh, Esc đóng và trả focus về ảnh nhỏ, vuốt trên cảm ứng.
// - Chia sẻ: Web Share API nếu có, dự phòng sao chép URL chuẩn.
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
