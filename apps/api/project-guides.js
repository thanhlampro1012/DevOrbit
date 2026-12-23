// Nhu cầu và lời dẫn biên tập cho những dự án đã có. Link, media và trạng thái
// luôn lấy từ phiên bản công khai, không suy ra từ tên hay từ khóa.
const guides = {
  'our-little-universe': ['viet thu gui thu la thu thu tay thu tinh thu hen gio thu cho nguoi yeu no hong ki niem nhat ky doi couple diary love letter memories', 'Chỉ hiển thị ảnh mẫu đã ẩn danh. Nội dung thật được giữ riêng.', 'Only anonymized sample screens are shown. The diary stays private.'],
  piewheel: ['pie wheel macos mac phim tat menu tron menu chuot tien ich mac shortcut radial menu', 'Chạm hoặc kéo đến một lệnh để thử đổi chữ.', 'Tap or drag to a command to transform text.'],
  studyos: ['app cho sinh vien on thi the ghi nho flashcards study planner student', 'Ôn thử một bộ thẻ và xem lại những từ chưa nhớ.', 'Review a deck and repeat the words you missed.'],
  'linh-lam-english': ['app hoc tieng anh ung dung hoc tieng anh ung dung hoc tu vung tieng anh hoc tu moi study english vocabulary learn english ielts', 'Gõ một từ để tra, rồi học vài thẻ trong ngày.', 'Look up a word, then learn a few cards a day.', 'Mở từ điển', 'Open dictionary'],
  'happy-meal': ['do an hom nay an gi random mon an quan an goi y mon an food meal picker saigon', 'Thử tìm một bữa ăn với 35.000 ₫. Hãy hỏi lại giá tại quán.', 'Try a meal for 35,000 ₫. Check current prices with the restaurant.', 'Tìm món theo ngân sách', 'Find a meal on a budget'],
  'make-tour-plan': ['tao lich trinh du lich len lich du lich di choi len lich trinh ke hoach chuyen di trip planner travel itinerary', 'Thử lập lịch một ngày ở Đà Lạt, từ bữa sáng tới chuyến xe về.', 'Plan a day in Da Lat, from breakfast to the ride home.', 'Lên lịch chuyến đi', 'Plan a trip'],
  'money-management': ['quan ly tien quan ly chi tieu theo doi chi tieu quan ly tai chinh budget tracker expenses money', 'Thử tạo ví mẫu và ghi một khoản chi trước khi dùng số liệu thật.', 'Try a sample wallet and record a fictional expense first.', 'Mở sổ thu chi', 'Open expense tracker'],
  'remote-intern-finder': ['tim viec it lam viec tu xa tim viec tu xa tuyen dung viec lam tu xa tim thuc tap remote jobs internship', 'Xem ngày đăng và đối chiếu tin với trang tuyển dụng của công ty.', 'Check the posting date and the employer’s own careers page.', 'Tìm vị trí thực tập', 'Find internships'],
  'desktop-pet': ['thu cung tren man hinh win 11 windows 11 thu ao ban dong hanh virtual pet pixel pet', 'Xem cách người bạn pixel ở cạnh cửa sổ làm việc.', 'See how the pixel pet fits into your workspace.'],
  'voice-studio': ['am thanh thu am giong noi doi giong noi win 11 voice changer audio mic', 'Chọn bản đầy đủ nếu máy chưa có .NET Desktop Runtime.', 'Choose the standalone build if you don’t have .NET Desktop Runtime.'],
  'motion-control-studio': ['dieu khien may tinh bang tay dieu khien bang cu chi camera hand gestures webcam win 11', 'Ứng dụng cần webcam. Phần thử bên dưới chỉ dùng nút bấm.', 'The app needs a webcam. The sample below uses buttons only.'],
  'horizon-somewhere-away': ['chuyen tau thu gian tap trung focus train relax chill', 'Ngồi bên cửa sổ tàu và xem góc học tập ven biển miền Trung.', 'Take a window seat and see the study desk on a coastal train.'],
  'eclipse-ascension': ['danh boss cuop don boss fight action combat', 'Thử đoán đúng lúc để chặn đòn của Kỵ Sĩ.', 'See if you can time a parry against the Knight.'],
  'night-bus-express': ['xe buyt sinh ton bus survival game choi cung ban be game co op game', 'Hỏi chuyện khách rồi hãy cho lên xe.', 'Talk to passengers before you let them board.'],
  'night-shift-anomaly': ['game kinh di tim diem khac biet horror spot the difference game co op game', 'Quan sát căn phòng và tìm chi tiết đã đổi sau mỗi lượt.', 'Watch the room for changes between rounds.'],
  'draw-weld-cart-survival': ['ve xe dong xe car builder vehicle physics', 'Vẽ từng phần, hàn thành xe rồi thử chạy.', 'Draw the parts, weld them together and test the cart.'],
  'ragdoll-delivery-chaos': ['giao hang khieng hang game choi cung ban be delivery game co op game', 'Phối hợp với đồng đội để khiêng hàng qua chướng ngại vật.', 'Work together to carry a package past obstacles.']
};

