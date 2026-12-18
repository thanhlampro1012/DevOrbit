// DevOrbit · Admin · tab Cài đặt
import { $, api, THEME_KEY, icon, esc, when, req, flash, themePref, applyTheme, confirmAsk, render, logout, doLogout } from './core.js';
import { alertsHtml } from './overview.js';

// ==================== CÀI ĐẶT ====================
export const BACKUP_STATE = { ok: ['ok', 'Mới (≤ 7 ngày)'], old: ['warn', 'Cũ hơn 7 ngày'], none: ['bad', 'Chưa có bản sao lưu'], error: ['bad', 'Không đọc được'] };
export async function renderSettings(el) {
  const [s, sessions, h] = await Promise.all([req('GET', '/settings'), req('GET', '/auth/sessions').catch(() => null), req('GET', '/health').catch(() => null)]);
  api.settings = s;
  const bk = s.backup || { state: 'none' }, [bc, bl] = BACKUP_STATE[bk.state] || BACKUP_STATE.error;
  el.innerHTML = `
    <div class="page-head"><h1>Cài đặt</h1></div>
    ${alertsHtml(h, 'set')}
    <div class="cols"><div>
    <section class="card"><h2>Giao diện</h2><fieldset><legend>Chế độ màu (chỉ trang quản trị)</legend><div class="row">
      ${[['', 'Theo hệ thống'], ['light', 'Sáng (Bình minh)'], ['dark', 'Tối (Dark Dimmed)']].map(([v, l]) =>
        `<label class="check"><input type="radio" name="themePref" value="${v}"${themePref() === v ? ' checked' : ''}> ${l}</label>`).join('')}</div></fieldset>
      <p class="note">Lưu ở khóa riêng "${THEME_KEY}", không ảnh hưởng trang công khai.</p></section>
    <section class="card"><h2>Kết nối</h2><dl class="settings-list">
      <dt>GitHub</dt><dd><span class="badge ${s.github.name === 'mock' ? 'warn' : s.github.verified ? 'ok' : 'info'}">${esc(s.github.name)}</span> ${esc(s.github.note)}${s.github.lastVerifiedAt ? ' · ' + when(s.github.lastVerifiedAt) : ''}</dd>
      <dt>Google</dt><dd><span class="badge ${s.google?.configured ? 'ok' : 'warn'}">${s.google?.configured ? 'Đã cấu hình' : 'Chưa cấu hình'}</span> ${esc(s.google?.note || '')}</dd>
      <dt>Chế độ</dt><dd>${esc(s.mode)}${s.demo ? ' · <span class="badge warn">dữ liệu giả lập</span>' : ''}</dd>
      <dt>Đo lường</dt><dd>${s.analyticsEnabled ? 'Đang bật' : 'Đang tắt'}</dd>
      <dt>Trang công khai</dt><dd>${s.publicBaseUrl ? `<a href="${esc(s.publicBaseUrl)}" target="_blank" rel="noopener">${esc(s.publicBaseUrl)} ${icon('external')}<span class="sr-only"> (tab mới)</span></a>` : 'Chưa đặt PUBLIC_BASE_URL'}</dd></dl></section>
    <section class="card"><h2>Sao lưu gần nhất</h2><dl class="settings-list">
      <dt>Trạng thái</dt><dd><span class="badge ${bc}">${bl}</span></dd>
      ${bk.file ? `<dt>Tệp</dt><dd class="mono">${esc(bk.file)}</dd><dt>Thời điểm</dt><dd>${when(bk.createdAt)}</dd><dt>Kích thước</dt><dd>${bk.bytes != null ? (bk.bytes / 1024).toFixed(1) + ' KB' : '—'}</dd>
        <dt>SHA-256</dt><dd class="sha">${esc(String(bk.sha256 || '').slice(0, 16))}…</dd><dt>Toàn vẹn</dt><dd>${esc(bk.integrity || '—')}</dd>` : ''}
      <dt>Thư mục</dt><dd class="mono">${esc(bk.dir || 'backups')} · ${bk.count || 0} bản</dd></dl>
      <p class="note">Tạo bản mới bằng lệnh <code>npm run backup</code>, chép ra ngoài máy bằng <code>npm run ops -- backup-copy --dest "&lt;thư mục&gt;"</code>; khôi phục theo docs/05-runbook.md §10.</p></section>
    ${h ? `<section class="card"><h2>Sức khỏe hệ thống</h2><dl class="settings-list">
      <dt>Cơ sở dữ liệu</dt><dd><span class="badge ${h.db.state === 'ok' ? 'ok' : h.db.state === 'warn' ? 'warn' : 'bad'}">${esc(h.db.integrity || h.db.state)}</span> schema v${esc(h.db.schema)}/${esc(h.db.schemaExpected)}${h.db.bytes != null ? ' · ' + (h.db.bytes / 1048576).toFixed(2) + ' MB' : ''}</dd>
      <dt>Đồng bộ</dt><dd>${h.sync ? `${h.sync.repos} repo · lần cuối ${h.sync.lastRun ? esc(h.sync.lastRun.state) + ' ' + when(h.sync.lastRun.at) : 'chưa chạy'} · thành công gần nhất ${when(h.sync.lastSuccess)}` : '—'}</dd>
      <dt>Link công khai hỏng</dt><dd>${h.links.length ? `<span class="badge bad">${h.links.length}</span> ${h.links.slice(0, 5).map(l => esc(l.slug + ' · ' + l.kind)).join(', ')}` : '<span class="badge ok">0</span>'}</dd>
      <dt>Staging</dt><dd>${h.staging.state === 'ok' ? `<span class="mono">${esc(h.staging.id)}</span> · smoke <span class="badge ${h.staging.smoke.state === 'passed' ? 'ok' : h.staging.smoke.state === 'failed' ? 'bad' : 'warn'}">${esc({ passed: 'đạt', failed: 'trượt', 'not-run': 'chưa chạy' }[h.staging.smoke.state] || h.staging.smoke.state)}</span>${h.staging.smoke.at ? ' ' + when(h.staging.smoke.at) : ''}` : esc(h.staging.note || h.staging.state)}</dd>
      <dt>Kiểm lúc</dt><dd>${when(h.at)}</dd></dl>
      <p class="note">Từ terminal: <code>npm run ops -- status</code>. Uptime monitor dùng <code>/healthz</code> (chỉ ok/không ok).</p></section>` : ''}</div>
    <section class="card"><h2>Phiên đăng nhập</h2><dl class="settings-list">
      <dt>Chủ sở hữu</dt><dd>${esc(s.session?.name || '—')}</dd><dt>Phiên này</dt><dd class="mono">${esc(s.session?.id || '—')}…</dd><dt>Hết hạn</dt><dd>${when(s.session?.expiresAt)}</dd></dl>
      ${sessions ? `<h3>Mọi phiên còn hạn (${sessions.length})</h3><ul class="plain">${sessions.map(x => `<li><span class="grow"><span class="mono">${esc(String(x.id).slice(0, 8))}…</span> ${esc(x.name || '')}
        <span class="note">tạo ${when(x.created_at)} · hết hạn ${when(x.expires_at)}</span></span>
        ${x.current ? '<span class="badge ok">Phiên này</span>' : `<button type="button" class="sm danger" data-revoke-session="${esc(x.id)}">Thu hồi</button>`}</li>`).join('')}</ul>` : '<p class="note">Không đọc được danh sách phiên.</p>'}
      <div class="row"><button type="button" id="setLogout">Đăng xuất</button><button type="button" id="setLogoutAll" class="danger">Đăng xuất mọi thiết bị</button></div></section></div>`;
  el.onchange = e => { if (e.target.name === 'themePref') { if (e.target.value) localStorage.setItem(THEME_KEY, e.target.value); else localStorage.removeItem(THEME_KEY); applyTheme(); } };
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.revokeSession) {
        if (!await confirmAsk('Thu hồi phiên?', 'Thiết bị dùng phiên này phải đăng nhập lại.', 'Thu hồi')) return;
        await req('DELETE', '/auth/sessions/' + encodeURIComponent(b.dataset.revokeSession)); flash('Đã thu hồi phiên'); render();
      } else if (b.id === 'setLogout') doLogout();
      else if (b.id === 'setLogoutAll') {
        if (!await confirmAsk('Đăng xuất mọi thiết bị?', 'Thu hồi MỌI phiên, kể cả phiên đang dùng. Dùng khi mất máy hoặc lộ token.', 'Đăng xuất tất cả')) return;
        await req('POST', '/auth/logout-all'); logout(); $('#loginErr').textContent = 'Đã thu hồi mọi phiên.';
      }
    } catch (e2) { flash(e2.message, false); }
  };
}
