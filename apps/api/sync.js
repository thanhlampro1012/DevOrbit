// DevOrbit · apps/api · module đồng bộ repo (M1.2 → M6.2 → Pha 2)
// - Chỉ đồng bộ repo được chọn (đã nhập, chưa ngắt), không phải mọi repo của chủ.
// - Job BỀN VỮNG trong SQLite (Pha 2): queued → running ⇄ retrying → success | stale | throttled | permission-lost | timeout
//   | failed | cancelled, kèm attempt, next_run_at, truncated. Server khởi động lại => resume() nhận lại job dở dang.
// - Mỗi repo chỉ một job đang hoạt động (kiểm + ghi trong BEGIN IMMEDIATE nên cả CLI lẫn server cùng tôn trọng).
// - 429/408/5xx/timeout: thử lại tối đa `retries` lần (backoff lũy thừa + jitter, tôn trọng Retry-After, trần 30 s);
//   hết lượt => throttled/timeout/failed, dữ liệu cũ giữ nguyên. 403/404 ở repo: mất quyền — ngừng ngay, không thử lại.
// - Thiếu quyền một phần (checks, alerts…): adapter trả null => KHÔNG ghi đè dữ liệu cũ, lưu missing_permissions để UI
//   hiện "Chưa có dữ liệu (thiếu quyền …)". Chạm trần trang => truncated, không tiến watermark.
// - webhook: trùng request_id thì bỏ qua, không ghi đè trạng thái mới.
import { randomBytes, createHash } from 'node:crypto';
import { HttpError, audit, nowIso } from './store.js';
import { logEvent } from '../../packages/domain/logger.js';

export const ACTIVE_STATES = ['queued', 'running', 'retrying'];
export const JOB_STATES = [...ACTIVE_STATES, 'success', 'stale', 'throttled', 'permission-lost', 'timeout', 'failed', 'cancelled'];
const ACTIVE_SQL = "('queued','running','retrying')";
const SINCE_PERMS = ['contents', 'pull_requests']; // phần đọc theo watermark (commit, PR)
const LIVE_RUNNERS = new Set(); // theo dõi mọi engine đang sống trong cùng tiến trình Node

const abortError = () => Object.assign(new Error('Đã hủy'), { name: 'AbortError' });
const defaultSleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(abortError());
  const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
  const onAbort = () => { clearTimeout(t); reject(abortError()); };
  signal?.addEventListener('abort', onAbort, { once: true });
});

