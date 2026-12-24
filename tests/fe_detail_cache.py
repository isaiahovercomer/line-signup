# 前端回歸測試：活動詳情的登記名單快取（python3 tests/fe_detail_cache.py）
# 伺服器拒絕時不再顯示手機上存的名單；斷網才保留；登出／刪除個資時清掉
import http.server, threading, functools, os
from playwright.sync_api import sync_playwright
http.server.SimpleHTTPRequestHandler.log_message=lambda *a:None
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8768),functools.partial(http.server.SimpleHTTPRequestHandler, directory=os.path.join(os.path.dirname(__file__),'..')))
threading.Thread(target=srv.serve_forever,daemon=True).start()
res=[]
def ok(n,c,i=''): res.append(('PASS' if c else 'FAIL',n,'' if c else str(i)[:300]))
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_page(viewport={'width':390,'height':844},locale='zh-TW')
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://127.0.0.1:8768/index.html?demo&cachetest&notour=1'); pg.wait_for_timeout(1200)
    seed = """() => { const d = { event: { ...EVENTS[0] }, attendees: [{ time: '1/1 10:00', name: '測試甲', lineName: 'A', answers: [], uid: 'Uxx' }] };
      DETAIL_CACHE[EVENTS[0].id] = d; saveDetails(); return EVENTS[0].id; }"""
    # D1 伺服器回覆沒有權限：刪掉快取並離開詳情
    eid = pg.evaluate(seed)
    r = pg.evaluate("""async id => { const orig = api; api = async (a, d) => { if (a === 'eventDetail') throw new Error('只有活動建立者或管理員可以管理'); return orig(a, d); };
      ROUTE = { view: 'detail', id }; await renderDetail(id); api = orig;
      return { kept: !!DETAIL_CACHE[id], stored: (localStorage.getItem('signup.detail') || '').includes('測試甲'), view: ROUTE.view }; }""", eid)
    ok('D1 沒有權限→不再保留名單', not r['kept'] and not r['stored'], r)
    ok('D1 沒有權限→回到列表', r['view'] == 'tabs', r)
    # D2 斷網：保留上次的名單
    eid = pg.evaluate(seed)
    r = pg.evaluate("""async id => { const orig = api; api = async (a, d) => { if (a === 'eventDetail') throw new TypeError('Failed to fetch'); return orig(a, d); };
      ROUTE = { view: 'detail', id }; await renderDetail(id); api = orig;
      return { kept: !!DETAIL_CACHE[id], view: ROUTE.view }; }""", eid)
    ok('D2 斷網→保留名單、留在詳情', r['kept'] and r['view'] == 'detail', r)
    # D3 登出（通行證失效）清掉名單
    r = pg.evaluate("""() => { setSession(null); return { mem: Object.keys(DETAIL_CACHE).length, stored: localStorage.getItem('signup.detail') }; }""")
    ok('D3 登出→清掉手機上的名單', r['mem'] == 0 and r['stored'] is None, r)
    ok('沒有頁面錯誤', not errs, errs)
    b.close()
for s,n,i in res: print(s,n,i)
fails=sum(1 for x in res if x[0]=='FAIL'); print(f'{fails} FAIL / {len(res)}')
raise SystemExit(1 if fails else 0)
