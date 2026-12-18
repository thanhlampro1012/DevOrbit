# DevOrbit · Runbook vận hành (M7.1 → Pha 4, cập nhật 2026-12-18)

Dành cho chủ dự án vận hành DevOrbit trên máy Windows. Mọi lệnh dùng PowerShell, chạy từ thư mục gốc repo.
`deploy` chỉ đưa bản đã duyệt vào **staging cục bộ** (`dist/staging/live`). Lệnh duy nhất đẩy lên Internet là `npm run pages -- --push`, chỉ chạy khi chủ dự án đồng ý (mục 7).
Trang live hiện tại: <https://thanhlampro1012.github.io/DevOrbit/>. Pages đã bật cho nhánh `gh-pages`.
Admin/API chỉ chạy trên máy (`127.0.0.1`), chưa đưa lên mạng. Điều kiện để đưa lên: `README.md` → "Giới hạn production".

## 1. Yêu cầu

| Thành phần | Phiên bản đã kiểm | Ghi chú |
|---|---|---|
| Node.js | v26.14.0 (`engines` ≥ 24) | Dùng `node:sqlite` và `node:test`; 0 dependency npm, có `package-lock.json` |
| Python | 3.13 | Chỉ cần cho kiểm thử trình duyệt |
| Playwright (Python) | 1.66.0 | `pip install --user playwright==1.66.0`; dùng Edge có sẵn hoặc `python -m playwright install chromium` |

## 2. Lệnh thường dùng

| Việc | Lệnh |
|---|---|
| Cài | `npm install` (không có dependency, chỉ kiểm lockfile) |
| Chạy local | `npm start` → admin `http://127.0.0.1:4173/admin`, trang công khai `http://127.0.0.1:4173/` |
| Test | `npm test` |
| Test trình duyệt | `npm run test:browser` |
| Test trình duyệt engine khác | `$env:PW_BROWSER = "firefox"` (hoặc `"webkit"`), rồi `npm run test:browser`. Các bộ dùng chung cổng 4391 nên phải chạy lần lượt |
| Pipeline đầy đủ | `npm run ci` (lint → types → test → browser Edge → build → quét). Nhật ký ở `dist/ci/<thời điểm>/` |
| Diễn tập vận hành | `npm run drill`. Chạy trên thư mục tạm, nhật ký ở `dist/drill/<thời điểm>/drill.log` |
| Migration | `npm run migrate` |
| Sao lưu / khôi phục | `npm run backup` / `npm run restore -- --file <bản.db>` (mục 3–4) |
| Dựng, duyệt, deploy, smoke, rollback | `npm run artifact`, `npm run ops -- approve --dir <dir> --by "<tên>"`, `npm run deploy -- --dir <dir>`, `npm run smoke`, `npm run rollback` (mục 6) |
| GitHub Pages | `npm run pages` (chạy thử) → `npm run pages -- --push` (mục 7) |
| Phát hành gộp (Pha 6) | `npm run ops -- release --by "<tên>"`: backup → artifact → duyệt → deploy → smoke → pages **chạy thử**. Không bao giờ tự `--push` |
| Sao lưu ra ngoài máy (Pha 6) | `npm run ops -- backup-copy --dest "<OneDrive/Drive/ổ rời>"` (mục 3) |
| Dọn backup cũ (Pha 6) | `npm run ops -- prune --keep 20` (thêm `--dry-run` để xem trước) hoặc `npm run backup -- --keep 20` |
| Sức khỏe + cảnh báo (Pha 6) | `npm run ops -- status` (thêm `--strict` để exit 1 khi có lỗi). Trong Admin: Tổng quan / Cài đặt. API: `GET /api/admin/health`, công khai: `GET /healthz` |
| Kiểm link trang live (Pha 6) | `node scripts/link-check.mjs --base https://<owner>.github.io/DevOrbit/` (CI chạy hằng tuần: `.github/workflows/link-check.yml`) |
| Quét bí mật trong repo (Pha 6) | `node scripts/scan-secrets.mjs` (CI cũng chạy) |
| Kiểm ảnh WebP | `python scripts/media_variants.py --check` |
| Build mẫu legacy | `npm run build` |

Đường dẫn DB mặc định là `.local/devorbit.db`. Đổi bằng `$env:DB_FILE = "D:\du-lieu\devorbit.db"`.

## 3. Sao lưu

```powershell
npm run backup                             # → backups\devorbit-<thời điểm>-<mã>.db + .json (+ .withdrawn.jsonl)
npm run ops -- verify --file backups\devorbit-....db
npm run ops -- list
```

- Lệnh backup chạy được ngay cả khi server đang chạy (SQLite online backup).
- Mỗi bản sao lưu có manifest chứa SHA-256, phiên bản schema, số bản ghi và kết quả `integrity_check`.
- Sổ gỡ `<DB>.withdrawn.jsonl` nằm cạnh DB. Lệnh backup chép nó thành `<bản>.db.withdrawn.jsonl`.

### 3.1 Sao lưu ra ngoài máy (Pha 6)

