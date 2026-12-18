// DevOrbit · apps/admin · Developer Workbench (Pha 5) — vanilla, 0 dependency
// Mọi thao tác qua /api/admin bằng cookie phiên HttpOnly (JS không đọc được token). Chỉ dữ liệu của chủ sở hữu hiện tại.
// API ở origin khác (hiếm): khai báo <meta name="devorbit-api" content="https://api…"> — gửi kèm cookie (credentials).
// CSP: không dùng thuộc tính style nội tuyến — độ rộng thanh biểu đồ đặt qua CSSOM (el.style.width), mọi trình bày ở app.css.
// Không dùng hộp hỏi gốc của trình duyệt: mọi câu hỏi dùng <dialog> (nhãn, kiểm tra, giữ focus; Esc = hủy hẳn, không gửi gì).
// ES module (sau Pha 7): app.js chỉ còn đăng nhập + khởi động; tiện ích ở js/core.js, mỗi tab một tệp js/<tab>.js (URL /admin-js/<tab>.js).
import { RENDER, $, api, icon, req, view, readHash, switchTab, doLogout } from './admin-js/core.js';
import { renderActivity } from './admin-js/activity.js';
import { renderAgents } from './admin-js/agents.js';
import { renderDocs } from './admin-js/docs.js';
import { renderInsights } from './admin-js/insights.js';
import { renderKanban } from './admin-js/kanban.js';
import { renderOverview } from './admin-js/overview.js';
import { renderProfile } from './admin-js/profile.js';
import { renderQuality } from './admin-js/quality.js';
import { renderReleases } from './admin-js/releases.js';
import { renderRepos } from './admin-js/repos.js';
import { renderRoadmap } from './admin-js/roadmap.js';
import { renderSettings } from './admin-js/settings.js';
import { renderStudio } from './admin-js/studio.js';
import { setupCmd } from './admin-js/cmd.js';

$('#logoutBtn').addEventListener('click', doLogout);
$('#loginForm').addEventListener('submit', e => { e.preventDefault(); loginWith($('#token').value.trim()); });
async function loginWith(token) {
  try {
    await req('POST', '/auth/login', { token }); // máy chủ đặt cookie HttpOnly; không lưu token phía JS
    api.authed = true;
    $('#loginErr').textContent = '';
    await enter();
  } catch (err) { $('#loginErr').textContent = err.message; }
}
// Google (M8): chỉ hiện nút khi máy chủ có GOOGLE_CLIENT_ID; tải thư viện GIS lúc cần, ID token gửi về máy chủ xác minh.
async function setupGoogle() {
  let cfg;
  try { cfg = await (await fetch(api.base + '/api/admin/auth/config')).json(); } catch { return; }
  $('#loginForm').hidden = !cfg.mockLogin;
  if (!cfg.googleClientId) return;
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onerror = () => { $('#loginErr').textContent = 'Không tải được nút Google (mạng hoặc trình chặn).'; };
  s.onload = () => {
    google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: r => loginWith(r.credential), use_fedcm_for_button: true });
    google.accounts.id.renderButton($('#gsiBtn'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'vi' });
    $('#gsiBox').hidden = false;
  };
  document.head.appendChild(s);
}
async function enter() {
  $('#loginView').hidden = true; $('#mainView').hidden = false;
  $('#logoutBtn').hidden = false;
  const s = api.settings = await req('GET', '/settings');
  if (s.demo) {
    // Có token/GitHub App thì repo là thật — không ghi "Chưa kết nối GitHub" sai sự thật.
    if (s.github && s.github.name !== 'mock') $('#demoLabel').textContent = 'Bản cục bộ · GitHub thật (chỉ đọc) · ' + s.github.name;
    $('#demoLabel').title = $('#demoLabel').textContent; $('#demoLabel').hidden = false;
  }
  if (s.publicBaseUrl) { const a = $('#publicLink'); a.href = s.publicBaseUrl; a.innerHTML = icon('external'); a.hidden = false; }
  const cb = $('#cmdBtn');
  if (cb) { cb.innerHTML = `${icon('search')}<span class="cmd-txt">Đi nhanh…</span><kbd class="cmd-kbd" aria-hidden="true">Ctrl K</kbd>`; cb.hidden = false; }
  readHash();
  await switchTab(view.tab, { push: false });
}

Object.assign(RENDER, {
  overview: renderOverview, kanban: renderKanban, roadmap: renderRoadmap, agents: renderAgents, repos: renderRepos,
  quality: renderQuality, docs: renderDocs, studio: renderStudio, releases: renderReleases, profile: renderProfile,
  insights: renderInsights, activity: renderActivity, settings: renderSettings
});
setupCmd();

// ---------- khởi động ----------
setupGoogle();
// Còn cookie phiên hợp lệ => vào thẳng. Dò bằng fetch riêng: 401 lúc mở trang KHÔNG được gọi logout()
// (logout xóa bản sao lưu nháp cục bộ — chỉ làm khi phiên hết giữa chừng hoặc bấm Đăng xuất).
(async () => {
  let ok = false;
  try { ok = (await fetch(api.base + '/api/admin/settings', { credentials: api.base ? 'include' : 'same-origin' })).ok; } catch { ok = false; }
  if (ok) { api.authed = true; try { await enter(); return; } catch { api.authed = false; } }
  $('#loginView').hidden = false;
})();
