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
  for selector in ('.tone-head', '.kind-pick', '#r-help', '.page-foot', '.pv-label', '.tones', '.remind-pick', '.templates h2', '.desc-help', '#map-help', '#q-chips'):
   text = page.locator(selector).first.inner_text()
   assert not re.search('[\u4e00-\u9fff]', text), f'{selector} contains untranslated interface text: {text}'
  assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), 'Horizontal overflow'
  assert not errors, f'Page errors: {errors}'
  assert not re.search('[\u4e00-\u9fff]', page.locator('#pv .fake-btn').inner_text()), 'Default preview button is untranslated'
  assert not re.search('[\u4e00-\u9fff]', page.locator('#app-ver').inner_text()), 'Application version footer is untranslated'
  page.locator('#help').click()
  page.locator('.tour-bubble').wait_for()
  assert not re.search('[\u4e00-\u9fff]', page.locator('.tour-bubble').inner_text()), 'English tutorial contains untranslated interface text'
  page.locator('.tour-skip').click()
  page.locator('[data-kind=meeting]').click()
  assert not re.search('[\u4e00-\u9fff]', page.locator('#plan-box').inner_text()), 'Meeting editor contains untranslated interface text'
  page.locator('[data-pa=addFlow]').click()
  assert not re.search('[\u4e00-\u9fff]', page.locator('#plan-box').inner_text()), 'Meeting segment controls contain untranslated interface text'
  page.locator('[data-pa=addRole]').click()
  assert not re.search('[\u4e00-\u9fff]', page.locator('#plan-box').inner_text()), 'Service controls contain untranslated interface text'
  page.locator('[data-kind=simple]').click()
  page.locator('[data-tab=sent]').click()
  for selector in ('.weekly-entry', '.stub-card .state', '.stub-card .count'):
   for node in page.locator(selector).all():
    assert not re.search('[\u4e00-\u9fff]', node.inner_text()), f'{selector} contains untranslated interface text: {node.inner_text()}'
  cleanup = page.locator('.cleanup').first.locator('b, button').all_inner_texts()
  cleanup = ' '.join(cleanup)
  assert not re.search('[\u4e00-\u9fff]', cleanup), f'Published notices contain untranslated interface text: {cleanup}'
  sent_controls = page.locator('.list-head').inner_text()
  assert not re.search('[\u4e00-\u9fff]', sent_controls), f'Published controls contain untranslated interface text: {sent_controls}'
  page.locator('[data-open]').first.click()
  page.locator('#edit').wait_for()
  for selector in ('.subbar', '.btn-row', '.roll-head', '.stat .meta'):
   for node in page.locator(selector).all():
    assert not re.search('[\u4e00-\u9fff]', node.inner_text()), f'{selector} contains untranslated interface text: {node.inner_text()}'
  page.locator('#back').click()
  page.locator('[data-tab=members]').click()
  page.locator('#add').wait_for()
  member_form = page.locator('#add').inner_text()
  assert not re.search('[\u4e00-\u9fff]', member_form), f'Member form contains untranslated interface text: {member_form}'
  page.locator('[data-tab=new]').click()
  page.locator('[data-k=title]').fill('Draft in progress')
  page.locator('#language-switch').click()
  assert page.locator('[data-k=title]').input_value() == 'Draft in progress', 'Switching languages lost the draft'
  assert page.locator('#pv .fake-btn').inner_text() == '我要登記', 'Preview did not update after switching'

  assert page.locator('#r-help').inner_text() == '先填開始時間，才能設定提醒。', 'Reminder did not update after switching'
  assert '新增問題' in page.locator('#q-chips').inner_text(), 'Questions did not update after switching'
  page.reload(wait_until='domcontentloaded');page.wait_for_timeout(1000)
  print('persisted:',page.locator('html').get_attribute('lang'))
  page.close()
 # Weekly setup and personal information interface, excluding spreadsheet and member data.
 page=b.new_page(locale='en-US',viewport={'width':390,'height':900})
 page.goto(f'http://127.0.0.1:{server.server_port}/?demo&notour=1',wait_until='domcontentloaded')
 page.locator('[data-tab=sent]').click()
 page.locator('#weekly-entry').click()
 page.locator('#wk-url').wait_for()
 for selector in ('.subbar', '#wk > .help', '#wk label', '#wk-check'):
  assert not re.search('[\u4e00-\u9fff]', page.locator(selector).first.inner_text()), f'{selector} is untranslated'
 page.locator('#wk-url').fill('https://example.com/sheet')
 page.locator('#wk-check').click()
 page.locator('#wk-add-save').wait_for()
 for selector in ('#wk-add-save', '#wk-add-cancel', '.wk-when'):
  assert not re.search('[\u4e00-\u9fff]',page.locator(selector).inner_text()), f'{selector} is untranslated'
 assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
 page.goto(f'http://127.0.0.1:{server.server_port}/?demo&mydata&notour=1',wait_until='domcontentloaded')
 page.locator('#md-del').wait_for()
 for selector in ('#md-del', '.mydata dt'):
  for node in page.locator(selector).all():
   assert not re.search('[\u4e00-\u9fff]',node.inner_text()), f'{selector} is untranslated'
 page.close()
 # The result stamp is interface copy, rather than an event or attendee value.
 page=b.new_page(locale='en-US', viewport={'width':390,'height':900})
 page.goto(f'http://127.0.0.1:{server.server_port}/?demo=already&notour=1',wait_until='domcontentloaded')
 page.locator('.stamp').wait_for()
 assert not re.search('[\u4e00-\u9fff]', page.locator('.stamp').first.inner_text()), 'Signup result stamp is untranslated'
 page.locator('#language-switch').click()
 assert page.locator('html').get_attribute('lang') == 'zh-Hant'
 assert page.locator('.stamp').first.inner_text() == '已登記'
 page.locator('#language-switch').click()
 assert page.locator('.stamp').first.inner_text() == 'Signed up'
 page.close()
 page=b.new_page(locale='en-US', viewport={'width':390,'height':900})
 page.goto(f'http://127.0.0.1:{server.server_port}/?demo=wk&notour=1', wait_until='domcontentloaded')
 page.locator('.wk-slots').wait_for()
 for selector in ('.wk-slots', '.solo > .help'):
  assert not re.search('[\u4e00-\u9fff]', page.locator(selector).inner_text()), f'{selector} remains untranslated'
 assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
 page.close()
 b.close()
server.shutdown()