Thư mục `backups\` nằm cùng ổ với repo: hỏng ổ là mất cả hai. Sau mỗi lần backup, chép bản mới nhất ra nơi khác:

```powershell
npm run backup
npm run ops -- backup-copy --dest "$env:OneDrive\DevOrbit-backup"      # hoặc "G:\My Drive\DevOrbit", "E:\DevOrbit"
```

- Chép đủ 3 tệp: `.db`, manifest `.db.json` và sổ gỡ `.db.withdrawn.jsonl`. Ghi qua tệp tạm rồi đổi tên, nên đứt giữa chừng không để lại bản dở.
- Kiểm **tại đích**: SHA-256 của `.db` khớp manifest, `integrity_check` = ok, schema không mới hơn mã; manifest và sổ gỡ trùng byte với nguồn.
- Từ chối đích nằm trong repo hoặc trùng thư mục `backups`. Chạy lại không chép trùng tệp đã khớp. Chọn bản cụ thể: `--file backups\devorbit-....db`.
- DevOrbit không tự đẩy lên dịch vụ nào. Thư mục OneDrive/Google Drive do ứng dụng đồng bộ của bạn tải lên.
- Bản sao **không mã hóa** và chứa dữ liệu riêng (repo riêng tư, bản nháp, nhật ký). Chỉ dùng thư mục của riêng bạn, bật 2FA cho tài khoản đám mây; an toàn hơn: ổ rời mã hóa BitLocker (R14).

### 3.2 Giữ bao nhiêu bản (retention)

```powershell
npm run ops -- prune --keep 20 --dry-run   # xem sẽ xóa gì
npm run ops -- prune --keep 20             # giữ 20 bản mới nhất
npm run backup -- --keep 20                # backup rồi dọn luôn
```

- Luôn giữ thêm bản `pre-restore` và `pre-migrate` **mới nhất** (đường lui sau sự cố), kể cả khi nằm ngoài 20 bản. Muốn xóa cả chúng: thêm `--include-safety`.
- Xóa trọn bộ `.db` + `.db.json` + `.db.withdrawn.jsonl`. Ghi vào `backups\backup-log.jsonl`.
- `npm run ops -- list`, `ops status` và Admin (Tổng quan, Cài đặt) cảnh báo khi bản mới nhất quá **7 ngày**.

## 4. Khôi phục

1. Dừng server (Ctrl+C ở cửa sổ `npm start`). Nếu server còn chạy, restore sẽ báo *"đang mở"* và từ chối.
2. Chạy:

   ```powershell
   npm run restore -- --file backups\devorbit-....db
   ```

3. Đọc kết quả trả về:
   - `safetyBackup`: bản sao DB hiện tại, được tạo tự động trước khi ghi đè. Muốn quay lại thì khôi phục từ file này.
   - `keptWithdrawn`: các sản phẩm đã gỡ **sau** thời điểm backup. Chúng được giữ ở trạng thái gỡ, không công khai lại.
   - `lostPublished`: các sản phẩm được duyệt sau thời điểm backup nên không có trong bản khôi phục. Cần duyệt lại nếu muốn.
4. Chạy `npm start` rồi mở `/` để kiểm tra.

Quá trình restore còn tự làm thêm mấy việc:
- kiểm SHA-256 và từ chối nếu schema của backup mới hơn mã hiện tại;
- nâng schema lên phiên bản hiện tại;
- ghi `db.restore` vào nhật ký kiểm toán.

## 5. Migrate

```powershell
npm run migrate                    # nâng lên schema mới nhất (backup trước vào backups\)
npm run ops -- migrate --to 5      # hạ xuống v5 (mỗi bước có hàm down; backup trước)
```

Phải dừng server trước. Nếu hạ nhầm phiên bản, khôi phục từ bản `pre-migrate` vừa được tạo.

## 6. Phát hành trang công khai: build → duyệt → deploy → smoke → rollback

```powershell
$env:PUBLIC_BASE_URL = "https://<tài-khoản>.github.io/DevOrbit/"
npm run artifact                                    # dist\artifacts\site-<...>\ (CHƯA duyệt)
npm run ops -- approve --dir dist\artifacts\site-<...> --by "Tên chủ dự án"
npm run deploy -- --dir dist\artifacts\site-<...>   # → dist\staging\live (thay toàn bộ)
npm run smoke                                       # crawl: tệp + SHA, sitemap, link nội bộ, srcset, ảnh đóng gói, 404, sản phẩm đã gỡ
npm run smoke -- --check-external                   # thêm: video đã ghim + link tải/demo/mã nguồn qua mạng thật
npm run ops -- check-links                          # kiểm HTTP thật mọi link công khai trong DB, ghi trạng thái (link hỏng bị ẩn)
npm run rollback                                    # quay về bản đã chạy ngay trước
npm run rollback -- --to site-<...>                 # quay về một bản cụ thể
```

Các quy tắc được tự động kiểm:
- **Artifact chỉ chứa bản đã duyệt.** Lúc build có quét bí mật/mồi, source map, preview và đường dẫn API quản trị.
- **Deploy chỉ nhận artifact đã duyệt và chưa bị sửa.** Phê duyệt gắn với digest của artifact. Nếu thêm, sửa hay xóa tệp sau khi duyệt, deploy sẽ từ chối.
- **Mỗi lần deploy thay toàn bộ thư mục `live`.** Không trộn tệp cũ với tệp mới, nên sản phẩm đã gỡ không còn sót tệp.
- **Rollback bị chặn nếu bản cũ chứa sản phẩm đã gỡ.** Khi đó hãy build artifact mới từ DB hiện tại.
- **Ảnh nằm trong artifact (Pha 3).** Build chép mọi ảnh đã duyệt (JPG và WebP nhiều cỡ) từ `media/` vào `assets/` và đổi URL trong HTML sang `<PUBLIC_BASE_URL>/assets/...`. Manifest có SHA-256 của từng ảnh. Sửa hay xóa ảnh trên `main` sau đó không làm đổi trang đã đăng. Gỡ sản phẩm thì artifact mới không còn ảnh của nó (trừ ảnh dùng chung).
  - Build **từ chối** khi ảnh đã duyệt không còn trong `media/`, hoặc byte đầu không khớp đuôi tệp (ví dụ HTML đổi tên thành `.jpg`).
- **Video không đóng gói** (tránh phình nhánh `gh-pages`). URL video phải bất biến:
  - Video trỏ vào nhánh (`raw.githubusercontent.com/.../main/media/...`) được tự ghim sang `cdn.jsdelivr.net/gh/<o>/<r>@<commit>/...`, với commit gần nhất chạm tệp. Tệp phải đã commit **và push** (lệnh kiểm `origin/HEAD`, không có thì `origin/main`); chưa thì build từ chối.
  - URL đã có `@<sha>` hoặc là GitHub Releases thì giữ nguyên. URL khác (theo nhánh, host lạ) làm build thất bại.
  - `artifact.json` ghi `media.videos[]`: URL, MIME, kích thước, SHA-256, commit.
- **Đường dẫn chuẩn `/p/<slug>/`.** Sitemap, canonical, hreflang, `og:url`, link chia sẻ/QR và mọi link nội bộ đều có `/` cuối. Máy chủ trả 301 cho `/p/<slug>` (giữ query).
- **Cache-busting.** HTML gắn `?v=<8 ký tự SHA-256>` cho `public.css`, `public.js`, `theme.js`. Máy chủ trả `max-age=31536000, immutable` khi `v` khớp nội dung hiện tại.
- **Meta.** Mọi trang có `<meta name="referrer" content="strict-origin-when-cross-origin">`. Bản tĩnh có thêm `<meta http-equiv="Content-Security-Policy">` giống header máy chủ, bỏ `frame-ancestors` (không có hiệu lực trong meta) và chỉ giữ host media còn dùng. Trang 404 không có canonical, chỉ `noindex`.
- **Có nhật ký:**
  - `dist\staging\deploy-log.jsonl` và `smoke-log.jsonl`;
  - `dist\artifacts\artifact-log.jsonl`;
  - `backups\backup-log.jsonl`.

## 7. Đưa lên Internet: GitHub Pages (M8)

DevOrbit chỉ đăng khi bạn chạy lệnh có `--push`. Nhánh `gh-pages` chỉ chứa site tĩnh, không có mã nguồn, DB hay nhật ký.

1. Build artifact với đúng URL Pages, rồi duyệt, deploy và smoke ở staging như mục 6:

   ```powershell
   $env:PUBLIC_BASE_URL = "https://thanhlampro1012.github.io/DevOrbit/"
   npm run artifact
   ```

2. Chạy thử. Lệnh kiểm lại phê duyệt, sản phẩm đã gỡ, base URL và smoke, rồi chuẩn bị `dist\pages\<id>\`. Chưa đẩy gì lên mạng:

   ```powershell
   npm run pages
   ```

3. Đăng thật, sau khi đã xem `dist\pages\<id>\`:

   ```powershell
   npm run pages -- --push
   ```

4. Lần đầu, bật Pages cho nhánh `gh-pages`: vào **Settings → Pages → Branch: gh-pages / (root)**. Repo này đã bật.
5. Rollback: `npm run rollback`, rồi `npm run pages -- --push`. Cache CDN có thể giữ bản cũ vài phút. Không thu hồi được bản người khác đã lưu về máy.

Lệnh từ chối khi: artifact chưa duyệt hoặc bị sửa sau duyệt, chứa sản phẩm đã gỡ, không có sản phẩm nào, base không phải HTTPS hoặc khác URL Pages, hoặc smoke thất bại.

## 7a. Đăng nhập Google (M8)

1. Vào [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials). Chọn **Create credentials → OAuth client ID**, loại **Web application**.
   Nếu được hỏi, cấu hình **OAuth consent screen** trước: chọn External, chỉ điền tên app và email hỗ trợ. Không cần scope nào.
2. Ở **Authorized JavaScript origins**, thêm:
   - `http://localhost`
   - `http://localhost:4173`
   - origin admin ở prod, nếu có (HTTPS)
