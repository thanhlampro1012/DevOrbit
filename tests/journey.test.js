import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resume, study } from '../apps/api/portfolio.js';
import { report } from '../scripts/pilot-report.mjs';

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
