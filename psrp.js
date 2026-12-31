/* 訓練禱研背講人數回報 —「LINE簡易活動登記建立平台」的內頁。
   網址帶 ?psrp 時由 index.html 動態載入：import('./psrp.js').then(m => m.start({...}))。
   畫面畫在 Shadow DOM 裡，樣式不會和平台互相影響；LINE 登入、通行證、後端網址、語言設定都沿用平台的。
   後端在 Code.gs 最下面的 PSRP 區塊（action: 'psrp'）。 */
const CSS = `
  /* 沿用平台的配色（--sky、--line、--chrome… 會從平台頁面繼承進來），這裡只補平台沒有的 */
  :host { display: block; color: var(--ink); font-family: var(--sans); font-size: 16px; line-height: 1.6;
    --bg: var(--sky); --bg-2: var(--sky-2); --primary: var(--line); --primary-dark: var(--line-dark);
    --amber: #B9780F; --amber-soft: #FFF3DC; --ok: #2F7A4F; --ok-soft: #E3F1E7; --danger: var(--stamp); --danger-soft: #FBE9E6; }
  * { box-sizing: border-box; }
  button, input, select { font: inherit; color: inherit; }
  button { cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  :focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
  [hidden] { display: none !important; }
  #pg { min-height: 60vh; }

  /* ---------- 頁首 ---------- */
  header.top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin: 0 -16px; padding: calc(16px + env(safe-area-inset-top)) 100px 14px 16px; background: var(--chrome); border-bottom: 3px solid var(--marigold); }
  header.top .brand { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
  header.top .back { flex: none; font-size: 30px; line-height: 1; color: var(--primary-dark); text-decoration: none; padding: 4px 6px 8px 0; margin-right: -4px; min-width: 24px; min-height: 44px; display: flex; align-items: center; }
  header.top .logo { width: 40px; height: 40px; flex: none; border-radius: 10px; }
  header.top h1 { font-family: var(--serif); font-weight: 900; font-size: 20px; letter-spacing: .04em; margin: 0; line-height: 1.25; }
  header.top .sub { font-size: 12.5px; color: var(--ink-2); line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  header.top .side { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex: none; }
  header.top .who { font-size: 13px; color: var(--primary-dark); max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lang { border: 1.5px solid var(--primary); background: transparent; color: var(--primary-dark); border-radius: 999px; font-size: 12.5px; font-weight: 700; padding: 3px 10px; min-height: 28px; }
  .demo-note { background: var(--amber-soft); color: #6B4500; font-size: 13px; padding: 8px 12px; border-radius: 10px; margin: 10px 0 0; }

  .tabs { display: flex; gap: 22px; border-bottom: 2px solid var(--rule); margin: 12px 0 4px; }
  .tabs button { background: none; border: 0; padding: 10px 0; font-size: 16px; font-weight: 500; color: var(--ink-2); border-bottom: 3px solid transparent; margin-bottom: -2px; min-height: 44px; white-space: nowrap; }
  .tabs button[aria-selected="true"] { color: var(--ink); border-bottom-color: var(--marigold); font-weight: 700; }

  /* ---------- 卡片 ---------- */
  .card { background: var(--paper); border-radius: 18px; padding: 16px; box-shadow: var(--shadow); margin: 14px 0; }
  .card h2 { font-size: 14px; color: var(--ink-2); font-weight: 700; letter-spacing: .06em; margin: 0 0 10px; }
  .card h3 { font-family: var(--serif); font-size: 20px; font-weight: 900; margin: 0 0 4px; line-height: 1.35; }
  .hint { color: var(--ink-2); font-size: 14px; margin: 4px 0 10px; }
  .hint.ok { color: var(--ok); }
  .q { font-family: var(--serif); font-weight: 900; font-size: 21px; margin: 0 0 12px; line-height: 1.4; }

  .grid5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
  .dbtn { min-height: 54px; border-radius: 14px; border: 1.5px solid var(--rule); background: var(--paper); font-size: 18px; font-weight: 700; padding: 0; }
  .dbtn:active, .opt:active, .chip:active { background: var(--bg-2); }
  .opt { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 54px; text-align: left; border-radius: 14px; border: 1.5px solid var(--rule); background: var(--paper); font-size: 18px; font-weight: 700; padding: 10px 14px; margin-top: 8px; }
  .opt small { font-weight: 400; font-size: 13px; color: var(--ink-2); }
  .opt .tick { color: var(--ok); font-size: 14px; font-weight: 700; white-space: nowrap; }
  .addrow { display: flex; gap: 8px; margin-top: 10px; }
  .text { flex: 1; min-width: 0; height: 52px; border: 2px solid var(--rule); border-radius: 12px; padding: 0 12px; font-size: 17px; background: #fff; }
  .text:focus, .n:focus { border-color: var(--primary); outline: none; }
  select.text { appearance: none; -webkit-appearance: none; background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%2355607A' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 12px center; padding-right: 32px; }

  .where { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .where .lab { font-size: 13px; color: var(--ink-2); line-height: 1.2; }
  .where .val { font-family: var(--serif); font-weight: 900; font-size: 22px; line-height: 1.3; }
  .where .val span { color: var(--marigold); margin: 0 4px; }
  .linkbtn { background: none; border: 0; color: var(--primary); font-weight: 700; font-size: 15px; padding: 8px 4px; min-height: 44px; text-decoration: underline; text-underline-offset: 3px; }
  .linkbtn.danger { color: var(--danger); }

  /* ---------- 班次 ---------- */
  .sect { font-size: 14px; color: var(--ink-2); font-weight: 700; letter-spacing: .06em; margin: 18px 0 8px; }
  .chips { display: flex; gap: 8px; overflow-x: auto; margin: 0 -16px; padding: 2px 16px 10px; scroll-snap-type: x proximity; scrollbar-width: none; }
  .chips::-webkit-scrollbar { display: none; }
  .chip { position: relative; flex: none; min-width: 96px; text-align: left; border-radius: 14px; border: 1.5px solid var(--rule); background: var(--paper); padding: 8px 12px 9px; scroll-snap-align: center; line-height: 1.35; }
  .chip .l1 { display: block; font-size: 13px; color: var(--ink-2); white-space: nowrap; }
  .chip .l2 { display: block; font-size: 16px; font-weight: 700; white-space: nowrap; }
  .chip .st { display: block; font-size: 12px; color: var(--ink-2); margin-top: 2px; white-space: nowrap; }
  .chip .st.done { color: var(--ok); font-weight: 700; }
  .chip.today { border-color: var(--amber); }
  .chip.today .l1::after { content: attr(data-today); margin-left: 6px; background: var(--amber); color: #fff; border-radius: 6px; font-size: 11px; padding: 1px 5px; font-weight: 700; }
  .chip[aria-pressed="true"] { background: var(--primary); border-color: var(--primary); color: #fff; }
  .chip[aria-pressed="true"] .l1, .chip[aria-pressed="true"] .st, .chip[aria-pressed="true"] .st.done { color: var(--chrome); }

  /* ---------- 填數字 ---------- */
  .num { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 12px; padding: 10px 0; }
  .num + .num { border-top: 1px solid var(--rule); }
  .num label { font-size: 19px; font-weight: 700; line-height: 1.3; }
  .num label small { display: block; font-size: 12.5px; font-weight: 400; color: var(--ink-2); }
  .explain { background: var(--bg-2); border-radius: 12px; padding: 12px 14px; margin: 8px 0 14px; font-size: 16px; line-height: 1.75; }
  .explain b { font-size: 21px; font-variant-numeric: tabular-nums; margin: 0 2px; }
  .fnote { font-size: 12.5px; color: var(--ink-2); margin: 10px 0 0; }
  .step { display: flex; align-items: center; gap: 6px; }
  .pm { width: 48px; height: 52px; border-radius: 12px; border: 1.5px solid var(--rule); background: var(--bg-2); font-size: 26px; line-height: 1; font-weight: 500; color: var(--primary-dark); padding: 0; }
  .pm:active { background: var(--chrome); }
  .n { width: 78px; height: 52px; text-align: center; font-size: 26px; font-weight: 700; border: 2px solid var(--rule); border-radius: 12px; font-variant-numeric: tabular-nums; background: #fff; padding: 0; }
  .n::placeholder { color: #B4C2B8; font-weight: 400; }
  .total { display: flex; justify-content: flex-end; align-items: baseline; gap: 8px; padding: 12px 2px 14px; border-top: 2px solid var(--ink); margin-top: 4px; font-size: 16px; color: var(--ink-2); }
  .total b { font-size: 30px; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1; }

  .btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 54px; border-radius: 14px; border: 1.5px solid var(--rule); background: var(--paper); font-size: 17px; font-weight: 700; padding: 10px 16px; text-decoration: none; color: var(--ink); }
  .btn.primary { background: var(--primary); border-color: var(--primary); color: #fff; font-size: 18px; }
  .btn.primary:active { background: var(--primary-dark); }
  .btn.soft { background: var(--bg-2); border-color: var(--bg-2); color: var(--primary-dark); }
  .btn[disabled] { opacity: .55; }
  .btn + .btn { margin-top: 10px; }
  .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .row2 .btn + .btn { margin-top: 0; }

  .vrow { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 8px; padding: 10px 0; border-top: 1px solid var(--rule); }
  .vrow:first-of-type { border-top: 0; }
  .vrow .vn { font-weight: 700; font-size: 17px; }
  .vrow .vn em { font-style: normal; font-size: 12px; font-weight: 700; color: var(--ok); background: var(--ok-soft); border-radius: 6px; padding: 1px 6px; margin-left: 6px; vertical-align: 2px; }
  .vrow .vx { font-size: 15px; font-variant-numeric: tabular-nums; }
  .vrow .vm { font-size: 12.5px; color: var(--ink-2); }
  .sumbox { background: var(--bg-2); border-radius: 12px; padding: 12px 14px; margin-top: 10px; }
  .sumbox .k { font-size: 13px; color: var(--ink-2); }
  .pills { display: flex; flex-wrap: wrap; gap: 6px 14px; font-variant-numeric: tabular-nums; }
  .pills span { font-size: 15px; color: var(--ink-2); }
  .pills b { font-size: 20px; color: var(--ink); margin-left: 4px; }

  /* ---------- 進度表 ---------- */
  .stat { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .stat .big { font-family: var(--serif); font-weight: 900; font-size: 22px; }
  .bar { height: 8px; border-radius: 99px; background: var(--bg-2); overflow: hidden; margin: 8px 0 12px; }
  .bar i { display: block; height: 100%; background: var(--ok); border-radius: 99px; }
  table.pt { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  .pt th { font-size: 12.5px; font-weight: 700; color: var(--ink-2); text-align: right; padding: 6px 4px; border-bottom: 2px solid var(--ink); white-space: nowrap; }
  .pt th:first-child, .pt td:first-child { text-align: left; }
  .pt td { padding: 10px 4px; text-align: right; font-size: 17px; border-bottom: 1px solid var(--rule); }
  .pt td:first-child { font-weight: 700; white-space: nowrap; }
  .pt td small { font-weight: 400; font-size: 11.5px; color: var(--ink-2); margin-left: 4px; }
  .pt tr.wait td { color: var(--ink-2); }
  .pt tr.wait td.w { color: var(--danger); font-size: 14px; }
  .pt tr.d { cursor: pointer; }
  /* 比例表：欄位多，可以左右滑；第一欄固定 */
  .rt-wrap { overflow-x: auto; margin: 10px -4px 0; -webkit-overflow-scrolling: touch; }
  .rt { border-collapse: collapse; font-size: 14px; min-width: 100%; }
  .rt th, .rt td { border: 1px solid var(--rule); padding: 7px 8px; white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; }
  .rt thead th { background: var(--bg-2); text-align: center; font-weight: 700; }
  .rt tbody th { text-align: left; position: sticky; left: 0; background: #fff; z-index: 1; }
  .rt .y { background: #F2F4F2; }
  .rt td.p { font-weight: 700; }
  .rt tr.sub th, .rt tr.sub td, .rt tr.grand th, .rt tr.grand td { background: var(--bg-2); font-weight: 700; }
  .rt tr.grand td { text-align: center; color: var(--ok, #2F7A4F); font-size: 16px; }
  .bt { width: 100%; border-collapse: collapse; }
  .bt th, .bt td { padding: 4px; text-align: left; }
  .bt td input { height: 44px; width: 100%; text-align: right; }
  .pt tr.part td:first-child, .pt tr.part td small { color: var(--danger); } /* 這一區還有場地沒回報 */
  .pt tr.nc td { color: var(--muted); } .pt tr.nc td.w { color: var(--muted); font-weight: 700; } .pt tr.wait, .pt tr.nc { cursor: pointer; }
  .pt tr.sub td { background: var(--bg); font-size: 14px; padding: 7px 4px; }
  .pt tr.sub td:first-child { font-weight: 500; padding-left: 12px; white-space: normal; }
  .pt tr.sub td:first-child i { display: block; font-style: normal; font-size: 11.5px; color: var(--ink-2); }
  .pt tfoot td { border-bottom: 0; border-top: 2px solid var(--ink); font-weight: 700; }
  .pt td.t { font-weight: 700; }
  .pt th.s, .pt td.s { color: var(--ink-2); font-weight: 400; }
  .pt tfoot td.s { font-weight: 400; }
  details.card > summary { font-weight: 700; font-size: 15px; cursor: pointer; min-height: 28px; }
  .mx-wrap { overflow-x: auto; margin: 10px -4px 0; }
  table.mx { border-collapse: collapse; font-size: 11.5px; }
  .mx th { font-weight: 500; color: var(--ink-2); padding: 2px 3px; line-height: 1.2; white-space: nowrap; text-align: center; }
  .mx th.tod { color: var(--amber); font-weight: 700; }
  .mx td { text-align: center; padding: 3px; }
  .mx td:first-child { text-align: left; font-weight: 700; font-size: 13px; padding-right: 8px; white-space: nowrap; position: sticky; left: 0; background: var(--paper); }
  .mx .dot { display: inline-block; width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid var(--rule); vertical-align: middle; }
  .mx .dot.on { background: var(--ok); border-color: var(--ok); }

  /* ---------- 圖卡預覽（模擬 LINE 圖卡） ---------- */
  .mock { max-width: 300px; margin: 6px auto 4px; border-radius: 18px; overflow: hidden; background: #fff; box-shadow: 0 2px 10px rgba(28, 39, 64, .16); border: 1px solid var(--rule); }
  .mock .mh { background: var(--primary); color: #fff; padding: 16px 18px; }
  .mock .mh .a { font-size: 11.5px; color: #D5E4D7; }
  .mock .mh .b { font-size: 21px; font-weight: 700; line-height: 1.3; }
  .mock .mh .c { font-size: 17px; font-weight: 700; color: #FFE08A; }
  .mock .mb { padding: 16px 18px 8px; font-size: 15px; }
  .mock .mb .tg { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
  .mock .mb .fl { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
  .mock .mb .fl span { background: var(--bg-2); color: var(--primary-dark); border-radius: 8px; padding: 3px 10px; font-weight: 700; font-size: 14px; }
  .mock .mb .how { font-size: 13px; color: var(--ink-2); }
  .mock .mb .rule { font-size: 12px; color: var(--ink-2); margin-top: 8px; }
  .mock .mf { padding: 8px 18px 14px; }
  .mock .mf .p { background: var(--primary); color: #fff; text-align: center; border-radius: 10px; padding: 11px; font-weight: 700; }
  .mock .mf .s { color: var(--primary); text-align: center; padding: 9px 0 0; font-size: 14px; }
  .field { margin-top: 12px; }
  .field > span { display: block; font-size: 13px; color: var(--ink-2); margin-bottom: 4px; }
  .urlbox { font-size: 13px; color: var(--ink-2); background: var(--bg); border-radius: 10px; padding: 10px 12px; word-break: break-all; margin: 8px 0 10px; }

  /* ---------- 管理 ---------- */
  .vl { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 4px; }
  .vtag { display: inline-flex; align-items: center; gap: 2px; background: var(--bg-2); border-radius: 10px; padding: 2px 4px 2px 10px; font-size: 15px; font-weight: 500; }
  .vtag button { border: 0; background: none; color: var(--ink-2); font-size: 13px; min-width: 32px; min-height: 36px; padding: 0 4px; }
  .dhead { font-weight: 700; margin-top: 12px; font-size: 16px; }
  .logrow { font-size: 13.5px; padding: 8px 0; border-top: 1px solid var(--rule); }
  .logrow:first-of-type { border-top: 0; }
  .logrow b { font-weight: 700; }
  .logrow .m { color: var(--ink-2); font-size: 12px; }
  .switch { display: flex; align-items: center; gap: 10px; font-size: 15px; margin: 4px 0 2px; }
  .switch input { width: 22px; height: 22px; accent-color: var(--primary); }

  /* ---------- 其他 ---------- */
  .loading { display: flex; justify-content: center; gap: 8px; padding: 60px 0; }
  .loading .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--primary); opacity: .3; animation: blink 1s infinite; }
  .loading .dot:nth-child(2) { animation-delay: .15s; } .loading .dot:nth-child(3) { animation-delay: .3s; }
  @keyframes blink { 50% { opacity: 1; } }
  .err { background: var(--danger-soft); color: var(--danger); border-radius: 12px; padding: 12px 14px; margin: 16px 0; font-size: 15px; }
  #toast { position: fixed; left: 50%; bottom: calc(24px + env(safe-area-inset-bottom)); transform: translate(-50%, 20px); background: var(--ink); color: #fff; padding: 10px 18px; border-radius: 999px; font-size: 15px; opacity: 0; pointer-events: none; transition: .2s; z-index: 60; max-width: 88vw; text-align: center; }
  #toast.show { opacity: 1; transform: translate(-50%, 0); }
  .sheet-bg { position: fixed; inset: 0; background: rgba(20, 28, 48, .5); z-index: 50; display: flex; align-items: flex-end; justify-content: center; animation: fade .18s; }
  .sheet { background: var(--paper); width: 100%; max-width: 480px; max-height: 88vh; overflow-y: auto; border-radius: 22px 22px 0 0; padding: 20px 18px calc(20px + env(safe-area-inset-bottom)); animation: up .22s cubic-bezier(.2, .8, .2, 1); }
  @keyframes fade { from { opacity: 0; } } @keyframes up { from { transform: translateY(30px); opacity: .6; } }
  .sheet h3 { font-family: var(--serif); font-size: 22px; font-weight: 900; margin: 0 0 4px; }
  .seal { width: 56px; height: 56px; border-radius: 50%; background: var(--ok-soft); color: var(--ok); display: flex; align-items: center; justify-content: center; font-size: 30px; font-weight: 700; margin: 0 auto 10px; }
  .center { text-align: center; }
  .note { font-size: 14px; border-radius: 10px; padding: 9px 12px; margin: 12px 0; background: var(--bg); color: var(--ink-2); }
  .note.ok { background: var(--ok-soft); color: var(--ok); }
  .note.bad { background: var(--danger-soft); color: var(--danger); }
  .foot { text-align: center; margin: 26px 0 0; font-size: 13px; color: var(--ink-2); }
  .foot button, .foot a { background: none; border: 0; color: inherit; text-decoration: underline; text-underline-offset: 3px; padding: 6px 4px; font-size: 13px; min-height: 36px; }
  .tour-step { font-size: 13px; color: var(--amber); font-weight: 700; letter-spacing: .08em; }
  .tour-dots { display: flex; gap: 6px; justify-content: center; margin: 14px 0; }
  .tour-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--rule); } .tour-dots i.on { background: var(--primary); }
  .cl { font-size: 14.5px; padding: 8px 0; border-top: 1px solid var(--rule); } .cl:first-of-type { border-top: 0; } .cl b { margin-right: 8px; } .cl span { color: var(--ink-2); font-size: 12.5px; }
  @media (max-width: 350px) { .n { width: 64px; } .pm { width: 42px; } .chip { min-width: 88px; } header.top h1 { font-size: 18px; } .tabs { gap: 14px; } .tabs button { font-size: 15px; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
`;
let OPT = {}, ROOT = null, $app = null, DEMO = false, LIFF_ID = '', GAS_URL = '', PARAMS = new URLSearchParams(location.search);
/** 網址參數：psrp＝班（可以空白）、d＝照顧區、v＝場地、p＝直接看進度、tab＝分頁；預覽時 pv＝first|done|empty|tour */
const param = k => PARAMS.get(k === 'u' ? 'psrp' : k);

