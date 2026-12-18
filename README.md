# DevOrbit

Quản lý các repo cá nhân và trưng bày sản phẩm đã duyệt.

- Node ≥ 24, **0 dependency npm**.
- Dữ liệu lưu trong `node:sqlite`.
- Giao diện viết bằng HTML/CSS/JS thuần.

Trạng thái chi tiết theo từng mốc nằm ở `planning/STATUS.md`. Cách vận hành nằm ở `docs/05-runbook.md`.

## Hai phần của DevOrbit

| Phần | Chạy ở đâu | Trạng thái (2026-12-19) |
|---|---|---|
| **(a) Website công khai** (bản HTML tĩnh) | GitHub Pages: <https://thanhlampro1012.github.io/DevOrbit/> | Đang chạy (live) với **17 sản phẩm** (Web 7 · Windows 4 · Game 6), đã tối ưu giảm 87–97.8% CPU nhàn rỗi. |
| **(b) Admin + API** — "Developer Workbench" (13 tab: tổng quan, Kanban, lộ trình, agent, repo, chất lượng, tài liệu, Studio, phát hành, hồ sơ, thống kê, nhật ký, cài đặt) | **Chỉ chạy trên máy chủ dự án**, tại `http://127.0.0.1:4173`. SQLite nằm ở `.local/`. | Chưa đưa lên mạng. Điều kiện nếu muốn đưa lên: xem "Giới hạn production". |

Chi tiết phần (a):

- Có **17 sản phẩm thật** (bao gồm 4 game Roblox Luau mới, **Voice Studio**, **Motion Control Studio** và **Remote & Intern Finder v1.1**), tiếng Việt ở gốc và tiếng Anh dưới `/en/`.
- Có `/changelog/`, `/uses/`, tìm nhanh `Ctrl+K`, lọc đa chiều + Bento, Case Study 3 thẻ, mã QR SVG nội tuyến và RSS `/feed.xml`.
- Hai giao diện: tối "Deep Space" và sáng "Bản đồ sao", tự ngủ hiệu ứng khi cuộn hoặc nhàn rỗi >15 giây.
- Đếm lượt xem bằng GoatCounter.
- Trang chỉ chứa bản đã duyệt. Tắt JS vẫn đọc và dùng được.

Website công khai chỉ chứa bản sao đã duyệt. Lệnh `npm run artifact` dựng bản tĩnh từ DB cục bộ, và `npm run pages -- --push` đẩy bản đó lên nhánh `gh-pages`. Lệnh đẩy chỉ chạy khi chủ dự án đồng ý.

## Yêu cầu

| Thành phần | Phiên bản đã kiểm | Dùng cho |
|---|---|---|
| Node.js | v26.14.0 (`engines` ≥ 24; CI chạy cả Node 24 và 26) | Mọi lệnh |
| Python | 3.13 | Chỉ test trình duyệt và `scripts/media_variants.py` |
| Playwright (Python) | 1.66.0, dùng Edge có sẵn | `npm run test:browser`. Engine khác: `python -m playwright install firefox webkit`, rồi đặt `PW_BROWSER=firefox` hoặc `webkit` |

`npm install` không cài gì: repo không có dependency, lệnh này chỉ kiểm lockfile. Biến môi trường mẫu nằm trong `.env.example`; chép thành `.env` để dùng, và **không commit** file `.env`.

## Lệnh

Chạy từ thư mục gốc repo. Ví dụ PowerShell: `$env:PUBLIC_BASE_URL = "https://…"; npm run artifact`.

