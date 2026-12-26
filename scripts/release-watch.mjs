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
import {
  repoOf, releaseRepoOf, normVersion, releaseEntry, releaseTimestamp,
  releaseHighlights, compareDownloads, downloadVersionLag
} from '../apps/ops/changelog.js';

const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const readAttr = (attrs, name) => {
  const m = new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(attrs);
  return m ? decode(m[1]) : '';
};
const formatDownloadItem = d => {
  const target = [d.os, d.arch].filter(Boolean).join('/');
  const ch = d.channel && d.channel !== 'stable' ? ` [${d.channel}]` : '';
  return `${target ? target + ' ' : ''}v${d.version}${ch}`;
};

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(Math.max(1, n), items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

// Trích xuất thông tin bản đang sống từ HTML trang chi tiết (/p/<slug>/ hoặc /en/p/<slug>/).
// Ưu tiên đọc metadata trên <tr data-ver="..."> do public-site.js sinh ra để không bị hỏng bởi thẻ <span> lồng bên trong <td>.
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
  const downloads = [];
  const taiBlock = /<section\b[^>]*\bid="tai"[\s\S]*?<\/section>/i.exec(s)?.[0] || '';
  for (const m of taiBlock.matchAll(/<tr\b([^>]*)>/gi)) {
    const attrs = m[1];
    const version = normVersion(readAttr(attrs, 'data-ver'));
    if (!version || version === '—') continue;
    const url = readAttr(attrs, 'data-url').trim();
    const os = readAttr(attrs, 'data-os').trim();
    const arch = readAttr(attrs, 'data-arch').trim();
    const channel = (readAttr(attrs, 'data-ch') || 'stable').trim().toLowerCase();
    const label = readAttr(attrs, 'data-lbl').trim();
    downloads.push({
      version,
      ...(os ? { os } : {}),
      ...(arch ? { arch } : {}),
      channel,
      ...(url ? { url } : {}),
      ...(label ? { label } : {}),
      ...(releaseRepoOf(url) ? { releaseRepo: releaseRepoOf(url) } : {})
    });
  }
  // Dự phòng cho bảng HTML giản lược chưa có thuộc tính data-ver trên <tr>.
  if (!downloads.length && taiBlock) {
    for (const m of taiBlock.matchAll(/<td\b[^>]*\bdata-label="(?:Phiên bản|Version)"[^>]*>([\s\S]*?)<\/td>/gi)) {
      const cleaned = m[1].replace(/<span\b[^>]*\bclass="[^"]*\bbadge\b[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
        .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const version = normVersion(decode(cleaned));
      if (version && version !== '—') downloads.push({ version });
    }
  }
  return {
    slug,
    name,
    repo: repoOf(source),
    liveVersions: [...new Set(versions)],
    latestDate,
    downloads,
    distributionRepos: [...new Set(downloads.map(d => d.releaseRepo).filter(Boolean))]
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
      const downloads = (Array.isArray(p.downloads) ? p.downloads : [])
        .map(d => {
          const version = normVersion(d?.version);
          if (!version || version === '—') return null;
          const url = String(d?.url || '').trim();
          const releaseRepo = releaseRepoOf(url);
          return {
            version,
            ...(d?.os ? { os: String(d.os) } : {}),
            ...(d?.arch ? { arch: String(d.arch) } : {}),
            channel: String(d?.channel || 'stable').toLowerCase(),
            ...(url ? { url } : {}),
            ...(d?.label ? { label: String(d.label) } : {}),
            ...(releaseRepo ? { releaseRepo } : {})
          };
        })
        .filter(Boolean);
      return {
        slug,
        name: p.name || slug,
        repo: repoOf(p.source),
        liveVersions,
        latestDate,
        downloads,
        distributionRepos: [...new Set(downloads.map(d => d.releaseRepo).filter(Boolean))]
      };
    });
  } finally { db.close(); }
}

