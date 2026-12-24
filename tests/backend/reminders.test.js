const { make } = require('./gas-mock.js');
// 提醒回歸測試：node tests/backend/reminders.test.js
// 寄信失敗不標記、記錄錯誤、之後補寄；每週提醒觸發器漏跑時補寄（限排定後幾小時內）
const H = 3600000, T0 = Date.UTC(2026, 11, 24, 1, 0); // 台北 12/24（四）09:00
const res = []; const ok = (name, cond, info) => res.push([cond ? 'PASS' : 'FAIL', name, cond ? '' : String(JSON.stringify(info)).slice(0, 300)]);
const tp = ms => { const d = new Date(ms + 8 * H); return d.toISOString().slice(0, 16).replace('T', ' '); };
const id = c => 'U' + c.repeat(32);
const errRows = g => { const sh = g.ss.getSheetByName('提醒錯誤'); return sh ? sh.data.slice(1) : []; };
const failMail = g => { const real = g.ctx.MailApp.sendEmail; g.ctx.MailApp.sendEmail = () => { throw new Error('Service invoked too many times: email'); }; return () => { g.ctx.MailApp.sendEmail = real; }; };

// R1 活動提醒：寄失敗不標記，下次補寄，寄成功後不重寄
{
  const g = make({ now: T0 });
  const B = g.user(id('b'), '乙');
  g.call(B, 'setNotifyEmail', { email: 'b@example.com' });
  const E = g.call(B, 'createEvent', { event: { title: '=愛筵', start: tp(T0 + 30 * H), remind: [24] } }).event.id;
  const row = () => g.ss.getSheetByName('活動').data.find(x => x[0] === E);
  g.clock.now = T0 + 6.1 * H;
  const restore = failMail(g); g.api.remindTick(); restore();
  ok('R1 寄失敗→沒有寄出', g.mails.length === 0, g.mails.length);
  ok('R1 寄失敗→不標記已通知', !String(row()[18]), row()[18]);
  ok('R1 寄失敗→記在提醒錯誤（隱藏）', errRows(g).length === 1 && errRows(g)[0][2] === E && g.ss.getSheetByName('提醒錯誤').hidden, errRows(g));
  g.clock.now = T0 + 6.4 * H; g.api.remindTick();
  ok('R1 下一輪補寄成功', g.mails.length === 1, g.mails.map(m => m.subject));
  ok('R1 寄成功才標記', String(row()[18]) === '24', row()[18]);
  g.clock.now = T0 + 6.7 * H; g.api.remindTick();
  ok('R1 已寄過不重寄', g.mails.length === 1, g.mails.length);
}

// R2 沒設定 Email：直接標記，不會每 15 分鐘記一次錯誤
{
  const g = make({ now: T0 });
  const B = g.user(id('b'), '乙');
  const E = g.call(B, 'createEvent', { event: { title: '小排', start: tp(T0 + 30 * H), remind: [24] } }).event.id;
  g.clock.now = T0 + 6.1 * H; g.api.remindTick();
  g.clock.now = T0 + 6.4 * H; g.api.remindTick();
  const row = g.ss.getSheetByName('活動').data.find(x => x[0] === E);
  ok('R2 沒 Email→標記且不寄', String(row[18]) === '24' && g.mails.length === 0, row[18]);
  ok('R2 沒 Email→不記錯誤', errRows(g).length === 0, errRows(g));
}

// R3 每週提醒：漏跑補寄、失敗重試、超過補寄時間不寄、排定後才建立的不寄
{
  const g = make({ now: T0 });
  const B = g.user(id('b'), '乙');
  g.call(B, 'setNotifyEmail', { email: 'b@example.com' });
  const ext = new g.SS('2027年聚會安排'); const tab = ext.insertSheet('主日');
  tab.data = [['九、十會所主日預備聚會人位安排'], ['時間', '項目', '1/3', '1/10', '1/17'], ['07:00~07:05', '禱讀禱告', '福安區', '', '新興區'], ['07:10~07:20', '三分鐘申言', '王', '', '李']];
  g.external['S'.repeat(30)] = ext;
  const W = g.call(B, 'weeklySave', { sheetUrl: 'S'.repeat(30), weeks: {}, day: 2, hour: 8 }).list[0].id;
  const wrow = () => g.ss.getSheetByName('每週提醒').data.find(x => x[0] === W);
  const tue = Date.UTC(2026, 11, 29, 0, 5); // 台北 12/29（二）08:05
  g.clock.now = tue - H; g.api.weeklyTick();
  ok('R3 還沒到時間不寄', g.mails.length === 0, g.mails.length);
  g.clock.now = tue;
  const restore = failMail(g); g.api.weeklyTick(); restore();
  ok('R3 08 點寄失敗→不標記並記錯誤', !String(wrow()[10]) && errRows(g).some(r => r[2] === W), [wrow()[10], errRows(g)]);
  g.clock.now = tue + 2 * H; g.api.weeklyTick(); // 09 點觸發器漏跑，10 點才跑
  ok('R3 之後補寄', g.mails.length === 1 && String(wrow()[10]) === '2026-12-29 08', [g.mails.length, wrow()[10]]);
  g.clock.now = tue + 3 * H; g.api.weeklyTick();
  ok('R3 補寄後不重寄', g.mails.length === 1, g.mails.length);
  g.clock.now = tue + 7 * 24 * H + 7 * H; g.api.weeklyTick(); // 下週整天沒跑，到 15 點才跑
  ok('R3 超過補寄時間不寄舊的', g.mails.length === 1, g.mails.length);
  g.clock.now = tue + 14 * 24 * H; g.api.weeklyTick();
  ok('R3 再下週照常寄', g.mails.length === 2, g.mails.length);
  // 週二 10 點才新增「週二 8 點」的提醒：本週不補寄
  g.clock.now = tue + 21 * 24 * H + 2 * H - 60000;
  const ext2 = new g.SS('2027年另一份'); ext2.insertSheet('主日').data = tab.data.map(r => r.slice());
  g.external['T'.repeat(30)] = ext2;
  g.call(B, 'weeklySave', { sheetUrl: 'T'.repeat(30), weeks: {}, day: 2, hour: 8 });
  const before = g.mails.length;
  g.clock.now = tue + 21 * 24 * H + 2 * H; g.api.weeklyTick();
  const w2 = g.ss.getSheetByName('每週提醒').data.find(x => x[3] === 'T'.repeat(30));
  ok('R3 排定時間之後才建立的不補寄', g.mails.length === before && !String(w2[10]), [g.mails.slice(before).map(m => m.subject), w2[10]]);
}

for (const [s, n, i] of res) console.log(s, n, i);
const fails = res.filter(x => x[0] === 'FAIL').length;
console.log(fails + ' FAIL / ' + res.length);
if (fails) process.exitCode = 1;
