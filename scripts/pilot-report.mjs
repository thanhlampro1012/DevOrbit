// Kết quả chỉ dùng số liệu tổng hợp do người chạy thử cung cấp.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LAB_IDS = ['piewheel', 'happy-meal', 'studyos', 'orbit-lab', 'signal', 'daily'];
const DEFAULT_TEMPLATE = fileURLToPath(new URL('../templates/devorbit-pilot.json', import.meta.url));

function count(n, label) {
  if (n != null && (!Number.isSafeInteger(n) || n < 0)) throw new Error('Số đếm không hợp lệ · ' + label);
  return n;
}

function rate(n, total, label) {
  count(n, label);
  count(total, label);
  if (n != null && n > 0 && total == null) throw new Error('Thiếu mẫu số khi tử số > 0 · ' + label);
  if (n == null || total == null) return 'Chưa đo';
  if (n > total) throw new Error('Tử số vượt mẫu số · ' + label);
  if (!total) return 'Chưa có mẫu';
  return n + '/' + total + ' (' + (n * 100 / total).toFixed(1) + '%)';
}

function day(value) {
  if (!value) return null;
  const date = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== value) throw new Error('Cần ngày UTC hợp lệ');
  return date / 86400000;
}

// Đọc danh sách slug sản phẩm công khai từ manifest.json đã duyệt (nhận đường dẫn tệp hoặc object).
export function slugsFromManifest(source) {
  const manifest = typeof source === 'string' ? JSON.parse(readFileSync(source, 'utf8')) : source;
  const list = Array.isArray(manifest?.products) ? manifest.products : [];
  const slugs = [...new Set(list.map(p => String(p?.slug || '').trim()).filter(Boolean))].sort();
  if (!slugs.length) throw new Error('Manifest không có danh sách sản phẩm hợp lệ');
  for (const s of slugs) {
    if (!/^[a-z0-9-]+$/.test(s)) throw new Error('Slug trong manifest không hợp lệ · ' + s);
  }
  return slugs;
}

// Tạo khung tệp mẫu pilot với mọi chỉ số đặt null (chưa đo).
export function buildPilotTemplate(slugs) {
  const sorted = [...new Set(slugs.map(s => String(s || '').trim()).filter(Boolean))].sort();
  for (const s of sorted) {
    if (!/^[a-z0-9-]+$/.test(s)) throw new Error('Chỉ nhập slug công khai · ' + s);
  }
  return {
    participants: null,
    understood: null,
    recalled: null,
    opens: Object.fromEntries(sorted.map(s => [s, null])),
    labs: Object.fromEntries(LAB_IDS.map(id => [id, { start: null, complete: null }])),
    cohort: { date: null, d0: null, d7: null, d30: null }
  };
}

export function report(data, throughOrOpts = new Date().toISOString().slice(0, 10), extraOpts = {}) {
  const opts = typeof throughOrOpts === 'object' && throughOrOpts !== null
    ? throughOrOpts
    : { through: throughOrOpts, ...extraOpts };
  const through = opts.through || new Date().toISOString().slice(0, 10);
  const knownSet = opts.knownSlugs ? new Set([...opts.knownSlugs]) : null;
  const { participants, understood, recalled } = data || {};
  const opens = data?.opens && typeof data.opens === 'object' ? data.opens : {};
  const labs = data?.labs && typeof data.labs === 'object' ? data.labs : {};
  const cohort = data?.cohort && typeof data.cohort === 'object' ? data.cohort : {};
  const group = count(participants, 'nhóm');
  const rows = ['# DevOrbit · Kết quả thử nghiệm', '',
    '## Người mới trong 10 giây đầu', '',
    '- Hiểu tác giả làm gì · ' + rate(understood, group, 'hiểu'),
    '- Kể lại được một dự án · ' + rate(recalled, group, 'nhớ')];
  if (!group || group < 5) rows.push('- Chưa đủ nhóm tối thiểu 5 người.');
  rows.push('', '## Các trang dự án được mở nhiều nhất', '');
  const unknownSlugs = [];
  const ranking = Object.entries(opens).filter(([id, n]) => {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Chỉ nhập slug công khai');
    if (knownSet && !knownSet.has(id)) unknownSlugs.push(id);
    return count(n, id) != null;
  }).sort((a, b) => b[1] - a[1]);
  if (!ranking.length) rows.push('Chưa đo');
  for (const [id, n] of ranking) rows.push('- ' + id + ' · ' + n + ' lượt mở');
  if (unknownSlugs.length) {
    rows.push('', `> Cảnh báo: ${unknownSlugs.length} slug không có trong danh mục đối chiếu (${unknownSlugs.sort().join(', ')}).`);
  }
  rows.push('', '## Hoàn thành theo lượt bắt đầu', '');
  const labEntries = Object.entries(labs);
  if (!labEntries.length) rows.push('Chưa đo');
  for (const [id, values] of labEntries) {
    if (!LAB_IDS.includes(id)) throw new Error('Labs không xác định');
    rows.push('- ' + id + ' · ' + rate(values?.complete, values?.start, id));
  }
  const from = day(cohort.date), end = day(through);
  if (from != null && end <= from) rows.push('', 'Ngày bắt đầu chưa kết thúc theo UTC.');
  rows.push('', '## Quay lại đúng ngày của cùng nhóm tự nguyện', '');
  for (const delay of [7, 30]) {
    const label = 'D' + delay;
    const n = count(cohort['d' + delay], label);
    const result = from == null ? 'Chưa có ngày bắt đầu' :
      end <= from + delay ? 'Chưa đủ thời gian' : rate(n, cohort.d0, label);
    rows.push('- ' + label + ' · ' + result);
  }
  rows.push('', 'Số lượt mở và số lượt tham gia có mẫu số riêng. Chỉ cân nhắc bỏ tính năng khi đã xem lại cả phản hồi và mức độ tiếp cận.');
  return rows.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const flag = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
  const syncManifest = flag('--sync-template');
  if (syncManifest) {
    const outPath = flag('--out') || DEFAULT_TEMPLATE;
    const slugs = slugsFromManifest(syncManifest);
    const tpl = buildPilotTemplate(slugs);
    writeFileSync(outPath, JSON.stringify(tpl, null, 2) + '\n', 'utf8');
    console.log(`Đã đồng bộ ${slugs.length} slug và ${LAB_IDS.length} hoạt động Labs vào ${outPath}`);
  } else {
    const positional = args.filter((a, i) => !a.startsWith('--') && !['--manifest', '--through', '--out'].includes(args[i - 1]));
    const source = positional[0] || DEFAULT_TEMPLATE;
    const manifestPath = flag('--manifest');
    const through = flag('--through') || new Date().toISOString().slice(0, 10);
    let knownSlugs = null;
    if (manifestPath) knownSlugs = slugsFromManifest(manifestPath);
    else if (!args.includes('--no-manifest-check') && existsSync(DEFAULT_TEMPLATE)) {
      knownSlugs = Object.keys(JSON.parse(readFileSync(DEFAULT_TEMPLATE, 'utf8')).opens || {});
    }
    console.log(report(JSON.parse(readFileSync(source, 'utf8')), { through, knownSlugs }));
  }
}
