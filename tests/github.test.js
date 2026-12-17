// DevOrbit · tests/github.test.js · M8 contract adapter GitHub thật (fetch giả, không gọi mạng)
// Cùng contract với mock: repos() + syncRepo(id) => {repo, items, checks, cursor, stale}.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGitHubAdapter, issueToItem } from '../packages/domain/adapters.js';
import { start } from '../apps/api/server.js';

const API = 'https://api.github.com';
const REPO = { id: 42, name: 'devorbit', html_url: 'https://github.com/me/devorbit', private: false, default_branch: 'main' };
const ISSUES = [
  { number: 1, title: 'Mở, chưa ai nhận', state: 'open', labels: [], html_url: 'https://github.com/me/devorbit/issues/1' },
  { number: 2, title: 'Đang làm', state: 'open', assignee: { login: 'me' }, labels: [{ name: 'weight:5' }] },
  { number: 3, title: 'Bị chặn', state: 'open', labels: [{ name: 'Blocked' }] },
  { number: 4, title: 'Đã đóng xong', state: 'closed', state_reason: 'completed', labels: [] },
  { number: 5, title: 'Bỏ', state: 'closed', state_reason: 'not_planned', labels: [] },
  { number: 6, title: 'PR không phải việc', state: 'open', pull_request: {}, labels: [] },
  { number: 7, title: 'x\u0000<script>alert(1)</script>' + 'a'.repeat(300), state: 'open', labels: [] }
];
const CHECKS = { check_runs: [
  { head_sha: 'c'.repeat(40), name: 'test', status: 'completed', conclusion: 'success', completed_at: '2026-12-16T00:00:00Z' },
  { head_sha: 'c'.repeat(40), name: 'lint', status: 'completed', conclusion: 'failure', completed_at: '2026-12-16T00:00:00Z' },
  { head_sha: 'c'.repeat(40), name: 'e2e', status: 'in_progress', conclusion: null }
] };

// routes: { 'GET /path': (url, init) => Response | {status, body, headers} }
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, init });
    const u = new URL(url);
    const key = (init.method || 'GET') + ' ' + u.pathname;
    const h = routes[key];
    if (!h) return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    const r = typeof h === 'function' ? h(u, init) : h;
    if (r instanceof Response) return r;
    return new Response(JSON.stringify(r.body ?? r), { status: r.status || 200, headers: r.headers || {} });
  };
  fn.calls = calls;
  return fn;
}
const okRoutes = (over = {}) => ({
  'GET /repositories/42': REPO,
  'GET /repositories/42/issues': ISSUES,
  'GET /repositories/42/commits/main/check-runs': CHECKS,
  'GET /user/repos': [REPO, { ...REPO, id: 43, name: 'rieng', private: true, default_branch: 'trunk' }],
  ...over
});

describe('M8 adapter GitHub thật: cấu hình', () => {
  test('không có credential => null (API dùng mock)', () => {
    assert.equal(createGitHubAdapter({}), null);
    assert.equal(createGitHubAdapter({ GITHUB_APP_ID: '1' }), null); // App thiếu khóa => không bật nửa vời
  });
  test('token: gửi Bearer + API version, chỉ GET (không ghi lên repo nguồn)', async () => {
    const f = fakeFetch(okRoutes());
    const a = createGitHubAdapter({ GITHUB_TOKEN: 'tok-test' }, { fetchImpl: f });
    assert.equal(a.name, 'github-token');
    assert.equal(a.verified, false);
    await a.syncRepo('gh:42');
    assert.ok(f.calls.every(c => c.init.headers.Authorization === 'Bearer tok-test' && c.init.headers['X-GitHub-Api-Version']));
    assert.ok(f.calls.every(c => (c.init.method || 'GET') === 'GET'));
    assert.equal(a.verified, true, 'gọi API thành công => verified');
  });
});

