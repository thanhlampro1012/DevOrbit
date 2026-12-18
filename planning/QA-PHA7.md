# DevOrbit · Báo cáo nghiệm thu Q01–Q20 và bàn giao cuối (Pha 7)

Ngày kiểm: 2026-12-18. Người kiểm: Claude (lập trình viên chính). **Chủ dự án chưa duyệt báo cáo này.**
Bốn trạng thái tách biệt theo `docs/04-qa.md`: **PASS** (đã chạy, đạt), **FAIL** (đã chạy, không đạt), **BLOCKED** (không chạy được vì thiếu quyền/hạ tầng), **NOT RUN** (chưa chạy, thường vì cần thiết bị thật hoặc con người).
Bản CSV cùng nội dung: `templates/qa.csv`.

## 0. Cập nhật sau bàn giao (2026-12-18)

**Sau bàn giao (2026-12-18, theo chỉ thị chủ dự án "giải quyết rồi commit, push và đẩy lên web"):** push `main` `ca899f6..ba0f2c9`; CI GitHub Actions run 50149917980 trên `ba0f2c9` **XANH** 4/4 job (ci 24, ci 26, Firefox, WebKit) + 4 gói bằng chứng (`ci-evidence-node24/26/firefox/webkit`); workflow `link-check` (workflow_dispatch, run 50150443665) **success**; ngắt 2 repo mẫu `r-meal`/`r-pet` (backup `pre-disconnect-demo` trước) ⇒ `ops sync` exit 0, 10/10; `release --by "Phạm Thành Lâm"` ĐẠT 6 bước (lần đầu bị chặn đúng vì `.env` có `PUBLIC_BASE_URL` localhost ⇒ chạy lại với URL Pages); quét riêng tư bản đăng (không `couple-art`, không `/api/admin`, 0 bí mật); `smoke --check-external` 586/586; `pages --push` ⇒ gh-pages `9642853` (284 tệp); Pages deploy success; kiểm live **18/18 PASS** (giờ có `?v=`, sitemap `/p/<slug>/`), link-check 30 trang + 16 link ngoài 0 hỏng.

Hệ quả cho bảng dưới: mục "Pages: cache-busting" và "sitemap có / cuối" chuyển **PASS trên live**; R15 **đã đóng**; R10 còn phần quyền Dependabot (chủ dự án). Phần còn lại không tự làm được (cần người/thiết bị/hạ tầng): Google thật, webhook (cần R2), GitHub App, GoatCounter, thiết bị thật — giữ nguyên trạng thái. Vẫn **chưa production-ready** vì còn P1 R2 (Admin/API chưa lên hạ tầng HTTPS thật).

**Sửa lỗi sau đăng (2026-12-18):** CI GitHub trên `26dd382` đỏ 1/835 ("Pha 5 không lỗi JS": `querySelectorAll` của null) — race ở Studio: chọn bản nháp A rồi đổi sang B khi A còn đang tải ⇒ kết quả A ghi vào khung đã tách khỏi trang (lỗi JS), và có lúc **editor hiện bản A đè lên lựa chọn B** (dễ sửa nhầm bản nháp). Sửa `openDraft()` trong `apps/admin/app.js`: bỏ kết quả cũ nếu khung đã tách hoặc lựa chọn đã đổi. Test hồi quy `run_studio_race` (làm chậm fetch trong trang): FAIL trước khi sửa, PASS sau. Kiểm lại: `npm run ci` ĐẠT (unit 369/369, Edge 836/836), Firefox 833/833, WebKit 833/833. Chỉ ảnh hưởng Admin cục bộ ⇒ không cần đăng lại Pages.

## 1. Phiên bản và môi trường

