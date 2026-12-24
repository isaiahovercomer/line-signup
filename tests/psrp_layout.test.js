// 訓練人數回報：用統計表實際的版面（值、公式、合併儲存格）測試後端的版面解析
// 用法：node tests/psrp_layout.test.js <Sheets API spreadsheets.get 的 JSON（含 formattedValue、userEnteredValue、merges）>…
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(__dirname + '/../Code.gs', 'utf8');
const ctx = { console }; vm.createContext(ctx); vm.runInContext(code + '\nthis.layoutFrom = PSRP.layoutFrom; this.cleanCount = PSRP.cleanCount; this.cleanVenue = PSRP.cleanVenue; this.safeText = PSRP.safeText;', ctx);
const colName = n => { let s = ''; n++; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
function load(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  return j.content.sheets.map(s => {
    const rows = s.data[0].rowData || [];
    const C = Math.max(...rows.map(r => (r.values || []).length), 0);
    const V = rows.map(r => Array.from({ length: C }, (_, c) => { const v = (r.values || [])[c] || {}; return v.formattedValue != null ? String(v.formattedValue) : ''; }));
    const F = rows.map(r => Array.from({ length: C }, (_, c) => { const u = ((r.values || [])[c] || {}).userEnteredValue || {}; return u.formulaValue || ''; }));
    const merges = (s.merges || []).map(m => [m.startRowIndex, m.startColumnIndex, m.endRowIndex - m.startRowIndex, m.endColumnIndex - m.startColumnIndex]);
    return { title: s.properties.title, V, F, merges };
  });
}
let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log('  ✗ ' + msg); } };
for (const file of process.argv.slice(2)) for (const s of load(file)) {
  const L = ctx.layoutFrom(s.V, s.F, s.merges, s.title);
  console.log(`\n== ${s.title} ｜ ${L.title} ｜ ${L.units.length} 班 × ${L.districts.length} 區`);
  console.log('區：' + L.districts.join(' '));
  L.units.forEach(u => console.log(`  ${u.date || '（無日期）'}  ${u.lesson} ｜ ${u.cls}  → ` + u.fields.map(f => `${f.name}@${colName(f.col)}`).join(' ') + `  列 ${u.rows[L.districts[0]] + 1}–${u.rows[L.districts[L.districts.length - 1]] + 1}`));
  // 每個要寫入的格子都不能是公式，而且那一列的區名要對得上
  L.units.forEach(u => Object.keys(u.rows).forEach(d => u.fields.forEach(f => {
    ok(!s.F[u.rows[d]][f.col], `${u.key} ${d} ${f.name} 是公式格 ${colName(f.col)}${u.rows[d] + 1}`);
    ok(s.V[u.rows[d]].some((x, c) => c < 4 && x.trim() === d), `${u.key} ${d} 列對不上`);
  })));
  ok(L.districts.length === 10, '應該有 10 區，實際 ' + L.districts.length);
  ok(L.units.every(u => u.date), '有班沒有日期');
  if (s.title === '2026十二月訓練禱研背講') {
    ok(L.units.length === 16, '應該有 16 班，實際 ' + L.units.length);
    ok(L.units.every(u => u.fields.map(f => f.name).join() === '社區,青職,兒童家長'), '每班應該是 社區、青職、兒童家長');
    const want = { '第一篇｜夜間班（12/29）': ['E', 'F', 'G', 6, '2026-12-29'], '第三篇｜日間班（1/1）': ['X', 'Y', 'Z', 6, '2027-01-01'], '第七、八篇｜週末班（1/3）': ['AH', 'AI', 'AJ', 6, '2027-01-03'], '第十二篇｜日間班（1/8）': ['AF', 'AG', 'AH', 22, '2027-01-08'] };
    Object.keys(want).forEach(k => { const u = L.units.find(x => x.key === k); ok(!!u, '找不到 ' + k); if (!u) return;
      ok(u.fields.map(f => colName(f.col)).join() === want[k].slice(0, 3).join(), `${k} 欄位位置 ${u.fields.map(f => colName(f.col))}`);
      ok(u.rows['南一'] + 1 === want[k][3], `${k} 南一應在第 ${want[k][3]} 列，實際 ${u.rows['南一'] + 1}`); ok(u.date === want[k][4], `${k} 日期 ${u.date}`); });
  }
}
// 小工具
ok(ctx.cleanCount('１２') === 12 && ctx.cleanCount('') === 0 && ctx.cleanCount('-5') === 5 && ctx.cleanCount('3.7') === 37 && ctx.cleanCount('abc') === 0 && ctx.cleanCount(99999) === 9999, 'cleanCount');
ok(ctx.cleanVenue('  =九會所　') === '九會所' && ctx.cleanVenue('９會所') === '9會所', 'cleanVenue');
ok(ctx.safeText('=HYPERLINK(1)') === "'=HYPERLINK(1)", 'safeText');
console.log(fail ? `\n${fail} 項不符` : '\n全部通過');
process.exit(fail ? 1 : 0);
