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
  const releases = products.flatMap(p => p.updates.map(([key, label], i) => ({ p, key, label, i, date:key.split('/')[1] })));
  const keys = releases.map(r => r.key);
  const current = location.pathname.includes('/p/') && products.find(p => new URL(p.u).pathname === location.pathname);
  const storageKey = 'devorbit.library.v1';

  const initial = () => ({ read: [...keys], saved: [], recent: [], positions: {}, history: true, vote: '', stats: false });
  // Chỉ lưu mã mục công khai, không giữ URL, nội dung nhập hay tham số tìm kiếm.
  const sections = new Map([
    ['sample', w('Ví dụ', 'Sample')], ['gallery', w('Ảnh', 'Photos')], ['video', 'Video'],
    ['bat-dau', w('Bắt đầu', 'Get started')], ['tai', w('Bản tải', 'Downloads')], ['labs', 'Labs']
  ]);
  const labs = one('.site-nav a[href$="/labs/"]')?.href;
  const isDemo = id => ['piewheel', 'studyos', 'happy-meal'].includes(id);
  let durable = true, snapshot = null;
  function load() {
    let data;
    try {
      snapshot = localStorage.getItem(storageKey);
      data = JSON.parse(snapshot);
    } catch { durable = false; }
    if (!data || !['saved','recent','read'].every(k => Array.isArray(data[k]))) return initial();
    const valid = list => [...new Set(list.filter(id => ids.has(id)))];
    const read = new Set(data.read), history = data.history !== false;
    const recent = history ? valid(data.recent).slice(0, 8) : [];
    const positions = {};
    for (const id of recent) {
      const section = data.positions?.[id];
      if (sections.has(section) && (section !== 'labs' || isDemo(id))) positions[id] = section;
    }
    return { saved: valid(data.saved), recent, positions, history,
      read: keys.filter(k => read.has(k)), vote: typeof data.vote === 'string' ? data.vote : '',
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
  function remember(id, section) {
    if (!state.history || !ids.has(id)) return;
    if (state.recent[0] === id && state.positions[id] === section) return;
    if (state.recent[0] !== id) {
      state.recent = [id, ...state.recent.filter(item => item !== id)];
      if (state.recent.length > 8) delete state.positions[state.recent.pop()];
    }
    if (section) state.positions[id] = section;
    else delete state.positions[id];
    persist();
  }
  function continuation(p) {
    const section = state.positions[p.id];
    if (section === 'labs') return labs ? labs + '#' + p.id : p.u;
    return p.u + (section ? '#' + section : '');
  }
  function rememberSection() {
    const section = location.hash.slice(1);
    if (current) {
      if (/^(anh|thumb)-\d+$/.test(section)) remember(current.id, 'gallery');
      else remember(current.id, section !== 'labs' && sections.has(section) && document.getElementById(section) ? section : undefined);
    } else if (isDemo(section) && one('.lab-panel#' + section)) remember(section, 'labs');
  }
  function pageMetrics() {
    rememberSection();
    persist();
    visit();
    if (current) metric('product-view');
    if (one('.stories')) metric('devlog');
  }
  if (document.prerendering) document.addEventListener('prerenderingchange', pageMetrics, { once: true });
  else pageMetrics();
  window.addEventListener('hashchange', rememberSection);
  document.addEventListener('click', e => {
    if (current && state.history) {
      if (e.target.closest('.product-sample')) remember(current.id, 'sample');
      else if (e.target.closest('#gallery')) remember(current.id, 'gallery');
      else if (e.target.closest('#video')) remember(current.id, 'video');
    }
    const action = e.target.closest('[data-ev]')?.dataset.ev;
    if (['demo_click','download_click','video_start'].includes(action)) metric(action);
    if (e.target.closest('.quick-open')) metric('quick-view');
    if (e.target.closest('.stories a')) metric('story-click');
  });

  const lib = one('.library');
  const grid = one('.lab-grid');
  if (grid) {
    const events = new Set();
    grid.addEventListener('click', () => metric('playground'), { once: true });
    document.addEventListener('devorbit-lab', e => {
      const match = /^(piewheel|happy-meal|studyos|signal)-(start|complete)$/.exec(e.detail);
      if (!match) return;
      const p = ids.get(match[1]);
      if (p && isDemo(p.id)) remember(p.id, 'labs');
      // Ghi nhớ lần thử gần nhất, nhưng chỉ đếm một lần cho mỗi hoạt động.
      if (events.has(e.detail)) return;
      events.add(e.detail);
      metric('lab-' + e.detail);
      if (!p || !isDemo(p.id) || match[2] !== 'complete' || !lib?.showModal) return;
      const stage = one('#' + p.id + ' .lab-stage');
      if (!stage) return;
      const follow = make('div', 'lab-save', w('Xem lại bài thử này', 'Revisit this demo'));
      stage.append(follow);
      addStar(follow, p);
    });
  }
  const notice = make('div', 'bookmark-note');
  notice.hidden = true;
  const noticeText = make('span', '');
  noticeText.setAttribute('role', 'status');
  notice.append(noticeText);
  document.body.append(notice);
  let noticeTimer;
  function hideNotice() {
    clearTimeout(noticeTimer);
    notice.hidden = true;
  }
  function announceSave(p, removing) {
    hideNotice();
    const source = document.activeElement;
    const close = () => { hideNotice(); if (source?.isConnected) source.focus({ preventScroll:true }); };
    notice.replaceChildren(noticeText,
      button(w('Mở Xem lại', 'Open Revisit'), () => openLibrary('saved')),
      button(w('Hoàn tác', 'Undo'), () => {
        if (isSaved(p) !== removing) toggle(p);
        close();
      }),
      button(w('Đóng', 'Close'), close));
    notice.hidden = false;
    noticeText.textContent = durable
      ? (removing ? w('Đã bỏ lưu ', 'Removed ') : w('Đã lưu trên máy này · ', 'Saved on this device · ')) + p.n
      : w('Thay đổi chỉ có hiệu lực trong trang này.', 'Storage is unavailable. This change is temporary.');
    noticeTimer = setTimeout(() => { if (!notice.matches(':focus-within, :hover')) hideNotice(); }, 8000);
  }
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
    if (!one('dialog[open]')) announceSave(p, removing);
    if (lib.open) {
      one('.sky-saved', lib)?.classList.toggle('saved-now', !removing);
      const same = all('.save-star', lib).find(b => b.dataset.product === p.id);
      (same || one('[aria-pressed=true]', one('.lib-tabs', lib))).focus();
      if (durable) one('.lib-status', lib).textContent = (removing ? w('Đã bỏ lưu ', 'Removed ') : w('Đã lưu ', 'Saved ')) + p.n;
    }
  }
  function decorate(el, p) {
    const saved = isSaved(p);
    const title = (saved ? w('Bỏ lưu ', 'Unsave ') : w('Lưu ', 'Save ')) + p.n;
    el.setAttribute('aria-pressed', String(saved));
    el.setAttribute('aria-label', title);
    el.title = saved ? title : w('Lưu vào mục Xem lại', 'Save to Revisit');
    el.textContent = saved ? '★ ' + (lib.contains(el) ? w('Bỏ lưu', 'Unsave') : w('Đã lưu', 'Saved')) : '☆ ' + w('Lưu', 'Save');
  }
  function addStar(el, p) {
    if (!el || !p) return;
    const star = button('', () => toggle(p), 'save-star');
    star.dataset.product = p.id;
    el.append(star); decorate(star, p);
  }
  let list = 'saved', savedOnly = false;
  function newsScope(panel, news, count) {
    const scope = make('div', 'lib-scope');
    scope.setAttribute('role', 'group');
    scope.setAttribute('aria-label', w('Lọc cập nhật', 'Filter updates'));
    for (const [key, label, n] of [
      ['saved', w('Dự án đã lưu', 'Saved projects'), count],
      ['all', w('Tất cả dự án', 'All projects'), news.length]
    ]) {
      const item = button(label + ' (' + n + ')', () => {
        savedOnly = key === 'saved';
        renderList();
        one('[data-scope="' + key + '"]', panel).focus();
      });
      item.dataset.scope = key;
      item.setAttribute('aria-pressed', String(savedOnly === (key === 'saved')));
      scope.append(item);
    }
    panel.append(scope);
  }
  function markRead(rows) {
    state.read.push(...rows.map(r => r.key));
    persist(); refresh();
    one('[data-list="new"]', lib).focus();
  }
  function renderList() {
    const panel = one('.lib-results', lib);
    const news = unread();
    panel.replaceChildren();
    let rows;
    if (list === 'new') {
      news.sort((a, b) => b.date.localeCompare(a.date));
      const savedNews = news.filter(r => isSaved(r.p));
      newsScope(panel, news, savedNews.length);
      rows = savedOnly ? savedNews : news;
    } else rows = state[list].map(id => ({ p: ids.get(id) }));
    const counts = new Map();
    for (const { p } of news) counts.set(p, (counts.get(p) || 0) + 1);
    all('[data-list]', lib).forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.list === list));
      if (!b.dataset.label) b.dataset.label = b.textContent;
      const count = b.dataset.list === 'new' ? news.length : state[b.dataset.list].length;
      b.textContent = count ? b.dataset.label + ' (' + count + ')' : b.dataset.label;
    });
    if (list === 'saved' && !rows.length) {
      const empty = make('div', 'lib-empty');
      empty.append(make('strong', '', w('Lưu dự án để xem sau', 'Bookmark a project for later')),
        make('p', '', w('Thử lưu dự án bên dưới. Lần sau, mở Xem lại để tìm nhanh.', 'Try saving the project below. Open Revisit to find it next time.')));
      const first = current || products[0];
      if (first) {
        const example = make('div', 'lib-example');
        const link = make('a', '', first.n);
        link.href = first.u; example.append(link); empty.append(example);
        panel.append(empty);
        addStar(example, first);
      } else panel.append(make('p', '', w('Chưa có dự án để lưu.', 'No projects to save yet.')));
    } else if (!rows.length) {
      panel.append(make('p','', list === 'new' ? (savedOnly ? w('Dự án đã lưu chưa có cập nhật mới.', 'No new updates for saved projects.') : w('Bạn đã xem hết cập nhật.', 'You’re up to date.'))
        : state.history ? w('Mở một dự án để xem lại ở đây.', 'Open a project to see it here.')
        : w('Bạn đang tắt lịch sử xem.', 'Your viewing history is off.')));
    }
    for (const entry of rows) {
      const { p, key, label } = entry;
      const row = make('div', 'lib-row');
      const a = make('a', '', p.n);
      const pending = counts.get(p) || 0;
      const action = sections.get(state.positions[p.id]);
      const info = action ? w('Tiếp tục · ', 'Resume · ') + action : p.pf;
      a.append(make('small', '', key ? (label || p.st) : info + (pending ? ' · ' + pending + w(' tin mới',' new') : '')));
      a.href = key ? p.u + '#release-' + entry.i : continuation(p);
      if (p.thumb) {
        const image = make('img', '');
        image.alt = ''; image.loading = 'lazy'; image.decoding = 'async';
        image.width = 80; image.height = 45; image.src = p.thumb;
        row.append(image);
      }
      row.append(a);
      panel.append(row);
      if (key) {
        const read = button(w('Đã đọc','Mark read'), () => markRead([entry]));
        read.setAttribute('aria-label', read.textContent + ' · ' + p.n + ' ' + label);
        row.append(read);
      } else addStar(row, p);
    }
    if (list === 'new' && rows.length > 1) panel.append(button(w('Đánh dấu cả nhóm đã đọc', 'Mark this group as read'), () => markRead(rows)));
    one('#history-pref', lib).checked = state.history;
    one('[data-clear-history]', lib).hidden = !state.recent.length;
    const views = one('#views-pref', lib);
    views.disabled = !!blocked || !document.body.dataset.gc;
    try { views.checked = !views.disabled && localStorage.getItem('devorbit.noViews') !== '1'; }
    catch { views.checked = false; views.disabled = true; }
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
    const latest = unread().reduce((last, r) => isSaved(r.p) && (!last || r.date > last.date) ? r : last, null);
    one('.lib-open').classList.toggle('has-news', !!latest);
    const slot = one('.return-slot');
    if (slot) {
      slot.replaceChildren();
      if (latest) {
        const label = latest.p.n + w(' có cập nhật mới', ' has an update');
        slot.append(button(label + ' →', () => openLibrary('new'), 'news-open'));
      } else if (state.history && state.recent.length) {
        const p = ids.get(state.recent[0]);
        const a = make('a', 'latest-link', w('Tiếp tục với ', 'Continue with ') + p.n + ' →');
        a.href = continuation(p); slot.append(a);
      }
    }
    if (lib.open) renderList();
  }
  function openLibrary(tab) {
    hideNotice();
    list = tab;
    savedOnly = !!state.saved.length;
    one('.sky-saved', lib)?.classList.remove('saved-now');
    one('.clear-check', lib).hidden = true;
    one('.lib-status', lib).textContent = '';
    renderList(); lib.showModal(); lib.scrollTop = 0;
    metric('library');
  }
  if (lib && lib.showModal) {
    const trigger = one('.lib-open');
    trigger.hidden = false;
    trigger.addEventListener('click', () => openLibrary(!state.saved.length && state.recent.length ? 'recent' : 'saved'));
    lib.addEventListener('close', () => trigger.focus({ preventScroll: true }));
    all('[data-list]', lib).forEach(el => el.addEventListener('click', () => { list = el.dataset.list; one('.lib-status', lib).textContent = ''; renderList(); }));
    const clear = one('[data-clear-library]', lib), confirm = one('.clear-check', lib);
    const clearHistory = one('[data-clear-history]', lib), question = one('p', confirm);
    const fullQuestion = question.textContent;
    let historyOnly;
    function forgetHistory() { state.recent = []; state.positions = {}; }
    one('#history-pref', lib).onchange = e => {
      confirm.hidden = true;
      state.history = e.target.checked;
      if (!state.history) forgetHistory();
      persist(); refresh();
    };
    one('#views-pref', lib).onchange = e => {
      try { localStorage.setItem('devorbit.noViews', e.target.checked ? '0' : '1'); }
      catch { durable = false; }
      refresh();
    };
    one('#stats-pref', lib).onchange = e => {
      one('.lib-status', lib).textContent = '';
      state.stats = e.target.checked && !blocked;
      if (!state.stats) { delete state.start; delete state.last; }
      persist(); visit();
    };
    clear.onclick = clearHistory.onclick = e => {
      historyOnly = e.currentTarget === clearHistory;
      question.textContent = historyOnly
        ? w('Xóa lịch sử xem và vị trí đọc? Dự án đã lưu và kỷ lục Labs vẫn được giữ.', 'Clear viewing history and reading positions? Saved projects and Labs scores will stay.')
        : fullQuestion;
      confirm.hidden = false;
      one('[data-cancel-clear]', lib).focus();
    };
    one('[data-cancel-clear]', lib).onclick = () => { confirm.hidden = true; (historyOnly ? clearHistory : clear).focus(); };
    one('[data-confirm-clear]', lib).onclick = () => {
      confirm.hidden = true; hideNotice();
      if (historyOnly) {
        forgetHistory(); persist(); refresh();
        one('#history-pref', lib).focus();
        if (durable) one('.lib-status', lib).textContent = w('Đã xóa lịch sử xem.', 'Viewing history cleared.');
        return;
      }
      clear.focus();
      try { localStorage.removeItem('devorbit.signal.v1'); } catch { durable = false; }
      document.dispatchEvent(new Event('devorbit-clear'));
      state = initial(); state.history = false; persist(); refresh();
      syncVote();
      if (durable) one('.lib-status', lib).textContent = w('Đã xóa mục đã lưu, lịch sử và tùy chọn.', 'Saved items, history and preferences cleared.');
    };
    all('.card').forEach(card => addStar(one('.card-tags, .poster-body', card), byUrl.get(one('h3 a', card)?.href)));
    addStar(one('.p-hero .actions') || one('.p-hero'), current);
    const preview = one('.preview-dialog');
    if (preview) preview.addEventListener('toggle', () => {
      one('.save-star', preview)?.remove();
      if (preview.open) addStar(one('.preview-head', preview), byUrl.get(one('.preview-go', preview)?.href));
    });
    function revealRelease() {
      if (!current || !/^#(thay-doi|release-\d+)$/.test(location.hash)) return;
      const target = document.getElementById(location.hash.slice(1));
      const fold = target?.closest('details');
      if (fold && !fold.open) { fold.open = true; target.scrollIntoView({ block:'start' }); }
    }
    revealRelease();
    window.addEventListener('hashchange', revealRelease);
    refresh();
    function sync() { if (durable) { state = load(); refresh(); syncVote(); } }
    window.addEventListener('storage', e => { if (e.key === storageKey || e.key === 'devorbit.noViews') sync(); });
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
        status.textContent = mail ? w('Đã chọn trên máy này. Mở email và nhấn Gửi để Lâm nhận được.', 'Saved on this device. Open your email app and press Send to share it.') : w('Đã chọn. Sao chép để chia sẻ.', 'Selected. Copy to share.');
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
    links.hidden = false;
    links.append(random);
    const empty = one('.catalog .empty') || one('.grid.bento + .empty');
    if (empty) {
      const update = () => { random.hidden = !empty.hidden; };
      update();
      new MutationObserver(update).observe(empty, { attributes: true, attributeFilter: ['hidden'] });
    }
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
        const p = byUrl.get(pick.options[i].value);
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
