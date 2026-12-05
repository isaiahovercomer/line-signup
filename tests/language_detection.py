import http.server, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/?demo&notour=1'
shots = Path('/workspace/ui-polish-2026-12/shots/signup')
shots.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    for locale, expected in [('zh-TW', 'zh-Hant'), ('en-US', 'en'), ('ja-JP', 'en')]:
        page = browser.new_page(locale=locale, viewport={'width': 390, 'height': 844})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url, wait_until='domcontentloaded')
        page.locator('#language-switch').wait_for()
        assert page.locator('html').get_attribute('lang') == expected, locale
        assert page.locator('.form-title').inner_text() == ('填寫活動資訊' if expected == 'zh-Hant' else 'Event information')
        assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), locale
        switch = page.locator('#language-switch')
        box = switch.bounding_box()
        assert box['width'] >= 44 and box['height'] >= 44, box
        assert page.evaluate('''el => { const r=el.getBoundingClientRect(); return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === el || el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)); }''', switch.element_handle())
        help_box = page.locator('#help').bounding_box()
        assert box['x'] + box['width'] <= help_box['x'] or help_box['x'] + help_box['width'] <= box['x'] or box['y'] + box['height'] <= help_box['y'] or help_box['y'] + help_box['height'] <= box['y'], 'Language switch overlaps help'
        page.screenshot(path=str(shots / f'lang-{locale}.png'), full_page=True)
        switch.click()
        changed = 'en' if expected == 'zh-Hant' else 'zh-Hant'
        assert page.locator('html').get_attribute('lang') == changed
        page.reload(wait_until='domcontentloaded')
        assert page.locator('html').get_attribute('lang') == changed
        assert not errors, errors
        page.close()
    # A Chinese preference anywhere in navigator.languages selects Chinese.
    page = browser.new_page(locale='ja-JP')
    page.add_init_script("Object.defineProperty(navigator, 'languages', {get: () => ['ja-JP', 'zh-Hans']})")
    page.goto(url, wait_until='domcontentloaded')
    assert page.locator('html').get_attribute('lang') == 'zh-Hant'
    browser.close()
server.shutdown()
print('Language detection and persistence passed')
