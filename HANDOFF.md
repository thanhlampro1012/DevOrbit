# DevOrbit · HANDOFF (cập nhật 2026-12-16, sau M8)

## 1. Mục tiêu đang làm

Xây DevOrbit theo `prompts/START.md`, gồm hai phần chính:

- Dịch vụ của chủ sở hữu kèm app quản trị, dùng cho repo cá nhân.
- Trang trưng bày công khai, chỉ hiện bản đã được duyệt.

Đã làm xong M0 → M8:

- M0 → M7 chạy cục bộ: một lệnh chạy được, dùng SQLite.
- M8 nối dịch vụ thật:
  - GitHub thật đã xác minh;
  - repo public đã có CI chạy trên GitHub Actions;
  - lệnh đăng GitHub Pages đã sẵn;
  - code đăng nhập Google đã sẵn.

## 2. Trạng thái hiện tại (đã kiểm)

- **Repo:** <https://github.com/thanhlampro1012/DevOrbit> để public.
  - Commit dùng email noreply của GitHub, cấu hình riêng cho repo này.
  - `samples/private.json` (danh sách dự án thật) **không** được commit. Khi clone, `npm run demo` dùng `samples/private.example.json`.
- **Test:**
  - `npm test`: 196/196.
  - Kiểm trên trình duyệt: 258/258 trên Edge 159, Firefox 162 và WebKit 27.2 (`PW_BROWSER=firefox|webkit`).
  - `npm run ci`: đạt.
- **CI trên GitHub:** gồm job `ci` (Node 24 và 26) và `cross-browser` (Firefox, WebKit). Cả 4 job đều xanh ở commit `6da3604`.
- **GitHub thật:** chạy với token của `gh` trên repo DevOrbit.
  - Đọc được 22 repo.
  - Đồng bộ đúng issue #1–#3 và check-run CI thật.
  - Token chỉ truyền qua biến môi trường, không ghi ra file.
- **Mã M8:**
  - `packages/domain/adapters.js`: `createGitHubAdapter`, `issueToItem`;
  - `apps/api/auth.js`: `verifyGoogleToken`;
  - `apps/ops/ops.js`: `publishPages`, `pagesUrlFor`;
  - `apps/admin/app.js`: `setupGoogle`, `loginWith`;
  - test: `tests/github.test.js`, `tests/google.test.js`, `tests/browser/serve-google.mjs`.
- **Cách cài đặt:** `docs/05-runbook.md` mục 7 (Pages), 7a (Google), 7b (GitHub). Chi tiết từng mốc nằm trong `planning/STATUS.md`.

## 3. Vấn đề còn mở

- **Google: đã xác minh thật (2026-12-16).** Client ID thật trong `.env` (không commit), đăng nhập bằng Chrome tại `http://localhost:4173/admin`, phiên có UID Google thật. Nếu Google báo `no registered origin`: thêm `http://localhost` và `http://localhost:4173` vào *Authorized JavaScript origins*, đợi vài phút. Issue #1 chưa đóng (chờ chủ cho phép).
- **Pages chưa bật:** đợi đến khi có sản phẩm thật đã duyệt. Lệnh dùng: `npm run pages`, rồi `npm run pages -- --push`, rồi bật Pages cho nhánh `gh-pages`.
- **GitHub App:** mới test luồng JWT bằng khóa tự sinh, chưa chạy với một App thật. Cách dùng token đã xác minh.
- **Chưa kiểm trên thiết bị thật:** quét QR bằng điện thoại, Safari thật, trình đọc màn hình.
- **Rác trong `dist/preview/`:** `d-lkrfvcdl`, `d-8hwdt07y`. Chờ chủ dự án cho phép xóa.
- **`tests/browser.py`:** test cũ của bản mẫu legacy, chưa chạy lại.
- **Issue mở trên GitHub:** #1 (Google), #2 (QR), #3 (Pages). Đây là việc thật, đồng thời là dữ liệu kiểm đồng bộ.

## 4. Bước tiếp theo

Chờ chỉ thị của chủ dự án. Ưu tiên:

1. Đóng issue #1 (Google đã xác minh) khi chủ cho phép.
2. Nhập sản phẩm thật, duyệt, rồi `npm run pages -- --push`.
3. Kiểm trên điện thoại thật.
