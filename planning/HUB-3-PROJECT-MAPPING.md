# DevOrbit · Bảng ánh xạ thí điểm 3 dự án Admin Hub (Chặng 3)

**Ngày thiết lập:** 26/12/2026 · **Phạm vi:** thí điểm quản lý thật trên 3 dự án (`StudyOS`, `PieWheel`, `Desktop Pet · Live`) mà **không gộp đè** 3 dự án mẫu và **không làm thay đổi** slug, URL hay revision công khai.

## 1. Bằng chứng sao lưu ngoài dự án & diễn tập khôi phục độc lập (Bước 3a)

- **Bản sao lưu trước thay đổi DB:** `backups/devorbit-2026-12-26T04-48-30-544Z-4dc1fe.db` (`SHA-256: a72c67274facdd5aaa8e3f300ad3fff167af1cc311765bf4930262d4a4881e8f`, schema v8, `27` bản nháp, `27` bản published, `0` bản gỡ).
- **Bản sao độc lập trên ổ khác:** `E:\Antigravity\DevOrbit_Backups\2026-12-26\` (gồm đủ 3 tệp `.db`, `.db.json`, `.db.withdrawn.jsonl`, đã xác minh SHA-256 tại đích qua `npm run ops -- backup-copy`).
- **Diễn tập khôi phục độc lập (`restoreDb` vào thư mục tạm `_temp/restore-drill/restored.db`, không ghi đè DB sống):**
  - `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check = 0` lỗi.
  - Khớp **27/27** cặp `(slug, revision ID, content_hash)` với `dist/pages/site-2026-12-26T01-52-36-525Z-90cb14/manifest.json`.
  - Khớp từng byte sổ gỡ `.withdrawn.jsonl`.

## 2. Phân tách dự án mẫu (giữ nguyên lịch sử, không trộn vào số đo mới)

| Project ID mẫu | Tên | Repo lịch sử (`disconnected = 1`) | Ghi chú |
| :--- | :--- | :--- | :--- |
| `p-happy` | Happy Meal | `r-meal`, `r-pet` | Dữ liệu `seedStore` ban đầu; `repoCount` hiện tách riêng thành `0` repo hoạt động (`+2` đã ngắt). |
| `p-pet` | Desktop Pet | `r-pet` | Dữ liệu mẫu; không gộp theo tên với `Desktop Pet · Live`. |
| `p-eclipse` | Eclipse | — | Dữ liệu mẫu; giữ nguyên để bảo toàn lịch sử audit. |

## 3. Ánh xạ 3 dự án thật đang thí điểm (Bước 3c)

| Dự án Workbench | Project ID | Slug public (`draft_id`) | Repo nguồn (active) | Repo phân phối | Mục tiêu tuần (`2027-01-02`) & việc đang làm (`doing`) | Trạng thái Gate (sau sync 26/12) | Bằng chứng đích |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **StudyOS** | `p-vmwhxbcb` | `studyos` (`d-s9s17fkg`) | `Studying-Journey-OS` (`r-1482330742`, public) | GitHub Pages (`Studying-Journey-OS`) | Pilot 5 người D0: hoàn tất 3/5 thẻ Labs → đóng trang → quay lại đúng 2 thẻ (ngưỡng `≥4/5`). | `CHƯA XÁC MINH` (`0` lỗi chặn; thiếu quyền `Dependabot alerts`) | `dist/pilot/dot-01.json` |
| **PieWheel** | `p-mqsr6uue` | `piewheel` (`d-pk5cc3hi`) | `PieWheel-Windows` (`r-1489673859`, public) | GitHub Releases (`PieWheel-Windows`, v2.9.2 stable) | Pilot 5 người D0: đổi chữ hoa bằng 1 cử chỉ trong 60 giây (ngưỡng `≥4/5`) & xác nhận CI macOS (đã xanh ở run `51880122346`). | `CHƯA XÁC MINH` (`0` lỗi chặn; thiếu quyền `Dependabot alerts`) | `dist/pilot/dot-01.json` + CI run `51880122346` |
| **Desktop Pet · Live** | `p-jsnrfrhm` | `desktop-pet` (`d-ygrhmlly`) | `Desktop-Pet` (`r-1490778363`, **private**) | `DevOrbit` (`r-1499015313`, public Releases `v1.0.0-rc.1`) | Kiểm bản standalone `1.1.0-rc.1` trên máy sạch Windows, đối chiếu phòng riêng/trò chơi/nhật ký với ảnh trước khi tạo Release mới. | `CHƯA XÁC MINH` (`0` lỗi chặn; `DevOrbit` CI pass, `Desktop-Pet` thiếu quyền `Checks/Contents/PR/Dependabot`) | `planning/KE-HOACH-CH4-CH5-NGHIEM-THU.md` |

## 4. Điều kiện trước khi mở rộng từ 3 lên 27 dự án

1. Cả 3 dự án trên tiếp tục hiển thị đúng repo nguồn, repo phân phối, bản public (`status = published`), trạng thái Gate trung thực (`chưa xác minh` thay vì xanh giả) và việc kế tiếp sau 1 tuần vận hành thật.
2. Đường dẫn hoàn tác đã xác minh: gắn/gỡ bản nháp qua `PATCH /api/admin/drafts/:id/project` (có `If-Match` và `audit_event = draft.link-project`) không đổi `slug`, `content`, `updated_at` hay `public_revision`.
