// DevOrbit · packages/domain · mã QR tạo cục bộ (M5.1) — 0 dependency, không gọi dịch vụ ngoài.
// Theo ISO/IEC 18004: chế độ byte (UTF-8) hoặc alphanumeric, mức sửa lỗi M, phiên bản 1–10
// (đủ cho URL ~210 byte). Trả ma trận boolean và SVG.

// [tổng codeword, ec mỗi khối, số khối nhóm 1, data/khối nhóm 1, số khối nhóm 2, data/khối nhóm 2] — mức M.
const EC_M = [null,
  [26, 10, 1, 16, 0, 0], [44, 16, 1, 28, 0, 0], [70, 26, 1, 44, 0, 0], [100, 18, 2, 32, 0, 0],
  [134, 24, 2, 43, 0, 0], [172, 16, 4, 27, 0, 0], [196, 18, 4, 31, 0, 0], [242, 22, 2, 38, 2, 39],
  [292, 22, 3, 36, 2, 37], [346, 26, 4, 43, 1, 44]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const REMAINDER_BITS = [null, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];
export const MAX_VERSION = 10;
const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const FORMAT_ECC = { L: 1, M: 0, Q: 3, H: 2 };

// ---------- Reed–Solomon trên GF(256), đa thức 0x11D ----------
function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z & 0xff;
}
function rsDivisor(degree) {
  const r = new Array(degree).fill(0); r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    root = gfMul(root, 0x02);
  }
  return r;
}
export function rsRemainder(data, degree) {
  const div = rsDivisor(degree);
  const r = new Array(degree).fill(0);
  for (const b of data) {
    const f = b ^ r.shift(); r.push(0);
    div.forEach((c, i) => { r[i] ^= gfMul(c, f); });
  }
  return r;
}

