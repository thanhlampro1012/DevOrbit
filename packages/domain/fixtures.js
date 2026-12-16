// DevOrbit · packages/domain · fixture địa phương (chưa phải GitHub thật)
// Chỉ dùng cho APP_MODE=local. Không dùng làm bằng chứng tích hợp thật.

export const mockRepos = [
  { provider_repo_id: 'gh:owner/meal-happy', name: 'meal-happy', url: 'https://github.com/owner/meal-happy', is_private: 0, default_branch: 'main' },
  { provider_repo_id: 'gh:owner/desktop-pet', name: 'desktop-pet', url: 'https://github.com/owner/desktop-pet', is_private: 0, default_branch: 'main' },
  { provider_repo_id: 'gh:owner/eclipse', name: 'eclipse', url: 'https://github.com/owner/eclipse', is_private: 1, default_branch: 'trunk' }
];

export const mockWorkItems = [
  { project: 'Happy Meal', title: 'Lọc quán theo khu vực', state: 'review', weight: 5, evidence: 'Video 30s đã quay', reviewer: 'owner' },
  { project: 'Happy Meal', title: 'Vòng quay chọn món', state: 'doing', weight: 8 },
  { project: 'Happy Meal', title: 'Rà soát bộ lọc món', state: 'todo', weight: 3 },
  { project: 'Desktop Pet', title: 'Giới hạn mức dùng RAM', state: 'blocked', weight: 5, blockedReason: 'Chưa có kết quả đo', handler: 'owner' },
  { project: 'Desktop Pet', title: 'Chọn nhân vật', state: 'accepted', weight: 2, evidence: 'Screenshot + bản demo', reviewer: 'owner' },
  { project: 'Eclipse', title: 'Thử nghiệm camera', state: 'todo', weight: 8 },
  { project: 'Eclipse', title: 'Boss hai giai đoạn', state: 'cancelled', weight: 13, cancelReason: 'Rời phạm vi MVP' }
];

export const mockAgents = [
  { name: 'Claude Code', role: 'developer', branch: 'main', lastReportAt: '2026-12-15T02:00:00Z', source: 'report' },
  { name: 'agent-tester', role: 'tester', branch: 'ci/probe', lastReportAt: '2026-12-10T00:00:00Z', source: 'report' }
];

export const mockReports = [
  {
    schemaVersion: 1, reportId: 'mock-report-001', agent: 'Claude Code', role: 'developer',
    branch: 'main', commit: null, reportedAt: '2026-12-15T02:00:00Z', status: 'blocked',
    summary: 'Ví dụ report. Chưa có commit ứng viên.',
    checks: [{ command: 'npm test', result: 'NOT RUN', evidence: null }],
    blockers: ['Chưa có commit ứng viên'], next: ['Chạy kiểm thử và gắn bằng chứng'], requiresOwnerReview: true
  }
];

export const mockMetrics = [
  { date: '2026-12-14', slug: 'happy-meal', kind: 'page_view', campaign: '', count: 12 },
  { date: '2026-12-14', slug: 'happy-meal', kind: 'demo_click', campaign: '', count: 3 },
  { date: '2026-12-15', slug: 'happy-meal', kind: 'page_view', campaign: 'utm-x', count: 7 },
  { date: '2026-12-15', slug: 'happy-meal', kind: 'download_click', campaign: 'utm-x', count: 0 }
];