| Lệnh | Việc |
|---|---|
| `npm start` | Chạy Admin + API + trang công khai trên máy: `/admin` và `/`. Không có `.env` thì dùng dữ liệu giả lập và GitHub mock; đăng nhập mock bằng token `devorbit-owner-token`. |
| `npm test` | Unit + integration (`node --test`) |
| `npm run test:browser` | Playwright: responsive, sáng/tối, tương phản AA, bàn phím, tắt JS, mạng chậm, 2 phiên, mất mạng |
| `npm run ci` | lint → quét bí mật repo → `media_variants --check` → test → trình duyệt (Edge) → build artifact → quét artifact. Nhật ký ở `dist/ci/` |
| `npm run drill` | Diễn tập vận hành trên thư mục tạm: backup, migrate, artifact, deploy, smoke, rollback, restore, release chạy thử, status, backup-copy, retention, khôi phục sau mất ổ |
| `npm run build` | Build mẫu legacy từ `samples/catalog.json` (bản khởi đầu trong `src/`) |
| `npm run migrate` | Chạy migration SQLite |
| `npm run backup` / `npm run restore -- --file <bản.db>` | Sao lưu và khôi phục DB, có kiểm SHA-256 |
| `npm run artifact` | Dựng site tĩnh từ các bản đã duyệt vào `dist/artifacts/` |
| `npm run ops -- approve --dir <artifact> --by "<tên>"` | Duyệt artifact; phê duyệt gắn với digest của artifact |
| `npm run ops -- sync [--repo <id>]` | Đồng bộ GitHub ngay (mọi repo đang kết nối, hoặc một repo); dùng được với Task Scheduler/cron. Xem runbook §7b2 |
| `npm run deploy -- --dir <artifact>` | Đưa artifact đã duyệt vào staging cục bộ `dist/staging/live` |
| `npm run smoke` / `npm run smoke -- --check-external` | Crawl staging: tệp và SHA, sitemap, link nội bộ, srcset, ảnh đóng gói, 404 / thêm video và link ngoài qua mạng |
| `npm run ops -- check-links` | Kiểm HTTP thật mọi link công khai (demo, tải, mã nguồn, video) của sản phẩm đang công khai |
| `npm run rollback` | Quay staging về bản trước (bị chặn nếu bản cũ chứa sản phẩm đã gỡ) |
| `npm run pages` / `npm run pages -- --push` | Chuẩn bị bản GitHub Pages (chạy thử) / đẩy lên `gh-pages` |
| `python scripts/media_variants.py --check` | Kiểm ảnh WebP đi kèm đủ và mới |
| `npm run ops -- release --by "<tên>"` | Pha 6: backup → artifact → duyệt → deploy → smoke → pages **chạy thử**. Không bao giờ tự `--push` |
| `npm run ops -- backup-copy --dest "<thư mục>"` | Chép backup mới nhất (`.db`, `.json`, sổ gỡ) ra ngoài repo (OneDrive/Drive/ổ rời), verify SHA-256 tại đích |
| `npm run ops -- prune --keep 20` | Retention: giữ 20 bản mới nhất + bản pre-restore/pre-migrate mới nhất |
| `npm run ops -- status` | Sức khỏe + cảnh báo: DB, schema, sync, link hỏng, backup, smoke. Admin: `/api/admin/health`; công khai: `/healthz` |
| `node scripts/link-check.mjs --base <URL>` | Kiểm HTTP trang live, `sitemap.xml` và link ngoài công khai (CI chạy hằng tuần) |
| `node scripts/scan-secrets.mjs` | Quét bí mật trong mọi tệp git theo dõi |

## Kết quả kiểm thử thực tế (2026-12-19, Windows 11, Node v26.14.0)

Báo cáo nghiệm thu Q01–Q20 và bàn giao cuối: [`planning/QA-PHA7.md`](planning/QA-PHA7.md). **Chưa production-ready** (Admin/API chưa lên hạ tầng thật — R2; thiết bị thật chưa kiểm).


| Lệnh | Kết quả |
|---|---|
| `npm test` | **375/375 đạt** (bảo mật Pha 1; adapter, webhook, job Pha 2; artifact, SEO, link Pha 3; public Pha 4; Admin Pha 5; vận hành, health, log, CI Pha 6; Đợt 2–3 RSS, `/uses/`, `/changelog/`, `/search-index.json`, Case Study, QR, 3 tab Admin mới) |
| `python scripts/media_variants.py --check` | `variants OK` (85 ảnh JPG, 250 bản WebP) |
| `npm run ci` | ĐẠT. Gồm lint 73 tệp, quét bí mật repo (393 tệp sạch), media --check, unit **375/375**, trình duyệt Edge **953/953**, artifact, quét |
| `PW_BROWSER=firefox npm run test:browser` | **948/948** + **23/23** hồi quy nút Về đầu trang (có JS & tắt JS) |
| `PW_BROWSER=webkit npm run test:browser` | **948/948** + **23/23** hồi quy nút Về đầu trang trên Windows |
| `npm run drill` | ĐẠT: 11 kịch bản (thêm release chạy thử, status, backup-copy, retention, khôi phục sau mất ổ) (`dist/drill/<thời điểm>/drill.log`) |

