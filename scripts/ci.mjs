// DevOrbit · scripts/ci.mjs · pipeline cục bộ (M7.1): lint → types → quét bí mật → media variants → unit+integration → browser → build → quét artifact
// Chạy: node scripts/ci.mjs [--no-browser]   Nhật ký + tóm tắt: dist/ci/<thời điểm>/ (bằng chứng Q17)
// Không dùng bí mật, không gọi mạng ngoài, không deploy. Artifact tạo ra CHƯA được duyệt.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, mkdirSync, writeFileSync, appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { buildArtifact, verifyArtifact } from '../apps/ops/ops.js';
import { start } from '../apps/api/server.js';

const noBrowser = process.argv.includes('--no-browser');
const out = join('dist', 'ci', new Date().toISOString().replace(/[:.]/g, '-'));
mkdirSync(out, { recursive: true });
const LOG = join(out, 'ci.log');
const say = s => { console.log(s); appendFileSync(LOG, s + '\n'); };
const steps = [];
async function step(name, fn) {
  const t0 = Date.now();
  let r;
  try { r = await fn(); } catch (e) { r = { status: 'fail', detail: String(e.message || e).split('\n')[0] }; }
  r.ms = Date.now() - t0;
  steps.push({ name, ...r });
  say(`[${r.status.toUpperCase()}] ${name} (${r.ms} ms)${r.detail ? ' — ' + r.detail : ''}`);
  return r.status !== 'fail';
}
const run = (cmd, args, env = {}) => {
  const p = spawnSync(cmd, args, { encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
  appendFileSync(LOG, `\n$ ${cmd} ${args.join(' ')}\n${p.stdout || ''}${p.stderr || ''}\n`);
  return p;
};
const files = (dir, exts) => readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const p = join(dir, e.name);
  if (e.isDirectory()) return ['node_modules', 'dist', '.local', 'backups'].includes(e.name) ? [] : files(p, exts);
  return exts.includes(extname(e.name)) ? [p] : [];
});

