// Kiểm thử scripts/release-watch.mjs (Pha 1.2): đọc HTML trang live (từ renderer thật VI/EN) hoặc DB chỉ đọc,
// đối chiếu GitHub Releases, phân loại lỗi HTTP và giữ mẫu số đầy đủ trong báo cáo.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../packages/domain/schema.js';
import { renderDetail } from '../apps/api/public-site.js';
import {
  extractProductMeta, loadProductsFromDb, compareProductRelease, releaseWatch, formatMarkdownReport
} from '../scripts/release-watch.mjs';

const samplePub = () => ({
  slug: 'piewheel',
  name: 'PieWheel',
  summary: 'Menu chuột nhanh cho Windows và macOS',
  body: 'Menu chuột nhanh.',
  platform: 'windows',
  status: 'released',
  stack: ['Rust'],
  source: 'https://github.com/owner/PieWheel-Windows',
  features: ['Mở bằng chuột giữa'],
  gettingStarted: [],
  requirements: [],
  limits: [],
  media: [],
  faq: [],
  changelog: [
    { version: '2.9.2', date: '2026-12-13', notes: 'Cập nhật mới' },
    { version: '2.9.0', date: '2026-12-10', notes: 'Bản cũ' }
  ]
});

const sampleDownloads = (winVer = '2.9.2', macVer = '2.9.2') => ([
  { os: 'windows', arch: 'x64', version: winVer, channel: 'stable', url: `https://github.com/owner/PieWheel-Windows/releases/download/v${winVer}/PieWheel-win.exe`, size: 5242880, date: '2026-12-13', viaGithubReleases: true, sha256: 'a'.repeat(64) },
  { os: 'macos', arch: 'arm64', version: macVer, channel: 'stable', url: `https://github.com/owner/DevOrbit/releases/download/piewheel-v${macVer}/PieWheel-mac.dmg`, size: 6291456, date: '2026-12-13', viaGithubReleases: true }
]);

