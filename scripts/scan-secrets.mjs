// DevOrbit · scripts/scan-secrets.mjs · Pha 6: quét bí mật trong MỌI tệp được git theo dõi (CI + cục bộ).
// Chạy: node scripts/scan-secrets.mjs   exit 1 nếu thấy khóa/token, tệp .env, DB, thư mục .local/backups bị commit.
// Dùng chung mẫu với quét artifact (packages/domain/rules.js scanSecrets). Không in giá trị bí mật — chỉ tệp:dòng + loại.
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scanSecrets } from '../packages/domain/rules.js';

// Tệp chứa MẪU/mồi có chủ đích (định nghĩa regex, test chặn bí mật) — không phải bí mật thật.
const SKIP = [/^tests\//, /^packages\/domain\/rules\.js$/, /^packages\/domain\/logger\.js$/, /^scripts\/scan-secrets\.mjs$/];
const BINARY = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.woff', '.woff2', '.ttf', '.mp4', '.webm', '.wav', '.zip', '.pdf', '.db', '.sqlite']);
const FORBIDDEN_PATH = [
  [/(^|\/)\.env(\.[^/]*)?$/, 'tệp .env'], [/^\.local\//, 'thư mục .local/'], [/^backups\//, 'thư mục backups/'],
  [/\.(db|sqlite)(-wal|-shm)?$/, 'tệp cơ sở dữ liệu'], [/(^|\/)id_(rsa|ed25519)$/, 'khóa SSH'], [/\.pem$/, 'tệp .pem']
];
const ALLOWED_ENV = /(^|\/)\.env\.example$/;
// Giá trị công khai có chủ đích (token demo chỉ chạy ở APP_MODE=local/test) — không tính là bí mật.
const ALLOW_VALUES = [/devorbit-owner-token/];

export function scanTexts(entries) {
  const findings = [];
  for (const [path, text] of entries) {
    for (const [re, why] of FORBIDDEN_PATH) if (re.test(path) && !ALLOWED_ENV.test(path)) findings.push({ path, line: 0, kind: 'forbidden_path', note: why });
    if (text == null || SKIP.some(re => re.test(path))) continue;
    text.split('\n').forEach((line, i) => {
      const cleaned = ALLOW_VALUES.reduce((acc, re) => acc.replace(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'), ''), line);
      for (const kind of scanSecrets(cleaned)) findings.push({ path, line: i + 1, kind });
    });
  }
  return findings;
}

export function trackedFiles(cwd = process.cwd()) {
  const p = spawnSync('git', ['ls-files', '-z'], { cwd, encoding: 'utf8' });
  if (p.status !== 0) throw new Error('git ls-files lỗi: ' + (p.stderr || '').trim());
  return p.stdout.split('\0').filter(Boolean);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const files = trackedFiles();
  const entries = files.map(f => [f, BINARY.has(extname(f).toLowerCase()) || !existsSync(f) ? null : readFileSync(f, 'utf8')]);
  const findings = scanTexts(entries);
  for (const f of findings) console.error(`✖ ${f.path}${f.line ? ':' + f.line : ''} — ${f.kind}${f.note ? ' (' + f.note + ')' : ''}`);
  console.log(findings.length ? `Quét bí mật: ${findings.length} phát hiện trong ${files.length} tệp` : `Quét bí mật: sạch (${files.length} tệp được git theo dõi)`);
  process.exitCode = findings.length ? 1 : 0;
}
