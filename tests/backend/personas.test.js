const { make } = require('./gas-mock.js');
// 後端人物情境測試：node tests/backend/personas.test.js（模擬試算表，Code.gs 原封不動執行）
const H = 3600000, T0 = Date.UTC(2026, 11, 24, 1, 0); // 台北 12/24 09:00
const g = make({ now: T0 });
const id = c => 'U' + c.repeat(32);
const ADMIN = g.user(id('a'), '甲'), B = g.user(id('b'), '乙'), M1 = g.user(id('1'), '小明LINE'), M2 = g.user(id('2'), '小華LINE'), M3 = g.user(id('3'), '小美LINE'), X = g.user(id('9'), '路人');
g.ss.getSheetByName('發布者').appendRow([ADMIN, '甲', '']);
const res = []; const ok = (name, cond, info) => res.push([cond ? 'PASS' : 'FAIL', name, cond ? '' : String(JSON.stringify(info)).slice(0, 300)]);
const tp = ms => { const d = new Date(ms + 8 * H); return d.toISOString().slice(0, 16).replace('T', ' '); };

// S1 乙建立活動
let r = g.call(B, 'createEvent', { event: { title: '年終愛筵', start: tp(T0 + 72 * H), end: tp(T0 + 75 * H), place: '會所', capacity: 5, deadline: tp(T0 + 48 * H), remind: [24, 1],
  questions: [{ id: 'qa', q: '我可以預備？', options: [] }, { id: 'qb', q: '所屬大區', options: ['3大區', '12大區'] }, { id: 'qc', q: '同行人數', options: [] }] } });
ok('S1 建立活動', r.ok && r.event.state === 'open', r); const E = r.event.id;
ok('S1 日期格式', /^12\/27（日） 09:00–12:00$/.test(r.event.date), r.event.date);
r = g.call(B, 'createEvent', { event: { title: 'x', start: tp(T0 + 5 * H), end: tp(T0 + 4 * H) } });
ok('S14 結束早於開始被擋', !r.ok, r);

