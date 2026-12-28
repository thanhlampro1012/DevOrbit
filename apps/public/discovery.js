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
  const isDemo = id => ['piewheel', 'studyos', 'happy-meal', 'celestia-lab'].includes(id);
  const labAnchor = id => id === 'celestia-lab' ? 'orbit-lab' : id;
  // ID của chủ đề và thẻ là vị trí trong bộ v1. Tăng v nếu đổi thứ tự.
  const topics = [w('Phỏng vấn','Interviews'), w('Du lịch','Travel'), w('Học tập','Studying'), w('Vũ trụ','Space'),
    w('Nấu ăn','Cooking'), w('Âm nhạc','Music'), w('Thành phố','City life'), w('Thiên nhiên','Nature')];
  const monday = Date.UTC(2026, 11, 13, 17), span = 604800000; // Thứ Hai lúc 0 giờ ở Việt Nam.
  const week = () => Math.floor((Date.now() - monday) / span);
  function nextDeck() {
    const next = new Date(monday + (week() + 1) * span + 7 * 3600000);
    return next.toLocaleDateString(w('vi-VN','en-GB'), { timeZone:'UTC', day:'numeric', month:'short' });
  }
  function validDeck(d) {
    const cards = a => Array.isArray(a) && a.length <= 5 && a.length === new Set(a).size
      && a.every(id => Number.isInteger(id) && id >= 0 && id < 5);
    if (!ids.has('studyos') || d?.v !== 1 || !Number.isInteger(d.week) || !Number.isInteger(d.topic)
      || !topics[d.topic] || !cards(d.queue) || !d.queue.length || !cards(d.missed)) return;
    return { v:1, week:d.week, topic:d.topic, queue:d.queue, missed:d.missed, flipped:d.flipped === true };
  }
  function deckLabel() {
    const n = state.deck.queue.length;
    return topics[state.deck.topic] + w(' · còn ' + n + ' từ', ' · ' + n + (n === 1 ? ' card left' : ' cards left'));
  }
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
      daily: history && Number.isInteger(data.daily) ? data.daily : undefined,
      challenge: history && typeof data.challenge === 'string' && /^-?\d+\/(piewheel|studyos|happy-meal|orbit-lab|signal)$/.test(data.challenge) ? data.challenge : undefined,
      nominee: ids.has(data.nominee) ? data.nominee : '',
      deck: recent.includes('studyos') ? validDeck(data.deck) : undefined,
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
      if (state.recent.length > 8) {
        const oldest = state.recent.pop();
        delete state.positions[oldest];
        if (oldest === 'studyos') delete state.deck;
      }
    }
    if (section) state.positions[id] = section;
    else delete state.positions[id];
    persist();
  }
  function continuation(p) {
    const section = p.id === 'studyos' && state.deck ? 'labs' : state.positions[p.id];
    if (section === 'labs') return labs ? labs + '#' + labAnchor(p.id) : p.u;
    return p.u + (section ? '#' + section : '');
  }
  function rememberSection() {
    const section = location.hash.slice(1);
    const labSlug = section === 'orbit-lab' ? 'celestia-lab' : section;
    if (current) {
      if (/^(anh|thumb)-\d+$/.test(section)) remember(current.id, 'gallery');
      else remember(current.id, section !== 'labs' && sections.has(section) && document.getElementById(section) ? section : undefined);
    } else if (isDemo(labSlug) && one('.lab-panel#' + section)) remember(labSlug, 'labs');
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
  function restoreDeck(rollover = false) {
    if (grid) document.dispatchEvent(new CustomEvent('devorbit-study', {
      detail:{ topics, week:week(), day:nextDeck(), deck:state.deck, rollover }
    }));
  }
  function refreshCalendar() {
    document.dispatchEvent(new CustomEvent('devorbit-calendar', { detail:{ daily:state.daily, challenge:state.challenge } }));
  }
  const events = new Set();
  if (grid) {
    document.addEventListener('devorbit-week', () => restoreDeck(true));
    restoreDeck();
    refreshCalendar();
    document.addEventListener('devorbit-mission', e => {
      const { kind, key } = e.detail;
      if (kind !== 'daily' && kind !== 'challenge') return;
      if (state.history) { state[kind] = key; persist(); }
      if (events.has(kind + '-complete')) return;
      events.add(kind + '-complete');
      metric(kind + '-complete');
    });
    document.addEventListener('devorbit-progress', e => {
      if (!state.history || !ids.has('studyos')) return;
      state.deck = validDeck(e.detail);
      remember('studyos', 'labs');
      persist();
    });
    grid.addEventListener('click', () => metric('playground'), { once: true });
  }
  document.addEventListener('devorbit-lab', e => {
    const match = /^(piewheel|happy-meal|studyos|orbit-lab|signal|daily|tryme)-(start|complete)$/.exec(e.detail);
    if (!match) return;
    if (match[1] === 'daily') {
      if (match[2] === 'start') metric('daily-start');
      return;
    }
    const slug = match[1] === 'orbit-lab' ? 'celestia-lab' : match[1];
    const p = ids.get(slug);
    if (p && isDemo(p.id)) remember(p.id, 'labs');
    // Ghi nhớ lần thử gần nhất, nhưng chỉ đếm một lần cho mỗi hoạt động.
    if (events.has(e.detail)) return;
    events.add(e.detail);
    metric('lab-' + e.detail);
    if (!grid || !p || !isDemo(p.id) || match[2] !== 'complete' || !lib?.showModal) return;
    const stage = one('#' + match[1] + ' .lab-stage');
    if (!stage) return;
    const follow = make('div', 'lab-save', w('Xem lại bài thử này', 'Revisit this demo'));
    stage.append(follow);
    addStar(follow, p);
  });
  document.addEventListener('tryme:event', e => {
    if (e.detail?.name === 'tryme-download-click') metric('download_click');
  });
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
  function armNoticeHide(ms) {
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { if (!notice.matches(':focus-within, :hover')) hideNotice(); }, ms);
  }
  notice.addEventListener('pointerleave', () => { if (!notice.hidden) armNoticeHide(3500); });
  notice.addEventListener('focusout', () => { if (!notice.hidden) armNoticeHide(3500); });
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
    armNoticeHide(8000);
  }
  function unread() {
    const read = new Set(state.read);
    return releases.filter(r => !read.has(r.key));
  }
  const isSaved = p => state.saved.includes(p.id);
  function toggle(p, restoreAt) {
    if (!p) return;
    const index = state.saved.indexOf(p.id);
    const removing = index >= 0;
    if (removing) state.saved = state.saved.filter(id => id !== p.id);
    else if (restoreAt != null) state.saved.splice(restoreAt, 0, p.id);
    else { state.saved.unshift(p.id); metric('save'); }
    persist(); refresh();
    if (!one('dialog[open]')) announceSave(p, removing);
    if (lib.open) {
      one('.sky-saved', lib)?.classList.toggle('saved-now', !removing);
      if (list === 'saved' && removing) {
        // Đặt Hoàn tác ngay chỗ vừa bỏ lưu. Đổi tab hoặc thay danh sách sẽ hủy nút này.
        const panel = one('.lib-results', lib);
        const undo = button(w('Hoàn tác bỏ lưu · ', 'Undo removal · ') + p.n, () => {
          if (!isSaved(p)) toggle(p, index);
        }, 'st-pill lib-undo');
        panel.insertBefore(undo, panel.children[index] || null);
        undo.focus();
      } else {
        const same = all('.save-star', lib).find(b => b.dataset.product === p.id);
        (same || one('[aria-pressed=true]', one('.lib-tabs', lib))).focus();
      }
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
      const info = p.id === 'studyos' && state.deck ? deckLabel() : action ? w('Mở lại · ', 'Reopen · ') + action : p.pf;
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
    one('[data-clear-history]', lib).hidden = !state.recent.length && state.daily == null && !state.challenge;
    const views = one('#views-pref', lib);
    views.disabled = !!blocked || !document.body.dataset.gc;
    try { views.checked = !views.disabled && localStorage.getItem('devorbit.noViews') !== '1'; }
    catch { views.checked = false; views.disabled = true; }
    one('#stats-pref', lib).disabled = !!blocked || !document.body.dataset.gc;
    one('#stats-pref', lib).checked = !!state.stats && !blocked;
    if (!durable) one('.lib-status', lib).textContent = w('Không thể lưu lâu dài trên trình duyệt này.', 'Storage is unavailable. Changes are temporary.');
  }
  // Dùng chung danh sách chưa đọc với Tin mới. Chỉ thay phần gợi ý khi có tin liên quan.
  const picks = one('.cl-page .release-picks');
  const originalPicks = picks && Array.from(picks.childNodes);
  function updatePicks(news) {
    const origFirst = originalPicks?.[0] || null;
    if (!picks || (!news.length && picks.firstChild === origFirst)) return;
    const shown = new Set(), rows = make('ul');
    const links = new Map(all('.cl-name').map(a => [a.href, a]));
    for (const { p, i, label } of news) {
      if (shown.has(p.id)) continue;
      const release = links.get(p.u + '#release-' + i);
      const action = release?.closest('.cl-body')?.querySelector('.cl-try');
      const href = action?.href || release?.href;
      if (!href) continue;
      shown.add(p.id);
      const row = make('li'), link = make('a');
      link.href = href;
      link.append(make('strong', '', p.n), make('small', '', label), make('span', '', action ? action.textContent : w('Xem bản cập nhật →', 'View release notes →')));
      row.append(link); rows.append(row);
      if (shown.size === 3) break;
    }
    if (!shown.size) {
      if (picks.firstChild !== origFirst) picks.replaceChildren(...originalPicks);
      if (picks.dataset.dynamic === '1') picks.hidden = true;
      return;
    }
    picks.hidden = false;
    picks.replaceChildren(make('h2', '', w('Có gì mới với dự án của bạn?', 'What’s new in your saved projects?')), rows,
      button(w('Xem tin mới', 'View updates') + ' →', () => openLibrary('new'), 'news-open'));
  }
  function refresh() {
    if (!lib) return;
    one('.lib-status', lib).textContent = '';
    all('.save-star').forEach(el => {
      const p = ids.get(el.dataset.product);
      if (p && !lib.contains(el) && el.getAttribute('aria-pressed') !== String(isSaved(p))) decorate(el, p);
    });
    const updates = unread().filter(r => isSaved(r.p)).sort((a, b) => b.date.localeCompare(a.date));
    const latest = updates[0];
    updatePicks(updates);
    one('.lib-open').classList.toggle('has-news', !!latest);
    const slot = one('.return-slot');
    if (slot) {
      slot.replaceChildren();
      if (state.deck && labs) {
        const a = make('a', 'latest-link study-link');
        a.href = labs + '#studyos';
        a.append(make('strong', '', deckLabel()), make('span', '', w('Học tiếp', 'Resume') + ' →'));
        slot.append(a, make('small', 'next-deck', w('Bộ mới ngày ', 'Next deck on ') + nextDeck()));
      } else if (latest) {
        const label = latest.p.n + w(' có cập nhật mới', ' has an update');
        slot.append(button(label + ' →', () => openLibrary('new'), 'news-open'));
      } else if (state.history && state.recent.length) {
        const p = ids.get(state.recent[0]);
        const a = make('a', 'latest-link', w('Mở lại ', 'Reopen ') + p.n + ' →');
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
    function forgetHistory() {
      state.recent = []; state.positions = {};
      delete state.deck; delete state.challenge; delete state.daily;
      restoreDeck(); refreshCalendar();
    }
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
        ? w('Xóa lịch sử xem, vị trí đọc và tiến độ học? Dự án đã lưu và kỷ lục Labs vẫn được giữ.', 'Clear viewing history, reading positions and study progress? Saved projects and Labs scores will stay.')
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
        if (durable) one('.lib-status', lib).textContent = w('Đã xóa lịch sử xem và tiến độ học.', 'Viewing history and study progress cleared.');
        return;
      }
      clear.focus();
      try { localStorage.removeItem('devorbit.signal.v1'); } catch { durable = false; }
      document.dispatchEvent(new Event('devorbit-clear'));
      state = initial(); state.history = false; restoreDeck(); refreshCalendar(); persist(); refresh();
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
    function sync() {
      if (!durable) return;
      const previous = state;
      state = load();
      if (grid && (JSON.stringify(previous.deck) !== JSON.stringify(state.deck) || previous.history !== state.history)) restoreDeck();
      if (grid && (previous.daily !== state.daily || previous.challenge !== state.challenge || previous.history !== state.history)) refreshCalendar();
      refresh(); syncVote();
    }
    window.addEventListener('storage', e => { if (!e.key || e.key === storageKey || e.key === 'devorbit.noViews') sync(); });
    window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  }

  let syncVote = () => {};
  const feedback = one('.feedback');
  if (feedback) {
    import(one('#updates-module').href).then(m => {
      syncVote = m.enableFeedback({
        feedback, one, all, w, metric, read: () => state,
        change: (vote, nominee) => {
          state.vote = vote; state.nominee = ids.has(nominee) ? nominee : '';
          persist();
          return durable;
        }
      });
    }, () => {});
  }

  // Đổi mỗi tuần theo giờ Việt Nam, giữ nguyên hai vị trí chủ trang đã ghim.
  const spotlight = one('.spotlight');
  if (spotlight) {
    const pins = new Set(all('.feature h3 a').map(a => a.href));
    const available = products.filter(p => !pins.has(p.u));
    if (available.length) {
      const p = available[((week() % available.length) + available.length) % available.length];
      const card = all('.grid.bento h3 a').find(a => a.href === p.u)?.closest('.card');
      const target = make('a', '', p.n + ' →');
      target.href = p.u;
      spotlight.append(target);
      if (card) spotlight.append(make('span', '', one('.card-sum', card).textContent));
      spotlight.hidden = false;
    }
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
    links.hidden = all('.grid.bento > .card:not([hidden]) .quick-open').length < 2;
  }

  const universe = one('.universe');
  if (universe) {
    const trigger = one('.universe-open');
    const enableMap = async () => {
      try {
        const m = await import(universe.dataset.tools);
        m.initMap({ universe, one, all, make, button, w, byUrl, unread, pageDay,
          visited: id => state.recent.includes(id) });
      } catch { trigger.addEventListener('click', enableMap, { once:true }); }
    };
    trigger.addEventListener('click', enableMap, { once:true });
  }
})();
