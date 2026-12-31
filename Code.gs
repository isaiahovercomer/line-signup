/**
 * LINE 介面活動登記建立平台 — Google Apps Script 後端
 * 貼到 Google 試算表的「擴充功能 → Apps Script」。更新程式後執行一次 setup() 補齊欄位，再部署新版本。
 */

const CONFIG = {
  CHANNEL_ID: '2012412693', // LINE Developers → 你的 LINE Login channel → Basic settings
  IMAGE_FOLDER: 'LINE 活動圖片', // 上傳的活動圖片會存在你雲端硬碟的這個資料夾
  LIFF_ID: '2012412693-a7phfbWa', // 提醒信裡的連結
  WEEKLY_SHEET: '1F2c5ZF4Rt8KFaoSy3ojxl9wHT7lD3Z9ttmPFMHWTs8Q', // 每週主日提醒預設的聚會安排試算表（平台上可以更換）
};

const SH = { ROSTER: '名單', EVENTS: '活動', LOG: '報名紀錄', PUBLISHERS: '發布者' };

const HEADERS = {
  '名單': ['姓名', '手機', 'LINE userId', 'LINE名稱'],
  '活動': ['活動代碼', '活動名稱', '日期時間', '地點', '說明', '圖片網址', '按鈕文字', '開放報名', '建立者', '建立時間', '人數上限', '截止時間', '開始時間', '結束時間', '問題', '色調', '提醒時段', '已發提醒', '已寄通知', '流程配搭'],
  '報名紀錄': ['時間', '活動代碼', '活動名稱', '姓名', 'LINE名稱', 'LINE userId', '回答', '回答資料'],
  '發布者': ['LINE userId', '名稱', '備註'],
};

// 「活動」工作表的欄位位置（從 0 開始）
const EV = { ID: 0, TITLE: 1, DATE: 2, PLACE: 3, DESC: 4, IMAGE: 5, BUTTON: 6, OPEN: 7, CREATOR: 8, CREATED: 9, CAP: 10, DEADLINE: 11, START: 12, END: 13, QUESTIONS: 14, THEME: 15, REMIND: 16, REMINDED: 17, NOTIFIED: 18, PLAN: 19 , CLAIM: 20 };
const MAX_QUESTIONS = 10;
const MAX_Q_TEXT = 80;
const MAX_Q_OPTION = 30;
const MAX_ANSWER = 100;

/** 建立工作表並補齊標題列；更新程式後再執行一次也安全（第一次會要求雲端硬碟權限，用來存上傳的圖片） */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(HEADERS).forEach(name => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const h = HEADERS[name];
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  ss.getSheetByName(SH.ROSTER).getRange('B:B').setNumberFormat('@');   // 手機保留開頭的 0
  ['C:C', 'L:L', 'M:M', 'N:N'].forEach(c => ss.getSheetByName(SH.EVENTS).getRange(c).setNumberFormat('@')); // 時間存成文字
  imageFolder();
  ensureReminderTrigger();
  weeklySheet(); ensureWeeklyTrigger();
  PSRP.setup(); // 訓練人數回報用的工作表
}

function doGet() {
  return json({ ok: true, msg: '活動登記系統運作中' });
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (req.action === 'event') {
      const ev = getEvent(req.eventId);
      out = { ok: true, event: ev ? withStats(ev) : null };
    } else {
      // 有平台自己的通行證就用通行證（60 天有效），否則向 LINE 驗證 ID token
      const user = req.session && req.action !== 'session' ? userFromSession(req.session) : verifyIdToken(req.idToken);
      const admin = () => requirePublisher(user);              // 只有「發布者」工作表裡的管理員
      const own = () => requireOwner(user, req.eventId);       // 活動建立者或管理員
      switch (req.action) {
        case 'register':     out = register(user, req.eventId, req.answers, req.qids); break;
        case 'bind':         out = bind(user, req.eventId, req.name, req.phone, req.answers, req.qids); break;
        case 'cancel':       out = cancel(user, req.eventId); break;
        case 'updateAnswers': out = updateAnswers(user, req.eventId, req.answers, req.qids); break;
        case 'myData':       out = { ok: true, ...myData(user) }; break;
        case 'deleteMyData': out = { ok: true, ...deleteMyData(user) }; break;
        case 'session':      out = { ok: true, ...createSession(user) }; break;
        case 'logout':       deleteSession(req.session); out = { ok: true }; break;
        case 'me':           out = { ok: true, userId: user.userId, displayName: user.displayName, isAdmin: isPublisher(user.userId) }; break;
        case 'uploadImage':  out = { ok: true, url: uploadImage(user, req.data, req.mime) }; break;
        case 'createEvent':  out = { ok: true, event: createEvent(user, req.event || {}) }; break;
        case 'listEvents':   out = { ok: true, events: listEvents(user), templates: listTemplates(user), notifyEmail: getNotifyEmail(user) }; break;
        case 'setNotifyEmail': out = { ok: true, notifyEmail: setNotifyEmail(user, req.email) }; break;
        case 'markReminded': own(); out = { ok: true, event: markReminded(req.eventId, req.offsets) }; break;
        case 'deleteTemplate': out = { ok: true, templates: deleteTemplate(user, req.title) }; break;
        case 'updateEvent':  own(); out = { ok: true, event: updateEvent(req.eventId, req.event || {}) }; break;
        case 'roll':         out = { ok: true, ...rollView(req.eventId) }; break; // 轉傳時附上目前接龍名單（要登入 LINE，內容和群組裡的接龍卡相同）
        case 'eventDetail':  own(); out = { ok: true, ...eventDetail(req.eventId) }; break;
        case 'setOpen':      own(); out = { ok: true, event: setOpen(req.eventId, !!req.open) }; break;
        case 'deleteEvent':  own(); out = { ok: true, removed: deleteEvent(req.eventId) }; break;
        case 'deleteEvents': out = { ok: true, ...deleteEvents(user, req.eventIds) }; break;
        case 'plan':         out = { ok: true, ...planView(user, req.eventId) }; break;
        case 'claimRole':    out = { ok: true, ...claimRole(user, req.eventId, req.roleId, req.name) }; break;
        case 'weeklyList':    out = { ok: true, list: weeklyList(user) }; break;
        case 'weeklyInspect': out = { ok: true, ...weeklyInspect(req.sheetUrl) }; break;
        case 'weeklySave':    out = { ok: true, list: weeklySave(user, req) }; break;
        case 'weeklyRemove':  out = { ok: true, list: weeklyRemove(user, req.id) }; break;
        case 'weeklyDigest':  { const w = findWeekly(req.id); requireWeeklyOwner(user, w); out = { ok: true, ...weeklyDigest(w) }; break; }
        case 'weeklySent':    out = { ok: true, list: weeklyMarkSent(user, req.id) }; break;
        case 'weeklySlot':    out = { ok: true, ...weeklySlot(user, req.wid, req.gid, req.md, req.row) }; break;
        case 'weeklyClaim':   out = { ok: true, ...weeklyClaim(user, req.wid, req.gid, req.md, req.row, req.slot, req.name) }; break;
        case 'listMembers':  admin(); out = { ok: true, members: listMembers() }; break;
        case 'addMember':    admin(); out = { ok: true, members: addMember(req.name, req.phone) }; break;
        case 'unbindMember': admin(); out = { ok: true, members: unbindMember(req.row, req.name) }; break;
        case 'removeMember': admin(); out = { ok: true, members: removeMember(req.row, req.name) }; break;
        case 'psrp':         out = { ok: true, ...PSRP.handle(user, req, isPublisher(user.userId)) }; break; // 訓練人數回報（psrp.js），用 req.op 再分派
        default: throw new Error('未知的動作');
      }
    }
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return json(out);
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- 平台通行證：登入一次，60 天內不用再登入 ----------
   通行證存在隱藏的「登入」工作表，只有試算表擁有者看得到。 */
const SESSION_SHEET = '登入';
const SESSION_DAYS = 60;

function sessionSheet() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SESSION_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SESSION_SHEET);
    sh.appendRow(['通行證', 'LINE userId', 'LINE名稱', '到期', '建立']);
    sh.setFrozenRows(1);
    sh.hideSheet();
  }
  return sh;
}

function createSession(user) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const now = new Date(), exp = new Date(now.getTime() + SESSION_DAYS * 864e5);
  withLock(() => {
    const sh = sessionSheet();
    const data = sh.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) if (data[i][3] instanceof Date && data[i][3] < now) sh.deleteRow(i + 1); // 順手清掉過期的
    sh.appendRow([token, user.userId, safeSheetText(user.displayName), exp, now]);
  });
  return { token, expires: exp.getTime() };
}

function userFromSession(token) {
  const data = sessionSheet().getDataRange().getValues();
  const now = new Date();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === token && data[i][3] instanceof Date && data[i][3] > now) return { userId: String(data[i][1]), displayName: String(data[i][2]) };
  }
  throw new Error('SESSION_EXPIRED');
}

function deleteSession(token) {
  if (!token) return;
  withLock(() => {
    const sh = sessionSheet(), data = sh.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) if (data[i][0] === token) sh.deleteRow(i + 1);
  });
}

/** 向 LINE 驗證 ID token，防止有人偽造身分 */
function verifyIdToken(idToken) {
  if (!idToken) throw new Error('缺少登入資訊，請在 LINE 中重新開啟');
  const res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/verify', {
    method: 'post',
    payload: { id_token: idToken, client_id: CONFIG.CHANNEL_ID },
    muteHttpExceptions: true,
  });
  const d = JSON.parse(res.getContentText());
  if (res.getResponseCode() !== 200) {
    const m = d.error_description || '驗證失敗';
    throw new Error(/expired/i.test(m) ? 'TOKEN_EXPIRED' : 'LINE 身分驗證失敗：' + m);
  }
  return { userId: d.sub, displayName: d.name || '' };
}

