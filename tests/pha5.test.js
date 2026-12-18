// DevOrbit · tests/pha5.test.js · Pha 5: API phục vụ Developer Workbench
// Tài liệu CRUD + Markdown an toàn, agent PATCH/prompt có phiên bản, trạng thái bản nháp, cài đặt (Google/phiên/sao lưu),
// CSP admin cho ảnh thumbnail, và bản admin không còn prompt()/style inline/khóa theme chung.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../apps/api/server.js';

let s;
before(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devorbit-p5-'));
  const bk = join(dir, 'backups');
  process.env.BACKUP_DIR = bk;
  const { server, close } = await start({ env: { APP_MODE: 'test', PORT: '0', ALLOWED_MEDIA_HOSTS: 'img.example.org' }, dbFile: join(dir, 't.db'), seed: true });
  const base = 'http://127.0.0.1:' + server.address().port;
  const api = async (method, path, { body, token, headers = {} } = {}) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  const token = (await api('POST', '/api/admin/auth/login', { body: { token: 'devorbit-owner-token' } })).json.sessionId;
  s = { api, token, bk, close: async () => { await close(); delete process.env.BACKUP_DIR; rmSync(dir, { recursive: true, force: true }); } };
});
after(() => s.close());
const A = (m, p, o = {}) => s.api(m, '/api/admin' + p, { token: s.token, ...o });

describe('Tài liệu theo dự án', () => {
  test('tạo, tìm không dấu, sửa có If-Match, xung đột 409, xóa', async () => {
    const c = await A('POST', '/projects/p-happy/docs', { body: { title: 'Quyết định lưu trữ', markdown: '# Lọc quán\n\nDùng **SQLite**.', revisionRef: 'v1.0.0' } });
    assert.equal(c.status, 201);
    const found = await A('GET', '/projects/p-happy/docs?q=loc quan');
    assert.ok(found.json.some(d => d.id === c.json.id), 'tìm không dấu theo nội dung');
    assert.equal((await A('GET', '/projects/p-happy/docs?q=khongcotu')).json.length, 0);
    const d = (await A('GET', '/docs/' + c.json.id)).json;
    assert.match(d.html, /<strong>SQLite<\/strong>/);
    assert.equal((await A('PATCH', '/docs/' + d.id, { body: { title: 'x' } })).status, 428, 'thiếu If-Match');
    const u = await A('PATCH', '/docs/' + d.id, { body: { note: 'đã chốt' }, headers: { 'if-match': String(d.revision) } });
    assert.equal(u.status, 200); assert.equal(u.json.note, 'đã chốt');
    assert.equal((await A('PATCH', '/docs/' + d.id, { body: { note: 'cũ' }, headers: { 'if-match': String(d.revision) } })).status, 409);
    assert.equal((await A('PATCH', '/docs/' + d.id, { body: { revisionRef: 'có khoảng trắng' }, headers: { 'if-match': String(u.json.revision) } })).status, 422);
    assert.equal((await A('DELETE', '/docs/' + d.id, { headers: { 'if-match': String(u.json.revision) } })).status, 200);
    assert.equal((await A('GET', '/docs/' + d.id)).status, 404);
  });
  test('Markdown không chạy script / link javascript:', async () => {
    const c = await A('POST', '/projects/p-happy/docs', { body: { title: 'XSS', markdown: '<script>alert(1)</script>\n\n[x](javascript:alert(1)) <img src=x onerror=alert(1)>' } });
    const d = (await A('GET', '/docs/' + c.json.id)).json;
    assert.doesNotMatch(d.html, /<script|javascript:|onerror=/i);
  });
  test('thiếu tiêu đề => 422; dự án người khác/không có => lỗi', async () => {
    assert.equal((await A('POST', '/projects/p-happy/docs', { body: { markdown: 'x' } })).status, 422);
    assert.equal((await A('POST', '/projects/khong-co/docs', { body: { title: 't' } })).status, 404);
  });
});

