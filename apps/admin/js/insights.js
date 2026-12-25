// DevOrbit · Admin · tab Thống kê (Q15)
import { $, $$, api, esc, emptyHtml, req, flash, view, writeHash, render } from './core.js';

// ==================== THỐNG KÊ (Q15) ====================
// Biểu đồ xu hướng SVG thuần (0 thư viện): đường + vùng toàn chiều ngang cho lượt xem và lượt nhấp demo/tải theo ngày.
function niceMax(raw) {
  if (raw <= 4) return 4;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const unit = raw / pow;
  const ceil = unit <= 1.2 ? 1.2 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 4 ? 4 : unit <= 5 ? 5 : unit <= 8 ? 8 : 10;
  return Math.ceil((ceil * pow) / 4) * 4;
}
function svgTrend(days) {
  if (!days.length) return '';
  const W = 920, H = 210, PL = 42, PR = 20, PT = 14, PB = 30;
  const cw = W - PL - PR, ch = H - PT - PB;
  const vals = days.map(d => ({ date: d.date, v: d.page_view || 0, c: (d.demo_click || 0) + (d.download_click || 0) }));
  const rawMax = Math.max(1, ...vals.map(x => Math.max(x.v, x.c)));
  const max = niceMax(rawMax);
  const yOf = n => (PT + ch - (n / max) * ch).toFixed(1);
  const grid = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const y = (PT + ch * (1 - f)).toFixed(1);
    return `<line class="svg-grid" x1="${PL}" y1="${y}" x2="${W - PR}" y2="${y}"/><text class="svg-axis" x="${PL - 8}" y="${(+y + 3.5).toFixed(1)}" text-anchor="end">${Math.round(max * f)}</text>`;
  }).join('');
  if (vals.length === 1) {
    const d = vals[0], bw = 56, cx = PL + cw / 2;
    const hv = ((d.v / max) * ch).toFixed(1), hc = ((d.c / max) * ch).toFixed(1);
    return `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ xu hướng ${esc(d.date)}: ${d.v} lượt xem, ${d.c} nhấp">
      ${grid}
      <rect class="svg-bar-v" x="${cx - bw - 10}" y="${yOf(d.v)}" width="${bw}" height="${hv}" rx="4"><title>${esc(d.date)} · Lượt xem: ${d.v}</title></rect>
      <rect class="svg-bar-c" x="${cx + 10}" y="${yOf(d.c)}" width="${bw}" height="${hc}" rx="4"><title>${esc(d.date)} · Nhấp demo + tải: ${d.c}</title></rect>
      <text class="svg-axis" x="${cx}" y="${H - 8}" text-anchor="middle">${esc(d.date)}</text>
    </svg>`;
  }
  const xOf = i => (PL + (i / (vals.length - 1)) * cw).toFixed(1);
  const pV = vals.map((d, i) => `${xOf(i)},${yOf(d.v)}`).join(' ');
  const pC = vals.map((d, i) => `${xOf(i)},${yOf(d.c)}`).join(' ');
  const base = (PT + ch).toFixed(1);
  const aV = `${PL},${base} ${pV} ${xOf(vals.length - 1)},${base}`;
  const aC = `${PL},${base} ${pC} ${xOf(vals.length - 1)},${base}`;
  const ticks = vals.length <= 7 ? vals.map((_, i) => i) : [...new Set([0, 1, 2, 3, 4, 5].map(k => Math.round((k * (vals.length - 1)) / 5)))];
  const xLabels = ticks.map(i => `<text class="svg-axis" x="${xOf(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === vals.length - 1 ? 'end' : 'middle'}">${esc(vals[i].date.slice(5))}</text>`).join('');
  const dots = vals.map((d, i) =>
    `<circle class="svg-dot-v" cx="${xOf(i)}" cy="${yOf(d.v)}" r="3.6"><title>${esc(d.date)} · Lượt xem: ${d.v}</title></circle>`
    + `<circle class="svg-dot-c" cx="${xOf(i)}" cy="${yOf(d.c)}" r="3.6"><title>${esc(d.date)} · Nhấp demo + tải: ${d.c}</title></circle>`).join('');
  return `<svg class="svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ đường xu hướng lượt xem và nhấp theo ngày">
    ${grid}<polygon class="svg-area-v" points="${aV}"/><polygon class="svg-area-c" points="${aC}"/>
    <polyline class="svg-line-v" points="${pV}"/><polyline class="svg-line-c" points="${pC}"/>${dots}${xLabels}
  </svg>`;
}
export async function renderInsights(el) {
  if (view.insFrom && view.insTo && view.insFrom > view.insTo) { view.insFrom = ''; view.insTo = ''; writeHash(true); }
  const p = new URLSearchParams();
  for (const [k, v] of [['from', view.insFrom], ['to', view.insTo], ['slug', view.slug], ['campaign', view.camp]]) if (v) p.set(k, v);
  let q, drafts;
  try {
    [q, drafts] = await Promise.all([req('GET', '/insights?' + p), api.drafts ? Promise.resolve(api.drafts) : req('GET', '/drafts').catch(() => [])]);
  } catch (e) {
    if (e.status === 422 && (view.insFrom || view.insTo)) {
      view.insFrom = ''; view.insTo = ''; writeHash(true);
      flash('Khoảng ngày không hợp lệ — đã đặt về mặc định', false);
      return renderInsights(el);
    }
    throw e;
  }
  const slugs = [...new Set(drafts.map(d => d.slug))];
  const t = q.totals, cols = ['page_view', 'demo_click', 'download_click', 'video_start', 'source_click', 'share'];
  const table = (title, key, rows) => rows.length ? `<section class="card"><h2>${title}</h2><div class="table-wrap"><table><thead><tr><th scope="col">${key}</th>${cols.map(c => `<th scope="col">${c}</th>`).join('')}<th scope="col">CTR</th></tr></thead>
    <tbody>${rows.map(([k, v]) => `<tr><td>${esc(k || '(không)')}</td>${cols.map(c => `<td>${v[c] || 0}</td>`).join('')}<td>${esc(v.ctr)}</td></tr>`).join('')}</tbody></table></div></section>` : '';
  const days = q.byDay || [];
  const max = Math.max(1, ...days.map(d => Math.max(d.page_view || 0, (d.demo_click || 0) + (d.download_click || 0))));
  el.innerHTML = `
    <div class="page-head"><h1>Thống kê</h1><span class="badge ${q.enabled ? 'ok' : 'warn'}">${q.enabled ? 'Đo lường đang bật' : 'Đo lường đang tắt (ANALYTICS_ENABLED)'}</span></div>
    <form class="toolbar" id="iForm">
      <div class="field"><label for="iFrom">Từ ngày</label><input id="iFrom" type="date" value="${esc(q.range.from)}"></div>
      <div class="field"><label for="iTo">Đến ngày</label><input id="iTo" type="date" value="${esc(q.range.to)}"></div>
      <div class="field"><label for="iSlug">Sản phẩm</label><select id="iSlug"><option value="">Tất cả</option>${slugs.map(s => `<option${s === view.slug ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      <div class="field"><label for="iCamp">Chiến dịch</label><input id="iCamp" value="${esc(view.camp)}" placeholder="(tất cả)"></div>
      <button type="submit" id="iLoad" class="primary">Xem</button></form>
    <p class="note">${esc(q.range.from)} → ${esc(q.range.to)} (${esc(q.range.timeZone)}) · ${esc(q.definitions?.ctr || '')}</p>
    <div class="kpis"><div class="kpi"><b>${t.page_view || 0}</b><span>Lượt xem</span></div><div class="kpi"><b>${t.clicks}</b><span>Nhấp demo + tải</span></div><div class="kpi"><b>${esc(t.ctr)}</b><span>CTR</span></div></div>
    ${t.page_view || t.clicks ? `<section class="card"><h2>Xu hướng theo ngày</h2>
      <p class="legend"><span><i></i>Lượt xem</span><span><i class="alt"></i>Nhấp demo + tải</span></p>
      <div class="chart-wrap">${svgTrend(days)}</div>
      <div class="bars" role="img" aria-label="Biểu đồ thanh lượt xem và lượt nhấp theo ngày; số liệu chi tiết ở bảng bên dưới">${days.map(d => { const c = (d.demo_click || 0) + (d.download_click || 0); return `
        <div class="bar-row"><span>${esc(d.date)}</span><div><div class="bar-track"><span class="bar-fill" data-w="${Math.round((d.page_view || 0) / max * 100)}"></span></div>
          <div class="bar-track"><span class="bar-fill alt" data-w="${Math.round(c / max * 100)}"></span></div></div><span class="v">${d.page_view || 0} / ${c}</span></div>`; }).join('')}</div></section>
      ${table('Theo sản phẩm', 'Slug', Object.entries(q.bySlug))}${table('Theo chiến dịch', 'Chiến dịch', Object.entries(q.byCampaign))}${table('Bảng theo ngày', 'Ngày', days.map(d => [d.date, d]))}`
      : emptyHtml('Chưa có sự kiện trong khoảng này', 'Không lưu IP, định danh hay referrer; bỏ qua bot, prefetch và bản chưa công khai.')}
    <ul class="note">${(q.definitions?.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  $$('.bar-fill[data-w]', el).forEach(b => { b.style.width = b.dataset.w + '%'; }); // CSSOM — không vi phạm CSP style-src
  $('#iForm').addEventListener('submit', e => {
    e.preventDefault();
    const from = $('#iFrom').value, to = $('#iTo').value;
    if (from && to && from > to) return flash('Từ ngày phải nhỏ hơn hoặc bằng Đến ngày', false);
    view.insFrom = from; view.insTo = to; view.slug = $('#iSlug').value; view.camp = $('#iCamp').value.trim();
    writeHash(); render();
  });
}