/* ================= 介面文字（表格裡的篇、班、欄位、區名照統計表原樣顯示，不翻譯） ================= */
const I18N = {
  zh: {
    appTitle: '訓練人數回報', tabReport: '回報', tabProgress: '進度', tabRatio: '比例', tabSend: '發圖卡', tabAdmin: '管理',
    whichLesson: '哪一篇', base: '基數', ybase: '青職基數', ratioCol: '佔基數比', ratioTotal: '總數', subtotal: '小計', grand: '合計',
    ratioHint: '夜間班、日間班合計', noClass: '未開班', ncTap: '點一下可改', ncAsk: '{d} 的{kind}沒有開班', ncIsSet: '{d} 的{kind}已標成未開班（點這裡改回）', ncAskTitle: '{d} 的{kind}沒有開班？', ncAskBody: '標成未開班後，這一期所有{kind}的{d}都會自動填 0，進度也算已回報，不用每次回報。之後有開班可以隨時改回來；有人回報了人數，也會自動改回有開班。', ncSet: '標成未開班', ncSetTitle: '{d} 的{kind}：未開班', ncSetBody: '這一期所有{kind}的{d}都自動填 0。如果有開班了，改回來後就能照常回報。', ncUnset: '改成有開班', ncDone: '已把 {d} 的{kind}標成未開班', ncUndone: '已把 {d} 的{kind}改成有開班', ncZeroHint: '這次的數字都是 0。如果是因為{kind}沒有開班，可以標成未開班，以後就自動填 0。', cancel: '取消', saveTall: '存成圖片（直式）', saveWide: '存成圖片（橫式）', tallName: '直式', wideName: '橫式', ratioShort: '比', peopleTotal: '共 {n} 人', ratioRule: '佔基數比：總數＝該篇各班總人數（社區＋青職）÷ 基數；青職＝青職人數 ÷ 青職基數。', saveImage: '存成圖片',
    imgHint: '長按圖片可以儲存或轉傳到 LINE。', download: '下載圖片', noBases: '還沒有填基數，請管理員在「管理」頁填寫。', noBasesAdmin: '還沒有填基數，請到「管理」頁的「基數」填寫。',
    adminBases: '基數', adminBasesHint: '各照顧區的基數和青職基數，用來算「比例」頁的佔基數比。新的一期沿用上一期，有變動再改。', saveBases: '儲存基數',
    demoNote: '預覽模式：目前使用範例資料，不會寫進試算表。',
    explain: '總共有{x}位青職，{y}位社區（含大專），總人數為{z} ＝ {a} + {b}人。', explainSub: '其中有{p}位{f}。',
    explainRule: '總共有 X 位青職，Y 位社區（含大專），總人數為 Z ＝ X + Y 人。其中有 P 位兒童家長。',
    totalPeople: '總人數', ruleNote: '總人數＝青職＋社區（含大專）；{f}是其中的人數，不另外加。', ruleNoteAny: '{f}是其中的人數，不算進合計。',
    subTooMany: '{f}是總人數裡面的人數，不能比總人數（{z}）多。', noteCollege: '含大專', noteIncluded: '已含在總人數內',
    backHome: '回平台首頁', platformData: '平台上的其他個人資料', reload: '重新載入',
    setupTitle: '還沒設定統計表', setupHint: '貼上統計試算表的網址。試算表要是平台擁有者的 Google 帳號可以編輯的。', setupWait: '這個功能還沒設定好，請聯絡管理員。', changeStats: '要換一份統計表時，貼上新的試算表網址：',
    askDistrict: '你要回報哪一個照顧區？', askVenue: '你回報的是哪一個場地？',
    venueHint: '同一區的各場地各報各的，系統會自動加總。請先看名單上有沒有你的場地，避免重複。',
    noVenueYet: '這一區還沒有場地名單。請輸入你的場地名稱（例如會所或聚集地點），之後就會出現在名單上。',
    newVenue: '＋ 新增場地', venuePh: '場地名稱，例如：九會所', useThis: '確定', venueLocked: '名單上沒有你的場地？請管理員幫你新增。',
    venueEmpty: '請先輸入場地名稱', changeDistrict: '換照顧區', change: '更換', yourVenue: '回報場地',
    whichClass: '回報哪一班', todayTag: '今天', stDone: '✓ 已回報', stWait: '尚未回報', stN: '{k}/{n} 區',
    fillTitle: '這一班的人數', total: '合計', people: '人', submit: '送出回報', update: '更新回報', sending: '寫入中…',
    lastBy: '這個場地已由 {name} 在 {time} 回報過，可以直接修改。',
    listTitle: '{d} 這一班已回報的場地', none: '還沒有場地回報。', sumTitle: '寫進統計表的數字', sumNote: '{n} 個場地加總',
    edit: '修改', remove: '刪除', removeAsk: '再按一次確認刪除', removed: '已刪除，統計表已重算', mine: '目前場地',
    removedKept: '已刪除這一班的回報。「{v}」在其他班還有 {n} 筆回報，所以場地名稱還留著。', removedVenue: '已刪除。「{v}」沒有其他回報了，場地名稱也一併從名單移除。',
    purgeAsk: '「{v}」還有 {n} 筆回報。再按一次，連同回報一起刪除。', purged: '已刪除「{v}」和它的 {n} 筆回報',
    doneTitle: '已寫進統計表', postedOk: '已在群組貼出回報進度。', postedDemo: '（預覽）實際使用時，會在群組貼出回報進度卡。',
    postedNo: '這次不是從群組聊天室開啟，所以沒有自動貼出進度。', notPosted: '新數字還沒貼到群組，大家看到的還是舊的。請按下面的按鈕選群組發送。', postNewNumbers: '把新數字貼到群組', sharedOk: '已把新數字發送到你選的群組。', postedFail: '進度卡沒有貼出去：{error}',
    shareProgress: '把進度分享到群組', seeProgress: '看各區進度', another: '回報另一班', backChat: '回到聊天室', close: '關閉',
    progStat: '已回報 {k}／{n} 區', progTotal: '共 {total} 人', district: '照顧區', notYet: '尚未回報', venuesN: '{n} 場地',
    postProgress: '把進度貼到群組', refresh: '重新整理', updated: '已更新', shared: '已分享',
    matrixTitle: '全部班次的回報狀況', matrixHint: '綠點＝已回報。點日期可以切到那一班。',
    sendTitle: '發回報圖卡', sendHint: '選一班，把回報圖卡發到 LINE 群組。大家點圖卡上的按鈕就能回報。',
    target: '指定對象（選填）', allDistricts: '不指定（點開自己選區）', allVenues: '不指定場地', preview: '圖卡預覽',
    sendBtn: '發送到 LINE 群組', sent: '已發出圖卡', demoShare: '預覽模式不會真的發送',
    fixedTitle: '固定入口', fixedHint: '這個連結不指定班，點開會自動跳到今天這一班。可以貼在群組公告。', copy: '複製連結', copied: '已複製',
    cardReportBtn: '我要回報', cardProgressBtn: '看各區進度', cardToo: '我也要回報',
    cardAsk: '請各場地回報這一班的人數', cardAskTarget: '請回報這一班的人數', cardHow: '點下面的按鈕，填 {n} 個數字就完成，會自動加總寫進統計表。',
    cardAlt: '人數回報：{unit}', cardProgAlt: '{unit} 回報進度：{k}/{n} 區，共 {total} 人',
    cardWho: '{who} 回報了 {d}・{v}', cardWhoUpd: '{who} 更新了 {d}・{v}：{d} {from} → {to} 人', cardWhoUpdSame: '{who} 更新了 {d}・{v}（總人數沒變）', venuesN: '{n} 個場地', venuesOf: '{n}/{e} 個場地', lackOf: '{d}（缺 {list}）', cardWhoShare: '{who} 分享了回報進度', cardMissing: '尚未回報：{list}', cardAllDone: '各區都回報了 🎉',
    adminTab: '寫入的分頁', adminTabHint: '人數會寫進統計表的這個分頁。下一次訓練建好新分頁後，在這裡換過去。', saved: '已儲存',
    adminVenues: '場地名單', adminAllow: '允許填報人自己新增場地', add: '新增', renameAsk: '把「{v}」改成：', venueDel: '刪除',
    adminLog: '最近的異動', adminLinks: '試算表', openStats: '開啟統計表', openData: '開啟回報紀錄', logEmpty: '還沒有異動。',
    adminResync: '依回報紀錄重寫統計表', resyncHint: '表格被改動、或補了公式之後，可以按這個把數字全部重寫一次。', resyncDone: '已重寫 {n} 格',
    actAdd: '新增', actEdit: '修改', actDel: '刪除',
    myData: '我的資料', myDataHint: '系統只記錄你的 LINE 名稱，用來標示是誰回報的；不記錄電話或其他個人資料。', myReports: '你名下的回報：{n} 筆',
    forgetLocal: '清除這支手機記住的區與場地', forgetMe: '把我的名字從紀錄移除', forgetAsk: '再按一次確認移除', forgetDone: '已移除',
    errUnitGone: '統計表的版面有變動，已重新讀取，請再選一次班。', needLogin: '需要先登入 LINE', noPicker: '無法開啟群組選單', relogin: '登入已過期，正在重新登入',
    tourNext: '下一步', tourDone: '開始使用', tourSkip: '略過', help: '使用說明', newTag: '新功能',
    tour1t: '先選你的場地', tour1: '第一次使用，先選照顧區和場地。手機會記住，下次點開就直接是你的場地。',
    tour2t: '填幾個數字就好', tour2: '只會出現這一班要填的欄位。算法是：總共有 X 位青職，Y 位社區（含大專），總人數為 Z ＝ X + Y 人。其中有 P 位兒童家長。填好按「送出回報」，馬上寫進統計表。',
    tour3t: '同一區自動加總', tour3: '同一個照顧區的各場地各報各的，系統會加總後寫進統計表，並在群組貼出各區進度。',
    tour4t: '發圖卡給大家', tour4: '到「發圖卡」選一班，把回報圖卡發到 LINE 群組；「進度」可以看哪幾區還沒回報。',
  },
  en: {
    appTitle: 'Training Attendance', tabReport: 'Report', tabProgress: 'Progress', tabRatio: 'Ratios', tabSend: 'Send card', tabAdmin: 'Admin',
    whichLesson: 'Which lesson', base: 'Base', ybase: 'Young-pro base', ratioCol: 'Share of base', ratioTotal: 'Total', subtotal: 'Subtotal', grand: 'Grand total',
    ratioHint: 'evening + day classes', noClass: 'No class', ncTap: 'tap to change', ncAsk: 'No {kind} in {d}', ncIsSet: '{d} has no {kind} (tap to change)', ncAskTitle: 'No {kind} in {d}?', ncAskBody: 'Once marked, every {kind} this period counts as 0 for {d} and shows as reported, so no one needs to report it. You can change it back anytime, and it changes back automatically if someone reports attendance.', ncSet: 'Mark as no class', ncSetTitle: '{d}: no {kind}', ncSetBody: 'Every {kind} this period counts as 0 for {d}. Change it back if the class starts, then report as usual.', ncUnset: 'Mark as having class', ncDone: 'Marked {d} as having no {kind}', ncUndone: 'Marked {d} as having {kind}', ncZeroHint: 'All numbers are 0. If that is because there is no {kind}, mark it as no class and it will be filled with 0 from now on.', cancel: 'Cancel', saveTall: 'Save image (portrait)', saveWide: 'Save image (landscape)', tallName: 'portrait', wideName: 'landscape', ratioShort: ' %', peopleTotal: '{n} people', ratioRule: 'Share of base: Total = all classes’ attendance for this lesson (community + young professionals) ÷ base; young pros = young professionals ÷ young-pro base.', saveImage: 'Save as image',
    imgHint: 'Long-press the image to save it or forward it to LINE.', download: 'Download image', noBases: 'Base numbers have not been entered yet. Ask an admin to fill them in on the Admin tab.', noBasesAdmin: 'Base numbers have not been entered yet. Fill them in under "Base" on the Admin tab.',
    adminBases: 'Base numbers', adminBasesHint: 'Each district’s base and young-pro base, used for the share-of-base figures on the Ratios tab. A new period reuses the previous numbers until you change them.', saveBases: 'Save base numbers',
    demoNote: 'Preview mode: sample data only. Nothing is written to the sheet.',
    explain: 'In total {x} 青職 and {y} 社區 (including college students): {z} = {a} + {b} people. ', explainSub: 'Of these, {p} are {f}. ',
    explainRule: 'In total X 青職 and Y 社區 (including college students): Z = X + Y people. Of these, P are 兒童家長.',
    totalPeople: 'Total', ruleNote: 'Total = 青職 + 社區 (incl. college students); {f} are counted within the total, not added to it.', ruleNoteAny: '{f} are counted within the total, not added to it.',
    subTooMany: '{f} are part of the total, so cannot exceed the total ({z}).', noteCollege: 'incl. college students', noteIncluded: 'already within the total',
    backHome: 'Platform home', platformData: 'Other personal data on the platform', reload: 'Reload',
    setupTitle: 'No statistics sheet set yet', setupHint: 'Paste the URL of the statistics spreadsheet. The platform owner\u2019s Google account must be able to edit it.', setupWait: 'This feature is not set up yet. Please contact the admin.', changeStats: 'To switch to another statistics sheet, paste its URL:',
    askDistrict: 'Which care district are you reporting for?', askVenue: 'Which venue are you reporting for?',
    venueHint: 'Each venue in a district reports its own numbers and the system adds them up. Check the list for your venue first to avoid duplicates.',
    noVenueYet: 'No venues listed for this district yet. Enter your venue name (a meeting hall or gathering place) and it will appear on the list afterwards.',
    newVenue: '+ Add a venue', venuePh: 'Venue name, e.g. Hall 9', useThis: 'OK', venueLocked: 'Venue not on the list? Ask an admin to add it.',
    venueEmpty: 'Enter a venue name first', changeDistrict: 'Change district', change: 'Change', yourVenue: 'Reporting for',
    whichClass: 'Which class', todayTag: 'Today', stDone: '✓ Reported', stWait: 'Not yet', stN: '{k}/{n} districts',
    fillTitle: 'Attendance for this class', total: 'Total', people: '', submit: 'Submit report', update: 'Update report', sending: 'Saving…',
    lastBy: 'Already reported by {name} at {time}. You can edit it directly.',
    listTitle: 'Venues in {d} reported for this class', none: 'No venue has reported yet.', sumTitle: 'Written to the sheet', sumNote: 'sum of {n} venue(s)',
    edit: 'Edit', remove: 'Delete', removeAsk: 'Tap again to delete', removed: 'Deleted; sheet recalculated', mine: 'Current',
    removedKept: 'Report for this class deleted. "{v}" still has {n} report(s) in other classes, so the venue name stays.', removedVenue: 'Deleted. "{v}" has no other reports, so the venue name was removed from the list too.',
    purgeAsk: '"{v}" still has {n} report(s). Tap again to delete the venue together with its reports.', purged: 'Deleted "{v}" and its {n} report(s)',
    doneTitle: 'Saved to the sheet', postedOk: 'Progress posted to the group.', postedDemo: '(Preview) In real use, a progress card is posted to the group.',
    postedNo: 'Not opened from a group chat, so progress was not posted automatically.', notPosted: 'The new numbers have not been posted to the group yet, so everyone still sees the old ones. Choose a group below to send them.', postNewNumbers: 'Post the new numbers to a group', sharedOk: 'The new numbers were sent to the group you chose.', postedFail: 'Could not post the progress card: {error}',
    shareProgress: 'Share progress to a group', seeProgress: 'View progress', another: 'Report another class', backChat: 'Back to chat', close: 'Close',
    progStat: '{k} of {n} districts reported', progTotal: '{total} people', district: 'District', notYet: 'Not yet reported', venuesN: '{n} venue(s)',
    postProgress: 'Post progress to group', refresh: 'Refresh', updated: 'Updated', shared: 'Shared',
    matrixTitle: 'All classes at a glance', matrixHint: 'Green = reported. Tap a date to switch to that class.',
    sendTitle: 'Send a report card', sendHint: 'Pick a class and send its report card to a LINE group. People tap the button on the card to report.',
    target: 'Target (optional)', allDistricts: 'Anyone (choose district on open)', allVenues: 'Any venue', preview: 'Card preview',
    sendBtn: 'Send to LINE group', sent: 'Card sent', demoShare: 'Preview mode does not send',
    fixedTitle: 'Permanent link', fixedHint: 'This link has no class attached; it opens on today\u2019s class. Good for a group announcement.', copy: 'Copy link', copied: 'Copied',
    cardReportBtn: 'Report', cardProgressBtn: 'View progress', cardToo: 'Report mine too',
    cardAsk: 'Venues, please report attendance for this class', cardAskTarget: 'Please report attendance for this class', cardHow: 'Tap the button and fill in {n} number(s). Totals go straight into the statistics sheet.',
    cardAlt: 'Attendance report: {unit}', cardProgAlt: '{unit} progress: {k}/{n} districts, {total} people',
    cardWho: '{who} reported {d} · {v}', cardWhoUpd: '{who} updated {d} · {v}: {d} {from} → {to}', cardWhoUpdSame: '{who} updated {d} · {v} (total unchanged)', venuesN: '{n} venues', venuesOf: '{n}/{e} venues', lackOf: '{d} (missing {list})', cardWhoShare: '{who} shared the progress', cardMissing: 'Not yet reported: {list}', cardAllDone: 'All districts reported 🎉',
    adminTab: 'Sheet tab to write to', adminTabHint: 'Numbers are written to this tab of the statistics sheet. Switch here when the next training\u2019s tab is ready.', saved: 'Saved',
    adminVenues: 'Venue list', adminAllow: 'Let reporters add venues themselves', add: 'Add', renameAsk: 'Rename "{v}" to:', venueDel: 'Delete',
    adminLog: 'Recent changes', adminLinks: 'Spreadsheets', openStats: 'Open statistics sheet', openData: 'Open report records', logEmpty: 'No changes yet.',
    adminResync: 'Rewrite the sheet from records', resyncHint: 'If the sheet was altered or formulas were added, this rewrites every reported number.', resyncDone: '{n} cells rewritten',
    actAdd: 'Added', actEdit: 'Edited', actDel: 'Deleted',
    myData: 'My data', myDataHint: 'Only your LINE display name is stored, to show who reported. No phone number or other personal data.', myReports: 'Reports under your name: {n}',
    forgetLocal: 'Forget district and venue on this phone', forgetMe: 'Remove my name from the records', forgetAsk: 'Tap again to remove', forgetDone: 'Removed',
    errUnitGone: 'The sheet layout changed and was reloaded. Please pick the class again.', needLogin: 'Please log in to LINE first', noPicker: 'Cannot open the group picker', relogin: 'Login expired, signing in again',
    tourNext: 'Next', tourDone: 'Get started', tourSkip: 'Skip', help: 'How it works', newTag: 'New',
    tour1t: 'Pick your venue first', tour1: 'On first use, choose your care district and venue. Your phone remembers it for next time.',
    tour2t: 'Just a few numbers', tour2: 'Only the fields this class needs are shown. The rule: X 青職 and Y 社區 (including college students) make the total Z = X + Y; of these, P are 兒童家長. Tap "Submit report" and it goes straight into the sheet.',
    tour3t: 'Districts add up automatically', tour3: 'Venues in the same district each report their own numbers; the total is written to the sheet and progress is posted to the group.',
    tour4t: 'Send cards to everyone', tour4: 'Use "Send card" to post a class\u2019s report card to a LINE group; "Progress" shows which districts are still missing.',
  },
};
let lang = 'zh';
const t = (k, o) => {
  let s = I18N[lang][k]; if (s == null) s = I18N.zh[k]; if (s == null) s = k;
  return o ? s.replace(/\{(\w+)\}/g, (_, x) => (o[x] == null ? '' : o[x])) : s;
};