/* ---------- 工具 ---------- */
function sheet(name) { return SpreadsheetApp.getActive().getSheetByName(name); }
function rows(name) { const v = sheet(name).getDataRange().getValues(); v.shift(); return v; }
function tz() { return Session.getScriptTimeZone(); }
function normPhone(v) { return String(v || '').replace(/\D/g, '').slice(-9); }
function isTrue(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function fmt(d, pattern) { return Utilities.formatDate(d, tz(), pattern || 'yyyy/MM/dd HH:mm'); }
function parseJson(s, fallback) { try { return JSON.parse(s); } catch (e) { return fallback; } }
function withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/** 時間統一存成「yyyy-MM-dd HH:mm」文字 */
function normTime(v) {
  if (v instanceof Date) return fmt(v, 'yyyy-MM-dd HH:mm');
  const s = String(v || '').trim().replace('T', ' ').slice(0, 16);
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? s : '';
}
function parseTime(s) { return s ? Utilities.parseDate(s, tz(), 'yyyy-MM-dd HH:mm') : null; }

/** 「11/20（五）09:00–12:00」；跨日時兩邊都寫日期 */
function dayLabel(d) { return fmt(d, 'M/d') + '（' + '一二三四五六日'.charAt(Number(fmt(d, 'u')) - 1) + '）'; }
function fmtRange(start, end) {
  const a = parseTime(start);
  if (!a) return '';
  let t = dayLabel(a) + ' ' + fmt(a, 'HH:mm');
  const b = parseTime(end);
  if (b) t += fmt(a, 'yyyyMMdd') === fmt(b, 'yyyyMMdd') ? '–' + fmt(b, 'HH:mm') : ' – ' + dayLabel(b) + ' ' + fmt(b, 'HH:mm');
  return t;
}

/** 問題存成 { q, options }；options 有值就是下拉選單。舊資料只有文字也能讀 */
/** 每一題有固定編號 id：回答綁在編號上，題目改字、刪除、調換順序都不會錯位。
    assign＝存檔時，沒有編號（或重複）的題目補一個新的；讀取時不補，免得每次讀到的編號都不同 */
const QID = /^[A-Za-z0-9_-]{1,24}$/;
const newQid = () => 'q' + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
function cleanQuestions(list, assign) {
  const seen = {};
  return (Array.isArray(list) ? list : []).map(x => {
    const q = String(typeof x === 'string' ? x : (x && x.q) || '').trim().slice(0, MAX_Q_TEXT);
    const options = [...new Set((x && Array.isArray(x.options) ? x.options : []).map(o => String(o || '').trim().slice(0, MAX_Q_OPTION)).filter(Boolean))].slice(0, 60);
    let id = x && QID.test(String(x.id || '')) ? String(x.id) : '';
    if (id && seen[id]) id = '';
    if (!id && assign) id = newQid();
    if (id) seen[id] = true;
    return id ? { id, q, options } : { q, options };
  }).filter(x => x.q).slice(0, MAX_QUESTIONS);
}

/** 圖卡色調代碼（顏色定義在網頁那邊）；沒填或不認得就用經典色 */
const THEMES = ['classic', 'feast', 'prayer', 'gospel', 'youth', 'kids', 'study', 'service'];
function cleanTheme(v) { v = String(v || '').trim(); return THEMES.includes(v) ? v : 'classic'; }

/** 提醒時段：活動開始前幾小時（7 天、24 小時、1 小時），存成「168,24,1」 */
const REMIND_HOURS = [168, 24, 1];
function cleanRemind(v) {
  const list = Array.isArray(v) ? v : String(v || '').split(',');
  return REMIND_HOURS.filter(h => list.map(Number).includes(h));
}

function rowToEvent(r) {
  return {
    id: String(r[EV.ID]), title: String(r[EV.TITLE]),
    date: r[EV.DATE] instanceof Date ? fmt(r[EV.DATE]) : String(r[EV.DATE] || ''),
    place: String(r[EV.PLACE] || ''), desc: String(r[EV.DESC] || ''), image: String(r[EV.IMAGE] || ''),
    button: String(r[EV.BUTTON] || '我要登記'), open: isTrue(r[EV.OPEN]),
    capacity: parseInt(r[EV.CAP], 10) || 0, deadline: normTime(r[EV.DEADLINE]),
    start: normTime(r[EV.START]), end: normTime(r[EV.END]),
    questions: cleanQuestions(parseJson(r[EV.QUESTIONS], [])),
    theme: cleanTheme(r[EV.THEME]),
    remind: cleanRemind(r[EV.REMIND]), reminded: cleanRemind(r[EV.REMINDED]),
    plan: cleanPlan(parseJson(r[EV.PLAN], null)),
    claimList: isTrue(r[EV.CLAIM]),
  };
}

/* ---------- 聚會流程與服事配搭（活動類型「聚會」才有；簡易登記活動是 null） ----------
   { signup: 是否同時開放登記, flow: [{ start, end, title, loc, person, subs: [{ text, person }] }],
     roles: [{ id, name, count, names: [], team, note, claim, children: [同樣格式] }] } */
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
/** 寫入試算表前避免公式注入：開頭是 = + - @ 的值前面加撇號 */
function safeSheetText(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
const hhmm = v => (/^\d{2}:\d{2}$/.test(String(v || '').trim()) ? String(v).trim() : '');
function cleanRole(r, depth) {
  r = r || {};
  return {
    id: clip(r.id, 24) || ('r' + Math.random().toString(36).slice(2, 9)),
    name: clip(r.name, 40),
    count: Math.max(0, Math.min(99, parseInt(r.count, 10) || 0)),
    names: (Array.isArray(r.names) ? r.names : []).map(n => clip(n, 20)).filter(Boolean).slice(0, 30),
    team: clip(r.team, 30), note: clip(r.note, 200), claim: !!r.claim,
    children: depth ? [] : (Array.isArray(r.children) ? r.children : []).slice(0, 20).map(c => cleanRole(c, 1)),
  };
}
function cleanPlan(p) {
  if (!p || typeof p !== 'object') return null;
  return {
    signup: !!p.signup,
    flow: (Array.isArray(p.flow) ? p.flow : []).slice(0, 40).map(f => ({
      start: hhmm(f && f.start), end: hhmm(f && f.end), title: clip(f && f.title, 60), loc: clip(f && f.loc, 30), person: clip(f && f.person, 80),
      subs: (Array.isArray(f && f.subs) ? f.subs : []).slice(0, 15).map(x => ({ text: clip(x && x.text, 60), person: clip(x && x.person, 80) })).filter(x => x.text || x.person),
    })),
    roles: (Array.isArray(p.roles) ? p.roles : []).slice(0, 60).map(r => cleanRole(r, 0)),
  };
}
const roleGap = r => r.team ? 0 : Math.max(0, (r.count || 0) - r.names.length);
function findRole(plan, id) {
  for (const r of plan.roles) { if (r.id === id) return r; for (const c of r.children) if (c.id === id) return c; }
  return null;
}
function rosterName(user) {
  const r = rows(SH.ROSTER).find(r => String(r[2]) === user.userId);
  return r ? String(r[0]) : '';
}
/** 成員打開「流程與配搭」頁：活動內容＋自己在名單上的姓名（用來標出「我的服事」） */
function planView(user, id) {
  const ev = getEvent(id);
  if (!ev) throw new Error('找不到這個活動，可能已經被刪除');
  return { event: withStats(ev), myName: rosterName(user) || user.displayName };
}
/** 認領缺額：只有建立者打開「開放認領」、而且還有缺額的項目可以認領 */
function claimRole(user, id, roleId, name) {
  return withLock(() => {
    const f = findEventRow(id);
    const ev = rowToEvent(f.row);
    if (!ev.plan) throw new Error('這個活動沒有服事配搭');
    const role = findRole(ev.plan, String(roleId || ''));
    if (!role) throw new Error('找不到這個服事項目，可能已被修改，請重新整理');
    if (!role.claim) throw new Error('這個項目沒有開放認領');
    name = clip(name, 20) || rosterName(user) || clip(user.displayName, 20);
    if (role.names.includes(name)) return { event: withStats(ev), myName: name, status: 'already' };
    if (!roleGap(role)) throw new Error('這個項目已經排滿了');
    role.names.push(name);
    sheet(SH.EVENTS).getRange(f.index, EV.PLAN + 1).setValue(JSON.stringify(ev.plan));
    return { event: withStats(getEvent(id)), myName: name, status: 'claimed' };
  });
}
function ensurePlanHeader() {
  const c = sheet(SH.EVENTS).getRange(1, EV.PLAN + 1);
  if (!c.getValue()) c.setValue('流程配搭').setFontWeight('bold');
}
function ensureClaimHeader() {
  const c = sheet(SH.EVENTS).getRange(1, EV.CLAIM + 1);
  if (!c.getValue()) c.setValue('認領表模式').setFontWeight('bold');
}

/** 活動狀態：open 報名中、full 額滿、ended 已過截止時間、closed 主辦人停止
    people＝總人數（登記的人＋同行人數），名額是跟總人數比 */
function stateOf(ev, people) {
  if (!ev.open) return 'closed';
  const dl = parseTime(ev.deadline);
  if (dl && new Date() > dl) return 'ended';
  if (ev.capacity && people >= ev.capacity) return 'full';
  return 'open';
}
/** 總人數＝登記的人＋同行人數（重複的名字只算一次） */
function peopleOf(ev, log) { const g = guestsOf(ev, log); return log.length + (g ? g.n : 0); }
/** 加上這筆（或改成這筆）回答後，會不會超過名額；超過就擋下並說明還剩幾位 */
function checkRoom(ev, before, after) {
  if (!ev.capacity) return;
  const was = peopleOf(ev, before), now = peopleOf(ev, after);
  if (now > ev.capacity && now > was) {
    const left = Math.max(0, ev.capacity - was), mine = now - was;
    throw new Error('名額只剩 ' + left + ' 位（含同行），這次登記共 ' + mine + ' 位。請減少同行人數，或聯絡主辦人。');
  }
}
/** 截止或停止登記後，不能再修改回答 */
const LOCKED = { ended: '登記已經截止，不能再修改回答。有需要請聯絡主辦人。', closed: '主辦人已停止登記，不能再修改回答。有需要請聯絡主辦人。' };

function logOf(eventId) { return rows(SH.LOG).filter(r => String(r[1]) === String(eventId)); }

function withStats(ev, log) {
  log = log || logOf(ev.id);
  const count = log.length;
  const g = guestsOf(ev, log);
  const out = Object.assign({}, ev, { count, guests: g ? g.n : null, guestDupes: g && g.dupes.length ? g.dupes : undefined, state: stateOf(ev, count + (g ? g.n : 0)) });
  if (ev.claimList) out.claims = claimLists(ev, log);
  return out;
}

/** 認領表模式：只回傳各題已填的文字（不含電話、LINE 名稱、userId）。
    時段題會在名字後附上該筆登記的「所屬小區」（若有），例如「簡晨光（新興）」。 */
function districtQuestionIndex(qs) {
  return (qs || []).findIndex(q => (q.options || []).length && /所屬?(小區|會所|大區)/.test(String((q && q.q) || '')));
}
function formatClaimName(text, district) {
  text = String(text || '').trim();
  district = String(district || '').trim();
  if (!text) return '';
  if (district && !/（[^）]+）\s*$|\([^)]+\)\s*$/.test(text)) text += '（' + district + '）';
  return text.slice(0, MAX_ANSWER + 20);
}
function claimLists(ev, log) {
  const qs = ev.questions || [];
  const di = districtQuestionIndex(qs);
  return qs.map((q, i) => log.map(r => {
    const ans = answersOf(r);
    const text = String(ans[i] || '').trim().slice(0, MAX_ANSWER);
    if (!text) return '';
    if ((q.options || []).length) return text; // 下拉題（所屬小區等）保持原值，前端不會當認領名單顯示
    const district = di >= 0 && di !== i ? String(ans[di] || '').trim().slice(0, 30) : '';
    return formatClaimName(text, district);
  }).filter(Boolean));
}

/* 「同行人數」「帶幾位家人」「兒童姓名」這類題目：換算成人數，加到總人數 */
const GUEST_RE = /同行|攜伴|攜眷|陪同|朋友|家人|眷屬|親友|配偶|兒童|小孩|孩子|子女|帶.{0,4}(人|誰|幾)|人數|幾位|幾人|邀約|邀請.{0,6}(人|誰|姓名|名字)|一[起同](參加|來|出席)/;
const NONE_RE = /^(無|沒有|没有|沒|不|否|免|0|-|—|－|x|n\/?a|none|no)$/i;
const ZH_NUM = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
// 「大人2」「小孩3歲」「3位」「兩人」這種是在講人數，不是名字
const COUNT_TOKEN_RE = /^(大人|成人|小孩|小朋友|兒童|孩子|幼兒|嬰兒|長輩|學生|青年|家人|朋友|共|合計|約)?\s*([0-9]+|[一二兩三四五六七八九十]+)\s*(位|個|人|名|口|歲)?$/;
// 「太太」「外傭1」這種稱呼不同家庭可能是不同人，不拿來比對重複
const GENERIC_RE = /^(我?的?)(太太|先生|老婆|老公|內人|外子|媽媽|爸爸|母親|父親|岳母|岳父|婆婆|公公|兒子|女兒|小孩|孩子|寶寶|朋友|同學|同事|外傭|外勞|看護|幫傭|阿姨|叔叔|伯伯|舅舅|弟弟|妹妹|哥哥|姊姊|姐姐|爺爺|奶奶|外公|外婆|阿公|阿嬤|家人|親戚)/;
function halfWidth(v) { return String(v || '').trim().replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)); }
/** 回答若是一串名字，回傳名字陣列；若是在講人數（「3」「大人2小孩1」），回傳 null */
function nameList(v) {
  v = halfWidth(v);
  if (!v || NONE_RE.test(v)) return [];
  const s = v.replace(/(^|[\s,，、;；])\d{1,3}\s*[.．、)）]\s*/g, '$1 '); // 去掉「2.」「3、」這種編號
  const seps = /[、,，\/;；\s]+/;
  let toks = s.split(seps).map(x => x.trim()).filter(Boolean);
  if (toks.length === 1 && /[和及與跟]/.test(toks[0]) && toks[0].length > 4) toks = toks[0].split(/[和及與跟]/).map(x => x.trim()).filter(Boolean); // 「王小明和李大華」
  if (!toks.length) return [];
  if (toks.some(x => COUNT_TOKEN_RE.test(x)) || /^\D*\d+\D*\d+/.test(toks.join('')) && toks.length === 1) return null;
  return toks.slice(0, 99);
}
/** 一個回答代表幾個人：「3」「大人2小孩1」「兩位」「王小明、李大華」「外傭1、外傭2」「無」 */
function countPeople(v) {
  const names = nameList(v);
  if (names) return names.length;
  v = halfWidth(v);
  const nums = v.match(/\d+/g);
  if (nums) return Math.min(/歲/.test(v) ? (v.match(/歲/g) || []).length : nums.reduce((s, n) => s + +n, 0), 99); // 「小孩3歲、5歲」算 2 人
  const zh = v.match(/^([一二兩三四五六七八九十])\s*(位|個|人|名)?/);
  return zh ? ZH_NUM[zh[1]] : 1;
}
/** 可以拿來比對重複的名字：去掉空白；稱呼、帶數字的（外傭1）不比對 */
function nameKey(n) {
  n = halfWidth(n).replace(/\s+/g, '');
  if (!n || /\d/.test(n) || GENERIC_RE.test(n)) return '';
  return n.toLowerCase();
}
/** 同一人：完全一樣，或冠夫姓（劉王郁涵＝王郁涵，至少 3 個字） */
function sameGuest(a, b) {
  if (a === b) return true;
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  return s.length >= 3 && l.length === s.length + 1 && l.slice(1) === s && /^[一-鿿]+$/.test(l);
}
/**
 * 所有「同行／家人／兒童／人數」題目加起來，跨登記者去掉重複的名字：
 * 同一個名字被兩家都寫到、或寫到的人自己也有登記，只算一次。
 * 回傳 { n, dupes:[重複不重算的名字] }；活動沒有這類題目回傳 null
 */
function guestInfo(questions, answersList, regNames) {
  const idx = (questions || []).map((q, i) => GUEST_RE.test(String((q && q.q) || q)) ? i : -1).filter(i => i >= 0);
  if (!idx.length) return null;
  const seen = (regNames || []).map(nameKey).filter(Boolean);
  const dupes = [];
  let n = 0;
  (answersList || []).forEach(ans => idx.forEach(i => {
    const v = (ans || [])[i];
    const names = nameList(v);
    if (!names) { n += countPeople(v); return; }
    names.forEach(name => {
      const k = nameKey(name);
      if (k && seen.some(x => sameGuest(x, k))) { if (dupes.indexOf(name) < 0) dupes.push(name); return; }
      if (k) seen.push(k);
      n++;
    });
  }));
  return { n, dupes };
}
function guestsFrom(questions, answersList, regNames) { const g = guestInfo(questions, answersList, regNames); return g ? g.n : null; }
function guestsOf(ev, log) { return guestInfo(ev.questions, log.map(answersOf), log.map(r => r[3])); }

function cleanEventInput(ev) {
  const title = String(ev.title || '').trim();
  if (!title) throw new Error('請填寫活動名稱');
  const start = normTime(ev.start);
  let end = normTime(ev.end);
  if (!start && end) throw new Error('有結束時間時，也要填開始時間');
  if (start && end && end <= start) throw new Error('結束時間要晚於開始時間');
  const questions = cleanQuestions(ev.questions, true);
  return {
    title, start, end,
    date: start ? fmtRange(start, end) : String(ev.date || '').trim(),
    place: String(ev.place || '').trim(),
    desc: String(ev.desc || '').trim(),
    image: /^https:\/\//.test(ev.image || '') ? String(ev.image).trim() : '',
    button: String(ev.button || '我要登記').trim().slice(0, 20) || '我要登記',
    capacity: Math.max(0, parseInt(ev.capacity, 10) || 0),
    deadline: normTime(ev.deadline),
    questions,
    theme: cleanTheme(ev.theme),
    remind: start ? cleanRemind(ev.remind) : [],
    plan: cleanPlan(ev.plan),
    claimList: !!ev.claimList,
  };
}

