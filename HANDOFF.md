# DevOrbit · HANDOFF (cập nhật 29/12/2026)

## Dynamic Island v1.11.1 và phòng thử TRYME không còn viên thuốc, ngày 29/12/2026 (đã đăng)

- Artifact đang chạy `site-2026-12-29T03-38-41-272Z-12f145`, `gh-pages` `7649dfc`, revision `rev-bn7thnvu`. Bản trước để quay lại: `site-2026-12-28T11-19-00-142Z-b68094`.
- App `v1.11.1` (`b146e25`): tin chat từ facebook.com hiện là Messenger.
- Chủ dự án quyết định bỏ viên thuốc vì sẽ có app nghe nhạc riêng. Repo TryMe (`cd74209`) đã gỡ viên thuốc, cửa sổ nhạc và nút đẩy chữ bôi đen, còn PieWheel và Desktop Pet, rồi đồng bộ sang `apps/public/tryme.{js,css}`. Trang Dynamic Island và bảng `/c/windows/` không còn nút dùng thử. Link cũ `?app=dynamic-island` về Trọn bộ.
- `npm run ci` đạt: unit 412/412, Playwright 1.069/1.069.

## Dynamic Island Windows lên v1.11.0 ngày 28/12/2026

- Chủ dự án yêu cầu push `Dynamic-Island-Windows` và cập nhật trang. Repo đã đẩy `main` (`811e3fd`, CI đạt) và phát hành `v1.11.0`. Bản này là Trung tâm Thông báo, tách từ 1.8.0 và không gộp bốn commit của nhánh v1.9–v1.10 (viên thuốc nhạc, ghim và xem trước kết quả Kensaku).
- Artifact đang chạy `site-2026-12-28T11-19-00-142Z-b68094` (thêm ảnh Lịch sử và sửa chú thích so với `site-2026-12-28T11-11-33-010Z-4e68b9`), smoke kèm link ngoài 1.587 mục đạt, unit 412/412. Bản trước để quay lại: `site-2026-12-28T06-15-12-408Z-8e7e91`.
- Trang cũ mô tả Trung tâm Thông báo nhưng ảnh và tệp tải lại là viên thuốc v1.10.0. Đã thay bìa, 3 ảnh chụp từ app thật với tin mẫu, tệp tải, nhật ký phiên bản, FAQ trả lời nhanh và bản tiếng Anh.

## Hoàn tất lộ trình 5 chặng theo Đánh giá lần 2 ngày 26/12/2026 (đã kiểm staging cục bộ, chờ xác nhận push/Pages)

- **Chặng 1 (Công cụ đo & kiểm thử tin cậy):**
  - Sửa `scripts/release-watch.mjs` và `apps/ops/changelog.js` (+ `compareVersion` trong `packages/domain/rules.js`): đọc đủ `12/12` hàng tải VI và `12/12` hàng tải EN từ `data-ver`/`data-os`/`data-arch`/`data-ch`/`data-url` trên `<tr>`, bắt đúng lệch phiên bản khi đổi bảng tải PieWheel `2.9.2 → 2.9.1`, tách tệp cũ hơn khỏi tệp mới hơn tag, giữ mẫu số sitemap `27` và không kết luận khớp khi HTTP `403`/`404`/`503` hoặc `0` release stable.
  - Tách riêng bài `daily-only` (`recent = []`) khỏi bài phóng hành tinh `#orbit-lab` (`recent = ['celestia-lab']`, mở lại đúng `/labs/#orbit-lab` & `/en/labs/#orbit-lab`, xóa sạch) trong `tests/browser/portfolio_check.py` và bổ sung regression tương đương (`run_orbit_daily_regression`) vào `tests/browser/site_check.py`.
  - Đồng bộ `scripts/pilot-report.mjs`, `templates/devorbit-pilot.json` (27 slug từ manifest + đủ 6 hoạt động gồm `orbit-lab`, cảnh báo slug gõ sai, giữ tương thích báo cáo cũ) và `planning/THEO-DOI-DEVORBIT.md`.
- **Chặng 2 (Độ chính xác trang công khai & staging):**
  - Bổ sung trường tùy chọn `previewVersion` / `previewNote` (VI & EN) trong `packages/domain/rules.js`, `apps/api/public-site.js`, `apps/public/product.css`, `apps/admin/js/studio.js`: hiển thị khung cảnh báo `.dl-ver-note` ngay cạnh nút tải Hero (`< 40 px`) và đầu mục `#tai` cho 4 sản phẩm lệch bản tải (`desktop-pet`, `eclipse-ascension`, `voice-studio`, `motion-control-studio`), chạy tốt cả khi tắt JS, đạt tương phản WCAG AA/AAA ở cả Sáng/Tối và **tự ẩn khi phiên bản tải đã khớp** (đã xác minh PieWheel ẩn hoàn toàn).
  - Đồng bộ `draw-weld-cart-survival` lên nhất quán **Update 3.1 Global Edition** (Giới hạn, Giới thiệu, Case Study VI/EN). Duyệt cả 5 bản nháp qua API có kiểm link HTTP thật (`0` link hỏng).
  - Dựng bản staging mới `site-2026-12-26T05-14-21-698Z-ab4213` (`761` tệp, `pushed: false`), cập nhật `README.md`, `planning/STATUS.md`, `HANDOFF.md`.