export function guide(slug, lang) {
  const row = Object.hasOwn(guides, slug) ? guides[slug] : [];
  const i = lang === 'en' ? 2 : 1;
  return { aliases: row[0] || '', hint: row[i], demo: row[i + 2] };
}

// Giới hạn các cụm từ cũ trên bản công khai, kể cả RSS và chỉ mục tìm kiếm.
// Nội dung biên tập mới không chứa những cụm này vẫn giữ nguyên.
export function displayCopy(p, lang = 'vi') {
  if ((p?.slug === 'desktop-pet' || p?.slug === 'piewheel') && p.faq?.length) {
    // Giữ thông tin ký số của từng bản, thay câu hướng dẫn cũ trong FAQ đã xuất bản.
    const caution = answer => answer
      .replace(/Hãy [^.]*SHA-256[^.]*Thông tin thêm → Vẫn chạy\.$/, 'Hãy đối chiếu nguồn phát hành và SHA-256. Nếu chưa xác minh được tệp, hãy dừng lại.')
      .replace(/Verify the SHA-256[^.]*More info → Run anyway[^.]*\.$/, 'Check the publisher and SHA-256. Stop if you cannot verify the download.');
    return { ...p, faq: p.faq.map(f => ({ ...f, a: caution(f.a) })) };
  }
  if (p?.slug !== 'remote-intern-finder') return p;
  const clarify = text => text?.replace(/huy hiệu (tin cậy )?(ATS ✓ )?chống (tin )?lừa đảo(\/ATS)?/gi, 'nhãn nguồn ATS')
    .replace(/anti-scam(\/ATS| ATS ✓)? trust badges/gi, 'ATS source labels');
  const summary = /lừa đảo/.test(p.summary)
    ? 'Tìm thực tập và việc IT từ xa, lưu bộ lọc và theo dõi từng đơn ứng tuyển trên bảng Kanban.'
    : /scam|fraud/i.test(p.summary) ? 'Find internships and remote IT jobs, save filters and track applications on a Kanban board.' : p.summary;
  return { ...p, summary,
    stack: lang === 'en' ? p.stack?.map(s => s === 'Supabase (tùy chọn)' ? 'Supabase (optional)' : s) : p.stack,
    body: clarify(p.body), features: p.features?.map(clarify),
    changelog: p.changelog?.map(c => ({ ...c, notes: clarify(c.notes) })) };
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
  'ragdoll-delivery-chaos': ['Cứu đồng đội', 'Rescue a teammate']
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
      return choices(w('Km 30, trên đèo tuyết có Băng Quái đuổi theo xe. Bạn cầm lái, bạn làm gì?', 'Km 30, an ice creature chases the bus over the snowy pass. You are driving. What do you do?'), [
        [w('Bật đèn pha', 'Headlights on'), w('Đèn chỉ làm Bóng Đen sợ, Băng Quái vẫn đuổi theo.', 'Light only scares the shadows. The ice creature keeps coming.')],
        [w('Tắt đèn', 'Lights off'), w('Tắt đèn thì con to mù không tìm tới, nhưng Băng Quái không cần đèn. Thử tạo tiếng động xem.', 'Darkness loses the big blind one, but the ice creature needs no light. Try making some noise.')],
        [w('Bấm còi', 'Honk'), w('Đúng rồi! Tiếng còi làm lớp băng vỡ, xe chạy tiếp qua đèo.', 'That’s it! The horn shatters the ice and the bus drives on.')]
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
