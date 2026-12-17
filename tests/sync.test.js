// DevOrbit · tests/sync.test.js · M6.2 đồng bộ bền vững (Q03)
// Adapter giả bơm lỗi theo kịch bản: 429 (có/không Retry-After), 5xx, timeout, mất quyền, đổi tên repo, chạy chồng.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../apps/api/store.js';
import { createSyncEngine } from '../apps/api/sync.js';

const O = 'owner-local';
const err = (status, extra = {}) => Object.assign(new Error('HTTP ' + status), { status, ...extra });
const ok = (over = {}) => ({
  repo: { name: 'meal-happy', lastSync: new Date().toISOString() },
  items: [{ id: 'gh-1', title: 'Việc từ nguồn', state: 'in-progress', weight: 3 }],
  checks: [{ sha: 'b'.repeat(40), name: 'ci', status: 'success', concludedAt: new Date().toISOString() }],
  cursor: 'c1', ...over
});
// script: mảng bước; mỗi bước là kết quả hoặc lỗi (Error) hoặc hàm async
function setup(script, opts = {}) {
  const store = openStore(':memory:', { seed: true });
  const calls = [], sleeps = [];
  const adapter = { async syncRepo(id, owner, ctx) { calls.push(ctx.attempt); const s = script[Math.min(calls.length - 1, script.length - 1)];
    const v = typeof s === 'function' ? await s() : s; if (v instanceof Error) throw v; return v; } };
  const engine = createSyncEngine(store, adapter, { retries: 3, retryBaseMs: 10, sleep: async ms => { sleeps.push(ms); }, ...opts });
  const done = async jobId => { for (let i = 0; i < 200; i++) { const j = engine.getJob(O, jobId); if (!['queued', 'running', 'retrying'].includes(j.state)) return j; await new Promise(r => setTimeout(r, 5)); } throw new Error('job treo'); };
  const count = () => store.db.prepare('SELECT COUNT(*) n FROM work_item WHERE owner_id = ?').get(O).n;
  return { store, db: store.db, engine, calls, sleeps, done, count };
}

describe('Q03 thử lại có giới hạn & tự phục hồi', () => {
  test('429 hai lần rồi thành công: tự phục hồi, tôn trọng Retry-After, xóa lỗi cũ', async () => {
    const t = setup([err(429, { retryAfter: 2 }), err(429), ok()]);
    const j = await t.done(t.engine.startSync(O, 'r-meal').jobId);
    assert.equal(j.state, 'success');
    assert.equal(j.error, null);
    assert.deepEqual(t.calls, [1, 2, 3]);
    assert.equal(t.sleeps[0], 2000);                      // Retry-After: 2 s
    assert.ok(t.sleeps[1] >= 20 && t.sleeps[1] < 30, String(t.sleeps[1])); // 10·2¹ + jitter < 10
  });
  test('429 mãi: dừng sau 4 lần, trạng thái throttled, dữ liệu cũ giữ nguyên', async () => {
    const t = setup([err(429)]);
    const before = t.count();
    const j = await t.done(t.engine.startSync(O, 'r-meal').jobId);
    assert.equal(j.state, 'throttled');
    assert.equal(t.calls.length, 4);
    assert.equal(t.count(), before);
    assert.ok(t.sleeps.every(ms => ms <= 30_000));
  });
  test('Retry-After quá lớn bị chặn trần 30 s', async () => {
    const t = setup([err(429, { retryAfter: 3600 }), ok()]);
    await t.done(t.engine.startSync(O, 'r-meal').jobId);
    assert.equal(t.sleeps[0], 30_000);
  });
  test('5xx và timeout được thử lại; hết lượt timeout => trạng thái timeout', async () => {
    const a = setup([err(502), err(503), ok()]);
    assert.equal((await a.done(a.engine.startSync(O, 'r-meal').jobId)).state, 'success');
    const to = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    const b = setup([to]);
    const j = await b.done(b.engine.startSync(O, 'r-meal').jobId);
    assert.equal(j.state, 'timeout');
    assert.equal(b.calls.length, 4);
  });
  test('403/404 mất quyền: KHÔNG thử lại, giữ dữ liệu cũ', async () => {
    for (const st of [403, 404]) {
      const t = setup([err(st)]);
      const before = t.count();
      const j = await t.done(t.engine.startSync(O, 'r-meal').jobId);
      assert.equal(j.state, 'permission-lost');
      assert.equal(t.calls.length, 1);
      assert.equal(t.count(), before);
    }
  });
  test('lỗi khác (400, lỗi lập trình) không thử lại', async () => {
    const t = setup([err(400)]);
    assert.equal((await t.done(t.engine.startSync(O, 'r-meal').jobId)).state, 'failed');
    assert.equal(t.calls.length, 1);
  });
  test('trong lúc chờ thử lại, job hiện "retrying" kèm lý do', async () => {
    let release; const gate = new Promise(r => { release = r; });
    const t = setup([err(429), ok()], { sleep: () => gate });
    const { jobId } = t.engine.startSync(O, 'r-meal');
    await new Promise(r => setTimeout(r, 20));
    const mid = t.engine.getJob(O, jobId);
    assert.equal(mid.state, 'retrying');
    assert.match(mid.error, /Lần 1\/4 lỗi \(429\)/);
    release();
    assert.equal((await t.done(jobId)).state, 'success');
  });
});

