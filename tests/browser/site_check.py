# DevOrbit · tests/browser/site_check.py · kiểm trên trình duyệt thật (Q16 Q18 Q20)
# Chạy: python tests/browser/site_check.py   (cần: pip install --user playwright; dùng Edge có sẵn, hoặc
#        PW_CHANNEL=chromium sau khi chạy "python -m playwright install chromium")
# Tự khởi động tests/browser/serve.mjs (DB trong bộ nhớ). Host ảnh/tải giả được chặn và trả dữ liệu cục bộ:
# không gọi mạng ngoài.
import base64, json, os, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PORT = int(os.environ.get('PW_PORT', '4391'))
BASE = f'http://127.0.0.1:{PORT}'
CHANNEL = os.environ.get('PW_CHANNEL', 'msedge')
# PW_BROWSER=firefox|webkit chạy engine khác (sau "python -m playwright install firefox webkit").
ENGINE = os.environ.get('PW_BROWSER', 'chromium')
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
# 360/390/768/1440 theo Q16; Pha 4 thêm 320 (điện thoại nhỏ = màn 1280 phóng 400%) và 1024; 640 = màn 1280 phóng to 200%.
WIDTHS = [320, 360, 390, 640, 768, 1024, 1440]
fails, oks = [], 0

def check(name, cond, detail=''):
    global oks
    if cond: oks += 1
    else: fails.append(f'{name} {detail}'.strip()); print('FAIL', name, detail)

# --- đo trong trang ---
OVERFLOW = 'document.documentElement.scrollWidth - document.documentElement.clientWidth'
CONTRAST = r'''() => {
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, bot) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + bot[i] * (1 - a)).concat(1); };
  const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } }
    let bg = [255, 255, 255, 1]; for (let i = stack.length - 1; i >= 0; i--) bg = blend(stack[i], bg); return bg; };
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!['A','P','SPAN','LI','H1','H2','H3','H4','LABEL','BUTTON','TD','TH','SMALL','STRONG','SUMMARY','DT','DD','FIGCAPTION','CODE','LEGEND','EM','B'].includes(el.tagName)) continue;
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    if (el.closest('.lightbox') && !el.closest('.lightbox:target')) continue;
    const fg = parse(cs.color); if (!fg) continue;
    const bg = bgOf(el), f = blend(fg, bg);
    const L1 = lum(f), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (large ? 3 : 4.5)) bad.push(`${el.tagName}.${el.className}「${el.textContent.trim().slice(0, 24)}」 ${ratio.toFixed(2)}`);
  }
  return bad.slice(0, 8);
}'''
NAMES = r'''() => {
  const bad = [];
  for (const img of document.querySelectorAll('img')) if (!img.hasAttribute('alt')) bad.push('img thiếu alt ' + img.src);
  for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea')) {
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) continue;
    const id = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    const name = (el.getAttribute('aria-label') || (id && id.textContent) || (el.closest('label') && el.closest('label').textContent) ||
      (['A', 'BUTTON'].includes(el.tagName) ? el.textContent || [...el.querySelectorAll('img')].map(i => i.alt).join('') : '') || el.title || '').trim();
    if (!name) bad.push(`${el.tagName}#${el.id}.${el.className} không có tên truy cập`);
  }
  return bad.slice(0, 8);
}'''
TARGETS = r'''() => [...document.querySelectorAll('a.btn, button, .tabs button, .lb-nav a')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44) && !e.closest('table'); })
  .map(e => `${e.tagName}.${e.className}「${e.textContent.trim().slice(0, 16)}」 ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 6)'''

def focus_walk(page, steps=30):
    """Tab qua trang; mỗi phần tử nhận focus phải có viền focus nhìn thấy."""
    page.locator('body').click(position={'x': 1, 'y': 1})
    bad, seen = [], 0
    for _ in range(steps):
        page.keyboard.press('Tab')
        info = page.evaluate('''() => { const e = document.activeElement; if (!e || e === document.body) return null;
          const s = getComputedStyle(e); return { tag: e.tagName + '.' + e.className, ok: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' }; }''')
        if not info: continue
        seen += 1
        if not info['ok']: bad.append(info['tag'])
    return seen, bad[:5]

def wait_until(page, fn, ms=5000):
    # Chờ điều kiện thay vì chờ cố định: lọc có hiệu ứng chuyển cảnh, máy bận (CI Linux) thì lâu hơn. Hết giờ => để check bên dưới báo lỗi.
    # Hỏi vòng bằng evaluate, KHÔNG dùng wait_for_function: dạng chuỗi bị CSP của WebKit chặn (eval) và lỗi đó trước đây bị nuốt => không chờ gì (R1).
    for _ in range(max(1, ms // 100)):
        try:
            if page.evaluate(fn): return True
        except Exception: pass
        page.wait_for_timeout(100)
    return False

def page_checks(page, label, scheme):
    o = page.evaluate(OVERFLOW)
    check(f'{label} [{scheme}] không tràn ngang', o <= 1, f'tràn {o}px')
    c = page.evaluate(CONTRAST)
    check(f'{label} [{scheme}] tương phản AA', not c, '; '.join(c))

def start_server(script='serve.mjs', port=None):
    p = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'browser', script), str(port or PORT)], cwd=ROOT,
                         stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8')
    deadline = time.time() + 20
    while time.time() < deadline:
        line = p.stdout.readline()
        if 'READY' in line:
            # Pha 7: xả stdout/stderr của server liên tục — pipe đầy (không ai đọc) từng làm server treo.
            threading.Thread(target=lambda: [None for _ in p.stdout], daemon=True).start()
            return p
        if p.poll() is not None: break
    raise SystemExit('Server không khởi động: ' + (p.stdout.read() or ''))

def new_ctx(browser, **kw):
    ctx = browser.new_context(**kw)
    ext = []
    def fake(route):
        ext.append(route.request.url)
        u = route.request.url
        if u.endswith('.png'): route.fulfill(status=200, content_type='image/png', body=PNG)
        else: route.fulfill(status=200, content_type='text/html', body='<!doctype html><title>ngoài</title><p>trang ngoài giả lập</p>')
    ctx.route(lambda u: not u.startswith(BASE), fake)  # không request nào ra mạng thật
    ctx.ext = ext
    return ctx

def run_public(browser):
    for scheme in ['light', 'dark']:
        for w in WIDTHS:
            ctx = new_ctx(browser, viewport={'width': w, 'height': 800}, color_scheme=scheme, device_scale_factor=2 if w == 640 else 1)
            page = ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: m.type == 'error' and 'status of 404' not in m.text and errs.append(m.text))
            page.on('response', lambda r: r.status >= 400 and r.request.resource_type != 'document' and errs.append(f'{r.status} {r.url}'))
            for path in ['/', '/changelog/', '/uses/', '/c/web/', '/p/happy-meal/', '/p/desktop-pet/', '/khong-co']:
                page.goto(BASE + path); page.wait_for_load_state('load')
                page_checks(page, f'{path} @{w}', scheme)
                if w == 360 and scheme == 'light':
                    n = page.evaluate(NAMES); check(f'{path} tên truy cập/alt', not n, '; '.join(n))
                    t = page.evaluate(TARGETS); check(f'{path} vùng chạm ≥ 44px', not t, '; '.join(t))
            check(f'không lỗi JS/CSP @{w} [{scheme}]', not errs, '; '.join(errs[:3]))
            if w == 1440 and scheme == 'light':
                page.goto(BASE + '/p/happy-meal/')
                seen, bad = focus_walk(page)
                check('focus nhìn thấy trên mọi phần tử (Tab)', seen >= 8 and not bad, f'{seen} phần tử; thiếu: {bad}')
                # M10.5: hệ thống sáng => trang sáng; bấm nút => tối, nhớ qua lần tải sau; bấm lại => sáng
                theme = lambda: page.evaluate("document.documentElement.dataset.theme")
                btn = page.locator('.theme')
                check('nút sáng/tối hiện khi có JS, theo hệ thống', btn.is_visible() and theme() == 'light', theme())
                btn.click(); page.reload(); page.wait_for_load_state('load')
                check('đổi sang tối và nhớ sau khi tải lại', theme() == 'dark' and 'sáng' in (btn.get_attribute('aria-label') or ''), btn.get_attribute('aria-label'))
                page_checks(page, '/p/happy-meal chọn tối trên hệ thống sáng', 'dark')
                btn.click(); wait_until(page, "() => document.documentElement.dataset.theme === 'light'")
                check('bấm lại => sáng', theme() == 'light')
            ctx.close()

def run_lightbox_video(browser):
    ctx = new_ctx(browser, viewport={'width': 390, 'height': 800}, reduced_motion='reduce')
    # WebKit không lộ thân của sendBeacon cho Playwright: ghi lại nội dung ngay tại lời gọi (vẫn gửi thật).
    ctx.add_init_script('''window.__ev = []; const sb = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
      if (sb) navigator.sendBeacon = (u, d) => { if (typeof d === 'string') window.__ev.push(JSON.parse(d).kind); else if (d instanceof Blob) d.text().then(t => window.__ev.push(JSON.parse(t).kind)); return sb(u, d); };''')
    page = ctx.new_page(); beacons = []
    page.on('request', lambda r: '/api/public/events' in r.url and r.post_data and beacons.append(json.loads(r.post_data).get('kind')))
    page.goto(BASE + '/p/happy-meal/'); page.wait_for_load_state('load')
    # Q18: không tải video/iframe trước khi bấm; ảnh thư viện lazy
    check('Q18 chưa có iframe/video khi mở trang', page.locator('iframe, video').count() == 0)
    check('Q18 không request YouTube trước khi bấm', not any('youtube' in u for u in ctx.ext), str(ctx.ext))
    lazy = page.evaluate("[...document.querySelectorAll('.thumbs img, .lightbox img, .video-poster img')].every(i => i.loading === 'lazy')")
    check('Q18 ảnh thư viện/poster lazy', lazy)
    # M9.8: gallery ảnh đầu trải hết hàng, dải còn lại kín hàng; lightbox nằm trên thanh menu dính
    rows_ok = page.evaluate("""(() => { const u = document.querySelector('.thumbs'); if (!u) return true; const li = [...u.children], R = u.offsetLeft + u.offsetWidth, m = {};
      if (li[0].offsetWidth < u.offsetWidth - 2) return false;
      for (const x of li) m[x.offsetTop] = Math.max(m[x.offsetTop] || 0, x.offsetLeft + x.offsetWidth);
      return Object.values(m).every(v => Math.abs(v - R) <= 1.5); })()""")
    check('gallery: ảnh đầu trải hết hàng, không ảnh lẻ hàng', rows_ok)
    if page.locator('.thumbs a').count():
        page.evaluate("location.hash = '#anh-1'"); page.wait_for_timeout(500)
        top = page.evaluate("(() => { const e = document.elementFromPoint(innerWidth / 2, 30); return !!(e && e.closest('.lightbox')); })()")
        check('lightbox phủ lên trên thanh menu', top)
        page.evaluate("history.replaceState(null, '', location.pathname)"); page.goto(BASE + '/p/happy-meal/'); page.wait_for_load_state('load')
    td = page.evaluate("getComputedStyle(document.querySelector('.btn')).transitionDuration")
    check('giảm chuyển động: không transition', td in ('0s', ''), td)
    # Lightbox bằng bàn phím
    page.focus('#thumb-1'); page.keyboard.press('Enter'); page.wait_for_timeout(100)
    check('lightbox mở bằng Enter', page.evaluate("location.hash") == '#anh-1')
    check('lightbox hiện', page.locator('#anh-1').is_visible())
    check('focus vào nút Đóng', page.evaluate("document.activeElement.className") == 'lb-close')
    for key in ('Control+k', 'Meta+k', '/'):
        page.keyboard.press(key)
        check(f'Xem ảnh giữ focus khi bấm {key}', page.evaluate(
            "location.hash === '#anh-1' && !document.querySelector('dialog[open]') && !!document.activeElement.closest('#anh-1')"))
    trapped = True
    for _ in range(6):
        page.keyboard.press('Tab')
        if not page.evaluate("!!document.activeElement.closest('#anh-1, #anh-2, #anh-3')"): trapped = False
    check('Tab không thoát khỏi lightbox (không lạc ra sau modal)', trapped)
    page.keyboard.press('ArrowRight'); page.wait_for_timeout(100)
    check('→ sang ảnh 2', page.evaluate("location.hash") == '#anh-2')
    page.keyboard.press('Escape'); page.wait_for_timeout(100)
    check('Esc đóng, focus về ảnh nhỏ 2', page.evaluate("document.activeElement.id") == 'thumb-2' and not page.locator('#anh-2').is_visible())
    # Pha 4: xem nhiều ảnh không chồng lịch sử (location.replace); bấm nền tối => đóng, focus về ảnh nhỏ
    h0 = page.evaluate('history.length')
    page.focus('#thumb-1'); page.keyboard.press('Enter'); page.wait_for_timeout(100)
    page.keyboard.press('ArrowRight'); page.wait_for_timeout(100)
    page.click('#anh-2 .lb-next'); page.wait_for_timeout(100)
    page.keyboard.press('ArrowLeft'); page.wait_for_timeout(100)
    check('Pha 4 lightbox: →, bấm Sau, ← không thêm mục lịch sử', page.evaluate('location.hash') == '#anh-2' and page.evaluate('history.length') <= h0 + 1, f"{page.evaluate('location.hash')} {h0} -> {page.evaluate('history.length')}")
    page.mouse.click(4, 4); page.wait_for_timeout(150)
    check('Pha 4 lightbox: bấm nền tối => đóng, focus về ảnh nhỏ', not page.locator('#anh-2').is_visible() and page.evaluate("document.activeElement.id") == 'thumb-2', page.evaluate("document.activeElement.id"))
    page.focus('#thumb-1'); page.keyboard.press('Enter'); page.wait_for_timeout(100)
    page.locator('#anh-1 figure img').click(); page.wait_for_timeout(150)
    check('Pha 4 lightbox: bấm vào ảnh KHÔNG đóng và bật zoom 1:1', page.locator('#anh-1').is_visible() and page.evaluate("document.getElementById('anh-1').classList.contains('zoomed')"))
    check('Đợt 3 lightbox có dải ảnh thu nhỏ chọn nhanh', page.locator('#anh-1 .lb-strip a').count() >= 2)
    page.keyboard.press('Escape'); page.wait_for_timeout(100)
    # Video: bấm mới tải, chỉ youtube-nocookie
    page.click('a.video-poster'); page.wait_for_timeout(300)
    src = page.locator('iframe').first.get_attribute('src') if page.locator('iframe').count() else ''
    check('bấm poster => iframe youtube-nocookie', src.startswith('https://www.youtube-nocookie.com/embed/abcdefghijk'), src)
    check('không gọi youtube.com (có cookie)', not any('://www.youtube.com' in u for u in ctx.ext))
    page.wait_for_timeout(300)
    beacons += page.evaluate('window.__ev')
    check('đo lường: gửi page_view + video_start', 'page_view' in beacons and 'video_start' in beacons, str(beacons))
    ctx.close()
    # Tôn trọng GPC: không gửi gì
    ctx = new_ctx(browser); ctx.add_init_script('Object.defineProperty(navigator, "globalPrivacyControl", { get: () => true })')
    page = ctx.new_page(); sent = []
    page.on('request', lambda r: '/api/public/events' in r.url and sent.append(r.url))
    page.goto(BASE + '/p/happy-meal/'); page.wait_for_timeout(300)
    check('GPC bật => không gửi sự kiện', not sent)
    ctx.close()

