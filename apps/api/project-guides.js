// Nhu cầu và lời dẫn biên tập cho những dự án đã có. Link, media và trạng thái
// luôn lấy từ phiên bản công khai, không suy ra từ tên hay từ khóa.
const guides = {
  'our-little-universe': ['viet thu gui thu la thu thu tay thu tinh thu hen gio thu cho nguoi yeu no hong ki niem nhat ky doi couple diary love letter memories', 'Chỉ hiển thị ảnh mẫu đã ẩn danh. Nội dung thật được giữ riêng.', 'Only anonymized sample screens are shown. The diary stays private.'],
  piewheel: ['pie wheel macos mac phim tat menu tron menu chuot tien ich mac shortcut radial menu', 'Chạm hoặc kéo đến một lệnh để thử đổi chữ.', 'Tap or drag to a command to transform text.'],
  studyos: ['app cho sinh vien on thi the ghi nho flashcards study planner student', 'Ôn thử một bộ thẻ và xem lại những từ chưa nhớ.', 'Review a deck and repeat the words you missed.'],
  'linh-lam-english': ['app hoc tieng anh ung dung hoc tieng anh ung dung hoc tu vung tieng anh hoc tu moi study english vocabulary learn english ielts', 'Bắt đầu với buổi học hôm nay, rồi xem lịch ôn 7 ngày.', 'Start with today’s words and check your seven-day review schedule.', 'Mở sổ từ vựng', 'Open vocabulary book'],
  'happy-meal': ['do an hom nay an gi random mon an quan an goi y mon an food meal picker saigon', 'Thử tìm một bữa ăn với 35.000 ₫. Hãy hỏi lại giá tại quán.', 'Try a meal for 35,000 ₫. Check current prices with the restaurant.', 'Tìm món theo ngân sách', 'Find a meal on a budget'],
  'make-tour-plan': ['tao lich trinh du lich len lich du lich di choi len lich trinh ke hoach chuyen di trip planner travel itinerary', 'Thử lập lịch một ngày ở Đà Lạt, từ bữa sáng tới chuyến xe về.', 'Plan a day in Da Lat, from breakfast to the ride home.', 'Lên lịch chuyến đi', 'Plan a trip'],
  'money-management': ['quan ly tien quan ly chi tieu theo doi chi tieu quan ly tai chinh budget tracker expenses money', 'Thử tạo ví mẫu và ghi một khoản chi trước khi dùng số liệu thật.', 'Try a sample wallet and record a fictional expense first.', 'Mở sổ thu chi', 'Open expense tracker'],
  'remote-intern-finder': ['tim viec it lam viec tu xa tim viec tu xa tuyen dung viec lam tu xa tim thuc tap remote jobs internship', 'Xem ngày đăng và đối chiếu tin với trang tuyển dụng của công ty.', 'Check the posting date and the employer’s own careers page.', 'Tìm vị trí thực tập', 'Find internships'],
  'desktop-pet': ['thu cung tren man hinh win 11 windows 11 thu ao ban dong hanh virtual pet pixel pet', 'Xem cách người bạn pixel ở cạnh cửa sổ làm việc.', 'See how the pixel pet fits into your workspace.'],
  'voice-studio': ['am thanh thu am giong noi doi giong noi win 11 voice changer audio mic', 'Chọn bản đầy đủ nếu máy chưa có .NET Desktop Runtime.', 'Choose the standalone build if you don’t have .NET Desktop Runtime.'],
  'motion-control-studio': ['dieu khien may tinh bang tay dieu khien bang cu chi camera hand gestures webcam win 11', 'Ứng dụng cần webcam. Phần thử bên dưới chỉ dùng nút bấm.', 'The app needs a webcam. The sample below uses buttons only.'],
  'horizon-somewhere-away': ['chuyen tau thu gian tap trung focus train relax chill', 'Ngồi bên cửa sổ tàu và xem góc học tập ven biển miền Trung.', 'Take a window seat and see the study desk on a coastal train.'],
  'eclipse-ascension': ['danh boss cuop don boss fight action combat', 'Thử đoán đúng lúc để chặn đòn của Kỵ Sĩ.', 'See if you can time a parry against the Knight.'],
  'night-bus-express': ['xe buyt sinh ton bus survival game choi cung ban be game co op game', 'Cùng lái xe qua đêm và giữ cho cả nhóm sống sót.', 'Drive through the night and keep the crew alive.'],
  'night-shift-anomaly': ['game kinh di tim diem khac biet horror spot the difference game co op game', 'Quan sát căn phòng và tìm chi tiết đã đổi sau mỗi lượt.', 'Watch the room for changes between rounds.'],
  'draw-weld-cart-survival': ['ve xe dong xe car builder vehicle physics', 'Vẽ từng phần, hàn thành xe rồi thử chạy.', 'Draw the parts, weld them together and test the cart.'],
  'ragdoll-delivery-chaos': ['giao hang khieng hang game choi cung ban be delivery game co op game', 'Phối hợp với đồng đội để khiêng hàng qua chướng ngại vật.', 'Work together to carry a package past obstacles.'],
  'celestia-lab': ['nha chieu hinh vu tru mo phong trong luc thien ha hanh tinh ho den astronomy space gravity planetarium simulator', 'Chọn một trong chín cảnh, kéo bánh xe thời gian hoặc thả thêm hành tinh để xem quỹ đạo.', 'Pick one of nine scenes, drag the time wheel or launch a planet to watch its orbit.', 'Mở nhà chiếu hình', 'Open planetarium'],
  inkalive: ['ve man choi ve khung long tro choi ve tranh net ve song day sketch drawing platformer', 'Chọn một trang mẫu hoặc tự vẽ nét mới rồi bấm chạy để xem bức vẽ sống dậy.', 'Pick a sample page or sketch your own level, then hit play to bring it to life.', 'Vẽ và chơi thử', 'Draw and play'],
  'tiem-an-dem-hem-nho': ['tiem an dem hem nho quan an dem nau an ke chuyen khach quen cozy cooking story', 'Kéo cửa cuốn mở quán, lắng nghe từng vị khách đêm và mở khóa thêm bếp mới.', 'Roll up the shutter, listen to late-night regulars and unlock new cooking stations.', 'Mở quán ăn đêm', 'Open the night stall'],
  sense: ['dieu khien ranh tay dieu khien bang giong noi micro con tro theo doi mat hands free voice control', 'Chọn đúng micro trong cài đặt và thử chế độ mô phỏng trước khi dùng hằng ngày.', 'Select the right microphone in settings and try demo mode before daily use.'],
  'sneaky-classroom-chaos': ['lop hoc len lut giau dien thoai tron giam thi classroom stealth prank', 'Canh cảnh báo 0,60 giây trước khi Giám Thị quay đầu để thu dọn kịp lúc.', 'Watch the 0.60s warning cue before the teacher turns around.'],
  'haunted-auction-house': ['dau gia kho hang ma am co vat phong an den uv haunted auction relics', 'Soi đèn UV lúc đấu giá ban ngày để nhận ra cổ vật nguyền trước khi đêm xuống.', 'Use the UV lamp during daytime auctions to spot cursed relics before nightfall.'],
  'airport-customs-chaos': ['hai quan san bay kiem tra hanh ly soi chieu ho chieu airport customs security scanner', 'Soi kỹ hành lý và đối chiếu hộ chiếu trước khi đóng dấu cho qua cửa.', 'Scan luggage carefully and verify passports before stamping passengers through.'],
  'gravity-flip-heist': ['dao trong luc trom bao tang 1v4 hack tram gravity flip heist museum stealth', 'Nhấn Q để đảo trọng lực 180° chạy lên trần, tránh robot tuần tra và hack đủ trạm.', 'Press Q to flip gravity 180° onto the ceiling, dodge patrol bots and hack the terminals.'],
  'micro-world-toy-room': ['ti hon thu nho phong do choi meo boss du kep giay tiny survival toy room', 'Giảm tiếng động khi Mèo Boss tuần tra và phối hợp đu kẹp giấy gom linh kiện.', 'Keep noise low when the Boss Cat patrols and grapple paperclips to gather parts.'],
  'tiny-planet-terraformer': ['hanh tinh ti hon cai tao hanh tinh xay dung cuc quang tiny planet terraformer builder', 'Đi bộ vòng quanh hành tinh nhỏ và dựng các công trình để hồi sinh khí quyển.', 'Walk around your mini planet and build structures to bring its atmosphere back to life.'],
  'dynamic-island-windows': ['dynamic island rustamic thong bao kinh long liquid glass kensaku tim tai lieu ghi chu nhanh windows 11 win 11 taskbar notification center', 'Bấm vào một chế độ bên dưới để xem cách Dynamic Island Windows xử lý thông báo và tìm tài liệu.', 'Pick a mode below to see how Dynamic Island Windows handles notifications and document search.']
};

