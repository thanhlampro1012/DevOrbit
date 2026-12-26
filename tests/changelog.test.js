// Nhật ký tự cập nhật: GitHub Releases => bản nháp (không tự duyệt), commit chỉ là gợi ý.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../packages/domain/schema.js';
import { repoOf, releaseRepoOf, compareVersion, plainText, vnIsoDate, releaseEntry, releaseHighlights, compareDownloads, downloadVersionLag, mergeChangelog, syncChangelog, githubClient } from '../apps/ops/changelog.js';

describe('changelog: chuyển release thành mục changelog', () => {
  test('repoOf chỉ nhận github.com/<chủ>/<repo>', () => {
    assert.equal(repoOf('https://github.com/a-b/Repo.Name'), 'a-b/Repo.Name');
    assert.equal(repoOf('https://github.com/a/r.git'), 'a/r');
    for (const s of ['', 'http://github.com/a/r', 'https://gitlab.com/a/r', 'https://github.com/a/r/issues', 'https://github.com/a'])
      assert.equal(repoOf(s), null, s);
  });
  test('plainText bỏ markdown, thẻ HTML, ký tự điều khiển; cắt theo từ', () => {
    assert.equal(plainText('## **Sửa** `lỗi` [xem](https://x) <script>x</script>\u0007'), 'Sửa lỗi xem x');
    const long = plainText('từ '.repeat(200), 50);
    assert.ok(long.length <= 50 && long.endsWith('…'), long);
  });
  test('releaseEntry: bỏ tiền tố v, lấy gạch đầu dòng; bỏ qua bản nháp / tag lạ', () => {
    assert.deepEqual(releaseEntry({ tag_name: 'v2.9.2', published_at: '2026-12-13T01:00:00Z', name: 'PieWheel v2.9.2', body: '## Có gì mới\n- Sửa **cập nhật**\n- Studio vừa DPI cao\ntext' }),
      { version: '2.9.2', date: '2026-12-13', notes: 'Sửa cập nhật; Studio vừa DPI cao' });
    assert.equal(releaseEntry({ tag_name: 'v1.0', published_at: '2026-01-01T00:00:00Z', name: 'Bản mùa đông', body: '' }).notes, 'Bản mùa đông');
    assert.equal(releaseEntry({ tag_name: 'v1.1', published_at: '2026-01-01T00:00:00Z', name: 'v1.1', body: '' }).notes, 'Phát hành 1.1.');
    assert.equal(releaseEntry({ tag_name: 'v2.7.0', published_at: '2026-12-11T00:00:00Z', name: 'v2.7.0', body: '**Full Changelog**: https://github.com/o/r/compare/v2.6.0...v2.7.0' }).notes, 'Phát hành 2.7.0.');
    assert.equal(releaseEntry({ tag_name: 'v3', published_at: '2026-12-11T00:00:00Z', body: "## What's Changed\n* Fix by @a in https://github.com/o/r/pull/1\n- Thêm chế độ tối https://x.org" }).notes, 'Thêm chế độ tối');
    assert.equal(releaseEntry({ tag_name: 'v1', published_at: '2026-01-01', draft: true }), null);
    assert.equal(releaseEntry({ tag_name: 'v1-rc.1', published_at: '2026-01-01', prerelease: true }), null);
    assert.deepEqual(releaseHighlights({ tag_name: 'v1-rc.1', prerelease: true, body: '- Beta' }), []);
    assert.equal(releaseEntry({ tag_name: '"><img>', published_at: '2026-01-01' }), null);
  });
  test('mergeChangelog giữ mục cũ (kể cả ghi chú chủ đã viết), thêm bản mới, mới nhất trước, tối đa 10', () => {
    const old = [{ version: '2.9.2', date: '2026-12-12', notes: 'Chủ viết' }, { date: '2026-12-20', notes: 'Bản web' }];
    const { changelog, added } = mergeChangelog(old, [{ version: '2.9.2', date: '2026-12-13', notes: 'x' }, { version: '3.0.0', date: '2026-12-25', notes: 'Mới' }]);
    assert.deepEqual(added.map(a => a.version), ['3.0.0']);
    assert.deepEqual(changelog.map(c => c.notes), ['Mới', 'Bản web', 'Chủ viết']);
    const many = Array.from({ length: 12 }, (_, i) => ({ version: '1.' + i, date: `2026-01-${String(i + 1).padStart(2, '0')}`, notes: 'n' }));
    assert.deepEqual(mergeChangelog([], many).added.map(a => a.version), ['1.11', '1.10', '1.9'], 'trống => chỉ 3 bản gần nhất');
    assert.deepEqual(mergeChangelog([{ version: '1.5', date: '2026-01-06', notes: 'n' }], many).added.length, 6, 'không lấp lịch sử cũ hơn mục mới nhất');
    const ten = Array.from({ length: 12 }, (_, i) => ({ date: `2026-02-${String(i + 1).padStart(2, '0')}`, notes: 'n' }));
    assert.equal(mergeChangelog(ten, []).changelog.length, 10);
  });
  test('vnIsoDate đổi giờ UTC sang lịch Việt Nam (UTC+7); releaseHighlights & downloadVersionLag', () => {
    assert.equal(vnIsoDate('2026-12-18T18:30:00Z'), '2026-12-19');
    assert.equal(vnIsoDate('2026-12-19T02:00:00Z'), '2026-12-19');
    assert.equal(vnIsoDate('2026-12-19'), '2026-12-19');
    assert.equal(vnIsoDate('not-a-date'), '');
    assert.equal(releaseEntry({ tag_name: 'v1.2.0', published_at: '2026-12-18T19:00:00Z', body: '- Sửa lỗi' }).date, '2026-12-19');
    assert.deepEqual(releaseHighlights({ tag_name: 'v2.0', body: "## What's Changed\n- Thêm **Newsfeed**\n- Tối ưu `canvas`\n* Cải thiện a11y\n- Dòng thứ 4" }),
      ['Thêm Newsfeed', 'Tối ưu canvas', 'Cải thiện a11y']);
    assert.deepEqual(downloadVersionLag([{ version: '2.9.2' }], 'v3.0.0'),
      { latestRelease: '3.0.0', downloadVersions: ['2.9.2'], lagged: true });
    assert.equal(downloadVersionLag([{ version: 'v3.0.0' }], '3.0.0'), null);
    assert.equal(downloadVersionLag([], '3.0.0'), null);
    // Không che tệp cũ hơn khi tệp khác đã khớp, và không gắn nhầm lag cho tệp mới hơn tag.
    assert.deepEqual(downloadVersionLag([{ version: '2.0', os: 'windows' }, { version: '1.0', os: 'macos' }], '2.0'),
      { latestRelease: '2.0', downloadVersions: ['1.0'], lagged: true });
    assert.equal(downloadVersionLag([{ version: '2.1' }], '2.0'), null);
    const cmp = compareDownloads([
      { version: '2.0.0', os: 'windows', arch: 'x64', channel: 'stable', url: 'https://github.com/o/app/releases/download/v2.0.0/a.exe' },
      { version: '1.0.0', os: 'macos', arch: 'arm64', channel: 'stable', url: 'https://github.com/o/DevOrbit/releases/download/app-v1.0.0/a.dmg' },
      { version: '2.1.0-rc.1', os: 'windows', arch: 'arm64', channel: 'beta' },
      { version: 'nightly', os: 'linux', arch: 'x64', channel: 'beta' }
    ], 'v2.0.0');
    assert.equal(cmp.matched.length, 1);
    assert.equal(cmp.lagged.length, 1);
    assert.equal(cmp.lagged[0].os, 'macos');
    assert.equal(cmp.lagged[0].releaseRepo, 'o/DevOrbit');
    assert.equal(cmp.ahead.length, 1);
    assert.equal(cmp.ahead[0].version, '2.1.0-rc.1');
    assert.equal(cmp.different.length, 1);
    assert.deepEqual(cmp.distributionRepos, ['o/app', 'o/DevOrbit']);
    assert.equal(releaseRepoOf('https://github.com/a/b/releases/download/v1.0/f.zip'), 'a/b');
    assert.equal(releaseRepoOf('https://dl.example.org/f.zip'), null);
    assert.equal(compareVersion('2.0', '2.0.0'), 0);
    assert.equal(compareVersion('2.10.0', '2.9.2'), 1);
    assert.equal(compareVersion('1.1.0-rc.1', '1.1.0'), -1);
    assert.equal(compareVersion('1.1.0-rc.2', '1.1.0-rc.1'), 1);
    assert.equal(compareVersion('nightly', '2.0.0'), null);
  });
});