describe('Agent: sửa + prompt có phiên bản', () => {
  test('PATCH bắt If-Match, kiểm SHA và ngưỡng; prompt chỉ thêm phiên bản', async () => {
    const id = (await A('POST', '/projects/p-happy/agents', { body: { name: 'agent-p5', role: 'developer' } })).json.id;
    let ag = (await A('GET', '/projects/p-happy/agents')).json.find(a => a.id === id);
    assert.equal(ag.staleState, 'never'); assert.equal(ag.promptVersion, null);
    assert.equal((await A('PATCH', '/agents/' + id, { body: { role: 'reviewer' } })).status, 428);
    assert.equal((await A('PATCH', '/agents/' + id, { body: { sha: 'zzz' }, headers: { 'if-match': String(ag.revision) } })).status, 422);
    assert.equal((await A('PATCH', '/agents/' + id, { body: { staleHours: 0 }, headers: { 'if-match': String(ag.revision) } })).status, 422);
    const ok = await A('PATCH', '/agents/' + id, { body: { role: 'reviewer', branch: 'feat/p5', sha: 'abc1234', staleHours: 48 }, headers: { 'if-match': String(ag.revision) } });
    assert.equal(ok.status, 200);
    assert.equal((await A('PATCH', '/agents/' + id, { body: { role: 'x' }, headers: { 'if-match': String(ag.revision) } })).status, 409);
    assert.equal((await A('POST', `/agents/${id}/prompts`, { body: { body: 'Làm A' } })).json.version, 1);
    assert.equal((await A('POST', `/agents/${id}/prompts`, { body: { body: 'Làm B' } })).json.version, 2);
    assert.equal((await A('POST', `/agents/${id}/prompts`, { body: { body: '  ' } })).status, 422);
    const hist = (await A('GET', `/agents/${id}/prompts`)).json;
    assert.deepEqual(hist.map(p => [p.version, p.body]), [[2, 'Làm B'], [1, 'Làm A']]);
    ag = (await A('GET', '/projects/p-happy/agents')).json.find(a => a.id === id);
    assert.equal(ag.promptVersion, 2); assert.equal(ag.stale_hours, 48); assert.equal(ag.branch, 'feat/p5');
  });
});

