// DevOrbit · các tiện ích trên thiết bị. Không cần tài khoản hoặc cookie.
(function () {
  'use strict';
  const one = (s, el = document) => el.querySelector(s);
  const all = (s, el = document) => Array.from(el.querySelectorAll(s));
  const w = (vi, en) => document.documentElement.lang === 'en' ? en : vi;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text || '';
    return el;
  };
  const button = (label, action, cls = 'st-pill') => {
    const b = make('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  };
  const pageDay = () => Math.floor(Date.now() / 86400000);
  const index = one('#pub-search');
  const products = index ? JSON.parse(index.textContent) : [];
  if (index) index.products = products; // public.js dùng lại cho Ctrl+K
  const ids = new Map(products.map(p => [p.id, p]));
  const byUrl = new Map(products.map(p => [p.u, p]));
  const find = url => byUrl.get(url);
  const releases = products.flatMap(p => p.updates.map(([key, label]) => ({ p, key, label })));
  const keys = releases.map(r => r.key);
  const current = location.pathname.includes('/p/') && products.find(p => new URL(p.u).pathname === location.pathname);
  const storageKey = 'devorbit.library.v1';

  const initial = () => ({ read: [...keys], saved: [], recent: [], history: true, vote: '', stats: false });
  let durable = true, snapshot = null;
  function load() {
    let data;
    try {
      snapshot = localStorage.getItem(storageKey);
      data = JSON.parse(snapshot);
    } catch { durable = false; }
    if (!data || !['saved','recent','read'].every(k => Array.isArray(data[k]))) return initial();
    const valid = list => [...new Set(list.filter(id => ids.has(id)))];
    return { saved: valid(data.saved), recent: valid(data.recent).slice(0, 8), history: data.history !== false,
      read: keys.filter(k => data.read.includes(k)), vote: typeof data.vote === 'string' ? data.vote : '',
      stats: data.stats === true, start: data.start, last: data.last };
  }
  let state = load();
  function persist() {
    if (!products.length) return;
    const next = JSON.stringify(state);
    if (next === snapshot) return;
    try { localStorage.setItem(storageKey, next); snapshot = next; } catch { durable = false; }
  }
  const blocked = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  function metric(name) {
    const endpoint = document.body.dataset.gc;
    if (!endpoint || !state.stats || blocked || navigator.webdriver || /^(localhost|127\.|\[::1\])/.test(location.hostname)) return;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = endpoint + '?' + new URLSearchParams({ e: '1', p: 'orbit-' + name, rnd: Math.random().toString(36).slice(2) });
  }
  function visit() {
    if (!state.stats || blocked || !document.body.dataset.gc || document.prerendering || !durable || state.last === pageDay()) return;
    const today = pageDay();
    if (!Number.isInteger(state.start)) state.start = today;
    const elapsed = today - state.start;
    metric(elapsed ? 'return-day' : 'first-day');
    if ([0,7,30].includes(elapsed)) metric('d' + elapsed + '-' + new Date(state.start * 86400000).toISOString().slice(0,10));
    state.last = today;
    persist();
  }
  if (current && state.history) state.recent = [current.id, ...state.recent.filter(id => id !== current.id)].slice(0, 8);
  persist();
  function pageMetrics() {
    visit();
    if (current) metric('product-view');
    if (one('.stories')) metric('devlog');
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', pageMetrics, { once: true });
  else pageMetrics();
  document.addEventListener('click', e => {
    const action = e.target.closest('[data-ev]')?.dataset.ev;
    if (['demo_click','download_click','video_start'].includes(action)) metric(action);
    if (e.target.closest('.quick-open')) metric('quick-view');
    if (e.target.closest('.stories a')) metric('story-click');
  });

  const lib = one('.library');
  function unread() {
    const read = new Set(state.read);
    return releases.filter(r => !read.has(r.key));
  }
  const isSaved = p => state.saved.includes(p.id);
  function toggle(p) {
    if (!p) return;
    const removing = isSaved(p);
    if (removing) state.saved = state.saved.filter(id => id !== p.id);
    else { state.saved.unshift(p.id); metric('save'); }
    persist(); refresh();
    if (lib.open) {
      const same = all('.save-star', lib).find(b => b.dataset.product === p.id);
      (same || one('[aria-pressed=true]', one('.lib-tabs', lib))).focus();
      if (durable) one('.lib-status', lib).textContent = (removing ? w('Đã bỏ lưu ', 'Removed ') : w('Đã lưu ', 'Saved ')) + p.n;
    }
  }
  function decorate(el, p) {
    const saved = isSaved(p);
    const title = (saved ? w('Bỏ lưu ', 'Unsave ') : w('Lưu ', 'Save ')) + p.n;
    el.setAttribute('aria-pressed', String(saved));
    el.setAttribute('aria-label', title); el.title = title;
    el.textContent = saved ? '★ ' + (lib.contains(el) ? w('Bỏ lưu', 'Unsave') : w('Đã lưu', 'Saved')) : '☆ ' + w('Lưu', 'Save');
  }
  function addStar(el, p) {
    if (!el || !p) return;
    const star = button('', () => toggle(p), 'save-star');
    star.dataset.product = p.id;
    el.append(star); decorate(star, p);
  }
  let list = 'saved';
  function renderList() {
    const panel = one('.lib-results', lib);
    one('#library-title', lib).textContent = list === 'saved' ? w('Dự án đã lưu', 'Saved projects')
      : list === 'recent' ? w('Dự án đã xem', 'Recently viewed') : w('Cập nhật mới', 'New releases');
    const news = unread().sort((a, b) => Number(isSaved(b.p)) - Number(isSaved(a.p)) || b.key.split('/')[1].localeCompare(a.key.split('/')[1]));
    const rows = list === 'new' ? news : state[list].map(id => ({ p: ids.get(id) }));
    const counts = new Map();
    for (const { p } of news) counts.set(p, (counts.get(p) || 0) + 1);
    panel.replaceChildren();
    all('[data-list]', lib).forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.list === list));
      if (!b.dataset.label) b.dataset.label = b.textContent;
      b.textContent = b.dataset.label + ' (' + (b.dataset.list === 'new' ? news.length : state[b.dataset.list].length) + ')';
    });
    if (list === 'saved' && !rows.length) {
      const empty = make('div', 'lib-empty');
      empty.append(make('strong', '', w('Chưa có dự án nào ở đây', 'No saved projects yet')),
        make('p', '', w('Bấm ☆ Lưu trên một dự án để xem lại ở đây. Thử ngay với dự án bên dưới.', 'Choose ☆ Save on a project to find it here later. Try it below.')));
      const first = current || products[0];
      if (first) {
        const example = make('div', 'lib-example');
        const link = make('a', '', first.n);
        link.href = first.u; example.append(link); empty.append(example);
        panel.append(empty);
        addStar(example, first);
      } else panel.append(make('p', '', w('Chưa có dự án để lưu.', 'No projects to save yet.')));
    } else if (!rows.length) {
      panel.append(make('p','', list === 'new' ? w('Bạn đã xem hết cập nhật.', 'You’re up to date.')
        : state.history ? w('Mở một dự án để xem lại ở đây.', 'Open a project to see it here.')
        : w('Bạn đang tắt lịch sử xem.', 'Your viewing history is off.')));
    }
    if (list === 'new' && rows.length) panel.append(make('p', 'device-note', w('Bản mới của tất cả dự án. Dự án bạn lưu hiện trước.', 'Updates from all projects, saved ones first.')));
    for (const { p, key, label } of rows) {
      const row = make('div', 'lib-row');
      const a = make('a', '', p.n);
      const pending = counts.get(p) || 0;
      const info = label || (pending ? pending + w(' cập nhật mới',' updates') : p.pf);
      a.append(make('small', '', info));
      a.href = p.u + (key ? '#thay-doi' : '');
      row.append(a);
      if (key) row.append(button(w('Đã đọc','Mark read'), () => {
        state.read.push(key); persist(); refresh(); one('[data-list="new"]', lib).focus();
      }));
      panel.append(row); addStar(row, p);
    }
    if (list === 'new' && news.length) panel.append(button(w('Đánh dấu tất cả đã đọc','Mark all as read'), () => {
      state.read = [...keys]; persist(); refresh(); one('[data-list="new"]', lib).focus();
    }));
    one('#history-pref', lib).checked = state.history;
    one('#stats-pref', lib).disabled = !!blocked || !document.body.dataset.gc;
    one('#stats-pref', lib).checked = !!state.stats && !blocked;
    if (!durable) one('.lib-status', lib).textContent = w('Không thể lưu lâu dài trên trình duyệt này.', 'Storage is unavailable. Changes are temporary.');
  }
  function refresh() {
    if (!lib) return;
    one('.lib-status', lib).textContent = '';
    all('.save-star').forEach(el => {
      const p = ids.get(el.dataset.product);
      if (p && !lib.contains(el) && el.getAttribute('aria-pressed') !== String(isSaved(p))) decorate(el, p);
    });
    const n = unread().length;
    one('.lib-open').classList.toggle('has-news', n > 0);
    const slot = one('.return-slot');
    if (slot) {
      one('.news-open', slot)?.remove();
      if (n) slot.prepend(button(n + w(' cập nhật chưa đọc →', ' unread updates →'), () => openLibrary('new'), 'news-open'));
    }
    if (lib.open) renderList();
  }
  function openLibrary(tab) {
    list = tab;
    one('.lib-status', lib).textContent = '';
    renderList(); lib.showModal(); lib.scrollTop = 0;
    metric('library');
  }
  if (lib && lib.showModal) {
    const trigger = one('.lib-open');
    trigger.hidden = false;
    trigger.addEventListener('click', () => openLibrary('saved'));
    lib.addEventListener('close', () => trigger.focus({ preventScroll: true }));
    all('[data-list]', lib).forEach(el => el.addEventListener('click', () => { list = el.dataset.list; one('.lib-status', lib).textContent = ''; renderList(); }));
    one('#history-pref', lib).onchange = e => {
      state.history = e.target.checked; if (!state.history) state.recent = [];
      persist(); refresh();
    };
    one('#stats-pref', lib).onchange = e => {
      one('.lib-status', lib).textContent = '';
      state.stats = e.target.checked && !blocked;
      if (!state.stats) { delete state.start; delete state.last; }
      persist(); visit();
    };
    one('[data-clear-library]', lib).onclick = () => {
      state = initial(); state.history = false; persist(); refresh();
      syncVote();
      one('.lib-status', lib).textContent = w('Đã xóa mục đã lưu, lịch sử và tùy chọn.', 'Saved items, history and preferences cleared.');
    };
    all('.card').forEach(card => addStar(one('.card-tags, .poster-body', card), find(one('h3 a', card)?.href)));
    addStar(one('.p-hero .actions') || one('.p-hero'), current);
    const preview = one('.preview-dialog');
    if (preview) preview.addEventListener('toggle', () => {
      one('.save-star', preview)?.remove();
      if (preview.open) addStar(one('.preview-head', preview), find(one('.preview-go', preview)?.href));
    });
    if (current && location.hash === '#thay-doi') {
      const changed = document.getElementById('thay-doi')?.closest('details');
      if (changed) changed.open = true;
    }
    refresh();
    function sync() { if (durable) { state = load(); refresh(); syncVote(); } }
    window.addEventListener('storage', e => { if (e.key === storageKey) sync(); });
    window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  }

  const feedback = one('.feedback');
  function syncVote() {
    if (!feedback) return;
    all('[name="idea"]', feedback).forEach(el => { el.checked = el.value === state.vote; });
    one('[role="status"]', feedback).textContent = '';
    const draft = one('[data-feedback]', feedback);
    if (draft) draft.href = draft.dataset.feedback;
  }
  if (feedback) {
    if (location.hash === '#vote') feedback.open = true;
    window.addEventListener('hashchange', () => { if (location.hash === '#vote') feedback.open = true; });
    const mail = one('[data-feedback]', feedback);
    const status = one('[role="status"]', feedback);
    const message = () => {
      const choice = one('input:checked + span', feedback);
      return [choice && 'DevOrbit Labs · ' + choice.textContent, one('textarea', feedback).value.trim()].filter(Boolean).join('\n\n');
    };
    one('.feedback-input', feedback).hidden = false;
    syncVote();
    one('textarea', feedback).oninput = () => { status.textContent = ''; };
    all('input', feedback).forEach(el => {
      el.onchange = () => {
        state.vote = el.value; persist();
        status.textContent = mail ? w('Đã chọn. Hãy soạn email để gửi phiếu.', 'Selected. Draft an email to submit your vote.') : w('Đã chọn. Sao chép để chia sẻ.', 'Selected. Copy to share.');
      };
    });
    if (mail) mail.onclick = () => {
      mail.href = mail.dataset.feedback + '?subject=DevOrbit%20Labs&body=' + encodeURIComponent(message());
      metric('feedback-draft');
    };
    const copy = one('[data-copy-vote]', feedback);
    copy.hidden = false;
    copy.onclick = async () => {
      const text = message();
      if (!text) { status.textContent = w('Chọn ý tưởng hoặc viết góp ý.', 'Pick an idea or enter feedback.'); return; }
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = w('Đã sao chép.', 'Copied.');
      } catch { status.textContent = text; }
    };
  }

  const links = one('.catalog-links');
  if (links && one('.grid.bento .quick-open')) {
    const random = button(w('Chọn giúp mình', 'Surprise me'), () => {
      const cards = all('.grid.bento > .card:not([hidden]) .quick-open');
      if (!cards.length) return;
      const choice = cards[Math.floor(Math.random() * cards.length)];
      const dialog = one('.preview-dialog');
      dialog.addEventListener('close', () => random.focus({ preventScroll: true }), { once: true });
      choice.click();
      metric('surprise');
    });
    links.append(random);
    const empty = one('.catalog .empty') || one('.grid.bento + .empty');
    if (empty) {
      const update = () => { random.hidden = !empty.hidden; };
      update();
      new MutationObserver(update).observe(empty, { attributes: true, attributeFilter: ['hidden'] });
    }
  }

  const labs = one('.lab-grid');
  if (labs) {
    all('.lab-stage').forEach(el => { el.hidden = false; });
    labs.addEventListener('click', () => metric('playground'), { once: true });
    const pad = one('.pie-pad');
    if (pad) {
      const out = one('#pie-out'), hub = one('.pie-hub'), commands = all('[data-command]', pad);
      const apply = i => {
        out.value = [out.value.toUpperCase(), out.value.toLowerCase(), Array.from(out.value).reverse().join(''), 'Hello DevOrbit'][i];
      };
      commands.forEach((b,i) => { b.onclick = () => apply(i); });
      let chosen = -1;
      hub.onpointerdown = e => { if (e.isPrimary && e.button === 0) hub.setPointerCapture(e.pointerId); };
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
      const food = [['Bánh mì',20],['Xôi gà',30],['Bún thịt nướng',35],['Cơm tấm',45],['Phở bò',50],['Bún bò',60]];
      const budget = one('#meal-budget'), disc = one('.dish-wheel'), output = one('#dish-out');
      let turns = 0;
      const options = () => food.filter(f => f[1] <= Number(budget.value));
      const refreshWheel = () => {
        disc.replaceChildren();
        disc.style.transform = 'rotate(' + turns * 360 + 'deg)';
        const menu = options();
        menu.forEach(([name], i) => {
          const label = make('span', '', name);
          label.style.transform = 'rotate(' + (i * 360 / menu.length) + 'deg)';
          disc.append(label);
        });
        disc.style.setProperty('--slice', 360 / menu.length + 'deg');
        output.value = w('Hôm nay ăn gì?', 'What’s for lunch?');
      };
      budget.onchange = refreshWheel; refreshWheel();
      spin.onclick = () => {
        const menu = options(), idx = Math.floor(Math.random() * menu.length);
        const [dish, price] = menu[idx];
        turns += 3;
        disc.style.transform = 'rotate(' + (turns * 360 - idx * 360 / menu.length) + 'deg)';
        output.value = dish + ' · ' + price + '.000 ₫';
      };
    }
    const flash = one('#flashcard');
    if (flash) {
      const deck = [['orbit','quỹ đạo'],['gravity','trọng lực'],['galaxy','thiên hà']];
      let queue, flipped;
      const render = () => {
        one('#deck-count').textContent = (deck.length - queue.length) + ' / ' + deck.length + w(' đã nhớ', ' mastered');
        one('.deck-status progress').value = deck.length - queue.length;
        flash.classList.toggle('flipped', flipped);
        flash.hidden = !queue.length;
        if (queue.length) flash.textContent = queue[0][Number(flipped) ^ Number(document.documentElement.lang === 'en')];
        all('[data-rate]').forEach(el => { el.disabled = !flipped; });
        one('#deck-out').value = queue.length ? (flipped ? w('Bạn nhớ từ này chưa?', 'Did you remember?') : w('Bấm vào thẻ để lật', 'Tap to flip')) : w('Hoàn thành cả ba thẻ!', 'All three mastered!');
      };
      const reset = () => { queue = [...deck]; flipped = false; render(); };
      one('#restart-deck').onclick = reset;
      flash.onclick = () => { flipped = !flipped; render(); };
      all('[data-rate]').forEach(el => { el.onclick = () => {
        const card = queue.shift();
        if (el.dataset.rate === '0') queue.push(card);
        flipped = false; render(); (queue.length ? flash : one('#restart-deck')).focus();
      }; });
      reset();
    }
    const signal = one('#signal-start'), score = one('#signal-out');
    let timer = 0, start = 0;
    function stopSignal(message) {
      clearTimeout(timer); timer = 0; start = 0; score.value = message;
      signal.classList.remove('lit', 'waiting'); signal.textContent = w('Thử lại','Retry');
    }
    signal.onclick = () => {
      if (start) return stopSignal(Math.round(performance.now() - start) + ' ms');
      if (timer) return stopSignal(w('Hơi sớm rồi!', 'Too soon!'));
      score.value = ''; signal.textContent = w('Đợi tín hiệu…','Wait…');
      signal.classList.add('waiting');
      timer = setTimeout(() => {
        signal.textContent = w('Bấm ngay!', 'Go!'); signal.classList.replace('waiting', 'lit'); start = performance.now();
      }, 1300 + Math.random() * 2400);
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden && timer) stopSignal(''); });
  }

  const universe = one('.universe');
  if (universe) {
    const pick = one('#star-pick'), map = one('.star-map'), stage = one('.star-stage');
    const viewport = make('div', 'map-window');
    stage.insertBefore(viewport, map); viewport.append(map);
    const tools = make('div', 'map-buttons');
    stage.append(tools);
    let zoom = 1, x = 0, y = 0, drag = null, tour = 0;
    function redraw() {
      const bound = Math.max(0, map.offsetWidth * (zoom - 1) / 2);
      x = Math.max(-bound, Math.min(x, bound)); y = Math.max(-bound, Math.min(y, bound));
      map.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')';
      viewport.classList.toggle('zoomed', zoom > 1);
    }
    const changeZoom = delta => { zoom = Math.max(1, Math.min(2.5, zoom + delta)); redraw(); };
    function choose(i) { pick.selectedIndex = i; pick.dispatchEvent(new Event('change')); }
    function endTour() {
      clearInterval(tour); tour = 0;
      tourBtn.textContent = w('Tham quan','Tour');
      tourBtn.setAttribute('aria-pressed', 'false');
    }
    const tourBtn = button(w('Tham quan','Tour'), () => {
      if (tour) return endTour();
      changeZoom(-2);
      tourBtn.setAttribute('aria-pressed','true');
      tourBtn.textContent = w('Dừng', 'Stop');
      tour = setInterval(() => choose((pick.selectedIndex + 1) % pick.length), 5000);
    });
    const smaller = button('−', () => changeZoom(-.5)), larger = button('+', () => changeZoom(.5));
    smaller.setAttribute('aria-label',w('Thu nhỏ', 'Zoom out')); larger.setAttribute('aria-label',w('Phóng to', 'Zoom in'));
    tools.append(smaller, larger, button(w('Đặt lại','Reset'), () => changeZoom(-2)),
      button(w('Ngẫu nhiên','Random'), () => {
        endTour(); changeZoom(-2);
        choose((pick.selectedIndex + 1 + Math.floor(Math.random() * Math.max(1, pick.length - 1))) % pick.length);
      }), tourBtn);
    viewport.onpointerdown = e => {
      if (zoom <= 1 || e.target.closest('button')) return;
      drag = [e.clientX - x, e.clientY - y]; viewport.setPointerCapture(e.pointerId);
    };
    viewport.onpointermove = e => { if (drag) { x = e.clientX - drag[0]; y = e.clientY - drag[1]; redraw(); } };
    viewport.onlostpointercapture = () => { drag = null; };
    viewport.addEventListener('focusin', () => changeZoom(-2));
    pick.addEventListener('change', e => { if (e.isTrusted) { endTour(); changeZoom(-2); } });
    viewport.addEventListener('click', endTour);
    universe.addEventListener('close', () => { endTour(); changeZoom(-2); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) endTour(); });
    const panel = one('.star-panel');
    const triggers = new Map();
    for (const b of all('.card .quick-open')) {
      const href = one('h3 a', b.closest('.card'))?.href;
      if (href && !triggers.has(href)) triggers.set(href, b);
    }
    const show = button(w('Xem nhanh','Quick view'), () => {
      const trigger = triggers.get(pick.value);
      if (trigger) { endTour(); trigger.click(); }
    });
    panel.append(show);
    const decorateMap = () => {
      const recent = new Set(unread().map(r => r.p));
      all('.star-node', map).forEach((node,i) => {
        const p = find(pick.options[i].value);
        if (!p) return;
        node.classList.toggle('visited', state.recent.includes(p.id));
        const age = pageDay() - Date.parse(p.updates[0]?.[0].split('/')[1]) / 86400000;
        node.classList.toggle('fresh', (age >= 0 && age < 14) || recent.has(p));
        node.classList.toggle('ringed', i % 3 === 1);
      });
      show.hidden = !triggers.has(pick.value);
    };
    one('.universe-open').addEventListener('click', () => requestAnimationFrame(decorateMap));
    pick.addEventListener('change', decorateMap);
    viewport.addEventListener('click', decorateMap);
  }
})();