/* ---------- 發布者與權限 ---------- */
function isPublisher(uid) { return rows(SH.PUBLISHERS).some(r => String(r[0]).trim() === uid); }
function requirePublisher(user) { if (!isPublisher(user.userId)) throw new Error('只有管理員可以使用這個功能'); }

/** 「建立者」欄位存成「LINE名稱 (userId)」，從括號裡取出 userId */
function creatorOf(row) { const m = /\((U[0-9a-f]+)\)\s*$/.exec(String(row[EV.CREATOR] || '')); return m ? m[1] : ''; }
function requireOwner(user, eventId) {
  if (isPublisher(user.userId)) return;
  if (creatorOf(findEventRow(eventId).row) !== user.userId) throw new Error('只有活動建立者可以管理這個活動');
}

/* ---------- 圖片上傳 ---------- */
function imageFolder() {
  const it = DriveApp.getFoldersByName(CONFIG.IMAGE_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.IMAGE_FOLDER);
}

function uploadImage(user, data, mime) {
  mime = /^image\/(jpeg|png)$/.test(mime) ? mime : 'image/jpeg';
  const b64 = String(data || '').replace(/^data:[^,]+,/, '');
  if (!b64) throw new Error('沒有收到圖片');
  if (b64.length > 7000000) throw new Error('圖片太大，請換一張小一點的');
  const name = 'event-' + fmt(new Date(), 'yyyyMMdd-HHmmss') + (mime === 'image/png' ? '.png' : '.jpg');
  const file = imageFolder().createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, name));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); // LINE 圖卡要能公開讀取
  file.setDescription('上傳者：' + user.displayName);
  return 'https://lh3.googleusercontent.com/d/' + file.getId();
}

/* ---------- 活動 ---------- */
function getEvent(id) {
  const r = rows(SH.EVENTS).find(r => String(r[EV.ID]) === String(id));
  return r ? rowToEvent(r) : null;
}

function findEventRow(id) {
  const data = sheet(SH.EVENTS).getDataRange().getValues();
  for (let i = 1; i < data.length; i++) if (String(data[i][EV.ID]) === String(id)) return { index: i + 1, row: data[i] };
  throw new Error('找不到這個活動，可能已經被刪除');
}

function createEvent(user, input) {
  const ev = cleanEventInput(input);
  const id = 'E' + fmt(new Date(), 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
  const row = [id, safeSheetText(ev.title), safeSheetText(ev.date), safeSheetText(ev.place), safeSheetText(ev.desc), ev.image, safeSheetText(ev.button), true,
    safeSheetText(user.displayName + ' (' + user.userId + ')'), new Date(), ev.capacity || '', ev.deadline,
    ev.start, ev.end, JSON.stringify(ev.questions), ev.theme, ev.remind.join(','), '', '', ev.plan ? JSON.stringify(ev.plan) : '',
    ev.claimList ? true : ''];
  if (ev.plan) ensurePlanHeader();
  if (ev.claimList) ensureClaimHeader();
  sheet(SH.EVENTS).appendRow(row);
  // 從開展隊產生的認領表：已經在時段裡的隊員先列上去（每人一筆登記，本人之後打開可以再修改、加時段）
  const log = [];
  if (ev.claimList) preClaimRows(input.preClaims, ev.questions).forEach(p => {
    const { ans, readable } = cleanAnswers(ev, p.answers);
    log.push([new Date(), id, safeSheetText(ev.title), safeSheetText(p.name), '', p.uid, safeSheetText(readable), JSON.stringify(ans)]);
  });
  if (log.length) { const sh = sheet(SH.LOG); sh.getRange(sh.getLastRow() + 1, 1, log.length, log[0].length).setValues(log); }
  return withStats(rowToEvent(row), log);
}

/** 開展隊帶進來的「已在時段裡的隊員」：[{ n: 名字, u: LINE userId, q: [題目 id...] }] → 每人一份回答（名字填在他所在的時段題） */
function preClaimRows(list, qs) {
  if (!Array.isArray(list)) return [];
  const seen = {}, out = [];
  list.slice(0, 80).forEach(x => {
    const name = String((x && x.n) || '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 40);
    if (!name) return;
    const uid = /^U[0-9a-f]{32}$/.test(String(x.u || '')) ? String(x.u) : '';
    const key = uid || 'n:' + name;
    if (seen[key]) return; seen[key] = true;
    const ids = (Array.isArray(x.q) ? x.q : []).map(String);
    const answers = qs.map(q => !(q.options || []).length && ids.indexOf(String(q.id)) >= 0 ? name : '');
    if (answers.some(Boolean)) out.push({ name, uid, answers });
  });
  return out;
}

function updateEvent(id, input) {
  const ev = cleanEventInput(input);
  return withLock(() => {
    const f = findEventRow(id);
    const sh = sheet(SH.EVENTS);
    // 問題被刪除、新增或調換順序時，已登記的回答要跟著「題目」走，不能照位置對（否則刪掉一題，後面全部錯位）
    const oldQs = parseJson(f.row[EV.QUESTIONS], []) || [];
    const sig = qs => JSON.stringify(qs.map(q => [q.id || '', qKey(q)]));
    if (sig(oldQs) !== sig(ev.questions)) remapAnswers(id, oldQs, ev.questions);
    sh.getRange(f.index, EV.TITLE + 1, 1, 6).setValues([[ev.title, ev.date, ev.place, ev.desc, ev.image, ev.button].map(safeSheetText)]);
    sh.getRange(f.index, EV.CAP + 1, 1, 6).setValues([[ev.capacity || '', ev.deadline, ev.start, ev.end, JSON.stringify(ev.questions), ev.theme]]);
    sh.getRange(f.index, EV.REMIND + 1).setValue(ev.remind.join(','));
    if (ev.plan) ensurePlanHeader();
    sh.getRange(f.index, EV.PLAN + 1).setValue(ev.plan ? JSON.stringify(ev.plan) : '');
    ensureClaimHeader();
    sh.getRange(f.index, EV.CLAIM + 1).setValue(ev.claimList ? true : '');
    // 開始時間改了，提醒重新算
    if (normTime(f.row[EV.START]) !== ev.start) sh.getRange(f.index, EV.REMINDED + 1, 1, 2).setValues([['', '']]);
    return withStats(getEvent(id));
  });
}

/* ---------- 範本：活動刪除後仍保留內容（不含任何登記者資料），可一鍵套用 ----------
   存在隱藏的「範本」工作表，同一個建立者、同一個活動名稱只留最新一筆。 */
const TEMPLATE_SHEET = '範本';

function templateSheet() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(TEMPLATE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(TEMPLATE_SHEET);
    sh.appendRow(['建立者 userId', '活動名稱', '內容', '更新時間']);
    sh.setFrozenRows(1);
    sh.hideSheet();
  }
  return sh;
}

function saveTemplates(eventRows) {
  if (!eventRows.length) return;
  const sh = templateSheet();
  const data = sh.getDataRange().getValues();
  eventRows.forEach(r => {
    const uid = creatorOf(r), ev = rowToEvent(r);
    if (!uid || !ev.title) return;
    const body = JSON.stringify({ title: ev.title, place: ev.place, desc: ev.desc, image: ev.image, button: ev.button,
      capacity: ev.capacity, questions: ev.questions, theme: ev.theme, plan: ev.plan, claimList: ev.claimList });
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][0]) === uid && String(data[i][1]) === ev.title) { sh.deleteRow(i + 1); data.splice(i, 1); }
    }
    sh.appendRow([uid, safeSheetText(ev.title), body, new Date()]);
    data.push([uid, ev.title, body, new Date()]);
  });
}

function listTemplates(user) {
  templateSheet();
  return rows(TEMPLATE_SHEET)
    .filter(r => String(r[0]) === user.userId)
    .sort((a, b) => (b[3] instanceof Date ? b[3] : 0) - (a[3] instanceof Date ? a[3] : 0))
    .slice(0, 20)
    .map(r => Object.assign(parseJson(r[2], {}) || {}, { saved: true, title: String(r[1]) }));
}

function deleteTemplate(user, title) {
  withLock(() => {
    const sh = templateSheet(), data = sh.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) if (String(data[i][0]) === user.userId && String(data[i][1]) === String(title)) sh.deleteRow(i + 1);
  });
  return listTemplates(user);
}

/** 管理員看到全部活動，其他人只看到自己建立的 */
function listEvents(user) {
  const log = rows(SH.LOG);
  const byEvent = {};
  log.forEach(r => { (byEvent[r[1]] = byEvent[r[1]] || []).push(r); });
  const all = isPublisher(user.userId);
  return rows(SH.EVENTS).filter(r => all || creatorOf(r) === user.userId).reverse().slice(0, 50).map(r => {
    const ev = rowToEvent(r);
    ev.creator = String(r[EV.CREATOR] || '').replace(/\s*\(U[0-9a-f]+\)\s*$/, '');
    ev.mine = creatorOf(r) === user.userId; // 套用舊活動時只列自己建立的
    const mine = byEvent[ev.id] || [];
    const g = guestsOf(ev, mine);
    return Object.assign(ev, { count: mine.length, guests: g ? g.n : null, state: stateOf(ev, peopleOf(ev, mine)) });
  });
}

function answersOf(r) { return parseJson(r[7], []) || []; }

/** 接龍卡用：每人一列 [姓名, 回答1, 回答2…]（空的回答也保留位置，網頁才能標出是哪一題） */
function rollView(id) {
  const ev = getEvent(id);
  if (!ev) throw new Error('找不到這個活動，可能已經被刪除');
  const log = logOf(id);
  return { event: withStats(ev, log), rows: rollRows(log) };
}
function rollRows(log) { return log.map(r => [String(r[3])].concat(answersOf(r))); }

/** 接龍上的一行：「簡晨光，三杯雞」 */
function rollLine(r) { return [String(r[3])].concat(answersOf(r).filter(Boolean)).join('，'); }

function eventDetail(id) {
  const ev = getEvent(id);
  if (!ev) throw new Error('找不到這個活動，可能已經被刪除');
  const log = logOf(id);
  return {
    event: withStats(ev, log),
    attendees: log.map(r => ({
      time: r[0] instanceof Date ? fmt(r[0], 'M/d HH:mm') : String(r[0]),
      name: String(r[3]), lineName: String(r[4] || ''), answers: answersOf(r),
      uid: String(r[5] || ''), // 匯入開展隊時，讓認領的人用同一個 LINE 帳號自動加入開展時段（只有發布者看得到）
    })),
  };
}

/** 一次刪除多個活動與它們的登記紀錄（無法復原）。先逐一確認權限，全部通過才刪 */
function deleteEvents(user, ids) {
  ids = [...new Set((Array.isArray(ids) ? ids : []).map(String))].slice(0, 200);
  if (!ids.length) throw new Error('沒有選取活動');
  ids.forEach(id => requireOwner(user, id));
  const want = new Set(ids);
  return withLock(() => {
    const delRows = (name, col) => {
      const sh = sheet(name), data = sh.getDataRange().getValues();
      let n = 0;
      for (let i = data.length - 1; i >= 1; i--) if (want.has(String(data[i][col]))) { sh.deleteRow(i + 1); n++; }
      return n;
    };
    saveTemplates(rows(SH.EVENTS).filter(r => want.has(String(r[EV.ID])))); // 先存成範本，之後還能一鍵套用
    const logs = delRows(SH.LOG, 1);
    const events = delRows(SH.EVENTS, EV.ID);
    return { events, logs };
  });
}

/** 刪除活動與它的報名紀錄（無法復原）；回傳刪掉幾筆報名 */
function deleteEvent(id) {
  return withLock(() => {
    const f = findEventRow(id);
    saveTemplates([f.row]); // 先存成範本，之後還能一鍵套用
    const log = sheet(SH.LOG);
    const data = log.getDataRange().getValues();
    let removed = 0;
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][1]) === String(id)) { log.deleteRow(i + 1); removed++; }
    }
    sheet(SH.EVENTS).deleteRow(f.index);
    return removed;
  });
}

function setOpen(id, open) {
  return withLock(() => {
    const f = findEventRow(id);
    sheet(SH.EVENTS).getRange(f.index, EV.OPEN + 1).setValue(open);
    return withStats(getEvent(id));
  });
}

/* ---------- 成員名單 ---------- */
function listMembers() {
  return rows(SH.ROSTER).map((r, i) => ({
    row: i + 2, name: String(r[0] || ''), phone: String(r[1] || ''),
    bound: !!String(r[2] || '').trim(), lineName: String(r[3] || ''),
  })).filter(m => m.name);
}

function addMember(name, phone) {
  name = String(name || '').trim();
  const digits = String(phone || '').replace(/\D/g, '');
  if (!name) throw new Error('請填寫姓名');
  if (digits.length < 9) throw new Error('請填寫完整手機號碼');
  return withLock(() => {
    const dup = rows(SH.ROSTER).some(r => String(r[0]).trim() === name && normPhone(r[1]) === normPhone(digits));
    if (dup) throw new Error('名單裡已經有這個人');
    const sh = sheet(SH.ROSTER);
    const at = sh.getLastRow() + 1;
    sh.getRange(at, 2).setNumberFormat('@');
    sh.getRange(at, 1, 1, 4).setValues([[safeSheetText(name), digits, '', '']]);
    return listMembers();
  });
}

