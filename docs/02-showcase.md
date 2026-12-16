# Trang sản phẩm và quảng bá

## Kịch bản ra mắt

Chọn dự án → tạo bản nháp trắng → nhập nội dung do người dùng kiểm soát → kiểm tra trên điện thoại và desktop → so sánh với bản đang hiển thị → phê duyệt đúng revision → tạo bản xuất thử → kiểm tra đường dẫn → xuất bản khi chủ sở hữu cho phép. Sửa sau duyệt phải tạo revision mới. Bản đang công khai giữ nguyên tới khi thay thế. Gỡ riêng một bản tải hoặc toàn bộ sản phẩm. Có log và khôi phục bản đã duyệt còn hợp lệ.

Trang chủ gồm tên tác giả hoặc thương hiệu, một sản phẩm nổi bật do chủ sở hữu chọn, danh mục lọc Web / Windows / Game / khác, trạng thái, tìm kiếm và liên hệ tùy chọn. Khách xem không phải đăng nhập. Cho ghim, sắp xếp thủ công và xem thêm sản phẩm liên quan đã phát hành. Không xuất thông tin hồ sơ GitHub ngoài ý muốn.

## Bố cục một trang

1. Đầu trang có tên, một câu nêu lợi ích cụ thể, nền tảng, trạng thái, ảnh bìa và hành động chính. Web ưu tiên “Dùng thử”, desktop ưu tiên “Tải cho Windows”, sản phẩm đang làm có thể ưu tiên “Xem video”. Nếu thiếu hết, chỉ hiển thị giới thiệu. Không tự tải khi mở trang.
2. Video demo có poster, thời lượng nếu biết, phụ đề hoặc nội dung thay thế. Chấp nhận ID YouTube hoặc tệp MP4/WebM HTTPS từ nguồn duyệt. Chỉ tạo trình phát sau khi khách bấm. Không autoplay có âm. Cho xem toàn màn hình và mở nguồn nếu nhúng lỗi. Không nhận mã iframe tùy ý.
3. Bộ ảnh thật có mô tả, xem phóng to, vuốt, phím mũi tên, Escape và trả focus. Ưu tiên ảnh màn hình sản phẩm, cắt đúng tỉ lệ, không giả UI. Thiếu ảnh dùng khối chữ gọn. Gợi ý ảnh bìa 1600×900, ảnh chia sẻ 1200×630. Loại metadata định vị, kiểm tra quyền sử dụng.
4. Ba lợi ích có ví dụ, cách bắt đầu, yêu cầu máy, giới hạn hiện tại, FAQ nếu có, thay đổi phiên bản. Không bịa sao, số người dùng hoặc lời nhận xét. Nút Github chỉ khi duyệt URL nguồn công khai. Ẩn liên hệ hoặc báo lỗi nếu chưa có kênh hợp lệ.
5. Quản lý nhiều bản tải theo phiên bản, kênh ổn định/thử nghiệm, hệ điều hành và kiến trúc. Nêu dung lượng, ngày, SHA-256 khi xác minh, hướng dẫn cài đặt và gỡ. Cho chọn nền tảng khác, ghi rõ nếu dẫn ra GitHub Releases. Không sao chép tệp private, URL có token hay link sắp hết hạn. Kiểm tra link khi duyệt và định kỳ. Lỗi chặn tải, giữ trang giới thiệu nếu còn hợp lệ. Hủy bản lỗi, quay về bản ổn định đã duyệt.
6. Chia sẻ qua API hệ thống khi có, dự phòng sao chép URL chuẩn. Cung cấp mẫu caption và mã QR tạo cục bộ cho URL công khai. Tạo link chiến dịch với utm_source, utm_medium, utm_campaign có ký tự giới hạn, cho xem trước và copy. Không gửi bài, mua quảng cáo hoặc nhúng tracker mặc định.
7. Từng slug có HTML đọc được khi tắt JavaScript, tiêu đề và mô tả riêng, canonical tuyệt đối, Open Graph, Twitter Card, sitemap, robots và 404. Chỉ dùng dữ liệu thật cho JSON-LD SoftwareApplication. Thử đường dẫn con /DevOrbit/ và miền gốc. Chuyển hướng slug cũ đã duyệt khi đổi tên, không chuyển hướng bản đã gỡ đến dữ liệu riêng.
8. Đo hiệu quả quảng bá tùy chọn bằng đếm sự kiện tổng hợp theo ngày, slug, loại và mã chiến dịch. Tách page_view, video_start, demo_click, download_click, source_click, share. Nhấp tải không chứng minh tải hoàn tất hay cài thành công. Không ghi IP thô, định danh cá nhân hoặc full referrer vào dữ liệu phân tích. Bỏ qua preview và bot đã nhận diện. Tắt đo lường phải ngừng gửi. Tỷ lệ nhấp = lượt nhấp / lượt xem, mẫu số 0 hiển thị “Chưa có dữ liệu”. Có thể vượt 100% khi một người bấm nhiều lần.

## Ví dụ nội dung cần chủ dự án kiểm tra

Happy Meal — “Tối nay ăn gì ở Sài Gòn? Lưu những quán cả hai thích, rồi quay một vòng để chọn món.” Video 30 giây có thể quay cảnh lọc khu vực, lưu quán, quay món và mở chỉ đường. Chỉ giữ bước thực sự hoạt động.

Desktop Pet — “Một người bạn nhỏ trên desktop của bạn.” Quay thao tác khởi động, chọn nhân vật và thu gọn. Trước khi ghi nhẹ máy, cần kết quả đo kèm cấu hình. Không gắn bản cài từ nhánh thử nghiệm làm bản ổn định.

HORIZON và ECLIPSE có thể giới thiệu dưới dạng dự án đang phát triển nếu được phép. Phân biệt cảnh dựng ý tưởng với gameplay đã quay. Our Little Universe giữ riêng tư mặc định, không lấy nội dung, tên người hay ảnh cá nhân đưa vào chiến dịch.