export function guide(slug, lang) {
  const row = Object.hasOwn(guides, slug) ? guides[slug] : [];
  const i = lang === 'en' ? 2 : 1;
  return { aliases: row[0] || '', hint: row[i], demo: row[i + 2] };
}

// Giới hạn các cụm từ cũ trên bản công khai, kể cả RSS và chỉ mục tìm kiếm.
// Nội dung biên tập mới không chứa những cụm này vẫn giữ nguyên.
export function displayCopy(p, lang = 'vi') {
  if (!p) return p;
  let out = p;
  if (lang === 'en' && Array.isArray(out.stack) && out.stack.some(s => /\((tùy chọn|dự phòng)\)/i.test(s))) {
    out = { ...out, stack: out.stack.map(s => s.replace(/\(tùy chọn\)/gi, '(optional)').replace(/\(dự phòng\)/gi, '(fallback)')) };
  }
  if ((out.slug === 'desktop-pet' || out.slug === 'piewheel' || out.slug === 'dynamic-island-windows') && out.faq?.length) {
    // Giữ thông tin ký số của từng bản, thay câu hướng dẫn cũ trong FAQ đã xuất bản.
    const caution = answer => answer
      .replace(/Hãy [^.]*SHA-256[^.]*Thông tin thêm → Vẫn chạy\.$/, 'Hãy đối chiếu nguồn phát hành và SHA-256. Nếu chưa xác minh được tệp, hãy dừng lại.')
      .replace(/Verify the SHA-256[^.]*More info → Run anyway[^.]*\.$/, 'Check the publisher and SHA-256. Stop if you cannot verify the download.');
    return { ...out, faq: out.faq.map(f => ({ ...f, a: caution(f.a) })) };
  }
  if (out.slug !== 'remote-intern-finder') return out;
  const clarify = text => text?.replace(/huy hiệu (tin cậy )?(ATS ✓ )?chống (tin )?lừa đảo(\/ATS)?/gi, 'nhãn nguồn ATS')
    .replace(/anti-scam(\/ATS| ATS ✓)? trust badges/gi, 'ATS source labels');
  const summary = /lừa đảo/.test(out.summary)
    ? 'Tìm thực tập và việc IT từ xa, lưu bộ lọc và theo dõi từng đơn ứng tuyển trên bảng Kanban.'
    : /scam|fraud/i.test(out.summary) ? 'Find internships and remote IT jobs, save filters and track applications on a Kanban board.' : out.summary;
  return { ...out, summary,
    body: clarify(out.body), features: out.features?.map(clarify),
    changelog: out.changelog?.map(c => ({ ...c, notes: clarify(c.notes) })) };
}