- **Chặng 3 (Khôi phục độc lập & thí điểm 3 dự án Admin Hub):**
  - Sao lưu bản `pre-ch2-ch3` (`devorbit-2026-12-26T04-48-30-544Z-4dc1fe.db`) sang ổ độc lập `E:\Antigravity\DevOrbit_Backups\2026-12-26\` và diễn tập khôi phục độc lập thành công (`integrity_check = ok`, `0` lỗi khóa ngoại, khớp `27/27` revision/hash với manifest, sổ gỡ khớp từng byte).
  - Nâng cấp Admin Hub (`apps/api/server.js`, `packages/domain/rules.js`, `packages/domain/health.js`, `apps/admin/js/{overview,quality,repos,studio}.js`): tách repo đã ngắt khỏi `repoCount` & `Quality`, đánh giá CI theo từng repo trên HEAD riêng (`repoHeads`), thêm API `PATCH /api/admin/drafts/:id/project` (có `If-Match`, kiểm chủ sở hữu, audit, giữ nguyên URL/revision public), tách `releaseGate` thành `blockers` vs `unverified`, hiển thị độ phủ dữ liệu Hub trên Overview và `ops status`.
  - Kích hoạt 3 dự án thật (`StudyOS`, `PieWheel`, `Desktop Pet · Live`) tách biệt hoàn toàn với 3 dự án mẫu và đồng bộ lại 4 repo liên kết lên SHA mới nhất ngày 26/12 (chi tiết tại `planning/HUB-3-PROJECT-MAPPING.md`).
- **Chặng 4–5 (Tiền kiểm thiết bị & bộ nghiệm thu D0/D7/D30):**
  - Giải mã kiểm chứng `54/54` mã QR SVG (`0` lỗi), xác nhận CI macOS + Windows của `PieWheel-Windows` (run `51880122346`) đều xanh, khởi tạo `dist/pilot/dot-01.json` sạch (`null`), và lập bộ checklist hoàn chỉnh cho điện thoại thật, pilot 5 người D0, đóng gói lại & kiểm máy sạch `Desktop Pet v1.1.0-rc.1` và ma trận quyết định D7/D30 tại `planning/KE-HOACH-CH4-CH5-NGHIEM-THU.md`.

## Hoàn tất P1.1 + P2.2: Đồng bộ đủ 27/27 repo, 3 clip WebM mới & 2 Case Study Flagship ngày 25/12/2026 (đã đăng)

- **Đã đăng** [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/): `site-2026-12-25T08-18-42-550Z-d76c3c` (`761` tệp, duyệt dưới tên `Phạm Thành Lâm`), nhánh `gh-pages` `51282d6`, giữ nguyên `SHOW_CV = false` và không sửa 9 sản phẩm đã rollback.
- **P1.1 (Vận hành Hub):** sao lưu an toàn `devorbit-2026-12-25T08-12-41-095Z-36dd96.db` (`pre-p11-p22`), kết nối nốt 4 repo công khai (`Celestia_Lab`, `InkAlive`, `Tiem_An_Dem_Hem_Nho`, `SENSE`), chạy `npm run ops -- sync` đồng bộ toàn bộ `27/27` repo (`failing: []`, `stale: []`), dọn backup `48 → 20` (`prune --keep 20`), `ops status` báo `0` cảnh báo.
- **P2.2 (Clip WebM & Case Study Flagship):** dựng thêm 3 clip WebM 960×540 nhẹ (`celestia-lab.webm` 212 KB, `inkalive.webm` 228 KB, `tiem-an-dem-hem-nho.webm` 478 KB) bằng `scripts/record-discovery.py` + `imageio_ffmpeg` và gắn vào `clipSlugs` (nâng tổng sản phẩm có video/clip lên `12/27`); bổ sung & duyệt Case Study song ngữ VI/EN cho `eclipse-ascension` (`rev-3c2qgzjf`) và `desktop-pet` (`rev-afm33rqx`) qua API chuẩn (nâng Case Study lên `22/27`, đủ 100% nhóm Flagship).
- **Kiểm thử:** `npm.cmd run ci` đạt (`93` tệp lint, quét bí mật sạch, `variants OK`, `401/401` unit test, `1.060/1.060` Playwright), `smoke --check-external` đạt `1.542/1.542` (`0` link hỏng), `portfolio_check.py` trên gói Pages đạt toàn bộ (xác nhận cả `celestia-lab.webm` và `#bai-toan` của 2 Flagship).
- **Phần việc còn lại dành riêng cho chủ dự án:** đã ghi gọn tại `planning/OWNER-TODO.md` §12.

