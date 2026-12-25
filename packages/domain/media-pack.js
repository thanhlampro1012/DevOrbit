// DevOrbit · packages/domain · đóng gói media cho bản xuất tĩnh (Pha 3)
// Ba nhóm tài sản:
//   (a) ẢNH đã duyệt (cover, gallery, poster, kể cả bản WebP nhiều cỡ) trỏ vào MEDIA_BASE (vd. raw.githubusercontent.com/<o>/<r>/main/media/)
//       => chép byte từ thư mục media/ vào assets/<đường dẫn> của artifact, rewrite URL sang chính artifact.
//       Sửa/xóa ảnh trên nhánh main sau đó KHÔNG đổi ảnh của bản đã xuất bản; không còn phụ thuộc raw.githubusercontent.com.
//   (b) VIDEO (MP4/WebM) nặng: không đóng gói (tránh phình gh-pages). Bắt buộc URL bất biến:
//       - trỏ vào MEDIA_BASE (nhánh đang chạy) => ghim sang cdn.jsdelivr.net/gh/<o>/<r>@<commit>/<path> của commit gần nhất chạm tệp;
//       - đã ghim (@<sha hex>) hoặc GitHub Releases => giữ nguyên;
//       - còn lại (URL theo nhánh/không rõ phiên bản) => build thất bại.
//       Metadata (MIME, kích thước, SHA-256) ghi vào manifest khi đọc được byte đúng commit đó.
//   (c) LINK ngoài (demo, tải về, mã nguồn, YouTube): không động tới; kiểm bằng check-links / smoke --check-external.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif' };
export const VIDEO_MIME = { mp4: 'video/mp4', webm: 'video/webm' };
const sha256 = b => createHash('sha256').update(b).digest('hex');
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ext = p => (p.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();

// Nhận dạng định dạng theo byte đầu (không tin đuôi tệp): ảnh đổi đuôi/HTML giả ảnh bị từ chối.
export function sniffImage(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString('latin1', 0, 6))) return 'image/gif';
  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp' && /^avi[fs]$/.test(buf.toString('latin1', 8, 12))) return 'image/avif';
  return null;
}
export function sniffVideo(buf) {
  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp') return 'video/mp4';
  if (buf.length >= 4 && buf.readUInt32BE(0) === 0x1a45dfa3) return 'video/webm';
  return null;
}

// URL video bất biến: commit cố định trên jsDelivr/raw, hoặc tệp đính kèm GitHub Releases (tag phát hành).
export function isPinnedVideoUrl(u) {
  return /^https:\/\/cdn\.jsdelivr\.net\/gh\/[^/]+\/[^/@]+@[0-9a-f]{7,40}\//i.test(u)
    || /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[0-9a-f]{40}\//i.test(u)
    || /^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//i.test(u);
}

