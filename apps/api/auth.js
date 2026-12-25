// DevOrbit · apps/api · xác thực
// local/test: token mock devorbit-owner-token => phiên chủ sở hữu (demo). prod: KHÔNG nhận token mock.
// Google: ID token (JWT RS256) từ nút "Đăng nhập bằng Google" (GIS) => xác minh CHỮ KÝ bằng khóa công khai Google (JWKS,
// cache theo Cache-Control) rồi kiểm aud = GOOGLE_CLIENT_ID, iss, exp, sub; ID token không bao giờ nằm trên URL.
// Riêng test (không phải prod) có thể thay bằng tokeninfo giả (GOOGLE_TOKENINFO_URL) hoặc JWKS giả (GOOGLE_JWKS_URL).
// Khớp chủ sở hữu theo sub (OWNER_UID) hoặc — chỉ khi chưa đặt OWNER_UID, ngoài prod — email đã xác minh (OWNER_EMAIL).
//
// Phiên (Pha 1): token 256-bit ngẫu nhiên (crypto.randomBytes), DB chỉ lưu SHA-256 của token. Token đi kèm request bằng
// cookie HttpOnly (trình duyệt admin) hoặc "Authorization: Bearer" (CLI/test). Mỗi phiên có id công khai để thu hồi riêng.
import { createHash, randomBytes, createPublicKey, verify as verifySig } from 'node:crypto';
import { HttpError, audit, nowIso } from './store.js';

const MOCK_OWNER_TOKEN = 'devorbit-owner-token';
export const SESSION_COOKIE = 'devorbit_session';
const GOOGLE_ISS = ['accounts.google.com', 'https://accounts.google.com'];

export const hashToken = t => createHash('sha256').update(String(t)).digest('hex');

// Token của request: Bearer trước (CLI/test), rồi cookie HttpOnly (trình duyệt). via cho biết nguồn — CSRF chỉ áp cho cookie.
export function tokenFrom(headers = {}) {
  const bearer = String(headers.authorization || '').match(/^Bearer\s+(\S+)$/i);
  if (bearer) return { token: bearer[1], via: 'bearer' };
  const c = String(headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(SESSION_COOKIE + '='));
  let v = '';
  if (c) { try { v = decodeURIComponent(c.slice(SESSION_COOKIE.length + 1)); } catch { v = ''; } }
  return v ? { token: v, via: 'cookie' } : { token: '', via: null };
}

