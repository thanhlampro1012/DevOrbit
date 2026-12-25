// DevOrbit · packages/domain · schema + migration SQLite
// Mọi entity riêng có ownerId, id bất biến, createdAt, updatedAt, revision.
// Khóa duy nhất theo owner + ID nguồn (provider_repo_id), không theo tên.

const BASE = `
CREATE TABLE IF NOT EXISTS owner(id TEXT PRIMARY KEY, display_name TEXT NOT NULL, locale TEXT NOT NULL DEFAULT 'vi', tz TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh');
CREATE TABLE IF NOT EXISTS session(owner_id TEXT NOT NULL REFERENCES owner(id), id TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, UNIQUE(owner_id, uid));
CREATE TABLE IF NOT EXISTS project(owner_id TEXT NOT NULL, id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT, description TEXT, group_type TEXT DEFAULT 'product', star INTEGER NOT NULL DEFAULT 0, next_step TEXT, status_reason TEXT, revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS repository(owner_id TEXT NOT NULL, id TEXT PRIMARY KEY, provider_repo_id TEXT NOT NULL, name TEXT NOT NULL, url TEXT, is_private INTEGER NOT NULL DEFAULT 1, default_branch TEXT DEFAULT 'main', last_sync TEXT, disconnected INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(owner_id, provider_repo_id));
CREATE TABLE IF NOT EXISTS project_repo(owner_id TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES project(id), repo_id TEXT NOT NULL REFERENCES repository(id), label TEXT, PRIMARY KEY(owner_id, project_id, repo_id));
CREATE TABLE IF NOT EXISTS milestone(owner_id TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES project(id), id TEXT PRIMARY KEY, title TEXT NOT NULL, due TEXT, status TEXT DEFAULT 'open', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS work_item(owner_id TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES project(id), milestone_id TEXT, id TEXT PRIMARY KEY, parent_id TEXT, title TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'todo', blocked_reason TEXT, handler TEXT, priority TEXT, weight INTEGER NOT NULL DEFAULT 1, due TEXT, labels TEXT, issue_ref TEXT, evidence TEXT, reviewer TEXT, reopen_reason TEXT, revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS dependency(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, from_id TEXT NOT NULL REFERENCES work_item(id), to_id TEXT NOT NULL REFERENCES work_item(id), PRIMARY KEY(owner_id, from_id, to_id));
CREATE TABLE IF NOT EXISTS idea(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT, state TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS agent(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT, scope TEXT, branch TEXT, worktree TEXT, sha TEXT, stale_hours INTEGER NOT NULL DEFAULT 24, last_report_at TEXT, source TEXT DEFAULT 'report', revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS prompt_revision(owner_id TEXT NOT NULL, agent_id TEXT NOT NULL, id TEXT PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS agent_report(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, agent_id TEXT NOT NULL, assignment_id TEXT, id TEXT PRIMARY KEY, report_id TEXT NOT NULL, sha TEXT, status TEXT NOT NULL, summary TEXT NOT NULL, checks TEXT NOT NULL DEFAULT '[]', blockers TEXT NOT NULL DEFAULT '[]', next TEXT NOT NULL DEFAULT '[]', reported_at TEXT NOT NULL, reviewed_by TEXT, review_state TEXT NOT NULL DEFAULT 'pending', revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(owner_id, report_id));
CREATE TABLE IF NOT EXISTS check_run(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), id TEXT PRIMARY KEY, sha TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL, concluded_at TEXT, UNIQUE(owner_id, sha, name));
CREATE TABLE IF NOT EXISTS test_run(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT PRIMARY KEY, summary TEXT, skipped INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'unknown', at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bug(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT PRIMARY KEY, title TEXT NOT NULL, severity TEXT NOT NULL DEFAULT 'P2', repro TEXT, expected TEXT, actual TEXT, env TEXT, fix_sha TEXT, regression_check TEXT, state TEXT NOT NULL DEFAULT 'open', revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS package_alert(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), id TEXT PRIMARY KEY, pkg TEXT NOT NULL, severity TEXT NOT NULL, message TEXT, state TEXT NOT NULL DEFAULT 'open', UNIQUE(owner_id, pkg));
CREATE TABLE IF NOT EXISTS commit_log(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), sha TEXT NOT NULL, msg TEXT, author TEXT, ts TEXT, UNIQUE(owner_id, sha));
CREATE TABLE IF NOT EXISTS pull_request(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), number INTEGER NOT NULL, title TEXT, state TEXT, head_sha TEXT, mergeable INTEGER, checks TEXT, UNIQUE(owner_id, repo_id, number));
CREATE TABLE IF NOT EXISTS release(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), id TEXT PRIMARY KEY, tag TEXT NOT NULL, sha TEXT, channel TEXT NOT NULL DEFAULT 'stable', created_at TEXT NOT NULL, UNIQUE(owner_id, repo_id, tag));
CREATE TABLE IF NOT EXISTS asset(owner_id TEXT NOT NULL, release_id TEXT NOT NULL REFERENCES release(id), id TEXT PRIMARY KEY, name TEXT NOT NULL, os TEXT, arch TEXT, size INTEGER, sha256 TEXT, url TEXT, state TEXT NOT NULL DEFAULT 'unverified', checked_at TEXT, revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS doc(owner_id TEXT NOT NULL, project_id TEXT NOT NULL, id TEXT PRIMARY KEY, title TEXT NOT NULL, markdown TEXT, revision_ref TEXT, note TEXT, revision INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS product_draft(owner_id TEXT NOT NULL, project_id TEXT, id TEXT PRIMARY KEY, slug TEXT NOT NULL, content TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(owner_id, slug));
CREATE TABLE IF NOT EXISTS public_revision(owner_id TEXT NOT NULL, draft_id TEXT NOT NULL REFERENCES product_draft(id), id TEXT PRIMARY KEY, content_hash TEXT NOT NULL, approved_by TEXT, approved_at TEXT, published_at TEXT, withdrawn_at TEXT, state TEXT NOT NULL DEFAULT 'draft', export_dir TEXT, created_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS media(owner_id TEXT NOT NULL, draft_id TEXT NOT NULL, id TEXT PRIMARY KEY, kind TEXT NOT NULL, url TEXT NOT NULL, description TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sync_run(owner_id TEXT NOT NULL, id TEXT PRIMARY KEY, repo_id TEXT, cursor TEXT, request_id TEXT, state TEXT NOT NULL DEFAULT 'running', started_at TEXT NOT NULL, finished_at TEXT, error TEXT, stale INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit_event(owner_id TEXT NOT NULL, id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, subject TEXT, at TEXT NOT NULL, detail TEXT);
CREATE TABLE IF NOT EXISTS daily_metric(owner_id TEXT NOT NULL, date TEXT NOT NULL, slug TEXT NOT NULL, kind TEXT NOT NULL, campaign TEXT, count INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(owner_id, date, slug, kind, campaign));
`;

