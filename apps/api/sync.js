// DevOrbit · apps/api · module đồng bộ repo (M1.2)
// - Chỉ đồng bộ repo được chọn (project_repo), không phải mọi repo của chủ.
// - Tăng trưởng theo cursor, upsert theo provider ID, giữ chỉnh tay.
// - 429/408/5xx/timeout: tự thử lại tối đa `retries` lần (backoff lũy thừa + jitter, tôn trọng Retry-After, trần 30 s);
//   hết lượt => throttled/timeout/failed, dữ liệu cũ giữ nguyên. 403/404: mất quyền — ngừng đọc ngay, không thử lại.
// - Một repo chỉ có một job đang chạy: gọi lại trong lúc chạy trả về job đó (không chạy chồng).
// - webhook: trùng request_id thì bỏ qua, không ghi đè trạng thái mới.
import { HttpError, audit, nowIso } from './store.js';

export function createSyncEngine(store, adapter, { retries = 3, retryBaseMs = 1000, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const db = store.db;
  const RETRYABLE = st => st === 429 || st === 408 || (st >= 500 && st <= 599);
  const isTimeout = err => err?.name === 'TimeoutError' || /timeout|time out/i.test(String(err?.message || ''));
  const delayFor = (err, n) => Math.min(30_000, err?.retryAfter > 0 ? err.retryAfter * 1000 : retryBaseMs * 2 ** n + Math.floor(Math.random() * retryBaseMs));

  function providerId(repoId, ownerId) {
    const row = db.prepare('SELECT provider_repo_id, name FROM repository WHERE id = ? AND owner_id = ?').get(repoId, ownerId);
    if (!row) throw new HttpError(404, 'Repo không kết nối');
    return row;
  }

  function startSync(ownerId, repoId, { requestId = null, actor = 'system', manual = false } = {}) {
    const repo = providerId(repoId, ownerId);
    if (repo.disconnected) throw new HttpError(409, 'Repo đã ngắt kết nối — nối lại trước khi đồng bộ');
    if (requestId) {
      const dup = db.prepare('SELECT * FROM sync_run WHERE owner_id = ? AND request_id = ?').get(ownerId, requestId);
      if (dup) return { jobId: dup.id, state: dup.state, duplicate: true, note: 'Bỏ qua delivery trùng (webhook)' };
    }
    // Job đang chạy (bắt đầu < 10 phút) => trả lại job đó; job treo lâu hơn coi như hỏng, cho chạy mới.
    const running = db.prepare("SELECT id FROM sync_run WHERE owner_id = ? AND repo_id = ? AND state IN ('running','retrying') AND started_at > ? ORDER BY started_at DESC LIMIT 1")
      .get(ownerId, repoId, new Date(Date.now() - 600_000).toISOString());
    if (running) return { jobId: running.id, state: 'running', duplicate: true, note: 'Repo đang đồng bộ — không chạy chồng' };
    const id = 'job-' + Math.random().toString(36).slice(2, 12);
    db.prepare('INSERT INTO sync_run(owner_id,id,repo_id,cursor,request_id,state,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(ownerId, id, repoId, null, requestId, 'running', nowIso(), nowIso(), nowIso());
    audit(db, ownerId, actor, 'sync.start', repoId, id + (manual ? ' · thủ công' : ''));
    setImmediate(() => runJob(id, ownerId, repoId, repo.provider_repo_id).catch(() => {}));
    return { jobId: id, state: 'running' };
  }

  async function runJob(jobId, ownerId, repoId, providerRepoId) {
    const fail = (state, errorText) => {
      db.prepare('UPDATE sync_run SET state = ?, error = ?, finished_at = ?, updated_at = ? WHERE id = ?').run(state, errorText, nowIso(), nowIso(), jobId);
      audit(db, ownerId, 'system', 'sync.' + state, repoId, jobId + ' · ' + errorText);
      return state;
    };
    try {
      let result;
      for (let n = 0; ; n++) {
        try { result = await adapter.syncRepo(providerRepoId, ownerId, { jobId, attempt: n + 1 }); break; }
        catch (err) {
          const st = err.status || 0;
          if (n >= retries || !(RETRYABLE(st) || (!st && isTimeout(err)))) throw err;
          const wait = delayFor(err, n);
          db.prepare("UPDATE sync_run SET state = 'retrying', error = ?, updated_at = ? WHERE id = ?")
            .run(`Lần ${n + 1}/${retries + 1} lỗi (${st || 'timeout'}) — thử lại sau ${Math.round(wait / 100) / 10} s`, nowIso(), jobId);
          await sleep(wait);
        }
      }
      upsertItems(ownerId, repoId, result);
      if (result.repo?.lastSync)
        db.prepare('UPDATE repository SET last_sync = ?, updated_at = ? WHERE id = ?').run(result.repo.lastSync, nowIso(), repoId);
      db.prepare('UPDATE sync_run SET cursor = ?, state = ?, finished_at = ?, updated_at = ? WHERE id = ?')
        .run(result.cursor ?? null, result.stale ? 'stale' : 'success', nowIso(), nowIso(), jobId);
      db.prepare('UPDATE sync_run SET error = NULL WHERE id = ?').run(jobId);
      audit(db, ownerId, 'system', result.stale ? 'sync.stale' : 'sync.success', repoId, jobId);
    } catch (err) {
      const status = err.status || 0;
      let state = 'failed', text = String(err.message || err);
      if (status === 429) { state = 'throttled'; text = '429 · giới hạn API — thử lại sau (backoff + jitter)'; }
      else if (status === 403 || status === 404) { state = 'permission-lost'; text = 'Mất quyền hoặc repo bị xóa — ngừng đọc, giữ dữ liệu cũ, không tự xóa/xuất bản'; }
      else if (status === 408 || /timeout|time out/i.test(text)) { state = 'timeout'; text = 'Hết thời gian — thử lại có giới hạn'; }
      fail(state, text);
    }
  }

  function upsertItems(ownerId, repoId, result) {
    const projects = db.prepare('SELECT project_id FROM project_repo WHERE repo_id = ? AND owner_id = ?').all(repoId, ownerId);
    // Repo đổi tên ở nguồn: cùng provider ID => cập nhật tên, giữ id nội bộ và mọi liên kết.
    if (result.repo?.name) db.prepare('UPDATE repository SET name = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND name <> ?').run(result.repo.name, nowIso(), repoId, ownerId, result.repo.name);
    // Check CI lưu theo repo, kể cả khi lần đồng bộ không có việc mới.
    for (const check of result.checks || []) {
      db.prepare('INSERT INTO check_run(owner_id,repo_id,id,sha,name,status,concluded_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(owner_id,sha,name) DO UPDATE SET status = excluded.status, concluded_at = excluded.concluded_at')
        .run(ownerId, repoId, 'cr-' + check.sha.slice(0, 12) + '-' + check.name, check.sha, check.name, check.status, check.concludedAt);
    }
    if (!projects.length || !result.items?.length) return;
    const projectId = projects[0].project_id;
    for (const item of result.items) {
      const existing = db.prepare('SELECT * FROM work_item WHERE id = ? AND owner_id = ?').get(item.id, ownerId);
      if (existing) {
        // giữ chỉnh tay: chỉ cập nhật state từ nguồn, không đụng evidence, reviewer, blocked_reason.
        // Đã nghiệm thu (accepted) mà nguồn chỉ báo "đóng" (review) => giữ accepted, không tụt trạng thái.
        if (existing.state === 'accepted' && item.state === 'review') continue;
        db.prepare('UPDATE work_item SET state = ?, updated_at = ? WHERE id = ? AND owner_id = ?').run(item.state, nowIso(), item.id, ownerId);
      } else {
        db.prepare('INSERT INTO work_item(owner_id,project_id,id,title,state,weight,evidence,reviewer,issue_ref,labels,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(ownerId, projectId, item.id, item.title, item.state, item.weight, item.evidence ?? null, item.reviewer ?? null,
            item.issueRef ?? null, item.labels?.length ? JSON.stringify(item.labels) : null, nowIso(), nowIso());
      }
    }
  }

  function getJob(ownerId, jobId) {
    const row = db.prepare('SELECT * FROM sync_run WHERE id = ?').get(jobId);
    if (!row) throw new HttpError(404, 'Job không tồn tại');
    if (row.owner_id !== ownerId) throw new HttpError(403, 'Job của chủ khác');
    return row;
  }

  function disconnect(ownerId, repoId, actor) {
    const r = db.prepare('UPDATE repository SET disconnected = 1, updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), repoId, ownerId);
    if (!r.changes) throw new HttpError(404, 'Repo không tồn tại');
    audit(db, ownerId, actor, 'repo.disconnect', repoId);
  }

  function reconnect(ownerId, repoId, actor) {
    const r = db.prepare('UPDATE repository SET disconnected = 0, updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), repoId, ownerId);
    if (!r.changes) throw new HttpError(404, 'Repo không tồn tại');
    audit(db, ownerId, actor, 'repo.reconnect', repoId);
  }

  function syncHistory(ownerId, repoId) {
    return db.prepare('SELECT * FROM sync_run WHERE owner_id = ? AND repo_id = ? ORDER BY started_at DESC LIMIT 20').all(ownerId, repoId);
  }

  return { startSync, getJob, disconnect, reconnect, syncHistory };
}