describe('changelog: chạy trên DB', () => {
  const setup = () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-cl-'));
    const file = join(dir, 'd.db');
    const db = new DatabaseSync(file); migrate(db);
    const now = '2026-12-01T00:00:00Z';
    db.prepare("INSERT INTO owner(id, display_name) VALUES ('o1', 'Chủ')").run();
    const add = (id, slug, content) => db.prepare('INSERT INTO product_draft(owner_id,id,slug,content,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('o1', id, slug, JSON.stringify(content), now, now);
    add('d1', 'cong-cu', { slug: 'cong-cu', source: 'https://github.com/o/tool', downloads: [{ version: '1.0.0' }], changelog: [{ version: '1.0.0', date: '2026-11-01', notes: 'Cũ' }] });
    add('d2', 'rieng', { slug: 'rieng', changelog: [] });
    db.close();
    return { dir, file };
  };
  const gh = {
    calls: [],
    async releases(repo) { this.calls.push(repo); return [{ tag_name: 'v1.1.0', published_at: '2026-12-10T00:00:00Z', name: 'v1.1.0', body: '- Thêm tính năng' }, { tag_name: 'v1.0.0', published_at: '2026-11-01T00:00:00Z' }]; },
    async commits() { return [{ commit: { author: { date: '2026-12-11T00:00:00Z' }, message: 'fix: sửa lỗi lưu\n\nchi tiết' } }, { commit: { author: { date: '2026-12-11T00:00:00Z' }, message: 'Merge pull request #1' } }]; }
  };
  test('chạy thử không ghi; --apply ghi bản nháp + revision + kiểm toán; repo không có source bị bỏ qua', async () => {
    const { dir, file } = setup();
    try {
      const dry = await syncChangelog({ dbFile: file, gh });
      assert.equal(dry.applied, false);
      assert.deepEqual(dry.products.map(p => p.slug), ['cong-cu']);
      assert.deepEqual(dry.products[0].newReleases, [{ version: '1.1.0', date: '2026-12-10', notes: 'Thêm tính năng' }]);
      assert.deepEqual(dry.products[0].newsfeedHighlights, ['Thêm tính năng']);
      assert.deepEqual(dry.products[0].downloadLag, { latestRelease: '1.1.0', downloadVersions: ['1.0.0'], lagged: true });
      assert.deepEqual(dry.products[0].commitSuggestions, [{ date: '2026-12-11', msg: 'fix: sửa lỗi lưu' }]);
      let db = new DatabaseSync(file);
      assert.equal(db.prepare("SELECT revision FROM product_draft WHERE id='d1'").get().revision, 1);
      db.close();
      await syncChangelog({ dbFile: file, gh, apply: true });
      db = new DatabaseSync(file);
      const row = db.prepare("SELECT revision, content FROM product_draft WHERE id='d1'").get();
      assert.equal(row.revision, 2);
      assert.deepEqual(JSON.parse(row.content).changelog.map(c => c.version), ['1.1.0', '1.0.0']);
      assert.equal(db.prepare("SELECT count(*) n FROM audit_event WHERE action='draft.changelog-sync'").get().n, 1);
      assert.equal(db.prepare("SELECT count(*) n FROM public_revision").get().n, 0, 'không tự duyệt');
      db.close();
      await syncChangelog({ dbFile: file, gh, apply: true }); // lần 2: không có gì mới => không tăng revision
      db = new DatabaseSync(file);
      assert.equal(db.prepare("SELECT revision FROM product_draft WHERE id='d1'").get().revision, 2);
      db.close();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('githubClient: 404 => rỗng, lỗi khác báo rõ, token chỉ nằm trong header', async () => {
    const seen = [];
    const mk = status => githubClient({ token: 'tok', fetchImpl: async (url, o) => { seen.push([url, o.headers.authorization]); return { status, json: async () => [{ x: 1 }] }; } });
    assert.deepEqual(await mk(404).releases('o/r'), []);
    await assert.rejects(mk(500).releases('o/r'), /GitHub 500/);
    assert.deepEqual(await mk(200).commits('o/r', '2026-01-02T00:00:00.000Z'), [{ x: 1 }]);
    assert.ok(seen.every(([u, a]) => !u.includes('tok') && a === 'Bearer tok'));
  });
});
