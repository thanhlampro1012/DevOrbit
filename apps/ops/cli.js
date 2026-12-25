// DevOrbit · apps/ops/cli.js · lệnh vận hành (M7.1). Chạy: node apps/ops/cli.js <lệnh> [tùy chọn]
//   backup   [--db FILE] [--out DIR] [--keep N]      sao lưu DB (mặc định DB_FILE hoặc .local/devorbit.db → backups/);
//                                                    --keep N: sau đó dọn còn N bản (giữ bản pre-restore/pre-migrate mới nhất)
//   prune    --keep N [--out DIR] [--dry-run] [--include-safety]  retention: xóa backup cũ (.db + .json + .withdrawn.jsonl)
//   backup-copy --dest DIR [--file BACKUP.db] [--out DIR]  chép backup mới nhất RA NGOÀI repo (OneDrive/Drive/ổ rời), verify SHA-256 tại đích
//   status   [--db FILE] [--out DIR] [--target DIR] [--strict]  sức khỏe + cảnh báo (DB, sync, link, backup, smoke); --strict: exit 1 khi có cảnh báo "bad"
//   release  --by "Tên" [--base URL] [--remote URL]  backup → artifact → approve → deploy → smoke → pages (CHẠY THỬ, không bao giờ --push)
//   verify   --file BACKUP.db                        kiểm SHA-256 + integrity + schema
//   list     [--out DIR]                             liệt kê backup (cảnh báo ở stderr khi bản mới nhất quá 7 ngày)
//   restore  --file BACKUP.db [--db FILE]            khôi phục (dừng server trước; tự backup bản hiện tại)
//   migrate  [--db FILE] [--to N]                    nâng/hạ schema (backup trước)
//   artifact [--db FILE] [--out DIR]                 build site tĩnh từ bản đã duyệt + quét
//   approve  --dir ARTIFACT --by "Tên"               CHỦ DỰ ÁN phê duyệt artifact
//   deploy   --dir ARTIFACT [--target DIR] [--db F]  đưa artifact đã duyệt lên staging cục bộ
//   rollback [--to ID] [--target DIR] [--db FILE]    quay về bản trước (chặn nếu chứa sản phẩm đã gỡ)
//   smoke    [--target DIR] [--db FILE] [--check-external]  crawl bản live: tệp, sitemap, link, srcset, media đóng gói (SHA), 404, bản đã gỡ;
//                                                    --check-external: kiểm thêm video/link ngoài qua mạng
//   check-links [--db FILE]                          kiểm HTTP THẬT mọi link công khai (demo/tải/mã nguồn/video) của sản phẩm đang
//                                                    published, ghi trạng thái (link hỏng bị ẩn); exit 1 nếu còn link hỏng
//   pages    [--remote URL] [--push] [--target DIR]  GitHub Pages: kiểm lại bản staging + smoke, chuẩn bị dist/pages/<id>;
//                                                    CHỈ khi có --push mới đẩy nhánh gh-pages (công khai lên Internet)
//   sync     [--repo ID] [--db FILE]                 đồng bộ GitHub ngay (mọi repo đang kết nối, hoặc một repo) — dùng được
//                                                    với Task Scheduler/cron; exit 1 nếu có repo không thành công
//   changelog [--apply] [--skip a,b] [--db FILE]                  đọc GitHub Releases của repo nguồn => thêm phiên bản mới vào BẢN NHÁP
//                                                    (chưa duyệt); liệt kê commit mới làm gợi ý. GITHUB_TOKEN (nếu có) chỉ để tăng hạn mức
// PUBLIC_BASE_URL quyết định URL tuyệt đối trong artifact. Chỉ lệnh pages --push đẩy lên Internet.
import { loadConfig } from '../../packages/domain/config.js';
import {
  OpsError, backupDb, pruneBackups, backupAgeWarning, backupCopy, release, opsStatus, verifyBackup, listBackups, restoreDb, migrateDb, buildArtifact, approveArtifact, deployArtifact, rollback, smoke, publishPages, syncRepos, checkPublicLinks
} from './ops.js';
import { syncChangelog, githubClient } from './changelog.js';

const [cmd, ...rest] = process.argv.slice(2);
const BOOL_FLAGS = new Set(['dry-run', 'include-safety', 'strict', 'push', 'check-external', 'apply']);
const opt = {};
const cliEnv = { APP_MODE: process.env.APP_MODE || 'local', ...process.env };
const gitOrigin = async () => {
  const { spawnSync } = await import('node:child_process');
  const p = spawnSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' });
  return p.status === 0 ? String(p.stdout || '').trim() || null : null;
};
const defaultDb = () => process.env.DB_FILE || loadConfig({ APP_MODE: 'local' }).dbFile;
const db = () => opt.db || defaultDb();
const out = () => opt.out || 'backups';
const print = x => console.log(JSON.stringify(x, null, 1));

