// DevOrbit · Admin · tab Thống kê (Q15)
import { $, $$, api, esc, emptyHtml, req, view, writeHash, render } from './core.js';

// ==================== THỐNG KÊ (Q15) ====================
export async function renderInsights(el) {
  const p = new URLSearchParams();
  for (const [k, v] of [['from', view.from], ['to', view.to], ['slug', view.slug], ['campaign', view.camp]]) if (v) p.set(k, v);
  const [q, drafts] = await Promise.all([req('GET', '/insights?' + p), api.drafts ? Promise.resolve(api.drafts) : req('GET', '/drafts').catch(() => [])]);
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
    ${t.page_view || t.clicks ? `<section class="card"><h2>Theo ngày</h2>
      <p class="legend"><span><i></i>Lượt xem</span><span><i class="alt"></i>Nhấp demo + tải</span></p>
      <div class="bars" role="img" aria-label="Biểu đồ lượt xem và lượt nhấp theo ngày; số liệu chi tiết ở bảng bên dưới">${days.map(d => { const c = (d.demo_click || 0) + (d.download_click || 0); return `
        <div class="bar-row"><span>${esc(d.date)}</span><div><div class="bar-track"><span class="bar-fill" data-w="${Math.round((d.page_view || 0) / max * 100)}"></span></div>
          <div class="bar-track"><span class="bar-fill alt" data-w="${Math.round(c / max * 100)}"></span></div></div><span class="v">${d.page_view || 0} / ${c}</span></div>`; }).join('')}</div></section>
      ${table('Theo sản phẩm', 'Slug', Object.entries(q.bySlug))}${table('Theo chiến dịch', 'Chiến dịch', Object.entries(q.byCampaign))}${table('Bảng theo ngày', 'Ngày', days.map(d => [d.date, d]))}`
      : emptyHtml('Chưa có sự kiện trong khoảng này', 'Không lưu IP, định danh hay referrer; bỏ qua bot, prefetch và bản chưa công khai.')}
    <ul class="note">${(q.definitions?.notes || []).map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
  $$('.bar-fill[data-w]', el).forEach(b => { b.style.width = b.dataset.w + '%'; }); // CSSOM — không vi phạm CSP style-src
  $('#iForm').addEventListener('submit', e => {
    e.preventDefault();
    view.from = $('#iFrom').value; view.to = $('#iTo').value; view.slug = $('#iSlug').value; view.camp = $('#iCamp').value.trim();
    writeHash(); render();
  });
}
