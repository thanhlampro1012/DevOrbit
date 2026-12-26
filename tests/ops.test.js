// DevOrbit · tests/ops.test.js · M7.1 vận hành (Q17)
// Backup trực tuyến, kiểm toàn vẹn, khôi phục không làm sống lại sản phẩm đã gỡ, migrate lên/xuống,
// artifact (quét → duyệt → deploy staging → smoke → rollback có chặn). Tất cả trong thư mục tạm.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { start, dbLockPath, withdrawLedgerPath } from '../apps/api/server.js';
import {
  backupDb, verifyBackup, restoreDb, migrateDb, buildArtifact, verifyArtifact, approveArtifact, deployArtifact, rollback, smoke,
  scanArtifactFiles, listBackups, currentRelease, publishPages, pagesUrlFor, internalPath
} from '../apps/ops/ops.js';
import { spawnSync } from 'node:child_process';
import { migrations } from '../packages/domain/schema.js';

const BASE = 'https://owner.example.io/DevOrbit/';
const ENV = { APP_MODE: 'test', PUBLIC_BASE_URL: BASE, ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org', ALLOWED_MEDIA_HOSTS: 'cdn.example.org' };
let dir, dbFile, bdir, srv;

async function boot() {
  const s = await start({ env: { ...ENV, PORT: '0' }, dbFile, seed: true });
  const base = 'http://127.0.0.1:' + s.server.address().port;
  const api = async (method, path, { body, token, headers = {} } = {}) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let json = null; try { json = JSON.parse(t); } catch { /* html */ }
    return { status: r.status, json, text: t };
  };
  const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
  const draft = async slug => (await api('GET', '/api/admin/drafts', { token })).json.find(d => d.slug === slug);
  const publish = async (slug, name) => {
    let d = await draft(slug);
    if (!d) d = (await api('POST', '/api/admin/drafts', { token, body: { slug, content: { name, summary: 'Tóm tắt ' + name } } })).json;
    const rev = (await api('GET', '/api/admin/drafts/' + d.id, { token })).json.revision;
    const r = await api('POST', `/api/admin/drafts/${d.id}/approve`, { token, headers: { 'if-match': String(rev) } });
    assert.ok(r.status < 300, r.text);
  };
  const withdraw = async slug => {
    const d = await draft(slug);
    const live = (await api('GET', '/api/admin/drafts/' + d.id, { token })).json.revisions.find(x => x.state === 'published');
    const r = await api('POST', `/api/admin/revisions/${live.id}/withdraw`, { token });
    assert.equal(r.status, 200, r.text);
    return live.id;
  };
  return { ...s, api, token, publish, withdraw, draft };
}
const published = file => { const db = new DatabaseSync(file, { readOnly: true }); try {
  return db.prepare("SELECT pd.slug FROM public_revision pr JOIN product_draft pd ON pd.id = pr.draft_id WHERE pr.state = 'published' ORDER BY pd.slug").all().map(r => r.slug);
} finally { db.close(); } };

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'devorbit-ops-'));
  dbFile = join(dir, 'data', 'devorbit.db'); bdir = join(dir, 'backups');
  srv = await boot();
  await srv.publish('giu-lai', 'Giữ lại');
  await srv.publish('se-go', 'Sẽ gỡ');
  await srv.api('POST', '/api/admin/drafts', { token: srv.token, body: { slug: 'chua-duyet', content: { name: 'BÍ MẬT CHƯA DUYỆT' } } });
});
after(async () => { try { await srv?.close(); } catch { /* đã đóng */ } rmSync(dir, { recursive: true, force: true }); });