describe('Bản nháp, dự án, cài đặt', () => {
  test('/drafts có tên, trạng thái (draft/published/changed) và số chiến dịch', async () => {
    const id = (await A('POST', '/drafts', { body: { slug: 'p5-trang-thai', content: { name: 'P5 Trạng thái' } } })).json.id;
    const st = async () => (await A('GET', '/drafts')).json.find(d => d.id === id);
    assert.equal((await st()).status, 'draft'); assert.equal((await st()).name, 'P5 Trạng thái');
    const rev = (await A('GET', '/drafts/' + id)).json.revision;
    assert.equal((await A('POST', `/drafts/${id}/approve`, { headers: { 'if-match': String(rev) } })).status, 201);
    assert.equal((await st()).status, 'published');
    await new Promise(r => setTimeout(r, 5));
    const cur = (await A('GET', '/drafts/' + id)).json;
    await A('PATCH', '/drafts/' + id, { body: { content: { summary: 'Đổi sau duyệt' } }, headers: { 'if-match': String(cur.revision) } });
    assert.equal((await st()).status, 'changed');
    await A('POST', `/drafts/${id}/campaigns`, { body: { source: 'fb', medium: 'social', campaign: 'p5' } });
    assert.equal((await st()).campaigns, 1);
  });
  test('PATCH nháp giữ "\\n\\n" trong body và nhận/bỏ bản dịch en', async () => {
    const id = (await A('POST', '/drafts', { body: { slug: 'p5-body' } })).json.id;
    let r = (await A('GET', '/drafts/' + id)).json.revision;
    const body = 'Đoạn 1.\n\nĐoạn 2.';
    r = (await A('PATCH', '/drafts/' + id, { body: { content: { body, en: { summary: 'Hello' } } }, headers: { 'if-match': String(r) } })).json.revision;
    let c = (await A('GET', '/drafts/' + id)).json.content;
    assert.equal(c.body, body); assert.equal(c.en.summary, 'Hello');
    await A('PATCH', '/drafts/' + id, { body: { content: { en: null } }, headers: { 'if-match': String(r) } });
    c = (await A('GET', '/drafts/' + id)).json.content;
    assert.equal(c.en, null, 'en: null bỏ bản dịch (Studio gửi null khi các ô EN trống)');
  });
  test('/projects có số theo dự án cho KPI; ghim bằng PATCH star', async () => {
    const p = (await A('GET', '/projects')).json.projects.find(x => x.id === 'p-pet');
    for (const k of ['review', 'blocked', 'critical', 'ciFailure', 'staleReports', 'lastActivity']) assert.ok(k in p, k);
    assert.equal(typeof p.blocked, 'number');
    assert.equal((await A('PATCH', '/projects/p-pet', { body: { star: 1 }, headers: { 'if-match': String(p.revision) } })).status, 200);
    assert.equal((await A('GET', '/projects')).json.projects.find(x => x.id === 'p-pet').star, 1);
  });
  test('/settings: Google, phiên hiện tại, sao lưu gần nhất', async () => {
    let st = (await A('GET', '/settings')).json;
    assert.equal(st.google.configured, false);
    assert.equal(st.session.id.length, 8); assert.ok(st.session.expiresAt);
    assert.equal(st.backup.state, 'none');
    mkdirSync(s.bk, { recursive: true });
    const createdAt = new Date().toISOString();
    writeFileSync(join(s.bk, 'a.db.json'), JSON.stringify({ kind: 'devorbit-backup', file: 'a.db', createdAt, bytes: 2048, sha256: 'f'.repeat(64), integrity: 'ok' }));
    writeFileSync(join(s.bk, 'old.db.json'), JSON.stringify({ kind: 'devorbit-backup', file: 'old.db', createdAt: '2020-01-01T00:00:00.000Z' }));
    writeFileSync(join(s.bk, 'rac.db.json'), '{không phải json');
    st = (await A('GET', '/settings')).json;
    assert.equal(st.backup.state, 'ok'); assert.equal(st.backup.file, 'a.db'); assert.equal(st.backup.count, 2);
  });
  test('Đợt 3 API: tạo/sửa dự án, sửa thẻ Kanban (mốc + phụ thuộc), sync-all, pull-changelog, profile, activity và releases', async () => {
    // 1. Tạo + sửa dự án (If-Match + validate)
    assert.equal((await A('POST', '/projects', { body: { name: '   ' } })).status, 422);
    const cr = await A('POST', '/projects', { body: { name: 'Dự án mới 3', groupType: 'tool', description: 'Mô tả ban đầu' } });
    assert.equal(cr.status, 201);
    const pid = cr.json.id;
    assert.equal((await A('PATCH', `/projects/${pid}`, { headers: { 'if-match': '99' }, body: { name: 'Lệch' } })).status, 409);
    const up = await A('PATCH', `/projects/${pid}`, { headers: { 'if-match': '1' }, body: { name: 'Dự án đã sửa', groupType: 'game', description: 'Mới' } });
    assert.equal(up.status, 200); assert.equal(up.json.revision, 2);
    // Owner khác không sửa được dự án của owner-other (403 hoặc 404 không lộ tồn tại)
    assert.ok([403, 404].includes((await A('PATCH', '/projects/p-khac', { headers: { 'if-match': '1' }, body: { name: 'Hack' } })).status));

    // 2. Sửa thẻ Kanban: milestoneId + replaceDependencies + chặn vòng
    const ms = (await A('POST', `/projects/${pid}/milestones`, { body: { title: 'Đợt 1', due: '2026-12-31' } })).json.id;
    const i1 = (await A('POST', `/projects/${pid}/items`, { body: { title: 'Việc 1', weight: 2 } })).json.id;
    const i2 = (await A('POST', `/projects/${pid}/items`, { body: { title: 'Việc 2', weight: 3, dependencies: [i1] } })).json.id;
    // Chặn tạo vòng i1 -> i2 khi đã có i2 -> i1
    assert.equal((await A('PATCH', `/items/${i1}`, { headers: { 'if-match': '1' }, body: { replaceDependencies: [i2] } })).status, 409);
    // Chặn gán milestone của dự án khác
    const otherMs = (await A('POST', '/projects/p-happy/milestones', { body: { title: 'Mốc dự án khác' } })).json.id;
    assert.equal((await A('PATCH', `/items/${i1}`, { headers: { 'if-match': '1' }, body: { milestoneId: otherMs } })).status, 422);
    // Sửa hợp lệ + bỏ phụ thuộc
    const ed = await A('PATCH', `/items/${i2}`, { headers: { 'if-match': '1' }, body: { title: 'Việc 2 mới', weight: 5, milestoneId: ms, labels: ['ui', 'bug'], replaceDependencies: [] } });
    assert.equal(ed.status, 200);
    const msList = (await A('GET', `/projects/${pid}/milestones`)).json;
    assert.equal(msList[0].items.length, 1); assert.equal(msList[0].items[0].title, 'Việc 2 mới');

    // 3. Sync-all + pull-changelog
    const sa = await A('POST', '/repos/sync-all', {});
    assert.equal(sa.status, 202); assert.ok(sa.json.total >= 1);
    const dId = (await A('GET', '/drafts')).json[0].id;
    const pc = await A('POST', `/drafts/${dId}/pull-changelog`, {});
    assert.equal(pc.status, 200); assert.ok(Array.isArray(pc.json.entries));

    // 4. Profile read/write + validation + chặn bí mật
    const pf0 = await A('GET', '/profile');
    assert.equal(pf0.status, 200);
    assert.equal((await A('PATCH', '/profile', { body: { contacts: [{ label: 'X', url: 'javascript:alert(1)' }] } })).status, 422);
    assert.equal((await A('PATCH', '/profile', { body: { tagline: 'Chứa INTERNAL-ONLY' } })).status, 422);
    const pf1 = await A('PATCH', '/profile', { body: { tagline: 'Xin chào DevOrbit', about: 'Đoạn 1\n\nĐoạn 2', contacts: [{ label: 'GitHub', url: 'https://github.com/test' }], uses: [{ group: 'Stack', items: [{ name: 'Node 24', note: '0 dep' }] }] } });
    assert.equal(pf1.status, 200); assert.equal(pf1.json.profile.tagline, 'Xin chào DevOrbit');
    assert.equal((await A('GET', '/profile')).json.profile.uses[0].group, 'Stack');

    // 5. Activity log lọc + tìm không dấu
    const act1 = await A('GET', '/activity?action=project.');
    assert.equal(act1.status, 200); assert.ok(act1.json.items.some(e => e.action === 'project.create'));
    const act2 = await A('GET', '/activity?q=du%20an');
    assert.equal(act2.status, 200); assert.ok(act2.json.total >= 1);

    // 6. Releases status + check-links (KHÔNG push)
    const rel = await A('GET', '/releases');
    assert.equal(rel.status, 200);
    assert.equal(rel.json.pushCommand, 'npm run pages -- --push');
    assert.ok(typeof rel.json.drafts.total === 'number');
    const cl = await A('POST', '/releases/check-links', {});
    assert.equal(cl.status, 200); assert.ok(Array.isArray(cl.json.results));
  });
});

