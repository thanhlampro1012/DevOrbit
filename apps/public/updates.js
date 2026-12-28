function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function vnDay(ms) { return Math.floor((ms + 7 * 3600000) / 86400000); }
function isoDay(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

// Ưu tiên đa dạng nền tảng trong cùng một ngày cập nhật trước khi lấp tiếp cùng ngày.
function orderFeed(list) {
  const out = [], used = new Set(), dates = [...new Set(list.map(x => x.date))];
  for (const date of dates) {
    const same = list.filter(x => x.date === date), seenPf = new Set();
    for (const x of same) {
      if (!seenPf.has(x.pf)) { seenPf.add(x.pf); out.push(x); used.add(x.slug); }
    }
    for (const x of same) {
      if (!used.has(x.slug)) { out.push(x); used.add(x.slug); }
    }
  }
  return out;
}

function initNewsfeed(syncMaxScroll) {
  const root = document.querySelector('.newsfeed');
  const dataEl = document.getElementById('cl-newsfeed-data');
  if (!root || !dataEl) return;
  let items;
  try { items = JSON.parse(dataEl.textContent); } catch { return; }
  if (!Array.isArray(items) || !items.length) return;

  const en = document.documentElement.lang === 'en';
  const w = (vi, e) => (en ? e : vi);
  let nowMs = Date.now();
  try {
    const qa = sessionStorage.getItem('qaTime');
    if (qa && !Number.isNaN(Date.parse(qa))) nowMs = Date.parse(qa);
  } catch {}
  const today = vnDay(nowMs);
  const ageOf = item => {
    const d = isoDay(item.date);
    return d == null ? null : today - d;
  };
  const freshnessText = item => {
    const age = ageOf(item);
    if (age === 0) return w('Hôm nay', 'Today');
    if (age === 1) return w('Hôm qua', 'Yesterday');
    if (age != null && age > 1 && age < 7) return w(age + ' ngày trước', age + 'd ago');
    return item.dateLabel || item.date || '';
  };
  const ordered = orderFeed(items);
  const pools = {
    today: ordered.filter(x => { const a = ageOf(x); return a === 0; }),
    week: ordered.filter(x => { const a = ageOf(x); return a != null && a >= 0 && a < 7; }),
    recent: ordered
  };
  const scopesWrap = root.querySelector('.nf-scopes');
  const scopeBtns = Array.from(root.querySelectorAll('[data-nf-scope]'));
  const kicker = root.querySelector('.nf-kicker-text');
  const heading = root.querySelector('#newsfeed-title');
  const status = root.querySelector('.nf-status');
  const grid = root.querySelector('.nf-grid');
  const foot = root.querySelector('.nf-foot');
  const moreBtn = root.querySelector('.nf-more');

  const baseLabels = new Map(scopeBtns.map(b => [b.dataset.nfScope, b.textContent]));
  for (const btn of scopeBtns) {
    const k = btn.dataset.nfScope, count = pools[k].length;
    btn.textContent = count ? baseLabels.get(k) + ' (' + count + ')' : baseLabels.get(k);
  }
  if (scopesWrap) scopesWrap.hidden = false;
  if (foot) foot.hidden = false;

  const PAGE_SIZE = 3;
  let active = pools.today.length ? 'today' : pools.week.length ? 'week' : 'recent';
  let page = 0;
  let initialRender = true;

  function buildCard(item, idx = 0) {
    const card = el('article', 'nf-card tone-' + (item.tone || 'blue'));
    card.dataset.slug = item.slug;
    card.dataset.date = item.date || '';
    const media = el('div', 'nf-media');
    if (item.thumb) {
      const img = el('img', '');
      img.src = item.thumb;
      img.alt = '';
      img.loading = idx === 0 ? 'eager' : 'lazy';
      if (idx === 0) img.fetchPriority = 'high';
      img.decoding = 'async';
      img.width = 480;
      img.height = 270;
      media.append(img);
    } else {
      const fallback = el('div', 'cover-text', (item.name || '?').slice(0, 1));
      fallback.setAttribute('aria-hidden', 'true');
      media.append(fallback);
    }
    const body = el('div', 'nf-body');
    const meta = el('p', 'nf-meta');
    if (item.date) {
      const age = ageOf(item);
      const t = el('time', 'nf-time' + (age != null && age >= 0 && age < 7 ? ' is-fresh' : ''), freshnessText(item));
      t.setAttribute('datetime', item.date);
      if (item.dateLabel) t.title = item.dateLabel;
      meta.append(t);
    }
    if (item.ver) meta.append(' ', el('span', 'ver-pill', item.ver));
    meta.append(' ', el('span', 'badge', item.pfLabel));
    const h3 = el('h3', 'nf-title');
    const titleLink = el('a', '', item.name);
    titleLink.href = item.releaseHref;
    h3.append(titleLink);
    const note = el('p', 'nf-note', item.notes);
    body.append(meta, h3, note);
    if (item.features?.length) {
      const box = el('div', 'nf-feats');
      box.append(el('p', 'nf-feats-label', root.dataset.featLabel || w('Tính năng & điểm mới', 'New & notable features')));
      const ul = el('ul');
      for (const f of item.features) ul.append(el('li', '', f));
      box.append(ul);
      body.append(box);
    }
    const actions = el('div', 'nf-actions');
    const det = el('a', 'nf-link', (root.dataset.details || w('Xem chi tiết', 'View details')) + ' →');
    det.href = item.prodHref;
    actions.append(det);
    if (item.tryLabel && item.tryHref) {
      const tr = el('a', 'nf-try', item.tryLabel + ' →');
      tr.href = item.tryHref;
      if (item.tryExt) tr.rel = 'noopener noreferrer';
      actions.append(tr);
    }
    body.append(actions);
    card.append(media, body);
    return card;
  }

  function render(announce = false) {
    const list = pools[active] || [];
    const cap = k => k[0].toUpperCase() + k.slice(1);
    if (kicker) kicker.textContent = root.dataset['k' + cap(active)] || '';
    if (heading) heading.textContent = root.dataset['t' + cap(active)] || '';
    root.dataset.scope = active;
    for (const btn of scopeBtns) btn.setAttribute('aria-pressed', String(btn.dataset.nfScope === active));

    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (page >= totalPages) page = 0;
    const start = page * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);

    if (!slice.length) {
      const box = el('div', 'nf-empty');
      box.append(el('p', '', active === 'today' ? root.dataset.emptyToday : root.dataset.emptyWeek));
      const fallbackScope = active === 'today' && pools.week.length ? 'week' : 'recent';
      const sw = el('button', 'st-pill', fallbackScope === 'week' ? root.dataset.swWeek : root.dataset.swRecent);
      sw.type = 'button';
      sw.addEventListener('click', () => {
        active = fallbackScope;
        page = 0;
        render(true);
        scopeBtns.find(b => b.dataset.nfScope === active)?.focus({ preventScroll: true });
      });
      box.append(sw);
      grid.replaceChildren(box);
      if (moreBtn) moreBtn.hidden = true;
      if (status) {
        status.classList.toggle('sr-only', !announce);
        status.textContent = active === 'today' ? root.dataset.emptyToday : root.dataset.emptyWeek;
      }
    } else {
      const ssrCards = initialRender ? Array.from(grid.children).filter(c => c.classList?.contains('nf-card')) : [];
      const reuseSsr = initialRender && ssrCards.length === slice.length && ssrCards.every((c, i) => c.dataset.slug === slice[i].slug);
      if (reuseSsr) {
        // Giữ nguyên thẻ SSR và <picture fetchpriority="high"> ở lần khởi tạo đầu tiên, chỉ cập nhật nhãn thời gian cục bộ.
        ssrCards.forEach((cardEl, i) => {
          const item = slice[i];
          const tEl = cardEl.querySelector('.nf-time');
          if (tEl && item.date) {
            const age = ageOf(item);
            tEl.textContent = freshnessText(item);
            tEl.classList.toggle('is-fresh', age != null && age >= 0 && age < 7);
          }
        });
      } else {
        grid.replaceChildren(...slice.map((item, i) => buildCard(item, i)));
      }
      initialRender = false;
      const hasMore = list.length > PAGE_SIZE;
      if (moreBtn) {
        moreBtn.hidden = !hasMore;
        if (hasMore) {
          const nextPage = (page + 1) % totalPages;
          const nextStart = nextPage * PAGE_SIZE + 1;
          const nextEnd = Math.min(list.length, (nextPage + 1) * PAGE_SIZE);
          moreBtn.textContent = nextPage === 0
            ? w('Quay lại sản phẩm 1–' + nextEnd, 'Back to updates 1–' + nextEnd)
            : w('Xem tiếp sản phẩm ' + nextStart + '–' + nextEnd + ' / ' + list.length,
                'Show updates ' + nextStart + '–' + nextEnd + ' of ' + list.length);
        }
      }
      if (status) {
        const end = start + slice.length;
        status.classList.toggle('sr-only', !announce && list.length <= PAGE_SIZE);
        status.textContent = list.length > PAGE_SIZE
          ? w('Đang hiện ' + (start + 1) + '–' + end + ' trong ' + list.length + ' sản phẩm.', 'Showing ' + (start + 1) + '–' + end + ' of ' + list.length + ' updated products.')
          : w('Đang hiện ' + slice.length + ' sản phẩm vừa cập nhật.', 'Showing ' + slice.length + ' recently updated product' + (slice.length === 1 ? '' : 's') + '.');
      }
    }
    syncMaxScroll();
  }

  for (const btn of scopeBtns) {
    btn.addEventListener('click', () => {
      active = btn.dataset.nfScope;
      page = 0;
      render(true);
    });
  }
  if (moreBtn) {
    moreBtn.addEventListener('click', () => {
      page++;
      render(true);
      if (innerWidth < 760) root.scrollIntoView({ behavior: document.documentElement.classList.contains('lite') ? 'auto' : 'smooth', block: 'start' });
    });
  }
  render(false);
}

