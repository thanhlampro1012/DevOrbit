import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resume, study } from '../apps/api/portfolio.js';
import { LAB_IDS, slugsFromManifest, buildPilotTemplate, report } from '../scripts/pilot-report.mjs';

test('CV giới hạn theo dữ liệu công khai, thoát HTML và có bản dịch', () => {
  const opts = { items:[{ slug:'piewheel', name:'A & <B>', stack:['Rust'] }], author:'P < Q',
    profile:{ contacts:[] }, background:'<p>School</p>', url: tail => '/' + tail };
  for (const lang of ['vi','en']) {
    const html = resume({ ...opts, lang });
    assert.match(html, /P &lt; Q/);
    assert.match(html, /A &amp; &lt;B&gt;/);
    assert.ok(html.includes(lang === 'en' ? 'Selected projects' : 'Dự án tiêu biểu'));
    assert.ok(!html.includes('/p/studyos/') && html.includes('/p/piewheel/'));
    assert.equal(resume({ ...opts, profile:null, lang }), '');
  }
});

test('Behind the Code trích đúng logic đang chạy trong Labs', () => {
  const source = readFileSync('apps/public/labs.js','utf8');
  for (const slug of ['piewheel','studyos','happy-meal']) {
    for (const lang of ['vi','en']) {
      const snippet = study(slug,lang).match(/<code>([\s\S]*?)<\/code>/)[1]
        .replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;','&').replace(/&#(?:39|x27);/gi,"'");
      for (const line of snippet.split('\n')) assert.ok(source.includes(line), line);
    }
  }
  assert.equal(study('missing','en'), '');
});

test('Báo cáo tách số chưa đo, 0 và nhóm chưa qua D7 hoặc D30', () => {
  const data = JSON.parse(readFileSync('templates/devorbit-pilot.json','utf8'));
  assert.match(report(data), /Chưa đo/);
  data.participants = 5;
  data.understood = 4;
  data.labs.daily = {start:10,complete:0};
  data.cohort = { date:'2026-01-01',d0:10,d7:4,d30:1 };
  assert.match(report(data,'2026-01-08'), /D7 · Chưa đủ/);
  const later = report(data,'2026-01-09');
  assert.match(later, /D7 · 4\/10/);
  assert.match(later, /D30 · Chưa đủ/);
  assert.match(later, /daily · 0\/10/);
  assert.match(report(data,'2026-02-01'), /D30 · 1\/10/);
  data.understood = 6;
  assert.throws(() => report(data), /vượt mẫu/);
  data.understood = 5;
  data.cohort.date = '2026-02-29';
  assert.throws(() => report(data), /UTC/);
});

test('Mẫu pilot có đủ 27 slug + 6 hoạt động Labs (gồm orbit-lab), cảnh báo slug lạ và đọc được báo cáo cũ', () => {
  const tpl = JSON.parse(readFileSync('templates/devorbit-pilot.json', 'utf8'));
  const slugs = Object.keys(tpl.opens);
  assert.equal(slugs.length, 27);
  assert.ok(slugs.includes('celestia-lab') && slugs.includes('inkalive') && slugs.includes('tiem-an-dem-hem-nho') && slugs.includes('sense') && slugs.includes('haunted-auction-house'));
  assert.deepEqual(Object.keys(tpl.labs), LAB_IDS);
  assert.ok(LAB_IDS.includes('orbit-lab'));

  // Kiểm orbit-lab hợp lệ, 0 bắt đầu => Chưa có mẫu, 1 hoàn thành trên 0 bắt đầu => bị chặn.
  tpl.labs['orbit-lab'] = { start: 1, complete: 1 };
  tpl.labs.signal = { start: 0, complete: 0 };
  const okOut = report(tpl, { through: '2026-12-26', knownSlugs: slugs });
  assert.match(okOut, /orbit-lab · 1\/1 \(100\.0%\)/);
  assert.match(okOut, /signal · Chưa có mẫu/);
  assert.doesNotMatch(okOut, /Cảnh báo:/);

  tpl.labs['orbit-lab'] = { start: 0, complete: 1 };
  assert.throws(() => report(tpl), /vượt mẫu/);
  tpl.labs['orbit-lab'] = { start: null, complete: 2 };
  assert.throws(() => report(tpl), /Thiếu mẫu số/);
  tpl.labs['orbit-lab'] = { start: 1, complete: 1 };
  tpl.labs['khong-ton-tai'] = { start: 1, complete: 0 };
  assert.throws(() => report(tpl), /Labs không xác định/);

  // Guard khi opens/labs/cohort là null trong tệp đầu vào.
  assert.match(report({ participants: null, understood: null, recalled: null, opens: null, labs: null, cohort: null }, '2026-12-26'), /Chưa đo/);

  // Báo cáo cũ (chỉ 17 slug, không có orbit-lab) vẫn đọc được; slug viết sai được cảnh báo theo manifest đối chiếu.
  const legacy = {
    participants: 5, understood: 5, recalled: 4,
    opens: { piewheel: 3, 'piewhel-typo': 1 },
    labs: { piewheel: { start: 2, complete: 2 }, daily: { start: 1, complete: 1 } },
    cohort: { date: '2026-12-20', d0: 5, d7: null, d30: null }
  };
  const legacyOut = report(legacy, { through: '2026-12-26', knownSlugs: slugs });
  assert.match(legacyOut, /piewheel · 3 lượt mở/);
  assert.match(legacyOut, /Cảnh báo: 1 slug không có trong danh mục đối chiếu \(piewhel-typo\)/);

  // Sinh danh sách slug và template trực tiếp từ cấu trúc manifest đã duyệt.
  const derived = slugsFromManifest({ products: [{ slug: 'beta-app' }, { slug: 'alpha-app' }, { slug: 'alpha-app' }] });
  assert.deepEqual(derived, ['alpha-app', 'beta-app']);
  const built = buildPilotTemplate(derived);
  assert.deepEqual(Object.keys(built.opens), ['alpha-app', 'beta-app']);
  assert.equal(built.opens['alpha-app'], null);
  assert.deepEqual(Object.keys(built.labs), LAB_IDS);
});
