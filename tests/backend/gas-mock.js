// 最小 Google Apps Script 模擬環境：讓 Code.gs 原封不動在 Node 跑
const fs = require('fs'), vm = require('vm');
const OFF = 8 * 3600000; // Asia/Taipei
const pad = (n, w = 2) => String(n).padStart(w, '0');
function parts(d) { const x = new Date(d.getTime() + OFF); return { y: x.getUTCFullYear(), M: x.getUTCMonth() + 1, d: x.getUTCDate(), H: x.getUTCHours(), m: x.getUTCMinutes(), s: x.getUTCSeconds(), u: ((x.getUTCDay() + 6) % 7) + 1 }; }
function formatDate(d, tz, p) {
  const q = parts(d); let out = '', i = 0;
  while (i < p.length) {
    if (p[i] === "'") { const j = p.indexOf("'", i + 1); out += p.slice(i + 1, j); i = j + 1; continue; }
    const c = p[i]; let n = 1; while (p[i + n] === c) n++;
    const v = { y: n === 2 ? q.y % 100 : q.y, M: q.M, d: q.d, H: q.H, m: q.m, s: q.s, u: q.u }[c];
    out += v === undefined ? c.repeat(n) : (c === 'u' ? String(v) : pad(v, n === 1 ? 1 : (c === 'y' && n === 4 ? 4 : 2)));
    i += n;
  }
  return out;
}
function parseDate(s, tz, p) { const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s); if (!m) throw new Error('parse'); return new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) - OFF); }
let sid = 100;
class Sheet {
  constructor(name) { this.name = name; this.data = []; this.hidden = false; this.id = sid++; }
  getName() { return this.name; } getSheetId() { return this.id; } isSheetHidden() { return this.hidden; } hideSheet() { this.hidden = true; } setFrozenRows() {}
  width() { return Math.max(1, ...this.data.map(r => r.length)); }
  getLastRow() { return this.data.length; } getLastColumn() { return this.data.length ? this.width() : 0; }
  appendRow(r) { this.data.push(r.map(conv)); return this; }
  deleteRow(i) { this.data.splice(i - 1, 1); }
  getDataRange() { const w = this.width(); return new Range(this, 1, 1, Math.max(1, this.data.length), w); }
  getRange(r, c, nr = 1, nc = 1) { if (typeof r === 'string') return new Range(this, 1, 1, 1, 1); return new Range(this, r, c, nr, nc); }
}
function conv(v) { if (typeof v !== 'string') return v; if (v.startsWith("'")) return v.slice(1); if (v.startsWith('=')) return '#FORMULA:' + v; if (/^[+\-@]/.test(v) && isNaN(Number(v))) return '#ERROR:' + v; return v; }
class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = this.sh.data[this.r - 1 + i] || []; const o = []; for (let j = 0; j < this.nc; j++) o.push(row[this.c - 1 + j] === undefined ? '' : row[this.c - 1 + j]); out.push(o); } return out; }
  getDisplayValues() { return this.getValues().map(r => r.map(v => v instanceof Date ? formatDate(v, '', 'yyyy/M/d') : String(v))); }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) { v.forEach((row, i) => { const R = this.r - 1 + i; while (this.sh.data.length <= R) this.sh.data.push([]); row.forEach((x, j) => { this.sh.data[R][this.c - 1 + j] = conv(x); }); }); return this; }
  setValue(x) { return this.setValues([[x]]); }
  clearContent() { return this.setValues(Array.from({ length: this.nr }, () => Array(this.nc).fill(''))); }
  setNumberFormat() { return this; } setFontWeight() { return this; }
}
class SS {
  constructor(name) { this.sheets = []; this.name = name; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }
  getSheets() { return this.sheets; } getName() { return this.name; }
}
function make(opts = {}) {
  const ss = new SS('平台'); const external = {}; const mails = []; const triggers = []; const props = {};
  let uuid = 0; const clock = { now: opts.now || Date.now() };
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (!a.length) super(clock.now); else super(...a); } static now() { return clock.now; } }
  const ctx = {
    console: { log: () => {}, warn: (...a) => (ctx.__warn = (ctx.__warn || []).concat(a.join(' '))) }, JSON, Math, String, Number, Array, Object, Set, RegExp, Error, parseInt, isNaN, encodeURIComponent,
    Date: FakeDate,
    SpreadsheetApp: { getActive: () => ss, openById: id => { if (!external[id]) throw new Error('no'); return external[id]; }, flush() {} },
    Session: { getScriptTimeZone: () => 'Asia/Taipei' },
    Utilities: { formatDate, parseDate, getUuid: () => 'u' + (++uuid).toString(16).padStart(8, '0') + '-aaaa-bbbb-cccc-dddddddddddd', newBlob() {}, base64Decode() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; } }) },
    MailApp: { sendEmail: m => mails.push(m) },
    ScriptApp: { getProjectTriggers: () => triggers, deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), newTrigger: h => ({ timeBased: () => ({ everyHours() { return this; }, everyMinutes() { return this; }, create() { triggers.push({ getHandlerFunction: () => h }); } }) }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 1 } },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => ({}) }) },
    UrlFetchApp: { fetch() { throw new Error('no network'); } },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(opts.code || require('path').join(__dirname, '../../Code.gs'), 'utf8') + '\n;globalThis.__api = { doPost, setup, remindTick, weeklyTick, createSession };', ctx);
  const api = ctx.__api;
  // 建表（不跑 setup 裡的 DriveApp 以外部分也行，這裡直接跑）
  api.setup();
  const users = {};
  function user(uid, name) { const s = api.createSession({ userId: uid, displayName: name }); users[uid] = s.token; return uid; }
  function call(uid, action, data = {}) { const body = { action, ...data }; if (uid) body.session = users[uid]; const r = api.doPost({ postData: { contents: JSON.stringify(body) } }); return JSON.parse(r.s); }
  return { ss, external, mails, triggers, props, clock, ctx, api, user, call, Sheet, SS };
}
module.exports = { make, formatDate };
