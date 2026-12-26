// DevOrbit · scripts/release-watch.mjs · Pha 1.2: tự động quét GitHub Releases mới trên các repo công khai
// và đối chiếu với bản đang công bố trên GitHub Pages (hoặc .local/devorbit.db) để báo sẵn cho Newsfeed.
// Chỉ đọc: không sửa DB, không commit, không deploy.
// Chạy:
//   node scripts/release-watch.mjs --base https://<owner>.github.io/DevOrbit/ [--out dist/release-watch]
//   node scripts/release-watch.mjs --db .local/devorbit.db [--out dist/release-watch]
import { existsSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { extractLocs } from './link-check.mjs';
import { repoOf, normVersion, releaseEntry, releaseTimestamp, releaseHighlights, downloadVersionLag } from '../apps/ops/changelog.js';

const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(Math.max(1, n), items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

// Trích xuất thông tin bản đang sống từ HTML trang chi tiết (/p/<slug>/).
export function extractProductMeta(html, slug) {
  const s = String(html || '');
  const name = decode(/<h1\b[^>]*>([^<]+)<\/h1>/i.exec(s)?.[1] || slug).trim();
  let source = '';
  for (const m of s.matchAll(/<a\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\bdata-ev="source_click"/i.test(tag)) continue;
    const href = /\bhref="([^"]+)"/i.exec(tag)?.[1];
    if (href) { source = decode(href); break; }
  }
  const versions = [];
  let latestDate = '';
  for (const m of s.matchAll(/<li\s+id="release-\d+"[^>]*>([\s\S]*?)<\/li>/gi)) {
    const li = m[1];
    const ver = normVersion(decode(/<strong>([^<]+)<\/strong>/i.exec(li)?.[1] || ''));
    const dt = /<time\s+datetime="(\d{4}-\d{2}-\d{2})"/i.exec(li)?.[1] || '';
    if (ver) versions.push(ver);
    if (dt && (!latestDate || dt > latestDate)) latestDate = dt;
  }
  const downloadVersions = [];
  const taiBlock = /<section\s+id="tai"[\s\S]*?<\/section>/i.exec(s)?.[0] || '';
  for (const m of taiBlock.matchAll(/<td\s+data-label="(?:Phiên bản|Version)">([^<]+)<\/td>/gi)) {
    const v = normVersion(decode(m[1]));
    if (v && v !== '—') downloadVersions.push(v);
  }
  return {
    slug,
    name,
    repo: repoOf(source),
    liveVersions: [...new Set(versions)],
    latestDate,
    downloads: [...new Set(downloadVersions)].map(version => ({ version }))
  };
}

// Đọc danh sách sản phẩm đã duyệt trực tiếp từ SQLite cục bộ (chỉ đọc).
export function loadProductsFromDb(dbFile) {
  if (!dbFile || !existsSync(dbFile)) throw new Error('Không thấy DB: ' + dbFile);
  const db = new DatabaseSync(dbFile, { readOnly: true });
  try {
    const rows = db.prepare(`
      SELECT d.slug, r.content
      FROM product_draft d
      JOIN public_revision r ON r.draft_id = d.id
      WHERE r.state = 'published'
      ORDER BY d.slug, r.published_at ASC, r.id ASC
    `).all();
    const latest = new Map();
    for (const row of rows) latest.set(row.slug, JSON.parse(row.content));
    return [...latest.entries()].map(([slug, p]) => {
      const cl = Array.isArray(p.changelog) ? p.changelog : [];
      const liveVersions = [...new Set(cl.map(c => normVersion(c?.version)).filter(Boolean))];
      const latestDate = cl.map(c => c?.date).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort().at(-1) || '';
      return {
        slug,
        name: p.name || slug,
        repo: repoOf(p.source),
        liveVersions,
        latestDate,
        downloads: Array.isArray(p.downloads) ? p.downloads : []
      };
    });
  } finally { db.close(); }
}