// Tải danh sách sản phẩm từ sitemap trang live công khai (bỏ bản trùng /en/), giữ mẫu số gốc và ghi nhận mọi trang lỗi.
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
  const seenSlugs = new Set();
  for (const loc of locs) {
    try {
      const u = new URL(loc);
      if (!u.pathname.startsWith(basePath)) continue;
      const rel = u.pathname.slice(basePath.length);
      const m = /^p\/([a-z0-9-]+)\/$/.exec(rel);
      if (m && !seenSlugs.has(m[1])) {
        seenSlugs.add(m[1]);
        targets.push({ slug: m[1], url: loc });
      }
    } catch { /* bỏ qua URL lỗi */ }
  }
  const pageErrors = [];
  const items = await pool(targets, concurrency, async ({ slug, url }) => {
    try {
      const r = await fetchFn(url, {
        headers: { 'user-agent': 'DevOrbit-release-watch/1 (+read-only)' },
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!r.ok) {
        pageErrors.push({ slug, url, status: r.status, error: `HTTP ${r.status}` });
        return null;
      }
      return extractProductMeta(await r.text(), slug);
    } catch (e) {
      pageErrors.push({ slug, url, status: null, error: e.name === 'TimeoutError' ? 'timeout' : String(e.message || e) });
      return null;
    }
  });
  return {
    products: items.filter(Boolean).sort((a, b) => a.slug.localeCompare(b.slug)),
    expectedProducts: targets.length,
    pageErrors: pageErrors.sort((a, b) => a.slug.localeCompare(b.slug))
  };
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
    const header = k => {
      if (!r.headers) return '';
      if (typeof r.headers.get === 'function') return String(r.headers.get(k) ?? '');
      const key = Object.keys(r.headers).find(h => h.toLowerCase() === k.toLowerCase());
      return key ? String(r.headers[key] ?? '') : '';
    };
    if (r.status === 404) {
      return { ok: false, kind: 'not-found', status: 404, error: 'HTTP 404 (repo không truy cập được)', releases: [] };
    }
    if (r.status === 429) {
      return { ok: false, kind: 'rate-limit', rateLimited: true, status: 429, error: 'HTTP 429 (giới hạn tần suất GitHub API)', releases: [] };
    }
    if (r.status === 403) {
      let msg = '';
      try { const j = await r.json(); msg = String(j?.message || '').trim(); } catch { /* body không phải JSON */ }
      const remaining = header('x-ratelimit-remaining').trim();
      const retryAfter = header('retry-after').trim();
      if (remaining === '0' || retryAfter || /rate limit|secondary rate|abuse/i.test(msg)) {
        return { ok: false, kind: 'rate-limit', rateLimited: true, status: 403, error: msg ? `HTTP 403 (giới hạn tần suất: ${msg})` : 'HTTP 403 (giới hạn tần suất)', releases: [] };
      }
      if ((remaining !== '' && Number(remaining) > 0) || /not accessible|forbidden|permission|must have|saml|sso|disabled/i.test(msg)) {
        return { ok: false, kind: 'access-denied', accessDenied: true, status: 403, error: msg ? `HTTP 403 (thiếu quyền: ${msg})` : 'HTTP 403 (thiếu quyền truy cập)', releases: [] };
      }
      return { ok: false, kind: 'forbidden-unknown', status: 403, error: msg ? `HTTP 403 (${msg} — chưa đủ bằng chứng phân biệt giới hạn tần suất hay thiếu quyền)` : 'HTTP 403 (chưa đủ bằng chứng phân biệt giới hạn tần suất hay thiếu quyền)', releases: [] };
    }
    if (!r.ok) return { ok: false, kind: 'http-error', status: r.status, error: `HTTP ${r.status}`, releases: [] };
    const data = await r.json();
    if (!Array.isArray(data)) return { ok: false, kind: 'invalid-response', status: r.status, error: 'Phản hồi GitHub API không phải danh sách', releases: [] };
    return { ok: true, releases: data };
  } catch (e) {
    return { ok: false, kind: 'network-error', status: null, error: e.name === 'TimeoutError' ? 'timeout' : String(e.message || e), releases: [] };
  }
}

