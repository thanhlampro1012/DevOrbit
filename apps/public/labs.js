// Các demo tương tác chỉ dùng ở trang Labs.
(function () {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = (selector, root = document) => root.querySelectorAll(selector);
  const english = document.documentElement.lang === 'en';
  const w = (vi, en) => english ? en : vi;
  all('.lab-stage').forEach(el => { el.hidden = false; });
  const events = new Set();
  function milestone(id, stage) {
    const name = id + '-' + stage;
    if (events.has(name)) return;
    events.add(name);
    document.dispatchEvent(new CustomEvent('devorbit-lab', { detail:name }));
  }
  function start(id) { milestone(id, 'start'); }
  function complete(id) { start(id); milestone(id, 'complete'); }
  const pad = one('.pie-pad');
  if (pad) {
    const out = one('#pie-out'), hub = one('.pie-hub'), commands = all('[data-command]', pad);
    const apply = i => {
      const before = one('.pie-before');
      before.hidden = i === 3;
      before.textContent = w('Trước · ', 'Before · ') + out.value;
      if (i !== 3) complete('piewheel');
      if (i === 0) out.value = out.value.toUpperCase();
      else if (i === 1) out.value = out.value.toLowerCase();
      else if (i === 2) out.value = Array.from(out.value).reverse().join('');
      else out.value = 'Hello DevOrbit';
    };
    commands.forEach((b,i) => { b.onclick = () => apply(i); });
    let chosen = -1;
    hub.onpointerdown = e => { start('piewheel'); if (e.isPrimary && e.button === 0) hub.setPointerCapture(e.pointerId); };
    hub.onpointermove = e => {
      if (!hub.hasPointerCapture(e.pointerId)) return;
      const box = hub.getBoundingClientRect();
      const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
      chosen = Math.hypot(x,y) < 32 ? -1 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
      commands.forEach((b,i) => b.classList.toggle('lit', i === chosen));
    };
    hub.onpointerup = () => { if (chosen >= 0) apply(chosen); };
    hub.onlostpointercapture = () => { chosen = -1; commands.forEach(b => b.classList.remove('lit')); };
    hub.onclick = e => { if (!e.detail) commands[0].focus(); };
  }
  const spin = one('#spin-meal');
  if (spin) {
    const food = [['Bánh mì',20],['Xôi gà',30],['Bún thịt nướng',35],['Cơm tấm',45],['Phở bò',50],['Bún bò',60],['Bánh mì chay',20,true],['Bún chay',30,true],['Cơm chay',35,true]];
    const budget = one('#meal-budget'), disc = one('.dish-wheel'), output = one('#dish-out');
    let turns = 0;
    const vegetarian = one('#meatless');
    const options = () => food.filter(f => f[1] <= Number(budget.value) && (!vegetarian.checked || f[2]));
    const refreshWheel = () => {
      disc.replaceChildren();
      disc.style.transform = 'rotate(' + turns * 360 + 'deg)';
      const menu = options();
      menu.forEach(([name], i) => {
        const label = document.createElement('span');
        label.textContent = name;
        label.style.transform = 'rotate(' + (i * 360 / menu.length) + 'deg)';
        disc.append(label);
      });
      disc.style.setProperty('--slice', 360 / menu.length + 'deg');
      output.value = w('Hôm nay ăn gì?', 'What’s for lunch?');
    };
    budget.onchange = vegetarian.onchange = () => { start('happy-meal'); refreshWheel(); };
    refreshWheel();
    spin.onclick = () => {
      const menu = options();
      const last = menu.findIndex(([name]) => output.value.startsWith(name + ' · '));
      const idx = last < 0 ? Math.floor(Math.random() * menu.length) : (last + 1 + Math.floor(Math.random() * (menu.length - 1))) % menu.length;
      complete('happy-meal');
      spin.textContent = w('Đổi món', 'Pick another dish');
      const [dish, price] = menu[idx];
      turns += 3;
      disc.style.transform = 'rotate(' + (turns * 360 - idx * 360 / menu.length) + 'deg)';
      output.value = dish + ' · ' + price + '.000 ₫';
    };
  }
  const flash = one('#flashcard');
  if (flash) {
    const topics = [
      [w('Phỏng vấn','Interviews'), ['strength','điểm mạnh'],['deadline','hạn chót'],['teamwork','làm việc nhóm'],['feedback','phản hồi'],['challenge','thử thách']],
      [w('Du lịch','Travel'), ['fare','giá vé'],['departure','khởi hành'],['luggage','hành lý'],['platform','sân ga'],['itinerary','lịch trình']],
      [w('Học tập','Studying'), ['review','ôn tập'],['assignment','bài tập'],['progress','tiến bộ'],['recall','nhớ lại'],['focus','tập trung']],
      [w('Vũ trụ','Space'), ['orbit','quỹ đạo'],['gravity','trọng lực'],['galaxy','thiên hà'],['comet','sao chổi'],['planet','hành tinh']]
    ];
    // Mốc thứ Hai tại Việt Nam. Dùng chung tuần cho cả hai ngôn ngữ.
    const week = Math.floor((Date.now() - Date.UTC(2026, 11, 13, 17)) / 604800000);
    const topic = one('#deck-topic');
    for (let i = 0; i < topics.length; i++) {
      const k = ((week - i) % topics.length + topics.length) % topics.length;
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = (i ? '' : w('Tuần này · ', 'This week · ')) + topics[k][0];
      topic.append(opt);
    }
    let deck;
    const missed = new Set();
    let queue, flipped;
    const render = () => {
      one('#deck-count').textContent = (deck.length - queue.length) + ' / ' + deck.length + w(' đã nhớ', ' mastered');
      one('.deck-status progress').value = deck.length - queue.length;
      flash.classList.toggle('flipped', flipped);
      flash.hidden = !queue.length;
      if (queue.length) flash.textContent = queue[0][Number(flipped) ^ Number(english)];
      all('[data-rate]').forEach(el => { el.disabled = !flipped; });
      one('#deck-out').value = queue.length ? (flipped ? w('Bạn nhớ từ này chưa?', 'Did you remember?') : w('Bấm vào thẻ để lật', 'Tap to flip')) : w('Đã nhớ cả 5 từ!', 'All five mastered!') + (missed.size ? w(' Ôn thêm · ', ' Review · ') + [...missed].join(', ') : '');
      if (!queue.length) complete('studyos');
    };
    const reset = () => {
      deck = topics[topic.value].slice(1);
      queue = [...deck]; missed.clear(); flipped = false; render();
    };
    topic.onchange = reset;
    one('#restart-deck').onclick = reset;
    flash.onclick = () => { start('studyos'); flipped = !flipped; render(); };
    all('[data-rate]').forEach(el => { el.onclick = () => {
      const card = queue.shift();
      if (el.dataset.rate === '0') { missed.add(card[Number(english)]); queue.push(card); }
      flipped = false; render(); (queue.length ? flash : one('#restart-deck')).focus();
    }; });
    reset();
  }
  const signal = one('#signal-start'), score = one('#signal-out');
  const rounds = one('#rounds'), remember = one('#remember-score'), best = one('#best-score');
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
      return stopSignal(w('Trung vị · ', 'Median · ') + median + ' ms');
    }
    if (timer) return stopSignal(w('Hơi sớm rồi!', 'Too soon!'));
    if (samples.length === 5) { samples.length = 0; rounds.textContent = ''; }
    start('signal');
    score.value = ''; signal.textContent = w('Đợi tín hiệu…','Wait…');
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
