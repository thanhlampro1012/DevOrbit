// DevOrbit · đặt giao diện sáng/tối TRƯỚC khi trang vẽ (script chặn, rất nhỏ, nạp trong <head>).
// Lựa chọn đã lưu > cài đặt hệ thống. Nhờ vậy không có khung hình tối chớp qua, không có transition màu lúc mở trang.
// Tắt JS => không có data-theme => giao diện tối mặc định. Nút bật/tắt nằm trong public.js.
(function () {
  var t = null;
  try { t = localStorage.getItem('devorbit-theme'); } catch (e) { /* chế độ riêng tư: theo hệ thống */ }
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
})();