export function initUpdates({ alternate, syncMaxScroll }) {
  initNewsfeed(syncMaxScroll);
  // ---- Trang /changelog/: lọc dòng thời gian theo nền tảng và sản phẩm ----
  var clTools = document.querySelector('.cl-tools');
  if (clTools) {
    clTools.hidden = false;
    var clPf = '', clSel = document.getElementById('cl-prod');
    var versions = document.getElementById('cl-versions'), result = document.querySelector('.cl-result');
    var clBtns = Array.prototype.slice.call(clTools.querySelectorAll('.st-pill[data-pf]'));
    var clItems = Array.prototype.slice.call(document.querySelectorAll('.cl-item'));
    var clGroups = Array.prototype.slice.call(document.querySelectorAll('.cl-group'));
    const filters = new URL(location.href);
    const selected = filters.searchParams.get('project');
    if (clSel && selected && Array.from(clSel.options).some(o => o.value === selected)) clSel.value = selected;
    if (versions) versions.checked = filters.searchParams.get('versions') === '1';
    if (clBtns.some(b => b.dataset.pf === filters.searchParams.get('pf'))) clPf = filters.searchParams.get('pf');
    var applyCl = function () {
      var prod = clSel ? clSel.value : '';
      clBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pf === clPf)));
      const url = new URL(location.href);
      const fields = { project:prod, pf:clPf, versions:versions?.checked ? '1' : '' };
      for (const [key, value] of Object.entries(fields)) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      if (url.href !== location.href) history.replaceState(history.state, '', url);
      if (alternate) alternate.search = url.search;
      var total = 0;
      clItems.forEach(function (li) {
        var ok = (!clPf || li.getAttribute('data-pf') === clPf) && (!prod || li.getAttribute('data-slug') === prod);
        li.hidden = !ok || (versions && versions.checked && !li.hasAttribute('data-versioned'));
        if (!li.hidden) total++;
      });
      clGroups.forEach(function (g) {
        g.hidden = !g.querySelector('.cl-item:not([hidden])');
        var jump = document.querySelector('.month-nav a[href="#' + g.id + '"]');
        if (jump) jump.hidden = g.hidden;
        if (!g.hidden && (prod || clPf || (versions && versions.checked))) g.open = true;
      });
      result.hidden = total === clItems.length;
      result.textContent = total ? total + ' / ' + clItems.length : result.dataset.empty;
      syncMaxScroll();
    };
    clBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        clPf = b.getAttribute('data-pf') || '';
        applyCl();
      });
    });
    if (clSel) clSel.addEventListener('change', applyCl);
    if (versions) versions.addEventListener('change', applyCl);
    applyCl();
  }
}

