// DevOrbit · tests/browser/serve.mjs · server cho kiểm thử trình duyệt (Q16 Q18 Q20)
// DB trong bộ nhớ, dữ liệu mẫu ĐÃ DUYỆT qua API thật. In "READY <port>" khi sẵn sàng.
// Ảnh/video ở cdn.example.org, dl.example.org là host giả: trình duyệt test chặn và trả ảnh nhỏ cục bộ.
import { start } from '../../apps/api/server.js';

const port = Number(process.argv[2] || 4391);
const base = `http://127.0.0.1:${port}`;
const { close } = await start({
  env: {
    APP_MODE: 'test', PORT: String(port), PUBLIC_BASE_URL: base, ANALYTICS_ENABLED: 'true',
    ALLOWED_MEDIA_HOSTS: 'cdn.example.org', ALLOWED_DOWNLOAD_HOSTS: 'github.com,dl.example.org', SITE_AUTHOR: 'Tác giả Kiểm thử'
  },
  dbFile: ':memory:', seed: true
});
const call = async (method, path, body, headers = {}) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${JSON.stringify(j)}`);
  return j;
};
const token = (await call('POST', '/api/admin/auth/login', { token: 'devorbit-owner-token' })).sessionId;
const A = { authorization: 'Bearer ' + token };
const longText = 'Một đoạn mô tả rất dài để kiểm tra xuống dòng trên màn hình hẹp: ' + 'khongcokhoangtrangkeodaithatdai'.repeat(4);
async function publish(slug, content, media = []) {
  const { id } = await call('POST', '/api/admin/drafts', { slug, content }, A);
  for (const m of media) await call('POST', `/api/admin/drafts/${id}/media`, m, A);
  const rev = (await call('GET', '/api/admin/drafts/' + id, undefined, A)).revision;
  await call('POST', `/api/admin/drafts/${id}/approve`, {}, { ...A, 'if-match': String(rev) });
  return id;
}
await publish('happy-meal', {
  name: 'Happy Meal', summary: 'Chọn món ăn nhanh theo khu vực', platform: 'web', status: 'released', featured: true, stack: ['TypeScript', 'React'],
  demo: 'https://dl.example.org/app', cover: 'https://cdn.example.org/cover.png',
  video: 'abcdefghijk', videoDuration: 30, poster: 'https://cdn.example.org/poster.png', category: 'Ứng dụng', videoCaption: 'Lọc khu vực, quay món.',
  features: ['Lọc theo quận', 'Quay ngẫu nhiên'], description: longText,
  faq: [{ q: 'Có miễn phí không?', a: 'Có.' }], changelog: [{ version: '1.0.0', date: '2026-12-01', notes: 'Bản đầu' }]
}, [
  { kind: 'image', url: 'https://cdn.example.org/s1.png', description: 'Màn hình chọn khu vực' },
  { kind: 'image', url: 'https://cdn.example.org/s2.png', description: 'Màn hình kết quả' },
  { kind: 'image', url: 'https://cdn.example.org/s3.png', description: 'Màn hình lịch sử' }
]);
await publish('desktop-pet', {
  name: 'Desktop Pet', summary: 'Thú cưng trên màn hình Windows', platform: 'windows', status: 'beta', stack: ['Rust', 'Win32'],
  downloads: [
    { os: 'windows', arch: 'x64', version: '1.0.0', channel: 'stable', url: 'https://dl.example.org/pet-1.0.exe', sha256: 'a'.repeat(64), size: 5242880, date: '2026-12-01' },
    { os: 'windows', arch: 'arm64', version: '1.1.0-beta', channel: 'beta', url: 'https://github.com/o/pet/releases/download/v1.1/pet-arm.exe' }
  ]
});
await publish('ban-nhap-an', { name: 'Sẽ bị gỡ', summary: 'Dùng cho kiểm thử gỡ', platform: 'game' });
// Bản nháp chưa duyệt: khách không được thấy.
await call('POST', '/api/admin/drafts', { slug: 'chua-duyet', content: { name: 'Bí mật chưa duyệt', summary: 'không được lộ' } }, A);
console.log('READY ' + port);
process.stdin.resume();
process.stdin.on('end', async () => { await close(); process.exit(0); });
process.on('SIGTERM', async () => { await close(); process.exit(0); });
