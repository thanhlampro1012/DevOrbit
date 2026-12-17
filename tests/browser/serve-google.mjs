// DevOrbit · tests/browser/serve-google.mjs · server có bật đăng nhập Google (M8) cho kiểm thử trình duyệt.
// tokeninfo giả lập cục bộ (POST, giải mã phần giữa của token) — không gọi Google. In "READY <port>" khi sẵn sàng.
import { createServer } from 'node:http';
import { start } from '../../apps/api/server.js';

const port = Number(process.argv[2] || 4392);
// Token đi trong thân POST (form), không bao giờ trên URL (Pha 1).
const info = createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  if (req.method !== 'POST' || new URL(req.url, 'http://x').searchParams.has('id_token')) { res.writeHead(400); return res.end('{}'); }
  const t = new URLSearchParams(body).get('id_token') || '';
  try { const claims = Buffer.from(t.split('.')[1], 'base64url').toString(); res.writeHead(200, { 'content-type': 'application/json' }); res.end(claims); }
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