3. Chép **Client ID** (dạng `….apps.googleusercontent.com`) vào `.env`. Client ID không phải bí mật. Client secret thì không cần dùng.

   ```dotenv
   GOOGLE_CLIENT_ID=….apps.googleusercontent.com
   OWNER_EMAIL=email-google-cua-ban@gmail.com
   ```

4. Chạy `npm start`, mở `http://localhost:4173/admin` (dùng `localhost`, không dùng `127.0.0.1`) và bấm **Đăng nhập bằng Google**.
5. Để chặt hơn, đặt `OWNER_UID` (mã `sub` của Google). Thông báo từ chối có hiện UID này: thử đăng nhập bằng một tài khoản khác sẽ thấy cách nó hiển thị. Prod bắt buộc dùng `OWNER_UID` và không nhận `OWNER_EMAIL`.

Máy chủ kiểm: `aud` phải đúng Client ID của bạn (token cấp cho app khác bị từ chối), `iss` phải là Google, token còn hạn, `sub` hoặc email đã xác minh phải khớp chủ sở hữu.

Lỗi hay gặp:
- Popup Google báo `no registered origin` / `401 invalid_client`: chưa thêm origin vào mục **Authorized JavaScript origins** (không phải *redirect URIs*). Thêm `http://localhost` và `http://localhost:4173`, lưu, đợi vài phút rồi tải lại trang bằng Ctrl+Shift+R.
- Trình duyệt hiện 404 ở `/admin` dù máy chủ chạy: tab mở trước khi máy chủ khởi động, tải lại bằng Ctrl+Shift+R hoặc mở cửa sổ ẩn danh.

## 7b. GitHub thật (M8)

- **Cách nhanh (local):** tạo fine-grained token tại GitHub → Settings → Developer settings → Fine-grained tokens. Chỉ chọn các repo cần theo dõi, quyền **Read-only**: Metadata, Issues, Contents (commit, release), Pull requests, Dependabot alerts, Checks. Ghi vào `.env` thành `GITHUB_TOKEN=…`. Đây là **bí mật**: không dán vào chat, không commit.
- **Thiếu quyền nào thì báo đúng quyền đó (Pha 2).** Ví dụ token không đọc được Checks hoặc Dependabot alerts: đồng bộ vẫn chạy cho phần còn lại. Tab Repo hiện **THIẾU QUYỀN**, còn Quality hiện "Chưa có dữ liệu (thiếu quyền …)" và gate **chưa đạt**. Không bao giờ hiện "không có lỗi" khi chưa đọc được. Token cá nhân thường không đọc được check-run của repo riêng; muốn có CI thì dùng GitHub App.
- **Prod:** dùng GitHub App (`GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY_PATH`) với cùng quyền chỉ đọc.
- Ánh xạ issue sang việc:

  | Issue trên GitHub | Việc trong DevOrbit |
  |---|---|
  | Đang mở, chưa ai nhận | `todo` |
  | Có người nhận | `doing` |
  | Có nhãn `blocked` hoặc `bị chặn` | `blocked` |
  | Đã đóng | `review`, chờ bạn nghiệm thu, **không** tự thành `accepted` |
  | Đóng với lý do "not planned" | `cancelled` |
  | Có nhãn `weight:N` | trọng số N |

  Pull request không được tính là việc. Việc bạn đã nghiệm thu sẽ không bị tụt trạng thái khi đồng bộ lại.
