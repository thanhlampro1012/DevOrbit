// DevOrbit · apps/ops · vận hành (M7.1, Q17) — Node thuần, 0 dependency
// - backup / verify / restore SQLite (online backup, SHA-256, integrity_check, tự sao lưu trước khi đè)
// - restore KHÔNG làm sống lại sản phẩm đã gỡ sau thời điểm backup (đọc DB hiện tại + sổ gỡ ngoài DB)
// - migrate lên/xuống có backup trước
// - artifact site tĩnh: build → quét → phê duyệt (người) → deploy staging → smoke → rollback (chặn nếu chứa bản đã gỡ)
// Mọi thao tác ghi nhật ký JSONL để làm bằng chứng.
import { DatabaseSync, backup as sqliteBackup } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, renameSync, rmSync, readdirSync, cpSync, statSync, copyFileSync
} from 'node:fs';
import { join, dirname, basename, resolve, relative, sep, isAbsolute } from 'node:path';
import { migrations, migrate } from '../../packages/domain/schema.js';
import { scanSecrets } from '../../packages/domain/rules.js';
import { createApp, dbLockPath, withdrawLedgerPath } from '../api/server.js';
import { loadConfig } from '../../packages/domain/config.js';
import { IMAGE_MIME, sniffImage, sniffVideo } from '../../packages/domain/media-pack.js';
import { clipSlugs } from '../api/discovery.js';
import { createHttpLinkChecker, createDisabledGitHubAdapter } from '../../packages/domain/adapters.js';
import { fileURLToPath } from 'node:url';
import { logEvent } from '../../packages/domain/logger.js';
import { collectHealth, latestBackup, BACKUP_MAX_AGE_H } from '../../packages/domain/health.js';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export class OpsError extends Error {}
const fail = msg => { throw new OpsError(msg); };
const sha256 = buf => createHash('sha256').update(buf).digest('hex');
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
const rid = () => randomBytes(3).toString('hex');
const log = (file, entry) => { mkdirSync(dirname(file), { recursive: true }); appendFileSync(file, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n'); };
const readJsonl = file => existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];

// ---------- DB lock ----------
export function assertDbFree(dbFile) {
  const lock = dbLockPath(dbFile);
  if (!existsSync(lock)) return;
  let pid = 0; try { pid = JSON.parse(readFileSync(lock, 'utf8')).pid; } catch { /* hỏng => coi như cũ */ }
  let alive = false; if (pid) { try { process.kill(pid, 0); alive = true; } catch (e) { alive = e.code === 'EPERM'; } }
  if (alive) fail(`Server (pid ${pid}) đang mở ${basename(dbFile)} — dừng server trước khi khôi phục/migrate`);
  rmSync(lock, { force: true }); // khóa mồ côi sau khi server chết
}

function dbInfo(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const integrity = db.prepare('PRAGMA integrity_check').get().integrity_check;
    const schema = Number(db.prepare('PRAGMA user_version').get().user_version);
    const has = t => db.prepare("SELECT 1 x FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
    const n = (sql) => { try { return db.prepare(sql).get().n; } catch { return null; } };
    const counts = {
      drafts: has('product_draft') ? n('SELECT COUNT(*) n FROM product_draft') : 0,
      published: has('public_revision') ? n("SELECT COUNT(*) n FROM public_revision WHERE state = 'published'") : 0,
      withdrawn: has('public_revision') ? n("SELECT COUNT(*) n FROM public_revision WHERE state = 'withdrawn'") : 0,
      workItems: has('work_item') ? n('SELECT COUNT(*) n FROM work_item') : 0,
      audit: has('audit_event') ? n('SELECT COUNT(*) n FROM audit_event') : 0
    };
    return { integrity, schema, counts };
  } finally { db.close(); }
}

// ---------- backup ----------
export async function backupDb({ dbFile, outDir, label = 'manual' }) {
  if (!existsSync(dbFile)) fail('Không thấy DB: ' + dbFile);
  mkdirSync(outDir, { recursive: true });
  const name = `devorbit-${stamp()}-${rid()}`;
  const tmp = join(outDir, name + '.db.tmp');
  const src = new DatabaseSync(dbFile, { readOnly: true });
  const createdAt = new Date().toISOString(); // mốc dữ liệu: mọi thay đổi sau thời điểm này không có trong backup
  try { await sqliteBackup(src, tmp); } finally { src.close(); }
  const info = dbInfo(tmp);
  if (info.integrity !== 'ok') { rmSync(tmp, { force: true }); fail('Backup hỏng (integrity_check): ' + info.integrity); }
  const file = join(outDir, name + '.db');
  renameSync(tmp, file);
  const ledger = withdrawLedgerPath(dbFile);
  if (existsSync(ledger)) copyFileSync(ledger, file + '.withdrawn.jsonl');
  const manifest = { kind: 'devorbit-backup', file: basename(file), createdAt, label, source: resolve(dbFile), bytes: statSync(file).size, sha256: sha256(readFileSync(file)), ...info };
  writeFileSync(file + '.json', JSON.stringify(manifest, null, 1) + '\n');
  log(join(outDir, 'backup-log.jsonl'), { action: 'backup', file: basename(file), sha256: manifest.sha256, schema: info.schema, counts: info.counts, label });
  return { file, manifest };
}

export function verifyBackup(file) {
  if (!existsSync(file)) fail('Không thấy file backup: ' + file);
  if (!existsSync(file + '.json')) fail('Thiếu manifest ' + basename(file) + '.json — không khôi phục file không rõ nguồn');
  const m = JSON.parse(readFileSync(file + '.json', 'utf8'));
  if (m.kind !== 'devorbit-backup') fail('Manifest không phải backup DevOrbit');
  const got = sha256(readFileSync(file));
  if (got !== m.sha256) fail(`SHA-256 không khớp (file bị sửa/hỏng): ${got.slice(0, 12)}… ≠ ${m.sha256.slice(0, 12)}…`);
  const info = dbInfo(file);
  if (info.integrity !== 'ok') fail('integrity_check thất bại: ' + info.integrity);
  if (info.schema > migrations.length) fail(`Backup dùng schema v${info.schema} mới hơn mã hiện tại (v${migrations.length}) — cập nhật mã trước`);
  return { ok: true, manifest: m, info };
}

export function listBackups(outDir) {
  if (!existsSync(outDir)) return [];
  return readdirSync(outDir).filter(f => f.endsWith('.db') && existsSync(join(outDir, f + '.json')))
    .map(f => JSON.parse(readFileSync(join(outDir, f + '.json'), 'utf8'))).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

// ---------- Pha 6: retention + cảnh báo backup cũ ----------
// Giữ `keep` bản mới nhất. Mặc định KHÔNG xóa bản pre-restore / pre-migrate mới nhất (đường lui sau sự cố) trừ khi includeSafety.
// Xóa trọn bộ: .db + .db.json + .db.withdrawn.jsonl. dryRun = chỉ báo sẽ xóa gì.
export function pruneBackups({ outDir, keep = 20, includeSafety = false, dryRun = false }) {
  const n = Number(keep);
  if (!Number.isInteger(n) || n < 1) fail('--keep phải là số nguyên ≥ 1');
  const all = listBackups(outDir); // cũ → mới
  const protect = new Set();
  if (!includeSafety) for (const label of ['pre-restore', 'pre-migrate']) { const last = all.filter(b => b.label === label).at(-1); if (last) protect.add(last.file); }
  const newest = new Set(all.slice(-n).map(b => b.file));
  const removed = [], kept = [];
  for (const b of all) {
    if (newest.has(b.file) || protect.has(b.file)) { kept.push(b.file); continue; }
    removed.push(b.file);
    if (!dryRun) for (const ext of ['', '.json', '.withdrawn.jsonl']) rmSync(join(outDir, b.file + ext), { force: true });
  }
  if (!dryRun && removed.length) log(join(outDir, 'backup-log.jsonl'), { action: 'prune', keep: n, includeSafety, removed });
  return { keep: n, dryRun, total: all.length, kept, removed, protected: [...protect] };
}

export function backupAgeWarning(outDir, maxAgeH = BACKUP_MAX_AGE_H) {
  const b = latestBackup(outDir);
  if (b.state === 'none') return 'Chưa có bản sao lưu nào trong ' + outDir + ' — chạy npm run backup';
  if (b.ageHours > maxAgeH) return `Bản backup gần nhất (${b.file}) đã ${Math.floor(b.ageHours / 24)} ngày — chạy npm run backup rồi backup-copy`;
  return null;
}

// ---------- Pha 6: sao lưu ra ngoài ổ repo (OneDrive / Google Drive / ổ rời) ----------
// Chép bản mới nhất (hoặc --file) gồm .db, manifest .db.json và sổ gỡ .db.withdrawn.jsonl; ghi qua tệp tạm rồi đổi tên;
// verify TẠI ĐÍCH: SHA-256 khớp manifest + integrity_check + schema, manifest/sổ gỡ trùng byte với nguồn.
const inside = (child, parent) => { const r = relative(resolve(parent), resolve(child)); return r === '' || (r !== '..' && !r.startsWith('..' + sep) && !isAbsolute(r)); };
export function backupCopy({ outDir = 'backups', dest, file, repoRoot = REPO_ROOT }) {
  if (!dest || dest === true) fail('Cần --dest "<thư mục ngoài repo>" (OneDrive / Google Drive / ổ rời)');
  if (inside(dest, repoRoot)) fail('Đích nằm trong repo (' + resolve(dest) + ') — chọn thư mục NGOÀI ổ/thư mục dự án');
  if (inside(dest, outDir)) fail('Đích trùng thư mục backup nguồn — chọn nơi khác');
  const src = file ? resolve(file) : (() => { const last = listBackups(outDir).at(-1); if (!last) fail('Chưa có backup nào trong ' + outDir + ' — chạy npm run backup'); return resolve(outDir, last.file); })();
  const { manifest } = verifyBackup(src); // nguồn phải lành trước khi chép
  mkdirSync(dest, { recursive: true });
  const parts = [src, src + '.json', src + '.withdrawn.jsonl'].filter(existsSync);
  const copied = [], skipped = [];
  for (const p of parts) {
    const to = join(dest, basename(p));
    const want = sha256(readFileSync(p));
    if (existsSync(to) && sha256(readFileSync(to)) === want) { skipped.push(basename(p)); continue; }
    const tmp = to + '.copy-tmp';
    copyFileSync(p, tmp);
    if (sha256(readFileSync(tmp)) !== want) { rmSync(tmp, { force: true }); fail('Chép lỗi (SHA-256 khác) ở ' + basename(p)); }
    renameSync(tmp, to);
    copied.push(basename(p));
  }
  const destDb = join(dest, basename(src));
  const v = verifyBackup(destDb); // SHA-256 tại đích = manifest + integrity + schema
  for (const p of parts) if (sha256(readFileSync(p)) !== sha256(readFileSync(join(dest, basename(p))))) fail('Đích khác nguồn: ' + basename(p));
  const result = { ok: true, file: basename(src), dest: resolve(dest), sha256: manifest.sha256, createdAt: manifest.createdAt, schema: v.info.schema, copied, skipped,
    withdrawnLedger: existsSync(src + '.withdrawn.jsonl') };
  log(join(outDir, 'backup-log.jsonl'), { action: 'backup-copy', file: result.file, dest: result.dest, sha256: result.sha256, copied, skipped });
  return result;
}

// Bản nháp phải giữ trạng thái đã gỡ sau khi khôi phục:
//  (1) DB hiện tại: bản nháp có bản đã gỡ và KHÔNG có bản đang công khai;
//  (2) sổ gỡ (ngoài DB): gỡ sau thời điểm backup — trừ khi DB hiện tại cho thấy đã công khai lại.
export function withdrawnSinceBackup({ dbFile, backupCreatedAt, extraLedgers = [] }) {
  const keep = new Map(); // draftId -> {at, slug, source}
  const republished = new Set();
  if (existsSync(dbFile)) {
    const db = new DatabaseSync(dbFile, { readOnly: true });
    try {
      const pub = new Set(db.prepare("SELECT DISTINCT draft_id d FROM public_revision WHERE state = 'published'").all().map(r => r.d));
      pub.forEach(d => republished.add(d));
      for (const r of db.prepare(`SELECT pr.draft_id d, MAX(pr.withdrawn_at) at, pd.slug FROM public_revision pr LEFT JOIN product_draft pd ON pd.id = pr.draft_id
        WHERE pr.state = 'withdrawn' GROUP BY pr.draft_id`).all())
        if (!pub.has(r.d)) keep.set(r.d, { at: r.at, slug: r.slug, source: 'db' });
    } finally { db.close(); }
  }
  for (const file of [withdrawLedgerPath(dbFile), ...extraLedgers])
    for (const e of readJsonl(file))
      if (e.at > backupCreatedAt && !republished.has(e.draftId) && !keep.has(e.draftId)) keep.set(e.draftId, { at: e.at, slug: e.slug, source: 'ledger' });
  return keep;
}

export async function restoreDb({ backupFile, dbFile, backupDir }) {
  const { manifest } = verifyBackup(backupFile);
  assertDbFree(dbFile);
  const keep = withdrawnSinceBackup({ dbFile, backupCreatedAt: manifest.createdAt, extraLedgers: [backupFile + '.withdrawn.jsonl'] });
  // An toàn: sao lưu DB hiện tại trước khi đè (đường lui nếu chọn nhầm bản).
  let safety = null;
  if (existsSync(dbFile)) safety = (await backupDb({ dbFile, outDir: backupDir || join(dirname(backupFile)), label: 'pre-restore' })).file;
  const tmp = dbFile + '.restore-tmp';
  mkdirSync(dirname(resolve(dbFile)), { recursive: true }); // máy mới: .local\ chưa có (runbook 10.1)
  rmSync(tmp, { force: true });
  copyFileSync(backupFile, tmp);
  const db = new DatabaseSync(tmp);
  const kept = [];
  let lostPublished = [];
  try {
    const from = migrate(db); // backup schema cũ => nâng lên schema hiện tại
    db.exec('BEGIN IMMEDIATE');
    const upd = db.prepare("UPDATE public_revision SET state = 'withdrawn', withdrawn_at = ? WHERE draft_id = ? AND state = 'published'");
    for (const [draftId, k] of keep) { const r = upd.run(k.at, draftId); if (r.changes) kept.push({ draftId, slug: k.slug, withdrawnAt: k.at, source: k.source }); }
    const owner = db.prepare('SELECT id FROM owner LIMIT 1').get()?.id || 'owner-local';
    db.prepare('INSERT INTO audit_event(owner_id,id,actor,action,subject,at,detail) VALUES (?,?,?,?,?,?,?)')
      .run(owner, 'ev-' + rid() + rid(), 'ops', 'db.restore', manifest.file, new Date().toISOString(),
        JSON.stringify({ sha256: manifest.sha256, schemaFrom: from, keptWithdrawn: kept.map(k => k.slug) }));
    db.exec('COMMIT');
    // Báo những sản phẩm đang công khai hiện nay nhưng không còn sau khi khôi phục (duyệt sau thời điểm backup).
    if (existsSync(dbFile)) {
      const PUB = "SELECT DISTINCT pr.draft_id d, pd.slug FROM public_revision pr JOIN product_draft pd ON pd.id = pr.draft_id WHERE pr.state = 'published'";
      const after = new Set(db.prepare(PUB).all().map(r => r.d));
      const cur = new DatabaseSync(dbFile, { readOnly: true });
      try { lostPublished = cur.prepare(PUB).all().filter(r => !after.has(r.d)).map(r => r.slug); } finally { cur.close(); }
    }
    const check = db.prepare('PRAGMA integrity_check').get().integrity_check;
    if (check !== 'ok') fail('DB sau khôi phục hỏng: ' + check);
  } catch (e) { try { db.exec('ROLLBACK'); } catch { /* chưa mở giao dịch */ } db.close(); rmSync(tmp, { force: true }); throw e; }
  db.close();
  for (const x of ['-wal', '-shm']) rmSync(dbFile + x, { force: true });
  renameSync(tmp, dbFile);
  // Sổ gỡ phải giữ đầy đủ: gộp sổ trong backup với sổ hiện tại.
  const ledger = withdrawLedgerPath(dbFile), lines = new Set(readJsonl(ledger).map(e => JSON.stringify(e)));
  for (const e of readJsonl(backupFile + '.withdrawn.jsonl')) if (!lines.has(JSON.stringify(e))) appendFileSync(ledger, JSON.stringify(e) + '\n');
  const report = { restoredFrom: basename(backupFile), backupCreatedAt: manifest.createdAt, safetyBackup: safety && basename(safety), keptWithdrawn: kept, lostPublished };
  log(join(dirname(backupFile), 'backup-log.jsonl'), { action: 'restore', ...report });
  logEvent('restore', { action: 'db.restore', from: report.restoredFrom, backupCreatedAt: manifest.createdAt, keptWithdrawn: kept.map(k => k.slug), lostPublished });
  return report;
}

// ---------- migrate ----------
export async function migrateDb({ dbFile, to = migrations.length, backupDir }) {
  if (!Number.isInteger(to) || to < 0 || to > migrations.length) fail(`Phiên bản đích phải 0…${migrations.length}`);
  assertDbFree(dbFile);
  if (existsSync(dbFile)) {
    const checkDb = new DatabaseSync(dbFile, { readOnly: true });
    let cur;
    try { cur = Number(checkDb.prepare('PRAGMA user_version').get().user_version); } finally { checkDb.close(); }
    if (cur === to) return { from: cur, to: cur, preBackup: null };
  }
  const pre = existsSync(dbFile) && backupDir ? (await backupDb({ dbFile, outDir: backupDir, label: 'pre-migrate' })).file : null;
  mkdirSync(dirname(resolve(dbFile)), { recursive: true });
  const db = new DatabaseSync(dbFile);
  try {
    const from = Number(db.prepare('PRAGMA user_version').get().user_version);
    if (to > from) migrate(db, to);
    else if (to < from) {
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const m of [...migrations].reverse()) if (m.version <= from && m.version > to) { m.down(db); db.exec(`PRAGMA user_version = ${m.version - 1}`); }
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    }
    return { from, to: Number(db.prepare('PRAGMA user_version').get().user_version), preBackup: pre };
  } finally { db.close(); }
}

// ---------- artifact ----------
const FORBIDDEN = [/sourceMappingURL/, /data-preview|PREVIEW\s*[·—-]\s*chưa công bố/i, /\/api\/admin/];
// Pha 3: ảnh đóng gói (assets/) là nhị phân: không quét chuỗi bí mật mà kiểm byte đầu đúng định dạng theo đuôi
// (HTML/script đổi đuôi thành .jpg bị chặn). Tệp văn bản quét như cũ.
const TEXT_FILE = /\.(html|css|js|json|xml|txt)$/i;
export function scanArtifactFiles(files) {
  const problems = [];
  for (const [path, content] of files) {
    if (/\.map$/.test(path)) problems.push(`${path}: source map`);
    if (!TEXT_FILE.test(path)) {
      const e = (path.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
      if (path === 'assets/clips/voice-example.wav') {
        const wav = Buffer.from(content);
        if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE' ||
            !wav.equals(readFileSync(new URL('../public/clips/voice-example.wav', import.meta.url)))) {
          problems.push(path + ': sai tệp âm thanh mẫu');
        }
        continue;
      }
      if (clipSlugs.some(slug => path === 'assets/clips/' + slug + '.webm')) {
        const source = new URL('../public/' + path.slice('assets/'.length), import.meta.url);
        if (sniffVideo(Buffer.from(content)) !== 'video/webm' || !Buffer.from(content).equals(readFileSync(source)))
          problems.push(path + ': video không khớp bản ghi public');
        continue;
      }
      if (!path.startsWith('assets/') || !IMAGE_MIME[e]) problems.push(`${path}: loại tệp không được phép trong artifact`);
      else if (sniffImage(Buffer.from(content)) !== IMAGE_MIME[e]) problems.push(`${path}: nội dung không phải ảnh ${e}`);
      continue;
    }
    for (const s of scanSecrets(content)) problems.push(`${path}: ${s}`);
    for (const re of FORBIDDEN) if (re.test(content)) problems.push(`${path}: chứa ${re}`);
  }
  return problems;
}

export function buildArtifact({ dbFile, env = {}, outDir = 'dist/artifacts' }) {
  if (!existsSync(dbFile)) fail('Không thấy DB: ' + dbFile);
  const config = loadConfig({ APP_MODE: 'test', ...env });
  const app = createApp(config, { dbFile, seed: false, resumeSync: false, adapter: createDisabledGitHubAdapter() });
  let out;
  try { out = app.buildStaticSite(); } finally { app.closeStore(); }
  const problems = scanArtifactFiles(out.files);
  if (problems.length) fail('Quét artifact thất bại: ' + problems.slice(0, 5).join('; '));
  const id = `site-${stamp()}-${rid()}`;
  // Windows có thể khóa thư mục khi quét media. Dùng ID độc quyền và ghi manifest cuối cùng.
  const dir = join(outDir, id), tmp = process.platform === 'win32' ? dir : dir + '.tmp';
  mkdirSync(outDir, { recursive: true });
  mkdirSync(tmp);
  try {
    for (const [p, c] of out.files) { const full = join(tmp, 'site', p); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, c); }
    const meta = { kind: 'devorbit-artifact', id, createdAt: new Date().toISOString(), base: out.manifest.base, products: out.manifest.products,
      media: out.manifest.media,
      files: out.manifest.files.concat([{ path: 'manifest.json', bytes: Buffer.byteLength(out.files.get('manifest.json')), sha256: sha256(out.files.get('manifest.json')) }]),
      scan: { ok: true, rules: ['secrets/bait', 'source map', 'preview', 'admin API'] }, approved: false };
    for (const file of meta.files) {
      if (sha256(readFileSync(join(tmp, 'site', file.path))) !== file.sha256) fail('Ghi artifact sai checksum: ' + file.path);
    }
    writeFileSync(join(tmp, 'artifact.json'), JSON.stringify(meta, null, 1) + '\n');
    if (tmp !== dir) renameSync(tmp, dir);
  } catch (e) { rmSync(tmp, { recursive: true, force: true }); throw e; }
  log(join(outDir, 'artifact-log.jsonl'), { action: 'build', id, products: out.manifest.products.map(p => p.slug), files: out.manifest.files.length + 1 });
  return { id, dir };
}

