// 訓練人數回報：用假的 SpreadsheetApp（裝著統計表實際的版面）跑後端：回報 → 加總 → 寫進哪一格，並確認其他格子都沒被動到
// 用法：node tests/psrp_backend.test.js <統計表分頁的 Sheets API JSON>
const fs = require('fs'), vm = require('vm');
const colName = n => { let s = ''; n++; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
const A1 = (r, c) => colName(c) + (r + 1);

function mockSheet(name, V, F, merges) {
  const sh = { name, V, F: F || V.map(r => r.map(() => '')), merges: merges || [], hidden: false, writes: [] };
  const width = () => Math.max(0, ...sh.V.map(r => r.length));
  const pad = (r, c) => { while (sh.V.length <= r) { sh.V.push([]); sh.F.push([]); } for (const row of [sh.V[r], sh.F[r]]) while (row.length <= c) row.push(''); };
  const range = (r0, c0, nr, nc) => ({
    getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (sh.V[r0 + i] || [])[c0 + j] === undefined ? '' : sh.V[r0 + i][c0 + j])),
    getDisplayValues() { return this.getValues().map(r => r.map(x => x instanceof Date ? x.toISOString() : String(x))); },
    getFormulas: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (sh.F[r0 + i] || [])[c0 + j] || '')),
    getMergedRanges: () => sh.merges.map(m => ({ getRow: () => m[0] + 1, getColumn: () => m[1] + 1, getNumRows: () => m[2], getNumColumns: () => m[3] })),
    setValue(v) { pad(r0, c0); if (sh.F[r0][c0]) throw new Error('覆蓋了公式格 ' + A1(r0, c0)); sh.V[r0][c0] = v; sh.writes.push([A1(r0, c0), v]); return this; },
    setValues(vals) { vals.forEach((row, i) => row.forEach((v, j) => { pad(r0 + i, c0 + j); sh.V[r0 + i][c0 + j] = v; sh.writes.push([A1(r0 + i, c0 + j), v]); })); return this; },
    clearContent() { pad(r0, c0); if (sh.F[r0][c0]) throw new Error('清掉了公式格 ' + A1(r0, c0)); sh.V[r0][c0] = ''; sh.writes.push([A1(r0, c0), '']); return this; },
    setNumberFormat() { return this; }, setFontWeight() { return this; },
  });
  Object.assign(sh, {
    getName: () => name, getLastRow: () => sh.V.length, setFrozenRows() {}, hideSheet() { sh.hidden = true; },
    getDataRange: () => range(0, 0, Math.max(1, sh.V.length), Math.max(1, width())),
    getRange(a, b, c, d) { if (typeof a === 'string') return range(0, 0, 1, 1); return range(a - 1, b - 1, c || 1, d || 1); },
    appendRow(row) { sh.V.push(row.map(x => (typeof x === 'string' && x[0] === "'") ? x.slice(1) : x)); sh.F.push(row.map(() => '')); },
    deleteRow(n) { sh.V.splice(n - 1, 1); sh.F.splice(n - 1, 1); },
  });
  return sh;
}
function mockBook(id, sheets) {
  const b = { id, sheets };
  Object.assign(b, { getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id, getSheets: () => b.sheets, getSheetByName: n => b.sheets.find(s => s.name === n) || null,
    insertSheet(n) { const s = mockSheet(n, []); b.sheets.push(s); return s; }, deleteSheet(s) { b.sheets = b.sheets.filter(x => x !== s); } });
  return b;
}
function loadStats(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8')), s = j.content.sheets[0];
  const rows = s.data[0].rowData || [], C = Math.max(...rows.map(r => (r.values || []).length));
  const V = rows.map(r => Array.from({ length: C }, (_, c) => { const v = (r.values || [])[c] || {}; return v.formattedValue != null ? String(v.formattedValue) : ''; }));
  const F = rows.map(r => Array.from({ length: C }, (_, c) => (((r.values || [])[c] || {}).userEnteredValue || {}).formulaValue || ''));
  const merges = (s.merges || []).map(m => [m.startRowIndex, m.startColumnIndex, m.endRowIndex - m.startRowIndex, m.endColumnIndex - m.startColumnIndex]);
  return mockSheet(s.properties.title, V, F, merges);
}