- Ở **Cài đặt** trong admin, dòng GitHub hiện `github-token` hoặc `github-app`, kèm thời điểm gọi API thành công gần nhất.

## 7b2. Đồng bộ GitHub: job, webhook, lệnh tay (Pha 2)

**Job đồng bộ** lưu trong SQLite (bảng `sync_run`). Trạng thái:

| Trạng thái | Nghĩa |
|---|---|
| `queued` → `running` | Đang chờ / đang đọc GitHub |
| `retrying` | Lỗi tạm (429, 5xx, timeout); chờ tới `next_run_at` rồi thử lại, tối đa 4 lần |
| `success` / `stale` | Xong / xong nhưng nguồn báo dữ liệu cũ |
| `throttled` / `timeout` / `failed` | Hết lượt thử; dữ liệu cũ giữ nguyên |
| `permission-lost` | Mất quyền hoặc repo bị xóa; ngừng đọc, không xóa gì |
| `cancelled` | Chủ hủy, hoặc repo bị ngắt kết nối |

- **Tắt server giữa chừng:** khi khởi động lại, server tự nhận lại job `queued`/`running`/`retrying` và chạy tiếp. Lần thử bị gián đoạn vẫn được tính. Nhật ký có dòng `sync.resume`.
- **Hủy:** nút **Hủy** ở tab Repo, hoặc `POST /api/admin/jobs/<jobId>/cancel`. Request đang chạy bị ngắt; kết quả về muộn bị bỏ.
- **Không chạy chồng:** mỗi repo chỉ có một job hoạt động, kể cả khi server và lệnh tay cùng chạy.
- **Bị cắt:** chạm `GITHUB_MAX_PAGES` (mặc định 5 trang × 100 mục) thì job có cờ `truncated`, tab Repo hiện **BỊ CẮT**, gate **chưa đạt**. Tăng `GITHUB_MAX_PAGES` rồi đồng bộ lại.
- **Watermark:** lần đồng bộ đầy đủ (không cắt, không thiếu quyền) ghi mốc thời gian. Lần sau chỉ lấy issue/commit/PR thay đổi từ mốc đó.

**Lệnh tay** (chạy được cả khi server đang chạy):

```powershell
npm run ops -- sync                 # mọi repo đang kết nối
npm run ops -- sync --repo <id>     # một repo (id nội bộ dạng r-…, xem tab Repo)
```

Lệnh in JSON kết quả từng repo và thoát mã 1 nếu có repo không thành công. Chưa có `GITHUB_TOKEN` thì local dùng mock (ghi rõ "giả lập"); prod thì từ chối.

Chạy định kỳ bằng **Task Scheduler** (Windows), ví dụ mỗi giờ:

```powershell
schtasks /Create /TN "DevOrbit sync" /SC HOURLY /TR "cmd /c cd /d D:\GITHUB\DevOrbit && npm run ops -- sync >> .local\sync.log 2>&1"
```

Linux/macOS dùng cron: `0 * * * * cd /srv/devorbit && npm run ops -- sync >> .local/sync.log 2>&1`.

**Webhook GitHub** (`POST /api/webhooks/github`, công khai, không cần đăng nhập). Cần Admin/API có HTTPS (mục 7e). Chưa thử với GitHub thật: NOT RUN.

1. Tạo secret ngẫu nhiên, ghi vào `.env` thành `GITHUB_WEBHOOK_SECRET=…`. Đây là **bí mật**.

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Ở repo GitHub: **Settings → Webhooks → Add webhook**:
   - Payload URL: `https://admin.example.io/api/webhooks/github`
   - Content type: `application/json` (dạng `form` cũng nhận)
   - Secret: đúng giá trị trên
   - Sự kiện: Pushes, Issues, Pull requests, Check runs, Releases, Dependabot alerts
3. GitHub gửi `ping` ngay: tab **Recent Deliveries** phải báo 200.

Server làm gì với mỗi request:
- Thiếu `GITHUB_WEBHOOK_SECRET` → 503, ở mọi chế độ. Không bao giờ nhận webhook không ký.
- Chữ ký `X-Hub-Signature-256` sai hoặc thiếu → 401. Server so HMAC-SHA256 trên byte thô bằng `timingSafeEqual`.
- `X-GitHub-Delivery` đã gặp trong cửa sổ `WEBHOOK_REPLAY_DAYS` (mặc định 7 ngày) → 200 `duplicate`, không tạo job. Job đã tạo còn giữ mã delivery mãi, nên replay cũ hơn cửa sổ cũng không tạo job mới. Lưu ý: nút **Redeliver** của GitHub gửi lại đúng mã cũ, nên sẽ bị bỏ qua; muốn đồng bộ lại thì bấm **Đồng bộ** trong admin.
- Repo chưa nhập, hoặc đã ngắt kết nối → 200 `ignored`. Chỉ repo bạn đã chọn mới được đồng bộ.
- Nội dung payload là dữ liệu không tin cậy: server chỉ đọc `repository.id`.
- Giới hạn 300 request/phút mỗi IP và 2 MB mỗi request.

## 7c. Nội dung trang: ảnh WebP, video demo, nhật ký thay đổi, hồ sơ (M10)