// Ba dự án có bản thử riêng trong Labs. Các ví dụ còn lại chạy ngay trên trang chi tiết.
const sampleLabels = {
  'our-little-universe': ['Đọc thư mẫu', 'Read a letter'],
  'linh-lam-english': ['Học thử 3 từ', 'Learn 3 words'],
  'make-tour-plan': ['Chọn điểm dừng', 'Pick a stop'],
  'money-management': ['Thử ghi chi tiêu', 'Try a sample expense'],
  'remote-intern-finder': ['Thử theo dõi đơn', 'Track an application'],
  'desktop-pet': ['Gặp thú cưng', 'Meet the pet'],
  'voice-studio': ['So sánh âm A/B', 'Compare sounds'],
  'motion-control-studio': ['Thử cử chỉ', 'Try gestures'],
  'horizon-somewhere-away': ['Mưa bên cửa tàu', 'Rain by the window'],
  'eclipse-ascension': ['Thử chặn đòn', 'Time a parry'],
  'night-bus-express': ['Vượt đèo tuyết', 'Cross the snowy pass'],
  'night-shift-anomaly': ['Tìm điểm khác biệt', 'Spot the difference'],
  'draw-weld-cart-survival': ['Thử lắp xe', 'Assemble a cart'],
  'ragdoll-delivery-chaos': ['Cứu đồng đội', 'Rescue a teammate'],
  'celestia-lab': ['Thử bánh xe thời gian', 'Try the time wheel'],
  inkalive: ['Thử màu bút sống dậy', 'Test live ink colors'],
  'tiem-an-dem-hem-nho': ['Đón khách đêm', 'Serve a late-night regular'],
  sense: ['Thử điều khiển rảnh tay', 'Try hands-free controls'],
  'sneaky-classroom-chaos': ['Trốn Giám Thị quay đầu', 'Dodge the teacher turn'],
  'haunted-auction-house': ['Soi đèn UV chọn kho', 'Scan vaults with UV'],
  'airport-customs-chaos': ['Soi hành lý X-Ray', 'Read the X-Ray scan'],
  'gravity-flip-heist': ['Thử đảo trọng lực 180°', 'Try 180° gravity flip'],
  'micro-world-toy-room': ['Trốn Mèo Boss tí hon', 'Outsmart the Boss Cat'],
  'tiny-planet-terraformer': ['Địa hoá tiểu hành tinh', 'Terraform a mini planet'],
  'dynamic-island-windows': ['Thử các chế độ Island', 'Try Island modes']
};

export function sampleLabel(slug, lang) {
  return Object.hasOwn(sampleLabels, slug) ? sampleLabels[slug][lang === 'en' ? 1 : 0] : '';
}

// Một nhóm radio gốc hỗ trợ các phím mũi tên và cả khi tắt JavaScript.
// Câu hỏi không chọn sẵn đáp án. Các mô hình mở ngay ở bước đầu.
function choices(prompt, items, quiz = false) {
  return `<fieldset class="sample-steps"><legend>${prompt}</legend><div class="sample-options">${items.map(([label, reply], i) =>
    `<input id="choice-${i}" type="radio" name="scene" aria-describedby="reply-${i}"${!quiz && !i ? ' checked' : ''}><label for="choice-${i}">${label}</label>
    <div class="sample-result" id="reply-${i}">${reply}</div>`).join('')}</div></fieldset>`;
}

function sound(w, rain) {
  const button = (kind, label) => `<button class="st-pill" type="button" data-sound="${kind}" aria-pressed="false">${label}</button>`;
  return `<div class="sample-player">
    <p>${rain
      ? w('5 giây mưa mô phỏng bên cửa sổ. Âm thanh được tạo ngay trong trình duyệt.', 'Five seconds of simulated rain at the window. Audio is generated in your browser.')
      : w('Cùng câu “Hello! Welcome to Dev Orbit.” do máy đọc. Bản B mô phỏng tiếng vọng trong trình duyệt, không dùng micro.', 'The same synthetic voice says “Hello! Welcome to Dev Orbit.” B simulates echo in your browser. No microphone is used.')}</p>
    <div hidden>${rain ? button('rain', w('Nghe mưa', 'Play rain'))
      : button('dry', w('A · Bản gốc', 'A · Original')) + button('echo', w('B · Tiếng vọng', 'B · Echo'))}</div>
    <p class="device-note" role="status">${w('Cần JavaScript và trình duyệt hỗ trợ phát âm thanh.', 'Requires JavaScript and browser audio support.')}</p>
  </div>`;
}