// So sánh từng sản phẩm với release stable mới nhất từ GitHub (giữ nguyên lựa chọn kênh của chủ dự án).
export function compareProductRelease(prod, rawReleases = []) {
  const stableEntries = rawReleases.map(r => ({ raw: r, entry: releaseEntry(r), ts: releaseTimestamp(r) })).filter(x => x.entry)
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.ts - a.ts);
  const prereleasesCount = rawReleases.filter(r => r && !r.draft && r.prerelease).length;
  const latest = stableEntries[0] || null;
  if (!latest) {
    return {
      slug: prod.slug,
      name: prod.name,
      repo: prod.repo,
      status: prereleasesCount > 0 ? 'prerelease-only' : 'no-release',
      liveVersion: prod.liveVersions[0] || null,
      liveDate: prod.latestDate || null,
      latestRelease: null,
      prereleasesCount,
      downloadsChecked: false,
      downloadComparison: null,
      downloadLag: null,
      downloadAhead: [],
      downloadDifferent: [],
      highlights: []
    };
  }
  const have = new Set(prod.liveVersions.map(v => v.toLowerCase()));
  const isNew = !have.has(latest.entry.version.toLowerCase()) && (!prod.latestDate || latest.entry.date >= prod.latestDate);
  // Khi đối chiếu với release stable, nếu sản phẩm có tệp stable thì chỉ so kênh stable (không để tệp beta phụ gây lệch giả).
  const hasStableDl = Array.isArray(prod.downloads) && prod.downloads.some(d => String(d?.channel || 'stable').toLowerCase() === 'stable');
  const dlOpts = hasStableDl ? { channel: 'stable' } : {};
  const downloadComparison = compareDownloads(prod.downloads, latest.entry.version, dlOpts);
  const downloadLag = downloadVersionLag(prod.downloads, latest.entry.version, dlOpts);
  const downloadAhead = downloadComparison?.ahead || [];
  const downloadDifferent = downloadComparison?.different || [];
  const hasMismatch = downloadAhead.length > 0 || downloadDifferent.length > 0;
  const status = isNew ? 'new-release' : downloadLag ? 'download-lag' : hasMismatch ? 'download-mismatch' : 'up-to-date';
  return {
    slug: prod.slug,
    name: prod.name,
    repo: prod.repo,
    status,
    liveVersion: prod.liveVersions[0] || null,
    liveDate: prod.latestDate || null,
    latestRelease: latest.entry,
    prereleasesCount,
    downloadsChecked: !!downloadComparison,
    downloadComparison,
    downloadLag,
    downloadAhead,
    downloadDifferent,
    highlights: isNew ? releaseHighlights(latest.raw) : []
  };
}

export async function releaseWatch({ base, dbFile, token = '', fetchFn = globalThis.fetch, concurrency = 4, timeoutMs = 15000 } = {}) {
  const loaded = dbFile
    ? (() => { const products = loadProductsFromDb(dbFile); return { products, expectedProducts: products.length, pageErrors: [] }; })()
    : await loadProductsFromSite({ base, fetchFn, concurrency, timeoutMs });
  const { products, expectedProducts, pageErrors } = loaded;
  const withRepo = products.filter(p => p.repo);
  const skippedPrivate = products.filter(p => !p.repo).map(p => p.slug);
  const uniqueRepos = [...new Set(withRepo.map(p => p.repo))];
  const repoCache = new Map();
  await pool(uniqueRepos, concurrency, async repo => {
    repoCache.set(repo, await fetchRepoReleases(repo, { token, fetchFn, timeoutMs }));
  });
  const items = [];
  const rateLimited = [];
  const accessDenied = [];
  const errors = [];
  for (const prod of withRepo) {
    const res = repoCache.get(prod.repo);
    if (!res?.ok) {
      if (res?.rateLimited) rateLimited.push(prod.repo);
      else if (res?.accessDenied) accessDenied.push({ slug: prod.slug, repo: prod.repo, status: res.status, error: res.error });
      else errors.push({ slug: prod.slug, repo: prod.repo, status: res?.status ?? null, kind: res?.kind || 'error', error: res?.error || 'unknown' });
      continue;
    }
    items.push(compareProductRelease(prod, res.releases));
  }
  const okRepos = [...repoCache.values()].filter(r => r?.ok).length;
  const newReleases = items.filter(x => x.status === 'new-release');
  const downloadLags = items.filter(x => x.downloadLag);
  const downloadMismatches = items.filter(x => x.downloadAhead.length || x.downloadDifferent.length);
  const eligibleItems = items.filter(x => x.latestRelease);
  const prereleaseOnlyItems = items.filter(x => x.status === 'prerelease-only');
  const noReleaseItems = items.filter(x => x.status === 'no-release');
  const eligibleUniqueRepos = new Set(eligibleItems.map(x => x.repo)).size;
  const prereleaseUniqueRepos = new Set(prereleaseOnlyItems.map(x => x.repo)).size;
  const noReleaseUniqueRepos = new Set(noReleaseItems.map(x => x.repo)).size;
  const productsWithDownloads = products.filter(p => p.downloads?.length > 0).length;
  const verifiedDownloadProducts = items.filter(x => x.downloadsChecked).length;
  const emptySitemap = !dbFile && expectedProducts === 0;
  const incomplete = emptySitemap || pageErrors.length > 0 || rateLimited.length > 0 || accessDenied.length > 0 || errors.length > 0;
  const conclusion = (newReleases.length || downloadLags.length || downloadMismatches.length)
    ? 'updates-found'
    : incomplete
      ? 'incomplete'
      : eligibleItems.length === 0
        ? 'no-eligible-releases'
        : 'up-to-date';
  return {
    at: new Date().toISOString(),
    source: dbFile ? `db:${dbFile}` : base,
    expectedProducts,
    loadedProducts: products.length,
    totalProducts: expectedProducts,
    pageErrors,
    totalRepos: uniqueRepos.length,
    checkedRepos: okRepos,
    eligibleRepos: eligibleUniqueRepos,
    prereleaseOnlyRepos: prereleaseUniqueRepos,
    noReleaseRepos: noReleaseUniqueRepos,
    eligibleProducts: eligibleItems.length,
    prereleaseOnlyProducts: prereleaseOnlyItems.length,
    noReleaseProducts: noReleaseItems.length,
    productsWithDownloads,
    verifiedDownloadProducts,
    skippedPrivate,
    newReleases,
    downloadLags,
    downloadMismatches,
    rateLimited: [...new Set(rateLimited)],
    accessDenied,
    errors,
    incomplete,
    conclusion,
    items
  };
}

