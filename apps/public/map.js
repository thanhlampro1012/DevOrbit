// Kéo, thu phóng và tham quan chỉ cần sau khi mở bản đồ.
export function initMap({ universe, one, all, make, button, w, byUrl, unread, pageDay, visited }) {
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
  viewport.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) changeZoom(-2); });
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
      node.classList.toggle('visited', visited(p.id));
      const age = pageDay() - Date.parse(p.updates[0]?.[0].split('/')[1]) / 86400000;
      node.classList.toggle('fresh', (age >= 0 && age < 14) || recent.has(p));
      node.classList.toggle('ringed', i % 3 === 1);
    });
    show.hidden = !triggers.has(pick.value);
  };
  one('.universe-open').addEventListener('click', () => requestAnimationFrame(decorateMap));
  decorateMap();
  // Chạm hoặc nhấn Enter ở tâm bản đồ để xem nhật thực.
  const secret = button('', () => {
    const on = map.classList.toggle('eclipse');
    secret.setAttribute('aria-pressed', String(on));
    secret.title = on ? w('Rời nhật thực', 'Leave eclipse') : w('Chạm vào hành tinh', 'Touch the planet');
    secret.setAttribute('aria-label', secret.title);
    message.hidden = !on;
  }, 'planet-key');
  secret.title = w('Chạm vào hành tinh', 'Touch the planet');
  secret.setAttribute('aria-label', secret.title);
  secret.setAttribute('aria-pressed', 'false');
  const message = make('p', 'eclipse-note', w('Bạn vừa tìm thấy nhật thực. Cảm ơn bạn đã ghé qua vũ trụ nhỏ của mình.', 'You found an eclipse. Thanks for visiting my little universe.'));
  message.setAttribute('role','status');
  message.hidden = true;
  map.append(secret);
  stage.append(message);
  universe.addEventListener('close', () => { if (!message.hidden) secret.click(); });
  pick.addEventListener('change', decorateMap);
  viewport.addEventListener('click', decorateMap);
}
