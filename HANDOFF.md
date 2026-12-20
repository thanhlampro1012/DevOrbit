# DevOrbit · HANDOFF (cập nhật 20/12/2026)

## Bản Pages ngày 20/12/2026 · 17 dự án

- [Kế hoạch đã rà](planning/DANH-GIA-DEVORBIT-2026-12-20.md) và [cách theo dõi sau khi phát hành](planning/THEO-DOI-DEVORBIT.md). Mốc D0 bắt đầu khi có người dùng thử thật.
- Bản dựng cho [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/) có mã `site-2026-12-20T03-55-45-052Z-2d9b15`. Xem trước bằng `node ./dist/artifacts/site-2026-12-20T03-55-45-052Z-2d9b15/preview.mjs 4572` rồi mở [trang thử](http://127.0.0.1:4572/DevOrbit/). Script kiểm checksum và bỏ thống kê khỏi preview.
- Windows khóa thư mục live cũ. Đợt này dùng staging riêng tại `dist/olu-release-20261220/stage`. Bản trong `dist/staging` vẫn là bản trước. Khi phát hành tiếp, kiểm tra đúng mã artifact và thư mục đích trước khi push.
- CI local đạt 379 test và 1.024 kiểm tra trình duyệt. Bản Pages đạt 958 kiểm tra smoke, 484 tệp khớp checksum. Bìa Our Little Universe mới có một JPG và năm WebP. Bằng chứng trong `dist/olu-release-20261220`, báo cáo trước khi thay bìa trong `dist/rollout-26/QA.md`. Thư mục dist chỉ có ở máy tạo bản dựng.
- Thư kem Our Little Universe đứng đầu, chỉ dùng ảnh đã ẩn danh và nội dung mẫu. Tiếp theo là PieWheel. Danh mục có CSS và JS riêng. Trang chi tiết dùng product.css. Gợi ý tìm kiếm, lời dẫn từng dự án và ví dụ minh họa trong apps/api/project-guides.js. Năm ảnh chia sẻ trong apps/public/share cần đi kèm mã nguồn.
- Xem lại lưu tại trình duyệt. Tùy chọn lượt xem tách khỏi chia sẻ tương tác. Góp ý chỉ là bản nháp email. Chưa công bố CV, chưa có dữ liệu đo D7/D30 từ khách thật. Giữ riêng thông tin người dùng, không tự ý phát hành bản local.


> **Báo cáo bàn giao cuối: `planning/QA-PHA7.md`** (Q01–Q20 20/20 PASS ở mức tự động/mô phỏng; chưa production-ready — xem §5; checklist 5 phút trên điện thoại ở §9 trước khi đăng Pages).

> Nguồn sự thật chi tiết theo từng mốc: `planning/STATUS.md`. File này chỉ tóm tắt để người/AI sau bắt nhịp nhanh.

## 1. Dự án là gì

Ứng dụng Node ESM, 0 dependency, gồm hai phần:

- **(a) Website công khai tĩnh** trên GitHub Pages. Trang này chỉ hiện bản đã được duyệt.
- **(b) Admin + API** cho chủ sở hữu. Phần này **chỉ chạy trên máy** (`127.0.0.1:4173`), lưu dữ liệu bằng SQLite ở `.local/`, chưa đưa lên mạng.

Đã làm xong M0 → M10.6, Pha 0 (đồng bộ tài liệu) và Pha 1 (khóa biên prod: cookie HttpOnly + hash phiên, CSRF, rate limit, owner isolation, JWKS Google, runbook §7e HTTPS) và Pha 2 (adapter đủ dữ liệu Quality, webhook `POST /api/webhooks/github` ký HMAC, job đồng bộ bền vững qua restart, `npm run ops -- sync`). Bảng rủi ro P0/P1/P2 nằm trong `planning/STATUS.md`. Pha 3: artifact Pages tự chứa ảnh đã duyệt (`assets/`, SHA-256 trong manifest), video ghim commit jsDelivr, URL chuẩn `/p/<slug>/`, `?v=<hash>` cho CSS/JS, meta CSP/referrer, `npm run ops -- check-links` và `smoke --check-external` (đã chạy với mạng thật). Pha 4: `public.js` không còn chặn vẽ (FCP đo được −20…31%), tìm theo công nghệ + chip lọc, nút × và "Hiện tất cả", breadcrumb + JSON-LD, nút chép SHA-256, Lightbox không rác lịch sử + bấm nền để đóng, chế độ `lite` cho máy yếu, minify nhẹ khi build. Pha 5: Admin viết lại thành App Shell "Developer Workbench" (sidebar/thanh tab, Dark Dimmed + Bình minh, khóa theme riêng `devorbit-admin-theme`, icon SVG), đủ 10 khu vực (Tổng quan, Kanban, Lộ trình, Agent & report, Repo, Chất lượng, Tài liệu, Studio, Thống kê, Cài đặt); không còn `prompt()` — chuyển cột/đóng lỗi/xóa dùng `<dialog>` (Esc = hủy, không gửi); Studio sửa đủ trường + bản dịch EN, `body` là textarea giữ đoạn, xóa nháp có If-Match. API mới: tài liệu CRUD (`safeMarkdown`), sửa agent + prompt có phiên bản, trạng thái nháp, cài đặt (Google/phiên/sao lưu). Pha 6: `npm run ops -- backup-copy --dest <ngoài repo>` (verify SHA-256 tại đích), retention `prune --keep N` (giữ bản pre-restore/pre-migrate mới nhất), `release --by` (backup → artifact → duyệt → deploy → smoke → pages chạy thử, không bao giờ push), `ops status`; `GET /api/admin/health` + `/healthz` tối giản; khối cảnh báo ở Tổng quan/Cài đặt (`packages/domain/health.js`); log JSON ra stderr đã che bí mật (`packages/domain/logger.js`); CI quét bí mật repo (`scripts/scan-secrets.mjs`) + `media_variants --check` + upload bằng chứng cross-browser; workflow hằng tuần `link-check.yml` (`scripts/link-check.mjs`); runbook §3.1–3.2 và §10 (5 kịch bản sự cố). Pha 7: nghiệm thu Q01–Q20 (`planning/QA-PHA7.md`, `templates/qa.csv`), ma trận trình duyệt đủ 7 bề rộng × sáng/tối × giảm chuyển động × tắt JS + `/en/` + Admin + forced-colors, sửa lỗi log làm treo server khi stderr là pipe không ai đọc. **Đã push `ba0f2c9` (CI GitHub xanh 4/4) và đăng Pages gh-pages `9642853` ngày 2026-12-18 (live 18/18).** Đã ngắt 2 repo mẫu `r-meal`/`r-pet` (sync exit 0).

## 2. Mốc kiểm tra cũ ngày 19/12/2026

- **Trang live:** <https://thanhlampro1012.github.io/DevOrbit/>
  - Tiếng Việt ở gốc, tiếng Anh dưới `/en/`.
  - Có **17 sản phẩm thật** (Web 7 · Windows 4 · Game 6 — gồm 4 game Roblox Luau mới: **Night Shift Anomaly**, **Night Bus Express**, **Draw & Weld Cart Survival**, **Ragdoll Delivery Chaos**, cùng **Voice Studio**, **Motion Control Studio**, **Remote & Intern Finder v1.1** chụp ảnh live mới và **PieWheel**); ghim 2 sản phẩm nổi bật: PieWheel và our little universe.
  - Tính năng Đợt 3 & tối ưu hiệu năng: `/changelog/` (31 mục), `/uses/` 3 cột, tìm nhanh `Ctrl+K` (0ms), lọc trạng thái + sắp xếp + Bento C3, Case Study 3 thẻ, QR SVG nội tuyến, Lightbox strip + zoom 1:1, tự nhận OS ở Launch Console, nút "Về đầu trang ↑" đặt `id="top"` trên `<body>`; giảm **87–97.8% CPU nhàn rỗi** và **73–80% VRAM canvas**, tự ngủ sau 15s idle.
  - Hai giao diện: tối "Deep Space", và sáng "Bản đồ sao" (giấy kem, mực xanh). Trang tự theo cài đặt hệ thống; nút ☀/☾ đổi bằng chuyển cảnh Eclipse tròn và nhớ lựa chọn.
  - Đếm lượt xem bằng GoatCounter, mã `thanhlam`. Chỉ chủ dự án xem số liệu.
- **Admin Workbench (13 tab):** Tổng quan (+CRUD dự án), Kanban (sửa thẻ + lọc mốc), Lộ trình (mở rộng việc), Agent, Repo (+Đồng bộ tất cả), Chất lượng, Tài liệu, Studio (+Case Study, kéo changelog GitHub, trình tạo dòng Changelog/FAQ/Tải), **Phát hành**, **Hồ sơ**, Thống kê, **Nhật ký (Audit)**, Cài đặt.
- **Bản tải thử ("Thử nghiệm", file chưa ký số):**
  - `Voice_Studio@v0.9.8-rc.3` (Standalone + Lite ZIP) và `Motion_Control_Studio@v1.1.0-rc.1` (Native C++20 ONNX Setup/Portable/Lite + Python Setup) trên Releases của từng repo.
  - `EclipseAscension@v0.1.1-preview`, nằm ở Releases của repo game.
  - `DevOrbit@horizon-v0.1.0-dev` và `DevOrbit@desktop-pet-v1.0.0-rc.1`, nằm ở Releases của DevOrbit vì repo nguồn để riêng tư.
  - Toàn bộ SHA-256 đã khớp và qua `smoke --check-external` (`682/682`, 0 link hỏng).
- **Test tại mốc cũ trên Windows, Node v26.14.0**
  - `npm test`: **375/375** đạt.
  - `npm run ci` đạt: lint 73 tệp, quét bí mật sạch, media --check (85 ảnh / 250 WebP), unit **375/375**, trình duyệt Edge **953/953**, artifact & quét đạt. `npm run drill` đạt 11 kịch bản.
  - `PW_BROWSER=firefox|webkit npm run -s test:browser`: **948/948** (Đợt 3 + tối ưu hiệu năng) + **23/23** kiểm tra hồi quy nút Về đầu trang (có JS & tắt JS). Chạy riêng một bước: `PW_ONLY=run_pha7_matrix`.
  - `python scripts/media_variants.py --check`: OK.
  - Các bộ test trình duyệt dùng chung cổng 4391 (có thể đổi bằng `PW_PORT`), nên chạy lần lượt từng trình duyệt để tránh cạn bộ nhớ ảo trên Windows.
- **Đồng bộ GitHub thật:** `npm run ops -- sync` đạt **17/17 repo** (còn thiếu quyền `dependabot_alerts` và quyền đọc 2 repo private theo `OWNER-TODO.md` §1).
- **Issue GitHub:** #1 (Google) và #3 (Pages) đã đóng. Còn mở #2: quét QR bằng điện thoại thật.

## 3. Cách đăng bản mới lên Pages

1. `PUBLIC_BASE_URL=https://thanhlampro1012.github.io/DevOrbit/ npm run -s ops -- release --by "<tên người duyệt>"` — gộp backup → artifact → duyệt → deploy → smoke → pages chạy thử (Pha 6). Dừng ở bước lỗi đầu tiên.
2. Xem `dist/pages/<id>`.
3. `npm run -s pages -- --push`, chỉ làm khi chủ dự án đồng ý.
4. `git push origin main`
5. Kiểm tra trang live: `node scripts/link-check.mjs --base https://thanhlampro1012.github.io/DevOrbit/`.

Sửa nội dung sản phẩm qua API quản trị trên máy (`APP_MODE=local PORT=4410 … apps/api/main.js`): PATCH bản nháp rồi approve, kèm `if-match`.

## 4. Lưu ý quan trọng

- **Riêng tư:** "our little universe" là hồi ký riêng của chủ dự án. Không đăng tên người kia, ảnh `couple-art.jpg` hay nội dung thật.
- **Không ghi bí mật:** không ghi giá trị trong `.env` hay token vào code, commit hoặc log. `samples/private.json` không commit.
- **Admin (Pha 5):** CSP `style-src 'self'` không cho thuộc tính `style` nội tuyến — dùng class hoặc CSSOM (`el.style.width = …`). Mọi câu hỏi dùng `ask()` (`<dialog>`), không dùng `prompt()/confirm()` (test `pha5.test.js` chặn).
- **Log (Pha 6):** `logEvent()` ghi JSON ra **stderr** (stdout của CLI là kết quả JSON — đừng đổi). Sự kiện từ `audit()` tự ánh xạ; mã phiên trong `auth.*` chỉ ghi 8 ký tự. `APP_MODE=test` tắt log; test dùng `setLogSink`.
- **Theme:** khi thêm màu viết cứng cho nền tối trong `public.css`, thêm luật `[data-theme="light"]` tương ứng. Test sẽ kiểm tương phản AA ở cả hai chế độ.
- **Theme Admin:** `apps/admin/theme.js` (phục vụ ở `/admin-theme.js`, chặn trong `<head>`) đặt `data-theme` trước lần vẽ đầu. Đổi khóa/quy tắc theme trong `js/core.js` thì sửa cả tệp này.
- **Admin là ES module:** `apps/admin/app.js` (`<script type="module">`) chỉ còn đăng nhập + khởi động. Tiện ích chung ở `apps/admin/js/core.js`; mỗi tab một tệp `apps/admin/js/<tab>.js`, phục vụ tại `/admin-js/<tab>.js` (server tự đăng ký mọi tệp `[a-z-]+.js` trong thư mục lúc khởi động ⇒ thêm tệp mới thì khởi động lại). Thêm tab: viết `renderX` trong tệp mới, đăng ký vào `RENDER` ở `app.js`, khai báo trong `TABS` ở `core.js`.
- **Minify:** `packages/domain/minify.js` giữ nguyên dòng trong template literal nhiều dòng; không đổi tên biến. Thêm cú pháp lạ vào `apps/public/*.js` thì chạy `tests/pha4.test.js`.
- **Chưa kiểm trên thiết bị thật:**
  - quét QR bằng điện thoại;
  - Safari thật;
  - trình đọc màn hình;
  - cảnh báo SmartScreen khi chạy bản tải trên máy Windows khác (trang sản phẩm đã có hướng dẫn "More info → Run anyway").

## 5. Bước tiếp theo (chờ chủ dự án)

Danh sách việc chỉ chủ dự án làm được: `planning/OWNER-TODO.md`.

1a. Sau Pha 1: đăng nhập Google một lần ở `http://localhost:4173/admin` để xác nhận JWKS với Google thật (R8). Phiên cũ đã bị vô hiệu khi lên migration v7, nên cần đăng nhập lại.
1b. Đã sync thật 2026-12-18 (10/10 repo đạt, R10). Còn: thêm quyền **Dependabot alerts** cho token (mọi repo) và Contents, Pull requests, Checks cho 2 repo private (2 repo demo `r-meal`/`r-pet` đã ngắt 2026-12-18, `ops sync` exit 0).
2. Chia sẻ link (CV, LinkedIn). Sau vài ngày, xem GoatCounter.
3. Đã xong 2026-12-18: mục Bản tải tự hiện hướng dẫn SmartScreen khi có bản Windows; trang `/en/` đã có ảnh xem trước (`og:image` = ảnh bìa sản phẩm nổi bật).
4. Khi app ra bản chính thức, đổi trạng thái "Thử nghiệm" thành "Đã phát hành" và cập nhật `downloads`.