export function createSyncEngine(store, adapter, {
  retries = 3, retryBaseMs = 1000, sleep = defaultSleep,
  leaseMs = 600_000,                                    // job "đang chạy" không cập nhật quá lâu => coi như bị bỏ dở
  runner = `${process.pid}:${randomBytes(4).toString('hex')}`, // định danh tiến trình đang chạy job (server hoặc CLI)
  isAlive                                               // (runner) => bool; mặc định: pid còn sống (cùng pid: chỉ chính engine này)
} = {}) {
  const db = store.db;
  const RETRYABLE = st => st === 429 || st === 408 || (st >= 500 && st <= 599);
  const isTimeout = err => err?.name === 'TimeoutError' || /timeout|time out/i.test(String(err?.message || ''));
  const delayFor = (err, n) => Math.min(30_000, err?.retryAfter > 0 ? err.retryAfter * 1000 : retryBaseMs * 2 ** n + Math.floor(Math.random() * retryBaseMs));
  const alive = isAlive || (r => {
    const [pid] = String(r || '').split(':');
    if (!pid) return false;
    if (Number(pid) === process.pid) return LIVE_RUNNERS.has(r);
    try { process.kill(Number(pid), 0); return true; } catch { return false; }
  });
  LIVE_RUNNERS.add(runner);
  const live = new Map();   // jobId => AbortController (job đang chạy trong tiến trình này)
  const timers = new Map(); // jobId => timeout chờ chạy
  let stopped = false;

  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const out = fn(); db.exec('COMMIT'); return out; }
    catch (e) { try { db.exec('ROLLBACK'); } catch { /* đã rollback */ } throw e; }
  }
  const repoOf = (repoId, ownerId) => db.prepare('SELECT * FROM repository WHERE id = ? AND owner_id = ?').get(repoId, ownerId);
  const jobRow = id => db.prepare('SELECT * FROM sync_run WHERE id = ?').get(id);
  const isCancelled = id => jobRow(id)?.state === 'cancelled';

  // Job hoạt động nhưng runner đã chết và quá hạn lease => đóng lại là failed (không để treo mãi chặn repo).
  function reapAbandoned(ownerId, repoId) {
    const cutoff = new Date(Date.now() - leaseMs).toISOString();
    for (const j of db.prepare(`SELECT * FROM sync_run WHERE owner_id = ? AND repo_id = ? AND state IN ${ACTIVE_SQL} AND updated_at <= ?`).all(ownerId, repoId, cutoff)) {
      if (j.runner && alive(j.runner)) continue;
      db.prepare(`UPDATE sync_run SET state = 'failed', error = ?, finished_at = ?, updated_at = ? WHERE id = ? AND state IN ${ACTIVE_SQL}`)
        .run('Bị bỏ dở (tiến trình chạy job đã dừng) — đã đóng', nowIso(), nowIso(), j.id);
    }
  }

  function startSync(ownerId, repoId, { requestId = null, actor = 'system', manual = false } = {}) {
    const repo = repoOf(repoId, ownerId);
    if (!repo) throw new HttpError(404, 'Repo không kết nối');
    if (repo.disconnected) throw new HttpError(409, 'Repo đã ngắt kết nối — nối lại trước khi đồng bộ');
    const out = tx(() => {
      if (requestId) {
        const dup = db.prepare('SELECT * FROM sync_run WHERE owner_id = ? AND request_id = ?').get(ownerId, requestId);
        if (dup) return { jobId: dup.id, state: dup.state, duplicate: true, note: 'Bỏ qua delivery trùng (webhook)' };
      }
      reapAbandoned(ownerId, repoId);
      const active = db.prepare(`SELECT id, state FROM sync_run WHERE owner_id = ? AND repo_id = ? AND state IN ${ACTIVE_SQL} ORDER BY created_at DESC LIMIT 1`).get(ownerId, repoId);
      if (active) return { jobId: active.id, state: active.state, duplicate: true, note: 'Repo đang đồng bộ — không chạy chồng' };
      const id = 'job-' + randomBytes(8).toString('hex');
      const t = nowIso();
      db.prepare('INSERT INTO sync_run(owner_id,id,repo_id,cursor,request_id,state,attempt,next_run_at,actor,started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(ownerId, id, repoId, null, requestId, 'queued', 0, t, actor, t, t, t);
      audit(db, ownerId, actor, 'sync.start', repoId, id + (manual ? ' · thủ công' : ''));
      return { jobId: id, state: 'queued' };
    });
    if (!out.duplicate) schedule(out.jobId, 0);
    return out;
  }

  function schedule(jobId, delay) {
    if (stopped) return;
    clearTimeout(timers.get(jobId));
    const t = setTimeout(() => { timers.delete(jobId); runJob(jobId).catch(() => {}); }, Math.max(0, delay));
    timers.set(jobId, t);
  }

  async function runJob(jobId) {
    if (stopped) return;
    // Nhận job nguyên tử: chỉ một tiến trình chuyển được queued/retrying => running.
    const claimed = db.prepare(`UPDATE sync_run SET state = 'running', runner = ?, updated_at = ? WHERE id = ? AND state IN ('queued','retrying')`).run(runner, nowIso(), jobId);
    if (!claimed.changes) return;
    const job = jobRow(jobId);
    const ownerId = job.owner_id, repoId = job.repo_id;
    const repo = repoOf(repoId, ownerId);
    const finish = (state, errorText) => {
      const r = db.prepare(`UPDATE sync_run SET state = ?, error = ?, next_run_at = NULL, finished_at = ?, updated_at = ? WHERE id = ? AND runner = ? AND state IN ${ACTIVE_SQL}`)
        .run(state, errorText, nowIso(), nowIso(), jobId, runner);
      if (r.changes) audit(db, ownerId, 'system', 'sync.' + state, repoId, jobId + ' · ' + errorText);
      if (r.changes && ['failed', 'throttled', 'permission-lost', 'timeout'].includes(state)) logEvent('integration_error', { where: 'sync', state, repo: repoId, job: jobId, error: errorText });
      return state;
    };
    if (!repo || repo.disconnected) return finish('cancelled', 'Repo không còn kết nối');
    const ac = new AbortController();
    live.set(jobId, ac);
    try {
      let result, attemptStartedAt, n = Number(job.attempt) || 0;
      for (;;) {
        if (stopped || isCancelled(jobId)) return;
        n++;
        attemptStartedAt = nowIso();
        const upd = db.prepare(`UPDATE sync_run SET attempt = ?, state = 'running', next_run_at = NULL, updated_at = ? WHERE id = ? AND runner = ? AND state IN ('running','retrying')`).run(n, attemptStartedAt, jobId, runner);
        if (!upd.changes) return;
        try {
          result = await adapter.syncRepo(repo.provider_repo_id, ownerId, { jobId, attempt: n, since: repo.sync_watermark || null, signal: ac.signal });
          break;
        } catch (err) {
          if (stopped || ac.signal.aborted || isCancelled(jobId)) return;
          const st = err.status || 0;
          if (n > retries || err.disabled || !(RETRYABLE(st) || (!st && isTimeout(err)))) throw err;
          const wait = delayFor(err, n - 1);
          const retrying = db.prepare(`UPDATE sync_run SET state = 'retrying', error = ?, next_run_at = ?, updated_at = ? WHERE id = ? AND runner = ? AND state = 'running'`)
            .run(`Lần ${n}/${retries + 1} lỗi (${st || 'timeout'}) — thử lại sau ${Math.round(wait / 100) / 10} s`, new Date(Date.now() + wait).toISOString(), nowIso(), jobId, runner);
          if (!retrying.changes) return;
          try { await sleep(wait, ac.signal); } catch { return; } // bị hủy trong lúc chờ
          if (stopped || isCancelled(jobId)) return;
          // Chỉ tiếp tục nếu job vẫn còn là retrying và thuộc runner này (không hồi sinh job đã bị reap).
          const reclaimed = db.prepare(`UPDATE sync_run SET state = 'running', runner = ?, updated_at = ? WHERE id = ? AND runner = ? AND state = 'retrying'`).run(runner, nowIso(), jobId, runner);
          if (!reclaimed.changes) return;
        }
      }
      // Hủy hoặc bị thu hồi trong lúc adapter đang chạy => bỏ kết quả, không ghi gì.
      tx(() => {
        if (stopped || isCancelled(jobId)) return;
        const cur = jobRow(jobId);
        if (!cur || cur.runner !== runner || !ACTIVE_STATES.includes(cur.state)) return;
        persist(ownerId, repoId, result, attemptStartedAt);
        const missing = Array.isArray(result.missingPermissions) ? result.missingPermissions : [];
        db.prepare(`UPDATE sync_run SET cursor = ?, state = ?, error = NULL, truncated = ?, missing_permissions = ?, incomplete_reason = ?, next_run_at = NULL, finished_at = ?, updated_at = ? WHERE id = ? AND runner = ?`)
          .run(result.cursor ?? null, result.stale ? 'stale' : 'success', result.truncated ? 1 : 0, JSON.stringify(missing), result.incompleteReason ?? null, nowIso(), nowIso(), jobId, runner);
        audit(db, ownerId, 'system', result.stale ? 'sync.stale' : 'sync.success', repoId, jobId + (result.truncated ? ' · bị cắt' : '') + (missing.length ? ' · thiếu quyền ' + missing.join(',') : ''));
      });
    } catch (err) {
      const status = err.status || 0;
      let state = 'failed', text = String(err.message || err);
      if (status === 429) { state = 'throttled'; text = '429 · giới hạn API — thử lại sau (backoff + jitter)'; }
      else if (status === 403 || status === 404) { state = 'permission-lost'; text = 'Mất quyền hoặc repo bị xóa — ngừng đọc, giữ dữ liệu cũ, không tự xóa/xuất bản'; }
      else if (status === 408 || /timeout|time out/i.test(text)) { state = 'timeout'; text = 'Hết thời gian — thử lại có giới hạn'; }
      finish(state, text);
    } finally {
      live.delete(jobId);
    }
  }

  function persist(ownerId, repoId, result, attemptStartedAt) {
    upsertItems(ownerId, repoId, result);
    const t = nowIso();
    for (const c of result.commits || []) {
      if (!c?.sha) continue;
      db.prepare('INSERT INTO commit_log(owner_id,repo_id,sha,msg,author,ts) VALUES (?,?,?,?,?,?) ON CONFLICT(owner_id, sha) DO UPDATE SET msg = excluded.msg, author = excluded.author, ts = excluded.ts')
        .run(ownerId, repoId, c.sha, c.msg ?? null, c.author ?? null, c.ts ?? null);
    }
    for (const p of result.pulls || []) {
      db.prepare('INSERT INTO pull_request(owner_id,repo_id,number,title,state,head_sha,url,updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(owner_id, repo_id, number) DO UPDATE SET title = excluded.title, state = excluded.state, head_sha = excluded.head_sha, url = excluded.url, updated_at = excluded.updated_at')
        .run(ownerId, repoId, p.number, p.title ?? null, p.state ?? null, p.headSha ?? null, p.url ?? null, p.updatedAt ?? null);
    }
    for (const r of result.releases || []) {
      const relId = 'rel-' + createHash('sha256').update(repoId + '\n' + r.tag).digest('hex').slice(0, 16);
      db.prepare('INSERT INTO release(owner_id,repo_id,id,tag,sha,channel,created_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(owner_id, repo_id, tag) DO UPDATE SET sha = excluded.sha, channel = excluded.channel')
        .run(ownerId, repoId, relId, r.tag, r.sha ?? null, r.channel || 'stable', r.createdAt || t);
      const rel = db.prepare('SELECT id FROM release WHERE owner_id = ? AND repo_id = ? AND tag = ?').get(ownerId, repoId, r.tag);
      for (const a of r.assets || []) {
        // Có SHA-256 từ nguồn => 'digest' (GitHub tính khi tải lên); không có => 'unverified'. Giữ 'broken'/'revoked' do chủ/kiểm link đặt.
        db.prepare(`INSERT INTO asset(owner_id,release_id,id,name,size,sha256,url,state,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET name = excluded.name, size = excluded.size, sha256 = excluded.sha256, url = excluded.url, updated_at = excluded.updated_at,
            state = CASE WHEN asset.state IN ('broken','revoked') THEN asset.state ELSE excluded.state END`)
          .run(ownerId, rel.id, a.id, a.name, a.size ?? null, a.sha256 ?? null, a.url ?? null, a.sha256 ? 'digest' : 'unverified', t, t);
      }
    }
    if (Array.isArray(result.alerts)) {
      for (const a of result.alerts) {
        db.prepare('INSERT INTO package_alert(owner_id,repo_id,id,pkg,severity,message,state,url,updated_at) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET pkg = excluded.pkg, severity = excluded.severity, message = excluded.message, state = excluded.state, url = excluded.url, updated_at = excluded.updated_at')
          .run(ownerId, repoId, a.id, a.pkg, a.severity, a.message ?? null, a.state || 'open', a.url ?? null, t);
      }
      // Danh sách cảnh báo mở ĐẦY ĐỦ (không bị cắt) => cảnh báo cũ không còn trong danh sách đã được xử lý ở nguồn.
      if (!(result.truncatedParts || []).includes('alerts')) {
        const keep = new Set(result.alerts.map(a => a.id));
        for (const old of db.prepare("SELECT id FROM package_alert WHERE owner_id = ? AND repo_id = ? AND state = 'open'").all(ownerId, repoId))
          if (!keep.has(old.id)) db.prepare("UPDATE package_alert SET state = 'fixed', updated_at = ? WHERE id = ?").run(t, old.id);
      }
    }
    const missing = Array.isArray(result.missingPermissions) ? result.missingPermissions : [];
    // Watermark chỉ tiến khi phần đọc theo `since` (issue, commit, PR) ĐẦY ĐỦ: không cắt, không stale, không thiếu quyền contents/pull_requests.
    // Thiếu quyền checks/dependabot_alerts không chặn: hai phần này luôn đọc lại toàn bộ, không phụ thuộc watermark.
    const complete = !result.truncated && !result.stale && !missing.some(k => SINCE_PERMS.includes(k));
    db.prepare('UPDATE repository SET missing_permissions = ?, truncated = ?, sync_watermark = CASE WHEN ? THEN ? ELSE sync_watermark END, updated_at = ? WHERE id = ? AND owner_id = ?')
      .run(JSON.stringify(missing), result.truncated ? 1 : 0, complete ? 1 : 0, attemptStartedAt, t, repoId, ownerId);
    if (result.repo?.lastSync)
      db.prepare('UPDATE repository SET last_sync = ? WHERE id = ? AND owner_id = ?').run(result.repo.lastSync, repoId, ownerId);
  }

  function upsertItems(ownerId, repoId, result) {
    const projects = db.prepare('SELECT project_id FROM project_repo WHERE repo_id = ? AND owner_id = ?').all(repoId, ownerId);
    // Repo đổi tên ở nguồn: cùng provider ID => cập nhật tên, giữ id nội bộ và mọi liên kết.
    if (result.repo?.name) db.prepare('UPDATE repository SET name = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND name <> ?').run(result.repo.name, nowIso(), repoId, ownerId, result.repo.name);
    // Check CI lưu theo repo, kể cả khi lần đồng bộ không có việc mới. null (thiếu quyền) => không đụng dữ liệu cũ.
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

  const present = row => row && ({ ...row, truncated: !!row.truncated, missingPermissions: row.missing_permissions ? JSON.parse(row.missing_permissions) : [] });

  function getJob(ownerId, jobId) {
    const row = jobRow(jobId);
    if (!row) throw new HttpError(404, 'Job không tồn tại');
    if (row.owner_id !== ownerId) throw new HttpError(403, 'Job của chủ khác');
    return present(row);
  }

  function listJobs(ownerId, { limit = 30 } = {}) {
    return db.prepare('SELECT * FROM sync_run WHERE owner_id = ? ORDER BY created_at DESC LIMIT ?').all(ownerId, Math.min(100, Math.max(1, limit))).map(present);
  }

  // Hủy: job chưa xong => cancelled ngay trong DB (mọi tiến trình đều thấy), ngắt request đang chạy nếu job ở tiến trình này.
  function cancel(ownerId, jobId, actor = 'system') {
    const row = getJob(ownerId, jobId);
    if (!ACTIVE_STATES.includes(row.state)) throw new HttpError(409, `Job đã kết thúc (${row.state}) — không hủy được`);
    const r = db.prepare(`UPDATE sync_run SET state = 'cancelled', error = ?, next_run_at = NULL, finished_at = ?, updated_at = ? WHERE id = ? AND state IN ${ACTIVE_SQL}`)
      .run('Đã hủy bởi ' + actor, nowIso(), nowIso(), jobId);
    if (!r.changes) throw new HttpError(409, 'Job vừa kết thúc — không hủy được');
    clearTimeout(timers.get(jobId)); timers.delete(jobId);
    live.get(jobId)?.abort();
    audit(db, ownerId, actor, 'sync.cancel', row.repo_id, jobId);
    return getJob(ownerId, jobId);
  }

  // Sau khi server (hoặc CLI) khởi động: nhận lại job dở dang của tiến trình đã chết. Lần thử bị gián đoạn vẫn tính.
  function resume() {
    let resumed = 0;
    for (const j of db.prepare(`SELECT * FROM sync_run WHERE state IN ${ACTIVE_SQL} ORDER BY created_at`).all()) {
      if (live.has(j.id) || timers.has(j.id)) continue;           // của chính engine này
      if (j.runner && j.runner !== runner && alive(j.runner)) continue; // tiến trình khác còn sống đang chạy
      const repo = repoOf(j.repo_id, j.owner_id);
      const close = (state, text) => {
        db.prepare(`UPDATE sync_run SET state = ?, error = ?, next_run_at = NULL, finished_at = ?, updated_at = ? WHERE id = ? AND state IN ${ACTIVE_SQL}`).run(state, text, nowIso(), nowIso(), j.id);
        audit(db, j.owner_id, 'system', 'sync.' + state, j.repo_id, j.id + ' · ' + text);
      };
      if (!repo || repo.disconnected) { close('cancelled', 'Repo không còn kết nối khi tiếp tục sau khởi động lại'); continue; }
      if (j.state === 'running' && Number(j.attempt) > retries) { close('failed', 'Gián đoạn khi tiến trình dừng; đã hết lượt thử'); continue; }
      const wait = j.state === 'retrying' && j.next_run_at ? Math.max(0, Date.parse(j.next_run_at) - Date.now()) : 0;
      db.prepare(`UPDATE sync_run SET state = 'queued', runner = NULL, error = ?, next_run_at = ?, updated_at = ? WHERE id = ? AND state IN ${ACTIVE_SQL}`)
        .run(`Tiếp tục sau khởi động lại (đã thử ${Number(j.attempt) || 0} lần)`, new Date(Date.now() + wait).toISOString(), nowIso(), j.id);
      audit(db, j.owner_id, 'system', 'sync.resume', j.repo_id, j.id);
      schedule(j.id, wait);
      resumed++;
    }
    return resumed;
  }

  // Chờ job kết thúc (CLI). Không giới hạn tiến trình: job của tiến trình khác cũng chờ được (đọc DB).
  async function waitFor(ownerId, jobId, { pollMs = 100, timeoutMs = 15 * 60_000 } = {}) {
    const until = Date.now() + timeoutMs;
    for (;;) {
      const j = getJob(ownerId, jobId);
      if (!ACTIVE_STATES.includes(j.state)) return j;
      if (Date.now() > until) throw new Error('Quá thời gian chờ job ' + jobId);
      await new Promise(r => setTimeout(r, pollMs));
    }
  }

  // Dừng engine (đóng server/DB): hủy hẹn giờ, ngắt request; job đang dở vẫn nằm trong DB để lần sau resume().
  function stop() {
    stopped = true;
    LIVE_RUNNERS.delete(runner);
    for (const t of timers.values()) clearTimeout(t);
    timers.clear();
    for (const ac of live.values()) ac.abort();
  }

  function disconnect(ownerId, repoId, actor) {
    const r = db.prepare('UPDATE repository SET disconnected = 1, updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), repoId, ownerId);
    if (!r.changes) throw new HttpError(404, 'Repo không tồn tại');
    // Ngắt kết nối = ngừng đọc: hủy job đang chờ/chạy của repo này.
    for (const j of db.prepare(`SELECT id FROM sync_run WHERE owner_id = ? AND repo_id = ? AND state IN ${ACTIVE_SQL}`).all(ownerId, repoId))
      try { cancel(ownerId, j.id, actor); } catch { /* vừa kết thúc */ }
    audit(db, ownerId, actor, 'repo.disconnect', repoId);
  }

  function reconnect(ownerId, repoId, actor) {
    const r = db.prepare('UPDATE repository SET disconnected = 0, updated_at = ? WHERE id = ? AND owner_id = ?').run(nowIso(), repoId, ownerId);
    if (!r.changes) throw new HttpError(404, 'Repo không tồn tại');
    audit(db, ownerId, actor, 'repo.reconnect', repoId);
  }

  function syncHistory(ownerId, repoId) {
    return db.prepare('SELECT * FROM sync_run WHERE owner_id = ? AND repo_id = ? ORDER BY started_at DESC LIMIT 20').all(ownerId, repoId).map(present);
  }

  return { startSync, getJob, listJobs, cancel, resume, waitFor, stop, disconnect, reconnect, syncHistory, runner };
}