| Mục | Giá trị |
|---|---|
| Gói | `devorbit-claude-kit` 1.0.0, **0 dependency** (`dependencies` và `devDependencies` rỗng), `package-lock.json` có trong repo |
| Commit được kiểm | `4264c3a` (Pha 6) + thay đổi Pha 7 (sửa log treo server, ma trận trình duyệt mới) — commit Pha 7 là commit ngay sau `4264c3a` (`git log --oneline -2`) |
| Runtime | Node v26.14.0 (`engines: >=24`, dùng `node:sqlite`), Windows 11 Home 10.0.26300 |
| Kiểm trình duyệt | Python 3.13.17, Playwright 1.66.0; Edge (msedge 159.0.4402.55), Firefox 162.0, WebKit 27.2 — tất cả trên Windows, **mô phỏng** (không phải thiết bị thật) |
| Trang live | <https://thanhlampro1012.github.io/DevOrbit/> — nhánh `gh-pages` `14dba3b` (đăng 2026-12-18, thêm hướng dẫn SmartScreen; bản Pha 3–7 `9642853`; trước đó `aeafbf6`) |
| Admin/API | Chỉ chạy trên máy: `npm start` → `http://127.0.0.1:4173/admin`. Chưa có hạ tầng HTTPS thật (R2) |

## 2. Lệnh đã chạy và kết quả thực tế

Nhật ký thô nằm ở `dist/pha7/` (không commit — `dist/` bị bỏ qua; chạy lại bằng lệnh ở cột 1).

| Lệnh | Kết quả | Nhật ký |
|---|---|---|
| `npm test` | **PASS** 369/369 | `dist/pha7/ci.log` (bước unit) |
| `python scripts/media_variants.py --check` | **PASS** `variants OK` | `dist/pha7/media.log` |
| `npm run ci` (lint 57 tệp, quét bí mật repo, media check, unit, Edge, build + quét artifact) | **PASS** · Edge 835/835 (`dist/ci/2026-12-17T20-07-28-339Z/ci.log`) | `dist/pha7/ci.log`, `dist/ci/<thời điểm>/` |
| `PW_BROWSER=firefox npm run test:browser` | **PASS** 832/832 | `dist/pha7/browser-firefox.log` |
| `PW_BROWSER=webkit npm run test:browser` | **PASS** 832/832 (Edge có thêm 3 kiểm tra chỉ chạy ở Chromium: clipboard, forced-colors) | `dist/pha7/browser-webkit.log` |
| `npm run drill` | **PASS** 11 kịch bản (backup/verify, migrate ↓↑, artifact → duyệt → deploy → smoke, gỡ + rollback bị chặn, rollback hợp lệ, restore giữ bản đã gỡ, release chạy thử, status, backup-copy, retention, mất ổ → khôi phục từ bản ngoài máy) | `dist/pha7/drill.log` |
| Luồng phát hành cục bộ trên **bản sao DB thật** + staging tạm (artifact → deploy chưa duyệt bị từ chối → approve → deploy → smoke → artifact 2 → deploy → rollback → smoke → pages chạy thử) | **PASS**: smoke 564 kiểm tra 0 lỗi (cả trước và sau rollback), rollback về đúng artifact 1, `pages` `pushed=false`, 284 tệp. Artifact có 11 sản phẩm, `/en/`, 22 URL `/p/<slug>/` có `/` cuối, mọi CSS/JS có `?v=<hash>`. **Không push** | `dist/pha7/release-flow.log` |
| `npm run ops -- sync` (GitHub thật, token chỉ đọc) | **PASS có cảnh báo**: 10/10 repo thật `success`; 2 repo demo `r-meal`/`r-pet` `permission-lost` (đã biết, R10); 10 repo thiếu quyền Dependabot alerts (R10). Log không chứa token | `dist/pha7/sync.json`, `sync.err` |
| `node scripts/link-check.mjs --base <live>` (Pha 6) | **PASS** 30 trang + 16 link ngoài, 0 hỏng | `dist/link-check/report.json` |
| Kiểm trang live chi tiết (chỉ đọc HTTP) | 14/16 PASS — xem mục 3 | `dist/pha7/live-check.json` |

**Lỗi tìm thấy trong Pha 7 và đã sửa (vòng sửa rồi kiểm lại):** server test treo (Edge/Firefox: timeout 30 s; WebKit: 429) ở `run_two_sessions`. Nguyên nhân gốc: logger Pha 6 chỉ đọc `process.env.APP_MODE`, nhưng server test nhận `APP_MODE=test` qua config ⇒ vẫn ghi log JSON ra stderr; `site_check.py` gộp stderr vào pipe không ai đọc ⇒ pipe đầy ⇒ server kẹt ở lệnh ghi. Sửa: `createApp` tắt log khi `config.mode === 'test'`; logger **bỏ dòng thay vì chặn** khi stderr nghẽn (`droppedLogs()`); `site_check.py` xả output server bằng luồng nền. Test hồi quy: `tests/pha6.test.js` "Pha 7 hồi quy: log không bao giờ làm treo server". Rủi ro tương tự ngoài test (chạy server nền, chuyển stderr vào pipe không đọc) cũng hết.