/** row 與 name 必須同時符合，避免名單被別人改動時改錯人 */
function memberAt(row, name) {
  const sh = sheet(SH.ROSTER);
  row = parseInt(row, 10);
  if (!row || row < 2 || row > sh.getLastRow() || String(sh.getRange(row, 1).getValue()).trim() !== String(name).trim()) {
    throw new Error('名單已經變動，請重新整理後再試');
  }
  return { sh, row };
}

function unbindMember(row, name) {
  return withLock(() => {
    const m = memberAt(row, name);
    m.sh.getRange(m.row, 3, 1, 2).clearContent();
    return listMembers();
  });
}

function removeMember(row, name) {
  return withLock(() => {
    const m = memberAt(row, name);
    m.sh.deleteRow(m.row);
    return listMembers();
  });
}

/* ---------- 報名 ---------- */
/** answers 是依照活動問題順序的回答陣列；活動有問題但還沒收到回答時，回傳 need_answers 請前端顯示問題 */
function register(user, eventId, answers, qids) {
  return withLock(() => {
    const ev = getEvent(eventId);
    if (!ev) throw new Error('找不到這個活動，可能已經被刪除');
    const log = logOf(ev.id);
    const lines = () => log.map(rollLine);
    const state = stateOf(ev, peopleOf(ev, log));

    const rs = sheet(SH.ROSTER);
    const data = rs.getDataRange().getValues();
    let idx = -1;
    for (let i = 1; i < data.length; i++) if (String(data[i][2]).trim() === user.userId) { idx = i; break; }
    if (idx < 0) {
      if (state !== 'open') return { ok: true, status: state, event: withStats(ev, log) };
      return { ok: true, status: 'need_bind', event: withStats(ev, log) };
    }

    const name = String(data[idx][0]);
    if (user.displayName && data[idx][3] !== user.displayName) rs.getRange(idx + 1, 4).setValue(safeSheetText(user.displayName));

    const mine = log.find(r => String(r[5]) === user.userId);
    if (mine) return { ok: true, status: 'already', name, event: withStats(ev, log), names: lines(), rows: rollRows(log), answers: answersOf(mine) };
    if (state !== 'open') return { ok: true, status: state, name, event: withStats(ev, log) };
    if (ev.questions.length && !Array.isArray(answers)) return { ok: true, status: 'need_answers', name, event: withStats(ev, log) };

    const { ans, readable } = cleanAnswers(ev, answers, qids);
    const entry = [new Date(), ev.id, safeSheetText(ev.title), safeSheetText(name), safeSheetText(user.displayName), user.userId, safeSheetText(readable), JSON.stringify(ans)];
    checkRoom(ev, log, log.concat([entry])); // 名額含同行：這個人連同行人數放不下就擋下
    sheet(SH.LOG).appendRow(entry);
    log.push(entry);
    return { ok: true, status: 'registered', name, event: withStats(ev, log), names: lines(), rows: rollRows(log) };
  });
}

/* ---------- 當事人查看與刪除自己的資料（個資法） ---------- */
function myData(user) {
  const r = rows(SH.ROSTER).find(r => String(r[2]).trim() === user.userId);
  const events = {};
  rows(SH.EVENTS).forEach(e => { events[String(e[EV.ID])] = String(e[EV.TITLE]); });
  const regs = rows(SH.LOG).filter(l => String(l[5]) === user.userId).map(l => ({
    title: events[String(l[1])] || String(l[2]),
    time: l[0] instanceof Date ? fmt(l[0], 'yyyy/M/d HH:mm') : String(l[0]),
  }));
  return {
    found: !!r || regs.length > 0,
    name: r ? String(r[0]) : '', phone: r ? String(r[1]) : '', lineName: r ? String(r[3] || '') : user.displayName,
    registrations: regs,
  };
}

/** 刪除名單資料與所有登記紀錄；回傳刪了幾筆 */
function deleteMyData(user) {
  return withLock(() => {
    let roster = 0, logs = 0;
    const del = (name, test) => {
      const sh = sheet(name), data = sh.getDataRange().getValues();
      let n = 0;
      for (let i = data.length - 1; i >= 1; i--) if (test(data[i])) { sh.deleteRow(i + 1); n++; }
      return n;
    };
    roster = del(SH.ROSTER, r => String(r[2]).trim() === user.userId);
    logs = del(SH.LOG, r => String(r[5]) === user.userId);
    sessionSheet(); del(SESSION_SHEET, r => String(r[1]) === user.userId); // 通行證也一併刪除
    templateSheet(); del(TEMPLATE_SHEET, r => String(r[0]) === user.userId); // 自己建立的範本也一併刪除
    notifySheet(); del(NOTIFY_SHEET, r => String(r[0]) === user.userId);      // 提醒通知信箱也一併刪除
    weeklySheet(); del(WEEKLY_SHEET, r => String(r[1]) === user.userId);      // 每週聚會提醒設定也一併刪除
    PSRP.forget(user);                                                         // 訓練人數回報：把名字從回報紀錄拿掉（人數保留）
    return { roster, logs };
  });
}

/** 依活動問題整理回答：下拉選單只收選項裡的答案；readable 是給試算表看的「我可以預備：三杯雞｜所屬大區：10大區」 */
function cleanAnswers(ev, answers, qids) {
  // 網頁送來每個回答對應的題目編號時，照編號對（成員頁面開著時建立者改了題目順序，也不會對錯題）
  const byId = {};
  if (Array.isArray(qids) && Array.isArray(answers)) qids.forEach((id, k) => { if (id) byId[String(id)] = answers[k]; });
  const useId = Object.keys(byId).length > 0 && qids.every(Boolean) && ev.questions.every(q => q.id); // 舊活動題目沒有編號時，照順序對
  const ans = ev.questions.map((q, i) => {
    const raw = useId ? (q.id && byId[q.id] !== undefined ? byId[q.id] : '') : (answers || [])[i];
    const a = String(raw || '').trim().slice(0, MAX_ANSWER);
    return q.options.length && !q.options.includes(a) ? '' : a;
  });
  const readable = ev.questions.map((q, i) => ans[i] ? q.q.replace(/[？?]\s*$/, '') + '：' + ans[i] : '').filter(Boolean).join('｜');
  return { ans, readable };
}

/* ---------- 回答跟著題目走 ---------- */
const qKey = q => String((q && q.q) || q || '').replace(/[？?]\s*$/, '').trim();
/** 從試算表的可讀回答「題目：答案｜題目：答案」還原成 題目→答案 */
function readableMap(text) {
  const m = {};
  String(text || '').split('｜').forEach(part => { const k = part.indexOf('：'); if (k > 0) m[part.slice(0, k).trim()] = part.slice(k + 1).trim(); });
  return m;
}
/** 題目改了：把每一筆登記的回答，依題目文字搬到新的位置；被刪掉的題目，回答就不再顯示（可讀欄保留原文當紀錄） */
function remapAnswers(eventId, oldQs, newQs) {
  const sh = sheet(SH.LOG), data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][1]) !== String(eventId)) continue;
    const old = parseJson(data[i][7], []) || [];
    const byId = {}, byText = {};
    oldQs.forEach((q, k) => { if (!old[k]) return; if (q.id) byId[q.id] = old[k]; byText[qKey(q)] = old[k]; });
    // 先用題目編號對（改了字也找得到），舊資料沒有編號才用題目文字對；
    // 都對不到時，再看登記當時寫下的「題目：答案」——把刪掉的題目加回來（同樣文字），當初的回答也會回來
    const seen = readableMap(data[i][6]);
    const ans = newQs.map(q => (q.id && byId[q.id] !== undefined) ? byId[q.id] : (byText[qKey(q)] || seen[qKey(q)] || ''));
    if (JSON.stringify(ans) !== JSON.stringify(old)) sh.getRange(i + 1, 8).setValue(JSON.stringify(ans));
  }
}
/** 修復已經錯位的回答：依登記當時寫下的可讀回答（題目：答案），對回目前的題目。
    只改「可讀回答裏的題目都還能對應」或「對應後跟目前不同」的列；回傳修了幾筆。 */
function repairShiftedAnswers(eventId) {
  const evs = {}; rows(SH.EVENTS).forEach(r => { evs[String(r[EV.ID])] = (parseJson(r[EV.QUESTIONS], []) || []); });
  const sh = sheet(SH.LOG), data = sh.getDataRange().getValues();
  let fixed = 0;
  for (let i = 1; i < data.length; i++) {
    const id = String(data[i][1]);
    if (eventId && id !== String(eventId)) continue;
    const qs = evs[id]; if (!qs || !qs.length) continue;
    const m = readableMap(data[i][6]); if (!Object.keys(m).length) continue;
    const old = parseJson(data[i][7], []) || [];
    // 只修「確定錯位」的列：某一題現在存的答案，跟登記時寫下的「這一題的答案」不同（題目改名的列不動）
    const shifted = qs.some((q, k) => { const v = m[qKey(q)]; return v !== undefined ? v !== (old[k] || '') : false; });
    if (!shifted) continue;
    const ans = qs.map(q => m[qKey(q)] || '');
    sh.getRange(i + 1, 8).setValue(JSON.stringify(ans)); fixed++;
  }
  return fixed;
}
/** 對照檢查（在編輯器手動執行）：逐筆比對「登記時寫下的題目：答案」和系統現在存的位置，
    把不一致的列在執行記錄；repair=true 時順便修正。回傳不一致的筆數 */
function auditAnswers(repair) {
  const evs = {}; rows(SH.EVENTS).forEach(r => { evs[String(r[EV.ID])] = { title: String(r[EV.TITLE]), qs: parseJson(r[EV.QUESTIONS], []) || [] }; });
  const sh = sheet(SH.LOG), data = sh.getDataRange().getValues();
  let bad = 0;
  for (let i = 1; i < data.length; i++) {
    const ev = evs[String(data[i][1])]; if (!ev || !ev.qs.length) continue;
    const m = readableMap(data[i][6]); if (!Object.keys(m).length) continue;
    const old = parseJson(data[i][7], []) || [];
    const want = ev.qs.map(q => m[qKey(q)] || '');
    const diff = ev.qs.map((q, k) => (want[k] || '') !== (old[k] || '') ? qKey(q) + '：現在「' + (old[k] || '') + '」→ 應為「' + (want[k] || '') + '」' : '').filter(Boolean);
    if (!diff.length) continue;
    bad++;
    console.log('第 ' + (i + 1) + ' 列｜' + ev.title + '｜' + data[i][3] + '｜' + diff.join('；'));
    if (repair) sh.getRange(i + 1, 8).setValue(JSON.stringify(want));
  }
  console.log('不一致：' + bad + ' 筆' + (repair ? '（已修正）' : '（未修改；執行 auditAndRepairAnswers 可修正）'));
  return bad;
}
function auditAndRepairAnswers() { return withLock(() => auditAnswers(true)); }

/** 部署後自動修一次（由 remindTick 呼叫，只跑一次） */
function repairShiftedAnswersOnce() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('ANSWERS_REPAIRED_V1')) return;
  const n = withLock(() => repairShiftedAnswers());
  props.setProperty('ANSWERS_REPAIRED_V1', fmt(new Date(), 'yyyy-MM-dd HH:mm') + ' fixed ' + n);
  console.log('修復錯位回答：' + n + ' 筆');
}

/** 修改自己的回答：報名順序與時間不變 */
function updateAnswers(user, eventId, answers, qids) {
  return withLock(() => {
    const ev = getEvent(eventId);
    if (!ev) throw new Error('找不到這個活動，可能已經被刪除');
    const sh = sheet(SH.LOG);
    const data = sh.getDataRange().getValues();
    const before = logOf(ev.id);
    const st = stateOf(ev, peopleOf(ev, before));
    if (LOCKED[st]) throw new Error(LOCKED[st]);
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1]) === ev.id && String(data[i][5]) === user.userId) {
        const { ans, readable } = cleanAnswers(ev, answers, qids);
        checkRoom(ev, before, before.map(r => String(r[5]) === user.userId ? r.slice(0, 7).concat([JSON.stringify(ans)]) : r));
        sh.getRange(i + 1, 7, 1, 2).setValues([[safeSheetText(readable), JSON.stringify(ans)]]);
        const log = logOf(ev.id);
        return { ok: true, status: 'updated', name: String(data[i][3]), event: withStats(ev, log), names: log.map(rollLine), rows: rollRows(log) };
      }
    }
    return { ok: true, status: 'not_registered', event: withStats(ev) };
  });
}

/** 取消自己的報名：刪掉報名紀錄，名額釋出 */
function cancel(user, eventId) {
  return withLock(() => {
    const ev = getEvent(eventId);
    if (!ev) throw new Error('找不到這個活動，可能已經被刪除');
    const sh = sheet(SH.LOG);
    const data = sh.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][1]) === ev.id && String(data[i][5]) === user.userId) {
        sh.deleteRow(i + 1);
        const log = logOf(ev.id);
        return { ok: true, status: 'cancelled', name: String(data[i][3]), event: withStats(ev, log), names: log.map(rollLine), rows: rollRows(log) };
      }
    }
    return { ok: true, status: 'not_registered', event: withStats(ev) };
  });
}

/** 第一次報名：用姓名＋手機比對名單並綁定 LINE；名單上沒有就自動加入 */
function bind(user, eventId, name, phone, answers, qids) {
  name = String(name || '').trim();
  const p = normPhone(phone);
  if (!name || p.length < 9) throw new Error('請填寫姓名和完整手機號碼');

  const result = withLock(() => {
    const rs = sheet(SH.ROSTER);
    const data = rs.getDataRange().getValues();
    if (data.some((r, i) => i > 0 && String(r[2]).trim() === user.userId)) return null;
    let idx = -1;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === name && normPhone(data[i][1]) === p) { idx = i; break; }
    }
    if (idx < 0) {
      // 第一次報名、名單上還沒有這個人：自動加入名單並綁定
      const at = rs.getLastRow() + 1;
      rs.getRange(at, 2).setNumberFormat('@');
      rs.getRange(at, 1, 1, 4).setValues([[safeSheetText(name), String(phone).replace(/\D/g, ''), user.userId, safeSheetText(user.displayName)]]);
      return null;
    }
    const bound = String(data[idx][2]).trim();
    if (bound && bound !== user.userId) return { ok: true, status: 'bound_other', event: getEvent(eventId) };
    rs.getRange(idx + 1, 3, 1, 2).setValues([[user.userId, safeSheetText(user.displayName)]]);
    return null;
  });
  return result || register(user, eventId, answers, qids);
}

