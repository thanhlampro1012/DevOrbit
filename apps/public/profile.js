// CV in đầy đủ dự án kể cả khi đang lọc trên màn hình.
(function () {
  'use strict';
  const cv = document.getElementById('cv');
  if (!cv) return;
  const group = cv.querySelector('[role=group]');
  const projects = Array.from(cv.querySelectorAll('li[data-area]'));
  if (group && projects.length > 1) {
    for (const area of new Set(projects.map(row => row.dataset.area))) {
      const b = document.createElement('button');
      b.className = 'st-pill';
      b.type = 'button';
      b.dataset.area = area;
      b.textContent = area;
      b.setAttribute('aria-pressed','false');
      group.append(b);
    }
    group.hidden = false;
    group.addEventListener('click', e => {
      const selected = e.target.closest('button');
      if (!selected) return;
      const area = selected.dataset.area;
      for (const b of group.children) b.setAttribute('aria-pressed', String(b === selected));
      for (const row of projects) row.hidden = !!area && area !== row.dataset.area;
    });
  }
  const print = cv.querySelector('.cv-print');
  print.hidden = false;
  print.addEventListener('click', () => {
    document.documentElement.classList.add('print-cv');
    window.print();
  });
  window.addEventListener('afterprint', () => document.documentElement.classList.remove('print-cv'));
})();