// Các đề xuất chỉ rời trình duyệt khi người đọc chủ động gửi email.
export function enableFeedback({ feedback, one, all, w, read, change, metric }) {
  const select = one('#project-vote', feedback);
  const mail = one('[data-feedback]', feedback);
  const status = one('[role="status"]', feedback);
  const comment = one('textarea', feedback);
  const sync = () => {
    const { vote, nominee } = read();
    all('input[name=idea]', feedback).forEach(el => { el.checked = el.value === vote; });
    if (select) select.value = nominee || '';
    status.textContent = '';
    if (mail) mail.href = mail.dataset.feedback;
  };
  function openVote() { if (location.hash === '#vote') feedback.open = true; }
  openVote();
  window.addEventListener('hashchange', openVote);
  const message = () => {
    const choice = one('input:checked + span', feedback);
    const project = select?.value && select.selectedOptions[0].textContent;
    return [project && w('Dự án mình muốn ưu tiên · ', 'My project pick · ') + project,
      choice && 'DevOrbit Labs · ' + choice.textContent, comment.value.trim()].filter(Boolean).join('\n\n');
  };
  one('.feedback-input', feedback).hidden = false;
  sync();
  comment.oninput = () => { status.textContent = ''; };
  const confirm = () => {
    const saved = change(one('input:checked', feedback)?.value || '', select?.value || '');
    status.textContent = (saved ? w('Đã lưu lựa chọn trên máy. ', 'Saved on this device. ') : w('Lựa chọn chỉ có trong phiên này. ', 'This choice is temporary. ')) +
      (mail ? w('Nhấn Gửi trong ứng dụng email để Lâm nhận được.', 'Press Send in your email app to share it.') : w('Sao chép để chia sẻ.', 'Copy to share.'));
  };
  all('input,select', feedback).forEach(el => { el.onchange = confirm; });
  const reset = one('[data-reset-vote]', feedback);
  reset.onclick = () => { change('', ''); sync(); };
  if (mail) mail.onclick = () => {
    mail.href = mail.dataset.feedback + '?subject=DevOrbit&body=' + encodeURIComponent(message());
    metric('feedback-draft');
  };
  const copy = one('[data-copy-vote]', feedback);
  copy.hidden = false;
  copy.onclick = async () => {
    const text = message();
    if (!text) { status.textContent = w('Chọn dự án, ý tưởng hoặc viết góp ý.', 'Pick a project, idea or enter feedback.'); return; }
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = w('Đã sao chép.', 'Copied.');
    } catch { status.textContent = text; }
  };
  return sync;
}