say(`DevOrbit CI · ${new Date().toISOString()} · node ${process.version}`);
let ok = await step('lint (cú pháp + quy tắc)', () => {
  const src = ['apps', 'packages', 'src', 'tests', 'scripts'].flatMap(d => files(d, ['.js', '.mjs']));
  const bad = [];
  for (const f of src) {
    const p = run(process.execPath, ['--check', f]);
    if (p.status !== 0) bad.push(f + ': ' + (p.stderr || '').split('\n').find(Boolean));
    const t = readFileSync(f, 'utf8');
    if (/\bdebugger\s*;/.test(t)) bad.push(f + ': còn debugger');
    if (/^tests[\\/]/.test(f) && /\b(?:test|describe|it)\.only\(/.test(t)) bad.push(f + ': còn .only(');
  }
  return bad.length ? { status: 'fail', detail: bad.slice(0, 5).join('; ') } : { status: 'pass', detail: src.length + ' tệp' };
});
await step('types', () => ({ status: 'skip', detail: 'JS thuần, không TypeScript — kiểm bằng node --check + test' }));
// Pha 6: quét bí mật trên MỌI tệp git theo dõi + kiểm biến thể ảnh đã sinh khớp nguồn (không cần Pillow).
ok = await step('quét bí mật repo (git ls-files)', () => {
  const p = run(process.execPath, ['scripts/scan-secrets.mjs']);
  return { status: p.status === 0 ? 'pass' : 'fail', detail: ((p.stdout || '') + (p.stderr || '')).trim().split('\n').pop() };
}) && ok;
ok = await step('media variants --check', () => {
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const p = run(py, ['scripts/media_variants.py', '--check'], { PYTHONIOENCODING: 'utf-8' });
  if (p.error) return { status: 'skip', detail: 'không có Python' };
  return { status: p.status === 0 ? 'pass' : 'fail', detail: ((p.stdout || '') + (p.stderr || '')).trim().split('\n').pop() };
}) && ok;
ok = await step('unit + integration (node --test)', () => {
  const p = run(process.execPath, ['--test', 'tests/*.test.js']); // glob: Node 24 không nhận thư mục
  const outText = p.stdout || '';
  const m = (k) => (outText.match(new RegExp('ℹ ' + k + ' (\\d+)')) || [])[1];
  const pass = m('pass'), total = m('tests');
  return { status: p.status === 0 ? 'pass' : 'fail', detail: pass && total ? `${pass}/${total} đạt` : (p.stderr || outText).trim().split('\n').pop() || 'lỗi chạy test' };
}) && ok;
ok = await step('browser (Playwright)', () => {
  if (noBrowser) return { status: 'skip', detail: '--no-browser' };
  const py = process.platform === 'win32' ? 'python' : 'python3';
  const has = run(py, ['-c', 'import playwright']);
  if (has.status !== 0) return { status: 'skip', detail: 'chưa cài playwright (pip install --user playwright)' };
  const p = run(py, ['tests/browser/site_check.py'], { PYTHONIOENCODING: 'utf-8' });
  const m = (p.stdout || '').match(/Kết quả: (\d+) đạt, (\d+) lỗi/);
  return { status: p.status === 0 ? 'pass' : 'fail', detail: m ? `${m[1]} đạt, ${m[2]} lỗi` : (p.stderr || '').split('\n').filter(Boolean).pop() };
}) && ok;
// Build artifact từ DB mẫu tạm (dữ liệu giả, đã duyệt qua API thật) — không đụng DB của chủ dự án.
let art;
ok = await step('build artifact', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-ci-'));
  const dbFile = join(dir, 'ci.db');
  const env = { APP_MODE: 'test', PUBLIC_BASE_URL: 'https://example.invalid/DevOrbit/', ALLOWED_DOWNLOAD_HOSTS: 'dl.example.org' };
  let s = null;
  try {
    s = await start({ env: { ...env, PORT: '0' }, dbFile, seed: true });
    const base = 'http://127.0.0.1:' + s.server.address().port;
    const call = async (m, p, body, h = {}) => (await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...h }, body: body && JSON.stringify(body) })).json();
    const token = (await call('POST', '/api/admin/auth/login', { token: 'devorbit-owner-token' })).sessionId;
    const A = { authorization: 'Bearer ' + token };
    const { id } = await call('POST', '/api/admin/drafts', { slug: 'mau-ci', content: { name: 'Mẫu CI', summary: 'Sản phẩm mẫu cho pipeline', platform: 'web', demo: 'https://dl.example.org/app' } }, A);
    const rev = (await call('GET', '/api/admin/drafts/' + id, undefined, A)).revision;
    await call('POST', `/api/admin/drafts/${id}/approve`, {}, { ...A, 'if-match': String(rev) });
    await s.close(); s = null;
    art = buildArtifact({ dbFile, env, outDir: join(out, 'artifacts') });
    return { status: 'pass', detail: art.id };
  } finally {
    if (s) { try { await s.close(); } catch {} }
    rmSync(dir, { recursive: true, force: true });
  }
}) && ok;
ok = await step('quét artifact (checksum + bí mật/mồi + source map + preview)', () => {
  if (!art) return { status: 'fail', detail: 'không có artifact' };
  const { meta } = verifyArtifact(art.dir);
  return { status: 'pass', detail: `${meta.files.length} tệp, ${meta.products.length} sản phẩm, chưa duyệt` };
}) && ok;

writeFileSync(join(out, 'summary.json'), JSON.stringify({ ok, node: process.version, at: new Date().toISOString(), steps }, null, 1) + '\n');
say(`\n${ok ? 'CI ĐẠT' : 'CI THẤT BẠI'} · nhật ký: ${LOG}`);
process.exitCode = ok ? 0 : 1;