export function formatMarkdownReport(report) {
  const totalPages = report.expectedProducts ?? report.totalProducts ?? 0;
  const loadedPages = report.loadedProducts ?? totalPages;
  const totalRepos = report.totalRepos ?? report.checkedRepos ?? 0;
  const okRepos = report.checkedRepos ?? 0;
  const eligible = report.eligibleRepos ?? 0;
  const preOnly = report.prereleaseOnlyRepos ?? 0;
  const noRel = report.noReleaseRepos ?? 0;
  const withDl = report.productsWithDownloads ?? 0;
  const verifiedDl = report.verifiedDownloadProducts ?? 0;
  const pageErrors = report.pageErrors || [];
  const accessDenied = report.accessDenied || [];
  const mismatches = report.downloadMismatches || [];
  const lines = [
    `# DevOrbit Release Watch (${report.at.slice(0, 10)})`,
    '',
    `- **Nguồn kiểm tra:** \`${report.source}\``,
    `- **Trang sản phẩm đọc được:** ${loadedPages}/${totalPages} (${totalRepos} repo nguồn công khai · ${report.skippedPrivate.length} không có repo công khai · ${pageErrors.length} lỗi tải trang)`,
    `- **Repo đối chiếu được:** ${okRepos}/${totalRepos} (${eligible} có release stable đủ điều kiện · ${preOnly} chỉ có prerelease · ${noRel} chưa có release · ${report.rateLimited.length + accessDenied.length + report.errors.length} chưa xác định)`,
    `- **Sản phẩm có bảng tải đối chiếu với stable:** ${verifiedDl}/${withDl}`,
    `- **Release mới chưa lên Newsfeed:** ${report.newReleases.length}`,
    `- **Bản tải cũ hơn tag mới nhất:** ${report.downloadLags.length}`,
    ...(mismatches.length ? [`- **Bản tải khác phiên bản (mới hơn tag hoặc phi SemVer):** ${mismatches.length}`] : []),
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
    lines.push('## Bản tải đang cũ hơn Release mới nhất', '', '| Sản phẩm | Tệp tải cũ hơn | Tag mới nhất | Repo |', '| :--- | :--- | :--- | :--- |');
    for (const r of report.downloadLags) {
      const detail = r.downloadComparison?.lagged?.length
        ? r.downloadComparison.lagged.map(formatDownloadItem).join(', ')
        : r.downloadLag.downloadVersions.join(', ');
      lines.push(`| \`${r.slug}\` | ${detail} | **v${r.downloadLag.latestRelease}** | \`${r.repo}\` |`);
    }
    lines.push('');
  }
  if (mismatches.length) {
    lines.push('## Bản tải khác phiên bản với Release stable mới nhất', '', '| Sản phẩm | Tệp tải (mới hơn / khác định dạng) | Tag stable mới nhất | Repo |', '| :--- | :--- | :--- | :--- |');
    for (const r of mismatches) {
      const detail = [...(r.downloadAhead || []), ...(r.downloadDifferent || [])].map(formatDownloadItem).join(', ');
      lines.push(`| \`${r.slug}\` | ${detail} | **v${r.latestRelease.version}** | \`${r.repo}\` |`);
    }
    lines.push('');
  }
  if (report.incomplete) {
    lines.push(`**Chưa đủ dữ liệu để kết luận khớp.** Có ${pageErrors.length} lỗi tải trang, ${report.rateLimited.length} repo bị giới hạn tần suất, ${accessDenied.length} repo thiếu quyền và ${report.errors.length} lỗi truy cập/HTTP.`, '');
  } else if (eligible === 0 && !report.newReleases.length && !report.downloadLags.length && !mismatches.length) {
    lines.push(`**0/${totalRepos} repo có bản phát hành stable đủ điều kiện đối chiếu** (${preOnly} chỉ có prerelease, ${noRel} chưa có release). Không có căn cứ kết luận bảng tải đã khớp.`, '');
  } else if (!report.newReleases.length && !report.downloadLags.length && !mismatches.length) {
    lines.push(`Đã khớp ${eligible}/${totalRepos} repo có bản phát hành stable đủ điều kiện (${verifiedDl}/${withDl} sản phẩm có bảng tải được đối chiếu với stable).`, '');
  }
  if (pageErrors.length) {
    lines.push(`> Lỗi tải trang sản phẩm (${pageErrors.length}/${totalPages}): ${pageErrors.map(e => `\`${e.slug}\` (${e.error})`).join(', ')}`, '');
  }
  if (report.rateLimited.length) {
    lines.push(`> Cảnh báo giới hạn tần suất GitHub API (${report.rateLimited.length} repo): ${report.rateLimited.join(', ')}`, '');
  }
  if (accessDenied.length) {
    lines.push(`> Thiếu quyền truy cập GitHub API (${accessDenied.length} repo): ${accessDenied.map(e => `${e.repo} (${e.error})`).join(', ')}`, '');
  }
  if (report.errors.length) {
    lines.push(`> Lỗi truy cập / HTTP (${report.errors.length}): ${report.errors.map(e => `${e.repo} (${e.error})`).join(', ')}`, '');
  }
  return lines.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2);
  const val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const base = val('--base') || process.env.RELEASE_WATCH_BASE || process.env.PUBLIC_BASE_URL;
  const dbFile = val('--db');
  const outDir = val('--out') || join('dist', 'release-watch');
  const failOnUpdates = args.includes('--fail-on-updates');
  const failOnIncomplete = args.includes('--fail-on-incomplete');
  const token = process.env.GITHUB_TOKEN || '';
  try {
    if (!base && !dbFile) throw new Error('Cần --base https://… hoặc --db <tệp.db>');
    const report = await releaseWatch({ base, dbFile, token });
    const md = formatMarkdownReport(report);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 1) + '\n');
    writeFileSync(join(outDir, 'report.md'), md, 'utf8');
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', 'utf8');
    console.log(`RELEASE WATCH · trang ${report.loadedProducts}/${report.expectedProducts} · repo ${report.checkedRepos}/${report.totalRepos} (stable ${report.eligibleRepos}) · tải ${report.verifiedDownloadProducts}/${report.productsWithDownloads} · mới ${report.newReleases.length} · lệch cũ ${report.downloadLags.length} · khác bản ${report.downloadMismatches.length} · lỗi ${report.pageErrors.length + report.rateLimited.length + report.accessDenied.length + report.errors.length} · báo cáo ${join(outDir, 'report.md')}`);
    if (failOnUpdates && (report.newReleases.length || report.downloadLags.length || report.downloadMismatches.length)) process.exitCode = 1;
    else if (failOnIncomplete && report.incomplete) process.exitCode = 3;
  } catch (e) {
    console.error('Từ chối: ' + e.message);
    process.exitCode = 2;
  }
}
