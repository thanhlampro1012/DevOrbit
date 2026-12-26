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
  // Đổi ngày lúc 0 giờ và đổi thử thách vào thứ Hai, theo giờ Việt Nam.
  const today = one('#today');
  const active = Array.from(all('.lab-panel'), el => el.id);
  let dayKey, weekKey, completed, currentGoal;
  function calendar(now) {
    const day = Math.floor((now + 7 * 3600000) / 86400000);
    return { day, week:Math.floor((day - 4) / 7) }; // Ngày 5/1/1970 là thứ Hai.
  }
  const missions = {
    'piewheel':w('Dùng menu vòng để đổi chữ trong một cử chỉ.', 'Change text with one radial menu gesture.'),
    'happy-meal':w('Chọn một món vừa túi tiền bằng vòng quay.', 'Spin for a meal within budget.'),
    'studyos':w('Nhớ đủ năm từ trong một bộ thẻ.', 'Master five words in a deck.'),
    'orbit-lab':w('Phóng hành tinh hoàn thành một vòng quỹ đạo ổn định.', 'Launch a planet to complete one stable orbit.'),
    'signal':w('Hoàn thành năm lượt phản xạ để xem trung vị.', 'Finish five reaction rounds to see your median.')
  };
  let updateDaily;
  let nextDayTimer;
  function showMission() {
    const link = one('#mission-link');
    if (!link || !currentGoal) return;
    const done = completed?.challenge === weekKey + '/' + currentGoal;
    link.href = '#' + currentGoal;
    link.textContent = done ? w('Thử lại','Play again') : w('Bắt đầu','Start');
    one('#mission-description').textContent = missions[currentGoal];
    one('#mission-status').textContent = done ? w('Đã hoàn thành tuần này', 'Completed this week') : '';
  }
  function renderCalendar(saved) {
    if (!today) return;
    const { day, week } = calendar(Date.now());
    today.removeAttribute('aria-busy');
    clearTimeout(nextDayTimer);
    if (!document.hidden) {
      nextDayTimer = setTimeout(() => renderCalendar(completed), (day + 1) * 86400000 - 7 * 3600000 - Date.now() + 50);
    }
    const newDay = dayKey !== day || completed?.daily !== saved?.daily;
    const newWeek = weekKey !== undefined && weekKey !== week;
    dayKey = day; weekKey = week;
    currentGoal = active[week % active.length];
    completed = saved || {};
    showMission();
    if (newDay) updateDaily?.();
    if (newWeek) document.dispatchEvent(new Event('devorbit-week'));
  }
  function recordMission(kind, key) {
    completed[kind] = key;
    document.dispatchEvent(new CustomEvent('devorbit-mission', { detail:{ kind, key } }));
  }
  document.addEventListener('devorbit-calendar', e => renderCalendar(e.detail));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(nextDayTimer);
    else if (completed) renderCalendar(completed);
  });
  document.addEventListener('devorbit-lab', e => {
    if (!completed) return;
    if (calendar(Date.now()).day !== dayKey) renderCalendar(completed);
    if (e.detail === currentGoal + '-complete') {
      const key = weekKey + '/' + currentGoal;
      if (completed.challenge !== key) {
        recordMission('challenge', key);
        showMission();
      }
    }
  });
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
    const cards = [
      [['strength','điểm mạnh'],['deadline','hạn chót'],['teamwork','làm việc nhóm'],['feedback','phản hồi'],['challenge','thử thách']],
      [['fare','giá vé'],['departure','khởi hành'],['luggage','hành lý'],['platform','sân ga'],['itinerary','lịch trình']],
      [['review','ôn tập'],['assignment','bài tập'],['progress','tiến bộ'],['recall','nhớ lại'],['focus','tập trung']],
      [['orbit','quỹ đạo'],['gravity','trọng lực'],['galaxy','thiên hà'],['comet','sao chổi'],['planet','hành tinh']],
      [['recipe','công thức'],['chop','thái nhỏ'],['steam','hấp'],['seasoning','gia vị'],['portion','khẩu phần']],
      [['rhythm','nhịp điệu'],['melody','giai điệu'],['chorus','điệp khúc'],['lyrics','lời bài hát'],['rehearsal','buổi diễn tập']],
      [['crosswalk','vạch qua đường'],['traffic','giao thông'],['subway','tàu điện ngầm'],['alley','ngõ nhỏ'],['commute','đi làm hằng ngày']],
      [['stream','dòng suối'],['valley','thung lũng'],['waterfall','thác nước'],['breeze','gió nhẹ'],['sunrise','bình minh']]
    ];
    const topic = one('#deck-topic'), result = one('#deck-out'), restart = one('#restart-deck');
    const next = element('small', 'deck-next', '');
    result.after(next);
    const challenge = element('p', 'deck-challenge', w('Thử nhớ 4/5 từ ngay lượt đầu', 'Recall 4 of 5 words on your first try'));
    topic.closest('label').before(challenge);
    flash.setAttribute('aria-describedby', 'deck-out');
    const missed = new Set();
    let queue, flipped, total, started, studying = false;
    function save() {
      studying = queue.length > 0;
      const detail = queue.length ? { v:1, topic:Number(topic.value), week:started, queue:[...queue], missed:[...missed], flipped } : null;
      document.dispatchEvent(new CustomEvent('devorbit-progress', { detail }));
    }
    const render = () => {
      one('#deck-count').textContent = (total - queue.length) + ' / ' + total + w(' đã nhớ', ' mastered');
      one('.deck-status progress').value = total - queue.length;
      flash.classList.toggle('flipped', flipped);
      flash.hidden = !queue.length;
      all('[data-rate]').forEach(el => { el.disabled = !flipped; el.hidden = !queue.length; });
      if (queue.length) {
        const vietnamese = flipped !== english;
        flash.lang = vietnamese ? 'vi' : 'en';
        flash.textContent = cards[topic.value][queue[0]][Number(vietnamese)];
        result.value = flipped ? w('Bạn nhớ từ này chưa?', 'Did you remember?') : w('Bấm vào thẻ để lật', 'Tap to flip');
        return;
      }
      const firstTry = total - missed.size;
      const lead = firstTry >= 4 ? w('Đạt thử thách!', 'Challenge complete!') : w('Hoàn thành bộ thẻ!', 'Deck finished!');
      result.value = lead + ' ' + firstTry + '/' + total + w(' từ đúng ngay lần đầu.', ' correct on the first try.')
        + (missed.size ? w(' Ôn thêm · ', ' Review · ') + [...missed].map(i => cards[topic.value][i][Number(english)]).join(', ') : '');
      complete('studyos');
    };
    // Xem lại chỉ giữ mã thẻ. Mỗi lần mở, lấy nội dung theo ngôn ngữ hiện tại.
    let currentWeek;
    function reset(deck) {
      studying = !!deck;
      started = deck?.week ?? currentWeek;
      total = cards[topic.value].length;
      queue = deck ? [...deck.queue] : cards[topic.value].map((_, i) => i);
      missed.clear();
      deck?.missed.forEach(i => missed.add(i));
      flipped = !!deck?.flipped;
      render();
    }
    // Tận dụng 40 thẻ, mỗi ngày một từ và hai phương án nhiễu khác nhau.
    const dailyWords = cards.flat();
    const answers = one('#daily-choices');
    answers.addEventListener('click', () => start('daily'), { once:true, capture:true });
    updateDaily = () => {
      const index = dayKey % dailyWords.length;
      const [word, meaning] = dailyWords[index];
      const done = completed.daily === dayKey;
      one('#daily-word').textContent = english ? meaning : word;
      const result = one('#daily-result');
      result.textContent = done ? word + ' · ' + meaning + w(' · Hẹn bạn ngày mai!', ' · See you tomorrow!') : '';
      answers.replaceChildren();
      const choices = [index, (index + 9) % dailyWords.length, (index + 23) % dailyWords.length];
      for (let i = 0; i < choices.length; i++) {
        const id = choices[(i + dayKey) % choices.length];
        const b = element('button', 'st-pill', dailyWords[id][english ? 0 : 1]);
        b.type = 'button';
        b.lang = english ? 'en' : 'vi';
        b.disabled = done;
        if (done && index === id) b.classList.add('correct');
        b.onclick = () => {
          if (calendar(Date.now()).day !== dayKey) { renderCalendar(completed); return; }
          if (id !== index) {
            result.textContent = w('Chưa đúng, thử lại nhé.', 'Try another meaning.');
            b.disabled = true;
            answers.querySelector('button:enabled')?.focus({preventScroll:true});
            return;
          }
          recordMission('daily', dayKey);
          updateDaily();
          result.focus({preventScroll:true});
        };
        answers.append(b);
      }
    };
    document.addEventListener('devorbit-study', e => {
      const { topics, week, day, deck, rollover } = e.detail;
      // Sang tuần vẫn giữ cả bộ đang ôn trong bộ nhớ khi khách tắt lịch sử.
      const keep = rollover && studying;
      const selected = topic.value;
      currentWeek = week;
      const index = i => ((week + i) % topics.length + topics.length) % topics.length;
      topic.replaceChildren();
      for (let i = 0; i < topics.length; i++) {
        const k = index(-i);
        const opt = element('option', '', (i ? '' : w('Tuần này · ', 'This week · ')) + topics[k]);
        opt.value = k;
        topic.append(opt);
      }
      if (keep) topic.value = selected;
      else if (deck) topic.value = deck.topic;
      next.textContent = w('Bộ kế tiếp · ', 'Next deck · ') + topics[index(1)] + ' · ' + day + w(' (giờ Việt Nam)', ' (Vietnam time)');
      if (!keep) reset(deck);
    });
    topic.onchange = () => { reset(); save(); };
    restart.onclick = () => { reset(); save(); flash.focus(); };
    flash.onclick = () => { start('studyos'); flipped = !flipped; render(); save(); };
    all('[data-rate]').forEach(el => { el.onclick = () => {
      if (!flipped || !queue.length) return;
      const card = queue.shift();
      if (el.dataset.rate === '0') { missed.add(card); queue.push(card); }
      flipped = false; render(); save(); (queue.length ? flash : restart).focus();
    }; });
  }
  const orbitBtn = one('#orbit-launch');
  if (orbitBtn) {
    const speed = one('#orbit-speed'), speedVal = one('#orbit-speed-val');
    const revBtn = one('#orbit-reverse'), resetBtn = one('#orbit-reset');
    const body = one('#orbit-body'), trail = one('#orbit-trail'), out = one('#orbit-out');
    const cx = 130, cy = 90, r0 = 58, v0 = 1.65, mu = r0 * v0 * v0;
    let raf = 0, running = false, reversed = false;
    let x = 0, y = -r0, vx = v0, vy = 0, swept = 0, orbits = 0, lastAngle = -Math.PI / 2, pts = [];
    const accel = (px, py) => {
      const r2 = px * px + py * py, r = Math.sqrt(r2) || 1;
      const f = -mu / (r2 * r);
      return [f * px, f * py, r];
    };
    const draw = () => {
      body.setAttribute('cx', (cx + x).toFixed(1));
      body.setAttribute('cy', (cy + y).toFixed(1));
      trail.setAttribute('d', pts.length > 1 ? 'M' + pts.map(([px, py]) => px.toFixed(1) + ' ' + py.toFixed(1)).join('L') : '');
    };
    const stopOrbit = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } running = false; };
    const resetOrbit = (msg) => {
      stopOrbit();
      reversed = false;
      revBtn.setAttribute('aria-pressed', 'false');
      x = 0; y = -r0; vx = v0 * (Number(speed.value) / 100); vy = 0;
      swept = 0; orbits = 0; lastAngle = Math.atan2(y, x);
      pts = [[cx + x, cy + y]];
      draw();
      out.value = msg ?? w('100% tạo quỹ đạo tròn · 75% rơi vào sao · 145% bay thoát.', '100% for a circular orbit · 75% falls inward · 145% escapes.');
    };
    const stepVerlet = () => {
      const dt = 0.65;
      const [ax1, ay1] = accel(x, y);
      vx += ax1 * dt * 0.5; vy += ay1 * dt * 0.5;
      x += vx * dt; y += vy * dt;
      const [ax2, ay2, r] = accel(x, y);
      vx += ax2 * dt * 0.5; vy += ay2 * dt * 0.5;
      const ang = Math.atan2(y, x);
      let da = ang - lastAngle;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      swept += da; lastAngle = ang;
      pts.push([cx + x, cy + y]);
      if (pts.length > 260) pts.shift();
      const radial = x * vx + y * vy;
      if (r < 8 || (r < 17 && radial <= 0)) return 'crash';
      if (r > 220 || (r > 132 && radial >= 0)) return 'escape';
      if (!reversed) {
        const done = Math.floor(swept / (2 * Math.PI));
        if (done > orbits && orbits < 3) {
          orbits = done;
          complete('orbit-lab');
          out.value = w(`Hoàn thành ${orbits} vòng quỹ đạo ổn định!`, `Completed ${orbits} stable orbit${orbits > 1 ? 's' : ''}!`);
          if (orbits >= 3) return 'done';
        }
      } else if (swept <= 0) {
        swept = 0;
        if (orbits > 0) {
          orbits = 0;
          out.value = w('Đã tua ngược về điểm phóng ban đầu.', 'Rewound back to the launch point.');
        }
      }
      return '';
    };
    const tick = () => {
      if (!running || document.hidden) { raf = 0; return; }
      for (let i = 0; i < 2; i++) {
        const res = stepVerlet();
        if (res === 'crash') { draw(); stopOrbit(); out.value = w('Hành tinh rơi vào sao trung tâm! Thử vận tốc gần 100%.', 'Planet fell into the star! Try a speed near 100%.'); return; }
        if (res === 'escape') { draw(); stopOrbit(); out.value = w('Vượt vận tốc thoát — hành tinh bay khỏi hệ sao! Thử gần 100%.', 'Escape velocity reached — planet left the system! Try near 100%.'); return; }
        if (res === 'done') { draw(); stopOrbit(); return; }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    speed.oninput = () => {
      speedVal.textContent = speed.value + '%';
      if (!running) resetOrbit();
    };
    orbitBtn.onclick = () => {
      resetOrbit(w('Đang bay theo lực hấp dẫn…', 'Orbiting under live gravity…'));
      start('orbit-lab');
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let res = '';
        for (let i = 0; i < 360 && !res; i++) res = stepVerlet();
        draw();
        if (res === 'crash') out.value = w('Hành tinh rơi vào sao trung tâm! Thử vận tốc gần 100%.', 'Planet fell into the star! Try a speed near 100%.');
        else if (res === 'escape') out.value = w('Vượt vận tốc thoát — hành tinh bay khỏi hệ sao! Thử gần 100%.', 'Escape velocity reached — planet left the system! Try near 100%.');
        else if (!orbits) out.value = w('Quỹ đạo elip lớn — bấm Đảo chiều để tua ngược.', 'Wide elliptical orbit — press Reverse to trace backwards.');
        return;
      }
      running = true;
      raf = requestAnimationFrame(tick);
    };
    revBtn.onclick = () => {
      if (!pts.length || pts.length < 2) { orbitBtn.click(); return; }
      reversed = !reversed;
      revBtn.setAttribute('aria-pressed', String(reversed));
      vx = -vx; vy = -vy;
      out.value = reversed ? w('Đang tua ngược quỹ đạo (Velocity Verlet).', 'Reversing orbit (Velocity Verlet).') : w('Đang chạy xuôi thời gian.', 'Running forward in time.');
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (let i = 0; i < 45; i++) { if (stepVerlet()) break; }
        draw();
      } else if (!running) { running = true; raf = requestAnimationFrame(tick); }
    };
    resetBtn.onclick = () => resetOrbit();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
      else if (!document.hidden && running && !raf) raf = requestAnimationFrame(tick);
    });
    document.addEventListener('devorbit-clear', () => resetOrbit());
    resetOrbit();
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
  function syncRecord(action, median = 0) {
    try {
      const stored = localStorage.getItem(storageKey);
      const value = Number(stored);
      record = Number.isSafeInteger(value) && value > 0 ? value : 0;
      if (action === 'clear') {
        localStorage.removeItem(storageKey);
        record = 0;
      } else if (action === 'enable' && stored === null) {
        localStorage.setItem(storageKey, '0');
      } else if (stored !== null && median > 0 && (!record || median < record)) {
        // Tab khác có thể đã lập kỷ lục hoặc tắt lưu trong lúc chơi.
        record = median;
        localStorage.setItem(storageKey, String(record));
      }
      remember.checked = action === 'enable' || (action !== 'clear' && stored !== null);
      showBest();
    } catch {
      remember.disabled = true; remember.checked = false;
      best.hidden = false;
      best.textContent = w('Máy này không lưu được kỷ lục.', 'Storage unavailable on this device.');
    }
  }
  function submitRecord(median) {
    if (!remember.checked) return;
    const save = () => syncRecord('score', median);
    if (navigator.locks) navigator.locks.request(storageKey, save).catch(save);
    else save();
  }
  remember.onchange = () => syncRecord(remember.checked ? 'enable' : 'clear');
  syncRecord();
  window.addEventListener('pageshow', () => syncRecord());
  window.addEventListener('storage', e => {
    if (e.key === storageKey || e.key === null) syncRecord();
  });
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
      submitRecord(median);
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
    stopSignal(''); syncRecord('clear');
  }
  one('#reset-signal').onclick = clearScores;
  document.addEventListener('devorbit-clear', clearScores);
})();
