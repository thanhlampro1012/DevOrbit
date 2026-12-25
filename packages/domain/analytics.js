// DevOrbit · packages/domain · đo lường tùy chọn (M5.2, Q15)
// Chỉ đếm tổng hợp theo ngày × slug × loại × mã chiến dịch. Không IP, không định danh, không referrer.
// Nhấp tải KHÔNG chứng minh tải xong hay cài thành công.

export const EVENT_KINDS = ['page_view', 'video_start', 'demo_click', 'download_click', 'source_click', 'share'];
// Lượt nhấp tính CTR: hành động chính của khách (dùng thử, tải).
export const CLICK_KINDS = ['demo_click', 'download_click'];

// Bot/crawler/công cụ xem trước liên kết đã nhận diện — không tính.
// "[a-z]bot/" bắt Googlebot/, bingbot/, GPTBot/…; "(?<![a-z])bot\b" bắt chữ "bot" đứng riêng; không bắt nhầm "Cubot X30".
const BOT_RE = /(?<![a-z])bot\b|[a-z]bot\/|crawl|spider|slurp|bingpreview|facebookexternalhit|facebot|embedly|whatsapp|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|skypeuripreview|headlesschrome|phantomjs|lighthouse|pagespeed|curl\/|wget\/|python-requests|node-fetch|go-http-client|^$/i;
export function isBot(userAgent) { return BOT_RE.test(String(userAgent ?? '').trim()); }

// Ngày theo múi giờ chủ sở hữu (YYYY-MM-DD), không theo UTC.
export function localDate(date, timeZone = 'Asia/Ho_Chi_Minh') {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function ctr(clicks, views) {
  return views > 0 ? Math.round((1000 * clicks) / views) / 10 + '%' : 'Chưa có dữ liệu';
}

// Gom các dòng daily_metric {date, slug, kind, campaign, n} thành tổng theo slug, ngày, chiến dịch.
export function summarize(rows) {
  const blank = () => Object.fromEntries(EVENT_KINDS.map(k => [k, 0]));
  const add = (map, key, r) => {
    const k = String(key ?? '');
    let o = map.get(k);
    if (!o) { o = blank(); map.set(k, o); }
    if (EVENT_KINDS.includes(r.kind)) o[r.kind] = (o[r.kind] || 0) + r.n;
  };
  const bySlug = new Map(), byDay = new Map(), byCampaign = new Map();
  for (const r of rows) {
    add(bySlug, r.slug, r);
    add(byDay, r.date, r);
    add(byCampaign, r.campaign || '(không có)', r);
  }
  const withCtr = map => Object.fromEntries([...map.entries()].map(([k, v]) => {
    const clicks = CLICK_KINDS.reduce((s, c) => s + v[c], 0);
    return [k, { ...v, clicks, ctr: ctr(clicks, v.page_view) }];
  }));
  const totals = rows.reduce((t, r) => {
    if (EVENT_KINDS.includes(r.kind)) t[r.kind] = (t[r.kind] || 0) + r.n;
    return t;
  }, blank());
  const totalClicks = CLICK_KINDS.reduce((s, c) => s + totals[c], 0);
  return {
    totals: { ...totals, clicks: totalClicks, ctr: ctr(totalClicks, totals.page_view) },
    bySlug: withCtr(bySlug),
    byDay: Object.entries(withCtr(byDay)).sort(([a], [b]) => a.localeCompare(b)).map(([date, v]) => ({ date, ...v })),
    byCampaign: withCtr(byCampaign)
  };
}

// Giới hạn tốc độ trong bộ nhớ theo (slug, loại) — không cần IP. Vượt ngưỡng thì bỏ qua, không lỗi.
export function createRateLimiter({ max = 300, windowMs = 60_000, now = () => Date.now(), maxKeys = 10_000 } = {}) {
  const buckets = new Map();
  let lastSweep = 0;
  return function allow(key) {
    const t = now();
    let b = buckets.get(key);
    if (!b || t - b.start >= windowMs) {
      b = { start: t, n: 0 };
      buckets.delete(key);
      buckets.set(key, b);
    }
    if (buckets.size > 5000 && t - lastSweep >= windowMs) {
      lastSweep = t;
      for (const [k, v] of buckets) if (t - v.start >= windowMs) buckets.delete(k);
    }
    while (buckets.size > maxKeys) buckets.delete(buckets.keys().next().value);
    return ++b.n <= max;
  };
}