def run_sky_scroll(browser):
    for scheme in ('dark', 'light'):
        ctx = new_ctx(browser, viewport={'width': 900, 'height': 620}, color_scheme=scheme, reduced_motion='no-preference')
        ctx.add_init_script("""
          Object.defineProperties(navigator, {
            hardwareConcurrency:{value:8}, deviceMemory:{value:8}, connection:{value:{saveData:false}}
          });
          sessionStorage.setItem('warped', '1');
          window.skyFrames = 0;
          const proto = CanvasRenderingContext2D.prototype, clear = proto.clearRect;
          proto.clearRect = function(...args) {
            if (this.canvas.parentElement?.classList.contains('cosmos') &&
                document.documentElement.classList.contains('is-scrolling')) window.skyFrames++;
            return clear.apply(this, args);
          };
        """)
        page = ctx.new_page()
        page.goto(BASE + '/')
        page.wait_for_selector('.cosmos canvas', timeout=8000)
        # Chỉ đếm khung vẽ ngay lúc cuộn. Vẽ bù sau khi thả chuột không tính.
        result = page.evaluate("""async () => {
          const layer = [...document.querySelectorAll('.cosmos canvas')].at(-1);
          const before = layer.toDataURL();
          window.skyFrames = 0;
          const start = performance.now();
          do {
            window.scrollBy({top:12, behavior:'instant'});
            await new Promise(requestAnimationFrame);
            // Máy CI chậm có khi chỉ vẽ 1–2 khung trong giây đầu, nên cuộn tiếp tới khi đủ (tối đa 8 giây).
          } while (performance.now() - start < 1000 ||
                   (performance.now() - start < 8000 && (scrollY === 0 || window.skyFrames < 2)));
          return [scrollY, window.skyFrames, layer.isConnected && layer.toDataURL() !== before];
        }""")
        check(f'Nền sao [{scheme}] chuyển động trên cùng canvas khi cuộn', result[0] > 0 and result[1] >= 2 and result[2], str(result))
        ctx.close()


def run_far_anchor(browser):
    """Điện thoại hoãn dựng phần xa màn hình (.far): link #mục phải về đúng chỗ như khi dựng đủ."""
    ctx = new_ctx(browser, viewport={'width': 390, 'height': 800})
    page = ctx.new_page()
    far = lambda: page.evaluate("document.documentElement.classList.contains('far')")
    settle = """async id => { let last = -1, n = 0;
      for (let i = 0; i < 60 && !scrollY; i++) await new Promise(r => setTimeout(r, 80));  // chờ bắt đầu cuộn
      for (let i = 0; i < 100 && n < 5; i++) { await new Promise(r => setTimeout(r, 80)); n = scrollY === last ? n + 1 : 0; last = scrollY; }
      return Math.round(document.getElementById(id).getBoundingClientRect().top); }"""
    page.goto(BASE + '/'); page.wait_for_load_state('load')
    check('Hoãn dựng: mở trang chủ bình thường thì bật', far())
    page.evaluate("""() => { const a = document.createElement('a'); a.href = '#ve-minh'; a.id = 'thu-neo'; document.body.append(a); a.click(); }""")
    top = page.evaluate(settle, 've-minh')
    check('Hoãn dựng: bấm link #ve-minh cuộn đúng chỗ', not far() and 0 <= top <= 200, str(top))
    page.goto('about:blank'); page.goto(BASE + '/#ve-minh'); page.wait_for_load_state('load')
    top = page.evaluate(settle, 've-minh')
    check('Hoãn dựng: mở thẳng /#ve-minh đúng chỗ', not far() and 0 <= top <= 200, str(top))
    ctx.close()

