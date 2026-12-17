// DevOrbit · minify nhẹ, 0 dependency, cho CSS/JS công khai khi build bản tĩnh (Pha 4).
// Chỉ làm các phép an toàn tuyệt đối — không đổi tên biến, không viết lại cú pháp:
//  - CSS: bỏ chú thích /* … */ và khoảng trắng thừa, KHÔNG đụng vào chuỗi trong nháy ("…" / '…', vd. data: URI SVG).
//  - JS: bỏ dòng chỉ chứa chú thích //, dòng trống và thụt lề đầu dòng (không bỏ // cuối dòng: có thể nằm trong chuỗi URL).
// Bản dev (máy chủ cục bộ) vẫn phục vụ tệp gốc có chú thích để dễ gỡ lỗi.

// Tách mã CSS thành các đoạn [mã, chuỗi, mã, …]; chú thích bị bỏ ngay khi tách.
function cssSegments(src) {
  const out = []; let code = '', i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; code += ' '; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      out.push([code, false]); code = '';
      out.push([src.slice(i, j + 1), true]); i = j + 1; continue;
    }
    code += c; i++;
  }
  out.push([code, false]);
  return out;
}
export function minifyCss(src) {
  return cssSegments(String(src)).map(([s, str]) => str ? s : s
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};])\s*/g, '$1') // quanh { } ; không bao giờ cần khoảng trắng
    .replace(/;}/g, '}')).join('').trim();
}
export function minifyJs(src) {
  return String(src).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('//')).join('\n') + '\n';
}
export function minifyAsset(name, src) {
  return name.endsWith('.css') ? minifyCss(src) : name.endsWith('.js') ? minifyJs(src) : String(src);
}
