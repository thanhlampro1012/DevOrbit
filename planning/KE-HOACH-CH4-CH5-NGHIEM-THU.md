# DevOrbit · Bộ hướng dẫn nghiệm thu Chặng 4 (D0 & Máy sạch) và Chặng 5 (D7/D30)

Tài liệu này gom đủ bảng kiểm, ngưỡng đạt và câu lệnh cho phần **kiểm chứng người thật & thiết bị thật** (Chặng 4–5 trong `planning/DANH-GIA-DEVORBIT-2026-12-26.md`). **Không điền số liệu mô phỏng vào báo cáo người thật** — mọi chỉ số chưa đo giữ nguyên `null`.

---

## Chặng 4A · Kiểm tra điện thoại thật (QR & cảm ứng) → ghi vào Issue #2

**Tiền kiểm tự động đã đạt (26/12/2026):**
- `54/54` mã QR SVG (27 trang VI + 27 trang EN) giải mã chính xác về đúng URL HTTPS công khai tương ứng (`0` lỗi).
- `64/64` tổ hợp kiểm thử trình duyệt (4 sản phẩm lệch phiên bản tải × VI/EN × `390px`/`1366px` × Sáng/Tối × bật/tắt JS): cảnh báo `.dl-ver-note` hiện ngay cạnh nút tải (`< 40 px`), tương phản đạt WCAG AA/AAA, không tràn ngang; PieWheel tự ẩn cảnh báo (`0` khung).

**Việc bạn tự kiểm trên điện thoại thật (iOS Safari / Android Chrome):**
1. Mở trang bất kỳ (vd. `/p/studyos/` và `/en/p/desktop-pet/`) trên desktop, mở mục **Hiện mã QR mở trên điện thoại**, quét bằng camera điện thoại thật:
   - [ ] Mở đúng trang VI và EN (không bị lỗi 404 hay sai ngôn ngữ).
