import http.server, threading, re
from playwright.sync_api import sync_playwright
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/?demo&notour=1'
def english(locator):
 text=locator.inner_text()
 assert not re.search(r'[\u3400-\u9fff]',text),f'Untranslated: {text}'
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True)
 for width in [1280,390]:
  page=browser.new_page(locale='en-US',viewport={'width':width,'height':900})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(base,wait_until='domcontentloaded')
  cards=page.evaluate('''() => {
    const ev={id:'test', title:'Event', date:'May 1', place:'Venue', capacity:4,
      deadline:'2027-05-01 12:00', count:0, button:'Join', theme:'classic', questions:[],
      plan:{signup:true, flow:[{start:'10:00',title:'Prayer'}], roles:[]}};
    return JSON.stringify([buildFlex(ev), buildRemindFlex(ev), buildMeetingFlex(ev), buildRollFlex(ev, [], 'Sam')]);
  }''')
  assert not re.search(r'[\u3400-\u9fff]', cards), f'Untranslated LINE card: {cards}'
  page.locator('[data-k=title]').fill('Community gathering')
  page.locator('[data-k=start]').fill('2027-05-01T12:00')
  english(page.locator('#pv'))
  page.locator('[data-rh="24"]').scroll_into_view_if_needed()
  page.evaluate("document.querySelector('[data-rh=\"24\"]').scrollIntoView({block:'center'})")
  page.locator('[data-rh="24"]').click()
  english(page.locator('#r-mail'))
  page.locator('#send').click()
  page.locator('.sent-sheet').wait_for()
  english(page.locator('.sent-sheet'))
  assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
  page.locator('.sent-sheet [data-i="0"]').click()
  page.locator('#del').click();english(page.locator('#del'))
  page.locator('#language-switch').click()
  assert page.locator('html').get_attribute('lang')=='zh-Hant'
  page.reload(wait_until='domcontentloaded')
  assert page.locator('html').get_attribute('lang')=='zh-Hant'
  page.locator('#language-switch').click()
  page.reload(wait_until='domcontentloaded')
  assert page.locator('html').get_attribute('lang')=='en'
  assert not errors,errors
  page.close()
 browser.close()
server.shutdown()