- **Ảnh nhẹ (WebP nhiều cỡ):** sau khi thêm hoặc đổi ảnh JPG trong `media/covers`, `media/screens` hay poster trong `media/videos`, chạy `python scripts/media_variants.py`. Lệnh này tạo bản `-480.webp`, `-960.webp` và `.webp` cỡ gốc (chất lượng 86), rồi ghi `media/variants.json`. Chỉ kiểm tra mà không ghi: `python scripts/media_variants.py --check`. Test repo sẽ báo lỗi nếu thiếu bản WebP. Bản Pages đóng gói ảnh vào artifact (mục 6), nên chỉ cần ảnh có trong `media/` của máy build. Trang local (`npm start`) vẫn đọc ảnh từ `raw.githubusercontent.com`, nên muốn xem local thì vẫn phải push. Ảnh không có trong manifest vẫn hiện bằng `<img>` thường.
- **CSS/JS công khai (Pha 4):** sửa `apps/public/public.css`, `public.js`, `theme.js` bản gốc (có chú thích). Lệnh build artifact tự minify nhẹ (bỏ chú thích, khoảng trắng; không đổi tên biến) và gắn `?v=<8 ký tự SHA-256 của tệp đã minify>`. `npm start` vẫn phục vụ tệp gốc. `theme.js` chặn vẽ trong `<head>`, nên giữ nó thật nhỏ: chỉ đặt giao diện sáng/tối và handler `pagereveal`/`pageswap`. Mọi thứ khác để trong `public.js` (defer, không chặn vẽ).
- **Video demo:** dùng MP4 H.264/AAC có `moov` ở đầu tệp (phát dần và tua được), nặng khoảng 6–7 MB cho 20–25 giây, đặt ở `media/videos/<slug>.mp4` kèm poster JPG. Trong bản nháp, điền `video` (URL https .mp4 trên host đã duyệt), `poster`, `videoDuration` (giây) và `videoCaption` (mô tả thay thế). Trang chỉ tải video khi khách bấm phát.
- **Nhật ký thay đổi từ GitHub Releases:**
  - Chạy thử, chỉ xem trước: `npm run ops -- changelog`
  - Ghi vào bản nháp: `npm run ops -- changelog --apply`
  - Lệnh chỉ thêm các bản phát hành mới hơn mục mới nhất đã có. Nó bỏ dòng GitHub tự sinh, giữ mục sửa tay và ghi audit `draft.changelog-sync`. Commit mới chỉ được liệt kê thành gợi ý.
  - Lệnh **không tự duyệt**: duyệt lại bản nháp trong admin rồi build artifact như mục 6.
  - Repo private cần `GITHUB_TOKEN` trong `.env`.
- **Hồ sơ tác giả (`site-profile.json`):**
  - `tagline` (≤ 160 ký tự), `contacts` (https/mailto, tối đa 5).
  - `about`: tối đa 3 đoạn, mỗi đoạn ≤ 400 ký tự, các đoạn cách nhau bằng một dòng trống.
  - Chưa có `about` thì trang chủ chỉ hiện khối "Công nghệ đã dùng", gộp từ stack của các sản phẩm đã duyệt.
  - `en.tagline`, `en.about`: bản tiếng Anh cho trang `/en/`, cùng giới hạn như trên. Thiếu thì `/en/` dùng chữ gốc.
- **Trang tiếng Anh (`/en/`, M10.4):** mỗi trang có hai bản, tiếng Việt ở gốc và tiếng Anh dưới `/en/`. Nút VI/EN nằm trên thanh trên; trang có `hreflang` và sitemap có đủ hai bản.
  - Bản dịch nằm trong nội dung bản nháp ở khóa `en`, gồm `name`, `category`, `summary`, `body`, `features`, `gettingStarted`, `requirements`, `limits`, `faq`, `videoCaption`, `stack`.
  - `media` và `changelog` trong `en` là mảng chữ, xếp theo đúng thứ tự ảnh và mục thay đổi của bản gốc.
  - Bản dịch đi cùng lần duyệt, giới hạn độ dài như bản gốc. Trường nào thiếu bản dịch thì `/en/` giữ chữ gốc.
- **Xoá bản nháp:** gọi `DELETE /api/admin/drafts/:id` (có `If-Match`). Bản nháp đang công khai hoặc đang gắn chiến dịch thì bị từ chối (409); cần gỡ bản công khai trước rồi mới xoá.
- **Bản tải game/app (M10.4):** build trên máy rồi đăng lên GitHub Releases dưới dạng prerelease, kênh `beta`.
  - Eclipse Ascension đăng ở release của repo game.
  - HORIZON và Desktop Pet là repo riêng tư, nên đăng ở release của repo DevOrbit (`horizon-v…`, `desktop-pet-v…`): khách tải được file chạy, mã nguồn vẫn riêng tư.
  - Game Godot: `Godot_v4.7.2_console.exe --headless --path <dự án> --import`, sau đó `--export-release "Windows Desktop" <exe>`, rồi nén exe + pck + license Godot.
  - Desktop Pet: chạy `scripts/package.ps1` trong repo của app.
  - Khai báo `size` và `sha256` của file đã đăng trong `downloads`.

- **Giao diện sáng/tối (M10.5).**
  - `apps/public/theme.js` là script chặn rất nhỏ trong `<head>`. Nó đặt `html[data-theme]` trước khi trang vẽ, theo thứ tự: lựa chọn đã lưu (`localStorage` khoá `devorbit-theme`), rồi cài đặt hệ thống.
  - Nút ☀/☾ trên thanh menu do `public.js` bật lên. Khi tắt JS, nút ẩn và trang giữ giao diện tối.
  - Giao diện sáng là "Bản đồ sao" (M10.6): giấy kem, mực xanh. Canvas `.atlas` trong `public.js` vẽ lưới tọa độ, chòm sao và sao, rồi quay chậm (khi giảm chuyển động thì vẽ tĩnh). Hành tinh và quỹ đạo kiểu nét khắc nằm trong CSS.
  - Màu giao diện sáng nằm trong khối `M10.5–10.6` cuối `public.css`. Thêm màu viết cứng mới cho nền tối thì nhớ thêm luật `[data-theme="light"]` tương ứng.
  - Test trình duyệt kiểm tương phản AA ở cả hai chế độ.

## 7d. Đếm lượt xem trang live (GoatCounter, M10.2)

Trang GitHub Pages là file tĩnh nên bộ đếm `ANALYTICS_ENABLED` trong server không nhận được lượt xem từ khách. Trang live đếm qua GoatCounter: miễn phí cho cá nhân, không cookie, không cần hỏi đồng ý.

1. Đăng ký ở <https://www.goatcounter.com/signup>. Chọn mã site (ví dụ `lam-dev`), bảng số liệu sẽ nằm ở `https://<mã>.goatcounter.com`.
2. Ghi mã vào `site-profile.json`: `"goatcounter": "<mã>"`. Mã chỉ gồm chữ thường, số và gạch ngang; sai định dạng thì server từ chối khởi động.
3. Build, duyệt, deploy, smoke rồi đăng Pages như mục 6–7.

Cách hoạt động:

