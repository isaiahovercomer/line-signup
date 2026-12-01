const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx = vm.createContext({console});
vm.runInContext(fs.readFileSync('Code.gs', 'utf8'), ctx);
const run = code => vm.runInContext(code, ctx);
assert.equal(run("sheetText('=IMPORTXML(1)')"), "'=IMPORTXML(1)");
assert.equal(run("sheetText('+123')"), "'+123");
assert.equal(run("sheetText('hello')"), 'hello');
assert.equal(run("totalPeople({questions:[{q:'同行人數'}]}, [[2], [1]])"), 5);
assert.throws(() => run("assertCapacity({capacity:2,questions:[{q:'同行人數'}]}, [], ['2'])"), /名額/);
assert.doesNotThrow(() => run("assertCapacity({capacity:3,questions:[{q:'同行人數'}]}, [], ['2'])"));
assert.throws(() => run("assertVersion('old','new')"), /更新/);
console.log('audit: 7 assertions passed');
// Exercise the actual request paths with in-memory Apps Script stand-ins.
run(`
var writes = [];
var roster = [['姓名','手機','LINE userId','LINE名稱'], ['王小明','0912345678','','']];
withLock = f => f();
getEvent = () => ({id:'E1', open:true, capacity:3, questions:[{q:'同行人數', options:[]}], deadline:''});
parseTime = () => null;
logOf = () => [];
sheet = name => ({getDataRange: () => ({getValues: () => roster}), getRange: () => ({setValue: v => writes.push(v), setValues: v => writes.push(v), setNumberFormat: () => {}}), appendRow: v => writes.push(v), getLastRow: () => roster.length});
`);
assert.equal(run("bind({userId:'U123',displayName:'A'}, 'E1', '王小明', '0912345678').status"), 'approval_required');
assert.equal(run('writes.length'), 0);
run("roster[1][2] = 'U123'");
assert.throws(() => run("register({userId:'U123',displayName:'A'}, 'E1', ['3'])"), /名額/);
assert.equal(run("register({userId:'U123',displayName:'A'}, 'E1', ['2']).status"), 'registered');
run(`
cleanEventInput = () => ({title:'a',questions:[],plan:null});
findEventRow = () => ({index:2,row:Array(19).fill('').concat(['changed'])});
`);
assert.throws(() => run("updateEvent('E1',{version:'old'})"), /更新/);
console.log('integration: 5 assertions passed');
