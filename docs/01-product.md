# Hai khu vực và một luồng xuất bản

DevOrbit phục vụ một chủ sở hữu quản lý nhiều dự án, có thể có nhiều repo cho một sản phẩm và có dự án chưa tạo repo. Khách chỉ xem sản phẩm được chọn. Giao diện tiếng Việt chuẩn dấu, mốc giờ Asia/Ho_Chi_Minh, lưu UTC. Thương hiệu, tên tác giả, liên hệ công khai, màu điểm nhấn và thứ tự hiển thị chỉnh được.

## Câu hỏi phải trả lời ngay khi mở trang quản trị

Hôm nay cần duyệt gì? Dự án nào đang bị chặn? Bản nào sẵn sàng cho khách dùng? Hiển thị số việc chờ duyệt, lỗi nghiêm trọng, CI thất bại, báo cáo đã cũ và hành động tiếp theo. Bấm số để lọc đến đúng tập dữ liệu. Hoạt động gần đây tách khỏi mức hoàn thành. Hiện thời điểm đồng bộ và nguồn từng nhóm dữ liệu.

| Đường dẫn dự kiến | Hành động chủ đạo | Trường hợp cần xử lý |
|---|---|---|
| /admin | Ghim, tìm không dấu, lọc, sắp, lưu bộ lọc, nhóm cá nhân/học tập/sản phẩm | Chưa có dự án, dữ liệu cũ, lỗi từng phần |
| /admin/repos | Chọn repo, ghép nhiều repo, đổi tên hiển thị, đồng bộ lại, ngắt kết nối | Đổi tên, trùng, lưu trữ, mất quyền, phân trang |
| /admin/projects/:id | Mốc tiếp theo, tiến độ, việc bị chặn, tài liệu, lịch sử thay đổi | Có dự án không gắn GitHub |
| /admin/projects/:id/board | Tạo/sửa việc và lỗi, kéo thả hoặc menu chuyển cột, nhãn, ưu tiên, hạn, phụ thuộc, bằng chứng | Bàn phím, chạm, xung đột sửa |
| /admin/roadmap | Mốc, lịch, ý tưởng, đưa ý tưởng vào backlog, xem phạm vi thay đổi | Mốc không có ngày hoặc việc |
| /admin/agents | Giao tác vụ, vai trò, prompt có phiên bản, branch/worktree, SHA, báo cáo, phê duyệt và bàn giao | Không có tín hiệu mới, trùng nhiệm vụ |
| /admin/quality | CI, bộ test, lỗi, dependency, timeline commit/PR, phát hành | Thiếu quyền, test bỏ qua, build cũ |
| /admin/docs | Tài liệu theo dự án, tìm kiếm, liên kết đến revision, lưu ghi chú | Markdown độc hại, tài liệu bị xóa |
| /admin/studio | Soạn trang sản phẩm, quản lý media, bản tải, xem diff, duyệt, xuất và gỡ | Xung đột phiên bản, thiếu tư liệu |
| /admin/insights | Lượt xem, nhấp xem demo, dùng thử, tải theo sản phẩm, khoảng ngày, chiến dịch | Không bật thống kê, mẫu ít |
| /admin/settings | Đăng xuất, kết nối, sao lưu/khôi phục, giao diện, ngôn ngữ, tên miền | Hết phiên, mất mạng |
| / và /projects | Trang tác giả và danh mục công khai | Chưa có sản phẩm, không có kết quả |
| /p/:slug và /p/:slug/releases | Giới thiệu, demo, bản tải, lịch sử phiên bản | Bản đã gỡ, thiết bị không hỗ trợ, 404 |

## Quy tắc nghiệp vụ

1. Công việc đi qua todo, doing, review, accepted. blocked có lý do và người xử lý. cancelled có lý do, rời mẫu số và ghi vào lịch sử. Mỗi việc có một project, một mốc hoặc chưa xếp, trọng số nguyên 1–13. Chỉ accepted có bằng chứng và người duyệt mới tính hoàn thành. Agent gửi review, chủ sở hữu nghiệm thu. Mở lại làm giảm tiến độ. Ngăn vòng phụ thuộc. Không tính cả cha và con, chỉ tính lá. Việc gắn nhiều repo cũng chỉ tính một lần.
2. Tiến độ bằng phần nguyên dưới của 100 × tổng điểm đã duyệt / tổng điểm trong phạm vi. Trống hiển thị “Chưa xác định”. Giữ lịch sử khi thêm/bớt phạm vi, cho biết vì sao tỷ lệ giảm. Báo cáo riêng phần việc và điều kiện phát hành. Đã duyệt 2/5 điểm cho kết quả 40% dù đã có 200 commit.
3. Lỗi có mức nghiêm trọng, cách tái hiện, kết quả mong đợi/thực tế, môi trường, fix SHA, kiểm tra hồi quy. P0 mất dữ liệu hoặc lộ quyền, P1 hỏng luồng chính. Chặn phát hành nếu còn P0/P1, CI bắt buộc không đạt trên SHA ứng viên, thiếu duyệt hoặc bản tải chưa kiểm chứng. Trang giới thiệu “Đang phát triển” có thể công khai độc lập nếu đã duyệt nội dung và ẩn tải.
4. Tình trạng dự án hiển thị lý do. Ưu tiên chặn khi có lỗi nghiêm trọng đã biết, tiếp đến thiếu dữ liệu nếu thiếu kết quả cần thiết, cảnh báo khi trễ hạn hoặc dữ liệu cũ. Chỉ báo ổn khi các kiểm tra bắt buộc đều đạt. Không kết luận dự án bị bỏ dựa trên ít commit.
5. Đặt tên agent và vai trò tự do. Claude Code làm chính cho DevOrbit. Phân công ở các dự án khác là dữ liệu của chủ sở hữu. Nguồn thủ công hoặc báo cáo có cấu trúc. Không thu thập phiên trò chuyện hay điều khiển agent từ xa. Hiện “Lần báo cáo cuối” và SHA. Ngưỡng cũ mặc định 24 giờ, chỉnh được. Không hiển thị “đang chạy” nếu thiếu tín hiệu trực tiếp.
6. Màn hình hẹp dùng danh sách việc và bộ lọc dạng ngăn kéo. Desktop có điều hướng cố định và bảng gọn. Mỗi lỗi có cách thử lại. Giữ bản nháp khi mất mạng, báo chờ lưu, không đánh dấu đã lưu trước phản hồi. Xung đột hai thiết bị cho phép so sánh và chọn bản. Đăng xuất dọn cache riêng.