describe('M8 adapter GitHub thật: repos()', () => {
  test('liệt kê repo của chủ, id dạng gh:<số> (đổi tên vẫn khớp), giữ cờ private', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes()) });
    const repos = await a.repos();
    assert.deepEqual(repos.map(r => r.provider_repo_id), ['gh:42', 'gh:43']);
    assert.equal(repos[1].is_private, 1);
    assert.equal(repos[1].default_branch, 'trunk');
  });
  test('phân trang theo Link rel="next", có trần số trang', async () => {
    let n = 0;
    const f = fakeFetch({ 'GET /user/repos': (u) => {
      n++; const page = Number(u.searchParams.get('page') || 1);
      return new Response(JSON.stringify([{ ...REPO, id: 100 + page }]), { headers: { link: `<${API}/user/repos?page=${page + 1}>; rel="next"` } });
    } });
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't', GITHUB_MAX_PAGES: '3' }, { fetchImpl: f });
    const repos = await a.repos();
    assert.equal(repos.length, 3); assert.equal(n, 3);
  });
});

describe('M8 adapter GitHub thật: syncRepo()', () => {
  test('issue => việc: bỏ PR, đóng => review (không tự accepted), not_planned => cancelled, nhãn blocked/weight, người nhận => doing', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes()) });
    const r = await a.syncRepo('gh:42');
    const by = Object.fromEntries(r.items.map(i => [i.id, i]));
    assert.equal(r.items.length, 6, 'PR bị loại');
    assert.equal(by['gh-42-1'].state, 'todo');
    assert.equal(by['gh-42-1'].issueRef, 'https://github.com/me/devorbit/issues/1');
    assert.equal(by['gh-42-2'].state, 'doing'); assert.equal(by['gh-42-2'].weight, 5);
    assert.equal(by['gh-42-3'].state, 'blocked');
    assert.equal(by['gh-42-4'].state, 'review');
    assert.equal(by['gh-42-5'].state, 'cancelled');
    assert.ok(r.items.every(i => i.state !== 'accepted' && i.evidence === null && i.reviewer === null));
    assert.equal(r.stale, false);
    assert.equal(r.repo.name, 'devorbit'); assert.equal(r.repo.provider_repo_id, 'gh:42');
  });
  test('tiêu đề không tin cậy: bỏ ký tự điều khiển, cắt 200 ký tự, không lưu body', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes()) });
    const t = (await a.syncRepo('gh:42')).items.find(i => i.id === 'gh-42-7');
    assert.equal(t.title.length, 200);
    assert.ok(!t.title.includes('\u0000'));
    assert.equal(t.body, undefined);
  });
  test('check-run: success/failure/pending theo kết luận', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes()) });
    const c = (await a.syncRepo('gh:42')).checks;
    assert.deepEqual(c.map(x => [x.name, x.status]), [['test', 'success'], ['lint', 'failure'], ['e2e', 'pending']]);
  });
  test('repo rỗng (check-runs 409) => vẫn đồng bộ, không có check', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes({ 'GET /repositories/42/commits/main/check-runs': { status: 409, body: { message: 'Git Repository is empty.' } } })) });
    const r = await a.syncRepo('gh:42');
    assert.deepEqual(r.checks, []);
  });
  test('repo riêng tư, PAT không có quyền Checks (check-runs 403) => vẫn đồng bộ issue; checks = null + thiếu quyền (không phải "không có")', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes({ 'GET /repositories/42/commits/main/check-runs': { status: 403, body: { message: 'Resource not accessible by personal access token' } } })) });
    const r = await a.syncRepo('gh:42');
    assert.equal(r.checks, null, 'Pha 2: thiếu quyền => null, không phải [] (UI không được hiện "không có lỗi")');
    assert.ok(r.missingPermissions.includes('checks'));
    assert.match(r.incompleteReason, /thiếu quyền Checks/);
    assert.ok(r.items.length > 0);
  });
  test('hết hạn mức ở check-runs (403 + remaining 0) vẫn là lỗi 429 để thử lại, không bị nuốt', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes({ 'GET /repositories/42/commits/main/check-runs': { status: 403, body: {}, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1000000060' } } })), now: () => 1_000_000_000_000 });
    await assert.rejects(a.syncRepo('gh:42'), e => e.status === 429);
  });
  test('lỗi có status để sync phân loại: 404 mất quyền, 401, hết hạn mức 403 => 429 + retryAfter', async () => {
    const mk = routes => createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes), now: () => 1_000_000_000 });
    await assert.rejects(mk({}).syncRepo('gh:42'), e => e.status === 404);
    await assert.rejects(mk({ 'GET /repositories/42': { status: 401, body: {} } }).syncRepo('gh:42'), e => e.status === 401);
    await assert.rejects(mk({ 'GET /repositories/42': new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(1_000_000 + 30) } }) }).syncRepo('gh:42'),
      e => e.status === 429 && e.retryAfter === 30);
    await assert.rejects(mk({ 'GET /repositories/42': new Response('{}', { status: 403 }) }).syncRepo('gh:42'), e => e.status === 403, '403 thường = mất quyền');
    await assert.rejects(mk({ 'GET /repositories/42': new Response('{}', { status: 502, headers: { 'retry-after': '7' } }) }).syncRepo('gh:42'), e => e.status === 502 && e.retryAfter === 7);
  });
  test('mất mạng/timeout => lỗi có status để thử lại', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); } });
    await assert.rejects(a.syncRepo('gh:42'), e => e.status === 408);
  });
  test('id không phải GitHub thật (repo mock cũ) => 404, không gọi mạng', async () => {
    const f = fakeFetch(okRoutes());
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: f });
    await assert.rejects(a.syncRepo('gh:owner/meal-happy'), e => e.status === 404);
    assert.equal(f.calls.length, 0);
  });
  test('issueToItem: nhãn dạng chuỗi, size:N, nhãn tiếng Việt "bị chặn"', () => {
    const m = issueToItem('9');
    assert.equal(m({ number: 1, title: 'a', state: 'open', labels: ['size:3'] }).weight, 3);
    assert.equal(m({ number: 2, title: 'b', state: 'open', labels: [{ name: 'Bị chặn' }] }).state, 'blocked');
  });
});