- Mọi trang công khai có `data-gc`, riêng bản xem trước thì không. `public.js` tải một ảnh 1×1 từ `<mã>.goatcounter.com/count` kèm đường dẫn, tiêu đề, trang dẫn tới và cỡ màn hình. Không tải script ngoài; CSP chỉ thêm host đó vào `img-src`.
- Không gửi gì khi: khách bật Do-Not-Track/GPC, trang đang được tải trước, hoặc chạy trên `localhost`/`127.*`. Trình duyệt tự động gửi kèm `b=153` để GoatCounter loại khỏi thống kê.
- Chỉ chủ dự án xem số liệu: bảng GoatCounter cần đăng nhập (để mặc định, không bật xem công khai). Trang không hiện con số hay dòng nào về việc đếm (chủ dự án chọn 2026-12-17).
- Tắt đếm: xóa `goatcounter` khỏi hồ sơ rồi đăng lại.

## 7e. Đưa Admin/API lên HTTPS (Pha 1 — chưa chạy trên hạ tầng thật: NOT RUN)

Admin/API chỉ nên ra Internet sau một reverse proxy có HTTPS. App tự nó chỉ nói HTTP.

**Mô hình khuyến nghị: cùng origin.** Proxy phục vụ cả `/admin` lẫn `/api` dưới một tên miền, ví dụ `https://admin.example.io`. Đặt `ADMIN_ORIGIN=https://admin.example.io`. Khi đó không cần CORS, và cookie phiên đi kèm tự nhiên.

Biến cần cho prod sau proxy:

```dotenv
APP_MODE=prod
BIND_HOST=127.0.0.1          # chỉ proxy gọi được app; không ai gọi thẳng cổng để giả X-Forwarded-For
PORT=4173
TRUST_PROXY=true             # lấy IP khách từ X-Forwarded-For (mục PHẢI NHẤT, do proxy của bạn thêm) cho rate limit
ADMIN_ORIGIN=https://admin.example.io
SESSION_TTL_HOURS=168        # 1..720, mặc định 7 ngày
# GITHUB_TOKEN hoặc GitHub App là bắt buộc; muốn chạy không GitHub thì ghi rõ GITHUB_DISABLED=true
```

Chỉ đặt `TRUST_PROXY=true` khi app thật sự nằm sau proxy, và proxy ghi đè hoặc nối `X-Forwarded-For`. Nếu không, khách tự gửi header giả để né rate limit.

