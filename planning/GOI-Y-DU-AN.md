# Sau 17 dự án DevOrbit, nên làm gì tiếp theo?

**Chọn theo người bạn có thể gặp trong tuần này.** Nếu tiếp cận được một câu lạc bộ truyền thông, hãy thử **Mượn theo bộ**. Nếu có bạn bè chụp kỷ yếu, thử **Khớp ảnh**. Nếu chưa có nhóm thử bên ngoài, hãy dùng bốn game Roblox để thử **So bản phát hành** ngay.

Đây là 18 đề xuất độc lập. Các mốc thời gian là ước tính cho một người làm khoảng 10–15 giờ mỗi tuần, chỉ tính bản thử. Các con số về lượt thử là ngưỡng gợi ý để ra quyết định, chưa phải dữ liệu người dùng.

## Những gì bạn đã có thể tận dụng

| Nhóm trong [DevOrbit](https://thanhlampro1012.github.io/DevOrbit/) | Kinh nghiệm có thể dùng lại | Kỹ năng nên thử thêm |
|---|---|---|
| StudyOS, Linh & Lâm · Từ vựng | Dữ liệu học tập, ôn lặp lại, hoạt động khi mất mạng | So sánh lịch thay đổi, kiểm tra dữ liệu nhập, thiết kế cho giáo viên |
| Happy Meal, Make Tour Plan, Money Management | Địa điểm, lập kế hoạch nhóm, ngân sách | Tối ưu lịch theo ràng buộc, phân quyền và xử lý nhiều người thao tác cùng lúc |
| Our Little Universe, Remote & Intern Finder | Nội dung riêng tư, album, luồng trạng thái, đồng bộ | Chia sẻ có thời hạn, nhật ký thay đổi, công cụ cho công việc thực tế |
| PieWheel, Desktop Pet | Phím tắt và trải nghiệm trên desktop | Công cụ làm việc với tệp, xử lý hàng loạt, hoàn tác an toàn |
| Voice Studio, Motion Control Studio | Âm thanh thời gian thực, nhận diện trên máy | Công cụ cho người dựng video, đồng bộ giữa các thiết bị, phần cứng |
| HORIZON và ECLIPSE | Godot, đồ họa, gameplay, trải nghiệm cảm xúc | Đo hiệu năng có thể lặp lại, thiết kế game hai vai trò khác nhau |
| Night Shift Anomaly, Night Bus Express, Draw & Weld Cart Survival, Ragdoll Delivery Chaos | Luau, vật lý và co-op | Plugin cho tác giả game, kiểm tra trước khi phát hành, công cụ tái hiện lỗi |

## Ba ý tưởng đáng thử đầu tiên

### 01 · Mượn theo bộ — PWA cho câu lạc bộ và phòng thiết bị

**Tình huống.** Nhóm đi quay trả túi máy ảnh. Người giữ kho thấy thân máy, ống kính và sạc, nhưng pin dự phòng vẫn nằm trong túi áo của một thành viên. Trên sổ, cả bộ đã được đánh dấu trả.

- **Bản thử trong 2–3 tuần.** Quét một mã QR trên túi để mở danh sách thành phần. Cho phép trả từng món. Phiếu còn mở đến khi đủ đồ, hoặc người phụ trách xác nhận ngoại lệ và ghi lý do. Chạy trước trên một điện thoại, dùng mã mượn thay cho danh sách thông tin cá nhân.
- **Kỹ năng mới.** Mô hình dữ liệu bộ và món, thiết kế trạng thái, IndexedDB, đồng bộ khi nối mạng lại. Bài khó tiếp theo là hai người cùng quét một món và hệ thống không ghi nhận trả hai lần.
- **Tìm người thử.** Nhờ một CLB ảnh, truyền thông hoặc phòng thực hành cho xem một lần bàn giao. Thử bằng QR giấy dán lên hai túi và một checklist trên điện thoại trước khi xây backend.
- **Quyết định.** Thử 10 lượt mượn/trả, tạo một tình huống cố ý thiếu pin bằng đồ mẫu. Chỉ mở rộng nếu người giữ kho tự dùng ở buổi sau và thao tác không lâu hơn cách cũ. Hoãn dashboard, mua sắm và quản lý tài sản toàn trường.
- **Tín hiệu.** Người dùng Snipe-IT đã đề nghị [đơn giản hóa mượn/trả trên điện thoại](https://github.com/grokability/snipe-it/issues/19419) và [quét hàng loạt](https://github.com/grokability/snipe-it/issues/11350). Việc thường thiếu phụ kiện ở CLB của bạn vẫn cần xác minh.

### 02 · Khớp ảnh — tiện ích Windows cho thợ ảnh kỷ yếu

**Tình huống.** Khách nhắn “lấy 0312, 0418 và tấm cuối giống ảnh 0730”. Hai máy ảnh đều sinh ra tên 0312. Một lần chọn nhầm có thể khiến thợ ảnh sửa sai cả buổi.

- **Bản thử trong 1–2 tuần.** Dán danh sách và chọn thư mục. Nhóm JPG và RAW theo mã, hiện ba nhóm khớp chắc chắn, trùng mã và chưa tìm thấy. Người dùng xác nhận trước khi xuất danh sách. Với “tấm cuối” hay hai máy trùng mã, luôn hỏi lại. Giữ nguyên file gốc.
- **Kỹ năng mới.** C# hoặc Rust, duyệt thư mục bất đồng bộ, chuẩn hóa tên tệp, tạo thumbnail theo nhu cầu, kiểm thử trường hợp mơ hồ. Không cần đọc nội dung ảnh để ghép mã ở bản đầu.
- **Tìm người thử.** Xin ba thợ ảnh danh sách mã đã ẩn danh và cấu trúc tên tệp mẫu. Dùng file giả để cài tình huống 0031 và 0310, JPG/RAW cùng tên, hai thư mục trùng mã. So đồng hồ với cách chọn tay của họ.
- **Quyết định.** Hướng tới không chọn nhầm file nào trong nhóm tự khớp và giảm ít nhất một nửa thời gian trên hai bộ ảnh. Chỉ làm tính năng chép file nếu người thử thực sự cần.
- **Tín hiệu.** Có [câu hỏi trực tiếp trên Adobe Community](https://community.adobe.com/questions-680/need-to-filter-all-photos-with-specific-filenames-based-on-client-picks-1651692). [Pixieset đã hỗ trợ danh sách tên file](https://help.pixieset.com/hc/en-us/articles/115003505192-Viewing-client-favorites-in-Lightroom). Điểm cần thử là xử lý tin nhắn lộn xộn, tên trùng giữa nhiều máy và làm việc offline.

### 03 · So bản phát hành — plugin Roblox Studio

**Tình huống.** Trước khi phát hành, Studio báo có tham chiếu tài nguyên đáng ngờ. Giữa hàng trăm đối tượng, tác giả cần biết thứ gì vừa thay đổi và nó nằm ở đâu.

- **Bản thử trong 2–3 tuần.** Chụp danh sách ID của Sound, ImageLabel và MeshPart kèm đường dẫn đối tượng. So với mốc do tác giả lưu, liệt kê mục mới, đổi hoặc mất và cho phép nhảy đến đối tượng. Tách rõ trạng thái “chưa kiểm tra” với “tải lỗi”. Không suy ra quyền sử dụng chỉ từ một ID.
- **Kỹ năng mới.** Plugin Luau, duyệt cây đối tượng, so sánh dữ liệu, xử lý đối tượng bị đổi tên hoặc chuyển thư mục, giao diện công cụ.
- **Tìm người thử.** Dùng bản sao cục bộ của bốn game Roblox trên DevOrbit. Tạo bộ thay đổi biết trước, quay video 30 giây tìm một âm thanh vừa đổi, sau đó mời hai tác giả game độc lập thử với dự án của họ.
- **Quyết định.** Tìm đúng cả 10 thay đổi giả lập, không báo thay đổi khi chạy hai lần trên cùng dữ liệu. Cần ít nhất một tác giả khác tự dùng trước bản cập nhật tiếp theo mới tính là có nhu cầu bên ngoài.
- **Tín hiệu.** [Tác giả game từng gặp cảnh báo chỉ có ID](https://devforum.roblox.com/t/unknown-asset-permission-requests-when-publishing-a-game/3969743). [Asset Failure Finder](https://devforum.roblox.com/t/plugin-asset-failure-finder/3441265) đã tìm tài nguyên tải lỗi. Điểm riêng của ý tưởng này là so hai lần phát hành và trả lời “lỗi mới xuất hiện ở đâu?”.

## Mười lăm hướng khác để chọn theo kỹ năng

### Công cụ học tập, dữ liệu và công việc

| Dự án | Người dùng và bản thử nhỏ nhất | Kỹ năng mới | Dấu hiệu đáng làm tiếp |
|---|---|---|---|
| **04 · Đổi phòng** · PWA · 1–2 tuần | Lớp trưởng tải lên hai bản lịch CSV của cùng một trường. Chỉ ra buổi vừa đổi giờ, phòng hoặc bị hủy. Xuất một ảnh tóm tắt cho nhóm lớp. | Ghép bản ghi, lịch lặp, xử lý tuần lẻ và ngoại lệ | Một lớp trưởng chủ động gửi bản so sánh ở lần đổi lịch thứ hai. [HCMUTE DSC đã hướng dẫn xuất lịch](https://hcmute-dsc.io.vn/blog/dua-thoi-khoa-bieu-len-google-calendar). Hãy tập trung vào sự thay đổi sau khi xuất. |
| **05 · Soát bảng trước khi gửi** · Web offline · 1 tuần | Ban tổ chức sự kiện nhập CSV. Báo mã trùng, số điện thoại có thể mất số 0 và ngày nhập mơ hồ. Hiện dòng cần xem, không tự đoán dữ liệu bị mất. | Parsing CSV, Unicode tiếng Việt, Web Worker, bộ test dữ liệu biên | Dùng bảng giả có 20 lỗi cài sẵn rồi thử với hai ban tổ chức. Họ có quay lại trước lần in thẻ sau? [Microsoft mô tả lỗi mất số 0](https://support.microsoft.com/vi-vn/excel/keeping-leading-zeros-and-large-numbers). |
| **06 · Chấm chung** · Web · 2–3 tuần | Hai trợ giảng chấm độc lập năm bài mẫu ẩn danh theo cùng thang điểm. Hệ thống chỉ ra tiêu chí khiến hai người lệch điểm nhất để cùng thống nhất. | Phân quyền, phiên bản thang điểm, thống kê mức đồng thuận | Nhờ một nhóm trợ giảng thử hai vòng. Họ có sửa cách diễn đạt ít nhất một tiêu chí rồi dùng lại không? |
| **07 · Bàn sửa** · Web mobile · 2 tuần | Tiệm sửa xe đạp hoặc thiết bị ghi nhận tình trạng khi nhận đồ, việc đã thống nhất và giờ hẹn. Khách dùng một link riêng có hạn để xem tiến độ. | Backend giao dịch, quyền truy cập từng phiếu, lịch sử chỉnh sửa | Thử tại một tiệm với 10 phiếu và đếm số lần khách phải nhắn hỏi trước và sau. Không thu ảnh cá nhân trong bản thử. |

### Âm thanh, hình ảnh và thiết bị

| Dự án | Người dùng và bản thử nhỏ nhất | Kỹ năng mới | Dấu hiệu đáng làm tiếp |
|---|---|---|---|
| **08 · Soi sub dọc** · Web local · 1–2 tuần | Người dựng video thả file SRT và video vào trình duyệt. Xem trước khung 9:16, đánh dấu phụ đề bị che, quá dài hoặc đọc không kịp. Cho chỉnh vùng che theo kênh. | Timecode, đo chữ, đồng bộ phát video, xử lý dấu tiếng Việt | Nhờ ba editor kiểm tra clip trước khi xuất. Đếm lỗi họ đồng ý cần sửa. [Subtitle Edit đã có thống kê](https://github.com/SubtitleEdit/subtitleedit/blob/main/docs/features/statistics.md), nên ưu tiên xem trực quan trên khung dọc. |
| **09 · Cắt lại đoạn này** · Windows · 2 tuần | Người quay tutorial bấm phím sau một lần nói vấp. Cuối buổi nhận danh sách đoạn cần xem lại, có vài giây trước và sau mốc, kèm lý do. Xuất CSV cho người dựng. | Đồng hồ đơn điệu, phím tắt toàn hệ thống, đồng bộ khi tạm dừng | Quay hai buổi 30 phút và đếm mốc người dựng thực sự dùng. [OBS đã có đánh dấu chương](https://obsproject.com/kb/hybrid-mp4), phần mới là gom lượt quay hỏng và ngữ cảnh trước mốc. |
| **10 · Đèn lên sóng** · Điện thoại cũ, sau đó ESP32 · 2–4 tuần | CLB livestream đặt điện thoại cạnh mỗi máy quay. Màn hình báo bằng màu lẫn chữ máy nào đang phát, máy nào sắp vào, có cảnh báo khi mất kết nối. | WebSocket, trạng thái thời gian thực, mạng LAN, firmware | Chạy thử trong một buổi tổng duyệt có hai camera. Chỉ mua phần cứng nếu đội quay muốn dùng ở buổi sau. |
| **11 · Bưu thiếp giọng nói** · PWA · 1–2 tuần | Gia đình ghép một tấm ảnh với 30 giây kể chuyện của ông bà. Xuất thành một trang ngoại tuyến có chữ lớn, nút nghe và bản chép lời tự nhập. | Ghi và nén âm thanh, đóng gói offline, thiết kế cho người lớn tuổi | Thử gửi cho hai gia đình. Người nhận có tự mở, nghe và tạo được tấm thứ hai? Xin phép người được ghi âm, lưu trên máy theo mặc định. |

### Công cụ cho lập trình viên

| Dự án | Người dùng và bản thử nhỏ nhất | Kỹ năng mới | Dấu hiệu đáng làm tiếp |
|---|---|---|---|
| **12 · Đường Tab** · Playwright CLI · 1–2 tuần | Chạy cùng một chuỗi phím trên hai phiên bản website. Ghép ảnh các điểm focus theo thứ tự và khoanh nơi focus biến mất, bị che hoặc nhảy khỏi dialog. | Kiểm thử giao diện, accessibility, so sánh ảnh và DOM | Tạo ba lỗi có chủ ý trên bản mẫu DevOrbit. Đưa báo cáo cho một frontend dev và xem họ có tìm được lỗi mà không cần gọi bạn. [Playwright cũng khuyến nghị kết hợp đánh giá thủ công](https://playwright.dev/docs/accessibility-testing). |
| **13 · Cân trang theo PR** · CLI + GitHub Actions · 1–2 tuần | Khi pull request làm nặng một trang, chỉ ra tệp nào tăng và trình duyệt ở 390 px đã chọn ảnh nào. Xuất bảng chênh lệch theo URL. | CI/CD, đo tài nguyên, kiểm soát nhiễu khi benchmark | Dùng hai bộ bìa DevOrbit làm mẫu và tái hiện lỗi tải nhầm ảnh lớn. Sau đó thử trên một repo khác. [web.dev giải thích cách đặt ngân sách hiệu năng](https://web.dev/articles/performance-budgets-101). |
| **14 · Phút giật hình** · Godot addon · 2–3 tuần | Tác giả game chạy lại một đường camera cố định trên hai bản build. Báo đoạn nào chậm đi và kèm ảnh cảnh tại mốc đó. | Đo thời gian khung hình, tái hiện cùng điều kiện, biểu đồ phân vị | Thử ở HORIZON và ECLIPSE với một cảnh cố ý thêm hiệu ứng nặng. Kiểm tra xem ba lượt chạy có cùng khoanh đúng đoạn. [Godot đã có profiler](https://docs.godotengine.org/en/4.8/tutorials/scripting/debug/the_profiler.html), phần mới là cảnh thử lặp lại giữa các bản build. |

### Cộng đồng, hoạt động nhóm và game

| Dự án | Người dùng và bản thử nhỏ nhất | Kỹ năng mới | Dấu hiệu đáng làm tiếp |
|---|---|---|---|
| **15 · Sân lẻ** · PWA · 2 tuần | Chủ sân cầu lông có 11 người và hai sân. Một người về sớm, một người muốn nghỉ. Xếp lại lượt kế, giữ kết quả cũ và giải thích ai được ưu tiên vì đã chờ lâu. | Tối ưu theo ràng buộc, mô phỏng và kiểm thử tính công bằng | Cho hai nhóm thử ba buổi. Ghi số lần chủ sân phải sửa đề xuất. [Vmito đã hỗ trợ xoay tua](https://vmito.com/vi/about), nên thử tình huống thay người giữa buổi trước. |
| **16 · Đổi ca** · Web mobile · 2–3 tuần | Một quán cà phê nhỏ muốn đổi ca nhưng vẫn cần người biết mở quán. Cho nhân viên đề nghị đổi, kiểm tra trùng lịch và chờ quản lý duyệt. | Giao dịch, chống duyệt trùng, quyền theo vai trò | Nhờ một quản lý phát lại năm lần đổi ca cũ bằng tên giả. Nếu đa số chỉ cần nhắn một câu, dừng ở bản mẫu. |
| **17 · Tới lượt** · PWA qua QR · 1–2 tuần | Gian chụp ảnh tại hội chợ trường phát số bằng QR. Khách thấy còn mấy lượt, người trực gọi số tiếp theo hoặc cho khách vắng mặt quay lại. | Hàng đợi, sự kiện thời gian thực, khôi phục khi mất mạng | Dùng ở một gian hàng trong 30 phút. Đếm khách phải quay lại hỏi số hoặc bị cấp trùng. Không yêu cầu cài app hay nhập số điện thoại. |
| **18 · Sóng cuối phố** · Game web hai người · 3–4 tuần | Một người nghe tín hiệu từ các cửa hàng trong đêm mưa, người kia chỉ thấy sơ đồ hẻm. Cả hai phải mô tả manh mối cho nhau để giao đúng kiện hàng trong ba phút. Mỗi âm thanh có gợi ý chữ tương đương. | Thiết kế thông tin bất đối xứng, đồng bộ hai máy, âm thanh không gian | Làm một màn bằng giấy và ba đoạn âm thanh trước. Nếu ít nhất ba trong năm cặp xin đổi vai chơi lại, mới xây phòng online và thêm bản đồ. |

## Kế hoạch thử trong bảy ngày

1. **Ngày 1.** Chọn một ý tưởng mà bạn có thể tìm được ba người đang làm việc đó. Nếu không tìm được, đổi nhóm người dùng trước khi chọn công nghệ.
2. **Ngày 2.** Nhờ họ kể lần gần nhất gặp vấn đề và cho xem cách họ giải quyết bằng dữ liệu mẫu đã ẩn danh. Ghi số bước, thời gian và lỗi hay gặp.
3. **Ngày 3.** Làm thử bằng giấy, bảng tính hoặc một màn hình. Tạo một ca khó, chẳng hạn thiếu pin, trùng mã ảnh hoặc đổi tên đối tượng.
4. **Ngày 4–5.** Viết đúng một luồng hoàn chỉnh từ dữ liệu đầu vào tới kết quả. Cho phép kiểm tra và sửa trước khi xác nhận. Chưa cần gói trả phí hay hệ thống tài khoản nếu thử được trên một máy.
5. **Ngày 6.** Đưa máy cho người dùng tự thao tác. Ghi chỗ họ dừng và câu họ hỏi. Chỉ hỗ trợ khi họ thật sự kẹt.
6. **Ngày 7.** So với cách cũ và hẹn đúng lần họ cần dùng tiếp. Nếu công việc diễn ra hàng tuần, đợi đến buổi tiếp theo để kiểm tra việc quay lại.

**Câu hỏi mở đầu** — “Lần gần nhất bạn làm việc này là khi nào? Bạn có thể cho mình xem từng bước bằng một ví dụ đã bỏ thông tin riêng tư không? Đoạn nào mất công nhất?”

**Đưa lên DevOrbit khi có bằng chứng.** Quay một video ngắn cho thấy cách cũ, cách mới và một ca khó. Ghi rõ số người thử, thiết bị, thời gian trước và sau. Nếu chỉ có dữ liệu mô phỏng, ghi rõ điều đó. Các nguồn ở trên chứng minh vấn đề hoặc giải pháp tương tự đã được nhắc tới, còn nhu cầu sử dụng sản phẩm của bạn phải được kiểm tra riêng.
