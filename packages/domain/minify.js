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
    if (c === '/' && src[i + 1] === '*') {
      const e = src.indexOf('*/', i + 2);
      const nextIdx = e < 0 ? src.length : e + 2;
      const prevCh = code[code.length - 1] || '';
      const nextCh = src[nextIdx] || '';
      // Chỉ chèn khoảng trắng nếu 2 token chữ/số có thể dính nhau (không chèn vào .a/*c*/.b).
      if (/[a-zA-Z0-9_%)]/.test(prevCh) && /[a-zA-Z0-9_-]/.test(nextCh)) code += ' ';
      i = nextIdx;
      continue;
    }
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
// Tách HTML một lượt qua cả chú thích và thẻ thô (script/style/pre/code/textarea) để không bị chú thích chứa thẻ giả đánh lừa.
const HTML_TOKEN_RE = /<!--[\s\S]*?-->|<(script|style|pre|code|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi;
export function minifyHtml(src) {
  const s = String(src);
  const out = [];
  let last = 0, m;
  HTML_TOKEN_RE.lastIndex = 0;
  const cleanChunk = chunk => chunk
    .replace(/\r\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n');
  while ((m = HTML_TOKEN_RE.exec(s)) !== null) {
    if (m.index > last) out.push(cleanChunk(s.slice(last, m.index)));
    if (!m[0].startsWith('<!--')) out.push(m[0]);
    last = HTML_TOKEN_RE.lastIndex;
  }
  if (last < s.length) out.push(cleanChunk(s.slice(last)));
  return out.join('').trim();
}
// Quét dấu ` thực sự ở cấp mã JS (bỏ qua chuỗi '...', "...", chú thích //, /*...*/) để không bao giờ đảo sai trạng thái template literal.
function scanTemplateToggle(line, inTpl) {
  let state = inTpl ? 'tpl' : 'code';
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (state === 'tpl') {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { state = 'code'; i++; continue; }
      i++; continue;
    }
    if (state === 'sq' || state === 'dq') {
      if (c === '\\') { i += 2; continue; }
      if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"')) state = 'code';
      i++; continue;
    }
    if (state === 'blk') {
      if (c === '*' && line[i + 1] === '/') { state = 'code'; i += 2; continue; }
      i++; continue;
    }
    if (c === '/' && line[i + 1] === '/') break;
    if (c === '/' && line[i + 1] === '*') { state = 'blk'; i += 2; continue; }
    if (c === "'") { state = 'sq'; i++; continue; }
    if (c === '"') { state = 'dq'; i++; continue; }
    if (c === '`') { state = 'tpl'; i++; continue; }
    i++;
  }
  return state === 'tpl';
}
export function minifyJs(src) {
  const out = []; let inTpl = false;
  for (const raw of String(src).split(/\r?\n/)) {
    if (inTpl) {
      const stillTpl = scanTemplateToggle(raw, true);
      out.push(stillTpl ? raw : raw.replace(/\s+$/, ''));
      inTpl = stillTpl;
      continue;
    }
    const l = raw.trim();
    if (!l || l.startsWith('//')) continue; // dòng chú thích: bỏ, không đếm ` trong chú thích
    const opensTpl = scanTemplateToggle(raw, false);
    if (opensTpl) { out.push(raw.trimStart()); inTpl = true; continue; }
    out.push(l);
  }
  return out.join('\n') + '\n';
}
export function minifyAsset(name, src) {
  return name.endsWith('.css') ? minifyCss(src) : name.endsWith('.js') ? minifyJs(src) : name.endsWith('.html') ? minifyHtml(src) : String(src);
}