def run_discovery(browser):
    ctx = new_ctx(browser, viewport={'width': 320, 'height': 800}, color_scheme='dark', reduced_motion='no-preference')
    ctx.add_init_script("Object.defineProperty(navigator, 'hardwareConcurrency', {get: () => 2})")
    page = ctx.new_page()
    page.set_default_timeout(6500)
    page.goto(BASE + '/')
    for scheme in ['dark', 'light']:
        wait_until(page, f"() => document.documentElement.dataset.theme === '{scheme}'")
        check(f'Máy 2 luồng [{scheme}] dùng nền tĩnh', page.locator('html.lite').count() == 1 and page.locator('.cosmos canvas').count() == 0)
        check(f'Máy 2 luồng [{scheme}] không tải mã vẽ sao', not page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('/sky.js'))"))
        if scheme == 'dark': page.locator('.theme').click()
    ctx.close()

    ctx = new_ctx(browser, viewport={'width': 390, 'height': 844}, reduced_motion='reduce', color_scheme='dark')
    page = ctx.new_page()
    page.set_default_timeout(6500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '/')
    check('Lần đầu không hiện tin cũ', page.locator('.news-open').count() == 0)
    # Trang có thể không tràn ngang nhưng nút trong header vẫn bị cắt.
    header_hits = """() => [...document.querySelectorAll('header.site .bar :is(a, button)')].filter(el => {
        const r = el.getBoundingClientRect();
        if (!r.width || getComputedStyle(el).visibility === 'hidden') return false;
        return r.left < 0 || r.right > innerWidth ||
            !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }).map(el => el.className || el.textContent)"""
    for width in (760, 768, 800, 820, 850, 900, 901, 920, 960, 1024, 1040):
        page.set_viewport_size({'width': width, 'height': 844})
        missing = page.evaluate(header_hits)
        check(f'Header @{width} bấm được mọi nút', not missing, str(missing))
    page.locator('.brand-sub').evaluate("e => e.style.letterSpacing = '4px'")
    check('Header 1040px vẫn bấm được khi chữ rộng', not page.evaluate(header_hits))
    page.locator('.brand-sub').evaluate("e => e.style.removeProperty('letter-spacing')")
    page.set_viewport_size({'width': 320, 'height': 720})
    page.evaluate('window.scrollTo(0, 600)')
    page.wait_for_selector('header.site.scrolled')
    check('Thư viện 320px không bị cắt sau cuộn', not page.evaluate(header_hits) and
          page.locator('.site-nav').evaluate('e => e.scrollWidth <= e.clientWidth + 1'))
    check('Trang chủ không tải mã demo Labs', not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/labs.js'))"))
    page.locator('.nav-expand').click()
    check('Menu thu gọn có lối vào Về mình và đổi ngôn ngữ',
          page.locator('.site-nav a[href$="/uses/"]').is_visible() and page.locator('.nav-tools .lang').is_visible())
    page.keyboard.press('Escape')
    check('Escape đóng menu và giữ focus', page.locator('.nav-expand').get_attribute('aria-expanded') == 'false'
          and page.locator('.nav-expand').evaluate('e=>document.activeElement===e'))
    page.get_by_role('button', name='Xem lại', exact=True).click()
    check('Nút sao mở thư viện ở 320px', page.is_visible('.library'))
    check('Giải thích dấu trang riêng trên trình duyệt', 'trình duyệt này' in page.inner_text('#library-note')
          and 'Lưu dự án để xem sau' in page.inner_text('.lib-empty') and not page.locator('.library textarea').count())
    page.keyboard.press('Escape')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.evaluate('window.scrollTo(0,0)')
    page.click('.hero-go')
    page.click('.lib-open')
    check('Mở Xem lại sau khi cuộn', page.locator('.library').is_visible())
    check('Đã lưu hướng dẫn và cho thử lưu tại chỗ', page.locator('.lib-example .save-star').is_visible())
    page.click('.lib-example .save-star')
    check('Lưu từ gợi ý có thể bỏ lưu', page.locator('.lib-results .save-star').inner_text().endswith('Bỏ lưu'))
    page.click('.lib-results .save-star')
    check('Bỏ lưu mục cuối trả về hướng dẫn', page.locator('.lib-empty').is_visible())
    page.keyboard.press('Escape')
    page.click('.catalog-links button')
    check('Chọn ngẫu nhiên mở xem nhanh', page.locator('.preview-dialog').is_visible())
    page.keyboard.press('Escape')
    page.click('.poster .save-star')
    page.goto(BASE + '/en/p/happy-meal/')
    check('Trang dự án bỏ qua mã lọc và demo', not page.evaluate("performance.getEntriesByType('resource').some(r => /\\/(catalog|labs)\\.js/.test(r.name))"))
    check('Đã lưu đồng bộ VI và EN', page.locator('.p-hero .save-star').get_attribute('aria-pressed') == 'true')
    page.click('.lib-open')
    check('Có mục đã lưu', 'Happy Meal' in page.inner_text('.lib-results'))
    page.click('[data-list="recent"]')
    check('Gần đây có trang đã xem', 'Happy Meal' in page.inner_text('.lib-results'))
    page.click('.library summary')
    page.click('[data-clear-history]')
    page.click('[data-confirm-clear]')
    history = page.evaluate("JSON.parse(localStorage.getItem('devorbit.library.v1'))")
    check('Xóa riêng lịch sử giữ dấu trang', not history['recent'] and not history['positions']
          and 'happy-meal' in history['saved'])
    page.keyboard.press('Escape')
    page.evaluate("""() => {
        const key = 'devorbit.library.v1', s = JSON.parse(localStorage.getItem(key));
        s.read = []; localStorage.setItem(key, JSON.stringify(s));
    }""")
    page.goto(BASE + '/')
    page.click('.lib-open')
    check('Có tin mới vẫn mở đúng tab đã lưu', page.locator('[data-list="saved"]').get_attribute('aria-pressed') == 'true')
    page.keyboard.press('Escape')
    page.click('.news-open')
    check('Có bản mới chưa đọc', page.locator('.lib-row').count() > 0)
    check('Đường dẫn đến đúng phiên bản', '#release-' in page.locator('.lib-row a').first.get_attribute('href'))
    page.click('.lib-row .st-pill')
    page.reload()
    check('Xác nhận đã đọc còn hiệu lực', page.locator('.news-open').count() == 0)
    page.goto(BASE + '/labs/')
    check('Labs có sóng tín hiệu', page.locator('.sky-signal').is_visible())
    page.set_viewport_size({'width': 768, 'height': 900})
    page.evaluate("document.documentElement.style.fontSize='200%'")
    check('Menu cỡ chữ 200% không che nút ở 768px', not page.evaluate(header_hits))
    page.set_viewport_size({'width': 390, 'height': 844})
    check('Menu cỡ chữ 200% không che nút ở 390px', not page.evaluate(header_hits))
    page.evaluate("document.documentElement.style.removeProperty('font-size')")
    page.select_option('#meal-budget', '35')
    page.click('#spin-meal')
    check('Quay chọn món đúng ngân sách', page.inner_text('#dish-out').endswith(('20.000 ₫', '30.000 ₫', '35.000 ₫')))
    page.check('#meatless')
    page.click('#spin-meal')
    dish = page.inner_text('#dish-out')
    page.click('#spin-meal')
    check('Lọc chay và không lặp ngay món vừa quay', 'chay' in dish and 'chay' in page.inner_text('#dish-out') and page.inner_text('#dish-out') != dish)
    page.click('#signal-start')
    page.click('#signal-start')
    check('Labs nhận diện bấm sớm', 'sớm' in page.inner_text('#signal-out'))
    other = ctx.new_page()
    other.goto(BASE + '/labs/')
    page.check('#remember-score')
    other.wait_for_selector('#remember-score:checked', state='attached')
    page.evaluate("localStorage.setItem('devorbit.signal.v1', '151')")
    wait_until(other, "() => document.querySelector('#best-score').textContent.includes('151 ms')")
    check('Labs đồng bộ kỷ lục hai tab', other.is_visible('#best-score'))
    page.uncheck('#remember-score')
    other.wait_for_selector('#remember-score:checked', state='detached')
    check('Tắt lưu ở một tab cũng gỡ kỷ lục bên kia', other.is_hidden('#best-score'))
    other.close()
    page_checks(page, '/labs/', 'dark')
    page.goto(BASE + '/changelog/#vote')
    page.wait_for_selector('.newsfeed .nf-scopes:not([hidden])')
    check('Newsfeed Nhật ký hiện 1–3 thẻ sản phẩm mới', 1 <= page.locator('.nf-card').count() <= 3)
    # Kiểm mốc giờ Việt Nam: cùng ngày phát hành => "Hôm nay có gì mới?", cách 2 ngày => "Tuần này có gì mới?"
    page.evaluate("() => { sessionStorage.qaTime = '2026-12-01T05:00:00Z'; }")
    page.reload(); page.wait_for_selector('.newsfeed .nf-scopes:not([hidden])')
    check('Newsfeed nhận diện cập nhật Hôm nay (UTC+7)', 'Hôm nay có gì mới?' in page.inner_text('#newsfeed-title')
          and page.get_attribute('[data-nf-scope="today"]', 'aria-pressed') == 'true')
    page.evaluate("() => { sessionStorage.qaTime = '2026-12-03T05:00:00Z'; }")
    page.reload(); page.wait_for_selector('.newsfeed .nf-scopes:not([hidden])')
    check('Newsfeed nhận diện cập nhật Tuần này (UTC+7)', 'Tuần này có gì mới?' in page.inner_text('#newsfeed-title')
          and page.get_attribute('[data-nf-scope="week"]', 'aria-pressed') == 'true')
    page.click('[data-nf-scope="today"]')
    check('Chuyển tab Hôm nay khi trống có nút quay về Tuần này', page.locator('.nf-empty button').is_visible())
    page.click('.nf-empty button')
    check('Bấm nút chuyển trong trạng thái trống mở lại Tuần này', page.get_attribute('[data-nf-scope="week"]', 'aria-pressed') == 'true'
          and page.locator('.nf-card').count() >= 1)
    page.evaluate("() => { sessionStorage.removeItem('qaTime'); }")
    page.check('input[name="idea"][value="signal"]')
    page.reload()
    check('Phiếu lưu trên máy', page.is_checked('input[name="idea"][value="signal"]'))
    page.check('input[name="idea"][value="happy-meal"]')
    check('Nhãn góp ý phân biệt email và dấu trang', 'Bình chọn' not in page.inner_text('.feedback summary'))
    check('Đã thông báo ghi nhận lựa chọn', bool(page.inner_text('.feedback [role=status]')))
    page.click('.lib-open')
    page.click('.library summary')
    page.click('[data-clear-library]')
    check('Xác nhận phạm vi xóa', page.locator('.clear-check').is_visible())
    page.click('[data-confirm-clear]')
    page.keyboard.press('Escape')
    check('Xóa phiếu cũng xóa thông báo', not page.locator('.feedback input:checked').count()
          and not page.inner_text('.feedback [role=status]'))
    page.goto(BASE + '/')
    page.click('.lib-open')
    page.click('.library summary')
    page.click('[data-clear-library]')
    check('Xác nhận phạm vi xóa', page.locator('.clear-check').is_visible())
    page.click('[data-confirm-clear]')
    page.keyboard.press('Escape')
    page.click('.poster .save-star')
    check('Xác nhận lưu trên máy', 'máy này' in page.inner_text('.bookmark-note'))
    page.locator('.bookmark-note button').nth(1).click()
    check('Hoàn tác trả về chưa lưu', page.locator('.poster .save-star').first.get_attribute('aria-pressed') == 'false')
    page.click('.poster .save-star')
    page.click('.lib-open')
    check('Không báo đã xóa khi vừa lưu lại', not page.inner_text('.lib-status') and page.locator('.lib-row').count() == 1)
    page.keyboard.press('Escape')
    page.goto(BASE + '/devlog/')
    page_checks(page, '/devlog/', 'dark')
    check('Devlog không lộ nháp', 'Bí mật chưa duyệt' not in page.content())
    page.click('.lib-open')
    page.click('.library summary')
    page.click('[data-clear-library]')
    check('Xác nhận phạm vi xóa', page.locator('.clear-check').is_visible())
    page.click('[data-confirm-clear]')
    check('Xóa dữ liệu lưu', not page.locator('.lib-row').count())
    check('Discovery không lỗi JS', not errors, str(errors))
    # Mô phỏng script demo chưa tải. Vẫn dành chỗ, không cho tương tác sớm.
    page.route('**/labs.js*', lambda r: r.abort())
    page.goto(BASE + '/labs/')
    check('Labs giữ chỗ khi chờ script', page.locator('.lab-stage').first.evaluate(
        "e => e.hidden && e.offsetHeight >= 300 && getComputedStyle(e).visibility === 'hidden'"))
    nojs = new_ctx(browser, java_script_enabled=False)
    fallback = nojs.new_page()
    fallback.goto(BASE + '/changelog/')
    check('Tắt JS vẫn hiện Newsfeed và ẩn bộ nút JS', fallback.locator('.nf-card').count() >= 1
          and fallback.locator('.nf-scopes').is_hidden())
    fallback.click('.feedback summary')
    check('Tắt JS có hướng dẫn thay cho ô nhập', not fallback.is_visible('.feedback textarea')
          and 'JavaScript' in fallback.inner_text('.feedback'))
    fallback.goto(BASE + '/labs/')
    check('Tắt JS không để lại vùng trống demo', not fallback.locator('.lab-stage:visible').count())
    nojs.close()
    ctx.close()

def run_showcase_ux(browser):
    # M9.5: tìm tức thì, phím tắt, mục lục dính, nút chính dính đáy, trước/tiếp theo
    VIS = "[...document.querySelectorAll('.grid:not(.one) > .card')].filter(c => !c.hidden).length"
    ctx = new_ctx(browser, viewport={'width': 1280, 'height': 800})
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '/'); page.wait_for_load_state('load')
    total = page.evaluate(VIS)
    check('chú thích quỹ đạo không tràn mép phải ở 1280px', page.evaluate("() => { const r = document.querySelector('.orbit-key')?.getBoundingClientRect(); return !r || (r.left >= 0 && r.right <= innerWidth); }"))
    check('đáy thẻ sản phẩm nằm trên 1 hàng ở 1280px', page.evaluate("""() => [...document.querySelectorAll('.grid > .card:not(.poster):not([hidden]):not(.dup) .card-tags')].every(t => {
      const ys = [...t.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect().top).sort((a,b) => a - b);
      return ys.length <= 1 || ys.at(-1) - ys[0] <= 12;
    })"""))
    page.locator('body').click(position={'x': 2, 'y': 300}); page.keyboard.press('/')
    check('phím "/" => focus ô tìm', page.evaluate('document.activeElement.id') == 'q')
    page.keyboard.type('thu cung'); wait_until(page, '() => ' + VIS + " === 1 && location.search.includes('q=thu+cung')")  # không dấu vẫn khớp "Thú cưng"; chờ cả URL: từ khóa dở "thu" cũng ra 1 thẻ
    check('tìm tức thì không dấu, không tải lại trang', page.evaluate(VIS) == 1 and 'q=thu+cung' in page.url and total > 1, f'{total} -> {page.evaluate(VIS)} {page.url}')
    check('số đếm kèm từ khóa', page.locator('.count').inner_text() == '1 kết quả cho “thu cung”', page.locator('.count').inner_text())
    check('một kết quả ẩn chọn ngẫu nhiên và tổng quan', page.is_hidden('.catalog-links') and page.is_hidden('.catalog .stats'))
    check('URL danh mục mang đích đến bộ lọc', page.url.endswith('#danh-muc'))
    check('số theo từng nền tảng cùng khớp từ khóa', page.evaluate("""() => {
      const links = [...document.querySelectorAll('.filters a')];
      return links.length > 1 && links.every(a => {
        const matches = [...document.querySelectorAll('.grid > .card:not([hidden]) h3 a')].filter(c => !a.dataset.pfKey || c.dataset.platform === a.dataset.pfKey);
        return a.querySelector('.f-cnt').textContent === '(' + matches.length + ')' && new URL(a.href).searchParams.get('q') === 'thu cung';
      });
    }"""))
    page.locator('#q').fill('khongcosanphamnay'); wait_until(page, "() => !document.querySelector('.empty').hidden")
    check('không khớp => báo trống', page.locator('.empty').is_visible() and page.evaluate(VIS) == 0)
    page.locator('#q').fill(''); wait_until(page, "() => !document.querySelector('.grid > .card[data-k][hidden]') && !location.search.includes('q=')")
    check('xóa từ khóa => đủ thẻ, URL sạch', page.evaluate(VIS) == total and 'q=' not in page.url)
    page.click('.universe-open')
    # requestFullscreen hoàn tất bất đồng bộ trước khi bản đồ mở.
    page.wait_for_selector('.universe[open]')
    check('bản đồ có đủ sản phẩm', page.locator('.universe[open] .star-node').count() == total)
    check('bản đồ toàn màn hình có chú giải màu nền tảng', page.locator('.universe[open] .star-legend li').count() >= 2)
    check('tiêu đề sản phẩm trong bản đồ hiển thị rõ (opacity = 1)', page.evaluate("parseFloat(getComputedStyle(document.querySelector('.universe .star-panel h2')).opacity) >= 0.99"))
    page.locator('.star-node').last.click()
    check('chọn hành tinh cập nhật sản phẩm', page.locator('.star-node[aria-pressed="true"]').get_attribute('title') == page.inner_text('.star-panel h2'))
    page.click('.universe .preview-close')
    wait_until(page, "() => !document.fullscreenElement")
    page.select_option('#cat-need', 'work')
    wait_until(page, "() => location.search.includes('need=work') && !document.documentElement.classList.contains('vt-local')")
    check('lọc theo nhu cầu', page.evaluate(VIS) == 1 and page.inner_text('.grid .card:not([hidden]) h3') == 'Desktop Pet')
    check('chip đang lọc cho phép xóa riêng lẻ', page.locator('.active-chips .active-chip').count() == 1)
    # Kiểm tra link chuyển nền tảng khi đang lọc nhu cầu: luôn giữ #danh-muc và hiển thị số kết quả (0 nếu nền tảng không có sản phẩm phù hợp)
    pf_info = page.evaluate("[...document.querySelectorAll('.filters a')].map(a => ({ href: a.href, txt: a.textContent.trim(), zero: a.classList.contains('is-zero') }))")
    check('link nền tảng giữ #danh-muc và báo số kết quả khớp nhu cầu', all('#danh-muc' in x['href'] for x in pf_info) and any('(0)' in x['txt'] and x['zero'] for x in pf_info), str(pf_info))
    page.click('.grid .card:not([hidden]) .quick-open')
    check('xem nhanh đúng sản phẩm và có nút Chi tiết', page.inner_text('#preview-name') == 'Desktop Pet' and '/p/desktop-pet/' in page.locator('.preview-dialog a.preview-go').get_attribute('href'))
    page.keyboard.press('Escape')
    wait_until(page, "() => !document.querySelector('.preview-dialog').open && document.activeElement.matches('.quick-open')", ms=2000)
    check('Esc đóng và trả focus', page.evaluate("!document.querySelector('.preview-dialog').open && document.activeElement.matches('.quick-open')"))
    page.click('.active-chips .active-chip')
    wait_until(page, "() => !location.search && !document.documentElement.classList.contains('vt-local')")
    check('gỡ bộ lọc cuối trả focus về ô tìm', page.evaluate("document.activeElement.id === 'q'"))
    # Đợt 3: Quick Search toàn site (Ctrl+K) + lọc sắp xếp danh mục + QR trên trang chi tiết
    page.keyboard.press('Control+k'); page.wait_for_selector('dialog.pub-cmd[open]')
    page.fill('.pc-in', 'thu cung'); page.wait_for_timeout(100)
    check('Đợt 3 Quick Search Ctrl+K lọc không dấu tức thì', page.locator('.pc-item').count() == 1 and 'Desktop Pet' in page.inner_text('.pc-list'))
    page.keyboard.press('Escape'); page.wait_for_timeout(100)
    check('Đợt 3 Esc đóng Quick Search', page.locator('dialog.pub-cmd[open]').count() == 0)
    page.keyboard.press('Control+k'); page.wait_for_selector('dialog.pub-cmd[open]')
    page.locator('.pc-close').focus()
    page.keyboard.press('Enter')
    wait_until(page, "() => !document.querySelector('dialog.pub-cmd').open")
    check('Enter tại nút đóng không mở dự án', page.locator('#q').is_visible() and '/p/' not in page.url)
    if page.locator('#cat-sort').is_visible():
        page.select_option('#cat-sort', 'name')
        wait_until(page, "() => { const n = [...document.querySelectorAll('.grid:not(.one) > .card:not([hidden]) h3')].map(e => e.textContent.trim()); return n.length >= 2 && n[0] === 'Desktop Pet'; }")
        names = page.locator('.grid:not(.one) > .card:not([hidden]) h3').all_inner_texts()
        check('Đợt 3 sắp xếp A-Z hoạt động', len(names) >= 2 and names == sorted(names, key=str.lower), str(names))
        page.select_option('#cat-sort', 'default')
        wait_until(page, "() => !document.documentElement.classList.contains('vt-local')")
    # Chờ chuyển cảnh lọc xong rồi mới rời trang: rời giữa chừng => Chromium hủy chuyển cảnh và ghi lỗi console (không phải lỗi trang)
    for _ in range(50):  # wait_for_function dạng chuỗi bị CSP của WebKit chặn (eval)
        if not page.evaluate("document.documentElement.classList.contains('vt-local')"): break
        page.wait_for_timeout(100)
    page.goto(BASE + '/p/happy-meal/'); page.wait_for_load_state('load')
    ids = page.evaluate("[...document.querySelectorAll('.toc a')].map(a => a.getAttribute('href').slice(1))")
    check('mục lục: ≥ 3 mục, mục nào cũng có đích', len(ids) >= 3 and all(page.locator('#' + i).count() == 1 for i in ids), str(ids))
    # behavior 'instant': trang đặt scroll-behavior:smooth, Firefox cuộn mượt lâu hơn thời gian chờ
    page.evaluate("scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })"); wait_until(page, "() => (document.querySelector('.toc a[aria-current]')||{}).getAttribute?.('href') === '#' + [...document.querySelectorAll('.toc a')].pop().getAttribute('href').slice(1)")
    check('cuối trang => mục lục sáng mục cuối', page.evaluate("(document.querySelector('.toc a[aria-current]')||{}).getAttribute?.('href')") == '#' + ids[-1])
    check('mục phụ gập sẵn, tiêu đề vẫn là h2', page.locator('.fold details').count() >= 1 and page.locator('.fold summary h2').count() >= 1 and not page.evaluate("document.querySelector('.fold details').open"))
    page.click('.qr-fold summary'); page.wait_for_timeout(100)
    check('Đợt 3 trang chi tiết có mã QR SVG mở được', page.locator('.qr-fold[open] svg').count() == 1)
    # Nút "Về đầu trang ↑": id="top" đặt ở <body> (không trên header sticky) + handler cuộn mượt lên y=0
    y_before = page.evaluate('window.scrollY')
    page.locator('a.to-top').click()
    wait_until(page, '() => window.scrollY <= 2', ms=4000)
    check('nút Về đầu trang cuộn mượt lên đầu trang (scrollY = 0)', y_before > 300 and page.evaluate('window.scrollY') <= 2 and page.evaluate('location.hash') == '', f'before={y_before} after={page.evaluate("window.scrollY")} hash={page.evaluate("location.hash")}')
    # Kiểm tra phím tắt trên trang mới, độc lập với fullscreen, hộp thoại và cuộn mượt ở trên.
    ctx.close()
    ctx = new_ctx(browser, viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '/p/happy-meal/')
    nxt = page.locator('a[rel="next"]').get_attribute('href')
    for tag in ('video', 'audio', 'button', 'summary', 'input'):
        # Fixture không cần mạng và không phụ thuộc codec của engine.
        page.evaluate("""tag => {
          const el = document.createElement(tag);
          el.controls = true; el.tabIndex = 0;
          document.querySelector('main').prepend(el); el.focus();
        }""", tag)
        page.keyboard.press('ArrowRight')
        check(f'Phím mũi tên vẫn ở {tag}', page.evaluate('document.activeElement.localName') == tag and page.url.endswith('/p/happy-meal/'))
    page.focus('header.site a.brand')
    # Bắt điều hướng trước khi nhấn phím. WebKit có thể đổi URL ngay trong lệnh press.
    heading = page.locator('.p-hero h1')
    before = heading.inner_text()
    with page.expect_event('framenavigated', predicate=lambda frame: frame == page.main_frame and frame.url == nxt):
        page.keyboard.press('ArrowRight')
    heading.wait_for(state='visible')
    after = heading.inner_text()
    check('phím → sang sản phẩm tiếp theo', page.url == nxt and after != before,
          f'{page.url} (đích {nxt}), {before} → {after}')
    check('không lỗi JS (tìm, mục lục, phím tắt)', not errs, '; '.join(errs[:3]))
    ctx.close()
    ctx = new_ctx(browser, viewport={'width': 390, 'height': 800})
    page = ctx.new_page(); page.goto(BASE + '/'); page.wait_for_load_state('load')
    # Mobile UX (Pha 8): nút Bộ lọc gom nhóm bộ lọc phụ; nút chính mở ngay hai thẻ nổi bật
    check('mobile: bộ lọc phụ thu gọn trong nút Bộ lọc', page.locator('.filter-toggle').is_visible() and page.locator('#catalog-tools').is_hidden())
    page.click('.filter-toggle')
    check('mobile: mở ngăn Bộ lọc hiện đủ điều khiển', page.locator('#catalog-tools').is_visible() and page.locator('.filter-toggle').get_attribute('aria-expanded') == 'true')
    page.set_viewport_size({'width': 320, 'height': 640})
    page.select_option('#cat-sort', 'name')
    wait_until(page, "() => location.search.includes('sort=name') && !document.documentElement.classList.contains('vt-local')")
    check('320px: ô tìm và nút kèm số bộ lọc nằm trong lề', page.evaluate("""() => {
      const form = document.querySelector('.catalog-bar').getBoundingClientRect();
      const input = document.getElementById('q').getBoundingClientRect();
      const button = document.querySelector('.filter-toggle').getBoundingClientRect();
      return input.width >= 120 && button.left >= input.right && button.right <= form.right + 1;
    }"""))
    page.select_option('#cat-sort', 'default')
    wait_until(page, "() => !location.search.includes('sort=') && !document.documentElement.classList.contains('vt-local')")
    page.set_viewport_size({'width': 390, 'height': 800})
    page.click('.filter-toggle')
    check('Không cắt bộ lọc ở mép màn hình', page.evaluate("[...document.querySelectorAll('.filters a')].every(a => a.getBoundingClientRect().right <= innerWidth)"))
    page.click('.hero-go')
    wait_until(page, "() => { const h = document.querySelector('header.site').getBoundingClientRect().bottom; const d = document.getElementById('noi-bat').getBoundingClientRect().top; return d >= h - 4 && d < 320; }", ms=4000)
    hdr_b, dm_t = page.evaluate("[Math.round(document.querySelector('header.site').getBoundingClientRect().bottom), Math.round(document.getElementById('noi-bat').getBoundingClientRect().top)]")
    check('mobile: nút chính không bị header che tiêu đề Nổi bật', dm_t >= hdr_b - 4, f'headerBottom={hdr_b} danhMucTop={dm_t}')
    page.goto(BASE + '/p/happy-meal/'); page.wait_for_load_state('load')
    hidden0 = page.evaluate("getComputedStyle(document.querySelector('.dock')).visibility") == 'hidden'
    page.evaluate('scrollBy(0, 900)'); wait_until(page, "() => getComputedStyle(document.querySelector('.dock')).visibility === 'visible'")
    dock = page.locator('.dock .btn')
    check('mobile: nút chính dính đáy chỉ hiện khi nút hero đã khuất', hidden0 and dock.is_visible() and dock.get_attribute('href') == page.locator('.p-hero .btn.primary').get_attribute('href'))
    check('mobile: trang chi tiết không tràn ngang', page.evaluate(OVERFLOW) <= 1)
    ctx.close()

