// Các demo tương tác chỉ dùng ở trang Labs.
(function () {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = (selector, root = document) => root.querySelectorAll(selector);
  const english = document.documentElement.lang === 'en';
  const w = (vi, en) => english ? en : vi;
  function element(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    return el;
  }
  all('.lab-stage').forEach(el => { el.hidden = false; });
  function milestone(id, stage) {
    document.dispatchEvent(new CustomEvent('devorbit-lab', { detail:id + '-' + stage }));
  }
  function start(id) { milestone(id, 'start'); }
  function complete(id) { start(id); milestone(id, 'complete'); }
  const pad = one('.pie-pad');
  if (pad) {
    const out = one('#pie-out'), hub = one('.pie-hub'), commands = all('[data-command]', pad);
    const before = one('.pie-before'), original = out.value;
    const compare = element('div', 'pie-compare', '');
    before.before(compare);
    compare.append(element('span', '', w('Trước', 'Before')), before, element('span', '', w('Sau', 'After')), out);
    before.hidden = false;
    before.textContent = original;
    out.setAttribute('aria-label', w('Sau khi sửa', 'After editing'));
    hub.setAttribute('aria-label', w('Kéo tới lệnh hoặc nhấn để chọn lệnh', 'Drag to a command or press to choose one'));
    const apply = i => {
      before.textContent = i === 3 ? original : out.value;
      if (i !== 3) complete('piewheel');
      if (i === 0) out.value = out.value.toUpperCase();
      else if (i === 1) out.value = out.value.toLowerCase();
      else if (i === 2) out.value = Array.from(out.value).reverse().join('');
      else out.value = original;
    };
    commands.forEach((b,i) => { b.onclick = () => apply(i); });
    let chosen = -1, box, dragged = false;
    hub.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      start('piewheel');
      dragged = false;
      box = hub.getBoundingClientRect();
      hub.setPointerCapture(e.pointerId);
    };
    hub.onpointermove = e => {
      if (!hub.hasPointerCapture(e.pointerId)) return;
      const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
      const next = Math.hypot(x,y) < 32 ? -1 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
      if (chosen === next) return;
      dragged = true;
      chosen = next;
      commands.forEach((b,i) => b.classList.toggle('lit', i === chosen));
    };
    hub.onpointerup = e => { if (e.isPrimary && chosen >= 0) apply(chosen); };
    hub.onlostpointercapture = () => { chosen = -1; commands.forEach(b => b.classList.remove('lit')); };
    hub.onclick = e => { if (!e.detail || !dragged) commands[0].focus(); };
  }
  const spin = one('#spin-meal');
  if (spin) {
    const food = [['Bánh mì',20],['Xôi gà',30],['Bún thịt nướng',35],['Cơm tấm',45],['Phở bò',50],['Bún bò',60],['Bánh mì chay',20,true],['Bún chay',30,true],['Cơm chay',35,true]];
    const budget = one('#meal-budget'), disc = one('.dish-wheel'), output = one('#dish-out');
    const balance = element('span', 'dish-balance', '');
    output.after(balance);
    let turns = 0, menu, last;
    const vegetarian = one('#meatless');
    const refreshWheel = () => {
      disc.replaceChildren();
      disc.style.transform = 'rotate(' + turns * 360 + 'deg)';
      menu = food.filter(f => f[1] <= Number(budget.value) && (!vegetarian.checked || f[2]));
      last = -1;
      menu.forEach(([name], i) => {
        const label = element('span', '', name);
        label.style.transform = 'rotate(' + (i * 360 / menu.length) + 'deg)';
        disc.append(label);
      });
      disc.style.setProperty('--slice', 360 / menu.length + 'deg');
      spin.textContent = w('Quay chọn món', 'Spin the wheel');
      output.value = w('Hôm nay ăn gì?', 'What’s for lunch?');
      balance.textContent = menu.length + w(' món trong ngân sách', ' dishes within budget');
    };
    budget.onchange = vegetarian.onchange = () => { start('happy-meal'); refreshWheel(); };
    refreshWheel();
    spin.onclick = () => {
      const idx = last < 0 ? Math.floor(Math.random() * menu.length) : (last + 1 + Math.floor(Math.random() * (menu.length - 1))) % menu.length;
      last = idx;
      complete('happy-meal');
      spin.textContent = w('Đổi món', 'Pick another dish');
      const [dish, price] = menu[idx];
      turns += 3;
      disc.style.transform = 'rotate(' + (turns * 360 - idx * 360 / menu.length) + 'deg)';
      output.value = dish + ' · ' + price + '.000 ₫';
      const remaining = Number(budget.value) - price;
      balance.textContent = remaining ? w('Còn lại ', 'Left over · ') + remaining + '.000 ₫' : w('Vừa đủ ngân sách', 'Exactly within budget');
    };
  }
  const flash = one('#flashcard');
  if (flash) {
    const topics = [
      [w('Phỏng vấn','Interviews'), ['strength','điểm mạnh'],['deadline','hạn chót'],['teamwork','làm việc nhóm'],['feedback','phản hồi'],['challenge','thử thách']],
      [w('Du lịch','Travel'), ['fare','giá vé'],['departure','khởi hành'],['luggage','hành lý'],['platform','sân ga'],['itinerary','lịch trình']],
      [w('Học tập','Studying'), ['review','ôn tập'],['assignment','bài tập'],['progress','tiến bộ'],['recall','nhớ lại'],['focus','tập trung']],
      [w('Vũ trụ','Space'), ['orbit','quỹ đạo'],['gravity','trọng lực'],['galaxy','thiên hà'],['comet','sao chổi'],['planet','hành tinh']],
      [w('Nấu ăn','Cooking'), ['recipe','công thức'],['chop','thái nhỏ'],['steam','hấp'],['seasoning','gia vị'],['portion','khẩu phần']],
      [w('Âm nhạc','Music'), ['rhythm','nhịp điệu'],['melody','giai điệu'],['chorus','điệp khúc'],['lyrics','lời bài hát'],['rehearsal','buổi diễn tập']],
      [w('Thành phố','City life'), ['crosswalk','vạch qua đường'],['traffic','giao thông'],['subway','tàu điện ngầm'],['alley','ngõ nhỏ'],['commute','đi làm hằng ngày']],
      [w('Thiên nhiên','Nature'), ['stream','dòng suối'],['valley','thung lũng'],['waterfall','thác nước'],['breeze','gió nhẹ'],['sunrise','bình minh']]
    ];
    // Mốc thứ Hai tại Việt Nam. Dùng chung tuần cho cả hai ngôn ngữ.
    const monday = Date.UTC(2026, 11, 13, 17), span = 604800000;
    const week = Math.floor((Date.now() - monday) / span);
    const topic = one('#deck-topic'), result = one('#deck-out'), restart = one('#restart-deck');
    const next = new Date(monday + (week + 1) * span + 7 * 3600000);
    const day = next.toLocaleDateString(w('vi-VN','en-GB'), { timeZone:'UTC', day:'numeric', month:'short' });
    const topicIndex = i => ((week + i) % topics.length + topics.length) % topics.length;
    for (let i = 0; i < topics.length; i++) {
      const k = topicIndex(-i);
      const opt = element('option', '', (i ? '' : w('Tuần này · ', 'This week · ')) + topics[k][0]);
      opt.value = k;
      topic.append(opt);
    }
    const challenge = element('p', 'deck-challenge', w('Thử nhớ 4/5 từ ngay lượt đầu', 'Recall 4 of 5 words on your first try'));
    topic.closest('label').before(challenge);
    result.after(element('small', 'deck-next', w('Bộ kế tiếp · ', 'Next deck · ') + topics[topicIndex(1)][0] + ' · ' + day + w(' (giờ Việt Nam)', ' (Vietnam time)')));
    flash.setAttribute('aria-describedby', 'deck-out');
    const missed = new Set();
    let queue, flipped, total;
    const render = () => {
      one('#deck-count').textContent = (total - queue.length) + ' / ' + total + w(' đã nhớ', ' mastered');
      one('.deck-status progress').value = total - queue.length;
      flash.classList.toggle('flipped', flipped);
      flash.hidden = !queue.length;
      all('[data-rate]').forEach(el => { el.disabled = !flipped; el.hidden = !queue.length; });
      if (queue.length) {
        flash.textContent = queue[0][Number(flipped !== english)];
        result.value = flipped ? w('Bạn nhớ từ này chưa?', 'Did you remember?') : w('Bấm vào thẻ để lật', 'Tap to flip');
        return;
      }
      const firstTry = total - missed.size;
      const lead = firstTry >= 4 ? w('Đạt thử thách!', 'Challenge complete!') : w('Hoàn thành bộ thẻ!', 'Deck finished!');
      result.value = lead + ' ' + firstTry + '/' + total + w(' từ đúng ngay lần đầu.', ' correct on the first try.')
        + (missed.size ? w(' Ôn thêm · ', ' Review · ') + [...missed].join(', ') : '');
      complete('studyos');
    };
    const reset = () => {
      queue = topics[topic.value].slice(1);
      total = queue.length;
      missed.clear(); flipped = false; render();
    };
    topic.onchange = reset;
    restart.onclick = () => { reset(); flash.focus(); };
    flash.onclick = () => { start('studyos'); flipped = !flipped; render(); };
    all('[data-rate]').forEach(el => { el.onclick = () => {
      const card = queue.shift();
      if (el.dataset.rate === '0') { missed.add(card[Number(english)]); queue.push(card); }
      flipped = false; render(); (queue.length ? flash : restart).focus();
    }; });
    reset();
  }
  const signal = one('#signal-start'), score = one('#signal-out');
  const rounds = one('#rounds'), remember = one('#remember-score'), best = one('#best-score');
  const waves = one('.sky-signal');
  waves?.addEventListener('animationend', e => { if (e.target === waves) waves.classList.remove('complete'); });
  signal.setAttribute('aria-describedby', 'signal-out');
  const storageKey = 'devorbit.signal.v1';
  let timer = 0, litAt = 0, record = 0;
  const samples = [];
  function showBest() {
    best.hidden = !record;
    best.textContent = w('Trung vị tốt nhất · ', 'Best median · ') + record + ' ms';
  }
  function saveRecord() {
    try {
      if (remember.checked) localStorage.setItem(storageKey, String(record));
      else localStorage.removeItem(storageKey);
    } catch {
      remember.checked = false;
      best.hidden = false;
      best.textContent = w('Máy này không lưu được kỷ lục.', 'Storage unavailable on this device.');
    }
  }
  try {
    const stored = localStorage.getItem(storageKey);
    remember.checked = stored !== null;
    record = Number(stored) > 0 ? Number(stored) : 0;
  } catch { remember.disabled = true; }
  remember.onchange = () => {
    if (!remember.checked) record = 0;
    showBest(); saveRecord();
  };
  showBest();
  function stopSignal(message) {
    clearTimeout(timer); timer = 0; litAt = 0; score.value = message;
    signal.classList.remove('lit', 'waiting'); signal.textContent = w('Thử lại','Retry');
  }
  signal.onclick = () => {
    if (litAt) {
      const elapsed = Math.round(performance.now() - litAt);
      samples.push(elapsed);
      rounds.textContent = samples.length + '/5 · ' + samples.join(' · ') + ' ms';
      if (samples.length < 5) return stopSignal(elapsed + ' ms');
      const median = [...samples].sort((a,b) => a-b)[2];
      const improved = !record || median < record;
      if (remember.checked && improved) { record = median; showBest(); saveRecord(); }
      complete('signal');
      waves?.classList.add('complete');
      return stopSignal(w('Trung vị · ', 'Median · ') + median + ' ms');
    }
    if (timer) return stopSignal(w('Hơi sớm rồi!', 'Too soon!'));
    if (samples.length === 5) { samples.length = 0; rounds.textContent = ''; }
    start('signal');
    score.value = ''; signal.textContent = w('Đợi tín hiệu…','Wait…');
    waves?.classList.remove('complete');
    signal.classList.add('waiting');
    timer = setTimeout(() => {
      signal.textContent = w('Bấm ngay!', 'Go!'); signal.classList.replace('waiting', 'lit'); litAt = performance.now();
    }, 1300 + Math.random() * 2400);
  };
  function cancelRound() { if (timer) stopSignal(w('Đã hủy lượt này.', 'Round cancelled.')); }
  window.addEventListener('blur', cancelRound);
  signal.addEventListener('blur', cancelRound);
  signal.addEventListener('keydown', e => {
    if (e.key === 'Escape') cancelRound();
    if (e.repeat) e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelRound(); });
  function clearScores() {
    samples.length = 0; rounds.textContent = ''; remember.checked = false;
    record = 0; stopSignal(''); showBest(); saveRecord();
  }
  one('#reset-signal').onclick = clearScores;
  document.addEventListener('devorbit-clear', clearScores);
  window.addEventListener('storage', e => {
    if (e.key === storageKey && e.newValue === null) {
      remember.checked = false; record = 0; showBest();
    }
  });
})();
