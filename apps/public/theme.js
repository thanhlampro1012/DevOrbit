// DevOrbit · đặt giao diện sáng/tối TRƯỚC khi trang vẽ (script chặn, rất nhỏ, nạp trong <head>).
// Lựa chọn đã lưu > cài đặt hệ thống. Nhờ vậy không có khung hình tối chớp qua, không có transition màu lúc mở trang.
// Tắt JS => không có data-theme => giao diện tối mặc định. Nút bật/tắt nằm trong public.js.
(function () {
  var d = document.documentElement, t = null;
  try { t = localStorage.getItem('devorbit-theme'); } catch (e) { /* chế độ riêng tư: theo hệ thống */ }
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  d.setAttribute('data-theme', t);
  // .far (public.css): điện thoại hoãn dựng phần xa màn hình. Bỏ qua khi mở link #mục, tải lại hoặc Back vì cần vị trí cuộn chính xác.
  var nav = performance.getEntriesByType('navigation')[0];
  if (!location.hash && nav && nav.type === 'navigate') {
    d.classList.add('far');
    ['click', 'keydown'].forEach(function (n) { addEventListener(n, function () { d.classList.remove('far'); }, { capture: true, once: true }); });
  }
  // Chuyển trang điện ảnh (View Transitions). Đăng ký ở đây — trước lần vẽ đầu — để public.js (defer) không phải chặn vẽ.
  // Chuyển cảnh bị trình duyệt bỏ qua (tab ẩn…) => cả 3 promise reject; đánh dấu đã xử lý => không lỗi console.
  var quiet = function (vt) { [vt.ready, vt.updateCallbackDone, vt.finished].forEach(function (p) { if (p) p.catch(function () {}); }); };
  addEventListener('pageswap', function (e) { if (e.viewTransition) quiet(e.viewTransition); });
  addEventListener('pagereveal', function (e) {
    var vt = e.viewTransition; if (!vt) return;
    quiet(vt); d.classList.add('vt');
    var done = function (f) { vt.finished.then(f, f); };
    done(function () { d.classList.remove('vt'); });
    // Quay lại (Back) từ trang chi tiết: ảnh bìa bay về đúng thẻ của sản phẩm đó.
    var from = window.navigation && navigation.activation && navigation.activation.from;
    if (!from || !from.url || document.querySelector('.p-hero .cover')) return;
    var path = new URL(from.url).pathname.replace(/\/?$/, ''), img = null;
    document.querySelectorAll('.feature .card.poster h3 a, .grid:not(.one) .card:not(.dup) h3 a').forEach(function (l) {
      if (!img && new URL(l.href).pathname.replace(/\/?$/, '') === path) img = l.closest('.card').querySelector('.media img');
    });
    if (!img) return;
    img.style.viewTransitionName = 'cover';
    done(function () { img.style.viewTransitionName = ''; });
  });
})();