def run_pha4(browser):
    # Pha 4: nút × trong ô tìm, "Hiện tất cả" ở trạng thái trống, tìm theo công nghệ, chip lọc, breadcrumb, chép SHA-256, chia sẻ dự phòng,
    # chuyển trang (View Transitions) + Back không sinh lỗi console.
    VIS = "[...document.querySelectorAll('.grid:not(.one) > .card')].filter(c => !c.hidden).length"
    for scheme in ['light', 'dark']:
        ctx = new_ctx(browser, viewport={'width': 1280, 'height': 800}, color_scheme=scheme)
        page = ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        page.goto(BASE + '/'); page.wait_for_load_state('load')
        total = page.evaluate(VIS)
        if scheme == 'light':
            clear = page.locator('.q-clear')
            check('Pha 4 nút × ẩn khi ô trống', not clear.is_visible())
            page.locator('#q').fill('rust'); wait_until(page, '() => ' + VIS + " === 1 && location.search.includes('q=rust')")
            check('Pha 4 tìm theo công nghệ "rust" => Desktop Pet', page.evaluate(VIS) == 1 and page.locator('.grid:not(.one) > .card:not([hidden]) h3').inner_text() == 'Desktop Pet')
            check('Pha 4 nút × hiện khi có chữ, cao ≥ 44px', clear.is_visible() and clear.bounding_box()['height'] >= 44)
            clear.click(); wait_until(page, '() => ' + VIS + f" === {total} && !location.search.includes('q=')")
            check('Pha 4 bấm × => xóa từ khóa, đủ thẻ, focus ở ô tìm', page.input_value('#q') == '' and page.evaluate(VIS) == total and page.evaluate('document.activeElement.id') == 'q' and not clear.is_visible())
            page.locator('#q').fill('khongcosanphamnay'); wait_until(page, "() => !document.querySelector('.empty').hidden")
            url0 = page.url
            page.locator('.empty .show-all').click(); wait_until(page, '() => ' + VIS + f" === {total}")
            check('Pha 4 "Hiện tất cả" ở trạng thái trống: đủ thẻ, không tải lại trang', page.evaluate(VIS) == total and page.input_value('#q') == '' and page.locator('.empty').is_hidden() and page.url.split('?')[0].split('#')[0] == url0.split('?')[0], page.url)
            wait_until(page, "() => !document.documentElement.classList.contains('vt-local')")
        # Chip công nghệ => nút lọc có trạng thái
        chip = page.locator('.chip-q[data-q="Rust"]')
        check(f'Pha 4 chip công nghệ là nút khi có JS [{scheme}]', chip.count() == 1 and page.locator('.tech-hint').is_visible())
        chip.click(); wait_until(page, '() => ' + VIS + " === 1 && !document.documentElement.classList.contains('vt-local')")
        wait_until(page, "() => { const t = document.getElementById('danh-muc').getBoundingClientRect().top; return t >= 40 && t < 400; }")
        top = page.evaluate("document.getElementById('danh-muc').getBoundingClientRect().top")
        check(f'Pha 4 bấm chip "Rust" => lọc 1 thẻ, ô tìm = Rust, đang chọn, cuộn tới danh mục [{scheme}]', page.evaluate(VIS) == 1 and page.input_value('#q') == 'Rust' and chip.get_attribute('aria-pressed') == 'true' and 40 <= top < 400, f'{page.evaluate(VIS)} {page.input_value("#q")} {chip.get_attribute("aria-pressed")} top={top}')
        chip.scroll_into_view_if_needed()
        page_checks(page, f'/ chip đang chọn', scheme)
        chip.click(); wait_until(page, '() => ' + VIS + f" === {total}")
        check(f'Pha 4 bấm lại chip => bỏ lọc [{scheme}]', page.evaluate(VIS) == total and chip.get_attribute('aria-pressed') == 'false')
        # Trang chi tiết: breadcrumb, chép SHA-256
        page.goto(BASE + '/p/desktop-pet/'); page.wait_for_load_state('load')
        crumb = page.locator('nav.crumb')
        check(f'Pha 4 breadcrumb: Trang chủ / Windows / Desktop Pet [{scheme}]', crumb.is_visible() and crumb.locator('li').all_inner_texts() == ['Trang chủ', 'Windows', 'Desktop Pet'] and crumb.locator('[aria-current="page"]').count() == 1, str(crumb.locator('li').all_inner_texts()))
        btn = page.locator('.copy-sha')
        check(f'Pha 4 nút chép SHA-256 hiện khi có JS [{scheme}]', btn.is_visible())
        page_checks(page, '/p/desktop-pet (breadcrumb, nút SHA)', scheme)
        if scheme == 'light':
            if ENGINE == 'chromium': ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE)
            btn.click(); page.wait_for_timeout(200)
            said = btn.locator('[aria-live]').inner_text()
            check('Pha 4 chép SHA-256: phản hồi ngay ("Đã chép" hoặc đã chọn sẵn)', said == 'Đã chép' or said.startswith('Đã chọn'), said)
            if ENGINE == 'chromium':
                check('Pha 4 clipboard chứa đúng SHA-256', page.evaluate('navigator.clipboard.readText()') == 'a' * 64)
            page.wait_for_timeout(2300)
            check('Pha 4 nhãn nút tự về sau 2 giây', btn.locator('[aria-live]').inner_text() == 'Chép SHA-256', btn.locator('[aria-live]').inner_text())
            # Chuyển trang thật (bấm link, không goto) rồi Back: View Transition không được để lại lỗi console (Edge)
            page.goto(BASE + '/'); page.wait_for_load_state('load')
            page.locator('.grid.bento > .card:not(.dup) h3 a').first.click(); page.wait_for_load_state('load'); page.wait_for_timeout(700)
            page.go_back(); page.wait_for_load_state('load'); page.wait_for_timeout(700)
        check(f'Pha 4 không lỗi JS/console (lọc, chip, chuyển trang + Back) [{scheme}]', not errs, '; '.join(errs[:3]))
        ctx.close()
    # Chia sẻ khi không có Web Share: chép link, nhãn tự về; Clipboard bị chặn => bôi chọn ô link
    ctx = new_ctx(browser, viewport={'width': 390, 'height': 800})
    ctx.add_init_script("delete Navigator.prototype.share; Object.defineProperty(navigator, 'clipboard', { get: () => ({ writeText: () => Promise.reject(new Error('chặn')) }) });")
    page = ctx.new_page(); page.goto(BASE + '/p/happy-meal/'); page.wait_for_load_state('load')
    sb = page.locator('.share-btn'); label = sb.inner_text()
    sb.click(); page.wait_for_timeout(200)
    sel = page.evaluate("(() => { const i = document.getElementById('share-url'); return document.activeElement === i && i.selectionEnd - i.selectionStart === i.value.length; })()")
    check('Pha 4 chia sẻ: Clipboard bị chặn => bôi chọn link + báo nhấn Ctrl+C', sel and 'Ctrl+C' in sb.inner_text(), sb.inner_text())
    page.wait_for_timeout(2300)
    check('Pha 4 chia sẻ: nhãn tự về sau 2 giây', sb.inner_text() == label, sb.inner_text())
    ctx.close()
    # Tắt JS: không nút chép SHA / chip nút vô tác dụng; breadcrumb vẫn là link thật
    ctx = new_ctx(browser, java_script_enabled=False, viewport={'width': 390, 'height': 800})
    page = ctx.new_page(); page.goto(BASE + '/p/desktop-pet/')
    check('Pha 4 tắt JS: nút chép SHA ẩn, breadcrumb là link', not page.locator('.copy-sha').is_visible() and page.locator('nav.crumb a').count() == 2)
    page.goto(BASE + '/')
    check('Pha 4 tắt JS: chip công nghệ là chữ, không thành nút', page.locator('.chip-q').count() == 0 and page.locator('.about .chips li[data-q]').count() >= 2)
    ctx.close()

