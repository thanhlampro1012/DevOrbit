// DevOrbit · apps/api · store · SQLite (node:sqlite)
// Mọi entity gắn owner_id. Revision tăng mỗi lần sửa (If-Match). Audit cho thao tác.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { migrate, migrations } from '../../packages/domain/schema.js';
import { logEvent, auditEvent } from '../../packages/domain/logger.js';

export function openStore(dbFile, { seed = true } = {}) {
  if (dbFile !== ':memory:') mkdirSync(dirname(dbFile), { recursive: true });
  const db = new DatabaseSync(dbFile);
  // busy_timeout: CLI vận hành (backup/artifact) và server cùng mở DB => chờ tối đa 5 s thay vì lỗi SQLITE_BUSY ngay.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  migrate(db);
  if (seed) seedStore(db);
  return { db, version: migrations.length };
}

export function seedStore(db) {
  const now = new Date().toISOString();
  const has = db.prepare('SELECT COUNT(*) AS n FROM owner').get().n;
  if (has) return;
  const ins = db.prepare('INSERT INTO owner(id, display_name) VALUES (?,?)');
  ins.run('owner-local', 'Chủ dự án (mock)');
  const project = db.prepare('INSERT INTO project(owner_id,id,name,description,group_type,star,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)');
  project.run('owner-local', 'p-happy', 'Happy Meal', 'Lưu quán ở Sài Gòn và cùng chọn món.', 'product', 1, now, now);
  project.run('owner-local', 'p-pet', 'Desktop Pet', 'Người bạn nhỏ trên desktop.', 'product', 0, now, now);
  project.run('owner-local', 'p-eclipse', 'Eclipse', 'Hành động 3D fantasy.', 'game', 0, now, now);
  const repo = db.prepare('INSERT INTO repository(owner_id,id,provider_repo_id,name,url,is_private,default_branch,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)');
  repo.run('owner-local', 'r-meal', 'gh:owner/meal-happy', 'meal-happy', 'https://github.com/owner/meal-happy', 0, 'main', now, now);
  repo.run('owner-local', 'r-pet', 'gh:owner/desktop-pet', 'desktop-pet', 'https://github.com/owner/desktop-pet', 0, 'main', now, now);
  const pr = db.prepare('INSERT INTO project_repo(owner_id,project_id,repo_id) VALUES (?,?,?)');
  pr.run('owner-local', 'p-happy', 'r-meal');
  pr.run('owner-local', 'p-pet', 'r-pet');
  const ms = db.prepare('INSERT INTO milestone(owner_id,project_id,id,title,created_at,updated_at) VALUES (?,?,?,?,?,?)');
  ms.run('owner-local', 'p-happy', 'm-happy-mvp', 'MVP vòng quay món', now, now);
  const wi = db.prepare('INSERT INTO work_item(owner_id,project_id,milestone_id,id,title,state,weight,evidence,reviewer,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  wi.run('owner-local', 'p-happy', 'm-happy-mvp', 'i-1', 'Lọc quán theo khu vực', 'review', 5, null, null, now, now);
  wi.run('owner-local', 'p-happy', 'm-happy-mvp', 'i-2', 'Vòng quay chọn món', 'doing', 8, null, null, now, now);
  wi.run('owner-local', 'p-happy', null, 'i-3', 'Rà soát bộ lọc món', 'todo', 3, null, null, now, now);
  wi.run('owner-local', 'p-pet', null, 'i-4', 'Giới hạn mức dùng RAM', 'blocked', 5, null, null, now, now);
  db.prepare("UPDATE work_item SET blocked_reason = ? WHERE id = 'i-4'").run('Chưa có kết quả đo');
  db.prepare("UPDATE work_item SET state='accepted', evidence='Bản demo + screenshot', reviewer='owner-local' WHERE id='i-4'").run();
  const ag = db.prepare('INSERT INTO agent(owner_id,project_id,id,name,role,branch,last_report_at,source,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
  ag.run('owner-local', 'p-happy', 'ag-claude', 'Claude Code', 'developer', 'main', new Date(Date.now() - 36e5).toISOString(), 'report', now, now);
  const rep = db.prepare('INSERT INTO agent_report(owner_id,project_id,agent_id,assignment_id,id,report_id,sha,status,summary,checks,blockers,next,reported_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  rep.run('owner-local', 'p-happy', 'ag-claude', 'as-1', 'rep-1', 'mock-report-001', null, 'blocked', 'Ví dụ report. Chưa có commit ứng viên.',
    JSON.stringify([{ command: 'npm test', result: 'NOT RUN', evidence: null }]),
    JSON.stringify(['Chưa có commit ứng viên']), JSON.stringify(['Chạy kiểm thử và gắn bằng chứng']),
    new Date(Date.now() - 36e5).toISOString(), now, now);
}

// ---------- helper ----------
export function nowIso() { return new Date().toISOString(); }

export function audit(db, ownerId, actor, action, subject, detail) {
  db.prepare('INSERT INTO audit_event(owner_id,id,actor,action,subject,at,detail) VALUES (?,?,?,?,?,?,?)')
    .run(ownerId, 'ev-' + Math.random().toString(36).slice(2, 10), actor, action, subject ?? '', nowIso(), detail ?? null);
  // Pha 6: sự kiện vận hành quan trọng cũng ra log JSON có cấu trúc (đã che bí mật).
  const ev = auditEvent(action);
  // auth.*: subject là mã phiên (= Bearer) => chỉ ghi 8 ký tự đầu như tab Cài đặt.
  const subj = ev === 'auth' && subject ? String(subject).slice(0, 8) + '…' : subject ?? '';
  if (ev) logEvent(ev, { action, actor, subject: subj, detail: ev === 'auth' ? undefined : detail ?? undefined }, /^sync\.(failed|throttled|permission-lost|timeout)$/.test(action) ? 'warn' : undefined);
}

export function touch(db, table, id, ownerId) {
  db.prepare(`UPDATE ${table} SET revision = revision + 1, updated_at = ? WHERE id = ? AND owner_id = ?`)
    .run(nowIso(), id, ownerId);
  const row = db.prepare(`SELECT revision FROM ${table} WHERE id = ?`).get(id);
  return row ? row.revision : 0;
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; this.message = message; }
}

export function checkIfMatch(db, table, id, ownerId, header) {
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!row) throw new HttpError(404, 'Không tìm thấy bản ghi');
  if (row.owner_id !== ownerId) throw new HttpError(403, 'Không có quyền với bản ghi này');
  if (header != null && String(header) !== String(row.revision))
    throw new HttpError(409, 'Xung đột phiên bản. Dữ liệu đã thay đổi (If-Match không khớp).');
  return row;
}

// Lấy entity theo owner, trả 404 nếu không có / không đúng chủ (403).
export function owned(db, table, id, ownerId) {
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!row) throw new HttpError(404, 'Không tìm thấy');
  if (row.owner_id !== ownerId) throw new HttpError(403, 'Không có quyền với bản ghi này');
  return row;
}

export function listItems(db, ownerId, projectId) {
  const rows = db.prepare('SELECT * FROM work_item WHERE owner_id = ? AND project_id = ? ORDER BY updated_at DESC').all(ownerId, projectId);
  return rows.map(r => ({ ...r, labels: r.labels ? JSON.parse(r.labels) : [] }));
}
