export function progress(tasks) {
  let total = 0, accepted = 0;
  for (const task of tasks) {
    if (task.state === 'cancelled') continue;
    if (!Number.isInteger(task.weight) || task.weight < 1 || task.weight > 13) throw Error('Trọng số từ 1 đến 13');
    total += task.weight;
    if (task.state === 'accepted' && task.evidence?.trim()) accepted += task.weight;
  }
  return {total, accepted, percent: total ? Math.floor(100 * accepted / total) : null};
}
export function cleanUrl(value, hosts) {
  if (!value) return '';
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.port || u.username || u.password || !hosts.includes(u.hostname) || u.search || u.hash)
    throw Error('Liên kết chưa được phép');
  return u.href;
}
function field(s, max) {
  if(typeof s !== 'string' || !s.trim() || s.length>max) throw Error('Thiếu nội dung hoặc vượt giới hạn');
  return s.trim();
}
export function projectPublic(rows, hosts=[]) {
  const seen = new Set();
  return rows.filter(p=>p.approved===true && p.state==='published' && p.sample===false).map(p=>{
    if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug) || typeof p.slug!=='string' || p.slug.length>72 || seen.has(p.slug))
      throw Error('Slug trùng hoặc không hợp lệ');
    seen.add(p.slug);
    const videoId=p.videoId||'';
    if(typeof videoId !=='string' || (videoId && !/^[A-Za-z0-9_-]{11}$/.test(videoId))) throw Error('Sai ID video');
    const download=cleanUrl(p.download,hosts);
    return {
      slug:p.slug,name:field(p.name,80),category:field(p.category,30),
      summary:field(p.summary,200),body:field(p.body,3000),
      features:p.features.slice(0,6).map(f=>field(f,160)),
      demo:cleanUrl(p.demo,hosts),videoId,download,
      downloadLabel: download?field(p.downloadLabel,80):''
    };
  });
}
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