// Tải danh sách sản phẩm từ sitemap trang live công khai (bỏ bản trùng /en/).
export async function loadProductsFromSite({ base, fetchFn = globalThis.fetch, concurrency = 4, timeoutMs = 15000 }) {
  if (!/^https?:\/\//.test(String(base || ''))) throw new Error('Cần --base https://… hoặc --db <file>');
  const root = base.replace(/\/?$/, '/');
  const smRes = await fetchFn(root + 'sitemap.xml', {
    headers: { 'user-agent': 'DevOrbit-release-watch/1 (+read-only)' },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!smRes.ok) throw new Error(`Không đọc được sitemap.xml (HTTP ${smRes.status})`);
  const locs = [...new Set(extractLocs(await smRes.text()))];
  const basePath = new URL(root).pathname;
  const targets = [];
  for (const loc of locs) {
    try {
      const u = new URL(loc);
      if (!u.pathname.startsWith(basePath)) continue;
      const rel = u.pathname.slice(basePath.length);
      const m = /^p\/([a-z0-9-]+)\/$/.exec(rel);
      if (m) targets.push({ slug: m[1], url: loc });
    } catch { /* bỏ qua URL lỗi */ }
  }
  const items = await pool(targets, concurrency, async ({ slug, url }) => {
    const r = await fetchFn(url, {
      headers: { 'user-agent': 'DevOrbit-release-watch/1 (+read-only)' },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!r.ok) return null;
    return extractProductMeta(await r.text(), slug);
  });
  return items.filter(Boolean).sort((a, b) => a.slug.localeCompare(b.slug));
}

async function fetchRepoReleases(repo, { token = '', fetchFn = globalThis.fetch, timeoutMs = 15000 }) {
  try {
    const r = await fetchFn(`https://api.github.com/repos/${repo}/releases?per_page=10`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'DevOrbit-release-watch/1 (+read-only)',
        ...(token ? { authorization: 'Bearer ' + token } : {})
      }
    });
    if (r.status === 404) return { ok: true, releases: [] };
    if (r.status === 403 || r.status === 429) return { ok: false, rateLimited: true, status: r.status, releases: [] };
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}`, releases: [] };
    const data = await r.json();
    return { ok: true, releases: Array.isArray(data) ? data : [] };
  } catch (e) {
    return { ok: false, error: e.name === 'TimeoutError' ? 'timeout' : String(e.message || e), releases: [] };
  }
}

// So sánh từng sản phẩm với release mới nhất từ GitHub.
export function compareProductRelease(prod, rawReleases = []) {
  const entries = rawReleases.map(r => ({ raw: r, entry: releaseEntry(r), ts: releaseTimestamp(r) })).filter(x => x.entry)
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.ts - a.ts);
  const latest = entries[0] || null;
  if (!latest) return { slug: prod.slug, name: prod.name, repo: prod.repo, status: 'no-release', liveVersion: prod.liveVersions[0] || null, liveDate: prod.latestDate || null, latestRelease: null, downloadLag: null, highlights: [] };
  const have = new Set(prod.liveVersions.map(v => v.toLowerCase()));
  const isNew = !have.has(latest.entry.version.toLowerCase()) && (!prod.latestDate || latest.entry.date >= prod.latestDate);
  const downloadLag = downloadVersionLag(prod.downloads, latest.entry.version);
  const status = isNew ? 'new-release' : downloadLag ? 'download-lag' : 'up-to-date';
  return {
    slug: prod.slug,
    name: prod.name,
    repo: prod.repo,
    status,
    liveVersion: prod.liveVersions[0] || null,
    liveDate: prod.latestDate || null,
    latestRelease: latest.entry,
    downloadLag,
    highlights: isNew ? releaseHighlights(latest.raw) : []
  };
}

export async function releaseWatch({ base, dbFile, token = '', fetchFn = globalThis.fetch, concurrency = 4, timeoutMs = 15000 } = {}) {
  const products = dbFile ? loadProductsFromDb(dbFile) : await loadProductsFromSite({ base, fetchFn, concurrency, timeoutMs });
  const withRepo = products.filter(p => p.repo);
  const skippedPrivate = products.filter(p => !p.repo).map(p => p.slug);
  const uniqueRepos = [...new Set(withRepo.map(p => p.repo))];
  const repoCache = new Map();
  await pool(uniqueRepos, concurrency, async repo => {
    repoCache.set(repo, await fetchRepoReleases(repo, { token, fetchFn, timeoutMs }));
  });
  const items = [];
  const rateLimited = [];
  const errors = [];
  for (const prod of withRepo) {
    const res = repoCache.get(prod.repo);
    if (!res?.ok) {
      if (res?.rateLimited) rateLimited.push(prod.repo);
      else errors.push({ slug: prod.slug, repo: prod.repo, error: res?.error || 'unknown' });
      continue;
    }
    items.push(compareProductRelease(prod, res.releases));
  }
  const newReleases = items.filter(x => x.status === 'new-release');
  const downloadLags = items.filter(x => x.downloadLag);
  return {
    at: new Date().toISOString(),
    source: dbFile ? `db:${dbFile}` : base,
    totalProducts: products.length,
    checkedRepos: uniqueRepos.length,
    skippedPrivate,
    newReleases,
    downloadLags,
    rateLimited: [...new Set(rateLimited)],
    errors,
    items
  };
}

export function formatMarkdownReport(report) {
  const lines = [
    `# DevOrbit Release Watch (${report.at.slice(0, 10)})`,
    '',
    `- **Nguồn kiểm tra:** \`${report.source}\``,
    `- **Tổng sản phẩm:** ${report.totalProducts} (${report.checkedRepos} repo public đã kiểm · ${report.skippedPrivate.length} repo không công khai bỏ qua)`,
    `- **Release mới chưa lên Newsfeed:** ${report.newReleases.length}`,
    `- **Bản tải cũ hơn tag mới nhất:** ${report.downloadLags.length}`,
    ''
  ];
  if (report.newReleases.length) {
    lines.push('## Release mới sẵn sàng đưa lên Newsfeed', '', '| Sản phẩm | Bản đang live | Release GitHub mới | Ngày (VN) | Gợi ý tóm tắt |', '| :--- | :--- | :--- | :--- | :--- |');
    for (const r of report.newReleases) {
      const note = (r.highlights.length ? r.highlights.join('; ') : r.latestRelease.notes).replace(/\|/g, '\\|');
      lines.push(`| \`${r.slug}\` | ${r.liveVersion || '—'} | **v${r.latestRelease.version}** | ${r.latestRelease.date} | ${note} |`);
    }
    lines.push('', '> Chạy cục bộ `npm run ops -- changelog --apply` rồi duyệt lại trong Admin Studio để đưa lên Newsfeed.', '');
  }
  if (report.downloadLags.length) {
    lines.push('## Bản tải đang cũ hơn Release mới nhất', '', '| Sản phẩm | Bản tải hiện tại | Tag mới nhất | Repo |', '| :--- | :--- | :--- | :--- |');
    for (const r of report.downloadLags) {
      lines.push(`| \`${r.slug}\` | ${r.downloadLag.downloadVersions.join(', ')} | **v${r.downloadLag.latestRelease}** | \`${r.repo}\` |`);
    }
    lines.push('');
  }
  if (!report.newReleases.length && !report.downloadLags.length) {
    lines.push('Mọi sản phẩm công khai đã khớp với bản Release mới nhất trên GitHub.', '');
  }
  if (report.rateLimited.length) lines.push(`> Cảnh báo giới hạn tần suất GitHub API (${report.rateLimited.length} repo): ${report.rateLimited.join(', ')}`, '');
  if (report.errors.length) lines.push(`> Lỗi mạng/HTTP (${report.errors.length}): ${report.errors.map(e => `${e.repo} (${e.error})`).join(', ')}`, '');
  return lines.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const base = val('--base') || process.env.RELEASE_WATCH_BASE || process.env.PUBLIC_BASE_URL;
  const dbFile = val('--db');
  const outDir = val('--out') || join('dist', 'release-watch');
  const failOnUpdates = args.includes('--fail-on-updates');
  const token = process.env.GITHUB_TOKEN || '';
  try {
    if (!base && !dbFile) throw new Error('Cần --base https://… hoặc --db <tệp.db>');
    const report = await releaseWatch({ base, dbFile, token });
    const md = formatMarkdownReport(report);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 1) + '\n');
    writeFileSync(join(outDir, 'report.md'), md, 'utf8');
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', 'utf8');
    console.log(`RELEASE WATCH · ${report.checkedRepos} repo · release mới ${report.newReleases.length} · lệch bản tải ${report.downloadLags.length} · lỗi ${report.errors.length} · báo cáo ${join(outDir, 'report.md')}`);
    if (failOnUpdates && (report.newReleases.length || report.downloadLags.length)) process.exitCode = 1;
  } catch (e) {
    console.error('Từ chối: ' + e.message);
    process.exitCode = 2;
  }
}