/* ---------- 活動提醒 ----------
   個人 LINE 帳號不能由程式自動發到群組，所以做法是：
   到了提醒時間 → 寄 Email 通知建立者（有留信箱的話），平台上也會標示「該發提醒了」
   → 建立者按一下「發提醒到群組」，用自己的帳號把提醒卡發出去。
   remindTick 由時間觸發器每 15 分鐘執行一次（setup() 會自動建立）。 */
const NOTIFY_SHEET = '通知信箱';

function notifySheet() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(NOTIFY_SHEET);
  if (!sh) {
    sh = ss.insertSheet(NOTIFY_SHEET);
    sh.appendRow(['LINE userId', 'Email', '更新時間']);
    sh.setFrozenRows(1);
    sh.hideSheet();
  }
  return sh;
}

function getNotifyEmail(user) {
  notifySheet();
  const r = rows(NOTIFY_SHEET).find(r => String(r[0]) === user.userId);
  return r ? String(r[1]) : '';
}

function setNotifyEmail(user, email) {
  email = String(email || '').trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email 格式不對，請再檢查一次');
  return withLock(() => {
    const sh = notifySheet(), data = sh.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) if (String(data[i][0]) === user.userId) sh.deleteRow(i + 1);
    if (email) sh.appendRow([user.userId, email, new Date()]);
    return email;
  });
}

/** 建立者按了「發提醒到群組」：記下已經發過的時段 */
function markReminded(id, offsets) {
  return withLock(() => {
    const f = findEventRow(id);
    const done = cleanRemind(f.row[EV.REMINDED]).concat(cleanRemind(offsets));
    sheet(SH.EVENTS).getRange(f.index, EV.REMINDED + 1).setValue(cleanRemind(done).join(','));
    return withStats(getEvent(id));
  });
}

/** 「還有 7 天」「明天 18:00 開始」「45 分鐘後開始」 */
function untilText(start) {
  const ms = start - new Date();
  if (ms < 90 * 60000) return Math.max(1, Math.round(ms / 60000)) + ' 分鐘後開始';
  const day = d => fmt(d, 'yyyyMMdd');
  const tomorrow = new Date(Date.now() + 86400000);
  if (day(start) === day(new Date())) return '今天 ' + fmt(start, 'HH:mm') + ' 開始';
  if (day(start) === day(tomorrow)) return '明天 ' + fmt(start, 'HH:mm') + ' 開始';
  if (ms < 48 * 3600000) return Math.round(ms / 3600000) + ' 小時後開始';
  return '還有 ' + Math.round(ms / 86400000) + ' 天';
}

/** 提醒寄送失敗時記在隱藏的「提醒錯誤」工作表，方便管理員查原因（不影響其他提醒） */
function reminderError(kind, id, message) {
  try {
    const ss = SpreadsheetApp.getActive();
    let sh = ss.getSheetByName('提醒錯誤');
    if (!sh) { sh = ss.insertSheet('提醒錯誤'); sh.appendRow(['時間', '類型', '代碼', '錯誤']); sh.hideSheet(); }
    sh.appendRow([new Date(), kind, safeSheetText(String(id)), safeSheetText(String(message || '').slice(0, 500))]);
  } catch (e) { console.warn('記錄提醒錯誤失敗：' + e.message); }
}

function remindTick() {
  try { repairShiftedAnswersOnce(); } catch (e) { console.warn('修復回答失敗：' + e.message); }
  if (weeklyRows().length) ensureWeeklyTrigger(); // 每週二的觸發器不存在就補建（只會建一次）
  const sh = sheet(SH.EVENTS), data = sh.getDataRange().getValues();
  const now = new Date();
  for (let i = 1; i < data.length; i++) {
    const r = data[i], ev = rowToEvent(r);
    const start = parseTime(ev.start);
    if (!start || start <= now || !ev.remind.length) continue;
    const due = ev.remind.filter(h => now >= new Date(start.getTime() - h * 3600000));
    const notified = cleanRemind(r[EV.NOTIFIED]);
    if (!due.some(h => !notified.includes(h) && !ev.reminded.includes(h))) continue;
    const markNotified = () => sh.getRange(i + 1, EV.NOTIFIED + 1).setValue(cleanRemind(notified.concat(due)).join(','));
    const to = getNotifyEmail({ userId: creatorOf(r) });
    if (!to) { markNotified(); continue; } // 沒設定 Email：不用寄，直接標記
    const when = untilText(start);
    const link = 'https://liff.line.me/' + CONFIG.LIFF_ID + '?remind=' + encodeURIComponent(ev.id);
    const count = logOf(ev.id).length;
    try {
      MailApp.sendEmail({
        to, name: 'LINE簡易活動登記',
        subject: '⏰ 該發提醒了：' + ev.title + '（' + when + '）',
        htmlBody: '<p>「<b>' + ev.title + '</b>」' + when + '。</p>'
          + '<p>時間：' + (ev.date || '') + (ev.place ? '<br>地點：' + ev.place : '') + '<br>目前登記：' + count + ' 人' + (ev.capacity ? '／名額 ' + ev.capacity : '') + '</p>'
          + '<p><a href="' + link + '" style="display:inline-block;background:#3A6848;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">打開平台，發提醒到群組</a></p>'
          + '<p style="color:#888;font-size:12px">在手機上點按鈕會開啟 LINE，選群組就能送出提醒卡。不想再收到這類信，可在平台「新活動 → 提醒」清空 Email。</p>',
      });
      markNotified(); // 寄成功才標記；寄失敗下次（15 分鐘後）再試，直到活動開始
    } catch (e) { reminderError('活動', ev.id, e.message); }
  }
}

function ensureReminderTrigger() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'remindTick')) return;
  ScriptApp.newTrigger('remindTick').timeBased().everyMinutes(15).create();
}

/* ---------- 每週聚會提醒（每個人都能用） ----------
   每個人貼上自己的「聚會安排」Google 試算表：每個分頁一種聚會，第一欄時間、第二欄項目、上方一列是日期（例如 11/29）。
   每個分頁可以選要提醒接下來幾週（0＝不提醒）。每週二早上 8 點寄信給設定的人，點信裡的按鈕就能一次發到群組。
   設定存在隱藏的「每週提醒」工作表，一人可以設定多份試算表。 */
const WEEKLY_HOUR = 8;
const DATE_CELL = /^\d{1,2}\/\d{1,2}$/;
const WEEKLY_SHEET = '每週提醒';
const WK = { ID: 0, OWNER: 1, NAME: 2, SHEET: 3, TITLE: 4, WEEKS: 5, SENT: 6, CREATED: 7, DAY: 8, HOUR: 9, NOTIFIED: 10 };
const WK_HEAD = ['代碼', '設定者 userId', '設定者名稱', '試算表 ID', '試算表名稱', '各分頁週數', '上次發送', '建立時間', '提醒星期(1=一…7=日)', '提醒時間(點)', '上次寄信'];

function weeklySheet() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(WEEKLY_SHEET);
  if (!sh) {
    sh = ss.insertSheet(WEEKLY_SHEET);
    sh.appendRow(WK_HEAD);
    sh.setFrozenRows(1);
    sh.hideSheet();
    migrateWeekly(sh);
  } else if (sh.getLastColumn() < WK_HEAD.length) sh.getRange(1, 1, 1, WK_HEAD.length).setValues([WK_HEAD]); // 補上新欄位
  return sh;
}

/** 舊版（只有管理員一份）的設定，搬到新表，歸給第一位管理員；事奉交通預設一週，其他兩週 */
function migrateWeekly(sh) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('WEEKLY_SHEET') || (props.getProperty('WEEKLY_SHEET') === null ? CONFIG.WEEKLY_SHEET : '');
  const owner = rows(SH.PUBLISHERS).map(r => String(r[0]).trim()).find(Boolean);
  if (!id || !owner) return;
  try {
    const ss = SpreadsheetApp.openById(id), weeks = {};
    weeklyTabs(ss).forEach(t => { weeks[t.gid] = /事奉/.test(t.name) ? 1 : 2; });
    sh.appendRow([Utilities.getUuid().slice(0, 8), owner, '管理員', id, ss.getName(), JSON.stringify(weeks), props.getProperty('WEEKLY_SENT') || '', new Date()]);
  } catch (e) { console.warn('搬移每週提醒設定失敗：' + e.message); }
}

function weeklyRows() {
  const sh = weeklySheet(), v = sh.getDataRange().getValues();
  return v.slice(1).map((r, i) => ({ index: i + 2, id: String(r[WK.ID]), owner: String(r[WK.OWNER]), ownerName: String(r[WK.NAME]), sheetId: String(r[WK.SHEET]), sheetName: String(r[WK.TITLE]),
    weeks: (() => { try { return JSON.parse(r[WK.WEEKS] || '{}'); } catch (e) { return {}; } })(), lastSent: r[WK.SENT] instanceof Date ? fmt(r[WK.SENT], 'yyyy-MM-dd HH:mm') : String(r[WK.SENT] || ''),
    created: r[WK.CREATED] instanceof Date ? r[WK.CREATED] : null, day: wkNum(r[WK.DAY], 2, 1, 7), hour: wkNum(r[WK.HOUR], WEEKLY_HOUR, 0, 23), notified: String(r[WK.NOTIFIED] || '') })).filter(x => x.id);
}
function wkNum(v, def, lo, hi) { const n = Number(v); return v === '' || v == null || isNaN(n) ? def : Math.max(lo, Math.min(hi, Math.round(n))); }
function findWeekly(id) { const w = weeklyRows().find(x => x.id === String(id)); if (!w) throw new Error('找不到這個每週提醒，可能已經刪除'); return w; }
function requireWeeklyOwner(user, w) { if (w.owner !== user.userId && !isPublisher(user.userId)) throw new Error('只有設定的人可以管理這個每週提醒'); }

const sheetIdOf = url => { const m = String(url || '').match(/\/d\/([\w-]{20,})/) || String(url || '').match(/^([\w-]{20,})$/); return m ? m[1] : ''; };
function openSchedule(id) {
  try { return SpreadsheetApp.openById(id); }
  catch (e) { throw new Error('打不開這份試算表。請到試算表右上角「共用」→ 一般存取權改成「知道連結的任何人」（要讓大家點紅字填名字，請選「編輯者」）'); }
}

/** 找出有日期列的分頁 */
function weeklyTabs(ss) {
  return ss.getSheets().filter(sh => !sh.isSheetHidden()).map(sh => {
    const v = sh.getDataRange().getDisplayValues().map(r => r.map(c => String(c).trim()));
    const h = v.findIndex(r => r.some(c => DATE_CELL.test(c)));
    return h < 0 ? null : { gid: sh.getSheetId(), name: sh.getName(), title: tabTitle(v, h, sh.getName()), sh, v, h };
  }).filter(Boolean);
}
function tabTitle(v, h, fallback) {
  const head = v.slice(0, h).map(r => r.filter(Boolean).join(' ')).filter(Boolean).join(' ');
  return { name: (head.split(/負擔[：:]/)[0].replace(/人位安排|安排/g, '').trim()) || fallback, burden: (head.split(/負擔[：:]/)[1] || '').trim(), head };
}

/** 日期欄（只寫月/日）換成真正的日期：從標題的「2026年」或今年起算，月份變小就跨到下一年 */
function headerDates(hdr, first, head) {
  const now = new Date(), y0m = String(head || '').match(/(20\d\d)\s*年/);
  const m0 = Number((hdr[first] || '').split('/')[0]);
  let year = y0m ? Number(y0m[1]) : (m0 <= Number(fmt(now, 'M')) ? Number(fmt(now, 'yyyy')) : Number(fmt(now, 'yyyy')) - 1);
  let prev = 0;
  return hdr.map((c, i) => {
    if (i < first || !DATE_CELL.test(c)) return null;
    const [m, d] = c.split('/').map(Number);
    if (prev && m < prev) year++;
    prev = m;
    return { col: i, md: c, date: new Date(year, m - 1, d) };
  });
}

/* 新增／更新／刪除自己的每週提醒 */
function weeklyList(user) {
  return weeklyRows().filter(w => w.owner === user.userId).map(w => ({ id: w.id, sheetId: w.sheetId, sheetName: w.sheetName, weeks: w.weeks, lastSent: w.lastSent, day: w.day, hour: w.hour }));
}
function weeklyInspect(url) {
  const id = sheetIdOf(url);
  if (!id) throw new Error('請貼上 Google 試算表的網址');
  const ss = openSchedule(id), tabs = weeklyTabs(ss);
  if (!tabs.length) throw new Error('這份試算表裡找不到日期列。每個分頁上方要有一列日期，例如 11/29、12/6');
  return { sheetId: id, sheetName: ss.getName(), tabs: tabs.map(t => ({ gid: t.gid, name: t.name, title: t.title.name })) };
}
function weeklySave(user, req) {
  return withLock(() => {
    const sh = weeklySheet();
    const weeks = {};
    Object.keys(req.weeks || {}).forEach(k => { weeks[k] = Math.max(0, Math.min(4, Number(req.weeks[k]) || 0)); });
    const day = wkNum(req.day, 2, 1, 7), hour = wkNum(req.hour, WEEKLY_HOUR, 0, 23);
    if (req.id) {
      const w = findWeekly(req.id); requireWeeklyOwner(user, w);
      sh.getRange(w.index, WK.WEEKS + 1).setValue(JSON.stringify(weeks));
      sh.getRange(w.index, WK.DAY + 1, 1, 2).setValues([[day, hour]]);
    } else {
      const info = weeklyInspect(req.sheetUrl);
      if (weeklyRows().some(w => w.owner === user.userId && w.sheetId === info.sheetId)) throw new Error('你已經設定過這份試算表了');
      info.tabs.forEach(t => { if (weeks[t.gid] === undefined) weeks[t.gid] = 2; });
      sh.appendRow([Utilities.getUuid().slice(0, 8), user.userId, safeSheetText(rosterName(user) || user.displayName), info.sheetId, safeSheetText(info.sheetName), JSON.stringify(weeks), '', new Date(), day, hour, '']);
    }
    ensureWeeklyTrigger();
    return weeklyList(user);
  });
}
function weeklyRemove(user, id) {
  return withLock(() => { const w = findWeekly(id); requireWeeklyOwner(user, w); weeklySheet().deleteRow(w.index); return weeklyList(user); });
}
function weeklyMarkSent(user, id) {
  const w = findWeekly(id); requireWeeklyOwner(user, w);
  weeklySheet().getRange(w.index, WK.SENT + 1).setValue(fmt(new Date(), 'yyyy-MM-dd HH:mm'));
  return weeklyList(user);
}