## Tích hợp thật

| Dịch vụ | Trạng thái |
|---|---|
| GitHub (token, chỉ đọc) | PASS (2026-12-19): `npm run ops -- sync` **17/17 repo thật** (issue, check-run, commit, PR, release, asset). Token còn thiếu quyền Dependabot alerts và quyền đọc 2 repo private (R10) |
| GitHub App | NOT RUN: chỉ test luồng JWT bằng khóa tự sinh |
| Đăng nhập Google | PASS (2026-12-16): ID token thật, Chrome, `localhost:4173`. Từ Pha 1 kiểm chữ ký bằng JWKS: chưa thử lại với Google thật (R8). Chưa thử trên domain công khai |
| GitHub Pages | PASS: live với **17 sản phẩm** VI/EN + `/changelog/` + `/uses/` + RSS `/feed.xml` + `Ctrl+K` + tối ưu hiệu năng |
| GoatCounter | Mã đã gắn trên trang live (site `thanhlam`). NOT RUN: chưa đối chiếu số liệu trên bảng GoatCounter (cần chủ dự án đăng nhập) |
| Bản tải thử (GitHub Releases) | PASS: 5 prerelease (`Voice Studio`, `Motion Control Studio`, `Eclipse Ascension`, `HORIZON`, `Desktop Pet`), kiểm khớp SHA-256. File chưa ký số |

## Chưa kiểm trên thiết bị thật (NOT RUN)

- Quét QR bằng điện thoại (issue #2).
- Safari thật trên iPhone/Mac. Hiện chỉ kiểm bằng WebKit của Playwright.
- Trình đọc màn hình (NVDA / VoiceOver).
- Cảm ứng thật trên Kanban của admin.
- Mạng chậm thật. Hiện chỉ mô phỏng 3G.
- Cảnh báo SmartScreen khi chạy bản tải trên máy Windows khác (trang đã có hướng dẫn "More info → Run anyway").

## Giới hạn production

- **Admin/API chưa chạy trên Internet.** Chế độ `prod` đòi đủ `OWNER_UID`, `GOOGLE_CLIENT_ID`, `PUBLIC_BASE_URL` (HTTPS) và `ADMIN_ORIGIN`; thiếu một biến là server từ chối khởi động. Prod cũng bắt buộc có GitHub (hoặc ghi rõ `GITHUB_DISABLED=true`), không bao giờ dùng dữ liệu giả lập. Phiên đăng nhập dùng cookie HttpOnly + Secure, DB chỉ lưu hash. Hướng dẫn HTTPS: `docs/05-runbook.md` §7e. Muốn đưa lên hạ tầng riêng cần thêm:
  - HTTPS (reverse proxy);
  - ổ đĩa bền cho SQLite và lịch backup;
  - đăng ký origin Google cho domain đó;
  - kiểm lại phân quyền trên môi trường thật.

  Tất cả các bước trên chưa làm (NOT RUN).
- **Bộ đếm sự kiện nội bộ** (`ANALYTICS_ENABLED`) chỉ chạy khi có server. Trang Pages tĩnh đếm lượt xem bằng GoatCounter.
- **Chưa production-ready** theo `docs/04-qa.md`: Admin/API chưa lên hạ tầng thật (R2), GitHub App và thiết bị thật chưa xác minh.

## Cấu trúc

- `apps/api`: server, trang công khai (SSR và xuất tĩnh).
- `apps/admin`: SPA quản trị.
- `apps/public`: CSS/JS của trang công khai.
- `apps/ops`: CLI vận hành.
- `packages/domain`: quy tắc, adapter và cấu hình.
- `tests/`: `node:test` và `tests/browser/site_check.py` (Playwright).
- `media/`: ảnh bìa và ảnh màn hình (kèm WebP).
- `site-profile.json`: hồ sơ tác giả, VI/EN.
- `docs/`: đặc tả, QA, runbook.
- `planning/`: backlog, trạng thái.
- `templates/`: mẫu nội dung và báo cáo.
- `prompts/`: điều phối Claude Code.
- `src/`, `samples/`: bản mẫu legacy (`npm run demo`, `npm run build`). `samples/private.json` (danh sách thật) không commit; bản clone dùng `samples/private.example.json`.