const stats = loadStats(process.argv[2]);
const before = JSON.stringify(stats.V);
const STATS_ID = 'STATSxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
const platform = mockBook('PLATFORM', [mockSheet('發布者', [['LINE userId', '名稱', '備註'], ['Uamy', '王姊妹', '']])]);
const books = { [STATS_ID]: mockBook(STATS_ID, [mockSheet('說明', [['這個分頁不是統計表']]), stats, mockSheet('比對人數佔比', [['x']])]) };
const ctx = {
  console,
  SpreadsheetApp: { getActive: () => platform, openById(id) { if (!books[id]) throw new Error('no book ' + id); return books[id]; } },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { getUuid: () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, () => Math.floor(Math.random() * 16).toString(16)), formatDate: (d) => String(d) },
  Session: { getScriptTimeZone: () => 'Asia/Taipei' },
  Logger: { log() {} },
  ContentService: { createTextOutput: s => ({ setMimeType() { return this; }, text: s }), MimeType: { JSON: 'json' } },
  UrlFetchApp: { fetch() { throw new Error('測試不連 LINE'); } },
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../Code.gs', 'utf8') + '\n;Object.assign(this, { PSRP, doPost, createSession });', ctx);

let fail = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fail++; };
const cell = a1 => { const m = /^([A-Z]+)(\d+)$/.exec(a1); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return stats.V[m[2] - 1][c - 1]; };
const cells = (...a) => a.map(cell).join(',');
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const U1 = '第一篇｜夜間班（12/29）', U16 = '第十二篇｜日間班（1/8）', U7 = '第四、五、六篇｜週末班（1/2）';
const amy = { userId: 'Uamy', displayName: '王姊妹' }, bob = { userId: 'Ubob', displayName: '=CMD()' };
const H = (user, req, admin) => ctx.PSRP.handle(user, req, !!admin);
const data = platform;

console.log('setup 與指定統計表');
ctx.PSRP.setup(); ctx.PSRP.setup();
ok(['訓練回報', '訓練異動', '訓練場地', '訓練設定'].every(n => data.getSheetByName(n)) && data.getSheetByName('訓練設定').V.length === 2, '建立四個工作表；重複執行不會多出設定列');
ok(H(amy, { op: 'boot' }, true).needSetup === true && H(bob, { op: 'boot' }).me.isAdmin === false, '還沒指定統計表 → needSetup');
ok(throws(() => H(bob, { op: 'report', unit: U1, district: '南一', venue: 'x', values: {} }), /還沒設定統計表/), '還沒指定統計表時回報 → 擋下');
ok(throws(() => H(bob, { op: 'setStats', url: 'https://docs.google.com/spreadsheets/d/' + STATS_ID + '/edit' }), /只有管理員/), '非管理員不能指定統計表');
ok(throws(() => H(amy, { op: 'setStats', url: 'https://example.com/abc' }, true), /不是 Google 試算表/), '不是試算表網址 → 擋下');
ok(throws(() => H(amy, { op: 'setStats', url: 'https://docs.google.com/spreadsheets/d/NOSUCHxxxxxxxxxxxxxxxxxxxxxxxxxx/edit' }, true), /打不開統計表/) && H(amy, { op: 'boot' }, true).needSetup === true, '打不開的試算表 → 擋下，設定不變');
let b0 = H(amy, { op: 'setStats', url: 'https://docs.google.com/spreadsheets/d/' + STATS_ID + '/edit?usp=sharing' }, true);
ok(b0.tab === '2026十二月訓練禱研背講' && b0.units.length === 16 && b0.districts.length === 10, '貼上網址 → 自動選到第一個讀得出欄位的分頁（跳過「說明」），16 班 10 區');