try {
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq > 2) {
      const k = arg.slice(2, eq), v = arg.slice(eq + 1);
      if (!BOOL_FLAGS.has(k) && !v) throw new OpsError('Thiếu giá trị cho --' + k);
      opt[k] = BOOL_FLAGS.has(k) ? v !== 'false' && v !== '0' : v;
      continue;
    }
    const k = arg.slice(2);
    if (BOOL_FLAGS.has(k)) { opt[k] = true; continue; }
    if (i + 1 >= rest.length || rest[i + 1].startsWith('--')) throw new OpsError('Thiếu giá trị cho --' + k);
    opt[k] = rest[++i];
  }
  const reqStr = (k, label) => { if (!opt[k] || typeof opt[k] !== 'string') throw new OpsError(`Cần --${k} (${label})`); return opt[k]; };
  switch (cmd) {
    case 'backup': {
      const r = await backupDb({ dbFile: db(), outDir: out(), label: opt.label || 'manual' });
      const pruned = opt.keep !== undefined ? pruneBackups({ outDir: out(), keep: Number(opt.keep) }) : undefined;
      print({ file: r.file, sha256: r.manifest.sha256, schema: r.manifest.schema, counts: r.manifest.counts, ...(pruned ? { pruned: pruned.removed } : {}) });
      console.error('Nhắc: chép ra ngoài máy bằng npm run ops -- backup-copy --dest "<thư mục OneDrive/Drive/ổ rời>"');
      break;
    }
    case 'prune': print(pruneBackups({ outDir: out(), keep: opt.keep === undefined ? 20 : Number(opt.keep), includeSafety: opt['include-safety'] === true, dryRun: opt['dry-run'] === true })); break;
    case 'backup-copy': print(backupCopy({ outDir: out(), dest: opt.dest, file: opt.file })); break;
    case 'status': {
      const h = opsStatus({ dbFile: db(), backupDir: out(), stagingDir: opt.target || 'dist/staging' });
      print(h);
      for (const a of h.alerts) console.error((a.level === 'bad' ? 'LỖI' : 'CẢNH BÁO') + ': ' + a.text + ' → ' + a.action);
      if (!h.alerts.length) console.error('Không có cảnh báo.');
      if (opt.strict === true && !h.ok) process.exitCode = 1;
      break;
    }
    case 'release': {
      if (opt.push !== undefined) { console.error('Từ chối: release không bao giờ đẩy lên Internet. Sau khi xem lại, chạy: npm run pages -- --push'); process.exitCode = 1; break; }
      let remote = opt.remote || null;
      if (!remote && !opt.base) remote = await gitOrigin();
      const r = await release({ dbFile: db(), by: opt.by, env: cliEnv, backupDir: out(), target: opt.target, remote, expectBase: opt.base,
        artifactsDir: opt.artifacts || 'dist/artifacts', pagesDir: opt['pages-out'] || 'dist/pages' });
      print(r);
      for (const st of r.steps) console.error((st.ok ? '✔ ' : '✖ ') + st.step + (st.ok ? '' : ': ' + st.error) + ' (' + st.ms + ' ms)');
      console.error((r.ok ? 'Phát hành chạy thử ĐẠT — CHƯA đẩy gì. ' : 'Dừng ở bước ' + r.failedAt + '. ') + r.next.join(' · '));
      if (!r.ok) process.exitCode = 1;
      break;
    }
    case 'verify': print(verifyBackup(reqStr('file', 'tệp backup .db'))); break;
    case 'list': {
      print(listBackups(out()).map(b => ({ file: b.file, createdAt: b.createdAt, label: b.label, schema: b.schema, counts: b.counts })));
      const w = backupAgeWarning(out()); if (w) console.error('CẢNH BÁO: ' + w);
      break;
    }
    case 'restore': print(await restoreDb({ backupFile: reqStr('file', 'tệp backup .db'), dbFile: db(), backupDir: opt.out })); break;
    case 'migrate': print(await migrateDb({ dbFile: db(), to: opt.to === undefined ? undefined : Number(opt.to), backupDir: out() })); break;
    case 'artifact': print(buildArtifact({ dbFile: db(), env: cliEnv, outDir: opt.out || 'dist/artifacts' })); break;
    case 'approve': print(approveArtifact(reqStr('dir', 'thư mục artifact'), reqStr('by', 'tên người duyệt'))); break;
    case 'deploy': print(deployArtifact({ dir: reqStr('dir', 'thư mục artifact'), target: opt.target, dbFile: db() })); break;
    case 'rollback': print(rollback({ target: opt.target, to: opt.to, dbFile: db() })); break;
    case 'smoke': { const r = await smoke({ target: opt.target, dbFile: db(), checkExternal: opt['check-external'] === true, env: cliEnv }); print(r); if (!r.ok) process.exitCode = 1; break; }
    case 'check-links': { const r = await checkPublicLinks({ dbFile: db(), env: cliEnv }); print(r); if (!r.ok) process.exitCode = 1; break; }
    case 'pages': {
      let remote = opt.remote || null;
      if (!remote) remote = await gitOrigin();
      print(await publishPages({ target: opt.target, dbFile: db(), remote, push: opt.push === true, expectBase: opt.base }));
      if (opt.push !== true) console.error('Chạy thử: chưa đẩy gì. Thêm --push để đăng lên nhánh gh-pages.');
      break;
    }
    case 'sync': {
      const r = await syncRepos({ dbFile: db(), repo: opt.repo, env: process.env });
      print(r); if (!r.ok) process.exitCode = 1; break;
    }
    case 'changelog':
      print(await syncChangelog({ dbFile: db(), apply: opt.apply === true, skip: typeof opt.skip === 'string' ? opt.skip.split(',') : [], gh: githubClient({ token: process.env.GITHUB_TOKEN || '' }) }));
      break;
    default:
      console.error('Lệnh: backup | prune | backup-copy | status | release | verify | list | restore | migrate | artifact | approve | deploy | rollback | smoke | check-links | pages | sync | changelog (xem đầu tệp apps/ops/cli.js)');
      process.exitCode = 2;
  }
} catch (e) {
  if (e instanceof OpsError) { console.error('Từ chối: ' + e.message); process.exitCode = 1; }
  else throw e;
}
