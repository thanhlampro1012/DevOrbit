// DevOrbit · packages/domain · adapter GitHub
import { sniffImage, sniffVideo } from './media-pack.js';
// Hai adapter (mock + GitHub thật) cùng HỢP ĐỒNG (Pha 2) — tests/contract.test.js chạy cùng bộ kiểm cho cả hai:
//   repos() => [{provider_repo_id, name, url, is_private, default_branch}]
//   syncRepo(providerRepoId, ownerId, { since, signal, jobId, attempt }) => {
//     repo, items, checks, commits, pulls, releases, alerts,   // mảng; null = KHÔNG BIẾT (thiếu quyền) — khác [] = "không có"
//     missingPermissions: ['checks'|'contents'|'pull_requests'|'dependabot_alerts'],
//     incompleteReason: string|null, truncated: bool, truncatedParts: [..], cursor, stale }
//   since: watermark ISO (lần đồng bộ đầy đủ gần nhất) — adapter được phép trả nhiều hơn (mock trả tất cả).
//   truncated: chạm trần trang (GITHUB_MAX_PAGES) => dữ liệu KHÔNG đầy đủ; sync không tiến watermark.
// Mock: chạy local không cần network. Real: cần credential GitHub App/Installation,
// chưa xác minh khi chưa có quyền — mọi kết quả từ real phải gắn "chưa xác minh"
// vào báo cáo (docs/03, START.md).

import { createHash } from 'node:crypto';
import { mockRepos, mockWorkItems } from './fixtures.js';

// Pha 1: prod với GITHUB_DISABLED=true — không dữ liệu giả, mọi thao tác GitHub trả 503 rõ ràng (không âm thầm dùng mock).
export function createDisabledGitHubAdapter() {
  const off = () => { const e = new Error('GitHub đang tắt (GITHUB_DISABLED=true)'); e.status = 503; e.expose = true; e.disabled = true; throw e; };
  return { name: 'disabled', repos: async () => off(), syncRepo: async () => off() };
}

// Cắt danh sách theo trang như GitHub (per_page, trần số trang) — mock và test dùng chung để kiểm "truncated".
export function paginate(list, { pageSize = 100, maxPages = 5 } = {}) {
  const cap = pageSize * maxPages;
  return { list: list.slice(0, cap), truncated: list.length > cap };
}
const PERM_LABEL = { checks: 'Checks', contents: 'Contents (commit, release)', pull_requests: 'Pull requests', dependabot_alerts: 'Dependabot alerts' };
export const permissionLabel = p => PERM_LABEL[p] || p;
export function incompleteReason(missing, truncatedParts) {
  const out = [];
  if (missing.length) out.push('thiếu quyền ' + missing.map(permissionLabel).join(', '));
  if (truncatedParts.length) out.push('bị cắt ở trần trang (' + truncatedParts.join(', ') + ') — tăng GITHUB_MAX_PAGES');
  return out.length ? out.join('; ') : null;
}