def run_bento_poster(browser):
    # M9.6: banner Nổi bật kiểu poster, lưới bento (đang lọc => cột đều), ánh nền theo tông thẻ
    ctx = new_ctx(browser, viewport={'width': 1280, 'height': 800})
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '/'); page.wait_for_load_state('load')
    WIDTHS = "[...document.querySelectorAll('.grid.bento > .card')].filter(c => !c.hidden).map(c => Math.round(c.getBoundingClientRect().width))"
    # offset* (bố cục) chứ không getBoundingClientRect: thẻ đang trượt vào (hiện dần) không làm lệch hàng
    ROWS_FULL = """(() => { const g = document.querySelector('.grid.bento'), right = g.offsetLeft + g.offsetWidth, m = {};
      for (const c of g.children) { if (c.hidden || !c.offsetParent) continue; m[c.offsetTop] = Math.max(m[c.offsetTop] || 0, c.offsetLeft + c.offsetWidth); }
      return Object.values(m).every(v => Math.abs(v - right) <= 1.5); })()"""
    check('bento: mọi hàng kín, không lỗ', page.evaluate(ROWS_FULL))
    sz = page.evaluate("Object.fromEntries(['b-l', 'b-s'].map(k => [k, [...document.querySelectorAll('.grid.bento > .' + k)].filter(c => c.offsetParent).map(c => c.offsetWidth)]))")
    check('bento: thẻ lớn rộng hơn thẻ nhỏ (khi có cả hai)', not (sz['b-l'] and sz['b-s']) or min(sz['b-l']) > max(sz['b-s']) * 1.3, str(sz))
    hit = page.evaluate("""(() => { const el = document.querySelector('.grid.bento > .card:not(.dup) .badge'); el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect();
      const e = document.elementFromPoint(b.left + 4, b.top + b.height / 2); return !!(e && e.closest('a')); })()""")
    check('bấm vào nhãn trong thẻ cũng mở sản phẩm', hit)
    if page.locator('.card.poster').count():
        p = page.locator('.card.poster')
        p.scroll_into_view_if_needed()
        check('banner Nổi bật: một link, nút hình ẩn khỏi trình đọc màn hình', p.locator('a').count() == 1 and p.locator('.btn[aria-hidden="true"]').count() == 1)
        hit = page.evaluate("""(() => { const el = document.querySelector('.poster .btn'); el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect();
          const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e && e.closest('a') ? e.closest('a').getAttribute('href') : ''; })()""")
        check('bấm "Xem chi tiết" trên banner => link sản phẩm', '/p/' in hit, hit)
        check('banner: nền ảnh mờ chỉ trang trí', page.locator('.poster-bg[aria-hidden="true"]').count() == p.locator('.poster-bg').count())
    page.locator('#q').fill('thu cung'); wait_until(page, "() => document.querySelector('.grid.bento').classList.contains('flat') && !document.documentElement.classList.contains('vt-local')")
    check('đang lọc => lưới đều (.flat), thẻ không giãn', page.evaluate("document.querySelector('.grid.bento').classList.contains('flat')") and page.evaluate(WIDTHS)[0] < 420, str(page.evaluate(WIDTHS)))
    page.locator('#q').fill(''); wait_until(page, "() => !document.querySelector('.grid.bento').classList.contains('flat') && !document.documentElement.classList.contains('vt-local')")
    check('hết lọc => bento trở lại, hàng vẫn kín', not page.evaluate("document.querySelector('.grid.bento').classList.contains('flat')") and page.evaluate(ROWS_FULL))
    amb = "getComputedStyle(document.querySelector('.cosmos')).getPropertyValue('--amb').replace(/\\s/g, '')"
    page.focus('.grid.bento > .card:not(.dup) h3 a'); page.wait_for_timeout(1000)
    check('focus thẻ => ánh nền ửng theo tông', not page.evaluate(amb).endswith(',0)'), page.evaluate(amb))
    check('không lỗi JS (bento, banner, ánh nền)', not errs, '; '.join(errs[:3]))
    ctx.close()
    ctx = new_ctx(browser, viewport={'width': 390, 'height': 800})
    page = ctx.new_page(); page.goto(BASE + '/'); page.wait_for_load_state('load')
    check('mobile: trang chủ (banner + bento) không tràn ngang', page.evaluate(OVERFLOW) <= 1)
    ctx.close()

def run_slow_and_nojs(browser):
    # Q18 mạng chậm (~3G): CTA vẫn là link thật, dùng được trước khi JS tải xong.
    ctx = new_ctx(browser, viewport={'width': 360, 'height': 740})
    page = ctx.new_page()
    if ENGINE == 'chromium':  # CDP chỉ có ở Chromium; engine khác vẫn bị làm chậm public.js bên dưới
        cdp = ctx.new_cdp_session(page)
        cdp.send('Network.enable')
        cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 400, 'downloadThroughput': 50 * 1024, 'uploadThroughput': 20 * 1024})
    # Giữ script defer (kể cả ?v=...) đến khi đo xong HTML. DOMContentLoaded đã quá muộn.
    pending = []
    ctx.route(BASE + '/public.js*', lambda route: pending.append(route))
    page.add_init_script("""Object.defineProperties(navigator, {
        platform: {value:'Linux x86_64'}, userAgentData: {value:{platform:'Linux'}}
    })""")
    page.goto(BASE + '/p/desktop-pet/', wait_until='commit')
    page.wait_for_selector('.p-hero .btn.primary')
    href = page.locator('.p-hero .btn.primary').get_attribute('href')
    check('Q18 CTA có trước khi JS tải', len(pending) == 1 and href == 'https://dl.example.org/pet-1.0.exe', str(href))
    size = page.evaluate("document.documentElement.outerHTML.length")
    check('Q18 HTML trang chi tiết gọn (< 40 KB)', size < 40_000, f'{size} B')
    for route in pending:
        route.continue_()
    page.wait_for_load_state('load')
    href = page.locator('.p-hero .btn.primary').get_attribute('href')
    check('Q18 Linux ưu tiên ví dụ sau khi JS tải', href == '#sample', str(href))
    check('Q18 nút đổi vai trò vẫn đủ tương phản', not page.evaluate(CONTRAST))
    ctx.close()
    # Tắt JS: lightbox :target và CTA vẫn dùng được
    ctx = new_ctx(browser, java_script_enabled=False, viewport={'width': 390, 'height': 800})
    page = ctx.new_page(); page.goto(BASE + '/p/happy-meal/')
    page.click('#thumb-1'); check('tắt JS: lightbox mở bằng :target', page.locator('#anh-1').is_visible())
    page.click('#anh-1 .lb-close'); check('tắt JS: đóng lightbox', not page.locator('#anh-1').is_visible())
    check('tắt JS: video là link tới nguồn', page.locator('a.video-poster').get_attribute('href').startswith('https://www.youtube.com/watch?v='))
    page.evaluate("scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })")
    y_nojs = page.evaluate('window.scrollY')
    page.locator('a.to-top').click()
    wait_until(page, '() => window.scrollY <= 5', ms=4000)
    check('tắt JS: nút Về đầu trang vẫn cuộn về đầu trang', y_nojs > 200 and page.evaluate('window.scrollY') <= 5, f'before={y_nojs} after={page.evaluate("window.scrollY")}')
    ctx.close()

ADMIN_TABS = ['overview', 'kanban', 'roadmap', 'agents', 'repos', 'quality', 'docs', 'studio', 'releases', 'profile', 'insights', 'activity', 'settings']

def run_admin(browser):
    for scheme in ['light', 'dark']:
        for w in [360, 768, 1440]:
            ctx = new_ctx(browser, viewport={'width': w, 'height': 800}, color_scheme=scheme)
            page = ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.goto(BASE + '/admin')
            page.fill('#token', 'devorbit-owner-token'); page.press('#token', 'Enter')
            page.wait_for_selector('#mainView:not([hidden])')
            if w == 360 and scheme == 'light':
                # Pha 1: phiên nằm trong cookie HttpOnly — JS không đọc được, không còn token trong localStorage; tải lại vẫn đăng nhập.
                ck = [c for c in ctx.cookies() if c['name'] == 'devorbit_session']
                check('Pha 1 cookie phiên HttpOnly + SameSite=Lax', len(ck) == 1 and ck[0]['httpOnly'] and ck[0]['sameSite'] == 'Lax', str(ck and {k: ck[0][k] for k in ('httpOnly', 'sameSite', 'path')}))
                check('Pha 1 JS không thấy token (document.cookie, localStorage)', page.evaluate("!document.cookie.includes('devorbit_session') && !Object.keys(localStorage).some(k => /token/i.test(k) || /devorbit-owner-token/.test(localStorage.getItem(k)))"))
                page.reload(); page.wait_for_selector('#mainView:not([hidden])', timeout=5000)
                check('Pha 1 tải lại vẫn đăng nhập nhờ cookie', page.locator('#mainView').is_visible())
            if scheme == 'dark' and page.evaluate("document.documentElement.dataset.theme") != 'dark':
                page.click('#themeBtn')
            for tab in ADMIN_TABS:
                page.click(f'[data-tab={tab}]'); wait_until(page, f"document.getElementById('tab-{tab}').dataset.ready === '1'"); page.wait_for_timeout(100)
                page_checks(page, f'admin/{tab} @{w}', scheme)
                if w == 360 and scheme == 'light':
                    n = page.evaluate(NAMES); check(f'admin/{tab} tên truy cập', not n, '; '.join(n))
            check(f'admin không lỗi JS @{w} [{scheme}]', not errs, '; '.join(errs[:3]))
            if w == 1440 and scheme == 'light':
                seen, bad = focus_walk(page, 25)
                check('admin focus nhìn thấy', seen >= 8 and not bad, f'{seen}; thiếu {bad}')
            ctx.close()

def admin_page(browser):
    ctx = new_ctx(browser, viewport={'width': 1280, 'height': 900})
    page = ctx.new_page(); page.goto(BASE + '/admin')
    page.fill('#token', 'devorbit-owner-token'); page.press('#token', 'Enter')
    page.wait_for_selector('#mainView:not([hidden])')
    page.click('[data-tab=studio]'); page.wait_for_selector('#draftPick')
    return ctx, page

def pick(page, did):
    # như người dùng: gõ/chọn rồi rời ô => đúng một sự kiện change
    page.select_option('#draftPick', '')  # đang chọn đúng id => bỏ chọn trước, nếu không sẽ không có change
    with page.expect_response(lambda r: r.url.endswith('/api/admin/drafts/' + did) and r.request.method == 'GET'):
        page.select_option('#draftPick', did)
    page.wait_for_selector('#editor:not([hidden])'); page.wait_for_timeout(150)

def flash_text(page):
    page.wait_for_selector('#flash:not([hidden])', timeout=5000); t = page.inner_text('#flash')
    page.evaluate("document.getElementById('flash').hidden = true"); return t

def run_admin_conflict_offline(browser):
    # Q09: hai máy sửa cùng bản nháp + mất mạng lúc lưu => trạng thái rõ, khôi phục được, không ghi đè âm thầm.
    (ca, a), (cb, b) = admin_page(browser), admin_page(browser)
    tok = ca.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'}).json()['sessionId']
    H = {'authorization': 'Bearer ' + tok}
    did = next(d['id'] for d in ca.request.get(BASE + '/api/admin/drafts', headers=H).json() if d['slug'] == 'desktop-pet')
    summary = lambda: ca.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H).json()['content']['summary']
    pick(a, did); pick(b, did)
    a.fill('#eSummary', 'Từ máy A'); a.click('#saveDraft')
    check('Q09 máy A lưu được', 'Đã lưu' in flash_text(a))
    b.fill('#eSummary', 'Từ máy B'); b.click('#saveDraft')
    t = flash_text(b)
    check('Q09 máy B (bản cũ) bị chặn, báo rõ', 'sửa ở nơi khác' in t, t)
    check('Q09 máy chủ giữ bản A (không ghi đè âm thầm)', summary() == 'Từ máy A', summary())
    b.click('#approveDraft'); t = flash_text(b)
    check('Q09 máy B không duyệt nhầm bản chưa xem (409)', 'Revision' not in t, t)
    pick(b, did)
    check('Q09 máy B thấy bản A + thanh khôi phục', b.input_value('#eSummary') == 'Từ máy A' and b.locator('#restoreBar').is_visible())
    b.click('#doRestore')
    check('Q09 khôi phục nội dung máy B vào ô sửa', b.input_value('#eSummary') == 'Từ máy B')
    # Mất mạng lúc lưu
    pick(a, did)
    ca.set_offline(True); a.evaluate("dispatchEvent(new Event('offline'))")
    check('Q09 banner mất mạng hiện', a.locator('#netStatus').is_visible())
    a.fill('#eSummary', 'Sửa lúc mất mạng'); a.click('#saveDraft'); t = flash_text(a)
    check('Q09 lưu khi mất mạng: báo CHƯA lưu', 'CHƯA lưu' in t, t)
    check('Q09 nội dung vẫn còn trong ô', a.input_value('#eSummary') == 'Sửa lúc mất mạng')
    ca.set_offline(False); a.evaluate("dispatchEvent(new Event('online'))")
    check('Q09 có mạng lại: banner ẩn', not a.locator('#netStatus').is_visible())
    a.click('#saveDraft'); t = flash_text(a)
    check('Q09 bấm lại khi có mạng: lưu được', 'Đã lưu' in t and summary() == 'Sửa lúc mất mạng', t)
    check('Q09 lưu xong xóa bản sao lưu', a.evaluate(f"localStorage.getItem('devorbit:draft:{did}')") is None)
    b.click('#logoutBtn'); b.wait_for_selector('#loginView:not([hidden])')
    check('đăng xuất xóa bản sao lưu cục bộ', b.evaluate("Object.keys(localStorage).filter(k => k.startsWith('devorbit:')).length") == 0)
    ca.close(); cb.close()

