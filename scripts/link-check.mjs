// DevOrbit · scripts/link-check.mjs · Pha 6: kiểm HTTP trang công khai ĐANG CHẠY (GitHub Pages) — chỉ đọc.
// Kiểm: trang gốc, sitemap.xml, mọi <loc> trong sitemap, và link ngoài công khai trên các trang đó
// (demo / tải / mã nguồn / video: các thẻ có data-ev=demo_click|download_click|source_click|video_start và data-video).
// Chạy: node scripts/link-check.mjs [--base https://<owner>.github.io/DevOrbit/] [--out dist/link-check]
// Hỏng (exit 1): mạng lỗi/timeout, 404/410, 5xx, sitemap rỗng. 401/403/429 = "bị chặn bot" → cảnh báo, không fail
// (nhiều host chặn máy CI; kiểm tay khi thấy). Không gửi cookie/token; User-Agent chung.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXT_EV = /^(demo_click|download_click|source_click|video_start)$/;
const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

export function extractLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => decode(m[1]));
}

// Link ngoài công khai trên một trang HTML (href của thẻ <a data-ev=…> + data-video).
export function extractExternal(html, pageUrl, root = pageUrl) {
  const out = [];
  for (const m of String(html).matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    const ev = /\bdata-ev="([^"]+)"/.exec(tag)?.[1];
    const href = /\bhref="([^"]+)"/.exec(tag)?.[1];
    const video = /\bdata-video="([^"]+)"/.exec(tag)?.[1];
    if (ev && EXT_EV.test(ev) && href) out.push({ url: decode(href), kind: ev.replace(/_(click|start)$/, '') });
    if (video) out.push({ url: decode(video), kind: 'video' });
  }
  // Hai dự án Pages cùng hostname vẫn là hai site khác nhau.
  const site = new URL(root);
  return out.filter(l => { try { const u = new URL(l.url, pageUrl); l.url = u.href; return /^https?:$/.test(u.protocol) && (u.origin !== site.origin || !u.pathname.startsWith(site.pathname)); } catch { return false; } });
}

export function classify(status, error) {
  if (error) return 'broken';
  if (status >= 200 && status < 400) return 'ok';
  if (status === 401 || status === 403 || status === 429) return 'blocked';
  return 'broken';
}

async function probe(fetchFn, url, { timeoutMs, wantBody = false }) {
  const opts = m => ({ method: m, redirect: 'follow', headers: { 'user-agent': 'DevOrbit-link-check/1 (+read-only)' }, signal: AbortSignal.timeout(timeoutMs) });
  try {
    let r = wantBody ? await fetchFn(url, opts('GET')) : await fetchFn(url, opts('HEAD'));
    // Nhiều host không hỗ trợ HEAD (405/403/501) → thử GET.
    if (!wantBody && [403, 405, 501].includes(r.status)) r = await fetchFn(url, opts('GET'));
    const body = wantBody && r.ok ? await r.text() : null;
    if (!wantBody) { try { await r.body?.cancel(); } catch { /* đã đọc/không có body */ } }
    return { status: r.status, body };
  } catch (e) { return { status: 0, error: e.name === 'TimeoutError' ? 'timeout' : String(e.message || e) }; }
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

export async function linkCheck({ base, fetchFn = globalThis.fetch, concurrency = 4, timeoutMs = 15000, maxPages = 500 }) {
  if (!/^https?:\/\//.test(String(base || ''))) throw new Error('Cần --base https://… (URL trang công khai)');
  const root = base.replace(/\/?$/, '/');
  const results = [];
  const add = (url, kind, r, from) => { const state = classify(r.status, r.error); results.push({ url, kind, status: r.status, state, ...(r.error ? { error: r.error } : {}), ...(from ? { from } : {}) }); return state; };
  const home = await probe(fetchFn, root, { timeoutMs, wantBody: true });
  add(root, 'page', home);
  const sm = await probe(fetchFn, root + 'sitemap.xml', { timeoutMs, wantBody: true });
  add(root + 'sitemap.xml', 'sitemap', sm);
  const locs = sm.body ? [...new Set(extractLocs(sm.body))].slice(0, maxPages) : [];
  if (sm.body && !locs.length) results.push({ url: root + 'sitemap.xml', kind: 'sitemap', status: sm.status, state: 'broken', error: 'sitemap không có <loc> nào' });
  const pages = await pool(locs.filter(u => u !== root), concurrency, async u => ({ u, r: await probe(fetchFn, u, { timeoutMs, wantBody: true }) }));
  const ext = new Map();
  const collect = (html, from) => { for (const l of extractExternal(html || '', from, root)) if (!ext.has(l.url)) ext.set(l.url, { ...l, from }); };
  collect(home.body, root);
  for (const { u, r } of pages) { add(u, 'page', r); collect(r.body, u); }
  const extList = [...ext.values()];
  const extRes = await pool(extList, concurrency, l => probe(fetchFn, l.url, { timeoutMs }));
  extList.forEach((l, k) => add(l.url, l.kind, extRes[k], l.from));
  const broken = results.filter(r => r.state === 'broken'), blocked = results.filter(r => r.state === 'blocked');
  return { ok: !broken.length, base: root, at: new Date().toISOString(), pages: locs.length, external: extList.length, checked: results.length, broken, blocked, results };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2), val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const base = val('--base') || process.env.LINK_CHECK_BASE || process.env.PUBLIC_BASE_URL;
  const outDir = val('--out') || join('dist', 'link-check');
  try {
    const r = await linkCheck({ base });
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'report.json'), JSON.stringify(r, null, 1) + '\n');
    for (const b of r.broken) console.error(`✖ ${b.kind} ${b.url} → ${b.status || b.error}${b.from ? ' (trên ' + b.from + ')' : ''}`);
    for (const b of r.blocked) console.error(`! ${b.kind} ${b.url} → ${b.status} (host chặn máy kiểm — kiểm tay)`);
    console.log(`${r.ok ? 'LINK ĐẠT' : 'CÓ LINK HỎNG'} · ${r.base} · ${r.pages} trang trong sitemap · ${r.external} link ngoài · hỏng ${r.broken.length} · bị chặn ${r.blocked.length} · báo cáo ${join(outDir, 'report.json')}`);
    process.exitCode = r.ok ? 0 : 1;
  } catch (e) { console.error('Từ chối: ' + e.message); process.exitCode = 2; }
}
