# DevOrbit · Ghi nhận phản hồi sau khi dùng thử

**Mốc D0 là ngày người dùng thật bắt đầu thử bản mới.** Ghi ngày bắt đầu thử riêng với ngày đăng lên Pages. Không tính các lượt chạy tự động vào số liệu thực tế.

## Phase 59–62 · chuẩn bị cho nhóm 5–10 người mới

**Đang chờ chủ trang tổ chức.** Bản thử local tắt đo từ xa. Giữ ô chưa đo là `null`. Chỉ điền 0 khi đã quan sát và xác nhận không có lượt nào.

1. **Ấn tượng đầu tiên.** Cho mỗi người xem trang chủ đúng 10 giây, rồi che màn hình. Hỏi “Theo bạn, người này làm gì?” và “Bạn nhớ dự án nào, nó giúp làm việc gì?”. Chấm riêng hai ý, mỗi ý tối đa một lần mỗi người. Chấp nhận tên mô tả đúng sản phẩm. Đừng nhắc tên dự án trước. Ghi tổng vào `participants`, `understood`, `recalled`. Bài 5 giây ở dưới dành cho nhóm khác để tránh học thuộc.
2. **Khám phá dự án.** Cho họ tự chọn một dự án. Sau đó mới giao bài cụ thể. Ghi những trang chi tiết tự mở, tách khỏi lượt mở theo hướng dẫn. Sau phát hành có thể lập báo cáo khác cho cùng một khoảng UTC bằng cách cộng lượt xem `/DevOrbit/p/<slug>/` và `/DevOrbit/en/p/<slug>/` vào `opens`. Loại lượt xem nhanh và lần chạy QA. Đếm lượt mở, một người có thể mở nhiều lần.
3. **Hoàn thành Labs.** Dùng cùng khoảng ngày và nguồn cho mỗi cặp `start` / `complete`. Xem tên sự kiện bên dưới. Riêng từ hôm nay dùng `orbit-daily-start` và `orbit-daily-complete`. `orbit-challenge-complete` là một mốc riêng, tránh cộng lặp vào kết quả của Lab. Nếu số hoàn thành cao hơn số bắt đầu, kiểm tra cách lọc dữ liệu.
4. **Quay lại.** Mỗi file chỉ ghi một ngày gốc UTC ở `cohort.date` (YYYY-MM-DD) và số đếm cùng hậu tố ngày đó ở `d0`, `d7`, `d30`. Chờ qua hết ngày quan sát. Phân biệt người tự quay lại với bài thử có nhắc hẹn. Dữ liệu tổng hợp từ trình duyệt có thể khác số người thật. Không ghép lịch sử cá nhân.

Tạo bản riêng trong thư mục local, điền số liệu tổng hợp rồi chạy dòng cuối mỗi lần cần xem kết quả.

```powershell
New-Item -ItemType Directory -Force -Path .\dist\pilot | Out-Null
Copy-Item .\templates\devorbit-pilot.json .\dist\pilot\dot-01.json -Confirm
node .\scripts\pilot-report.mjs .\dist\pilot\dot-01.json
# Đối chiếu đúng danh mục của bản phát hành tương ứng (cảnh báo slug gõ sai):
node .\scripts\pilot-report.mjs .\dist\pilot\dot-01.json --manifest .\dist\pages\<artifact>\manifest.json
# Khi thêm/bớt sản phẩm đã duyệt, đồng bộ lại tệp mẫu từ manifest:
node .\scripts\pilot-report.mjs --sync-template .\dist\pages\<artifact>\manifest.json
```

Khi có dữ liệu, ưu tiên sửa lỗi chặn thao tác trước. Với một tính năng ít dùng, kiểm tra người mới có tìm thấy nó không, chỉnh một chi tiết rồi thử lại. Chỉ cân nhắc bỏ sau khi có đủ thời gian quan sát, phản hồi và số liệu cùng cho thấy ít giá trị. Ghi quyết định, căn cứ và ngày đối chiếu. Giữ riêng các bài kiểm tra khả năng tiếp cận.

## Kịch bản chi tiết cho nhóm 5 người

Mời hai sinh viên, một người dùng công cụ desktop, một người chơi game và một người từng tuyển dụng. Để họ dùng máy quen thuộc và tự chọn đường đi. Chỉ ghi thông tin họ đồng ý chia sẻ. Tránh ghi tên, địa chỉ email, nội dung tìm kiếm hoặc thông tin cá nhân.

| Bài thử | Mục tiêu | Số hoàn thành | Vướng ở bước nào |
|---|---|---|---|
| Xem trong 5 giây, kể lại một dự án | 4/5 | Chưa đo | |
| Tìm lá thư và giải thích ai có quyền truy cập | 4/5 trong 15 giây | Chưa đo | |
| Tìm app học tiếng Anh khi chưa biết tên | 4/5 trong 20 giây | Chưa đo | |
| Đổi chữ hoa bằng một lần kéo trong PieWheel | 4/5 trong 60 giây | Chưa đo | |
| Ôn 3/5 từ ở bộ Thành phố, đóng trang, quay lại từ trang chủ | 4/5 tiếp tục đúng 2 thẻ còn lại | Chưa đo | |
| Sau một tuần, tìm và học tiếp bộ đang dở trên cùng trình duyệt | 4/5 khi đang bật lịch sử | Chưa đo | |
| Lưu, đóng trang rồi tìm lại trên cùng trình duyệt | 4/5 | Chưa đo | |
| Nêu khác biệt giữa đã chọn ý tưởng, đã soạn thư và đã gửi | Nêu đúng ba bước | Chưa đo | |
| Tìm cách liên hệ và giải thích một quyết định kỹ thuật | Trong hai lần bấm | Chưa đo | |

