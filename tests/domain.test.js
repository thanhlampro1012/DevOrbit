import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  progress, scopeProgress, findCycle, cleanUrl, videoSourceOk,
  projectPublic, safeMarkdown, scanSecrets, releaseGate, normalize
} from '../packages/domain/rules.js';
import { migrate, migrations } from '../packages/domain/schema.js';
import { createMockGitHubAdapter, issueToItem } from '../packages/domain/adapters.js';

const accepted = { state: 'accepted', weight: 2, evidence: 'abc', reviewer: 'owner' };
const leaf = (over = {}) => ({ id: 'a', weight: 3, state: 'todo', parentId: null, ...over });

test('progress: bỏ việc hủy, floor phần trăm, cần bằng chứng + người nghiệm thu', () => {
  assert.equal(progress([]).percent, null);
  assert.equal(progress([accepted, { state: 'todo', weight: 3 }, { state: 'cancelled', weight: 10, evidence: 'x', reviewer: 'o' }]).percent, 40);
  assert.equal(progress([{ ...accepted, evidence: ' ' }]).percent, 0);
  assert.equal(progress([{ ...accepted, reviewer: '' }]).percent, 0);
  assert.throws(() => progress([{ weight: -1 }]), /Trọng số/);
  assert.equal(progress([...Array(100).fill(accepted), leaf({ weight: 1 })]).percent, 99);
});

test('scopeProgress: chỉ việc lá, loại hủy, lọc theo mốc, floor %', () => {
  const items = [
    leaf({ id: 'p1', weight: 10 }),
    leaf({ id: 'c1', weight: 4, parentId: 'p1', state: 'accepted', evidence: 'e', reviewer: 'o' }),
    leaf({ id: 'c2', weight: 2, parentId: 'p1' }),
    leaf({ id: 'x', weight: 6, state: 'cancelled', milestoneId: 'm2' }),
    leaf({ id: 'y', weight: 8, milestoneId: 'm2' })
  ];
  const all = scopeProgress(items);
  assert.equal(all.total, 14);   // c1 + c2 + y (p1, x không tính)
  assert.equal(all.accepted, 4);
  assert.equal(all.percent, 28); // floor(100*4/14)
  assert.equal(scopeProgress(items, { milestoneId: 'm2' }).percent, 0);   // chỉ y (x đã hủy)
  assert.equal(scopeProgress([leaf({ id: 'z', weight: 5, state: 'accepted', evidence: 'e', reviewer: 'o', milestoneId: 'm2' })]).percent, 100);
});

test('findCycle: chặn vòng 2-3 việc, không vòng thì trả về chuỗi rỗng', () => {
  assert.equal(findCycle([['a', 'b'], ['b', 'c']], 'c', 'a'), 'a → b → c');
  assert.equal(findCycle([['a', 'b'], ['b', 'c'], ['c', 'a']]), 'a → b → c');
  assert.equal(findCycle([['a', 'b']], 'b', 'a'), 'a → b');
  assert.equal(findCycle([['a', 'a']]), 'a');
  assert.equal(findCycle([['a', 'b'], ['b', 'c']]), '');
  assert.equal(findCycle([]), '');
});

test('cleanUrl: HTTPS, host đúng, không query/fragment/port/userinfo', () => {
  assert.equal(cleanUrl('https://a.example.org/x', ['a.example.org']), 'https://a.example.org/x');
  for (const u of ['javascript:x', 'http://example.org', 'https://example.org.evil.test', 'https://a@example.org', 'https://example.org/?token=a', 'https://example.org:8443/x'])
    assert.throws(() => cleanUrl(u, ['example.org']), /Liên kết/);
});

test('videoSourceOk: YouTube 11 ký tự (và idempotent youtube:<id>) hoặc MP4/WebM HTTPS', () => {
  assert.equal(videoSourceOk('abcdefghijk', ['example.org']), 'youtube:abcdefghijk');
  assert.equal(videoSourceOk('youtube:abcdefghijk', ['example.org']), 'youtube:abcdefghijk');
  assert.equal(videoSourceOk('https://example.org/v.mp4', ['example.org']), 'https://example.org/v.mp4');
  assert.throws(() => videoSourceOk('<iframe>', ['example.org']), /Video/);
  assert.throws(() => videoSourceOk('https://example.org/v.png', ['example.org']), /Video/);
});

test('projectPublic: ẩn nháp/mẫu/chưa duyệt, chặn slug trùng, không rò trường nội bộ', () => {
  const sample = { name: 'Tên <b>mẫu</b>', slug: 'a-b', category: 'Web', summary: 'Mở thử', body: 'Mẫu', features: ['A'], state: 'published', approved: true, sample: false, repo: 'INTERNAL-ONLY', notes: 'DO-NOT-SHIP' };
  assert.deepEqual(projectPublic([{ state: 'draft' }, { state: 'withdrawn' }, { approved: false }, { sample: true }, { sample: undefined }].map(x => ({ ...sample, ...x }))), []);
  const [p] = projectPublic([sample]);
  assert.ok(!('notes' in p) && !('repo' in p));
  assert.throws(() => projectPublic([sample, sample]), /Slug/);
  assert.throws(() => projectPublic([{ ...sample, slug: '../abc' }]), /Slug/);
  assert.throws(() => projectPublic([{ ...sample, video: 'https://example.org/evil.png' }], ['example.org']), /Video/);
  assert.throws(() => projectPublic([{ ...sample, changelog: [{ date: '2026-02-30', notes: 'Ngày không có thật' }] }]), /Ngày/);
});