console.log('回報與加總');
let r = H(amy, { op: 'report', unit: U1, district: '南一', venue: ' 九會所 ', values: { '社區': '18', '青職': 4, '兒童家長': '２' } }, true);
ok(cells('E6', 'F6', 'G6') === '18,4,2', '南一 第一篇夜間班 → E6,F6,G6 = ' + cells('E6', 'F6', 'G6'));
ok(r.venues['南一'].join() === '九會所' && r.reports.length === 1 && r.reports[0].mine === true, '場地自動加入名單；回報標記為我的');
r = H(bob, { op: 'report', unit: U1, district: '南一', venue: '十會所', values: { '社區': 12, '青職': 2, '兒童家長': 2, '亂填': 99 } });
ok(cells('E6', 'F6', 'G6') === '30,6,4' && r.venueCount === 2, '同區第二個場地 → 加總 30,6,4');
ok(r.reports.find(x => x.v === '九會所').mine === false && r.reports.find(x => x.v === '十會所').mine === true && !('亂填' in r.reports.find(x => x.v === '十會所').x), '別人的回報 mine=false、自己的 mine=true；統計表沒有的欄位不收');
H(amy, { op: 'report', unit: U1, district: '南一', venue: '九會所', values: { '社區': 20, '青職': 5, '兒童家長': 1 } }, true);
ok(cells('E6', 'F6', 'G6') === '32,7,3', '修改同一場地 → 覆蓋後重新加總 32,7,3（不是累加）');
ok(data.getSheetByName('訓練回報').V.length === 3, '同一場地同一班只有一列');
H(amy, { op: 'report', unit: U16, district: '中三', venue: '甲', values: { '社區': 7, '青職': '', '兒童家長': 3 } }, true);
ok(cells('AF31', 'AG31', 'AH31') === '7,0,3', '中三 第十二篇日間班 → AF31,AG31,AH31 = ' + cells('AF31', 'AG31', 'AH31'));
H(amy, { op: 'report', unit: U7, district: '北二', venue: '乙', values: { '社區': 40, '青職': 9, '兒童家長': 6 } }, true);
ok(cells('AC10', 'AD10', 'AE10') === '40,9,6', '北二 第四五六篇週末班 → AC10,AD10,AE10');
r = H(amy, { op: 'remove', unit: U1, district: '南一', venue: '十會所' }, true);
ok(cells('E6', 'F6', 'G6') === '20,5,1', '刪掉十會所 → 20,5,1');
ok(r.venueLeft === 0 && r.venueGone === true && r.venues['南一'].join() === '九會所', '十會所沒有其他回報了 → 場地名稱也從名單移除');
H(amy, { op: 'remove', unit: U7, district: '北二', venue: '乙' }, true);
ok(cells('AC10', 'AD10', 'AE10') === ',,', '該區最後一筆刪掉 → 格子清空');

console.log('只動到該動的格子');
const touched = [...new Set(stats.writes.map(w => w[0]))].sort();
ok(touched.join() === ['AC10', 'AD10', 'AE10', 'AF31', 'AG31', 'AH31', 'E6', 'F6', 'G6'].sort().join(), '寫過的格子：' + touched.join(' '));
const now = stats.V.map(r => r.slice()); ['E6', 'F6', 'G6', 'AF31', 'AG31', 'AH31'].forEach(a => { const m = /^([A-Z]+)(\d+)$/.exec(a); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; now[m[2] - 1][c - 1] = ''; });
ok(JSON.stringify(now) === before, '其餘所有格子（含公式、標題、基數）和原本一模一樣');