export function verifyArtifact(dir) {
  const metaFile = join(dir, 'artifact.json');
  if (!existsSync(metaFile)) fail('Không phải artifact DevOrbit: ' + dir);
  const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
  const site = join(dir, 'site');
  for (const f of meta.files) {
    const full = join(site, f.path);
    if (!existsSync(full)) fail('Artifact thiếu tệp: ' + f.path);
    if (sha256(readFileSync(full)) !== f.sha256) fail('Artifact bị sửa sau khi build: ' + f.path);
  }
  const listed = new Set(meta.files.map(f => f.path));
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [relative(site, join(d, e.name)).split(sep).join('/')]);
  const extra = walk(site).filter(p => !listed.has(p));
  if (extra.length) fail('Artifact có tệp lạ không trong manifest: ' + extra.join(', '));
  const problems = scanArtifactFiles(walk(site).map(p => [p, TEXT_FILE.test(p) ? readFileSync(join(site, p), 'utf8') : readFileSync(join(site, p))]));
  if (problems.length) fail('Quét lại thất bại: ' + problems.join('; '));
  return { meta, digest: sha256(readFileSync(metaFile)) };
}

// Phê duyệt là hành động của CHỦ DỰ ÁN (chạy lệnh có tên người duyệt). Ghi digest để artifact sửa sau duyệt bị từ chối.
export function approveArtifact(dir, by) {
  if (!by || !String(by).trim()) fail('Cần tên người duyệt (--by)');
  const { meta, digest } = verifyArtifact(dir);
  const approval = { id: meta.id, by: String(by).trim(), approvedAt: new Date().toISOString(), artifactDigest: digest };
  writeFileSync(join(dir, 'approval.json'), JSON.stringify(approval, null, 1) + '\n');
  log(join(dirname(dir), 'artifact-log.jsonl'), { action: 'approve', id: meta.id, by: approval.by });
  logEvent('approve', { action: 'artifact.approve', id: meta.id, by: approval.by });
  return approval;
}