// Mock: dữ liệu cố định theo tên repo (không gọi mạng). desktop-pet mô phỏng token THIẾU quyền Checks + Dependabot
// (checks/alerts = null) để UI/Quality luôn có ca "Chưa có dữ liệu (thiếu quyền …)" để kiểm.
export function createMockGitHubAdapter({ pageSize = 100, maxPages = 5, repos = mockRepos } = {}) {
  let calls = 0;
  const sha = (name, i) => createHash('sha1').update(name + ':' + i).digest('hex');
  return {
    name: 'mock',
    repos: () => repos,
    async syncRepo(providerRepoId, ownerId, ctx = {}) {
      calls++;
      if (ctx.signal?.aborted) throw Object.assign(new Error('Đã hủy'), { name: 'AbortError' });
      const repo = repos.find(r => r.provider_repo_id === providerRepoId);
      if (!repo) throw Object.assign(new Error('Repo không tồn tại hoặc đã bị xóa'), { status: 404 });
      const words = repo.name.toLowerCase().split(/-|_/).filter(w => w.length >= 3);
      const source = mockWorkItems.filter(i => words.some(w => i.project.toLowerCase().includes(w)));
      const now = new Date().toISOString();
      const restricted = repo.name === 'desktop-pet';
      const truncatedParts = [];
      const page = (part, list) => { const r = paginate(list, { pageSize, maxPages }); if (r.truncated) truncatedParts.push(part); return r.list; };
      const items = page('issues', source.map((i, n) => ({
        id: `mock-${repo.name}-${n}`,
        title: i.title, state: i.state,
        weight: i.weight, evidence: i.evidence, reviewer: i.reviewer,
        blockedReason: i.blockedReason, cancelReason: i.cancelReason
      })));
      const commits = page('commits', [0, 1, 2].map(i => ({ sha: sha(repo.name, i), msg: ['Sửa lỗi lọc', 'Thêm kiểm thử', 'Khởi tạo'][i], author: 'mock', ts: new Date(Date.parse(now) - i * 3_600_000).toISOString() })));
      const missingPermissions = restricted ? ['checks', 'dependabot_alerts'] : [];
      return {
        repo: { ...repo, lastSync: now },
        items,
        checks: restricted ? null : [{ sha: commits[0]?.sha || 'a'.repeat(40), name: 'ci', status: 'success', concludedAt: now }],
        commits,
        pulls: page('pulls', [{ number: 1, title: 'Mock PR: cập nhật giao diện', state: 'open', headSha: commits[0]?.sha || null, url: repo.url + '/pull/1', updatedAt: now }]),
        releases: page('releases', [{ tag: 'v0.1.0', sha: commits[2]?.sha || null, channel: 'prerelease', createdAt: now,
          assets: [{ id: `mock-asset-${repo.name}-1`, name: repo.name + '-0.1.0.zip', size: 1024, sha256: createHash('sha256').update(repo.name).digest('hex'), url: repo.url + '/releases/download/v0.1.0/' + repo.name + '-0.1.0.zip' }] }]),
        alerts: restricted ? null : page('alerts', [{ id: `mock-alert-${repo.name}-1`, pkg: 'mock-lib', severity: 'low', message: 'Ví dụ cảnh báo (giả lập)', url: repo.url + '/security/dependabot/1', state: 'open' }]),
        missingPermissions,
        incompleteReason: incompleteReason(missingPermissions, truncatedParts),
        truncated: truncatedParts.length > 0, truncatedParts,
        cursor: `mock:${calls}`,
        stale: calls < 2
      };
    }
  };
}