console.log('防呆');
ok(throws(() => H(amy, { op: 'report', unit: '不存在', district: '南一', venue: 'x', values: {} }, true), /UNIT_GONE/), '班不存在 → UNIT_GONE');
ok(throws(() => H(amy, { op: 'report', unit: U1, district: '小計', venue: 'x', values: {} }, true), /找不到照顧區/), '照顧區亂填（小計）→ 擋下');
ok(throws(() => H(amy, { op: 'report', unit: U1, district: '南一', venue: '  ', values: {} }, true), /場地名稱/), '沒填場地 → 擋下');
const logRows = data.getSheetByName('訓練異動').V; ok(logRows.length - 1 === 7, '異動紀錄 7 筆（新增4、修改1、刪除2）：' + (logRows.length - 1));
ok(throws(() => H(bob, { op: 'setAllowNewVenue', allow: false }), /只有管理員/), '非管理員不能改設定');
H(amy, { op: 'setAllowNewVenue', allow: false }, true);
ok(throws(() => H(bob, { op: 'report', unit: U1, district: '西一', venue: '新的', values: {} }), /不在名單上/), '關掉「自行新增場地」後，名單外的場地被擋下');
H(amy, { op: 'report', unit: U1, district: '西一', venue: '新的', values: { '社區': 1 } }, true); ok(cells('E11') === '1', '管理員仍可新增場地');

console.log('場地改名、重寫、開機資料');
H(amy, { op: 'venueRename', district: '南一', venue: '九會所', to: '第九會所' }, true);
ok(data.getSheetByName('訓練回報').V.some(r => r[3] === '第九會所') && !data.getSheetByName('訓練回報').V.some(r => r[3] === '九會所'), '改名後回報紀錄跟著改');
ok(throws(() => H(amy, { op: 'venueRemove', district: '南一', venue: '第九會所' }, true), /^VENUE_HAS_REPORTS:1$/), '還有回報的場地：先回報有幾筆，不直接刪');

