// Kiểm thử scripts/release-watch.mjs (Pha 1.2): đọc HTML trang live hoặc DB chỉ đọc, đối chiếu GitHub Releases.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../packages/domain/schema.js';
import {
  extractProductMeta, loadProductsFromDb, compareProductRelease, releaseWatch, formatMarkdownReport
} from '../scripts/release-watch.mjs';

describe('release-watch: phân tích HTML, so sánh release và báo cáo', () => {
  test('extractProductMeta lấy đúng tên, repo GitHub, phiên bản live và bảng tải', () => {
    const html = `<html><body>
      <h1>PieWheel</h1>
      <a class="btn ghost" data-ev="source_click" href="https://github.com/owner/PieWheel-Windows">Mã nguồn</a>
      <section id="tai"><table><tr><td data-label="Phiên bản">2.9.2</td></tr></table></section>
      <ul>
        <li id="release-0"><strong>2.9.2</strong> · <time datetime="2026-12-13">13/12/2026</time> — Cập nhật</li>
        <li id="release-1"><strong>2.9.0</strong> · <time datetime="2026-12-10">10/12/2026</time> — Cũ</li>
      </ul></body></html>`;
    const meta = extractProductMeta(html, 'piewheel');
    assert.equal(meta.name, 'PieWheel');
    assert.equal(meta.repo, 'owner/PieWheel-Windows');
    assert.deepEqual(meta.liveVersions, ['2.9.2', '2.9.0']);
    assert.equal(meta.latestDate, '2026-12-13');
    assert.deepEqual(meta.downloads, [{ version: '2.9.2' }]);
  });

  test('compareProductRelease phân loại đúng new-release, download-lag, up-to-date và no-release', () => {
    const prod = { slug: 'app', name: 'App', repo: 'o/app', liveVersions: ['1.0.0'], latestDate: '2026-12-10', downloads: [{ version: '1.0.0' }] };
    const rNew = compareProductRelease(prod, [{ tag_name: 'v1.1.0', published_at: '2026-12-20T01:00:00Z', body: '- Tính năng A\n- Sửa lỗi B' }]);
    assert.equal(rNew.status, 'new-release');
    assert.deepEqual(rNew.highlights, ['Tính năng A', 'Sửa lỗi B']);
    assert.equal(rNew.downloadLag.lagged, true);

    const rLag = compareProductRelease({ ...prod, liveVersions: ['1.1.0', '1.0.0'], latestDate: '2026-12-20' },
      [{ tag_name: 'v1.1.0', published_at: '2026-12-20T01:00:00Z', body: '- A' }]);
    assert.equal(rLag.status, 'download-lag');
    assert.equal(rLag.downloadLag.latestRelease, '1.1.0');

    const rOk = compareProductRelease({ ...prod, liveVersions: ['1.1.0'], latestDate: '2026-12-20', downloads: [{ version: '1.1.0' }] },
      [{ tag_name: 'v1.1.0', published_at: '2026-12-20T01:00:00Z' }]);
    assert.equal(rOk.status, 'up-to-date');
    assert.equal(rOk.downloadLag, null);

    const rDraftOnly = compareProductRelease(prod, [
      { tag_name: 'v2.0.0', draft: true, published_at: '2026-12-24T01:00:00Z' },
      { tag_name: 'v2.0.0-rc.1', prerelease: true, published_at: '2026-12-24T02:00:00Z' }
    ]);
    assert.equal(rDraftOnly.status, 'no-release');

    const rSameDay = compareProductRelease(prod, [
      { tag_name: 'v1.1.0', published_at: '2026-12-20T01:00:00Z' },
      { tag_name: 'v1.1.1', published_at: '2026-12-20T05:00:00Z' }
    ]);
    assert.equal(rSameDay.latestRelease.version, '1.1.1');
  });

  test('releaseWatch quét từ trang live, bỏ qua /en/, xử lý 404/403 và xuất Markdown', async () => {
    const base = 'https://example.github.io/DevOrbit/';
    const routes = new Map([
      [base + 'sitemap.xml', { ok: true, status: 200, text: async () => `<urlset>
        <loc>${base}</loc>
        <loc>${base}p/alpha/</loc>
        <loc>${base}en/p/alpha/</loc>
        <loc>${base}p/private-app/</loc>
        <loc>${base}p/beta/</loc>
      </urlset>` }],
      [base + 'p/alpha/', { ok: true, status: 200, text: async () => `<h1>Alpha</h1><a data-ev="source_click" href="https://github.com/o/alpha">Src</a><li id="release-0"><strong>1.0</strong> · <time datetime="2026-12-01">01/12</time></li>` }],
      [base + 'p/private-app/', { ok: true, status: 200, text: async () => `<h1>Private</h1><p>No repo</p>` }],
      [base + 'p/beta/', { ok: true, status: 200, text: async () => `<h1>Beta</h1><a data-ev="source_click" href="https://github.com/o/beta">Src</a>` }],
      ['https://api.github.com/repos/o/alpha/releases?per_page=10', { ok: true, status: 200, json: async () => [{ tag_name: 'v1.2.0', published_at: '2026-12-24T18:00:00Z', body: '- Hỗ trợ Newsfeed' }] }],
      ['https://api.github.com/repos/o/beta/releases?per_page=10', { ok: false, status: 403, json: async () => ({}) }]
    ]);
    const seenHeaders = [];
    const fetchFn = async (url, opts) => {
      seenHeaders.push([url, opts?.headers?.authorization]);
      return routes.get(url) || { ok: false, status: 404, text: async () => '', json: async () => [] };
    };
    const report = await releaseWatch({ base, token: 'secret-tok', fetchFn });
    assert.equal(report.totalProducts, 3);
    assert.equal(report.checkedRepos, 2);
    assert.deepEqual(report.skippedPrivate, ['private-app']);
    assert.equal(report.newReleases.length, 1);
    assert.equal(report.newReleases[0].latestRelease.date, '2026-12-25', 'đổi sang giờ VN UTC+7');
    assert.deepEqual(report.rateLimited, ['o/beta']);
    assert.ok(seenHeaders.filter(([u]) => u.startsWith('https://api.github.com')).every(([, a]) => a === 'Bearer secret-tok'));
    assert.ok(seenHeaders.filter(([u]) => u.startsWith(base)).every(([, a]) => !a), 'không gửi token tới trang tĩnh');
    const md = formatMarkdownReport(report);
    assert.match(md, /Release mới sẵn sàng đưa lên Newsfeed/);
    assert.match(md, /v1\.2\.0/);
    assert.match(md, /o\/beta/);
  });

  test('loadProductsFromDb chỉ đọc bản published mới nhất của từng slug', () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-rw-'));
    const file = join(dir, 'd.db');
    try {
      const db = new DatabaseSync(file); migrate(db);
      const now = '2026-12-20T00:00:00Z';
      db.prepare("INSERT INTO owner(id, display_name) VALUES ('o1', 'Chủ')").run();
      db.prepare('INSERT INTO product_draft(owner_id,id,slug,content,created_at,updated_at) VALUES (?,?,?,?,?,?)')
        .run('o1', 'd1', 'tool', JSON.stringify({ name: 'Tool' }), now, now);
      db.prepare('INSERT INTO public_revision(owner_id,draft_id,id,revision,state,content,content_hash,published_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .run('o1', 'd1', 'r1', 1, 'published', JSON.stringify({ name: 'Tool', source: 'https://github.com/o/tool', changelog: [{ version: '1.0', date: '2026-12-10' }], downloads: [{ version: '1.0' }] }), 'h1', now, now);
      db.close();
      const list = loadProductsFromDb(file);
      assert.equal(list.length, 1);
      assert.equal(list[0].repo, 'o/tool');
      assert.deepEqual(list[0].liveVersions, ['1.0']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
