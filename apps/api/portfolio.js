// CV và phân tích chỉ liên kết đến các dự án đã được duyệt công khai.
import { esc as h } from '../../packages/domain/rules.js';

const work = [
  ['studyos', 'Web',
    'Tổ chức môn học và ôn thẻ ngay cả khi mất mạng. Dữ liệu học được lưu trên thiết bị bằng IndexedDB.',
    'Built a study workspace for courses and flashcards. Local storage in IndexedDB keeps review sessions available offline.'],
  ['piewheel', 'Desktop',
    'Đưa các lệnh thường dùng vào menu vòng. Người dùng giữ phím, chọn hướng bằng chuột rồi thả để chạy lệnh.',
    'Built a radial menu for frequent commands. Hold a key, point in a direction and release to run the chosen action.'],
  ['draw-weld-cart-survival', 'Game',
    'Biến nét vẽ 2D thành xe 3D có thể lắp bánh, thử độ cân bằng và lái qua địa hình trong Roblox.',
    'Turned 2D sketches into driveable 3D carts in Roblox. Players attach wheels, test balance and cross changing terrain.']
];

export function resume({ items, author, lang, profile, renderUpdate, url, background }) {
  if (!background || !profile) return '';
  const en = lang === 'en';
  const w = (vi, english) => en ? english : vi;
  const milestones = [];
  const projects = work.map(([id, area, vi, english]) => {
    const p = items.find(item => item.slug === id);
    if (!p) return '';
    const stack = (p.stack || []).slice(0, 3).join(' · ');
    const link = url('p/' + id + '/');
    const first = (p.changelog || []).filter(c => c.date && c.notes).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (first) milestones.push({ p, c:first });
    return `<li class="cv-project" data-area="${area}"><p class="cv-area">${area}</p><div>
      <h3><a href="${h(link)}">${h(p.name)} ↗</a></h3>
      <p>${w(vi, english)}</p><p class="cv-stack">${h(stack)}</p>
      <a class="cv-study" href="${h(url('devlog/#' + id))}">${w('Đọc quyết định thiết kế', 'Read the design decision')} →</a>
    </div></li>`;
  }).filter(Boolean);
  const contacts = (profile.contacts || []).filter(c => c.url.startsWith('mailto:') || /^https:\/\/github\.com\//i.test(c.url));
  return `<section id="cv" class="resume" aria-labelledby="cv-heading" tabindex="-1">
    <header><div><p class="eyebrow">${w('Hồ sơ phát triển phần mềm', 'Software development')}</p>
      <h2 id="cv-heading"><span class="cv-screen">CV · </span>${h(author || 'DevOrbit')}</h2></div>
      <button type="button" hidden class="btn ghost cv-print">${w('In hoặc lưu PDF', 'Print or save PDF')}</button></header>
    <div class="cv-contacts">${contacts.map(c => `<a href="${h(c.url)}">${h(c.url.replace(/^(mailto:|https:\/\/)/, ''))}</a>`).join('')}</div>
    <h3 id="uses-bio">${w('Học vấn và kinh nghiệm','Background')}</h3>${background}
    ${projects.length ? `<h3>${w('Hướng phát triển','Focus')}</h3><p class="cv-focus">${w(
      'Mình quan tâm đến các công cụ giúp người dùng duy trì việc học, rút ngắn thao tác trên máy tính và tự tạo thế giới trong game.',
      'I focus on tools that support regular study, speed up desktop tasks and let players build their own worlds.')}</p>
    ${milestones.length > 1 ? `<details class="cv-screen cv-journey"><summary>${w('Hành trình qua các bản cập nhật', 'Project milestones')}</summary>
      <p>${w('Mốc sớm nhất có ghi chú trong nhật ký của từng dự án tiêu biểu.', 'The earliest documented update for each selected project.')}</p>
      <ol class="uses-now">${milestones.sort((a, b) => a.c.date.localeCompare(b.c.date)).map(renderUpdate).join('')}</ol>
    </details>` : ''}
    <div class="cv-toolbar"><h3>${w('Dự án tiêu biểu','Selected projects')}</h3>
      <div role="group" hidden aria-label="${w('Lọc CV theo lĩnh vực', 'Filter CV by area')}">
        <button class="st-pill" type="button" aria-pressed="true" data-area="">${w('Tất cả','All')}</button>
      </div></div>
    <ul class="cv-list">${projects.join('')}</ul>` : ''}
    <a class="cv-site" href="${h(url(''))}">${h(url('').replace(/^https:\/\//, ''))}</a>
  </section>`;
}

export function study(id, lang) {
  const w = (vi, en) => lang === 'en' ? en : vi;
  const stories = {
    piewheel: [
      w('Kéo ngược để hủy', 'A way to back out'),
      w('Người dùng có thể đổi ý sau khi đã kéo đến một lệnh. Nếu chạy ngay khi trỏ tới, một cử động tay sẽ làm thay đổi văn bản.', 'A user may change their mind mid-gesture. Executing on hover would turn a small hand movement into an unwanted edit.'),
      w('Nút giữa giữ con trỏ. Bộ chọn hướng so sánh khoảng cách theo hai trục để tô sáng lệnh. Chỉ khi thả ở một hướng hợp lệ, văn bản mới thay đổi.', 'The centre button captures the pointer. A direction picker compares the two axes to preview a command. Only releasing in a valid direction commits the change.'),
      w('Vùng hủy rộng hơn giúp tránh chọn nhầm, nhưng người dùng phải kéo xa hơn. Trong Labs, bán kính là 32 pixel. Bốn nút lệnh dùng được bằng phím.', 'A larger cancel zone prevents slips at the cost of a longer gesture. The demo uses a 32-pixel radius. All four commands also work by keyboard.'),
      'const next = Math.hypot(x,y) < 32 ? -1 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);',
      w('Kéo lên, quay lại tâm rồi thả. Văn bản phải giữ nguyên. Thử lại và thả ở phía trên để viết hoa.', 'Drag up, return to the centre and release. The text should stay unchanged. Repeat and release at the top to make it uppercase.')
    ],
    studyos: [
      w('Từ chưa nhớ đi đâu?', 'Where does a missed card go?'),
      w('Đếm số lần lật thẻ có thể báo đã học xong trong khi người học vẫn quên một từ.', 'Counting flips can signal completion even when one word still needs practice.'),
      w('Bộ thẻ có một hàng đợi chỉ chứa mã thẻ. Khi tự đánh giá, thẻ đầu rời hàng. Thẻ chưa thuộc quay lại cuối hàng. Tiến độ bằng tổng số thẻ trừ số còn lại.', 'A queue contains card IDs. Rating a card removes it from the front. A missed card goes to the back. Progress equals the total minus the remaining count.'),
      w('Cách này giữ đúng thứ tự khi mở lại trên cùng trình duyệt nếu đã bật lịch sử. Bản thử không dự đoán ngày quên hoặc đồng bộ tài khoản.', 'With history enabled the same browser can restore the exact order. The demo does not predict forgetting dates or sync accounts.'),
      "const card = queue.shift();\nif (el.dataset.rate === '0') { missed.add(card); queue.push(card); }",
      w('Đánh dấu từ đầu tiên cần ôn, nhớ bốn từ sau. Từ đầu tiên sẽ xuất hiện lại và thanh tiến độ dừng ở 4/5.', 'Mark the first word for review and the next four as known. The first word reappears with progress at 4/5.')
    ],
    'happy-meal': [
      w('Một vòng quay có giới hạn', 'A wheel with constraints'),
      w('Chọn ngẫu nhiên rồi mới so giá có thể đưa ra món vượt ngân sách, kể cả khi trên vòng còn nhiều lựa chọn hợp lệ.', 'Picking before checking the price could land on a meal over budget despite having several affordable options.'),
      w('Mỗi lần đổi bộ lọc, ứng dụng lập danh sách hợp lệ, vẽ lại các phần của vòng và dùng cùng danh sách để chọn kết quả.', 'Each filter change builds an eligible list. The wheel segments and the final pick both use that list.'),
      w('Giá của bản thử được tính theo nghìn đồng. Khi có nhiều món, lượt kế tiếp tránh món vừa chọn. Khi chỉ có một món, ứng dụng vẫn cho chọn món đó.', 'Demo prices use thousands of VND. When possible the next spin avoids the previous dish. A single eligible choice remains selectable.'),
      'menu = food.filter(f => f[1] <= Number(budget.value) && (!vegetarian.checked || f[2]));',
      w('Đặt 35.000 đồng, bật món chay và quay. Kiểm tra tổng giá món và tiền còn lại bằng số tiền ban đầu.', 'Set 35,000 VND, select vegetarian and spin. Check that the price and remaining balance add up to the original budget.')
    ],
    'celestia-lab': [
      w('Tua ngược quỹ đạo bằng lực hấp dẫn thật', 'Reversing gravity-driven orbits'),
      w('Nếu dùng phép cộng vận tốc Euler đơn giản, năng lượng quỹ đạo bị trôi dần khiến hành tinh rơi vào sao hoặc văng khỏi hệ khi kéo bánh xe thời gian.', 'A naive forward-Euler step drifts in orbital energy, making planets spiral inward or fly away when scrubbing the time wheel.'),
      w('Bộ mô phỏng dùng tích phân đối xứng thời gian (Velocity Verlet): cập nhật nửa bước vận tốc, dịch vị trí, tính lại gia tốc hấp dẫn rồi hoàn tất nửa bước vận tốc còn lại. Khi đảo dấu dt, hành tinh bay lùi đúng quỹ đạo cũ.', 'The simulation uses time-symmetric Velocity Verlet integration: half-step velocity, update position, recompute gravitational acceleration, then finish the velocity step. Negating dt retraces the orbit cleanly.'),
      w('Bước thời gian càng nhỏ thì quỹ đạo càng ổn định nhưng tốn nhiều vòng lặp hơn khi thả nhiều thiên thể. Giới hạn số bước phụ mỗi khung hình giữ mượt trên máy yếu.', 'Smaller time steps improve stability at higher CPU cost when many bodies interact. Capping sub-steps per frame keeps weaker devices smooth.'),
      'vx += ax * dt * 0.5;\nx += vx * dt;\nconst [nx, ny] = gravity(x, y);\nvx += nx * dt * 0.5;',
      w('Thử mục Phóng hành tinh trong Labs ở tốc độ 100%, chờ khép vòng rồi bấm Đảo chiều để xem hành tinh đi ngược đúng đường cũ.', 'Try Planet Slingshot in Labs at 100% speed, wait for an orbit, then press Reverse to watch it retrace the path.')
    ],
    'eclipse-ascension': [
      w('Khung chặn đòn rõ ràng thay vì đoán mò', 'Readable parry windows instead of guesswork'),
      w('Trong game đánh boss, nếu cửa sổ chặn đòn quá hẹp hoặc thiếu tín hiệu trực quan, người chơi không biết mình bấm sớm hay muộn.', 'In boss combat, a hidden or overly narrow parry window leaves players guessing whether they pressed too early or too late.'),
      w('Vòng tín hiệu thu hẹp đồng bộ theo thời gian tới lúc va chạm. Nhấn F đúng cửa sổ chuyển đòn đánh sang trạng thái giữ năng lượng để ném trả bằng E.', 'A shrinking telegraph ring stays locked to impact timing. Pressing F inside the window captures the strike so you can throw it back with E.'),
      w('Tách logic quyết định thành hàm thuần độc lập với khung hình hiển thị đòi hỏi viết thêm lớp đồng bộ, nhưng giúp bộ 846 bài kiểm thử chạy ổn định tuyệt đối.', 'Decoupling timing judgement from render frames adds a small sync layer, yet keeps the 846 automated tests deterministic.'),
      "const hit = Math.abs(ringRadius - targetRadius) <= parryWindow;\nif (hit) state = 'holding_counter';",
      w('Mở trang ECLIPSE: Ascension và thử bài kiểm tra canh vòng chặn đòn ở mục #sample hoặc xem video trận Kỵ Sĩ.', 'Open ECLIPSE: Ascension to test the parry timing prompt in #sample or watch the Knight boss video.')
    ]
  };
  if (!Object.hasOwn(stories, id)) return '';
  const [title, problem, design, tradeoff, code, test] = stories[id];
  const howTitle = id === 'eclipse-ascension'
    ? w('Cách cơ chế hoạt động', 'How the mechanic works')
    : w('Cách bản thử trong Labs hoạt động', 'How the Labs demo works');
  return `<details class="case-study" id="case-${id}"><summary>Case study · ${title}</summary>
    <h4>${w('Bài toán', 'Problem')}</h4><p>${problem}</p>
    <h4>${howTitle}</h4><p>${design}</p>
    <h4>${w('Đánh đổi', 'Trade-off')}</h4><p>${tradeoff}</p>
    <h4 lang="en">Behind the Code</h4><pre><code>${h(code)}</code></pre>
    <h4>${w('Thử kiểm chứng', 'Check the result')}</h4><p>${test}</p>
  </details>`;
}