function assertApproved(dir) {
  const { meta, digest } = verifyArtifact(dir);
  const f = join(dir, 'approval.json');
  if (!existsSync(f)) fail(`Artifact ${meta.id} chưa được chủ dự án phê duyệt — deploy chỉ nhận artifact đã duyệt`);
  const a = JSON.parse(readFileSync(f, 'utf8'));
  if (a.artifactDigest !== digest || a.id !== meta.id) fail('Phê duyệt không khớp artifact hiện tại (đã sửa sau duyệt)');
  return { meta, approval: a };
}

// Sản phẩm trong artifact mà DB cho biết đã gỡ (không còn bản công khai) => không được đưa lên lại.
export function withdrawnInArtifact(meta, dbFile) {
  if (!dbFile || !existsSync(dbFile)) return [];
  const db = new DatabaseSync(dbFile, { readOnly: true });
  try {
    const bad = [];
    for (const p of meta.products) {
      const rev = db.prepare('SELECT draft_id, state FROM public_revision WHERE id = ?').get(p.revision);
      if (!rev) continue;
      const live = db.prepare("SELECT 1 x FROM public_revision WHERE draft_id = ? AND state = 'published'").get(rev.draft_id);
      if (!live) bad.push(p.slug);
    }
    return bad;
  } finally { db.close(); }
}

