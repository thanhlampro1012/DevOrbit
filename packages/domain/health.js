// Pha 6: sức khỏe vận hành — dùng chung cho API (/api/admin/health, /healthz) và `npm run ops -- status`.
// Chỉ đọc: DB (integrity_check, schema), manifest backup, staging (current.json + smoke-log), sync_run, link_state.
// Không import apps/* để tránh vòng phụ thuộc server.js <-> ops.js.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrations } from './schema.js';

export const BACKUP_MAX_AGE_H = 24 * 7;   // backup quá 7 ngày => cảnh báo
export const SYNC_STALE_H = 72;           // repo chưa đồng bộ thành công quá 72 giờ => dữ liệu cũ
export const SYNC_FAIL_STREAK = 2;        // >= 2 lần sync lỗi liên tiếp => cảnh báo
const FAIL_STATES = new Set(['failed', 'throttled', 'permission-lost', 'timeout']);
const OK_STATES = new Set(['success', 'stale']);
export const SCHEMA_EXPECTED = Math.max(...migrations.map(m => m.version));

const ageHours = (iso, now = Date.now()) => iso ? (now - Date.parse(iso)) / 36e5 : null;
function readJsonl(f) {
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

// Backup gần nhất theo manifest *.db.json (do `npm run backup` ghi).
export function latestBackup(dir = process.env.BACKUP_DIR || 'backups', now = Date.now()) {
  try {
    if (!existsSync(dir)) return { state: 'none', dir, count: 0, note: 'Chưa có bản sao lưu nào — chạy npm run backup' };
    const list = readdirSync(dir).filter(f => f.endsWith('.db.json')).map(f => { try { return JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { return null; } })
      .filter(m => m?.kind === 'devorbit-backup' && m.createdAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (!list.length) return { state: 'none', dir, count: 0, note: 'Chưa có bản sao lưu nào — chạy npm run backup' };
    const m = list[0], ageH = ageHours(m.createdAt, now);
    return { state: ageH > BACKUP_MAX_AGE_H ? 'old' : 'ok', dir, count: list.length, file: m.file, label: m.label, createdAt: m.createdAt,
      ageHours: Math.round(ageH * 10) / 10, bytes: m.bytes, sha256: m.sha256, integrity: m.integrity };
  } catch (e) { return { state: 'error', dir, note: 'Không đọc được thư mục backup: ' + e.message }; }
}

// Artifact đang chạy ở staging + kết quả smoke gần nhất CỦA CHÍNH bản đó.
export function stagingStatus(target = process.env.STAGING_DIR || 'dist/staging') {
  try {
    const f = join(target, 'current.json');
    if (!existsSync(f)) return { state: 'none', target, note: 'Chưa deploy artifact nào lên staging' };
    const cur = JSON.parse(readFileSync(f, 'utf8'));
    const smokes = readJsonl(join(target, 'smoke-log.jsonl')).filter(e => e.action === 'smoke' && e.id === cur.id);
    const last = smokes.at(-1) || null;
    const smoke = !last ? { state: 'not-run' } : { state: last.failed?.length ? 'failed' : 'passed', at: last.at, checks: last.checks, failed: last.failed || [] };
    // Smoke chạy TRƯỚC lần deploy/rollback gần nhất (cùng id) vẫn hợp lệ: nội dung bản theo id là bất biến.
    return { state: 'ok', target, id: cur.id, deployedAt: cur.deployedAt, approvedBy: cur.approvedBy || null, rollbackFrom: cur.rollbackFrom || null, smoke };
  } catch (e) { return { state: 'error', target, note: 'Không đọc được staging: ' + e.message }; }
}

// DB: integrity_check, schema version, dung lượng (gồm -wal).
export function dbHealth(db, file) {
  const out = { state: 'ok', schema: null, schemaExpected: SCHEMA_EXPECTED, integrity: null, bytes: null };
  try {
    out.integrity = String(db.prepare('PRAGMA quick_check').get().quick_check);
    out.schema = Number(db.prepare('PRAGMA user_version').get().user_version);
  } catch (e) { return { ...out, state: 'error', note: 'Không truy vấn được DB: ' + e.message }; }
  if (file && file !== ':memory:') {
    let bytes = 0;
    for (const f of [file, file + '-wal']) { try { bytes += statSync(f).size; } catch { /* chưa có -wal */ } }
    out.bytes = bytes;
  }
  if (out.integrity !== 'ok') out.state = 'error';
  else if (out.schema !== SCHEMA_EXPECTED) out.state = 'warn';
  return out;
}

// Mở DB chỉ đọc theo đường dẫn (cho `ops status` khi server không chạy).
export function dbHealthFile(file) {
  if (!existsSync(file)) return { state: 'error', note: 'Không thấy DB: ' + file };
  const db = new DatabaseSync(file, { readOnly: true });
  try { return dbHealth(db, file); } finally { db.close(); }
}

// Sync: lần gần nhất, chuỗi lỗi liên tiếp mỗi repo, repo lâu chưa đồng bộ thành công và độ phủ dữ liệu (tách khỏi trạng thái job).
export function syncHealth(db, owner, now = Date.now()) {
  const repos = db.prepare('SELECT id, name, last_sync, disconnected, missing_permissions, truncated FROM repository WHERE owner_id = ? AND (disconnected IS NULL OR disconnected = 0)').all(owner);
  const disconnectedRepos = db.prepare('SELECT COUNT(*) n FROM repository WHERE owner_id = ? AND disconnected = 1').get(owner)?.n || 0;
  const runs = db.prepare('SELECT repo_id, state, finished_at, created_at, error FROM sync_run WHERE owner_id = ? ORDER BY created_at DESC, rowid DESC').all(owner);
  const lastRun = runs.find(r => r.finished_at) || null;
  const failing = [], stale = [], missingPermissionsRepos = [], truncatedRepos = [];
  for (const r of repos) {
    let streak = 0, lastError = null;
    for (const run of runs) {
      if (run.repo_id !== r.id) continue;
      if (OK_STATES.has(run.state)) break;
      if (FAIL_STATES.has(run.state)) { streak++; lastError ??= run.error; }
    }
    if (streak >= SYNC_FAIL_STREAK) failing.push({ repo: r.id, name: r.name, streak, error: lastError ? String(lastError).slice(0, 200) : null });
    const age = ageHours(r.last_sync, now);
    if (age === null || age > SYNC_STALE_H) stale.push({ repo: r.id, name: r.name, lastSync: r.last_sync || null });
    let mp = [];
    try { mp = r.missing_permissions ? JSON.parse(r.missing_permissions) : []; } catch { mp = []; }
    if (mp.length) missingPermissionsRepos.push({ repo: r.id, name: r.name, missing: mp });
    if (r.truncated) truncatedRepos.push({ repo: r.id, name: r.name });
  }
  const linkedActiveRepos = db.prepare(`SELECT COUNT(DISTINCT pr.repo_id) n FROM project_repo pr
    JOIN repository r ON r.id = pr.repo_id AND r.owner_id = pr.owner_id
    WHERE pr.owner_id = ? AND (r.disconnected IS NULL OR r.disconnected = 0)`).get(owner)?.n || 0;
  const totalDrafts = db.prepare('SELECT COUNT(*) n FROM product_draft WHERE owner_id = ?').get(owner)?.n || 0;
  const linkedDrafts = db.prepare("SELECT COUNT(*) n FROM product_draft WHERE owner_id = ? AND project_id IS NOT NULL AND project_id != ''").get(owner)?.n || 0;
  return {
    repos: repos.length,
    lastRun: lastRun ? { repo: lastRun.repo_id, state: lastRun.state, at: lastRun.finished_at } : null,
    lastSuccess: repos.map(r => r.last_sync).filter(Boolean).sort().at(-1) || null,
    failing,
    stale,
    coverage: {
      missingPermissionsRepos: missingPermissionsRepos.length,
      truncatedRepos: truncatedRepos.length,
      disconnectedRepos,
      linkedActiveRepos,
      unlinkedActiveRepos: Math.max(0, repos.length - linkedActiveRepos),
      linkedDrafts,
      totalDrafts
    }
  };
}

// Link công khai hỏng của sản phẩm ĐANG published (link hỏng bị ẩn ở trang public, nhưng chủ cần biết để sửa).
export function brokenLinks(db, owner) {
  return db.prepare(`SELECT l.draft_id draft, d.slug, l.url, l.kind, l.checked_at checkedAt FROM link_state l JOIN product_draft d ON d.id = l.draft_id
    WHERE l.owner_id = ? AND l.state = 'broken' AND EXISTS (SELECT 1 FROM public_revision r WHERE r.owner_id = l.owner_id AND r.draft_id = l.draft_id AND r.state = 'published')
    ORDER BY d.slug, l.url`).all(owner);
}

// Cảnh báo vận hành: [{id, level: 'bad'|'warn', text, action}] — rỗng = ổn.
export function computeAlerts({ db: d, sync, links = [], backup, staging }) {
  const a = [];
  if (d && d.state === 'error') a.push({ id: 'db', level: 'bad', text: 'DB lỗi: ' + (d.note || 'integrity_check = ' + d.integrity), action: 'Dừng ghi, khôi phục từ backup (docs/05-runbook.md §10.1)' });
  else if (d && d.state === 'warn') a.push({ id: 'schema', level: 'warn', text: `Schema DB v${d.schema}, mã cần v${d.schemaExpected}`, action: 'Chạy npm run migrate (tự backup trước)' });
  for (const f of sync?.failing || []) a.push({ id: 'sync-failing:' + f.repo, level: 'bad', text: `Sync ${f.name || f.repo} lỗi ${f.streak} lần liên tiếp` + (f.error ? ': ' + f.error : ''), action: 'Xem tab Repo; kiểm GITHUB_TOKEN/quyền (runbook §10.3)' });
  if (sync?.stale?.length) a.push({ id: 'sync-stale', level: 'warn', text: `${sync.stale.length} repo chưa đồng bộ thành công trong ${SYNC_STALE_H} giờ (${sync.stale.slice(0, 3).map(s => s.name || s.repo).join(', ')}${sync.stale.length > 3 ? '…' : ''})`, action: 'Bấm Đồng bộ ở tab Repo hoặc npm run ops -- sync' });
  if (links.length) a.push({ id: 'links-broken', level: 'bad', text: `${links.length} link công khai hỏng (${[...new Set(links.map(l => l.slug))].slice(0, 3).join(', ')})`, action: 'Sửa link trong Studio rồi duyệt lại; npm run ops -- check-links' });
  if (backup) {
    if (backup.state === 'none') a.push({ id: 'backup-none', level: 'warn', text: 'Chưa có bản sao lưu nào', action: 'npm run backup rồi npm run ops -- backup-copy --dest <ổ ngoài>' });
    else if (backup.state === 'old') a.push({ id: 'backup-old', level: 'warn', text: `Bản backup gần nhất đã ${Math.floor(backup.ageHours / 24)} ngày`, action: 'npm run backup rồi npm run ops -- backup-copy --dest <ổ ngoài>' });
    else if (backup.state === 'error') a.push({ id: 'backup-error', level: 'bad', text: backup.note, action: 'Kiểm BACKUP_DIR' });
  }
  if (staging?.state === 'ok' && staging.smoke?.state !== 'passed') {
    a.push({ id: 'smoke', level: staging.smoke?.state === 'failed' ? 'bad' : 'warn',
      text: staging.smoke?.state === 'failed' ? `Artifact ${staging.id} trượt smoke test (${staging.smoke.failed.join(', ')})` : `Artifact ${staging.id} chưa qua smoke test`,
      action: 'npm run smoke; lỗi thì npm run rollback (runbook §10.4)' });
  }
  return a;
}

// Gói đầy đủ cho Admin/CLI. db: DatabaseSync đang mở; owner: chủ dữ liệu.
export function collectHealth({ db, dbFile, owner, backupDir, stagingDir, github, now = Date.now() }) {
  const d = dbHealth(db, dbFile);
  let sync = null, links = [];
  if (d.state !== 'error' && owner) {
    try { sync = syncHealth(db, owner, now); } catch (e) { sync = { error: e.message, failing: [], stale: [] }; }
    try { links = brokenLinks(db, owner); } catch { links = []; }
  }
  const backup = latestBackup(backupDir, now);
  const staging = stagingStatus(stagingDir);
  const alerts = computeAlerts({ db: d, sync, links, backup, staging });
  return { at: new Date(now).toISOString(), ok: !alerts.some(x => x.level === 'bad'), db: d, github: github || null, sync, links, backup, staging, alerts };
}
