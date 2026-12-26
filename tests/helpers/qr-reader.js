// DevOrbit · tests/helpers/qr-reader.js · bộ đọc QR độc lập dùng cho test (không phải mã sản phẩm).
// Dựng vùng chức năng theo chuẩn, đọc zigzag, gỡ mask, kiểm Reed–Solomon từng khối, giải mã lại chuỗi.
import assert from 'node:assert/strict';
import { formatBits, rsRemainder } from '../../packages/domain/qr.js';

const EC = { 1: [10, [[1, 16]]], 2: [16, [[1, 28]]], 3: [26, [[1, 44]]], 4: [18, [[2, 32]]], 5: [24, [[2, 43]]], 6: [16, [[4, 27]]], 7: [18, [[4, 31]]], 8: [22, [[2, 38], [2, 39]]], 9: [22, [[3, 36], [2, 37]]], 10: [26, [[4, 43], [1, 44]]] };
const AL = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const MASK = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];

function reserved(version) {
  const n = 17 + 4 * version;
  const R = Array.from({ length: n }, () => Array(n).fill(false));
  const box = (r0, c0, h, w) => { for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) if (r >= 0 && c >= 0 && r < n && c < n) R[r][c] = true; };
  box(0, 0, 9, 9); box(0, n - 8, 9, 8); box(n - 8, 0, 8, 9); // finder + separator + format
  box(6, 0, 1, n); box(0, 6, n, 1); // timing
  const a = AL[version];
  for (const r of a) for (const c of a) {
    if ((r === 6 && c === 6) || (r === 6 && c === a[a.length - 1]) || (r === a[a.length - 1] && c === 6)) continue;
    box(r - 2, c - 2, 5, 5);
  }
  if (version >= 7) { box(0, n - 11, 6, 3); box(n - 11, 0, 3, 6); }
  return R;
}
function readFormat(M) {
  const n = M.length;
  const a = [M[8][0], M[8][1], M[8][2], M[8][3], M[8][4], M[8][5], M[8][7], M[8][8], M[7][8], M[5][8], M[4][8], M[3][8], M[2][8], M[1][8], M[0][8]];
  const b = [M[n - 1][8], M[n - 2][8], M[n - 3][8], M[n - 4][8], M[n - 5][8], M[n - 6][8], M[n - 7][8], M[8][n - 8], M[8][n - 7], M[8][n - 6], M[8][n - 5], M[8][n - 4], M[8][n - 3], M[8][n - 2], M[8][n - 1]];
  const val = arr => arr.reduce((v, bit) => (v << 1) | (bit ? 1 : 0), 0);
  return { a: val(a), b: val(b) };
}
export function decode(M) {
  const n = M.length, version = (n - 17) / 4;
  const { a, b } = readFormat(M);
  assert.equal(a, b, 'hai bản format phải giống nhau');
  let mask = -1;
  for (let k = 0; k < 8; k++) if (formatBits('M', k) === a) mask = k;
  assert.ok(mask >= 0, 'format phải là M + mask hợp lệ');
  assert.equal(M[n - 8][8], true, 'module tối cố định');
  const R = reserved(version);
  const bits = [];
  let up = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c = 5;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const cc of [c, c - 1]) if (!R[r][cc]) bits.push(M[r][cc] !== MASK[mask](r, cc));
    }
    up = !up;
  }
  const [ecLen, groups] = EC[version];
  const sizes = groups.flatMap(([cnt, len]) => Array(cnt).fill(len));
  const total = sizes.reduce((s, x) => s + x + ecLen, 0);
  const bytes = [];
  for (let i = 0; i < total; i++) bytes.push(bits.slice(i * 8, i * 8 + 8).reduce((v, x) => (v << 1) | (x ? 1 : 0), 0));
  const blocks = sizes.map(() => ({ d: [], e: [] }));
  let p = 0;
  for (let i = 0; i < Math.max(...sizes); i++) sizes.forEach((len, j) => { if (i < len) blocks[j].d.push(bytes[p++]); });
  for (let i = 0; i < ecLen; i++) blocks.forEach(bl => bl.e.push(bytes[p++]));
  for (const bl of blocks) assert.deepEqual(rsRemainder(bl.d, ecLen), bl.e, 'Reed–Solomon từng khối phải khớp');
  const data = blocks.flatMap(bl => bl.d);
  const stream = data.flatMap(x => [7, 6, 5, 4, 3, 2, 1, 0].map(s => (x >> s) & 1));
  let q = 0;
  const take = k => { let v = 0; for (let i = 0; i < k; i++) v = (v << 1) | stream[q++]; return v; };
  const mode = take(4);
  if (mode === 0b0100) {
    const len = take(version < 10 ? 8 : 16);
    return { version, mask, text: new TextDecoder().decode(Uint8Array.from({ length: len }, () => take(8))) };
  }
  assert.equal(mode, 0b0010);
  const len = take(version < 10 ? 9 : 11);
  const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  let s = '';
  for (let i = 0; i + 1 < len; i += 2) { const v = take(11); s += A[Math.floor(v / 45)] + A[v % 45]; }
  if (len % 2) s += A[take(6)];
  return { version, mask, text: s };
}
export function finderOk(M, r0, c0) {
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const d = Math.max(Math.abs(r - 3), Math.abs(c - 3));
    if (M[r0 + r][c0 + c] !== (d !== 2)) return false;
  }
  return true;
}
// Dựng lại ma trận từ SVG do qrSvg tạo (path "M x y h<w>v1h-<w>z", vùng yên tĩnh 4 module).
export function matrixFromSvg(svg) {
  const dim = Number(svg.match(/viewBox="0 0 (\d+) \d+"/)[1]);
  const n = dim - 8;
  const M = Array.from({ length: n }, () => Array(n).fill(false));
  for (const [, x, y, w] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
    const r = Number(y) - 4, c0 = Number(x) - 4, len = Number(w);
    for (let k = 0; k < len; k++) M[r][c0 + k] = true;
  }
  return M;
}
