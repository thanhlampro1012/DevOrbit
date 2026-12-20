// Mô-đun tải theo nhu cầu. Máy dùng nền tĩnh không phải tải mã vẽ hai bầu trời.
export function createSky({ cosmos, hero, isLight, scrolling, idle, scrollTop }) {
  // Giới hạn bộ đệm trang trí ở khoảng 2 triệu pixel kể cả trên màn hình 4K.
  function onSkyResize(redraw) {
    let timer, width = innerWidth, height = innerHeight, ratio = devicePixelRatio;
    function checkSize() {
      if (document.hidden) return;
      // Khi thanh địa chỉ di động co giãn, để CSS khớp chiều cao thay vì tạo lại các chòm sao.
      if (width === innerWidth && ratio === devicePixelRatio && Math.abs(height - innerHeight) < height * 0.2) return;
      width = innerWidth; height = innerHeight; ratio = devicePixelRatio;
      redraw();
    }
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(checkSize, 120);
    }, { passive: true });
    document.addEventListener('visibilitychange', checkSize);
  }
  function skyScale() {
    return Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(2073600 / Math.max(1, innerWidth * innerHeight)));
  }

  // Mỗi nền chỉ giữ một lịch vẽ. Khi cuộn hoặc vừa rời chế độ nghỉ, ưu tiên
  // khung hình kế tiếp mà không tạo thêm vòng lặp cho từng sự kiện cuộn.
  function animate(active, draw, interval) {
    let timer = 0, raf = 0, last = 0, wait = 0;
    function request() {
      timer = 0;
      raf = requestAnimationFrame(frame);
    }
    function frame(now) {
      raf = 0;
      if (document.hidden || !active()) return;
      // Khi cuộn, bám theo nhịp trình duyệt. Không cộng thêm thời gian chờ
      // của setTimeout vào những khung vốn đã mất nhiều thời gian để hiển thị.
      const moving = scrolling();
      if (moving && last && now - last < interval()) { request(); return; }
      draw(last ? now - last : 0, now);
      last = now;
      wait = interval();
      if (wait && !moving) timer = setTimeout(request, wait);
      else request();
    }
    function wake() {
      if (document.hidden || !active() || raf || (timer && !scrolling() && interval() >= wait)) return;
      clearTimeout(timer);
      request();
    }
    function stop() {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      timer = raf = last = 0;
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else wake();
    });
    return { wake, stop };
  }

  // Thiên hà tối dùng lại sprite và dải ngân hà. Chỉ lớp sao di chuyển khi cuộn.
  const starsCtl = (function () {
    if (!cosmos || !document.createElement('canvas').getContext) return null;
    var COL = ['205,217,229', '160,196,250', '185,155,240', '255,214,170'];
    var cv = null, g = null, sky = null, sg = null, sprites = null;
    var stars = [], W = 0, H = 0, dpr = 1, meteor = null, offset = 0, warped = false, warp = 0, warpFrom = 0;
    var gauss = function () { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; };
    var buildSprites = function () {
      if (sprites) return;
      sprites = COL.map(function (c) {
        var s = document.createElement('canvas'); s.width = 24; s.height = 24;
        var x = s.getContext('2d');
        var hg = x.createRadialGradient(12, 12, 0, 12, 12, 11);
        hg.addColorStop(0, 'rgba(' + c + ',.85)'); hg.addColorStop(0.28, 'rgba(' + c + ',.32)'); hg.addColorStop(1, 'rgba(' + c + ',0)');
        x.fillStyle = hg; x.fillRect(0, 0, 24, 24);
        x.strokeStyle = 'rgba(' + c + ',.6)'; x.lineWidth = 0.8;
        x.beginPath(); x.moveTo(2, 12); x.lineTo(22, 12); x.moveTo(12, 2); x.lineTo(12, 22); x.stroke();
        return s;
      });
    };
    var paintSky = function () {
      // Nền tĩnh có độ phân giải thấp hơn, cùng giới hạn pixel với lớp sao.
      var sScale = Math.min(0.75, dpr);
      sky.width = Math.max(1, Math.round(W * sScale)); sky.height = Math.max(1, Math.round(H * sScale));
      sg.setTransform(sScale, 0, 0, sScale, 0, 0);
      var ang = -0.42, len = Math.hypot(W, H), cx = W * 0.5, cy = H * 0.52, ux = Math.cos(ang), uy = Math.sin(ang), wd = Math.max(W, H) * 0.11;
      sg.save(); sg.translate(cx, cy); sg.rotate(ang);
      var band = sg.createLinearGradient(0, -wd * 2.2, 0, wd * 2.2);
      band.addColorStop(0, 'rgba(83,155,245,0)'); band.addColorStop(0.42, 'rgba(120,150,230,.07)'); band.addColorStop(0.5, 'rgba(190,200,240,.11)');
      band.addColorStop(0.58, 'rgba(152,110,226,.07)'); band.addColorStop(1, 'rgba(152,110,226,0)');
      sg.fillStyle = band; sg.fillRect(-len / 2, -wd * 2.2, len, wd * 4.4); sg.restore();
      var clouds = [['152,110,226', .2], ['83,155,245', .18], ['219,97,162', .11], ['87,171,190', .09], ['152,110,226', .14]];
      for (var c = 0; c < clouds.length; c++) {
        var t = (c / (clouds.length - 1) - 0.5) * 0.85 * len, off = gauss() * wd * 0.55, r = wd * (1.1 + Math.random() * 1.1);
        var x = cx + ux * t - uy * off, y = cy + uy * t + ux * off, rg = sg.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(' + clouds[c][0] + ',' + clouds[c][1] + ')'); rg.addColorStop(1, 'rgba(' + clouds[c][0] + ',0)');
        sg.fillStyle = rg; sg.fillRect(x - r, y - r, r * 2, r * 2);
      }
      var n = Math.min(1400, Math.round(W * H / 850));
      for (var i = 0; i < n; i++) {
        var tt = (Math.random() - 0.5) * len, o = gauss() * wd * 1.05, px = cx + ux * tt - uy * o, py = cy + uy * tt + ux * o;
        sg.fillStyle = 'rgba(' + COL[i % COL.length] + ',' + (0.14 + Math.random() * 0.36) * (1 - Math.min(1, Math.abs(o) / (wd * 2))) + ')';
        sg.fillRect(px, py, Math.random() < 0.85 ? 0.9 : 1.5, Math.random() < 0.85 ? 0.9 : 1.5);
      }
    };
    var resize = function () {
      if (!cv) return;
      dpr = skyScale(); W = innerWidth; H = innerHeight; offset = scrollTop();
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.min(240, Math.round(W * H / 5800)); stars = [];
      for (var i = 0; i < n; i++) {
        var z = Math.random() * 0.8 + 0.2;
        stars.push({ x: Math.random() * W, y: Math.random() * H, z: z, t: Math.random() * 6.28, s: Math.random() * 0.018 + 0.005,
          big: z > 0.96 });
      }
      paintSky();
    };
    var drawFrame = function (dt, now) {
      g.clearRect(0, 0, W, H);
      var w = 0;
      if (warp) {
        if (!warpFrom) warpFrom = now;
        var p = Math.min(1, (now - warpFrom) / 1100);
        w = Math.pow(1 - p, 3);
        sky.style.opacity = String(1 - w);
        if (p >= 1) warp = 0;
      }
      // Nội suy theo thời gian để từng nấc con lăn không làm cả lớp sao nhảy cùng lúc.
      const delta = scrollTop() - offset;
      offset += Math.abs(delta) < 0.5 ? delta : delta * (1 - Math.exp(-dt / 60));
      var sy = offset, cx = W / 2, cy = H * 0.45;
      if (w > 0.01) {
        for (var i = 0; i < stars.length; i++) {
          var s = stars[i], y = ((s.y - sy * s.z * 0.14) % H + H) % H, dx = s.x - cx, dy = y - cy, k = 1 - w * 0.58;
          var x2 = cx + dx * k, y2 = cy + dy * k;
          g.strokeStyle = 'rgba(' + COL[i % COL.length] + ',.75)'; g.lineWidth = s.z * 1.3;
          g.beginPath(); g.moveTo(x2 - dx * w * 0.32 * s.z, y2 - dy * w * 0.32 * s.z); g.lineTo(x2, y2); g.stroke();
        }
        return;
      }
      // Các màu xen kẽ trong mảng, mỗi khung chỉ cần duyệt mỗi sao một lần.
      for (var c = 0; c < COL.length; c++) {
        g.fillStyle = 'rgba(' + COL[c] + ',.78)';
        for (var j = c; j < stars.length; j += COL.length) {
          var st = stars[j];
          st.x -= st.z * dt * 0.005; if (st.x < -2) st.x = W + 2;
          st.t += st.s * dt * 0.05;
          var sy2 = ((st.y - sy * st.z * 0.14) % H + H) % H;
          if (st.big) {
            var sz = 14 + 6 * Math.abs(Math.sin(st.t));
            g.drawImage(sprites[c], st.x - sz / 2, sy2 - sz / 2, sz, sz);
          } else {
            var r = st.z * 2.1;
            g.fillRect(st.x, sy2, r, r);
          }
        }
      }
      // Tần suất sao băng theo thời gian, không tăng theo số khung hình khi cuộn.
      if (!meteor && !idle() && Math.random() < dt * 0.00004) meteor = { x: Math.random() * W * 0.8 + W * 0.2, y: Math.random() * H * 0.45, l: 0 };
      if (meteor) {
        meteor.l += dt * 0.85; var mx = meteor.x - meteor.l, my = meteor.y + meteor.l * 0.45;
        g.strokeStyle = 'rgba(180,210,255,.78)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + 140, my - 63); g.stroke();
        if (meteor.l > W * 0.65) meteor = null;
      }
    };
    const loop = animate(
      () => cv && cv.width && !isLight(),
      (dt, now) => drawFrame(Math.min(90, dt), now),
      () => {
        if (warp) return 0;
        if (scrolling() || meteor) return 28;
        return idle() ? 240 : 65;
      }
    );
    var on = function () {
      if (isLight()) return;
      if (!cv) {
        cv = document.createElement('canvas'); g = cv.getContext('2d');
        sky = document.createElement('canvas'); sg = sky.getContext('2d');
        if (!g || !sg) { cv = sky = null; return; }
        buildSprites();
        cosmos.insertBefore(cv, cosmos.firstChild);
        // Giữ dải ngân hà phía sau, tránh chép toàn bộ nền vào từng khung hình.
        cosmos.insertBefore(sky, cv);
        resize();
        onSkyResize(function () { if (!isLight()) { resize(); drawFrame(0, performance.now()); } });
      } else if (!cv.width || cv.width < 4) resize();
      if (!warped) {
        warped = true;
        try { if (hero && innerWidth >= 760 && !sessionStorage.getItem('warped')) { warp = 1; sessionStorage.setItem('warped', '1'); } } catch (e) { /* riêng tư */ }
        if (warp) sky.style.animation = 'none';
      }
      loop.wake();
    };
    var sleep = function (release) {
      loop.stop();
      if (release && cv) { cv.width = 0; cv.height = 0; if (sky) { sky.width = 0; sky.height = 0; } }
    };
    return { on: on, wake: loop.wake, sleep: sleep };
  })();

  // ---- Bản đồ sao (giao diện sáng): bầu trời vẽ bằng mực trên giấy — lưới tọa độ quanh thiên cực (ngoài khung, trên-phải),
  // sao theo cấp sáng (chấm / chấm có vòng / chữ thập), vài chòm sao nối nét mảnh. Cả trời quay rất chậm quanh thiên cực;
  // Chỉ chạy khi giao diện sáng đang hiện và máy không ở chế độ nhẹ.
  const atlasCtl = (function () {
    if (!cosmos || !document.createElement('canvas').getContext) return null;
    var grid, rings;
    var INK = '29,45,82', cv = null, g = null, W = 0, H = 0, P = null, A0 = 0, SPAN = 0, stars = [], links = [], rot = 0;
    var build = function () {
      var dpr = skyScale(); W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      P = { x: W * 0.86, y: -H * 0.45 };
      // Các vòng xích vĩ đứng yên. Chỉ vẽ lại khi tạo hoặc đổi kích thước bản đồ.
      grid.width = cv.width; grid.height = cv.height;
      rings.setTransform(dpr, 0, 0, dpr, 0, 0);
      rings.lineCap = 'round'; rings.strokeStyle = 'rgba(' + INK + ',.15)'; rings.setLineDash([2, 6]);
      const step = Math.max(W, H) * 0.16;
      const edge = Math.hypot(Math.max(P.x, W - P.x), H - P.y);
      for (let r = step; r <= edge + 1; r += step) {
        if (r < -P.y - 1) continue;
        rings.beginPath(); rings.arc(P.x, P.y, r, 0, 2 * Math.PI); rings.stroke();
      }
      // Vùng quạt quanh thiên cực phủ kín khung hình (+ lề) => sao trôi ra mép này thì vòng lại ở mép kia, ngoài tầm nhìn
      var cs = [[0, 0], [W, 0], [0, H], [W, H]].map(function (c) { return [Math.hypot(c[0] - P.x, c[1] - P.y), Math.atan2(c[1] - P.y, c[0] - P.x)]; });
      var rMin = Math.max(0, Math.min.apply(null, cs.map(function (c) { return c[0]; })) - 40), rMax = Math.max.apply(null, cs.map(function (c) { return c[0]; })) + 40;
      var aMin = Math.min.apply(null, cs.map(function (c) { return c[1]; })), aMax = Math.max.apply(null, cs.map(function (c) { return c[1]; }));
      A0 = aMin - 0.5; SPAN = aMax - aMin + 1;
      var n = Math.min(220, Math.round(W * H / 6200)), bright = []; stars = [];
      for (var i = 0; i < n; i++) {
        var m = Math.pow(Math.random(), 3.2); // phần lớn sao mờ, ít sao sáng — như cấp sao thật
        var r = Math.sqrt(rMin * rMin + Math.random() * (rMax * rMax - rMin * rMin)), a = A0 + Math.random() * SPAN;
        var star = { r: r, a: a, m: m, x: 0, y: 0, fill: 'rgba(' + INK + ',' + (0.28 + m * 0.6) + ')' };
        stars.push(star);
        if (m > 0.42) {
          star.x = r * Math.cos(a); star.y = r * Math.sin(a);
          bright.push(star);
        }
      }
      // Mỗi cặp chỉ xét một lần, giữ hai khoảng cách nhỏ nhất theo thứ tự ban đầu.
      var lim = Math.min(W, H) * 0.22; links = [];
      bright.forEach(function (s, i) {
        var first, second, d1 = lim, d2 = lim;
        for (var j = i + 1; j < bright.length; j++) {
          var o = bright[j], d = Math.hypot(s.x - o.x, s.y - o.y);
          if (d < d1) {
            second = first; d2 = d1;
            first = o; d1 = d;
          } else if (d < d2) { second = o; d2 = d; }
        }
        if (first) links.push([s, first, d1]);
        if (second && i % 3 === 0) links.push([s, second, d2]);
      });
    };
    var draw = function () {
      g.clearRect(0, 0, W, H); g.lineCap = 'round';
      // Các đường xích kinh quay cùng chòm sao.
      g.strokeStyle = 'rgba(' + INK + ',.1)'; g.lineWidth = 1;
      for (var q = 0; q < 24; q++) { var ang = q * 0.2618 + rot; g.beginPath(); g.moveTo(P.x, P.y); g.lineTo(P.x + Math.cos(ang) * 4000, P.y + Math.sin(ang) * 4000); g.stroke(); }
      // Dùng chung tọa độ cho các nét nối và đốm sao, không tạo mảng vị trí mỗi khung.
      for (var i = 0; i < stars.length; i++) {
        var star = stars[i], a = A0 + ((star.a - A0 + rot) % SPAN + SPAN) % SPAN;
        star.x = P.x + star.r * Math.cos(a);
        star.y = P.y + star.r * Math.sin(a);
      }
      g.strokeStyle = 'rgba(' + INK + ',.3)'; g.lineWidth = 0.9;
      links.forEach(function (l) {
        var p1 = l[0], p2 = l[1];
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) > l[2] + 2) return; // một đầu vừa vòng sang mép kia: bỏ nét
        g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.stroke();
      });
      // Sao: cấp mờ = chấm nhỏ; sáng = chấm + vòng; rất sáng = thêm chữ thập
      stars.forEach(function (s) {
        var x = s.x, y = s.y;
        if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
        g.fillStyle = s.fill;
        g.beginPath(); g.arc(x, y, 0.6 + s.m * 2.2, 0, 6.2832); g.fill();
        if (s.m > 0.42) { g.strokeStyle = 'rgba(' + INK + ',.45)'; g.lineWidth = 0.7; g.beginPath(); g.arc(x, y, 3.2 + s.m * 2.6, 0, 6.2832); g.stroke(); }
        if (s.m > 0.8) { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.stroke(); }
      });
    };
    // Bản đồ sáng chỉ xoay chậm, không cần tăng tốc độ vẽ khi cuộn.
    const loop = animate(
      () => cv && cv.width && isLight(),
      dt => { rot += Math.min(180, dt) * 0.000006; draw(); },
      () => scrolling() ? 48 : idle() ? 240 : 90
    );
    var on = function () {
      if (!isLight()) return;
      if (!cv) {
        grid = document.createElement('canvas'); rings = grid.getContext('2d');
        cv = document.createElement('canvas'); g = cv.getContext('2d');
        if (!g || !rings) { grid = cv = null; return; }
        grid.className = cv.className = 'atlas';
        cosmos.insertBefore(cv, cosmos.firstChild);
        cosmos.insertBefore(grid, cv);
        build();
        onSkyResize(function () { if (isLight()) { build(); draw(); } });
      } else if (!cv.width || cv.width < 4) build();
      loop.wake();
    };
    var sleep = function (release) {
      loop.stop();
      if (release && cv) { grid.width = grid.height = cv.width = cv.height = 0; }
    };
    return { on: on, wake: loop.wake, sleep: sleep };
  })();
  return { starsCtl, atlasCtl };
}
