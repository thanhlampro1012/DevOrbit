// DevOrbit · apps/api · xác thực
// local: token mock devorbit-owner-token => phiên chủ sở hữu (demo).
// Google (M8): ID token từ nút "Đăng nhập bằng Google" (GIS) => tokeninfo; kiểm aud = GOOGLE_CLIENT_ID, iss, exp,
// rồi khớp chủ sở hữu theo sub (OWNER_UID) hoặc — chỉ khi chưa đặt OWNER_UID — email đã xác minh (OWNER_EMAIL).
// Luôn đối chiếu UID chủ sở hữu phía server, mặc định từ chối. Không tin email/role do client khai.
import { HttpError, audit, nowIso } from './store.js';

const MOCK_OWNER_TOKEN = 'devorbit-owner-token';
const SESSION_DAYS = 30;

export function createAuthService(store, config) {
  const ownerRow = () => store.db.prepare('SELECT * FROM owner WHERE id = ?').all(config.mode === 'local' ? 'owner-local' : config.ownerUid || 'owner-local').shift();

  function issueSession(uid, name) {
    const o = ownerRow();
    if (!o) throw new HttpError(404, 'Chưa có hồ sơ chủ sở hữu');
    if (config.mode === 'prod' && o.id !== config.ownerUid) throw new HttpError(403, 'Tài khoản không phải chủ sở hữu cấu hình');
    const id = 'ses-' + Math.random().toString(36).slice(2, 12);
    const created = nowIso(), expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
    store.db.prepare('INSERT INTO session(owner_id,id,uid,name,created_at,expires_at) VALUES (?,?,?,?,?,?)')
      .run(o.id, id, uid, name, created, expires);
    audit(store.db, o.id, uid, 'auth.login', o.id);
    return { sessionId: id, ownerId: o.id, name, expiresAt: expires };
  }

  async function verifyGoogleToken(token, env = process.env) {
    if (config.demo && token === MOCK_OWNER_TOKEN)
      return { uid: 'owner-local-mock', name: env.OWNER_NAME || 'Chủ dự án (mock)' };
    if (!config.googleClientId) throw new HttpError(401, 'Chưa cấu hình đăng nhập Google (GOOGLE_CLIENT_ID)');
    if (typeof token !== 'string' || token.split('.').length !== 3 || token.length > 4096) throw new HttpError(401, 'ID token không hợp lệ');
    const endpoint = config.googleTokenInfoUrl || 'https://oauth2.googleapis.com/tokeninfo';
    let res;
    try { res = await fetch(endpoint + '?id_token=' + encodeURIComponent(token), { signal: AbortSignal.timeout(10000) }); }
    catch { throw new HttpError(503, 'Không kết nối được Google để xác minh, thử lại sau'); }
    if (!res.ok) throw new HttpError(401, 'ID token không hợp lệ hoặc hết hạn');
    const info = await res.json();
    // Token cấp cho app KHÁC (aud khác) thì không được nhận, kể cả cùng tài khoản Google.
    if (info.aud !== config.googleClientId) throw new HttpError(401, 'ID token không cấp cho ứng dụng này');
    if (!['accounts.google.com', 'https://accounts.google.com'].includes(info.iss)) throw new HttpError(401, 'Nơi cấp token không phải Google');
    if (!(Number(info.exp) * 1000 > Date.now())) throw new HttpError(401, 'ID token đã hết hạn');
    const verified = info.email_verified === true || info.email_verified === 'true';
    const email = String(info.email || '').toLowerCase();
    const isOwner = config.ownerSub ? info.sub === config.ownerSub
      : !!(config.mode !== 'prod' && config.ownerEmail && verified && email === config.ownerEmail);
    if (!isOwner) throw new HttpError(403, `Tài khoản ${email || info.sub} không phải chủ sở hữu được cấu hình (UID Google: ${info.sub})`);
    return { uid: info.sub, name: info.name || email || info.sub, email };
  }

  function requireSession(store2 = store, header) {
    const token = String(header || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new HttpError(401, 'Thiếu phiên');
    const row = store2.db.prepare('SELECT * FROM session WHERE id = ?').get(token);
    if (!row) throw new HttpError(401, 'Phiên không hợp lệ');
    if (row.expires_at < nowIso()) {
      store2.db.prepare('DELETE FROM session WHERE id = ?').run(row.id);
      throw new HttpError(401, 'Phiên đã hết hạn');
    }
    const owner = store2.db.prepare('SELECT * FROM owner WHERE id = ?').get(row.owner_id);
    if (config.ownerUid && row.owner_id !== config.ownerUid) throw new HttpError(403, 'Phiên không thuộc chủ sở hữu cấu hình');
    return { owner: row, principal: { id: row.owner_id, uid: row.uid, name: row.name } };
  }

  function logout(store2 = store, sessionId) {
    if (!sessionId) return false;
    const r = store2.db.prepare('DELETE FROM session WHERE id = ?').run(sessionId);
    if (r.changes > 0) audit(store2.db, 'owner-local', 'system', 'auth.logout', sessionId);
    return r.changes > 0;
  }

  return { issueSession, verifyGoogleToken, requireSession, logout };
}
