// DevOrbit · tests/contract.test.js · Pha 2: MỘT bộ kiểm hợp đồng cho cả adapter mock và adapter GitHub thật (fetch giả,
// không gọi mạng). Đủ dữ liệu cho Quality: issues, check-runs, commits, PR, releases/assets, Dependabot alerts; phân trang
// (Link rel="next"), cờ truncated khi chạm trần trang, null + missingPermissions khi thiếu quyền (không phải "không có").
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createMockGitHubAdapter, createGitHubAdapter, paginate } from '../packages/domain/adapters.js';

const API = 'https://api.github.com';
const REPO = { id: 42, name: 'devorbit', html_url: 'https://github.com/me/devorbit', private: true, default_branch: 'main' };
const SHA = n => String(n).repeat(40).slice(0, 40);
const routes = (over = {}) => ({
  'GET /repositories/42': REPO,
  'GET /user/repos': [REPO],
  'GET /repositories/42/issues': [{ number: 1, title: 'Việc', state: 'open', labels: [] }, { number: 2, title: 'PR', state: 'open', pull_request: {}, labels: [] }],
  'GET /repositories/42/commits/main/check-runs': { check_runs: [{ head_sha: SHA(1), name: 'test', status: 'completed', conclusion: 'success', completed_at: '2026-12-16T00:00:00Z' }] },
  'GET /repositories/42/commits': [
    { sha: SHA(1), commit: { message: 'Sửa lỗi\n\nthân commit dài không lưu', author: { name: 'Lâm', date: '2026-12-16T02:00:00Z' } } },
    { sha: SHA(2), commit: { message: 'x\u0000<b>' + 'a'.repeat(300), author: { name: 'Lâm', date: '2026-12-15T02:00:00Z' } } }
  ],
  'GET /repositories/42/pulls': [
    { number: 7, title: 'Thêm Quality', state: 'closed', merged_at: '2026-12-16T03:00:00Z', head: { sha: SHA(3) }, html_url: 'https://github.com/me/devorbit/pull/7', updated_at: '2026-12-16T03:00:00Z' },
    { number: 6, title: 'Cũ', state: 'open', merged_at: null, head: { sha: SHA(4) }, html_url: 'https://github.com/me/devorbit/pull/6', updated_at: '2026-12-01T00:00:00Z' }
  ],
  'GET /repositories/42/releases': [
    { tag_name: 'v1.0.0', prerelease: false, draft: false, published_at: '2026-12-10T00:00:00Z', assets: [
      { id: 900, name: 'app.zip', size: 2048, browser_download_url: 'https://github.com/me/devorbit/releases/download/v1.0.0/app.zip', digest: 'sha256:' + 'ab'.repeat(32) },
      { id: 901, name: 'app.exe', size: 4096, browser_download_url: 'https://github.com/me/devorbit/releases/download/v1.0.0/app.exe' }] },
    { tag_name: 'v1.1.0-draft', draft: true, assets: [] }
  ],
  'GET /repositories/42/dependabot/alerts': [
    { number: 3, html_url: 'https://github.com/me/devorbit/security/dependabot/3', dependency: { package: { name: 'lodash' } }, security_advisory: { severity: 'high', summary: 'Prototype pollution' } }
  ],
  ...over
});
function fakeFetch(map) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (init.signal?.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
    const u = new URL(url);
    const h = map[(init.method || 'GET') + ' ' + u.pathname];
    if (!h) return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    const r = typeof h === 'function' ? h(u, init) : h;
    if (r instanceof Response) return r;
    return new Response(JSON.stringify(r.body ?? r), { status: r.status || 200, headers: r.headers || {} });
  };
  fn.calls = calls;
  return fn;
}

// Hai "nhà cung cấp" cùng chạy một bộ kiểm. Mỗi cái cho biết cách tạo adapter đủ quyền / thiếu quyền / có nhiều trang.
const providers = {
  mock: {
    full: () => ({ a: createMockGitHubAdapter(), id: 'gh:owner/meal-happy' }),
    restricted: () => ({ a: createMockGitHubAdapter(), id: 'gh:owner/desktop-pet', missing: ['checks', 'dependabot_alerts'] }),
    paged: (maxPages) => ({ a: createMockGitHubAdapter({ pageSize: 1, maxPages }), id: 'gh:owner/meal-happy' })
  },
  github: {
    full: () => ({ a: createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes()) }), id: 'gh:42' }),
    restricted: () => {
      const deny = { status: 403, body: { message: 'Resource not accessible by personal access token' } };
      return { a: createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes({ 'GET /repositories/42/commits/main/check-runs': deny, 'GET /repositories/42/dependabot/alerts': deny })) }), id: 'gh:42', missing: ['checks', 'dependabot_alerts'] };
    },
    paged: (maxPages) => {
      // commits: 3 trang, mỗi trang 1 commit, nối bằng Link rel="next".
      const page = (u) => {
        const p = Number(u.searchParams.get('page') || 1);
        const next = p < 3 ? { link: `<${API}/repositories/42/commits?page=${p + 1}&per_page=100>; rel="next"` } : {};
        return { body: [{ sha: SHA(p), commit: { message: 'c' + p, author: { name: 'x', date: '2026-12-1' + p + 'T00:00:00Z' } } }], headers: next };
      };
      return { a: createGitHubAdapter({ GITHUB_TOKEN: 't', GITHUB_MAX_PAGES: String(maxPages) }, { fetchImpl: fakeFetch(routes({ 'GET /repositories/42/commits': page })) }), id: 'gh:42' };
    }
  }
};

