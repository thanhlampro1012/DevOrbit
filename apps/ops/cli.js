// DevOrbit · apps/ops/cli.js · lệnh vận hành (M7.1). Chạy: node apps/ops/cli.js <lệnh> [tùy chọn]
//   backup   [--db FILE] [--out DIR]                 sao lưu DB (mặc định DB_FILE hoặc .local/devorbit.db → backups/)
//   verify   --file BACKUP.db                        kiểm SHA-256 + integrity + schema
//   list     [--out DIR]                             liệt kê backup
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
//   changelog [--apply] [--db FILE]                  đọc GitHub Releases của repo nguồn => thêm phiên bản mới vào BẢN NHÁP
//                                                    (chưa duyệt); liệt kê commit mới làm gợi ý. GITHUB_TOKEN (nếu có) chỉ để tăng hạn mức
// PUBLIC_BASE_URL quyết định URL tuyệt đối trong artifact. Chỉ lệnh pages --push đẩy lên Internet.
import { loadConfig } from '../../packages/domain/config.js';
import {
  OpsError, backupDb, verifyBackup, listBackups, restoreDb, migrateDb, buildArtifact, approveArtifact, deployArtifact, rollback, smoke, publishPages, syncRepos, checkPublicLinks
} from './ops.js';
import { syncChangelog, githubClient } from './changelog.js';

const [cmd, ...rest] = process.argv.slice(2);
const opt = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
const defaultDb = () => process.env.DB_FILE || loadConfig({ APP_MODE: 'local' }).dbFile;
const db = () => opt.db || defaultDb();
const out = () => opt.out || 'backups';
const print = x => console.log(JSON.stringify(x, null, 1));

try {
  switch (cmd) {
    case 'backup': { const r = await backupDb({ dbFile: db(), outDir: out(), label: opt.label || 'manual' }); print({ file: r.file, sha256: r.manifest.sha256, schema: r.manifest.schema, counts: r.manifest.counts }); break; }
    case 'verify': print(verifyBackup(opt.file)); break;
    case 'list': print(listBackups(out()).map(b => ({ file: b.file, createdAt: b.createdAt, label: b.label, schema: b.schema, counts: b.counts }))); break;
    case 'restore': print(await restoreDb({ backupFile: opt.file, dbFile: db(), backupDir: opt.out })); break;
    case 'migrate': print(await migrateDb({ dbFile: db(), to: opt.to === undefined ? undefined : Number(opt.to), backupDir: out() })); break;
    case 'artifact': print(buildArtifact({ dbFile: db(), env: process.env, outDir: opt.out || 'dist/artifacts' })); break;
    case 'approve': print(approveArtifact(opt.dir, opt.by)); break;
    case 'deploy': print(deployArtifact({ dir: opt.dir, target: opt.target, dbFile: db() })); break;
    case 'rollback': print(rollback({ target: opt.target, to: opt.to, dbFile: db() })); break;
    case 'smoke': { const r = await smoke({ target: opt.target, dbFile: db(), checkExternal: opt['check-external'] === true }); print(r); if (!r.ok) process.exitCode = 1; break; }
    case 'check-links': { const r = await checkPublicLinks({ dbFile: db() }); print(r); if (!r.ok) process.exitCode = 1; break; }
    case 'pages': {
      let remote = opt.remote && opt.remote !== true ? opt.remote : null;
      if (!remote) { const { spawnSync } = await import('node:child_process'); remote = spawnSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).stdout.trim() || null; }
      print(await publishPages({ target: opt.target, dbFile: db(), remote, push: opt.push === true, expectBase: opt.base }));
      if (opt.push !== true) console.error('Chạy thử: chưa đẩy gì. Thêm --push để đăng lên nhánh gh-pages.');
      break;
    }
    case 'sync': {
      const r = await syncRepos({ dbFile: db(), repo: opt.repo === true ? undefined : opt.repo, env: process.env });
      print(r); if (!r.ok) process.exitCode = 1; break;
    }
    case 'changelog':
      print(await syncChangelog({ dbFile: db(), apply: opt.apply === true, gh: githubClient({ token: process.env.GITHUB_TOKEN || '' }) }));
      break;
    default:
      console.error('Lệnh: backup | verify | list | restore | migrate | artifact | approve | deploy | rollback | smoke | pages | sync | changelog (xem đầu tệp apps/ops/cli.js)');
      process.exitCode = 2;
  }
} catch (e) {
  if (e instanceof OpsError) { console.error('Từ chối: ' + e.message); process.exitCode = 1; }
  else throw e;
}
