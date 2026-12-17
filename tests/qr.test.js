// DevOrbit · tests/qr.test.js · bộ mã hóa QR (M5.1)
// 1) Vector chuẩn đã công bố (HELLO WORLD 1-M, format/version bits).
// 2) Bộ đọc ngược viết riêng (tests/helpers/qr-reader.js): dựng vùng chức năng, đọc zigzag, gỡ mask,
//    kiểm Reed–Solomon từng khối, giải mã lại chuỗi — cho mọi mask và nhiều phiên bản.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeData, rsRemainder, formatBits, versionBits, qrMatrix, qrSvg, MAX_VERSION } from '../packages/domain/qr.js';

test('vector chuẩn: HELLO WORLD 1-M (alphanumeric) — data + EC codewords', () => {
  const { version, codewords } = encodeData('HELLO WORLD');
  assert.equal(version, 1);
  assert.deepEqual(codewords, [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
  assert.deepEqual(rsRemainder(codewords, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});
test('vector chuẩn: format bits (BCH 15,5 + mask 0x5412) và version bits (BCH 18,6)', () => {
  assert.equal(formatBits('L', 0), 0b111011111000100);
  assert.equal(formatBits('M', 0), 0b101010000010010);
  assert.equal(formatBits('Q', 0), 0b011010101011111);
  assert.equal(formatBits('H', 0), 0b001011010001001);
  assert.equal(formatBits('L', 4), 0b110011000101111);
  assert.equal(versionBits(7), 0b000111110010010100);
  assert.equal(versionBits(8), 0b001000010110111100);
});
test('dung lượng byte mức M: v1=14, v10=213, quá => lỗi rõ ràng', () => {
  assert.equal(encodeData('a'.repeat(14)).version, 1);
  assert.equal(encodeData('a'.repeat(15)).version, 2);
  assert.equal(encodeData('a'.repeat(213)).version, 10);
  assert.throws(() => encodeData('a'.repeat(214)), /quá dài/);
});

import { decode, finderOk } from './helpers/qr-reader.js';

test('đọc ngược: mọi mask (0–7) giải mã đúng chuỗi, RS khớp, finder/timing đúng', () => {
  const url = 'https://me.github.io/DevOrbit/p/happy-meal/?utm_source=fb&utm_medium=qr&utm_campaign=ra-mat';
  for (let k = 0; k < 8; k++) {
    const { modules, version } = qrMatrix(url, { mask: k });
    const n = modules.length;
    assert.ok(finderOk(modules, 0, 0) && finderOk(modules, 0, n - 7) && finderOk(modules, n - 7, 0));
    for (let i = 8; i < n - 8; i++) { assert.equal(modules[6][i], i % 2 === 0); assert.equal(modules[i][6], i % 2 === 0); }
    const out = decode(modules);
    assert.equal(out.text, url);
    assert.equal(out.mask, k);
    assert.equal(out.version, version);
  }
});
test('đọc ngược: phiên bản 1–10 (có version info từ v7), UTF-8 tiếng Việt, alphanumeric', () => {
  const seen = new Set();
  const enc = new TextEncoder();
  for (const len of [5, 20, 35, 55, 80, 100, 118, 140, 170, 210]) {
    // cắt theo số byte UTF-8 (không cắt giữa ký tự nhiều byte)
    let s = '';
    for (const ch of 'https://x.vn/' + 'ăn-gì-tối-nay-'.repeat(30)) { if (enc.encode(s + ch).length > len) break; s += ch; }
    const { modules, version } = qrMatrix(s);
    seen.add(version);
    assert.equal(decode(modules).text, s);
  }
  assert.ok(seen.has(1) && seen.has(7) && seen.has(MAX_VERSION), 'phải phủ v1, v7, v10: ' + [...seen]);
  assert.equal(decode(qrMatrix('HELLO WORLD').modules).text, 'HELLO WORLD');
});
test('SVG: tĩnh, không script, có title, escape nội dung', () => {
  const svg = qrSvg('https://a.vn/p/x/', { title: 'QR <Happy> & "Meal"' });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.doesNotMatch(svg, /<script|on\w+=/i);
  assert.match(svg, /<title>QR &lt;Happy&gt; &amp; &quot;Meal&quot;<\/title>/);
});