// Thay TOÀN BỘ thư mục live (không trộn tệp cũ/mới) — gỡ sản phẩm = artifact mới không còn tệp đó.
function switchLive(target, dir) {
  const live = join(target, 'live'), next = join(target, 'live.next'), old = join(target, 'live.old');
  rmSync(next, { recursive: true, force: true }); rmSync(old, { recursive: true, force: true });
  cpSync(join(dir, 'site'), next, { recursive: true });
  const hadLive = existsSync(live);
  if (hadLive) renameSync(live, old);
  try {
    renameSync(next, live);
  } catch (e) {
    if (hadLive && existsSync(old) && !existsSync(live)) {
      try { renameSync(old, live); } catch {}
    }
    throw e;
  }
  rmSync(old, { recursive: true, force: true });
}

export function deployArtifact({ dir, target = 'dist/staging', dbFile }) {
  const { meta, approval } = assertApproved(dir);
  const bad = withdrawnInArtifact(meta, dbFile);
  if (bad.length) fail('Artifact chứa sản phẩm đã gỡ: ' + bad.join(', ') + ' — build artifact mới');
  mkdirSync(join(target, 'releases'), { recursive: true });
  const rel = join(target, 'releases', meta.id);
  if (!existsSync(rel)) cpSync(dir, rel, { recursive: true });
  const prev = currentRelease(target);
  switchLive(target, rel);
  writeFileSync(join(target, 'current.json'), JSON.stringify({ id: meta.id, deployedAt: new Date().toISOString(), approvedBy: approval.by }, null, 1) + '\n');
  log(join(target, 'deploy-log.jsonl'), { action: 'deploy', id: meta.id, from: prev, approvedBy: approval.by });
  logEvent('deploy', { action: 'deploy', id: meta.id, from: prev, approvedBy: approval.by });
  return { id: meta.id, from: prev };
}