## Luồng A đột phá: Release Watch, Labs Phóng hành tinh, Devlog Flagship, GitHub Issues & OG Cards ngày 25/12/2026 (đã đăng)

- **Đã đăng** [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/): `site-2026-12-25T06-22-08-220Z-25a03b` (`758` tệp, duyệt dưới tên `Phạm Thành Lâm` theo yêu cầu chủ dự án), nhánh `gh-pages` `a763da4`, giữ nguyên `.local/devorbit.db` và `SHOW_CV = false` (bản sao lưu `devorbit-2026-12-25T06-22-07-268Z-699965.db`).
- **Pha 1.2 + 1.3 (Tự động hóa Hub):** thêm `scripts/release-watch.mjs` + `.github/workflows/release-watch.yml` (chỉ đọc, quét hằng tuần 24 repo public và xuất báo cáo `release-watch-report` + `$GITHUB_STEP_SUMMARY`); nâng cấp `apps/ops/changelog.js` chuẩn hóa ngày giờ Việt Nam UTC+7 (`vnIsoDate`), trích `newsfeedHighlights` và cảnh báo lệch bản tải (`downloadLag`).
- **Pha 2.3 (Labs & Devlog):** thêm mini-demo tương tác **Phóng hành tinh (Celestia)** dùng Velocity Verlet (`#orbit-lab`, hỗ trợ đảo chiều thời gian, `reduced-motion`, tự dừng khi ẩn tab) vào `/labs/`; cập nhật `build-notes` mốc `25/12/2026` và thêm 2 bài hậu trường kỹ thuật kèm `Behind the Code` cho `celestia-lab` & `eclipse-ascension` trên `/devlog/`.
- **Pha 3.1 + 3.3 (Phản hồi & OG Cards):** thêm nút *Báo lỗi / Góp ý (GitHub)* 1 chạm (`.issue-link`, chỉ hiện cho 24 repo GitHub công khai, ẩn tuyệt đối ở 3 dự án riêng tư và bản preview); chuẩn hóa thẻ OG/Twitter Cards (`og:site_name`, `og:locale:alternate`, `og:image:width`/`height` theo đúng kích thước thật `1200×630` / `1600×900`, fallback ảnh chia sẻ).
- **Kiểm thử:** `npm.cmd run ci` đạt (`93` tệp lint, quét bí mật sạch, `variants OK`, `401/401` unit test, `1.060/1.060` Playwright), `smoke --check-external` đạt `1.536/1.536` (`0` link hỏng), `portfolio_check.py` trên gói Pages đạt toàn bộ và kiểm `#orbit-lab` Dark/Light × `320px`/`1280px` không tràn khung (`minH >= 44px`).

## Newsfeed Nhật ký, rà soát sâu toàn dự án, tinh chỉnh UI & đủ 27/27 bản thử ngày 25/12/2026 (đã đăng)

- **Đã đăng** [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/): `site-2026-12-25T05-47-06-745Z-1f4166` (`758` tệp, duyệt dưới tên `Phạm Thành Lâm` theo yêu cầu chủ dự án), nhánh `gh-pages` `f8bcce5`, giữ nguyên `.local/devorbit.db` (không sửa 9 sản phẩm đã trả về bản cũ; bản sao lưu `devorbit-2026-12-25T05-47-02-238Z-e1f437.db`).
- **Newsfeed trang Nhật ký (`/changelog/` & `/en/changelog/`):** bổ sung khu "Hôm nay / Tuần này / Gần đây có gì mới?" hiển thị 1–3 sản phẩm mới cập nhật kèm tính năng mới, lọc mốc giờ UTC+7, chuyển trang mượt, chạy tốt cả khi tắt JS.
- **Rà soát sâu & sửa lỗi toàn bộ repo:** bảo mật & domain (`Map` chặn prototype pollution trong analytics/promo, mở rộng `scanSecrets`, `findCycle`/`isoDate`/link-checker streaming), API/Sync/Release Gate (gộp toàn bộ check-run `latestSha`, dọn `link_state`, CSP video host, `LIVE_RUNNERS`), Ops CLI/scripts (chặn cờ thiếu giá trị, `inside()`, `switchLive()`, `rollback()`, `publishPages()`), Admin Workbench (tách khoảng ngày Insights/Activity, chống CSV formula injection, `If-Match`, `logout()` sạch).
- **Tinh chỉnh giao diện & đủ 27/27 bản thử `#sample`/Labs:** sửa tràn mép phải chú thích quỹ đạo Hero trên `1280px`, tăng độ tương phản navbar Dark Mode, gom nút lẻ `Chọn giúp mình` và dải 5 nút Nhật ký về 1 hàng, đưa nhãn thẻ 3 cột lên góc ảnh bìa để thanh nút giữ 1 hàng, thu gọn mặc định 10 thẻ Bento trang chủ kèm nút xem đủ 25 thẻ, và bổ sung 10 khung bấm thử `#sample` song ngữ VI/EN cho 10 sản phẩm mới (`celestia-lab`, `inkalive`, `tiem-an-dem-hem-nho`, `sense`, 6 game Roblox 09–14).
- **Kiểm thử:** `npm.cmd run ci` đạt (`91` tệp lint, quét bí mật sạch `749` tệp, `variants OK`, `395/395` unit test, `1.060/1.060` Playwright), `smoke --check-external` đạt `1.536/1.536` (`0` link hỏng), `portfolio_check.py` trên gói Pages đạt toàn bộ và xác nhận đủ `20/20` trang VI/EN cho 10 `#sample` mới.