let first;
describe('Q17 sao lưu & khôi phục', () => {
  test('server giữ khóa DB; restore/migrate từ chối khi server đang chạy', async () => {
    assert.ok(existsSync(dbLockPath(dbFile)));
    first = await backupDb({ dbFile, outDir: bdir, label: 'test' }); // backup trực tuyến lúc server chạy
    await assert.rejects(restoreDb({ backupFile: first.file, dbFile, backupDir: bdir }), /đang mở/);
    await assert.rejects(migrateDb({ dbFile, to: 5 }), /đang mở/);
  });
  test('backup: manifest SHA-256, integrity ok, đếm đúng, nhật ký', () => {
    const m = first.manifest;
    assert.equal(m.integrity, 'ok');
    assert.equal(m.schema, migrations.length);
    assert.equal(m.counts.published, 2);
    assert.match(m.sha256, /^[0-9a-f]{64}$/);
    assert.equal(verifyBackup(first.file).ok, true);
    assert.equal(listBackups(bdir).length, 1);
    assert.match(readFileSync(join(bdir, 'backup-log.jsonl'), 'utf8'), /"action":"backup"/);
  });
  test('verify chặn: file bị sửa, thiếu manifest, schema mới hơn mã', () => {
    const bad = join(dir, 'bad.db'); copyFileSync(first.file, bad); copyFileSync(first.file + '.json', bad + '.json');
    const b = readFileSync(bad); b[b.length - 10] ^= 0xff; writeFileSync(bad, b);
    assert.throws(() => verifyBackup(bad), /SHA-256 không khớp/);
    const lone = join(dir, 'lone.db'); copyFileSync(first.file, lone);
    assert.throws(() => verifyBackup(lone), /Thiếu manifest/);
    const fut = join(dir, 'future.db'); copyFileSync(first.file, fut);
    const db = new DatabaseSync(fut); db.exec('PRAGMA user_version = 99'); db.close();
    const m = JSON.parse(readFileSync(first.file + '.json', 'utf8'));
    m.sha256 = (await_sha(fut)); writeFileSync(fut + '.json', JSON.stringify(m));
    assert.throws(() => verifyBackup(fut), /mới hơn mã hiện tại/);
  });
  test('sau backup: gỡ 1 sản phẩm, duyệt 1 sản phẩm mới; sổ gỡ ghi ngoài DB', async () => {
    await srv.withdraw('se-go');
    await srv.publish('moi-sau-backup', 'Mới sau backup');
    const ledger = readFileSync(withdrawLedgerPath(dbFile), 'utf8');
    assert.match(ledger, /"slug":"se-go"/);
    assert.equal((await srv.api('POST', `/api/admin/revisions/${'nope'}/withdraw`, { token: srv.token })).status, 404);
    await srv.close(); srv = null;
    assert.ok(!existsSync(dbLockPath(dbFile)), 'tắt server phải nhả khóa');
  });
  test('khôi phục: sản phẩm đã gỡ KHÔNG sống lại; báo sản phẩm duyệt sau backup bị mất; có bản an toàn', async () => {
    const r = await restoreDb({ backupFile: first.file, dbFile, backupDir: bdir });
    assert.deepEqual(r.keptWithdrawn.map(k => k.slug), ['se-go']);
    assert.deepEqual(r.lostPublished, ['moi-sau-backup']);
    assert.ok(r.safetyBackup && existsSync(join(bdir, r.safetyBackup)));
    assert.deepEqual(published(dbFile), ['giu-lai']);
    const db = new DatabaseSync(dbFile, { readOnly: true });
    assert.equal(db.prepare("SELECT COUNT(*) n FROM audit_event WHERE action = 'db.restore'").get().n, 1);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    db.close();
    assert.match(readFileSync(withdrawLedgerPath(dbFile), 'utf8'), /se-go/);
  });
  test('chạy lại server trên DB đã khôi phục: khách thấy đúng', async () => {
    srv = await boot();
    assert.equal((await srv.api('GET', '/p/giu-lai/')).status, 200);
    assert.equal((await srv.api('GET', '/p/se-go/')).status, 404);
    assert.doesNotMatch((await srv.api('GET', '/')).text, /Sẽ gỡ/);
    await srv.close(); srv = null;
  });
  test('mất hẳn DB: khôi phục vẫn giữ trạng thái đã gỡ nhờ sổ gỡ ngoài DB', async () => {
    for (const x of ['', '-wal', '-shm']) rmSync(dbFile + x, { force: true });
    const r = await restoreDb({ backupFile: first.file, dbFile, backupDir: bdir });
    assert.deepEqual(r.keptWithdrawn.map(k => [k.slug, k.source]), [['se-go', 'ledger']]);
    assert.equal(r.safetyBackup, null);
    assert.deepEqual(published(dbFile), ['giu-lai']);
  });
  test('khóa mồ côi (server bị tắt cưỡng bức) không chặn mãi', async () => {
    writeFileSync(dbLockPath(dbFile), JSON.stringify({ pid: 2 ** 22 + 12345, startedAt: '2026-01-01T00:00:00Z' }));
    const r = await migrateDb({ dbFile });
    assert.equal(r.to, migrations.length);
    assert.ok(!existsSync(dbLockPath(dbFile)));
  });
  test('migrate xuống v5 rồi lên lại, có backup trước mỗi lần', async () => {
    const n0 = listBackups(bdir).length;
    const down = await migrateDb({ dbFile, to: 5, backupDir: bdir });
    assert.deepEqual([down.from, down.to], [migrations.length, 5]);
    const t = f => { const db = new DatabaseSync(dbFile, { readOnly: true }); try { return !!db.prepare("SELECT 1 x FROM sqlite_master WHERE name = ?").get(f); } finally { db.close(); } };
    assert.equal(t('campaign'), false);
    const mid = await migrateDb({ dbFile, to: 6, backupDir: bdir });
    assert.deepEqual([mid.from, mid.to], [5, 6]);
    const up = await migrateDb({ dbFile, backupDir: bdir });
    assert.equal(up.to, migrations.length);
    assert.equal(t('campaign'), true);
    assert.equal(listBackups(bdir).length, n0 + 3);
    await assert.rejects(migrateDb({ dbFile, to: 99 }), /Phiên bản đích/);
    assert.deepEqual(published(dbFile), ['giu-lai']); // dữ liệu còn nguyên
  });
  test('CLI ops: từ chối cờ thiếu giá trị thay vì ép thành true/1', () => {
    const p = spawnSync(process.execPath, ['apps/ops/cli.js', 'prune', '--keep'], { encoding: 'utf8' });
    assert.notEqual(p.status, 0);
    assert.match((p.stderr || '') + (p.stdout || ''), /Thiếu giá trị cho --keep/);
  });
});