def run_kanban_nav(browser):
    # Q06: bàn phím + cảm ứng, lọc lỗi, chuyển ý tưởng, giữ trạng thái qua tải lại. Q19: link sâu, refresh, Back, số khớp.
    ctx = new_ctx(browser, viewport={'width': 1280, 'height': 900})
    tok = ctx.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'}).json()['sessionId']
    H = {'authorization': 'Bearer ' + tok}
    for t, labels in [('Lỗi lọc khu vực', ['bug']), ('Việc thường kiểm bàn phím', []), ('Việc chạm cảm ứng', [])]:
        r = ctx.request.post(BASE + '/api/admin/projects/p-happy/items', headers=H, data={'title': t, 'weight': 1, 'labels': labels})
        check(f'tạo việc mẫu {t}', r.ok, str(r.status))
    items = lambda: {i['title']: i for col in ctx.request.get(BASE + '/api/admin/projects/p-happy/items', headers=H).json()['board'] for i in col['items']}
    # Đăng nhập qua API đã đặt cookie phiên (HttpOnly) vào context — xóa để trang bắt đầu ở màn đăng nhập (vẫn dùng Bearer cho API).
    ctx.clear_cookies()
    page = ctx.new_page()
    page.goto(BASE + '/admin#/kanban?p=p-happy')
    page.fill('#token', 'devorbit-owner-token'); page.press('#token', 'Enter')
    page.wait_for_selector('#board')
    check('Q19 link sâu sau đăng nhập mở đúng tab Kanban', page.get_attribute('[data-tab=kanban]', 'aria-selected') == 'true')
    total = page.locator('.card-item').count()
    page.fill('#kFilter', 'loc khu vuc'); page.press('#kFilter', 'Enter'); page.wait_for_timeout(400)
    titles = page.locator('.card-item b').all_inner_texts()
    check('Q06 lọc không dấu "loc khu vuc" ra "Lỗi lọc khu vực"', titles == ['Lỗi lọc khu vực'], str(titles))
    check('Q19 số hiện khớp danh sách lọc', f'Đang hiện 1/{total}' in page.inner_text('#tab-kanban'))
    check('Q19 bộ lọc nằm trên URL', 'q=loc' in page.url, page.url)
    page.reload(); page.wait_for_selector('#board'); page.wait_for_timeout(300)
    check('Q06/Q19 tải lại giữ tab + dự án + bộ lọc', page.locator('.card-item').count() == 1 and page.input_value('#kFilter') == 'loc khu vuc')
    page.fill('#kFilter', ''); page.press('#kFilter', 'Enter'); page.wait_for_timeout(300)
    page.check('#kBugs'); page.wait_for_timeout(400)
    bugs = page.locator('.card-item b').all_inner_texts()
    check('Q06 "Chỉ lỗi" chỉ còn việc gắn nhãn bug', 'Lỗi lọc khu vực' in bugs and 'Việc thường kiểm bàn phím' not in bugs, str(bugs))
    page.uncheck('#kBugs'); page.wait_for_timeout(400)
    # Bàn phím: Shift+→ chuyển cột, focus ở lại thẻ
    card = page.locator('.card-item', has_text='Việc thường kiểm bàn phím')
    card.focus(); page.keyboard.press('Shift+ArrowRight'); page.wait_for_timeout(600)
    check('Q06 Shift+→ chuyển todo → doing', items()['Việc thường kiểm bàn phím']['state'] == 'doing', items()['Việc thường kiểm bàn phím']['state'])
    check('Q06 focus vẫn ở thẻ vừa chuyển', 'Việc thường kiểm bàn phím' in page.evaluate("document.activeElement.textContent"))
    # Ý tưởng → backlog (Pha 5: ý tưởng nằm ở tab Lộ trình)
    page.click('[data-tab=roadmap]'); page.wait_for_selector('#ideaTitle')
    page.fill('#ideaTitle', 'Ý tưởng chuyển backlog'); page.click('#ideaAdd'); page.wait_for_timeout(400)
    page.locator('li', has_text='Ý tưởng chuyển backlog').locator('button').click(); page.wait_for_timeout(500)
    check('Q06 ý tưởng vào backlog thành 1 việc todo', items().get('Ý tưởng chuyển backlog', {}).get('state') == 'todo')
    check('Q06 nút "Vào backlog" ẩn sau khi chuyển', page.locator('li', has_text='Ý tưởng chuyển backlog').locator('button').count() == 0)
    # Back/Forward giữa các tab
    page.click('[data-tab=kanban]'); page.wait_for_selector('#board')
    page.click('[data-tab=studio]'); page.wait_for_timeout(300)
    page.go_back(); page.wait_for_timeout(400)
    check('Q19 Back quay về Kanban', page.get_attribute('[data-tab=kanban]', 'aria-selected') == 'true' and 'p=p-happy' in page.url, page.url)
    # Q19: số trên dashboard khớp danh sách
    ov = ctx.request.get(BASE + '/api/admin/overview', headers=H).json()
    blocked = 0
    for pr in ctx.request.get(BASE + '/api/admin/projects', headers=H).json()['projects']:
        blocked += sum(len(c['items']) for c in ctx.request.get(f"{BASE}/api/admin/projects/{pr['id']}/items", headers=H).json()['board'] if c['state'] == 'blocked')
    check('Q19 KPI "Bị chặn" = tổng cột blocked', ov['counts']['blocked'] == blocked, f"{ov['counts']['blocked']} vs {blocked}")
    page.click('[data-tab=overview]'); page.wait_for_timeout(400)
    check('Q19 KPI hiển thị đúng số', page.locator('.kpi', has_text='Bị chặn').locator('b').inner_text() == str(blocked))
    # Cảm ứng: ô "Chuyển sang" trên thẻ
    m = new_ctx(browser, viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    pg = m.new_page(); pg.goto(BASE + '/admin#/kanban?p=p-happy')
    pg.fill('#token', 'devorbit-owner-token'); pg.press('#token', 'Enter'); pg.wait_for_selector('#board')
    pg.locator('.card-item', has_text='Việc chạm cảm ứng').locator('select.move').select_option('review'); pg.wait_for_timeout(600)
    check('Q06 cảm ứng: chuyển sang review bằng ô chọn', items()['Việc chạm cảm ứng']['state'] == 'review', items()['Việc chạm cảm ứng']['state'])
    check('Q06 Kanban mobile không tràn trang', pg.evaluate(OVERFLOW) <= 1, str(pg.evaluate(OVERFLOW)))
    m.close()
    # Pha 2: repo thiếu quyền (mock desktop-pet: Checks + Dependabot) => Quality nói rõ "Chưa có dữ liệu (thiếu quyền …)",
    # tab Repo gắn nhãn THIẾU QUYỀN — không bao giờ hiện "không có cảnh báo".
    job = ctx.request.post(BASE + '/api/admin/repos/r-pet/sync', headers=H).json()['jobId']
    for _ in range(100):
        if ctx.request.get(BASE + '/api/admin/jobs/' + job, headers=H).json()['state'] not in ('queued', 'running', 'retrying'): break
        page.wait_for_timeout(50)
    page.goto(BASE + '/admin#/quality?p=p-pet'); page.wait_for_selector('[data-coverage=alerts]', timeout=5000)
    qt = page.inner_text('#tab-quality')
    check('Pha 2 Quality: thiếu quyền => "Chưa có dữ liệu (thiếu quyền Dependabot alerts …)"', 'Chưa có dữ liệu (thiếu quyền Dependabot alerts' in qt and 'Không có cảnh báo' not in qt, qt[:300])
    check('Pha 2 Quality: gate CHƯA ĐẠT vì thiếu quyền', 'CHƯA ĐẠT' in qt and 'Thiếu quyền' in qt)
    page_checks(page, 'admin/quality thiếu quyền @1280', 'light')
    page.click('[data-tab=repos]'); page.wait_for_selector('#tab-repos table')
    check('Pha 2 Repo: nhãn THIẾU QUYỀN + bảng job gần đây', 'THIẾU QUYỀN' in page.inner_text('#tab-repos') and 'Job đồng bộ gần đây' in page.inner_text('#tab-repos'))
    ctx.close()

def run_studio_race(browser):
    # Hồi quy (CI đỏ ở 26dd382): chọn bản nháp A rồi đổi ngay sang B khi A còn đang tải => không lỗi JS, editor hiện B.
    ctx = new_ctx(browser, viewport={'width': 1440, 'height': 900})
    ctx.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'})
    drafts = ctx.request.get(BASE + '/api/admin/drafts').json()
    a, b = drafts[0], drafts[1]
    # Làm chậm phản hồi của A ngay trong trang (route + sleep sẽ chặn luồng điều khiển Playwright).
    ctx.add_init_script("""(() => { const f = window.fetch; window.fetch = (u, o) => String(u).endsWith('/api/admin/drafts/%s')
      ? new Promise(r => setTimeout(r, 700)).then(() => f(u, o)) : f(u, o); })()""" % a['id'])
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '/admin#/studio'); page.wait_for_selector('#draftPick')
    page.select_option('#draftPick', a['id'])
    with page.expect_response(lambda r: r.url.endswith('/api/admin/drafts/' + a['id'])):  # chờ đúng phản hồi chậm của A về
        page.select_option('#draftPick', b['id'])
    page.wait_for_selector('#edH')
    check('Studio đổi bản nháp khi bản trước còn đang tải: không lỗi JS, editor là bản sau', not errs and b['slug'] in page.inner_text('#edH'),
          '; '.join(errs)[:200] + ' | ' + page.inner_text('#edH')[:80])
    ctx.close()


def run_pha7_matrix(browser):
    # Pha 7 (nghiệm thu Q16): mọi bề rộng × sáng/tối với giảm chuyển động (VI + EN) và tắt JS; Admin đủ 7 bề rộng; forced-colors.
    ANIM = "document.getAnimations().filter(a => a.playState === 'running' && (a.effect && a.effect.getComputedTiming().duration || 0) > 50).length"
    for scheme in ['light', 'dark']:
        for w in WIDTHS:
            ctx = new_ctx(browser, viewport={'width': w, 'height': 800}, color_scheme=scheme, reduced_motion='reduce', device_scale_factor=2 if w == 640 else 1)
            page = ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            for path in ['/en/', '/en/p/happy-meal/']:
                r = page.goto(BASE + path); page.wait_for_load_state('load')
                check(f'Pha 7 {path} 200 @{w}', r.status == 200, str(r.status))
                page_checks(page, f'Pha 7 giảm chuyển động {path} @{w}', scheme)
                check(f'Pha 7 giảm chuyển động: không animation chạy {path} @{w} [{scheme}]', page.evaluate(ANIM) == 0, str(page.evaluate(ANIM)))
                check(f'Pha 7 {path} là tiếng Anh @{w}', page.evaluate("document.documentElement.lang") == 'en')
            check(f'Pha 7 không lỗi JS (giảm chuyển động) @{w} [{scheme}]', not errs, '; '.join(errs[:3]))
            ctx.close()
            ctx = new_ctx(browser, java_script_enabled=False, viewport={'width': w, 'height': 800}, color_scheme=scheme)
            page = ctx.new_page()
            for path in ['/', '/p/happy-meal/', '/en/']:
                page.goto(BASE + path); page.wait_for_load_state('load')
                page_checks(page, f'Pha 7 tắt JS {path} @{w}', scheme)
                ok = page.locator('h1').first.is_visible() and len(page.inner_text('main')) > 80
                check(f'Pha 7 tắt JS {path} đọc được (h1 + nội dung) @{w} [{scheme}]', ok)
            ctx.close()
    # Đăng nhập MỘT lần rồi dùng lại phiên (cookie) — không vượt giới hạn 20 lần đăng nhập/phút của server.
    lc = new_ctx(browser)
    lc.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'})
    state = lc.storage_state(); lc.close()
    for scheme in ['light', 'dark']:
        for w in [320, 390, 640, 1024]:
            ctx = new_ctx(browser, viewport={'width': w, 'height': 800}, color_scheme=scheme, device_scale_factor=2 if w == 640 else 1, storage_state=state)
            page = ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            for tab in ['overview', 'kanban', 'studio', 'settings']:
                page.goto(BASE + '/admin#/' + tab); page.wait_for_selector('#mainView:not([hidden])')
                page.wait_for_selector(f'#tab-{tab} > *'); page.wait_for_timeout(100)
                page_checks(page, f'Pha 7 Admin {tab} @{w}', scheme)
            check(f'Pha 7 Admin không lỗi JS @{w} [{scheme}]', not errs, '; '.join(errs[:3]))
            ctx.close()
    if browser.browser_type.name == 'chromium':
        ctx = new_ctx(browser, viewport={'width': 390, 'height': 800}, forced_colors='active')
        page = ctx.new_page()
        for path in ['/', '/p/happy-meal/']:
            page.goto(BASE + path); page.wait_for_load_state('load')
            check(f'Pha 7 forced-colors {path}: không tràn ngang, đọc được', page.evaluate(OVERFLOW) <= 1 and page.locator('h1').first.is_visible()
                  and page.evaluate("matchMedia('(forced-colors: active)').matches"))
        ctx.close()


def run_pha6(browser):
    # Pha 6: khối cảnh báo vận hành ở Tổng quan + Cài đặt (thẻ Sức khỏe hệ thống), /healthz tối giản; không tràn ngang @360.
    hz = browser.new_context().request.get(BASE + '/healthz')
    check('Pha 6 /healthz 200, chỉ ok/db/schemaOk/at', hz.status == 200 and sorted(hz.json().keys()) == ['at', 'db', 'ok', 'schemaOk'], hz.text()[:120])
    for width in (1440, 360):
        ctx = new_ctx(browser, viewport={'width': width, 'height': 900})
        tok = ctx.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'}).json()['sessionId']
        h = ctx.request.get(BASE + '/api/admin/health', headers={'authorization': 'Bearer ' + tok}).json()
        page = ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(BASE + '/admin#/overview'); page.wait_for_selector('#tab-overview .alerts')
        n = page.locator('#tab-overview .alert-item').count()
        check(f'Pha 6 Tổng quan hiện đúng số cảnh báo từ /health @{width}', n == len(h['alerts']), f'{n} vs {len(h["alerts"])}')
        if h['alerts']:
            first = h['alerts'][0]
            check(f'Pha 6 cảnh báo có mức + cách xử lý @{width}', page.locator(f'#tab-overview [data-alert="{first["id"]}"] .badge').count() == 1
                  and 'Cách xử lý' in page.inner_text(f'#tab-overview [data-alert="{first["id"]}"]'))
        check(f'Pha 6 Tổng quan không tràn ngang @{width}', page.evaluate(OVERFLOW) <= 0, str(page.evaluate(OVERFLOW)))
        page.goto(BASE + '/admin#/settings'); page.wait_for_selector('#tab-settings h2:has-text("Sức khỏe hệ thống")')
        txt = page.inner_text('#tab-settings')
        check(f'Pha 6 Cài đặt có sức khỏe DB/schema/staging + lệnh backup-copy @{width}', 'schema v' in txt and 'Staging' in txt and 'backup-copy' in txt and page.locator('#tab-settings .alerts').count() == 1)
        check(f'Pha 6 Cài đặt không tràn ngang @{width}', page.evaluate(OVERFLOW) <= 0, str(page.evaluate(OVERFLOW)))
        check(f'Pha 6 không lỗi JS @{width}', not errs, '; '.join(errs)[:200])
        ctx.close()


