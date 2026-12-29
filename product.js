(function () {
'use strict';
const root = document.documentElement;
const siteHead = document.querySelector('header.site');
const still = root.classList.contains('lite');
function currentBox() {
var id = location.hash.slice(1);
var el = id && document.getElementById(id);
return el && el.classList.contains('lightbox') ? el : null;
}
var strip = document.querySelector('.lightbox .lb-strip');
function syncStrip(box) {
if (!strip || !box) return;
box.insertBefore(strip, box.querySelector('.lb-nav'));
strip.querySelectorAll('a').forEach(function (a) {
if (a.hash === location.hash) {
a.setAttribute('aria-current', 'true');
if (strip.scrollWidth > strip.clientWidth) {
strip.scrollLeft += a.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - a.offsetWidth) / 2;
}
}
else a.removeAttribute('aria-current');
});
}
const zoom = document.createElement('button');
zoom.type = 'button';
zoom.textContent = '1:1';
zoom.title = root.lang === 'en' ? 'View at actual size' : 'Xem ở kích thước thật';
zoom.setAttribute('aria-label', zoom.title);
function toggleZoom(box) {
const expanded = box.classList.toggle('zoomed');
zoom.setAttribute('aria-pressed', String(expanded));
if (!expanded) return;
const source = box.querySelector('figure source');
const width = box.querySelector('figure img').getAttribute('width');
if (source && width) source.sizes = width + 'px';
}
function focusBox() {
const box = currentBox();
if (!box || document.querySelector('dialog[open]')) return;
syncStrip(box);
zoom.setAttribute('aria-pressed', 'false');
box.querySelector('.lb-nav').append(zoom);
box.querySelector('.lb-close')?.focus({ preventScroll:true });
}
focusBox();
function go(box, sel) { var l = box.querySelector(sel); if (l) location.replace(l.getAttribute('href')); }
function close(box) {
box.classList.remove('zoomed');
var id = box.getAttribute('data-thumb');
location.replace('#' + id);
var thumb = document.getElementById(id);
if (thumb) thumb.focus();
}
document.addEventListener('keydown', function (e) {
var box = currentBox();
if (!box || e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return;
if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); return; }
if (e.ctrlKey || e.metaKey || e.altKey) return;
if (box.classList.contains('zoomed') && e.key.startsWith('Arrow')) {
e.preventDefault();
const x = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
const y = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
box.querySelector('figure').scrollBy(x * 80, y * 80);
return;
}
if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
e.preventDefault();
go(box, e.key === 'ArrowRight' ? '.lb-next' : '.lb-prev');
}
else if (e.key === 'Escape') { e.preventDefault(); close(box); }
else if (e.key === 'Tab') { // giữ focus trong hộp thoại đang mở (aria-modal)
var f = box.querySelectorAll('a[href],button'); if (!f.length) return;
var i = Array.prototype.indexOf.call(f, document.activeElement), n = f.length;
e.preventDefault();
f[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
}
});
window.addEventListener('hashchange', function () {
Array.prototype.forEach.call(document.querySelectorAll('.lightbox.zoomed'), function (b) { b.classList.remove('zoomed'); });
focusBox();
});
document.addEventListener('click', function (e) {
var c = e.target.closest && e.target.closest('.lb-close');
if (c) { e.preventDefault(); close(c.closest('.lightbox')); return; }
var n = e.target.closest && e.target.closest('.lb-prev, .lb-next, .lb-strip a');
if (n && n.closest('.lightbox')) { e.preventDefault(); location.replace(n.getAttribute('href')); return; }
if (e.target === zoom || e.target.closest?.('.lightbox figure img')) {
toggleZoom(e.target.closest('.lightbox'));
return;
}
var box = e.target.closest && e.target.closest('.lightbox');
if (box && !e.target.closest('img, figcaption, nav')) close(box);
});
let swipe;
document.addEventListener('touchstart', function (e) {
const box = currentBox();
swipe = null;
if (!box || e.touches.length !== 1 || box.classList.contains('zoomed') || e.target.closest('nav')) return;
const { clientX, clientY } = e.touches[0];
swipe = { box, clientX, clientY };
}, { passive: true });
document.addEventListener('touchcancel', function () { swipe = null; }, { passive:true });
document.addEventListener('touchend', function (e) {
const start = swipe;
swipe = null;
if (!start || start.box !== currentBox() || e.touches.length) return;
const end = e.changedTouches[0];
const dx = end.clientX - start.clientX;
if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(end.clientY - start.clientY)) {
go(start.box, dx < 0 ? '.lb-next' : '.lb-prev');
}
}, { passive: true });
var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
if (tocLinks.length) {
var tocUl = document.querySelector('.toc ul'), tocBusy = false, fadeBusy = false;
var syncTocFade = function () {
fadeBusy = false;
if (!tocUl) return;
var max = tocUl.scrollWidth - tocUl.clientWidth;
tocUl.classList.toggle('has-l', max > 4 && tocUl.scrollLeft > 4);
tocUl.classList.toggle('has-r', max > 4 && tocUl.scrollLeft < max - 4);
};
var scheduleTocFade = function () {
if (fadeBusy) return;
fadeBusy = true;
requestAnimationFrame(syncTocFade);
};
if (tocUl) {
tocUl.addEventListener('scroll', scheduleTocFade, { passive: true });
window.addEventListener('resize', scheduleTocFade, { passive: true });
syncTocFade();
}
var secs = tocLinks.map(function (a) { var t = document.getElementById(a.getAttribute('href').slice(1)); return t && (t.closest('section') || t); });
var mark = function () {
tocBusy = false;
var cur = -1, boundary = Math.max((siteHead?.offsetHeight || 70) + 100, Math.min(230, innerHeight * .3)), atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
secs.forEach(function (s, i) { if (!s) return; var r = s.getBoundingClientRect(); if (r.top <= boundary || (atEnd && r.top < root.clientHeight)) cur = i; });
tocLinks.forEach(function (a, i) {
if (i !== cur) { a.removeAttribute('aria-current'); return; }
if (a.getAttribute('aria-current')) return;
a.setAttribute('aria-current', 'location');
if (tocUl && !tocUl.contains(document.activeElement) && tocUl.scrollWidth > tocUl.clientWidth) tocUl.scrollTo({ left: a.offsetLeft - (tocUl.clientWidth - a.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
});
};
var scheduleMark = function () { if (!tocBusy) { tocBusy = true; requestAnimationFrame(mark); } };
window.addEventListener('scroll', scheduleMark, { passive: true });
window.addEventListener('resize', scheduleMark, { passive: true });
mark();
}
const touchMac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1;
const device = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '').toLowerCase();
const myOs = /android/i.test(navigator.userAgent) ? 'android' : /iphone|ipad|ipod/i.test(navigator.userAgent) || touchMac
? 'ios' : /mac/.test(device) ? 'macos' : /linux|x11/.test(device) ? 'linux' : /win/.test(device) ? 'windows' : '';
const download = document.querySelector('.p-hero .btn.primary[data-ev="download_click"]');
const dlRows = Array.from(document.querySelectorAll('#tai tbody tr[data-os]'));
const selectedDownload = dlRows.find(row => row.dataset.os === myOs);
if (download && dlRows.length && !selectedDownload) {
const en = root.lang === 'en';
const trial = document.querySelector('.p-hero .lab-trial') ||
document.querySelector('.p-hero [href="#sample"]') || document.querySelector('.p-hero .try-sandbox') || document.querySelector('.p-hero [href="#video"]');
const other = document.querySelector('.p-hero [href="#tai"]');
const hint = document.querySelector('.p-hero .product-hint');
if (hint) hint.hidden = true;
const info = document.querySelector('.build-info');
if (info) {
const share = document.createElement('a');
share.href = '#chia-se';
share.textContent = en ? 'Copy the link for your computer' : 'Chép liên kết để mở trên máy tính';
info.replaceChildren(share);
}
download.href = '#tai';
download.removeAttribute('data-ev');
download.textContent = en ? 'View downloads' : 'Xem bản tải';
if (other) other.remove();
if (trial) {
download.classList.replace('primary', 'ghost');
trial.classList.replace('ghost', 'primary');
trial.parentElement.prepend(trial);
}
const mobileDock = document.querySelector('.dock .btn');
if (mobileDock) mobileDock.replaceWith((trial || download).cloneNode(true));
}
var dock = document.querySelector('.dock'), heroActions = document.querySelector('.p-hero .actions');
if (dock && heroActions && 'IntersectionObserver' in window) {
new IntersectionObserver(function (es) {
var en = es[0]; dock.classList.toggle('on', !en.isIntersecting && en.boundingClientRect.top < 0);
if (!dock.classList.contains('ready')) requestAnimationFrame(function () { dock.classList.add('ready'); });
}).observe(heroActions);
const occupied = new Set();
const observer = new IntersectionObserver(entries => {
for (const entry of entries) {
if (entry.isIntersecting) occupied.add(entry.target);
else occupied.delete(entry.target);
}
dock.classList.toggle('obstructs', occupied.size > 0);
});
document.querySelectorAll('#tai,.product-tools,.share-row').forEach(el => observer.observe(el));
}
const lc = document.querySelector('.launch-console');
if (lc && dlRows.length) {
const row = selectedDownload || dlRows[0];
const d = row.dataset;
const name = d.oslabel || d.os;
if (selectedDownload) {
const info = document.querySelector('.build-info');
if (info) info.textContent = [name, d.arch, d.meta, myOs === 'windows' && lc.querySelector('.lc-sign-note')?.textContent].filter(Boolean).join(' · ');
document.querySelectorAll('.p-hero .btn.primary[data-ev="download_click"], .dock .btn[data-ev="download_click"]').forEach(action => {
action.href = d.url;
action.textContent = (root.lang === 'en' ? 'Download for ' : 'Tải cho ') + name;
});
lc.querySelector('.lc-kicker').textContent = lc.dataset.osTpl.replace('{os}', name);
}
const title = lc.querySelector('.lc-title');
title.textContent = [name, d.arch, d.ver].join(' · ');
const beta = row.querySelector('.badge');
if (beta) title.append(beta.cloneNode(true));
lc.querySelector('.lc-label').textContent = d.lbl;
lc.querySelector('.lc-details').textContent = d.meta;
const signed = lc.querySelector('.lc-sign-note');
if (signed) signed.hidden = d.os !== 'windows';
const verified = lc.querySelector('.lc-sha-ok');
if (verified) verified.hidden = d.sha !== '1';
lc.querySelector('.dl-cta').href = d.url;
const verGte = (a, b) => {
const clean = s => String(s || '').trim().replace(/^v(?=\d)/i, '').replace(/\+.*$/, '');
const na = clean(a), nb = clean(b);
if (!na || !nb) return false;
if (na.toLowerCase() === nb.toLowerCase()) return true;
const parse = s => { const m = /^(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?$/.exec(s); return m ? { c: m[1].split('.').map(Number), p: m[2] ? m[2].split('.') : [] } : null; };
const pa = parse(na), pb = parse(nb);
if (!pa || !pb) return false;
for (let i = 0; i < Math.max(pa.c.length, pb.c.length); i++) {
const da = pa.c[i] ?? 0, db = pb.c[i] ?? 0;
if (da !== db) return da > db;
}
if (!pa.p.length) return true;
if (!pb.p.length) return false;
for (let i = 0; i < Math.max(pa.p.length, pb.p.length); i++) {
if (i >= pa.p.length) return false;
if (i >= pb.p.length) return true;
const sa = pa.p[i], sb = pb.p[i], ia = /^\d+$/.test(sa), ib = /^\d+$/.test(sb);
if (ia && ib) { if (Number(sa) !== Number(sb)) return Number(sa) > Number(sb); }
else if (ia !== ib) return !ia;
else if (sa.toLowerCase() !== sb.toLowerCase()) return sa.toLowerCase() > sb.toLowerCase();
}
return true;
};
const curVer = String(d.ver || '').trim().replace(/^v(?=\d)/i, '');
document.querySelectorAll('.dl-ver-note').forEach(note => {
const shown = note.dataset.shownVer || '';
if (!shown || !curVer) return;
const caughtUp = verGte(curVer, shown);
note.hidden = caughtUp;
if (!caughtUp) {
note.dataset.dlVer = curVer;
const strong = note.querySelector('strong');
if (strong && note.dataset.headTpl) strong.textContent = note.dataset.headTpl.replace('{v}', curVer);
}
});
const checksum = row.querySelector('.sha-cell');
if (checksum) lc.append(checksum);
const psBtn = document.querySelector('.copy-ps-sha'), psCode = document.querySelector('.ps-cmd');
if (psBtn && psCode && d.os === 'windows' && d.url) {
const rawName = String(d.url).split('#')[0].split('?')[0].split('/').pop();
let fname = rawName || '';
try { fname = decodeURIComponent(fname); } catch {}
if (fname) {
const cmd = "Get-FileHash -LiteralPath '.\\" + fname.replace(/'/g, "''") + "' -Algorithm SHA256";
psCode.textContent = cmd;
psBtn.setAttribute('data-cmd', cmd);
}
}
const table = row.closest('.table-wrap');
row.hidden = true;
if (dlRows.length === 1) table.hidden = true;
else {
const details = document.createElement('details');
const summary = document.createElement('summary');
summary.textContent = table.dataset.options + ' (' + (dlRows.length - 1) + ')';
table.before(details);
details.append(summary, table);
const other = selectedDownload && document.querySelector('.p-hero a[href="#tai"]');
if (other) other.addEventListener('click', () => { details.open = true; });
}
}
function flash(el, text) {
var label = el.querySelector('[aria-live]') || el;
if (!el.hasAttribute('data-label')) el.setAttribute('data-label', label.textContent);
label.textContent = text;
clearTimeout(el._t);
el._t = setTimeout(function () { label.textContent = el.getAttribute('data-label'); }, 2000);
}
function selectText(node) {
if (node.select) { node.focus(); node.select(); return; }
var r = document.createRange(); r.selectNodeContents(node);
var s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function copy(el, text, target) {
var fallback = function () { selectText(target); flash(el, el.getAttribute('data-sel') || el.getAttribute('data-done')); };
if (!navigator.clipboard || !navigator.clipboard.writeText) { fallback(); return; }
navigator.clipboard.writeText(text).then(function () { flash(el, el.getAttribute('data-done')); }, fallback);
}
var share = document.querySelector('.share-btn');
if (share) {
share.hidden = false;
share.addEventListener('click', function () {
var url = share.getAttribute('data-url'), box = document.getElementById('share-url');
if (navigator.share) { navigator.share({ title: share.getAttribute('data-title'), url: url }).catch(function () {}); return; }
copy(share, url, box);
});
}
Array.prototype.forEach.call(document.querySelectorAll('.copy-sha'), function (b) {
b.hidden = false;
var code = b.parentNode && b.parentNode.querySelector('.sha');
if (code && !code.title) code.title = b.getAttribute('data-sha') || '';
b.addEventListener('click', function () { copy(b, b.getAttribute('data-sha'), code); });
});
Array.prototype.forEach.call(document.querySelectorAll('.copy-ps-sha'), function (b) {
b.hidden = false;
var code = b.parentNode && b.parentNode.querySelector('.ps-cmd');
b.addEventListener('click', function () { copy(b, b.getAttribute('data-cmd') || (code && code.textContent) || '', code); });
});
})();