## Trả 9 sản phẩm về bản cũ ngày 23/12/2026 (đã đăng)

- Chủ dự án muốn 9 sản phẩm trở lại như trước đợt nâng cấp: PieWheel (`5038e50`), Make Tour Plan, Night Bus Express 1.2 (`3e74491`), Money Management 1.7.1 (`1435fd8`), Happy Meal, SENSE 5.1.0 (`064640a`), Linh & Lâm, StudyOS, our little universe (`47fb230`). **Không làm lại giao diện của 9 sản phẩm này nếu chưa được yêu cầu.**
- Trả về bằng commit mới, lịch sử giữ nguyên. Tám repo giống hệt commit trước nâng cấp, còn giữ vài sửa nhỏ ngày 22/12 (ảnh xem trước khi chia sẻ, tràn ngang trên điện thoại). our little universe giống thư mục trên máy chủ dự án (18/12), gồm bản 3.2.0 và phần họ làm tiếp.
- Trang DevOrbit của 9 sản phẩm đã về ảnh và chữ cũ: `site-2026-12-23T10-53-14-266Z-47f8f5`, gh-pages `58d5f39`, 757/757 tệp khớp, 0 link hỏng.
- 8 sản phẩm còn giữ bản nâng cấp: InkAlive, Celestia Lab, Tiệm Ăn Đêm Hẻm Nhỏ, Remote & Intern Finder, Voice Studio, Motion Control Studio, Desktop Pet, Eclipse Ascension.

## 17 sản phẩm đã nâng cấp lên trang ngày 23/12/2026 (đã đăng)

- **Đã đăng** `site-2026-12-23T10-29-37-589Z-f6b6b8`, gh-pages `7b5d7f8`. Chủ dự án yêu cầu "đăng 17 sản phẩm đã làm xong lên mọi trang", nên Claude duyệt thay 17 bản nháp. Bìa, ảnh, chữ Việt và Anh, nhật ký phiên bản đều mới.
- Sau khi đăng: 787/787 tệp khớp bản dựng, 70 trang và 47 link ngoài không có link hỏng.
- Night Bus Express 2.0 đã push (`a3b7202`). Mới chạy thử trong Studio giả lập, chưa có người chơi trong Roblox thật. ID huy hiệu và vật phẩm đang là 0.
- our-little-universe: sửa thẻ chương che nút trên laptop 1280×720 (`84c0b1e`), Firebase đã lên bản mới.
- 4 video giới thiệu trong `apps/public/clips` ghép lại từ ảnh mới bằng `scripts/record-discovery.py`. Ba video Labs (PieWheel, Happy Meal, StudyOS) giữ nguyên.
- **Bản tải còn cũ hơn mã nguồn:** PieWheel 2.9.2, Voice Studio 0.9.8-rc.3, Motion Control Studio 1.1.0-rc.1, Eclipse Ascension 0.2.0-preview, Desktop Pet 1.0.0-rc.1. Từng trang có ghi rõ. Chờ chủ dự án quyết định ra bản mới.
- Còn lại, đợi chủ dự án nhắn: 9 game Roblox 06 đến 14, rồi HORIZON.

## Nâng cấp từng sản phẩm, đẩy lên GitHub ngày 23/12/2026

- Chủ dự án trả lời "ok đẩy hết". Đã commit và push `main`: InkAlive, Meal-Happy, Make-Tour-Plan, Studying-Journey-OS, LinhLamEnglish, money-management 1.8.0, remote-intern-finder, Celestia_Lab 6.0.0, Tiem_An_Dem_Hem_Nho, our-little-universe 4.0, Voice_Studio 0.10.0-rc.1, Motion_Control_Studio 1.2.0-rc.1, PieWheel 3.0.0, SENSE 6.0.0, EclipseAscension 0.3.0 và một repo riêng tư.
- Chưa tạo bản phát hành (tag, bộ cài) nào. Link tải trên DevOrbit vẫn là bản cũ.

## Bốn trang sản phẩm mới ngày 22/12/2026 (đã đăng)