**Caddy** (tự xin chứng chỉ Let's Encrypt):

```caddy
admin.example.io {
  reverse_proxy 127.0.0.1:4173
}
```

Caddy tự gửi `Host` gốc và nối `X-Forwarded-For`.

**Nginx:**

```nginx
server {
  listen 443 ssl;
  server_name admin.example.io;
  ssl_certificate     /etc/letsencrypt/live/admin.example.io/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/admin.example.io/privkey.pem;
  location / {
    proxy_pass http://127.0.0.1:4173;
    proxy_set_header Host $host;                                   # cần cho kiểm Origin == Host (CSRF)
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
  }
}
```

**Cloudflare Tunnel** (không mở cổng trên máy):

```powershell
cloudflared tunnel create devorbit
cloudflared tunnel route dns devorbit admin.example.io
cloudflared tunnel run --url http://127.0.0.1:4173 devorbit
```

Tunnel gửi `X-Forwarded-For` với IP khách ở cuối, nên dùng `TRUST_PROXY=true` được. Nên bật thêm Cloudflare Access (chỉ email của bạn) để chắn ngay ở cửa.

**Phiên đăng nhập:**
- Cookie `devorbit_session`: `HttpOnly; SameSite=Lax; Path=/api/admin`, và ở prod thêm `Secure` (chỉ gửi qua HTTPS). Vì vậy prod **bắt buộc** HTTPS: qua HTTP thường, trình duyệt không gửi cookie và bạn sẽ bị đăng xuất liên tục.
- DB chỉ lưu SHA-256 của token. Lộ file DB không dùng được để đăng nhập.
- Mọi request ghi (POST/PUT/PATCH/DELETE) dùng cookie phải có `Origin` là `ADMIN_ORIGIN` hoặc trùng `Host`. Thiếu Origin thì phải có `Sec-Fetch-Site: same-origin`. Sai thì trả 403.
- CLI hoặc script vẫn dùng `Authorization: Bearer <token>`, không cần cookie và không bị kiểm CSRF.
- Nghi lộ phiên: trong admin gọi `POST /api/admin/auth/logout-all` (thu hồi mọi phiên). Xem danh sách phiên bằng `GET /api/admin/auth/sessions`; thu hồi một phiên bằng `DELETE /api/admin/auth/sessions/<id>`.
- Đăng nhập Google: máy chủ tự kiểm chữ ký ID token bằng khóa công khai JWKS của Google (cache theo `max-age`), rồi kiểm `aud`, `iss`, `exp`, `sub`. Token không bao giờ nằm trên URL.

**Admin và API khác origin (hiếm, chỉ khi bắt buộc):**
1. Đặt `API_BASE_URL=https://api.example.io` (HTTPS) và `ADMIN_ORIGIN=https://admin.example.io`.
2. Trong `apps/admin/index.html`, thêm `<meta name="devorbit-api" content="https://api.example.io">`.
3. Server chỉ trả CORS cho đúng `ADMIN_ORIGIN`, kèm credentials. Không bao giờ dùng `*`.
4. Hai tên miền phải **cùng site** (cùng tên miền gốc, ví dụ `*.example.io`). Nếu khác site, cookie `SameSite=Lax` không được gửi qua `fetch` và đăng nhập sẽ không giữ được.

**Rate limit** (mỗi IP, mỗi phút): đăng nhập 20, đồng bộ 60, webhook 300, duyệt bản 60, export site 20, logout-all 10. Vượt hạn mức thì trả 429.

Kiểm nhanh sau deploy (PowerShell):

```powershell
curl.exe -sI https://admin.example.io/admin          # 200, có Content-Security-Policy
curl.exe -s  https://admin.example.io/api/admin/settings   # 401 khi chưa đăng nhập
```

## 8. Biến môi trường

Xem `.env.example`. File này ghi rõ phạm vi (local, test hoặc prod), biến nào bắt buộc và giá trị mẫu. Không có bí mật thật trong file.
Ở prod, bắt buộc có `OWNER_UID`, `GOOGLE_CLIENT_ID`, `PUBLIC_BASE_URL` (HTTPS) và `ADMIN_ORIGIN`. Thiếu một trong bốn thì server từ chối khởi động. `npm start` tự đọc `.env` nếu có.
Prod còn bắt buộc có GitHub (`GITHUB_TOKEN` hoặc bộ GitHub App). Nếu cố ý chạy không có GitHub, đặt `GITHUB_DISABLED=true`: nhập và đồng bộ repo khi đó trả 503, và **không bao giờ** dùng dữ liệu giả lập. Prod không nạp dữ liệu demo và không nhận token mock.
Biến Pha 1: `SESSION_TTL_HOURS`, `TRUST_PROXY`, `API_BASE_URL`, `BIND_HOST` (prod, nên `127.0.0.1` sau proxy) và `GITHUB_DISABLED`. Xem mục 7e.
Biến Pha 3: `LINK_CHECK_REAL=true` (kiểm link HTTP thật cả ở local; prod luôn thật), `MEDIA_BASE` (gốc URL media, mặc định lấy `base` trong `media/variants.json`), `MEDIA_DIR` (thư mục chứa tệp media, mặc định `media/`).
Biến Pha 2: `GITHUB_WEBHOOK_SECRET` (bí mật; trống thì webhook trả 503), `WEBHOOK_REPLAY_DAYS` (1..30, mặc định 7) và `GITHUB_MAX_PAGES`. Xem mục 7b2.

## 9. Sự cố thường gặp

| Triệu chứng | Cách xử lý |
|---|---|
| `Từ chối: Server (pid …) đang mở …` | Dừng `npm start` rồi chạy lại lệnh |
| `SHA-256 không khớp` | File backup bị sửa hoặc hỏng. Chọn bản khác (`npm run ops -- list`) |
| `Artifact bị sửa sau khi build` / `tệp lạ` | Build lại artifact. Không sửa tay trong `dist\artifacts` |
| `Rollback bị chặn … đã gỡ` | Đây là hành vi đúng. Build artifact mới, duyệt, rồi deploy |
| Smoke báo `link … 404` | Kiểm tra `PUBLIC_BASE_URL` có đúng đường dẫn con (dấu `/` ở cuối) không |
| `Đích nằm trong repo` (backup-copy) | Chọn thư mục ở ổ/thư mục khác (OneDrive, Google Drive, ổ rời) |
| `release` dừng ở một bước | Đọc dòng ✖ ở stderr. Bước `smoke` lỗi: staging đang chạy bản lỗi — `npm run rollback` (mục 10.4) |

## 10. Kịch bản khôi phục sự cố (Pha 6)

Nguyên tắc chung: **dừng ghi trước, sao lưu trạng thái hiện tại, rồi mới sửa.** Mọi lệnh dưới đây chạy trong PowerShell tại thư mục repo.
Kiểm sức khỏe trước và sau mỗi kịch bản: `npm run ops -- status`.

### 10.1 Mất ổ đĩa hoặc đổi máy: khôi phục từ `backup-copy`

Điều kiện: bạn đã chạy `backup-copy` ra nơi khác (mục 3.1).

1. Cài Node ≥ 24 và Git. Clone repo: `git clone https://github.com/<owner>/DevOrbit.git`, `cd DevOrbit`.
2. Tạo lại `.env` từ `.env.example`. Lấy bí mật từ trình quản lý mật khẩu, **không** lấy từ backup (backup không chứa `.env`). Nếu nghi máy cũ bị lộ: xoay token theo 10.3.
3. Chọn bản mới nhất ở nơi lưu ngoài và kiểm nó:

   ```powershell
   $src = "$env:OneDrive\DevOrbit-backup"
   Get-ChildItem $src -Filter *.db | Sort-Object Name | Select-Object -Last 3
   npm run ops -- verify --file "$src\devorbit-<thời điểm>-<mã>.db"
   ```

4. Khôi phục (DB mới sẽ ở `.local\devorbit.db` hoặc `$env:DB_FILE`):

   ```powershell
   npm run restore -- --file "$src\devorbit-<thời điểm>-<mã>.db" --out backups
   ```

   Restore đọc sổ gỡ `.db.withdrawn.jsonl` đi kèm bản backup, nên sản phẩm đã gỡ trước thời điểm backup vẫn ở trạng thái gỡ.
5. `npm start` → mở `/admin` → Tổng quan: không còn cảnh báo DB. Chạy `npm run backup` và `backup-copy` ngay để có bản trên máy mới.
6. Trang công khai trên GitHub Pages không bị ảnh hưởng (là bản tĩnh). Đăng lại chỉ khi cần: mục 6–7.

Đã diễn tập trong `npm run drill` (bước 11: xóa DB + `backups`, khôi phục từ bản ngoài máy, sản phẩm đã gỡ vẫn gỡ).

### 10.2 Gỡ khẩn cấp một sản phẩm đã đăng

1. Admin → Studio → chọn sản phẩm → ở revision đang công khai bấm **Rút** (hoặc `POST /api/admin/revisions/<id>/withdraw`). Trang do server phục vụ ẩn sản phẩm ngay; sổ gỡ `<DB>.withdrawn.jsonl` được ghi.
2. Trang GitHub Pages là bản tĩnh nên **vẫn còn** sản phẩm cho tới khi đăng lại:

   ```powershell
   npm run ops -- release --by "<Tên bạn>"     # backup → artifact mới (không còn sản phẩm) → duyệt → deploy → smoke → pages chạy thử
   npm run pages -- --push                       # CHỈ chủ dự án chạy, sau khi xem dist\pages\<id>
   ```

3. Kiểm: `node scripts/link-check.mjs --base https://<owner>.github.io/DevOrbit/` và mở `/p/<slug>/`. GitHub Pages có cache vài phút.
4. Rollback về artifact cũ chứa sản phẩm này bị **chặn** — đúng thiết kế. Nếu sản phẩm lộ dữ liệu nhạy cảm: nhánh `gh-pages` chỉ giữ một commit (ghi đè), nhưng bản cũ có thể còn trong cache/fork; xem xét đổi slug và báo GitHub nếu cần.

### 10.3 Xoay `GITHUB_TOKEN` (lộ token hoặc hết hạn)

1. GitHub → Settings → Developer settings → Personal access tokens → **thu hồi** token cũ trước (chặn kẻ lạ ngay).
2. Tạo token mới cùng phạm vi tối thiểu (fine-grained, chỉ các repo đã chọn, quyền đọc — mục 7b).
3. Sửa `GITHUB_TOKEN=` trong `.env` (không commit, không dán vào chat/issue). Dừng rồi chạy lại `npm start`.
4. Kiểm: `npm run ops -- sync` → mọi repo `success`; Admin → Cài đặt → GitHub "lần gọi API gần nhất thành công"; cảnh báo "Sync lỗi liên tiếp" biến mất sau lần sync tốt.
5. Nếu dùng webhook: đổi luôn `GITHUB_WEBHOOK_SECRET` ở `.env` **và** trong cấu hình webhook của repo GitHub, rồi bấm "Redeliver" một sự kiện để thử.
6. Log JSON (`stderr`) không chứa token: logger che khóa `token/secret/password/authorization/cookie` và chuỗi dạng `ghp_…`, `github_pat_…`, `Bearer …`. Nếu từng thấy token trong log cũ, xóa log đó.

### 10.4 `smoke` lỗi

1. Đọc lỗi: `npm run smoke` in danh sách `failed`. Admin → Tổng quan hiện cảnh báo "Artifact … trượt smoke test".
2. Staging đang chạy bản lỗi → quay về bản trước: `npm run rollback`, rồi `npm run smoke` phải đạt. Rollback bị chặn nếu bản trước chứa sản phẩm đã gỡ — khi đó build artifact mới thay vì rollback.
3. Nguyên nhân thường gặp: `PUBLIC_BASE_URL` sai đường dẫn con (thiếu `/` cuối), ảnh chưa sinh biến thể (`python scripts/media_variants.py --check`), link nội bộ hỏng sau đổi slug.
4. Sửa xong: `npm run ops -- release --by "<Tên>"`. **Không** `pages --push` khi smoke chưa đạt — lệnh pages cũng tự chạy smoke và từ chối.

### 10.5 Khôi phục backup sau khi đã gỡ sản phẩm

Tình huống: bạn gỡ sản phẩm X lúc 10:00, rồi phải khôi phục bản backup lúc 08:00 (X còn công khai trong bản đó).

1. Dừng server. Chạy `npm run restore -- --file backups\<bản 08:00>.db`.
2. Restore gộp hai nguồn: DB hiện tại (X đang gỡ) và sổ gỡ `<DB>.withdrawn.jsonl` (ghi lúc 10:00). X được giữ **gỡ** → có trong `keptWithdrawn`.
3. Bản an toàn `pre-restore` được tạo trước khi ghi đè. Muốn quay lại: `npm run restore -- --file backups\<bản pre-restore>.db`.
4. `lostPublished` liệt kê sản phẩm duyệt sau 08:00: duyệt lại trong Studio nếu cần.
5. Trang Pages không đổi cho tới khi đăng lại (10.2 bước 2). Artifact cũ chứa X không deploy/rollback lại được.
6. Rủi ro: nếu mất cả DB lẫn sổ gỡ hiện tại (mất ổ) và chỉ còn bản backup **cũ hơn** lần gỡ, X sẽ sống lại. Vì vậy luôn `backup` + `backup-copy` ngay sau khi gỡ sản phẩm.

Đã diễn tập trong `npm run drill` (bước 6 và 11).

### 10.6 Log có cấu trúc và cảnh báo

- Server và CLI ghi mỗi sự kiện một dòng JSON ra **stderr**: `{ts, level, event, ...}` với `event` ∈ `auth, sync, webhook, approve, deploy, withdraw, restore, integration_error`. Tắt: `LOG_JSON=0` (test tự tắt).
- Lưu log khi chạy nền: `npm start 2> .local\devorbit.log` (`.local` không được commit).
- Log không bao giờ chặn server: nếu stderr là pipe không ai đọc (đầy), dòng log bị **bỏ** thay vì làm server treo (lỗi đã gặp ở Pha 7). `APP_MODE=test` (qua `.env` hoặc config) luôn tắt log.
- Cảnh báo tự động (Admin Tổng quan + Cài đặt, `ops status`): sync lỗi ≥ 2 lần liên tiếp, repo chưa đồng bộ thành công > 72 giờ, link công khai hỏng, backup > 7 ngày hoặc chưa có, artifact staging chưa qua/trượt smoke, DB lỗi hoặc schema lệch.
- Uptime monitor ngoài dùng `GET /healthz`: chỉ trả `{ok, db, schemaOk, at}`, không đường dẫn, số liệu hay tên repo; 503 khi DB lỗi.

## 11. Nghiệm thu và kiểm trước khi đăng (Pha 7)

- Báo cáo nghiệm thu Q01–Q20 + bàn giao: `planning/QA-PHA7.md` (CSV: `templates/qa.csv`). Trạng thái: PASS / FAIL / BLOCKED / NOT RUN.
- Chạy lại toàn bộ (PowerShell, lần lượt vì test trình duyệt dùng chung cổng 4391):

  ```powershell
  npm test
  python scripts/media_variants.py --check
  npm run ci
  $env:PW_BROWSER = "firefox"; npm run test:browser
  $env:PW_BROWSER = "webkit"; npm run test:browser
  Remove-Item Env:PW_BROWSER
  npm run drill
  ```

- Chạy riêng một bước trình duyệt khi sửa lỗi: `$env:PW_ONLY = "run_pha7_matrix"; npm run test:browser` (bỏ biến để chạy đủ; CI luôn chạy đủ).
- Ma trận trình duyệt: 320/360/390/640/768/1024/1440 px × sáng/tối; 640 px với dpr 2 tương đương màn 1280 phóng 200%; giảm chuyển động và tắt JS ở mọi bề rộng; `/en/`; Admin 7 bề rộng; forced-colors (Chromium). Đây là **mô phỏng** — thiết bị thật làm theo checklist 5 phút ở `planning/QA-PHA7.md` §9 **trước** `npm run pages -- --push`.
