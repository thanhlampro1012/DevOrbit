(function () {
var d = document.documentElement, t = null;
try { t = localStorage.getItem('devorbit-theme'); } catch (e) { /* chế độ riêng tư: theo hệ thống */ }
if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
d.setAttribute('data-theme', t);
var nav = performance.getEntriesByType('navigation')[0];
if (!location.hash && nav && nav.type === 'navigate') {
d.classList.add('far');
['click', 'keydown'].forEach(function (n) { addEventListener(n, function () { d.classList.remove('far'); }, { capture: true, once: true }); });
}
var quiet = function (vt) { [vt.ready, vt.updateCallbackDone, vt.finished].forEach(function (p) { if (p) p.catch(function () {}); }); };
addEventListener('pageswap', function (e) { if (e.viewTransition) quiet(e.viewTransition); });
addEventListener('pagereveal', function (e) {
var vt = e.viewTransition; if (!vt) return;
quiet(vt); d.classList.add('vt');
var done = function (f) { vt.finished.then(f, f); };
done(function () { d.classList.remove('vt'); });
var from = window.navigation && navigation.activation && navigation.activation.from;
if (!from || !from.url || document.querySelector('.p-hero .cover')) return;
var path = new URL(from.url).pathname.replace(/\/?$/, ''), img = null;
document.querySelectorAll('.feature .card.poster h3 a, .grid:not(.one) .card:not(.dup) h3 a').forEach(function (l) {
if (!img && new URL(l.href).pathname.replace(/\/?$/, '') === path) img = l.closest('.card').querySelector('.media img');
});
if (!img) return;
img.style.viewTransitionName = 'cover';
done(function () { img.style.viewTransitionName = ''; });
});
})();