export function currentRelease(target) {
  const f = join(target, 'current.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).id : null;
}

export function rollback({ target = 'dist/staging', to, dbFile }) {
  const cur = currentRelease(target);
  if (!cur) fail('Chưa có bản nào đang chạy ở ' + target);
  const history = readJsonl(join(target, 'deploy-log.jsonl')).filter(e => e.action === 'deploy' || e.action === 'rollback');
  // Mặc định: bản trước bản hiện tại, bỏ qua các bản vừa bị rollback khỏi để không quay vòng ngược lại bản lỗi.
  const rolledBackFrom = new Set(history.filter(e => e.action === 'rollback' && e.from).map(e => e.from));
  const chain = history.map(e => e.id);
  const want = to || [...chain].reverse().find(id => id !== cur && !rolledBackFrom.has(id));
  if (!want) fail('Không có bản trước để rollback');
  if (want === cur) fail('Bản ' + want + ' hiện đang chạy');
  const rel = join(target, 'releases', want);
  if (!existsSync(rel)) fail('Không thấy bản ' + want + ' trong releases/');
  const { meta, approval } = assertApproved(rel);
  const bad = withdrawnInArtifact(meta, dbFile);
  if (bad.length) fail(`Rollback bị chặn: bản ${want} chứa sản phẩm đã gỡ (${bad.join(', ')}). Không khôi phục sản phẩm đã gỡ — build artifact mới từ DB hiện tại.`);
  switchLive(target, rel);
  writeFileSync(join(target, 'current.json'), JSON.stringify({ id: want, deployedAt: new Date().toISOString(), approvedBy: approval.by, rollbackFrom: cur }, null, 1) + '\n');
  log(join(target, 'deploy-log.jsonl'), { action: 'rollback', id: want, from: cur, approvedBy: approval.by });
  logEvent('deploy', { action: 'rollback', id: want, from: cur, approvedBy: approval.by });
  return { id: want, from: cur };
}

// ---------- smoke ----------
// Phục vụ thư mục live dưới đường dẫn con của PUBLIC_BASE_URL và crawl: mọi tệp trong manifest 200 + đúng SHA,
// mọi URL trong sitemap và link nội bộ tồn tại, 404 đúng, sản phẩm đã gỡ không còn.
// Link nội bộ của site = cùng origin VÀ nằm dưới base path; trả pathname, ngoài site trả null.
// Trang Pages khác của chủ cùng host (vd. https://owner.github.io/Meal-Happy/ khi base là /DevOrbit/) là link ngoài.
export function internalPath(url, base) {
  const b = new URL(base), u = new URL(url, b);
  const basePath = b.pathname.replace(/\/?$/, '/');
  return u.origin === b.origin && u.pathname.startsWith(basePath) ? u.pathname : null;
}

// Pha 3: checkExternal => kiểm thêm video đã ghim (MIME/kích thước/byte đầu) và link ngoài trên trang (tải, demo, mã nguồn)
// bằng checker HTTP thật (hoặc checker truyền vào cho test). Mặc định tắt: smoke chỉ kiểm nội bộ, không cần mạng.
export async function smoke({ target = 'dist/staging', dbFile, checkExternal = false, checker, env = process.env } = {}) {
  const live = join(target, 'live');
  if (!existsSync(join(live, 'manifest.json'))) fail('Chưa có bản live ở ' + target);
  const man = JSON.parse(readFileSync(join(live, 'manifest.json'), 'utf8'));
  const basePath = new URL(man.base).pathname.replace(/\/?$/, '/');
  const server = createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!u.startsWith(basePath)) { res.writeHead(404); return res.end(); }
    let p = u.slice(basePath.length); if (p === '' || p.endsWith('/')) p += 'index.html';
    let full = join(live, p);
    if (!inside(full, live)) { res.writeHead(400); return res.end(); }
    if (existsSync(full) && statSync(full).isDirectory()) full = join(full, 'index.html'); // như GitHub Pages: /p/slug → /p/slug/index.html
    if (!existsSync(full) || statSync(full).isDirectory()) { res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }); return res.end(existsSync(join(live, '404.html')) ? readFileSync(join(live, '404.html')) : ''); }
    res.writeHead(200); res.end(readFileSync(full));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const local = url => { const p = internalPath(url, man.base); return p === null ? null : origin + p; };
  const checks = [];
  const ok = (name, cond, detail = '') => checks.push({ name, ok: !!cond, detail });
  try {
    for (const f of man.files) {
      const r = await fetch(origin + basePath + f.path);
      const body = Buffer.from(await r.arrayBuffer());
      ok('tệp ' + f.path, r.status === 200 && sha256(body) === f.sha256, r.status);
    }
    const sitemap = await (await fetch(origin + basePath + 'sitemap.xml')).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    ok('sitemap có URL', locs.length > 0, locs.length);
    const seen = new Set(), external = new Set();
    const queue = [...locs];
    while (queue.length) {
      const url = queue.shift(), l = local(url);
      if (!l || seen.has(l)) continue;
      seen.add(l);
      const r = await fetch(l, { redirect: 'manual' });
      const pathname = new URL(l).pathname;
      ok('link ' + pathname, r.status === 200, r.status);
      // Chỉ phân tích HTML trên các trang tài liệu (không đọc nhị phân .jpg/.webp/.webm/.js như HTML).
      if (!(pathname.endsWith('/') || pathname.endsWith('.html'))) { try { await r.body?.cancel?.(); } catch {} continue; }
      const html = await r.text();
      for (const m of html.matchAll(/(?:href|src|atlas-url)="([^"#]+)"/g)) { const n = local(m[1]); if (n && !seen.has(n)) queue.push(m[1]); }
      // Ảnh WebP nhiều cỡ trong srcset cũng phải có trong artifact (Pha 3).
      for (const m of html.matchAll(/srcset="([^"]+)"/g)) for (const part of m[1].split(',')) {
        const u = part.trim().split(/\s+/)[0]; const n = u && local(u); if (n && !seen.has(n)) queue.push(u);
      }
      for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
        const tag = m[0];
        if (!/data-ev="(?:download_click|demo_click|source_click)"/i.test(tag)) continue;
        const hm = /\bhref="(https:[^"]+)"/i.exec(tag);
        const u = hm && hm[1].replace(/&amp;/g, '&');
        if (u && internalPath(u, man.base) === null) external.add(u);
      }
      for (const m of html.matchAll(/data-video="(https:[^"]+)"/gi)) {
        const u = m[1].replace(/&amp;/g, '&');
        if (internalPath(u, man.base) === null) external.add(u);
      }
    }
    // Media đóng gói: mọi ảnh trong manifest.media có mặt trong danh sách tệp với cùng SHA-256 (đã tải + so ở trên).
    const files = new Map(man.files.map(f => [f.path, f.sha256]));
    const imgs = man.media?.images || [];
    ok(`media đóng gói: ${imgs.length} ảnh khớp manifest`, imgs.every(i => files.get(i.path) === i.sha256), imgs.filter(i => files.get(i.path) !== i.sha256).map(i => i.path).slice(0, 3).join(', '));
    if (checkExternal) {
      const cfg = loadConfig({ APP_MODE: 'test', ...env });
      const hosts = [...new Set([...cfg.allowedMediaHosts, ...cfg.allowedDownloadHosts])];
      const ck = checker || createHttpLinkChecker();
      for (const v of man.media?.videos || []) {
        const r = await ck.check(v.url, hosts, { kind: 'video' });
        ok('video ngoài ' + v.url, r.state === 'ok', r.note);
        external.delete(v.url);
      }
      for (const u of external) {
        if (u.startsWith('youtube:')) continue;
        const r = await ck.check(u, hosts, { kind: /\.(mp4|webm)$/i.test(u) ? 'video' : 'link' });
        ok('link ngoài ' + u, r.state === 'ok', r.note);
      }
    }
    const nf = await fetch(origin + basePath + 'p/khong-ton-tai-' + rid() + '/');
    ok('404 cho trang không có', nf.status === 404);
    for (const slug of withdrawnSlugs(dbFile)) {
      const r = await fetch(origin + basePath + 'p/' + slug + '/');
      ok('đã gỡ không còn: ' + slug, r.status === 404, r.status);
    }
  } finally { await new Promise(r => server.close(r)); }
  const failed = checks.filter(c => !c.ok);
  log(join(target, 'smoke-log.jsonl'), { action: 'smoke', id: currentRelease(target), checks: checks.length, failed: failed.map(f => f.name), external: checkExternal });
  return { ok: !failed.length, checks: checks.length, failed };
}

