// DevOrbit · packages/domain · quảng bá (M5.1): link chiến dịch UTM và mẫu caption.
// Chỉ dùng nội dung ĐÃ DUYỆT. Không gửi bài, không gọi dịch vụ ngoài, không bịa số liệu/nhận xét.
import { primaryCta } from './rules.js';

export const UTM_MAX = 40;
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// Giá trị UTM: chữ thường a-z, số, "-", "_", "."; khoảng trắng -> "-"; 1–40 ký tự. Bỏ dấu tiếng Việt.
export function utmValue(raw, name = 'utm') {
  const v = String(raw ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
    .trim().toLowerCase().replace(/\s+/g, '-');
  if (!v || v.length > UTM_MAX || !/^[a-z0-9._-]+$/.test(v) || RESERVED_KEYS.has(v)) throw Error(`${name} chỉ gồm a-z, 0-9, "-", "_", "." (1–${UTM_MAX} ký tự)`);
  return v;
}
export function campaignParams({ source, medium, campaign }) {
  return { source: utmValue(source, 'utm_source'), medium: utmValue(medium, 'utm_medium'), campaign: utmValue(campaign, 'utm_campaign') };
}
export function campaignUrl(url, params) {
  const p = campaignParams(params);
  const u = new URL(url);
  u.search = new URLSearchParams({ utm_source: p.source, utm_medium: p.medium, utm_campaign: p.campaign }).toString();
  return u.href;
}

const SHORT_MAX = 280;
function cut(s, max) { return s.length <= max ? s : s.slice(0, Math.max(0, max - 1)).replace(/\s+\S*$/, '') + '…'; }

// Mẫu caption từ nội dung công khai đã duyệt. Người dùng tự chỉnh trước khi đăng.
export function captions(pub, url, { author = '', downloads = [] } = {}) {
  const cta = primaryCta(pub, downloads);
  const action = cta ? `${cta.label}: ${url}` : url;
  const short = (() => {
    const head = `${pub.name} — `;
    const room = SHORT_MAX - head.length - 1 - action.length;
    return room > 20 ? `${head}${cut(pub.summary, room)} ${action}` : cut(`${pub.name} ${action}`, SHORT_MAX);
  })();
  const feats = pub.features.slice(0, 3).map(f => '• ' + f).join('\n');
  const long = [`${pub.name}${author ? ' · ' + author : ''}`, pub.summary, feats, pub.limits?.length ? 'Giới hạn hiện tại: ' + pub.limits[0] : '', action]
    .filter(Boolean).join('\n\n');
  return [
    { kind: 'short', label: 'Ngắn (≤ 280 ký tự)', text: short, length: [...short].length },
    { kind: 'long', label: 'Đầy đủ', text: long, length: [...long].length }
  ];
}
