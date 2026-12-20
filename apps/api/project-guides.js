// Nhu cầu và lời dẫn biên tập cho những dự án đã có. Link, media và trạng thái
// luôn lấy từ phiên bản công khai, không suy ra từ tên hay từ khóa.
const guides = {
  'our-little-universe': ['thu tay la thu ki niem nhat ky doi couple diary love letter memories', 'Chỉ hiển thị ảnh mẫu đã ẩn danh. Nội dung thật được giữ riêng.', 'Only anonymized sample screens are shown. The diary stays private.'],
  piewheel: ['pie wheel macos mac phim tat menu tron shortcut radial menu', 'Thử đổi chữ bằng một cú rê chuột trước khi cài đặt.', 'Try changing text with one mouse gesture before installing.'],
  studyos: ['app cho sinh vien on thi the ghi nho flashcards study planner student', 'Ôn thử một bộ thẻ và xem lại những từ chưa nhớ.', 'Review a deck and repeat the words you missed.'],
  'linh-lam-english': ['hoc tieng anh hoc tu vung hoc tu moi english vocabulary learn english ielts', 'Bắt đầu với buổi học hôm nay, rồi xem lịch ôn 7 ngày.', 'Start with today’s words and check your seven-day review schedule.', 'Mở sổ từ vựng', 'Open vocabulary book'],
  'happy-meal': ['do an hom nay an gi quan an goi y mon an food meal picker saigon', 'Thử tìm một bữa ăn với 35.000 ₫. Hãy hỏi lại giá tại quán.', 'Try a meal for 35,000 ₫. Check current prices with the restaurant.', 'Tìm món theo ngân sách', 'Find a meal on a budget'],
  'make-tour-plan': ['du lich len lich trinh ke hoach chuyen di trip planner travel itinerary', 'Thử lập lịch một ngày ở Đà Lạt, từ bữa sáng tới chuyến xe về.', 'Plan a day in Da Lat, from breakfast to the ride home.', 'Lên lịch chuyến đi', 'Plan a trip'],
  'money-management': ['quan ly tien quan ly chi tieu tai chinh budget tracker expenses money', 'Thử tạo ví mẫu và ghi một khoản chi trước khi dùng số liệu thật.', 'Try a sample wallet and record a fictional expense first.', 'Mở sổ thu chi', 'Open expense tracker'],
  'remote-intern-finder': ['tim viec tuyen dung viec lam tim thuc tap remote jobs internship', 'Xem ngày đăng và đối chiếu tin với trang tuyển dụng của công ty.', 'Check the posting date and the employer’s own careers page.', 'Tìm vị trí thực tập', 'Find internships'],
  'desktop-pet': ['thu cung thu ao ban dong hanh virtual pet pixel pet', 'Xem cách người bạn pixel ở cạnh cửa sổ làm việc.', 'See how the pixel pet fits into your workspace.'],
  'voice-studio': ['am thanh thu am giong noi doi giong voice changer audio mic', 'Chọn bản đầy đủ nếu máy chưa có .NET Desktop Runtime.', 'Choose the standalone build if you don’t have .NET Desktop Runtime.'],
  'motion-control-studio': ['dieu khien bang tay cu chi camera hand gestures webcam', 'Cần webcam. Xem hướng dẫn cử chỉ trước khi bật điều khiển.', 'Requires a webcam. Check the gestures before enabling control.'],
  'horizon-somewhere-away': ['chuyen tau thu gian tap trung focus train relax chill', 'Ngồi bên cửa sổ tàu và xem góc học tập ven biển miền Trung.', 'Take a window seat and see the study desk on a coastal train.'],
  'eclipse-ascension': ['danh boss cuop don boss fight action combat', 'Xem cách né đòn và dùng kỹ năng của boss để phản công.', 'See how to dodge and counter with a boss skill.'],
  'night-bus-express': ['xe buyt sinh ton bus survival co op', 'Cùng lái xe qua đêm và giữ cho cả nhóm sống sót.', 'Drive through the night and keep the crew alive.'],
  'night-shift-anomaly': ['kinh di tim diem khac biet horror spot the difference', 'Quan sát căn phòng và tìm chi tiết đã đổi sau mỗi lượt.', 'Watch the room for changes between rounds.'],
  'draw-weld-cart-survival': ['ve xe dong xe car builder vehicle physics', 'Vẽ từng phần, hàn thành xe rồi thử chạy.', 'Draw the parts, weld them together and test the cart.'],
  'ragdoll-delivery-chaos': ['giao hang khieng hang choi cung ban delivery co op', 'Phối hợp với đồng đội để khiêng hàng qua chướng ngại vật.', 'Work together to carry a package past obstacles.']
};