## 3. Tích hợp thật và người dùng cuối

| Mục | Trạng thái | Bằng chứng / lý do |
|---|---|---|
| Google Login thật | **NOT RUN trong Pha 7** (PASS 2026-12-16) | Cần người bấm đăng nhập Google. Đã xác minh 2026-12-16 trên Chrome (`localhost:4173`); từ Pha 1 dùng JWKS — chưa thử lại với Google thật sau Pha 1 (R8). `GOOGLE_CLIENT_ID` có cấu hình |
| GitHub thật (token) | **PASS** | `ops sync` 10/10 repo thật đạt (mục 2) |
| GitHub webhook thật | **BLOCKED** | Chưa đặt `GITHUB_WEBHOOK_SECRET` và Admin/API chưa có URL công khai HTTPS để GitHub gọi tới (R2). Đã có contract test HMAC/replay (`tests/webhook.test.js`, 11) |
| GitHub App | **NOT RUN** | Chưa tạo App (R5); dùng token cá nhân chỉ đọc |
| GitHub Pages `/` và `/en/` | **PASS** | live 200, `lang=vi` / `lang=en` |
| Pages: `/p/<slug>/` có `/` cuối | **PASS trên live** (301 `/p/x` → `/p/x/`, `/p/x/` 200, 404 đúng). Sitemap live dùng `/p/<slug>/` từ khi đăng `9642853` — **PASS trên live** (bản cũ `aeafbf6` FAIL) | `live-check.json`, `release-flow.log` |
| Pages: cache-busting `?v=` | **PASS trên live** từ khi đăng `9642853` (bản cũ `aeafbf6` FAIL) | Kiểm live 18/18 (§0) |
| Link tải + SHA-256 | **PASS** 6/6 tệp tải về đủ, SHA-256 khớp trang (EclipseAscension 41.3 MB, HORIZON 36.2 MB, PieWheel Windows + macOS, DesktopPet standalone + lite) | `live-check.json` |
| Video MP4 | **PASS** 2/2 `200 video/mp4` (eclipse-ascension 6.9 MB, horizon 6.6 MB) | `live-check.json` |
| GoatCounter | Thẻ đếm có trong HTML live: **PASS** · số liệu trên bảng GoatCounter: **NOT RUN** (cần chủ đăng nhập, R6) | |
| iPhone Safari | **NOT RUN** | Không có thiết bị trong phiên. WebKit Windows (mô phỏng) PASS |
| Android Chrome | **NOT RUN** | Không có thiết bị. Edge/Chromium mô phỏng 320–1440 px PASS |
| Quét QR thật | **NOT RUN** | Issue #2. QR giải mã độc lập trong `tests/qr.test.js` PASS |
| Cảm ứng thật | **NOT RUN** | Mô phỏng chạm (ô chuyển cột Kanban, lightbox vuốt) PASS |
| Trình đọc màn hình thật | **NOT RUN** | Tên truy cập/alt, focus, `aria-*` kiểm tự động PASS; chưa nghe bằng NVDA/VoiceOver |

## 4. Đối chiếu Q01–Q20

Môi trường mặc định: Windows 11, Node v26.14.0, dữ liệu giả lập + GitHub mock + SQLite tạm, trừ khi ghi khác.

