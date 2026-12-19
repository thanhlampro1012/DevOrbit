// Nội dung biên tập công khai. Chỉ liên kết tới sản phẩm có trong bản đã duyệt.
import { esc as h } from '../../packages/domain/rules.js';

export const demos = ['piewheel', 'happy-meal', 'studyos'];
export const clipSlugs = [...demos, 'desktop-pet', 'motion-control-studio', 'voice-studio', 'night-bus-express'];
export function hasClip(p) {
  if (p.video || !clipSlugs.includes(p.slug) || !p.cover?.endsWith('/covers/' + p.slug + '.jpg')) return false;
  return demos.includes(p.slug) || [1,2,3].every(n => p.media?.some(m => m.url.endsWith('/screens/' + p.slug + '/0' + n + '.jpg')));
}
export function withClip(p, base, lang) {
  if (!hasClip(p)) return p;
  const w = words(lang);
  const kind = demos.includes(p.slug) ? w('Mô phỏng trong Playground', 'Playground simulation')
    : p.slug === 'night-bus-express' ? w('Video giới thiệu bằng ảnh bìa', 'Game artwork tour')
    : w('Video giới thiệu qua ảnh giao diện', 'Interface screenshot tour');
  const captions = {
    piewheel: w('Giữ và kéo để đổi chữ hoa, chữ thường và đảo chuỗi.', 'Drag to change case or reverse text.'),
    studyos: w('Lật thẻ và đánh dấu ba từ đã nhớ.', 'Flip cards and mark three words as learned.'),
    'happy-meal': w('Đổi ngân sách rồi quay để chọn món.', 'Change the budget and spin to pick a meal.')
  };
  return { ...p, video: new URL('assets/clips/' + p.slug + '.webm', base.replace(/\/?$/, '/')).href,
    poster: p.cover, clipKind: kind, videoCaption: captions[p.slug] || p.media.slice(0,3).map(m=>m.description).join(' · ') };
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

export function library(lang) {
  const w = words(lang);
  return `<dialog class="library" aria-labelledby="library-title">
    <div class="preview-head"><strong id="library-title">${w('Góc của bạn', 'Your library')}</strong><form method="dialog"><button class="preview-close" autofocus>${w('Đóng', 'Close')}</button></form></div>
    <div class="library-body">
      <p class="device-note">${w('Lưu trên trình duyệt này. Đánh dấu sao để theo dõi bản mới.', 'Stored in this browser. Star products to follow updates.')}</p>
      <div class="lib-tabs">${[['new',w('Có gì mới', 'New')],['saved',w('Đã lưu','Saved')],['recent',w('Gần đây','Recent')]].map(([k, label]) => `<button class="st-pill" data-list="${k}" type="button">${label}</button>`).join('')}</div>
      <div class="lib-results"></div>
      <details><summary>${w('Dữ liệu trên thiết bị', 'Device data')}</summary>
      <label class="pref"><input type="checkbox" id="history-pref"> ${w('Ghi nhớ các sản phẩm đã xem', 'Remember recently viewed products')}</label>
      <label class="pref"><input type="checkbox" id="stats-pref"> ${w('Chia sẻ số lần tương tác ẩn danh với tác giả', 'Share anonymous interaction counts with the author')}</label>
      <p>${w('Không gửi nội dung góp ý, danh sách đã lưu hoặc mã định danh. DNT/GPC luôn được ưu tiên.', 'No feedback text, saved list or identifiers are sent. DNT/GPC takes precedence.')}</p>
      <button class="st-pill" type="button" data-clear-library>${w('Xóa dữ liệu của góc này', 'Clear library data')}</button></details>
      <p class="lib-status" role="status"></p>
    </div></dialog>`;
}

export function homeLinks(items, url, lang) {
  const w = words(lang);
  return `<section class="discover" aria-labelledby="discover-title"><h2 id="discover-title">${w('Chơi thử trong một phút', 'Try it in a minute')}</h2>
    <div class="jump-grid">${[
      ['labs/', '01', w('Mở Playground', 'Open Playground'), w('Thử ngay trong trình duyệt, không cần cài đặt.', 'Try interactive demos in your browser.')],
      ['devlog/', '02', w('Chuyện hậu trường', 'Behind the scenes'), w('Từ một bất tiện nhỏ đến cách giải quyết bằng code.', 'How everyday problems become software.')],
      ['changelog/#roadmap', '03', w('Bạn muốn thử gì tiếp?', 'What should come next?'), w('Xem lộ trình và bình chọn cho ý tưởng tiếp theo.', 'Explore the roadmap and vote for an idea.')]
    ].map(([path, i, name, desc]) => `<a href="${h(url(path))}"><small>${i} ↗</small><strong>${name}</strong><span>${desc}</span></a>`).join('')}</div>
    ${items.some(p => p.slug === 'our-little-universe') ? `<p class="personal-note">${w('Dự án cá nhân', 'Personal project')} · <a href="${h(url('p/our-little-universe/'))}">our little universe</a> · ${w('Chỉ giới thiệu thiết kế, không mở dữ liệu riêng tư.', 'A design showcase with private content kept offline.')}</p>` : ''}</section>`;
}

export function playground(items, url, lang) {
  const w = words(lang);
  const panels = [
    ['piewheel', 'PieWheel', w('Giữ tâm vòng, kéo tới lệnh rồi thả. Bạn cũng có thể bấm từng lệnh.', 'Drag from the centre to a command and release, or click any command.'),
      `<div class="pie-pad"><button class="pie-hub" type="button">${w('Giữ', 'Hold')}</button>
        ${[w('Viết hoa','Uppercase'),w('Viết thường','Lowercase'),w('Đảo chữ','Reverse'),w('Đặt lại','Reset')].map((s,i)=>`<button type="button" data-command="${i}">${s}</button>`).join('')}</div>
      <output id="pie-out">Hello DevOrbit</output>`],
    ['happy-meal', 'Happy Meal', w('Chọn ngân sách rồi quay để gợi ý một món. Giá chỉ dùng minh họa.', 'Choose a budget and spin. Prices are illustrative.'),
      `<label class="budget">${w('Tối đa', 'Up to')} <select id="meal-budget"><option value="35">35.000 ₫</option><option value="50">50.000 ₫</option><option value="80">80.000 ₫</option></select></label>
       <div class="dish-wheel" aria-hidden="true"></div><output id="dish-out">${w('Hôm nay ăn gì?', 'What’s for lunch?')}</output>
       <button type="button" class="btn primary" id="spin-meal">${w('Quay chọn món','Spin the wheel')}</button>`],
    ['studyos', 'StudyOS', w('Ôn ba từ tiếng Anh. Lật thẻ, rồi tự đánh giá mức độ ghi nhớ.', 'Review three Vietnamese words. Flip a card and rate your recall.'),
      `<span id="deck-count"></span><button type="button" id="flashcard"></button><div class="lab-buttons"><button type="button" data-rate="0">${w('Ôn lại','Review again')}</button>
      <button type="button" data-rate="1">${w('Đã nhớ','Got it')}</button><button type="button" id="restart-deck">${w('Bắt đầu lại','Restart')}</button></div><output id="deck-out"></output>`],
    ['signal', w('Bắt tín hiệu', 'Signal test'), w('Thử nghiệm phản xạ. Chờ chữ “Bấm ngay” rồi bấm nút hoặc nhấn Space.', 'A reaction experiment. Wait for “Go” and click or press Space.'),
      `<button type="button" id="signal-start">${w('Bắt đầu', 'Start')}</button><output id="signal-out"></output>`]
  ];
  const available = panels.filter(([id]) => id === 'signal' || items.some(p => p.slug === id));
  return `<nav class="lab-buttons" aria-label="Playground">${available.map(([id, name])=>`<a href="#${id}">${name}</a>`).join('')}</nav>
    <noscript>${w('Bật JavaScript để trải nghiệm các bản mô phỏng.', 'Enable JavaScript to use the simulations.')}</noscript>
    <div class="lab-grid">${available.map(([id, name, hint, body]) => `<section class="lab-panel" id="${id}">
      <header><p class="eyebrow">${id === 'signal' ? 'DevOrbit Labs' : w('Mô phỏng', 'Simulation')}</p><h2>${name}</h2><p>${hint}</p></header>
      <div class="lab-stage" hidden>${body}</div>
      ${id !== 'signal' ? `<a href="${h(url('p/'+id+'/'))}">${w('Xem sản phẩm','View product')} →</a>` : `<a href="${h(url('changelog/#vote'))}">${w('Đề xuất thử nghiệm', 'Suggest an experiment')} →</a>`}
    </section>`).join('')}</div>`;
}

export function journal(items, url, lang, author) {
  const w = words(lang);
  const stories = [
    ['piewheel', w('Một cú hất chuột thay cho chuyến đi tìm menu', 'A flick instead of a trip through menus'),
      w('Khi đang sửa một đoạn văn, việc đưa con trỏ lên thanh công cụ rồi quay lại đúng dòng làm đứt mạch đọc. PieWheel đặt các lệnh quanh điểm bạn đang trỏ tới.', 'Moving to a toolbar and finding the same line again can interrupt editing. PieWheel brings commands to your pointer.'),
      w('Điều thú vị nằm ở lúc thả tay. Hướng di chuyển chọn lệnh, còn thao tác thả phím xác nhận. Thử đổi chữ hoa trong Playground rồi so sánh với cách bấm nút thông thường.', 'The interesting part is the release. Direction selects a command and releasing the key confirms it. Try changing case in the Playground and compare it with clicking a button.')],
    ['studyos', w('Một buổi ôn bài khi mất Wi-Fi', 'A study session without Wi-Fi'),
      w('Một bộ thẻ học chỉ hữu ích nếu mở được ngay trước giờ thi. StudyOS có thể chạy khi mất mạng. Đây là một lý do để đặt khả năng truy cập tài liệu ngay trên thiết bị lên trước các tính năng trang trí.', 'A flashcard deck is only useful if it opens right before the exam. StudyOS works offline, a good reason to put access to local material first.'),
      w('Bản thử rút bài học này xuống ba thẻ. Từ chưa nhớ quay lại cuối hàng, từ đã nhớ được cất đi. Mục tiêu là cho người học biết chính xác còn bao nhiêu việc cần làm.', 'Our three-card demo puts forgotten words at the end and sets known ones aside. It makes the remaining work visible.')],
    ['happy-meal', w('Hôm nay ăn gì khi chỉ còn 35.000 đồng?', 'What can I eat for 35,000₫?'),
      w('Một danh sách dài có thể khiến việc chọn bữa trưa khó hơn. Với Happy Meal, có thể bắt đầu bằng khu vực và ngân sách để thu hẹp lựa chọn.', 'A long list can make lunch harder to choose. Happy Meal starts with area and budget to narrow the choices.'),
      w('Trong bản thử, vòng quay chỉ chọn trong các món vừa túi tiền. Hãy đổi ngân sách để xem danh sách thay đổi. Vòng quay tạo bất ngờ trong giới hạn bạn chọn.', 'The demo only draws affordable meals. Change the budget to see the list change. The wheel adds surprise within your limits.')]
  ];
  const posts = stories.filter(([slug]) => items.some(p => p.slug === slug));
  return `<p class="byline">${h(author)} · DevOrbit</p>
    <nav class="lab-buttons" aria-label="Devlog">${posts.map(([id]) => `<a href="#${id}">${h(items.find(p=>p.slug===id).name)}</a>`).join('')}</nav>
    <div class="stories">${posts.map(([id,title,intro,detail]) => {
      const p = items.find(x => x.slug === id);
      return `<article id="${id}">${p.cover ? `<img loading="lazy" src="${h(p.cover)}" alt="" width="640" height="360">` : ''}
        <p class="eyebrow">${h(p.name)}</p><h2>${title}</h2><p>${intro}</p><p>${detail}</p>
        <a href="${h(url('labs/#'+id))}">${w('Thử tương tác','Try it')} →</a> · <a href="${h(url('p/'+id+'/'))}">${h(p.name)}</a></article>`;
    }).join('')}</div>
    <h2>${w('Những dấu mốc của mình', 'Milestones')}</h2><ol class="journey">${items.map(p=>({p,c:releases(p).filter(c=>c.date).at(-1)})).filter(x=>x.c)
      .sort((a,b)=>a.c.date.localeCompare(b.c.date)).map(({p,c})=>`<li><time>${h(c.date)}</time> <a href="${h(url('p/'+p.slug+'/#thay-doi'))}">${h(p.name)}</a></li>`).join('')}</ol>
    <p>${w('Ngày sớm nhất còn lưu trong nhật ký công khai của mỗi dự án.', 'Earliest date in the public log for each project.')}</p><a href="${h(url('uses/'))}">${w('Về mình và bộ công cụ','About me and my tools')} →</a>`;
}

export function plans(items, url, lang, profile) {
  const w = words(lang);
  const ideas = [
    ['piewheel', w('Tùy chỉnh lệnh trên vòng tròn trong Playground','Customise Playground wheel commands')],
    ['studyos', w('Tạo bộ thẻ ôn tập của riêng bạn','Build your own practice deck')],
    ['happy-meal', w('Thêm bộ lọc món chay cho vòng quay','Add a vegetarian filter to the wheel')],
    ['signal', w('So sánh thời gian phản xạ sau năm lượt','Compare reaction times over five rounds')]
  ].filter(([id]) => id === 'signal' || items.some(p => p.slug === id));
  const email = profile?.contacts?.find(c=>c.url.startsWith('mailto:'))?.url;
  return `<div class="plan-grid">
    <div><strong>${w('Hiện tại','Now')}</strong><p><a href="${h(url('labs/'))}">Playground</a> · ${w('Đã mở thử nghiệm, đang nhận góp ý.', 'Open for feedback.')}</p></div>
    <div><strong>${w('Tiếp theo','Next')}</strong><p>${w('Xem xét phản hồi để chọn demo cần cải thiện.', 'Review feedback to prioritise demo improvements.')}</p></div>
    <div><strong>${w('Ý tưởng','Ideas')}</strong><p><a href="#vote">${w('Bình chọn cho Labs','Vote for Labs')}</a> · ${w('Chưa chốt lịch phát hành.', 'No release dates confirmed.')}</p></div></div>
    <details class="feedback" id="vote"><summary>${w('Bình chọn và góp ý', 'Vote and send feedback')}</summary>
      <noscript><p>${w('Bật JavaScript để bình chọn hoặc sao chép góp ý.', 'Enable JavaScript to vote or copy feedback.')} ${email ? w('Bạn cũng có thể viết góp ý trực tiếp trong email.', 'You can also write your feedback directly in an email.') : ''}</p></noscript>
      <div class="feedback-input" hidden>
        <p>${w('Chọn một ý tưởng. Lựa chọn được lưu trên thiết bị. Gửi thư sau khi xem lại hoặc sao chép nội dung để chia sẻ.', 'Pick an idea. Your choice stays on this device. Review and send the email or copy the text to share it.')}</p>
        <fieldset><legend>DevOrbit Labs</legend>${ideas.map(([id,s])=>`<label><input type="radio" name="idea" value="${id}"> <span>${s}</span></label>`).join('')}</fieldset>
        <label>${w('Góp ý thêm','Feedback')}<textarea maxlength="600" rows="3"></textarea></label>
      </div>
      ${email ? `<a class="btn primary" data-feedback="${h(email)}" href="${h(email)}">${w('Soạn email','Draft email')}</a>` : ''}
      <button type="button" class="st-pill" data-copy-vote hidden>${w('Sao chép nội dung', 'Copy feedback')}</button><p role="status"></p>
    </details>`;
}