describe('Q03 không trùng, không mất chỉnh tay, đổi tên', () => {
  test('gọi đồng bộ lúc đang chạy: trả về cùng job, adapter chỉ chạy 1 lần', async () => {
    let release; const gate = new Promise(r => { release = r; });
    const t = setup([async () => { await gate; return ok(); }]);
    const a = t.engine.startSync(O, 'r-meal');
    const b = t.engine.startSync(O, 'r-meal');
    assert.equal(b.jobId, a.jobId);
    assert.equal(b.duplicate, true);
    release(); await t.done(a.jobId);
    assert.equal(t.calls.length, 1);
    assert.notEqual(t.engine.startSync(O, 'r-meal').jobId, a.jobId); // xong rồi thì chạy mới được
  });
  test('đồng bộ lặp lại: upsert theo ID, không nhân bản; giữ bằng chứng/người duyệt nhập tay', async () => {
    const t = setup([ok()]);
    await t.done(t.engine.startSync(O, 'r-meal').jobId);
    const n = t.count();
    t.db.prepare("UPDATE work_item SET evidence = 'chụp màn hình tay', reviewer = 'chủ' WHERE id = 'gh-1'").run();
    await t.done(t.engine.startSync(O, 'r-meal').jobId);
    assert.equal(t.count(), n);
    const it = t.db.prepare("SELECT * FROM work_item WHERE id = 'gh-1'").get();
    assert.equal(it.evidence, 'chụp màn hình tay');
    assert.equal(it.reviewer, 'chủ');
  });
  test('repo đổi tên ở nguồn: cập nhật tên, giữ id nội bộ và gán dự án', async () => {
    const t = setup([ok({ repo: { name: 'happy-meal-v2', lastSync: new Date().toISOString() } })]);
    await t.done(t.engine.startSync(O, 'r-meal').jobId);
    const r = t.db.prepare("SELECT r.id, r.name, pr.project_id FROM repository r JOIN project_repo pr ON pr.repo_id = r.id WHERE r.id = 'r-meal'").get();
    assert.deepEqual({ ...r }, { id: 'r-meal', name: 'happy-meal-v2', project_id: 'p-happy' });
  });
  test('check CI được lưu cả khi lần đồng bộ không có việc mới', async () => {
    const t = setup([ok({ items: [] })]);
    await t.done(t.engine.startSync(O, 'r-meal').jobId);
    assert.equal(t.db.prepare("SELECT COUNT(*) n FROM check_run WHERE repo_id = 'r-meal' AND sha = ?").get('b'.repeat(40)).n, 1);
  });
  test('dữ liệu cũ được báo rõ (stale), không giả là mới', async () => {
    const t = setup([ok({ stale: true })]);
    assert.equal((await t.done(t.engine.startSync(O, 'r-meal').jobId)).state, 'stale');
  });
});
