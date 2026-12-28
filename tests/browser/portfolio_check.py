"""Kiểm tra riêng danh mục DevOrbit đã duyệt. Chạy với đường dẫn artifact/site, không gọi mạng."""
from pathlib import Path
import mimetypes
import os
import sys
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

BASE = 'https://thanhlampro1012.github.io/DevOrbit/'
SITE = Path(sys.argv[1]).resolve()
LIB = 'devorbit.library.v1'
# Câu hỏi của đợt rà soát 008fdcc. Với nhiều kết quả hợp lệ, kiểm tra nhóm thay vì cố định thứ tự.
CASES = {
    'linh-lam-english': ['app học tiếng Anh', 'học từ vựng tiếng Anh', 'từ vựng', 'học từ', 'ứng dụng học từ vựng',
                         'học từ vựng', 'ứng dụng học tiếng Anh'],
    'our-little-universe': ['viết thư', 'gửi thư', 'thư tình', 'thư hẹn giờ', 'thư cho người yêu', 'lá thư', 'nơ hồng', 'our little uni'],
    'make-tour-plan': ['tạo lịch trình du lịch', 'lên lịch du lịch'],
    'night-bus-express ragdoll-delivery-chaos night-shift-anomaly': ['game chơi cùng bạn', 'game chơi cùng bạn bè', 'game co op'],
    'night-bus-express night-shift-anomaly draw-weld-cart-survival ragdoll-delivery-chaos sneaky-classroom-chaos haunted-auction-house airport-customs-chaos gravity-flip-heist micro-world-toy-room tiny-planet-terraformer': ['game roblox', 'trò chơi Roblox', 'roblox'],
    'night-shift-anomaly': ['game kinh dị'],
    'remote-intern-finder': ['làm việc từ xa', 'tìm việc', 'tìm việc từ xa', 'tìm việc IT'],
    'money-management': ['quản lý tiền', 'quản lý tài chính', 'theo dõi chi tiêu', 'quản lý chi tiêu'],
    'happy-meal': ['hôm nay ăn gì', 'random món ăn'],
    'voice-studio': ['đổi giọng', 'đổi giọng nói'],
    'desktop-pet': ['thú cưng trên màn hình', 'thú cưng'],
    'piewheel': ['menu chuột', 'mac', 'macOS'],
    'motion-control-studio': ['điều khiển máy tính bằng tay', 'điều khiển bằng cử chỉ', 'C++'],
    'desktop-pet motion-control-studio voice-studio dynamic-island-windows': ['win 11'],
    'desktop-pet motion-control-studio voice-studio': ['C#', '.NET'],
    'desktop-pet motion-control-studio voice-studio piewheel eclipse-ascension sense dynamic-island-windows': ['windows'],
    '': ['AI', 'học tiếng anh offline']
}