// S2 小明第一次登記
r = g.call(M1, 'register', { eventId: E });
ok('S2 未綁定→need_bind', r.status === 'need_bind', r);
r = g.call(M1, 'bind', { eventId: E, name: '王小明', phone: '0912-345-678', answers: ['三杯雞', '3大區', '王太太、王小弟'] });
ok('S2 綁定並登記', r.status === 'registered' && r.event.count === 1 && r.event.guests === 2, r);
r = g.call(M1, 'register', { eventId: E });
ok('S3 再按一次→already 帶回答', r.status === 'already' && r.answers[0] === '三杯雞', r);
// S4 下拉亂填
r = g.call(M2, 'bind', { eventId: E, name: '李小華', phone: '0922333444', answers: ['水果', '火星', '0'] });
ok('S4 下拉不在選項→存空白', r.status === 'registered' && r.rows[1][2] === '', r.rows);
// S5 額滿
r = g.call(M3, 'bind', { eventId: E, name: '陳小美', phone: '0933444555', answers: ['湯', '12大區', '2'] });
ok('S5 名額含同行：剩 1 位、小美要帶 2 位→擋下並說明', !r.ok && /名額只剩 1 位/.test(r.error) && /共 3 位/.test(r.error), r);
r = g.call(ADMIN, 'eventDetail', { eventId: E }); ok('S5 擋下的人沒有寫進名單', r.attendees.length === 2, r.attendees.length);
const roster = g.ss.getSheetByName('名單').data.map(x => x[0]);
ok('S5 額滿的人仍加進名單（下次免填）', roster.includes('陳小美'), roster);
// S6 取消後補上
r = g.call(M1, 'cancel', { eventId: E });
ok('S6 取消', r.status === 'cancelled' && r.event.count === 1, r);
r = g.call(M3, 'register', { eventId: E });
ok('S6 名額釋出後小美要先回答', r.status === 'need_answers', r);
r = g.call(M3, 'register', { eventId: E, answers: ['湯', '12大區', '2'] });
ok('S6 小美登記成功', r.status === 'registered' && r.event.count === 2, r);
ok('S6 總人數 1+1+(1+2)=4，還沒額滿', r.event.state === 'open' && r.event.guests === 2, r.event);
r = g.call(M3, 'updateAnswers', { eventId: E, answers: ['湯', '12大區', '甲、乙、丙、丁'] });
ok('S6b 改回答把同行加到超過名額→擋下', !r.ok && /名額只剩/.test(r.error), r);
r = g.call(M3, 'updateAnswers', { eventId: E, answers: ['湯', '12大區', '甲、乙、丙'] });
ok('S6b 改成剛好額滿→可以，狀態變額滿', r.status === 'updated' && r.event.state === 'full', r.event && r.event.state);
r = g.call(M3, 'updateAnswers', { eventId: E, answers: ['湯', '12大區', '甲'] });
ok('S6b 額滿時減少同行→可以', r.status === 'updated' && r.event.state === 'open', r.event && r.event.state);
r = g.call(B, 'listEvents'); ok('S6c 已發布清單也用總人數判斷狀態', r.events.find(e => e.id === E).guests === 1, r.events.find(e => e.id === E));
// S7 路人權限
for (const a of ['eventDetail', 'updateEvent', 'deleteEvent', 'setOpen', 'markReminded']) { r = g.call(X, a, { eventId: E, event: { title: 'hack' }, open: false }); ok('S7 路人不能 ' + a, !r.ok, r); }
r = g.call(X, 'deleteEvents', { eventIds: [E] }); ok('S7 路人不能批次刪除', !r.ok, r);
r = g.call(X, 'listMembers'); ok('S7 路人不能看成員名單', !r.ok, r);
r = g.call(X, 'listEvents'); ok('S7 路人只看到自己的活動', r.ok && r.events.length === 0, r.events && r.events.length);
r = g.call(ADMIN, 'eventDetail', { eventId: E }); ok('S7 管理員可看細節', r.ok && r.attendees.length === 2, r);
// S8 乙改題目：刪掉「所屬大區」、改「我可以預備」字、加新題
r = g.call(B, 'updateEvent', { eventId: E, event: { title: '年終愛筵', start: tp(T0 + 72 * H), end: tp(T0 + 75 * H), capacity: 5, deadline: tp(T0 + 48 * H), remind: [24, 1],
  questions: [{ id: 'qa', q: '我可以準備的菜', options: [] }, { id: 'qc', q: '同行人數', options: [] }, { id: 'qd', q: '飲食禁忌', options: [] }] } });
r = g.call(B, 'eventDetail', { eventId: E });
const a2 = r.attendees.map(x => x.name + ':' + JSON.stringify(x.answers));
ok('S8 改題後回答跟著題目', JSON.stringify(r.attendees.map(x => x.answers)) === JSON.stringify([['水果', '0', ''], ['湯', '甲', '']]), a2);
// 加回刪掉的題目
g.call(B, 'updateEvent', { eventId: E, event: { title: '年終愛筵', start: tp(T0 + 72 * H), capacity: 5, deadline: tp(T0 + 48 * H), remind: [24, 1],
  questions: [{ id: 'qa', q: '我可以準備的菜' }, { id: 'qc', q: '同行人數' }, { id: 'qd', q: '飲食禁忌' }, { q: '所屬大區', options: ['3大區', '12大區'] }] } });
r = g.call(B, 'eventDetail', { eventId: E });
ok('S8 加回同名題目→原回答回來', r.attendees[1].answers[3] === '12大區', r.attendees.map(x => x.answers));
// S21 成員頁面開著時題目改了（舊順序送出）
const stale = r.event.questions.map(q => q.id);
g.call(B, 'updateEvent', { eventId: E, event: { title: '年終愛筵', start: tp(T0 + 72 * H), capacity: 5, deadline: tp(T0 + 48 * H),
  questions: [r.event.questions[3], r.event.questions[0], r.event.questions[1], r.event.questions[2]], remind: [24, 1] } });
