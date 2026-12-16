// DevOrbit · scripts/drill.mjs · diễn tập vận hành (Q17): chạy ĐÚNG các lệnh CLI thật trên DB + thư mục TẠM
// backup → verify → migrate xuống/lên → artifact → duyệt (người diễn tập) → deploy → smoke → gỡ sản phẩm →
// artifact mới → deploy → rollback bị chặn → restore backup (sản phẩm đã gỡ không sống lại) → smoke.
// Chạy: node scripts/drill.mjs   Nhật ký: dist/drill/<thời điểm>/drill.log. Không đụng DB/staging thật.
import { spawnSync } from 'node:child_process';
import { mkdirSync, appendFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { start } from '../apps/api/server.js';

const out = resolve('dist', 'drill', new Date().toISOString().replace(/[:.]/g, '-'));
mkdirSync(out, { recursive: true });
const LOG = join(out, 'drill.log');
const say = s => { console.log(s); appendFileSync(LOG, s + '\n'); };
const tmp = mkdtempSync(join(tmpdir(), 'devorbit-drill-'));
const DB = join(tmp, 'devorbit.db'), BK = join(tmp, 'backups'), ART = join(tmp, 'artifacts'), STG = join(tmp, 'staging');
const ENV = { APP_MODE: 'test', PUBLIC_BASE_URL: 'https://owner.example.io/DevOrbit/', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org', DB_FILE: DB };
let failures = 0;
function cli(args, expectFail = false) {
  const p = spawnSync(process.execPath, ['apps/ops/cli.js', ...args], { encoding: 'utf8', env: { ...process.env, ...ENV } });
  const okExit = expectFail ? p.status !== 0 : p.status === 0;
  if (!okExit) failures++;
  say(`\n$ npm run ops -- ${args.join(' ').replaceAll(tmp, '<tmp>')}\n→ exit ${p.status}${okExit ? '' : '  ✗ KHÔNG ĐÚNG KỲ VỌNG'}${expectFail ? ' (kỳ vọng bị từ chối)' : ''}`);
  say(((p.stdout || '') + (p.stderr || '')).replaceAll(tmp, '<tmp>').trim().split('\n').slice(0, 14).join('\n'));
  try { return JSON.parse(p.stdout); } catch { return null; }
}
async function withServer(fn) {
  const s = await start({ env: { ...ENV, PORT: '0' }, dbFile: DB, seed: true });
  const base = 'http://127.0.0.1:' + s.server.address().port;
  const call = async (m, p, body, h = {}) => (await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...h }, body: body && JSON.stringify(body) })).json();
  const A = { authorization: 'Bearer ' + (await call('POST', '/api/admin/auth/login', { token: 'devorbit-owner-token' })).sessionId };
  try { await fn({ call, A }); } finally { await s.close(); }
}
const publish = async ({ call, A }, slug, name) => {
  const { id } = await call('POST', '/api/admin/drafts', { slug, content: { name, summary: 'Diễn tập ' + name } }, A);
  const rev = (await call('GET', '/api/admin/drafts/' + id, undefined, A)).revision;
  await call('POST', `/api/admin/drafts/${id}/approve`, {}, { ...A, 'if-match': String(rev) });
};
const withdraw = async ({ call, A }, slug) => {
  const d = (await call('GET', '/api/admin/drafts', undefined, A)).find(x => x.slug === slug);
  const live = (await call('GET', '/api/admin/drafts/' + d.id, undefined, A)).revisions.find(r => r.state === 'published');
  await call('POST', `/api/admin/revisions/${live.id}/withdraw`, {}, A);
};

say(`DevOrbit diễn tập vận hành · ${new Date().toISOString()} · node ${process.version}\nThư mục tạm: <tmp> (xóa khi xong)`);
try {
  await withServer(async s => { await publish(s, 'san-pham-a', 'Sản phẩm A'); await publish(s, 'san-pham-b', 'Sản phẩm B'); });
  say('\n# 1. Dữ liệu: 2 sản phẩm đã duyệt (a, b)');
  const b = cli(['backup', '--out', BK, '--label', 'dien-tap']);
  cli(['verify', '--file', b.file]);
  cli(['list', '--out', BK]);
  say('\n# 2. Migrate xuống v5 rồi lên lại (mỗi lần có backup trước)');
  cli(['migrate', '--to', '5', '--out', BK]);
  cli(['migrate', '--out', BK]);
  say('\n# 3. Artifact → duyệt → deploy → smoke');
  const a1 = cli(['artifact', '--out', ART]);
  cli(['deploy', '--dir', a1.dir, '--target', STG], true);
  cli(['approve', '--dir', a1.dir, '--by', 'Người diễn tập (không phải chủ dự án)']);
  cli(['deploy', '--dir', a1.dir, '--target', STG]);
  cli(['smoke', '--target', STG]);
  say('\n# 4. Gỡ sản phẩm b → artifact mới → deploy; rollback về bản chứa b phải bị CHẶN');
  await withServer(s => withdraw(s, 'san-pham-b'));
  const a2 = cli(['artifact', '--out', ART]);
  cli(['approve', '--dir', a2.dir, '--by', 'Người diễn tập (không phải chủ dự án)']);
  cli(['deploy', '--dir', a2.dir, '--target', STG]);
  cli(['smoke', '--target', STG]);
  cli(['rollback', '--target', STG], true);
  say('\n# 5. Rollback hợp lệ: deploy bản thứ 3 rồi quay về bản 2');
  const a3 = cli(['artifact', '--out', ART]);
  cli(['approve', '--dir', a3.dir, '--by', 'Người diễn tập (không phải chủ dự án)']);
  cli(['deploy', '--dir', a3.dir, '--target', STG]);
  cli(['rollback', '--target', STG]);
  cli(['smoke', '--target', STG]);
  say('\n# 6. Khôi phục backup cũ (lúc b còn công khai): b KHÔNG được sống lại');
  const r = cli(['restore', '--file', b.file, '--out', BK]);
  if (!r || r.keptWithdrawn?.map(k => k.slug).join() !== 'san-pham-b') { failures++; say('✗ restore không giữ trạng thái gỡ của san-pham-b'); }
  cli(['smoke', '--target', STG]);
  say(`\nTệp backup tạo ra: ${readdirSync(BK).filter(f => f.endsWith('.db')).length}`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
say(`\n${failures ? `DIỄN TẬP THẤT BẠI (${failures} bước sai kỳ vọng)` : 'DIỄN TẬP ĐẠT — mọi bước đúng kỳ vọng'} · nhật ký: ${LOG}`);
process.exitCode = failures ? 1 : 0;
