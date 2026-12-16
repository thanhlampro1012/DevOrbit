# DevOrbit · Bộ khởi động cho Claude Code

Quản lý các repo cá nhân và tạo trang giới thiệu từng sản phẩm. Bản 1.0.0 là phiên bản của bộ bàn giao. Website hoàn chỉnh là đầu ra Claude Code cần xây.

## Bắt đầu trên Windows, macOS hoặc Linux

1. Giải nén toàn bộ ZIP vào một thư mục riêng. Mở thư mục DevOrbit có CLAUDE.md, tránh đặt bên trong repo sẽ công khai.
2. Mở Terminal ở đây, chạy `claude` nếu đã cài Claude Code CLI, hoặc mở thư mục bằng Claude Code trong trình soạn thảo.
3. Dán nguyên nội dung prompts/START.md. Nếu đổi phiên, dùng prompts/CONTINUE.md. Khi muốn kiểm tra độc lập, dùng prompts/REVIEW.md.
4. Khi có yêu cầu cấu hình thật, nhập biến môi trường ở máy/secret store. Đừng dán token vào prompt. Chọn riêng những repo sẽ kết nối và sản phẩm được phép giới thiệu.

## Thử bản mẫu ngay

Cần Node.js 22 trở lên, có npm. Các lệnh dưới đây chạy từ thư mục DevOrbit, không cần npm install cho bản mẫu.

- `npm start` chạy app thật (Node ≥24, dữ liệu giả lập, GitHub mock, SQLite ở `.local/`). Trang công khai: <http://127.0.0.1:4173/> (chỉ sản phẩm đã duyệt). App quản trị: <http://127.0.0.1:4173/admin>, đăng nhập mock bằng token `devorbit-owner-token`. Ctrl+C dừng máy chủ.
- Media, link dùng thử và bản tải chỉ nhận HTTPS trên host được duyệt: đặt `ALLOWED_MEDIA_HOSTS` và `ALLOWED_DOWNLOAD_HOSTS` (phân tách dấu phẩy). `SITE_AUTHOR` đặt tên tác giả trên trang chủ. Ở local, kiểm link là giả lập (không gọi mạng).
- Đo lường mặc định **tắt**. `ANALYTICS_ENABLED=true` bật đếm sự kiện tổng hợp theo ngày (không IP, UA, referrer, cookie; tôn trọng Do-Not-Track/GPC). `ANALYTICS_RATE_PER_MIN` (mặc định 300) giới hạn mỗi cặp sản phẩm–loại sự kiện. `ANALYTICS_ENDPOINT` (HTTPS ở prod) là nơi bản xuất tĩnh gửi sự kiện; không đặt thì bản tĩnh không gắn mã đo lường.
- `npm test` chạy toàn bộ test (domain, API, trang công khai).
- `npm run test:browser` kiểm trên trình duyệt thật (responsive, sáng/tối, tương phản, bàn phím, mạng chậm, tắt JS, 2 phiên, mất mạng). Cần Python + `pip install --user playwright`; mặc định dùng Edge có sẵn (`PW_CHANNEL=chrome` hoặc `chromium` để đổi). Engine khác: `python -m playwright install firefox webkit` rồi đặt `PW_BROWSER=firefox` hoặc `webkit`.
- `SYNC_RETRY_BASE_MS` (mặc định 1000): thời gian chờ gốc khi đồng bộ repo gặp 429/5xx/timeout (thử lại tối đa 3 lần).
- `npm run ci` chạy pipeline đầy đủ (lint → test → trình duyệt → build → quét artifact), ghi nhật ký ở `dist/ci/`.
- Vận hành (chi tiết: `docs/05-runbook.md`): `npm run backup`, `npm run restore -- --file <bản.db>`, `npm run migrate`, `npm run artifact`, `npm run ops -- approve --dir <artifact> --by "Tên"`, `npm run deploy -- --dir <artifact>`, `npm run smoke`, `npm run rollback`. `npm run drill` diễn tập toàn bộ trên thư mục tạm. Biến môi trường mẫu: `.env.example` (chép thành `.env`, `npm start` tự đọc).
- M8 tích hợp thật: GitHub (`GITHUB_TOKEN` hoặc GitHub App, chỉ đọc), đăng nhập Google (`GOOGLE_CLIENT_ID` + `OWNER_UID`/`OWNER_EMAIL`), GitHub Pages (`npm run pages`, chỉ đẩy khi có `--push`). Cách cài: `docs/05-runbook.md` mục 7, 7a, 7b.
- Repo: https://github.com/thanhlampro1012/DevOrbit · CI chạy trên GitHub Actions (Node 24 + 26, Chromium/Firefox/WebKit).
- `npm run demo` mở bản mẫu cũ trong `src/`. `npm run build` tạo một thư mục mới dist/public-… từ samples/catalog.json. Mặc định không có sản phẩm nào được công bố.
- Kiểm thử giao diện bản mẫu cũ tùy chọn trên máy có Python và Playwright. Trong môi trường ảo chạy `python -m pip install playwright`, `python -m playwright install chromium`. Giữ `npm run demo` đang chạy ở cổng mặc định, mở terminal khác chạy `python tests/browser.py`.

Hai luồng thử nghiệm độc lập. Bản xem thử dùng samples/private.json, lưu thay đổi trong localStorage theo trình duyệt, khóa devorbit.demo.1. Nó có thể đọc toàn bộ mẫu và chưa có đăng nhập. Không đưa máy chủ này lên mạng hay nhập thông tin bí mật. Bốn thẻ trưng bày minh họa không phải sự chấp thuận xuất bản.

Bộ xuất tĩnh chỉ nhận projects trong samples/catalog.json. Để thử riêng trên máy, sao chép đối tượng templates/product.draft.json vào mảng, thay nội dung, đặt state thành published, approved thành true và sample thành false cho bản thử đã kiểm tra. allowedHosts là danh sách hostname chính xác cho demo/tải, không gồm giao thức. Mẫu chỉ hỗ trợ URL HTTPS trực tiếp không query/fragment, ID YouTube 11 ký tự và nhãn tải. Để trống trường tùy chọn nếu chưa có tư liệu. Mở index.html trong thư mục vừa tạo. Không gửi cả dist hoặc thư mục nguồn lên host. Các bản xuất cũ vẫn còn trên máy.

## Trong gói

- CLAUDE.md và prompts/ điều khiển việc triển khai, tiếp tục và nghiệm thu.
- docs/ mô tả luồng sử dụng, kỹ thuật, vận hành và quảng bá.
- planning/ có công việc theo giai đoạn, tiêu chí kiểm thử và trạng thái ban đầu.
- templates/ có mẫu nội dung, báo cáo agent, ghi nhận kiểm thử, cấu hình và bàn giao.
- src/, tests/ và samples/ cung cấp bản chạy thử, quy tắc và dữ liệu kiểm thử.

Chưa kết nối tài khoản, tạo hạ tầng, chạy quảng cáo, phát hành file hay đưa website lên mạng. Tên DevOrbit và cách thiết kế là lựa chọn khởi đầu, có thể đổi trong cấu hình thương hiệu khi triển khai. Không có video, số liệu người dùng hay bộ cài thật đi kèm.
