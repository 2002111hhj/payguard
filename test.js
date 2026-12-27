// Run: node test.js
const assert = require('assert');
const PG = require('./payguard.js');
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('ok -', name); }

const expected = {
  'legit-1': 'Looks consistent',
  'legit-2': 'Looks consistent',
  'attack-lookalike': 'Do not pay yet',
  'attack-replyto': 'Do not pay yet',
  'attack-thread': 'Do not pay yet',
  'attack-exec': 'Do not pay yet'
};
PG.SAMPLES.forEach(s => check('sample ' + s.id + ' -> ' + expected[s.id], () => {
  assert.strictEqual(PG.analyzeSample(s).verdict, expected[s.id]);
}));

check('hard gate: account change alone stops payment even when everything else matches', () => {
  const r = PG.analyzeSample(PG.SAMPLES.find(s => s.id === 'attack-thread'));
  const stops = r.signals.filter(x => x.severity === 'stop');
  assert.strictEqual(stops.length, 1);
  assert.strictEqual(stops[0].code, 'account-changed');
});
check('lookalike domain detected', () => {
  const r = PG.analyzeSample(PG.SAMPLES.find(s => s.id === 'attack-lookalike'));
  assert.ok(r.signals.some(x => x.code === 'domain-lookalike'));
});
check('reply-to trap detected', () => {
  const r = PG.analyzeSample(PG.SAMPLES.find(s => s.id === 'attack-replyto'));
  assert.ok(r.signals.some(x => x.code === 'reply-to-mismatch'));
});
check('empty input does not crash and does not pass silently', () => {
  const r = PG.analyze(PG.parseEmail(''), PG.VENDORS[0]);
  assert.notStrictEqual(r.verdict, 'Looks consistent');
});
check('unknown vendor path', () => {
  const r = PG.analyze(PG.parseEmail('From: a@nowhere.example\n\nPay $100'), null);
  assert.strictEqual(r.verdict, 'Check before paying');
});
check('failed SPF in headers is a stop', () => {
  const raw = 'From: Dana <dana@meridian-supply.com>\nAuthentication-Results: spf=fail\n\nInvoice MS-1 total $3,000.00 to account ending 4417.';
  const r = PG.analyze(PG.parseEmail(raw), PG.VENDORS[0]);
  assert.ok(r.signals.some(x => x.code === 'auth-spf' && x.severity === 'stop'));
});
check('amount outlier is a check, not a stop', () => {
  const raw = 'From: Dana <dana@meridian-supply.com>\n\nInvoice MS-3000 total $20,000.00 to account ending 4417.';
  const r = PG.analyze(PG.parseEmail(raw), PG.VENDORS[0]);
  assert.strictEqual(r.verdict, 'Check before paying');
});
check('levenshtein basics', () => {
  assert.strictEqual(PG.levenshtein('meridian-supply.com', 'meridian-supply.co'), 1);
  assert.strictEqual(PG.levenshtein('abc', 'abc'), 0);
});
console.log('\n' + passed + ' tests passed');
