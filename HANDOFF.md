# DevOrbit · HANDOFF (cập nhật 2026-12-16, sau M7)

## 1. Mục tiêu đang làm

Xây DevOrbit theo `prompts/START.md`, gồm hai phần chính:

- Dịch vụ của chủ sở hữu kèm app quản trị, dùng cho repo cá nhân.
- Trang trưng bày công khai, chỉ hiện bản đã được duyệt.

Đã làm xong các mốc M0 → M7 ở mức chạy cục bộ: một lệnh chạy được, SQLite, GitHub và Google đều là bản giả lập.
Đang chờ lệnh tiếp theo từ chủ dự án.

## 2. Trạng thái hiện tại (đã kiểm)

- **Test:** `npm test` đạt 166/166. `npm run test:browser` đạt 251/251 trên cả Edge 159, Firefox 162 và WebKit 27.2 (Playwright Python 1.66, `PW_BROWSER=firefox|webkit`).
- **Pipeline:** `npm run ci` đạt.
- **Diễn tập vận hành:** `npm run drill` đạt.
- **Các lệnh khác:** `npm start`, `npm run demo` và `npm run build` đều chạy được.
- **Chi tiết từng mốc:** lỗi đã sửa và bảng Q01–Q20 có bằng chứng nằm trong `planning/STATUS.md`.
- **Vận hành:** `docs/05-runbook.md` mô tả backup/restore, migrate, artifact → duyệt → deploy staging → smoke → rollback.
- **Mã chính:**
  - `apps/api/server.js`: API cho admin và trang công khai;
  - `apps/api/sync.js`: đồng bộ, có thử lại;
  - `apps/ops/`: các lệnh vận hành;
  - `apps/admin/`: SPA quản trị;
  - `apps/public/`: phần tăng cường cho trang công khai;
  - `packages/domain/`: luật nghiệp vụ, schema v1–v6, QR, promo, analytics.

## 3. Vấn đề còn mở (không phải lỗi đã biết)

- **Chưa xác minh với dịch vụ thật** vì chưa có credential hoặc quyền:
  - Google ID token và GitHub App;
  - kiểm link qua mạng thật;
  - GitHub Actions (file workflow đã viết nhưng chưa push);
  - hosting Pages/Firebase.
- **Chưa kiểm trên thiết bị thật:** điện thoại (quét QR, cảm ứng, mạng chậm), trình đọc màn hình, Firefox/WebKit.
- **Rác cũ trong `dist/`:**
  - `dist/preview/d-lkrfvcdl` là rác do một lần test lỗi trước đây để lại, đang chờ chủ dự án cho phép xóa;
  - `dist/preview/d-8hwdt07y` có từ trước.
- **Test cũ chưa chạy lại:** `tests/browser.py` cũ dành cho bản mẫu legacy.
- **Lưu ý trạng thái duyệt:** artifact trong `dist/ci/` **chưa được duyệt**. Các lần duyệt trong diễn tập và test chỉ dùng tên người diễn tập, trên thư mục tạm.

## 4. Bước tiếp theo cần làm ngay

Chờ chỉ thị của chủ dự án. Các hướng có thể làm:

1. Có credential thì nối Google/GitHub thật, chạy test contract và bỏ nhãn "chưa xác minh".
2. Push repo, chạy `.github/workflows/ci.yml` trên GitHub, rồi chọn hosting và làm theo runbook mục 7.
3. Kiểm trên điện thoại thật (QR, cảm ứng, 3G) và chạy thêm Playwright trên Firefox/WebKit.
