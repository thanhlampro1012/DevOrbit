import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guide, sample, sampleLabel } from '../apps/api/project-guides.js';
import { localize, renderCatalog, renderChangelog, renderDetail } from '../apps/api/public-site.js';
import { readFileSync } from 'node:fs';
import { scanArtifactFiles } from '../apps/ops/ops.js';
import { normalize, projectPublic } from '../packages/domain/rules.js';

test('Mở đúng thư mẫu từ hero nếu thư đã ghim, nhóm đi thẳng tới sản phẩm', () => {
  const items = projectPublic(['our-little-universe','piewheel','linh-lam-english','remote-intern-finder','night-shift-anomaly'].map(slug =>
    ({ slug, name:slug, category:'App', summary:'Test', body:'Intro', featured:slug === 'our-little-universe',
      platform:slug === 'night-shift-anomaly' ? 'game' : 'web', state:'published', approved:true, sample:false })));
  const base = 'https://example.org/DevOrbit/';
  for (const lang of ['vi','en']) {
    const catalog = (q = '', cat = '') => renderCatalog({ items, base, lang, q, cat, normalize });
    assert.match(catalog(), /class="btn primary hero-go" href="[^"]*\/p\/our-little-universe\/#sample"/);
    assert.match(catalog(), /class="word-trial"/);
    assert.doesNotMatch(catalog('', 'game'), /class="hero |class="word-trial"/);
    for (const q of ['từ vựng tiếng Anh','học tiếng Anh','study english','menu chuột','việc làm từ xa','game co-op','co op game']) {
      assert.match(catalog(q), /1 \/ 5 /, q);
    }
    assert.match(catalog('luyện nói'), /0 \/ 5 /);
  }
});

test('Tìm theo nhu cầu giữ đúng dự án, không ghép từ rời trong mô tả', () => {
  const base = 'https://example.org/DevOrbit/';
  const items = projectPublic(['our-little-universe','money-management','linh-lam-english','voice-studio'].map(slug => ({
    slug, name:slug, category:'App', body:'Intro', platform:'web', state:'published', approved:true, sample:false,
    summary:slug === 'money-management' ? 'Sổ thu chi cá nhân bằng tiếng Việt' : 'Test',
    changelog:[{ version:'1', date:'2026-12-17', notes:'Test' }]
  })));
  for (const lang of ['vi','en']) {
    const catalog = q => renderCatalog({ items, base, lang, q, normalize });
    for (const q of ['viết thư','viet thu','gửi thư','thư hẹn giờ','app học tiếng Anh','app học từ vựng','theo dõi chi tiêu']) {
      assert.match(catalog(q), /1 \/ 4 /, q);
    }
    assert.match(catalog('AI'), /0 \/ 4 /);
    const log = renderChangelog({items, base, lang});
    assert.match(log, /class="cl-try" href="[^"]*\/voice-studio\/#sample"/);
    assert.match(log, /class="cl-name" href="[^"]*\/voice-studio\/#release-0"/);
  }
  const remote = {slug:'remote-intern-finder', stack:['Supabase (tùy chọn)']};
  assert.deepEqual(localize(remote, 'en').stack, ['Supabase (optional)']);
  assert.deepEqual(localize(remote, 'vi').stack, ['Supabase (tùy chọn)']);
});

test('Quét WAV đúng nội dung và đúng đường dẫn duy nhất của Voice Studio', () => {
  const wav = readFileSync(new URL('../apps/public/clips/voice-example.wav', import.meta.url));
  const path = 'assets/clips/voice-example.wav';
  assert.deepEqual(scanArtifactFiles(new Map([[path, wav]])), []);
  assert.ok(scanArtifactFiles(new Map([[path, wav.subarray(0, 100)]])).length);
  assert.ok(scanArtifactFiles(new Map([['assets/clips/other.wav', wav]])).length);
});

const labs = ['piewheel', 'studyos', 'happy-meal'];
const inline = ['our-little-universe', 'linh-lam-english', 'make-tour-plan', 'money-management',
  'remote-intern-finder', 'desktop-pet', 'voice-studio', 'motion-control-studio', 'horizon-somewhere-away',
  'eclipse-ascension', 'night-bus-express', 'night-shift-anomaly', 'draw-weld-cart-survival', 'ragdoll-delivery-chaos',
  'celestia-lab', 'inkalive', 'tiem-an-dem-hem-nho', 'sense',
  'sneaky-classroom-chaos', 'haunted-auction-house', 'airport-customs-chaos',
  'gravity-flip-heist', 'micro-world-toy-room', 'tiny-planet-terraformer'];

function detail(slug, lang, media = [], preview = false) {
  const pub = projectPublic([{ slug, name:slug, category:'App', summary:'Test', body:'Intro',
    platform:'web', state:'published', approved:true, sample:false, media }], ['cdn.example.org'])[0];
  return renderDetail({ base:'https://example.org/DevOrbit/', lang, pub, preview });
}

test('Mỗi dự án có đúng một loại ví dụ. Chỉ hai trang âm thanh tải JS bổ sung', () => {
  for (const lang of ['vi','en']) {
    for (const slug of [...labs, ...inline]) {
      const html = detail(slug, lang);
      assert.ok(guide(slug, lang).hint, slug);
      if (labs.includes(slug)) {
        assert.ok(html.includes('/labs/#' + slug));
        assert.doesNotMatch(html, /samples\.(css|js)/);
      } else {
        assert.ok(sampleLabel(slug, lang) && html.includes(sampleLabel(slug, lang)), slug);
        assert.ok(html.includes('id="sample"') && html.includes('samples.css'), slug);
        assert.equal(html.includes('samples.js'), ['voice-studio','horizon-somewhere-away'].includes(slug), slug);
        const example = sample(slug, lang);
        assert.doesNotMatch(example, /<script|\son\w+=|\saction=|https?:/i);
        for (const [, id, reply] of example.matchAll(/<input id="(choice-\d+)"[^>]*aria-describedby="(reply-\d+)"/g)) {
          assert.ok(example.includes('for="' + id + '"') && example.includes('id="' + reply + '"'), slug);
        }
      }
    }
  }
});

test('Dùng đúng ảnh giới thiệu đã duyệt. Khi thiếu ảnh so sánh vẫn có câu hỏi khác', () => {
  const slug = 'night-shift-anomaly';
  const media = ['Night shift', 'Blackout & lockers'].map((description, i) => ({
    description, url:'https://cdn.example.org/' + i + '.jpg'
  }));
  assert.match(detail(slug, 'en', media), /Which of the two preview images/);
  assert.match(detail(slug, 'vi', media.slice(0, 1)), /Đường nào dẫn tới cầu dao/);
  assert.doesNotMatch(detail(slug, 'vi', media, true), /class="sample-pair"|samples\.css/);
});

test('Thư dùng nội dung hư cấu, không suy ra ví dụ từ slug lạ', () => {
  assert.match(sample('our-little-universe','vi'), /Lá thư hư cấu/);
  assert.match(sample('our-little-universe','en'), /Fictional letter/);
  for (const slug of ['toString', '__proto__', 'other-product']) {
    assert.equal(sample(slug, 'vi'), '');
    assert.equal(sampleLabel(slug, 'vi'), '');
  }
});
