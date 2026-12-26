// DevOrbit · apps/ops/changelog.js · nhật ký tự cập nhật từ GitHub Releases (chỉ vào BẢN NHÁP).
// - Đọc release công khai của repo ở trường `source` (github.com/<chủ>/<repo>); bản nháp release (draft) bị bỏ qua.
// - Release chưa có trong changelog (so theo số phiên bản) được thêm vào bản nháp; trang công khai chỉ đổi sau khi chủ duyệt.
// - Commit mới hơn mục changelog gần nhất chỉ được LIỆT KÊ làm gợi ý (lời commit là ngôn ngữ kỹ thuật, không tự đăng).
// - Nội dung release/commit là dữ liệu không tin cậy: chỉ lấy chữ thuần, bỏ markdown/ký tự điều khiển, cắt độ dài.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { OpsError } from './ops.js';
import { compareVersion } from '../../packages/domain/rules.js';
export { compareVersion };

const MAX_ENTRIES = 10;
const VN_OFFSET_MS = 7 * 3600 * 1000;
const AUTO_LINE = /^\s*(?:#+\s*)?(?:\*\*)?\s*(?:full changelog|what's changed|new contributors)\b|\bby @[\w-]+ in https?:\/\//i;
export const normVersion = v => String(v || '').trim().replace(/^v(?=\d)/i, '');

// Đổi mốc ISO UTC sang ngày lịch Việt Nam (UTC+7); chuỗi ngày thuần YYYY-MM-DD giữ nguyên.
export function vnIsoDate(ts) {
  const s = String(ts || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function repoOf(source) {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(String(source || ''));
  return m ? `${m[1]}/${m[2]}` : null;
}

export function releaseRepoOf(url) {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/releases\/download\//.exec(String(url || '').trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

// Chữ thuần một dòng: bỏ markdown (tiêu đề, gạch đầu dòng, **đậm**, `mã`, [chữ](link)), ký tự điều khiển, khoảng trắng thừa.
export function plainText(s, max = 400) {
  let t = String(s || '')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/\bhttps?:\/\/\S+/g, '')
    .replace(/[`*_~]+/g, '')
    .replace(/^\s*(#{1,6}\s+|[-+>]\s+|\d+\.\s+)/gm, '')
    .replace(/\s+/g, ' ').trim();
  if (t.length > max) t = t.slice(0, t.lastIndexOf(' ', max - 1) > max * 0.6 ? t.lastIndexOf(' ', max - 1) : max - 1).replace(/[,;:.\s]+$/, '') + '…';
  return t;
}

// Tách tối đa 3 gạch đầu dòng thuần văn bản để chủ đưa nhanh lên Newsfeed.
export function releaseHighlights(rel, max = 3) {
  if (!rel || rel.draft || rel.prerelease) return [];
  const lines = String(rel.body || '').split(/\r?\n/).filter(l => !AUTO_LINE.test(l));
  return lines.filter(l => /^\s*[-*+]\s+\S/.test(l)).slice(0, max).map(l => plainText(l, 160)).filter(Boolean);
}

// Đối chiếu từng tệp tải theo nền tảng và kênh với phiên bản release mục tiêu:
// tách rõ khớp (matched), cũ hơn (lagged), mới hơn tag (ahead) và khác định dạng (different).
export function compareDownloads(downloads = [], latestVersion = '', { channel = '' } = {}) {
  const target = normVersion(latestVersion);
  if (!target || !Array.isArray(downloads) || !downloads.length) return null;
  const chFilter = String(channel || '').trim().toLowerCase();
  const rows = downloads
    .map(d => {
      const version = normVersion(d?.version);
      if (!version || version === '—') return null;
      const itemChannel = String(d?.channel || 'stable').trim().toLowerCase();
      if (chFilter && itemChannel !== chFilter) return null;
      const url = String(d?.url || '').trim();
      return {
        version,
        os: String(d?.os || '').trim(),
        arch: String(d?.arch || '').trim(),
        channel: itemChannel,
        url,
        label: String(d?.label || '').trim(),
        releaseRepo: d?.releaseRepo || releaseRepoOf(url) || null
      };
    })
    .filter(Boolean);
  if (!rows.length) return null;
  const matched = [], lagged = [], ahead = [], different = [];
  for (const row of rows) {
    const cmp = compareVersion(row.version, target);
    if (cmp === 0) matched.push({ ...row, relation: 'matched' });
    else if (cmp === -1) lagged.push({ ...row, relation: 'lagged' });
    else if (cmp === 1) ahead.push({ ...row, relation: 'ahead' });
    else different.push({ ...row, relation: 'different' });
  }
  return {
    latestRelease: target,
    total: rows.length,
    matched,
    lagged,
    ahead,
    different,
    distributionRepos: [...new Set(rows.map(r => r.releaseRepo).filter(Boolean))]
  };
}

// So sánh bản tải hiện có với bản release mới nhất trên GitHub: chỉ báo lag khi có ít nhất một tệp CŨ HƠN tag.
export function downloadVersionLag(downloads = [], latestVersion = '', opts = {}) {
  const cmp = compareDownloads(downloads, latestVersion, opts);
  if (!cmp || !cmp.lagged.length) return null;
  const dlVers = [...new Set(cmp.lagged.map(d => d.version))];
  return { latestRelease: cmp.latestRelease, downloadVersions: dlVers, lagged: true };
}

// Một release GitHub => mục changelog. Ghi chú: các gạch đầu dòng đầu tiên của nội dung, hoặc tên release nếu khác số phiên bản.
export function releaseTimestamp(rel) {
  const ms = Date.parse(String(rel?.published_at || rel?.created_at || ''));
  return Number.isFinite(ms) ? ms : 0;
}

export function releaseEntry(rel) {
  if (!rel || rel.draft || rel.prerelease) return null;
  const version = normVersion(rel.tag_name);
  const date = vnIsoDate(rel.published_at || rel.created_at || '');
  if (!/^[0-9A-Za-z][0-9A-Za-z.+-]{0,29}$/.test(version) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  // Bỏ các dòng GitHub tự sinh ("What's Changed", "Full Changelog: …", "* x by @y in …", "New Contributors").
  const lines = String(rel.body || '').split(/\r?\n/).filter(l => !AUTO_LINE.test(l));
  const bullets = lines.filter(l => /^\s*[-*+]\s+\S/.test(l)).slice(0, 3).map(l => plainText(l, 200)).filter(Boolean);
  const name = plainText(rel.name, 200);
  const nameUseful = name && normVersion(name).toLowerCase() !== version.toLowerCase() && !new RegExp(`^\\S*\\s*v?${version.replace(/[.+]/g, '\\$&')}$`, 'i').test(name);
  const notes = plainText(bullets.length ? (bullets.every(b => /[.!?…]$/.test(b)) ? bullets.join(' ') : bullets.join('; ')) : nameUseful ? name : plainText(lines.join('\n'), 400), 400) || `Phát hành ${version}.`;
  return { version, date, notes };
}

// Gộp: giữ mục cũ (chủ có thể đã viết lại ghi chú), chỉ thêm phiên bản chưa có và KHÔNG cũ hơn mục mới nhất
// (không lấp lại lịch sử cũ); changelog trống => chỉ lấy 3 bản gần nhất. Sắp mới nhất trước, tối đa 10.
export function mergeChangelog(existing = [], entries = []) {
  const have = new Set(existing.map(c => normVersion(c.version).toLowerCase()).filter(Boolean));
  const newest = existing.map(c => c.date).filter(Boolean).sort().at(-1) || '';
  const fresh = entries.filter(e => e && !have.has(e.version.toLowerCase()) && (!newest || e.date >= newest))
    .sort((a, b) => b.date.localeCompare(a.date));
  const added = newest ? fresh : fresh.slice(0, 3);
  const all = [...existing, ...added].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return { changelog: all.slice(0, MAX_ENTRIES), added };
}

export function githubClient({ token = '', fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const get = async path => {
    const r = await fetchImpl('https://api.github.com' + path, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: 'application/vnd.github+json', 'user-agent': 'devorbit-changelog', ...(token ? { authorization: 'Bearer ' + token } : {})
      }
    });
    if (r.status === 404) return [];
    if (r.status >= 400) throw new Error(`GitHub ${r.status} khi đọc ${path.split('?')[0]}`);
    return r.json();
  };
  return {
    releases: repo => get(`/repos/${repo}/releases?per_page=20`),
    commits: (repo, since) => get(`/repos/${repo}/commits?per_page=30${since ? '&since=' + encodeURIComponent(since) : ''}`)
  };
}

// Lập kế hoạch cho mọi bản nháp có source GitHub. Không ghi gì.
export async function planChangelog({ drafts, gh }) {
  const plan = [];
  for (const d of drafts) {
    const repo = repoOf(d.content.source);
    if (!repo) continue;
    const rawRels = await gh.releases(repo);
    const paired = rawRels.map(raw => ({ raw, entry: releaseEntry(raw), ts: releaseTimestamp(raw) }))
      .filter(x => x.entry)
      .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.ts - a.ts);
    const entries = paired.map(x => x.entry);
    const { changelog, added } = mergeChangelog(d.content.changelog || [], entries);
    const latestRel = entries[0] || null;
    const addedVers = new Set(added.map(a => a.version.toLowerCase()));
    const highlights = rawRels.filter(r => addedVers.has(normVersion(r?.tag_name).toLowerCase()))
      .flatMap(r => releaseHighlights(r)).slice(0, 3);
    const downloadLag = downloadVersionLag(d.content.downloads, latestRel?.version || '');
    const latest = changelog.map(c => c.date).filter(dt => /^\d{4}-\d{2}-\d{2}$/.test(dt || '')).sort().at(-1) || '';
    const latestMs = latest ? Date.parse(latest + 'T00:00:00+07:00') : NaN;
    // Gợi ý: commit sau ngày của mục mới nhất theo giờ VN (bỏ merge), để chủ tự viết ghi chú cho bản web không đánh số phiên bản.
    const since = Number.isFinite(latestMs) ? new Date(latestMs + 86400000).toISOString() : '';
    const commits = (await gh.commits(repo, since))
      .map(c => ({ date: vnIsoDate(c.commit?.author?.date || ''), msg: plainText(String(c.commit?.message || '').split('\n')[0], 120) }))
      .filter(c => c.msg && !/^merge\b/i.test(c.msg));
    plan.push({ id: d.id, slug: d.slug, repo, added, changelog, latestRelease: latestRel, downloadLag, highlights, suggestions: commits.slice(0, 10) });
  }
  return plan;
}

// Chạy trên DB: --apply mới ghi (bản nháp + revision + nhật ký kiểm toán). Không bao giờ tự duyệt.
// Pha 6: bỏ hardcode slug — mọi bản nháp có repo nguồn GitHub đều được xét; muốn bỏ qua thì truyền skip (--skip a,b).
export async function syncChangelog({ dbFile, gh, apply = false, skip = [] }) {
  if (!dbFile || !existsSync(dbFile)) throw new OpsError('Không thấy DB: ' + dbFile);
  const db = new DatabaseSync(dbFile, { readOnly: !apply });
  try {
    if (apply) db.exec('PRAGMA busy_timeout = 5000');
    const skipSet = new Set(skip.map(x => String(x).trim()).filter(Boolean));
    const rows = db.prepare('SELECT owner_id, id, slug, revision, content FROM product_draft ORDER BY slug').all().filter(r => !skipSet.has(r.slug));
    const drafts = rows.map(r => ({ id: r.id, slug: r.slug, owner: r.owner_id, revision: r.revision, content: JSON.parse(r.content) }));
    const plan = await planChangelog({ drafts, gh });
    if (apply) {
      const now = new Date().toISOString();
      for (const p of plan.filter(x => x.added.length)) {
        const d = drafts.find(x => x.id === p.id);
        const upd = db.prepare('UPDATE product_draft SET content = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?')
          .run(JSON.stringify({ ...d.content, changelog: p.changelog }), now, p.id, d.revision);
        if (!upd.changes) continue; // bản nháp vừa bị chỉnh sửa song song — không ghi đè
        db.prepare('INSERT INTO audit_event(owner_id,id,actor,action,subject,at,detail) VALUES (?,?,?,?,?,?,?)')
          .run(d.owner, 'ae-' + randomBytes(5).toString('hex'), 'ops:changelog', 'draft.changelog-sync', p.id, now, p.added.map(a => a.version).join(', '));
      }
    }
    return {
      applied: apply,
      note: apply ? 'Đã ghi vào bản nháp. Trang công khai chỉ đổi sau khi chủ duyệt lại sản phẩm.' : 'Chạy thử: chưa ghi gì. Thêm --apply để ghi vào bản nháp.',
      products: plan.map(p => ({
        slug: p.slug, repo: p.repo, newReleases: p.added, commitSuggestions: p.suggestions,
        ...(p.highlights?.length ? { newsfeedHighlights: p.highlights } : {}),
        ...(p.downloadLag ? { downloadLag: p.downloadLag } : {})
      }))
    };
  } finally { db.close(); }
}