const isArrOrNull = v => v === null || Array.isArray(v);

for (const [name, p] of Object.entries(providers)) {
  describe(`hợp đồng adapter · ${name}`, () => {
    test('hình dạng kết quả: đủ loại dữ liệu cho Quality, mỗi loại là mảng hoặc null', async () => {
      const { a, id } = p.full();
      assert.ok(Array.isArray(await a.repos()));
      const r = await a.syncRepo(id, 'owner-local', {});
      for (const k of ['items', 'checks', 'commits', 'pulls', 'releases', 'alerts']) assert.ok(isArrOrNull(r[k]), k);
      assert.ok(Array.isArray(r.missingPermissions));
      assert.equal(typeof r.truncated, 'boolean');
      assert.ok(Array.isArray(r.truncatedParts));
      assert.ok(r.incompleteReason === null || typeof r.incompleteReason === 'string');
      assert.ok(r.cursor && r.repo?.lastSync);
      // Đủ quyền: không thiếu gì, không bị cắt, mọi loại đều có dữ liệu thật.
      assert.deepEqual(r.missingPermissions, []);
      assert.equal(r.truncated, false);
      assert.equal(r.incompleteReason, null);
      for (const k of ['checks', 'commits', 'pulls', 'releases', 'alerts']) assert.ok(r[k].length >= 1, k + ' có dữ liệu');
    });
    test('từng mục đúng trường: commit, PR, release + asset, alert, check', async () => {
      const { a, id } = p.full();
      const r = await a.syncRepo(id, 'owner-local', {});
      for (const c of r.commits) { assert.match(c.sha, /^[0-9a-f]{40}$/); assert.equal(typeof c.msg, 'string'); assert.ok(!c.msg.includes('\n')); assert.ok(c.ts); }
      for (const pr of r.pulls) { assert.ok(Number.isInteger(pr.number)); assert.ok(['open', 'closed', 'merged'].includes(pr.state)); assert.ok('headSha' in pr && 'url' in pr && 'updatedAt' in pr); }
      for (const rel of r.releases) {
        assert.ok(rel.tag); assert.ok(['stable', 'prerelease'].includes(rel.channel)); assert.ok(Array.isArray(rel.assets));
        for (const as of rel.assets) { assert.ok(as.id && as.name); assert.ok(as.sha256 === null || /^[0-9a-f]{64}$/.test(as.sha256)); }
      }
      for (const al of r.alerts) { assert.ok(al.id && al.pkg && al.severity); assert.equal(al.state, 'open'); }
      for (const ck of r.checks) assert.ok(['success', 'failure', 'pending'].includes(ck.status));
    });
    test('thiếu quyền: loại đó = null (không phải []), missingPermissions + incompleteReason nói rõ, phần còn lại vẫn đồng bộ', async () => {
      const { a, id, missing } = p.restricted();
      const r = await a.syncRepo(id, 'owner-local', {});
      assert.equal(r.checks, null);
      assert.equal(r.alerts, null);
      assert.deepEqual([...r.missingPermissions].sort(), [...missing].sort());
      assert.match(r.incompleteReason, /thiếu quyền .*Checks/);
      assert.match(r.incompleteReason, /Dependabot alerts/);
      assert.ok(Array.isArray(r.commits) && Array.isArray(r.items));
    });
    test('phân trang: đủ trang => đầy đủ; chạm trần => truncated + truncatedParts, không giả là đủ', async () => {
      const all = await p.paged(10).a.syncRepo(p.paged(10).id, 'owner-local', {});
      assert.equal(all.truncated, false);
      const { a, id } = p.paged(1);
      const cut = await a.syncRepo(id, 'owner-local', {});
      assert.equal(cut.truncated, true);
      assert.ok(cut.truncatedParts.length >= 1);
      assert.match(cut.incompleteReason, /bị cắt.*GITHUB_MAX_PAGES/);
      assert.ok(cut.commits.length < all.commits.length || cut.items.length < all.items.length);
    });
    test('repo không tồn tại / mất quyền => lỗi có status 404 (sync phân loại permission-lost)', async () => {
      const { a } = p.full();
      await assert.rejects(a.syncRepo(name === 'mock' ? 'gh:owner/khong-co' : 'gh:4040', 'owner-local', {}), e => e.status === 404);
    });
    test('hủy (signal đã abort) => AbortError, không trả dữ liệu', async () => {
      const { a, id } = p.full();
      const ac = new AbortController(); ac.abort();
      await assert.rejects(a.syncRepo(id, 'owner-local', { signal: ac.signal }), e => e.name === 'AbortError');
    });
  });
}