2. Trên điện thoại thật:
   - [ ] Mở ảnh trong Gallery → vuốt trái/phải đổi ảnh → bấm ảnh để phóng to 1:1 → bấm Đóng và kiểm tra quay về đúng vị trí trang.
   - [ ] Mở `/p/desktop-pet/` (VI & EN): xác nhận nhìn thấy ngay câu **“Bạn sẽ tải v1.0.0-rc.1…”** trước khi bấm nút tải.
   - [ ] Ghi lại OS, trình duyệt, độ rộng màn hình và kết quả vào [GitHub Issue #2](https://github.com/thanhlampro1012/DevOrbit/issues/2).

---

## Chặng 4B · Pilot 5 người thật (Mốc D0)

**Tệp ghi nhận đã khởi tạo sạch (27 slug + 6 hoạt động Labs, mọi ô `null`):** `dist/pilot/dot-01.json`.

**Cơ cấu 5 người khuyến nghị** (theo `planning/THEO-DOI-DEVORBIT.md`):
- 2 sinh viên · 1 người dùng công cụ desktop · 1 người chơi game · 1 người từng tuyển dụng.

| # | Bài thử (để người thử dùng máy quen thuộc, không nhắc tên dự án trước) | Ngưỡng đạt | Kết quả thật (D0) | Ghi chú bước bị vướng (ẩn danh) |
| :-: | :--- | :---: | :---: | :--- |
| 1 | Xem trang chủ 10 giây (hoặc 5 giây cho nhóm tách riêng), kể lại tác giả làm gì & nhớ 1 dự án | `4/5` | `Chưa đo` | |
| 2 | Tìm ứng dụng học tiếng Anh khi chưa biết tên | `4/5` trong `20 giây` | `Chưa đo` | |
| 3 | Đổi chữ hoa bằng một cử chỉ trong PieWheel Lab | `4/5` trong `60 giây` | `Chưa đo` | |
| 4 | Ôn 3/5 thẻ StudyOS trong Labs, đóng trang, mở lại từ trang chủ (khi bật lịch sử) | `4/5` tiếp tục đúng 2 thẻ | `Chưa đo` | |
| 5 | Mở trang `Desktop Pet` / `Voice Studio` / `Eclipse` / `Motion Control` và nói phiên bản sẽ tải **trước khi bấm** | `5/5` trả lời đúng | `Chưa đo` | |
| 6 | Thử phóng hành tinh (`#orbit-lab`) ở Labs — ghi nhận `start` / `complete` vào `labs["orbit-lab"]` | Quan sát tỷ lệ hoàn thành | `Chưa đo` | |

**Lệnh xuất báo cáo sau khi điền số tổng hợp vào `dist/pilot/dot-01.json`:**
```powershell
node .\scripts\pilot-report.mjs .\dist\pilot\dot-01.json --manifest .\dist\pages\site-2026-12-26T05-14-21-698Z-ab4213\manifest.json
```

---

## Chặng 4C · Kiểm máy sạch Windows cho `Desktop Pet v1.1.0-rc.1` (trước khi ra Release mới)

> **Lưu ý quan trọng:** Thư mục `D:\GITHUB\_nang-cap\Desktop-Pet\artifacts\packages\` hiện đang chứa bộ gói build ngày **23/12/2026**, trong khi mã nguồn `main@00d1573` đã được vá thêm ngày 25–26/12/2026 (`387/387` test đạt). Cần đóng gói lại từ `main@00d1573` trước khi đưa lên máy sạch.

1. **Đóng gói mới từ `main@00d1573` (trên máy phát triển):**
   ```powershell
   cd D:\GITHUB\_nang-cap\Desktop-Pet
   .\scripts\package.ps1
   Get-Content .\artifacts\packages\SHA256SUMS.txt
   ```
2. **Kiểm chứng trên máy Windows sạch (không cài môi trường dev, không có `.NET 10` sẵn cho bản Standalone):**
   - [ ] Đối chiếu `certutil -hashfile .\artifacts\packages\DesktopPet-win-x64-standalone.zip SHA256` khớp `.\artifacts\packages\SHA256SUMS.txt`.
   - [ ] Giải nén và mở `DesktopPet.App.exe` → ghi nhận hành vi SmartScreen (nếu hiện).
   - [ ] Đối chiếu trực tiếp với 5 ảnh chụp trên DevOrbit: **căn phòng riêng**, **bé đứng trên taskbar**, **3 trò chơi nhỏ**, **11 món trang trí mua bằng xu**, **nhật ký sau phiên tập trung**, **chế độ Sáng/Tối**.
   - [ ] Đóng app hoàn toàn rồi mở lại: xác nhận hồ sơ, xu, đồ trang trí và nhật ký không bị mất.
3. **Quyết định phát hành:**
   - **Nếu đạt đủ 4 ô trên:** tạo GitHub Pre-release `desktop-pet-v1.1.0-rc.1` trên `DevOrbit`, cập nhật bảng tải `desktop-pet` trong Studio rồi duyệt lại → khung cảnh báo `.dl-ver-note` trên trang `Desktop Pet` sẽ **tự động ẩn** vì bản tải đã khớp `previewVersion`.
   - **Nếu chưa đạt / lỗi phát sinh:** giữ nguyên bản tải `1.0.0-rc.1` kèm cảnh báo `.dl-ver-note` đang hoạt động.

---

## Chặng 5 · Đánh giá mốc D7 / D30 và chọn mũi nhọn tiếp theo

1. **Ghi số liệu quay lại (UTC):** sau đủ 7 ngày và 30 ngày kể từ `cohort.date` (D0), điền `cohort.d7`, `cohort.d30` cùng số liệu GoatCounter (`thanhlam.goatcounter.com`, đã loại lượt QA) và chạy lại `pilot-report.mjs`. Luôn báo cả **tử số và mẫu số**; nếu chưa đủ ngày hoặc `d0 = 0` thì giữ `Chưa đo được` / `Chưa đủ thời gian`.
2. **Chọn 1 mũi nhọn đầu tư dựa trên tín hiệu thực tế (chỉ chọn sau khi có D0/D7):**

| Nếu mục tiêu ưu tiên là… | Hướng hành động cụ thể | Điều kiện kích hoạt |
| :--- | :--- | :--- |
| **Ứng tuyển / Showcase kỹ thuật** | Tập trung trau chuốt 3 câu chuyện flagship: **StudyOS**, **PieWheel**, **Celestia Lab** (kèm bằng chứng kiến trúc & test). Chỉ bật `SHOW_CV = true` khi bạn duyệt xong CV. | Xong D0 không còn lỗi chặn điều hướng |
| **Giữ chân người dùng thật** | Đầu tư sâu vào **StudyOS** (cập nhật Supabase `010_fixes_and_timetable.sql` + Edge Function `exam-generator`, theo dõi tỷ lệ quay lại D7/D30). | Bài thử StudyOS D0 đạt `≥4/5` và có phản hồi muốn dùng lại |
| **Vận hành Admin Hub tập trung** | Nhân rộng ánh xạ từ 3 dự án thí điểm (`StudyOS`, `PieWheel`, `Desktop Pet · Live`) ra các dự án đang hoạt động khác; cân nhắc cấp quyền Dependabot nếu muốn Gate chuyển xanh hoàn toàn. | 3 dự án thí điểm chạy ổn định sau 1 tuần |
| **Phát hành game Roblox thật đầu tiên** | Đưa **1 game đầu tiên** (`Haunted Auction House` — có bot, dễ thử nhóm nhỏ) qua playtest Studio → gắn ID Creator Hub thật → tắt `DEV_FREE_TEST_IN_STUDIO` → bật nút chơi trên DevOrbit theo `planning/OWNER-TODO.md#L94`. | Đã xác minh link chơi trực tiếp bằng tài khoản người chơi thật |
