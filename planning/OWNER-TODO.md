# Việc của chủ dự án

Chỉ ghi những việc Claude **không tự làm được**: cần tài khoản, quyền, thiết bị thật hoặc quyết định của bạn. Mọi việc khác Claude tự làm.
Làm sau khi xong hết các pha. Làm xong mục nào thì đánh dấu `[x]` và ghi ngày.

Cập nhật: 2026-12-25 (hoàn tất Luồng A + P1.1 + P2.2; thêm mục 12 ghi gọn phần việc còn lại của chủ dự án)

## 0. Đăng các pha lên GitHub — **đã làm 2026-12-18** (bạn bảo Claude "commit, push và đẩy lên web")

- [ ] Làm checklist 5 phút trên iPhone + Android ở `planning/QA-PHA7.md` §9 (thay cho các mục thiết bị thật rải rác ở §5).
- [x] 2026-12-18: Claude đã push Pha 3 → Pha 7 lên `main` (`ca899f6..ba0f2c9`). Workflow `link-check` tự chạy mỗi thứ Hai (hoặc bấm tay ở tab Actions → link-check → Run workflow).
- [x] 2026-12-18: Claude đã đăng Pages (gh-pages `9642853`, duyệt dưới tên bạn theo chỉ thị). Kiểm live 18/18. Lần sau tự đăng: Trang mới tự chứa ảnh (không còn đọc từ `raw.githubusercontent.com`), dùng URL `/p/<slug>/` và có `?v=` cho CSS/JS. Hoặc tự chạy theo `docs/05-runbook.md` §6–7:
  ```powershell
  $env:PUBLIC_BASE_URL = "https://thanhlampro1012.github.io/DevOrbit/"
  npm run ops -- release --by "Phạm Thành Lâm"   # Pha 6: backup → artifact → duyệt → deploy → smoke → pages chạy thử
  npm run smoke -- --check-external
  npm run pages -- --push
  ```

## 1. GitHub token: thêm quyền (R10)

- [ ] Mở GitHub → Settings → Developer settings → Fine-grained tokens → token đang dùng trong `.env` (`GITHUB_TOKEN`).
- [ ] Thêm quyền **Dependabot alerts: Read-only** cho mọi repo đã chọn.
- [ ] Với 2 repo private **Desktop-Pet** và **HORIZON-Somewhere-Away**, thêm quyền **Contents**, **Pull requests**, **Checks** (đều Read-only).
- [ ] Chạy lại lệnh sau. Kết quả cần thấy: `missingPermissions` rỗng ở các repo.
  ```powershell
  npm run ops -- sync
  ```

Vì sao cần: hiện tab Quality báo "Chưa có dữ liệu (thiếu quyền Dependabot alerts)" ở mọi repo.

## 2. Dọn 2 repo demo — **đã làm 2026-12-18**

- [x] Claude đã ngắt kết nối `meal-happy` (r-meal) và `desktop-pet` (r-pet) theo chỉ thị "giải quyết hết" (có backup `pre-disconnect-demo` trước; dữ liệu cũ giữ nguyên; nối lại được ở Admin → Repo). `npm run ops -- sync` giờ exit 0 (10/10 repo thật).

Trước đây hai repo này làm `npm run ops -- sync` luôn báo lỗi (exit 1).

## 3. Đăng nhập Google một lần (R8)

- [ ] Chạy `npm start` rồi mở `http://localhost:4173/admin` và đăng nhập bằng Google.

Vì sao cần: Pha 1 đổi cách kiểm đăng nhập sang JWKS. Cách mới mới chỉ được test bằng khóa tự sinh, chưa thử với Google thật. Phiên cũ đã hết hiệu lực khi DB lên migration v7.

Lưu ý: DB thật đã ở schema v8 (kiểm bằng `npm run ops -- status` ngày 2026-12-18), nên `npm start` không phải migrate. Vẫn nên chạy `npm run backup` trước cho chắc.

## 4. Quyết định hạ tầng cho Admin/API (R2), không gấp