describe('adapter GitHub thật: chi tiết endpoint mới', () => {
  test('commits/PR/releases/alerts: ánh xạ đúng, làm sạch dữ liệu không tin cậy, bỏ release nháp, digest => sha256', async () => {
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes()) });
    const r = await a.syncRepo('gh:42');
    assert.deepEqual(r.commits.map(c => c.msg.slice(0, 7)), ['Sửa lỗi', 'x <b>aa']);
    assert.equal(r.commits[1].msg.length, 200, 'cắt 200 ký tự, bỏ ký tự điều khiển');
    assert.ok(!r.commits[0].msg.includes('thân commit'), 'chỉ dòng đầu của message');
    assert.deepEqual(r.pulls.map(x => [x.number, x.state]), [[7, 'merged'], [6, 'open']]);
    assert.deepEqual(r.releases.map(x => x.tag), ['v1.0.0'], 'release nháp không lấy');
    assert.deepEqual(r.releases[0].assets.map(x => [x.id, x.sha256]), [['gh-asset-900', 'ab'.repeat(32)], ['gh-asset-901', null]]);
    assert.deepEqual(r.alerts.map(x => [x.id, x.pkg, x.severity]), [['gh-42-alert-3', 'lodash', 'high']]);
  });
  test('watermark: since đi vào issues + commits; PR dừng sớm khi qua watermark; chỉ GET', async () => {
    const f = fakeFetch(routes());
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: f });
    const r = await a.syncRepo('gh:42', 'o', { since: '2026-12-10T00:00:00Z' });
    const url = part => f.calls.map(c => new URL(c.url)).find(u => u.pathname === '/repositories/42/' + part);
    assert.equal(url('issues').searchParams.get('since'), '2026-12-10T00:00:00Z');
    assert.equal(url('commits').searchParams.get('since'), '2026-12-10T00:00:00Z');
    assert.deepEqual(r.pulls.map(x => x.number), [7], 'PR #6 cập nhật trước watermark => không lấy lại');
    assert.ok(f.calls.every(c => (c.init.method || 'GET') === 'GET'));
  });
  test('Link rel="next" được theo; hết trần trang mà còn next => truncated', async () => {
    const { a } = providers.github.paged(2);
    const r = await a.syncRepo('gh:42');
    assert.equal(r.commits.length, 2);
    assert.deepEqual(r.truncatedParts, ['commits']);
  });
  test('repo rỗng (409) => [] (không phải thiếu quyền); hết hạn mức (403 + remaining 0) => 429 để thử lại', async () => {
    const empty = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes({ 'GET /repositories/42/commits': { status: 409, body: { message: 'Git Repository is empty.' } } })) });
    const r = await empty.syncRepo('gh:42');
    assert.deepEqual(r.commits, []);
    assert.ok(!r.missingPermissions.includes('contents'));
    const limited = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes({ 'GET /repositories/42/pulls': { status: 403, body: {}, headers: { 'x-ratelimit-remaining': '0' } } })) });
    await assert.rejects(limited.syncRepo('gh:42'), e => e.status === 429);
  });
  test('thiếu quyền Contents (403 commits + releases) => một mục "contents", không lặp', async () => {
    const deny = { status: 403, body: {} };
    const a = createGitHubAdapter({ GITHUB_TOKEN: 't' }, { fetchImpl: fakeFetch(routes({ 'GET /repositories/42/commits': deny, 'GET /repositories/42/releases': deny })) });
    const r = await a.syncRepo('gh:42');
    assert.equal(r.commits, null); assert.equal(r.releases, null);
    assert.deepEqual(r.missingPermissions, ['contents']);
  });
  test('paginate(): cắt đúng trần, báo truncated', () => {
    assert.deepEqual(paginate([1, 2, 3], { pageSize: 1, maxPages: 2 }), { list: [1, 2], truncated: true });
    assert.deepEqual(paginate([1, 2], { pageSize: 1, maxPages: 2 }), { list: [1, 2], truncated: false });
  });
});
