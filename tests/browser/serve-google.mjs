// DevOrbit · tests/browser/serve-google.mjs · server có bật đăng nhập Google (M8) cho kiểm thử trình duyệt.
// tokeninfo giả lập cục bộ (giải mã phần giữa của token) — không gọi Google. In "READY <port>" khi sẵn sàng.
import { createServer } from 'node:http';
import { start } from '../../apps/api/server.js';

const port = Number(process.argv[2] || 4392);
const info = createServer((req, res) => {
  const t = new URL(req.url, 'http://x').searchParams.get('id_token') || '';
  try { res.writeHead(200, { 'content-type': 'application/json' }); res.end(Buffer.from(t.split('.')[1], 'base64url').toString()); }
  catch { res.writeHead(400); res.end('{}'); }
});
await new Promise(r => info.listen(0, '127.0.0.1', r));
const { close } = await start({
  env: {
    APP_MODE: 'test', PORT: String(port), GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com', OWNER_UID: 'sub-chu',
    GOOGLE_TOKENINFO_URL: `http://127.0.0.1:${info.address().port}/tokeninfo`
  },
  dbFile: ':memory:', seed: true
});
console.log('READY ' + port);
const stop = async () => { await close(); info.close(); process.exit(0); };
process.stdin.resume();
process.stdin.on('end', stop);
process.on('SIGTERM', stop);