- **Đã đăng** `site-2026-12-22T08-39-32-797Z-c9ac2b`, gh-pages `2d40ccc` (737 tệp, 27 sản phẩm). Gồm `celestia-lab`, `inkalive`, `tiem-an-dem-hem-nho`, `sense`. Ảnh chụp từ app thật; ảnh SENSE chụp ở chế độ giả lập `--demo --dry-run` và trang có ghi rõ. SENSE chưa có bộ cài nên trang chỉ có nút Mã nguồn.
- **Dynamic Island chưa có bản nháp:** ảnh trong repo là giao diện cũ của tác giả gốc. Cần chủ trang gửi 2–3 ảnh app hiện tại. App theo GPL-3.0 và dựa trên AndrewQng/DynamicRust, khi soạn trang phải ghi nguồn. Nhánh `main` đang sau tag v1.10.0 bốn commit.
- **PieWheel:** có 6 commit sau v2.9.2 chưa phát hành. Chờ chủ trang quyết định có ra bản mới không.

## Rà soát 17 sản phẩm còn lại ngày 22/12/2026 (đã đăng)

- **Đã đăng** GitHub Pages: `site-2026-12-22T08-09-06-303Z-c78609`, gh-pages `ae64c8a`. Chủ trang trả lời "duyệt hết" nên Claude duyệt thay 6 bản nháp. Sau khi đăng: smoke 1281 mục đạt, 653/653 tệp khớp checksum, 62 trang và 40 link ngoài không có link hỏng. Bản trước để quay lại: `site-2026-12-22T06-55-57-722Z-a6ab1e`.
- **Đối chiếu:** mã nguồn 17 sản phẩm không có commit mới hơn nội dung trang. 12 tệp tải khớp dung lượng, SHA-256 và ngày với GitHub Releases.
- **6 trang đã sửa:** `piewheel` (2.9.2 phát hành 13/12; cải tiến 14/12 chưa có trong bản tải), `ragdoll-delivery-chaos` (14 module, không phải 13), `draw-weld-cart-survival`, `night-bus-express`, `night-shift-anomaly` (ngày 19/12 theo giờ Việt Nam), `remote-intern-finder` (cập nhật hai lần mỗi ngày).
- **7 repo sản phẩm đã sửa và push, CI đạt:** Celestia_Lab `441e89e` (thanh trên cùng đẩy nút ra ngoài màn hình ở 601–900px), Make-Tour-Plan `e7bcad8` (tràn ngang ở 320–390px), remote-intern-finder `6c8cb5a` (logo hỏng không ẩn vì CSP), Meal-Happy `890f9d6` (5 tệp test hỏng trên Windows), LinhLamEnglish `967d9ce`, money-management `f8ff8f7`, Studying-Journey-OS `e99f4d9` (ảnh xem trước khi chia sẻ link). Thư mục `Celestia_Lab` và `awesome-remote-job` trên máy chủ trang đang sau GitHub 1 commit.
- **Test đã chạy:** Money Management 146, Meal-Happy 27, Celestia 47 unit + 9 e2e, ECLIPSE 846, StudyOS 602, InkAlive 58, SENSE 116 (bản clone sạch), bộ test Make Tour Plan, e2e Remote & Intern Finder, bộ kiểm tra của 4 game Roblox 01/06/07/08: đều đạt. PieWheel, Voice Studio, Motion Control và Desktop Pet không chạy lại, dựa vào CI xanh ở commit mới nhất. Linh & Lâm không có bộ test, chỉ mở thử trên trình duyệt.
- **Test nền sao:** `run_sky_scroll` cuộn tiếp tới khi đủ khung hình (tối đa 8 giây) để hết báo lỗi giả trên CI chậm.

## Bìa có nhân vật và giảm khựng trang chủ trên điện thoại ngày 22/12/2026 (đã đăng)

- **Đã đăng** GitHub Pages: `site-2026-12-22T06-55-57-722Z-a6ab1e` (654 tệp), gh-pages `13e7b3b`. Chủ trang đồng ý ("ok làm luôn bạn") nên Claude duyệt thay 5 bản nháp (`sneaky-classroom-chaos`, `gravity-flip-heist`, `micro-world-toy-room`, `tiny-planet-terraformer`, `haunted-auction-house`). Sau khi đăng: smoke 1281 mục đạt, 653/653 tệp khớp checksum, link hỏng 0. Bản trước đó là `site-2026-12-22T06-05-24-310Z-ecff16`.
- **CI chập chờn:** test "Nền sao [light] chuyển động…" trên WebKit lỗi lần đầu ở commit `678b71b`, chạy lại thì đạt. Test này từng lỗi ngày 20/12/2026 (run 50621003279). WebKit trên máy đạt 3/3. Test đếm khung hình trong 1 giây nên dễ trượt khi máy CI chậm.
- **Bìa game 09, 12, 13, 14:** cảnh 3D tự dựng bằng three.js trên bản đồ thật, có thêm nhân vật và đạo cụ, nhãn "3D ILLUSTRATION". Công cụ chỉ ở scratchpad. Mục Giới hạn của 4 game đã ghi rõ bìa là tranh minh hoạ.
- **Sửa nội dung sai:** game 10 và 12 từng ghi cửa hàng Robux "đang ở chế độ thử miễn phí", trong khi mã đặt `DEV_FREE_TEST_IN_STUDIO = false`.
- **Hiệu năng:** dưới 640px, `.far` (gắn trong `theme.js`, CSS ở cuối `public.css`) dùng `content-visibility:auto` để hoãn dựng thẻ và mục còn xa. Lớp này được gỡ ở lần bấm hoặc gõ phím đầu tiên, và không gắn khi mở link `#mục`, tải lại hoặc Back. Lý do: nếu giữ, link `#nhat-ky` và `#ve-minh` cuộn lệch 100–480px. Test `run_far_anchor` giữ hành vi này.