describe('M8 GitHub App: JWT RS256 => installation token', () => {
  test('ký JWT đúng (iss = App ID, exp ≤ 10 phút), đổi lấy token, cache đến gần hết hạn', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-gh-'));
    try {
      const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
      const keyFile = join(dir, 'app.pem');
      writeFileSync(keyFile, privateKey.export({ type: 'pkcs1', format: 'pem' }));
      let jwt = null, minted = 0;
      const f = fakeFetch(okRoutes({
        'POST /app/installations/77/access_tokens': (u, init) => { minted++; jwt = init.headers.Authorization.slice(7); return { status: 201, body: { token: 'inst-tok', expires_at: '2099-01-01T00:00:00Z' } }; },
        'GET /installation/repositories': { total_count: 1, repositories: [REPO] }
      }));
      const a = createGitHubAdapter({ GITHUB_APP_ID: '123', GITHUB_INSTALLATION_ID: '77', GITHUB_APP_PRIVATE_KEY_PATH: keyFile }, { fetchImpl: f });
      assert.equal(a.name, 'github-app');
      assert.deepEqual((await a.repos()).map(r => r.provider_repo_id), ['gh:42']);
      await a.syncRepo('gh:42');
      assert.equal(minted, 1, 'token được cache');
      const [h, p, s] = jwt.split('.');
      assert.ok(createVerify('RSA-SHA256').update(h + '.' + p).verify(publicKey, Buffer.from(s, 'base64url')));
      const claims = JSON.parse(Buffer.from(p, 'base64url'));
      assert.equal(claims.iss, '123'); assert.ok(claims.exp - claims.iat <= 600);
      assert.ok(f.calls.filter(c => c.url.includes('/repositories/42')).every(c => c.init.headers.Authorization === 'Bearer inst-tok'));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('M8 tích hợp: API dùng adapter thật (fetch giả)', () => {
  test('nhập repo từ GitHub, gán dự án, đồng bộ => việc có nhãn + link issue; đã nghiệm thu không bị tụt khi sync lại', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-gh-'));
    const adapter = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(okRoutes()) });
    const { server, close } = await start({ env: { APP_MODE: 'test', PORT: '0' }, dbFile: join(dir, 'x.db'), seed: true, adapter });
    const base = 'http://127.0.0.1:' + server.address().port;
    try {
      const api = async (m, p, b, tok) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: b && JSON.stringify(b) }); return { status: r.status, json: await r.json().catch(() => null) }; };
      const tok = (await api('POST', '/api/admin/auth/login', { token: 'devorbit-owner-token' })).json.sessionId;
      const s0 = (await api('GET', '/api/admin/settings', null, tok)).json.github;
      assert.equal(s0.name, 'github-token'); assert.equal(s0.verified, false);
      const avail = (await api('POST', '/api/admin/repos/import', {}, tok)).json.available;
      assert.deepEqual(avail.map(r => r.provider_repo_id), ['gh:42', 'gh:43'], 'danh sách lấy từ GitHub, không phải mock');
      assert.equal((await api('POST', '/api/admin/repos/import', { only: ['gh:42'] }, tok)).status, 201);
      assert.equal((await api('POST', '/api/admin/repos/import', { only: ['gh:999'] }, tok)).status, 422);
      const repo = (await api('GET', '/api/admin/repos', null, tok)).json.find(r => r.provider_repo_id === 'gh:42');
      assert.equal(repo.is_private, 0);
      await api('POST', '/api/admin/repos/assign', { repoIds: [repo.id], projectId: 'p-happy' }, tok);
      const wait = async jobId => { for (let i = 0; i < 200; i++) { const j = (await api('GET', '/api/admin/jobs/' + jobId, null, tok)).json; if (!['queued', 'running', 'retrying'].includes(j.state)) return j; await new Promise(r => setTimeout(r, 10)); } };
      const j1 = await wait((await api('POST', `/api/admin/repos/${repo.id}/sync`, null, tok)).json.jobId);
      assert.equal(j1.state, 'success', j1.error);
      const items = (await api('GET', '/api/admin/projects/p-happy/items', null, tok)).json.board.flatMap(c => c.items);
      const two = items.find(i => i.id === 'gh-42-2');
      assert.deepEqual(two.labels, ['weight:5']); assert.equal(two.state, 'doing');
      assert.equal(items.find(i => i.id === 'gh-42-1').issue_ref, 'https://github.com/me/devorbit/issues/1');
      assert.equal(items.filter(i => i.id.startsWith('gh-42-')).length, 6);
      // Chủ nghiệm thu issue #4 (đã đóng) rồi đồng bộ lại: giữ accepted.
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(join(dir, 'x.db'));
      db.prepare("UPDATE work_item SET state = 'accepted', evidence = 'demo', reviewer = 'owner' WHERE id = 'gh-42-4'").run(); db.close();
      const j2 = await wait((await api('POST', `/api/admin/repos/${repo.id}/sync`, null, tok)).json.jobId);
      assert.equal(j2.state, 'success');
      const after = (await api('GET', '/api/admin/projects/p-happy/items', null, tok)).json.board.flatMap(c => c.items);
      assert.equal(after.find(i => i.id === 'gh-42-4').state, 'accepted');
      assert.equal(after.filter(i => i.id.startsWith('gh-42-')).length, 6, 'không nhân bản');
      const s1 = (await api('GET', '/api/admin/settings', null, tok)).json.github;
      assert.equal(s1.verified, true); assert.ok(s1.lastVerifiedAt);
      const ck = (await api('GET', '/api/admin/overview', null, tok)).json;
      assert.equal(ck.source.repos, 'github-token');
      assert.ok(ck.counts.ciFailure >= 1, 'check lint failure được lưu');
    } finally { await close(); rmSync(dir, { recursive: true, force: true }); }
  });
});