describe('Trang admin', () => {
  test('CSP cho ảnh thumbnail từ host media được phép, vẫn không unsafe-inline', async () => {
    const r = await s.api('GET', '/admin');
    const csp = r.headers.get('content-security-policy');
    assert.match(csp, /img-src[^;]*https:\/\/img\.example\.org/);
    assert.doesNotMatch(csp, /style-src[^;]*unsafe-inline/);
    assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  });
  test('mã admin: không prompt()/confirm(), không style inline, khóa theme riêng, eBody là textarea', () => {
    // Admin đã tách thành ES module: quét app.js + mọi tệp apps/admin/js/*.js.
    const js = ['apps/admin/app.js', ...readdirSync('apps/admin/js').filter(f => f.endsWith('.js')).map(f => 'apps/admin/js/' + f)].map(f => readFileSync(f, 'utf8')).join('\n'), html = readFileSync('apps/admin/index.html', 'utf8');
    assert.doesNotMatch(js, /\b(?:window\.)?(?:prompt|confirm|alert)\(/);
    assert.doesNotMatch(js + html, /style="/);
    assert.doesNotMatch(js, /\{ ifMatch: 1 \}/, 'report dùng revision thật');
    assert.doesNotMatch(js, /'done' : 'done'/);
    assert.match(js, /devorbit-admin-theme/);
    assert.doesNotMatch(js, /localStorage\.(?:get|set)Item\('devorbit-theme'/);
    assert.match(js, /fld\('eBody', [^)]*type: 'textarea'/);
    assert.doesNotMatch(js + html, /[◉◐🚫✅]/u);
  });
  test('theme admin đặt trước lần vẽ đầu: script chặn nhỏ trong <head>, cùng khóa riêng, CSP self', async () => {
    const html = (await s.api('GET', '/admin')).text;
    const head = html.slice(0, html.indexOf('</head>'));
    assert.match(head, /<script src="\/admin-theme\.js"><\/script>\s*<link rel="stylesheet" href="\/app\.css">/, 'chặn, trước CSS, không defer');
    const r = await s.api('GET', '/admin-theme.js');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /javascript/);
    assert.match(r.text, /devorbit-admin-theme/);
    assert.doesNotMatch(r.text, /'devorbit-theme'/);
    assert.ok(Buffer.byteLength(r.text) < 1024, 'script chặn vẽ phải rất nhỏ');
  });
  test('Admin là ES module: app.js type=module, mọi import được phục vụ (JS, ETag, no-cache), đường dẫn lạ 404', async () => {
    const html = (await s.api('GET', '/admin')).text;
    assert.match(html, /<script type="module" src="\/app\.js"><\/script>/);
    // Đi hết đồ thị import từ /app.js (giải URL tương đối giống trình duyệt).
    const seen = new Set(), queue = ['/app.js'];
    while (queue.length) {
      const p = queue.shift();
      if (seen.has(p)) continue;
      seen.add(p);
      const r = await s.api('GET', p);
      assert.equal(r.status, 200, p);
      assert.match(r.headers.get('content-type'), /^text\/javascript/, p);
      assert.equal(r.headers.get('cache-control'), 'no-cache', p);
      assert.ok(r.headers.get('etag'), p);
      for (const m of r.text.matchAll(/^import [^;]+ from '([^']+)';/gm)) queue.push(new URL(m[1], 'http://x' + p).pathname);
    }
    const files = readdirSync('apps/admin/js').filter(f => f.endsWith('.js'));
    assert.equal(seen.size, files.length + 1, 'mọi tệp trong apps/admin/js đều được dùng: ' + [...seen].join(', '));
    for (const p of ['/admin-js/none.js', '/admin-js/../api/server.js', '/admin-js/%2e%2e/api/server.js']) assert.notEqual((await s.api('GET', p)).status, 200, p);
  });
});
