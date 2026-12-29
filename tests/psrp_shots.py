"""訓練人數回報（?psrp）：手機尺寸截圖＋流程測試（預覽模式）。用法：python3 tests/psrp_shots.py [輸出資料夾]"""
import asyncio, json, os, sys, subprocess, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/psrp-shots'
os.makedirs(OUT, exist_ok=True)
PORT = 8765
BASE = f'http://127.0.0.1:{PORT}/index.html'
Q = '?demo&psrp&notour&fast'
fails = []
def check(cond, msg):
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: fails.append(msg)

async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
            async def page_for(query, name=None, full=True, width=390, height=844, wait='#psrp header.top'):
                ctx = await b.new_context(viewport={'width': width, 'height': height}, device_scale_factor=2, locale='zh-TW')
                pg = await ctx.new_page()
                errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'net::' not in m.text and 'Failed to load resource' not in m.text else None)
                await pg.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())  # 擋掉外部請求
                await pg.goto(BASE + query)
                await pg.wait_for_selector(wait)
                await pg.wait_for_timeout(250)
                if name: await pg.screenshot(path=f'{OUT}/{name}.png', full_page=full)
                pg._errs = errs
                return pg
            vals_of = lambda pg: pg.evaluate("() => [...document.querySelector('#psrp').shadowRoot.querySelectorAll('input.n')].map(i => i.value)")

            print('1. 第一次使用：選區 → 選場地 → 新增場地')
            pg = await page_for(Q + '&pv=first', '01-district')
            check(await pg.locator('.dbtn').count() == 10, '十個照顧區按鈕')
            await pg.click('.dbtn:has-text("南二")'); await pg.wait_for_timeout(150)
            await pg.screenshot(path=f'{OUT}/02-venue.png', full_page=True)
            check(await pg.locator('.opt').count() == 1, '南二有一個既有場地')
            await pg.click('[data-act="adding"]'); await pg.fill('#new-venue', '　＝新場地Ａ '); await pg.click('[data-act="addvenue"]'); await pg.wait_for_timeout(150)
            w = await pg.inner_text('.where .val')
            check('南二' in w and '新場地A' in w, '新增場地後顯示「南二・新場地A」（全形轉半形、去掉 =）')
            check(await pg.locator('input.n').count() == 3, '出現 3 個要填的欄位')
            check(not pg._errs, f'沒有錯誤 {pg._errs}')

            print('2. 回報頁：填數字、人數說明、送出、加總')
            pg = await page_for(Q, '03-report')
            check((await pg.inner_text('.chip[aria-pressed="true"] .l2')).startswith('夜間班（12/29）'), '12/24 開啟時預設跳到第一班 夜間班（12/29）')
            check(await vals_of(pg) == ['18', '4', '2'], '已回報過的場地帶入原本的數字')
            ex = (await pg.inner_text('#explain')).replace(' ', '')
            check(ex == '總共有4位青職，18位社區（含大專），總人數為22＝4+18人。其中有2位兒童家長。', f'人數說明：{ex}')
            await pg.fill('#n0', '２０'); await pg.click('[data-f="青職"][data-by="1"]'); await pg.click('[data-f="兒童家長"][data-by="-1"]')
            ex = (await pg.inner_text('#explain')).replace(' ', '')
            check(ex == '總共有5位青職，20位社區（含大專），總人數為25＝5+20人。其中有1位兒童家長。', f'改數字後說明即時更新：{ex}')
            await pg.screenshot(path=f'{OUT}/04-report-filled.png', full_page=True)
            await pg.fill('#n2', '30'); await pg.click('#submit'); await pg.wait_for_timeout(250)
            check(await pg.locator('.sheet').count() == 0 and '不能比總人數' in await pg.inner_text('#psrp #toast'), '兒童家長比總人數多 → 擋下不送出')
            await pg.fill('#n2', '1'); await pg.click('#submit'); await pg.wait_for_selector('.sheet'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'{OUT}/05-done.png')
            card = await pg.evaluate("() => window.__psrpLastCard")
            hl = card['contents']['header']['contents'][0]['text']
            check('更新了 南一' in hl and '36 → 39' in hl, f'更新回報的圖卡寫「更新了」和人數變化：{hl}')
            marked = [r for r in card['contents']['body']['contents'] if r.get('backgroundColor')]
            check(len(marked) == 1 and '南一' in json.dumps(marked[0], ensure_ascii=False), '圖卡上這次更新的照顧區加底色')
            check('2 個場地' in json.dumps(card, ensure_ascii=False) and '×' not in json.dumps(card, ensure_ascii=False), '多個場地寫「2 個場地」，不再是容易誤會的 ×2')
            pills = await pg.inner_text('.sheet .pills')
            check('32' in pills and '7' in pills and '3' in pills, f'送出後同區兩個場地加總：社區 32、青職 7、兒童家長 3 → {pills!r}')
            dx = (await pg.inner_text('.sheet .explain')).replace(' ', '')
            check(dx == '南一：總共有7位青職，32位社區（含大專），總人數為39＝7+32人。其中有3位兒童家長。', f'完成畫面的說明：{dx}')
            await pg.click('[data-act="gotoprogress"]'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'{OUT}/06-progress.png', full_page=True)
            head = (await pg.inner_text('table.pt thead')).split()
            check(head == ['照顧區', '社區', '青職', '總人數', '兒童家長'], f'進度表欄位順序 {head}')
            row = (await pg.inner_text('tr.d[data-k="南一"]')).split('\t')[1:]
            check(row == ['32', '7', '39', '3'], f'進度表南一：社區 32、青職 7、總人數 39、兒童家長 3 → {row}')
            check(await pg.locator('tr.sub').count() == 2, '展開後看到兩個場地的明細')
            check('5／10' in await pg.inner_text('.stat .big') and '185' in await pg.inner_text('.stat'), '已回報 5／10 區，共 185 人（不含兒童家長）')
            foot = (await pg.inner_text('table.pt tfoot')).split('\t')[1:]
            check(foot == ['155', '30', '185', '16'], f'全部合計：社區 155、青職 30、總人數 185、兒童家長 16 → {foot}')
            check('總人數＝青職＋社區' in await pg.inner_text('.fnote'), '表格下面有算法說明')
            check(not pg._errs, f'沒有錯誤 {pg._errs}')

            print('3. 換一班、刪除回報')
            pg = await page_for(Q)
            await pg.click('.chip:has-text("日間班（12/30）")'); await pg.wait_for_timeout(100)
            check(await vals_of(pg) == ['', '', ''], '沒回報過的班是空的')
            check(await pg.locator('.vrow').count() == 1, '看得到同區乙會所已回報')
            await pg.click('.vrow [data-act="rm"]'); await pg.wait_for_timeout(100)
            check('再按一次' in await pg.inner_text('.vrow [data-act="rm"]'), '刪除要按兩次確認')
            await pg.click('.vrow [data-act="rm"]'); await pg.wait_for_timeout(200)
            check(await pg.locator('.vrow').count() == 0, '刪除後清單清空')
            check('其他班還有 1 筆' in await pg.inner_text('#psrp #toast'), '乙會所在別班還有回報 → 提示場地名稱還留著')
            await pg.click('[data-act="rewhere"]'); await pg.wait_for_timeout(100)
            check(await pg.locator('.opt').count() == 2, '場地名單還有甲會所、乙會所')
            await pg.click('.opt:has-text("乙會所")'); await pg.click('.chip:has-text("夜間班（12/29）")'); await pg.wait_for_timeout(100)
            await pg.click('.vrow:has-text("乙會所") [data-act="rm"]'); await pg.wait_for_timeout(80); await pg.click('.vrow:has-text("乙會所") [data-act="rm"]'); await pg.wait_for_timeout(250)
            check('場地名稱也一併從名單移除' in await pg.inner_text('#psrp #toast'), '乙會所最後一筆回報刪掉 → 提示場地名稱一併移除')
            check(await pg.locator('.opt').count() == 1 and await pg.locator('.where').count() == 1 and '乙會所' not in await pg.inner_text('#psrp #pg'), '自動回到選場地，名單只剩甲會所，畫面上不再出現乙會所')
            await pg.click('[data-act="adding"]'); await pg.fill('#new-venue', '新場地'); await pg.click('[data-act="addvenue"]'); await pg.wait_for_timeout(100)
            await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(100)
            check('新場地' in await pg.inner_text('.where .val') and await pg.locator('input.n').count() == 3, '剛輸入還沒送出的新場地不會被清掉')

            print('4. 日期判斷與圖卡連結')
            for q, want in [('today=2026-12-30&hour=9', '日間班（12/30）'), ('today=2026-12-30&hour=20', '夜間班（12/30）'), ('today=2027-01-02&hour=10', '週末班（1/2）'), ('today=2027-01-09&hour=10', '日間班（1/8）')]:
                pg = await page_for(f'{Q}&{q}')
                got = await pg.inner_text('.chip[aria-pressed="true"] .l2')
                check(got == want, f'{q} → {got}')
            pg = await page_for('?demo&notour&fast&today=2026-12-30&hour=20&psrp=' + '第七、八篇｜週末班（1/3）')
            check(await pg.inner_text('.chip[aria-pressed="true"] .l2') == '週末班（1/3）', '連結指定的班優先')
            pg = await page_for(Q + '&today=2026-12-30&hour=20', '07-today')
            check(await pg.locator('.chip.today').count() == 2, '12/30 有兩班標「今天」')
            pg = await page_for('?demo&notour&fast&pv=x&d=西二&v=己會所&psrp=' + '第一篇｜夜間班（12/29）')
            w = await pg.inner_text('.where .val')
            check('西二' in w and '己會所' in w and await vals_of(pg) == ['25', '3', '4'], '連結指定 西二・己會所，並帶入該場地的數字')
            pg = await page_for(Q + '&p=1'); check(await pg.locator('table.pt').count() == 1, '連結帶 p=1 → 直接看進度')

            print('5. 其他分頁')
            pg = await page_for(Q + '&tab=progress', '08-progress-top', full=False)
            await pg.click('#mx summary'); await pg.wait_for_timeout(100); await pg.screenshot(path=f'{OUT}/09-matrix.png', full_page=True)
            check(await pg.locator('.mx .dot.on').count() == 7, '總覽：7 個綠點（第一班 5 區＋第二班 2 區）')
            pg = await page_for(Q + '&tab=send', '10-send')
            await pg.select_option('[data-chg="sendd"]', '南一'); await pg.wait_for_timeout(100)
            await pg.select_option('[data-chg="sendv"]', '甲會所'); await pg.wait_for_timeout(100)
            check('南一・甲會所' in await pg.inner_text('.mock') and '兒童家長是其中的人數' in await pg.inner_text('.mock'), '預覽圖卡顯示指定對象與算法說明')
            check('?psrp=' in await pg.inner_text('.urlbox'), '固定入口連結帶 ?psrp=')
            await pg.screenshot(path=f'{OUT}/11-send-target.png', full_page=True)
            pg = await page_for(Q + '&tab=admin'); await pg.wait_for_selector('[data-chg="settab"]'); await pg.screenshot(path=f'{OUT}/12-admin.png', full_page=True)
            await pg.fill('#va-南三', '辛會所'); await pg.click('[data-act="vadd"][data-d="南三"]'); await pg.wait_for_timeout(150)
            check(await pg.locator('.vtag:has-text("辛會所")').count() == 1, '管理頁新增場地')
            pg.once('dialog', lambda d: asyncio.ensure_future(d.accept('壬會所')))
            await pg.click('.vtag:has-text("辛會所") [data-act="vrename"]'); await pg.wait_for_timeout(200)
            check(await pg.locator('.vtag:has-text("壬會所")').count() == 1, '場地改名')
            await pg.click('.vtag:has-text("壬會所") [data-act="vdel"]'); await pg.wait_for_timeout(80); await pg.click('.vtag:has-text("壬會所") [data-act="vdel"]'); await pg.wait_for_timeout(200)
            check(await pg.locator('.vtag:has-text("壬會所")').count() == 0, '場地刪除（按兩次）')
            for i in range(2): await pg.click('.vtag:has-text("乙會所") [data-act="vdel"]'); await pg.wait_for_timeout(450)
            check(await pg.locator('.vtag:has-text("乙會所")').count() == 1 and '還有 2 筆回報' in await pg.inner_text('#psrp #toast'), '有回報的場地：按兩次後先提示還有 2 筆回報')
            await pg.click('.vtag:has-text("乙會所") [data-act="vdel"]'); await pg.wait_for_timeout(450)
            check(await pg.locator('.vtag:has-text("乙會所")').count() == 0 and '和它的 2 筆回報' in await pg.inner_text('#psrp #toast'), '再按一次 → 連同 2 筆回報一起刪除')
            await pg.uncheck('[data-chg="allow"]'); await pg.click('[data-act="resync"]'); await pg.wait_for_timeout(150)
            await pg.select_option('[data-chg="settab"]', '2026七月訓練禱研背講'); await pg.wait_for_timeout(200)
            for act in ['help', 'mydata']:
                await pg.click(f'[data-act="{act}"]'); await pg.wait_for_selector('.sheet'); await pg.wait_for_timeout(450)
                if act == 'help': check('總共有 X 位青職，Y 位社區（含大專），總人數為 Z ＝ X + Y 人。其中有 P 位兒童家長。' in (await pg.evaluate("() => { const r = document.querySelector('#psrp').shadowRoot; r.querySelector('[data-act=tournext]').click(); return r.querySelector('.sheet').innerText; }")), '使用說明第二步有人數算法那一句')
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(60)
                check(await pg.locator('.sheet').count() == 0, f'{act} 視窗可開可關')
            check(not pg._errs, f'管理頁整輪操作沒有錯誤 {pg._errs}')
            pg = await page_for('?demo&psrp&fast', '13-tour', full=False)
            check(await pg.locator('.sheet .tour-step').count() == 1, '第一次使用出現使用說明')
            for _ in range(4): await pg.click('[data-act="tournext"]'); await pg.wait_for_timeout(60)
            check(await pg.locator('.sheet').count() == 0, '說明四步走完會關閉')
            pg = await page_for(Q + '&pv=done', '15-done-sheet', full=False)

            print('6. 和平台的銜接')
            pg = await page_for(Q)
            await pg.click('#language-switch'); await pg.wait_for_timeout(150)
            check('Update report' in await pg.inner_text('#submit') and 'In total' in await pg.inner_text('#explain'), '按平台右上角的語言鈕，這一頁跟著切成英文')
            await pg.screenshot(path=f'{OUT}/14-english.png', full_page=True)
            await pg.click('#language-switch'); await pg.wait_for_timeout(100)
            check('更新回報' in await pg.inner_text('#submit') and 'v1.' in await pg.inner_text('#app-ver'), '切回中文；頁面最下面有平台版本號')
            await pg.click('#psrp a.back'); await pg.wait_for_timeout(600)
            check(await pg.locator('#psrp').count() == 0, '左上角的 ‹ 回到平台首頁')
            pg = await page_for('?demo&notour', wait='#app .tabs')
            await pg.click('[data-tab="sent"]'); await pg.wait_for_timeout(300)
            check(await pg.locator('#psrp-entry').count() == 1, '平台「已發布」最上面有「訓練人數回報」入口（管理員）')
            await pg.screenshot(path=f'{OUT}/16-platform-entry.png', full_page=False)
            await pg.click('#psrp-entry'); await pg.wait_for_selector('#psrp header.top'); await pg.wait_for_timeout(200)
            check(await pg.locator('#fill').count() == 1, '點入口會進到回報頁')
            check(not pg._errs, f'沒有錯誤 {pg._errs}')
            sm = await page_for(Q, '17-small', width=320, height=640)
            over = await sm.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            check(over <= 0, f'320px 寬不會左右溢出（多出 {over}px）')

            print('7. LINE 圖卡 JSON')
            pg = await page_for(Q)
            cards = await pg.evaluate('''async () => { const T = (await import('./psrp.js?v=' + APP_VERSION))._test(); const u = T.unitByKey(T.S.unit);
              return { invite: T.buildInviteFlex(u, {d:'', v:''}), target: T.buildInviteFlex(u, {d:'南一', v:'甲會所'}), prog: T.buildProgressFlex(u, T.t('cardWho', {who:'簡晨光', d:'南一', v:'甲會所'})) }; }''')
            json.dump(cards, open(f'{OUT}/flex.json', 'w'), ensure_ascii=False, indent=1)
            def walk(n, path, bad):
                if isinstance(n, dict):
                    ty = n.get('type')
                    if ty == 'text' and 'contents' not in n and not str(n.get('text', '')): bad.append(path + ' 空字串')
                    if ty == 'box' and not n.get('contents'): bad.append(path + ' 空的 box')
                    if 'action' in n:
                        a = n['action']
                        if a.get('type') == 'uri' and (not a.get('uri', '').startswith('https://liff.line.me/') or '?psrp=' not in a['uri'] or len(a['uri']) > 1000): bad.append(path + ' uri 有問題 ' + a.get('uri', ''))
                        if len(a.get('label', '')) > 40: bad.append(path + ' label 太長')
                    for k, v in n.items(): walk(v, path + '/' + k, bad)
                elif isinstance(n, list):
                    for i, v in enumerate(n): walk(v, f'{path}[{i}]', bad)
            for k, c in cards.items():
                bad = []; walk(c['contents'], k, bad); size = len(json.dumps(c, ensure_ascii=False).encode())
                check(not bad and size < 30000 and 0 < len(c['altText']) <= 400, f'{k}: {size} bytes, altText {len(c["altText"])} 字 {bad}')
            hdr = [c.get('text') for c in cards['prog']['contents']['body']['contents'][0]['contents']]
            check(hdr == ['照顧區', '社區', '青職', '總人數', '兒童家長'], f'進度卡欄位順序 {hdr}')
            print('   進度卡 altText:', cards['prog']['altText'])
            print('   回報按鈕連結:', cards['target']['contents']['footer']['contents'][0]['action']['uri'])
            await b.close()
    finally:
        srv.terminate()
    print('\n' + (f'{len(fails)} 項不符：' + '；'.join(fails) if fails else '全部通過'))
    sys.exit(1 if fails else 0)
asyncio.run(main())
