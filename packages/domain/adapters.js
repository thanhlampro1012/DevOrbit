// DevOrbit · packages/domain · adapter GitHub
// Hai adapter cùng hợp đồng: syncRepo(owner, repo, ctx) => {items, cursor}.
// Mock: chạy local không cần network. Real: cần credential GitHub App/Installation,
// chưa xác minh khi chưa có quyền — mọi kết quả từ real phải gắn "chưa xác minh"
// vào báo cáo (docs/03, START.md).

import { mockRepos, mockWorkItems } from './fixtures.js';

// Pha 1: prod với GITHUB_DISABLED=true — không dữ liệu giả, mọi thao tác GitHub trả 503 rõ ràng (không âm thầm dùng mock).
export function createDisabledGitHubAdapter() {
  const off = () => { const e = new Error('GitHub đang tắt (GITHUB_DISABLED=true)'); e.status = 503; e.expose = true; throw e; };
  return { name: 'disabled', repos: async () => off(), syncRepo: async () => off() };
}

export function createMockGitHubAdapter() {
  let calls = 0;
  return {
    name: 'mock',
    repos: () => mockRepos,
    async syncRepo(providerRepoId) {
      calls++;
      const repo = mockRepos.find(r => r.provider_repo_id === providerRepoId);
      if (!repo) throw Object.assign(new Error('Repo không tồn tại hoặc đã bị xóa'), { status: 404 });
      const words = repo.name.toLowerCase().split(/-|_/).filter(w => w.length >= 3);
      const items = mockWorkItems.filter(i => words.some(w => i.project.toLowerCase().includes(w)));
      return {
        repo: { ...repo, lastSync: new Date().toISOString() },
        items: items.map((i, n) => ({
          id: `mock-${repo.name}-${n}`,
          title: i.title, state: i.state === 'accepted' ? 'accepted' : i.state === 'blocked' ? 'blocked' : i.state === 'cancelled' ? 'cancelled' : i.state,
          weight: i.weight, evidence: i.evidence, reviewer: i.reviewer,
          blockedReason: i.blockedReason, cancelReason: i.cancelReason
        })),
        checks: repo.name === 'desktop-pet' ? [] : [{ sha: 'a'.repeat(40), name: 'ci', status: 'success', concludedAt: new Date().toISOString() }],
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

  async function call(path, { method = 'GET', bearer } = {}) {
    const token = bearer || env.GITHUB_TOKEN || await installationToken();
    let res;
    try {
      res = await fetchImpl(path.startsWith('https://') ? path : BASE + path, {
        method,
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'DevOrbit' },
        signal: AbortSignal.timeout(15000)
      });
    } catch (e) {
      throw Object.assign(new Error(e.name === 'TimeoutError' ? 'GitHub timeout' : 'Không kết nối được GitHub'), { status: e.name === 'TimeoutError' ? 408 : 0 });
    }
    if (!res.ok) {
      // 403 do hết hạn mức (x-ratelimit-remaining: 0) => coi như 429 để sync thử lại có backoff.
      const limited = res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0';
      const reset = Number(res.headers.get('x-ratelimit-reset')) || 0;
      throw Object.assign(new Error(`GitHub ${res.status} ${path.replace(BASE, '').split('?')[0]}`), {
        status: limited ? 429 : res.status,
        retryAfter: Number(res.headers.get('retry-after')) || (limited && reset ? Math.max(1, reset - Math.floor(now() / 1000)) : null)
      });
    }
    adapter.verified = true; adapter.lastVerifiedAt = new Date(now()).toISOString();
    return { body: res.status === 204 ? null : await res.json(), next: /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') || '')?.[1] || null };
  }

  async function paged(path, pick = b => b) {
    const out = []; let url = path;
    for (let n = 0; url && n < MAX_PAGES; n++) { const r = await call(url); out.push(...pick(r.body)); url = r.next; }
    return out;
  }

  const repoRow = r => ({ provider_repo_id: 'gh:' + r.id, name: r.name, url: r.html_url, is_private: r.private ? 1 : 0, default_branch: r.default_branch || 'main' });
  const numId = id => { const m = /^gh:(\d+)$/.exec(String(id)); if (!m) throw Object.assign(new Error('Repo không thuộc GitHub thật: ' + id), { status: 404 }); return m[1]; };

  adapter.repos = async () => env.GITHUB_TOKEN
    ? (await paged('/user/repos?affiliation=owner&sort=updated&per_page=100')).map(repoRow)
    : (await paged('/installation/repositories?per_page=100', b => b.repositories)).map(repoRow);

  adapter.syncRepo = async (providerRepoId) => {
    const id = numId(providerRepoId);
    const repo = (await call(`/repositories/${id}`)).body;
    const issues = (await paged(`/repositories/${id}/issues?state=all&per_page=100&sort=updated&direction=desc`)).filter(i => !i.pull_request);
    const items = issues.map(issueToItem(id));
    let checks = [];
    try {
      const head = encodeURIComponent(repo.default_branch);
      const runs = (await call(`/repositories/${id}/commits/${head}/check-runs?per_page=100`)).body.check_runs || [];
      checks = runs.map(c => ({ sha: c.head_sha, name: String(c.name).slice(0, 100),
        status: c.status !== 'completed' ? 'pending' : c.conclusion === 'success' || c.conclusion === 'skipped' || c.conclusion === 'neutral' ? 'success' : 'failure',
        concludedAt: c.completed_at || null }));
    } catch (e) {
      // 404/409: repo rỗng/không có commit. 403: token không có quyền Checks — fine-grained PAT cá nhân KHÔNG cấp được
      // quyền này (chỉ GitHub App), nên repo riêng tư luôn 403 dù repo + issue đọc được. Bỏ qua check, vẫn đồng bộ issue.
      // (403 do hết hạn mức đã thành 429 ở call() nên không lọt vào đây.)
      if (e.status !== 404 && e.status !== 409 && e.status !== 403) throw e;
    }
    return { repo: { ...repoRow(repo), lastSync: new Date(now()).toISOString() }, items, checks, cursor: 'gh:' + new Date(now()).toISOString(), stale: false };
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
      state, weight: w ? Math.max(1, Number(w[1])) : 1, evidence: null, reviewer: null, issueRef: i.html_url, labels: labels.slice(0, 10) };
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
// Chưa xác minh trên mạng thật trong phiên kiểm thử (chỉ chạy bằng fetch giả lập).
export function createHttpLinkChecker({ fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  return {
    name: 'link-http', verified: false,
    async check(url, hosts = []) {
      let current = url;
      for (let hop = 0; hop < 3; hop++) {
        let res;
        try {
          res = await fetchImpl(current, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
        } catch (e) {
          return { state: 'broken', note: e.name === 'TimeoutError' ? 'Hết thời gian chờ' : 'Không kết nối được' };
        }
        if (res.status >= 200 && res.status < 300) return { state: 'ok', note: 'HTTP ' + res.status };
        if (res.status >= 300 && res.status < 400) {
          const loc = res.headers.get('location');
          let next;
          try { next = new URL(loc, current); } catch { return { state: 'broken', note: 'Redirect lỗi' }; }
          // Redirect của GitHub Releases sang CDN có query ký tên: chấp nhận khi host được duyệt, không lưu URL đích.
          if (next.protocol !== 'https:' || !hosts.includes(next.hostname)) return { state: 'broken', note: 'Redirect ra ngoài miền được duyệt: ' + next.hostname };
          current = next.href;
          continue;
        }
        return { state: 'broken', note: 'HTTP ' + res.status };
      }
      return { state: 'broken', note: 'Quá nhiều redirect' };
    }
  };
}