// Không truy cập dữ liệu thật hoặc lưu thông tin khách. screen chỉ kết xuất ảnh công khai.
export function sample(slug, lang, screen = () => '') {
  const w = (vi, en) => lang === 'en' ? en : vi;
  const reset = `<button class="st-pill" type="reset">${w('Đặt lại', 'Reset')}</button>`;
  switch (slug) {
    case 'our-little-universe':
      return `<details class="letter-demo"><summary>${w('Mở một lá thư mẫu', 'Open a sample letter')}</summary>
        <div><small>${w('Lá thư hư cấu · Gửi một ngày mưa', 'Fictional letter · For a rainy day')}</small>
        <p>${w('Hôm nay tiệm bánh ở góc đường bán lại bánh quế. Mình mua hai cái, ngồi chờ mưa tạnh rồi ăn mất cả hai.', 'The bakery on the corner brought back its cinnamon rolls. I bought two, waited out the rain and somehow ate them both.')}</p>
        <p>${w('Lần sau mình rủ bạn đi cùng nhé. Bạn nhớ mang ô, còn bánh cứ để mình lo.', 'Come with me next time. You bring the umbrella. I’ll take care of the rolls.')}</p></div></details>`;
    case 'make-tour-plan':
      return `<form class="demo-plan"><p>07:00 · ${w('Bánh mì và cà phê', 'Breakfast and coffee')} · 45.000 ₫</p>
        <fieldset><legend>09:00 · ${w('Chọn điểm dừng', 'Pick a stop')}</legend>
          <label><input type="radio" name="stop" checked> ${w('Dạo hồ Xuân Hương', 'Walk by Xuan Huong Lake')} · 0 ₫</label>
          <label><input type="radio" name="stop"> ${w('Thăm vườn hoa', 'Visit a flower garden')} · 60.000 ₫</label>
        </fieldset>
        <p>12:00 · ${w('Ăn trưa ở Đà Lạt', 'Lunch in Da Lat')} · 55.000 ₫</p>
        <p>16:30 · ${w('Xe về', 'Ride home')} · 250.000 ₫</p>
        <p role="status">${w('Dự tính', 'Estimate')} · <strong class="original">350.000 ₫</strong><strong class="changed">410.000 ₫ <span>${w('Tăng', 'Up by')} 60.000 ₫</span></strong></p>${reset}</form>`;
    case 'money-management':
      return `<form class="demo-budget"><p>${w('Ví tháng 12 · Ngân sách ăn uống', 'December wallet · Food budget')} · <strong>1.500.000&nbsp;₫</strong></p>
        <p>${w('Đã chi trong tháng', 'Spent this month')} · 1.450.000 ₫</p>
        <label><input type="checkbox"> ${w('Thêm bữa tối', 'Add dinner')} · 70.000 ₫</label>
        <p class="sample-total" role="status"><strong class="original">${w('Còn lại', 'Remaining')} · 50.000 ₫</strong><strong class="changed">${w('Vượt ngân sách', 'Over budget')} · 20.000 ₫</strong></p>${reset}</form>`;
    case 'linh-lam-english':
      return `<div class="demo-lesson">${[
        ['reschedule','đổi lịch','Could we reschedule our interview for Friday?'],
        ['strength','điểm mạnh','Patience is one of her strengths.'],
        ['feedback','phản hồi','I asked the team for feedback on my work.']
      ].map(([word, meaning, example]) => `<details><summary lang="en">${word}</summary><p lang="vi">${meaning}</p><p lang="en">${example}</p><label><input type="checkbox"> ${w('Đã nhớ', 'Got it')} <span lang="en">${word}</span></label></details>`).join('')}</div>`;
    case 'remote-intern-finder':
      return choices(w('Tin mẫu · Thực tập lập trình web', 'Sample listing · Web development intern'), [
        [w('Quan tâm', 'Saved'), w('Đã lưu tin vào bảng. Việc tiếp theo là kiểm tra hạn nộp và địa điểm.', 'Saved to your board. Check the deadline and location next.')],
        [w('Nộp CV', 'Applied'), w('Đã chuyển thẻ sang cột Nộp CV. Đặt lời nhắc theo dõi phản hồi.', 'Card moved to Applied. Set a reminder to follow up.')],
        [w('Phỏng vấn', 'Interview'), w('Đã chuyển thẻ sang cột Phỏng vấn. Chuẩn bị một dự án để giới thiệu.', 'Card moved to Interview. Pick one project to present.')]
      ]);
    case 'desktop-pet': {
      // Biểu tượng pixel chỉ minh họa trạng thái, dùng cả chữ bên cạnh.
      const pet = (sleeping, caption) => `<svg class="sample-pet" aria-hidden="true" viewBox="0 0 24 17" fill="currentColor" shape-rendering="crispEdges">
        <path d="M3 1h3v2h2v2h7V3h2V1h3v11h-1v2h-2v1H6v-1H4v-2H3z"/>
        <path fill="var(--bg)" d="${sleeping ? 'M6 9h4v1H6z M13 9h4v1h-4z' : 'M7 7h2v3H7z M14 7h2v3h-2z'} M10 11h3v1h-3z"/>
        </svg>${caption}`;
      return choices(w('Chọn một khoảnh khắc trên màn hình', 'Choose a desktop moment'), [
        [w('Tập trung', 'Focus'), pet(false, w('25 phút tập trung. Bạn nhỏ ở góc màn hình cùng bạn.', '25 minutes of focus with a tiny desk companion.'))],
        [w('Nghỉ ngơi', 'Take a break'), pet(true, w('Đến giờ nghỉ 5 phút rồi. Cùng duỗi vai nhé!', 'Time for a five-minute break. Stretch your shoulders!'))],
        [w('Ẩn bạn nhỏ', 'Hide pet'), w('Đã ẩn hình minh họa. Chọn Tập trung để bạn nhỏ quay lại.', 'Illustration hidden. Choose Focus to bring your buddy back.')]
      ]);
    }
    case 'motion-control-studio': {
      const hand = path => `<svg class="sample-hand" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
      return choices(w('Bấm để mô phỏng một cử chỉ', 'Select a gesture to simulate it'), [
        [w('Nắm tay', 'Fist'), hand('M14 23v-8a3.5 3.5 0 0 1 7 0v-2a3.5 3.5 0 0 1 7 0v1a3.5 3.5 0 0 1 7 0v4a3.5 3.5 0 0 1 7 0v8q0 16-16 16Q15 42 8 29l-3-6q0-7 5-4l9 9h6M21 15v5m7-6v6m7-2v4') + w('Đã khóa · Tay có thể di chuyển mà không gửi lệnh.', 'Locked · Move your hand without sending commands.')],
        [w('Xòe tay', 'Open palm'), hand('M14 24V9a3.5 3.5 0 0 1 7 0V6a3.5 3.5 0 0 1 7 0v3a3.5 3.5 0 0 1 7 0v7a3.5 3.5 0 0 1 7 0v10q0 16-16 16Q15 42 8 29l-3-6q0-7 5-4l9 9h6M21 9v9m7-9v9m7-2v5') + w('Đã mở khóa · Có thể điều khiển. Nắm tay để khóa lại.', 'Unlocked · Ready for input. Make a fist to lock again.')]
      ]);
    }
    case 'voice-studio':
      return sound(w, false);
    case 'horizon-somewhere-away':
      return `<div class="sample-window">${screen(0)}</div>${sound(w, true)}`;
    case 'eclipse-ascension':
      return `<div class="sample-window">${screen(4) || screen(1)}</div>${choices(w('Kỵ Sĩ lao kiếm tới, một vòng tròn khép dần quanh nó. Nhấn F lúc nào để chặn?', 'The Knight charges and a ring closes around it. When do you press F to parry?'), [
        [w('Vòng còn rộng', 'Ring still wide'), w('Sớm quá. Chờ vòng nhỏ lại thêm chút nữa.', 'Too soon. Wait for the ring to shrink.')],
        [w('Vòng gần khép', 'Ring almost closed'), w('Chặn được rồi! Đòn đó giờ nằm trong tay bạn, nhấn E để ném trả.', 'Parried! You now hold that attack. Press E to throw it back.')],
        [w('Sau khi trúng', 'After the hit'), w('Muộn rồi. Lần sau nhấn F trước khi vòng khép hẳn.', 'Too late. Next time press F before the ring closes.')]
      ], true)}
        <details class="sample-counter"><summary>${w('Gợi ý: xem chậm đường kiếm', 'Hint: the strike in slow motion')}</summary>
        <div aria-hidden="true"></div><p>${w('Chấm sáng vừa chạm vòng tròn là lúc nhấn F.', 'Press F as the dot reaches the ring.')}</p></details>`;
    case 'night-bus-express':
      return choices(w('Km 30 / 80 · Trinh sát báo Băng Quái trên đèo tuyết. Là tài xế, bạn làm gì?', 'Km 30 / 80 · The scout spots an ice monster. What do you do as the driver?'), [
        [w('Bật đèn pha', 'Headlights on'), w('Đèn pha xua được Bóng Đen. Băng Quái vẫn chắn đường.', 'Headlights repel Shadows. The ice monster stays put.')],
        [w('Tắt đèn', 'Lights off'), w('Cách này giúp cắt đuôi Dị Vật Mù Sáng. Hãy thử âm thanh.', 'Darkness helps you evade a light-sensitive creature. Try sound here.')],
        [w('Bấm còi', 'Honk'), w('Đúng rồi! Băng Quái lùi lại, xe tiếp tục vượt đèo.', 'That’s it! The ice monster backs off and the bus moves on.')]
      ], true);
    case 'night-shift-anomaly': {
      const first = screen(0), second = screen(1);
      if (!first || first === second || !/tủ sắt|locker/i.test(second)) return choices(w('Siêu thị mất điện. Đường nào dẫn tới cầu dao?', 'The store loses power. What leads to the breaker?'), [
        [w('Dải đèn sàn', 'Floor lights'), w('Chính xác. Đi theo đèn sàn tới cầu dao.', 'Correct. Follow the floor lights to the breaker.')],
        [w('Tủ sắt', 'Locker'), w('Đó là chỗ ẩn nấp. Tìm tín hiệu trên sàn.', 'That’s a hiding place. Look for a signal on the floor.')]
      ], true);
      return `<div class="sample-pair"><div><strong>A</strong>${first}</div><div><strong>B</strong>${second}</div></div>
        ${choices(w('Trong hai ảnh giới thiệu, ảnh nào có tủ sắt mở?', 'Which of the two preview images shows an open locker?'), [
          [w('Ảnh A', 'Image A'), w('Ở ảnh này nhân viên đứng gần cửa kính. Hãy nhìn mép phải ảnh B.', 'Here the worker is by the glass door. Look at the right edge of B.')],
          [w('Ảnh B', 'Image B'), w('Đúng rồi! Cánh tủ mở cạnh người đứng phía sau.', 'Correct! The open locker is beside the worker at the back.')]
        ], true)}`;
    }
    case 'draw-weld-cart-survival': {
      const frame = (phase, caption) => `<svg class="sample-cart" aria-hidden="true" viewBox="0 0 144 52" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">
        <path d="M6 46h132" opacity=".35"/>
        <g transform="translate(${phase === 3 ? 48 : 4} 0)">
        <path d="M9 32V18h17l7-11h24l11 11h11l6 14z M26 18h42M46 7v11"${phase === 1 ? ' stroke-dasharray="5 3"' : ''}/>
        ${phase > 1 ? '<circle cx="24" cy="37" r="8"/><circle cx="68" cy="37" r="8"/>' : ''}
        ${phase === 3 ? '<path d="M-34 29h32M-20 19H1M-26 39h19"/>' : ''}</g></svg>${caption}`;
      return choices(w('Sơ đồ · Từ bản vẽ đến bánh xe lăn', 'Diagram · From sketch to test drive'), [
        [w('1. Vẽ', '1. Sketch'), frame(1, w('Phác khung xe trên lưới 2D.', 'Sketch the frame on a 2D grid.'))],
        [w('2. Lắp', '2. Build'), frame(2, w('Hàn các phần của khung và gắn bánh xe.', 'Weld the frame and attach the wheels.'))],
        [w('3. Chạy', '3. Drive'), frame(3, w('Chạy thử trước khi vượt thung lũng.', 'Go for a test drive before tackling the valley.'))]
      ]);
    }
    case 'ragdoll-delivery-chaos':
      return choices(w('Trên cầu treo, bạn cùng khiêng hàng trượt chân. Chọn cách kéo bạn ấy trở lại.', 'Your teammate slips on the rope bridge. What pulls them back?'), [
        [w('G · Sóng đẩy', 'G · Push wave'), w('Sóng đẩy tạo khoảng cách. Hãy tìm cách nối hai người.', 'A push moves you apart. Find a way to connect the two of you.')],
        [w('E · Quăng dây', 'E · Throw rope'), w('Kịp rồi! Kéo bạn lên, giữ chắc kiện hàng và cùng qua cầu.', 'Just in time! Pull them up, steady the parcel and cross together.')]
      ], true);
    case 'celestia-lab':
      return choices(w('Bánh xe thời gian · Kéo theo hướng nào trên Hệ mặt trời thu nhỏ?', 'Time wheel · Which way do you move the miniature Solar System?'), [
        [w('Kéo sang trái', 'Drag left'), w('Thời gian chạy ngược. Mọi hành tinh quay lùi đúng quỹ đạo cũ nhờ lực hấp dẫn tính thật.', 'Time reverses. Every planet retraces its exact gravity-computed orbit.')],
        [w('Kéo sang phải', 'Drag right'), w('Tăng tốc thời gian để xem nhiều vòng quay liên tiếp và theo dõi bộ đếm chu kỳ.', 'Speed up time to watch multiple orbits unfold and track the orbit counter.')],
        [w('Thả thêm hố đen', 'Launch a black hole'), w('Kéo ra sau rồi buông như bắn ná để phóng thiên thể mới và xem quỹ đạo xung quanh uốn cong.', 'Pull back and release like a slingshot to launch a new body and watch nearby orbits bend.')]
      ]);
    case 'inkalive':
      return choices(w('Màn vẽ tay · Nhân vật cần bật cao qua hố gai đỏ để tới cờ đích. Bạn chọn cây bút màu nào?', 'Hand-drawn level · Your character needs a high bounce over red spikes to reach the flag. Which pen do you pick?'), [
        [w('Bút đen', 'Black pen'), w('Nét đen trở thành mặt đất cứng. Bạn có thể vẽ cầu nối, nhưng cần lực bật để nhảy cao.', 'Black ink becomes solid ground. It builds ledges, though you still need upward bounce.')],
        [w('Bút xanh dương', 'Blue pen'), w('Chuẩn rồi! Nét xanh dương biến thành lò xo bật nhân vật bay vọt qua hố gai đỏ.', 'Spot on! Blue ink turns into a spring pad that launches your character over the red spikes.')],
        [w('Bút đỏ', 'Red pen'), w('Nét đỏ là gai nhọn. Đổi sang một màu khác để tạo điểm bật an toàn.', 'Red ink creates hazards. Pick a different color for a safe boost.')]
      ], true);
    case 'tiem-an-dem-hem-nho':
      return choices(w('23:15 · Chú Minh gác chung cư ghé quán gọi mì nóng và xiên nướng. Bạn xử lý thế nào?', '23:15 · Uncle Minh, the night guard, stops by for hot noodles and grilled skewers. How do you run the stall?'), [
        [w('Canh bếp nướng trước', 'Watch the grill first'), w('Chuẩn nhịp quán đêm! Mì và nước tự chín dần, còn đồ nướng và đồ chiên cần canh lửa kẻo khét.', 'Good kitchen rhythm! Noodles and drinks finish on their own while grilled and fried dishes need a watchful eye.')],
        [w('Kéo ghế nghe chuyện', 'Pull up a chair'), w('Tám khách quen, mỗi người bốn lần kể và nhớ đúng câu bạn trả lời ở những đêm sau.', 'Eight regulars each share four stories and remember how you replied on future nights.')],
        [w('Chế độ Thong thả', 'Cozy mode'), w('Nhịp gọi món dịu lại để bạn thư thả nghe tiếng mưa trong hẻm và trò chuyện cùng khách.', 'Orders slow down so you can listen to the alley rain and chat at your own pace.')]
      ]);
    case 'sense':
      return choices(w('SENSE 5.1.0 · Thử một thao tác điều khiển Windows không cần chạm tay', 'SENSE 5.1.0 · Try a hands-free Windows control mode'), [
        [w('Rê đầu & dừng yên', 'Head move & dwell'), w('Webcam theo dõi chuyển động đầu để rê con trỏ; giữ yên hoặc nháy mắt để bấm, có lực hút nhẹ vào nút gần nhất.', 'The webcam tracks head motion to move the cursor; dwell or blink to click, with gentle magnetic snapping to nearby buttons.')],
        [w('Đọc tiếng Việt', 'Dictate Vietnamese'), w('Đọc câu tự nhiên để gõ chữ, hiểu số, ngày giờ và các lệnh sửa câu ngay bằng giọng nói.', 'Speak naturally to type text, including numbers, dates and voice editing commands.')],
        [w('DRY-RUN & phím F8', 'DRY-RUN & F8 pause'), w('Chế độ an toàn DRY-RUN bật sẵn để thử không gây bấm nhầm; nhấn F8 bất cứ lúc nào để tạm dừng ngay.', 'Safe DRY-RUN mode starts enabled to prevent accidental clicks; press F8 anytime to pause immediately.')]
      ]);
    case 'sneaky-classroom-chaos':
      return choices(w('Đèn bảng nháy đỏ-vàng và hiện biển ❗ SẮP QUAY! Còn đúng 0,60 giây. Bạn làm gì?', 'The board light flashes red-yellow with a ❗ TURNING! alert. You have 0.60s left. What do you do?'), [
        [w('Quậy tiếp lấy điểm', 'Keep pranking'), w('Không kịp rồi! Bạn bị bắt quả tang và bay Ragdoll qua cửa sổ ra hành lang — giờ phải ném phấn giải vây.', 'Caught red-handed! You fly out the window into the hallway — time to toss chalk to bail yourself out.')],
        [w('Hất tang vật sang bàn bên', 'Pass the evidence sideways'), w('Quá nhanh! Chuyền Tang Vật Nóng đúng phút chót trước khi Giám Thị quay 180° giúp bạn thoát nạn gọn gàng.', 'Smooth save! Passing the hot evidence right before the 180° turn keeps your desk clean.')],
        [w('Rời bàn chạy ra cửa', 'Leave your desk'), w('Rời khỏi hàng bàn 4×4 sẽ bị phát hiện ngay. Hãy ngồi yên hoặc chuyền tang vật sang bàn bên kịp lúc.', 'Leaving your 4×4 desk gives you away immediately. Stay seated or pass the item in time.')]
      ], true);
    case 'haunted-auction-house':
      return choices(w('Pha PEEK · Soi đèn UV thấy Vault B có dấu ấn Ma Ám. Sau khi thắng đấu giá, ban đêm bạn làm gì?', 'PEEK phase · Your UV lamp spots a Cursed mark in Vault B. After winning the bid, what do you do at night?'), [
        [w('Bỏ mặc tới bình minh', 'Ignore until dawn'), w('Cổ vật bị nguyền sẽ quấy phá suốt đêm ma ám và bạn bỏ lỡ hệ số thưởng.', 'The cursed relic haunts the night phase and you miss out on the multiplier.')],
        [w('Phong Ấn thành Thanh Tẩy', 'Seal into Purified'), w('Chính xác! Phong Ấn cổ vật ma ám biến nó thành Thanh Tẩy, nhân 3 thu nhập Xu/giây (và ×4 vào Đêm Trăng Máu).', 'Exact move! Sealing a cursed relic purifies it for ×3 Coins/sec income (and ×4 on Blood Moon nights).')],
        [w('Tự trả giá +250', 'Outbid yourself +250'), w('Hệ thống chặn tự trả giá và tự cộng +2 giây chống snipe. Hãy giữ ngân sách cho pha đêm.', 'Self-bidding is blocked and snipe protection adds +2s. Save your coins for the night phase.')]
      ], true);
    case 'airport-customs-chaos':
      return choices(w('Cửa Hải Quan · Màn hình X-Ray hiện vệt nhiễu Giấy Bạc Chì che khuất một vật trong vali. Bạn chọn gì?', 'Customs gate · The X-Ray shows Lead Foil static hiding an item inside a suitcase. What is your call?'), [
        [w('Đóng dấu cho qua ngay', 'Clear immediately'), w('Nguy cơ lọt hàng lậu rất cao! Kẻ buôn lậu dùng Giấy Bạc Chì để giấu vật màu đỏ nguy hiểm.', 'High smuggling risk! Smugglers use Lead Foil specifically to mask red contraband.')],
        [w('Dùng Ống Kính HD & soi màu', 'Use HD Lens & color code'), w('Chuẩn xác! Ống Kính HD Lv.2 hoặc X-Ray Pro soi xuyên nhiễu để tách rõ xanh hữu cơ, cam kim loại và đỏ nguy hiểm.', 'Right call! HD Lens Lv.2 or X-Ray Pro sees through foil to separate green organic, orange metal and red danger.')],
        [w('Bắt đại người kế bên', 'Arrest next passenger'), w('Bắt sai người sẽ bị đẩy thẳng vào phòng giam! Luôn đối chiếu đúng vali trước khi tóm.', 'A wrong arrest launches you straight into the holding cell! Always verify the suitcase first.')]
      ], true);
    case 'gravity-flip-heist':
      return choices(w('Gravity Museum · Robot tuần tra quét sát mặt sàn, còn trạm hack thứ 3 nằm ngược trên trần. Bạn làm gì?', 'Gravity Museum · A patrol bot scans the floor while the 3rd terminal is upside down on the ceiling. Your move?'), [
        [w('Chạy thẳng qua sàn', 'Sprint across the floor'), w('Vừa lọt vào tầm nhìn robot vừa không chạm tới trạm trên trần.', 'You step straight into the bot’s sightline and still cannot reach the ceiling terminal.')],
        [w('Nhấn Q đảo lên trần', 'Press Q to flip up'), w('Đúng bài! Đảo trọng lực 180° né tầm quét sàn, hack đủ 3/4 trạm để hạ rào laser rồi kéo Tượng Vàng ra Helipad.', 'Nailed it! Flipping 180° clears the floor patrol, hacks 3/4 terminals to drop the laser gate and lets you winch the Golden Statue to the Helipad.')],
        [w('Chờ Bão Trọng Lực (R)', 'Wait for Gravity Storm (R)'), w('Bão Trọng Lực lật cả phòng 10 giây là chiêu của Bảo Vệ — hãy chủ động bấm Q trước.', 'Gravity Storm flips the whole room for 10 seconds in the Guard’s favor — take the initiative with Q instead.')]
      ], true);
    case 'micro-world-toy-room':
      return choices(w('Phòng Ngủ khổng lồ · Bạn chỉ cao 2cm, Mèo Boss đang rình ngay cạnh linh kiện Máy Phóng To. Bạn làm gì?', 'Giant Bedroom · You are 2cm tall and the Boss Cat is stalking beside a Magnifier part. What do you do?'), [
        [w('Nhảy rầm trên bàn phím', 'Stomp on the keyboard'), w('Tiếng ồn lớn khiến Mèo Boss lao tới vồ ngay! Hãy dùng 24 phím lò xo khi đường đã an toàn.', 'Loud footsteps trigger the Boss Cat’s pounce right away! Save the 24 springy keys for a clear path.')],
        [w('Bắn dây chun [F] & đu [E]', 'Rubber band [F] & grapple [E]'), w('Tuyệt vời! Bắn dây chun đánh lạc hướng Mèo Boss, đu kẹp giấy [E] tới nhặt linh kiện [R] để mở đường sang Nhà Bếp.', 'Nice teamwork! A rubber band distracts the cat while you grapple paperclips [E] and grab the part [R] on your way to the Kitchen.')],
        [w('Chạy sàn gần Máy Hút Bụi', 'Run near the Vacuum'), w('Lốc bụi dưới sàn sẽ hút bạn đi mất. Hãy giữ độ cao bằng kẹp giấy và hộp đồ chơi.', 'Floor dust cyclones pull tiny players in. Stay elevated using paperclips and toy props.')]
      ], true);
    case 'tiny-planet-terraformer':
      return choices(w('Hành tinh đã kín Pin Mặt Trời nhưng mức địa hoá kẹt dưới 100%. Làm sao kích hoạt cực quang?', 'Your mini planet is packed with Solar Panels yet terraforming stays below 100%. How do you unlock the aurora?'), [
        [w('Xây kín 12 ô Pin Mặt Trời', 'Fill 12 slots with Solar'), w('Spam một loại công trình không thể đạt 100%. Hành tinh cần đủ cả 4 chỉ số sống.', 'Spamming one building type can never reach 100%. Your planet needs all four life metrics.')],
        [w('Cân bằng Ôxy · Nước · Cây · Điện', 'Balance O2 · Water · Trees · Power'), w('Chuẩn rồi! Đào Quặng Sao [E], xây [B] đủ nhóm công trình trên 12 ô để chạm 100% và đón cực quang cùng mưa sao băng.', 'That’s it! Mine Star Ore [E] and build [B] across all 12 icosahedron slots to hit 100% for the orbiting aurora and meteor shower.')],
        [w('Đi bộ sang mặt dưới chờ', 'Walk underneath and wait'), w('Trọng lực hướng tâm cho bạn đi vòng quanh cả quả cầu, nhưng chỉ số chỉ tăng khi xây đủ công trình cân bằng.', 'Spherical gravity lets you walk around the whole globe, though progress only climbs with balanced structures.')]
      ], true);
    case 'dynamic-island-windows':
      return choices(w('Dynamic Island Windows (Rustamic) · Chọn một tình huống sử dụng thực tế', 'Dynamic Island Windows (Rustamic) · Pick a real desktop scenario'), [
        [w('Thông báo Kính lỏng', 'Liquid Glass alerts'), w('Gom tin từ 25+ ứng dụng Windows/Web và tác nhân lập trình vào góc dưới-phải, tự ẩn banner trùng của Windows và chia danh sách theo từng ứng dụng. Trả lời nhanh chỉ tự gõ khi chắc đúng người nhận.', 'Collects alerts from 25+ Windows/Web apps and coding agents at bottom-right, suppresses duplicate Windows banners and groups the list by app. Quick reply types only when it is sure of the recipient.')],
        [w('Tìm tài liệu Kensaku', 'Kensaku doc search'), w('Mở ở cạnh trên màn hình qua PieWheel hoặc khay hệ thống: tô sáng trích đoạn khớp, xem nhanh bằng Space và kéo-thả thẳng tệp sang Zalo/Chrome/Explorer.', 'Opens at top-center via PieWheel or system tray: highlights matching excerpts, previews with Space and drags files straight into Zalo/Chrome/Explorer.')],
        [w('Không làm phiền (DND)', 'Do Not Disturb'), w('Tin mới vẫn vào khay Taskbar và Lịch sử 50 tin gần nhất nhưng không bật popup — tự động giữ im lặng khi bạn mở game hay thuyết trình toàn màn hình.', 'Incoming alerts still enter the Taskbar tray and 50-item session History without popping up — automatically quiet during fullscreen games or talks.')]
      ]);
    default: return '';
  }
}

export function downloadLabel(label, lang = 'en', size = 0) {
  // Có dung lượng từ bản tải thì chỉ hiện một lần ở dòng thông tin.
  if (size && label) label = label.replace(/, \d+(?:\.\d+)? MiB\)/, ')').replace(/\(\d+(?:\.\d+)? MiB, /, '(');
  if (lang !== 'en') return label;
  return label?.replace('chạy ngay, kèm sẵn', 'ready to run, includes')
    .replace('giải nén chạy ngay', 'extract and run').replace('cần .NET', 'requires .NET')
    .replace('khuyên dùng', 'recommended').replace('dự phòng', 'fallback')
    .replace('Setup bản chuẩn Python MediaPipe CPU', 'Standard Setup · Python MediaPipe CPU');
}