r = g.call(M3, 'updateAnswers', { eventId: E, answers: ['炒麵', '1', '素', '12大區'], qids: stale }); // 照舊順序填
r = g.call(B, 'eventDetail', { eventId: E });
ok('S21 頁面開著時題目調了順序，回答仍對到正確題目', r.attendees[1].answers[0] === '12大區' && r.attendees[1].answers[1] === '炒麵', r.attendees[1].answers);
// S9 停止登記
g.call(B, 'setOpen', { eventId: E, open: false });
r = g.call(M3, 'register', { eventId: E }); ok('S9 已登記者仍看到 already', r.status === 'already', r.status);
r = g.call(M3, 'updateAnswers', { eventId: E, answers: ['炒麵', '1', '素', '12大區'], qids: r.event.questions.map(q => q.id) }); ok('S9 停止登記後不能改回答', !r.ok && /停止登記/.test(r.error), r);
r = g.call(M1, 'register', { eventId: E }); ok('S9 新人看到 closed', r.status === 'closed', r.status);
g.call(B, 'setOpen', { eventId: E, open: true });
// S11 提醒信
g.call(B, 'setNotifyEmail', { email: 'b@example.com' });
g.clock.now = T0 + 48.2 * H; g.api.remindTick();
ok('S11 24 小時前提醒寄出', g.mails.length === 1 && /該發提醒/.test(g.mails[0].subject), g.mails.map(m => m.subject));
g.clock.now = T0 + 48.6 * H; g.api.remindTick();
ok('S11 同一提醒不重寄', g.mails.length === 1, g.mails.length);
// S10 截止
g.clock.now = T0 + 49 * H;
r = g.call(M1, 'register', { eventId: E }); ok('S10 過截止→ended', r.status === 'ended', r.status);
r = g.call(M3, 'updateAnswers', { eventId: E, answers: ['x', 'x', 'x', 'x'] }); ok('S10 截止後不能改回答', !r.ok && /截止/.test(r.error), r);
r = g.call(M3, 'cancel', { eventId: E }); ok('S10 截止後仍可取消（不能來的人要讓主辦知道）', r.status === 'cancelled', r.status);
g.clock.now = T0;
// S12 公式注入
r = g.call(X, 'bind', { eventId: E, name: '=HYPERLINK("http://evil","點我")', phone: '0955666777', answers: [] });
const names = g.ss.getSheetByName('名單').data.map(x => String(x[0]));
ok('S12 名字是公式時不會被當公式寫進試算表', !names.some(n => n.startsWith('#FORMULA')), names);
const lnames = g.ss.getSheetByName('報名紀錄').data.map(x => String(x[3]) + '|' + String(x[4]));
ok('S12 報名紀錄的名字也不會變公式', !lnames.some(n => n.includes('#FORMULA')), lnames);
// S13
r = g.call(M2, 'cancel', { eventId: E }); r = g.call(M2, 'updateAnswers', { eventId: E, answers: [] }); ok('S13 沒登記改回答→not_registered', r.status === 'not_registered', r.status);
// S17 認領表＋開展隊預先列名
r = g.call(B, 'createEvent', { event: { title: '開展認領', claimList: true, questions: [{ id: 'd1', q: '12/16（三）' }, { id: 'd2', q: '12/17（四）' }],
  preClaims: [{ n: '王小明', u: id('1'), q: ['d1'] }, { n: '王小明', u: id('1'), q: ['d2'] }, { n: '外人', u: 'bad', q: ['d2'] }] } });