// Adapter thật (M8): REST API GitHub, cùng contract với mock.
// Xác thực: GITHUB_TOKEN (fine-grained PAT, chỉ đọc) HOẶC GitHub App (GITHUB_APP_ID + GITHUB_INSTALLATION_ID
// + GITHUB_APP_PRIVATE_KEY_PATH). Không có credential => null (API dùng mock, ghi rõ ở settings).
// Chỉ ĐỌC: không ghi gì lên repo nguồn. Nội dung issue là dữ liệu không tin cậy: chỉ lấy tiêu đề (cắt 200 ký tự),
// không lưu body. Issue đóng => 'review' (chờ chủ nghiệm thu), không tự 'accepted' — không suy diễn tiến độ.
// provider_repo_id = 'gh:<id số>' nên đổi tên repo vẫn khớp.
export function createGitHubAdapter(env = process.env, { fetchImpl = globalThis.fetch, now = () => Date.now() } = {}) {
  const appMode = env.GITHUB_APP_ID && env.GITHUB_INSTALLATION_ID && env.GITHUB_APP_PRIVATE_KEY_PATH;
  if (!env.GITHUB_TOKEN && !appMode) return null;
  const BASE = (env.GITHUB_API_URL || 'https://api.github.com').replace(/\/$/, '');
  const MAX_PAGES = Math.max(1, Number(env.GITHUB_MAX_PAGES) || 5);
  let appToken = null; // { token, exp }
  const adapter = { name: env.GITHUB_TOKEN ? 'github-token' : 'github-app', verified: false, lastVerifiedAt: null };

  async function installationToken() {
    if (appToken && appToken.exp - now() > 60_000) return appToken.token;
    const { readFileSync } = await import('node:fs');
    const { createSign } = await import('node:crypto');
    const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const iat = Math.floor(now() / 1000) - 60;
    const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iat, exp: iat + 540, iss: String(env.GITHUB_APP_ID) });
    const sig = createSign('RSA-SHA256').update(unsigned).sign(readFileSync(env.GITHUB_APP_PRIVATE_KEY_PATH, 'utf8'), 'base64url');
    const out = await call(`/app/installations/${encodeURIComponent(env.GITHUB_INSTALLATION_ID)}/access_tokens`, { method: 'POST', bearer: unsigned + '.' + sig });
    appToken = { token: out.body.token, exp: Date.parse(out.body.expires_at) || now() + 3_000_000 };
    return appToken.token;
  }

  const baseOrigin = new URL(BASE).origin;
  async function call(path, { method = 'GET', bearer, signal } = {}) {
    const token = bearer || env.GITHUB_TOKEN || await installationToken();
    const targetUrl = /^https?:\/\//i.test(path) ? path : BASE + path;
    if (new URL(targetUrl).origin !== baseOrigin) throw Object.assign(new Error('URL phân trang GitHub ngoài origin hợp lệ'), { status: 400 });
    let res;
    try {
      res = await fetchImpl(targetUrl, {
        method,
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'DevOrbit' },
        // Hủy job (Pha 2) => ngắt request đang chạy; vẫn giữ trần 15 s.
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000)
      });
    } catch (e) {
      if (signal?.aborted) throw Object.assign(new Error('Đã hủy'), { name: 'AbortError' });
      throw Object.assign(new Error(e.name === 'TimeoutError' ? 'GitHub timeout' : 'Không kết nối được GitHub'), { status: e.name === 'TimeoutError' ? 408 : 0 });
    }
    if (!res.ok) {
      // 403 do hết hạn mức (x-ratelimit-remaining: 0 hoặc secondary rate limit có Retry-After) => coi như 429 để sync thử lại có backoff.
      const limited = res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || !!res.headers.get('retry-after'));
      const reset = Number(res.headers.get('x-ratelimit-reset')) || 0;
      throw Object.assign(new Error(`GitHub ${res.status} ${path.replace(BASE, '').split('?')[0]}`), {
        status: limited ? 429 : res.status,
        retryAfter: Number(res.headers.get('retry-after')) || (limited && reset ? Math.max(1, reset - Math.floor(now() / 1000)) : null)
      });
    }
    adapter.verified = true; adapter.lastVerifiedAt = new Date(now()).toISOString();
    let body = null;
    if (res.status !== 204) {
      try { body = await res.json(); } catch { throw Object.assign(new Error('GitHub trả JSON không hợp lệ'), { status: 502 }); }
    }
    return { body, next: /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') || '')?.[1] || null };
  }

  // Theo Link rel="next" tới trần MAX_PAGES. Còn trang sau mà hết lượt => truncated (KHÔNG giả là đủ).
  // stop(item): dừng sớm khi danh sách sắp theo thời gian đã đi qua watermark (PR không có tham số since).
  async function paged(path, { pick = b => b, signal, stop } = {}) {
    const list = []; let url = path, n = 0;
    for (; url && n < MAX_PAGES; n++) {
      const r = await call(url, { signal });
      const page = pick(r.body) || [];
      const cut = stop ? page.findIndex(stop) : -1;
      if (cut >= 0) { list.push(...page.slice(0, cut)); return { list, truncated: false }; }
      list.push(...page); url = r.next;
    }
    return { list, truncated: !!url };
  }

  const repoRow = r => ({ provider_repo_id: 'gh:' + r.id, name: r.name, url: r.html_url, is_private: r.private ? 1 : 0, default_branch: r.default_branch || 'main' });
  const numId = id => { const m = /^gh:(\d+)$/.exec(String(id)); if (!m) throw Object.assign(new Error('Repo không thuộc GitHub thật: ' + id), { status: 404 }); return m[1]; };

  adapter.repos = async () => env.GITHUB_TOKEN
    ? (await paged('/user/repos?affiliation=owner&sort=updated&per_page=100')).list.map(repoRow)
    : (await paged('/installation/repositories?per_page=100', { pick: b => b.repositories })).list.map(repoRow);

  const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);

  adapter.syncRepo = async (providerRepoId, ownerId, { since = null, signal } = {}) => {
    const id = numId(providerRepoId);
    const repo = (await call(`/repositories/${id}`, { signal })).body;
    const head = encodeURIComponent(repo.default_branch || 'main');
    const sinceQ = since ? '&since=' + encodeURIComponent(since) : '';
    const missing = [], truncatedParts = [];
    // Tài nguyên phụ: 403/404 = thiếu quyền (hoặc tính năng tắt) => null + ghi missingPermissions, KHÔNG phải "không có".
    // 409 = repo rỗng => []. (403 do hết hạn mức đã thành 429 ở call() nên vẫn được thử lại.) Lỗi khác ném ra.
    const part = async (name, perm, fn) => {
      try {
        const r = await fn();
        if (r.truncated) truncatedParts.push(name);
        return r.list;
      } catch (e) {
        if (e.status === 409) return [];
        if (e.status === 403 || e.status === 404) { if (!missing.includes(perm)) missing.push(perm); return null; }
        throw e;
      }
    };
    // Issue là dữ liệu chính: thiếu quyền Issues => lỗi cả job (permission-lost), không âm thầm bỏ qua.
    const iss = await paged(`/repositories/${id}/issues?state=all&per_page=100&sort=updated&direction=desc${sinceQ}`, { signal });
    if (iss.truncated) truncatedParts.push('issues');
    const items = iss.list.filter(i => !i.pull_request).map(issueToItem(id));
    const checks = await part('checks', 'checks', async () => {
      // fine-grained PAT cá nhân thường KHÔNG đọc được check-runs repo riêng (chỉ GitHub App) => thiếu quyền Checks.
      const runs = (await call(`/repositories/${id}/commits/${head}/check-runs?per_page=100`, { signal })).body.check_runs || [];
      return { list: runs.map(c => ({ sha: c.head_sha, name: String(c.name).slice(0, 100),
        status: c.status !== 'completed' ? 'pending' : c.conclusion === 'success' || c.conclusion === 'skipped' || c.conclusion === 'neutral' ? 'success' : 'failure',
        concludedAt: c.completed_at || null })), truncated: false };
    });
    const commits = await part('commits', 'contents', async () => {
      const r = await paged(`/repositories/${id}/commits?sha=${head}&per_page=100${sinceQ}`, { signal });
      return { ...r, list: r.list.map(c => ({ sha: c.sha, msg: clean(String(c.commit?.message || '').split('\n')[0], 200),
        author: clean(c.commit?.author?.name || c.author?.login || '', 100), ts: c.commit?.author?.date || c.commit?.committer?.date || null })) };
    });
    const pulls = await part('pulls', 'pull_requests', async () => {
      const r = await paged(`/repositories/${id}/pulls?state=all&per_page=100&sort=updated&direction=desc`, { signal, stop: since ? p => p.updated_at < since : null });
      return { ...r, list: r.list.map(p => ({ number: p.number, title: clean(p.title, 200), state: p.merged_at ? 'merged' : p.state,
        headSha: p.head?.sha || null, url: p.html_url || null, updatedAt: p.updated_at || null })) };
    });
    const releases = await part('releases', 'contents', async () => {
      const r = await paged(`/repositories/${id}/releases?per_page=100`, { signal });
      return { ...r, list: r.list.filter(x => !x.draft).map(x => ({ tag: clean(x.tag_name, 100), sha: null, channel: x.prerelease ? 'prerelease' : 'stable',
        createdAt: x.published_at || x.created_at, assets: (x.assets || []).map(a => ({ id: 'gh-asset-' + a.id, name: clean(a.name, 200), size: a.size ?? null,
          // digest "sha256:<hex>" do GitHub tính khi tải lên (nếu có); không có => chưa kiểm chứng.
          sha256: /^sha256:([a-f0-9]{64})$/.exec(a.digest || '')?.[1] || null, url: a.browser_download_url || null })) })) };
    });
    const alerts = await part('alerts', 'dependabot_alerts', async () => {
      const r = await paged(`/repositories/${id}/dependabot/alerts?state=open&per_page=100`, { signal });
      return { ...r, list: r.list.map(a => ({ id: `gh-${id}-alert-${a.number}`, pkg: clean(a.dependency?.package?.name || '?', 100),
        severity: clean(a.security_advisory?.severity || a.security_vulnerability?.severity || 'unknown', 20),
        message: clean(a.security_advisory?.summary || '', 200), url: a.html_url || null, state: 'open' })) };
    });
    return { repo: { ...repoRow(repo), lastSync: new Date(now()).toISOString() }, items, checks, commits, pulls, releases, alerts,
      missingPermissions: missing, incompleteReason: incompleteReason(missing, truncatedParts),
      truncated: truncatedParts.length > 0, truncatedParts, cursor: 'gh:' + new Date(now()).toISOString(), stale: false };
  };
  return adapter;
}