function withdrawnSlugs(dbFile) {
  if (!dbFile || !existsSync(dbFile)) return [];
  const db = new DatabaseSync(dbFile, { readOnly: true });
  try {
    return db.prepare(`SELECT pd.slug FROM product_draft pd WHERE EXISTS (SELECT 1 FROM public_revision pr WHERE pr.draft_id = pd.id AND pr.state = 'withdrawn')
      AND NOT EXISTS (SELECT 1 FROM public_revision pr WHERE pr.draft_id = pd.id AND pr.state = 'published')`).all().map(r => r.slug);
  } finally { db.close(); }
}

// ---------- Kiểm link công khai (Pha 3): npm run ops -- check-links ----------
// Kiểm demo / tải / mã nguồn / video của mọi sản phẩm đang published bằng checker HTTP THẬT (gọi mạng), ghi link_state
// (link hỏng bị ẩn khỏi trang, link đã thu hồi giữ nguyên). ok=false khi còn link hỏng.
export async function checkPublicLinks({ dbFile, env = process.env, checker } = {}) {
  if (!dbFile || !existsSync(dbFile)) fail('Không thấy DB: ' + dbFile);
  const config = loadConfig({ APP_MODE: 'test', ...env });
  const app = createApp(config, { dbFile, seed: false, resumeSync: false, adapter: createDisabledGitHubAdapter(), linkChecker: checker || createHttpLinkChecker() });
  try {
    const results = await app.checkPublishedLinks();
    const broken = results.flatMap(p => p.links.filter(l => l.state !== 'ok' && l.state !== 'revoked').map(l => ({ slug: p.slug, url: l.url, kind: l.kind, note: l.note })));
    return { ok: !broken.length, checker: app.linkCheckerInfo, products: results.length, links: results.reduce((n, p) => n + p.links.length, 0), broken, results };
  } finally { app.closeStore(); }
}

