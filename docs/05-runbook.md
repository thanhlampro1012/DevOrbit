# DevOrbit · Runbook vận hành (M7.1)

Dành cho chủ dự án vận hành DevOrbit trên máy Windows. Mọi lệnh dùng PowerShell, chạy từ thư mục gốc repo.
Không lệnh nào đẩy dữ liệu lên Internet. Deploy ở đây là **staging cục bộ** (`dist/staging/live`).
Đưa lên GitHub Pages hoặc Firebase Hosting vẫn là việc thủ công của chủ dự án, xem mục 7.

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
| Pipeline đầy đủ | `npm run ci` (lint → types → test → browser → build → quét). Nhật ký ở `dist/ci/<thời điểm>/` |
| Diễn tập vận hành | `node scripts/drill.mjs`. Chạy trên thư mục tạm, nhật ký ở `dist/drill/<thời điểm>/drill.log` |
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
- Hãy sao thêm thư mục `backups\` ra ổ khác hoặc lên kho lưu trữ riêng tư của bạn. DevOrbit không tự đẩy đi đâu.
- Sổ gỡ `<DB>.withdrawn.jsonl` nằm cạnh DB. Khi sao ra ngoài, hãy sao cả file này.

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
npm run smoke                                       # crawl: tệp + SHA, sitemap, link nội bộ, 404, sản phẩm đã gỡ
npm run rollback                                    # quay về bản đã chạy ngay trước
npm run rollback -- --to site-<...>                 # quay về một bản cụ thể
```

Các quy tắc được tự động kiểm:
- **Artifact chỉ chứa bản đã duyệt.** Lúc build có quét bí mật/mồi, source map, preview và đường dẫn API quản trị.
- **Deploy chỉ nhận artifact đã duyệt và chưa bị sửa.** Phê duyệt gắn với digest của artifact. Nếu thêm, sửa hay xóa tệp sau khi duyệt, deploy sẽ từ chối.
- **Mỗi lần deploy thay toàn bộ thư mục `live`.** Không trộn tệp cũ với tệp mới, nên sản phẩm đã gỡ không còn sót tệp.
- **Rollback bị chặn nếu bản cũ chứa sản phẩm đã gỡ.** Khi đó hãy build artifact mới từ DB hiện tại.
- **Có nhật ký:**
  - `dist\staging\deploy-log.jsonl` và `smoke-log.jsonl`;
  - `dist\artifacts\artifact-log.jsonl`;
  - `backups\backup-log.jsonl`.

## 7. Đưa lên Internet (thủ công, chưa xác minh)

DevOrbit **không** tự đẩy lên dịch vụ ngoài. Khi bạn quyết định phát hành:
1. Deploy và smoke ở staging như mục 6.
2. Sao chép nội dung `dist\staging\live\` vào nhánh hoặc thư mục Pages của repo công khai **riêng** cho site.
3. Rollback trên Pages: đẩy lại nội dung `dist\staging\live\` sau khi đã chạy `npm run rollback`. Cache CDN có thể giữ bản cũ vài phút.
4. Không thể thu hồi bản mà người khác đã lưu về máy.

Phần chưa xác minh: chưa chạy trên GitHub Pages hoặc Firebase thật, vì chưa có quyền xuất bản. `.github/workflows/ci.yml` chưa từng chạy trên GitHub.

## 8. Biến môi trường

Xem `.env.example`. File này ghi rõ phạm vi (local, test hoặc prod), biến nào bắt buộc và giá trị mẫu. Không có bí mật thật trong file.
Ở prod, bắt buộc có `OWNER_UID`, `PUBLIC_BASE_URL` (HTTPS) và `ADMIN_ORIGIN`. Thiếu một trong ba thì server từ chối khởi động.

## 9. Sự cố thường gặp

| Triệu chứng | Cách xử lý |
|---|---|
| `Từ chối: Server (pid …) đang mở …` | Dừng `npm start` rồi chạy lại lệnh |
| `SHA-256 không khớp` | File backup bị sửa hoặc hỏng. Chọn bản khác (`npm run ops -- list`) |
| `Artifact bị sửa sau khi build` / `tệp lạ` | Build lại artifact. Không sửa tay trong `dist\artifacts` |
| `Rollback bị chặn … đã gỡ` | Đây là hành vi đúng. Build artifact mới, duyệt, rồi deploy |
| Smoke báo `link … 404` | Kiểm tra `PUBLIC_BASE_URL` có đúng đường dẫn con (dấu `/` ở cuối) không |