export function guide(slug, lang) {
  const row = Object.hasOwn(guides, slug) ? guides[slug] : [];
  const i = lang === 'en' ? 2 : 1;
  return { aliases: row[0] || '', hint: row[i], demo: row[i + 2] };
}

// Giới hạn các cụm từ cũ trên bản công khai, kể cả RSS và chỉ mục tìm kiếm.
// Nội dung biên tập mới không chứa những cụm này vẫn giữ nguyên.
export function displayCopy(p) {
  if (p?.slug !== 'remote-intern-finder') return p;
  const clarify = text => text?.replace(/huy hiệu (tin cậy )?(ATS ✓ )?chống (tin )?lừa đảo(\/ATS)?/gi, 'nhãn nguồn ATS')
    .replace(/anti-scam(\/ATS| ATS ✓)? trust badges/gi, 'ATS source labels');
  const summary = /lừa đảo/.test(p.summary)
    ? 'Tìm thực tập và việc IT từ xa, lưu bộ lọc và theo dõi từng đơn ứng tuyển trên bảng Kanban.'
    : /scam|fraud/i.test(p.summary) ? 'Find internships and remote IT jobs, save filters and track applications on a Kanban board.' : p.summary;
  return { ...p, summary, body: clarify(p.body), features: p.features?.map(clarify),
    changelog: p.changelog?.map(c => ({ ...c, notes: clarify(c.notes) })) };
}

// Các ví dụ trong trang giới thiệu không đọc dữ liệu ứng dụng hoặc lưu thông tin khách.
export function sample(slug, lang) {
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
        <p>${w('Dự tính', 'Estimate')} · <strong class="original">350.000 ₫</strong><strong class="changed">410.000 ₫</strong></p>${reset}</form>`;
    case 'money-management':
      return `<form class="demo-budget"><p>${w('Ví tháng 12 · Ngân sách ăn uống', 'December wallet · Food budget')} · <strong>1.500.000 ₫</strong></p>
        <p>${w('Đã chi trong tháng', 'Spent this month')} · 1.450.000 ₫</p>
        <label><input type="checkbox"> ${w('Thêm bữa tối', 'Add dinner')} · 70.000 ₫</label>
        <p><strong class="original">${w('Còn lại', 'Remaining')} · 50.000 ₫</strong><strong class="changed">${w('Vượt ngân sách', 'Over budget')} · 20.000 ₫</strong></p>${reset}</form>`;
    case 'linh-lam-english':
      return [
        ['reschedule','đổi lịch','Could we reschedule our interview for Friday?'],
        ['strength','điểm mạnh','Patience is one of her strengths.'],
        ['feedback','phản hồi','I asked the team for feedback on my work.']
      ].map(([word, meaning, example]) => `<details><summary lang="en">${word}</summary><p lang="vi">${meaning}</p><p lang="en">${example}</p><label><input type="checkbox"> ${w('Đã nhớ', 'Got it')}</label></details>`).join('');
    default: return '';
  }
}

export function downloadLabel(label) {
  return label?.replace('chạy ngay, kèm sẵn', 'ready to run, includes')
    .replace('giải nén chạy ngay', 'extract and run').replace('cần .NET', 'requires .NET');
}
