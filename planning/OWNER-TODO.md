# Việc của chủ dự án

Chỉ ghi những việc Claude **không tự làm được**: cần tài khoản, quyền, thiết bị thật hoặc quyết định của bạn. Mọi việc khác Claude tự làm.
Làm sau khi xong hết các pha. Làm xong mục nào thì đánh dấu `[x]` và ghi ngày.

Cập nhật: 2026-12-18 (sau Pha 7 — bàn giao cuối: `planning/QA-PHA7.md`)

## 0. Cho phép đăng các pha lên GitHub (quyết định của bạn)

- [ ] Làm checklist 5 phút trên iPhone + Android ở `planning/QA-PHA7.md` §9 (thay cho các mục thiết bị thật rải rác ở §5).
- [ ] Nói với Claude "push" để đẩy các commit Pha 3 → Pha 7 lên `main`. Hiện chúng chỉ nằm trên máy.
  Sau khi push, workflow mới `link-check` (Pha 6) mới xuất hiện trên GitHub; nó tự chạy mỗi thứ Hai, hoặc bấm tay ở tab Actions → link-check → Run workflow.
- [ ] Nói với Claude "đăng Pages" để đăng lại trang live bằng artifact mới. Trang mới tự chứa ảnh (không còn đọc từ `raw.githubusercontent.com`), dùng URL `/p/<slug>/` và có `?v=` cho CSS/JS. Hoặc tự chạy theo `docs/05-runbook.md` §6–7:
  ```powershell
  $env:PUBLIC_BASE_URL = "https://thanhlampro1012.github.io/DevOrbit/"
  npm run ops -- release --by "Phạm Thành Lâm"   # Pha 6: backup → artifact → duyệt → deploy → smoke → pages chạy thử
  npm run smoke -- --check-external
  npm run pages -- --push
  ```

## 1. GitHub token: thêm quyền (R10)

- [ ] Mở GitHub → Settings → Developer settings → Fine-grained tokens → token đang dùng trong `.env` (`GITHUB_TOKEN`).
- [ ] Thêm quyền **Dependabot alerts: Read-only** cho mọi repo đã chọn.
- [ ] Với 2 repo private **Desktop-Pet** và **HORIZON-Somewhere-Away**, thêm quyền **Contents**, **Pull requests**, **Checks** (đều Read-only).
- [ ] Chạy lại lệnh sau. Kết quả cần thấy: `missingPermissions` rỗng ở các repo.
  ```powershell
  npm run ops -- sync
  ```

Vì sao cần: hiện tab Quality báo "Chưa có dữ liệu (thiếu quyền Dependabot alerts)" ở mọi repo.

## 2. Dọn 2 repo demo

- [ ] Vào Admin → tab Repo → **Ngắt kết nối** `meal-happy` (r-meal) và `desktop-pet` (r-pet). Đây là repo mẫu, không có trên GitHub.

Vì sao cần: hai repo này làm `npm run ops -- sync` luôn báo lỗi (exit 1). Claude không tự ngắt vì đây là dữ liệu thật của bạn.

## 3. Đăng nhập Google một lần (R8)

- [ ] Chạy `npm start` rồi mở `http://localhost:4173/admin` và đăng nhập bằng Google.

Vì sao cần: Pha 1 đổi cách kiểm đăng nhập sang JWKS. Cách mới mới chỉ được test bằng khóa tự sinh, chưa thử với Google thật. Phiên cũ đã hết hiệu lực khi DB lên migration v7.

Lưu ý: lần chạy `npm start` đầu tiên sẽ nâng DB thật từ v6 lên v8. Nếu muốn an toàn, chạy `npm run backup` trước.

## 4. Quyết định hạ tầng cho Admin/API (R2), không gấp

- [ ] Chọn: giữ Admin chỉ chạy trên máy, **hoặc** đưa lên server có HTTPS (Caddy, Nginx hoặc Cloudflare Tunnel, xem `docs/05-runbook.md` §7e).
- [ ] Chỉ khi đưa lên server: đặt `GITHUB_WEBHOOK_SECRET` rồi tạo webhook trên GitHub (runbook §7b2).

## 5. Thiết bị thật

- [ ] Quét mã QR trên trang sản phẩm bằng điện thoại thật (issue #2).
- [ ] Tùy chọn: mở site bằng Safari trên iPhone và thử trình đọc màn hình (VoiceOver hoặc NVDA).
- [ ] Sau khi đăng Pha 4 (R12), thử trên điện thoại thật:
  - bấm nút "Chép SHA-256" ở trang có bản tải, rồi dán ra chỗ khác xem có đúng mã không;
  - bấm một chip công nghệ ở cuối trang chủ, xem danh mục có lọc đúng không;
  - mở ảnh, vuốt qua vài ảnh, rồi bấm Back: trang phải quay về trang trước, không lùi qua từng ảnh.
- [ ] Pha 5 (R13): mở Admin trên máy (`npm start`, vào `http://localhost:4173/admin`) và thử bằng tay vài phút:
  - kéo một thẻ Kanban sang "Bị chặn", điền lý do; thử bấm Esc ở hộp thoại — thẻ phải giữ nguyên cột;
  - mở Studio, sửa phần Giới thiệu có 2 đoạn và tab Tiếng Anh, bấm Lưu, mở lại xem còn đúng không;
  - nếu dùng điện thoại hoặc trình đọc màn hình (NVDA): thử thanh tab và hộp thoại.

## 6. GoatCounter

- [ ] Đăng nhập `thanhlam.goatcounter.com` sau vài ngày để xem có số liệu không.

## 7. Tùy chọn: kiểm link định kỳ

- [ ] Nếu muốn máy tự kiểm link hằng ngày, tạo lịch trong Task Scheduler (Claude không tự sửa lịch hệ thống của bạn):
  ```powershell
  schtasks /Create /SC DAILY /ST 09:00 /TN "DevOrbit check-links" /TR "cmd /c cd /d D:\GITHUB\DevOrbit && npm run ops -- check-links >> dist\check-links.log 2>&1"
  ```

## 8. Sao lưu ngoài máy (Pha 6)

Claude không biết bạn dùng OneDrive, Google Drive hay ổ rời, và không tự sửa lịch hệ thống của bạn.

- [ ] Chọn một thư mục **ngoài** ổ chứa repo, rồi chạy một lần để kiểm:
  ```powershell
  npm run backup -- --keep 20
  npm run ops -- backup-copy --dest "$env:OneDrive\DevOrbit-backup"
  ```
  Kết quả phải có `"ok": true` và `sha256` trùng với bản trong `backups\`.
  Bản sao không mã hóa (R14): dùng thư mục của riêng bạn và bật 2FA cho tài khoản OneDrive/Google; hoặc dùng ổ rời mã hóa BitLocker.
- [ ] Tùy chọn: tạo lịch hằng tuần trong Task Scheduler (sửa đường dẫn đích cho đúng máy bạn):
  ```powershell
  schtasks /Create /SC WEEKLY /D SUN /ST 21:00 /TN "DevOrbit backup" /TR "cmd /c cd /d D:\GITHUB\DevOrbit && npm run backup -- --keep 20 && npm run ops -- backup-copy --dest \"%OneDrive%\DevOrbit-backup\" >> dist\backup.log 2>&1"
  ```
- [ ] Tùy chọn: nếu đưa Admin/API lên mạng (R2), trỏ uptime monitor (vd. UptimeRobot miễn phí) vào `https://<admin>/healthz`. Endpoint này không lộ dữ liệu.
