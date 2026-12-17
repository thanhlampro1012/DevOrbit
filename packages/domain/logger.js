// Pha 6: log JSON có cấu trúc, mỗi dòng một sự kiện: {ts, level, event, ...}.
// Không bao giờ ghi bí mật: khóa nhạy cảm => "[REDACTED]", chuỗi trông như token/Bearer/khóa riêng => che.
// Mặc định ghi ra stderr (stdout của CLI dành cho kết quả); APP_MODE=test hoặc LOG_JSON=0 => im lặng (vẫn giữ ring buffer).
import { scanSecrets } from './rules.js';

export const LOG_EVENTS = ['auth', 'sync', 'webhook', 'approve', 'deploy', 'withdraw', 'restore', 'integration_error'];
const SENSITIVE_KEY = /token|secret|password|passwd|authorization|cookie|credential|api[_-]?key|private[_-]?key|signature/i;
const BEARER = /\b(Bearer|token|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const TOKENISH = /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9_-]{16,}|xox[abprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,})\b/g;
const PEM = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g;
const URL_CRED = /(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi;

export function redactString(s) {
  let out = String(s).replace(PEM, '[REDACTED:private_key]').replace(TOKENISH, '[REDACTED]').replace(BEARER, '$1 [REDACTED]').replace(URL_CRED, '$1[REDACTED]@')
    .replace(/\b(api[_-]?key|token|secret|password)(\s*[:=]\s*["']?)[A-Za-z0-9+/_.-]{8,}/gi, '$1$2[REDACTED]');
  // Lưới an toàn: còn dấu hiệu bí mật theo bộ quét chung => che cả chuỗi.
  if (scanSecrets(out).some(k => k !== 'secret_field' && k !== 'fixture_marker')) out = '[REDACTED]';
  return out.length > 2000 ? out.slice(0, 2000) + '…' : out;
}

export function redact(value, depth = 0) {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return redactString(value);
  if (value instanceof Error) return { name: value.name, message: redactString(value.message), status: value.status };
  if (depth > 5) return '[…]';
  if (Array.isArray(value)) return value.slice(0, 50).map(v => redact(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE_KEY.test(k) ? '[REDACTED]' : redact(v, depth + 1);
    return out;
  }
  return String(value);
}

const RING = [];
const RING_MAX = 200;
let sink = null;
let silent = false;

// Pha 7: server chạy APP_MODE=test qua config (không qua process.env) => createApp gọi setLogSilent(true).
export function setLogSilent(v) { silent = !!v; }

// Test/ops có thể thay đích ghi (null = mặc định). Trả hàm khôi phục.
export function setLogSink(fn) { const prev = sink; sink = fn; return () => { sink = prev; }; }
export function recentLogs(n = 50) { return RING.slice(-n); }
let dropped = 0;
export const droppedLogs = () => dropped;

export function logEvent(event, fields = {}, level) {
  const lv = level || (event === 'integration_error' ? 'error' : 'info');
  const entry = { ts: new Date().toISOString(), level: lv, event: String(event), ...redact(fields) };
  RING.push(entry);
  if (RING.length > RING_MAX) RING.shift();
  const line = JSON.stringify(entry);
  if (sink) { try { sink(line, entry); } catch { /* sink lỗi không được làm hỏng luồng chính */ } return entry; }
  if (silent || process.env.APP_MODE === 'test' || process.env.LOG_JSON === '0') return entry;
  // stderr: stdout của CLI dành cho kết quả JSON. Pha 7: không bao giờ để log chặn luồng chính — stderr là pipe đầy
  // (không ai đọc) thì BỎ dòng log thay vì kẹt server (đã gặp: server test treo khi pipe đầy).
  if (process.stderr.writableNeedDrain) { dropped++; return entry; }
  try { process.stderr.write(line + '\n'); } catch { dropped++; }
  return entry;
}

// Ánh xạ hành động audit => sự kiện log (null = không log).
export function auditEvent(action) {
  const a = String(action || '');
  if (a.startsWith('auth.')) return 'auth';
  if (a.startsWith('sync.')) return 'sync';
  if (a === 'revision.approve') return 'approve';
  if (a === 'revision.withdraw') return 'withdraw';
  if (a === 'revision.restore' || a === 'db.restore') return 'restore';
  return null;
}