export const migrations = [
  {
    version: 1,
    up: db => db.exec(BASE),
    down: db => {
      for (const t of ['owner', 'session', 'project', 'repository', 'project_repo', 'milestone', 'work_item', 'dependency', 'idea', 'agent', 'prompt_revision', 'agent_report', 'check_run', 'test_run', 'bug', 'package_alert', 'commit_log', 'pull_request', 'release', 'asset', 'doc', 'product_draft', 'public_revision', 'media', 'sync_run', 'audit_event', 'daily_metric'])
        db.exec(`DROP TABLE IF EXISTS ${t};`);
    }
  },
  {
    // Ví dụ migration có đường lui: cột theo dõi nguồn dữ liệu (Q19).
    version: 2,
    up: db => {
      db.exec(`ALTER TABLE project ADD COLUMN data_source TEXT;`);
      db.exec(`ALTER TABLE project ADD COLUMN last_activity TEXT;`);
      db.exec(`CREATE INDEX IF NOT EXISTS idx_work_state ON work_item(owner_id, project_id, state);`);
      db.exec(`CREATE INDEX IF NOT EXISTS idx_metric_day ON daily_metric(owner_id, date);`);
    },
    down: db => {
      db.exec(`DROP INDEX IF EXISTS idx_metric_day;`);
      db.exec(`DROP INDEX IF EXISTS idx_work_state;`);
      db.exec(`ALTER TABLE project DROP COLUMN last_activity;`);
      db.exec(`ALTER TABLE project DROP COLUMN data_source;`);
    }
  },
  {
    // Lý do hủy (rời mẫu số, ghi lịch sử) — Q05.
    version: 3,
    up: db => { db.exec(`ALTER TABLE work_item ADD COLUMN cancel_reason TEXT;`); },
    down: db => { db.exec(`ALTER TABLE work_item DROP COLUMN cancel_reason;`); }
  },
  {
    // Q09/Q20: chủ sở hữu có nhiều phiên (2 máy) — bỏ UNIQUE(owner_id, uid) ở session.
    // Q10: public_revision lưu snapshot nội dung đã duyệt; trang public chỉ đọc snapshot, không đọc bản nháp.
    version: 4,
    up: db => {
      db.exec(`CREATE TABLE session_v4(owner_id TEXT NOT NULL REFERENCES owner(id), id TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
        INSERT INTO session_v4 SELECT owner_id, id, uid, name, created_at, expires_at FROM session;
        DROP TABLE session; ALTER TABLE session_v4 RENAME TO session;
        CREATE INDEX IF NOT EXISTS idx_session_owner ON session(owner_id, uid);`);
      db.exec(`ALTER TABLE public_revision ADD COLUMN content TEXT;`);
    },
    down: db => {
      db.exec(`ALTER TABLE public_revision DROP COLUMN content;`);
      // Về lại UNIQUE: chỉ giữ phiên mới nhất cho mỗi (owner, uid).
      db.exec(`CREATE TABLE session_v3(owner_id TEXT NOT NULL REFERENCES owner(id), id TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, UNIQUE(owner_id, uid));
        INSERT OR REPLACE INTO session_v3 SELECT owner_id, id, uid, name, created_at, expires_at FROM session ORDER BY created_at;
        DROP INDEX IF EXISTS idx_session_owner; DROP TABLE session; ALTER TABLE session_v3 RENAME TO session;`);
    }
  },
  {
    // M4.3 (Q12/Q13): trạng thái link từng URL công khai của draft (bản tải, demo, nguồn).
    // ok | broken | revoked | unchecked. Gỡ riêng một bản tải = revoked, có hiệu lực ngay ở trang public.
    version: 5,
    up: db => db.exec(`CREATE TABLE IF NOT EXISTS link_state(owner_id TEXT NOT NULL, draft_id TEXT NOT NULL, url TEXT NOT NULL, kind TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'unchecked', note TEXT, checked_at TEXT, PRIMARY KEY(owner_id, draft_id, url));`),
    down: db => db.exec(`DROP TABLE IF EXISTS link_state;`)
  },
  {
    // M5.1: slug cũ ĐÃ DUYỆT chuyển hướng sang slug mới (bản đã gỡ không chuyển hướng);
    // link chiến dịch UTM do chủ sở hữu tạo (M5.2 dùng mã chiến dịch để thống kê).
    version: 6,
    up: db => db.exec(`CREATE TABLE IF NOT EXISTS slug_redirect(owner_id TEXT NOT NULL, slug TEXT NOT NULL, draft_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(owner_id, slug));
      CREATE TABLE IF NOT EXISTS campaign(owner_id TEXT NOT NULL, id TEXT PRIMARY KEY, draft_id TEXT NOT NULL, source TEXT NOT NULL, medium TEXT NOT NULL, campaign TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(owner_id, draft_id, source, medium, campaign));`),
    down: db => db.exec(`DROP TABLE IF EXISTS campaign; DROP TABLE IF EXISTS slug_redirect;`)
  },
  {
    // Pha 1: phiên lưu SHA-256 của token (token thô 256-bit chỉ nằm ở client: cookie HttpOnly hoặc Bearer).
    // id là mã công khai của phiên (để thu hồi từng phiên), KHÔNG dùng để đăng nhập.
    // Phiên cũ (id = token thô, sinh bằng Math.random) bị hủy: chủ dự án đăng nhập lại một lần.
    version: 7,
    up: db => db.exec(`CREATE TABLE session_v7(owner_id TEXT NOT NULL REFERENCES owner(id), id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, uid TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
      DROP INDEX IF EXISTS idx_session_owner; DROP TABLE session; ALTER TABLE session_v7 RENAME TO session;
      CREATE INDEX IF NOT EXISTS idx_session_owner ON session(owner_id, uid);`),
    // Đường lui: về dạng v4. Không khôi phục được token thô từ hash => mọi phiên bị hủy, đăng nhập lại.
    down: db => db.exec(`CREATE TABLE session_v4(owner_id TEXT NOT NULL REFERENCES owner(id), id TEXT PRIMARY KEY, uid TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
      DROP INDEX IF EXISTS idx_session_owner; DROP TABLE session; ALTER TABLE session_v4 RENAME TO session;
      CREATE INDEX IF NOT EXISTS idx_session_owner ON session(owner_id, uid);`)
  },
  {
    // Pha 2: job đồng bộ bền vững (queued → running → retrying → kết thúc) sống qua restart; dữ liệu Quality thật.
    // - sync_run: số lần thử, lúc chạy lại, cờ bị cắt (chạm GITHUB_MAX_PAGES), quyền thiếu, tiến trình đang chạy (runner = pid).
    // - repository: watermark (lần đồng bộ ĐẦY ĐỦ gần nhất) + quyền thiếu + cờ bị cắt của lần gần nhất.
    // - webhook_delivery: chống trùng/replay theo X-GitHub-Delivery.
    // - package_alert: bỏ UNIQUE(owner_id, pkg) (2 repo cùng gói, hoặc 2 cảnh báo cùng gói, từng ghi đè nhau).
    // - pull_request: thời điểm cập nhật + link.
    version: 8,
    up: db => db.exec(`
      ALTER TABLE sync_run ADD COLUMN attempt INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE sync_run ADD COLUMN next_run_at TEXT;
      ALTER TABLE sync_run ADD COLUMN truncated INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE sync_run ADD COLUMN missing_permissions TEXT;
      ALTER TABLE sync_run ADD COLUMN incomplete_reason TEXT;
      ALTER TABLE sync_run ADD COLUMN actor TEXT;
      ALTER TABLE sync_run ADD COLUMN runner TEXT;
      CREATE INDEX IF NOT EXISTS idx_sync_active ON sync_run(owner_id, repo_id, state);
      ALTER TABLE repository ADD COLUMN sync_watermark TEXT;
      ALTER TABLE repository ADD COLUMN missing_permissions TEXT;
      ALTER TABLE repository ADD COLUMN truncated INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE pull_request ADD COLUMN url TEXT;
      ALTER TABLE pull_request ADD COLUMN updated_at TEXT;
      CREATE TABLE IF NOT EXISTS webhook_delivery(delivery_id TEXT PRIMARY KEY, owner_id TEXT, repo_id TEXT, event TEXT, received_at TEXT NOT NULL, result TEXT);
      CREATE INDEX IF NOT EXISTS idx_webhook_at ON webhook_delivery(received_at);
      CREATE TABLE package_alert_v8(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), id TEXT PRIMARY KEY, pkg TEXT NOT NULL, severity TEXT NOT NULL, message TEXT, state TEXT NOT NULL DEFAULT 'open', url TEXT, updated_at TEXT);
      INSERT INTO package_alert_v8(owner_id, repo_id, id, pkg, severity, message, state) SELECT owner_id, repo_id, id, pkg, severity, message, state FROM package_alert;
      DROP TABLE package_alert; ALTER TABLE package_alert_v8 RENAME TO package_alert;
      CREATE INDEX IF NOT EXISTS idx_alert_repo ON package_alert(owner_id, repo_id, state);`),
    // Đường lui: bỏ cột/bảng mới. package_alert về UNIQUE(owner_id, pkg): giữ một cảnh báo mỗi gói (INSERT OR IGNORE).
    down: db => db.exec(`
      CREATE TABLE package_alert_v1(owner_id TEXT NOT NULL, repo_id TEXT NOT NULL REFERENCES repository(id), id TEXT PRIMARY KEY, pkg TEXT NOT NULL, severity TEXT NOT NULL, message TEXT, state TEXT NOT NULL DEFAULT 'open', UNIQUE(owner_id, pkg));
      INSERT OR IGNORE INTO package_alert_v1(owner_id, repo_id, id, pkg, severity, message, state) SELECT owner_id, repo_id, id, pkg, severity, message, state FROM package_alert;
      DROP INDEX IF EXISTS idx_alert_repo; DROP TABLE package_alert; ALTER TABLE package_alert_v1 RENAME TO package_alert;
      DROP INDEX IF EXISTS idx_webhook_at; DROP TABLE IF EXISTS webhook_delivery;
      ALTER TABLE pull_request DROP COLUMN updated_at;
      ALTER TABLE pull_request DROP COLUMN url;
      ALTER TABLE repository DROP COLUMN truncated;
      ALTER TABLE repository DROP COLUMN missing_permissions;
      ALTER TABLE repository DROP COLUMN sync_watermark;
      DROP INDEX IF EXISTS idx_sync_active;
      ALTER TABLE sync_run DROP COLUMN runner;
      ALTER TABLE sync_run DROP COLUMN actor;
      ALTER TABLE sync_run DROP COLUMN incomplete_reason;
      ALTER TABLE sync_run DROP COLUMN missing_permissions;
      ALTER TABLE sync_run DROP COLUMN truncated;
      ALTER TABLE sync_run DROP COLUMN next_run_at;
      ALTER TABLE sync_run DROP COLUMN attempt;`)
  }
];

export function migrate(db, targetVersion = Infinity) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const cur = Number(db.prepare('PRAGMA user_version').get().user_version);
    for (const m of migrations) {
      if (m.version > cur && m.version <= targetVersion) {
        m.up(db);
        db.exec(`PRAGMA user_version = ${m.version}`);
      }
    }
    db.exec('COMMIT');
    return cur;
  } catch (e) {
    try { db.exec('ROLLBACK'); } catch {}
    throw e;
  }
}
