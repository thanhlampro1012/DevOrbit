// Dùng chung cho trang dự án và Hậu trường.
(function () {
  'use strict';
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
      el.setAttribute('aria-label', a.dataset.title || a.textContent.trim());
      el.addEventListener('error', function () {
        // Cho phép mở tệp gốc nếu trình duyệt không giải mã được video nhúng.
        a.removeAttribute('data-video');
        a.classList.add('failed');
        var p = a.querySelector('.play');
        if (p && a.dataset.fail) p.textContent = a.dataset.fail;
        el.replaceWith(a);
      }); // lỗi phát => về poster + link nguồn
    } else return;
    e.preventDefault();
    a.replaceWith(el);
    if (el.tagName === 'IFRAME') el.tabIndex = -1;
    el.focus && el.focus();
  });
})();
