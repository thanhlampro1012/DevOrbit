# Trạng thái

Cập nhật: 2026-12-16. Môi trường kiểm: Windows 11, Node v26.14.0 (`engines >=24`, dùng `node:sqlite`), 0 dependency.
Mọi kết quả dưới đây chạy trên **dữ liệu giả lập + GitHub mock + SQLite cục bộ**. Không có mục nào là bằng chứng tích hợp thật.
Chưa mốc nào được chủ dự án duyệt.

## Lệnh chạy lại

| Việc | Lệnh | Kết quả 2026-12-16 |
|---|---|---|
| Toàn bộ test | `npm test` (= `node --test tests/`) | 166/166 đạt (core + domain + api + showcase + qr + promo + analytics + hardening + sync + ops) |
| Trình duyệt thật | `npm run test:browser` (Playwright 1.66 Python + Edge 159 có sẵn) | 258/258 đạt trên Edge; `PW_BROWSER=firefox|webkit` cũng 258/258 (CI chạy cả hai). Không gọi mạng ngoài (host giả bị chặn, trả dữ liệu cục bộ) |
| Pipeline | `npm run ci` | lint → types (n/a, JS thuần) → 197/197 → browser 258/258 → build artifact → quét: **CI ĐẠT**. Nhật ký `dist/ci/<thời điểm>/ci.log` |
| Diễn tập vận hành | `npm run drill` | 22 lệnh CLI thật trên thư mục tạm (backup, verify, migrate ↓↑, artifact, deploy chưa duyệt bị chặn, duyệt, deploy, smoke, gỡ → artifact mới, rollback bị chặn, rollback hợp lệ, restore giữ bản đã gỡ): **ĐẠT**. Nhật ký `dist/drill/<thời điểm>/drill.log` |
| Hiệu năng (60 sản phẩm) | script đo trong phiên, không commit | Sau cache `publishedItems` (khóa `total_changes`+`data_version`): `/` 15,2→1,8 ms; `/p/…` 12,4→0,8 ms; share+QR 23,4→3,9 ms; xuất site 121→38 ms |
| App + trang công khai | `npm start` (= `node apps/api/main.js`) | Bind 127.0.0.1:4173, nhãn DEMO; `/` danh mục 200, `/admin` 200, `/p/khong-co` 404, robots/sitemap 200 |
| Mẫu legacy | `npm run demo` (= `node src/preview.js`) | `/`, `/app.js`, `/core.js`, `/style.css`, `/samples.json` đều 200 |
| Build mẫu | `npm run build` | exit 0, `0 sản phẩm · dist/public-<timestamp>` (đúng: chưa có sản phẩm duyệt) |

## Bảng mốc

