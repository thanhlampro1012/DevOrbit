// DevOrbit · minify nhẹ, 0 dependency, cho CSS/JS công khai khi build bản tĩnh (Pha 4).
// Chỉ làm các phép an toàn tuyệt đối — không đổi tên biến, không viết lại cú pháp:
//  - CSS: bỏ chú thích /* … */ và khoảng trắng thừa, KHÔNG đụng vào chuỗi trong nháy ("…" / '…', vd. data: URI SVG).
//  - JS: bỏ dòng chỉ chứa chú thích //, dòng trống và thụt lề đầu dòng (không bỏ // cuối dòng: có thể nằm trong chuỗi URL).
//    Dòng nằm TRONG template literal nhiều dòng (`…`) giữ nguyên từng ký tự — thụt lề/dòng trống/"//" ở đó là nội dung.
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
// Tách HTML quanh các thẻ thô (script/style/pre/code/textarea) để không đụng khoảng trắng nội dung bên trong.
const RAW_HTML_RE = /<(script|style|pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi;
export function minifyHtml(src) {
  const s = String(src);
  const out = [];
  let last = 0, m;
  RAW_HTML_RE.lastIndex = 0;
  const cleanChunk = chunk => chunk
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n');
  while ((m = RAW_HTML_RE.exec(s)) !== null) {
    if (m.index > last) out.push(cleanChunk(s.slice(last, m.index)));
    out.push(m[0]);
    last = RAW_HTML_RE.lastIndex;
  }
  if (last < s.length) out.push(cleanChunk(s.slice(last)));
  return out.join('').trim();
}
// Số dấu ` không bị escape trong dòng. Lẻ => dòng mở/đóng một template literal nhiều dòng.
// Ước lượng thiên về an toàn: nếu đoán nhầm là "đang trong template" thì chỉ giữ nguyên thêm vài dòng, không làm hỏng mã.
const backticks = l => (l.replace(/\\./g, '').match(/`/g) || []).length;
export function minifyJs(src) {
  const out = []; let inTpl = false;
  for (const raw of String(src).split(/\r?\n/)) {
    const odd = backticks(raw) % 2 === 1;
    if (inTpl) { out.push(odd ? raw.replace(/\s+$/, '') : raw); if (odd) inTpl = false; continue; }
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue; // dòng chú thích: bỏ, không đếm ` trong chú thích
    // Mở template: phần sau ` (kể cả khoảng trắng cuối dòng) là nội dung => chỉ bỏ thụt lề đầu dòng.
    if (odd) { out.push(raw.trimStart()); inTpl = true; continue; }
    out.push(l);
  }
  return out.join('\n') + '\n';
}
export function minifyAsset(name, src) {
  return name.endsWith('.css') ? minifyCss(src) : name.endsWith('.js') ? minifyJs(src) : name.endsWith('.html') ? minifyHtml(src) : String(src);
}
