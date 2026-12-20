# DevOrbit · Đánh giá website và hướng phát triển

**20/12/2026 · Phạm Thành Lâm** · [Trang đang công khai](https://thanhlampro1012.github.io/DevOrbit/) · [18 ý tưởng dự án tiếp theo](./GOI-Y-DU-AN.md)

**Nên biến DevOrbit thành nơi khách thử được một việc hữu ích trong phút đầu.** Giữ Our Little Universe ở vị trí đầu để kể câu chuyện của Lâm. Dùng PieWheel kế bên để chứng minh ngay tay nghề. Khi quay lại, khách thấy điều gì đã thay đổi ở đúng dự án họ quan tâm.

Nếu chỉ có một buổi, hãy xử lý từ khóa trong thống kê, sửa đích của nút chính và đặt một nút mở ảnh mẫu ngay trên trang Our Little Universe. Ba việc này tận dụng nội dung đã có.

## 01 · Những quyết định quan trọng nhất

| Ưu tiên | Quan sát | Việc nên làm | Kiểm tra khi xong |
|---|---|---|---|
| P0 · Riêng tư | Từ khóa đi theo địa chỉ trang trước vào request đếm lượt xem | Bỏ trường nguồn truy cập hoặc chỉ giữ nguồn ngoài ở mức tên miền | Tìm rồi mở dự án, không còn từ khóa trong request |
| P0 · Dự án ghim | Nút chính đi qua cả hai thẻ Nổi bật | Đổi thành **Xem dự án nổi bật** → `#noi-bat` | Thấy Our Little Universe đầu tiên sau một lần bấm |
| P0 · Bước tiếp theo | Đầu trang dự án được ghim đầu chỉ có Lưu | Ghi **Dự án riêng** và thêm **Xem 5 ảnh mẫu** | Khách hiểu phạm vi truy cập và xem được mẫu trong một lần bấm |
| P0 · Tìm kiếm | 11 trong 22 cụm thử cho kết quả trống | Dùng chung từ khóa theo nhu cầu cho danh mục và Ctrl+K | Các nhu cầu có sản phẩm phù hợp đều tìm ra đúng tên |
| P0 · Bàn phím | Tên Happy Meal bị khuất khi Tab ở 390 px | Bỏ dải tên trùng lặp hoặc tự cuộn để lộ đủ mục có focus | Đi tới và lùi bằng Tab luôn đọc được tên |
| P1 · Dùng thử | 6 dự án có demo, 6 có tải, 5 cần hướng dẫn khác | Dùng nhãn hành động đúng với quyền truy cập và thiết bị | Kiểm đủ 17 thẻ, 17 trang chi tiết và hai ngôn ngữ |
| P1 · Quay lại | Nhật ký có 38 bản cập nhật và đã có lưu cục bộ | Ưu tiên thay đổi liên quan đến dự án đã lưu, đi thẳng tới tính năng | Kiểm thử lưu → có bản mới → xem → hết dấu mới |
| P1 · Tuyển dụng | Ở 390 px, Về mình bắt đầu tại khoảng 5.835 px | Đưa lối tắt lên đầu và giới thiệu hai bài toán kỹ thuật đã giải | Tìm được vai trò, bằng chứng và liên hệ trong hai lần bấm |
| P2 · Mở rộng | Labs có bốn trải nghiệm | Thử một nội dung thay đổi theo tuần và đo phản hồi trước khi mở rộng | Có người quay lại dùng lần hai vì nội dung cụ thể |

P0 nên xử lý trước lần phát hành kế tiếp. P1 làm sau khi đường đi chính đã rõ. P2 cần bằng chứng từ người dùng thử. Mức ưu tiên là đánh giá của người rà soát. Chưa có dữ liệu để kết luận tỉ lệ khách rời trang.

## 02 · Hiện trạng và phạm vi kiểm tra

| Hạng mục | Kết quả ngày 20/12 |
|---|---|
| Bản công khai | Nhánh main ở `64f946a`, gh-pages ở `010d71e`. Sáu URL kiểm tra trực tiếp trả 200 và khớp HTML bản lưu tương ứng |
| Điểm khác giữa hai bản | Pages còn **Đã lưu** và bìa cũ có nền đỏ. Local dùng **Xem lại**, thư kem nơ hồng, bìa đầu của HORIZON và Make Tour Plan, tải riêng JS của danh mục và Labs |
| Nội dung | 17 dự án, gồm 7 Web, 4 Windows và 6 Game. Có 8 mục đã phát hành và 9 mục thử nghiệm. Trong 6 game có 4 game Roblox |
| Liên kết | Công cụ kiểm tra trên Pages ghi nhận 50 trang trong sitemap và 34 liên kết ngoài, không có mục hỏng hoặc bị chặn tại thời điểm chạy |
| Bản local | Artifact `site-2026-12-19T20-06-18-484Z-fb0929`, 477 tệp. Đo bằng Edge ở các độ rộng 320, 390, 768, 1366 và 1440 px. Dùng chế độ giảm chuyển động để ổn định phép đo bố cục |
| Kiểm tra bổ sung | Tìm kiếm, phím tắt, bộ lọc, Tab, tắt JS ở trang chủ và Labs, kiểm tra HTML hai ngôn ngữ, dung lượng ban đầu của 7 trang và mô phỏng request thống kê |

Sáu URL đối chiếu là trang chủ VI và EN, trang Our Little Universe, Công cụ, Labs và Nhật ký. Các số đo bố cục và tìm kiếm bên dưới thuộc **bản local**. Các ảnh minh họa chụp ở trình duyệt desktop với viewport mobile. Hành vi nhận diện hệ điều hành trên điện thoại thật cần kiểm tra riêng.

Chưa cài từng bộ tải, chơi từng game, đăng nhập dịch vụ ngoài, kiểm tra toàn bộ Admin, chạy kiểm toán bảo mật hay phỏng vấn khách thật. Link truy cập được chỉ chứng minh đích có phản hồi. Chưa có số đo tốc độ và tỉ lệ quay lại từ người dùng thực tế.

## 03 · Ấn tượng đầu và đường đi trên trang chủ

**Nên giữ** hành tinh, hai giao diện sáng và tối, tên Phạm Thành Lâm, ba nhãn Email, Facebook, GitHub đầy đủ và bốn cảnh nhỏ theo tab. Cặp thư tay và PieWheel tạo hai ấn tượng rất khác nhau về cùng một người làm sản phẩm.

Điểm vướng nằm ở thứ tự. Khách lần đầu gặp hai nút bắt đầu bằng “Khám phá”, ba liên hệ, ba con số, một dải tên dự án và một bản cập nhật trước khi thấy thẻ đầu. Dải tên có thể trông như danh sách chính, trong khi bên dưới còn Nổi bật và Danh mục.

| Màn hình | Mép trên bìa đầu | Nút chính trên thẻ đầu | Nhận xét |
|---|---|---|---|
| 320 × 720 | 826 px | 1.227 px | Cần cuộn mới thấy bìa |
| 390 × 844 | 734 px | 1.151 px | Chỉ thấy khoảng 110 px đầu bìa. Tên dưới ảnh bắt đầu ở 981 px |
| 768 × 1024 | 1.026 px | 1.722 px | Cần rút khoảng cách giữa phần mở đầu và thẻ |
| 1366 × 768 | 926 px | 1.220 px | Màn hình đầu chưa thấy bìa nổi bật |
| 1440 × 900 | 975 px | 1.269 px | Có thể tận dụng khoảng ngang để đưa thư lên gần tên tác giả |

Ở cả năm độ rộng, bấm **Khám phá sản phẩm** đi đến `#danh-muc`. Ở 390 px, tiêu đề Nổi bật đã nằm cao hơn cạnh trên 573 px. Thẻ đầu trong danh sách là Motion Control Studio. Vị trí ghim đúng, đường tắt lại đưa khách qua nó.

### Bản lời giới thiệu nên thử

**Phạm Thành Lâm**

Mình làm app học tập, công cụ cho máy tính và game. Bạn có thể thử menu điều khiển bằng một cú rê chuột, hoặc xem cách mình thiết kế một cuốn hồi ký cho hai người.

**Xem dự án nổi bật** → `#noi-bat` · **Thử PieWheel** → `/labs/#piewheel` · **Về mình** → `#ve-minh`

- Giữ Sản phẩm trên thanh điều hướng dẫn tới danh mục. Đặt “Khám phá vũ trụ” cạnh hành tinh, có nhãn truy cập bằng bàn phím. Cho khách chủ động mở hiệu ứng này.
- Chuyển thống kê vào đầu danh mục. Gọi Web, Windows, Game là “3 nhóm” vì Game có thể chạy trên Windows. Đưa dòng cập nhật mới nhất sát dự án liên quan.
- Bỏ dải tên nếu đã có hai lối đi trực tiếp. Nếu giữ, thu gọn thành vài gợi ý có mục đích như “Ôn từ vựng”, “Chọn món”, “Chơi cùng bạn”.
- Mobile xếp lời giới thiệu ngắn, hai hành động, liên hệ đủ chữ rồi tới thư. Desktop thử đặt bìa thư cạnh lời giới thiệu. Dùng cùng một thẻ trong cấu trúc trang để tránh hai bản nội dung.
- Mục tiêu thử nghiệm ở 390 × 844 là nhìn thấy tên hoặc nhận ra bìa đầu ngay khi mở. Khi bấm nút chính, tên và hành động phải cùng hiện dưới thanh điều hướng. Đo lại trên cả 320 px và tablet.

### Ba đường đi nên thử với khách

| Khách | Đường đi mong muốn | Lúc nào xem là thành công |
|---|---|---|
| Người tò mò | Trang chủ → thư kem → ảnh mẫu | Hiểu mục đích của ứng dụng và biết vì sao nội dung riêng tư được giữ kín |
| Người muốn dùng app | Trang chủ → thử PieWheel → thực hiện một lệnh → xem bản tải | Làm xong một việc trước khi cần cài đặt |
| Người tuyển dụng | Về mình → một bài toán kỹ thuật → demo hoặc mã nguồn → liên hệ | Nói lại được Lâm đã làm phần gì và có cách liên hệ rõ ràng |

## 04 · Tìm và chọn đúng sản phẩm

**11/22 cụm thử không có kết quả** trong ô tìm danh mục. Đây là bộ tình huống chủ đích, gồm nhu cầu thường gặp và vài trường hợp khó. Con số này không phải tỉ lệ thất bại của khách thật.

“Roblox” ra 4 kết quả, “offline” ra 5, “IELTS” ra 1, “macOS” ra 1. Tuy nhiên, người chỉ nhớ công dụng của app thường dùng từ khác. Tìm bằng Ctrl+K cũng trượt các ví dụ như “du lịch”, “học tiếng anh”, “pie wheel”.

| Cụm đang trả 0 kết quả | Kết quả nên ưu tiên |
|---|---|
| học tiếng Anh, học từ vựng, tiếng anh | Linh & Lâm · Từ vựng, sau đó gợi ý tính năng thẻ của StudyOS |
| app cho sinh viên | StudyOS, rồi gợi ý Happy Meal theo ngân sách |
| du lịch | Make Tour Plan |
| quản lý tiền | Money Management |
| tìm việc | Remote & Intern Finder |
| đồ ăn | Happy Meal |
| thú cưng | Desktop Pet |
| pie wheel | PieWheel |
| đọc | Hỏi rõ hơn bằng gợi ý cụ thể. Chấp nhận kết quả trống nếu chưa có app đọc sách |

- Mỗi dự án có 3–6 cụm mô tả nhu cầu bằng VI và EN. Chuẩn hóa dấu, chữ hoa, khoảng trắng và tên ghép. Ưu tiên trùng tên đầy đủ, rồi từ đồng nghĩa, mục đích, mô tả và công nghệ.
- Dùng chung dữ liệu cho tìm kiếm danh mục, Ctrl+K và bản dựng tĩnh. Thử lại đủ 22 cụm, thêm “hoc tieng anh”, “budget tracker”, “meal picker” và các từ không liên quan để tránh gán bừa.
- Khi trống, giữ câu đã nhập, nêu bộ lọc đang bật và cho xóa từng điều kiện. Có thể gợi ý 2 nhóm liên quan. Chưa cần dịch vụ tìm kiếm ngoài với 17 mục.
- Sau khi sắp theo tên rồi tải lại, truy vấn còn nhưng thứ tự về mặc định. Link EN trong phép thử cũng không mang theo truy vấn. Giữ lựa chọn sắp xếp và nhóm khi điều hướng. Với từ khóa, cho phép người dùng chủ động sao chép link tìm kiếm và tránh truyền sang hệ thống thống kê.
- Ở 390 px, mép phải nút Game nằm tại khoảng 425 px, ở 320 px khoảng 423 px. Dùng lưới 2 × 2 hoặc xuống dòng theo nội dung. Đổi placeholder bị cắt thành “Tìm dự án”. Giữ nhãn truy cập riêng cho ô này.
- Hiện có 2 thẻ ghim và 15 thẻ phía dưới. Đổi “17 / 17 sản phẩm” thành “15 dự án khác · 2 nổi bật” khi không lọc. Khi tìm, hiện toàn bộ kết quả khớp kể cả mục ghim, mỗi mục đúng một lần.
- Dùng bộ lọc theo nhu cầu đang có. Đưa **Chọn giúp mình** cạnh ô tìm. Thu trạng thái và sắp xếp vào Bộ lọc, chuyển lộ trình và lịch sử về Nhật ký. Gắn nhãn Windows và macOS cho PieWheel dù dự án nằm trong nhóm Windows.

## 05 · Từ bìa đẹp tới bằng chứng sản phẩm

Ở đầu mỗi trang, khách cần biết sản phẩm giải quyết việc gì, có dùng được trên máy của mình không và nên bấm đâu. “Đã phát hành” mô tả giai đoạn. “Dùng thử”, “Tải về”, “Xem bản mẫu”, “Mở bằng Studio” mô tả cách tiếp cận. Nên hiển thị hai thông tin này độc lập.

**Bố cục đề xuất** gồm tên, một câu kết quả, thiết bị hoặc giới hạn, một hành động chính và một bằng chứng ngay bên dưới. Để Lưu bên cạnh hành động chính. Đẩy danh sách công nghệ, chi tiết phiên bản, FAQ và checksum xuống nơi người dùng cần chúng.

Trên mobile 390 px, trang Our Little Universe dài khoảng 5.925 px, StudyOS 7.508 px, Night Bus Express 8.225 px và PieWheel 9.225 px. Giữ mục lục. Gộp “Lợi ích” và “Giới thiệu” ở trang lặp ý, mở sẵn phần quan trọng nhất và thu phần kỹ thuật dài. Link tới từng phần vẫn phải mở đúng vị trí.

### Đề xuất riêng cho cả 17 dự án

| Dự án | Hành động chính nên thấy | Bằng chứng hoặc thay đổi có ích nhất |
|---|---|---|
| **Our Little Universe** | **Xem 5 ảnh mẫu** → `#gallery` | Giữ ghim đầu và thư kem nơ hồng. Thêm “Hồi ký riêng cho hai người · Chỉ giới thiệu giao diện”. Rà từng ảnh trước khi đưa lên đầu. Sau đó mới cân nhắc một thư mở theo ngày bằng dữ liệu hư cấu |
| **PieWheel** | **Thử một lệnh** ở Labs trên điện thoại, **Tải cho máy này** khi nhận diện đúng | Thử đổi “Hello DevOrbit” thành chữ hoa. Có lối chọn Windows hoặc macOS thủ công. Dẫn sang Devlog giải thích cách thiết kế menu |
| **StudyOS** | **Dùng thử StudyOS** | Cho khách hoàn tất một lượt ôn ba thẻ, xem tiến độ rồi mở bài viết về ôn tập khi mất Wi-Fi |
| **Linh & Lâm · Từ vựng** | **Học thử 3 từ** khi có bài mẫu, trước đó dùng **Mở sổ từ vựng** | Cho xem từ, một câu ví dụ, nút tự đánh giá và lần ôn tiếp theo. Bìa phải đọc ra mục đích học tiếng Anh khi thu nhỏ |
| **Happy Meal** | **Chọn món theo ngân sách** | Đưa ra một gợi ý với 35.000 đồng, khu vực, ngày xác minh giá và lối báo quán đã đổi giá. Tách giá minh họa trong Labs khỏi dữ liệu thật |
| **Make Tour Plan** | **Mở lịch trình mẫu** khi sẵn sàng | Giữ bìa đầu. Mẫu một ngày ở Đà Lạt có giờ, chi phí và một lần đổi địa điểm. Cho khách sửa bản sao |
| **Money Management** | **Xem tháng chi tiêu mẫu** | Dữ liệu giả lập, có nút đặt lại. Chỉ cách tìm khoản vượt ngân sách, giải thích dữ liệu ở đâu trước khi người dùng nhập số thật |
| **Remote & Intern Finder** | **Tìm vị trí thực tập** | Cho thấy nguồn tin, ngày cập nhật, cách xử lý tin hết hạn. Thay “ATS ✓ chống lừa đảo” bằng giải thích đúng điều huy hiệu đã kiểm tra. Bỏ khẳng định nếu chưa xác minh |
| **Desktop Pet** | **Xem pet hoạt động** rồi **Tải cho Windows** | Đoạn quay có kích thước pet thật bên cửa sổ làm việc. Nêu cách tạm ẩn, tắt tự khởi động và mức tài nguyên khi nghỉ nếu đã đo |
| **Motion Control Studio** | **Xem điều khiển bằng tay** | Hiển thị đồng thời tay và con trỏ. Nêu yêu cầu camera, nút dừng nhanh và điểm khác giữa hai gói tải. Chỉ ghi xử lý tại máy theo hành vi đã kiểm tra |
| **Voice Studio** | **Nghe trước và sau** | Hai đoạn cùng câu, cùng âm lượng tham chiếu, chủ động bấm nghe. Dùng bản ghi có quyền sử dụng. Ghi rõ gói đã kèm runtime |
| **HORIZON: Somewhere Away** | **Xem chuyến tàu 23 giây** | Giữ bìa đầu, dùng video hiện có. Cho thấy bàn học, cảnh ven biển, âm thanh khi khách bật và cấu hình máy đã thử |
| **ECLIPSE: Ascension** | **Xem một pha cướp đòn** | Đoạn chơi liên tục từ né đòn tới trả đòn. Thêm phím điều khiển chính và một cấu hình tham khảo có số đo |
| **Night Bus Express** | **Xem giới thiệu** và **Cách mở bằng Studio** | Video hiện giới thiệu qua ảnh bìa. Khi có gameplay thật, quay một lần cả nhóm xử lý tình huống trên xe |
| **Night Shift Anomaly** | **Xem cách chơi** | Hai khung phòng trước và sau để khách tự tìm một điểm khác thường. Có mô tả chữ hoặc nút xem đáp án |
| **Draw & Weld Cart Survival** | **Xem từ nét vẽ đến xe chạy** | Minh họa ba bước vẽ, ghép, chạy thử. Link từ bản cập nhật 3.0 vào đúng ví dụ |
| **Ragdoll Delivery Chaos** | **Xem một lượt giao hàng** | Một đoạn hai người phối hợp khiêng hàng, vấp rồi sửa sai. Nêu số người và đường mở bản thử |

Những nút hứa mở mẫu, nghe hoặc xem gameplay chỉ nên xuất hiện khi đã có nội dung tương ứng. Hiện 6 app Web có link dùng thử, 6 dự án có link tải trực tiếp ở đầu trang. Our Little Universe và 4 game Roblox chưa có hai loại link đó. Giữ nguyên bìa Roblox. Trong thời gian chờ link chơi công khai, đưa cách mở tệp `.rbxlx` bằng Roblox Studio lên gần Mã nguồn.

### Làm hình ảnh có dấu tay người thiết kế

- **Thư kem** đã có chủ đề riêng. Muốn bớt cảm giác AI hơn nữa, ưu tiên chụp một phong bì thật, thắt nơ vải, viết tay bằng bút của Lâm rồi chụp dưới ánh sáng cửa sổ. Có thể giữ bìa local đến khi có ảnh thật. Không dùng thư, tên, ngày kỷ niệm hay ảnh cá nhân thật trong bản demo.
- **Ứng dụng** nên có một chi tiết trích từ giao diện thật. Ví dụ một từ tiếng Anh với câu dùng đúng ngữ cảnh, một ngày trên lịch trình hoặc đúng menu vòng tròn của PieWheel. Tránh chữ giả và giao diện minh họa không khớp app.
- **Game** giữ poster riêng, thêm khung hình đang chơi ngay sau bìa. Ghi đúng “video từ ảnh bìa”, “đoạn chơi thực tế” hoặc “bản dựng thử”.
- **Kiểm tra theo ngữ cảnh** ở thumbnail 160 px, thẻ 390 px và ảnh chia sẻ. Cho 5 người xem 3 giây rồi hỏi họ đoán app làm gì. Nếu đoán sai, sửa điểm nhận diện trước khi tăng màu và hiệu ứng.

## 06 · Xem lại, cập nhật và lý do quay lại

**Xem lại là nơi tìm lại dự án trên trình duyệt này.** Nút sao hoạt động như dấu trang. Người khác không xem được danh sách qua website. Khách không cần tài khoản. Chuyển trình duyệt, đổi thiết bị hoặc xóa dữ liệu trang có thể làm mất danh sách. Website hiện chưa có bình luận công khai.

| Thời điểm | Bản local đang làm | Điều nên chỉnh |
|---|---|---|
| Lần đầu mở | Có hướng dẫn và một dự án để thử lưu | Giữ ví dụ. Đưa câu “Chỉ lưu trên trình duyệt này” sát nút |
| Bấm sao | Trạng thái chuyển thành Đã lưu | Hiện xác nhận ngắn “Đã lưu PieWheel trên máy này” kèm **Mở Xem lại** và **Hoàn tác**. Đọc thông báo bằng công nghệ hỗ trợ |
| Chưa lưu nhưng từng xem | Nút chính luôn mở tab Đã lưu. Lịch sử giữ tối đa 8 dự án | Khi chưa lưu gì và có lịch sử, mở Đã xem. Ghi rõ cách tắt và xóa lịch sử |
| Quay lại sau bản mới | Có số cập nhật chưa đọc, mục đã lưu được xếp trước trong Tin mới | Tóm tắt cụ thể “PieWheel có 1 cập nhật” và đưa tới đúng phiên bản. Phân biệt thay đổi của dự án đã lưu với tin chung |
| Mở tin | Có nút Đã đọc và đánh dấu tất cả | Cho thấy phiên bản, ngày, thay đổi có ích và đường thử. Tránh tự đánh dấu đã đọc chỉ vì mở bảng |
| Không cho lưu dữ liệu | Có thông báo khi không lưu được lâu dài | Hiện cảnh báo ngay gần nút vừa bấm. Khi xóa cả danh sách cần có xác nhận rõ phạm vi |

Nếu 5 người thử vẫn hiểu “Xem lại” là bình luận hoặc lịch sử trình duyệt, thử nhãn **Đã lưu** kèm dòng phụ **Dự án bạn đánh dấu trên máy này** trong bảng. Hỏi họ giải thích lại trước khi đổi tên thêm lần nữa.

### Tách góp ý khỏi đánh dấu cá nhân

Trong Nhật ký, chọn một ý tưởng chỉ ghi lựa chọn ở máy. Nút Soạn email mở bản nháp và người dùng còn phải gửi trong ứng dụng mail. Sao chép nội dung cũng chưa chuyển gì cho tác giả. Đặt tên **Đề xuất qua email**, trạng thái **Đã chọn trên máy này. Mở email và nhấn Gửi để Lâm nhận được.** Cho hiện địa chỉ để tự gửi nếu máy chưa cài ứng dụng mail.

### Một lịch cập nhật đủ nhẹ để duy trì

- **Khách vừa rời trang** có thể lưu dự án, sao chép link tới đúng Lab hoặc theo dõi RSS đang có. Chỉ mời một hành động ở thời điểm phù hợp.
- **Khách đã quay lại** thấy một thay đổi có ích. Ví dụ minh họa “Bộ thẻ tuần này có 5 từ về phỏng vấn” kèm **Ôn ngay**. Khi không có gì mới, hiện **Tiếp tục với StudyOS** nếu lịch sử đang bật.
- **Mỗi lần phát hành** viết một câu “Bạn làm được gì mới”, một ảnh hoặc ví dụ và link trực tiếp. **Mỗi tháng** chọn một quyết định kỹ thuật đáng kể để viết hậu trường. Không gắn nhãn mới theo thời gian giả.
- Thử một chủ đề học tập trong bốn tuần trước. Theo dõi khách có dùng lại, chủ đề nào được yêu cầu và thời gian tác giả phải bỏ ra. Nếu tốn nhiều công mà ít người dùng lại, quay về lịch phát hành theo sản phẩm.

## 07 · Từng tab nên có một việc rõ ràng

| Khu vực | Điều nên phát huy | Thay đổi cụ thể |
|---|---|---|
| **Nhật ký** | Quỹ đạo mốc thời gian, RSS, bộ lọc và lộ trình | Ở 390 px trang dài khoảng 12.245 px. Đặt 3 thay đổi đáng thử đầu tiên, thêm nhảy theo tháng, thu tháng cũ và mở đúng phần khi có link trực tiếp |
| **Devlog** | Ba câu chuyện PieWheel, StudyOS và Happy Meal | Dùng tên **Hậu trường** nhất quán trên giao diện tiếng Việt. Nhật ký giải thích điều gì thay đổi, Hậu trường kể vì sao chọn cách đó. Nối trực tiếp từng bài với demo |
| **Công cụ** | Bản đồ sao, học vấn, kinh nghiệm, thiết lập và công nghệ sử dụng | Nhãn dễ khiến người xem tưởng đây là kho tiện ích. Thử **Về mình** trên thanh menu, giữ URL `/uses/` và tiêu đề phụ “Công cụ mình dùng”. Đặt liên hệ sau minh chứng năng lực |
| **Labs** | Sóng tín hiệu và bốn tương tác khác nhau | Trên điện thoại, nhảy vào đúng thử nghiệm từ trang sản phẩm. Sau khi hoàn thành, hiện một bước tiếp theo liên quan đến kết quả |
| **Xem lại** | Chòm sao và trạng thái riêng trên máy | Mỗi điểm tương ứng một dự án đã lưu nếu khả thi. Danh sách chữ vẫn là cách thao tác đầy đủ. Tránh phần minh họa chiếm chỗ khi chỉ có một mục |
| **404** | “Lạc quỹ đạo” và đường về trang chủ | Bổ sung lối vào danh mục và Labs, tự chọn VI hoặc EN theo đường dẫn. Duy trì URL đúng khi chạy dưới `/DevOrbit/` |

### Labs là nơi nên đầu tư sáng tạo tiếp theo

| Trải nghiệm | Dấu hiệu thị giác riêng | Sau thao tác đầu | Cách thử khả năng quay lại |
|---|---|---|---|
| PieWheel | Mặt số tròn, vùng lệnh đang chọn, văn bản trước và sau | Hiện kết quả thực sự và liên kết tải đúng hệ điều hành | Cho chọn một nhóm lệnh dành cho người viết hoặc lập trình |
| Happy Meal | Phiếu gọi món, dòng giá, điểm nhấn màu ấm | “Đổi món” và “Xem địa điểm trong Happy Meal” | Thử một lựa chọn ăn chay hoặc món theo khung giờ. Ghi giá minh họa |
| StudyOS | Thẻ giấy, mép chồng, thanh tiến độ ngắn | Tóm tắt từ chưa nhớ, chuyển tới bộ ôn | Thử một bộ 5 từ mới mỗi tuần, có thể mở lại bộ tuần trước |
| Bắt tín hiệu | Một vùng bấm lớn như đèn báo với chữ trạng thái | Sau 5 lượt hiển thị trung vị và kết quả từng lượt | So với lần trước trên cùng máy nếu được phép lưu. Có nút xóa kỷ lục |

Màu cần đi kèm hình dạng, chữ và phản hồi. Mỗi màn chỉ có một chuyển động chính. Cho phép thao tác bằng nút và phím. Thử nghiệm phản xạ nên dừng khi mất focus, hủy lượt khi đổi tab và có cách thoát nhanh.

Nếu muốn nối với [danh sách dự án mới](./GOI-Y-DU-AN.md), mình chọn **Khớp ảnh** làm Lab tiếp theo sau đợt thử trên. Dùng hai danh sách tên tệp giả để khách ghép ảnh đã chọn với ảnh gốc, phát hiện mục thiếu và tải kết quả. Bản thử có thể chạy tại máy, không cần nhận ảnh cá nhân. Chỉ làm khi có người chụp ảnh sẵn sàng thử quy trình thật.

## 08 · Thương hiệu cá nhân và tuyển dụng

Lợi thế riêng của Lâm là làm được cả ứng dụng học tập, tiện ích desktop, game và trải nghiệm mang tính cá nhân. Hãy chứng minh chiều sâu bằng hai câu chuyện có thể kiểm tra ngay từ đầu trang.

- **PieWheel** trình bày thao tác cũ, lý do chọn menu hướng tâm, cách xử lý khi chọn nhầm, sự khác biệt giữa Windows và macOS. Cho thử trực tiếp rồi dẫn tới mã công khai hoặc đoạn quay.
- **StudyOS** trình bày một buổi ôn khi mất mạng. Ghi rõ dữ liệu nào vẫn truy cập được và cách kiểm tra sau khi có mạng. Chỉ nêu kết quả đã tái hiện.
- **Bài thứ ba** chọn một game nếu nhắm vị trí game developer, hoặc Motion Control Studio nếu nhắm phần mềm desktop. Mỗi bài nên có vai trò cá nhân, giới hạn, một quyết định khó, kết quả và điều sẽ làm khác ở lần kế.
- **Về mình** đặt vai trò muốn hướng tới, việc thực sự đã làm và cách liên hệ ở đầu. Giữ đủ chữ Email, Facebook, GitHub. Có thể giữ `#ve-minh` làm tóm tắt và dẫn tới `/uses/` để xem hồ sơ đầy đủ.
- **CV** hiện chỉ nên có đường tắt Về mình. Khi CV đã hoàn chỉnh, thêm **Xem CV** ngay cạnh liên hệ, có bản HTML dễ đọc trên mobile, lựa chọn tải PDF và ngày cập nhật. Tránh nút vô hiệu, trang trống và địa chỉ cá nhân không cần thiết.

## 09 · Riêng tư, khả năng tiếp cận và ngôn ngữ

### Ưu tiên bỏ từ khóa khỏi request thống kê

**Đã tái hiện bằng mô phỏng cô lập.** Với từng bản local và bản lưu Pages, mở trang chủ, gõ “IELTS”, bấm Linh & Lâm. Trình duyệt giữ `?q=IELTS` trong địa chỉ trang trước. Hàm `countView()` ở `apps/public/public.js` dùng toàn bộ `document.referrer` làm tham số `r`. Request xem trang chi tiết chứa từ khóa khi tùy chọn chia sẻ tương tác vẫn đang tắt.

Hai lần mô phỏng đều dùng tệp tại máy và chặn mọi request ra ngoài. Kết quả xác nhận nội dung request được tạo. Chưa biết bên nhận có lưu gì hay đã từng nhận truy vấn nào của khách thật.

1. Bỏ `r` nếu không cần biết nguồn truy cập. Nếu cần, bỏ nguồn nội bộ và chỉ giữ tên miền bên ngoài sau khi xử lý URL hợp lệ. Khi lỗi, bỏ trường này.
2. Kiểm tra cả trường tiêu đề, URL sự kiện và header giới thiệu trang. Thử từ khóa giả có dấu, ký tự đặc biệt và link chứa tham số. Đảm bảo dữ liệu thử không xuất hiện ở bất cứ trường nào gửi đi.
3. Phân biệt rõ đếm lượt mở trang với chia sẻ tương tác tự chọn. Hiện `data-gc` có trong cả hai bản, còn thống kê tương tác bổ sung khởi đầu ở trạng thái tắt. Duy trì việc tôn trọng DNT/GPC. Cho khách biết cách tắt cả hai loại.
4. Thử lại với trạng thái mặc định, đồng ý, rút đồng ý, DNT, GPC và lưu trữ bị chặn. Giữ thao tác xem, lưu, sao chép và mở demo hoạt động độc lập với thống kê.

### Bàn phím và màn hình nhỏ

- **Lỗi tái hiện được.** Khi Tab qua dải tên ở 390 px, Happy Meal trải từ x = 360 tới 484 px trong vùng nhìn thấy kết thúc ở x = 372 px. Chỉ khoảng 12 px của nút lọt vào khung. Tên nằm ngoài vùng đọc. Đây là vấn đề sử dụng bàn phím. Cần đánh giá riêng trước khi kết luận vi phạm tiêu chí [W3C về focus bị che](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).
- Thanh đầu trang khi cuộn ở 390 px ẩn Công cụ và EN. Giữ lối mở hai mục trong menu phụ hoặc cho thanh đầy đủ xuất hiện lại khi cuộn lên. Kiểm tra focus khi thu thanh, đóng Xem nhanh, thoát thư viện và tắt lightbox.
- Kiểm tra màu chữ phụ, badge thử nghiệm, đường viền focus trên cả hai nền, chế độ tương phản cao, zoom 200%, kích thước chữ lớn và VoiceOver hoặc NVDA. Không dùng màu làm tín hiệu duy nhất. Tránh để chuyển động cản đọc.
- Khi tắt JS vẫn thấy 15 thẻ danh mục cùng vùng Nổi bật. Labs báo cần JS và có link xem sản phẩm. Giữ đường dẫn tĩnh tới dự án, bản tải, nội dung thay thế video và liên hệ khi script lỗi.

### SEO, chia sẻ và tiếng Anh

Cả 50 trang trong sitemap local đều có một H1, canonical trỏ về chính trang, ba thẻ hreflang và JSON-LD. Các thẻ ảnh đều có thuộc tính alt. Kiểm tra này xác nhận cấu trúc. Cần đọc nội dung alt và đối chiếu từng cặp bản dịch để đánh giá chất lượng.

- Trên bản EN của [Voice Studio](https://thanhlampro1012.github.io/DevOrbit/en/p/voice-studio/) và [Motion Control Studio](https://thanhlampro1012.github.io/DevOrbit/en/p/motion-control-studio/) còn nhãn ZIP như “chạy ngay, kèm sẵn” và “giải nén chạy ngay”. Tách yêu cầu runtime và loại gói thành dữ liệu có bản dịch riêng.
- Duy trì liên kết VI ↔ EN ở cả hai đầu và kiểm tra đúng trang tương ứng theo [hướng dẫn bản địa hóa của Google](https://developers.google.com/search/docs/specialty/international/localized-versions). Khi đổi ngôn ngữ giữa trang dài, cố giữ đúng phần đang xem.
- Trang chủ, Công cụ và Nhật ký dùng chung ảnh chia sẻ Our Little Universe. Labs và Devlog dùng ảnh ECLIPSE. Nên làm ảnh Open Graph riêng cho từng loại trang bằng chính hình hành tinh, quỹ đạo, sóng tín hiệu và tên mục. Giữ ảnh từng app trên link app.
- Mỗi bài Hậu trường nên có tiêu đề riêng để chia sẻ. Trước mắt dùng link thẳng tới mục hiện có. Tách trang khi bài viết đủ sâu. Rà mô tả và dữ liệu cấu trúc để phản ánh đúng bản công khai, bản cần Studio và dự án riêng.

## 10 · Hiệu năng, code và vận hành

### Số đo ban đầu trên Edge local

Một lượt mở mới cho từng trang ở 390 × 844, chế độ giảm chuyển động, chặn request ngoài, đọc sau sự kiện tải khoảng 650 ms. Đơn vị KiB, dựa trên `decodedBodySize` của tài liệu và tài nguyên đã tải. Số này phản ánh nội dung trước nén. Tốc độ mạng thật, FPS và mức tiêu thụ pin cần phép đo khác.

| Trang | Tổng KiB | CSS KiB | JS KiB |
|---|---|---|---|
| Trang chủ | 296,8 | 110,0 | 69,9 |
| PieWheel | 294,2 | 110,0 | 54,7 |
| Our Little Universe | 266,3 | 110,0 | 54,7 |
| Nhật ký | 250,8 | 110,0 | 54,7 |
| Hậu trường | 221,5 | 110,0 | 54,7 |
| Labs | 199,9 | 115,3 | 59,2 |
| Công cụ | 194,5 | 110,0 | 54,7 |

Trang chủ có khoảng 97,9 KiB HTML, 110,0 KiB CSS và 19,0 KiB WebP trong lượt đo này. HTML và CSS cộng lại chiếm khoảng 70%. Trang tĩnh và ảnh nhiều kích thước là nền tốt. Dung lượng chung chưa cho biết bao nhiêu CSS thực sự thừa.

| Thứ tự | Việc kỹ thuật | Cách quyết định giữ thay đổi |
|---|---|---|
| 1 | Đo CSS được dùng trên từng loại trang, cả hai theme, menu mở, dialog, trạng thái lỗi, bàn phím và bản in | Chỉ tách phần riêng đủ lớn khi đo cả lần tải đầu và chuyển trang có cache đều hợp lý |
| 2 | Rà dữ liệu lặp giữa hai thẻ ghim, danh mục, tìm kiếm, Xem lại và gallery | So byte HTML và số phần tử. Giữ nội dung tĩnh khi JS lỗi, URL lọc và nút Back |
| 3 | Giữ `catalog.js` cho trang cần danh mục và `labs.js` cho Labs. Kiểm tra tài nguyên nào chạy trước tương tác | Mở trang phụ không tải mô phỏng ngoài nhu cầu. Xác nhận bằng Network và test khi script lỗi |
| 4 | Đo riêng hành tinh, nền sao, ánh sáng, blur và các cảnh nhỏ khi cuộn | Giữ chuyển động nổi bật. Khi máy chậm, hạ mật độ sao và độ phân giải canvas, dùng ảnh tĩnh khi giảm chuyển động. Kiểm tra tab ẩn và khi quay lại |
| 5 | Soát ảnh đúng kích thước hiển thị, khai báo kích thước khung, trì hoãn video tới khi bấm | Nếu đưa bìa lên đầu, đo lại phần tử LCP trước khi đổi ưu tiên tải. Đừng preload toàn bộ gallery |
| 6 | Lập danh sách CSS, JS, media nghi dư và chủ sở hữu từng tệp | Kiểm tra tham chiếu từ dữ liệu, HTML sinh ra, EN, RSS, chia sẻ và test trước khi quyết định xóa. Tách bằng chứng trong dist khỏi mã nguồn |

**Ngưỡng theo dõi trên người dùng thật** theo [web.dev về Core Web Vitals](https://web.dev/articles/vitals) là LCP ≤ 2,5 giây, INP ≤ 200 ms và CLS ≤ 0,1 ở phân vị 75, xem riêng mobile và desktop. Chưa có dữ liệu thực địa để chấm đạt.

**Bài kiểm tra máy yếu đề xuất** gồm một điện thoại Android cấu hình thấp thật, một laptop dùng GPU tích hợp và mô phỏng CPU chậm để so sánh lặp lại. Mỗi cấu hình chạy 5 lần tải mới và tải lại. Cuộn qua hai bìa, gõ tìm, đổi tab, mở Labs, chơi 30 giây, ẩn tab rồi quay lại. Ghi trung vị, lượt chậm nhất, tác vụ dài và độ phản hồi. So cả chuyển động đầy đủ lẫn chế độ nhẹ.

### Trước mỗi lần phát hành

- Admin nên cảnh báo nếu dự án đã phát hành mà chưa có cách tiếp cận, bản tải thiếu yêu cầu máy, thiếu bản dịch, dữ liệu đã cũ hoặc ảnh chứa thông tin riêng. Cho phép khai báo rõ “chỉ giới thiệu”.
- Tách bản nháp, bản local đã kiểm và bản Pages bằng mã phiên bản dễ đối chiếu. Đồng bộ số liệu trong HANDOFF với báo cáo sinh từ bản dựng. Tránh chép cố định số test và số bản cập nhật vào nhiều nơi.
- Giữ kiểm tra checksum, link, build, lint, bộ test hiện có và ảnh đối chiếu hai ngôn ngữ. Với bước đóng gói Windows, tiếp tục xác minh tệp đích trước khi phát hành. Lưu đường quay về bản đã duyệt.
- Kiểm tra sau phát hành bằng URL thật cho Trang chủ, Our Little Universe, một demo, một bản tải, một game Roblox, Labs, EN, RSS, 404. Xem cả ảnh chia sẻ và cache. Không tự đẩy bản mới chỉ vì QA local đạt.

## 11 · Lộ trình 7, 30 và 90 ngày

Các mốc dưới đây là thứ tự triển khai đề xuất cho một người. Thời gian thực tế phụ thuộc tư liệu quay màn hình, bản CV và khả năng mời người dùng thử.

| Đợt | Làm gì | Điều kiện đi tiếp |
|---|---|---|
| Ngày 1–2 | Lọc nguồn truy cập, kiểm tra request, sửa đích nút chính, thêm nút xem ảnh mẫu riêng tư và xử lý focus | Không còn truy vấn trong request giả lập. Đi bằng bàn phím tới đúng thẻ đầu và xem được mẫu |
| Ngày 3–7 | Dùng chung từ khóa, sửa lọc mobile, thêm đường Về mình, phân biệt cách tiếp cận 17 dự án, làm rõ Lưu và email | Thử 22 cụm cũ cùng nhóm không liên quan. Không thất lạc dự án ghim. Mời 5 người thực hiện bài thử bên dưới |
| Tuần 2 | Thiết kế lại phần đầu theo kết quả thử, nối PieWheel với Labs và hoàn thiện trang giới thiệu cá nhân | Khách mở được một trải nghiệm và hiểu vai trò của tác giả |
| Tuần 3–4 | Viết hai bài chi tiết, hoàn thiện nhãn tải EN, ảnh chia sẻ riêng, cập nhật đúng dự án đã lưu và kiểm thử máy yếu | Có ví dụ kiểm chứng cho từng bài. So sánh hiệu năng trước và sau trong cùng điều kiện |
| Tháng 2 | Chạy thử một chủ đề Labs theo tuần, thu thập góp ý qua email, theo dõi trở lại nếu có dữ liệu tự nguyện | Xác định được điều khách chủ động quay lại dùng hoặc lý do họ bỏ dở |
| Tháng 3 | Mở rộng một hướng hiệu quả nhất, cân nhắc Khớp ảnh hoặc một bài kỹ thuật game. Đưa CV lên khi đã có bản hoàn chỉnh | Có nhóm thử cụ thể và tác vụ lặp lại được. Nếu thiếu bằng chứng, cải thiện sản phẩm sẵn có trước |

### Thử nhanh với 5 người chưa từng vào trang

Mời hai sinh viên, một người dùng công cụ desktop, một người chơi game và một người từng xem hồ sơ tuyển dụng. Không giới thiệu cấu trúc trước. Cho họ thử trên máy quen dùng, ghi lần bấm đầu, chỗ dừng, thời gian và lời giải thích của họ. Đây là thử nghiệm định tính nhỏ.

| Yêu cầu dành cho người thử | Dấu hiệu thành công đề xuất |
|---|---|
| Xem trang 5 giây rồi kể lại | Ít nhất 4/5 người nói đúng tên tác giả hoặc lĩnh vực và nhớ một dự án |
| Tìm dự án hình lá thư và cho biết dùng thế nào | Ít nhất 4/5 người hiểu đây là dự án riêng và tìm được mẫu trong 15 giây |
| Tìm app học tiếng Anh mà không biết tên | Ít nhất 4/5 người tìm đúng Linh & Lâm trong 20 giây |
| Thử một tính năng mà không cài đặt | Ít nhất 4/5 người tạo được một kết quả trong 60 giây |
| Đánh dấu một dự án, đóng trang rồi tìm lại | Ít nhất 4/5 người mở đúng mục và nói được nơi lưu. Hỏi riêng xem ai có thể thấy nội dung này |
| Góp ý cho một tính năng | Người thử phân biệt được đã chọn, đã soạn và đã gửi. Dừng trước bước gửi email thật |
| Tìm một bằng chứng về kỹ năng và cách liên hệ | Người xem tuyển dụng nêu được phần Lâm thực hiện và tìm được liên hệ trong hai lần bấm |

### Đo điều gì để biết nên tiếp tục

- **Lần đầu** tính số phiên thử hoàn thành một Lab chia cho số phiên bắt đầu Lab đó. Nếu chỉ thu thập tổng sự kiện thì báo số lần bắt đầu và hoàn tất riêng. Không quy đổi thành số người.
- **Tìm kiếm** đếm số tình huống tìm đúng dự án trong bộ kiểm thử cố định. Nếu cần thống kê thực tế, chỉ đếm lượt có hoặc không có kết quả với sự đồng ý phù hợp. Không gửi nội dung tìm kiếm.
- **Quan tâm sản phẩm** tách lượt mở demo, tải, xem video và lưu. Một cú bấm tải chưa xác nhận ứng dụng đã được cài hoặc dùng thường xuyên.
- **Quay lại** hiện có sự kiện D0, D7 và D30 ở nhóm bật thống kê. So D7 của cùng nhóm ngày bắt đầu với D0 của nhóm đó sau khi đủ 7 ngày. Đây là trở lại đúng ngày thứ 7 trên trình duyệt còn lưu trạng thái. Không suy rộng thành tất cả người dùng hoặc bất kỳ ngày nào trong tuần.
- **Chất lượng phản hồi** đếm góp ý thực nhận mô tả một việc cụ thể. Một lần mở bản nháp email chưa đủ để tính là phản hồi.
- **Khi ít dữ liệu** báo số đếm và mẫu số, phỏng vấn ngắn người quay lại. Chưa nên chạy nhiều biến thể A/B hoặc gán phần trăm tăng trưởng cho thay đổi giao diện.

## 12 · Giữ, thu gọn và hoãn

| Giữ | Thu gọn hoặc bỏ khỏi vị trí hiện tại | Hoãn đến khi có nhu cầu |
|---|---|---|
| Our Little Universe đầu tiên, PieWheel kế bên, đủ tên liên hệ, bìa Roblox | Hai nút “Khám phá” cạnh nhau, dải tên lặp, số liệu chen trước bìa | Tài khoản, đồng bộ đa thiết bị, bình luận công khai |
| Chủ đề vũ trụ, cảnh riêng cho tab, giao diện sáng tối, hiệu ứng nhẹ | Bộ lọc trùng chữ, link lịch sử trong vùng tìm, các đoạn giới thiệu lặp nhau | Thêm nhiều hiệu ứng chạy liên tục, video tự phát, thay đồng loạt ảnh |
| Trang tĩnh, RSS, hai ngôn ngữ, Labs và Devlog | Nhãn “Bình chọn” dễ nhầm, hứa hẹn chưa chứng minh, đường tắt không dẫn đúng việc | Newsletter, chatbot, bảng xếp hạng công khai, CV trống và thêm nhiều tab |

**Điểm khác biệt nên đầu tư nhất** là cặp trải nghiệm “mở một lá thư” và “thử một cú rê chuột”. Một bên cho thấy gu thiết kế và cách tôn trọng dữ liệu riêng. Bên kia cho phép người xem kiểm chứng kỹ năng làm tương tác ngay trên trang.

### Đối chiếu kỹ thuật

Các đường dẫn bên dưới dành cho người tiếp tục công việc trên máy phát triển. Báo cáo và bằng chứng thử nghiệm không đi kèm website phát hành.

- Giao diện và tìm kiếm nằm trong `apps/api/public-site.js`, `apps/public/catalog.js`, `apps/public/public.js`.
- Lưu, lịch sử, góp ý và Labs nằm trong `apps/public/discovery.js`, `apps/public/labs.js`. Kiểm tra hiệu ứng ở `apps/public/sky.js`.
- Bằng chứng đợt này nằm tại `dist/devorbit-audit-2026-12-20/`, gồm `live/report.json`, `layouts.json`, `queries.json`, `focus.json`, `privacy-simulation.json`, `costs.json` và ảnh Edge.
- Đối chiếu bìa gần nhất ở `dist/ink-review/QA.md`. Số đo trong `dist/letter-review/QA.md` là mốc so sánh trước lượt thay bìa cuối.
