// DevOrbit · apps/api · điểm vào (một lệnh local: npm start)
// - local/test: bind loopback, demo, dữ liệu giả lập + SQLite cục bộ
// - prod: loadConfig từ chối khi thiếu cấu hình (Q01) — không khởi động.
import { start } from './server.js';
import { loadConfig } from '../../packages/domain/config.js';
import { createGitHubAdapter } from '../../packages/domain/adapters.js';

async function main() {
  let config;
  try {
    config = loadConfig(process.env);
  } catch (e) {
    // Q01: prod thiếu cấu hình => từ chối khởi động, ghi rõ lý do.
    console.error('Không khởi động được: ' + e.message);
    process.exit(1);
  }
  if (config.demo) {
    console.log('[DevOrbit] ' + config.demoLabel + ' — kết quả không phải bằng chứng tích hợp thật.');
  }
  // Adapter thật chỉ dùng khi đủ credential; ngược lại start() dùng mock (ghi trong settings).
  const adapter = createGitHubAdapter();
  console.log('[DevOrbit] GitHub: ' + (adapter ? adapter.name + ' (API thật, chỉ đọc)' : 'mock (chưa có GITHUB_TOKEN/GitHub App)'));
  const { close } = await start({ env: process.env, adapter });

  const stop = async (sig) => {
    console.log('\n[DevOrbit] nhận ' + sig + ' — đang dừng…');
    await close();
    process.exit(0);
  };
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));
}

await main();