console.log('場地名單與回報的連動');
H(amy, { op: 'setAllowNewVenue', allow: true }, true);
H(bob, { op: 'report', unit: U1, district: '中一', venue: '泳在家', values: { '社區': 1, '青職': 1, '兒童家長': 1 } });
H(bob, { op: 'report', unit: '第一篇｜日間班（12/30）', district: '中一', venue: '泳在家', values: { '社區': 2, '青職': 1, '兒童家長': 1 } });
r = H(bob, { op: 'remove', unit: U1, district: '中一', venue: '泳在家' });
ok(r.venueLeft === 1 && r.venueGone === false && r.venues['中一'].join() === '泳在家' && cells('E13', 'F13', 'G13') === ',,', '刪掉其中一班：其他班還有 1 筆 → 場地名稱留著，這一班的格子清空');
r = H(bob, { op: 'remove', unit: '第一篇｜日間班（12/30）', district: '中一', venue: '泳在家' });
ok(r.venueLeft === 0 && r.venueGone === true && !r.venues['中一'] && cells('H13', 'I13', 'J13') === ',,', '最後一筆也刪掉 → 場地名稱自動從名單移除，格子清空');
H(amy, { op: 'venueAdd', district: '中一', venue: '管理員加的' }, true);
H(bob, { op: 'report', unit: U1, district: '中一', venue: '管理員加的', values: { '社區': 3 } });
r = H(bob, { op: 'remove', unit: U1, district: '中一', venue: '管理員加的' });
ok(r.venueLeft === 0 && r.venueGone === false && r.venues['中一'].join() === '管理員加的', '管理員在管理頁加的場地：回報刪光了名稱也留著');
H(bob, { op: 'report', unit: U1, district: '中二', venue: '測試場', values: { '社區': 5, '青職': 2, '兒童家長': 1 } });
H(bob, { op: 'report', unit: U16, district: '中二', venue: '測試場', values: { '社區': 4, '青職': 0, '兒童家長': 0 } });
H(amy, { op: 'report', unit: U1, district: '中二', venue: '正式場', values: { '社區': 10, '青職': 1, '兒童家長': 0 } }, true);
ok(cells('E14', 'F14', 'G14') === '15,3,1' && cells('AF30', 'AG30', 'AH30') === '4,0,0', '清除前：中二 夜間班 15,3,1；第十二篇日間班 4,0,0');
ok(throws(() => H(bob, { op: 'venueRemove', district: '中二', venue: '測試場', force: true }), /只有管理員/), '非管理員不能連同回報刪除場地');
r = H(amy, { op: 'venueRemove', district: '中二', venue: '測試場', force: true }, true);
ok(r.removed === 2 && r.venues['中二'].join() === '正式場' && cells('E14', 'F14', 'G14') === '10,1,0' && cells('AF30', 'AG30', 'AH30') === ',,', '管理員連同回報刪除場地：2 筆回報刪掉，統計表重算（夜間班剩 10,1,0；日間班清空），名單只剩正式場');
ok(!JSON.stringify(data.getSheetByName('訓練回報').V).includes('測試場') && data.getSheetByName('訓練異動').V.some(x => x[1] === '清除場地' && x[5] === '測試場' && x[6] === '2 筆回報'), '回報紀錄裡沒有測試場了；異動紀錄留下一筆「清除場地」');
H(amy, { op: 'remove', unit: U1, district: '中二', venue: '正式場' }, true); H(amy, { op: 'venueRemove', district: '中一', venue: '管理員加的' }, true);
H(amy, { op: 'setAllowNewVenue', allow: false }, true);
stats.V[5][4] = 999; const rs = H(amy, { op: 'resync' }, true); ok(cells('E6') === '20' && rs.cells === 9, '重寫統計表：被手動改掉的 E6 回到 20，共重寫 ' + rs.cells + ' 格');
const b = H(bob, { op: 'boot' });
ok(b.units.length === 16 && b.districts.length === 10 && b.me.isAdmin === false && b.allowNewVenue === false, 'boot：16 班、10 區、權限正確');
ok(b.units[0].fields.join() === '社區,青職,兒童家長' && b.units[0].date === '2026-12-29' && !('rows' in b.units[0]), 'boot 不外洩列號與欄位位置');
ok(JSON.stringify(b).indexOf('Uamy') < 0 && JSON.stringify(b).indexOf('Ubob') < 0 && JSON.stringify(b).indexOf(STATS_ID) < 0, 'boot 不外洩任何人的 LINE userId，也不外洩統計表網址');
ok(throws(() => H(bob, { op: 'adminInfo' }), /只有管理員/) && H(amy, { op: 'adminInfo' }, true).tabs.length === 3, '只有管理員看得到分頁清單與試算表連結');
ok(throws(() => H(amy, { op: 'setTab', tab: '比對人數佔比' }, true), /找不到要填的欄位/), '換到沒有欄位的分頁 → 擋下');

