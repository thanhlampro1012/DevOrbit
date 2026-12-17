# DevOrbit · HANDOFF (cập nhật 2026-12-17, sau Pha 2 — GitHub integration, webhook, job bền vững)

> Nguồn sự thật chi tiết theo từng mốc: `planning/STATUS.md`. File này chỉ tóm tắt để người/AI sau bắt nhịp nhanh.

## 1. Dự án là gì

Ứng dụng Node ESM, 0 dependency, gồm hai phần:

- **(a) Website công khai tĩnh** trên GitHub Pages. Trang này chỉ hiện bản đã được duyệt.
- **(b) Admin + API** cho chủ sở hữu. Phần này **chỉ chạy trên máy** (`127.0.0.1:4173`), lưu dữ liệu bằng SQLite ở `.local/`, chưa đưa lên mạng.

Đã làm xong M0 → M10.6, Pha 0 (đồng bộ tài liệu) và Pha 1 (khóa biên prod: cookie HttpOnly + hash phiên, CSRF, rate limit, owner isolation, JWKS Google, runbook §7e HTTPS) và Pha 2 (adapter đủ dữ liệu Quality, webhook `POST /api/webhooks/github` ký HMAC, job đồng bộ bền vững qua restart, `npm run ops -- sync`). Chưa push Pha 2. Bảng rủi ro P0/P1/P2 nằm trong `planning/STATUS.md`.

## 2. Trạng thái hiện tại (đã kiểm 2026-12-17)

- **Trang live:** <https://thanhlampro1012.github.io/DevOrbit/>
  - Tiếng Việt ở gốc, tiếng Anh dưới `/en/`.
  - Có 11 sản phẩm thật; Pin 2 sản phẩm nổi bật: PieWheel và our little universe.
  - Hai giao diện: tối "Deep Space", và sáng "Bản đồ sao" (giấy kem, mực xanh). Trang tự theo cài đặt hệ thống; nút ☀/☾ đổi và nhớ lựa chọn.
  - Đếm lượt xem bằng GoatCounter, mã `thanhlam`. Chỉ chủ dự án xem số liệu.
  - Bản mới nhất: gh-pages `aeafbf6`.
- **Bản tải thử ("Thử nghiệm", file chưa ký số):**
  - `EclipseAscension@v0.1.1-preview`, nằm ở Releases của repo game.
  - `DevOrbit@horizon-v0.1.0-dev` và `DevOrbit@desktop-pet-v1.0.0-rc.1`, nằm ở Releases của DevOrbit vì repo nguồn để riêng tư.
  - SHA-256 đã khớp khi tải lại. Cách build: `docs/05-runbook.md` §7c.
- **Test trên máy (Windows, Node v26.14.0):**
  - `npm test`: 307/307 (Pha 1 `tests/security.test.js`; Pha 2 `contract`, `webhook`, `jobs`).
  - `npm run ci` đạt: lint 47 tệp, unit 307/307, trình duyệt Edge 296/296, artifact, quét.
  - `PW_BROWSER=firefox|webkit npm run -s test:browser`: 296/296.
  - `python scripts/media_variants.py --check`: OK.
  - Các bộ test trình duyệt dùng chung cổng 4391, nên phải chạy lần lượt.
- **⚠ CI trên GitHub Actions đang ĐỎ** từ commit `ab12049` (lần xanh cuối: `babaf68`).
  - Chỉ job `cross-browser (webkit)` trên Linux thất bại; Node 24, Node 26 và Firefox đều xanh.
  - Các test hỏng là test giao diện phụ thuộc thời gian: lọc/bento, nút dính đáy, mục lục cuối trang, tìm không khớp.
  - Đây là rủi ro P1; việc sửa thuộc pha sau.
- **Issue GitHub:** #1 (Google) và #3 (Pages) đã đóng. Còn mở #2: quét QR bằng điện thoại thật.

## 3. Cách đăng bản mới lên Pages

1. `PUBLIC_BASE_URL=https://thanhlampro1012.github.io/DevOrbit npm run -s artifact`
2. `npm run -s ops -- approve --dir <dir> --by "<tên người duyệt>"`
3. `npm run -s deploy -- --dir <dir>`
4. `npm run -s smoke`
5. `npm run -s pages` (chạy thử)
6. `npm run -s pages -- --push`, chỉ làm khi chủ dự án đồng ý.
7. `git push origin main`
8. Kiểm tra trang live.

Sửa nội dung sản phẩm qua API quản trị trên máy (`APP_MODE=local PORT=4410 … apps/api/main.js`): PATCH bản nháp rồi approve, kèm `if-match`.

## 4. Lưu ý quan trọng

- **Riêng tư:** "our little universe" là hồi ký riêng của chủ dự án. Không đăng tên người kia, ảnh `couple-art.jpg` hay nội dung thật.
- **Không ghi bí mật:** không ghi giá trị trong `.env` hay token vào code, commit hoặc log. `samples/private.json` không commit.
- **Theme:** khi thêm màu viết cứng cho nền tối trong `public.css`, thêm luật `[data-theme="light"]` tương ứng. Test sẽ kiểm tương phản AA ở cả hai chế độ.
- **Chưa kiểm trên thiết bị thật:**
  - quét QR bằng điện thoại;
  - Safari thật;
  - trình đọc màn hình;
  - cảnh báo SmartScreen khi chạy bản tải trên máy Windows khác.

## 5. Bước tiếp theo (chờ chủ dự án)

1. Sửa job WebKit trên GitHub Actions (P1): thay các chờ cố định bằng chờ điều kiện, tái hiện trên Linux.
1a. Sau Pha 1: đăng nhập Google một lần ở `http://localhost:4173/admin` để xác nhận JWKS với Google thật (R8). Phiên cũ đã bị vô hiệu khi lên migration v7, nên cần đăng nhập lại.
1b. Sau Pha 2: thêm quyền Contents, Pull requests, Dependabot alerts cho `GITHUB_TOKEN`, chạy `npm run ops -- sync`, xem tab Quality (R10).
2. Chia sẻ link (CV, LinkedIn). Sau vài ngày, xem GoatCounter.
3. Tùy chọn:
   - thêm hướng dẫn SmartScreen ("More info → Run anyway") vào mục Bắt đầu của 3 bản tải;
   - làm ảnh xem trước tiếng Anh cho các trang `/en/`.
4. Khi app ra bản chính thức, đổi trạng thái "Thử nghiệm" thành "Đã phát hành" và cập nhật `downloads`.