## Sáu game Roblox 09–14 và cập nhật app ngày 22/12/2026

- **Đã đăng** [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/) với 23 sản phẩm: `site-2026-12-22T06-05-24-310Z-ecff16` (654 tệp), gh-pages `eb110c7`. 6 game mới: `sneaky-classroom-chaos`, `haunted-auction-house`, `airport-customs-chaos`, `gravity-flip-heist`, `micro-world-toy-room`, `tiny-planet-terraformer`. Hai game cũ được cập nhật theo bản mới nhất trên GitHub: `draw-weld-cart-survival` (3.1 Global EN/VI), `ragdoll-delivery-chaos` (1.3 EN/VI). Các app còn lại đã khớp bản mới nhất trên GitHub.
- Repo 09–12 đã chuyển sang public. Repo 13–14 là repo public mới. Trước đó đã quét bí mật cả cây thư mục lẫn toàn bộ lịch sử git (`git log --all -p`): 0 phát hiện. Game 13/14 đã chạy đủ master prompt Pha 0–5 và 5 vòng kiểm thử. Xem `AUDIT_5_VONG.md` trong từng repo.
- Ảnh bìa và 3 ảnh mỗi game được dựng từ bản đồ `.rbxlx` (three.js + Edge headless, công cụ chỉ nằm trong scratchpad, không thêm dependency), có nhãn "MAP RENDER". Riêng game 10 và 11, ảnh bìa lấy từ thumbnail có sẵn trong repo. Ảnh Game 14 có thêm các công trình Solaria được dựng lúc chạy, cùng hành tinh mẫu 100% và 53%. Tất cả dựng từ chính model trong mã game.
- Hiệu năng: bỏ forced layout lúc khởi tạo trong `apps/public/public.js`. Trước đây việc đọc `scrollY`/`scrollHeight` ngay khi script chạy ép trình duyệt layout sớm. Nay việc đọc dời ra sau khung hình đầu. Số đo ở `planning/STATUS.md` (dòng "Hiệu năng tải trang").
- Kiểm thử: `npm test` 390/390, `npm run ci` ĐẠT. Đã chạy `python -X utf8 tests/browser/portfolio_check.py <artifact>/site` trên artifact dựng từ **bản sao** DB, trong đó đã duyệt thử cả 8 bản nháp. Bản đăng khớp bản đã thử, chỉ khác `manifest.json` và `.nojekyll`.
- Duyệt: chủ trang trả lời "cập nhật toàn bộ" khi được hỏi, nên Claude duyệt thay 8 bản (artifact ghi "Phạm Thành Lâm (ủy quyền cho Claude)"; trong DB, `approved_by` là `owner-local`). Sau khi đăng: smoke 1281 mục đạt, link hỏng 0, 653/653 tệp khớp checksum. Việc chủ trang phải tự làm cho các game (ID GamePass/Badge, Max Players, playtest Studio) ghi ở `planning/OWNER-TODO.md` §9.

## Năm vòng kiểm tra và bản phát hành ngày 21/12/2026