export function createAuthService(store, config) {
  const ttlMs = (config.sessionTtlHours || 168) * 36e5;
  const ownerRow = () => store.db.prepare('SELECT * FROM owner WHERE id = ?').all(config.mode === 'local' ? 'owner-local' : config.ownerUid || 'owner-local').shift();

  function issueSession(uid, name) {
    const o = ownerRow();
    if (!o) throw new HttpError(404, 'Chưa có hồ sơ chủ sở hữu');
    if (config.mode === 'prod' && o.id !== config.ownerUid) throw new HttpError(403, 'Tài khoản không phải chủ sở hữu cấu hình');
    const token = randomBytes(32).toString('base64url');
    const id = 'ses-' + randomBytes(9).toString('base64url');
    const created = nowIso(), expires = new Date(Date.now() + ttlMs).toISOString();
    store.db.prepare('DELETE FROM session WHERE owner_id = ? AND expires_at < ?').run(o.id, created);
    store.db.prepare('INSERT INTO session(owner_id,id,token_hash,uid,name,created_at,expires_at) VALUES (?,?,?,?,?,?,?)')
      .run(o.id, id, hashToken(token), uid, name, created, expires);
    audit(store.db, o.id, uid, 'auth.login', id);
    // sessionId = token (giữ tên trường cũ cho CLI/test dùng Bearer); id = mã công khai của phiên.
    return { sessionId: token, token, id, ownerId: o.id, name, expiresAt: expires };
  }

  // ---- Google ----
  const claimsOk = (info) => {
    // Token cấp cho app KHÁC (aud khác) thì không được nhận, kể cả cùng tài khoản Google.
    if (info.aud !== config.googleClientId) throw new HttpError(401, 'ID token không cấp cho ứng dụng này');
    if (!GOOGLE_ISS.includes(info.iss)) throw new HttpError(401, 'Nơi cấp token không phải Google');
    if (!(Number(info.exp) * 1000 > Date.now())) throw new HttpError(401, 'ID token đã hết hạn');
    if (typeof info.sub !== 'string' || !/^[0-9A-Za-z_-]{1,255}$/.test(info.sub)) throw new HttpError(401, 'ID token thiếu sub hợp lệ');
    const verified = info.email_verified === true || info.email_verified === 'true';
    const email = String(info.email || '').toLowerCase();
    const isOwner = config.ownerSub ? info.sub === config.ownerSub
      : !!(config.mode !== 'prod' && config.ownerEmail && verified && email === config.ownerEmail);
    if (!isOwner) throw new HttpError(403, `Tài khoản ${email || info.sub} không phải chủ sở hữu được cấu hình (UID Google: ${info.sub})`);
    return { uid: info.sub, name: info.name || email || info.sub, email };
  };

  // Khóa công khai Google: cache theo max-age; gặp kid lạ thì tải lại tối đa 1 lần/phút (Google xoay khóa định kỳ).
  const jwks = { keys: null, until: 0, fetchedAt: 0 };
  async function googleKeys(force = false) {
    if (!force && jwks.keys && Date.now() < jwks.until) return jwks.keys;
    if (force && Date.now() - jwks.fetchedAt < 60_000 && jwks.keys) return jwks.keys;
    let res;
    try { res = await fetch(config.googleJwksUrl, { signal: AbortSignal.timeout(10000) }); }
    catch { throw new HttpError(503, 'Không tải được khóa công khai Google, thử lại sau'); }
    if (!res.ok) throw new HttpError(503, 'Không tải được khóa công khai Google, thử lại sau');
    let body;
    try { body = await res.json(); } catch { throw new HttpError(503, 'Khóa công khai Google trả định dạng lỗi, thử lại sau'); }
    const maxAge = Number((res.headers.get('cache-control') || '').match(/max-age=(\d+)/)?.[1] || 3600);
    jwks.keys = Array.isArray(body.keys) ? body.keys : [];
    jwks.fetchedAt = Date.now(); jwks.until = Date.now() + Math.min(maxAge, 86400) * 1000;
    return jwks.keys;
  }
  async function verifyJwt(token) {
    const [h, p, s] = token.split('.');
    let header, payload;
    try { header = JSON.parse(Buffer.from(h, 'base64url').toString()); payload = JSON.parse(Buffer.from(p, 'base64url').toString()); }
    catch { throw new HttpError(401, 'ID token không hợp lệ'); }
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new HttpError(401, 'ID token không hợp lệ');
    let jwk = (await googleKeys()).find(k => k.kid === header.kid);
    if (!jwk) jwk = (await googleKeys(true)).find(k => k.kid === header.kid);
    if (!jwk || jwk.kty !== 'RSA') throw new HttpError(401, 'ID token ký bằng khóa không rõ');
    let ok = false;
    try { ok = verifySig('RSA-SHA256', Buffer.from(h + '.' + p), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url')); }
    catch { ok = false; }
    if (!ok) throw new HttpError(401, 'Chữ ký ID token không hợp lệ');
    return payload;
  }

  async function verifyGoogleToken(token, env = process.env) {
    if (config.demo && token === MOCK_OWNER_TOKEN)
      return { uid: 'owner-local-mock', name: env.OWNER_NAME || 'Chủ dự án (mock)' };
    if (!config.googleClientId) throw new HttpError(401, 'Chưa cấu hình đăng nhập Google (GOOGLE_CLIENT_ID)');
    if (typeof token !== 'string' || token.split('.').length !== 3 || token.length > 4096) throw new HttpError(401, 'ID token không hợp lệ');
    // Chỉ test (googleTokenInfoUrl luôn rỗng ở prod): tokeninfo giả. Gửi bằng POST form — không đặt token trên URL.
    if (config.googleTokenInfoUrl) {
      let res;
      try { res = await fetch(config.googleTokenInfoUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ id_token: token }), signal: AbortSignal.timeout(10000) }); }
      catch { throw new HttpError(503, 'Không kết nối được Google để xác minh, thử lại sau'); }
      if (!res.ok) throw new HttpError(401, 'ID token không hợp lệ hoặc hết hạn');
      let info;
      try { info = await res.json(); } catch { throw new HttpError(503, 'Phản hồi xác minh Google không hợp lệ'); }
      return claimsOk(info);
    }
    return claimsOk(await verifyJwt(token));
  }

  // ---- phiên ----
  // headers: request headers (Bearer hoặc cookie). Trả cả mã phiên và nguồn token (bearer/cookie) cho kiểm CSRF.
  function requireSession(store2 = store, headers = {}) {
    const { token, via } = typeof headers === 'string' ? tokenFrom({ authorization: headers }) : tokenFrom(headers);
    if (!token) throw new HttpError(401, 'Thiếu phiên');
    const row = store2.db.prepare('SELECT * FROM session WHERE token_hash = ?').get(hashToken(token));
    if (!row) throw new HttpError(401, 'Phiên không hợp lệ');
    if (row.expires_at < nowIso()) {
      store2.db.prepare('DELETE FROM session WHERE id = ?').run(row.id);
      throw new HttpError(401, 'Phiên đã hết hạn');
    }
    const owner = store2.db.prepare('SELECT * FROM owner WHERE id = ?').get(row.owner_id);
    if (!owner) throw new HttpError(401, 'Chủ sở hữu của phiên không còn');
    if (config.ownerUid && row.owner_id !== config.ownerUid) throw new HttpError(403, 'Phiên không thuộc chủ sở hữu cấu hình');
    return { owner, principal: { id: row.owner_id, uid: row.uid, name: row.name }, session: { id: row.id, via, expires_at: row.expires_at } };
  }

  // Đăng xuất phiên hiện tại (theo token). Audit ghi đúng chủ của phiên, không gán cứng.
  function logout(store2 = store, token) {
    if (!token) return false;
    const row = store2.db.prepare('SELECT id, owner_id, uid FROM session WHERE token_hash = ?').get(hashToken(token));
    if (!row) return false;
    store2.db.prepare('DELETE FROM session WHERE id = ?').run(row.id);
    audit(store2.db, row.owner_id, row.uid, 'auth.logout', row.id);
    return true;
  }
  function logoutAll(ownerId, actor) {
    const n = store.db.prepare('DELETE FROM session WHERE owner_id = ?').run(ownerId).changes;
    audit(store.db, ownerId, actor, 'auth.logout-all', String(n));
    return n;
  }
  function listSessions(ownerId, currentId) {
    return store.db.prepare('SELECT id, uid, name, created_at, expires_at FROM session WHERE owner_id = ? AND expires_at >= ? ORDER BY created_at DESC')
      .all(ownerId, nowIso()).map(s => ({ ...s, current: s.id === currentId }));
  }
  function revokeSession(ownerId, id, actor) {
    const n = store.db.prepare('DELETE FROM session WHERE owner_id = ? AND id = ?').run(ownerId, id).changes;
    if (!n) throw new HttpError(404, 'Không tìm thấy phiên');
    audit(store.db, ownerId, actor, 'auth.revoke', id);
  }

  return { issueSession, verifyGoogleToken, requireSession, logout, logoutAll, listSessions, revokeSession };
}