test('smoke: link nội bộ = cùng origin VÀ dưới base path (trang Pages khác cùng host là link ngoài)', () => {
  const b = 'https://owner.github.io/DevOrbit/';
  assert.equal(internalPath('https://owner.github.io/DevOrbit/p/x/', b), '/DevOrbit/p/x/');
  assert.equal(internalPath('/DevOrbit/public.css', b), '/DevOrbit/public.css');
  assert.equal(internalPath('p/x/', b), '/DevOrbit/p/x/');
  // Hồi quy 2026-12-17: link "Dùng thử" tới web app khác của chủ cùng host github.io bị coi là nội bộ => smoke báo 404 sai.
  assert.equal(internalPath('https://owner.github.io/Meal-Happy/', b), null);
  assert.equal(internalPath('https://owner.github.io/DevOrbitX/', b), null);
  assert.equal(internalPath('https://github.com/owner/DevOrbit', b), null);
  assert.equal(internalPath('data:image/svg+xml,<svg/>', b), null);
});

describe('Q17 artifact → duyệt → deploy staging → smoke → rollback', () => {
  const adir = () => join(dir, 'artifacts'), target = () => join(dir, 'staging');
  let a1, a2;
  test('build: chỉ bản đã duyệt, quét sạch, toàn vẹn', () => {
    a1 = buildArtifact({ dbFile, env: ENV, outDir: adir() });
    const { meta } = verifyArtifact(a1.dir);
    assert.deepEqual(meta.products.map(p => p.slug), ['giu-lai']);
    assert.equal(meta.approved, false);
    const all = readdirSync(join(a1.dir, 'site'), { recursive: true }).join('\n');
    assert.doesNotMatch(all, /chua-duyet|se-go/);
    assert.doesNotMatch(readFileSync(join(a1.dir, 'site', 'index.html'), 'utf8'), /BÍ MẬT CHƯA DUYỆT|PREVIEW/);
  });
  test('quét chặn bí mật, source map và banner PREVIEW (cả dấu chấm lẫn em-dash)', () => {
    const p = scanArtifactFiles(new Map([
      ['a.js', 'x ghp_' + 'A'.repeat(36)],
      ['b.js.map', '{}'],
      ['c.js', '//# sourceMappingURL=c.js.map'],
      ['d.html', '<p>[PREVIEW — chưa công bố]</p>']
    ]));
    assert.ok(p.some(x => /^a\.js/.test(x)) && p.some(x => /b\.js\.map: source map/.test(x)) && p.some(x => /c\.js: chứa/.test(x)) && p.some(x => /^d\.html: chứa/.test(x)), p.join(' | '));
  });
  test('deploy từ chối artifact chưa duyệt / bị sửa sau duyệt', () => {
    assert.throws(() => deployArtifact({ dir: a1.dir, target: target(), dbFile }), /chưa được chủ dự án phê duyệt/);
    assert.throws(() => approveArtifact(a1.dir, ''), /Cần tên người duyệt/);
    approveArtifact(a1.dir, 'Chủ dự án (kiểm thử)');
    const f = join(a1.dir, 'site', 'index.html'), orig = readFileSync(f);
    writeFileSync(f, orig.toString().replace('</body>', '<script>alert(1)</script></body>'));
    assert.throws(() => deployArtifact({ dir: a1.dir, target: target(), dbFile }), /bị sửa sau khi build/);
    writeFileSync(f, orig);
    writeFileSync(join(a1.dir, 'site', 'la.html'), 'x');
    assert.throws(() => deployArtifact({ dir: a1.dir, target: target(), dbFile }), /tệp lạ/);
    rmSync(join(a1.dir, 'site', 'la.html'));
  });
  test('deploy + smoke dưới đường dẫn con /DevOrbit/', async () => {
    const d = deployArtifact({ dir: a1.dir, target: target(), dbFile });
    assert.equal(d.from, null);
    assert.equal(currentRelease(target()), a1.id);
    const s = await smoke({ target: target(), dbFile });
    assert.equal(s.ok, true, JSON.stringify(s.failed));
    assert.ok(s.checks >= 8);
  });
  test('gỡ sản phẩm → artifact mới thay toàn bộ; bản cũ không còn tệp đó', async () => {
    srv = await boot();
    await srv.publish('thu-hai', 'Thứ hai');
    await srv.withdraw('giu-lai');
    await srv.close(); srv = null;
    a2 = buildArtifact({ dbFile, env: ENV, outDir: adir() });
    approveArtifact(a2.dir, 'Chủ dự án (kiểm thử)');
    assert.throws(() => deployArtifact({ dir: a1.dir, target: target(), dbFile }), /chứa sản phẩm đã gỡ: giu-lai/);
    deployArtifact({ dir: a2.dir, target: target(), dbFile });
    assert.ok(!existsSync(join(target(), 'live', 'p', 'giu-lai')));
    assert.ok(existsSync(join(target(), 'live', 'p', 'thu-hai', 'index.html')));
    const s = await smoke({ target: target(), dbFile });
    assert.equal(s.ok, true, JSON.stringify(s.failed));
    assert.ok(s.failed.length === 0 && s.checks > 0);
  });
  test('rollback về bản chứa sản phẩm đã gỡ bị CHẶN', () => {
    assert.throws(() => rollback({ target: target(), dbFile }), /Rollback bị chặn.*giu-lai/);
    assert.equal(currentRelease(target()), a2.id);
  });
  test('rollback hợp lệ: quay về bản trước, có nhật ký, smoke đạt', async () => {
    const a3 = buildArtifact({ dbFile, env: ENV, outDir: adir() });
    approveArtifact(a3.dir, 'Chủ dự án (kiểm thử)');
    deployArtifact({ dir: a3.dir, target: target(), dbFile });
    const r = rollback({ target: target(), dbFile });
    assert.deepEqual(r, { id: a2.id, from: a3.id });
    assert.equal(currentRelease(target()), a2.id);
    assert.equal((await smoke({ target: target(), dbFile })).ok, true);
    const log = readFileSync(join(target(), 'deploy-log.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l).action);
    assert.deepEqual(log, ['deploy', 'deploy', 'deploy', 'rollback']);
  });
});

describe('M8 GitHub Pages: chỉ đăng bản staging đã duyệt, mặc định chạy thử', () => {
  const target = () => join(dir, 'staging');
  const git = (...a) => spawnSync('git', a, { encoding: 'utf8' });
  test('URL Pages suy từ remote', () => {
    assert.equal(pagesUrlFor('https://github.com/Owner/DevOrbit.git'), 'https://owner.github.io/DevOrbit/');
    assert.equal(pagesUrlFor('git@github.com:owner/owner.github.io.git'), 'https://owner.github.io/');
    assert.equal(pagesUrlFor('/tmp/bare.git'), null);
  });
  test('base artifact khác URL Pages => từ chối (link sẽ hỏng)', async () => {
    await assert.rejects(publishPages({ target: target(), dbFile, remote: 'https://github.com/owner/DevOrbit.git', outDir: join(dir, 'pages') }), /khác URL Pages/);
  });
  test('chạy thử: chuẩn bị thư mục site + .nojekyll, không có artifact.json/approval/DB, không đẩy', async () => {
    const r = await publishPages({ target: target(), dbFile, expectBase: BASE, outDir: join(dir, 'pages') });
    assert.equal(r.pushed, false);
    assert.equal(r.id, currentRelease(target()));
    const files = readdirSync(r.dir, { recursive: true }).map(String);
    assert.ok(files.includes('.nojekyll') && files.includes('index.html') && files.includes('sitemap.xml'));
    assert.ok(!files.some(f => /artifact\.json|approval\.json|\.db$|\.jsonl$/.test(f)), files.join(','));
    assert.ok(!readFileSync(join(r.dir, 'index.html'), 'utf8').includes('BÍ MẬT CHƯA DUYỆT'));
  });
  test('--push: đẩy nhánh gh-pages (1 commit, ghi đè), che token trong remote', async () => {
    const bare = join(dir, 'remote.git');
    assert.equal(git('init', '-q', '--bare', bare).status, 0);
    const r1 = await publishPages({ target: target(), dbFile, expectBase: BASE, remote: bare, push: true, outDir: join(dir, 'pages') });
    const r2 = await publishPages({ target: target(), dbFile, expectBase: BASE, remote: bare, push: true, outDir: join(dir, 'pages') });
    assert.ok(r1.pushed && r2.pushed && r2.commit);
    const tree = git('--git-dir', bare, 'ls-tree', '-r', '--name-only', 'gh-pages').stdout.split('\n');
    assert.ok(tree.includes('.nojekyll') && tree.includes('index.html'));
    assert.ok(!tree.some(f => /artifact\.json|approval\.json|\.db$/.test(f)));
    assert.equal(git('--git-dir', bare, 'rev-list', '--count', 'gh-pages').stdout.trim(), '1', 'ghi đè, không tích lịch sử');
    assert.ok(!existsSync(join(r2.dir, '.git')), 'không để lại .git trong dist');
    const masked = await publishPages({ target: target(), dbFile, expectBase: BASE, remote: 'https://x-access-token:SECRET@github.com/o/r.git', outDir: join(dir, 'pages') });
    assert.ok(!JSON.stringify(masked).includes('SECRET'));
    const log = readFileSync(join(target(), 'pages-log.jsonl'), 'utf8');
    assert.ok(log.includes('pages.push') && !log.includes('SECRET'));
  });
  test('không có bản staging => từ chối', async () => {
    await assert.rejects(publishPages({ target: join(dir, 'trong'), dbFile, expectBase: BASE }), /Chưa có bản nào ở staging/);
  });
});

function await_sha(file) { return createHashHex(readFileSync(file)); }
import { createHash } from 'node:crypto';
function createHashHex(b) { return createHash('sha256').update(b).digest('hex'); }
