# Thiết kế triển khai cho Claude Code

## Kiến trúc khởi đầu

- Một repo riêng, TypeScript strict, React + Vite cho quản trị, HTML tạo tĩnh theo revision cho danh mục, chia sẻ component và schema. Node dùng bản LTS tương thích được xác minh khi bắt đầu. Tailwind hoặc CSS variables, Recharts kèm bảng dữ liệu. Không thêm thư viện nếu không cần. Dùng src/core.js làm bộ ví dụ cho quy tắc, không xem đây là lớp phân quyền hoàn chỉnh.
- Ba tầng độc lập. apps/admin chứa giao diện và login. apps/api chứa dịch vụ chủ sở hữu và adapter GitHub. apps/showcase chỉ nhận dữ liệu công khai, không import module nội bộ. packages/domain giữ schema, quy tắc và test. Có thể thay cấu trúc nếu bảo toàn ranh giới và ghi quyết định.
- Local chạy được bằng một lệnh, dùng dữ liệu giả lập hoặc SQLite lưu bền, chỉ bind loopback, có nhãn demo. Production từ chối khởi động nếu thiếu cấu hình, sai origin hoặc bật giả lập. Không cho client bật demo bằng query.
- Phương án online ưu tiên chi phí 0 trong hạn mức. Firebase Auth Google, Firestore lưu quản trị, backend tin cậy xử lý token và phân quyền, website tĩnh có thể đặt trên GitHub Pages hoặc Firebase Hosting. Xác minh giới hạn dịch vụ, quyền riêng tư, hỗ trợ runtime, chi phí thực trước khi chọn nơi chạy API. Nếu chưa có backend miễn phí phù hợp, giữ quản trị và tác vụ đồng bộ chạy cục bộ, xuất riêng trang công khai, ghi rõ đồng bộ phụ thuộc máy chủ. Không tự bật billing hoặc đổi repo private thành public để deploy.
- Dùng API xác minh ID token, đối chiếu UID chủ sở hữu phía server, mặc định từ chối. Với Firestore qua server, chặn đọc ghi client trực tiếp. Kiểm thử rules bằng emulator và cả API vì quyền server cần kiểm tra riêng. Không tin email, role hay ownerId do client khai. Tách môi trường dev/test/prod. Đăng nhập Google không cấp quyền đọc GitHub.
- Chỉ đồng bộ repo được chọn. Ưu tiên GitHub App quyền đọc tối thiểu cho metadata, issues, PR, checks/actions, release và contents khi cần. Quyền cảnh báo dependency riêng, thiếu quyền hiển thị chưa có dữ liệu. Khóa riêng, token ngắn hạn, webhook secret ở server. Cấu hình mẫu trong templates/. Không đẩy token xuống frontend. Xác minh callback/state và chữ ký webhook trên raw body, loại delivery trùng. Nếu không có webhook, đồng bộ thủ công và lịch tùy cấu hình. Không cần quyền ghi lên repo nguồn.

## Dữ liệu và hợp đồng

Mọi entity riêng có ownerId, id bất biến, createdAt, updatedAt và revision. Khóa duy nhất đặt theo owner và ID nguồn, không dùng tên repo làm khóa. Viết schema runtime dùng chung và migration có đường lui.