// Git của repo chứa media/: ghim tệp vào commit gần nhất chạm tới nó. Tệp đang sửa dở (chưa commit) hoặc commit chưa có
// trên remote => từ chối, vì URL jsDelivr khi đó trỏ tới byte khác/không tồn tại.
export function gitMediaResolver({ repoDir, mediaBase, git = 'git', remoteRef }) {
  const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/[^/]+\/(.*)$/.exec(mediaBase || '');
  // Đường dẫn tệp tính từ GỐC repo (prefix của MEDIA_BASE) => mọi lệnh git chạy ở gốc repo, không ở thư mục media/.
  let top = null;
  const root = () => top ??= (spawnSync(git, ['rev-parse', '--show-toplevel'], { cwd: repoDir, encoding: 'utf8' }).stdout || '').trim() || repoDir;
  const run = (args, enc = 'utf8') => spawnSync(git, args, { cwd: root(), encoding: enc, maxBuffer: 512 * 1024 * 1024 });
  return {
    pin(rel) {
      if (!m) throw new Error('MEDIA_BASE không phải raw.githubusercontent.com — không tự ghim được video: ' + rel);
      const [, owner, repo, prefix] = m, path = prefix + rel;
      const dirty = run(['status', '--porcelain', '--', path]);
      if (dirty.status !== 0) throw new Error('git status lỗi: ' + (dirty.stderr || '').trim());
      if (dirty.stdout.trim()) throw new Error(`Video ${path} đang sửa chưa commit — commit + push trước khi build`);
      const c = run(['log', '-1', '--format=%H', '--', path]);
      const commit = c.stdout.trim();
      if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`Video ${path} chưa có trong lịch sử git`);
      // Nhánh remote mặc định: origin/HEAD nếu clone có, không thì origin/main.
      const ref = remoteRef || ['origin/HEAD', 'origin/main'].find(r => run(['rev-parse', '--verify', '-q', r]).status === 0);
      if (!ref) throw new Error('Không thấy nhánh remote (origin/HEAD, origin/main) để xác nhận video đã push');
      const pushed = run(['merge-base', '--is-ancestor', commit, ref]);
      if (pushed.status !== 0) throw new Error(`Commit ${commit.slice(0, 7)} của video ${path} chưa có trên ${ref} — push trước khi build`);
      const blob = run(['show', `${commit}:${path}`], 'buffer');
      if (blob.status !== 0) throw new Error('Không đọc được ' + path + ' @' + commit.slice(0, 7));
      return { url: `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${commit}/${path}`, commit, body: blob.stdout };
    },
    // Byte của URL đã ghim, nếu thuộc chính repo này (để ghi metadata). Không thuộc => null (metadata để trống, vẫn hợp lệ).
    read(url) {
      if (!m) return null;
      const j = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([0-9a-f]{7,40})\/(.+)$/i.exec(url);
      if (!j || j[1].toLowerCase() !== m[1].toLowerCase() || j[2].toLowerCase() !== m[2].toLowerCase()) return null;
      let rel;
      try { rel = decodeURIComponent(j[4]); } catch { return null; }
      const blob = run(['show', `${j[3]}:${rel}`], 'buffer');
      return blob.status === 0 ? { commit: j[3], body: blob.stdout } : null;
    }
  };
}

// Ảnh trong thư viện có thể trùng bìa. Dùng lại srcset của bìa trên cùng trang khi
// JPG và mọi cỡ WebP đang dùng đều trùng byte. Giữ nguyên src, sizes và các URL đã xuất bản.
function shareCoverSources(html, images) {
  if (!html.includes('/screens/')) return html;
  const covers = new Map();
  return html.replace(/<source type="image\/webp" srcset="([^"]+)"/g, (tag, srcset) => {
    // pic() xếp các cỡ từ nhỏ đến lớn, tên bản cuối cùng dùng chung gốc với JPG.
    const candidates = srcset.split(', ').map(entry => entry.split(' '));
    const [full, width] = candidates.at(-1);
    const original = images.get(full.replace(/\.webp$/, '.jpg'));
    if (!original || candidates.some(([url]) => !images.has(url))) return tag;
    if (original.rel.startsWith('covers/')) {
      const hashes = new Map(candidates.map(([url, w]) => [w, images.get(url).sha256]));
      covers.set(original.sha256, { tag, width, hashes });
      return tag;
    }
    const cover = covers.get(original.sha256);
    if (!cover || width !== cover.width || !original.rel.startsWith('screens/')) return tag;
    return candidates.every(([url, w]) => cover.hashes.get(w) === images.get(url).sha256) ? cover.tag : tag;
  });
}