/** 整理一份試算表接下來要提醒的內容：依日期分組，每個分頁只取自己設定的週數 */
function weeklyDigest(w) {
  const ss = openSchedule(w.sheetId);
  const today = new Date(fmt(new Date(), "yyyy-MM-dd'T'00:00:00"));
  const byDate = {};
  weeklyTabs(ss).forEach(t => {
    const n = w.weeks[t.gid] === undefined ? 2 : Number(w.weeks[t.gid]);
    if (!n) return;
    const { v, h } = t, hdr = v[h], first = hdr.findIndex(c => DATE_CELL.test(c));
    const dates = headerDates(hdr, first, t.title.head + ' ' + w.sheetName).filter(d => d && d.date >= today).slice(0, n);
    dates.forEach(dd => {
      const meeting = weeklyMeeting(t, v, h, first, dd.col);
      if (!meeting) return;
      const key = fmt(dd.date, 'yyyy-MM-dd');
      (byDate[key] = byDate[key] || { date: key, md: dd.md, label: dayLabel(dd.date), meetings: [] }).meetings.push(meeting);
    });
  });
  const days = Object.keys(byDate).sort().map(k => {
    const diff = Math.round((new Date(k + 'T00:00:00') - today) / 86400000);
    const left = 7 - Number(fmt(today, 'u')); // 到這週日還有幾天（週一～週日算一週）
    return { ...byDate[k], which: diff <= left ? '本週' : diff <= left + 7 ? '下週' : '' };
  });
  return { config: { id: w.id, sheetId: w.sheetId, sheetName: w.sheetName, weeks: w.weeks, lastSent: w.lastSent }, sundays: days };
}

function weeklyMeeting(t, v, h, first, col) {
  const items = [];
  for (let r = h + 1; r < v.length; r++) {
    const row = v[r], time = row[0] || '', content = first > 1 ? row[1] : '', label = first > 2 ? row.slice(2, first).filter(Boolean).join(' ') : '';
    const value = row[col] || '';
    const usual = row.slice(first).some(Boolean); // 這一列在其他日期有排人，空著就算「待安排」
    if (content) items.push({ row: r, time, content, parts: [] });
    else if (!items.length || (!label && !value && !usual)) continue;
    const it = items[items.length - 1];
    if (time && !it.time) it.time = time;
    if (label || value || usual) it.parts.push({ r, label, value, gap: !value && usual });
  }
  if (!items.length) return null;
  const times = items.map(x => x.time).filter(Boolean);
  const span = times.length ? [times[0].split(/[~～－-]/)[0], times[times.length - 1].split(/[~～－-]/).pop()].join('–') : '';
  return { sheet: t.name, gid: t.gid, name: t.title.name, burden: t.title.burden, span, items: items.map(x => ({
    row: x.row, time: x.time, content: x.content, open: x.parts.filter(p => p.gap).length,
    slots: x.parts.filter(p => p.gap).map(p => ({ r: p.r, label: p.label })), // 每一個空格：圖卡上各自一個「點我填名字」
    people: x.parts.filter(p => !p.label && p.value).map(p => p.value),
    labeled: x.parts.filter(p => p.label).map(p => ({ label: p.label, value: p.value, gap: p.gap })),
    gap: x.parts.some(p => p.gap) && !x.parts.some(p => !p.label && p.value),
  })) };
}

/** 每小時跑一次：寄給「設定的星期和時間」到了的人（同一次排定時間只寄一次）。
 *  寄成功才標記；觸發器漏跑或寄失敗時，排定時間後 WEEKLY_RETRY_HOURS 小時內每小時補寄 */
const WEEKLY_RETRY_HOURS = 6;
function weeklyTick() {
  const link = id => 'https://liff.line.me/' + CONFIG.LIFF_ID + '?weekly=' + encodeURIComponent(id);
  const now = new Date(), day = Number(fmt(now, 'u')), hour = Number(fmt(now, 'H'));
  weeklyRows().forEach(w => {
    const elapsed = (((day - w.day) * 24 + hour - w.hour) % 168 + 168) % 168; // 距離最近一次排定時間幾小時
    if (elapsed >= WEEKLY_RETRY_HOURS) return;
    const scheduled = new Date(now.getTime() - elapsed * 3600000), stamp = fmt(scheduled, 'yyyy-MM-dd HH');
    if (w.notified === stamp) return;
    if (w.created && w.created.getTime() > scheduled.getTime() + 3600000) return; // 排定時間之後才建立的，不補寄
    const mark = () => weeklySheet().getRange(w.index, WK.NOTIFIED + 1).setValue(stamp);
    const to = getNotifyEmail({ userId: w.owner });
    if (!to) { mark(); return; }
    let d;
    try { d = weeklyDigest(w); } catch (e) { reminderError('每週', w.id, e.message); return; }
    if (!d.sundays.length) { mark(); return; }
    const body = d.sundays.map(s => '<h3 style="margin:16px 0 4px">' + s.label + '</h3>' + s.meetings.map(m =>
      '<p style="margin:4px 0"><b>' + m.name + '</b>' + (m.span ? '（' + m.span + '）' : '') + '<br>' + m.items.map(i =>
        (i.time ? i.time + ' ' : '') + i.content + '：' + (i.people.join('、') || i.labeled.filter(l => l.value || l.gap).map(l => l.label + ' ' + (l.value || '待安排')).join('；') || (i.gap ? '<span style="color:#B03A2E">待安排</span>' : '—'))).join('<br>') + '</p>').join('')).join('');
    try {
      MailApp.sendEmail({
        to, name: 'LINE簡易活動登記',
        subject: '⏰ 聚會提醒已備好：' + d.sundays.map(s => s.md).join('、') + '（' + w.sheetName + '）',
        htmlBody: '<p>接下來的聚會內容和人位整理好了，按下面的按鈕、選群組就能發出。</p>'
          + '<p><a href="' + link(w.id) + '" style="display:inline-block;background:#2F3343;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">打開平台，發到群組</a></p>' + body
          + '<p style="color:#888;font-size:12px">內容直接取自試算表「' + w.sheetName + '」；要修改請改試算表，再按一次按鈕就是最新的。</p>',
      });
      mark();
    } catch (e) { reminderError('每週', w.id, e.message); }
  });
}

function ensureWeeklyTrigger() {
  const props = PropertiesService.getScriptProperties();
  const mine = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'weeklyTick');
  if (mine.length && props.getProperty('WEEKLY_TRIGGER') === 'hourly') return;
  mine.forEach(t => ScriptApp.deleteTrigger(t)); // 舊版是固定週二 8 點，改成每小時檢查各人設定的時間
  ScriptApp.newTrigger('weeklyTick').timeBased().everyHours(1).create();
  props.setProperty('WEEKLY_TRIGGER', 'hourly');
}

/* 群組裡的人點圖卡上紅字「待安排」→ 填上名字，直接寫回那份試算表的空格 */
function weeklyForSlot(wid) {
  if (wid) return findWeekly(wid);
  // 舊圖卡（沒有帶提醒代碼）：用最早設定的那一份
  const w = weeklyRows()[0]; if (!w) throw new Error('找不到這份聚會安排'); return w;
}
function weeklySlotCells(wid, gid, md, row) {
  const w = weeklyForSlot(wid);
  const sh = openSchedule(w.sheetId).getSheets().find(x => String(x.getSheetId()) === String(gid));
  if (!sh) throw new Error('找不到這個聚會的分頁，可能已經改名或刪除');
  const v = sh.getDataRange().getDisplayValues().map(r => r.map(c => String(c).trim()));
  const h = v.findIndex(r => r.some(c => DATE_CELL.test(c)));
  const hdr = v[h], first = hdr.findIndex(c => DATE_CELL.test(c));
  const col = hdr.findIndex((c, i) => i >= first && c === md);
  row = Number(row);
  if (col < 0 || !(row > h) || !v[row] || !v[row][1]) throw new Error('試算表的格式改了，請請負責人重新發一次提醒');
  const slots = [];
  for (let r = row; r < v.length && (r === row || !v[r][1]); r++) {
    const usual = v[r].slice(first).some(Boolean);
    if (r === row || usual) slots.push({ r, label: first > 2 ? v[r].slice(2, first).filter(Boolean).join(' ') : '', value: v[r][col], usual });
  }
  return { sh, col, slots, info: { meeting: tabTitle(v, h, sh.getName()).name, md, time: v[row][0], content: v[row][1] } };
}

function weeklySlot(user, wid, gid, md, row) {
  const { slots, info } = weeklySlotCells(wid, gid, md, row);
  return { ...info, slots: slots.filter(x => x.usual || x.value).map(x => ({ r: x.r, label: x.label, value: x.value })), myName: rosterName(user) || user.displayName };
}

/** 填一個空格；這格剛好被別人填了，就回報給使用者，不覆蓋 */
function weeklyClaim(user, wid, gid, md, row, slot, name) {
  name = clip(String(name || '').trim(), 20);
  if (!name) throw new Error('請填寫名字');
  return withLock(() => {
    const { sh, col, slots } = weeklySlotCells(wid, gid, md, row);
    const target = slots.find(x => x.r === Number(slot) && x.usual);
    if (!target) throw new Error('找不到這一格，請重新整理');
    if (target.value) throw new Error('這一格剛剛已經有人填了：' + target.value);
    try { sh.getRange(target.r + 1, col + 1).setValue(safeSheetText(name)); }
    catch (e) { throw new Error('這份試算表沒有開放編輯，請聯絡負責人'); }
    SpreadsheetApp.flush();
    let digest = null; // 填完後的最新圖卡內容，讓填的人直接貼回群組
    try { digest = weeklyDigest(weeklyForSlot(wid)); } catch (e) {}
    return { ...weeklySlot(user, wid, gid, md, row), saved: name, digest };
  });
}

/* ==========================================================================================
   訓練禱研背講人數回報（前端 psrp.js；action: 'psrp'，再用 req.op 分派）

   各場地在 LINE 裡回報這一班的人數 → 同一個照顧區的各場地自動加總 → 寫進統計試算表對應的格子。
   要填哪些格子，是讀統計表的標題列判斷的（「日期／聚集／照顧區」那三列），所以換新分頁、欄位不同也能用。
   資料存在平台試算表的四個工作表：訓練回報、訓練異動、訓練場地、訓練設定（統計表是哪一份、寫入哪個分頁，都記在「訓練設定」）。
   登入、通行證、管理員（「發布者」工作表）都沿用平台的。
   ========================================================================================== */