| ID | Trạng thái | Bằng chứng | Còn lại |
|---|---|---|---|
| Q01 | PASS | `tests/api.test.js` (prod thiếu `OWNER_UID`/`GOOGLE_CLIENT_ID`/`PUBLIC_BASE_URL`/`ADMIN_ORIGIN` ⇒ từ chối; `DEMO` ở prod bị chặn), `tests/security.test.js`; `npm start` một lệnh | — |
| Q02 | PASS (Google mô phỏng) | `tests/security.test.js` (29), `tests/google.test.js` (JWKS, tài khoản khác 403), `tests/api.test.js`; browser `run_two_sessions`, `run_google_login` | Google thật: NOT RUN trong Pha 7 |
| Q03 | PASS | `tests/sync.test.js`, `tests/jobs.test.js` (job bền vững qua restart), `tests/contract.test.js`, `tests/webhook.test.js` (lặp, ký sai, replay); GitHub thật 10/10 (`dist/pha7/sync.json`) | Webhook thật BLOCKED |
| Q04 | PASS | `tests/api.test.js` (2 repo/1 sản phẩm, ngắt 1 không mất việc, tiến độ không nhân đôi) | — |
| Q05 | PASS | `tests/domain.test.js`, `tests/core.test.js`, `tests/api.test.js` (trọng số, vòng phụ thuộc 409, nghiệm thu cần bằng chứng) | — |
| Q06 | PASS (mô phỏng) | browser `run_kanban_nav`, `run_pha5` (bàn phím, dialog chuyển cột, Esc hủy, lọc lỗi, ý tưởng → backlog, giữ qua tải lại); `tests/api.test.js` Q06 | Cảm ứng thật NOT RUN |
| Q07 | PASS | `tests/api.test.js` (report idempotent, chỉ thị không thực thi, chờ chủ duyệt), `tests/pha5.test.js` (duyệt bằng revision thật) | — |
| Q08 | PASS | `tests/api.test.js` "Q08: P1 còn mở thì không sẵn sàng phát hành", `releaseGate` trong `tests/domain.test.js` | CI thật của repo nguồn chưa nối |
| Q09 | PASS | `tests/api.test.js` "Q09: … 409", browser `run_admin_conflict_offline` | — |
| Q10 | PASS | `tests/api.test.js` Q10 (3 test), `tests/ops.test.js`, drill (gỡ ⇒ artifact mới không còn tệp, rollback bị chặn) | — |
| Q11 | PASS | `tests/promo.test.js` "Q11: duyệt chặn chuỗi mồi…", `tests/api.test.js` Q11/Q12, `tests/hardening.test.js`, quét artifact (`scanArtifactFiles`), quét bí mật repo `scripts/scan-secrets.mjs` (343 tệp sạch) | — |
| Q12 | PASS | `tests/hardening.test.js`, `tests/showcase.test.js` (redirect ngoài miền, `javascript:`), browser `run_lightbox_video` (video lỗi về poster) | — |
| Q13 | PASS | `tests/showcase.test.js` (CTA theo nền tảng, link hỏng ẩn, SHA); live: 6/6 tệp tải SHA khớp | — |
| Q14 | PASS | `tests/qr.test.js`, `tests/promo.test.js`, `tests/api.test.js` Q14, browser tắt JS (mọi bề rộng, `run_pha7_matrix`), live 404 + 301 về `/` cuối | Quét QR bằng điện thoại thật NOT RUN |
| Q15 | PASS | `tests/analytics.test.js` (19: tắt/bật, nhấp lặp, preview không tính, mẫu số 0, không IP/định danh) | Số liệu GoatCounter thật NOT RUN |
| Q16 | PASS (mô phỏng, 3 engine) | browser `run_public` (320/360/390/640/768/1024/1440 × sáng/tối; 640 @dpr 2 = màn 1280 phóng 200%; tương phản AA; vùng chạm 44 px; focus), `run_pha7_matrix` (giảm chuyển động + tắt JS ở mọi bề rộng × sáng/tối, `/en/`, Admin 7 bề rộng, forced-colors trên Chromium), `run_lightbox_video` (không kẹt modal) | Trình đọc màn hình + thiết bị thật NOT RUN |
| Q17 | PASS | `npm run ci`, `npm run drill` (11 kịch bản), luồng phát hành trên bản sao DB thật (`release-flow.log`), `tests/ops.test.js`, `tests/pha6.test.js` | — |
| Q18 | PASS (mô phỏng mạng chậm) | browser `run_slow_and_nojs`, `run_lightbox_video` (poster nhẹ, lazy, không tải video trước khi bấm) | Mạng chậm thật NOT RUN |
| Q19 | PASS | browser `run_kanban_nav`, `run_pha5` (KPI = danh sách lọc, link sâu, refresh, Back), `tests/promo.test.js` "Q19: phục vụ bản tĩnh dưới /DevOrbit/ và crawl — không có liên kết nội bộ chết", smoke 564 kiểm tra | — |
| Q20 | PASS | browser `run_two_sessions`, `tests/api.test.js` "Q20: duyệt → khách thấy đúng revision đã duyệt", "Q10/Q20: gỡ → khách 404" | — |

