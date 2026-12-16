# Thứ tự triển khai

Mỗi dòng là một đầu việc có thể theo dõi. Các mã Q trỏ đến docs/04-qa.md. Tất cả thuộc phạm vi giao, có thể thay thứ tự khi phụ thuộc đã sẵn sàng.

| ID | Việc phải hoàn thành | Kiểm tra |
|---|---|---|
| M0.1 | Ghi baseline, chia app, khóa dependency, cấu hình local/test/prod, CI cục bộ | Q01 |
| M0.2 | Schema, migration, fixtures tách biệt, adapter thật và giả, định tuyến lỗi | Q01 Q11 |
| M1.1 | Đăng nhập Google, xác minh UID, quyền API, rules, logout, hết phiên | Q02 |
| M1.2 | Nhập repo chọn lọc, đồng bộ gia tăng, ngắt kết nối, lịch/webhook, audit | Q03 Q04 |
| M1.3 | Tổng quan, tìm không dấu, ghim, hành động tiếp theo và trạng thái đồng bộ | Q19 |
| M2.1 | Milestone, nhiệm vụ, trọng số, bằng chứng, phê duyệt, lịch sử | Q05 |
| M2.2 | Kanban, lỗi, phụ thuộc, ý tưởng, roadmap, autosave và xung đột | Q06 Q09 |
| M2.3 | Luồng mỏng từ một dự án đến bản nháp, duyệt thử, trang tĩnh và gỡ | Q10 Q11 Q20 |
| M3.1 | Phân công agent, quản lý prompt, báo cáo, reviewer, handoff, tài liệu | Q07 Q19 |
| M3.2 | Timeline, PR, CI, test, cảnh báo thư viện, sức khỏe dự án, gate release | Q08 |
| M4.1 | Trình soạn sản phẩm, thư viện media, preview responsive, so sánh phiên bản | Q10 Q12 |
| M4.2 | Trang tác giả, danh mục, lọc sản phẩm, chi tiết, video và ảnh phóng to | Q13 Q16 Q18 |
| M4.3 | Phiên bản, tệp theo OS, checksum, link dùng thử, kiểm tra hỏng và thu hồi | Q12 Q13 |
| M5.1 | HTML tĩnh, SEO, preview chia sẻ, QR, caption, link chiến dịch | Q14 |
| M5.2 | Sự kiện tùy chọn và dashboard thống kê theo ngày, dự án, chiến dịch | Q15 |
| M6.1 | Hardening, accessibility, responsive, dark mode, tối ưu ảnh và hiệu năng | Q02 Q11 Q12 Q16 Q18 |
| M6.2 | Kiểm thử tích hợp, hai phiên, offline, retry, căn chỉnh mobile | Q03 Q09 Q20 |
| M7.1 | Sao lưu, phục hồi, pipeline artifact, staging cục bộ, rollback và runbook | Q17 |
| M7.2 | Kiểm tra toàn bộ Q01–Q20, sửa và kiểm tra lại, bàn giao nguồn | Q01–Q20 |