def run_pha5(browser):
    # Pha 5: App Shell, theme riêng, hộp thoại Kanban (Esc = không gửi), đóng lỗi, Studio đủ trường + xóa nháp.
    ctx = new_ctx(browser, viewport={'width': 1440, 'height': 900}, color_scheme='light')
    tok = ctx.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'}).json()['sessionId']
    H = {'authorization': 'Bearer ' + tok}
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '/'); page.evaluate("localStorage.setItem('devorbit-theme', 'dark')")
    page.goto(BASE + '/admin#/overview'); page.wait_for_selector('#mainView:not([hidden])')
    check('Pha 5 theme admin không đọc devorbit-theme của trang công khai', page.evaluate("document.documentElement.dataset.theme") == 'light')
    page.click('#themeBtn')
    check('Pha 5 đổi theme ghi devorbit-admin-theme, giữ nguyên devorbit-theme',
          page.evaluate("[document.documentElement.dataset.theme, localStorage.getItem('devorbit-admin-theme'), localStorage.getItem('devorbit-theme')]") == ['dark', 'dark', 'dark'])
    page.click('#themeBtn')
    check('Pha 5 không còn emoji ở điều hướng', not any(ch in page.inner_text('.top') + page.inner_text('.side') for ch in '◉◐🚫✅'))
    side = page.evaluate("(() => { const r = document.querySelector('.side').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()")
    check('Pha 5 sidebar cố định bên trái @1440', 200 <= side[0] <= 260 and side[1] > 600, str(side))
    # KPI bấm => lọc danh sách dự án
    page.locator('.kpi', has_text='Bị chặn').click(); page.wait_for_timeout(150)
    check('Pha 5 KPI lọc dự án (aria-pressed + chỉ dự án có việc bị chặn)', page.get_attribute('[data-kpi=blocked]', 'aria-pressed') == 'true'
          and page.locator('#ovList .proj').count() >= 1 and 'f=blocked' in page.url, page.url)
    page.fill('#ovQ', 'happy meal'); page.wait_for_timeout(400)
    check('Pha 5 tìm dự án không dấu + kết hợp bộ lọc KPI', page.locator('#ovList .proj').count() == 0, page.inner_text('#ovCount'))
    page.locator('.kpi', has_text='Bị chặn').click(); page.wait_for_timeout(150)
    check('Pha 5 bỏ lọc KPI', page.locator('#ovList .proj').count() == 1 and 'Happy Meal' in page.inner_text('#ovList'))
    # Kanban: chuyển sang blocked mở <dialog>; Esc hủy => không gửi PATCH
    item = lambda iid: next(i for c in ctx.request.get(BASE + '/api/admin/projects/p-happy/items', headers=H).json()['board'] for i in c['items'] if i['id'] == iid)
    page.goto(BASE + '/admin#/kanban?p=p-happy'); page.wait_for_selector('#board')
    patches = []
    page.on('request', lambda r: patches.append(r.url) if r.method == 'PATCH' else None)
    page.locator('.card-item[data-id=i-3] select.move').select_option('blocked')
    page.wait_for_selector('#dlg[open]')
    check('Pha 5 hộp thoại có nhãn + focus ở ô lý do', page.evaluate("document.activeElement.id") == 'dlg-blockedReason' and page.locator('label[for=dlg-blockedReason]').count() == 1)
    page.keyboard.press('Escape'); page.wait_for_timeout(300)
    check('Pha 5 Esc hủy hẳn: không PATCH, thẻ giữ todo, ô chọn trả về todo', not patches and item('i-3')['state'] == 'todo'
          and page.locator('.card-item[data-id=i-3] select.move').input_value() == 'todo', str(patches))
    page.locator('.card-item[data-id=i-3] select.move').select_option('blocked'); page.wait_for_selector('#dlg[open]')
    page.click('#dlg button[type=submit]')
    check('Pha 5 thiếu lý do => báo lỗi tại ô, không gửi', page.locator('#dlg-blockedReason-e').is_visible() and not patches)
    page.fill('#dlg-blockedReason', 'Chờ API bản đồ'); page.click('#dlg button[type=submit]'); page.wait_for_timeout(600)
    it = item('i-3')
    check('Pha 5 chặn với lý do thật (không có lý do mặc định)', it['state'] == 'blocked' and it['blocked_reason'] == 'Chờ API bản đồ', str(it.get('blocked_reason')))
    # Chất lượng: đóng lỗi bằng PATCH /bugs/:id + If-Match
    page.goto(BASE + '/admin#/quality?p=p-happy'); page.wait_for_selector('#newBugTitle')
    page.fill('#newBugTitle', 'Lỗi Pha 5 cần đóng'); page.click('#newBug'); page.wait_for_selector('tr:has-text("Lỗi Pha 5 cần đóng")')
    page.locator('tr', has_text='Lỗi Pha 5 cần đóng').locator('[data-fixbug]').click(); page.wait_for_selector('#dlg[open]')
    page.fill('#dlg-fixSha', 'xyz'); page.fill('#dlg-regressionCheck', 'tests/pha5.test.js'); page.click('#dlg button[type=submit]')
    check('Pha 5 SHA sai định dạng bị chặn', page.locator('#dlg-fixSha-e').is_visible())
    page.fill('#dlg-fixSha', 'abc1234'); page.click('#dlg button[type=submit]'); page.wait_for_timeout(600)
    bug = next(b for b in ctx.request.get(BASE + '/api/admin/projects/p-happy/bugs', headers=H).json() if b['title'] == 'Lỗi Pha 5 cần đóng')
    check('Pha 5 đóng lỗi: state closed + fix_sha + regression_check', bug['state'] == 'closed' and bug['fix_sha'] == 'abc1234' and bug['regression_check'] == 'tests/pha5.test.js', str(bug))
    # Studio: chọn theo tên · slug · trạng thái; body giữ đoạn; sửa EN; xóa nháp
    drafts = ctx.request.get(BASE + '/api/admin/drafts', headers=H).json()
    did = next(d['id'] for d in drafts if d['slug'] == 'happy-meal')
    page.goto(BASE + '/admin#/studio'); page.wait_for_selector('#draftPick')
    opt = page.locator(f'#draftPick option[value="{did}"]').inner_text()
    check('Pha 5 chọn draft hiện Tên · slug · trạng thái', 'happy-meal' in opt and ('Đang công khai' in opt or 'Có sửa chưa duyệt' in opt), opt)
    pick(page, did)
    check('Pha 5 eBody là textarea + bộ đếm', page.evaluate("document.getElementById('eBody').tagName") == 'TEXTAREA' and '/3000' in page.inner_text('#eBody-c'))
    body = 'Đoạn một của giới thiệu.\n\nĐoạn hai sau dòng trống.'
    page.fill('#eBody', body)
    page.click('#st-en'); page.fill('#enSummary', 'English summary from Studio'); page.fill('#enFeatures', 'Feature A\nFeature B')
    page.click('#saveDraft'); t = flash_text(page)
    c = ctx.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H).json()['content']
    check('Pha 5 lưu body giữ \\n\\n', c['body'] == body, repr(c['body'])[:120] + ' ' + t)
    check('Pha 5 lưu bản dịch EN', c.get('en', {}).get('summary') == 'English summary from Studio' and c['en'].get('features') == ['Feature A', 'Feature B'], str(c.get('en'))[:200])
    check('Pha 5 không mất trường khác khi lưu', c.get('stack') and c.get('slug') == 'happy-meal', str(c.get('stack')))
    pick(page, did)
    check('Pha 5 mở lại thấy body nhiều đoạn', page.input_value('#eBody') == body)
    check('Pha 5 nút xóa bị khóa kèm lý do khi đang công khai', page.locator('#deleteDraft').is_disabled() and 'công khai' in page.inner_text('#deleteWhy'))
    r = ctx.request.post(BASE + '/api/admin/drafts', headers=H, data={'slug': 'nhap-pha5-xoa'})
    page.reload(); page.wait_for_selector('#draftPick'); pick(page, r.json()['id'])
    page.click('#deleteDraft'); page.wait_for_selector('#dlg[open]')
    page.fill('#dlg-confirm', 'sai'); page.click('#dlg button[type=submit]')
    check('Pha 5 xóa cần gõ đúng slug', page.locator('#dlg-confirm-e').is_visible())
    page.fill('#dlg-confirm', 'nhap-pha5-xoa'); page.click('#dlg button[type=submit]'); t = flash_text(page)
    check('Pha 5 xóa bản nháp qua <dialog> + If-Match', 'Đã xóa' in t and not any(d['slug'] == 'nhap-pha5-xoa' for d in ctx.request.get(BASE + '/api/admin/drafts', headers=H).json()), t)
    # Tài liệu: tạo + xem (Markdown làm sạch)
    page.goto(BASE + '/admin#/docs?p=p-happy'); page.wait_for_selector('#docNew')
    page.click('#docNew'); page.wait_for_selector('#docTitle')
    page.fill('#docTitle', 'Ghi chú phát hành'); page.fill('#docRef', 'v1.0.0'); page.fill('#docMd', '# Tiêu đề\n\n<script>alert(1)</script> **đậm**')
    page.click('#docSave'); page.wait_for_selector('.doc-view')
    check('Pha 5 tài liệu render an toàn (không <script>, có <strong>)', page.locator('.doc-view script').count() == 0 and page.locator('.doc-view strong').count() == 1)
    # Bảng lệnh nhanh Ctrl+K, biểu đồ SVG Chất lượng, Studio Split-view trực tiếp
    page.keyboard.press('Control+k'); page.wait_for_selector('#cmdDlg[open]')
    page.fill('#cmdInput', 'chat luong'); page.wait_for_timeout(150)
    page_checks(page, 'admin/cmdDlg @1440', 'light')
    page.keyboard.press('Enter'); page.wait_for_selector('.qual-charts svg')
    check('Admin Ctrl+K nhảy tới Chất lượng + có biểu đồ SVG', page.get_attribute('[data-tab=quality]', 'aria-selected') == 'true' and page.locator('.qual-charts svg').count() >= 2)
    page.goto(BASE + '/admin#/studio'); page.wait_for_selector('#draftPick'); pick(page, did)
    page.click('#toggleSplit'); page.wait_for_selector('#livePreview:not([hidden])')
    page.fill('#eName', 'Happy Meal Preview Live')
    check('Admin Studio Split-view cập nhật tức thì khi gõ', 'Happy Meal Preview Live' in page.inner_text('#livePreview') and 'CHƯA CÔNG BỐ' in page.inner_text('#livePreview'))
    page_checks(page, 'admin/studio-split @1440', 'light')
    page.click('#toggleSplit')
    # Đợt 3 Admin: tạo dự án, sửa thẻ Kanban, 3 tab mới (Phát hành, Hồ sơ, Nhật ký)
    page.goto(BASE + '/admin#/overview'); page.wait_for_selector('#newProjBtn')
    page.click('#newProjBtn'); page.wait_for_selector('#dlg[open]')
    page.fill('#dlg-name', 'Dự án Kiểm thử Đợt 3'); page.click('#dlg button[type=submit]'); page.wait_for_timeout(400)
    check('Đợt 3 Admin tạo dự án mới qua dialog', 'Dự án Kiểm thử Đợt 3' in page.inner_text('#ovList'))
    page.goto(BASE + '/admin#/kanban?p=p-happy'); page.wait_for_selector('.card-edit')
    page.locator('.card-item[data-id=i-1] .card-edit').click(); page.wait_for_selector('#dlg[open]')
    page.fill('#dlg-title', 'Thẻ i-1 đã sửa'); page.click('#dlg button[type=submit]'); page.wait_for_timeout(500)
    check('Đợt 3 Admin sửa thẻ Kanban qua dialog + If-Match', 'Thẻ i-1 đã sửa' in page.inner_text('#board'))
    page.goto(BASE + '/admin#/releases'); page.wait_for_selector('#pushCmdText')
    check('Đợt 3 tab Phát hành hiện pipeline + lệnh push thủ công', 'npm run pages -- --push' in page.inner_text('#pushCmdText'))
    page.goto(BASE + '/admin#/profile'); page.wait_for_selector('#pfTagline')
    page.fill('#pfTagline', 'Tagline mới xem trước trực tiếp'); page.wait_for_timeout(100)
    check('Đợt 3 tab Hồ sơ cập nhật xem trước trực tiếp', 'Tagline mới xem trước trực tiếp' in page.inner_text('#pfPreview'))
    page.goto(BASE + '/admin#/activity'); page.wait_for_selector('#actBody table')
    check('Đợt 3 tab Nhật ký hiện audit log + nút xuất', page.locator('#actBody tbody tr').count() >= 1 and page.locator('#actCsvBtn').is_visible())
    check('Pha 5 không lỗi JS', not errs, '; '.join(errs[:3]))
    ctx.close()
    # App Shell mobile 360: thanh điều hướng ngang, không tràn trang; dialog không tràn
    m = new_ctx(browser, viewport={'width': 360, 'height': 780}, color_scheme='dark')
    pg = m.new_page(); pg.goto(BASE + '/admin')
    pg.fill('#token', 'devorbit-owner-token'); pg.press('#token', 'Enter'); pg.wait_for_selector('#mainView:not([hidden])')
    check('Pha 5 mobile: điều hướng dạng thanh ngang', pg.evaluate("document.querySelector('.tabs').getAttribute('aria-orientation')") == 'horizontal')
    pg.goto(BASE + '/admin#/kanban?p=p-pet'); pg.wait_for_selector('#board')
    pg.locator('.card-item select.move').first.select_option('accepted'); pg.wait_for_selector('#dlg[open]')
    w = pg.evaluate("document.getElementById('dlg').getBoundingClientRect().width")
    check('Pha 5 dialog vừa màn 360', w <= 360 and pg.evaluate(OVERFLOW) <= 1, str(w))
    page_checks(pg, 'admin/dialog @360', 'dark')
    pg.keyboard.press('Escape'); m.close()

