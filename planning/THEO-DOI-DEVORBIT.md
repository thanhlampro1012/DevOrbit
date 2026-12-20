# DevOrbit · Ghi nhận phản hồi sau khi dùng thử

**Mốc D0 là ngày người dùng thật bắt đầu thử bản mới.** Ghi ngày bắt đầu thử riêng với ngày đăng lên Pages. Không tính các lượt chạy tự động vào số liệu thực tế.

## Thử với 5 người

Mời hai sinh viên, một người dùng công cụ desktop, một người chơi game và một người từng tuyển dụng. Để họ dùng máy quen thuộc và tự chọn đường đi. Chỉ ghi thông tin họ đồng ý chia sẻ. Tránh ghi tên, địa chỉ email, nội dung tìm kiếm hoặc thông tin cá nhân.

| Bài thử | Mục tiêu | Số hoàn thành | Vướng ở bước nào |
|---|---|---|---|
| Xem trong 5 giây, kể lại một dự án | 4/5 | Chưa đo | |
| Tìm lá thư và giải thích ai có quyền truy cập | 4/5 trong 15 giây | Chưa đo | |
| Tìm app học tiếng Anh khi chưa biết tên | 4/5 trong 20 giây | Chưa đo | |
| Làm xong một việc trong Labs | 4/5 trong 60 giây | Chưa đo | |
| Lưu, đóng trang rồi tìm lại trên cùng trình duyệt | 4/5 | Chưa đo | |
| Nêu khác biệt giữa đã chọn ý tưởng, đã soạn thư và đã gửi | Nêu đúng ba bước | Chưa đo | |
| Tìm cách liên hệ và giải thích một quyết định kỹ thuật | Trong hai lần bấm | Chưa đo | |

Sau buổi thử, hỏi họ muốn mở lại trang nào và khi nào. Ghi nguyên nhân do họ tự nêu. Nhóm nhỏ giúp phát hiện chỗ khó dùng, chưa đủ để suy ra hành vi của toàn bộ khách.

## Bốn tuần thử nội dung Labs

Trang StudyOS luân phiên 4 bộ, mỗi bộ 5 thẻ. Đổi chủ đề vào thứ Hai theo giờ Việt Nam. Có thể chọn lại cả bốn bộ. Thứ tự bên dưới dùng mốc bắt đầu của vòng nội dung, độc lập với ngày phát hành. Đây là nội dung mẫu dùng trong trình duyệt.

| Tuần bắt đầu | Chủ đề | Cách thử | Kết quả từ người thật |
|---|---|---|---|
| 14/12/2026 | Phỏng vấn | Đánh dấu một từ cần ôn lại | Chưa có |
| 21/12/2026 | Du lịch | Kiểm tra chủ đề trước vẫn chọn được | Chưa có |
| 28/12/2026 | Học tập | Hoàn thành bộ bằng bàn phím | Chưa có |
| 04/01/2027 | Vũ trụ | Nhận xét về độ khó sau một vòng | Chưa có |

Nếu phát hành sau các mốc trên, bắt đầu ghi nhận từ chủ đề đang hiển thị trong tuần D0. Lấy phản hồi qua email do người dùng tự gửi.

## Đọc số liệu theo mốc

| Mốc sau khi phát hành | Đối chiếu | Hành động |
|---|---|---|
| D0 | Kết quả 5 bài thử đầu, lỗi trên thiết bị, phiên bản đã dùng | Sửa chỗ chặn hoàn thành, kiểm tra lại với người gặp lỗi |
| D7 | Số lượt quay lại đúng ngày thứ 7 trên số lượt bắt đầu cùng ngày gốc | So điều người dùng nói với thao tác đã làm. Ghi cả số đếm và mẫu số |
| D30 | Sự kiện ngày 30, số lượt bắt đầu và hoàn thành theo Lab, góp ý thực nhận | Chọn chủ đề đáng duy trì. Đánh giá thời gian chuẩn bị mỗi tuần |
| D90 | Có người dùng lại tự nguyện hay cần nhắc? Tính năng nào thật sự hữu ích? | Tiếp tục một chủ đề có tín hiệu tốt. Chỉ mở rộng sang Khớp ảnh khi có nhóm nhiếp ảnh muốn thử |

- Tùy chọn chia sẻ tương tác mặc định tắt. Sự kiện `orbit-lab-<id>-start` và `orbit-lab-<id>-complete` phát tối đa một lần mỗi loại trong mỗi lượt tải trang, với các mã `piewheel`, `happy-meal`, `studyos` và `signal`. Tỉ lệ hai số đếm này chỉ mô tả lượt tương tác của nhóm đã bật chia sẻ. PieWheel và Happy Meal có thể hoàn tất ngay ở thao tác đầu.
- Các mốc `orbit-d0-YYYY-MM-DD`, `orbit-d7-YYYY-MM-DD`, `orbit-d30-YYYY-MM-DD` dùng cùng ngày gốc UTC. Chỉ so sánh nhóm đã đủ thời gian. Nếu không có dữ liệu hoặc mẫu số bằng 0 thì ghi **chưa đo được**. Không ánh xạ sang cá nhân.
- Xem lại lưu trên trình duyệt. Đổi máy, tắt lưu trữ, xóa dữ liệu hoặc đổi quyền chia sẻ đều có thể làm sai lệch cách hiểu về lượt quay lại.
- Đếm lượt mở bản nháp email riêng với góp ý thực nhận. Không tính bấm Tải là cài đặt thành công. Bản preview local không gửi lượt xem.
- Trước khi mở CV, rà thông tin, ngày cập nhật, nơi liên hệ và URL thật. Chỉ dùng hình ảnh, video gameplay và đoạn ghi âm có quyền công bố. Bốn bìa Roblox hiện có vẫn giữ nguyên.