test('safeMarkdown: bỏ tag HTML (mở và đóng), giữ định dạng an toàn, link ngoài host bị chặn', () => {
  const html = safeMarkdown('<script>alert(1)</script>\n## Tiêu đề\n- mục **a**\n[x](https://evil.org)\n[y](https://ok.org)', { hosts: ['ok.org'] });
  assert.ok(!/<\/?script/i.test(html));
  assert.ok(html.includes('<h2>Tiêu đề</h2>'));
  assert.ok(html.includes('<li>mục <strong>a</strong></li>'));
  assert.ok(!html.includes('evil.org') && html.includes('https://ok.org'));
  const raw = safeMarkdown('<img src=x onerror=alert(1)>');
  assert.ok(!raw.includes('<img') && !raw.includes('onerror'));
});

test('scanSecrets: phát hiện chuỗi mồi, không dính chuỗi bình thường', () => {
  assert.ok(scanSecrets('-----BEGIN RSA PRIVATE KEY-----').includes('private_key'));
  assert.ok(scanSecrets('INTERNAL-ONLY fixture').includes('fixture_marker'));
  assert.ok(scanSecrets('ghp_' + 'a'.repeat(20)).includes('github_token'));
  assert.ok(scanSecrets('github_pat_' + 'A'.repeat(22) + '_' + 'B'.repeat(59)).includes('github_token'));
  assert.ok(scanSecrets('sk-proj-' + 'x'.repeat(24)).includes('openai_key'));
  assert.ok(scanSecrets('const secret = "abcdefghijklmnopqrstuvwxyz"').includes('secret_field'));
  assert.deepEqual(scanSecrets('Một câu bình thường về dự án'), []);
});

test('releaseGate: chặn khi P0/P1, CI không đạt, test skip, thiếu quyền, asset hỏng; tách blockers vs unverified', () => {
  const ok = releaseGate({ openCriticalBugs: 0, ciStatus: 'success', skippedTests: 0, missingPermissions: [], assets: [{ state: 'verified' }] });
  assert.ok(ok.ok && ok.state === 'ready' && ok.blockers.length === 0 && ok.unverified.length === 0);
  const bad = releaseGate({ openCriticalBugs: 1, ciStatus: 'failure', skippedTests: 2, missingPermissions: ['checks'], assets: [{ state: 'broken' }] });
  assert.equal(bad.ok, false);
  assert.equal(bad.state, 'blocked');
  assert.equal(bad.blockers.length, 4);
  assert.equal(bad.unverified.length, 1);
  assert.equal(bad.reasons.length, 5); // mỗi loại thiếu một lý do riêng
  const unv = releaseGate({ openCriticalBugs: 0, ciStatus: 'success', skippedTests: 0, missingPermissions: ['Dependabot alerts'], assets: [] });
  assert.equal(unv.ok, false);
  assert.equal(unv.state, 'unverified');
  assert.equal(unv.blockers.length, 0);
  assert.equal(unv.unverified.length, 1);
});

test('normalize: tìm không dấu', () => {
  assert.equal(normalize('Tiếng Việt Có Dấu'), 'tieng viet co dau');
  assert.equal(normalize('HÀ Nội'), 'ha noi');
});

test('schema: migrate lên, có đường lui về 1, lên lại', () => {
  const db = new DatabaseSync(':memory:');
  const from = migrate(db);
  assert.equal(from, 0);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, migrations.length);
  assert.ok(db.prepare('PRAGMA table_info(project)').all().some(c => c.name === 'data_source'));
  db.exec('INSERT INTO project(owner_id,id,name,created_at,updated_at) VALUES(\'o\',\'p1\',\'X\',\'2026-01-01\',\'2026-01-01\')');
  assert.equal(db.prepare('SELECT data_source FROM project').get().data_source, null);
  for (const m of [...migrations].reverse()) { m.down(db); db.exec(`PRAGMA user_version = ${m.version - 1}`); }
  assert.throws(() => db.prepare('SELECT data_source FROM project').all());
  for (const m of migrations) { m.up(db); db.exec(`PRAGMA user_version = ${m.version}`); }
  db.close();
});

test('adapter mock: trả item theo repo, cursor tăng, stale giảm dần; repo lạ báo lỗi', async () => {
  const a = createMockGitHubAdapter();
  const r1 = await a.syncRepo('gh:owner/meal-happy');
  assert.equal(r1.stale, true);
  assert.ok(r1.items.length > 0);
  assert.equal(r1.items.every(i => i.id.startsWith('mock-meal-happy-')), true);
  const r2 = await a.syncRepo('gh:owner/meal-happy');
  assert.equal(r2.stale, false);
  assert.ok(a.repos().length === 3);
  await assert.rejects(a.syncRepo('gh:owner/khong-ton-tai'), /không tồn tại/);
  const mapped = issueToItem(1)({ number: 7, title: 'Fix', state: 'open', labels: ['weight:99'] });
  assert.equal(mapped.weight, 13);
});