/* ================= 小工具 ================= */
const $ = id => ROOT.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loading = () => `<div class="loading" role="status"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>`;
let toastTimer;
function toast(msg, ms) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || Math.min(7000, 2600 + Math.max(0, String(msg).length - 16) * 90)); }
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtTime = ms => { if (!ms) return ''; const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** 現在時間；預覽時可用 ?today=2026-12-30&hour=20 指定 */
function nowDate() {
  const d = new Date();
  if (DEMO && /^\d{4}-\d{2}-\d{2}$/.test(PARAMS.get('today') || '')) { const [y, m, dd] = PARAMS.get('today').split('-').map(Number); d.setFullYear(y, m - 1, dd); }
  if (DEMO && PARAMS.get('hour')) d.setHours(Number(PARAMS.get('hour')) || 0, 0, 0, 0);
  return d;
}
const halfWidth = v => String(v == null ? '' : v).replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
const cleanVenue = v => halfWidth(v).replace(/\s+/g, ' ').trim().replace(/^[=+\-@']+/, '').trim().slice(0, 20);
const cleanCount = v => { const n = parseInt(halfWidth(v).replace(/[^\d]/g, ''), 10); return isNaN(n) ? 0 : Math.min(9999, Math.max(0, n)); };

/* ================= 狀態 ================= */
let D = null;        // 後端給的資料：我是誰、班、區、場地、回報
let LIFF_READY = Promise.resolve();
const SEL_KEY = 'psrp.sel', CACHE_KEY = 'psrp.boot', SESSION_KEY = 'signup.session', TOUR_KEY = 'psrp.tour';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const S = {
  tab: 'report', unit: '', sel: { d: '', v: '' }, pickVenue: false, adding: false,
  draft: {}, open: '', send: { d: '', v: '' }, busy: false, admin: null, confirm: '',
};

const unitByKey = k => D.units.find(u => u.key === k);
const unitName = u => `${u.lesson} ${u.cls}`.replace(/\s+/g, ' ').trim();
const reportsFor = (u, d) => D.reports.filter(r => r.u === u.key && (!d || r.d === d));
const num = v => Number(v) || 0;
/** 「兒童家長」這類欄位是總人數裡面的人數（其中有幾位），不算進總人數 */
const isSub = f => /家長/.test(f);
const mainFields = u => { const m = u.fields.filter(f => !isSub(f)); return m.length ? m : u.fields; };
const subFields = u => u.fields.filter(f => !mainFields(u).includes(f));
const totalOf = (u, x) => mainFields(u).reduce((s, f) => s + cleanCount(x[f]), 0);
/** 要填的剛好是 社區＋青職（可以再有兒童家長）時，用一句話說明人數怎麼算 */
const plainRule = u => { const m = mainFields(u); return m.length === 2 && m.includes('社區') && m.includes('青職'); };
function explainHtml(u, x) {
  if (!plainRule(u)) return '';
  const X = cleanCount(x['青職']), Y = cleanCount(x['社區']);
  return t('explain', { x: `<b>${X}</b>`, y: `<b>${Y}</b>`, z: `<b>${X + Y}</b>`, a: X, b: Y })
    + subFields(u).map(f => t('explainSub', { p: `<b>${cleanCount(x[f])}</b>`, f: esc(f) })).join('');
}
const totalLabel = u => t(plainRule(u) ? 'totalPeople' : 'total');
const ruleText = u => subFields(u).length ? t(plainRule(u) ? 'ruleNote' : 'ruleNoteAny', { f: subFields(u).join('、') }) : '';
function sums(u, d) {
  const list = reportsFor(u, d), x = {};
  u.fields.forEach(f => { x[f] = list.reduce((s, r) => s + num(r.x[f]), 0); });
  return { n: list.length, x, total: totalOf(u, x), list };
}
/** 班別：「夜間班（12/29）」→「夜間班」。日間班、夜間班、週末班的場地可能不同，各自比對 */
const classKind = u => String(u.cls || u.lesson || '').replace(/[（(].*$/, '').trim();
/** 這一區這一班「應該回報」的場地：之前同班別回報過的場地（管理員從場地名單刪掉的不算）。
    每種班別的第一堂沒有可比的，就是空的（有回報就算完成） */
function expectedVenues(u, d) {
  const i = D.units.indexOf(u), kind = classKind(u);
  const earlier = new Set(D.units.slice(0, Math.max(0, i)).filter(x => classKind(x) === kind).map(x => x.key));
  const listed = D.venues[d] || [];
  const seen = [...new Set(D.reports.filter(r => r.d === d && earlier.has(r.u)).map(r => r.v))];
  return listed.length ? seen.filter(v => listed.includes(v)) : seen;
}
/** 這一區這種班別標成「未開班」（同班別之後都自動算 0） */
const isNoClass = (u, d) => ((D.noClass || {})[classKind(u)] || []).includes(d);
function unitStat(u) {
  const per = D.districts.map(d => {
    const p = { d, ...sums(u, d) }, have = new Set(p.list.map(r => r.v));
    p.nc = !p.n && isNoClass(u, d);                   // 未開班：沒有回報也算 0、算完成
    const exp = p.nc ? [] : expectedVenues(u, d);
    p.lack = exp.filter(v => !have.has(v));          // 之前有、這次還沒回報的場地
    p.e = new Set(exp.concat([...have])).size;       // 這一區總共幾個場地
    p.done = p.nc || (p.n > 0 && !p.lack.length);     // 這一區所有場地都回報了（或未開班）才算完成
    return p;
  });
  const x = {}; u.fields.forEach(f => { x[f] = per.reduce((s, p) => s + p.x[f], 0); });
  return { per, k: per.filter(p => p.done).length, n: D.districts.length, x, total: per.reduce((s, p) => s + p.total, 0),
    missing: per.filter(p => !p.done).map(p => p.n ? t('lackOf', { d: p.d, list: p.lack.join('、') }) : p.d) };
}
/** 場地數的小字：「2 個場地」，還有場地沒回報時「1/2 個場地」 */
const venueTag = p => p.lack.length ? t('venuesOf', { n: p.n, e: p.e }) : p.n > 1 ? t('venuesN', { n: p.n }) : '';
const myReport = u => D.reports.find(r => r.u === u.key && r.d === S.sel.d && r.v === S.sel.v);
const draftKey = u => [u.key, S.sel.d, S.sel.v].join('\u0001');
function draftOf(u) {
  const k = draftKey(u);
  if (!S.draft[k]) { const r = myReport(u), x = {}; u.fields.forEach(f => { x[f] = r ? String(num(r.x[f])) : ''; }); S.draft[k] = x; }
  return S.draft[k];
}

/** 預設跳到哪一班：連結指定的 → 今天的（晚上先夜間班、白天先日間班）→ 昨天還沒報的 → 下一班 */
function defaultUnit() {
  const want = param('u');
  if (want && unitByKey(want)) return want;
  const now = nowDate(), today = ymd(now), us = D.units;
  const todays = us.filter(u => u.date === today);
  if (todays.length) {
    const night = todays.find(u => /夜|晚/.test(u.cls)), day = todays.find(u => /日間|白天|上午|早/.test(u.cls));
    if (now.getHours() >= 17 && night) return night.key;
    if (now.getHours() < 17 && day) return day.key;
    return todays[0].key;
  }
  const past = us.filter(u => u.date && u.date < today), next = us.find(u => u.date && u.date > today);
  const last = past[past.length - 1];
  if (last && (!next || (new Date(today) - new Date(last.date)) <= 864e5)) return last.key;
  return (next || last || us[0]).key;
}

/* ================= 預覽模式的範例資料 ================= */
let DEMO_DB_ = null;
const demoDb = () => DEMO_DB_ || (DEMO_DB_ = (() => {
  const F = ['社區', '青職', '兒童家長'];
  const U = [['第一篇', '夜間班（12/29）', '2026-12-29'], ['第一篇', '日間班（12/30）', '2026-12-30'], ['第二篇', '夜間班（12/30）', '2026-12-30'], ['第二篇', '日間班（12/31）', '2026-12-31'],
    ['第三篇', '夜間班（12/31）', '2026-12-31'], ['第三篇', '日間班（1/1）', '2027-01-01'], ['第四、五、六篇', '週末班（1/2）', '2027-01-02'], ['第七、八篇', '週末班（1/3）', '2027-01-03'],
    ['第九篇', '夜間班（1/4）', '2027-01-04'], ['第九篇', '日間班（1/5）', '2027-01-05'], ['第十篇', '夜間班（1/5）', '2027-01-05'], ['第十篇', '日間班（1/6）', '2027-01-06'],
    ['第十一篇', '夜間班（1/6）', '2027-01-06'], ['第十一篇', '日間班（1/7）', '2027-01-07'], ['第十二篇', '夜間班（1/7）', '2027-01-07'], ['第十二篇', '日間班（1/8）', '2027-01-08']]
    .map(a => ({ key: a[0] + '｜' + a[1], lesson: a[0], cls: a[1], date: a[2], fields: F }));
  const districts = ['南一', '南二', '南三', '北一', '北二', '西一', '西二', '中一', '中二', '中三'];
  const venues = { '南一': ['甲會所', '乙會所'], '南二': ['丙會所'], '北一': ['丁會所', '戊會所'], '西二': ['己會所'], '中二': ['庚會所'] };
  const BASE = [[311, 17], [287, 33], [364, 38], [323, 50], [284, 30], [292, 48], [274, 34], [206, 19], [355, 49], [264, 44]];
  const bases = PARAMS.get('pv') === 'nobase' ? {} : Object.fromEntries(districts.map((d, i) => [d, { t: BASE[i][0], y: BASE[i][1] }]));
  const at = new Date(2026, 11, 29, 21, 5).getTime();
  const rep = (u, d, v, a, b, c, by, mine) => ({ u: U[u].key, d, v, x: { '社區': a, '青職': b, '兒童家長': c }, by, at: at + u * 3600e3, mine: !!mine });
  const reports = PARAMS.get('pv') === 'empty' ? [] : [
    rep(0, '南一', '甲會所', 18, 4, 2, '簡晨光', true), rep(0, '南一', '乙會所', 12, 2, 2, '王弟兄'), rep(0, '南二', '丙會所', 21, 5, 0, '李姊妹'),
    rep(0, '北一', '丁會所', 30, 8, 3, '陳弟兄'), rep(0, '北一', '戊會所', 14, 1, 1, '林姊妹'), rep(0, '西二', '己會所', 25, 3, 4, '張弟兄'), rep(0, '中二', '庚會所', 33, 6, 5, '黃姊妹'),
    rep(1, '南一', '乙會所', 9, 0, 0, '王弟兄'), rep(1, '北一', '丁會所', 16, 2, 0, '陳弟兄'),
    // 第二篇夜間班（同班別的第二堂）：南一只來了甲會所（應該 1/2 個場地、還沒完成），北一兩個場地都到了
    rep(2, '南一', '甲會所', 15, 3, 1, '簡晨光', true), rep(2, '北一', '丁會所', 22, 5, 1, '陳弟兄'), rep(2, '北一', '戊會所', 10, 1, 0, '林姊妹'),
  ];
  return { me: { displayName: '簡晨光', isAdmin: true, noAdmin: false }, tab: '2026十二月訓練禱研背講', title: '2026十二月半年度訓練禱研背講參加情形', units: U, districts, venues, reports, bases, allowNewVenue: true,
    log: [{ at: at + 60e3, act: '修改', unit: U[0].key, d: '南一', v: '甲會所', before: { '社區': 16, '青職': 4, '兒童家長': 2 }, after: { '社區': 18, '青職': 4, '兒童家長': 2 }, by: '簡晨光' },
      { at: at, act: '新增', unit: U[0].key, d: '北一', v: '丁會所', before: '', after: { '社區': 30, '青職': 8, '兒童家長': 3 }, by: '陳弟兄' }] };
})());
async function demoApi(action, d) {
  await new Promise(r => setTimeout(r, PARAMS.has('fast') ? 0 : 350));
  const db = demoDb(), snap = () => JSON.parse(JSON.stringify({ reports: db.reports, venues: db.venues }));
  const ok = o => ({ ok: true, ...o });
  switch (action) {
    case 'boot': return ok(JSON.parse(JSON.stringify({ ...db, log: undefined })));
    case 'report': {
      const u = db.units.find(x => x.key === d.unit), x = {};
      u.fields.forEach(f => { x[f] = cleanCount(d.values[f]); });
      const i = db.reports.findIndex(r => r.u === d.unit && r.d === d.district && r.v === d.venue);
      const row = { u: d.unit, d: d.district, v: d.venue, x, by: db.me.displayName, at: Date.now(), mine: true };
      if (i < 0) db.reports.push(row); else db.reports[i] = row;
      if (!(db.venues[d.district] || []).includes(d.venue)) (db.venues[d.district] = db.venues[d.district] || []).push(d.venue);
      return ok(snap());
    }
    case 'remove': {
      db.reports = db.reports.filter(r => !(r.u === d.unit && r.d === d.district && r.v === d.venue));
      const left = db.reports.filter(r => r.d === d.district && r.v === d.venue).length;
      if (!left) db.venues[d.district] = (db.venues[d.district] || []).filter(v => v !== d.venue);
      return ok({ ...snap(), venueLeft: left, venueGone: !left });
    }
    case 'myData': return ok({ displayName: db.me.displayName, reports: db.reports.filter(r => r.mine).length, changes: 2 });
    case 'forgetMe': return ok({ removed: 1 });
    case 'adminInfo': return ok({ tabs: ['2026十二月訓練禱研背講', '2026七月訓練禱研背講', '2025十二月訓練禱研背講'], log: db.log, statsUrl: '#', dataUrl: '#' });
    case 'setTab': return ok(JSON.parse(JSON.stringify({ ...db, log: undefined })));
    case 'setAllowNewVenue': db.allowNewVenue = !!d.allow; return ok({ allowNewVenue: db.allowNewVenue });
    case 'venueAdd': (db.venues[d.district] = db.venues[d.district] || []).push(cleanVenue(d.venue)); return ok({ venues: snap().venues });
    case 'venueRename': db.venues[d.district] = db.venues[d.district].map(v => v === d.venue ? cleanVenue(d.to) : v); db.reports.forEach(r => { if (r.d === d.district && r.v === d.venue) r.v = cleanVenue(d.to); }); return ok(snap());
    case 'venueRemove': {
      const n = db.reports.filter(r => r.d === d.district && r.v === d.venue).length;
      if (n && !d.force) throw new Error('VENUE_HAS_REPORTS:' + n);
      db.reports = db.reports.filter(r => !(r.d === d.district && r.v === d.venue));
      db.venues[d.district] = db.venues[d.district].filter(v => v !== d.venue);
      return ok({ ...snap(), removed: n });
    }
    case 'resync': return ok({ cells: db.reports.length * 3 });
    default: return ok({});
  }
}

/* ================= 呼叫後端 ================= */
const getSession = () => { const s = store.get(SESSION_KEY); return s && s.expires > Date.now() + 60000 ? s : null; };
const setSession = s => { if (s) store.set(SESSION_KEY, { token: s.token, expires: s.expires }); else { store.set(SESSION_KEY, null); store.set(CACHE_KEY, null); try { localStorage.removeItem('signup.cache'); } catch (e) {} } };
const writeCache = () => { if (!DEMO && D) store.set(CACHE_KEY, { ...D, at: Date.now() }); };

async function api(op, data = {}) {
  if (DEMO) return demoApi(op, data);
  const body = { action: 'psrp', op, ...data };
  const s = getSession();
  if (s) body.session = s.token; else { await LIFF_READY; body.idToken = liff.getIDToken(); }
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!j.ok) {
    if (j.error === 'SESSION_EXPIRED') {
      setSession(null); await LIFF_READY;
      if (liff.isLoggedIn()) return api(op, data); // 改用 LINE 登入憑證再試一次
      liff.login({ redirectUri: location.href }); throw new Error(t('relogin'));
    }
    if (j.error === 'TOKEN_EXPIRED') { await LIFF_READY; liff.logout(); liff.login({ redirectUri: location.href }); throw new Error(t('relogin')); }
    throw new Error(j.error);
  }
  return j;
}
function absorb(r) { if (r.reports) D.reports = r.reports; if (r.venues) D.venues = r.venues; if (r.noClass) D.noClass = r.noClass; writeCache(); }
async function refresh(quiet) {
  const r = await api('boot');
  delete r.ok; D = r; D.at = Date.now();
  if (!unitByKey(S.unit)) S.unit = defaultUnit();
  fixSel();
  writeCache(); render();
  if (!quiet) toast(t('updated'));
}

/* ================= 入口（LINE 登入與通行證由平台的 index.html 先處理好） ================= */
async function main() {
  try {
    if (!DEMO) {
      const cached = getSession() && store.get(CACHE_KEY);
      // 有通行證又有上次的資料：先畫出來，同時在背景抓最新資料
      if (cached && cached.units && cached.units.length) { D = cached; begin(); refresh(true).catch(e => console.warn(e)); return; }
    }
    const r = await api('boot');
    if (r.needSetup) return setupView(r);
    delete r.ok; D = r; D.at = Date.now(); writeCache(); begin();
  } catch (e) {
    $app.innerHTML = header() + `<div class="err" role="alert">${esc(e.message || e)}</div><button class="btn" data-act="reload">${esc(t('reload'))}</button>`;
  }
}
/** 後端還不知道要寫進哪一份統計表：管理員貼上網址，其他人請他們等一下 */
function setupView(r) {
  D = null; store.set(CACHE_KEY, null);
  $app.innerHTML = header() + (r.me && r.me.isAdmin
    ? `<section class="card"><p class="q">${esc(t('setupTitle'))}</p><p class="hint">${esc(t('setupHint'))}</p><div class="addrow"><input class="text" id="stats-url" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off"><button class="btn primary" style="width:auto;min-width:84px" data-act="setstats">${esc(t('useThis'))}</button></div></section>`
    : `<div class="err" role="alert">${esc(t('setupWait'))}</div>`);
}

function begin() {
  const saved = store.get(SEL_KEY);
  if (saved && D.districts.includes(saved.d)) S.sel = { d: saved.d, v: saved.v || '' };
  // 圖卡可以指定區／場地：點開就是那一區、那個場地
  const pd = param('d'), pv = cleanVenue(param('v') || '');
  if (pd && D.districts.includes(pd)) { S.sel = { d: pd, v: pv || (S.sel.d === pd ? S.sel.v : '') }; if (pv) S.newVenue = pv; } // 圖卡指定的場地就算還沒在名單上也照用
  if (DEMO && PARAMS.get('pv') === 'first') S.sel = { d: '', v: '' };
  else if (DEMO && !PARAMS.get('pv') && !S.sel.d) S.sel = { d: '南一', v: '甲會所' };
  fixSel();
  S.unit = defaultUnit();
  if (param('p') != null) S.tab = 'progress';
  if (['report', 'progress', 'ratio', 'send', 'admin'].includes(param('tab'))) S.tab = param('tab');
  if (S.tab === 'admin' && !canAdminTab()) S.tab = 'report';
  render();
  if (S.tab === 'admin') loadAdmin();
  if (DEMO && PARAMS.get('pv') === 'done') showDone(unitByKey(S.unit), { ok: true, demo: true });
  maybeTour();
}
// 回到畫面時順手更新（別人可能剛回報）
document.addEventListener('visibilitychange', () => { if (!document.hidden && D && ROOT && !S.busy && !$('sheet-root').innerHTML && Date.now() - (D.at || 0) > 60000) { D.at = Date.now(); refresh(true).catch(() => {}); } });

/* ================= 畫面 ================= */
const LOGO = `<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#3A6848"/><rect x="13" y="34" width="9" height="17" rx="2.5" fill="#fff"/><rect x="27.5" y="25" width="9" height="26" rx="2.5" fill="#fff"/><rect x="42" y="15" width="9" height="36" rx="2.5" fill="#FFD466"/><circle cx="17.5" cy="23" r="4.5" fill="#fff" opacity=".9"/><circle cx="32" cy="14.5" r="4.5" fill="#fff" opacity=".9"/></svg>`;
const canAdminTab = () => !!(D && D.me.isAdmin); // 管理員＝平台「發布者」工作表裡的人
function header() {
  return `<header class="top"><a class="back" href="./" aria-label="${esc(t('backHome'))}" title="${esc(t('backHome'))}">‹</a><div class="brand">${LOGO}<div style="min-width:0"><h1>${esc(t('appTitle'))}</h1>${D ? `<div class="sub">${esc(D.title || D.tab)}</div>` : ''}</div></div>
    </header>`;
}
function render() {
  document.title = t('appTitle');
  const tabs = [['report', 'tabReport'], ['progress', 'tabProgress'], ['ratio', 'tabRatio'], ['send', 'tabSend']];
  if (canAdminTab()) tabs.push(['admin', 'tabAdmin']);
  const panel = { report: reportPanel, progress: progressPanel, ratio: ratioPanel, send: sendPanel, admin: adminPanel }[S.tab]();
  $app.innerHTML = header()
    + (DEMO ? `<p class="demo-note">${esc(t('demoNote'))}</p>` : '')
    + `<nav class="tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" aria-selected="${S.tab === k}" data-act="tab" data-k="${k}">${esc(t(n))}</button>`).join('')}</nav>`
    + `<main>${panel}</main>`
    + `<p class="foot">${esc(D.me.displayName)}<br><button data-act="help">${esc(t('help'))}</button> · <button data-act="mydata">${esc(t('myData'))}</button> · <a href="./">${esc(t('backHome'))}</a></p>`;
  const on = $app.querySelector('.chip[aria-pressed="true"]');
  if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** 班次選擇列；mode 決定每一班下面顯示什麼狀態 */
function chips(mode) {
  const today = ymd(nowDate());
  return `<div class="chips" role="group" aria-label="${esc(t('whichClass'))}">${D.units.map(u => {
    let st = '';
    if (mode === 'mine') st = myReport(u) ? `<span class="st done">${esc(t('stDone'))}</span>` : `<span class="st">${esc(t('stWait'))}</span>`;
    else { const s = unitStat(u); st = `<span class="st${s.k === s.n ? ' done' : ''}">${esc(t('stN', { k: s.k, n: s.n }))}</span>`; }
    return `<button class="chip${u.date === today ? ' today' : ''}" aria-pressed="${S.unit === u.key}" data-act="unit" data-k="${esc(u.key)}"><span class="l1" data-today="${esc(t('todayTag'))}">${esc(u.lesson)}</span><span class="l2">${esc(u.cls)}</span>${st}</button>`;
  }).join('')}</div>`;
}

/* ---------- 回報 ---------- */
function reportPanel() {
  if (!S.sel.d) return districtPicker();
  if (!S.sel.v || S.pickVenue) return venuePicker();
  const u = unitByKey(S.unit);
  return whereBar() + `<div class="sect">${esc(t('whichClass'))}</div>` + chips('mine') + fillCard(u) + districtList(u);
}
function districtPicker() {
  return `<section class="card"><p class="q">${esc(t('askDistrict'))}</p><div class="grid5">${D.districts.map(d => `<button class="dbtn" data-act="district" data-k="${esc(d)}">${esc(d)}</button>`).join('')}</div></section>`;
}
function venuePicker() {
  const list = D.venues[S.sel.d] || [], canAdd = D.allowNewVenue || D.me.isAdmin;
  const showInput = canAdd && (S.adding || !list.length);
  return `<section class="card">
    <div class="where"><div><div class="lab">${esc(t('district'))}</div><div class="val">${esc(S.sel.d)}</div></div><button class="linkbtn" data-act="redistrict">${esc(t('changeDistrict'))}</button></div></section>
    <section class="card"><p class="q">${esc(t('askVenue'))}</p>
    <p class="hint">${esc(list.length ? t('venueHint') : canAdd ? t('noVenueYet') : t('venueLocked'))}</p>
    ${list.map(v => `<button class="opt" data-act="venue" data-k="${esc(v)}"><span>${esc(v)}</span>${S.sel.v === v ? `<span class="tick">${esc(t('mine'))}</span>` : ''}</button>`).join('')}
    ${showInput ? `<div class="addrow"><input class="text" id="new-venue" maxlength="20" placeholder="${esc(t('venuePh'))}" autocomplete="off" enterkeyhint="done"><button class="btn primary" style="width:auto;min-width:84px" data-act="addvenue">${esc(t('useThis'))}</button></div>`
      : canAdd ? `<button class="btn soft" style="margin-top:12px" data-act="adding">${esc(t('newVenue'))}</button>` : list.length ? `<p class="hint" style="margin-top:12px">${esc(t('venueLocked'))}</p>` : ''}
    </section>`;
}
function whereBar() {
  return `<section class="card"><div class="where"><div><div class="lab">${esc(t('yourVenue'))}</div><div class="val">${esc(S.sel.d)}<span>・</span>${esc(S.sel.v)}</div></div><button class="linkbtn" data-act="rewhere">${esc(t('change'))}</button></div></section>`;
}
function fillCard(u) {
  const x = draftOf(u), mine = myReport(u), plain = plainRule(u);
  const note = f => plain && f === '社區' ? t('noteCollege') : subFields(u).includes(f) ? t('noteIncluded') : '';
  return `<section class="card" id="fill"><h2>${esc(t('fillTitle'))}</h2><h3>${esc(unitName(u))}</h3>
    ${mine ? `<p class="hint ok">${esc(t('lastBy', { name: mine.by, time: fmtTime(mine.at) }))}</p>` : '<div style="height:6px"></div>'}
    ${u.fields.map((f, i) => `<div class="num"><label for="n${i}">${esc(f)}${note(f) ? `<small>${esc(note(f))}</small>` : ''}</label><div class="step">
      <button class="pm" data-act="step" data-f="${esc(f)}" data-by="-1" aria-label="${esc(f)} −1">−</button>
      <input class="n" id="n${i}" data-f="${esc(f)}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="0" value="${esc(x[f])}" autocomplete="off" enterkeyhint="${i === u.fields.length - 1 ? 'done' : 'next'}">
      <button class="pm" data-act="step" data-f="${esc(f)}" data-by="1" aria-label="${esc(f)} +1">＋</button></div></div>`).join('')}
    ${plain ? `<p class="explain" id="explain" aria-live="polite">${explainHtml(u, x)}</p>`
      : `<div class="total"><span>${esc(totalLabel(u))}</span><b id="total">${totalOf(u, x)}</b><span>${esc(t('people'))}</span></div>${ruleText(u) ? `<p class="fnote" style="margin:0 0 12px">${esc(ruleText(u))}</p>` : ''}`}
    <button class="btn primary" data-act="submit" id="submit">${esc(t(mine ? 'update' : 'submit'))}</button>
    ${S.sel.d && !sums(u, S.sel.d).n ? `<button class="btn soft" style="margin-top:10px" data-act="ncsheet" data-k="${esc(S.sel.d)}">${esc(t(isNoClass(u, S.sel.d) ? 'ncIsSet' : 'ncAsk', { d: S.sel.d, kind: classKind(u) }))}</button>` : ''}</section>`;
}
const valLine = (u, x) => u.fields.map(f => `${esc(f)} <b>${num(x[f])}</b>`).join(' · ');
function districtList(u) {
  const s = sums(u, S.sel.d);
  return `<section class="card"><h2>${esc(t('listTitle', { d: S.sel.d }))}</h2>
    ${s.list.length ? s.list.map(r => {
      const me = r.v === S.sel.v, ck = 'rm:' + r.v;
      return `<div class="vrow"><div><div class="vn">${esc(r.v)}${me ? `<em>${esc(t('mine'))}</em>` : ''}</div><div class="vx">${valLine(u, r.x)}</div><div class="vm">${esc(r.by)}${r.at ? ' · ' + esc(fmtTime(r.at)) : ''}</div></div>
        <div>${me ? '' : `<button class="linkbtn" data-act="editvenue" data-k="${esc(r.v)}">${esc(t('edit'))}</button>`}<button class="linkbtn danger" data-act="rm" data-k="${esc(r.v)}">${esc(t(S.confirm === ck ? 'removeAsk' : 'remove'))}</button></div></div>`;
    }).join('') + `<div class="sumbox"><div class="k">${esc(t('sumTitle'))}（${esc(t('sumNote', { n: s.n }))}）</div><div class="pills">${u.fields.map(f => `<span>${esc(f)}<b>${s.x[f]}</b></span>`).join('')}</div></div>`
      : `<p class="hint">${esc(t('none'))}</p>`}
  </section>`;
}

/* ---------- 進度 ---------- */
function progressPanel() {
  const u = unitByKey(S.unit), s = unitStat(u), mf = mainFields(u), sf = subFields(u);
  // 欄位順序：算進總人數的欄位 → 總人數 → 「其中」的欄位（兒童家長）
  const cells = (x, total, tcls) => mf.map(f => `<td>${num(x[f])}</td>`).join('') + `<td class="${tcls}">${total}</td>` + sf.map(f => `<td class="s">${num(x[f])}</td>`).join('');
  const rows = s.per.map(p => {
    if (p.nc) return `<tr class="nc" data-act="ncsheet" data-k="${esc(p.d)}"><td>${esc(p.d)}<small>${esc(t('ncTap'))}</small></td><td class="w" colspan="${u.fields.length + 1}">${esc(t('noClass'))}</td></tr>`;
    if (!p.n) return `<tr class="wait" data-act="ncsheet" data-k="${esc(p.d)}"><td>${esc(p.d)}</td><td class="w" colspan="${u.fields.length + 1}">${esc(t('notYet'))}</td></tr>`;
    const open = S.open === p.d;
    return `<tr class="d${p.lack.length ? ' part' : ''}" data-act="open" data-k="${esc(p.d)}" aria-expanded="${open}"><td>${esc(p.d)}<small>${esc(venueTag(p) || t('venuesN', { n: p.n }))} ${open ? '▴' : '▾'}</small></td>${cells(p.x, p.total, 't')}</tr>`
      + (open ? p.list.map(r => `<tr class="sub"><td>${esc(r.v)}<i>${esc(r.by)}${r.at ? ' · ' + esc(fmtTime(r.at)) : ''}</i></td>${cells(r.x, totalOf(u, r.x), '')}</tr>`).join('')
        + p.lack.map(v => `<tr class="sub wait"><td>${esc(v)}</td><td class="w" colspan="${u.fields.length + 1}">${esc(t('notYet'))}</td></tr>`).join('') : '');
  }).join('');
  const today = ymd(nowDate());
  const short = u2 => { const m = /(\d{1,2})[\/月](\d{1,2})/.exec(u2.cls) || /(\d{1,2})[\/月](\d{1,2})/.exec(u2.lesson); return (m ? m[1] + '/' + m[2] : '') + '<br>' + esc((u2.cls.replace(/[（(].*$/, '') || u2.lesson).slice(0, 2)); };
  return chips('all') + `<section class="card">
    <h3>${esc(unitName(u))}</h3>
    <div class="stat"><span class="big">${esc(t('progStat', { k: s.k, n: s.n }))}</span><span>${esc(t('progTotal', { total: s.total }))}</span></div>
    <div class="bar"><i style="width:${Math.round(s.k / Math.max(1, s.n) * 100)}%"></i></div>
    <table class="pt"><thead><tr><th>${esc(t('district'))}</th>${mf.map(f => `<th>${esc(f)}</th>`).join('')}<th>${esc(totalLabel(u))}</th>${sf.map(f => `<th class="s">${esc(f)}</th>`).join('')}</tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><td>${esc(t('total'))}</td>${cells(s.x, s.total, 't')}</tr></tfoot></table>
    ${ruleText(u) ? `<p class="fnote">${esc(ruleText(u))}</p>` : ''}
    <div class="row2" style="margin-top:14px"><button class="btn primary" style="font-size:16px" data-act="postprog">${esc(t('postProgress'))}</button><button class="btn" data-act="refresh">${esc(t('refresh'))}</button></div>
  </section>
  <details class="card"${S.mxOpen ? ' open' : ''} id="mx"><summary>${esc(t('matrixTitle'))}</summary><p class="hint">${esc(t('matrixHint'))}</p>
    <div class="mx-wrap"><table class="mx"><thead><tr><th></th>${D.units.map(x => `<th class="${x.date === today ? 'tod' : ''}" data-act="unit" data-k="${esc(x.key)}" style="cursor:pointer">${short(x)}</th>`).join('')}</tr></thead>
    <tbody>${D.districts.map(d => `<tr><td>${esc(d)}</td>${D.units.map(x => `<td><span class="dot${reportsFor(x, d).length ? ' on' : ''}"></span></td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

/* ---------- 發圖卡 ---------- */
function sendPanel() {
  const u = unitByKey(S.unit), vs = S.send.d ? (D.venues[S.send.d] || []) : [];
  const tg = S.send.d ? S.send.d + (S.send.v ? '・' + S.send.v : '') : '';
  return `<section class="card"><p class="q">${esc(t('sendTitle'))}</p><p class="hint">${esc(t('sendHint'))}</p></section>`
    + chips('all')
    + `<section class="card"><h2>${esc(t('preview'))}</h2>
      <div class="mock"><div class="mh"><div class="a">${esc(D.title || D.tab)}</div><div class="b">${esc(u.lesson)}</div><div class="c">${esc(u.cls)}</div></div>
      <div class="mb">${tg ? `<div class="tg">${esc(tg)}</div>` : ''}<div>${esc(t(tg ? 'cardAskTarget' : 'cardAsk'))}</div><div class="fl">${u.fields.map(f => `<span>${esc(f)}</span>`).join('')}</div><div class="how">${esc(t('cardHow', { n: u.fields.length }))}</div>${ruleText(u) ? `<div class="rule">${esc(ruleText(u))}</div>` : ''}</div>
      <div class="mf"><div class="p">${esc(t('cardReportBtn'))}</div><div class="s">${esc(t('cardProgressBtn'))}</div></div></div>
      <label class="field"><span>${esc(t('target'))}</span><select class="text" style="width:100%" data-chg="sendd"><option value="">${esc(t('allDistricts'))}</option>${D.districts.map(d => `<option${S.send.d === d ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select></label>
      ${S.send.d && vs.length ? `<label class="field"><select class="text" style="width:100%" data-chg="sendv" aria-label="${esc(t('yourVenue'))}"><option value="">${esc(t('allVenues'))}</option>${vs.map(v => `<option${S.send.v === v ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select></label>` : ''}
      <button class="btn primary" style="margin-top:16px" data-act="sendcard">${esc(t('sendBtn'))}</button></section>
    <section class="card"><h2>${esc(t('fixedTitle'))}</h2><p class="hint">${esc(t('fixedHint'))}</p><div class="urlbox">${esc(liffLink())}</div><button class="btn" data-act="copy" data-k="${esc(liffLink())}">${esc(t('copy'))}</button></section>`;
}

/* ---------- 管理 ---------- */
function adminPanel() {
  if (!D.me.isAdmin) return '';
  const A = S.admin;
  if (!A) return loading();
  const show = v => typeof v === 'object' && v ? Object.keys(v).map(k => `${esc(k)} ${num(v[k])}`).join('・') : esc(v || '—');
  const actName = a => ({ '新增': t('actAdd'), '修改': t('actEdit'), '刪除': t('actDel') })[a] || a;
  return `<section class="card"><h2>${esc(t('adminTab'))}</h2><p class="hint">${esc(t('adminTabHint'))}</p>
      <select class="text" style="width:100%" data-chg="settab">${A.tabs.map(x => `<option${x === D.tab ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></section>
    <section class="card"><h2>${esc(t('adminBases'))}</h2><p class="hint">${esc(t('adminBasesHint'))}</p>
      <table class="bt"><thead><tr><th>${esc(t('district'))}</th><th>${esc(t('base'))}</th><th>${esc(t('ybase'))}</th></tr></thead><tbody>${D.districts.map(d => { const b = (D.bases || {})[d] || {}; return `<tr><th>${esc(d)}</th><td><input class="text" inputmode="numeric" maxlength="5" data-base="${esc(d)}" data-bk="t" value="${b.t || ''}" aria-label="${esc(d)} ${esc(t('base'))}"></td><td><input class="text" inputmode="numeric" maxlength="5" data-base="${esc(d)}" data-bk="y" value="${b.y || ''}" aria-label="${esc(d)} ${esc(t('ybase'))}"></td></tr>`; }).join('')}</tbody></table>
      <button class="btn primary" style="margin-top:12px" data-act="savebases">${esc(t('saveBases'))}</button></section>
    <section class="card"><h2>${esc(t('adminVenues'))}</h2>
      <label class="switch"><input type="checkbox" data-chg="allow"${D.allowNewVenue ? ' checked' : ''}>${esc(t('adminAllow'))}</label>
      ${D.districts.map(d => `<div class="dhead">${esc(d)}</div><div class="vl">${(D.venues[d] || []).map(v => `<span class="vtag">${esc(v)}<button data-act="vrename" data-d="${esc(d)}" data-k="${esc(v)}" aria-label="rename">✎</button><button data-act="vdel" data-d="${esc(d)}" data-k="${esc(v)}" aria-label="${esc(t('venueDel'))}">✕</button></span>`).join('')}</div>
        <div class="addrow" style="margin-top:4px"><input class="text" style="height:44px" maxlength="20" placeholder="${esc(t('venuePh'))}" id="va-${esc(d)}" autocomplete="off"><button class="btn" style="width:auto;min-height:44px" data-act="vadd" data-d="${esc(d)}">${esc(t('add'))}</button></div>`).join('')}</section>
    <section class="card"><h2>${esc(t('adminLog'))}</h2>${A.log.length ? A.log.map(l => { const u = unitByKey(l.unit); return `<div class="logrow"><b>${esc(actName(l.act))}</b> ${esc(l.d)}・${esc(l.v)}　${u ? esc(unitName(u)) : esc(l.unit)}<div>${l.act === '新增' ? show(l.after) : l.act === '刪除' ? `<s>${show(l.before)}</s>` : `${show(l.before)} → ${show(l.after)}`}</div><div class="m">${esc(l.by)} · ${esc(fmtTime(l.at))}</div></div>`; }).join('') : `<p class="hint">${esc(t('logEmpty'))}</p>`}</section>
    <section class="card"><h2>${esc(t('adminLinks'))}</h2><div class="row2"><a class="btn" href="${esc(A.statsUrl)}" data-act="ext">${esc(t('openStats'))}</a><a class="btn" href="${esc(A.dataUrl)}" data-act="ext">${esc(t('openData'))}</a></div>
      <p class="hint" style="margin-top:14px">${esc(t('changeStats'))}</p><div class="addrow" style="margin-top:0"><input class="text" style="height:44px" id="stats-url" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off"><button class="btn" style="width:auto;min-height:44px" data-act="setstats">${esc(t('useThis'))}</button></div>
      <p class="hint" style="margin-top:14px">${esc(t('resyncHint'))}</p><button class="btn soft" data-act="resync">${esc(t('adminResync'))}</button></section>`;
}
async function loadAdmin() {
  if (!D.me.isAdmin) return;
  try { S.admin = await api('adminInfo'); if (S.tab === 'admin') render(); } catch (e) { toast(e.message); }
}

/* ---------- 比例：同一篇的夜間班、日間班放在一起，算佔基數比 ---------- */
const lessons = () => [...new Set(D.units.map(u => u.lesson))];
const ypField = u => (u.fields || []).find(f => /青職/.test(f));
const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '—'; // 佔基數比四捨五入到小數點後一位
/** 表格資料：網頁上的表和存成的圖片共用 */
function ratioModel(lesson) {
  const units = D.units.filter(u => u.lesson === lesson), B = D.bases || {};
  const yf = units.map(ypField).find(Boolean);
  const rows = D.districts.map(d => {
    const b = B[d] || {}, cells = units.map(u => { const x = sums(u, d).x; return u.fields.map(f => num(x[f])); });
    const total = units.reduce((s, u) => s + totalOf(u, sums(u, d).x), 0);
    const yp = units.reduce((s, u) => s + (ypField(u) ? num(sums(u, d).x[ypField(u)]) : 0), 0);
    return { d, t: num(b.t), y: num(b.y), cells, total, yp };
  });
  const sum = k => rows.reduce((s, r) => s + r[k], 0);
  const sub = { d: t('subtotal'), t: sum('t'), y: sum('y'), cells: units.map((u, i) => u.fields.map((f, j) => rows.reduce((s, r) => s + r.cells[i][j], 0))), total: sum('total'), yp: sum('yp') };
  return { lesson, units, yf, rows, sub, hasBases: rows.some(r => r.t || r.y) };
}
function ratioPanel() {
  const ls = lessons();
  if (!S.lesson || !ls.includes(S.lesson)) S.lesson = (unitByKey(S.unit) || D.units[0]).lesson;
  const M = ratioModel(S.lesson), short = u => u.cls;
  const ycls = (u, f) => f === ypField(u) ? ' class="y"' : '';
  const row = (r, cls) => `<tr${cls ? ` class="${cls}"` : ''}><th>${esc(r.d)}</th><td>${r.t || ''}</td><td>${r.y || ''}</td>${M.units.map((u, i) => u.fields.map((f, j) => `<td${ycls(u, f)}>${r.cells[i][j]}</td>`).join('')).join('')}<td class="p">${pct(r.total, r.t)}</td>${M.yf ? `<td class="p y">${pct(r.yp, r.y)}</td>` : ''}</tr>`;
  return `<div class="chips" role="group" aria-label="${esc(t('whichLesson'))}">${ls.map(l => `<button class="chip" aria-pressed="${l === S.lesson}" data-act="lesson" data-k="${esc(l)}"><span class="c">${esc(l)}</span></button>`).join('')}</div>
    <section class="card"><h3>${esc(S.lesson)}<small class="hint" style="font-weight:400"> ${esc(t('ratioHint'))}</small></h3>
      ${M.hasBases ? '' : `<p class="note bad">${esc(t(D.me.isAdmin ? 'noBasesAdmin' : 'noBases'))}</p>`}
      <div class="rt-wrap"><table class="rt"><thead>
        <tr><th rowspan="2">${esc(t('district'))}</th><th rowspan="2">${esc(t('base'))}</th><th rowspan="2">${esc(t('ybase'))}</th>${M.units.map(u => `<th colspan="${u.fields.length}">${esc(short(u))}</th>`).join('')}<th colspan="${M.yf ? 2 : 1}">${esc(t('ratioCol'))}</th></tr>
        <tr>${M.units.map(u => u.fields.map(f => `<th${ycls(u, f)}>${esc(f)}</th>`).join('')).join('')}<th>${esc(t('ratioTotal'))}</th>${M.yf ? `<th class="y">${esc(M.yf)}</th>` : ''}</tr>
      </thead><tbody>${M.rows.map(r => row(r)).join('')}${row(M.sub, 'sub')}
        <tr class="grand"><th colspan="3">${esc(t('grand'))}</th><td colspan="${M.units.reduce((s, u) => s + u.fields.length, 0)}">${M.sub.total}</td><td colspan="${M.yf ? 2 : 1}"></td></tr></tbody></table></div>
      <div class="row2" style="margin-top:14px"><button class="btn primary" data-act="ratioimg" data-k="tall">${esc(t('saveTall'))}</button><button class="btn primary" data-act="ratioimg" data-k="wide">${esc(t('saveWide'))}</button></div>
      <p class="hint">${esc(t('ratioRule'))}</p></section>`;
}
/** 把比例表畫成圖片（和 LINE 圖卡同一套風格：深綠標題帶、黃色重點字、白底、不用格線）。
    mode：'tall' 直式（手機看：每區夜間／日間人數、總數、佔比）、'wide' 橫式（完整欄位） */
function ratioPng(M, mode) {
  const F = '-apple-system,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif', SC = 2;
  const ink = C.ink, muted = C.muted, faint = '#A9B4AD', rule = '#E3EAE4', green = C.primary, ok = C.ok;
  const tall = mode === 'tall', U = M.units;
  const clsName = u => String(u.cls || '').replace(/[（(].*$/, '') || u.lesson;
  const clsDate = u => (/[（(]([^）)]+)[）)]/.exec(u.cls || '') || [])[1] || '';
  // 欄位：label／sub（表頭第二行）、v(r)＝格子內容、st＝樣式
  const cols = [{ label: t('district'), left: true, w: tall ? 150 : 96, v: r => r.d, st: 'name', sub2: tall ? r => (r.t ? t('base') + ' ' + r.t : '') + (r.y ? '・' + t('ybase').replace(t('base'), '') + ' ' + r.y : '') : null }];
  const groups = [];
  if (tall) {
    U.forEach((u, i) => cols.push({ label: clsName(u), sub: clsDate(u), w: 92, v: r => U[i] ? sumUnit(r, i) : 0 }));
    cols.push({ label: t('ratioTotal'), w: 92, v: r => r.total, st: 'bold' });
    cols.push({ label: t('ratioCol'), w: 118, v: r => pct(r.total, r.t), st: 'pct' });
    if (M.yf) { cols.push({ label: M.yf, w: 76, v: r => r.yp, st: 'y' }); cols.push({ label: M.yf + t('ratioShort'), w: 112, v: r => pct(r.yp, r.y), st: 'ypct' }); }
  } else {
    cols.push({ label: t('base'), w: 82, v: r => r.t || '—', st: 'mut' }, { label: t('ybase'), w: 100, v: r => r.y || '—', st: 'mut' });
    U.forEach((u, i) => { const g = { label: u.cls, from: cols.length }; u.fields.forEach((f, j) => cols.push({ label: f, w: Math.max(76, f.length * 19 + 24), v: r => r.cells[i][j], st: f === ypField(u) ? 'yc' : '' })); g.to = cols.length; groups.push(g); });
    const g = { label: t('ratioCol'), from: cols.length };
    cols.push({ label: t('ratioTotal'), w: 116, v: r => pct(r.total, r.t), st: 'pct' });
    if (M.yf) cols.push({ label: M.yf, w: 116, v: r => pct(r.yp, r.y), st: 'ypct' });
    g.to = cols.length; groups.push(g);
  }
  function sumUnit(r, i) { const u = U[i]; return u.fields.reduce((s, f, j) => s + (isSub(f) ? 0 : r.cells[i][j]), 0); }
  const PADX = 28, CARD = 22, tableW = cols.reduce((s, c) => s + c.w, 0), W = tableW + PADX * 2 + CARD * 2;
  const HEAD = 132, GH = groups.length ? 30 : 0, TH = tall ? 54 : 34, RH = tall ? 60 : 48, rowsN = M.rows.length;
  const H = CARD * 2 + HEAD + 26 + GH + TH + RH * (rowsN + 1) + 26 + 56;
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = W * SC; cv.height = H * SC; g.scale(SC, SC); g.textBaseline = 'middle';
  const rr = (x, y, w, h, r, top) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); if (top) { g.lineTo(x + w, y + h); g.lineTo(x, y + h); } else { g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); } g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const txt = (s, x, y, o) => { g.font = `${o.w || 400} ${o.s || 18}px ${F}`; g.fillStyle = o.c || ink; g.textAlign = o.a || 'left'; g.fillText(String(s), x, y); };
  // 背景＋卡片
  g.fillStyle = '#E8EFE9'; g.fillRect(0, 0, W, H);
  g.save(); g.shadowColor = 'rgba(36,48,40,.12)'; g.shadowBlur = 18; g.shadowOffsetY = 4; rr(CARD, CARD, W - CARD * 2, H - CARD * 2, 20); g.fillStyle = '#fff'; g.fill(); g.restore();
  rr(CARD, CARD, W - CARD * 2, HEAD, 20, true); g.fillStyle = green; g.fill();
  const X0 = CARD + PADX;
  txt(D.title || D.tab, X0, CARD + 32, { s: 17, c: 'rgba(255,255,255,.82)' });
  txt(`${M.lesson}　${t('ratioCol')}`, X0, CARD + 70, { s: 31, w: 800, c: '#fff' });
  txt(`${U.map(clsName).join('＋')} · ${t('peopleTotal', { n: M.sub.total })} · ${t('ratioCol')} ${pct(M.sub.total, M.sub.t)}`, X0, CARD + 106, { s: 19, w: 700, c: C.amber });
  // 欄位位置
  const xs = []; cols.reduce((x, c) => { xs.push(x); return x + c.w; }, X0);
  const cx = (k, c) => c.left ? xs[k] + 6 : xs[k] + c.w - 10;
  let y = CARD + HEAD + 26;
  // 班別群組（橫式）
  groups.forEach(gr => { const x1 = xs[gr.from], x2 = xs[gr.to - 1] + cols[gr.to - 1].w; txt(gr.label, (x1 + x2) / 2, y + GH / 2, { s: 15, w: 700, c: green, a: 'center' }); g.fillStyle = C.soft; g.fillRect(x1 + 8, y + GH - 4, x2 - x1 - 16, 2); });
  y += GH;
  // 表頭
  cols.forEach((c, k) => {
    if (c.sub) { txt(c.label, cx(k, c), y + TH / 2 - 10, { s: 15, w: 700, c: muted, a: c.left ? 'left' : 'right' }); txt(c.sub, cx(k, c), y + TH / 2 + 12, { s: 13, c: faint, a: c.left ? 'left' : 'right' }); }
    else txt(c.label, cx(k, c), y + TH / 2, { s: 15, w: 700, c: muted, a: c.left ? 'left' : 'right' });
  });
  y += TH; g.fillStyle = ink; g.fillRect(X0, y - 1, tableW, 2);
  // 每一列
  const yCols = cols.map((c, k) => (c.st === 'yc' || c.st === 'y' || c.st === 'ypct') ? k : -1).filter(k => k >= 0);
  const drawRow = (r, sub) => {
    if (!sub) yCols.forEach(k => { g.fillStyle = '#F5F8F5'; g.fillRect(xs[k], y, cols[k].w, RH); });
    cols.forEach((c, k) => {
      const v = c.v(r), zero = v === 0 || v === '0.0%' || v === '—';
      const o = { s: c.st === 'name' ? 19 : 19, w: sub || c.st === 'name' || c.st === 'pct' || c.st === 'ypct' || c.st === 'bold' ? 700 : 400, a: c.left ? 'left' : 'right',
        c: zero && !sub ? faint : c.st === 'mut' ? muted : c.st === 'ypct' ? green : (c.st === 'pct' && sub) ? ok : ink };
      if (c.sub2 && !sub && c.sub2(r)) { txt(v, cx(k, c), y + RH / 2 - 10, o); txt(c.sub2(r), cx(k, c), y + RH / 2 + 13, { s: 12.5, c: faint }); }
      else txt(v, cx(k, c), y + RH / 2, o);
    });
    y += RH;
  };
  M.rows.forEach(r => { drawRow(r); g.fillStyle = rule; g.fillRect(X0, y - 1, tableW, 1); });
  g.fillStyle = ink; g.fillRect(X0, y, tableW, 2); y += 2;
  drawRow(M.sub, true);
  // 說明
  y += 12; g.fillStyle = rule; g.fillRect(X0, y, tableW, 1);
  txt(t('ratioRule'), X0, y + 22, { s: 13, c: muted });
  txt(fmtTime(Date.now()), X0 + tableW, y + 22, { s: 13, c: faint, a: 'right' });
  return cv;
}

/* ================= LINE 圖卡 ================= */
const C = { primary: '#3A6848', soft: '#D5E4D7', amber: '#FFE08A', ink: '#243028', muted: '#66726B', line: '#D4E0D6', danger: '#B03A2E', ok: '#2F7A4F', band: '#E3EDE4' };
/** 回報頁的 LINE 連結：?psrp=班（空白＝自動跳到今天這一班） */
function liffLink(q) {
  q = q || {};
  const s = new URLSearchParams(Object.entries({ d: q.d, v: q.v, p: q.p }).filter(([, v]) => v !== '' && v != null)).toString();
  return `https://liff.line.me/${LIFF_ID || 'LIFF_ID'}?psrp=${encodeURIComponent(q.u || '')}${s ? '&' + s : ''}`;
}
/** 回報圖卡：點按鈕打開這一班的回報頁；可以指定區／場地 */
function buildInviteFlex(u, target) {
  const tg = target && target.d ? target.d + (target.v ? '・' + target.v : '') : '';
  const body = [];
  if (tg) body.push({ type: 'text', text: tg, weight: 'bold', size: 'xl', color: C.ink, wrap: true });
  body.push({ type: 'text', text: t(tg ? 'cardAskTarget' : 'cardAsk'), size: 'md', color: C.ink, wrap: true, margin: tg ? 'sm' : 'none' });
  body.push({ type: 'box', layout: 'horizontal', spacing: 'sm', margin: 'lg', contents: u.fields.slice(0, 6).map(f => ({ type: 'box', layout: 'vertical', backgroundColor: C.band, cornerRadius: '8px', paddingAll: '6px', flex: 1,
    contents: [{ type: 'text', text: f, size: 'sm', weight: 'bold', color: C.primary, align: 'center', adjustMode: 'shrink-to-fit' }] })) });
  body.push({ type: 'text', text: t('cardHow', { n: u.fields.length }), size: 'sm', color: C.muted, wrap: true, margin: 'lg' });
  if (ruleText(u)) body.push({ type: 'text', text: ruleText(u), size: 'xs', color: C.muted, wrap: true, margin: 'sm' });
  return { type: 'flex', altText: t('cardAlt', { unit: unitName(u) }).slice(0, 400), contents: { type: 'bubble', size: 'mega',
    header: { type: 'box', layout: 'vertical', backgroundColor: C.primary, paddingAll: '18px', contents: [
      { type: 'text', text: String(D.title || D.tab).slice(0, 60), size: 'xs', color: C.soft, wrap: true },
      { type: 'text', text: u.lesson || ' ', size: 'xl', weight: 'bold', color: '#FFFFFF', wrap: true, margin: 'sm' },
      { type: 'text', text: u.cls || ' ', size: 'lg', weight: 'bold', color: C.amber, wrap: true }] },
    body: { type: 'box', layout: 'vertical', paddingAll: '18px', contents: body },
    footer: { type: 'box', layout: 'vertical', spacing: 'sm', paddingAll: '14px', contents: [
      { type: 'button', style: 'primary', color: C.primary, height: 'md', action: { type: 'uri', label: t('cardReportBtn'), uri: liffLink({ u: u.key, d: target && target.d, v: target && target.v }) } },
      { type: 'button', style: 'link', height: 'sm', action: { type: 'uri', label: t('cardProgressBtn'), uri: liffLink({ u: u.key, p: 1 }) } }] } } };
}
/** 進度卡：各區這一班已回報的人數（同區各場地加總），還沒回報的區標紅。欄位順序：算進總人數的 → 總人數 → 其中的（兒童家長） */
/** mark：這次回報或更新的照顧區，那一列會加底色標出來 */
function buildProgressFlex(u, headline, mark) {
  const s = unitStat(u), mf = mainFields(u), sf = subFields(u), n = u.fields.length;
  const cell = (text, o) => Object.assign({ type: 'text', text: String(text), flex: 2, size: 'sm', align: 'end', color: C.ink }, o || {});
  const hs = u.fields.some(f => f.length >= 4) || n > 3 ? 'xxs' : 'xs'; // 欄位名稱長或欄位多時，標題字再小一級
  const PAD = { paddingStart: '4px', paddingEnd: '4px' }; // 每一列同樣內距：加了底色的那一列數字才不會往內偏
  const line = (first, x, total, o) => ({ type: 'box', layout: 'horizontal', ...PAD, contents: [first]
    .concat(mf.map(f => cell(num(x[f]), o.v)), [cell(total, o.t)], sf.map(f => cell(num(x[f]), o.s))) });
  const head = { type: 'box', layout: 'horizontal', ...PAD, contents: [{ type: 'text', text: t('district'), flex: 3, size: hs, color: C.muted }]
    .concat(mf.map(f => cell(f, { size: hs, color: C.muted, adjustMode: 'shrink-to-fit' })), [cell(totalLabel(u), { size: hs, color: C.muted, adjustMode: 'shrink-to-fit' })], sf.map(f => cell(f, { size: hs, color: C.muted, adjustMode: 'shrink-to-fit' }))) };
  const rows = s.per.map(p => p.n
    ? Object.assign(line({ type: 'text', flex: 3, size: 'md', contents: [{ type: 'span', text: p.d, weight: 'bold', color: p.lack.length ? C.danger : C.ink }, ...(venueTag(p) ? [{ type: 'span', text: ' ' + venueTag(p), size: 'xxs', color: p.lack.length ? C.danger : C.muted }] : [])] },
        p.x, p.total, { v: { size: 'md' }, t: { size: 'md', weight: 'bold' }, s: { size: 'md', color: C.muted } }),
        p.d === mark ? { backgroundColor: '#FFF3D6', cornerRadius: '6px' } : {})
    : { type: 'box', layout: 'horizontal', ...PAD, contents: [{ type: 'text', text: p.d, flex: 3, size: 'md', color: C.muted }, { type: 'text', text: t(p.nc ? 'noClass' : 'notYet'), flex: 2 * (n + 1), size: 'sm', align: 'end', color: p.nc ? C.muted : C.danger }] });
  const foot = line({ type: 'text', text: t('total'), flex: 3, size: 'md', weight: 'bold', color: C.ink }, s.x, s.total,
    { v: { size: 'md', weight: 'bold' }, t: { size: 'md', weight: 'bold', color: C.primary }, s: { size: 'md', color: C.muted } });
  const statLine = t('progStat', { k: s.k, n: s.n }) + ' · ' + t('progTotal', { total: s.total });
  const tail = [{ type: 'text', text: s.missing.length ? t('cardMissing', { list: s.missing.join('、') }) : t('cardAllDone'), size: 'xs', color: s.missing.length ? C.danger : C.ok, wrap: true, margin: 'md' }];
  if (ruleText(u)) tail.push({ type: 'text', text: ruleText(u), size: 'xxs', color: C.muted, wrap: true, margin: 'sm' });
  return { type: 'flex', altText: ((headline ? headline + '｜' : '') + t('cardProgAlt', { unit: unitName(u), k: s.k, n: s.n, total: s.total })).slice(0, 380), contents: { type: 'bubble', size: 'giga',
    header: { type: 'box', layout: 'vertical', backgroundColor: C.primary, paddingAll: '16px', contents: [
      ...(headline ? [{ type: 'text', text: headline.slice(0, 80), size: 'sm', color: C.soft, wrap: true }] : []),
      { type: 'text', text: unitName(u), size: 'lg', weight: 'bold', color: '#FFFFFF', wrap: true },
      { type: 'text', text: statLine, size: 'sm', color: C.amber, weight: 'bold', wrap: true }] },
    body: { type: 'box', layout: 'vertical', paddingAll: '16px', spacing: 'sm', contents: [head, { type: 'separator', color: C.ink }].concat(rows, [{ type: 'separator', color: C.ink }, foot], tail) },
    footer: { type: 'box', layout: 'vertical', paddingAll: '12px', contents: [{ type: 'button', style: 'primary', color: C.primary, height: 'sm', action: { type: 'uri', label: t('cardToo'), uri: liffLink({ u: u.key }) } }] } } };
}
/** 在原本的聊天室貼出進度卡（要從群組點開才行） */
async function postToChat(msg) {
  if (DEMO) { window.__psrpLastCard = msg; return PARAMS.has('postfail') ? { ok: false, outside: true } : { ok: true, demo: true }; } // 預覽模式：留給測試檢查圖卡內容；postfail 模擬不是從群組打開
  await LIFF_READY;
  const ctx = liff.isInClient() ? liff.getContext() : null, type = ctx && ctx.type;
  if (!['group', 'room', 'utou'].includes(type)) return { ok: false, outside: true };
  try {
    if (liff.permission) { const p = await liff.permission.query('chat_message.write').catch(() => null); if (p && p.state === 'prompt') await liff.permission.requestAll().catch(() => {}); }
    await liff.sendMessages([msg]);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e.code ? e.code + ': ' : '') + (e.message || e) }; }
}
/** 讓使用者自己選群組發送 */
async function shareToGroup(msg) {
  if (DEMO) { toast(t('demoShare')); return false; }
  await LIFF_READY;
  if (!liff.isLoggedIn()) { toast(t('needLogin')); setTimeout(() => liff.login({ redirectUri: location.href }), 600); return false; }
  if (!liff.isApiAvailable('shareTargetPicker')) { toast(t('noPicker')); return false; }
  try { return !!(await liff.shareTargetPicker([msg], { isMultiple: true })); } catch (e) { toast(String(e.message || e)); return false; }
}

/* ================= 底部彈出視窗 ================= */
function sheet(html, onClose) {
  const root = $('sheet-root');
  root.innerHTML = `<div class="sheet-bg" data-act="closesheet"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  root._onClose = onClose || null;
  const f = root.querySelector('button, a'); if (f) f.focus({ preventScroll: true });
}
function closeSheet() { const root = $('sheet-root'), cb = root._onClose; root.innerHTML = ''; root._onClose = null; if (cb) cb(); }
function showDone(u, post) {
  const s = sums(u, S.sel.d);
  const note = post.demo ? `<p class="note">${esc(t('postedDemo'))}</p>` : post.ok ? `<p class="note ok">${esc(t('postedOk'))}</p>`
    : post.shared ? `<p class="note ok">${esc(t('sharedOk'))}</p>`
    : `<p class="note bad">${esc(t('notPosted'))}${post.outside ? '' : `<br><small>${esc(t('postedFail', { error: post.error }))}</small>`}</p>`;
  const unposted = !post.ok && !post.shared && !post.demo; // 新數字還沒到群組：按鈕放最上面、用主要按鈕
  // 這一區這班的數字全部是 0：問是不是沒有開班（標了之後同班別都自動填 0）
  const zeroAsk = s.n && s.total === 0 && u.fields.every(f => !num(s.x[f])) && !isNoClass(u, S.sel.d)
    ? `<p class="hint">${esc(t('ncZeroHint', { kind: classKind(u) }))}</p><button class="btn soft" style="margin-bottom:12px" data-act="ncsheet" data-k="${esc(S.sel.d)}">${esc(t('ncAsk', { d: S.sel.d, kind: classKind(u) }))}</button>` : '';
  sheet(`<div class="seal" aria-hidden="true">✓</div><div class="center"><h3>${esc(t('doneTitle'))}</h3><div class="hint">${esc(S.sel.d)}・${esc(unitName(u))}</div></div>
    ${unposted ? `${note}<button class="btn primary" style="margin-bottom:12px" data-act="sharedone">${esc(t('postNewNumbers'))}</button>` : ''}
    ${zeroAsk}
    <div class="sumbox"><div class="k">${esc(t('sumTitle'))}（${esc(t('sumNote', { n: s.n }))}）</div><div class="pills">${u.fields.map(f => `<span>${esc(f)}<b>${s.x[f]}</b></span>`).join('')}</div></div>
    ${plainRule(u) ? `<p class="explain" style="margin:10px 0 0">${esc(S.sel.d)}：${explainHtml(u, s.x)}</p>` : ''}
    ${unposted ? '' : note}
    ${post.demo ? `<button class="btn soft" data-act="sharedone">${esc(t('shareProgress'))}</button>` : ''}
    <div class="row2" style="margin-top:10px"><button class="btn" data-act="gotoprogress">${esc(t('seeProgress'))}</button><button class="btn" data-act="closesheet" data-force="1">${esc(t('another'))}</button></div>
    ${!DEMO && liff.isInClient() ? `<button class="btn primary" style="margin-top:10px" data-act="backchat">${esc(t('backChat'))}</button>` : ''}`);
}

/* ---------- 使用說明（第一次使用會自動出現；之後加功能時，新步驟標 since: 新的 TOUR_VERSION） ---------- */
const TOUR_VERSION = 1;
const TOUR_STEPS = [{ k: 'tour1', since: 1 }, { k: 'tour2', since: 1 }, { k: 'tour3', since: 1 }, { k: 'tour4', since: 1 }];
function maybeTour() {
  if (PARAMS.has('notour') || (DEMO && PARAMS.get('pv') && PARAMS.get('pv') !== 'tour')) return;
  const seen = Number(store.get(TOUR_KEY)) || 0;
  if (seen >= TOUR_VERSION && PARAMS.get('pv') !== 'tour') return;
  const steps = TOUR_STEPS.filter(s => s.since > seen);
  if (steps.length) tour(steps, 0, seen > 0);
}
function tour(steps, i, isNew) {
  const s = steps[i], last = i === steps.length - 1;
  S.tour = { steps, i, isNew };
  sheet(`<div class="tour-step">${isNew ? esc(t('newTag')) + ' · ' : ''}${i + 1} / ${steps.length}</div><h3>${esc(t(s.k + 't'))}</h3><p style="margin:6px 0 0;font-size:16px">${esc(t(s.k))}</p>
    <div class="tour-dots">${steps.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
    <button class="btn primary" data-act="tournext">${esc(t(last ? 'tourDone' : 'tourNext'))}</button>${last ? '' : `<button class="btn" style="border:0" data-act="closesheet" data-force="1">${esc(t('tourSkip'))}</button>`}`,
    () => { store.set(TOUR_KEY, TOUR_VERSION); S.tour = null; });
}

/* ================= 操作 ================= */
const ACT = {
  reload() { location.reload(); },
  async setstats(el) {
    const url = ($('stats-url').value || '').trim();
    if (!url) { $('stats-url').focus(); return; }
    el.disabled = true;
    try { const r = await api('setStats', { url }); delete r.ok; D = r; D.at = Date.now(); S.draft = {}; S.admin = null; writeCache(); begin(); toast(t('saved')); }
    catch (e) { toast(e.message || String(e)); el.disabled = false; }
  },
  tab(el) { S.tab = el.dataset.k; S.confirm = ''; render(); window.scrollTo(0, 0); if (S.tab === 'admin' && !S.admin) loadAdmin(); },
  unit(el) { S.unit = el.dataset.k; S.open = ''; S.confirm = ''; S.mxOpen = !!($('mx') && $('mx').open); render(); },
  district(el) { S.sel = { d: el.dataset.k, v: '' }; S.pickVenue = true; S.adding = false; render(); window.scrollTo(0, 0); },
  redistrict() { S.sel = { d: '', v: '' }; S.pickVenue = false; render(); },
  rewhere() { S.pickVenue = true; S.adding = false; render(); window.scrollTo(0, 0); },
  venue(el) { chooseVenue(el.dataset.k); },
  adding() { S.adding = true; render(); const i = $('new-venue'); if (i) i.focus(); },
  addvenue() { const v = cleanVenue($('new-venue').value); if (!v) { toast(t('venueEmpty')); $('new-venue').focus(); return; } chooseVenue(v); },
  editvenue(el) { chooseVenue(el.dataset.k); const f = $('fill'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  step(el) {
    const u = unitByKey(S.unit), x = draftOf(u), f = el.dataset.f;
    x[f] = String(Math.min(9999, Math.max(0, cleanCount(x[f]) + Number(el.dataset.by))));
    const inp = [...$app.querySelectorAll('input.n')].find(i => i.dataset.f === f); if (inp) inp.value = x[f];
    paintTotal(u);
  },
  async submit(el) {
    if (S.busy) return;
    const u = unitByKey(S.unit), x = draftOf(u), values = {};
    u.fields.forEach(f => { values[f] = cleanCount(x[f]); });
    const existed = !!myReport(u), z = totalOf(u, values), over = subFields(u).find(f => values[f] > z);
    const beforeTotal = totalOf(u, sums(u, S.sel.d).x); // 這區更新前的總人數
    if (over) { toast(t('subTooMany', { f: over, z })); return; } // 兒童家長是總人數裡面的人數，不會比總人數多
    S.busy = true; el.disabled = true; el.textContent = t('sending');
    try {
      absorb(await api('report', { unit: u.key, district: S.sel.d, venue: S.sel.v, values }));
      store.set(SEL_KEY, S.sel); S.newVenue = ''; delete S.draft[draftKey(u)];
      render();
      const afterTotal = totalOf(u, sums(u, S.sel.d).x);
      // 更新回報：標題寫「更新了」和這區的人數變化，一看就知道是新數字，不是重複回報
      S.lastHead = existed ? t(beforeTotal === afterTotal ? 'cardWhoUpdSame' : 'cardWhoUpd', { who: D.me.displayName, d: S.sel.d, v: S.sel.v, from: beforeTotal, to: afterTotal }) : t('cardWho', { who: D.me.displayName, d: S.sel.d, v: S.sel.v });
      const card = buildProgressFlex(u, S.lastHead, S.sel.d);
      const post = await postToChat(card);
      // 不是從群組圖卡打開（例如從「最近使用的服務」、個人聊天或外部瀏覽器）或貼不出去：直接跳出選群組，新數字才不會漏貼
      if (!post.ok && !post.demo && typeof liff !== 'undefined' && liff.isInClient() && liff.isApiAvailable('shareTargetPicker')) {
        try { post.shared = !!(await liff.shareTargetPicker([card], { isMultiple: true })); } catch (e) {}
      }
      showDone(u, post);
    } catch (e) {
      if (e.message === 'UNIT_GONE') { toast(t('errUnitGone')); await refresh(true).catch(() => {}); }
      else { toast(e.message || String(e)); el.disabled = false; el.textContent = t(existed ? 'update' : 'submit'); }
    } finally { S.busy = false; }
  },
  async rm(el) {
    const ck = 'rm:' + el.dataset.k;
    if (S.confirm !== ck) { S.confirm = ck; render(); return; }
    if (S.busy) return; S.busy = true; S.confirm = '';
    try {
      const u = unitByKey(S.unit);
      const v = el.dataset.k, r = await api('remove', { unit: u.key, district: S.sel.d, venue: v });
      absorb(r);
      if (v === S.sel.v) delete S.draft[draftKey(u)];
      fixSel(); // 場地名稱被移除了，就回到選場地
      render(); toast(r.venueLeft ? t('removedKept', { v, n: r.venueLeft }) : r.venueGone ? t('removedVenue', { v }) : t('removed'));
    } catch (e) { toast(e.message || String(e)); } finally { S.busy = false; }
  },
  open(el) { S.open = S.open === el.dataset.k ? '' : el.dataset.k; S.mxOpen = !!($('mx') && $('mx').open); render(); },
  async refresh() { try { await refresh(); } catch (e) { toast(e.message || String(e)); } },
  async postprog() {
    const u = unitByKey(S.unit), msg = buildProgressFlex(u, t('cardWhoShare', { who: D.me.displayName }));
    const r = await postToChat(msg);
    if (r.demo) return toast(t('demoShare'));
    if (r.ok) return toast(t('postedOk'));
    if (await shareToGroup(msg)) toast(t('shared'));
  },
  async sharedone() { const u = unitByKey(S.unit); if (await shareToGroup(buildProgressFlex(u, S.lastHead || t('cardWho', { who: D.me.displayName, d: S.sel.d, v: S.sel.v }), S.sel.d))) { toast(t('shared')); if (ROOT.querySelector('.sheet')) showDone(u, { shared: true }); } },
  gotoprogress() { closeSheet(); S.tab = 'progress'; S.open = S.sel.d; render(); window.scrollTo(0, 0); },
  backchat() { liff.closeWindow(); },
  closesheet(el, e) { if (el.dataset.force || e.target === el) closeSheet(); },
  tournext() { const T = S.tour; if (!T) return closeSheet(); if (T.i >= T.steps.length - 1) return closeSheet(); tour(T.steps, T.i + 1, T.isNew); },
  help() { tour(TOUR_STEPS, 0, false); },
  async sendcard() { const u = unitByKey(S.unit); if (await shareToGroup(buildInviteFlex(u, S.send))) toast(t('sent')); },
  async copy(el) { try { await navigator.clipboard.writeText(el.dataset.k); toast(t('copied')); } catch (e) { prompt(t('copy'), el.dataset.k); } },
  ext(el, e) { if (!DEMO && liff.isInClient && liff.isInClient()) { e.preventDefault(); liff.openWindow({ url: el.href, external: true }); } else el.target = '_blank'; },
  async mydata() {
    sheet(`<h3>${esc(t('myData'))}</h3>${loading()}`);
    let n = '';
    try { const r = await api('myData'); n = r.reports; } catch (e) { n = '—'; }
    if (!$('sheet-root').innerHTML) return;
    sheet(`<h3>${esc(t('myData'))}</h3><p class="hint">${esc(t('myDataHint'))}</p>
      <div class="sumbox"><div class="vn" style="font-weight:700;font-size:18px">${esc(D.me.displayName)}</div><div class="k">${esc(t('myReports', { n }))}${S.sel.d ? ' · ' + esc(S.sel.d) + (S.sel.v ? '・' + esc(S.sel.v) : '') : ''}</div></div>
      <button class="btn" style="margin-top:14px" data-act="forgetlocal">${esc(t('forgetLocal'))}</button>
      <button class="btn" data-act="forgetme">${esc(t('forgetMe'))}</button>
      <a class="btn" href="./?mydata">${esc(t('platformData'))}</a>
      <button class="btn soft" data-act="closesheet" data-force="1">${esc(t('close'))}</button>`);
  },
  forgetlocal() { store.set(SEL_KEY, null); S.sel = { d: '', v: '' }; S.draft = {}; closeSheet(); S.tab = 'report'; render(); toast(t('forgetDone')); },
  async forgetme(el) {
    if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = t('forgetAsk'); return; }
    el.disabled = true;
    try { await api('forgetMe'); toast(t('forgetDone')); closeSheet(); await refresh(true).catch(() => {}); } catch (e) { toast(e.message || String(e)); el.disabled = false; }
  },
  lesson(el) { S.lesson = el.dataset.k; render(); },
  /** 未開班：問要不要標成未開班，或改回有開班 */
  ncsheet(el) {
    const u = unitByKey(S.unit), d = el.dataset.k, kind = classKind(u), on = isNoClass(u, d);
    sheet(on
      ? `<h3>${esc(t('ncSetTitle', { d, kind }))}</h3><p>${esc(t('ncSetBody', { d, kind }))}</p>
         <button class="btn primary" data-act="ncset" data-k="${esc(d)}" data-on="0">${esc(t('ncUnset'))}</button>
         <button class="btn soft" style="margin-top:10px" data-act="closesheet" data-force="1">${esc(t('cancel'))}</button>`
      : `<h3>${esc(t('ncAskTitle', { d, kind }))}</h3><p>${esc(t('ncAskBody', { d, kind }))}</p>
         <button class="btn primary" data-act="ncset" data-k="${esc(d)}" data-on="1">${esc(t('ncSet'))}</button>
         <button class="btn soft" style="margin-top:10px" data-act="closesheet" data-force="1">${esc(t('cancel'))}</button>`);
  },
  async ncset(el) {
    const u = unitByKey(S.unit), d = el.dataset.k, kind = classKind(u), on = el.dataset.on === '1';
    el.disabled = true;
    try {
      if (DEMO) { const nc = D.noClass = D.noClass || {}; nc[kind] = (nc[kind] || []).filter(x => x !== d).concat(on ? [d] : []); if (!nc[kind].length) delete nc[kind]; writeCache(); }
      else absorb(await api('setNoClass', { kind, district: d, on }));
      closeSheet(); toast(t(on ? 'ncDone' : 'ncUndone', { d, kind })); render();
    } catch (e) { toast(e.message || String(e)); el.disabled = false; }
  },
  async savebases(el) {
    const b = {};
    $app.querySelectorAll('[data-base]').forEach(i => { const d = i.dataset.base; (b[d] = b[d] || {})[i.dataset.bk] = i.value.replace(/[^\d０-９]/g, ''); });
    el.disabled = true;
    try { const r = DEMO ? { bases: Object.fromEntries(Object.entries(b).map(([d, v]) => [d, { t: num(v.t), y: num(v.y) }])) } : await api('setBases', { bases: b }); D.bases = r.bases; writeCache(); toast(t('saved')); render(); }
    catch (e) { toast(e.message || String(e)); el.disabled = false; }
  },
  async ratioimg(el) {
    const mode = (el && el.dataset.k) || 'tall', cv = ratioPng(ratioModel(S.lesson), mode), name = `${S.lesson}-${t('ratioCol')}-${t(mode === 'tall' ? 'tallName' : 'wideName')}.png`;
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    // 手機能直接分享圖片就分享（可傳 LINE、存相簿）；不行就顯示圖片，長按儲存
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    const url = URL.createObjectURL(blob);
    sheet(`<h3>${esc(t('saveImage'))}</h3><p class="hint">${esc(t('imgHint'))}</p><img src="${url}" alt="${esc(name)}" style="width:100%;border:1px solid var(--rule);border-radius:8px"><a class="btn" style="margin-top:12px" href="${url}" download="${esc(name)}">${esc(t('download'))}</a>`);
  },
  async vadd(el) {
    const d = el.dataset.d, inp = $('va-' + d), v = cleanVenue(inp.value);
    if (!v) { toast(t('venueEmpty')); inp.focus(); return; }
    try { absorb(await api('venueAdd', { district: d, venue: v })); render(); toast(t('saved')); } catch (e) { toast(e.message || String(e)); }
  },
  async vrename(el) {
    const to = cleanVenue(prompt(t('renameAsk', { v: el.dataset.k }), el.dataset.k) || '');
    if (!to || to === el.dataset.k) return;
    try { absorb(await api('venueRename', { district: el.dataset.d, venue: el.dataset.k, to })); if (S.sel.d === el.dataset.d && S.sel.v === el.dataset.k) { S.sel.v = to; store.set(SEL_KEY, S.sel); } render(); toast(t('saved')); } catch (e) { toast(e.message || String(e)); }
  },
  async vdel(el) {
    const ck = 'vd:' + el.dataset.d + el.dataset.k;
    if (S.confirm !== ck) { S.confirm = ck; toast(t('removeAsk')); return; }
    const force = S.confirm === ck && S.purge === ck;
    S.confirm = ''; S.purge = '';
    try {
      const r = await api('venueRemove', { district: el.dataset.d, venue: el.dataset.k, force });
      absorb(r); fixSel(); render();
      if (force) toast(t('purged', { v: el.dataset.k, n: r.removed || 0 }));
    } catch (e) {
      const m = /^VENUE_HAS_REPORTS:(\d+)/.exec(e.message || '');
      if (m) { S.confirm = ck; S.purge = ck; toast(t('purgeAsk', { v: el.dataset.k, n: m[1] })); } // 還有回報：再按一次就連同回報一起刪
      else toast(e.message || String(e));
    }
  },
  async resync(el) { el.disabled = true; try { const r = await api('resync'); toast(t('resyncDone', { n: r.cells })); } catch (e) { toast(e.message || String(e)); } el.disabled = false; },
};
function chooseVenue(v) {
  S.sel = { d: S.sel.d, v }; S.pickVenue = false; S.adding = false; S.confirm = '';
  const listed = (D.venues[S.sel.d] || []).includes(v);
  if (!listed) S.newVenue = v;          // 新輸入、還沒回報過的場地：送出回報後才會進名單、才會被手機記住
  else store.set(SEL_KEY, S.sel);
  render(); window.scrollTo(0, 0);
}
/** 手機記住的場地已經不在名單上（被刪掉或改名了）：清掉，回到選場地。剛輸入還沒送出的新場地不算 */
function fixSel() {
  if (!D || !S.sel.v || S.sel.v === S.newVenue) return;
  if ((D.venues[S.sel.d] || []).includes(S.sel.v)) return;
  S.sel = { d: S.sel.d, v: '' };
  const saved = store.get(SEL_KEY);
  if (saved && saved.v) store.set(SEL_KEY, { d: saved.d, v: '' });
}
function paintTotal(u) { const x = draftOf(u), ex = $('explain'), el = $('total'); if (ex) ex.innerHTML = explainHtml(u, x); if (el) el.textContent = totalOf(u, x); }
const CHG = {
  sendd(el) { S.send = { d: el.value, v: '' }; render(); },
  sendv(el) { S.send.v = el.value; render(); },
  async settab(el) { try { const r = await api('setTab', { tab: el.value }); delete r.ok; D = r; S.unit = defaultUnit(); S.draft = {}; writeCache(); render(); toast(t('saved')); } catch (e) { toast(e.message || String(e)); render(); } },
  async allow(el) { try { const r = await api('setAllowNewVenue', { allow: el.checked }); D.allowNewVenue = r.allowNewVenue; writeCache(); toast(t('saved')); } catch (e) { toast(e.message || String(e)); render(); } },
};
/** 所有操作都掛在 Shadow DOM 的根上（不影響平台頁面的其他部分） */
function bind() {
  ROOT.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.act];
    if (fn) fn(el, e);
  });
  ROOT.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (el && CHG[el.dataset.chg]) CHG[el.dataset.chg](el); });
  ROOT.addEventListener('input', e => {
    const el = e.target;
    if (!el.classList || !el.classList.contains('n')) return;
    const u = unitByKey(S.unit), x = draftOf(u);
    const v = halfWidth(el.value).replace(/[^\d]/g, '').slice(0, 4);
    if (v !== el.value) el.value = v;
    x[el.dataset.f] = v; paintTotal(u);
  });
  ROOT.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('n')) setTimeout(() => { try { e.target.select(); } catch (err) {} }, 0); });
  ROOT.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('sheet-root').innerHTML) return closeSheet();
    if (e.key !== 'Enter') return;
    const el = e.target;
    if (el.id === 'new-venue') return ACT.addvenue();
    if (el.classList && el.classList.contains('n')) { const all = [...$app.querySelectorAll('input.n')], i = all.indexOf(el); if (all[i + 1]) all[i + 1].focus(); else el.blur(); }
  });
}

/**
 * 由平台的 index.html 呼叫。opts：
 *   mount 要畫在哪個元素裡；liffId、gasUrl 平台的設定；demo 預覽模式；lang 'zh'|'en'（平台右上角切換語言時會呼叫 setLang）；
 *   liffReady LINE 初始化的 Promise（有通行證時平台會先讓這一頁畫出來，LINE 在背景初始化）
 */
export function setLang(l) { lang = l === 'en' ? 'en' : 'zh'; if (D && $app) render(); }
/** 測試用：tests/psrp_shots.py 用它取出圖卡內容 */
export const _test = () => ({ S, D, t, unitByKey, buildInviteFlex, buildProgressFlex });

export async function start(opts) {
  OPT = opts || {}; DEMO = !!OPT.demo; LIFF_ID = OPT.liffId || ''; GAS_URL = OPT.gasUrl || '';
  lang = OPT.lang === 'en' ? 'en' : 'zh';
  LIFF_READY = OPT.liffReady || Promise.resolve();
  PARAMS = new URLSearchParams(location.search);
  const host = document.createElement('div');
  host.id = 'psrp';
  OPT.mount.innerHTML = ''; OPT.mount.appendChild(host);
  ROOT = host.attachShadow({ mode: 'open' });
  ROOT.innerHTML = `<style>${CSS}</style><div id="pg">${loading()}</div><div id="sheet-root"></div><div id="toast" role="status" aria-live="polite"></div>`;
  $app = ROOT.getElementById('pg');
  bind();
  window.scrollTo(0, 0);
  await main();
}
