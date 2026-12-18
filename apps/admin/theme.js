// DevOrbit · Admin · đặt giao diện sáng/tối TRƯỚC khi trang vẽ (script chặn, rất nhỏ, nạp trong <head>).
// Cùng quy tắc với applyTheme() trong app.js: lựa chọn đã lưu ('devorbit-admin-theme') > cài đặt hệ thống.
// Không có script này, app.js (defer) mới đặt data-theme sau lần vẽ đầu => nháy sai màu 1 khung hình.
(function () {
  var t = null;
  try { t = localStorage.getItem('devorbit-admin-theme'); } catch (e) { /* chế độ riêng tư: theo hệ thống */ }
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
})();