- [ ] Chọn: giữ Admin chỉ chạy trên máy, **hoặc** đưa lên server có HTTPS (Caddy, Nginx hoặc Cloudflare Tunnel, xem `docs/05-runbook.md` §7e).
- [ ] Chỉ khi đưa lên server: đặt `GITHUB_WEBHOOK_SECRET` rồi tạo webhook trên GitHub (runbook §7b2).

## 5. Thiết bị thật

- [ ] Quét mã QR trên trang sản phẩm bằng điện thoại thật (issue #2).
- [ ] Tùy chọn: mở site bằng Safari trên iPhone và thử trình đọc màn hình (VoiceOver hoặc NVDA).
- [ ] Pha 4 đã đăng (R12) — thử trên điện thoại thật:
  - bấm nút "Chép SHA-256" ở trang có bản tải, rồi dán ra chỗ khác xem có đúng mã không;
  - bấm một chip công nghệ ở cuối trang chủ, xem danh mục có lọc đúng không;
  - mở ảnh, vuốt qua vài ảnh, rồi bấm Back: trang phải quay về trang trước, không lùi qua từng ảnh.
- [ ] Pha 5 (R13): mở Admin trên máy (`npm start`, vào `http://localhost:4173/admin`) và thử bằng tay vài phút:
  - kéo một thẻ Kanban sang "Bị chặn", điền lý do; thử bấm Esc ở hộp thoại — thẻ phải giữ nguyên cột;
  - mở Studio, sửa phần Giới thiệu có 2 đoạn và tab Tiếng Anh, bấm Lưu, mở lại xem còn đúng không;
  - nếu dùng điện thoại hoặc trình đọc màn hình (NVDA): thử thanh tab và hộp thoại.

## 6. GoatCounter

- [ ] Đăng nhập `thanhlam.goatcounter.com` sau vài ngày để xem có số liệu không.

## 7. Tùy chọn: kiểm link định kỳ

- [ ] Nếu muốn máy tự kiểm link hằng ngày, tạo lịch trong Task Scheduler (Claude không tự sửa lịch hệ thống của bạn):
  ```powershell
  schtasks /Create /SC DAILY /ST 09:00 /TN "DevOrbit check-links" /TR "cmd /c cd /d D:\GITHUB\DevOrbit && npm run ops -- check-links >> .local\check-links.log 2>&1"
  ```

Ghi chú lịch: log ghi vào `.local\` (thư mục chứa DB, luôn có sẵn và bị git bỏ qua). Trước đây ghi vào `dist\` sẽ lỗi khi `dist\` chưa tồn tại.

## 8. Sao lưu ngoài máy (Pha 6)

Claude không biết bạn dùng OneDrive, Google Drive hay ổ rời, và không tự sửa lịch hệ thống của bạn.

- [ ] Chọn một thư mục **ngoài** ổ chứa repo, rồi chạy một lần để kiểm:
  ```powershell
  npm run backup -- --keep 20
  npm run ops -- backup-copy --dest "$env:OneDrive\DevOrbit-backup"
  ```
  Kết quả phải có `"ok": true` và `sha256` trùng với bản trong `backups\`.
  Bản sao không mã hóa (R14): dùng thư mục của riêng bạn và bật 2FA cho tài khoản OneDrive/Google; hoặc dùng ổ rời mã hóa BitLocker.
- [ ] Tùy chọn: tạo lịch hằng tuần trong Task Scheduler (sửa đường dẫn đích cho đúng máy bạn):
  ```powershell
  schtasks /Create /SC WEEKLY /D SUN /ST 21:00 /TN "DevOrbit backup" /TR "cmd /c cd /d D:\GITHUB\DevOrbit && npm run backup -- --keep 20 && npm run ops -- backup-copy --dest \"%OneDrive%\DevOrbit-backup\" >> .local\backup.log 2>&1"
  ```
- [ ] Tùy chọn: nếu đưa Admin/API lên mạng (R2), trỏ uptime monitor (vd. UptimeRobot miễn phí) vào `https://<admin>/healthz`. Endpoint này không lộ dữ liệu.

## 9. Game Roblox 09–14 (thêm lên DevOrbit ngày 2026-12-22)

Claude không có Roblox Studio và tài khoản Creator Hub, nên các bước dưới đây bạn phải tự làm. Repo của từng game đều đã public:
Game_09_Sneaky_Classroom_Chaos, Game_10_Haunted_Auction_House, Game_11_Airport_Customs_Chaos, Game_12_Gravity_Flip_Heist, Game_13_Micro_World_Toy_Room, Game_14_Tiny_Planet_Terraformer.

- [ ] Mỗi game: tạo GamePass và DevProduct trên Creator Hub, rồi điền `assetId` vào `src/shared/MonetizationConfig.luau`.
- [ ] Tạo Badge rồi điền `badgeId` trong `GameConfig.ACHIEVEMENTS`: Game 10, 11 và 12 mỗi game 6 badge, Game 13 có 7, Game 14 có 8. Game 09 không dùng badge.
- [ ] Kiểm tra `DEV_FREE_TEST_IN_STUDIO = false` trước khi LIVE (Game 09, 11, 13 và 14 đang để `true`; Game 10 và 12 đã là `false`), và bật **Studio Access to API Services** để thử DataStore.
- [ ] Riêng Game 14: vào **Game Settings → Max Players = 4** (mỗi người một hành tinh).
- [ ] Playtest trong Studio, cả PC lẫn giả lập điện thoại ≤ 392px. Với Game 14, chú ý cảm giác đi bộ vòng quanh hành tinh và camera. Thử xong thì Publish.
- [ ] Khi game đã LIVE, gửi Claude link trang game Roblox để thêm nút "Chơi trên Roblox" và ảnh chụp trong game thật. Ảnh hiện tại là ảnh dựng từ bản đồ `.rbxlx` và có ghi nhãn "MAP RENDER".

Ghi chú: lịch sử commit của repo 09, 10 và 12 có email Gmail cá nhân của bạn làm email tác giả. Email đó vốn đã lộ công khai trong các repo public khác (Game 01/06/07/08, Voice_Studio, PieWheel…), nên đổi các repo này sang public không làm lộ thêm gì mới. Repo 13 và 14 chỉ dùng email `noreply`.

## 10. Sản phẩm khác (rà soát ngày 2026-12-22)

- [x] **Dynamic Island:** ảnh app mới đã chụp và đưa lên trang ngày 28/12/2026 (v1.11.0).
- [x] **Dynamic Island:** `main` đi theo nhánh Trung tâm Thông báo và phát hành v1.11.0, không gộp v1.10.0.
- [x] **TRYME:** ngày 29/12/2026 chủ dự án chọn bỏ viên thuốc Dynamic Island khỏi bản mô phỏng. Mã đã sửa trên máy, chờ duyệt để đăng.
- [ ] **PieWheel:** quyết định có phát hành bản mới không. Có 6 commit sau v2.9.2 chưa có trong bản tải.
- [ ] **InkAlive và Tiệm Ăn Đêm Hẻm Nhỏ:** hai repo public chưa có tệp LICENSE. Hãy chọn giấy phép nếu muốn người khác dùng lại mã.
- [ ] Trong `D:\GITHUB\Celestia_Lab` và `D:\GITHUB\awesome-remote-job`, chạy `git pull` để lấy bản sửa. Thư mục thứ hai có 13 tệp bạn đang sửa dở, hãy commit hoặc stash trước.
- [ ] **SENSE:** tệp `packaging/build_windows.ps1` trên máy bạn mất UTF-8 BOM trong lần sửa chưa commit, làm hỏng 1 test. Lưu lại tệp với mã hóa "UTF-8 with BOM".

## 11. Sau đợt nâng cấp ngày 2026-12-23

- [ ] **our little universe:** trong `our-little-universe-main`, chạy `npx firebase login` rồi `npx firebase deploy --only firestore:rules --project our-little-universe-a6e88`. Chưa chạy thì mục riêng tư, thư hẹn ngày và lưu bút chưa lưu được.
- [ ] **StudyOS:** nếu dùng Cloud, chạy `database/010_timetable.sql` trong SQL Editor của Supabase.
- [ ] **Trên máy bạn:** các thư mục cũ trong `D:\GITHUB` chưa có bản mới. Commit hoặc stash phần đang sửa rồi `git pull`. Riêng Tiệm Ăn Đêm và our little universe, phần sửa dở của bạn đã nằm trong bản vừa đẩy.
- [ ] **Thử bằng máy thật:** điện thoại (các trang web), webcam (Motion Control, SENSE), micro và tai nghe (Voice Studio), tay cầm (Eclipse Ascension).
- [ ] **Phát hành:** cho Claude biết app nào cần ra bộ cài mới (PieWheel 3.0.0, SENSE 6.0.0, Voice Studio, Motion Control Studio, Eclipse Ascension).

## 12. Việc còn lại của chủ dự án sau đợt 25/12/2026 (để tự bổ sung khi rảnh)

Đã hoàn tất toàn bộ phần kỹ thuật/code (Luồng A: Newsfeed, Release Watch, Labs Phóng hành tinh, Devlog Flagship, nút GitHub Issues, OG Cards; P1.1: kết nối & sync đủ 27/27 repo, dọn backup còn 20 bản; P2.2: 3 clip WebM mới + Case Study song ngữ cho `eclipse-ascension` và `desktop-pet`). Những mục dưới đây cần tài khoản, Studio hoặc quyết định trực tiếp của bạn:

1. **Hoàn thiện nốt P1.1 (quyền token & sao lưu ngoài ổ đĩa):**
   - [ ] Bổ sung quyền **Dependabot alerts: Read-only** cho `GITHUB_TOKEN` (và quyền đọc `Contents`, `Pull requests`, `Checks` cho 2 repo private `Desktop-Pet`, `HORIZON-Somewhere-Away` ở mục 1) rồi chạy lại `npm run ops -- sync` để tab Quality có dữ liệu thật.
   - [ ] Chạy 1 lần `npm run ops -- backup-copy --dest "<thư mục OneDrive/Google Drive/ổ rời>"` để lưu 1 bản dự phòng ngoài máy (tùy chọn đặt lịch hằng tuần ở mục 8).
2. **P2.1 — Chuyển sản phẩm chủ lực sang "Chơi thật / Tải thật":**
   - [ ] Chọn **2–3 game Roblox mạnh nhất** (gợi ý: `tiny-planet-terraformer`, `gravity-flip-heist`, `haunted-auction-house`), điền ID GamePass/Badge, đặt `DEV_FREE_TEST_IN_STUDIO = false`, playtest trên Studio rồi **Publish LIVE** (mục 9); gửi link Roblox để gắn nút "Chơi trên Roblox" + FAQ song ngữ.
   - [ ] Đóng GitHub Releases (bộ cài mới + SHA-256) cho **2–3 app Windows chủ lực** đang lệch mã nguồn (`ECLIPSE: Ascension`, `Voice Studio`, `Motion Control Studio`, `PieWheel`, hoặc `SENSE` để có nút Tải).
3. **P4.1–4.3 — Đưa người dùng thật vào đo & ra mắt 4 đợt:**
   - [ ] Chạy kiểm thử 5 phút trên điện thoại thật (mục 5 & `planning/QA-PHA7.md` §9).
   - [ ] Mời 5 người thật chạy kịch bản pilot trong `planning/THEO-DOI-DEVORBIT.md` (nhập vào `dist/pilot/dot-01.json` và chạy `node scripts/pilot-report.mjs`).
   - [ ] Chia sẻ 4 đợt theo chủ đề (Web → Game → Desktop/AI → Engineering) kèm clip 15s, sau 14–30 ngày đọc số liệu trên `thanhlam.goatcounter.com` để chốt 1–2 sản phẩm đầu tư dài hạn.
4. **P3.2 — Mở CV / Hồ sơ tuyển dụng (tùy chọn, khi nào cần mới làm):**
   - [ ] Hiện `SHOW_CV = false` theo yêu cầu. Khi cần ứng tuyển/thực tập, gửi thông tin cần công khai (kèm link LinkedIn nếu có) để nâng cấp `apps/api/portfolio.js` lên 5 Flagship và bật `SHOW_CV = true`.