const C = r.event.id;
ok('S17 預先列名去重', r.event.count === 2 && JSON.stringify(r.event.claims) === JSON.stringify([['王小明'], ['外人']]), r.event);
r = g.call(M1, 'register', { eventId: C }); ok('S17 小明打開→already（可再修改）', r.status === 'already', r.status);
// S18 服事配搭認領
r = g.call(B, 'createEvent', { event: { title: '主日', plan: { signup: false, flow: [], roles: [{ id: 'r1', name: '招待', count: 1, names: [], claim: true }, { id: 'r2', name: '司琴', count: 1, names: [] }] } } });
const P = r.event.id;
r = g.call(M1, 'claimRole', { eventId: P, roleId: 'r1' }); ok('S18 認領招待', r.status === 'claimed', r);
r = g.call(M2, 'claimRole', { eventId: P, roleId: 'r1' }); ok('S18 額滿擋下', !r.ok, r);
r = g.call(M2, 'claimRole', { eventId: P, roleId: 'r2' }); ok('S18 未開放認領擋下', !r.ok, r);
r = g.call(M1, 'claimRole', { eventId: P, roleId: 'r1', name: '=1+1' });
// S15 刪除→範本
r = g.call(B, 'deleteEvent', { eventId: P }); ok('S15 刪除', r.ok, r);
r = g.call(B, 'listEvents'); ok('S15 範本保留', r.templates.some(t => t.title === '主日'), r.templates.map(t => t.title));
// S16 刪除個資
r = g.call(M1, 'deleteMyData'); ok('S16 刪除自己的資料', r.ok && r.roster === 1, r);
r = g.call(M1, 'me'); ok('S16 刪除後通行證失效', !r.ok, r);
g.user(M1,'小明LINE'); r = g.call(M1, 'register', { eventId: C }); ok('S16 刪除後重新登入→需重新綁定', r.status === 'need_bind', r.status);
// S19 每週提醒
const ext = new g.SS('2027年九、十會所聚會安排'); const tab = ext.insertSheet('主日預備聚會');
tab.data = [['九、十會所主日預備聚會人位安排'], ['時間', '項目', '1/3', '1/10', '1/17'], ['07:00~07:05', '禱讀禱告', '福安區', '', '新興區'], ['07:05~07:10', '鳥瞰前言', '', '', ''], ['07:10~07:20', '三分鐘申言', '王', '', '李'], ['', '', '張', '', '']];
g.external['S'.repeat(30)] = ext;
r = g.call(B, 'weeklySave', { sheetUrl: 'https://docs.google.com/spreadsheets/d/' + 'S'.repeat(30) + '/edit', weeks: {}, day: 2, hour: 8 });
ok('S19 新增每週提醒', r.ok && r.list.length === 1, r); const W = r.list[0].id;
g.clock.now = Date.UTC(2026, 11, 29, 0, 5); // 台北 12/29（二）08:05
g.mails.length = 0; g.api.weeklyTick();
ok('S19 週二 8 點寄信', g.mails.length === 1, g.mails.map(m => m.subject));
const dg = g.call(B, 'weeklyDigest', { id: W });
ok('S19 跨年：12 月看得到 1/3、1/10', dg.ok && dg.sundays.map(s => s.md).join() === '1/3,1/10', dg);
r = g.call(M2, 'weeklyClaim', { wid: W, gid: tab.id, md: '1/10', row: 2, slot: 2, name: '小華' });
ok('S19 點紅字填名字', r.ok && tab.data[2][3] === '小華', r);
r = g.call(M3, 'weeklyClaim', { wid: W, gid: tab.id, md: '1/10', row: 2, slot: 2, name: '小美' });
ok('S19 已被填的格子不覆蓋', !r.ok, r);
r = g.call(M3, 'weeklyClaim', { wid: W, gid: tab.id, md: '1/10', row: 4, slot: 5, name: '=IMPORTXML("x")' });
ok('S19 填名字不能寫入公式', !String(tab.data[5][3]).startsWith('#FORMULA'), tab.data[5]);
r = g.call(X, 'weeklyDigest', { id: W }); ok('S19 路人不能看別人的每週提醒設定', !r.ok, r);
r = g.call(X, 'weeklyRemove', { id: W }); ok('S19 路人不能刪別人的每週提醒', !r.ok, r);

// S22 說明以 + / - 開頭不會變成 #ERROR
r = g.call(B, 'createEvent', { event: { title: '+1 讀經', place: '-地下室', desc: '- 帶聖經\n- 帶筆' } });
const evRow = g.ss.getSheetByName('活動').data.find(x => x[0] === r.event.id);
ok('S22 名稱／地點／說明以 +、- 開頭照原樣存', evRow[1] === '+1 讀經' && evRow[3] === '-地下室' && String(evRow[4]).startsWith('- 帶聖經'), evRow.slice(0, 5));
r = g.call(ADMIN, 'eventDetail', { eventId: r.event.id }); ok('S22 讀回來一樣', r.event.title === '+1 讀經' && r.event.desc.startsWith('- 帶'), r.event);
for (const [s, n, i] of res) console.log(s, n, i);
console.log(res.filter(x => x[0] === 'FAIL').length + ' FAIL / ' + res.length);
