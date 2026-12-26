// Nội dung biên tập công khai. Chỉ liên kết tới sản phẩm có trong bản đã duyệt.
import { study } from './portfolio.js';
import { esc as h } from '../../packages/domain/rules.js';

export const demos = ['piewheel', 'happy-meal', 'studyos'];
export const clipSlugs = [...demos, 'desktop-pet', 'motion-control-studio', 'voice-studio', 'night-bus-express', 'celestia-lab', 'inkalive', 'tiem-an-dem-hem-nho'];
export function hasClip(p) {
  if (p.video || !clipSlugs.includes(p.slug) || !p.cover?.endsWith('/covers/' + p.slug + '.jpg')) return false;
  return demos.includes(p.slug) || [1,2,3].every(n => p.media?.some(m => m.url.endsWith('/screens/' + p.slug + '/0' + n + '.jpg')));
}
export function withClip(p, base, lang) {
  if (!hasClip(p)) return p;
  const w = words(lang);
  const kind = demos.includes(p.slug) ? w('Mô phỏng trong Labs', 'Labs simulation')
    : p.slug === 'night-bus-express' ? w('Video giới thiệu bằng ảnh bìa', 'Game artwork tour')
    : w('Video giới thiệu qua ảnh giao diện', 'Interface screenshot tour');
  const captions = {
    piewheel: w('Giữ ở tâm, kéo lên để chọn Viết hoa. Kéo về tâm để bỏ chọn, rồi kéo lên và thả để đổi chữ.', 'Hold the centre, drag up for Uppercase, return to the centre to cancel, then drag up and release to change the text.'),
    studyos: w('Lật thẻ và đánh dấu ba từ đã nhớ.', 'Flip cards and mark three words as learned.'),
    'happy-meal': w('Đổi ngân sách rồi quay để chọn món.', 'Change the budget and spin to pick a meal.')
  };
  return { ...p, video: new URL('assets/clips/' + p.slug + '.webm', base.replace(/\/?$/, '/')).href,
    poster: p.cover, clipKind: kind, videoCaption: captions[p.slug] || p.media.slice(0,3).map(m=>m.description).join('. ') };
}
const words = lang => (vi, en) => lang === 'en' ? en : vi;
const version = c => c.version ? 'v' + c.version.replace(/^v/i, '') : '';
export function releases(p) {
  const rows = [...(p.changelog || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const seen = new Map();
  return rows.map(c => {
    const key = [p.slug, c.date || '', c.version || ''].map(encodeURIComponent).join('/');
    const n = seen.get(key) || 0;
    seen.set(key, n + 1);
    return { ...c, key: key + '/' + n, label: [version(c), c.date].filter(Boolean).join(' · ') };
  });
}

export function latestLink(items, url, lang) {
  const w = words(lang);
  const recent = items.map(p => ({ p, c: releases(p)[0] })).filter(x => x.c?.date)
    .sort((a, b) => b.c.date.localeCompare(a.c.date))[0];
  if (!recent) return '';
  const { p, c } = recent;
  return `<a class="latest-link" href="${h(url('p/' + p.slug + '/#thay-doi'))}"><strong>${w('Mới nhất', 'Latest')}</strong> ${h(p.name)} ${h(version(c))} <span aria-hidden="true">→</span></a>`;
}

// Motifs vectoriels décoratifs, sans canvas ni boucle JS.
export function scene(kind) {
  const path = {
    signal: 'M8 70H60L68 60L76 80L85 44L94 98L102 66L110 70H130L141 53L151 86L164 12L178 128L191 33L202 103L212 65L222 70H249L260 51L272 92L282 66L293 70H332',
    orbit: 'M8 108C97 119 170 106 233 70S304 6 265 16S109 77 148 106S272 115 332 46',
    chart: 'M38 64L106 97L159 43L204 80L280 45L308 67M106 97L196 116L204 80M159 43L132 21',
    saved: 'M23 88L82 52L147 88L207 35L262 70L314 50M207 35L224 108L262 70'
  }[kind];
  const dots = {
    signal: [[35,70],[94,98],[164,12],[272,92],[314,70]],
    orbit: [[44,110],[100,106],[233,70],[265,16],[148,106],[308,70]],
    chart: [[38,64],[106,97],[159,43],[204,80],[280,45],[308,67],[196,116],[132,21]],
    saved: [[23,88],[82,52],[147,88],[207,35],[262,70],[314,50],[224,108]]
  }[kind];
  return `<svg class="sky-art sky-${kind}" aria-hidden="true" viewBox="0 0 340 140" fill="none" stroke="currentColor">
    ${kind === 'chart' ? '<g opacity=".4"><circle cx="170" cy="70" r="62"/><circle cx="170" cy="70" r="43"/><path d="M170 3V137M77 70H263" stroke-dasharray="2 5"/></g>' : ''}
    ${kind === 'orbit' ? '<g transform="rotate(-18 194 55)"><circle cx="194" cy="55" r="27" fill="currentColor" opacity=".25"/><ellipse cx="194" cy="55" rx="43" ry="6"/></g>' : ''}
    <path d="${path}" pathLength="1" stroke-linejoin="round" stroke-width="1.8"/>
    ${dots.map(([x,y],i) => `<g transform="translate(${x} ${y})"><circle r="9" fill="currentColor" stroke="none" opacity=".15"/>${i % 3 === 1 ? '<path class="spark" d="M0 -12Q1 -1 10 0Q1 1 0 12Q-1 1 -10 0Q-1 -1 0 -12" fill="currentColor"/>' : '<circle r="3" fill="currentColor"/>'}</g>`).join('')}
  </svg>`;
}

export function library(lang) {
  const w = words(lang);
  return `<dialog class="library" aria-labelledby="library-title" aria-describedby="library-note">
    <div class="preview-head"><strong id="library-title">${w('Xem lại dự án', 'Revisit projects')}</strong>${scene('saved')}<form method="dialog"><button class="preview-close" autofocus>${w('Đóng', 'Close')}</button></form></div>
    <div class="library-body">
      <p id="library-note" class="device-note">${w('Bấm ☆ Lưu để xem dự án sau. Danh sách riêng của bạn chỉ lưu trên trình duyệt này.', 'Select ☆ Save to revisit a project later. Your private list stays in this browser.')}</p>
      <div class="lib-tabs">${[['saved',w('Đã lưu','Saved')],['recent',w('Đã xem','Viewed')],['new',w('Tin mới', 'Updates')]].map(([k, label]) => `<button class="st-pill" data-list="${k}" type="button">${label}</button>`).join('')}</div>
      <div class="lib-results"></div>
      <details><summary>${w('Dữ liệu và thống kê', 'Data and analytics')}</summary>
      <label class="pref"><input type="checkbox" id="history-pref"> ${w('Ghi nhớ dự án đã xem và tiến độ học', 'Remember viewed projects and study progress')}</label>
      <button type="button" class="st-pill" data-clear-history>${w('Xóa lịch sử xem và tiến độ học', 'Clear viewing history and study progress')}</button>
      <label class="pref"><input type="checkbox" id="views-pref"> ${w('Cho phép đếm lượt mở trang', 'Allow page view counts')}</label>
      <label class="pref"><input type="checkbox" id="stats-pref"> ${w('Chia sẻ số lần tương tác ẩn danh với tác giả', 'Share anonymous interaction counts with the author')}</label>
      <p>${w('Khi bật chia sẻ tương tác, lượt quay lại ngày 7 và 30 được đếm theo ngày bắt đầu. Không gửi danh sách đã lưu hoặc mã định danh. Tôn trọng DNT/GPC.', 'With interaction sharing on, day 7 and 30 returns are grouped by start date. Bookmarks and identifiers stay private. DNT/GPC takes precedence.')}</p>
      <button class="st-pill" type="button" data-clear-library>${w('Xóa danh sách, lịch sử và tùy chọn', 'Clear library data')}</button>
      <div class="clear-check" hidden><p>${w('Xóa dấu trang, lịch sử, lựa chọn góp ý và kỷ lục Labs trên trình duyệt này?', 'Remove bookmarks, viewing history, feedback choice and Labs scores from this browser?')}</p>
        <button class="st-pill" type="button" data-cancel-clear>${w('Hủy', 'Cancel')}</button>
        <button class="st-pill" type="button" data-confirm-clear>${w('Xác nhận xóa', 'Confirm removal')}</button></div></details>
      <p class="lib-status" role="status"></p>
    </div></dialog>`;
}

// Trang chủ dùng thẻ lật HTML, không cần tải JavaScript của Labs.
export function homeTrial(items, url, lang) {
  if (!items.some(p => p.slug === 'linh-lam-english')) return '';
  const w = words(lang);
  return `<section class="word-trial" aria-labelledby="word-title">
    <div><p class="eyebrow">Linh &amp; Lâm · ${w('Từ vựng','Vocabulary')}</p>
    <h2 id="word-title">${w('Bạn sẽ nói thế nào?', 'Which word fits?')}</h2>
    <p>${w('Bạn muốn dời cuộc phỏng vấn sang thứ Sáu.', 'You need to move your interview to Friday.')}</p></div>
    <details><summary><span lang="en">Could we <u> … </u> our interview for Friday?</span>
      <small>${w('Lật thẻ', 'Flip card')} ↗</small></summary>
      <p><strong lang="en">reschedule</strong> · ${w('đổi lịch', 'arrange a new time')}</p>
      <a href="${h(url('p/linh-lam-english/#sample'))}">${w('Học thử 3 từ','Try three words')} →</a></details>
  </section>`;
}

export function homeLinks(items, url, lang) {
  const w = words(lang);
  const links = [
    ['labs/#piewheel', 'piewheel', 'PieWheel', w('Đổi chữ bằng một cử chỉ.', 'Change text with a gesture.')],
    ['labs/#happy-meal', 'happy-meal', 'Happy Meal', w('Chọn bữa trưa với 35.000 ₫.', 'Pick lunch for 35,000 ₫.')],
    ['labs/#studyos', 'studyos', 'StudyOS', w('Ôn 5 từ tuần này với StudyOS', 'Practice this week’s five words with StudyOS')],
    ['labs/#signal', '', w('Bắt tín hiệu','Catch the signal'), w('Thử tốc độ phản xạ.', 'Test your reaction speed.')]
  ].filter(([,id]) => !id || items.some(p => p.slug === id)).slice(0, 3);
  return `<section class="discover" aria-labelledby="discover-title"><div class="sec-head"><h2 id="discover-title">${w('Chơi thử trong một phút', 'Try it in a minute')}</h2>
    <a class="sec-more" href="${h(url('labs/'))}">${w('Mở Labs', 'Open Labs')} →</a></div>
    <div class="jump-grid">${links.map(([path, ,name,desc],i) => `<a href="${h(url(path))}"><small>0${i+1} ↗</small><strong>${name}</strong><span>${desc}</span></a>`).join('')}</div>
    <p class="journey-links"><a href="${h(url('devlog/'))}">${w('Chuyện hậu trường','Behind the scenes')} →</a>
    <a href="${h(url('changelog/#roadmap'))}">${w('Lộ trình sản phẩm','Roadmap')} →</a></p></section>`;
}

export function playground(items, url, lang) {
  const w = words(lang);
  const panels = [
    ['piewheel', 'PieWheel', w('Điều khiển nhanh','Shortcuts'), w('Giữ tâm vòng, kéo tới lệnh rồi thả. Bạn cũng có thể bấm từng lệnh.', 'Drag from the centre to a command and release, or click any command.'),
      `<div class="pie-pad"><button class="pie-hub" type="button">${w('Giữ', 'Hold')}</button>
        ${[w('Viết hoa','Uppercase'),w('Viết thường','Lowercase'),w('Đảo chữ','Reverse'),w('Đặt lại','Reset')].map((s,i)=>`<button type="button" data-command="${i}">${s}</button>`).join('')}</div>
      <span class="pie-before" hidden></span><output id="pie-out">${w('Khám phá Sài Gòn', 'Explore Saigon')}</output>`],
    ['happy-meal', 'Happy Meal', w('Thực đơn','Menu'), w('Chọn ngân sách rồi quay để gợi ý một món. Giá chỉ dùng minh họa.', 'Choose a budget and spin. Prices are illustrative.'),
      `<label class="budget">${w('Tối đa', 'Up to')} <select id="meal-budget"><option value="35">35.000 ₫</option><option value="50">50.000 ₫</option><option value="80">80.000 ₫</option></select></label>
       <label class="meal-option"><input type="checkbox" id="meatless"> ${w('Chỉ món chay', 'Vegetarian only')}</label>
       <div class="dish-pointer" aria-hidden="true"><div class="dish-wheel"></div></div><output id="dish-out">${w('Hôm nay ăn gì?', 'What’s for lunch?')}</output>
       <button type="button" class="btn primary" id="spin-meal">${w('Quay chọn món','Spin the wheel')}</button>`],
    ['studyos', 'StudyOS', w('Thẻ ghi nhớ','Flashcards'), w('Mỗi tuần một chủ đề với 5 từ. Lật thẻ rồi tự đánh giá mức độ ghi nhớ.', 'Practice five Vietnamese words per week. Flip a card and rate your recall.'),
      `<label class="budget">${w('Bộ thẻ', 'Deck')} <select id="deck-topic"></select></label>
       <div class="deck-status"><span id="deck-count"></span><progress max="5" value="0" aria-labelledby="deck-count"></progress></div><button type="button" id="flashcard"></button><div class="lab-buttons"><button type="button" data-rate="0">${w('Ôn lại','Review again')}</button>
      <button type="button" data-rate="1">${w('Đã nhớ','Got it')}</button><button type="button" id="restart-deck">${w('Bắt đầu lại','Restart')}</button></div><output id="deck-out"></output>`],
    ['orbit-lab', w('Phóng hành tinh', 'Planet slingshot'), w('Trọng lực · Celestia', 'Gravity · Celestia'),
      w('Chỉnh vận tốc rồi phóng một hành tinh quanh sao trung tâm. Bấm Đảo chiều để tua ngược quỹ đạo.', 'Adjust the speed and launch a planet around the central star. Press Reverse to retrace its orbit.'),
      `<svg class="orbit-sim" viewBox="0 0 260 180" role="img" aria-label="${w('Mô phỏng quỹ đạo hành tinh quanh ngôi sao trung tâm', 'Orbit simulation of a planet around a central star')}">
        <circle class="orbit-ring" cx="130" cy="90" r="58" fill="none"/>
        <path class="orbit-trail" id="orbit-trail" d="" fill="none"/>
        <circle class="orbit-star" cx="130" cy="90" r="13"/>
        <circle class="orbit-body" id="orbit-body" cx="130" cy="32" r="6"/>
      </svg>
      <label class="budget orbit-ctrl">${w('Vận tốc', 'Speed')} <input type="range" id="orbit-speed" min="60" max="155" step="5" value="100"> <span id="orbit-speed-val">100%</span></label>
      <div class="lab-buttons">
        <button type="button" class="btn primary" id="orbit-launch">${w('Phóng hành tinh', 'Launch planet')}</button>
        <button type="button" class="st-pill" id="orbit-reverse" aria-pressed="false">${w('Đảo chiều', 'Reverse')}</button>
        <button type="button" class="st-pill" id="orbit-reset">${w('Đặt lại', 'Reset')}</button>
      </div>
      <output id="orbit-out">${w('100% tạo quỹ đạo tròn · 75% rơi vào sao · 145% bay thoát.', '100% for a circular orbit · 75% falls inward · 145% escapes.')}</output>`],
    ['signal', w('Bắt tín hiệu', 'Signal test'), w('Phản xạ','Reaction'), w('Chờ chữ “Bấm ngay” rồi bấm nút hoặc nhấn Space. Thử 5 lượt để xem trung vị.', 'Wait for “Go” and click or press Space. Finish five rounds to see your median.'),
      `<button type="button" id="signal-start">${w('Bắt đầu', 'Start')}</button><output id="signal-out"></output>
      <p id="rounds" class="device-note"></p>
      <label class="meal-option"><input type="checkbox" id="remember-score"> ${w('Lưu kỷ lục trên máy này', 'Remember my best on this device')}</label>
      <p id="best-score" hidden></p><button class="st-pill" id="reset-signal" type="button">${w('Xóa kết quả', 'Clear scores')}</button>`]
  ];
  const available = panels.filter(([id]) => id === 'signal' || (id === 'orbit-lab' ? items.some(p => p.slug === 'celestia-lab') : items.some(p => p.slug === id)));
  return `<nav class="lab-buttons" aria-label="Labs">${available.map(([id, name])=>`<a href="#${id}">${name}</a>`).join('')}</nav>
    <section class="tryme-banner" aria-labelledby="tryme-banner-title">
      <div>
        <p class="eyebrow">TRYME · ${w('Phòng thử Windows giả lập', 'Virtual Windows Sandbox')}</p>
        <h2 id="tryme-banner-title">${w('Thử trực tiếp PieWheel, Dynamic Island và Desktop Pet cùng lúc', 'Try PieWheel, Dynamic Island & Desktop Pet together live')}</h2>
        <p>${w('Chia cửa sổ, tắt Mic 1 chạm, xem trước Clipboard và tập trung cùng bạn nhỏ pixel ngay trên trình duyệt — không cần tải hay cài đặt.', 'Snap windows, 1-tap Mic Mute, Clipboard Mini Preview, and focus with a taskbar pixel buddy right in your browser — zero install.')}</p>
      </div>
      <a class="btn primary" href="${h(url('try/'))}">${w('Mở TRYME ngay', 'Launch TRYME')} →</a>
    </section>
    <noscript>${w('Bật JavaScript để trải nghiệm các bản mô phỏng.', 'Enable JavaScript to use the simulations.')}</noscript>
    <section id="today" class="lab-calendar" aria-busy="true" aria-label="${w('Hôm nay trong Labs','Today in Labs')}">
      <div class="week-task">
        <h2>${w('Thử thách tuần này','Weekly challenge')}</h2>
        <p id="mission-description">${w('Thử một trong các bài thực hành bên dưới.', 'Explore one of the exercises below.')}</p><a id="mission-link" class="btn ghost" href="#signal">${w('Bắt đầu','Start')}</a>
        <output id="mission-status"></output>
      </div>
      ${items.some(p => p.slug === 'studyos') ? `<div class="daily-task">
        <h2>${w('Một từ mỗi ngày','Daily vocabulary')}</h2>
        <p id="daily-word" lang="${lang === 'en' ? 'vi' : 'en'}">…</p>
        <div id="daily-choices" role="group" aria-labelledby="daily-word"></div>
        <output id="daily-result" tabindex="-1"></output>
      </div>` : ''}
    </section>
    <div class="lab-grid">${available.map(([id, name, category, hint, body],i) => `<section class="lab-panel" id="${id}">
      <header><p class="eyebrow"><span>0${i + 1}</span> ${category}</p><h2>${name}</h2><p>${hint}</p></header>
      <div class="lab-stage" hidden>${body}</div>
      ${id === 'orbit-lab' ? `<a href="${h(url('p/celestia-lab/'))}">${w('Xem Celestia Lab', 'View Celestia Lab')} →</a>`
        : id !== 'signal' ? `<a href="${h(url('p/'+id+'/'))}">${w('Xem sản phẩm','View product')} →</a>`
        : `<a href="${h(url('changelog/#vote'))}">${w('Đề xuất thử nghiệm', 'Suggest an experiment')} →</a>`}
    </section>`).join('')}</div>`;
}

export function journal(items, url, lang, author, base, renderCover) {
  const w = words(lang);
  const stories = [
    ['piewheel', w('Một cú hất chuột thay cho chuyến đi tìm menu', 'A flick instead of a trip through menus'),
      w('Khi đang sửa một đoạn văn, việc đưa con trỏ lên thanh công cụ rồi quay lại đúng dòng làm đứt mạch đọc. PieWheel đặt các lệnh quanh điểm bạn đang trỏ tới.', 'Moving to a toolbar and finding the same line again can interrupt editing. PieWheel brings commands to your pointer.'),
      w('Điều thú vị nằm ở lúc thả tay. Hướng di chuyển chọn lệnh, còn thao tác thả phím xác nhận. Thử đổi chữ hoa trong Labs rồi so sánh với cách bấm nút thông thường.', 'The interesting part is the release. Direction selects a command and releasing the key confirms it. Try changing case in the Labs and compare it with clicking a button.')],
    ['studyos', w('Một buổi ôn bài khi mất Wi-Fi', 'A study session without Wi-Fi'),
      w('Một bộ thẻ học chỉ hữu ích nếu mở được ngay trước giờ thi. StudyOS có thể chạy khi mất mạng. Đây là một lý do để đặt khả năng truy cập tài liệu ngay trên thiết bị lên trước các tính năng trang trí.', 'A flashcard deck is only useful if it opens right before the exam. StudyOS works offline, a good reason to put access to local material first.'),
      w('Bản thử áp dụng cách này cho năm thẻ mỗi tuần. Từ chưa nhớ quay lại cuối hàng, từ đã nhớ được cất đi. Mục tiêu là cho người học biết chính xác còn bao nhiêu việc cần làm.', 'Our five-card weekly demo puts forgotten words at the end and sets known ones aside. It makes the remaining work visible.')],
    ['happy-meal', w('Hôm nay ăn gì khi chỉ còn 35.000 đồng?', 'What can I eat for 35,000₫?'),
      w('Một danh sách dài có thể khiến việc chọn bữa trưa khó hơn. Với Happy Meal, có thể bắt đầu bằng khu vực và ngân sách để thu hẹp lựa chọn.', 'A long list can make lunch harder to choose. Happy Meal starts with area and budget to narrow the choices.'),
      w('Trong bản thử, vòng quay chỉ chọn trong các món vừa túi tiền. Hãy đổi ngân sách để xem danh sách thay đổi. Vòng quay tạo bất ngờ trong giới hạn bạn chọn.', 'The demo only draws affordable meals. Change the budget to see the list change. The wheel adds surprise within your limits.')]
  ];
  const gameId = 'draw-weld-cart-survival';
  const game = items.find(p => p.slug === gameId);
  if (game) stories.push([gameId,
    w('Từ nét vẽ đến một chiếc xe chạy được', 'From a sketch to a moving cart'),
    w('Bảng vẽ chỉ có 12 × 7 ô. Từng khối đặt lên lưới sẽ thành một phần của xe trong thế giới 3D. Điều thú vị là bản vẽ đẹp chưa chắc đã đi qua được đoạn cầu gãy.', 'The drawing board has just 12 × 7 cells. Each block becomes a part of the cart in 3D. A beautiful design can still fail at the broken bridge.'),
    w('Mình muốn người chơi có thể sửa một chi tiết và thử lại. Bản xem trước 3D cho thấy cách các khối ghép với nhau, còn lịch sử hoàn tác giữ lại tối đa 15 bước.', 'I wanted players to be able to revise one detail and try again. The 3D preview shows how blocks fit together, and undo keeps up to 15 steps.')]);
  if (items.some(p => p.slug === 'celestia-lab')) stories.push(['celestia-lab',
    w('Bánh xe thời gian không cần phim quay sẵn', 'A time wheel without pre-recorded animation'),
    w('Ở nhà chiếu hình vũ trụ, mọi thiên thể đều chạy theo lực hấp dẫn tính thật. Điều khó nhất là khi người xem kéo bánh xe thời gian đi ngược lại, hành tinh vẫn phải quay về đúng vị trí cũ.', 'In a gravity planetarium, every body moves under live physics. The hard part is scrubbing the time wheel backwards and having planets retrace their exact orbits.'),
    w('Thay vì ghi lại lịch sử tọa độ rất tốn RAM, mô phỏng dùng phép tích phân đối xứng theo thời gian (Velocity Verlet) để tua xuôi hay ngược đều mượt như nhau.', 'Instead of buffering heavy coordinate histories in RAM, the simulation uses time-symmetric Velocity Verlet integration so forward and reverse scrubbing stay equally smooth.')]);
  if (items.some(p => p.slug === 'eclipse-ascension')) stories.push(['eclipse-ascension',
    w('Chặn đòn bằng nhịp nhìn thay vì đoán mò', 'Parrying by sight instead of guesswork'),
    w('Với một trận đấu boss tốc độ nhanh, cảm giác "bấm đúng mà vẫn trúng đòn" làm người chơi nản rất nhanh. Mình muốn mọi đòn phản công đều đọc được rõ ràng ngay trên màn hình.', 'In a fast boss encounter, feeling like you timed a block right and still took damage breaks trust fast. Every counter window needed to read clearly on screen.'),
    w('Mỗi đòn lao tới gắn với một vòng tròn khép dần quanh Kỵ Sĩ. Nhấn F đúng lúc chuyển đòn đánh sang tay bạn để ném trả bằng phím E — toàn bộ logic được khóa bởi 846 bài test tự động.', 'Each lunge pairs with a closing ring around the Knight. Pressing F on time captures the blow to throw back with E — locked down by 846 automated tests.')]);
  const notes = {
    [gameId]: [
      w('Thử thay đổi một chi tiết', 'Change just one detail'),
      w('Chọn một mẫu, chạy thử ở Dốc Phóng, rồi thay đổi vị trí một bánh xe. Giữ nguyên các phần còn lại để dễ nhận ra khác biệt khi tiếp đất.', 'Pick a template, test it on the ramp and then move one wheel. Keep everything else the same to see what changes on landing.'),
      w('Bản thử cần Roblox Studio. Trang dự án có hướng dẫn mở tệp và lịch sử thay đổi.', 'This build needs Roblox Studio. The project page includes file instructions and a release history.')
    ],
    'celestia-lab': [
      w('Thử giữ quỹ đạo không bị vỡ', 'Keep an orbit from breaking'),
      w('Đặt vận tốc ở mức 100% trong bản Phóng hành tinh ở Labs để tạo quỹ đạo gần tròn, sau đó thử giảm xuống 75% hoặc đẩy lên 145% để thấy ranh giới giữa rơi vào sao và vận tốc thoát.', 'Set speed to 100% in the Planet Slingshot Lab for a nearly circular orbit, then try 75% or 145% to feel the boundary between inward spiral and escape velocity.'),
      w('Bản Labs mô phỏng hệ 2 vật thể gọn nhẹ; bản đầy đủ Celestia Lab hỗ trợ 9 cảnh nhiều thiên thể và hố đen.', 'The Labs widget runs a lightweight two-body model; full Celestia Lab supports nine multi-body scenes and black holes.')
    ],
    'eclipse-ascension': [
      w('Nhịp 2 bước: Chặn rồi Ném trả', 'Two-beat rhythm: Parry then Return'),
      w('Thay vì chỉ giảm sát thương, mỗi pha chặn đúng bằng phím F giúp bạn giữ lại chính đòn của boss rồi ném ngược lại bằng phím E để phá thế phòng thủ.', 'Rather than merely mitigating damage, a well-timed F parry stores the boss’s own strike so E throws it back to break stance.'),
      w('Trang dự án có câu thử nhịp chặn đòn ở mục #sample, video 22 giây trận đấu thật và bản tải Windows thử nghiệm.', 'The project page includes a timing prompt in #sample, a 22-second gameplay video and a Windows preview build.')
    ],
    piewheel: [
      w('Làm sao tránh chọn nhầm?', 'How can I avoid accidental commands?'),
      w('Trong Labs, mình chừa một vùng an toàn quanh tâm. Kéo ra ngoài vùng này mới chọn lệnh. Đổi ý thì đưa con trỏ về tâm trước khi thả. Bốn nút quanh vòng cũng nhận phím Tab và Enter.', 'In Labs I left a safe area at the centre. Move beyond it to select a command, then return to the centre to cancel. All four commands are also reachable with Tab and Enter.'),
      w('Thử giữ tâm, kéo lên rồi quay lại trước khi thả. Chữ phải giữ nguyên. Lần sau, thả ở phía trên để thấy kết quả. Đây là mô phỏng trong trình duyệt. Khi cài app, hãy chọn bản Windows hoặc macOS phù hợp.', 'Drag up, return to the centre and release. The text should stay unchanged. Release at the top next time to see the effect. This browser demo is separate from the Windows and macOS builds.')
    ],
    studyos: [
      w('Tại sao từ khó lại quay lại cuối lượt?', 'Why do difficult words return at the end?'),
      w('Mình tách việc lật thẻ khỏi việc đánh giá. Khi chọn Ôn lại, từ đó được xếp xuống cuối hàng. Thanh tiến độ chỉ tăng sau khi bạn chọn Đã nhớ. Cách này giúp mình thấy đúng số từ còn vướng.', 'I separated revealing a card from grading it. Review again puts the word at the back of the queue. Only Got it advances the progress bar. That makes the remaining work visible.'),
      w('Thử đánh dấu từ đầu tiên cần ôn lại, hoàn thành bốn từ sau và kiểm tra từ đầu có quay lại không. Labs dùng dữ liệu mẫu trên trang. Để kiểm tra chế độ offline của StudyOS, hãy mở một bộ thẻ trong app, ngắt mạng rồi thử ôn lại trước khi kết nối.', 'Mark the first word for review and finish the other four. Check that the first word returns. Labs uses sample data on this page. To check StudyOS offline, open a deck in the app, disconnect and try reviewing it before reconnecting.')
    ],
    'happy-meal': [
      w('Tại sao lọc trước khi quay?', 'Why filter before spinning?'),
      w('Mình lọc món theo ngân sách và lựa chọn ăn chay trước khi vẽ các phần trên vòng. Nếu bạn đổi món, lượt kế tiếp bỏ qua món vừa ra khi còn lựa chọn khác.', 'I filter by budget and vegetarian preference before drawing the slices. When alternatives exist, the next spin skips the previous dish.'),
      w('Thử 35.000 đồng, chọn món chay và quay hai lần. Kiểm tra cả giá và tên món. Giá trong bản thử chỉ để minh họa.', 'Try 35,000 ₫, select vegetarian only and spin twice. Check the prices and the two dish names. The demo prices are illustrative.')
    ]
  };
  // Minh họa thay đổi trong một tác vụ, không suy diễn số liệu sử dụng.
  const walkthrough = {
    piewheel: [w('Tìm lệnh trong menu', 'Find a menu item'), w('Kéo và thả ngay tại con trỏ', 'Drag and release at the cursor')],
    studyos: [w('Ôn lại toàn bộ', 'Repeat the whole deck'), w('Ôn lại những thẻ chưa nhớ', 'Revisit missed cards')],
    'happy-meal': [w('Xem mọi địa điểm', 'Browse every place'), w('Chỉ quay món vừa túi tiền', 'Spin within a budget')],
    'draw-weld-cart-survival': [w('Nét vẽ trên mặt phẳng', 'A flat sketch'), w('Xe lăn bánh trong không gian 3D', 'A vehicle that moves in 3D')],
    'celestia-lab': [w('Phim quỹ đạo dựng sẵn', 'Pre-baked orbit clip'), w('Lực hấp dẫn tính thật, tua xuôi ngược', 'Live gravity, forward & reverse')],
    'eclipse-ascension': [w('Đoán khung chặn đòn ẩn', 'Guessing hidden parry frames'), w('Vòng tín hiệu rõ để chặn & ném trả', 'Clear telegraph to parry & return')]
  };
  const posts = stories.filter(([slug]) => items.some(p => p.slug === slug));
  return `<p class="byline">${h(author)} · DevOrbit</p>
    <nav class="lab-buttons" aria-label="Devlog">${posts.map(([id]) => `<a href="#${id}">${h(items.find(p=>p.slug===id).name)}</a>`).join('')}</nav>
      ${posts.length ? `<details class="build-notes" id="build-notes"><summary>${w('Đang làm gì với DevOrbit?', 'DevOrbit updates')}</summary>
      <ol>
        <li><time datetime="2026-12-25">25/12/2026</time><p>${w('Mình thêm Newsfeed "Hôm nay / Tuần này có gì mới?" trên Nhật ký, rà soát bảo mật/Ops toàn dự án, tinh chỉnh giao diện 1280px và hoàn thiện đủ 27/27 bản thử tương tác.', 'Added the "What’s new today / this week?" Newsfeed on Changelog, completed a full security/Ops audit, refined 1280px layouts and finished interactive samples for all 27 projects.')}</p></li>
        <li><time datetime="2026-12-20">20/12/2026</time><p>${w('Mình đang giảm dung lượng trang chủ trên điện thoại, tách phần tải và thư viện ảnh sang trang dự án. Nền sao giờ tiếp tục trôi khi cuộn.', 'I’m reducing the mobile home page payload by moving downloads and gallery code to project pages. The stars now keep moving as you scroll.')}</p></li>
        <li><time datetime="2026-12-19">19/12/2026</time><p>${w('Mình thêm cách chọn dự án theo nhu cầu và mở bản đồ toàn màn hình. Bạn có thể tìm bằng tên hoặc khám phá từng quỹ đạo.', 'I added filters for what you want to do and a full-screen map. Search by name or explore each orbit.')}</p></li>
      </ol>
      <a href="${h(url('changelog/#vote'))}">${w('Gợi ý việc tiếp theo','Suggest what comes next')} →</a>
    </details>` : ''}
    <div class="stories">${posts.map(([id,title,intro,detail]) => {
      const p = items.find(x => x.slug === id);
      const shot = p.media?.[0];
      const [before, after] = walkthrough[id];
      const video = id === 'piewheel' && hasClip(p) && withClip(p, base, lang).video;
      const poster = shot ? renderCover(shot.url, shot.description) : p.cover ? renderCover(p.cover) : '';
      const play = w('Xem thao tác trong Labs', 'Watch the Labs demo');
      const media = video ? `<a class="video-poster" data-ev="video_start" href="${h(video)}" data-video="${h(video)}" data-title="PieWheel · Labs" data-fail="${w('Mở video gốc', 'Open original video')}">${poster}<span class="play">${play} ▶</span></a>` : poster;
      const actionLink = id === gameId ? `<a href="${h(url('p/'+id+'/#bat-dau'))}">Roblox Studio →</a>`
        : id === 'celestia-lab' ? `<a href="${h(url('labs/#orbit-lab'))}">${w('Thử phóng hành tinh','Try Planet Slingshot')} →</a>`
        : id === 'eclipse-ascension' ? `<a href="${h(url('p/'+id+'/#sample'))}">${w('Thử canh chặn đòn','Try parry timing')} →</a>`
        : `<a href="${h(url('labs/#'+id))}">${w('Thử tương tác','Try it')} →</a>`;
      return `<article id="${id}">${media}
        <p class="eyebrow">${h(p.name)}</p><h2>${title}</h2><p>${intro}</p>
        <div class="story-change"><span>${before}</span><strong>→ ${after}</strong></div><p>${detail}</p>
        <h3>${notes[id][0]}</h3><p>${notes[id][1]}</p><p>${notes[id][2]}</p>${study(id, lang)}
        ${actionLink} · <a href="${h(url('p/'+id+'/'))}">${h(p.name)}</a></article>`;
    }).join('')}</div>
    <h2>${w('Những dấu mốc của mình', 'Milestones')}</h2><ol class="journey">${items.map(p=>({p,c:releases(p).filter(c=>c.date).at(-1)})).filter(x=>x.c)
      .sort((a,b)=>a.c.date.localeCompare(b.c.date)).map(({p,c})=>`<li><time>${h(c.date)}</time> <a href="${h(url('p/'+p.slug+'/#thay-doi'))}">${h(p.name)}</a></li>`).join('')}</ol>
    <p>${w('Ngày sớm nhất còn lưu trong nhật ký công khai của mỗi dự án.', 'Earliest date in the public log for each project.')}</p><a href="${h(url('uses/'))}">${w('Về mình và bộ công cụ','About me and my tools')} →</a>`;
}

export function plans(items, url, lang, profile) {
  const w = words(lang);
  const ideas = [
    ['piewheel', w('Tùy chỉnh lệnh trên vòng tròn trong Labs','Customise Labs wheel commands')],
    ['studyos', w('Tạo bộ thẻ ôn tập của riêng bạn','Build your own practice deck')],
    ['happy-meal', w('Tạo danh sách quán ăn theo khu vực','Group restaurants by area')],
    ['signal', w('Thử phản xạ với tín hiệu âm thanh','Try a sound cue for the reaction test')]
  ].filter(([id]) => id === 'signal' || items.some(p => p.slug === id));
  const email = profile?.contacts?.find(c=>c.url.startsWith('mailto:'))?.url;
  return `<div class="plan-grid">
    <div><strong>${w('Hiện tại','Now')}</strong><p><a href="${h(url('labs/'))}">Labs</a> · ${w('Đã mở thử nghiệm, đang nhận góp ý.', 'Open for feedback.')}</p></div>
    <div><strong>${w('Tiếp theo','Next')}</strong><p>${w('Xem xét phản hồi để chọn demo cần cải thiện.', 'Review feedback to prioritise demo improvements.')}</p></div>
    <div><strong>${w('Ý tưởng','Ideas')}</strong><p><a href="#vote">${email ? w('Gửi ý tưởng qua email','Suggest by email') : w('Góp ý cho Labs','Suggest an idea')}</a> · ${w('Chưa chốt lịch phát hành.', 'No release dates confirmed.')}</p></div></div>
    <details class="feedback" id="vote"><summary>${w(email ? 'Đề xuất qua email' : 'Góp ý', email ? 'Suggest by email' : 'Feedback')}</summary>
      <noscript><p>${w('Bật JavaScript để chọn ý tưởng hoặc sao chép góp ý.', 'Enable JavaScript to select an idea or copy feedback.')} ${email ? w('Bạn cũng có thể viết góp ý trực tiếp trong email.', 'You can also write your feedback directly in an email.') : ''}</p></noscript>
      <div class="feedback-input" hidden>
        <p>${w('Lựa chọn chỉ lưu trên máy này. Để Lâm nhận được ý kiến, hãy nhấn Gửi trong ứng dụng email hoặc sao chép nội dung để chia sẻ.', 'Your choice stays on this device. Press Send in your email app or copy the text to share it.')}</p>
        ${items.length ? `<label class="project-pick">${w('Bạn muốn mình phát triển dự án nào tiếp theo?', 'Which project should I work on next?')}
          <select id="project-vote"><option value="">${w('Chọn dự án','Choose a project')}</option>${items.map(p => `<option value="${h(p.slug)}">${h(p.name)}</option>`).join('')}</select></label>` : ''}
        <button type="button" class="st-pill" data-reset-vote>${w('Bỏ lựa chọn','Clear selection')}</button>
        <fieldset><legend>DevOrbit Labs</legend>${ideas.map(([id,s])=>`<label><input type="radio" name="idea" value="${id}"> <span>${s}</span></label>`).join('')}</fieldset>
        <label>${w('Góp ý thêm','Feedback')}<textarea maxlength="600" rows="3"></textarea></label>
      </div>
      ${email ? `<a class="btn primary" data-feedback="${h(email)}" href="${h(email)}">${w('Soạn email','Draft email')}</a> <span class="mail-address">${h(email.replace(/^mailto:/, '').split('?')[0])}</span>` : ''}
      <button type="button" class="st-pill" data-copy-vote hidden>${w('Sao chép nội dung', 'Copy feedback')}</button><p role="status"></p>
    </details>`;
}