const PSRP = (function () {
  const SH = { REPORTS: '訓練回報', LOG: '訓練異動', VENUES: '訓練場地', SETTINGS: '訓練設定' };
  const HEADERS = {
    '訓練回報': ['分頁', '班', '照顧區', '場地', '人數', '填報人', 'LINE userId', '更新時間'],
    '訓練異動': ['時間', '動作', '分頁', '班', '照顧區', '場地', '原本', '改成', '填報人', 'LINE userId'],
    '訓練場地': ['照顧區', '場地', '新增者', '新增時間', '來源'], // 來源：「回報」＝填報人回報時自動加的；「管理」＝管理員在管理頁加的
    '訓練設定': ['項目', '值'],
  };
  const SET = { STATS: '統計表', TAB: '目前分頁', NEW_VENUE: '允許自行新增場地', BASES: '基數', NO_CLASS: '未開班' };
  const MAX_BASE = 99999;
  const MAX_COUNT = 9999, MAX_VENUE = 20;

  /** 建立工作表並補齊標題列；由平台的 setup() 呼叫，重複執行也安全 */
  function setup() {
    const ss = SpreadsheetApp.getActive();
    Object.keys(HEADERS).forEach(name => {
      const sh = ss.getSheetByName(name) || ss.insertSheet(name);
      const h = HEADERS[name];
      sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
      sh.setFrozenRows(1);
    });
    // 班、區、場地一律存成文字，免得「1/3」被當成日期、「9」被當成數字
    ss.getSheetByName(SH.REPORTS).getRange('A:F').setNumberFormat('@');
    ss.getSheetByName(SH.LOG).getRange('B:I').setNumberFormat('@');
    ss.getSheetByName(SH.VENUES).getRange('A:C').setNumberFormat('@');
    ss.getSheetByName(SH.SETTINGS).getRange('A:B').setNumberFormat('@');
    const now = settings();
    if (now[SET.NEW_VENUE] === undefined || now[SET.NEW_VENUE] === '') setSetting(SET.NEW_VENUE, 'TRUE');
  }

  /* ---------- 工具 ---------- */
  let _stats = null;
  function sheet(name) {
    const sh = SpreadsheetApp.getActive().getSheetByName(name);
    if (!sh) throw new Error('後端還沒設定好：請在 Apps Script 執行一次 setup');
    return sh;
  }
  function rows(name) { const v = sheet(name).getDataRange().getValues(); v.shift(); return v; }
  function parseJson(s, fallback) { try { const v = JSON.parse(s); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function withLock(fn) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try { return fn(); } finally { lock.releaseLock(); }
  }
  function halfWidth(v) { return String(v == null ? '' : v).replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' '); }
  function clean(v) { return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  /** 場地名稱：去掉頭尾空白與會被試算表當成公式的開頭符號 */
  function cleanVenue(v) { return clean(halfWidth(v)).replace(/^[=+\-@']+/, '').trim().slice(0, MAX_VENUE); }
  /** 人數：非負整數；空白或亂填都當 0 */
  function cleanCount(v) {
    const n = parseInt(halfWidth(v).replace(/[^\d]/g, ''), 10);
    return isNaN(n) ? 0 : Math.min(MAX_COUNT, Math.max(0, n));
  }
  /** 寫進試算表的文字不能被當成公式 */
  function safeText(v) { const s = clean(v).slice(0, 60); return /^[=+\-@]/.test(s) ? "'" + s : s; }

  /* ---------- 設定 ---------- */
  function settings() { const o = {}; rows(SH.SETTINGS).forEach(r => { if (String(r[0])) o[String(r[0])] = String(r[1]); }); return o; }
  function setSetting(key, value) {
    const sh = sheet(SH.SETTINGS), d = sh.getDataRange().getValues();
    for (let i = 1; i < d.length; i++) if (String(d[i][0]) === key) { sh.getRange(i + 1, 2).setValue(String(value)); return; }
    sh.appendRow([key, String(value)]);
  }
  function allowNewVenue() { return String(settings()[SET.NEW_VENUE]).toUpperCase() !== 'FALSE'; }
  function statsId() { return clean(settings()[SET.STATS]); }
  function statsBook() {
    if (_stats) return _stats;
    const id = statsId();
    if (!id) throw new Error('還沒設定統計表，請管理員先到「管理」貼上統計表網址');
    try { _stats = SpreadsheetApp.openById(id); } catch (e) { throw new Error('打不開統計表：請確認平台擁有者的 Google 帳號可以編輯那份試算表'); }
    return _stats;
  }
  function statsSheet(tab) {
    const sh = statsBook().getSheetByName(tab);
    if (!sh) throw new Error('統計表裡找不到分頁「' + tab + '」，請管理員到管理頁重新選擇');
    return sh;
  }
  /** 目前寫入的分頁；沒設定時用統計表裡第一個讀得出欄位的分頁（照慣例最新的訓練排在最前面） */
  function currentTab() {
    const saved = settings()[SET.TAB];
    if (saved && statsBook().getSheetByName(saved)) return saved;
    const first = firstUsableTab();
    if (!first) throw new Error('統計表裡找不到要填的欄位（需要有「照顧區」那一列標題）');
    return first;
  }
  function firstUsableTab() {
    const shs = statsBook().getSheets();
    for (let i = 0; i < shs.length; i++) { try { parseLayout(shs[i]); return shs[i].getName(); } catch (e) { /* 這個分頁不是統計表的版面 */ } }
    return '';
  }

  /* ---------- 讀統計表的版面：有哪幾班、每班要填哪些欄位、各區在哪一列 ---------- */

  /**
   * V：每格顯示的文字；F：每格的公式（沒有公式是空字串）；merges：合併儲存格 [起始列, 起始欄, 列數, 欄數]（從 0 開始）。
   * 版面規則（照現有各分頁的排法）：
   *   「照顧區/基數/青職基數」那一列是欄位名稱（社區、青職、兒童家長…），上一列是班（夜間班（12/29）、實體…），再上一列是篇。
   *   欄位名稱列下面是各照顧區，直到「小計」。
   *   班是「佔基數比／總數」、篇是「…平均」、或格子裡是公式的欄，都不是給人填的。
   */
  function layoutFrom(V, F, merges, tab) {
    const R = V.length, C = R ? V[0].length : 0;
    const anchor = {};
    (merges || []).forEach(m => {
      for (let r = m[0]; r < m[0] + m[2]; r++) for (let c = m[1]; c < m[1] + m[3]; c++) anchor[r + ',' + c] = [m[0], m[1]];
    });
    const label = (r, c) => {
      if (r < 0) return '';
      const a = anchor[r + ',' + c];
      return clean(a ? V[a[0]][a[1]] : V[r][c]);
    };
    const units = [], byKey = {}, districts = [], seen = {};
    let title = '';
    for (let r = 0; r < Math.min(R, 3) && !title; r++) for (let c = 0; c < Math.min(C, 4) && !title; c++) title = clean(V[r][c]);

    for (let r = 0; r < R; r++) {
      let lc = -1;
      for (let c = 0; c < Math.min(C, 4); c++) if (/^照顧區/.test(clean(V[r][c]))) { lc = c; break; }
      if (lc < 0) continue;
      const drows = [];
      for (let rr = r + 1; rr < R; rr++) {
        const name = clean(V[rr][lc]);
        if (!name || /^(小計|合計|總計|統計|日期|聚集|照顧區)/.test(name)) break;
        drows.push({ name: name, row: rr });
      }
      if (!drows.length) continue;
      for (let c = lc + 1; c < C; c++) {
        const field = clean(V[r][c]);
        if (!field || /^(總數|合計|小計|佔)/.test(field)) continue;
        const cls = label(r - 1, c), lesson = label(r - 2, c);
        if (!cls && !lesson) continue;
        if (/佔|總數|平均|合計|小計/.test(cls) || /平均|合計|小計/.test(lesson)) continue;
        if (drows.some(d => F[d.row] && F[d.row][c])) continue; // 這一欄是公式
        const key = lesson + '｜' + cls;
        let u = byKey[key];
        if (!u) {
          u = byKey[key] = { key: key, lesson: lesson, cls: cls, fields: [], rows: {}, md: monthDay(cls) || monthDay(lesson) };
          drows.forEach(d => { u.rows[d.name] = d.row; });
          units.push(u);
        }
        if (u.fields.some(f => f.name === field)) continue; // 同一班裡同名的欄位只認第一個
        u.fields.push({ name: field, col: c });
      }
      drows.forEach(d => { if (!seen[d.name]) { seen[d.name] = true; districts.push(d.name); } });
    }
    // 補上年份：分頁名稱裡的年份是訓練那一年；十二月訓練跨到隔年一月
    const ym = /(20\d{2})/.exec(tab || '') || /(20\d{2})/.exec(title);
    const baseYear = ym ? Number(ym[1]) : new Date().getFullYear();
    const tabMonth = tabMonthOf(tab) || tabMonthOf(title) || (units.length && units[0].md ? units[0].md[0] : 0);
    units.forEach(u => {
      if (!u.md) { u.date = ''; return; }
      const y = tabMonth && u.md[0] < tabMonth - 6 ? baseYear + 1 : baseYear;
      u.date = y + '-' + ('0' + u.md[0]).slice(-2) + '-' + ('0' + u.md[1]).slice(-2);
    });
    return { tab: tab || '', title: title, units: units, districts: districts };
  }
  function monthDay(s) {
    const m = /(\d{1,2})\s*[\/／月]\s*(\d{1,2})/.exec(halfWidth(s));
    if (!m) return null;
    const mo = Number(m[1]), d = Number(m[2]);
    return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? [mo, d] : null;
  }
  function tabMonthOf(s) {
    s = halfWidth(s || '').replace(/^\s*20\d{2}\s*年?/, '');
    const zh = { '十二': 12, '十一': 11, '十': 10, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
    let m = /^(十二|十一|十|[一二三四五六七八九])月/.exec(s);
    if (m) return zh[m[1]];
    m = /^(\d{1,2})月/.exec(s);
    return m ? Number(m[1]) : 0;
  }
  function parseLayout(sh) {
    const rng = sh.getDataRange();
    const merges = rng.getMergedRanges().map(m => [m.getRow() - 1, m.getColumn() - 1, m.getNumRows(), m.getNumColumns()]);
    const L = layoutFrom(rng.getDisplayValues(), rng.getFormulas(), merges, sh.getName());
    if (!L.units.length) throw new Error('分頁「' + sh.getName() + '」裡找不到要填的欄位（需要有「照顧區」那一列標題）');
    return L;
  }
  function findUnit(L, key) {
    const u = L.units.filter(x => x.key === String(key))[0];
    if (!u) throw new Error('UNIT_GONE');
    return u;
  }

  /* ---------- 場地 ---------- */
  function venuesMap() {
    const o = {};
    rows(SH.VENUES).forEach(r => { const d = String(r[0]), v = String(r[1]); if (d && v) (o[d] = o[d] || []).push(v); });
    return o;
  }
  function venueExists(district, venue) { return (venuesMap()[district] || []).indexOf(venue) >= 0; }
  function addVenueRow(user, district, venue, now, source) { sheet(SH.VENUES).appendRow([district, venue, safeText(user.displayName), now || new Date(), source || '回報']); }
  /** 這個場地（不分班、不分分頁）還有幾筆回報 */
  function venueReportCount(district, venue) { return rows(SH.REPORTS).filter(r => String(r[2]) === district && String(r[3]) === venue).length; }
  /** 場地已經沒有任何回報時，把它從名單拿掉——只拿掉填報人回報時自動加的；管理員在管理頁加的名單會留著 */
  function dropAutoVenue(district, venue) {
    const sh = sheet(SH.VENUES), d = sh.getDataRange().getValues();
    let gone = false;
    for (let i = d.length - 1; i >= 1; i--) {
      if (String(d[i][0]) === district && String(d[i][1]) === venue && String(d[i][4] || '') !== '管理') { sh.deleteRow(i + 1); gone = true; }
    }
    return gone;
  }

  function venueAdd(user, district, venue) {
    return withLock(() => {
      district = clean(district); venue = cleanVenue(venue);
      if (!district || !venue) throw new Error('請填照顧區與場地名稱');
      if (venueExists(district, venue)) throw new Error('這個場地已經在名單上了');
      addVenueRow(user, district, venue, new Date(), '管理');
      return venuesMap();
    });
  }
  function venueRename(user, district, venue, to) {
    return withLock(() => {
      district = clean(district); venue = clean(venue); to = cleanVenue(to);
      if (!to) throw new Error('請填新的場地名稱');
      if (to === venue) return { venues: venuesMap(), reports: reportsOf(currentTab(), user) };
      if (venueExists(district, to)) throw new Error('已經有同名的場地；如果是重複回報，請刪掉其中一筆回報');
      const vs = sheet(SH.VENUES), vd = vs.getDataRange().getValues();
      for (let i = 1; i < vd.length; i++) if (String(vd[i][0]) === district && String(vd[i][1]) === venue) vs.getRange(i + 1, 2).setValue(to);
      const rs = sheet(SH.REPORTS), rd = rs.getDataRange().getValues();
      for (let i = 1; i < rd.length; i++) if (String(rd[i][2]) === district && String(rd[i][3]) === venue) rs.getRange(i + 1, 4).setValue(to);
      logChange(new Date(), '場地改名', '', '', district, venue, venue, to, user);
      return { venues: venuesMap(), reports: reportsOf(currentTab(), user) };
    });
  }
  function venueRemove(district, venue) {
    return withLock(() => {
      district = clean(district); venue = clean(venue);
      const n = venueReportCount(district, venue);
      if (n) throw new Error('VENUE_HAS_REPORTS:' + n); // 前端會問要不要連同回報一起刪
      const sh = sheet(SH.VENUES), d = sh.getDataRange().getValues();
      for (let i = d.length - 1; i >= 1; i--) if (String(d[i][0]) === district && String(d[i][1]) === venue) sh.deleteRow(i + 1);
      return venuesMap();
    });
  }

  /** 管理員：把一個場地連同它全部的回報一起刪掉（例如測試用的場地、打錯名字的場地），統計表上的數字跟著重算 */
  function venuePurge(user, district, venue) {
    return withLock(() => {
      district = clean(district); venue = clean(venue);
      const sh = sheet(SH.REPORTS), data = sh.getDataRange().getValues();
      const byTab = {};
      let n = 0;
      for (let i = data.length - 1; i >= 1; i--) {
        if (String(data[i][2]) !== district || String(data[i][3]) !== venue) continue;
        const tab = String(data[i][0]);
        (byTab[tab] = byTab[tab] || {})[String(data[i][1])] = true;
        sh.deleteRow(i + 1); n++;
      }
      // 重算受影響的格子；分頁或班已經不在統計表裡就略過
      Object.keys(byTab).forEach(tab => {
        const st = statsBook().getSheetByName(tab);
        if (!st) return;
        let L; try { L = parseLayout(st); } catch (e) { return; }
        Object.keys(byTab[tab]).forEach(key => {
          const u = L.units.filter(x => x.key === key)[0];
          if (u && district in u.rows) writeSums(st, u, district, tab);
        });
      });
      const vs = sheet(SH.VENUES), vd = vs.getDataRange().getValues();
      for (let i = vd.length - 1; i >= 1; i--) if (String(vd[i][0]) === district && String(vd[i][1]) === venue) vs.deleteRow(i + 1);
      logChange(new Date(), '清除場地', '', '', district, venue, n + ' 筆回報', '', user);
      return { venues: venuesMap(), reports: reportsOf(currentTab(), user), removed: n };
    });
  }

  /* ---------- 回報 ---------- */
  function reportsOf(tab, user) {
    return rows(SH.REPORTS).filter(r => String(r[0]) === tab).map(r => ({
      u: String(r[1]), d: String(r[2]), v: String(r[3]), x: parseJson(r[4], {}),
      by: String(r[5]), at: r[7] instanceof Date ? r[7].getTime() : 0, mine: !!user && String(r[6]) === user.userId,
    }));
  }
  function logChange(now, act, tab, unit, district, venue, before, after, user) {
    sheet(SH.LOG).appendRow([now, act, tab, unit, district, venue, before, after, safeText(user.displayName), user.userId]);
  }
  /** 把這一區這一班各場地的數字加總，寫進統計表；一筆回報都沒有時把格子清空 */
  function writeSums(st, unit, district, tab, nc) {
    const list = rows(SH.REPORTS).filter(r => String(r[0]) === tab && String(r[1]) === unit.key && String(r[2]) === district);
    const zero = !list.length && isNoClass(tab, unit, district, nc); // 未開班：沒有回報也寫 0
    const row = unit.rows[district] + 1;
    const sums = {};
    unit.fields.forEach(f => {
      let s = 0;
      list.forEach(r => { s += cleanCount(parseJson(r[4], {})[f.name]); });
      sums[f.name] = s;
      const cell = st.getRange(row, f.col + 1);
      if (list.length || zero) cell.setValue(s); else cell.clearContent();
    });
    return { sums: sums, venues: list.length };
  }
  function findReportRow(data, tab, unitKey, district, venue) {
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === tab && String(data[i][1]) === unitKey && String(data[i][2]) === district && String(data[i][3]) === venue) return i;
    }
    return -1;
  }
  /** 一個場地回報（或更新）某一班的人數 */
  function saveReport(user, req, isAdmin) {
    return withLock(() => {
      const tab = currentTab();
      const st = statsSheet(tab), L = parseLayout(st); // 每次寫入都重新讀版面，表格被插欄、插列也不會寫錯格
      const unit = findUnit(L, req.unit);
      const district = clean(req.district);
      if (!(district in unit.rows)) throw new Error('統計表裡找不到照顧區「' + district + '」');
      const venue = cleanVenue(req.venue);
      if (!venue) throw new Error('請填場地名稱');
      const values = {};
      unit.fields.forEach(f => { values[f.name] = cleanCount((req.values || {})[f.name]); });
      const text = JSON.stringify(values), now = new Date();
      const sh = sheet(SH.REPORTS), data = sh.getDataRange().getValues();
      const at = findReportRow(data, tab, unit.key, district, venue);
      const before = at > 0 ? String(data[at][4]) : '';
      if (at < 0) {
        if (!venueExists(district, venue)) {
          if (!allowNewVenue() && !isAdmin) throw new Error('這個場地不在名單上，請選名單裡的場地，或請管理員新增');
          addVenueRow(user, district, venue, now);
        }
        sh.appendRow([tab, unit.key, district, venue, text, safeText(user.displayName), user.userId, now]);
      } else {
        sh.getRange(at + 1, 5, 1, 4).setValues([[text, safeText(user.displayName), user.userId, now]]);
      }
      if (before !== text) logChange(now, at < 0 ? '新增' : '修改', tab, unit.key, district, venue, before, text, user);
      // 標成未開班的區報了人數：表示有開班了，自動改回（這一期其他同班別的 0 也清掉）
      const total = unit.fields.reduce((n, f) => n + values[f.name], 0);
      let nc = null;
      if (total > 0 && isNoClass(tab, unit, district)) nc = applyNoClass(user, tab, st, L, classKind(unit), district, false, '回報了人數');
      const w = writeSums(st, unit, district, tab);
      return { reports: reportsOf(tab, user), venues: venuesMap(), written: w.sums, venueCount: w.venues, noClass: nc || noClassOf(tab) };
    });
  }
  /** 刪掉一個場地在某一班的回報（例如重複回報）；統計表上的數字會跟著重算 */
  function removeReport(user, req) {
    return withLock(() => {
      const tab = currentTab();
      const st = statsSheet(tab), L = parseLayout(st);
      const unit = findUnit(L, req.unit);
      const district = clean(req.district), venue = clean(req.venue);
      if (!(district in unit.rows)) throw new Error('統計表裡找不到照顧區「' + district + '」');
      const sh = sheet(SH.REPORTS), data = sh.getDataRange().getValues();
      const at = findReportRow(data, tab, unit.key, district, venue);
      if (at > 0) {
        logChange(new Date(), '刪除', tab, unit.key, district, venue, String(data[at][4]), '', user);
        sh.deleteRow(at + 1);
      }
      const w = writeSums(st, unit, district, tab);
      // 這個場地在其他班還有回報就留著；一筆都沒有了，就把（回報時自動加的）場地名稱也從名單拿掉
      const left = venueReportCount(district, venue);
      const gone = !left && dropAutoVenue(district, venue);
      return { reports: reportsOf(tab, user), venues: venuesMap(), written: w.sums, venueCount: w.venues, venueLeft: left, venueGone: gone };
    });
  }
  /** 打開網頁時一次拿齊：我是誰、有哪幾班、各區、場地名單、目前的回報 */
  function boot(user, isAdmin) {
    const me = { displayName: user.displayName, isAdmin: !!isAdmin };
    if (!statsId()) return { needSetup: true, me: me };
    const tab = currentTab();
    const L = parseLayout(statsSheet(tab));
    return {
      me: me, tab: tab, title: L.title,
      units: L.units.map(u => ({ key: u.key, lesson: u.lesson, cls: u.cls, date: u.date, fields: u.fields.map(f => f.name) })),
      districts: L.districts,
      venues: venuesMap(),
      reports: reportsOf(tab, user),
      allowNewVenue: allowNewVenue(),
      bases: basesOf(tab),
      noClass: noClassOf(tab),
    };
  }

  /* ---------- 基數（算佔基數比） ----------
     存在「訓練設定」：「基數｜分頁名」是這一期的，「基數」是最近一次填的。新的一期還沒填時沿用最近一次。
     格式：{ 照顧區: { t: 基數, y: 青職基數 } } */
  function basesOf(tab) {
    const o = settings();
    return parseJson(o[SET.BASES + '｜' + tab] || o[SET.BASES] || '{}', {});
  }
  function setBases(user, input) {
    const tab = currentTab(), districts = parseLayout(statsSheet(tab)).districts, out = {};
    const n = v => { const x = Math.floor(Number(halfWidth(v))); return isFinite(x) && x > 0 ? Math.min(x, MAX_BASE) : 0; };
    districts.forEach(d => { const b = (input || {})[d] || {}; const v = { t: n(b.t), y: n(b.y) }; if (v.t || v.y) out[d] = v; });
    const json = JSON.stringify(out);
    withLock(() => { setSetting(SET.BASES + '｜' + tab, json); setSetting(SET.BASES, json); });
    return out;
  }

  /* ---------- 未開班 ----------
     某區某種班別（日間班／夜間班／週末班）沒有開班：這一期同班別的格子都自動寫 0，平台上算已回報。
     存在「訓練設定」的「未開班｜分頁名」，格式 { 班別: [照顧區…] }。之後那區同班別有人報了人數，就自動改回有開班。 */
  const classKind = u => String((u && (u.cls || u.lesson)) || '').replace(/[（(].*$/, '').trim();
  function noClassOf(tab) { return parseJson(settings()[SET.NO_CLASS + '｜' + tab] || '{}', {}); }
  function isNoClass(tab, unit, district, nc) { return ((nc || noClassOf(tab))[classKind(unit)] || []).indexOf(district) >= 0; }
  /** 把某區某班別的未開班標記打開或關掉，並重寫這一期同班別所有格子 */
  function applyNoClass(user, tab, st, L, kind, district, on, why) {
    const nc = noClassOf(tab), list = nc[kind] || [], had = list.indexOf(district) >= 0;
    if (on === had) return nc;
    nc[kind] = on ? list.concat([district]) : list.filter(d => d !== district);
    if (!nc[kind].length) delete nc[kind];
    setSetting(SET.NO_CLASS + '｜' + tab, JSON.stringify(nc));
    L.units.filter(u => classKind(u) === kind && district in u.rows).forEach(u => writeSums(st, u, district, tab, nc));
    logChange(new Date(), on ? '設定未開班' : '取消未開班', tab, kind, district, '', why || '', '', user);
    return nc;
  }
  function setNoClass(user, req) {
    return withLock(() => {
      const tab = currentTab(), st = statsSheet(tab), L = parseLayout(st);
      const kind = clean(req.kind), district = clean(req.district);
      if (!(L.districts.indexOf(district) >= 0)) throw new Error('統計表裡找不到照顧區「' + district + '」');
      if (!L.units.some(u => classKind(u) === kind)) throw new Error('這一期沒有「' + kind + '」');
      const nc = applyNoClass(user, tab, st, L, kind, district, !!req.on);
      return { noClass: nc, reports: reportsOf(tab, user) };
    });
  }

  /* ---------- 我的資料 ---------- */
  function myData(user) {
    return {
      displayName: user.displayName,
      reports: rows(SH.REPORTS).filter(r => String(r[6]) === user.userId).length,
      changes: rows(SH.LOG).filter(r => String(r[9]) === user.userId).length,
    };
  }
  /** 把這個人的名字和 LINE 代號從回報與異動紀錄拿掉（人數保留）。平台的 deleteMyData 也會呼叫（那邊已經鎖住了，所以這裡不再鎖） */
  function forget(user) {
    if (!SpreadsheetApp.getActive().getSheetByName(SH.REPORTS)) return 0;
    const blank = (name, nameCol, idCol) => {
      const sh = sheet(name), d = sh.getDataRange().getValues();
      let n = 0;
      for (let i = 1; i < d.length; i++) if (String(d[i][idCol]) === user.userId) { sh.getRange(i + 1, nameCol + 1, 1, 2).setValues([['（已移除）', '']]); n++; }
      return n;
    };
    return blank(SH.REPORTS, 5, 6) + blank(SH.LOG, 8, 9);
  }

  /* ---------- 管理 ---------- */
  function adminInfo() {
    const log = rows(SH.LOG).slice(-40).reverse().map(r => ({
      at: r[0] instanceof Date ? r[0].getTime() : 0, act: String(r[1]), unit: String(r[3]), d: String(r[4]), v: String(r[5]),
      before: parseJson(r[6], String(r[6])), after: parseJson(r[7], String(r[7])), by: String(r[8]),
    }));
    return { tabs: statsBook().getSheets().map(s => s.getName()), log: log, statsUrl: statsBook().getUrl(), dataUrl: SpreadsheetApp.getActive().getUrl() };
  }
  function setTab(user, tab) {
    tab = String(tab || '');
    parseLayout(statsSheet(tab)); // 讀不出要填的欄位就不給換
    setSetting(SET.TAB, tab);
    return boot(user, true);
  }
  /** 指定（或更換）統計表：貼上試算表網址或 ID；會自動選第一個讀得出欄位的分頁 */
  function setStats(user, url) {
    const m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(String(url || '')) || /^([A-Za-z0-9_-]{20,})$/.exec(clean(url));
    if (!m) throw new Error('這不是 Google 試算表的網址');
    const old = statsId(), oldTab = settings()[SET.TAB] || '';
    setSetting(SET.STATS, m[1]); _stats = null;
    try {
      const first = firstUsableTab();
      if (!first) throw new Error('這份試算表裡找不到要填的欄位（需要有「照顧區」那一列標題）');
      setSetting(SET.TAB, first);
    } catch (e) { setSetting(SET.STATS, old); setSetting(SET.TAB, oldTab); _stats = null; throw e; }
    return boot(user, true);
  }
  /** 依回報紀錄把目前分頁的數字全部重寫一次（表格被改亂、或補了公式之後用） */
  function resync() {
    return withLock(() => {
      const tab = currentTab();
      const st = statsSheet(tab), L = parseLayout(st);
      const all = rows(SH.REPORTS).filter(r => String(r[0]) === tab), nc = noClassOf(tab);
      let cells = 0;
      L.units.forEach(unit => {
        Object.keys(unit.rows).forEach(district => {
          const list = all.filter(r => String(r[1]) === unit.key && String(r[2]) === district);
          if (!list.length && !isNoClass(tab, unit, district, nc)) return; // 沒有回報的格子不動（可能是人工填的）；未開班的寫 0
          unit.fields.forEach(f => {
            let s = 0;
            list.forEach(r => { s += cleanCount(parseJson(r[4], {})[f.name]); });
            st.getRange(unit.rows[district] + 1, f.col + 1).setValue(s);
            cells++;
          });
        });
      });
      return { cells: cells };
    });
  }

  /** doPost 的入口：user 已經由平台驗證過身分；isAdmin＝平台的管理員（「發布者」工作表） */
  function handle(user, req, isAdmin) {
    const admin = () => { if (!isAdmin) throw new Error('只有管理員可以使用這個功能'); };
    switch (req.op) {
      case 'boot':     return boot(user, isAdmin);
      case 'report':   return saveReport(user, req, isAdmin);
      case 'remove':   return removeReport(user, req);
      case 'myData':   return myData(user);
      case 'forgetMe': return { removed: withLock(() => forget(user)) };
      case 'adminInfo': admin(); return adminInfo();
      case 'setStats':  admin(); return withLock(() => setStats(user, req.url));
      case 'setTab':    admin(); return setTab(user, req.tab);
      case 'setBases':  admin(); return { bases: setBases(user, req.bases) };
      case 'setNoClass': return setNoClass(user, req);
      case 'setAllowNewVenue': admin(); setSetting(SET.NEW_VENUE, req.allow ? 'TRUE' : 'FALSE'); return { allowNewVenue: !!req.allow };
      case 'venueAdd':    admin(); return { venues: venueAdd(user, req.district, req.venue) };
      case 'venueRename': admin(); return venueRename(user, req.district, req.venue, req.to);
      case 'venueRemove': admin(); return req.force ? venuePurge(user, req.district, req.venue) : { venues: venueRemove(req.district, req.venue) };
      case 'resync':      admin(); return resync();
      default: throw new Error('未知的動作');
    }
  }

  return { setup: setup, handle: handle, forget: forget, layoutFrom: layoutFrom, cleanCount: cleanCount, cleanVenue: cleanVenue, safeText: safeText };
})();
