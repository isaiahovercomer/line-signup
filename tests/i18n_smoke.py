import http.server, threading, re
from playwright.sync_api import sync_playwright
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(headless=True)
 for width in (1280,390):
  page=b.new_page(locale='en-US',viewport={'width':width,'height':900})
  errors=[]; page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?demo&notour=1',wait_until='domcontentloaded')
  page.wait_for_timeout(3000)
  page.screenshot(path=f'/workspace/ui-polish-2026-12/shots/line-signup/after-en-{width}.png',full_page=True)
  print(width,'lang',page.locator('html').get_attribute('lang'),'heading',page.locator('h1').first.inner_text(),'overflow',page.evaluate('document.documentElement.scrollWidth > innerWidth'),'errors',errors)
  visible_cjk = bool(re.search('[\u4e00-\u9fff]',page.locator('.form-title').inner_text()))
  print('CJK visible:', visible_cjk)
  assert not visible_cjk, 'English form heading still contains Chinese text'
  # These are interface regions, excluding event and member data.
  for selector in ('.tone-head', '.kind-pick', '#r-help', '.page-foot'):
   text = page.locator(selector).first.inner_text()
   assert not re.search('[\u4e00-\u9fff]', text), f'{selector} contains untranslated interface text: {text}'
  page.locator('#language-switch').click();page.reload(wait_until='domcontentloaded');page.wait_for_timeout(1000)
  print('persisted:',page.locator('html').get_attribute('lang'))
  page.close()
 b.close()
server.shutdown()