| Mốc / ID | Trạng thái | Tệp chính | Bằng chứng | Điểm chặn / bước tiếp |
|---|---|---|---|---|
| M0.1 | Đạt test tự động | `package.json`, `packages/domain/config.js`, `apps/api/main.js` | Q01 trong `tests/api.test.js`: prod thiếu khóa → exit 1; prod `DEMO=true`/origin http → từ chối; local chỉ loopback | Chưa có CI từ xa (không được phép đẩy repo) |
| M0.2 | Đạt test tự động | `packages/domain/schema.js` (migration v1–v4), `adapters.js`, `fixtures.js` | Test Q17: lên v4 rồi xuống hết không lỗi; kiểm tay v3→v4 giữ phiên cũ | Adapter GitHub thật: **chưa xác minh** (không có credential) |
| M1.1 | Đạt test (mock) | `apps/api/auth.js` | Q02: khách 401 mọi route; Google UID lạ 403 (tokeninfo giả lập); phiên hết hạn 401 + xóa; dữ liệu chủ khác 403; logout | Đăng nhập Google thật **đã xác minh** 2026-12-16 (xem M8) |
| M1.2 | Đạt test (mock) | `apps/api/sync.js`, `server.js` | Q03/Q04: webhook trùng `requestId` bỏ qua; import chỉ repo được chọn, không trùng; 2 repo/1 dự án, ngắt 1 → tiến độ không đổi | 429/timeout/đổi tên mới có ở test domain, chưa có ở API |
| M1.3 | Đạt test | `server.js`, `apps/admin/*` | Q19: tìm không dấu `hanh dong` → Eclipse; total khớp danh sách; UI tĩnh đúng content-type + CSP | Chưa kiểm liên kết chết trong UI |
| M2.1 | Đạt test | `server.js` | Q05: trọng số/bằng chứng/lý do bắt buộc (422); nghiệm thu → mở lại → hủy có lịch sử; mốc trống không chia 0 | — |
| M2.2 | Một phần | `server.js`, `apps/admin/app.js` | Q05 vòng phụ thuộc 409; Q09 If-Match: bản cũ 409, không ghi đè | Q06 (bàn phím/cảm ứng Kanban) cần kiểm trên trình duyệt |
| M2.3 | Đạt test | `server.js`, `schema.js` v4 | Q10/Q20: chưa duyệt → 404; preview không xuất bản; sửa sau duyệt không lộ; duyệt lại → 1 bản `published`; gỡ → 404 + sitemap sạch. Q11/Q12: URL `javascript:` → 422 | — |
| M3.1 | Đạt test | `server.js` | Q07: report không tự duyệt; trùng idempotent; thiếu key/sai schema 422; chứa token → 422; chứa chỉ thị → chỉ lưu, `pending`; duyệt 1 lần | — |
| M3.2 | Đạt test | `server.js`, `rules.js` | Q08: P1 mở → gate không sẵn sàng; overview đếm P0/P1; bug PATCH cần If-Match | — |
| M4.1 | Đạt test (API) | `server.js`, `apps/admin/app.js` (Studio) | `tests/showcase.test.js`: media cần alt + HTTPS host duyệt, không trùng, chỉ ra public sau duyệt; so sánh draft ↔ bản đang hiển thị; preview noindex; khôi phục revision cũ (1 bản published) | UI Studio chưa kiểm trên trình duyệt |
| M4.2 | Đạt test (HTML) | `apps/api/public-site.js`, `apps/public/*` | `/` danh mục SSR (nổi bật, lọc nền tảng, tìm không dấu, đếm khớp); chi tiết: CTA theo nền tảng (Dùng thử / Tải cho Windows / Xem video), video chỉ poster tới khi bấm, lightbox `:target` + phím/vuốt, JSON-LD không rating, canonical/OG/Twitter, đường dẫn con `/DevOrbit/`, 404 noindex, robots, sitemap XML. Tương phản màu: 15 cặp sáng/tối đều ≥ 4.5 | Q16/Q18 (360–1440 px, zoom 200%, mạng chậm) chưa đo bằng trình duyệt: thiếu Playwright |
| M4.3 | Đạt test (giả lập) | `rules.js` `publicDownload`, `adapters.js` link checker, `schema.js` v5 `link_state` | Bản tải: chặn URL có query/token, http, SHA sai; link hỏng bị ẩn, trang vẫn hiện; thu hồi riêng 1 bản có hiệu lực ngay, kiểm định kỳ không tự bật lại; bật lại phải kiểm lại; checker HTTP: redirect ngoài miền → hỏng (fetch giả lập) | Kiểm link trên mạng thật **chưa xác minh**; kiểm định kỳ chưa có lịch tự chạy (chỉ gọi tay/API) |
| M5.1 | Đạt test | `packages/domain/qr.js`, `promo.js`, `schema.js` v6, `server.js`, `public-site.js`, `apps/admin/app.js` | `tests/qr.test.js`: vector chuẩn (RS "HELLO WORLD" 1-M, format/version bits), bộ đọc ngược độc lập giải mã đúng 8 mask và v1–v10 (UTF-8). `tests/promo.test.js`: UTM chuẩn hóa/giới hạn 40; caption ≤ 280 từ bản đã duyệt; QR SVG từ API giải mã ra đúng URL (+UTM); chiến dịch idempotent; đổi slug → 301 từ slug cũ đã duyệt, bản gỡ không chuyển hướng, không chiếm slug đang dùng; `/c/<nền tảng>/`; xuất site tĩnh (chỉ bản công khai, manifest SHA-256, tất định, chặn chuỗi mồi, crawl dưới `/DevOrbit/` không có link chết). E2E qua `npm start`: 12/12 bước | Quét QR bằng điện thoại thật: chờ chủ dự án |
| M5.2 | Đạt test | `packages/domain/analytics.js` (mới), `config.js`, `server.js`, `public-site.js`, `apps/public/public.js`, `apps/admin/app.js`, `app.css` | `tests/analytics.test.js` (17 test): mặc định tắt (không mã gửi, không `connect-src`, endpoint 404); bật: `POST /api/public/events` không cần phiên, bỏ bot/prefetch/bản nháp/bản đã gỡ/preview, kind lạ 400, >1 KB 413, chiến dịch chuẩn hóa, bấm lặp → CTR 150%, mẫu số 0 → "Chưa có dữ liệu", ngày theo múi giờ chủ sở hữu, lọc ngày/slug/chiến dịch, file DB không chứa UA/referrer, giới hạn tốc độ theo (slug, loại); bản tĩnh chỉ gắn mã khi có `ANALYTICS_ENDPOINT`. E2E: 8/8, ~1–3 ms/sự kiện | Gửi beacon trên trình duyệt thật chưa kiểm (cần Playwright) |
| M6.1 | Đạt test | `server.js` (header an toàn, `readBody` theo byte, xác thực trước khi đọc body, giới hạn đăng nhập, ETag/304, timeout), `public.js`, `public.css`, `apps/admin/*` | `tests/hardening.test.js` (9): UTF-8 cắt giữa 2 chunk, 413 tới được client, 401 trước khi đọc body, 429 đăng nhập, header, ETag, HTML/URL lạ không thành mã chạy, không source map/bí mật. Trình duyệt: 360/390/640(zoom 200%)/768/1440 × sáng/tối — không tràn ngang, tương phản AA tính trên DOM thật, alt/tên truy cập, vùng chạm ≥ 44px, focus nhìn thấy, giảm chuyển động; Q18: không iframe/YouTube trước khi bấm, ảnh lazy, CTA là link thật khi JS chậm/tắt, HTML < 40 KB; lightbox bàn phím, giữ focus, Esc trả focus; GPC => không gửi sự kiện | Trình đọc màn hình thật chưa kiểm (chỉ kiểm thuộc tính) |
| M6.2 | Đạt test | `apps/api/sync.js`, `adapters.js`, `config.js` (`SYNC_RETRY_BASE_MS`), `apps/admin/app.js`, `index.html` | `tests/sync.test.js` (12, Q03): 429/5xx/timeout tự thử lại tối đa 3 lần (lũy thừa + jitter, Retry-After, trần 30 s) rồi phục hồi; 403/404 không thử lại, giữ dữ liệu; không chạy chồng một repo; upsert giữ chỉnh tay; đổi tên repo giữ id; check CI lưu cả khi không có việc mới. Trình duyệt (Q09/Q20): 2 máy sửa cùng nháp → máy cũ 409, báo rõ, máy chủ giữ bản trước, khôi phục nội dung máy cũ từ sao lưu cục bộ; duyệt từ bản cũ bị chặn; mất mạng → banner + "CHƯA lưu", có mạng bấm lại lưu được; đăng xuất xóa sao lưu; 2 phiên chủ/khách: khách chỉ thấy bản duyệt, gỡ → 404 | GitHub thật chưa xác minh (không credential) |
| M7.1 | Đạt test | `apps/ops/ops.js`, `apps/ops/cli.js` (mới), `scripts/ci.mjs`, `scripts/drill.mjs`, `.github/workflows/ci.yml`, `.env.example`, `.gitignore`, `docs/05-runbook.md`, `server.js` (khóa DB, sổ gỡ ngoài DB, chỉ gỡ bản đang công khai) | `tests/ops.test.js` (16): backup trực tuyến + SHA-256 + integrity; verify chặn file sửa/thiếu manifest/schema mới hơn; restore/migrate từ chối khi server chạy; khóa mồ côi tự gỡ; restore giữ sản phẩm đã gỡ (từ DB hiện tại và từ sổ gỡ khi mất DB), báo sản phẩm duyệt sau backup bị mất, có bản an toàn; migrate v6→v5→v6 giữ dữ liệu; artifact chỉ bản duyệt, quét bí mật/source map; deploy từ chối chưa duyệt/sửa sau duyệt/tệp lạ; deploy thay toàn bộ; smoke dưới /DevOrbit/; rollback chặn bản chứa sản phẩm đã gỡ; rollback hợp lệ có nhật ký | Workflow GitHub Actions chưa chạy trên GitHub (chưa push); đưa lên Pages/Firebase chưa làm (chưa có quyền) |
| M7.2 | Đạt test | `apps/admin/app.js`, `server.js`, `tests/api.test.js`, `tests/browser/site_check.py` | Rà Q01–Q20 (bảng dưới). Sửa: board Kanban vỡ khi việc có nhãn (`labels` trả chuỗi JSON); nút "Vào backlog"/"Duyệt report"/"Đóng mốc" vô tác dụng (listener gắn sai phần tử); "Vào backlog" tạo ý tưởng rác thay vì chuyển ý tưởng; không chuyển thẻ được bằng bàn phím/cảm ứng; tải lại mất tab/dự án; thiếu lọc lỗi + tìm không dấu trên board; tài liệu dự án không hiện. Thêm route `POST /api/admin/ideas/:id/to-backlog` (idempotent), URL `#/kanban?p=…&q=…&bugs=1`, Back/Forward | Trình đọc màn hình thật, thiết bị cảm ứng thật chưa kiểm (chỉ mô phỏng) |
| M7.3 | Đạt test | `apps/public/public.js`, `tests/browser/site_check.py`, `README.md` | Chạy bộ test trình duyệt trên Firefox 162 + WebKit 27.2 (`PW_BROWSER`). Sửa lỗi thật: trên WebKit/Safari, Tab thoát khỏi lightbox (Safari mặc định bỏ qua link khi Tab) → giờ tự chuyển focus vòng trong hộp. Test: bắt sendBeacon tại lời gọi (WebKit không lộ thân request); giả lập 3G bằng CDP chỉ trên Chromium. Kết quả 251/251 trên cả 3 engine; `npm run ci` ĐẠT | Safari thật trên iPhone/macOS, điện thoại thật chưa kiểm |
| M8 | Đạt test; GitHub thật và Google thật ĐÃ XÁC MINH | `packages/domain/adapters.js`, `apps/api/{auth,server,sync,main}.js`, `packages/domain/config.js`, `apps/admin/{app.js,index.html}`, `apps/ops/{ops,cli}.js`, `src/preview.js`, `tests/{github,google}.test.js`, `tests/ops.test.js`, `tests/browser/{site_check.py,serve-google.mjs}`, `.github/workflows/ci.yml`, `.env.example`, `docs/05-runbook.md` | **GitHub:** adapter thật (token hoặc App JWT RS256), chỉ đọc; issue→việc (đóng ⇒ review, không tự accepted; PR bị loại; tiêu đề cắt 200 ký tự), check-run, 403 hết hạn mức ⇒ 429 + Retry-After; nhập repo lấy từ GitHub thật. Chạy THẬT trên repo DevOrbit: đọc 22 repo, đồng bộ 3 issue (#1 blocked, #2 todo w3, #3 doing) + check-run CI. **Repo/CI:** push lên github.com/thanhlampro1012/DevOrbit (public, email commit noreply); CI Actions xanh Node 24 + 26. Sửa lỗi thật: `node --test tests/` hỏng trên Node 24 (engines >=24) ⇒ dùng glob. `samples/private.json` (danh sách dự án thật) không commit; thêm `private.example.json`. **Pages:** `npm run pages` kiểm lại duyệt/đã gỡ/base/smoke, chỉ đẩy `gh-pages` khi `--push` (test bằng bare repo). **Google:** sửa lỗ hổng không kiểm `aud`; thêm iss/exp/email_verified; khớp OWNER_UID hoặc OWNER_EMAIL (chỉ local); prod bắt buộc GOOGLE_CLIENT_ID, tự tạo hồ sơ chủ; nút GIS + CSP chỉ mở URL GIS; COOP popup. Sửa lỗi UX: đăng nhập sai báo "Phiên hết hạn". Kết quả: node 196/196; trình duyệt 258/258 × Edge/Firefox/WebKit | **Google thật 2026-12-16:** chủ tạo Client ID (origin `http://localhost`, `http://localhost:4173`), điền `.env`; đăng nhập bằng Chrome ⇒ phiên có UID Google thật (21 chữ số) + audit `auth.login`. Lỗi gặp: `no registered origin` (401 invalid_client) do chưa khai báo JavaScript origin, sửa trong Console. Còn lại: bật Pages khi có sản phẩm thật đã duyệt; GitHub App thật (mới test JWT bằng khóa tự sinh) |
| M8.1 | Đạt test | `apps/api/server.js`, `tests/showcase.test.js`, `tests/browser.py` | Sửa lỗi thật: mọi trang trả 404 với `HEAD` (uptime monitor/link checker sẽ báo site chết) ⇒ HEAD xử lý như GET, không body. Test mới trong showcase.test. Test legacy `tests/browser.py` nhận `DEMO_URL`/`PW_CHANNEL`, chạy lại đạt. Xóa rác `dist/preview` (chủ cho phép). Đóng issue #1. Kết quả: node 197/197; trình duyệt 258/258; CI ĐẠT | Pages chờ chủ duyệt sản phẩm |
| M9 | Đạt test | `apps/public/public.css`, `apps/public/public.js`, `apps/api/public-site.js` | Giao diện public "Deep Space Orbit" theo yêu cầu chủ: tông GitHub Dark Dimmed, nền vũ trụ (aurora CSS + trường sao canvas, sao băng), logo quỹ đạo SVG, hero có số liệu đếm thật từ danh sách đã duyệt, card đèn rọi + nghiêng theo chuột, hiện dần khi cuộn, thanh tiến độ cuộn. Liquid Glass theo Apple HIG (tham khảo repo dickwu/apple-design-skill): kính CHỈ ở lớp chức năng (header, nút, lọc, tìm), lớp nội dung là bề mặt đặc; scroll-edge dưới header; tối đa 2 vùng tô màu/màn. Card dạng stretched link. Hỗ trợ reduced-motion/transparency, prefers-contrast, forced-colors, in ấn; không tải font/script ngoài (CSP giữ nguyên). Lỗi bắt được nhờ test: tương phản chữ trên nền kính (3.95/4.47 ⇒ chỉnh màu); WebKit mất body beacon khi canvas dựng cùng lúc ⇒ dựng trường sao khi rảnh sau load. Kết quả: node 197/197; trình duyệt 258/258 × Edge/Firefox/WebKit; CI ĐẠT | Chủ xem giao diện thật; ảnh bìa thật khi có sản phẩm duyệt |
| M9.1 | Đạt test | `apps/public/public.css`, `apps/public/public.js`, `apps/api/public-site.js`, `apps/api/server.js`, `apps/admin/app.js` | Public "cinematic": letterbox mở màn, hạt phim + vignette, hero kiểu title sequence (chữ lớn lộ từ mép cắt, hành tinh có vành đai đi sau/trước thân, parallax theo chuột, mờ dần khi cuộn bằng scroll-driven animation nếu hỗ trợ), tiêu đề mục đánh số chương (số ẩn khỏi trình đọc màn hình), viền sáng chạy quanh card khi hover/focus. Sửa: hành tinh làm tràn ngang ≤768px (body `overflow-x:clip`, html `overflow:auto` để không lan lên viewport — sticky vẫn chạy, đã kiểm cả 3 engine); card Nổi bật chỉ chiếm nửa hàng ở 640–999px. Admin: repo gắn 2 dự án bị hiện 2 dòng (GROUP BY); nhãn "Chưa kết nối GitHub" sai khi đã có token. Chẩn đoán: `/admin` 404 trên Chrome của chủ là do service worker của app khác từng chạy ở cổng 4173 (log request: `/sw.js`, `/index.html`); 127.0.0.1 bị Google từ chối `origin_mismatch` — dùng `localhost`. Lệnh: `npm test` 197/197; `python tests/browser/site_check.py` với `PW_BROWSER` = chromium/firefox/webkit: 258/258 mỗi engine; `npm run ci` ĐẠT | Chủ nhập repo thật, viết trang sản phẩm ở Studio, duyệt rồi yêu cầu "đăng Pages" |
| M9.2 | Đạt test; đồng bộ repo riêng tư thật ĐÃ XÁC MINH | `packages/domain/adapters.js`, `tests/github.test.js`, `package.json` | Lỗi thật: repo riêng tư luôn `permission-lost` vì check-runs trả 403 (fine-grained PAT cá nhân không có quyền Checks, chỉ GitHub App có) — giờ bỏ qua check, vẫn đồng bộ issue; 403 do hết hạn mức vẫn thành 429. Đã đồng bộ thành công Desktop-Pet và HORIZON-Somewhere-Away (riêng tư). Lỗi thật thứ hai: `npm run artifact/pages/...` không đọc `.env` => site build ra tên "Chủ dự án (mock)"; thêm `--env-file-if-exists=.env`. Build thử artifact với URL Pages: đúng tác giả, đúng base, 1 sản phẩm đã duyệt (nội dung demo). `npm test` 199/199 | Chủ thay nội dung demo bằng nội dung thật, rồi tự duyệt artifact và cho phép đăng |
| M9.3 | Nội dung thật + đăng GitHub Pages lần đầu (chủ dự án giao làm thay, kể cả duyệt) | `media/covers/*.jpg` (9 bìa: ảnh chụp web đang chạy, ảnh repo; chủ đồng ý chép ảnh 2 repo riêng tư), `apps/api/public-site.js` (tách đoạn Giới thiệu, data-label bảng tải), `apps/public/public.css` (bảng tải dạng thẻ <640px), `apps/ops/ops.js` (smoke: link nội bộ = cùng origin VÀ dưới base path) | 9 draft từ README/trang thật, rút bản demo `abc`; duyệt 9 revision + artifact `site-2026-12-17T02-06-46-573Z-f1aeac` theo chỉ thị chủ (người duyệt ghi "Phạm Thành Lâm (ủy quyền cho Claude)"); curl mọi link thật 200; `npm test` 199/199; browser 258/258 × chromium/firefox/webkit; deploy + smoke đạt; `npm run pages -- --push` → gh-pages `3cc3851`; https://thanhlampro1012.github.io/DevOrbit/ 200, /p/abc/ 404, không tràn ngang 390/1440 | Thiếu favicon (404 console). Chưa có test hồi quy cho sửa smoke. Kiểm tra link khi duyệt ở chế độ demo là giả lập (đã tự curl). Tiếp: chủ đọc lại nội dung Desktop Pet / Linh & Lâm; thử trên điện thoại thật + QR (issue #2) |

## Đối chiếu Q01–Q20 (2026-12-16, sau vòng sửa cuối)

| ID | Kết quả | Bằng chứng | Còn thiếu / chưa xác minh |
|---|---|---|---|
| Q01 | Đạt | api.test (prod thiếu cấu hình từ chối, DEMO=true ở prod bị chặn), analytics.test (local bind ngoài loopback bị chặn), `npm start` smoke | — |
| Q02 | Đạt (giả lập) | api.test (khách/owner khác 403, phiên hết hạn 401), hardening.test (401 trước khi đọc body, 429 đăng nhập), browser Q20 | Google ID token thật đã xác minh 2026-12-16 (Chrome, localhost:4173) |
| Q03 | Đạt (giả lập) | sync.test (429/5xx/timeout thử lại + phục hồi, mất quyền giữ dữ liệu, không chạy chồng, đổi tên), api.test (webhook lặp) | GitHub App thật chưa xác minh |
| Q04 | Đạt | api.test (2 repo/1 sản phẩm, ngắt 1 không mất việc) | — |
| Q05 | Đạt | domain + api.test (trọng số, phụ thuộc vòng, accepted cần bằng chứng) | — |
| Q06 | Đạt (mô phỏng) | browser run_kanban_nav (Shift+←/→, ô chuyển trên cảm ứng mô phỏng, lọc không dấu, chỉ lỗi, ý tưởng → backlog, tải lại giữ trạng thái), api.test | Cảm ứng trên thiết bị thật |
| Q07 | Đạt | api.test (report idempotent, nội dung cấm không thực thi, chờ chủ duyệt) | — |
| Q08 | Đạt | api.test (cổng chất lượng không tuyên bố sẵn sàng khi thiếu dữ liệu) | CI thật của repo nguồn chưa nối |
| Q09 | Đạt | api.test (409), browser run_admin_conflict_offline (2 máy, mất mạng, khôi phục) | — |
| Q10 | Đạt | api.test, showcase.test, ops.test (gỡ → URL 404, artifact mới không còn tệp) | — |
| Q11 | Đạt | api.test (chặn token), hardening.test (không source map/bí mật), artifact scan | — |
| Q12 | Đạt | hardening.test (HTML/URL lạ không chạy), showcase/adapters (redirect ngoài miền), browser (video lỗi về poster) | Kiểm link HTTP thật chưa xác minh trên mạng |
| Q13 | Đạt | showcase.test (CTA theo nền tảng, link hỏng ẩn, SHA + GitHub Releases) | — |
| Q14 | Đạt | qr.test (giải mã QR độc lập), promo.test (UTM, slug, crawl dưới /DevOrbit/, 404), browser tắt JS | Quét QR bằng điện thoại thật: chờ chủ dự án |
| Q15 | Đạt | analytics.test (17) | Beacon qua mạng thật ngoài localhost |
| Q16 | Đạt (Edge) | browser: 5 bề rộng × sáng/tối, zoom 200%, tương phản AA, focus, giảm chuyển động, lightbox không kẹt | Firefox/WebKit, trình đọc màn hình |
| Q17 | Đạt (cục bộ) | ops.test (16), `npm run ci`, `npm run drill` | CI trên GitHub, deploy thật |
| Q18 | Đạt (mô phỏng 3G) | browser run_slow_and_nojs, run_lightbox_video | Mạng chậm thật trên điện thoại |
| Q19 | Đạt | browser run_kanban_nav (link sâu, refresh, Back, KPI = tổng cột), showcase (tìm không dấu, số khớp), smoke (không link chết) | — |
| Q20 | Đạt | browser run_two_sessions + run_admin_conflict_offline | — |

Không còn lỗi P0/P1 đã biết. **Không phải production-ready**: Google, GitHub (token) và CI đã xác minh thật; hosting (Pages), GitHub App thật và thiết bị thật chưa xác minh (docs/04-qa.md — điều kiện giao).

## Lỗi tìm thấy và đã sửa trong phiên 2026-12-16 (nhờ `tests/api.test.js`)

Phát hiện ở M7 (đều có test chặn tái phát):
- Board Kanban vỡ (`i.labels.map is not a function`) khi có việc gắn nhãn — API trả `labels` dạng chuỗi JSON.
- Nút ý tưởng/report/mốc vô tác dụng; "Vào backlog" tạo ý tưởng "(vào backlog)" thay vì chuyển ý tưởng đã chọn.
- Gỡ được cả bản không công khai (superseded/đã gỡ) → nay 409.
- `assertDbFree` bỏ qua khóa của chính tiến trình (restore chạy khi server cùng tiến trình đang mở DB → EPERM).
- Smoke tĩnh: `/p/slug` (thư mục) trả 404 thay vì `index.html`.

Phát hiện ở M6 (đều có test chặn tái phát):
- Studio "Lưu"/"Duyệt" ghi đè âm thầm bản của máy khác (lấy revision mới nhất lúc bấm) → giữ revision lúc mở.
- `readBody` ghép chuỗi theo chunk làm vỡ ký tự tiếng Việt nằm giữa 2 chunk; quá giới hạn thì cắt kết nối nên client không nhận được 413.
- Body được đọc trước khi xác thực (khách gửi được 1 MB vào route quản trị).
- Lightbox: Esc không đóng (`replaceState` không đổi `:target`), Tab lọt ra sau hộp thoại.
- Đồng bộ: comment hứa "thử lại có backoff" nhưng không thử lại; check CI mất khi không có việc mới; chạy chồng cùng repo; tên repo không cập nhật.
- Admin dark: nút chính 3,75:1, pill 3,97:1 (< AA); 13 ô nhập không có nhãn; bảng repo tràn ngang 33 px ở 360 px. Nút chia sẻ public cao 21 px.

- Đăng nhập lần 2 → 500 (`UNIQUE(owner_id, uid)` ở `session`) → migration v4 bỏ ràng buộc.
- Trang public hiển thị bản nháp hiện tại → sửa sau duyệt bị lộ (Q10) → v4 lưu snapshot `public_revision.content`.
- Duyệt nhiều lần → nhiều bản `published` → bản cũ chuyển `superseded`.
- `/p/:slug` chưa công bố trả 200 → 404. Sitemap luôn rỗng (query thiếu `id`).
- ID repo import chứa `/` (`r-owner/eclipse`) → URL ngắt kết nối 404 → `r-owner-eclipse`.
- Thiếu placeholder ở INSERT `agent` và `daily_metric`; SQL `""` trong insights → 500.
- URL bị cấm khi duyệt → 500 → 422.
- Server không đóng SQLite khi dừng → `close()` đóng DB.

## Thay đổi hành vi (M4, 2026-12-16)

- `/` giờ là trang danh mục công khai; app quản trị chuyển sang `/admin`.
- `APP_MODE=test` đọc `PUBLIC_BASE_URL`, `ANALYTICS_ENABLED`, `ALLOWED_*_HOSTS` từ env (trước đây gán cứng).
- Body JSON lỗi trả 400 (trước: 500).
- (M5.2) `APP_MODE=local` với `BIND_HOST` không phải loopback giờ **dừng khởi động** (trước chỉ ghi lỗi mà không chặn).
- (M6.1) Header mới: `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`; HSTS chỉ ở prod HTTPS. JSON API `Cache-Control: no-store`. Admin `no-cache` + ETag.
- (M6.1) Giới hạn body: `/api/public/events` 2 KB, đăng nhập 16 KB, còn lại 1 MB; trả 413 thật. Đăng nhập > 20 lần/phút/địa chỉ → 429.
- (M6.2) Studio lưu/duyệt bằng revision lúc MỞ bản nháp (trước: lấy revision mới nhất lúc bấm → ghi đè âm thầm bản của máy khác — lỗi Q09 thật).
- (M5.2) Gỡ `POST /api/admin/events`; sự kiện đi qua `POST /api/public/events` (chỉ khi `ANALYTICS_ENABLED=true`). Q15 trong `tests/api.test.js` chuyển sang `tests/analytics.test.js`.

## Ngoài phạm vi test tự động

- `tests/browser.py` cũ là test của bản mẫu legacy (`npm run demo`). Chạy lại 2026-12-16: `PORT=4180 npm run demo` + `DEMO_URL=http://127.0.0.1:4180 python tests/browser.py` ⇒ đạt 360/390/768/1440 (dùng Edge như bộ chính). Bộ cho app thật: `tests/browser/site_check.py`.
- Thiết bị thật (điện thoại, trình đọc màn hình), Firefox/WebKit, dịch vụ ngoài thật: chưa kiểm.