// ---------- BCH cho format (15 bit) và version (18 bit) ----------
export function formatBits(ecc, mask) {
  const data = (FORMAT_ECC[ecc] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
export function versionBits(version) {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

// ---------- Mã hóa dữ liệu ----------
function segment(text) {
  if (/^[0-9A-Z $%*+\-./:]*$/.test(text)) {
    const bits = [];
    for (let i = 0; i + 1 < text.length; i += 2) bits.push([ALNUM.indexOf(text[i]) * 45 + ALNUM.indexOf(text[i + 1]), 11]);
    if (text.length % 2) bits.push([ALNUM.indexOf(text[text.length - 1]), 6]);
    return { mode: 0b0010, count: text.length, countBits: v => (v < 10 ? 9 : 11), bits };
  }
  const bytes = [...new TextEncoder().encode(text)];
  return { mode: 0b0100, count: bytes.length, countBits: v => (v < 10 ? 8 : 16), bits: bytes.map(b => [b, 8]) };
}
function dataCapacity(v) { const e = EC_M[v]; return e[2] * e[3] + e[4] * e[5]; }

export function encodeData(text) {
  const seg = segment(String(text));
  let version = 0;
  for (let v = 1; v <= MAX_VERSION; v++) {
    const need = 4 + seg.countBits(v) + seg.bits.reduce((s, [, n]) => s + n, 0);
    if (seg.count < 2 ** seg.countBits(v) && need <= dataCapacity(v) * 8) { version = v; break; }
  }
  if (!version) throw Error('Nội dung quá dài cho mã QR (tối đa phiên bản ' + MAX_VERSION + ')');
  const out = [];
  const push = (val, n) => { for (let i = n - 1; i >= 0; i--) out.push((val >>> i) & 1); };
  push(seg.mode, 4); push(seg.count, seg.countBits(version));
  for (const [val, n] of seg.bits) push(val, n);
  const capBits = dataCapacity(version) * 8;
  push(0, Math.min(4, capBits - out.length));
  while (out.length % 8) out.push(0);
  const codewords = [];
  for (let i = 0; i < out.length; i += 8) codewords.push(out.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let pad = 0xec; codewords.length < dataCapacity(version); pad ^= 0xec ^ 0x11) codewords.push(pad);
  return { version, codewords };
}

// Chia khối, thêm EC, xen kẽ (interleave) theo chuẩn.
export function withEcc(version, data) {
  const [, ecLen, b1, d1, b2, d2] = EC_M[version];
  const blocks = [];
  let k = 0;
  for (let i = 0; i < b1 + b2; i++) {
    const len = i < b1 ? d1 : d2;
    const dat = data.slice(k, k + len); k += len;
    blocks.push({ dat, ec: rsRemainder(dat, ecLen) });
  }
  const res = [];
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.dat.length) res.push(b.dat[i]);
  for (let i = 0; i < ecLen; i++) for (const b of blocks) res.push(b.ec[i]);
  return res;
}

// ---------- Ma trận ----------
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0
];

function baseMatrix(version) {
  const size = version * 4 + 17;
  const m = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => { m[y][x] = dark; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(x, y, d !== 2 && d !== 4);
    }
  }
  const al = ALIGN[version], n = al.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  drawFormat(m, fn, 'M', 0); // giữ chỗ vùng format
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1, a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, bit); set(b, a, bit);
    }
  }
  return { size, m, fn };
}
function drawFormat(m, fn, ecc, mask) {
  const size = m.length, bits = formatBits(ecc, mask);
  const bit = i => ((bits >>> i) & 1) === 1;
  const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, true); // module tối cố định
}
function placeData(m, fn, codewords) {
  const size = m.length;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, upward = ((right + 1) & 2) === 0, y = upward ? size - 1 - vert : vert;
      if (!fn[y][x] && i < codewords.length * 8) { m[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
}
function applyMask(m, fn, mask) {
  const f = MASKS[mask];
  for (let y = 0; y < m.length; y++) for (let x = 0; x < m.length; x++) if (!fn[y][x] && f(x, y)) m[y][x] = !m[y][x];
}
const P1 = [true, false, true, true, true, false, true, false, false, false, false];
const P2 = [false, false, false, false, true, false, true, true, true, false, true];
function matchAt(line, i, p) { for (let k = 0; k < 11; k++) if (line[i + k] !== p[k]) return false; return true; }
export function penalty(m) {
  const size = m.length;
  let score = 0, dark = 0;
  const lines = [];
  for (let y = 0; y < size; y++) { lines.push(m[y]); lines.push(m.map(r => r[y])); }
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === line[i - 1]) run++;
      else { if (run >= 5) score += 3 + (run - 5); run = 1; }
    }
    for (let i = 0; i + 11 <= size; i++) if (matchAt(line, i, P1) || matchAt(line, i, P2)) score += 40;
  }
  for (let y = 0; y + 1 < size; y++) for (let x = 0; x + 1 < size; x++) {
    const c = m[y][x];
    if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
  }
  for (const r of m) for (const c of r) if (c) dark++;
  const total = size * size;
  score += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  return score;
}

// Tạo ma trận QR. mask: 0–7 cố định (dùng cho test) hoặc tự chọn mask phạt thấp nhất.
export function qrMatrix(text, { mask = null } = {}) {
  const { version, codewords } = encodeData(text);
  const all = withEcc(version, codewords);
  let best = null;
  for (const k of mask == null ? [0, 1, 2, 3, 4, 5, 6, 7] : [mask]) {
    const { m, fn } = baseMatrix(version);
    placeData(m, fn, all);
    applyMask(m, fn, k);
    drawFormat(m, fn, 'M', k);
    const p = mask == null ? penalty(m) : 0;
    if (!best || p < best.p) best = { m, p, mask: k };
  }
  return { version, mask: best.mask, size: best.m.length, modules: best.m };
}

// SVG tĩnh, không script, vùng yên tĩnh 4 module, có <title> cho trình đọc màn hình.
export function qrSvg(text, { scale = 8, title = 'Mã QR' } = {}) {
  const { size, modules } = qrMatrix(text);
  const q = 4, dim = size + q * 2;
  let d = '';
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!modules[y][x]) { x++; continue; }
      const x0 = x;
      while (x < size && modules[y][x]) x++;
      const w = x - x0;
      d += `M${x0 + q} ${y + q}h${w}v1h-${w}z`;
    }
  }
  const t = String(title).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim * scale}" height="${dim * scale}" role="img" aria-label="${t}" shape-rendering="crispEdges"><title>${t}</title><rect width="${dim}" height="${dim}" fill="#fff"/><path fill="#000" d="${d}"/></svg>`;
}