| Nhóm | Ràng buộc tối thiểu |
|---|---|
| Project, Repository, ProjectRepo | projectId, providerRepoId, nhãn, trạng thái, private mặc định, nhánh, lastSync, kết nối nhiều-nhiều |
| Milestone, WorkItem, Dependency, Idea | projectId, mốc, parentId, priority, weight, status, evidence, reviewer, hạn, liên kết issue, nguyên nhân mở lại |
| Agent, Assignment, Report, PromptRevision | tác vụ, role, phạm vi file, branch, worktree, commit, timestamp, nguồn, kết quả, blockers, next, duyệt bởi ai |
| CheckRun, TestRun, Bug, PackageAlert, Commit, PullRequest | SHA và repo tương ứng, trạng thái, thời điểm, nguồn bằng chứng, độ mới |
| Release, Asset, Document | tag, SHA, channel, nền tảng, kích thước byte, hash, URL, trạng thái kiểm tra, markdown an toàn |
| ProductDraft, PublicRevision, Media | slug duy nhất, nội dung chọn lọc, metadata, danh sách asset được phép, hash bản duyệt, người duyệt, publishedAt |
| SyncRun, AuditEvent, DailyMetric | cursor, requestId, trạng thái, thời gian, sự kiện tối thiểu, không lưu secret |

- API riêng dưới /api/admin yêu cầu xác thực cho mọi thao tác. GET /projects?cursor=…, GET /projects/:id/overview, POST /repositories/sync trả jobId, GET /jobs/:id, PATCH /items/:id kèm If-Match, POST /reports với idempotency key, POST /drafts/:id/preview, POST /drafts/:id/approve, POST /revisions/:id/export và POST /revisions/:id/withdraw. Không cho export nếu hash khác bản duyệt. Có bộ CRUD tương ứng cho mọi module, kiểm tra quyền trên đối tượng con. 401 thiếu phiên, 403 sai người, 409/412 xung đột, 422 sai dữ liệu, 429 kèm thời điểm thử lại. Dùng thông báo lỗi không lộ chi tiết nội bộ.
- Lưu revision nguyên tử, chống gửi hai lần. Đồng bộ tự lưu sau sửa với phản hồi đang lưu/đã lưu/lỗi. Thử mở hai thiết bị, sửa cùng trường, không ghi đè im lặng. Khách chỉ GET nội dung tĩnh. Nếu bật đo lường, POST sự kiện vào endpoint riêng giới hạn kích thước, tốc độ, loại sự kiện và slug đã xuất bản.
- Đồng bộ phân trang toàn bộ, dùng ETag hoặc cursor khi phù hợp, giữ watermark sau khi xử lý thành công. Upsert theo ID provider, đối soát khi đổi tên, phân biệt PR trong issues, giữ dữ liệu nhập tay. Thử lại có giới hạn với backoff và jitter, tôn trọng giới hạn API. Mất quyền thì ngừng đọc, giữ cờ dữ liệu cũ, không tự xóa hoặc xuất bản. Không để webhook cũ ghi đè trạng thái mới. Báo cáo agent chỉ nhận JSON hợp schema, giới hạn dung lượng, không thực thi đường dẫn/câu lệnh, không tự duyệt.
- Xuất qua danh sách trường cho phép, kiểm tra cả văn bản và media, tách thư mục sạch cho mỗi build. Không đưa repo, nhánh, draft, note, config, map nguồn, log, token, fixture hoặc cache admin vào bundle. Thêm dữ liệu mồi để kiểm tra tự động. Dùng HTML escape và sanitizer cho Markdown, CSP chặt, origin cụ thể, CSRF nếu dùng cookie, chống nhúng admin. Từ chối URL lạ, giao thức nguy hiểm, credentials, chữ ký tạm. Kiểm tra link server chỉ tới nguồn cho phép, chặn địa chỉ nội bộ và kiểm tra lại từng redirect, đặt giới hạn thời gian/dung lượng. Không dùng domain allowlist làm bằng chứng duy nhất rằng tài sản được công khai.
- Lập pipeline CI lint → types → unit → integration → browser → build → quét artifact. Không chạy secrets cho mã từ PR chưa tin cậy. Job deploy riêng chỉ nhận artifact hợp lệ đã phê duyệt, không tự publish sau mỗi commit. Gỡ bằng thay toàn bộ artifact và vô hiệu cache, kiểm tra URL cũ, sitemap, ảnh và bản tải ở nguồn. Không hứa thu hồi bản đã được người khác lưu.
