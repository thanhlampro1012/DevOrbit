// Kết quả chỉ dùng số liệu tổng hợp do người chạy thử cung cấp.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function count(n, label) {
  if (n != null && (!Number.isSafeInteger(n) || n < 0)) throw new Error('Số đếm không hợp lệ · ' + label);
  return n;
}

function rate(n, total, label) {
  count(n, label);
  count(total, label);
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

export function report(data, through = new Date().toISOString().slice(0, 10)) {
  const { participants, understood, recalled, opens, labs, cohort } = data;
  const group = count(participants, 'nhóm');
  const rows = ['# DevOrbit · Kết quả thử nghiệm', '',
    '## Người mới trong 10 giây đầu', '',
    '- Hiểu tác giả làm gì · ' + rate(understood, group, 'hiểu'),
    '- Kể lại được một dự án · ' + rate(recalled, group, 'nhớ')];
  if (!group || group < 5) rows.push('- Chưa đủ nhóm tối thiểu 5 người.');
  rows.push('', '## Các trang dự án được mở nhiều nhất', '');
  const ranking = Object.entries(opens).filter(([id,n]) => {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Chỉ nhập slug công khai');
    return count(n, id) != null;
  }).sort((a,b) => b[1] - a[1]);
  if (!ranking.length) rows.push('Chưa đo');
  for (const [id,n] of ranking) rows.push('- ' + id + ' · ' + n + ' lượt mở');
  rows.push('', '## Hoàn thành theo lượt bắt đầu', '');
  for (const [id, values] of Object.entries(labs)) {
    if (!['piewheel','happy-meal','studyos','signal','daily'].includes(id)) throw new Error('Labs không xác định');
    rows.push('- ' + id + ' · ' + rate(values.complete, values.start, id));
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
  const source = process.argv[2] || 'templates/devorbit-pilot.json';
  console.log(report(JSON.parse(readFileSync(source, 'utf8'))));
}