// Issue GitHub => việc DevOrbit. Nhãn: blocked/bị chặn => blocked; weight:N|size:N => trọng số; có người nhận => doing.
export function issueToItem(repoNumId) {
  return (i) => {
    const labels = (i.labels || []).map(l => String(typeof l === 'string' ? l : l.name).toLowerCase());
    const w = labels.map(l => /^(?:weight|size|w):\s*(\d{1,2})$/.exec(l)).find(Boolean);
    let state = 'todo';
    if (i.state === 'closed') state = i.state_reason === 'not_planned' || i.state_reason === 'duplicate' ? 'cancelled' : 'review';
    else if (labels.some(l => l === 'blocked' || l === 'bị chặn')) state = 'blocked';
    else if (i.assignee || i.assignees?.length) state = 'doing';
    return { id: `gh-${repoNumId}-${i.number}`, title: String(i.title || '(không tiêu đề)').replace(/[\u0000-\u001f]/g, ' ').slice(0, 200),
      state, weight: w ? Math.min(13, Math.max(1, Number(w[1]))) : 1, evidence: null, reviewer: null, issueRef: i.html_url, labels: labels.slice(0, 10) };
  };
}

// ---------- Kiểm tra link công khai (M4.3, Q12/Q13) ----------
// Cả hai adapter cùng contract: check(url, hosts) => { state: 'ok'|'broken', note }.
// Mock: không gọi mạng; URL có "/broken" hoặc "/404" => broken. Dùng cho local/test (ghi rõ "giả lập").
export function createMockLinkChecker() {
  return {
    name: 'link-mock', verified: false,
    async check(url) {
      if (/\/(broken|404)(\/|$|\.)/.test(new URL(url).pathname)) return { state: 'broken', note: 'Giả lập: 404' };
      return { state: 'ok', note: 'Giả lập: không gọi mạng' };
    }
  };
}
// Thật: HEAD, không tự theo redirect; redirect chỉ chấp nhận khi đích HTTPS trên host được duyệt (Q12).
// Pha 3 — kiểm theo loại link (kind):
//   image/video: Content-Type đúng loại (SVG bị chặn vì chứa được script), ≤ trần kích thước, và byte đầu (GET Range 0-63)
//                đúng định dạng => trang HTML/đăng nhập giả ảnh bị từ chối;
//   download:    không phải trang HTML (link tải trỏ về trang đăng nhập/lỗi), ≤ 2 GB;
//   demo/source: chỉ cần 2xx sau redirect hợp lệ.
// Máy chủ từ chối HEAD (405/501) => thử lại GET Range. Bật ở local bằng LINK_CHECK_REAL=true; prod luôn dùng checker này.
// Tệp đính kèm GitHub Releases (github.com/<o>/<r>/releases/download/...) luôn redirect sang CDN của GitHub; host CDN đổi theo
// thời gian (2026: release-assets.githubusercontent.com, trước đó objects.githubusercontent.com). Chỉ cho redirect TỪ link Releases.
export const GITHUB_RELEASE_CDN = ['release-assets.githubusercontent.com', 'objects.githubusercontent.com'];
const isReleaseAsset = u => { try { const x = new URL(u); return x.hostname === 'github.com' && /^\/[^/]+\/[^/]+\/releases\/download\//.test(x.pathname); } catch { return false; } };
export const LINK_LIMITS = { image: 10 * 1024 * 1024, video: 200 * 1024 * 1024, download: 2 * 1024 * 1024 * 1024 };
const MIME_OK = { image: /^image\/(jpeg|png|webp|gif|avif)$/, video: /^video\/(mp4|webm)$/ };
export function createHttpLinkChecker({ fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  const sniff = (kind, b) => kind === 'image' ? sniffImage(b) : sniffVideo(b);
  const checker = {
    name: 'link-http', verified: false,
    async check(url, hosts = [], { kind = 'link' } = {}) {
      let current;
      try {
        const u = new URL(url);
        if (u.protocol !== 'https:' || u.port || u.username || u.password || (hosts.length && !hosts.includes(u.hostname)))
          return { state: 'broken', note: 'URL không thuộc miền HTTPS được duyệt' };
        current = u.href;
      } catch { return { state: 'broken', note: 'URL không hợp lệ' }; }
      const release = isReleaseAsset(current);
      for (let hop = 0; hop < 3; hop++) {
        let res, method = 'HEAD';
        try {
          res = await fetchImpl(current, { method, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
          if (res.status === 405 || res.status === 501) {
            try { await res.body?.cancel?.(); } catch {}
            method = 'GET';
            res = await fetchImpl(current, { method, redirect: 'manual', headers: { Range: 'bytes=0-63' }, signal: AbortSignal.timeout(timeoutMs) });
          }
        } catch (e) {
          return { state: 'broken', note: e.name === 'TimeoutError' ? 'Hết thời gian chờ' : 'Không kết nối được' };
        }
        checker.verified = true;
        if (res.status >= 200 && res.status < 300) return verifyBody(res, current, kind, method);
        if (res.status >= 300 && res.status < 400) {
          try { await res.body?.cancel?.(); } catch {}
          const loc = res.headers.get('location');
          if (!loc) return { state: 'broken', note: 'Redirect thiếu Location' };
          let next;
          try { next = new URL(loc, current); } catch { return { state: 'broken', note: 'Redirect lỗi' }; }
          // Redirect của GitHub Releases sang CDN có query ký tên: chấp nhận khi host được duyệt, không lưu URL đích.
          const ok = hosts.includes(next.hostname) || (release && GITHUB_RELEASE_CDN.includes(next.hostname));
          if (next.protocol !== 'https:' || next.port || next.username || next.password || !ok) return { state: 'broken', note: 'Redirect ra ngoài miền được duyệt: ' + next.hostname };
          current = next.href;
          continue;
        }
        try { await res.body?.cancel?.(); } catch {}
        return { state: 'broken', note: 'HTTP ' + res.status };
      }
      return { state: 'broken', note: 'Quá nhiều redirect' };
    }
  };
  return checker;
  async function readHead(r, limit = 64) {
    if (r.body?.getReader) {
      const reader = r.body.getReader();
      const chunks = [];
      let total = 0;
      try {
        while (total < limit) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(Buffer.from(value));
          total += value.byteLength;
        }
      } finally {
        try { await reader.cancel(); } catch {}
      }
      return Buffer.concat(chunks).subarray(0, limit);
    }
    return Buffer.from(await r.arrayBuffer()).subarray(0, limit);
  }
  async function verifyBody(res, at, kind, method) {
    const type = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const range = /\/(\d+)$/.exec(res.headers.get('content-range') || '');
    const size = range ? Number(range[1]) : Number(res.headers.get('content-length'));
    const note = 'HTTP ' + res.status + (type ? ' · ' + type : '') + (size > 0 ? ' · ' + size + ' B' : '');
    if (LINK_LIMITS[kind] && size > LINK_LIMITS[kind]) { try { await res.body?.cancel?.(); } catch {} return { state: 'broken', note: `Quá lớn cho ${kind} (${size} B > ${LINK_LIMITS[kind]} B)` }; }
    if (kind === 'download' && /^text\/html$|xhtml/.test(type)) { try { await res.body?.cancel?.(); } catch {} return { state: 'broken', note: 'Link tải trả về trang HTML (không phải tệp)' }; }
    if (!MIME_OK[kind]) { try { await res.body?.cancel?.(); } catch {} return { state: 'ok', note }; }
    if (!MIME_OK[kind].test(type)) { try { await res.body?.cancel?.(); } catch {} return { state: 'broken', note: `MIME không hợp lệ cho ${kind}: ${type || 'trống'}` }; }
    let body;
    try {
      const r = method === 'GET' ? res : await fetchImpl(at, { method: 'GET', redirect: 'manual', headers: { Range: 'bytes=0-63' }, signal: AbortSignal.timeout(timeoutMs) });
      if (!(r.status >= 200 && r.status < 300)) { try { await r.body?.cancel?.(); } catch {} return { state: 'broken', note: 'Không đọc được nội dung: HTTP ' + r.status }; }
      body = await readHead(r, 64);
    } catch (e) {
      return { state: 'broken', note: e.name === 'TimeoutError' ? 'Hết thời gian chờ khi đọc nội dung' : 'Không đọc được nội dung' };
    }
    if (!sniff(kind, body)) return { state: 'broken', note: `Nội dung không phải ${kind} (byte đầu sai định dạng)` };
    return { state: 'ok', note };
  }
}