// ---------- GitHub Pages (M8) ----------
// Chỉ đăng bản ĐANG CHẠY ở staging (đã duyệt + đã deploy), sau khi kiểm lại: digest phê duyệt, không chứa sản phẩm đã gỡ,
// base là HTTPS khớp URL Pages, smoke đạt. Mặc định chỉ chuẩn bị thư mục (dry run); cần push=true mới đẩy nhánh gh-pages.
// Nhánh gh-pages chỉ chứa site tĩnh (một commit, ghi đè) — không có mã nguồn, DB hay nhật ký.
export function pagesUrlFor(remoteUrl) {
  const m = /github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(String(remoteUrl || ''));
  if (!m) return null;
  const [, owner, repo] = m;
  return repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? `https://${owner.toLowerCase()}.github.io/` : `https://${owner.toLowerCase()}.github.io/${repo}/`;
}

export async function publishPages({ target = 'dist/staging', dbFile, remote, branch = 'gh-pages', push = false, outDir = 'dist/pages', expectBase, git = 'git' }) {
  const id = currentRelease(target);
  if (!id) fail('Chưa có bản nào ở staging — chạy approve + deploy + smoke trước');
  const rel = join(target, 'releases', id);
  const { meta, approval } = assertApproved(rel);
  const bad = withdrawnInArtifact(meta, dbFile);
  if (bad.length) fail('Bản staging chứa sản phẩm đã gỡ: ' + bad.join(', '));
  if (!meta.products.length) fail('Artifact không có sản phẩm nào đã duyệt — không đăng trang rỗng');
  const base = String(meta.base || '');
  if (!base.startsWith('https://')) fail('PUBLIC_BASE_URL của artifact phải là HTTPS (hiện: ' + base + ') — build lại với URL Pages');
  const want = expectBase || pagesUrlFor(remote);
  if (want && base.replace(/\/?$/, '/') !== want.replace(/\/?$/, '/')) fail(`Base của artifact (${base}) khác URL Pages (${want}) — build lại với PUBLIC_BASE_URL=${want}`);
  const sm = await smoke({ target, dbFile });
  if (!sm.ok) fail('Smoke staging thất bại: ' + sm.failed.map(f => f.name).join(', '));
  const dir = join(outDir, id);
  rmSync(dir, { recursive: true, force: true });
  cpSync(join(rel, 'site'), dir, { recursive: true });
  writeFileSync(join(dir, '.nojekyll'), ''); // Pages phục vụ nguyên trạng, không qua Jekyll
  const result = { id, base, approvedBy: approval.by, dir, files: meta.files.length + 1, pushed: false, branch, remote: remote ? remote.replace(/\/\/[^@/]+@/, '//***@') : null };
  if (push) {
    if (!remote) fail('Cần --remote (URL repo GitHub) để đẩy');
    const { spawnSync } = await import('node:child_process');
    const mask = s => String(s || '').replace(/\/\/[^@/\s]+@/g, '//***@');
    const run = (...a) => {
      const p = spawnSync(git, a, { cwd: dir, encoding: 'utf8' });
      if (p.error) fail('git ' + a[0] + ' lỗi: ' + mask(p.error.message));
      if (p.status !== 0) fail('git ' + a[0] + ' lỗi: ' + mask((p.stderr || p.stdout || '').trim().split('\n').pop()));
      return String(p.stdout || '').trim();
    };
    try {
      run('init', '-q', '-b', branch);
      run('add', '-A');
      run('-c', 'user.name=DevOrbit ops', '-c', 'user.email=ops@devorbit.invalid', 'commit', '-q', '-m', `Đăng ${id} (duyệt bởi ${approval.by})`);
      run('push', '-q', '--force', remote, `${branch}:${branch}`);
      result.commit = run('rev-parse', 'HEAD');
      result.pushed = true;
    } finally {
      rmSync(join(dir, '.git'), { recursive: true, force: true });
    }
  }
  log(join(target, 'pages-log.jsonl'), { action: push ? 'pages.push' : 'pages.prepare', id, base, approvedBy: approval.by, commit: result.commit || null });
  logEvent('deploy', { action: push ? 'pages.push' : 'pages.prepare', id, base, approvedBy: approval.by, commit: result.commit || null });
  return result;
}

