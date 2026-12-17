# DevOrbit · HANDOFF (cập nhật 2026-12-17, sau M10.5)

> Nguồn sự thật chi tiết theo từng mốc: `planning/STATUS.md`. File này chỉ tóm tắt để người/AI sau bắt nhịp nhanh.

## 1. Dự án là gì

Ứng dụng Node ESM, 0 dependency, gồm hai phần:

- **Phần quản trị** cho chủ sở hữu, chạy trên máy, lưu dữ liệu bằng SQLite ở `.local/`.
- **Trang trưng bày công khai** trên GitHub Pages. Trang này chỉ hiện bản đã được duyệt.

Đã làm xong M0 → M10.5.

## 2. Trạng thái hiện tại (đã kiểm 2026-12-17)

- **Trang live:** <https://thanhlampro1012.github.io/DevOrbit/>
  - Tiếng Việt ở gốc, tiếng Anh dưới `/en/`.
  - Có 11 sản phẩm thật; Pin 2 sản phẩm nổi bật: PieWheel và our little universe.
  - Hai giao diện: tối "Deep Space", và sáng dịu mắt. Trang tự theo cài đặt hệ thống; nút ☀/☾ đổi và nhớ lựa chọn.
  - Đếm lượt xem bằng GoatCounter, mã `thanhlam`. Chỉ chủ dự án xem số liệu.
  - Bản mới nhất: gh-pages `b1d67be`.
- **Bản tải thử ("Thử nghiệm", file chưa ký số):**
  - `EclipseAscension@v0.1.1-preview`, nằm ở Releases của repo game.
  - `DevOrbit@horizon-v0.1.0-dev` và `DevOrbit@desktop-pet-v1.0.0-rc.1`, nằm ở Releases của DevOrbit vì repo nguồn để riêng tư.
  - SHA-256 đã khớp khi tải lại. Cách build: `docs/05-runbook.md` §7c.
- **Test:**
  - `npm run ci` đạt: lint 43 tệp, unit 232/232, trình duyệt Edge 288/288, artifact, quét.
  - `PW_BROWSER=firefox|webkit npm run -s test:browser`: 288/288.
  - Các bộ test trình duyệt dùng chung cổng 4391, nên phải chạy lần lượt.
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

1. Chia sẻ link (CV, LinkedIn). Sau vài ngày, xem GoatCounter.
2. Tùy chọn:
   - thêm hướng dẫn SmartScreen ("More info → Run anyway") vào mục Bắt đầu của 3 bản tải;
   - làm ảnh xem trước tiếng Anh cho các trang `/en/`.
3. Khi app ra bản chính thức, đổi trạng thái "Thử nghiệm" thành "Đã phát hành" và cập nhật `downloads`.