Tổng: 20/20 PASS ở mức tự động/mô phỏng; các phần thiết bị thật và dịch vụ thật còn lại ghi riêng ở mục 3.

## 5. Production-ready?

**Chưa — không tuyên bố production-ready.** Lý do (theo `docs/04-qa.md`, điều kiện giao):

- **P1 còn mở — R2:** Admin/API chưa chạy trên hạ tầng HTTPS thật (cookie Secure, proxy, `ADMIN_ORIGIN` chỉ kiểm bằng test). Bàn giao ở dạng **bản cục bộ** + trang công khai tĩnh.
- Dịch vụ thật chưa xác minh đủ: webhook BLOCKED, GitHub App NOT RUN, Google thật chưa thử lại sau Pha 1, GoatCounter chưa đối chiếu.
- (Đã giải quyết 2026-12-18) Trang live đã lên bản Pha 3–7: gh-pages `9642853`, kiểm live 18/18.
- Thiết bị thật NOT RUN toàn bộ.
- Đã kiểm: không có P0; phân quyền (khách / tài khoản khác / chủ / phiên hết hạn) PASS; quy trình khôi phục đã chạy (drill + mất ổ); nội dung công khai chỉ lấy từ **snapshot revision đã duyệt** (migration v4, `tests/api.test.js` Q10: sửa sau duyệt không tự lộ) — không có đường thay đổi nội dung ngoài revision.

Phần **trang công khai tĩnh** đã đăng; chủ dự án nên tự kiểm 5 phút trên điện thoại (mục 9) trước lần đăng kế tiếp.

## 6. Biến môi trường

Cấu hình trong `.env` (mẫu không bí mật: `.env.example`; `npm start`/`npm run ops` tự đọc). Trạng thái máy này chỉ ghi có/không, không ghi giá trị.

| Biến | Phạm vi | Bắt buộc | Máy này |
|---|---|---|---|
| `APP_MODE` | local / test / prod | Không (mặc định local) | — |
| `OWNER_UID` | prod | **Bắt buộc ở prod** | chưa đặt (local dùng `owner-local`) |
| `GOOGLE_CLIENT_ID` | local, prod | **Bắt buộc ở prod** | có |
| `PUBLIC_BASE_URL` (HTTPS, có `/` cuối) | mọi chế độ khi build artifact | **Bắt buộc ở prod** và khi đăng Pages | có |
| `ADMIN_ORIGIN` | prod | **Bắt buộc ở prod** | có |
| `GITHUB_TOKEN` *hoặc* `GITHUB_APP_ID` + `GITHUB_INSTALLATION_ID` + `GITHUB_APP_PRIVATE_KEY_PATH` | local, prod | **Bắt buộc ở prod** (hoặc `GITHUB_DISABLED=true`) | token có; App không |
| `GITHUB_WEBHOOK_SECRET` | local, prod | Tùy chọn (trống ⇒ webhook 503) | không |
| `PORT`, `BIND_HOST`, `DB_FILE`, `API_BASE_URL`, `TRUST_PROXY`, `SESSION_TTL_HOURS` | local, prod | Tùy chọn | — |
| `ALLOWED_MEDIA_HOSTS`, `ALLOWED_DOWNLOAD_HOSTS`, `LINK_CHECK_REAL`, `SITE_AUTHOR`, `OWNER_EMAIL` | mọi chế độ | Tùy chọn | — |
| `ANALYTICS_ENABLED`, `ANALYTICS_RATE_PER_MIN`, `ANALYTICS_ENDPOINT` | mọi chế độ | Tùy chọn | — |
| `SYNC_RETRY_BASE_MS`, `GITHUB_MAX_PAGES`, `WEBHOOK_REPLAY_DAYS`, `GITHUB_DISABLED` | mọi chế độ | Tùy chọn | — |
| `BACKUP_DIR`, `STAGING_DIR` (Pha 6) | mọi chế độ | Tùy chọn (mặc định `backups`, `dist/staging`) | — |
| `LOG_JSON` (`0` tắt log JSON) | mọi chế độ | Tùy chọn | — |
| `PW_BROWSER`, `PW_CHANNEL`, `PW_ONLY` | chỉ test trình duyệt | Tùy chọn | — |