// files: Map<path, string|Buffer> của bản tĩnh (sửa tại chỗ). base: PUBLIC_BASE_URL.
// Trả { images: [{rel, path, bytes, sha256, mime}], videos: [{url, from, mime, bytes, sha256, commit}], streams: [url] }.
export function packStaticMedia(files, { base, mediaBase, mediaDir, resolver }) {
  const out = { images: [], videos: [], streams: [] };
  const htmlPaths = [...files.keys()].filter(p => p.endsWith('.html'));
  const assetUrl = rel => String(base || '').replace(/\/+$/, '') + '/assets/' + rel;
  const rewrites = new Map(); // URL cũ => URL mới
  const fail = msg => { throw new Error('Đóng gói media: ' + msg); };

  if (mediaBase) {
    const re = new RegExp(reEsc(mediaBase) + '([A-Za-z0-9/_.-]+)', 'g');
    const rels = new Set();
    for (const p of htmlPaths) for (const mm of String(files.get(p)).matchAll(re)) rels.add(mm[1]);
    for (const rel of [...rels].sort()) {
      if (rel.split('/').some(s => s === '..' || s === '' || s.startsWith('.'))) fail('đường dẫn lạ ' + rel);
      const e = ext(rel);
      if (IMAGE_MIME[e]) {
        if (!mediaDir) fail('thiếu MEDIA_DIR để đóng gói ảnh ' + rel);
        const full = resolve(mediaDir, rel);
        if (!full.startsWith(resolve(mediaDir) + sep)) fail('đường dẫn ra ngoài media/: ' + rel);
        if (!existsSync(full) || !statSync(full).isFile()) fail(`ảnh đã duyệt không có trong media/: ${rel} (đã bị xóa/đổi tên trên main?)`);
        const body = readFileSync(full);
        if (body.length > IMAGE_MAX_BYTES) fail(`ảnh ${rel} quá ${IMAGE_MAX_BYTES / 1048576} MB`);
        const mime = sniffImage(body);
        if (mime !== IMAGE_MIME[e]) fail(`ảnh ${rel}: nội dung (${mime || 'không phải ảnh'}) không khớp đuôi .${e}`);
        files.set('assets/' + rel, body);
        rewrites.set(mediaBase + rel, assetUrl(rel));
        out.images.push({ rel, path: 'assets/' + rel, bytes: body.length, sha256: sha256(body), mime });
      } else if (VIDEO_MIME[e]) {
        if (!resolver) fail('video ' + rel + ' trỏ vào nhánh (không bất biến) và không có resolver git để ghim');
        const pin = resolver.pin(rel);
        const mime = sniffVideo(pin.body);
        if (!mime) fail(`video ${rel}: nội dung không phải MP4/WebM`);
        rewrites.set(mediaBase + rel, pin.url);
        out.videos.push({ url: pin.url, from: mediaBase + rel, mime, bytes: pin.body.length, sha256: sha256(pin.body), commit: pin.commit });
      } else fail('tệp media không hỗ trợ: ' + rel);
    }
  }
  // Áp dụng rewrite (chuỗi dài trước để không thay nhầm tiền tố).
  const keys = [...rewrites.keys()].sort((a, b) => b.length - a.length);
  if (keys.length) {
    const re = new RegExp(keys.map(reEsc).join('|'), 'g');
    const images = new Map(out.images.map(img => [assetUrl(img.rel), img]));
    for (const p of htmlPaths) {
      const html = String(files.get(p)).replace(re, k => rewrites.get(k));
      files.set(p, shareCoverSources(html, images));
    }
  }
  // Video còn lại (ngoài MEDIA_BASE): phải bất biến; ghi metadata khi đọc được byte.
  const seen = new Set(out.videos.map(v => v.url));
  for (const p of htmlPaths) {
    const html = String(files.get(p));
    for (const mm of html.matchAll(/https:\/\/[^\s"'<>]+?\.(?:mp4|webm)(?=["'\s<>?#])/gi)) {
      const u = mm[0];
      const prefix = base.replace(/\/+$/, '') + '/';
      if (u.startsWith(prefix + 'assets/clips/') && files.has(u.slice(prefix.length))) continue;
      if (seen.has(u)) continue;
      seen.add(u);
      if (!isPinnedVideoUrl(u)) fail('video không ghim phiên bản (cần @<commit> hoặc GitHub Releases): ' + u);
      const got = resolver?.read?.(u);
      const mime = got ? sniffVideo(got.body) : null;
      if (got && !mime) fail('video đã ghim nhưng nội dung không phải MP4/WebM: ' + u);
      out.videos.push(got ? { url: u, mime, bytes: got.body.length, sha256: sha256(got.body), commit: got.commit } : { url: u, mime: VIDEO_MIME[ext(u)] || null, bytes: null, sha256: null, commit: null });
    }
    for (const mm of html.matchAll(/data-video="youtube:([A-Za-z0-9_-]{6,20})"/g)) out.streams.push('youtube:' + mm[1]);
  }
  out.streams = [...new Set(out.streams)];
  return out;
}