def run_orbit_daily_regression(browser):
    """Tách regression câu hỏi hằng ngày khỏi Phóng hành tinh (#orbit-lab) bằng fixture tạm trong CI."""
    owner = new_ctx(browser)
    tok = owner.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'}).json()['sessionId']
    H = {'authorization': 'Bearer ' + tok}
    temp_items = []
    ctx = None
    try:
        for slug, content in [
            ('celestia-lab', {'name': 'Celestia Lab', 'summary': 'Mô phỏng quỹ đạo trọng lực', 'platform': 'web', 'status': 'beta', 'demo': 'https://dl.example.org/celestia'}),
            ('studyos', {'name': 'StudyOS', 'summary': 'Học thẻ ghi nhớ offline', 'platform': 'web', 'status': 'released', 'demo': 'https://dl.example.org/studyos'})
        ]:
            did = owner.request.post(BASE + '/api/admin/drafts', headers=H, data={'slug': slug, 'content': content}).json()['id']
            entry = [did, None]
            temp_items.append(entry)
            rev = owner.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H).json()['revision']
            owner.request.post(f'{BASE}/api/admin/drafts/{did}/approve', headers={**H, 'if-match': str(rev)}, data={})
            live = next(x for x in owner.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H).json()['revisions'] if x['state'] == 'published')
            entry[1] = live['id']
        ctx = new_ctx(browser, viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
        ctx.add_init_script("const realNow = Date.now; Date.now = () => Date.parse(sessionStorage.qaTime || '') || realNow();")
        page = ctx.new_page()
        lib_key = 'devorbit.library.v1'
        # 1. Chỉ trả lời câu hỏi hằng ngày => giữ tiến độ qua VI/EN và recent vẫn rỗng.
        page.goto(BASE + '/labs/')
        page.evaluate("() => { localStorage.clear(); sessionStorage.qaTime = '2026-12-20T16:59:00Z'; }")
        page.reload(); page.wait_for_selector('#daily-choices button')
        page.locator('#daily-choices button').filter(has_text='hành lý').click()
        check('CI regression daily-only: trả lời đúng ở VI', page.locator('#daily-choices .correct').count() == 1)
        page.goto(BASE + '/en/labs/'); page.wait_for_selector('#daily-choices button')
        s_daily = page.evaluate('k => JSON.parse(localStorage[k])', lib_key)
        check('CI regression daily-only: đổi EN giữ tiến độ và recent rỗng',
              page.inner_text('#daily-word') == 'hành lý' and page.locator('#daily-choices [disabled]').count() == 3
              and not s_daily.get('recent') and s_daily.get('daily') is not None, str(s_daily))
        page.click('.lib-open'); page.click('.library summary')
        page.click('[data-clear-history]'); page.click('[data-confirm-clear]')
        check('CI regression daily-only: xóa lịch sử xóa luôn tiến độ ngày',
              page.is_hidden('[data-clear-history]') and not page.inner_text('#daily-result'))
        page.keyboard.press('Escape')

        # 2. Phóng hành tinh (#orbit-lab) + câu hỏi hằng ngày => ghi đúng celestia-lab, mở lại đúng ngôn ngữ và xóa sạch.
        page.goto(BASE + '/labs/'); page.wait_for_selector('#orbit-lab #orbit-launch')
        page.click('#orbit-launch')
        wait_until(page, "() => (document.querySelector('#orbit-trail')?.getAttribute('d') || '').length > 20")
        page.click('#orbit-reverse')
        check('CI regression orbit-lab: đảo chiều thời gian bật aria-pressed', page.get_attribute('#orbit-reverse', 'aria-pressed') == 'true')
        page.click('#orbit-reset')
        check('CI regression orbit-lab: đặt lại tắt aria-pressed', page.get_attribute('#orbit-reverse', 'aria-pressed') == 'false')
        page.locator('#daily-choices button').filter(has_text='hành lý').click()
        s_orbit = page.evaluate('k => JSON.parse(localStorage[k])', lib_key)
        check('CI regression orbit-lab: ghi đúng 1 mục celestia-lab và vị trí labs',
              s_orbit.get('recent') == ['celestia-lab'] and (s_orbit.get('positions') or {}).get('celestia-lab') == 'labs'
              and s_orbit.get('daily') is not None, str(s_orbit))
        page.click('.lib-open'); page.click('[data-list="recent"]')
        vi_href = page.get_attribute('.lib-results .lib-row a', 'href') or ''
        check('CI regression orbit-lab: VI mở lại đúng /labs/#orbit-lab', vi_href.endswith('/labs/#orbit-lab') and '/en/' not in vi_href, vi_href)
        page.keyboard.press('Escape')
        page.goto(BASE + '/en/labs/'); page.wait_for_selector('#daily-choices button')
        page.click('.lib-open'); page.click('[data-list="recent"]')
        en_href = page.get_attribute('.lib-results .lib-row a', 'href') or ''
        check('CI regression orbit-lab: EN giữ tiến độ ngày và mở lại đúng /en/labs/#orbit-lab',
              page.locator('#daily-choices [disabled]').count() == 3 and en_href.endswith('/en/labs/#orbit-lab'), en_href)
        page.click('.library summary'); page.click('[data-clear-history]'); page.click('[data-confirm-clear]')
        s_cleared = page.evaluate('k => JSON.parse(localStorage[k])', lib_key)
        check('CI regression orbit-lab: xóa sạch lịch sử, vị trí và tiến độ ngày',
              not s_cleared.get('recent') and not s_cleared.get('positions') and s_cleared.get('daily') is None and not page.inner_text('#daily-result'), str(s_cleared))
        page.evaluate('sessionStorage.removeItem("qaTime")')
    finally:
        if ctx: ctx.close()
        for did, rev_id in temp_items:
            if rev_id:
                owner.request.post(f'{BASE}/api/admin/revisions/{rev_id}/withdraw', headers=H, data={})
            d_info = owner.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H)
            if d_info.ok:
                owner.request.delete(f'{BASE}/api/admin/drafts/{did}', headers={**H, 'if-match': str(d_info.json()['revision'])})
        owner.close()

def run_two_sessions(browser):
    # Q20: chủ (phiên A) và khách (phiên B) độc lập.
    owner, guest = new_ctx(browser), new_ctx(browser)
    tok = owner.request.post(BASE + '/api/admin/auth/login', data={'token': 'devorbit-owner-token'}).json()['sessionId']
    H = {'authorization': 'Bearer ' + tok}
    g = guest.new_page()
    check('Q20 khách không vào API quản trị', guest.request.get(BASE + '/api/admin/drafts').status == 401)
    g.goto(BASE + '/'); check('Q20 khách không thấy bản chưa duyệt', 'Bí mật chưa duyệt' not in g.content())
    drafts = owner.request.get(BASE + '/api/admin/drafts', headers=H).json()
    did = next(d['id'] for d in drafts if d['slug'] == 'happy-meal')
    d = owner.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H).json()
    content = dict(d['content']); content['summary'] = 'Tóm tắt MỚI chưa duyệt'
    r = owner.request.patch(f'{BASE}/api/admin/drafts/{did}', headers={**H, 'if-match': str(d['revision'])}, data={'content': content})
    check('Q20 chủ sửa nháp', r.ok, str(r.status))
    g.goto(BASE + '/p/happy-meal/'); check('Q20 khách vẫn thấy bản đã duyệt', 'Tóm tắt MỚI' not in g.content() and 'Chọn món ăn nhanh' in g.content())
    stale = owner.request.patch(f'{BASE}/api/admin/drafts/{did}', headers={**H, 'if-match': str(d['revision'])}, data={'content': content})
    check('Q20 sửa bằng revision cũ => 409', stale.status == 409, str(stale.status))
    rev = owner.request.get(f'{BASE}/api/admin/drafts/{did}', headers=H).json()['revision']
    owner.request.post(f'{BASE}/api/admin/drafts/{did}/approve', headers={**H, 'if-match': str(rev)}, data={})
    g.goto(BASE + '/p/happy-meal/'); check('Q20 duyệt xong khách thấy bản mới', 'Tóm tắt MỚI chưa duyệt' in g.content())
    hid = next(x['id'] for x in drafts if x['slug'] == 'ban-nhap-an')
    live = next(x for x in owner.request.get(f'{BASE}/api/admin/drafts/{hid}', headers=H).json()['revisions'] if x['state'] == 'published')
    owner.request.post(f"{BASE}/api/admin/revisions/{live['id']}/withdraw", headers=H, data={})
    check('Q20 gỡ => khách nhận 404', g.goto(BASE + '/p/ban-nhap-an/').status == 404)
    g.goto(BASE + '/'); check('Q20 gỡ => biến khỏi danh mục', 'Sẽ bị gỡ' not in g.content())
    owner.close(); guest.close()

# M8: nút "Đăng nhập bằng Google". Thư viện GIS thay bằng bản giả (cùng API initialize/renderButton);
# CSP do trình duyệt thật áp dụng: GIS được phép tải, script lạ bị chặn. tokeninfo giả ở serve-google.mjs.
FAKE_GIS = """window.google = { accounts: { id: {
  initialize(o) { this.o = o; },
  renderButton(el) { const b = document.createElement('button'); b.type = 'button'; b.id = 'fakeGsi';
    b.textContent = 'Đăng nhập bằng Google (giả lập)'; b.onclick = () => this.o.callback({ credential: window.__cred }); el.appendChild(b); } } } };"""

def gtoken(**over):
    c = {'aud': 'test-client.apps.googleusercontent.com', 'iss': 'https://accounts.google.com', 'sub': 'sub-chu',
         'email': 'chu@example.com', 'email_verified': 'true', 'name': 'Chủ Google', 'exp': str(int(time.time()) + 600), **over}
    return 'h.' + base64.urlsafe_b64encode(json.dumps(c).encode()).decode().rstrip('=') + '.s'

def run_google_login(browser):
    gport = PORT + 1; gbase = f'http://127.0.0.1:{gport}'
    srv = start_server('serve-google.mjs', gport)
    try:
        ctx = browser.new_context(viewport={'width': 390, 'height': 800})
        ext = []
        def route(r):
            ext.append(r.request.url)
            if r.request.url.startswith('https://accounts.google.com/gsi/client'): r.fulfill(status=200, content_type='text/javascript', body=FAKE_GIS)
            else: r.fulfill(status=404, body='')
        ctx.route(lambda u: not u.startswith(gbase), route)
        page = ctx.new_page(); errs = []; blocked = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(gbase + '/admin')
        page.wait_for_selector('#fakeGsi', timeout=5000)
        check('Google: CSP cho tải GIS, nút hiện', page.locator('#gsiBox').is_visible() and any('accounts.google.com/gsi/client' in u for u in ext))
        check('Google: nút có tên truy cập được', page.locator('#fakeGsi').inner_text().strip() != '')
        page.evaluate("""() => { document.addEventListener('securitypolicyviolation', e => (window.__csp = window.__csp || []).push(e.blockedURI));
          const s = document.createElement('script'); s.src = 'https://evil.example/x.js'; document.head.appendChild(s); }""")
        page.wait_for_timeout(300)
        check('Google: CSP vẫn chặn script lạ', 'evil.example' in str(page.evaluate('window.__csp || []')) and not any('evil.example' in u for u in ext))
        # Sai app (aud khác): ở lại trang đăng nhập, báo lỗi
        page.evaluate('t => window.__cred = t', gtoken(aud='app-khac.apps.googleusercontent.com'))
        page.click('#fakeGsi'); page.wait_for_timeout(400)
        check('Google: token app khác bị từ chối', 'không cấp cho ứng dụng này' in page.locator('#loginErr').inner_text() and not page.locator('#mainView').is_visible())
        page.evaluate('t => window.__cred = t', gtoken(sub='nguoi-la', email='la@example.com'))
        page.click('#fakeGsi'); page.wait_for_timeout(400)
        check('Google: người lạ bị từ chối (403)', 'không phải chủ sở hữu' in page.locator('#loginErr').inner_text() and not page.locator('#mainView').is_visible())
        # Đúng chủ: vào giao diện chính
        page.evaluate('t => window.__cred = t', gtoken())
        page.click('#fakeGsi')
        page.wait_for_selector('#mainView:not([hidden])', timeout=5000)
        check('Google: đúng chủ => vào giao diện chính', page.locator('#mainView').is_visible() and page.locator('#loginErr').inner_text().strip() == '')
        check('Google: không lỗi JS', not errs, str(errs))
        ctx.close()
    finally:
        srv.stdin.close(); srv.wait(timeout=10)

if __name__ == '__main__':
    srv = start_server()
    try:
        with sync_playwright() as pw:
            if ENGINE == 'chromium': b = pw.chromium.launch(channel=None if CHANNEL == 'chromium' else CHANNEL, headless=True)
            else: b = getattr(pw, ENGINE).launch(headless=True)
            print('Trình duyệt:', CHANNEL if ENGINE == 'chromium' else ENGINE, b.version)
            for step in [run_public, run_discovery, run_sky_scroll, run_far_anchor, run_lightbox_video, run_showcase_ux, run_pha4, run_bento_poster, run_slow_and_nojs, run_admin, run_admin_conflict_offline, run_kanban_nav, run_pha5, run_pha6, run_pha7_matrix, run_studio_race, run_orbit_daily_regression, run_two_sessions, run_google_login]:
                if os.environ.get('PW_ONLY') and step.__name__ not in os.environ['PW_ONLY'].split(','): continue  # chạy riêng bước khi sửa lỗi; CI luôn chạy đủ
                try: step(b)
                except Exception as e: check(step.__name__ + ' chạy hết', False, str(e).splitlines()[0][:200])
            b.close()
    finally:
        srv.stdin.close(); srv.wait(timeout=10)
    print(f'\nKết quả: {oks} đạt, {len(fails)} lỗi')
    sys.exit(1 if fails else 0)