## 7. Rủi ro còn lại

| ID | Mức | Rủi ro |
|---|---|---|
| — | P0 | Không có P0 đã biết |
| R2 | **P1** | Admin/API chưa lên hạ tầng HTTPS thật — chỉ dùng trên máy |
| R8 | P2 | Google JWKS chưa thử với Google thật sau Pha 1 |
| R10 | P2 | Token thiếu quyền Dependabot alerts (2 repo mẫu đã ngắt — sync exit 0) |
| R5 | P2 | GitHub App chưa có; token cá nhân rộng quyền hơn cần |
| R14 | P2 | `backup-copy` lên đám mây không mã hóa |
| R15 | Đã đóng | Workflow mới đã chạy xanh trên GitHub (2026-12-18) |
| R3, R12, R13 | P2 | Thiết bị thật, trình đọc màn hình, cảm ứng thật: NOT RUN |
| R6 | P2 | GoatCounter chưa đối chiếu số liệu |
| R4 | P2 | Bản tải chưa ký số (SmartScreen) — đã có hướng dẫn trên trang |
| R11 | P2 | Nhánh `gh-pages` chứa ảnh (~15 MB) |
| R16 | P3 | Log stderr không tự xoay vòng |

## 8. Rollback

- **Staging cục bộ:** `npm run rollback` (về bản trước) hoặc `npm run rollback -- --to <site-id>`; bị **chặn** nếu bản đích chứa sản phẩm đã gỡ ⇒ build artifact mới. Sau đó `npm run smoke`.
- **GitHub Pages:** rollback staging về bản tốt, `npm run smoke`, rồi `npm run pages -- --push` (đăng đè một commit). Chỉ chủ dự án chạy lệnh push.
- **Dữ liệu:** `npm run restore -- --file backups\<bản>.db` (dừng server trước; tự backup `pre-restore`; giữ sản phẩm đã gỡ). Mất ổ: runbook §10.1.
- Chi tiết: `docs/05-runbook.md` §4, §6, §10.

## 9. Checklist 5 phút trên điện thoại thật — trước khi cho phép `npm run pages -- --push`

Làm trên bản staging (mở từ máy tính) hoặc ngay sau khi đăng, trên **một iPhone (Safari)** và **một Android (Chrome)**. Ghi ✓/✗ và gửi lại cho Claude.

1. **Trang chủ** `/`: không phải kéo ngang; chữ đọc rõ ở cả chế độ sáng và tối (đổi bằng nút ☀/☾).
2. **Tiếng Anh** `/en/`: tiêu đề và nút đều tiếng Anh.
3. **Một sản phẩm** (bấm vào thẻ bất kỳ): địa chỉ kết thúc bằng `/p/<tên>/`; ảnh hiện đủ; nút chính (Dùng thử / Tải / Xem video) bấm được bằng ngón tay.
4. **Video**: bấm poster ⇒ video chạy; bấm Back ⇒ về đúng trang trước.
5. **Ảnh**: mở một ảnh, vuốt qua 2 ảnh, bấm Back ⇒ đóng ảnh, không lùi qua từng ảnh.
6. **Tải**: ở trang có bản tải, bấm "Chép SHA-256" ⇒ dán vào ghi chú, so 6 ký tự đầu với trang.
7. **QR**: trên máy tính mở trang sản phẩm, quét mã QR bằng camera điện thoại ⇒ mở đúng trang (issue #2).
8. **Tìm kiếm**: gõ "happy" (không dấu cũng được) ⇒ danh mục lọc đúng.
9. **Trình đọc màn hình (tùy chọn, 1 phút)**: bật VoiceOver/TalkBack, vuốt qua 5 phần tử đầu ⇒ nghe được tên nút, không có "nút không tên".
10. Nếu có ✗: **không push**; ghi lại số mục và ảnh chụp màn hình.

Khi cả 10 mục ✓: nói với Claude "đăng Pages" hoặc tự chạy (PowerShell):

```powershell
$env:PUBLIC_BASE_URL = "https://thanhlampro1012.github.io/DevOrbit/"
npm run ops -- release --by "Phạm Thành Lâm"
npm run smoke -- --check-external
npm run pages -- --push
node scripts/link-check.mjs --base https://thanhlampro1012.github.io/DevOrbit/
```