// ---------- Đồng bộ thủ công (Pha 2): npm run ops -- sync [--repo <id>] ----------
// Chạy được từ terminal hoặc Task Scheduler/cron, kể cả khi server đang chạy (SQLite WAL + busy_timeout; mỗi repo
// chỉ một job hoạt động — kiểm trong DB nên server và CLI không chạy chồng). Nhận lại job dở dang của tiến trình đã chết.
// Không có credential: prod từ chối; local/test dùng mock (ghi rõ trong kết quả).
export async function syncRepos({ dbFile, repo, env = process.env, adapter } = {}) {
  const { openStore } = await import('../api/store.js');
  const { createSyncEngine, ACTIVE_STATES } = await import('../api/sync.js');
  const { createGitHubAdapter, createMockGitHubAdapter } = await import('../../packages/domain/adapters.js');
  const prod = env.APP_MODE === 'prod';
  const gh = adapter || createGitHubAdapter(env);
  if (!gh && prod) fail('Prod: thiếu GITHUB_TOKEN hoặc GitHub App — không đồng bộ bằng dữ liệu giả');
  const source = gh || createMockGitHubAdapter();
  if (!existsSync(dbFile)) fail('Không thấy DB: ' + dbFile);
  const owner = env.OWNER_UID || 'owner-local';
  const store = openStore(dbFile, { seed: false });
  const engine = createSyncEngine(store, source, { retryBaseMs: Number(env.SYNC_RETRY_BASE_MS) || 1000 });
  try {
    const db = store.db;
    const resumed = engine.resume();
    const ids = repo ? [repo] : db.prepare('SELECT id FROM repository WHERE owner_id = ? AND disconnected = 0 ORDER BY id').all(owner).map(r => r.id);
    if (repo && !db.prepare('SELECT 1 FROM repository WHERE owner_id = ? AND id = ?').get(owner, repo)) fail('Repo không kết nối: ' + repo);
    const results = [];
    for (const id of ids) {
      let out;
      try { out = engine.startSync(owner, id, { actor: 'cli', manual: true }); }
      catch (e) { results.push({ repo: id, state: 'refused', error: e.message }); continue; }
      const j = await engine.waitFor(owner, out.jobId);
      results.push({ repo: id, jobId: j.id, state: j.state, attempt: j.attempt, truncated: j.truncated, missingPermissions: j.missingPermissions,
        incompleteReason: j.incomplete_reason || null, error: j.error || null, joined: !!out.duplicate });
    }
    // Job được nhận lại sau khởi động: chờ xong để không bỏ dở khi CLI thoát.
    for (const j of db.prepare(`SELECT id, owner_id FROM sync_run WHERE runner = ? AND state IN (${ACTIVE_STATES.map(() => '?').join(',')})`).all(engine.runner, ...ACTIVE_STATES))
      await engine.waitFor(j.owner_id, j.id);
    const ok = results.every(r => r.state === 'success' || r.state === 'stale');
    return { ok, adapter: source.name + (gh ? '' : ' (giả lập — chưa có GITHUB_TOKEN/GitHub App)'), owner, resumed, results };
  } finally {
    engine.stop();
    store.db.close();
  }
}

// ---------- Pha 6: phát hành gộp — backup → artifact → approve → deploy → smoke → pages (dry-run) ----------
// KHÔNG BAO GIỜ đẩy lên Internet: bước pages luôn push=false. Dừng ở bước lỗi đầu tiên, trả tóm tắt từng bước.
export async function release({ dbFile, by, env = process.env, backupDir = 'backups', artifactsDir = 'dist/artifacts', target = 'dist/staging', pagesDir = 'dist/pages', remote, expectBase, checker }) {
  if (!by || by === true || !String(by).trim()) fail('Cần tên người duyệt (--by "Tên")');
  const steps = [];
  const ctx = {};
  const run = async (step, fn) => {
    const t0 = Date.now();
    try { const detail = await fn(); steps.push({ step, ok: true, ms: Date.now() - t0, detail }); return true; }
    catch (e) {
      if (!(e instanceof OpsError)) throw e;
      steps.push({ step, ok: false, ms: Date.now() - t0, error: e.message }); return false;
    }
  };
  const plan = [
    ['backup', async () => { const r = await backupDb({ dbFile, outDir: backupDir, label: 'pre-release' }); return { file: basename(r.file), sha256: r.manifest.sha256 }; }],
    ['artifact', () => { const r = buildArtifact({ dbFile, env, outDir: artifactsDir }); ctx.dir = r.dir; return r; }],
    ['approve', () => { const a = approveArtifact(ctx.dir, by); return { id: a.id, by: a.by }; }],
    ['deploy', () => deployArtifact({ dir: ctx.dir, target, dbFile })],
    ['smoke', async () => { const r = await smoke({ target, dbFile, env, checker }); if (!r.ok) fail('Smoke thất bại: ' + r.failed.map(f => f.name).join(', ') + ' — chạy npm run rollback'); return { checks: r.checks }; }],
    ['pages', async () => { const r = await publishPages({ target, dbFile, remote, push: false, outDir: pagesDir, expectBase }); return { id: r.id, base: r.base, dir: r.dir, files: r.files, pushed: r.pushed }; }]
  ];
  for (const [name, fn] of plan) if (!(await run(name, fn))) break;
  const ok = steps.length === plan.length && steps.every(s => s.ok);
  const failed = steps.find(s => !s.ok);
  const next = ok
    ? ['Xem lại ' + steps.at(-1).detail.dir + ' (bản sẽ đăng)', 'Khi chắc chắn, CHỦ DỰ ÁN tự chạy: npm run pages -- --push']
    : [failed.step === 'smoke' ? 'Staging đang chạy bản lỗi — npm run rollback rồi sửa nguyên nhân' : 'Sửa lỗi ở bước ' + failed.step + ' rồi chạy lại release'];
  logEvent('deploy', { action: 'release', ok, by: String(by).trim(), failedAt: failed?.step || null, id: ctx.dir ? basename(ctx.dir) : null });
  return { ok, pushed: false, failedAt: failed?.step || null, steps, next };
}

// ---------- Pha 6: npm run ops -- status (đọc DB chỉ đọc, không cần server) ----------
export function opsStatus({ dbFile, backupDir = 'backups', stagingDir = 'dist/staging', env = process.env, now = Date.now() }) {
  if (!dbFile || !existsSync(dbFile)) fail('Không thấy DB: ' + dbFile);
  const db = new DatabaseSync(dbFile, { readOnly: true });
  try {
    const owner = env.OWNER_UID || db.prepare('SELECT id FROM owner LIMIT 1').get()?.id || 'owner-local';
    const github = env.GITHUB_TOKEN || env.GITHUB_APP_ID ? { name: 'github', configured: true } : { name: 'mock', configured: false };
    return collectHealth({ db, dbFile, owner, backupDir, stagingDir, github, now });
  } finally { db.close(); }
}