Khi được đồng ý, ghi số giây tới thao tác đầu tiên và bước khiến người thử phải dừng. Nếu họ tắt lịch sử, giữ nguyên lựa chọn và đánh dấu bài học tiếp là không áp dụng. Không ghi nội dung họ nhập.

Sau buổi thử, hỏi họ muốn mở lại trang nào và khi nào. Ghi nguyên nhân do họ tự nêu. Nhóm nhỏ giúp phát hiện chỗ khó dùng, chưa đủ để suy ra hành vi của toàn bộ khách.

## Tám tuần thử nội dung Labs

Trang StudyOS luân phiên 8 bộ, mỗi bộ 5 thẻ. Đổi chủ đề vào thứ Hai theo giờ Việt Nam. Có thể chọn lại cả tám bộ. Khi bật lịch sử, người học có thể hoàn tất bộ đang dở sau khi đổi tuần. Thứ tự bên dưới dùng mốc bắt đầu của vòng nội dung, độc lập với ngày phát hành. Đây là nội dung mẫu dùng trong trình duyệt.

| Tuần bắt đầu | Chủ đề | Cách thử | Kết quả từ người thật |
|---|---|---|---|
| 14/12/2026 | Phỏng vấn | Đánh dấu một từ cần ôn lại | Chưa có |
| 21/12/2026 | Du lịch | Kiểm tra chủ đề trước vẫn chọn được | Chưa có |
| 28/12/2026 | Học tập | Hoàn thành bộ bằng bàn phím | Chưa có |
| 04/01/2027 | Vũ trụ | Nhận xét về độ khó sau một vòng | Chưa có |
| 11/01/2027 | Nấu ăn | Dừng sau hai từ và mở lại từ trang chủ | Chưa có |
| 18/01/2027 | Âm nhạc | Đổi ngôn ngữ khi còn ba từ | Chưa có |
| 25/01/2027 | Thành phố | Kiểm tra thứ tự sau khi chọn Ôn lại | Chưa có |
| 01/02/2027 | Thiên nhiên | Xóa lịch sử học, kiểm tra dự án đã lưu còn nguyên | Chưa có |

Nếu phát hành sau các mốc trên, bắt đầu ghi nhận từ chủ đề đang hiển thị trong tuần D0. Lấy phản hồi qua email do người dùng tự gửi.

## Đọc số liệu theo mốc

| Mốc sau khi phát hành | Đối chiếu | Hành động |
|---|---|---|
| D0 | Kết quả thử với 5 người, lỗi trên thiết bị, phiên bản đã dùng | Sửa chỗ chặn hoàn thành, kiểm tra lại với người gặp lỗi |
| D7 | Số lượt quay lại đúng ngày thứ 7 trên số lượt bắt đầu cùng ngày gốc | So điều người dùng nói với thao tác đã làm. Ghi cả số đếm và mẫu số |
| D30 | Sự kiện ngày 30, số lượt bắt đầu và hoàn thành theo Lab, góp ý thực nhận | Chọn chủ đề đáng duy trì. Đánh giá thời gian chuẩn bị mỗi tuần |
| D90 | Có người dùng lại tự nguyện hay cần nhắc? Tính năng nào thật sự hữu ích? | Tiếp tục một chủ đề có tín hiệu tốt. Chỉ mở rộng sang Khớp ảnh khi có nhóm nhiếp ảnh muốn thử |

- Tùy chọn chia sẻ tương tác mặc định tắt. Sự kiện `orbit-lab-<id>-start` và `orbit-lab-<id>-complete` phát tối đa một lần mỗi loại trong mỗi lượt tải trang, với các mã `piewheel`, `happy-meal`, `studyos`, `orbit-lab` và `signal` (cùng cặp `orbit-daily-start` / `orbit-daily-complete` tạo thành đủ 6 hoạt động trong mẫu pilot). Tỉ lệ hai số đếm này chỉ mô tả lượt tương tác của nhóm đã bật chia sẻ. PieWheel và Happy Meal có thể hoàn tất ngay ở thao tác đầu.
- Các mốc `orbit-d0-YYYY-MM-DD`, `orbit-d7-YYYY-MM-DD`, `orbit-d30-YYYY-MM-DD` dùng cùng ngày gốc UTC. Chỉ so sánh nhóm đã đủ thời gian. Nếu không có dữ liệu hoặc mẫu số bằng 0 thì ghi **chưa đo được**. Không ánh xạ sang cá nhân.
- Xem lại lưu trên trình duyệt. Đổi máy, tắt lưu trữ, xóa dữ liệu hoặc đổi quyền chia sẻ đều có thể làm sai lệch cách hiểu về lượt quay lại.
- Đếm lượt mở bản nháp email riêng với góp ý thực nhận. Không tính bấm Tải là cài đặt thành công. Bản preview local không gửi lượt xem.
- Trước khi mở CV, rà thông tin, ngày cập nhật, nơi liên hệ và URL thật. Chỉ dùng hình ảnh, video gameplay và đoạn ghi âm có quyền công bố. Bốn bìa Roblox hiện có vẫn giữ nguyên.