describe('release-watch: phân tích HTML thật từ renderer, so sánh release và báo cáo', () => {
  test('extractProductMeta đọc đủ bảng tải từ HTML thật của renderDetail (VI & EN) và phát hiện lệch phiên bản', () => {
    const releases = [{ tag_name: 'v2.9.2', published_at: '2026-12-14T00:00:00Z' }];
    for (const lang of ['vi', 'en']) {
      const html = renderDetail({
        pub: samplePub(),
        downloads: sampleDownloads('2.9.2', '2.9.2'),
        base: 'https://example.github.io/DevOrbit/',
        author: 'Chủ',
        lang
      });
      const meta = extractProductMeta(html, 'piewheel');
      assert.equal(meta.name, 'PieWheel');
      assert.equal(meta.repo, 'owner/PieWheel-Windows');
      assert.deepEqual(meta.liveVersions, ['2.9.2', '2.9.0']);
      assert.equal(meta.latestDate, '2026-12-13');
      assert.equal(meta.downloads.length, 2, `${lang}: phải đọc đủ 2 dòng bảng tải`);
      assert.deepEqual(meta.downloads.map(d => [d.os, d.arch, d.version, d.channel, d.releaseRepo]), [
        ['windows', 'x64', '2.9.2', 'stable', 'owner/PieWheel-Windows'],
        ['macos', 'arm64', '2.9.2', 'stable', 'owner/DevOrbit']
      ]);
      const ok = compareProductRelease(meta, releases);
      assert.equal(ok.status, 'up-to-date');
      assert.equal(ok.downloadsChecked, true);
      assert.equal(ok.downloadLag, null);

      // Đối chứng âm: giữ nguyên changelog 2.9.2, chỉ đổi bảng tải sang 2.9.1 => phải phát hiện download-lag.
      const laggedHtml = html.replace(/<section id="tai"[\s\S]*?<\/section>/, b => b.replaceAll('2.9.2', '2.9.1'));
      const lagMeta = extractProductMeta(laggedHtml, 'piewheel');
      assert.deepEqual(lagMeta.downloads.map(d => d.version), ['2.9.1', '2.9.1']);
      const lagRes = compareProductRelease(lagMeta, releases);
      assert.equal(lagRes.status, 'download-lag');
      assert.deepEqual(lagRes.downloadLag, { latestRelease: '2.9.2', downloadVersions: ['2.9.1'], lagged: true });
    }

    // Một tệp khớp 2.9.2 + một tệp cũ 2.9.1 => vẫn bắt đúng tệp macOS bị cũ.
    const mixedHtml = renderDetail({
      pub: samplePub(),
      downloads: sampleDownloads('2.9.2', '2.9.1'),
      base: 'https://example.github.io/DevOrbit/',
      author: 'Chủ',
      lang: 'vi'
    });
    const mixedRes = compareProductRelease(extractProductMeta(mixedHtml, 'piewheel'), releases);
    assert.equal(mixedRes.status, 'download-lag');
    assert.deepEqual(mixedRes.downloadLag.downloadVersions, ['2.9.1']);
    assert.equal(mixedRes.downloadComparison.lagged[0].os, 'macos');

    // Tệp mới hơn tag stable (2.9.3 vs 2.9.2) => tách thành download-mismatch (ahead), không báo cũ hơn.
    const aheadHtml = renderDetail({
      pub: samplePub(),
      downloads: sampleDownloads('2.9.3', '2.9.3'),
      base: 'https://example.github.io/DevOrbit/',
      author: 'Chủ',
      lang: 'vi'
    });
    const aheadRes = compareProductRelease(extractProductMeta(aheadHtml, 'piewheel'), releases);
    assert.equal(aheadRes.status, 'download-mismatch');
    assert.equal(aheadRes.downloadLag, null);
    assert.equal(aheadRes.downloadAhead.length, 2);

    // Kênh beta phụ đi kèm kênh stable đã khớp 2.9.2 => không gây download-lag hay download-mismatch giả.
    const mixedChannelHtml = renderDetail({
      pub: samplePub(),
      downloads: [
        ...sampleDownloads('2.9.2', '2.9.2'),
        { os: 'windows', arch: 'arm64', version: '3.0.0-rc.1', channel: 'beta', url: 'https://github.com/owner/PieWheel-Windows/releases/download/v3.0.0-rc.1/pw-beta.exe' }
      ],
      base: 'https://example.github.io/DevOrbit/',
      author: 'Chủ',
      lang: 'vi'
    });
    const mixedChRes = compareProductRelease(extractProductMeta(mixedChannelHtml, 'piewheel'), releases);
    assert.equal(mixedChRes.status, 'up-to-date');
    assert.equal(mixedChRes.downloadLag, null);
    assert.equal(mixedChRes.downloadAhead.length, 0);
  });

  test('extractProductMeta giữ tương thích dự phòng với bảng <td> giản lược không có data-ver', () => {
    const html = `<html><body>
      <h1>Legacy</h1>
      <a data-ev="source_click" href="https://github.com/o/legacy">Src</a>
      <section id="tai"><table><tr><td data-label="Phiên bản"><span class="td-val"><span>1.4.0</span> <span class="badge st-beta">Thử nghiệm</span></span></td></tr></table></section>
      <li id="release-0"><strong>1.4.0</strong> · <time datetime="2026-12-10">10/12</time></li>
    </body></html>`;
    const meta = extractProductMeta(html, 'legacy');
    assert.deepEqual(meta.downloads, [{ version: '1.4.0' }]);
  });

  test('compareProductRelease phân loại đúng new-release, download-lag, up-to-date, prerelease-only và no-release', () => {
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

    const rPreOnly = compareProductRelease(prod, [
      { tag_name: 'v2.0.0', draft: true, published_at: '2026-12-24T01:00:00Z' },
      { tag_name: 'v2.0.0-rc.1', prerelease: true, published_at: '2026-12-24T02:00:00Z' }
    ]);
    assert.equal(rPreOnly.status, 'prerelease-only');
    assert.equal(rPreOnly.prereleasesCount, 1);

    const rNone = compareProductRelease(prod, []);
    assert.equal(rNone.status, 'no-release');

    const rSameDay = compareProductRelease(prod, [
      { tag_name: 'v1.1.0', published_at: '2026-12-20T01:00:00Z' },
      { tag_name: 'v1.1.1', published_at: '2026-12-20T05:00:00Z' }
    ]);
    assert.equal(rSameDay.latestRelease.version, '1.1.1');
  });

  test('releaseWatch giữ mẫu số sitemap, phân biệt 403 rate-limit/thiếu quyền, 404, 503 và không kết luận khớp khi thiếu dữ liệu', async () => {
    const base = 'https://example.github.io/DevOrbit/';
    const sitemap = `<urlset>
      <loc>${base}</loc>
      <loc>${base}p/alpha/</loc>
      <loc>${base}en/p/alpha/</loc>
      <loc>${base}p/private-app/</loc>
      <loc>${base}p/beta/</loc>
      <loc>${base}p/gamma/</loc>
      <loc>${base}p/broken-page/</loc>
    </urlset>`;
    const routes = new Map([
      [base + 'sitemap.xml', { ok: true, status: 200, text: async () => sitemap }],
      [base + 'p/alpha/', { ok: true, status: 200, text: async () => `<h1>Alpha</h1><a data-ev="source_click" href="https://github.com/o/alpha">Src</a><li id="release-0"><strong>1.0</strong> · <time datetime="2026-12-01">01/12</time></li>` }],
      [base + 'p/private-app/', { ok: true, status: 200, text: async () => `<h1>Private</h1><p>No repo</p>` }],
      [base + 'p/beta/', { ok: true, status: 200, text: async () => `<h1>Beta</h1><a data-ev="source_click" href="https://github.com/o/beta">Src</a>` }],
      [base + 'p/gamma/', { ok: true, status: 200, text: async () => `<h1>Gamma</h1><a data-ev="source_click" href="https://github.com/o/gamma">Src</a>` }],
      [base + 'p/broken-page/', { ok: false, status: 503, text: async () => 'Service Unavailable' }],
      ['https://api.github.com/repos/o/alpha/releases?per_page=10', { ok: true, status: 200, json: async () => [{ tag_name: 'v1.2.0', published_at: '2026-12-24T18:00:00Z', body: '- Hỗ trợ Newsfeed' }] }],
      ['https://api.github.com/repos/o/beta/releases?per_page=10', { ok: false, status: 403, headers: new Headers({ 'x-ratelimit-remaining': '0' }), json: async () => ({ message: 'API rate limit exceeded' }) }],
      ['https://api.github.com/repos/o/gamma/releases?per_page=10', { ok: false, status: 403, headers: new Headers({ 'x-ratelimit-remaining': '59' }), json: async () => ({ message: 'Resource not accessible by integration' }) }]
    ]);
    const seenHeaders = [];
    const fetchFn = async (url, opts) => {
      seenHeaders.push([url, opts?.headers?.authorization]);
      return routes.get(url) || { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    };
    const report = await releaseWatch({ base, token: 'secret-tok', fetchFn });
    assert.equal(report.expectedProducts, 5);
    assert.equal(report.loadedProducts, 4);
    assert.equal(report.pageErrors.length, 1);
    assert.equal(report.pageErrors[0].slug, 'broken-page');
    assert.equal(report.totalRepos, 3);
    assert.equal(report.checkedRepos, 1);
    assert.deepEqual(report.skippedPrivate, ['private-app']);
    assert.equal(report.newReleases.length, 1);
    assert.equal(report.newReleases[0].latestRelease.date, '2026-12-25', 'đổi sang giờ VN UTC+7');
    assert.deepEqual(report.rateLimited, ['o/beta']);
    assert.equal(report.accessDenied.length, 1);
    assert.equal(report.accessDenied[0].repo, 'o/gamma');
    assert.equal(report.incomplete, true);
    assert.ok(seenHeaders.filter(([u]) => u.startsWith('https://api.github.com')).every(([, a]) => a === 'Bearer secret-tok'));
    assert.ok(seenHeaders.filter(([u]) => u.startsWith(base)).every(([, a]) => !a), 'không gửi token tới trang tĩnh');
    const md = formatMarkdownReport(report);
    assert.match(md, /4\/5/);
    assert.match(md, /broken-page/);
    assert.match(md, /Chưa đủ dữ liệu/);
    assert.match(md, /giới hạn tần suất.*o\/beta/s);
    assert.match(md, /Thiếu quyền.*o\/gamma/s);
  });

  test('mô phỏng 200 rỗng, 403, 404 và 503 đồng loạt không bao giờ kết luận mọi sản phẩm đã khớp', async () => {
    const base = 'https://example.github.io/DevOrbit/';
    const mkFetch = repoRes => async url => {
      if (url === base + 'sitemap.xml') return { ok: true, status: 200, text: async () => `<urlset><loc>${base}p/a/</loc><loc>${base}p/b/</loc></urlset>` };
      if (url === base + 'p/a/') return { ok: true, status: 200, text: async () => `<h1>A</h1><a data-ev="source_click" href="https://github.com/o/a">Src</a>` };
      if (url === base + 'p/b/') return { ok: true, status: 200, text: async () => `<h1>B</h1><a data-ev="source_click" href="https://github.com/o/b">Src</a>` };
      return typeof repoRes === 'function' ? repoRes(url) : repoRes;
    };

    // 1. 200 danh sách rỗng
    const emptyRep = await releaseWatch({ base, fetchFn: mkFetch({ ok: true, status: 200, json: async () => [] }) });
    assert.equal(emptyRep.eligibleRepos, 0);
    assert.equal(emptyRep.conclusion, 'no-eligible-releases');
    const emptyMd = formatMarkdownReport(emptyRep);
    assert.match(emptyMd, /0\/2 repo có bản phát hành stable/);
    assert.doesNotMatch(emptyMd, /Mọi sản phẩm công khai đã khớp|Đã khớp \d+\/\d+/);

    // 2. 404 repo không truy cập được (không được coi là no-release)
    const r404 = await releaseWatch({ base, fetchFn: mkFetch({ ok: false, status: 404, json: async () => ({ message: 'Not Found' }) }) });
    assert.equal(r404.errors.length, 2);
    assert.equal(r404.noReleaseRepos, 0);
    assert.equal(r404.incomplete, true);
    assert.equal(r404.conclusion, 'incomplete');
    assert.match(formatMarkdownReport(r404), /Chưa đủ dữ liệu/);
    assert.match(formatMarkdownReport(r404), /HTTP 404/);

    // 3. 503 lỗi máy chủ
    const r503 = await releaseWatch({ base, fetchFn: mkFetch({ ok: false, status: 503, json: async () => ({}) }) });
    assert.equal(r503.errors.length, 2);
    assert.equal(r503.incomplete, true);
    assert.equal(r503.conclusion, 'incomplete');
    assert.match(formatMarkdownReport(r503), /Chưa đủ dữ liệu/);

    // 4. 403 không có header chứng minh => không kết luận khớp
    const r403Bare = await releaseWatch({ base, fetchFn: mkFetch({ ok: false, status: 403, json: async () => ({}) }) });
    assert.equal(r403Bare.errors.length, 2);
    assert.equal(r403Bare.rateLimited.length, 0);
    assert.equal(r403Bare.incomplete, true);
    assert.match(formatMarkdownReport(r403Bare), /Chưa đủ dữ liệu/);
  });

  test('loadProductsFromDb chỉ đọc bản published mới nhất của từng slug cùng metadata bảng tải', () => {
    const dir = mkdtempSync(join(tmpdir(), 'devorbit-rw-'));
    const file = join(dir, 'd.db');
    try {
      const db = new DatabaseSync(file); migrate(db);
      const now = '2026-12-20T00:00:00Z';
      db.prepare("INSERT INTO owner(id, display_name) VALUES ('o1', 'Chủ')").run();
      db.prepare('INSERT INTO product_draft(owner_id,id,slug,content,created_at,updated_at) VALUES (?,?,?,?,?,?)')
        .run('o1', 'd1', 'tool', JSON.stringify({ name: 'Tool' }), now, now);
      db.prepare('INSERT INTO public_revision(owner_id,draft_id,id,revision,state,content,content_hash,published_at,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .run('o1', 'd1', 'r1', 1, 'published', JSON.stringify({
          name: 'Tool',
          source: 'https://github.com/o/tool',
          changelog: [{ version: '1.0', date: '2026-12-10' }],
          downloads: [{ os: 'windows', arch: 'x64', channel: 'stable', version: '1.0', url: 'https://github.com/o/DevOrbit/releases/download/tool-v1.0/tool.exe' }]
        }), 'h1', now, now);
      db.close();
      const list = loadProductsFromDb(file);
      assert.equal(list.length, 1);
      assert.equal(list[0].repo, 'o/tool');
      assert.deepEqual(list[0].liveVersions, ['1.0']);
      assert.equal(list[0].downloads[0].releaseRepo, 'o/DevOrbit');
      assert.deepEqual(list[0].distributionRepos, ['o/DevOrbit']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