console.log('接上平台的 doPost、通行證與管理員名單');
const sa = ctx.createSession(amy), sb = ctx.createSession(bob);
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).text);
const pb = post({ action: 'psrp', op: 'boot', session: sa.token });
ok(pb.ok === true && pb.me.isAdmin === true && pb.units.length === 16, '平台通行證可用；「發布者」名單裡的人是管理員');
ok(post({ action: 'psrp', op: 'boot', session: sb.token }).me.isAdmin === false && /只有管理員/.test(post({ action: 'psrp', op: 'resync', session: sb.token }).error), '不在名單裡的人不是管理員，管理功能被擋');
ok(post({ action: 'psrp', op: 'boot', session: 'bad' }).error === 'SESSION_EXPIRED' && /缺少登入資訊/.test(post({ action: 'psrp', op: 'boot' }).error), '錯的通行證／沒登入 → 擋下');
ok(/未知的動作/.test(post({ action: 'psrp', op: 'nope', session: sa.token }).error), '不認識的 op → 擋下');
const fm = post({ action: 'psrp', op: 'forgetMe', session: sb.token });
ok(fm.ok && fm.removed >= 1 && !JSON.stringify(data.getSheetByName('訓練異動').V).includes('Ubob') && !JSON.stringify(data.getSheetByName('訓練回報').V).includes('Ubob'), '移除我的名字：訓練紀錄裡不再有這個人的 userId');
console.log('未開班：同班別自動填 0、隨時改回、報了人數自動改回');
{
  const L = ctx.PSRP.layoutFrom(stats.V, stats.F, stats.merges, stats.name);
  const kind = u => String(u.cls || '').replace(/[（(].*$/, '');
  const days = L.units.filter(u => kind(u) === '日間班'), nights = L.units.filter(u => kind(u) === '夜間班');
  const cellOf = (u, d, f) => stats.V[u.rows[d]][u.fields.find(x => x.name === f).col];
  const D0 = '南三';
  // 先清掉南三日間班的回報（測試用資料），確認格子原本是空的或保留
  const r1 = H(amy, { op: 'setNoClass', kind: '日間班', district: D0, on: true });
  ok(JSON.stringify(r1.noClass['日間班']) === JSON.stringify([D0]), '把南三的日間班標成未開班');
  const noRep = days.filter(u => !H(amy, { op: 'boot' }, true).reports.some(r => r.u === u.key && r.d === D0));
  ok(noRep.length > 0 && noRep.every(u => u.fields.every(f => String(cellOf(u, D0, f.name)) === '0')), `南三所有沒有回報的日間班（${noRep.length} 堂）格子都寫 0`);
  ok(nights.every(u => !u.fields.every(f => String(cellOf(u, D0, f.name)) === '0') || H(amy, { op: 'boot' }, true).reports.some(r => r.u === u.key && r.d === D0)), '夜間班不受影響');
  ok(H(bob, { op: 'boot' }).noClass['日間班'].includes(D0), '開機資料帶回未開班名單（一般人也看得到）');
  ok(throws(() => H(bob, { op: 'setNoClass', kind: '日間班', district: '火星', on: true }), /找不到照顧區/) && throws(() => H(bob, { op: 'setNoClass', kind: '午夜班', district: D0, on: true }), /沒有「午夜班」/), '亂填照顧區或班別 → 擋下');
  // 報了人數 → 自動改回有開班，其他堂的 0 清掉
  const target = noRep[noRep.length - 1], other = noRep[0];
  const rr = H(amy, { op: 'report', unit: target.key, district: D0, venue: '太平/大里/霧峰', values: { '社區': 5, '青職': 1, '兒童家長': 0 } }, true);
  ok(!(rr.noClass['日間班'] || []).includes(D0), '南三報了日間班人數 → 自動改回有開班');
  ok(other === target || other.fields.every(f => String(cellOf(other, D0, f.name)) === ''), '其他沒有回報的日間班格子的 0 被清掉');
  ok(String(cellOf(target, D0, '社區')) === '5', '報的那一堂照實際人數寫入');
  ok(JSON.stringify(data.getSheetByName('訓練異動').V).includes('設定未開班') && JSON.stringify(data.getSheetByName('訓練異動').V).includes('取消未開班'), '設定、取消未開班都記在訓練異動');
  // 重寫統計表也會補 0
  H(amy, { op: 'setNoClass', kind: '日間班', district: '中一', on: true });
  const u2 = days.find(u => !H(amy, { op: 'boot' }, true).reports.some(r => r.u === u.key && r.d === '中一'));
  u2.fields.forEach(f => { stats.V[u2.rows['中一']][f.col] = ''; });
  H(amy, { op: 'resync' }, true);
  ok(u2.fields.every(f => String(cellOf(u2, '中一', f.name)) === '0'), '「依回報紀錄重寫統計表」也會把未開班的格子補 0');
  const off = H(bob, { op: 'setNoClass', kind: '日間班', district: '中一', on: false });
  ok(!(off.noClass['日間班'] || []).includes('中一') && u2.fields.every(f => String(cellOf(u2, '中一', f.name)) === ''), '改回有開班 → 0 清掉');
}
console.log(fail ? `\n${fail} 項不符` : '\n全部通過'); process.exit(fail ? 1 : 0);