def wait_until(p, expr, ms=5000):
    """Chờ điều kiện bằng evaluate thay vì wait_for_function dạng chuỗi (bị CSP WebKit chặn)."""
    for _ in range(max(1, ms // 50)):
        try:
            if p.evaluate(expr):
                return True
        except Exception:
            pass
        p.wait_for_timeout(50)
    return False


def serve(route):
    url = route.request.url
    if not url.startswith(BASE):
        return route.fulfill(status=204)
    path = (SITE / unquote(urlsplit(url[len(BASE):]).path)).resolve()
    if path.is_dir():
        path /= 'index.html'
    if not path.is_relative_to(SITE):
        return route.abort()
    if not path.is_file():
        return route.fulfill(path=SITE / '404.html', status=404, content_type='text/html')
    mime = 'text/javascript' if path.suffix == '.js' else mimetypes.guess_type(str(path))[0]
    route.fulfill(path=path, content_type=mime or 'application/octet-stream')


def search(p):
    expected = {q: ids.split() for ids, queries in CASES.items() for q in queries}
    assert len(expected) == 50
    expected.update({'sổ thu chi': ['money-management'], 'luyện nói': [], 'tiện ích mac': ['piewheel'],
                     'game co-op': expected['game co op'], 'Windows Rust': ['piewheel', 'dynamic-island-windows'],
                     'React TypeScript': ['studyos', 'make-tour-plan'], 'app học từ vựng': ['linh-lam-english'],
                     'game roblox co op': expected['game co op'], 'viet thu': ['our-little-universe']})
    p.goto(BASE)
    p.wait_for_selector('html.live-search')
    p.keyboard.press('Control+k')
    p.wait_for_selector('.pc-in')
    for reopen in (False, True):
        p.press('.pc-in', 'ArrowUp')
        assert p.locator('.pc-list').evaluate('e => e.scrollTop > 0')
        if reopen:
            p.keyboard.press('Escape')
            p.keyboard.press('Control+k')
            p.wait_for_selector('.pc-in')
        else:
            p.fill('.pc-in', 'a')
        assert p.locator('.pc-list').evaluate('e => !e.scrollTop && e.firstElementChild.matches(".is-on")')
    results = p.evaluate("""queries => {
      const get = sel => [...document.querySelectorAll(sel)].map(a => a.href.split('/').at(-2));
      const input = document.querySelector('#q'), quick = document.querySelector('.pc-in');
      return queries.map(query => {
        input.value = quick.value = query;
        input.form.requestSubmit();
        quick.dispatchEvent(new Event('input'));
        return [query, get('.grid>.card:not([hidden]) h3 a'), get('.pc-item a')];
      });
    }""", list(expected))
    for q, cards, quick in results:
        assert cards == quick and (cards[0] in expected[q] if cards else not expected[q]), (q, cards, quick)
    assert results[-1][1] == ['our-little-universe']
    p.fill('.pc-in', 'không có dự án này')
    p.click('.pc-empty button')
    assert 'linh-lam-english' in p.locator('.pc-item a').first.get_attribute('href')
    p.keyboard.press('Escape')
    p.fill('#q', 'pie')
    p.press('#q', 'Enter')
    assert p.url.endswith('?q=pie#danh-muc') and p.is_hidden('.catalog-links') and p.is_hidden('.stats')
    for url in (BASE + '?q=pie', p.url):
        p.goto(BASE + 'uses/')
        p.goto(url)
        p.wait_for_selector('html.live-search')
        for selector in ('#q', '.grid>.card:not([hidden]) h3'):
            box = p.locator(selector).first.bounding_box()
            assert 50 < box['y'] < p.viewport_size['height'] - box['height'], (url, selector, box)
    p.fill('#q', 'nothing here')
    p.press('#q', 'Enter')
    p.click('.empty .search-ideas button')
    p.wait_for_selector('.card:not([hidden]) h3 a[href*="/linh-lam-english/"]')
    print('Danh mục và Ctrl+K đạt 50 câu + 9 đối chứng, gợi ý, URL cũ và mới.')


def navigation(p):
    for lang in ('', 'en/'):
        home = BASE + lang
        assert p.goto(home + 'p/missing/').status == 404
        assert p.locator('html').get_attribute('lang') == (lang[:2] or 'vi')
        urls = p.locator('a[href], link[type="application/rss+xml"]').evaluate_all('els => els.map(a => a.href)')
        assert all(u.startswith(home) and (lang or not u.startswith(BASE + 'en/')) for u in urls if u.startswith(BASE))
        assert home + 'feed.xml' in urls and home + 'uses/' in urls
        p.goto(home + 'p/our-little-universe/#sample')
        history = p.evaluate('history.length')
        for _ in range(2):
            p.click('.letter-demo summary')
            assert not p.locator('.letter-demo[open]').count()
            p.click('.toc a[href="#sample"]')
            assert p.locator('.letter-demo[open]').count() and p.evaluate('history.length') == history
        assert p.get_attribute('header .lang', 'href').endswith('#sample')
        p.click('.to-top')
        assert '#' not in p.get_attribute('header .lang', 'href')
        with p.expect_event('framenavigated', predicate=lambda frame: frame == p.main_frame):
            p.click('header .lang')
        p.wait_for_load_state()
        assert p.evaluate('scrollY') < 10
    p.goto(BASE + 'p/our-little-universe/#gallery')
    p.click('#thumb-1')
    p.wait_for_selector('.lightbox:target')
    for key in ('Control+k', '/', 'Tab', 'ArrowRight', 'Escape'):
        p.keyboard.press(key)
    assert p.locator('#thumb-2:focus').count() and not p.locator('dialog[open]').count()
    print('404, mục gập, đổi ngôn ngữ và bàn phím đạt.')


def gallery(p):
    def swipe(selector, dy=0):
        p.locator('.lightbox:target ' + selector).first.evaluate("""(el, dy) => {
          const send = (type, touches, changedTouches) => el.dispatchEvent(Object.assign(
            new Event(type, { bubbles:true }), { touches, changedTouches }));
          send('touchstart', [{clientX:240,clientY:80}], []);
          send('touchend', [], [{clientX:110,clientY:80+dy}]);
        }""", dy)

    p.set_viewport_size({'width':320,'height':680})
    p.goto(BASE + 'p/our-little-universe/#anh-2')
    zoom = p.locator('#anh-2 .lb-nav button')
    zoom.press('Enter')
    assert wait_until(p, """() => {
      const img = document.querySelector('#anh-2 figure img');
      return !!(img && img.complete && img.clientWidth === Number(img.getAttribute('width')));
    }""")
    zoom.press('ArrowRight')
    assert p.locator('#anh-2 figure').evaluate('el => el.scrollLeft > 0')
    swipe('figure img')
    assert zoom.get_attribute('aria-pressed') == 'true'
    zoom.press('Space')
    swipe('.lb-strip img')
    swipe('figure img', 175)
    assert p.url.endswith('#anh-2') and zoom.get_attribute('aria-pressed') == 'false'
    swipe('figure img')
    p.wait_for_selector('#anh-3 .lb-strip')
    p.keyboard.press('ArrowRight')
    p.wait_for_selector('#anh-4 .lb-strip')
    p.keyboard.press('ArrowRight')
    p.wait_for_selector('#anh-5 .lb-strip')
    assert p.locator('#anh-5 .lb-strip a[aria-current]').evaluate('e => e.getBoundingClientRect().right <= innerWidth')
    p.set_viewport_size({'width':680,'height':320})
    assert p.locator('#anh-5 figcaption').evaluate("""e => e.clientHeight >= e.scrollHeight &&
        e.getBoundingClientRect().bottom <= document.querySelector('#anh-5 .lb-strip').getBoundingClientRect().top""")
    p.keyboard.press('Escape')
    p.set_viewport_size({'width':390,'height':844})
    print('Đạt dải ảnh hẹp, vuốt, phóng to bằng bàn phím và chú thích ngang.')


def study(p):
    p.goto(BASE + 'labs/#studyos')
    p.select_option('#deck-topic', '6')
    for score in (1, 0, 1, 1):
        p.click('#flashcard')
        p.click(f'[data-rate="{score}"]')
    assert p.inner_text('#flashcard') == 'commute'
    p.goto(BASE)
    assert 'Thành phố · còn 2 từ' in p.inner_text('.return-slot')
    p.click('.study-link')
    p.wait_for_selector('#deck-topic option:checked', state='attached')
    assert p.inner_text('#flashcard') == 'commute'
    assert p.get_attribute('#flashcard', 'lang') == 'en'
    p.click('#flashcard')
    p.reload()
    assert p.inner_text('#flashcard') == 'đi làm hằng ngày'
    assert p.get_attribute('#flashcard', 'lang') == 'vi'
    p.click('[data-rate="1"]')
    p.goto(BASE + 'en/labs/#studyos')
    assert p.inner_text('#flashcard') == 'giao thông' and '4 / 5' in p.inner_text('#deck-count')
    p.click('#flashcard')
    p.click('[data-rate="1"]')
    assert '4/5' in p.inner_text('#deck-out') and 'giao thông' in p.inner_text('#deck-out')
    p.click('#restart-deck')
    p.click('.lib-open')
    p.click('.library summary')
    p.click('[data-clear-history]')
    p.click('[data-confirm-clear]')
    assert not p.evaluate('k => JSON.parse(localStorage[k]).deck', LIB)
    p.uncheck('#history-pref')
    p.keyboard.press('Escape')
    p.select_option('#deck-topic', '6')
    p.click('#flashcard')
    before = p.inner_text('#flashcard')
    p.evaluate("""() => {
      sessionStorage.qaTime = '2027-01-10T17:00:00Z';
      document.dispatchEvent(new Event('visibilitychange'));
      sessionStorage.removeItem('qaTime');
    }""")
    assert p.input_value('#deck-topic') == '6' and p.inner_text('#flashcard') == before
    data = p.evaluate('k => JSON.parse(localStorage[k])', LIB)
    assert 'deck' not in data and not data['recent']
    print('StudyOS đạt đổi ngôn ngữ, ôn lại thẻ sai, xóa và tắt lịch sử.')


def undo_saved(p):
    p.evaluate("""k => {
        const d = JSON.parse(localStorage[k]); d.saved=['piewheel','voice-studio','studyos'];
        localStorage.setItem(k,JSON.stringify(d));
    }""", LIB)
    p.reload()
    p.click('.lib-open')
    p.click('.lib-row [data-product="voice-studio"]')
    assert p.locator('.lib-undo:focus').count()
    assert p.evaluate('k => JSON.parse(localStorage[k]).saved', LIB) == ['piewheel','studyos']
    p.keyboard.press('Enter')
    assert p.evaluate('k => JSON.parse(localStorage[k]).saved', LIB) == ['piewheel','voice-studio','studyos']
    assert p.locator('.lib-row [data-product="voice-studio"]:focus').count()
    p.keyboard.press('Escape')
    print('Hoàn tác đúng thứ tự và trả focus về dự án đã lưu.')


def updates(p):
    p.goto(BASE + 'changelog/')
    p.evaluate("""k => {
        const d = JSON.parse(localStorage[k]); d.saved=['voice-studio']; d.read=[];
        localStorage.setItem(k,JSON.stringify(d));
    }""", LIB)
    p.reload()
    p.wait_for_selector('.release-picks .news-open')
    assert p.get_attribute('.release-picks a', 'href').endswith('/voice-studio/#sample')
    p.select_option('#cl-prod', 'voice-studio')
    assert p.locator('.cl-item:visible').count() == 4
    p.click('[data-pf="windows"]')
    p.check('#cl-versions')
    total = p.locator('.cl-item:visible').count()
    assert total > 0
    p.goto(p.get_attribute('header .lang', 'href'))
    p.reload()
    assert p.input_value('#cl-prod') == 'voice-studio' and p.is_checked('#cl-versions')
    assert p.get_attribute('[data-pf="windows"]', 'aria-pressed') == 'true'
    assert p.locator('.cl-item:visible').count() == total
    p.uncheck('#cl-versions')
    p.select_option('#cl-prod', '')
    p.click('[data-pf=""]')
    assert '?' not in p.url and p.locator('.cl-item[hidden]').count() == 0
    p.click('.release-picks .news-open')
    p.locator('.lib-results > button').last.click()
    assert not p.locator('.release-picks .news-open').count()
    print('Nhật ký đạt bộ lọc, đổi ngôn ngữ, tải lại và tin đã lưu.')


def revisit(p):
    # Lịch dùng giờ Việt Nam. Mốc 17:00 UTC chuyển từ Chủ nhật sang thứ Hai.
    p.goto(BASE)
    p.evaluate("() => {localStorage.clear(); sessionStorage.qaTime='2026-12-20T16:59:00Z'}")
    p.reload()
    first = p.locator('.spotlight a').get_attribute('href')
    assert first and all(i not in first for i in ('our-little-universe','piewheel'))
    p.click('.universe-open')
    p.click('.planet-key')
    assert p.is_visible('.eclipse-note')
    p.keyboard.press('Escape')
    p.wait_for_selector('.universe[open]', state='detached')
    p.goto(BASE + 'labs/')
    p.wait_for_selector('#daily-choices button')
    assert p.inner_text('#daily-word') == 'luggage'
    assert p.get_attribute('#mission-link','href') == '#happy-meal'
    # Bài 1: chỉ trả lời câu hỏi hằng ngày (chưa phóng hành tinh) => lịch sử dự án gần đây phải trống.
    p.locator('#daily-choices button').filter(has_text='trọng lực').click()
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    assert 'Chưa đúng' in p.inner_text('#daily-result')
    p.locator('#daily-choices button').filter(has_text='hành lý').click()
    assert p.locator('#daily-choices .correct').count() == 1
    p.goto(BASE + 'en/labs/')
    assert p.inner_text('#daily-word') == 'hành lý'
    assert p.locator('#daily-choices [disabled]').count() == 3
    assert p.evaluate('k => {const s = JSON.parse(localStorage[k]); return !s.recent.length && s.daily != null}', LIB)
    p.click('.lib-open')
    p.click('.library summary')
    p.click('[data-clear-history]')
    p.click('[data-confirm-clear]')
    assert p.is_hidden('[data-clear-history]') and not p.inner_text('#daily-result')
    p.keyboard.press('Escape')
    # Bài 2: phóng hành tinh Celestia (#orbit-lab) + câu hỏi hằng ngày => ghi đúng một mục Celestia,
    # mở lại đúng /labs/#orbit-lab (VI) và /en/labs/#orbit-lab (EN), giữ tiến độ và xóa sạch được.
    p.goto(BASE + 'labs/')
    p.wait_for_selector('#daily-choices button')
    assert p.is_visible('#orbit-lab #orbit-launch')
    p.click('#orbit-launch')
    assert wait_until(p, "() => (document.querySelector('#orbit-trail')?.getAttribute('d') || '').length > 20")
    p.click('#orbit-reverse')
    assert p.get_attribute('#orbit-reverse', 'aria-pressed') == 'true'
    p.click('#orbit-reset')
    assert p.get_attribute('#orbit-reverse', 'aria-pressed') == 'false'
    p.locator('#daily-choices button').filter(has_text='hành lý').click()
    assert p.locator('#daily-choices .correct').count() == 1
    assert p.evaluate('k => {const s = JSON.parse(localStorage[k]); return JSON.stringify(s.recent) === JSON.stringify(["celestia-lab"]) && s.positions["celestia-lab"] === "labs" && s.daily != null}', LIB)
    p.click('.lib-open')
    p.click('[data-list="recent"]')
    assert p.get_attribute('.lib-results .lib-row a', 'href') == BASE + 'labs/#orbit-lab'
    p.keyboard.press('Escape')
    p.goto(BASE + 'en/labs/')
    assert p.inner_text('#daily-word') == 'hành lý'
    assert p.locator('#daily-choices [disabled]').count() == 3
    assert p.evaluate('k => {const s = JSON.parse(localStorage[k]); return JSON.stringify(s.recent) === JSON.stringify(["celestia-lab"]) && s.positions["celestia-lab"] === "labs" && s.daily != null}', LIB)
    p.click('.lib-open')
    p.click('[data-list="recent"]')
    assert p.get_attribute('.lib-results .lib-row a', 'href') == BASE + 'en/labs/#orbit-lab'
    p.click('.library summary')
    p.click('[data-clear-history]')
    p.click('[data-confirm-clear]')
    assert p.is_hidden('[data-clear-history]') and not p.inner_text('#daily-result')
    assert p.evaluate('k => {const s = JSON.parse(localStorage[k]); return !s.recent.length && !Object.keys(s.positions || {}).length && s.daily == null}', LIB)
    p.keyboard.press('Escape')
    p.evaluate("sessionStorage.qaTime='2026-12-20T17:00:00Z'")
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    assert p.input_value('#deck-topic') == '1' and '28' in p.inner_text('.deck-next')
    assert p.inner_text('#flashcard') == 'giá vé' and p.get_attribute('#flashcard', 'lang') == 'vi'
    p.goto(BASE + 'labs/')
    assert p.inner_text('#daily-word') == 'platform'
    assert p.locator('#daily-choices [disabled]').count() == 0
    assert p.get_attribute('#mission-link','href') == '#studyos'
    p.click('#mission-link')
    for _ in range(5):
        p.click('#flashcard')
        p.click('[data-rate="1"]')
    assert p.inner_text('#mission-status')
    p.reload()
    assert p.inner_text('#mission-status')
    p.goto(BASE)
    assert p.locator('.spotlight a').get_attribute('href') != first
    p.goto(BASE + 'changelog/#vote')
    p.select_option('#project-vote', 'studyos')
    p.fill('.feedback textarea', 'test-local-only')
    p.evaluate("""document.addEventListener('click', e => {
        if (e.target.closest('[data-feedback]')) e.preventDefault()
    })""")
    p.click('[data-feedback]')
    message = unquote(p.get_attribute('[data-feedback]', 'href'))
    assert 'test-local-only' in message and 'StudyOS' in message
    assert not p.evaluate("k => localStorage[k].includes('test-local-only')", LIB)
    p.reload()
    p.wait_for_selector('#project-vote')
    assert p.input_value('#project-vote') == 'studyos'
    p.click('[data-reset-vote]')
    assert p.input_value('#project-vote') == ''
    p.click('.lib-open')
    p.click('.library summary')
    p.uncheck('#history-pref')
    p.keyboard.press('Escape')
    p.goto(BASE + 'labs/')
    p.locator('#daily-choices button').filter(has_text='sân ga').click()
    assert p.inner_text('#daily-result')
    p.reload()
    assert not p.inner_text('#daily-result') and not p.inner_text('#mission-status')
    p.evaluate('sessionStorage.removeItem("qaTime")')
    print('Đạt đổi ngày/tuần, dấu mốc, nhật thực, phiếu chọn và tùy chọn lịch sử.')


def responsive_home(browser):
    # Cho module chạy trước stylesheet để tái hiện lỗi dịch chuyển khối Nổi bật.
    def delayed_styles(route):
        if route.request.url.startswith(BASE + 'orbit.css') and 'ready=1' not in route.request.url:
            return route.fulfill(content_type='text/css', body='')
        return serve(route)

    p = browser.new_page(viewport={'width':1366,'height':768}, reduced_motion='reduce')
    p.route('**/*', delayed_styles)
    p.goto(BASE)
    p.wait_for_selector('.orbit-card', state='attached', timeout=11000)
    assert p.is_hidden('.orbit-card')
    before = p.locator('.feature').bounding_box()['y']
    p.evaluate("""() => new Promise((resolve, reject) => {
        const link = document.querySelector('link[href*="orbit.css"]');
        link.onload = () => resolve();
        link.onerror = () => reject(Error('orbit.css'));
        link.href += '&ready=1';
    })""")
    assert p.locator('.orbit-card').evaluate('el => getComputedStyle(el).display') == 'grid'
    assert abs(p.locator('.feature').bounding_box()['y'] - before) < 1
    p.close()

    # Kiểm tra tinh chỉnh bố cục 1280px trên dữ liệu thật 28 sản phẩm: chú thích quỹ đạo, 1 hàng đáy thẻ, gập 10 thẻ & 5 nút Nhật ký.
    p = browser.new_page(viewport={'width':1280,'height':800}, color_scheme='dark', reduced_motion='reduce')
    p.route('**/*', serve)
    p.goto(BASE)
    p.wait_for_selector('.catalog-more-btn')
    assert p.evaluate("() => { const r = document.querySelector('.orbit-key').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }")
    assert p.locator('.grid.bento > .card:not(.dup):visible').count() == 10
    assert p.evaluate("""() => [...document.querySelectorAll('.grid.bento > .card.b-s:not(.dup):not(.is-folded) .card-tags')].every(t => {
      const ys = [...t.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect().top).sort((a,b) => a - b);
      return ys.length <= 1 || ys.at(-1) - ys[0] <= 12;
    })""")
    p.click('.catalog-more-btn')
    assert p.locator('.grid.bento > .card:not(.dup):visible').count() == 26
    p.click('.catalog-more-btn')
    assert p.locator('.grid.bento > .card:not(.dup):visible').count() == 10
    p.goto(BASE + 'changelog/')
    p.wait_for_selector('.cl-head-actions')
    assert p.evaluate("""() => {
      const ys = [...document.querySelectorAll('.cl-head-actions > *')].map(e => e.getBoundingClientRect().top).sort((a,b) => a - b);
      return ys.length >= 4 && ys.at(-1) - ys[0] <= 14;
    }""")
    p.close()

    p = browser.new_page(viewport={'width':390,'height':844}, device_scale_factor=3, has_touch=True)
    p.route('**/*', serve)
    p.goto(BASE)
    cover = p.locator('.poster .media img').first
    assert cover.evaluate('el => el.complete && el.naturalWidth > 0')
    assert cover.evaluate('el => el.currentSrc').endswith('/our-little-universe-1200.webp')
    assert 960 < cover.bounding_box()['width'] * 3 <= 1200
    p.close()
    print('Đạt tải chậm CSS quỹ đạo và chọn bìa mobile DPR 3.')


def downloads(browser):
    p = browser.new_page(viewport={'width':1280,'height':740}, reduced_motion='reduce')
    p.route('**/*', serve)
    p.add_init_script("""Object.defineProperties(navigator, {
      userAgentData: {value: undefined}, platform: {value: 'Win32'}
    })""")
    for path in ('p/piewheel/', 'en/p/motion-control-studio/'):
        p.goto(BASE + path)
        assert p.locator('#tai details:not(.verify-guide):not([open])').count() == 1
        p.click('.p-hero a[href="#tai"]')
        assert p.is_visible('#tai details[open] .table-wrap')
        assert p.locator('#tai details.verify-guide').count() == 1
        p.click('#tai details.verify-guide summary')
        assert p.is_visible('#tai details.verify-guide .copy-ps-sha')
    p.goto(BASE + 'c/windows/')
    assert p.is_visible('.win-compare table')
    assert p.locator('.win-compare tbody tr').count() >= 6
    p.close()
    print('Đạt mở danh sách bản tải khác ngay từ nút ở đầu trang.')


def profile(p):
    for prefix in ('', 'en/'):
        for path in ('', 'uses/#cv'):
            p.goto(BASE + prefix + path)
            assert not p.locator('#cv, .cv-print, a[href$="#cv"], script[src*="profile.js"]').count()
        assert p.is_visible('#uses-bio') and p.is_visible('.about .facts')
        assert p.is_visible('a[href="#proof"]')
        p.goto(BASE + prefix + 'devlog/#case-studyos')
        assert p.locator('details.case-study').count() == 5
        assert p.is_visible('#case-studyos code')
        assert p.locator('#case-celestia-lab code').count() == 1
        assert p.locator('#case-eclipse-ascension code').count() == 1
        assert p.locator('#build-notes time').count() >= 3
        p.click('.stories .video-poster')
        p.wait_for_selector('.stories video')
        # Pha 3.1 + 3.3: nút GitHub Issues chỉ hiện trên repo công khai + chuẩn OG Cards.
        p.goto(BASE + prefix + 'p/celestia-lab/')
        assert p.locator('.product-tools a.issue-link').count() == 1
        assert 'issues/new' in (p.get_attribute('.product-tools a.issue-link', 'href') or '')
        assert 'celestia-lab.webm' in (p.get_attribute('.video-poster', 'data-video') or '')
        assert p.get_attribute('meta[property="og:site_name"]', 'content') == 'DevOrbit'
        assert p.get_attribute('meta[property="og:image:width"]', 'content') == '1600'
        assert p.get_attribute('meta[property="og:image:height"]', 'content') == '900'
        p.goto(BASE + prefix + 'p/eclipse-ascension/')
        assert p.locator('section.case-study #bai-toan').count() == 1
        p.goto(BASE + prefix + 'p/our-little-universe/')
        assert p.locator('.product-tools a.issue-link').count() == 0
        p.goto(BASE + prefix + 'p/desktop-pet/')
        assert p.locator('.product-tools a.issue-link').count() == 0
        assert p.locator('section.case-study #bai-toan').count() == 1
        p.goto(BASE + prefix + 'changelog/')
        assert p.get_attribute('meta[property="og:image:width"]', 'content') == '1200'
        assert p.get_attribute('meta[property="og:image:height"]', 'content') == '630'
    print('Đạt ẩn CV ở cả hai ngôn ngữ, giữ thông tin cá nhân, ví dụ code, video Hậu trường, GitHub Issues và OG Cards.')


def privacy(p):
    # Chặn mọi request ở serve(). Bắt riêng các pixel trong bộ nhớ trước khi có thể gửi đi.
    p.evaluate("localStorage.clear(); sessionStorage.qaTime='2026-12-20T08:00:00Z'")
    p.add_init_script("""
        window.eventsQA = [];
        Object.defineProperties(navigator, {
            webdriver: {value:false},
            doNotTrack: {value:sessionStorage.qaDnt || '0'},
            globalPrivacyControl: {value:sessionStorage.qaGpc === '1'}
        });
        const Original = window.Image;
        window.Image = class extends Original {
            set src(url) {
                const u = new URL(url, location.href);
                if (u.hostname.endsWith('.goatcounter.com')) {
                    window.eventsQA.push(u.searchParams.get('p'));
                } else super.src = url;
            }
            get src() { return super.src; }
        };
        if (sessionStorage.qaBlocked) {
            Object.defineProperty(window, 'localStorage', {get(){ throw new DOMException('Blocked','SecurityError'); }});
        }
    """)
    p.goto(BASE + 'labs/?q=private-text')
    p.click('.lib-open')
    p.click('.library summary')
    assert not p.is_checked('#stats-pref')
    assert not p.evaluate("eventsQA.some(e => e.startsWith('orbit-') || e.includes('private-text'))")
    p.check('#stats-pref')
    p.keyboard.press('Escape')
    p.locator('.pie-pad [data-command]').first.click()
    p.locator('.pie-pad [data-command]').last.click()
    p.locator('#daily-choices button').filter(has_text='hành lý').click()
    events = p.evaluate('eventsQA')
    for name in ('d0-2026-12-20', 'lab-piewheel-start', 'lab-piewheel-complete', 'daily-start', 'daily-complete'):
        assert events.count('orbit-' + name) == 1, events
    for delta in (1, 7, 8, 30):
        p.evaluate("d => sessionStorage.qaTime=new Date(Date.parse('2026-12-20T08:00:00Z')+86400000*d).toISOString()", delta)
        p.reload()
        milestone = p.evaluate("eventsQA.filter(e => e.startsWith('orbit-d'))")
        assert milestone == (['orbit-d%d-2026-12-20' % delta] if delta in (7, 30) else []), milestone
        p.reload()
        assert not p.evaluate("eventsQA.some(e => e.startsWith('orbit-d'))")
    for key in ('qaDnt', 'qaGpc'):
        p.evaluate("k => sessionStorage[k]='1'", key)
        p.reload()
        p.click('.lib-open')
        assert p.is_disabled('#stats-pref') and not p.evaluate('eventsQA.length')
        p.evaluate("k => sessionStorage.removeItem(k)", key)
    p.evaluate("sessionStorage.qaBlocked='1'")
    p.reload()
    p.click('.lib-open')
    assert 'Không thể lưu' in p.inner_text('.lib-status')
    p.keyboard.press('Escape')
    p.locator('#daily-choices button').first.click()
    assert p.inner_text('#daily-result')
    p.reload()
    assert not p.inner_text('#daily-result') and not p.evaluate('eventsQA.length')
    print('Đạt quyền riêng tư, mốc D0/D7/D30 mô phỏng, DNT, GPC và chặn lưu trữ.')


if __name__ == '__main__':
    assert (SITE / '404.html').is_file(), 'Cần thư mục site của artifact DevOrbit'
    with sync_playwright() as pw:
        engine = os.getenv('PW_BROWSER', 'chromium')
        browser = getattr(pw, engine).launch(**({'channel':'msedge'} if engine == 'chromium' else {}))
        responsive_home(browser)
        downloads(browser)
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        page.set_default_timeout(11000)
        page.route('**/*', serve)
        page.add_init_script("""{
          const original = Date.now;
          Date.now = () => sessionStorage.qaTime ? Date.parse(sessionStorage.qaTime) : original();
        }""")
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        for test in (search, navigation, gallery, study, undo_saved, updates, revisit, profile, privacy):
            test(page)
        assert not errors, errors
        browser.close()
