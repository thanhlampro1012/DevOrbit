# DevOrbit · Đánh giá lần 2 và kế hoạch cải tiến 26/12/2026

**Quyết định đề xuất** — Giữ bản đang phục vụ khách. Sửa độ tin cậy của Release Watch và bộ test trên dữ liệu thật trước lần đăng tiếp theo. Sau đó thử quản lý ba project và tổ chức pilot. Kế hoạch có điều kiện nghiệm thu ở mục 7, lệnh kiểm tra ở mục 8.

**Lý do đổi ưu tiên.** Một phép thử giữ nguyên changelog PieWheel 2.9.2 nhưng đổi bảng tải thành 2.9.1 trong bộ nhớ. Release Watch vẫn báo `up-to-date`. Khi mô phỏng 24/24 repo trả lỗi 503, báo cáo vẫn ghi mọi sản phẩm đã khớp. Bản tải PieWheel thật đã được đối chiếu riêng và đúng 2.9.2. Hai phép thử trên cho thấy giới hạn của công cụ.

[Website](https://thanhlampro1012.github.io/DevOrbit/) · [Source c1b6a74](https://github.com/thanhlampro1012/DevOrbit/tree/c1b6a74) · [CI](https://github.com/thanhlampro1012/DevOrbit/actions/runs/51880174073) · [Pages e444185](https://github.com/thanhlampro1012/DevOrbit/actions/runs/51880243887)

**Phạm vi** — Đánh giá tại commit `c1b6a74`, Pages `e444185`. Đã kiểm lại CI trên Windows, manifest live, smoke, dữ liệu đã duyệt, backup, DOM và các tình huống lỗi giả lập. Không có thay đổi ứng dụng hoặc phát hành mới trong lần đánh giá này.

### Tự chấm chất lượng báo cáo lần đầu

Thang 0–2 cho từng tiêu chí. 0 là thiếu, 1 là đã có nhưng thiếu bằng chứng hoặc bước nghiệm thu, 2 là đủ để kiểm lại trong phạm vi đã nêu. Điểm này đánh giá **báo cáo**, tách khỏi mức hoàn thành của dự án.

| Tiêu chí | Điểm | Nhận xét và phần bổ sung |
|---|---:|---|
| Xác định đúng bản được đánh giá | 2/2 | Có commit, artifact và đối chiếu remote. Lần này kiểm lại manifest và 27 cặp revision/hash |
| Bao quát sản phẩm | 2/2 | Đã có đủ 27 dòng và hành động cụ thể. Giữ bảng ở mục 5 |
| Chứng minh kết luận bằng đối chứng | 1/2 | Mới đối chứng Celestia, chưa kiểm parser với HTML thật. Bổ sung lỗi phiên bản, lỗi HTTP và kiểm tra backup trong RAM |
| Tách dữ liệu quan sát khỏi nhận định | 1/2 | Điểm UI, kiến trúc và Analytics trước đó thiếu thang đo rõ. Tách kết quả kỹ thuật khỏi thiết bị thật và người thật |
| Khả năng dùng làm kế hoạch | 1/2 | Có mốc thời gian, chưa chỉ rõ việc nào chặn quyết định nào. Bổ sung thứ tự, điểm dừng, test và bằng chứng cần lưu |
| **Tổng** | **7/10** | Thiếu sót ảnh hưởng lớn nhất là tin vào kết quả Release Watch mà chưa kiểm nó đọc được phiên bản tải hay không |

### Chấm lại theo quyết định cần đưa ra

Mỗi hàng đánh giá một mục tiêu riêng. Không cộng các tỷ lệ có mẫu số khác nhau thành một điểm chung.

| Quyết định | Bằng chứng lần 2 | Kết luận |
|---|---|---|
| Tiếp tục chia sẻ bản hiện tại | 27/27 revision và hash khớp, 70/70 URL có trong sitemap, 210/210 lượt kiểm bố cục cơ bản đạt | **Đạt** trong phạm vi web đã kiểm |
| Dùng Release Watch để xác nhận file tải đúng phiên bản | 0/6 sản phẩm có bản tải được parser Pages đọc ra phiên bản, cùng lỗi ở VI và EN | **Chưa đạt** |
| Dùng bộ test riêng làm bằng chứng nghiệm thu | CI chung qua, test trên danh mục thật vẫn dừng ở dòng 300 | **Chưa đạt** |
| Dùng Workbench để ưu tiên công việc | 0/27 draft gắn project, 0/27 repo hoạt động có liên kết project | **Chưa đạt** |
| Dùng công cụ hiện có để tổng hợp pilot đủ 6 hoạt động | Script chấp nhận 5 loại, từ chối `orbit-lab`. Nhập 27 slug thủ công được | **Đạt một phần** |
| Đọc lại dữ liệu khi gặp sự cố | 22/22 backup qua kiểm tra trong RAM, 2 bản khớp nội dung public hiện tại | **Đạt ở mức dữ liệu local**, chưa có diễn tập khôi phục ngoài máy |
| Xác nhận người dùng thật có thể hoàn thành tác vụ | Chưa có kết quả pilot hoặc máy sạch được xác minh | **Chưa đo**, không cho điểm 0 |

## 1. Đang ở đâu?

| Mục tiêu | Bằng chứng | Kết luận |
|---|---|---|
| Duy trì portfolio | 27 trang sản phẩm × 2 ngôn ngữ, 761/761 tệp khớp nhánh Pages, 1.542 kiểm tra smoke đạt | Đã có thể giới thiệu portfolio |
| Cho khách dùng sản phẩm | 24 trang có sample, 3 trang còn lại dẫn sang Labs. 9 sản phẩm có demo bên ngoài và 6 có file tải | 15/27 có đường trực tiếp đến ứng dụng hoặc bản tải |
| Mô tả đúng bản nhận được | 12/12 digest hiển thị khớp metadata GitHub. 4/6 sản phẩm tải được dùng ảnh bản mới hơn | Nên giải thích trước khi khách bấm tải |
| Quản lý công việc | 27 repo hoạt động, 0 liên kết tới project qua các repo đó, 0/27 draft gắn project | Chưa thể lấy dashboard làm báo cáo tiến độ thực |
| Đo hiệu quả | Có cơ chế đo tự nguyện. Mẫu pilot còn 17 slug và thiếu Lab mới | Chưa đủ căn cứ xếp hạng sản phẩm theo nhu cầu thật |
| Khôi phục | Schema 8/8, DB và backup mới nhất đạt kiểm tra, 22 bản local | Cần bằng chứng về backup ngoài máy và khôi phục độc lập |

Không đủ cơ sở để tính một phần trăm hoàn thành chung. Một game có đủ ảnh và code có thể còn thiếu link chơi. Một repo có thể sync thành công dù thiếu quyền đọc. Nên theo dõi riêng tỷ lệ phát hành, số tác vụ khách hoàn thành và số project được quản lý bằng dữ liệu thật.

### Tiến trình

| Thời gian | Kết quả | Điều còn ảnh hưởng hôm nay |
|---|---|---|
| 16–18/12 | Nền tảng Node ESM, SQLite, Admin, duyệt nội dung, xuất bản và vận hành | Dữ liệu mẫu trong Workbench còn tồn tại |
| 19–21/12 | Portfolio 17 sản phẩm, song ngữ, Labs, theo dõi tự nguyện và cải thiện hiệu năng | Mẫu ghi nhận pilot vẫn ở quy mô này |
| 22/12 | Bổ sung 6 game Roblox và Celestia Lab, InkAlive, Tiệm Ăn Đêm Hẻm Nhỏ, SENSE | Danh mục tăng từ 17 lên 27 |
| 23/12 | Đưa 17 bản nâng cấp lên portfolio, trả 9 sản phẩm về bản cũ theo yêu cầu | Giữ quyết định rollback khi xét release mới |
| 25/12 | Newsfeed, Release Watch, Phóng hành tinh, Devlog, Issues, OG, 3 clip và 2 case study. Sync đủ 27 repo | Còn thiếu đối chiếu prerelease và đo Lab mới |
| 26/12 | Vá Ops, phiên, Activity, ghi nhớ Labs, mô phỏng và Release Watch | Đã deploy. Một kỳ vọng trong test riêng chưa theo kịp thay đổi |

Có 113 commit trên main. [README](../README.md), [STATUS](./STATUS.md) và [HANDOFF](../HANDOFF.md) lần lượt còn các mốc 19, 23 và 25/12. Khi đối chiếu bản hiện hành, nên ưu tiên GitHub Actions, artifact và dữ liệu đã duyệt.

## 2. Bản đang chạy và chất lượng kiểm thử

| Phép kiểm | Kết quả | Giới hạn |
|---|---|---|
| GitHub Actions | Node 24, Node 26, Firefox, WebKit đều thành công. Pages thành công | WebKit tự động chưa thay thế Safari trên iPhone thật |
| Artifact | `site-2026-12-26T01-52-36-525Z-90cb14` qua verify. 760 tệp trong artifact, thêm `.nojekyll` thành 761 tệp Pages | Lần 1 so 761/761 Git blob khớp nhánh remote. Ref origin/gh-pages lưu trên máy còn ở 51282d6 khi đọc |
| HTTP trực tiếp | Lần 1 kiểm trang chủ VI/EN, manifest.json, sitemap.xml, labs.js, discovery.js trả HTTP 200 và khớp SHA-256 local | Lần 2 manifest tiếp tục trả 200 và khớp SHA-256 |
| `npm.cmd run ci` trên Windows Node 26.14.0 | 93 tệp lint, 755 tệp qua quét, variants đạt, 402/402 unit và integration, 1.060/1.060 kiểm tra Playwright, build và scan đạt | Bỏ qua type check theo cấu hình JS thuần. Artifact CI có 1 sản phẩm mẫu |
| `smoke --check-external` | 1.542/1.542 đạt trên staging với link ngoài | Đây là tổng phép kiểm, bao gồm cả tệp và đường dẫn nội bộ |
| `portfolio_check.py` nguyên bản | **Dừng ở dòng 300**. Trước đó responsive, tải, tìm kiếm, điều hướng, gallery, StudyOS, lưu và Nhật ký đều qua | CI hiện chạy `site_check.py`, chưa bắt buộc bộ riêng này |
| Chẩn đoán đối chứng | Chạy riêng các phần revisit, profile, privacy với kỳ vọng mới trong bộ nhớ đều đạt | Test gốc trong repo vẫn giữ nguyên |
| Ops và backup | ops status không có cảnh báo, backup gần nhất khớp checksum, schema và integrity | Chưa thử restore trên máy khác |

**Lỗi test cụ thể.** Kịch bản phóng hành tinh, đảo chiều, reset, trả lời từ trong ngày rồi đổi sang tiếng Anh. Bản 25/12 có `recent = []`. Bản 26/12 ghi đúng một mục `celestia-lab` và vị trí `labs`. Cả hai có `daily = 20807`. Sau khi bấm xóa, cả hai đều xóa lịch sử, vị trí và tiến độ trong ngày. Lỗi xảy ra trước bước xóa. [Code mới](../apps/public/discovery.js#L188) đã chủ động ghi nhớ Celestia.

**Cách sửa nên chọn.** Tách bài chỉ trả lời câu hỏi hằng ngày khỏi bài phóng hành tinh. Bài đầu yêu cầu lịch sử trống. Bài sau kiểm đúng một mục Celestia, mở lại đúng `/labs/#orbit-lab`, giữ tiến độ khi đổi VI/EN và xóa được. Chạy lại [test gốc](../tests/browser/portfolio_check.py#L268) trên artifact thật trước khi đăng. Bổ sung tình huống tương đương trong CI bằng fixture để giữ DB cá nhân ở local.

### Kiểm độc lập trên gói Pages

| Phạm vi | Kết quả | Phạm vi suy luận |
|---|---|---|
| HTML và sitemap | 71 tệp HTML gồm 70 trang nội dung và một 404. 70 URL duy nhất, canonical, lang, hreflang VI/EN/x-default và OG URL khớp | Chưa xác minh công cụ tìm kiếm đã lập chỉ mục |
| Cấu trúc | 3.562 lần xuất hiện link nội bộ, gồm 2.152 link có fragment. Không thấy đích bị thiếu. 130 khối JSON-LD parse được, 1.282 thẻ img đều có alt, width và height | Đếm theo lần xuất hiện, không khẳng định mọi alt hoặc schema có nghĩa đúng |
| Edge 159 trên Windows | 70 trang × 320/390/1.366 px, reduced motion. Không tràn chiều ngang, mỗi trang có một H1 hiển thị, không thấy lỗi JS hay HTTP nội bộ từ browser | Tải file local bằng route của bộ test. Request ngoài đã chặn, có smoke riêng |
| Bàn phím | 12 lần Tab đầu trên trang chủ, Desktop Pet và Labs ở 390 px. Tâm phần tử focus đều còn nhìn và chạm tới được trong 36 lần đo | Không bao quát toàn bộ thứ tự Tab hoặc screen reader |
| Tên truy cập | Kiểm ARIA snapshot trên 10 trang mẫu ở 390 px, bật và tắt JS. Không phát hiện link hoặc button không có tên trong phép lọc này | Các phần tử ở xa viewport được cho hiện khi đọc snapshot. Chưa phải chứng nhận WCAG |
| 404 | HTML nguồn có hai khung ngôn ngữ với 4 ID lặp. DOM sau render không có ID trùng. Khi tắt JS, link lỗi dưới `/en/` hiển thị 404 với `lang="vi"` | Ghi chú nhỏ về fallback EN. Chưa thấy căn cứ kết luận lỗi điều hướng do ID trùng |

Phép đo trên 10 trang gồm trang chủ VI và EN, Desktop Pet, PieWheel, Voice Studio, StudyOS, Labs, Changelog, danh mục Game EN và Devlog. Không suy từ 10 trang ra toàn bộ khả năng tiếp cận của sản phẩm.

**Đối chứng độc lập cho dòng 300.** Trong cùng ngày mô phỏng, chỉ trả lời từ vựng cho kết quả lịch sử rỗng. Nếu phóng hành tinh trước khi trả lời, lịch sử có đúng Celestia. Đổi sang EN cho link mở lại `/en/labs/#orbit-lab`. Cả hai luồng đều xóa được dữ liệu. Chạy riêng profile và privacy đạt. Giữ cả hai kịch bản trong regression test, tránh chỉ xóa assertion đang đỏ.

## 3. Vì sao dashboard chưa trả lời được “dự án nào đang chậm?”

DevOrbit có hai phần vận hành độc lập. GitHub Pages chỉ phục vụ nội dung đã duyệt. Admin và API chạy local, với Studio, Kanban, Roadmap, Quality, Repo và các tab quản lý. Kiến trúc này phù hợp với một chủ dự án. Trở ngại hiện tại nằm ở dữ liệu liên kết.

- DB có 29 bản ghi repository, gồm 27 kết nối hoạt động và 2 repo mẫu đã ngắt. 27 kết nối hoạt động gồm 24 repo trùng source công khai, 2 repo private và chính DevOrbit. Sản phẩm riêng tư our little universe không có source công khai. Không thể ghép hai tập theo số thứ tự.
- 27 lần sync gần nhất của từng repo đều thành công khoảng 15 giờ 13–14 phút ngày 25/12 giờ Việt Nam, chưa tới ngưỡng stale 72 giờ. Snapshot này có trước bản vá ngày 26/12.
- 3 project Happy Meal, Desktop Pet, Eclipse trùng ID của [seedStore](../apps/api/store.js#L19). Cả 3 quan hệ `project_repo` trỏ tới hai repo mẫu đã ngắt. 9 work item nằm ở 2 project mẫu, gồm 2 accepted, 2 review, 2 doing, 2 todo và 1 blocked. Các con số này không đại diện 27 sản phẩm.
- 27/27 draft có `project_id` trống. Trong 124 public revision có 27 published và 97 superseded. Không có draft cập nhật sau giờ duyệt của revision đang published.
- [Quality](../apps/api/server.js#L936) theo project đọc repo qua bảng liên kết. Chức năng pull changelog có fallback từ source. Studio vẫn lấy được một số thông tin khi màn hình Quality của project không có dữ liệu tương ứng.

| Quan sát | Hệ quả | Việc nên làm |
|---|---|---|
| 27/27 báo thiếu `dependabot_alerts` | 0 dòng package alert chưa nói lên tình trạng thực | Tổng hợp cảnh báo đã có trong Repo. Quyền này ảnh hưởng gate của Quality |
| Desktop Pet và HORIZON thiếu thêm checks, contents, pull_requests | Thiếu thông tin kiểm chứng chất lượng | Kiểm tra quyền tối thiểu, giữ repo private, sync lại khi có quyền |
| Remote & Intern Finder có `truncated = 1` | Có dữ liệu sync bị giới hạn | Phần bị cắt là commits. Chưa có bằng chứng tin việc trên web bị mất |
| 0 dòng daily_metric, campaign và test_run local | Các nguồn đo và CI có thể nằm ngoài DB | Không diễn giải thành 0 khách hoặc 0 test |
| 22 backup tại máy, log có 50 sự kiện backup và 1 prune | Chưa thấy bằng chứng bản ngoài máy trong log này | Sao chép có xác minh tới ổ hoặc dịch vụ độc lập, thử restore vào DB riêng, kiểm 27 revision |

### Điều cần sửa trong nhận định về Hub

**Đã có cảnh báo chi tiết.** [Repo](../apps/admin/js/repos.js#L22) và [Quality](../apps/admin/js/quality.js#L84) đã hiển thị thiếu quyền và dữ liệu bị cắt. [API](../apps/api/server.js#L960) cũng tính coverage. Vì vậy không cần xây lại phần cảnh báo ở hai tab. Nên đưa bản tóm tắt có link sang các tab này vào Overview và `ops status`. Trạng thái job và mức đầy đủ của dữ liệu cần được đọc riêng.

| Kiểm tra | Phát hiện | Hệ quả cần xử lý |
|---|---|---|
| SHA mới nhất trong DB từng repo | 24 repo có toàn bộ check của SHA mới nhất đã lưu thành công, EclipseAscension thiếu check cho SHA đó, hai repo private không có commit lưu được | Đây là dữ liệu ngày 25/12. Riêng DevOrbit trong DB còn `3426e50`, GitHub đã ở `c1b6a74`. Xem giờ sync lẫn SHA trước khi chốt release |
| Dữ liệu bị cắt | Remote & Intern Finder có 502 commit trong DB. `sync_run.incomplete_reason` xác định chạm trần phân trang ở **commits** | Kiểm phạm vi lịch sử cần lấy rồi mới quyết định tăng giới hạn. Không liên hệ cờ này với việc mất tin tuyển dụng |
| [Release gate](../packages/domain/rules.js#L275) | Khi giả lập CI success, không bug, không skip và chỉ thiếu Dependabot, hàm trả `ok=false` | Chỉ gắn repo sẽ chưa làm gate của Quality chuyển xanh. Giữ rõ lý do đang chặn. Workflow Pages và gate trong Hub có phạm vi khác nhau |
| Nhiều repo cho một project | [Quality](../apps/api/server.js#L952) chọn một SHA từ timeline chung, sau đó lọc check theo SHA đó. [Danh sách repo](../apps/api/server.js#L446) trả một linkedProject bằng MIN | Rủi ro suy từ code, chưa có project thật nhiều repo để chứng minh lỗi ngoài thực tế. Cần test hai repo với hai HEAD, một pass và một fail, trước khi gộp báo cáo |
| Repo đã ngắt | Happy Meal có 2 liên kết cũ, Desktop Pet có 1, Eclipse có 0. [repoCount](../apps/api/server.js#L534) đếm quan hệ và [Quality](../apps/api/server.js#L939) lấy repo ID không lọc disconnected ngay trong hai truy vấn này | Tách số repo đang hoạt động và repo lịch sử. Không nhập đè project mẫu, không xóa lịch sử |

### Thử đọc lại toàn bộ backup mà không ghi vào DB đang chạy

- Mở từng DB ở chế độ chỉ đọc, kiểm SHA-256 theo manifest, sao sang SQLite trong RAM rồi chạy `integrity_check` và `foreign_key_check`. Cả 22 bản đều qua, 0 lỗi khóa ngoại. Có 22 sổ gỡ đi kèm, bản mới nhất trùng byte với sổ đang dùng.
- 4 bản chứa 17 sản phẩm published, 8 bản chứa 23, 10 bản chứa 27. Chỉ 2/10 bản có đủ 27 sản phẩm khớp chính xác toàn bộ bộ ba `slug, revision ID, content_hash` hiện tại. Những bản cũ có thể hoàn toàn hợp lệ cho mốc lịch sử tương ứng.
- Bản mới nhất lúc kiểm là `devorbit-2026-12-26T01-52-35-708Z-67a78e.db`. Cả 27 revision và hash trong DB hiện tại cũng khớp metadata artifact. **Khi khôi phục, chọn theo mốc cần về và bộ revision, không dựa riêng vào số 27.**
- Chưa chạy restore đè vào DB đang hoạt động. Bước còn thiếu là giữ bộ DB, manifest và sổ gỡ ngoài máy, thử phục hồi ở thư mục độc lập, kiểm trạng thái đã gỡ và mở lại nội dung trước khi kết luận quy trình khôi phục đạt.

### Thử quản lý thật trên ba sản phẩm

1. Lập bảng slug, project, repo nguồn, repo phân phối, việc tiếp theo và bằng chứng. Đánh dấu riêng các ID mẫu, tránh tự gộp theo tên.
2. Chọn **StudyOS, PieWheel, Desktop Pet**. Hai sản phẩm đầu dễ thử với người mới. Sản phẩm thứ ba có repo private, bản phát hành công khai ở DevOrbit và hình ảnh mới hơn bản tải.
3. Tận dụng [gán repo](../apps/api/server.js#L471). [Tạo draft](../apps/api/server.js#L1020) nhận projectId, trong khi [PATCH](../apps/api/server.js#L1054) cập nhật content. Cần đường liên kết cho draft cũ có kiểm quyền, kiểm revision, ghi audit và xem trước thay đổi. Giữ nguyên slug, URL và revision đã duyệt.
4. Mỗi project có một mục tiêu tuần, một việc đang làm, điều kiện xong và link bằng chứng. Khi chưa đủ dữ liệu CI thì hiện “chưa xác minh”. Chỉ mở rộng sau khi cả ba hiển thị đúng repo, bản public và hành động tiếp theo.

## 4. Từ trang chủ đến sản phẩm thật

| Hạng mục | Số đo | Diễn giải |
|---|---|---|
| Nền tảng | 14 Game, 8 Web, 5 Windows | 2 game chạy trên web nên số demo web khác số thuộc nhóm Web |
| Trạng thái | 11 released, 16 beta | Là nhãn đã duyệt, không phải độ hoàn thiện tính năng |
| Song ngữ | 54 trang chi tiết có gallery, OG, hreflang, JSON-LD. DB có 99 ảnh media | Đủ cấu trúc. Chưa thẩm định từng câu dịch |
| Trải nghiệm ngắn | 24 trang có sample. PieWheel, StudyOS, Happy Meal dẫn sang Labs. Celestia có cả hai | 27/27 có đường thử ngắn. Nhiều bài là mô phỏng |
| Đường dùng trực tiếp | 9 demo web và 6 sản phẩm có tải, không trùng nhau | 15/27 (55,6%). 12 còn lại gồm 10 Roblox, SENSE và 1 dự án riêng tư |
| Nội dung kỹ thuật | 22/27 case study VI/EN (81,5%), 5 bài riêng trên [Devlog](https://thanhlampro1012.github.io/DevOrbit/devlog/) | Đã có đủ ví dụ để tuyển chọn cho portfolio |
| Media và chỉ dẫn | 12/27 mục video hoặc mô phỏng, 14 FAQ, 26 hướng dẫn bắt đầu, 20 requirements, 20 limits | Ưu tiên minh họa tác vụ trước khi quay thêm clip hàng loạt |
| Phản hồi | 24 trang có link GitHub Issues, 3 trang không có source công khai ẩn link | Đo phản hồi gửi thật riêng với việc mở form |

Trang chủ đưa tên tác giả, “Mở thư mẫu” và “Thử PieWheel” lên trước. Khi đo bằng Edge tự động ở 390 × 844, bật giảm chuyển động, tiêu đề Nổi bật ở khoảng 534 px, Danh mục ở 1.849 px và toàn trang dài khoảng 7.332 px. Có lối tắt điều hướng. Nên quan sát người mới tìm công cụ trước khi đổi thứ tự.

Trang chủ không cuộn ngang ở 320, 390 và 1.366 px trong lần đo. Gói Pages nặng khoảng 50,12 MB, trong đó JPEG và WebP cộng lại 41,30 MB. Đây là tổng mọi trang và kích thước ảnh. Cần đo riêng lượng tải lần đầu trên điện thoại trước khi quyết định giảm thêm hiệu ứng.

### Khoảng cách giữa bản tải và ảnh giới thiệu

| Sản phẩm | Tải được | Bản trong ảnh | Nút tải → ghi chú | Cách nghiệm thu |
|---|---|---|---|---|
| Desktop Pet | [1.0.0-rc.1](https://github.com/thanhlampro1012/DevOrbit/releases/tag/desktop-pet-v1.0.0-rc.1) | 1.1.0-rc.1 | 795 → 2.775 px | Người tải biết phòng riêng, trò chơi và nhật ký đã có hay chưa |
| Eclipse Ascension | [0.2.0-preview](https://github.com/thanhlampro1012/EclipseAscension/releases/tag/v0.2.0-preview) | 0.3.0 | 770 → 2.921 px | Vào trận và đối chiếu giao diện |
| Voice Studio | [0.9.8-rc.3](https://github.com/thanhlampro1012/Voice_Studio/releases/tag/v0.9.8-rc.3) | 0.10.0-rc.1 | 825 → 2.769 px | Ghi và nghe lại một đoạn, đối chiếu chức năng |
| Motion Control Studio | [1.1.0-rc.1](https://github.com/thanhlampro1012/Motion_Control_Studio/releases/tag/v1.1.0-rc.1) | 1.2.0-rc.1 | 833 → 2.617 px | Mở webcam, thử một cử chỉ và tắt điều khiển |

Đo từ mép trên phần tử ở viewport 390 × 844, Edge desktop trên Windows. Phần Giới hạn có giải thích. Khoảng cách 1.784–2.151 px khiến khách có thể tải trước khi đọc. Cần pilot để xác minh có hiểu nhầm thật hay không.

**Thay đổi nhỏ nhất** — Hiện ngay cạnh nút tải ở cả VI và EN câu như “Bạn sẽ tải v1.0.0-rc.1. Phòng riêng và nhật ký trong ảnh thuộc v1.1.0-rc.1, chưa phát hành.” Lấy từ trường phiên bản minh họa và phiên bản tải. Tự ẩn khi khớp. Áp dụng cả ở đầu trang và bảng chọn bản.

**Đóng gói Desktop Pet trước** nếu đủ điều kiện kiểm thử. Người dùng nhận ra khác biệt ngay khi mở app. Quy trình này còn kiểm được trường hợp phát hành qua repo khác. Nếu không qua kiểm thử máy sạch, giữ bản cũ kèm nhãn. Chọn Motion Control tiếp nếu có webcam và người thử, hoặc Eclipse nếu có nhóm chơi.

### Vì sao Release Watch báo không có bản mới?

Đã chạy lại [Release Watch](../scripts/release-watch.mjs) trên Pages. 27 trang, 24 repo nguồn, 3 trang thiếu source công khai được bỏ qua, 0 lỗi mạng, 0 giới hạn API. Kết quả là **1 up-to-date (PieWheel) và 23 no-release**. Chỉ 1 repo có tag đủ điều kiện. Nhãn up-to-date của lần chạy này chưa chứng minh bảng tải khớp tag.

#### Lỗi đã tái hiện với HTML thật

[Workflow](../.github/workflows/release-watch.yml#L33) chạy theo `--base`. Đường đọc SQLite chỉ dùng để đối chiếu. [Renderer](../apps/api/public-site.js#L759) đã ghi `data-ver` trên từng hàng và bọc chữ trong các thẻ span. [Parser](../scripts/release-watch.mjs#L46) đòi chữ nằm trực tiếp trong ô td. [Fixture của unit test](../tests/release-watch.test.js#L18) lại có dạng đơn giản đó. Đây là lý do unit test xanh trong khi dữ liệu thật bị bỏ qua.

| Đối chiếu | Kết quả |
|---|---|
| DB published và bảng tải | 12/12 URL, phiên bản và chuỗi checksum khớp trong VI, tương tự 12/12 ở EN. Đây là cùng 12 file |
| `extractProductMeta` trên 6 sản phẩm có bảng tải | 6/6 VI và 6/6 EN trả `downloads = []`. Changelog vẫn đọc được |
| Đối chứng PieWheel thật | Bảng tải 2.9.2, changelog 2.9.2, tag stable 2.9.2. Kết quả up-to-date nhưng parser không đọc được bản tải |
| Đối chứng âm, chỉ đổi bảng tải trong RAM | Bảng tải 2.9.1, changelog và tag vẫn 2.9.2. Vẫn up-to-date, `downloadLag = null`. Không có thay đổi trên website |
| Hàm so phiên bản với dữ liệu giả lập | File 2.0 và 1.0 so với tag 2.0 trả null vì [hàm dùng some](../apps/ops/changelog.js#L58). File 2.1 so với tag 2.0 lại bị gắn lag. Cần tách “khác phiên bản” và “cũ hơn” theo nền tảng và kênh |

#### Lỗi kết luận khi dữ liệu không đủ

Các ca HTTP dưới đây chạy bằng `fetchFn` giả lập trên cùng sitemap và 27 trang local. Không gây lỗi thật cho GitHub. [Đọc trang](../scripts/release-watch.mjs#L117), [phân loại HTTP](../scripts/release-watch.mjs#L133) và [câu kết luận](../scripts/release-watch.mjs#L228) đều cần xét độ phủ.

| Tình huống giả lập | Kết quả hiện tại | Đầu ra cần có |
|---|---|---|
| 24 repo trả 200 và danh sách rỗng | 24 kết quả, vẫn ghi mọi sản phẩm khớp | 0 repo có bản đủ điều kiện đối chiếu |
| 24 repo trả 403 | 24 cờ giới hạn, 0 kết quả, vẫn ghi khớp | Không đủ dữ liệu. Phân biệt thiếu quyền và rate limit khi có bằng chứng |
| 24 repo trả 404 | 0 lỗi, được coi như không có bản phát hành | Báo repo không truy cập được để kiểm URL hoặc quyền |
| 24 repo trả 503 | 24 lỗi, 0 kết quả, vẫn ghi khớp | Không đủ dữ liệu, hiện lỗi. Không in câu khẳng định khớp |
| Một trang sản phẩm trả 503 | Bỏ mất PieWheel, tổng tụt 27 → 26, 0 lỗi được báo | Giữ mẫu số 27 từ sitemap và ghi rõ trang chưa đọc được |

**Thứ tự sửa.** Đọc `data-ver` và metadata từng file từ HTML đã render, dùng test lấy từ renderer VI/EN. So theo từng nền tảng và kênh. Báo số trang đọc được trên tổng dự kiến, số release đủ điều kiện, số sản phẩm đối chiếu được file và số chưa xác định. Sau đó mới mở rộng phạm vi prerelease và repo phân phối riêng. Không tự động sửa nội dung hoặc deploy khi báo cáo phát hiện khác biệt.

#### Kênh phát hành và lượt tải

- [releaseEntry](../apps/ops/changelog.js#L68) bỏ qua draft và prerelease. Trong 6 sản phẩm có tải, chỉ [PieWheel](https://github.com/thanhlampro1012/PieWheel-Windows/releases/tag/v2.9.2) dùng stable. Desktop Pet và [HORIZON](https://github.com/thanhlampro1012/DevOrbit/releases/tag/horizon-v0.1.0-dev) phát hành qua DevOrbit. Một số web app không cần GitHub Release.
- Nên phân biệt có stable, chỉ có preview, không áp dụng, chưa đọc được, và ảnh khác bản tải. Ghi repo phân phối riêng với repo nguồn. Với sản phẩm chủ ý dùng preview, so theo đúng kênh phát hành.
- 12/12 URL và chuỗi digest công bố trên trang khớp metadata GitHub tại lần đối chiếu đầu. Chưa tải hay chạy file thực thi. Tổng `download_count` của các asset trên GitHub là 507 tại lần đọc đầu. Motion Control 153 trên 4 file, PieWheel 116 trên 2, Desktop Pet 98 trên 2, Voice Studio 78 trên 2, HORIZON 48 trên 1 và Eclipse 14 trên 1. Các lượt có thể lặp, gồm nhiều nguồn và nhiều phiên bản đóng gói. Không suy ra số người dùng, lượt cài thành công hay lượt đến từ DevOrbit.

## 5. Bước tiếp theo cho từng sản phẩm

Dựa trên bản đã duyệt ở DevOrbit. Chưa audit toàn bộ source và runtime của từng repo con. Các bước dưới đây là đề xuất kiểm chứng. “Case” chỉ case study trong trang sản phẩm, “Video” tính theo mục video hoặc mô phỏng.

### 8 sản phẩm Web

| Sản phẩm | Đường dùng | Case | Video | Bước kế |
|---|---|---|---|---|
| [StudyOS](https://thanhlampro1012.github.io/DevOrbit/p/studyos/) | Demo | Có | Có | Ưu tiên pilot. Hoàn tất 3/5 thẻ trong Labs, đóng trang, quay lại đúng 2 thẻ. Đo riêng thao tác mở app thật và học offline |
| [Celestia Lab](https://thanhlampro1012.github.io/DevOrbit/p/celestia-lab/) | Demo | Có | Có | Dùng làm ví dụ kỹ thuật. Kiểm nhớ vị trí, đảo thời gian và tỷ lệ hoàn thành một quỹ đạo |
| [Remote & Intern Finder](https://thanhlampro1012.github.io/DevOrbit/p/remote-intern-finder/) | Demo | Có | — | Đối chiếu riêng dữ liệu sync bị cắt với độ mới của tin. Mở 5 tin và kiểm link gốc, nơi làm việc |
| [Money Management](https://thanhlampro1012.github.io/DevOrbit/p/money-management/) | Demo | Có | — | Dùng số liệu giả để nhập chi tiêu, xem ngân sách và xuất lại. Giữ giao diện đã rollback |
| [Happy Meal](https://thanhlampro1012.github.io/DevOrbit/p/happy-meal/) | Demo | — | Có | Tìm một món trong ngân sách. Kiểm tra mẫu địa điểm còn đúng trước khi thêm nội dung |
| [Linh & Lâm](https://thanhlampro1012.github.io/DevOrbit/p/linh-lam-english/) | Demo | — | — | Cho người mới tìm bằng nhu cầu học tiếng Anh trong 20 giây. Kiểm tiếp một buổi ôn |
| [Make Tour Plan](https://thanhlampro1012.github.io/DevOrbit/p/make-tour-plan/) | Demo | — | — | Tạo lịch một ngày, kiểm tổng ngân sách và mở một địa điểm |
| [our little universe](https://thanhlampro1012.github.io/DevOrbit/p/our-little-universe/) | Mẫu riêng tư | — | — | Giữ ẩn nội dung thật. Kiểm người xem hiểu ai có quyền đọc và nhận ra thư minh họa |

### 5 công cụ Windows

| Sản phẩm | Đường dùng | Case | Video | Bước kế |
|---|---|---|---|---|
| [PieWheel](https://thanhlampro1012.github.io/DevOrbit/p/piewheel/) | Tải 2.9.2 | Có | Có | Ưu tiên pilot. Đổi chữ hoa bằng một cử chỉ trong 60 giây, thử chuyển từ Lab tới bản tải đúng OS |
| [Desktop Pet](https://thanhlampro1012.github.io/DevOrbit/p/desktop-pet/) | 2 file | Có | Có | Ưu tiên release. Thử bản standalone trên máy sạch, thoát và mở lại, đối chiếu phòng riêng với ảnh |
| [Motion Control Studio](https://thanhlampro1012.github.io/DevOrbit/p/motion-control-studio/) | 4 file | Có | Có | Kiểm gói khuyến nghị, quyền webcam, lật slide, dừng điều khiển. Tránh bắt người mới tự chọn giữa bốn gói |
| [Voice Studio](https://thanhlampro1012.github.io/DevOrbit/p/voice-studio/) | 2 file | Có | Có | Đo độ trễ với micro thật, một cuộc gọi thử có đồng ý và một file ghi. Giữ phân biệt bản tải với ảnh |
| [SENSE](https://thanhlampro1012.github.io/DevOrbit/p/sense/) | Source | Có | — | Xác minh lại build Windows, chạy trên máy sạch và kiểm cách dừng điều khiển trước khi hứa có bộ cài |

### 4 game ngoài Roblox

| Sản phẩm | Đường dùng | Case | Video | Bước kế |
|---|---|---|---|---|
| [InkAlive](https://thanhlampro1012.github.io/DevOrbit/p/inkalive/) | Demo | Có | Có | Cho người mới vẽ một hình và chơi được ngay. Thử riêng với ảnh giấy và thao tác chạm |
| [Tiệm Ăn Đêm Hẻm Nhỏ](https://thanhlampro1012.github.io/DevOrbit/p/tiem-an-dem-hem-nho/) | Demo | Có | Có | Phục vụ vị khách đầu, đóng trang, mở lại và kiểm khôi phục quán |
| [Eclipse Ascension](https://thanhlampro1012.github.io/DevOrbit/p/eclipse-ascension/) | 1 file | Có | Có | Chốt lần lượt khả năng khởi động, một trận hoàn chỉnh, lưu và tải lại trước khi thay preview |
| [HORIZON](https://thanhlampro1012.github.io/DevOrbit/p/horizon-somewhere-away/) | 1 file dev | — | Có | Kiểm luồng chạy tàu và bàn học trong 10 phút. Chỉ viết case sau khi biết điểm kỹ thuật nổi bật |

### 10 game Roblox

Cả 10 đang mang nhãn beta, có case study và source, chưa có đường vào game trực tiếp trên DevOrbit. Chưa xác minh trạng thái Creator Hub. Mỗi game cần phân biệt bản mô phỏng, bản Studio và link chơi thực.

| Game | Lý do thử | Mốc để cân nhắc phát hành |
|---|---|---|
| [Haunted Auction House](https://thanhlampro1012.github.io/DevOrbit/p/haunted-auction-house/) | Ưu tiên thử vì có bot, dễ bắt đầu khi nhóm nhỏ | Người mới soi UV, trả giá, hiểu kết quả và hoàn thành một đêm |
| [Tiny Planet Terraformer](https://thanhlampro1012.github.io/DevOrbit/p/tiny-planet-terraformer/) | Hợp chủ đề không gian | Thử camera quanh hành tinh, đặt công trình, lưu và vào lại. Kiểm tối đa 4 người |
| [Gravity Flip Heist](https://thanhlampro1012.github.io/DevOrbit/p/gravity-flip-heist/) | Cơ chế đảo trọng lực tạo điểm nhớ | Chỉ thử nhóm khi đủ vai 1v4. Kiểm định hướng trên màn hình hẹp |
| [Draw & Weld Cart Survival](https://thanhlampro1012.github.io/DevOrbit/p/draw-weld-cart-survival/) | Từ nét vẽ tới xe chạy là ví dụ kỹ thuật tốt | Xử lý chỗ tóm tắt ghi 3.1 còn Giới hạn ghi 3.0 ở VI/EN. Thử vẽ, gắn bánh, lái |
| [Night Bus Express](https://thanhlampro1012.github.io/DevOrbit/p/night-bus-express/) | Có clip và bản 1.2 được giữ lại | Chạy một chặng co-op, kiểm phục hồi sau mất kết nối. Giữ bản rollback |
| [Night Shift Anomaly](https://thanhlampro1012.github.io/DevOrbit/p/night-shift-anomaly/) | Thử khả năng nhận biết bất thường | Mời người chưa biết đáp án phát hiện và báo đúng một bất thường |
| [Ragdoll Delivery Chaos](https://thanhlampro1012.github.io/DevOrbit/p/ragdoll-delivery-chaos/) | Phụ thuộc phối hợp vật lý | Hai người móc và giao một kiện, thử khi một người rời |
| [Sneaky Classroom Chaos](https://thanhlampro1012.github.io/DevOrbit/p/sneaky-classroom-chaos/) | Có thể thử với bot trước | Xác minh người mới hiểu luật, vai trò và kết thúc một vòng |
| [Airport Customs Chaos](https://thanhlampro1012.github.io/DevOrbit/p/airport-customs-chaos/) | Có hai phía để kiểm | Thử cả soi hành lý lẫn qua cửa, kiểm giao diện cảm ứng và phản hồi sau vòng |
| [Micro-World Toy Room](https://thanhlampro1012.github.io/DevOrbit/p/micro-world-toy-room/) | Cần camera và điều khiển ổn | Thử di chuyển, nhảy và phối hợp vượt chướng ngại trên điện thoại |

Chỉ đưa một game qua Studio trước. Xác minh ID và cấu hình các tính năng đang dùng, tắt chế độ thử miễn phí khi phát hành, kiểm lưu dữ liệu và thử cả PC lẫn thiết bị nhỏ. Thêm nút chơi khi đã kiểm được link bằng tài khoản người chơi. [Checklist hiện có](./OWNER-TODO.md#L94).

## 6. Đo lường trước khi chia sẻ rộng

[Mẫu pilot](../templates/devorbit-pilot.json) có 17/27 slug. Thiếu 6 game Roblox mới và Celestia Lab, InkAlive, Tiệm Ăn Đêm Hẻm Nhỏ, SENSE. Thử trong bộ nhớ với `labs["orbit-lab"]` có một lần bắt đầu và một lần hoàn thành làm [script](../scripts/pilot-report.mjs#L43) báo “Labs không xác định”. Script cho phép thêm slug trong opens, nhưng có danh sách cố định cho Labs. Trang đã phát sự kiện cho Lab mới.

**Đối chứng cho công cụ pilot.** Khi nạp đủ 27 slug vào `opens` trong RAM, script liệt kê được cả 27. Nó cũng chấp nhận slug viết sai nhưng đúng cú pháp. Hai tình huống 6 người nhớ trên tổng 5 và 1 lần hoàn thành trên 0 lần bắt đầu đều bị chặn đúng. Cần đồng bộ danh sách sản phẩm, cảnh báo slug lạ theo manifest tương ứng với lần đo và sửa danh sách Lab. Giữ khả năng đọc báo cáo cũ.

- Sinh danh sách slug từ manifest đã duyệt. Thêm orbit-lab vào mẫu, script và hướng dẫn. Kiểm nhập lại báo cáo cũ, dữ liệu chưa đo, 0 lần bắt đầu và tỷ lệ không hợp lệ. Giữ null cho dữ liệu chưa có.
- Theo [kịch bản có sẵn](./THEO-DOI-DEVORBIT.md#L24), mời hai sinh viên, một người dùng app desktop, một người chơi game và một người từng tuyển dụng. Hỏi ý đầu tiên trước khi gợi ý tên sản phẩm. Tách bài 5 giây và 10 giây nếu dùng cả hai.
- D0 là ngày có người dùng thật đầu tiên. Ghi số hoàn thành, thời gian và bước bị kẹt, loại lượt QA. Tôn trọng lựa chọn tắt lịch sử và chia sẻ. Không thu dữ liệu cá nhân để ghép phiên.
- Chưa đọc dashboard GoatCounter riêng. Chưa thấy dữ liệu pilot đã điền ở dist/pilot. Không dùng dữ liệu mô phỏng làm số liệu khách thật.

| Bài thử | Ngưỡng đề xuất hoặc đã có trong kế hoạch | Khi chưa đạt |
|---|---|---|
| Nhớ một dự án sau lần xem đầu | 4/5 | Xem lại thông điệp và hai hành động đầu trang |
| Tìm app học tiếng Anh khi chưa biết tên | 4/5 trong 20 giây | Kiểm đường tới Danh mục, từ khóa và nhãn |
| Đổi chữ hoa bằng PieWheel | 4/5 trong 60 giây | Quan sát cách người mới hiểu giữ, kéo và thả |
| Học tiếp StudyOS | 4/5 quay lại đúng 2 thẻ nếu bật lịch sử | Kiểm tín hiệu lưu và vị trí nút xem lại |
| Biết phiên bản sẽ tải | Đề xuất 5/5 trả lời đúng trước khi bấm | Đổi vị trí hoặc cách ghi bản tải |
| QR và cảm ứng | Quét được cả hai ngôn ngữ, vuốt ảnh, đóng, quay lại đúng trang | Ghi OS, browser, độ rộng và thao tác tái hiện vào [issue #2](https://github.com/thanhlampro1012/DevOrbit/issues/2) |

D7 và D30 đối chiếu cùng nhóm tự nguyện theo ngày gốc UTC và báo cả tử số lẫn mẫu số. Năm người đủ để tìm chỗ vướng phổ biến trong buổi thử. Chưa đủ để khẳng định tỷ lệ quay lại của toàn bộ khách.

## 7. Thứ tự triển khai đã điều chỉnh

Các mức dưới đây là thứ tự đề xuất cho lần cải tiến tới. Chưa phát hiện sự cố cần gỡ bản đang chạy. Làm lần lượt theo điều kiện hoàn tất, tránh dùng số ngày như cam kết giao hàng.

| Thứ tự | Việc và phạm vi | Điều kiện nghiệm thu | Bằng chứng giữ lại |
|---|---|---|---|
| 1 · Trước khi tin Release Watch | Sửa đọc bảng tải VI/EN và kết luận khi thiếu dữ liệu. Giữ nguyên lựa chọn release của chủ dự án | Đọc đúng 12 hàng mỗi ngôn ngữ trên bản hiện tại. Đổi riêng bảng tải về 2.9.1 phải bị phát hiện. Các lỗi HTTP ở mục 4 không được báo khớp | Test từ renderer, báo cáo có mẫu số và trạng thái chưa xác định |
| 2 · Trước lần đăng tiếp theo | Tách regression Celestia và daily. Kiểm lại artifact thật | `portfolio_check.py` nguyên bản sau khi sửa chạy hết, CI và smoke qua. Lịch sử chỉ ghi Celestia sau khi chơi, link đúng ngôn ngữ và xóa được | Log có commit và artifact ID |
| 3 · Trước quảng bá | Đặt thông báo khác phiên bản cạnh nút tải 4 sản phẩm. Xác minh Draw & Weld 3.0/3.1 | Khách biết bản sắp tải trước khi bấm ở VI và EN, cả khi tắt JS. Đối chiếu phiên bản đúng từ nguồn đã duyệt | Ảnh và nội dung kiểm lại trên mobile, desktop |
| 4 · Trước khi ghi dữ liệu Hub | Sao lưu ngoài máy và thử phục hồi độc lập. Xem trước mapping StudyOS, PieWheel, Desktop Pet | Khôi phục đúng bộ revision đã chọn. 3/3 có project, repo nguồn, nơi phân phối nếu có, việc tiếp theo, trạng thái dữ liệu và bằng chứng. Không làm thay đổi URL hoặc revision public | Kết quả đối chiếu, danh sách mapping đã duyệt, khả năng hoàn tác |
| 5 · Trước pilot | Đồng bộ mẫu pilot, danh sách Lab và hướng dẫn. Kiểm slug gõ sai | 27 slug hiện hành, 6 hoạt động kể cả daily, chấp nhận dữ liệu cũ. Ca sai mẫu số vẫn bị chặn, thiếu dữ liệu giữ null | Báo cáo dữ liệu giả tách khỏi kết quả người thật |
| 6 · Khi có người và thiết bị | Quét QR, thử cảm ứng, pilot 5 người, thử Desktop Pet trên máy sạch | Có D0, lỗi chặn, thời gian và kết quả từng tác vụ. Chỉ phát hành RC khi đã kiểm tính năng so với ảnh | Bảng quan sát ẩn danh, kết quả máy sạch |
| 7 · D7 và D30 | Xem lượt quay lại, kết quả học và góp ý. Chọn một sản phẩm tiếp tục đầu tư | Báo mẫu số theo từng nhóm tự nguyện. Khi chưa đủ nhóm hoặc thời gian, ghi chưa đo được | Quyết định, căn cứ và ngày xem lại |

**Nếu chỉ có một buổi làm việc**, bắt đầu ở hàng 1. Trước khi sửa parser, viết test tái hiện bằng nội dung do renderer thật tạo, sau đó kiểm một file cũ trong nhiều file và trường hợp GitHub không trả dữ liệu. Không cần quyền repo riêng cho các ca này.

Nếu mục tiêu gần nhất là **ứng tuyển**, chọn StudyOS, PieWheel và Celestia Lab làm ba câu chuyện kỹ thuật. Nếu mục tiêu là **có người dùng quay lại**, bắt đầu với StudyOS và theo dõi việc học tiếp. Nếu mục tiêu là **vận hành Hub**, hoàn tất liên kết ba project trước khi mở rộng. Đây là các hướng lựa chọn theo mục tiêu, chưa phải kết quả đo thị trường.

**Tạm hoãn** thêm sản phẩm thứ 28, đổi theme, viết đủ 27 case study, đưa Admin lên Internet và mở CV khi chưa được duyệt. Giữ 9 sản phẩm đã rollback, quyền riêng tư và `SHOW_CV = false`. Không cần đổi stack để giải quyết các vấn đề trên.

## 8. Cách kiểm tra lại

Từ thư mục gốc DevOrbit trong PowerShell, chạy từng lệnh và kiểm kết quả riêng. Hai lệnh đầu tạo log hoặc dữ liệu test cục bộ theo cấu hình dự án. Smoke cần mạng để kiểm link ngoài. Các lệnh dưới đây không thực hiện push hoặc deploy.

```powershell
npm.cmd run ci
python -X utf8 tests/browser/portfolio_check.py dist/pages/site-2026-12-26T01-52-36-525Z-90cb14
npm.cmd run ops -- status
npm.cmd run smoke -- --check-external
```

Đo lại parser với chính hai bản HTML PieWheel trên máy. Bản thứ hai chỉ đổi dữ liệu ở phần bảng tải trong bộ nhớ. Khi sửa xong, hai đầu ra phải khác nhau ở phiên bản đọc được và trạng thái đối chiếu.

```powershell
@'
import { readFileSync } from 'node:fs';
import { extractProductMeta, compareProductRelease } from './scripts/release-watch.mjs';
const dir = 'dist/pages/site-2026-12-26T01-52-36-525Z-90cb14/';
const releases = [{ tag_name: 'v2.9.2', published_at: '2026-12-14T00:00:00Z' }];
for (const lang of ['', 'en/']) {
  const page = readFileSync(dir + lang + 'p/piewheel/index.html', 'utf8');
  for (const version of ['2.9.2', '2.9.1']) {
    const html = page.replace(/<section id="tai"[\s\S]*?<\/section>/,
      block => block.replaceAll('2.9.2', version));
    const meta = extractProductMeta(html, 'piewheel');
    const result = compareProductRelease(meta, releases);
    console.log(lang || 'vi/', version, meta.downloads, result.status, result.downloadLag);
  }
}
'@ | node --input-type=module -
```

### Dấu vết và giới hạn

- Lần 2 trên Windows ngày 26/12/2026, Node 26.14.0 và Edge 159.0.4402.78. Log cục bộ ở `dist/ci/2026-12-26T03-01-04-072Z/ci.log` và `dist/staging/smoke-log.jsonl`, mục smoke ngoài lúc `03:02:22Z`. Các đường dẫn dưới dist chỉ có trên máy tạo bản dựng.
- Lần 2 kiểm lại GitHub Actions, SHA-256 manifest qua HTTP, 760 file artifact bằng verify, 27 cặp revision/hash, bảng tải song ngữ, Release Watch live, test gốc, các đối chứng local và 22 backup. So 761 Git blob, 6 tệp HTTP và số lượt tải GitHub là bằng chứng lần đầu trên cùng bản Pages. Không coi lượt tải là số người dùng.
- Đã đọc DB ở chế độ chỉ đọc. Không sửa app, test, dữ liệu, quyền GitHub hoặc nội dung public. Chưa xác nhận thiết bị thật, NVDA/VoiceOver, chạy bộ cài, Roblox Studio, độ chính xác của mọi câu dịch, dashboard GoatCounter riêng hoặc khả năng phục hồi trên máy thứ hai.