- Bắt đầu từ `3871a41` với 17 dự án, gồm ECLIPSE Wave 16. Giữ nguyên thứ tự ghim, CV ẩn và nội dung các ảnh. Thay đổi gồm dùng chung ảnh bìa trùng với ảnh đầu bộ sưu tập, xem ảnh 1:1, chọn bản tải, tìm nhanh, hoàn tác bỏ lưu, xóa tiến độ và chuyển tuần trong Labs.
- Chủ trang yêu cầu commit, push và đăng [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/). Bản phát hành `site-2026-12-20T18-15-16-177Z-3d3a8e` đã khớp checksum 515 tệp. So với bản kiểm thử chỉ có thời điểm tạo manifest thay đổi.
- [Kết quả kiểm tra](dist/deep65/QA.md) và [preview](http://127.0.0.1:4586/DevOrbit/) chỉ có trên máy này. Khởi động lại bằng `node dist/deep65/preview.mjs`. Preview cũ ở cổng 4574 dùng dữ liệu trước Wave 16.
- Chạy `npm.cmd run ci` và `python -X utf8 tests/browser/portfolio_check.py dist/deep65/builds/site-2026-12-20T17-30-03-760Z-1b5a5b/site`. Dùng lần lượt từng trình duyệt trên Windows. Ngoài kiểm thử tự động, vẫn cần kiểm tra cử chỉ trên điện thoại thật.

## Cập nhật ECLIPSE: Ascension `v0.2.0-preview` (Wave 16) ngày 20/12/2026 (*tự kiểm bởi Gemini*)

- Chủ trang đã yêu cầu cập nhật bản mới nhất của **ECLIPSE: Ascension** lên DevOrbit.
- Đã phát hành pre-release `EclipseAscension@v0.2.0-preview` (`257,389,204 B`, SHA-256 `e0d5d9a6ea60c5f156e31191c9007a3afd74f082825cf9dad084d7b10b7583f5`), cập nhật ảnh bìa (`1600×900`), 5 ảnh màn hình Wave 16 (`1280×720`) + toàn bộ biến thể WebP (`variants OK`), cập nhật & duyệt bản nháp song ngữ VI/EN (`rev-b159ad3j`), kiểm tra `npm test` (`389/389`), `check-links` (`34/34`), `smoke --check-external` (`1,055/1,055`) và đăng artifact `site-2026-12-20T15-28-50-147Z-7926ce` (`516` tệp) lên [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/).

## Phase 63 · tối ưu ảnh, quỹ đạo và nền sao ngày 20/12/2026

- Chủ trang đã yêu cầu commit, push và đăng [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/) với artifact `site-2026-12-20T14-25-09-175Z-135203`. Đã kiểm tra checksum 515 tệp, đủ 17 dự án, CV vẫn ẩn. So với [bản đã thử local](dist/phase63/QA.md), chỉ thời điểm tạo manifest thay đổi.
- Mở [preview](http://127.0.0.1:4574/DevOrbit/) bằng `node ./dist/phase63/preview.mjs`. Đã chạy `npm.cmd run ci` và `python -X utf8 tests/browser/portfolio_check.py ./dist/phase63/builds/site-2026-12-20T13-17-14-941Z-01122b/site` trên máy. Xem kết quả WebKit trên Linux tại [GitHub Actions](https://github.com/thanhlampro1012/DevOrbit/actions). Các đường dẫn trong dist chỉ có ở máy tạo bản dựng.

## Phase 45–62 · bản phát hành ngày 20/12/2026

- Chủ trang đã yêu cầu commit, push và đăng [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/) với CV ẩn. Bản phát hành `site-2026-12-20T11-45-34-743Z-b66826` gồm 17 dự án. Chủ trang tự thử điện thoại, nhóm người mới để sau. [QA và số đo](dist/phase62/QA.md) · [Thử trên điện thoại](dist/phase62/THU-DIEN-THOAI.md) · [Kịch bản nhóm](planning/THEO-DOI-DEVORBIT.md).
- Bản preview cũ cùng dùng cổng 4574, chạy bằng `node ./dist/phase62/preview.mjs`. Cổng 4574 chỉ nghe loopback. Chỉ khi chủ trang muốn thử qua Wi-Fi riêng mới chạy `node ./dist/phase62/preview.mjs --phone` trên máy tính. Preview kiểm checksum, chỉ phục vụ nội dung website, tắt thống kê. Các tệp dist chỉ có trên máy này.
- Artifact dùng cho preview local ở `dist/phase62/builds/site-2026-12-20T11-35-55-462Z-f01832`. Chạy `npm.cmd run ci` và `python -X utf8 tests/browser/portfolio_check.py ./dist/phase62/builds/site-2026-12-20T11-35-55-462Z-f01832/site`. Thay `PW_BROWSER` bằng `firefox` hoặc `webkit` để chạy ở engine khác. Các lần chạy tự động không phải dữ liệu khách thật.
- CV đang ẩn theo yêu cầu của chủ trang. Giữ `SHOW_CV = false` trong `apps/api/public-site.js` đến khi được duyệt. Các PDF nháp ở ngoài thư mục website. Case study phân tích ba demo Labs. Dự án tuần nằm riêng, vị trí ghim Our Little Universe và PieWheel giữ nguyên. Lịch nội dung dùng giờ Việt Nam. Mốc thống kê dùng UTC. Đề xuất ở Nhật ký chỉ được gửi khi khách gửi email hoặc tự chia sẻ.
- Nền ở hai theme tiếp tục vẽ khi cuộn, giảm nhịp khi không tương tác và dừng khi tab ẩn. Máy yếu giữ nền tĩnh. Kiểm tra `run_sky_scroll` trong `tests/browser/site_check.py`. Còn có độ trễ khi GPU dựng hình lần đầu trên Edge. Khi rà soát tiếp, thử ngay lần mở đầu trên điện thoại thật.
- Để so sánh, bản cũ trước Phase 45 nằm trong `dist/sky-motion/builds/site-2026-12-20T08-36-26-516Z-4356c5`. Nếu cần chạy song song, dùng cổng khác.

## Phase 39–44 · bản thử local ngày 20/12/2026

- [Kết quả kiểm tra trước khi chỉnh nền sao](dist/phase44/QA.md) và [báo cáo gốc](dist/audit-008fdcc/REVIEW.html).
- Dùng `npm.cmd run ci` cho bộ test chuẩn và `python -X utf8 tests/browser/portfolio_check.py ./dist/phase44/builds/site-2026-12-20T07-25-19-935Z-3af45d/site` cho bộ 17 dự án. Bộ sau đọc artifact tại máy, chặn mạng ngoài. Tệp trong dist chỉ có ở máy tạo bản dựng.
- Xem lại dùng tùy chọn lịch sử cho tiến độ StudyOS. Nếu đổi thứ tự chủ đề hoặc từ trong bộ thẻ, tăng phiên bản dữ liệu ở labs.js và discovery.js. Kỷ lục tín hiệu có tùy chọn lưu riêng. Clip PieWheel quay thao tác trong Labs bằng scripts/record-discovery.py.
- Chưa phát hành bản này. Khi chuẩn bị đăng, kiểm tra lại mã artifact, checksum và thư mục staging.

## Bản Pages ngày 20/12/2026 · 17 dự án

- [Kế hoạch đã rà](planning/DANH-GIA-DEVORBIT-2026-12-20.md) và [cách theo dõi sau khi phát hành](planning/THEO-DOI-DEVORBIT.md). Mốc D0 bắt đầu khi có người dùng thử thật.
- [GitHub Pages](https://thanhlampro1012.github.io/DevOrbit/) đã phát hành từ main `008fdcc`, nhánh gh-pages `001f1f0`, artifact `site-2026-12-20T06-00-09-831Z-e324f4`. [Bằng chứng phát hành](dist/phase38/PAGES.md) ghi nhận 385 test, 1.035 kiểm tra Edge, 1.004 mục smoke gồm link ngoài và 487 tệp khớp checksum. Staging khi đó là `dist/phase38/release-stage`.
- Thư kem Our Little Universe đứng đầu, chỉ dùng ảnh đã ẩn danh và nội dung mẫu. Tiếp theo là PieWheel. Danh mục có CSS và JS riêng. Trang chi tiết dùng product.css. Gợi ý tìm kiếm, lời dẫn từng dự án và ví dụ minh họa trong apps/api/project-guides.js. Năm ảnh chia sẻ trong apps/public/share cần đi kèm mã nguồn.
- Xem lại lưu tại trình duyệt. Tùy chọn lượt xem tách khỏi chia sẻ tương tác. Góp ý chỉ là bản nháp email. Chưa công bố CV, chưa có dữ liệu đo D7/D30 từ khách thật. Giữ riêng thông tin người dùng, không tự ý phát hành bản local.


> **Báo cáo lịch sử giai đoạn đầu, `planning/QA-PHA7.md`** (Q01–Q20 20/20 PASS ở mức tự động/mô phỏng; chưa production-ready — xem §5; checklist 5 phút trên điện thoại ở §9 trước khi đăng Pages).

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
  - cảnh báo SmartScreen khi chạy bản tải trên máy Windows khác. Hướng dẫn bỏ qua cảnh báo thuộc bản cũ và đã gỡ khỏi nội dung công khai. Nếu không xác minh được tệp, hãy dừng lại.

## 5. Bước tiếp theo (chờ chủ dự án)

Danh sách việc chỉ chủ dự án làm được: `planning/OWNER-TODO.md`.

1a. Sau Pha 1: đăng nhập Google một lần ở `http://localhost:4173/admin` để xác nhận JWKS với Google thật (R8). Phiên cũ đã bị vô hiệu khi lên migration v7, nên cần đăng nhập lại.
1b. Đã sync thật 2026-12-18 (10/10 repo đạt, R10). Còn: thêm quyền **Dependabot alerts** cho token (mọi repo) và Contents, Pull requests, Checks cho 2 repo private (2 repo demo `r-meal`/`r-pet` đã ngắt 2026-12-18, `ops sync` exit 0).
2. Chia sẻ link (CV, LinkedIn). Sau vài ngày, xem GoatCounter.
3. Đã xong 2026-12-18: mục Bản tải tự hiện hướng dẫn SmartScreen khi có bản Windows; trang `/en/` đã có ảnh xem trước (`og:image` = ảnh bìa sản phẩm nổi bật).
4. Khi app ra bản chính thức, đổi trạng thái "Thử nghiệm" thành "Đã phát hành" và cập nhật `downloads`.
