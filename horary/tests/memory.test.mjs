// What the app learns from charts that came out right or wrong, in figures and in words, with invented charts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEphemeris } from '../app/js/ephemeris.js';
import { createDesk } from '../app/js/desk.js';
import { openMemoryStore } from '../app/js/store.js';
import { balance, calibration, judgeWeights, lensRecord, reliability, trackRecord, weigher } from '../app/js/learn.js';
import { applyReview, awaiting, cleanReview, emptyMemory, forgetChart, recall, rulesNow, settledOnly, tallyCharts } from '../app/js/memory.js';
import { confidence } from '../app/js/confidence.js';
import { topicById } from '../app/js/topics.js';
import { sideWords } from '../app/js/voice.js';
import { createStandIn, standInPlatform } from './standin.mjs';

const eph = await loadEphemeris(readFileSync(new URL('../app/data/swisseph3.wasm', import.meta.url))), MONTREAL = { jd: 2461399.388887512, lat: 45.5088, lon: -73.5878 };
const input = (question, i = 0, topic = 'job_get') => ({ question, background: '', topic, ctx: { subject: 1 }, moment: { ...MONTREAL, jd: MONTREAL.jd + i * 3.21 }, clock: 'America/Toronto', whenText: `day ${i}`, place: 'Montreal' });
const deskWith = (platform, store = openMemoryStore()) => { const desk = createDesk({ platform, eph, store, rest: () => null, wait: 1 }); desk.start(); return desk; };
let seed = 11; const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const chart = (i, testimonies, actual, more = {}) => { const score = testimonies.reduce((s, [, p]) => s + p, 0), answer = score > 0 ? 'yes' : 'no'; return { id: `c${i}`, topic: 'job_get', question: `Question ${i}`, whenText: `day ${i}`, answer, ruleAnswer: answer, confidence: 60, actual, outcome: actual === 'partly' ? 'partly' : actual === answer ? 'right' : 'wrong', testimonies: testimonies.map(([id, points]) => ({ id, points, text: `Testimony ${id}.` })), settledAt: `2026-01-${String(1 + (i % 28)).padStart(2, '0')}`, moment: { ms: 0 }, ctx: {}, ...more }; };

test('testimonies that keep pointing the wrong way lose weight, and one chart changes little', () => {
  const one = reliability([chart(1, [['a', 3], ['b', -1]], 'no')]); assert.ok(one.get('a').weight < 1 && one.get('a').weight > 0.8, `${one.get('a').weight}`); assert.ok(one.get('b').weight > 1 && one.get('b').weight < 1.15);
  const many = Array.from({ length: 60 }, (_, i) => { const yes = i % 2 === 0, good = chance() < 0.85 ? 1 : -1, poor = chance() < 0.4 ? 1 : -1, s = yes ? 1 : -1; return chart(i, [['good', 2 * s * good], ['poor', 2 * s * poor], ['still', 0.4 * s]], yes ? 'yes' : 'no'); }), table = reliability(many), w = weigher(table);
  assert.ok(w('good') > 1.2 && w('poor') < 0.8, `${w('good')} ${w('poor')}`); for (const r of table.values()) assert.ok(r.weight >= 0.35 && r.weight <= 1.8); assert.equal(w('never seen'), 1); assert.deepEqual([table.get('still').hits, table.get('still').total], [60, 60]);
  // Weights that were already in force are taken out first, so a testimony is not punished twice.
  const plain = [chart(1, [['a', 3]], 'no')], weighted = [chart(1, [['a', 1.5]], 'no', { weights: { a: 0.5 } })]; assert.equal(reliability(plain).get('a').weight, reliability(weighted).get('a').weight);
});
test('learning brings more right answers where rules differ, and does no harm where they do not', () => {
  const run = (spread) => {
    const truth = Array.from({ length: 24 }, () => 0.62 + (chance() - 0.5) * 2 * spread), make = (i) => { const yes = chance() < 0.5, s = yes ? 1 : -1; return chart(i, truth.map((p, k) => [`t${k}`, chance() < 0.4 ? (1 + (k % 4)) * s * (chance() < p ? 1 : -1) : 0]).filter(([, x]) => x), yes ? 'yes' : 'no'); };
    let before = 0, after = 0, n = 0; for (let round = 0; round < 12; round++) { const w = weigher(reliability(Array.from({ length: 80 }, (_, i) => make(i)))); for (let k = 0; k < 250; k++) { const c = make(k), want = c.actual === 'yes' ? 1 : -1, sum = (f) => Math.sign(c.testimonies.reduce((s, t) => s + t.points * f(t.id), 0)); n++; if (sum(() => 1) === want) before++; if (sum(w) === want) after++; } } return (after - before) / n;
  };
  const gain = run(0.3), none = run(0); assert.ok(gain > 0.03, `gain ${gain}`); assert.ok(none > -0.02, `none ${none}`);
});
test('confidence rises with a good record and falls with a bad one, for this kind of question first', () => {
  const list = (right, wrong, topic = 'job_get') => [...Array.from({ length: right }, (_, i) => chart(i, [['a', 1]], 'yes', { topic })), ...Array.from({ length: wrong }, (_, i) => chart(100 + i, [['a', 1]], 'no', { topic }))], f = (r, w, t) => trackRecord(list(r, w, t), 'job_get').factor;
  assert.equal(trackRecord([], 'job_get').factor, 1); assert.ok(f(1, 0) > 1 && f(1, 0) < 1.05); assert.ok(f(0, 1) < 1 && f(0, 1) > 0.9); assert.ok(f(20, 0) > 1.2 && f(6, 0) < 1.2); assert.ok(f(0, 10) < 0.75); assert.ok(f(20, 0, 'lost') < f(20, 0), 'other kinds count for less'); assert.ok(f(400, 0) <= 1.4 && f(0, 400) >= 0.5);
  const result = { topic: { sides: sideWords(topicById('job_get')) }, score: 4, answer: 'yes', agreement: 1, cautions: [], lenses: [{ counted: true, score: 4 }], testimonies: [] }, v = (records) => confidence(result, { steady: { same: 4, total: 4, runs: [] }, track: trackRecord(records, 'job_get') }).value; assert.ok(v(list(20, 0)) > v([]) && v([]) > v(list(3, 9)));
  const bands = calibration([chart(1, [['a', 1]], 'yes', { confidence: 60 }), chart(2, [['a', 1]], 'no', { confidence: 60 }), chart(3, [['a', 1]], 'yes', { confidence: 90 })]); assert.deepEqual(bands.map((b) => [b.right, b.total]), [[0, 0], [0, 0], [1, 2], [0, 0], [1, 1]]);
});
test('whoever has been right more often is followed more: rules or reading, each judge, each method', () => {
  const read = (answer, judges) => ({ reading: { answer, judges, audit: { answer } } }), J = (a, b, c) => [{ id: 'A', answer: a }, { id: 'B', answer: b }, { id: 'C', answer: c }], charts = Array.from({ length: 14 }, (_, i) => chart(i, [['a', -1]], 'yes', { ...read('yes', J('yes', 'no', 'yes')), lenses: [{ id: 'lilly', score: 3 }, { id: 'frawley', score: -2 }, { id: 'warnock', score: 0.1 }] }));
  assert.equal(balance([]).share, 0.6); const b = balance(charts); assert.ok(b.share > 0.75 && b.share <= 0.85); assert.deepEqual([b.reading.right, b.rules.right, b.rules.total], [14, 0, 14]); const w = judgeWeights(charts); assert.ok(w.A.weight > 1.3 && w.B.weight < 0.7 && w.audit.weight > 1.3); assert.deepEqual(lensRecord(charts, ['lilly', 'frawley', 'warnock']), { lilly: { right: 14, total: 14 }, frawley: { right: 0, total: 14 }, warnock: { right: 0, total: 0 } });
});

test('working rules gather evidence, are given up when they fail, and lose it when a chart goes', () => {
  const charts = [1, 2, 3, 4].map((i) => chart(i, [['a', 1]], 'yes')), rule = 'When a third planet reaches the second ruler first, the matter goes to somebody else.'; let m = emptyMemory(); const teach = (i, ...rules) => { m = applyReview(m, { rules }, charts[i - 1], `t${i}`); };
  teach(1, { id: '', does: 'new', text: rule, group: 'Work' }); assert.deepEqual([m.rules[0].id, m.rules[0].held], ['M1', ['c1']]); teach(2, { id: 'M1', does: 'held', text: '' }); assert.equal(rulesNow(m, charts)[0].state, 'proven'); assert.equal(m.rules[0].text, rule);
  teach(3, { id: 'M1', does: 'failed', text: 'x' }); assert.equal(m.rules[0].text, rule, 'a failure does not reword it'); assert.equal(rulesNow(m, charts)[0].state, 'mixed'); teach(4, { id: 'M1', does: 'failed' }); m = forgetChart(m, 'c2'); assert.equal(rulesNow(m, charts)[0].state, 'given up'); assert.ok(!recall({ charts, memory: m, record: { id: 'x', topic: 'job_get' } }).memory.includes(rule));
  teach(3, { id: 'M1', does: 'held' }); assert.deepEqual([m.rules[0].held, m.rules[0].failed], [['c1', 'c3'], ['c4']], 'a chart that is settled again counts once'); assert.equal(rulesNow(m, charts.filter((c) => c.id !== 'c1' && c.id !== 'c3'))[0].state, 'given up'); assert.equal(rulesNow(m, [{ ...charts[0], aside: { why: 'yours' } }]).length, 0); m = forgetChart(forgetChart(forgetChart(m, 'c1'), 'c3'), 'c4'); assert.equal(m.rules.length, 0);
  for (let i = 0; i < 90; i++) m = applyReview(m, { rules: [{ id: '', does: 'new', text: `Rule number ${i} about something that can be tested.`, group: 'any' }] }, chart(i, [['a', 1]], 'yes'), `t${String(i).padStart(3, '0')}`); assert.equal(m.rules.length, 60); assert.equal(m.rules.at(-1).id, 'M91');
});
test('what Claude writes about an outcome is held to its form', () => {
  const rows = [{ id: 'F3' }, { id: 'R2' }], rules = [{ id: 'M4', held: ['a'], failed: [] }], out = cleanReview({ lesson: 'Look \u2014 twice.', held: [{ text: 'So.', facts: ['F3', 'F77'] }, 'Bare words.'], rules: [{ id: 'M4', does: 'new', text: 'Better words for the same thing.', group: 'Work' }, { id: 'M4', does: 'failed' }, { id: 'M99', does: 'held', text: 'unknown' }, { id: '', does: 'new', text: 'short' }, ...Array.from({ length: 5 }, (_, i) => ({ id: '', does: 'new', text: `A new rule with enough words, number ${i}.`, group: 'nonsense' }))] }, rows, rules);
  assert.equal(out.lesson, 'Look, twice.'); assert.deepEqual(out.held, [{ text: 'So.', facts: ['F3'] }, { text: 'Bare words.', facts: [] }]); assert.deepEqual(out.rules.map((r) => [r.id, r.does, r.group]), [['M4', 'held', 'Work'], ['', 'new', 'any'], ['', 'new', 'any']]);
});
test('every settled chart reaches the next reading: the closest in full, all others in a line, the rest counted', () => {
  const same = Array.from({ length: 8 }, (_, i) => chart(i, [['a', 2], ['b', -1]], i % 2 ? 'yes' : 'no', { story: `Story ${i}.`, lesson: `Lesson ${i}.` })), other = Array.from({ length: 30 }, (_, i) => chart(100 + i, [['z', 2]], 'yes', { topic: 'lost', lesson: `Where it lay ${i}.` })), charts = [...same, ...other, chart(500, [['a', 2]], 'yes', { aside: { why: 'corrected' }, question: 'Put aside' }), { ...chart(501, [['a', 2]], null), actual: null, outcome: null, question: 'Still open' }], ask = { id: 'new', topic: 'job_get' }, testimonies = [{ id: 'a', points: 2, text: 'Testimony a.' }, { id: 'b', points: -1, text: 'Testimony b.' }];
  assert.equal(settledOnly(charts).length, 38); const r = recall({ charts, memory: emptyMemory(), record: ask, testimonies, table: reliability(settledOnly(charts)) }); assert.deepEqual(r.used, { charts: 38, told: 38, rules: 0 }); for (const c of [...same, ...other]) assert.ok(r.memory.includes(c.question), c.question); assert.doesNotMatch(r.memory, /Put aside|Still open/); assert.match(r.memory, /Story \d\.[^]*Lesson: Lesson \d\./); assert.match(r.memory, /\d of 8: Testimony a\./); assert.match(r.record, /38 charts with a known outcome: 34 right, 4 wrong/); assert.match(r.record, /Of this kind \(Work\): 4 of 8/);
  const small = recall({ charts, memory: emptyMemory(), record: ask, testimonies, limit: 3500 }); assert.ok(small.memory.length < 4200); assert.match(small.memory, /and \d+ more charts, counted in the figures only/); assert.ok(small.used.told < 38); assert.equal(recall({ charts: [], memory: emptyMemory(), record: ask }).memory, ''); const t = tallyCharts(charts); assert.deepEqual([t.total, t.right, t.wrong], [38, 34, 4]); assert.deepEqual(t.kinds.map((k) => [k.group, k.right, k.total]), [['Work', 4, 8], ['Lost', 30, 30]]);
});
test('charts whose time has passed ask for their outcome', () => {
  const day = 86400000, now = Date.UTC(2026, 5, 1), open = (i, days, more = {}) => ({ ...chart(i, [['a', 1]], null), actual: null, outcome: null, moment: { ms: now - days * day }, ...more }), list = [open(1, 50), open(2, 40), open(3, 40, { timings: [{ days: 20 }] }), open(4, 40, { ctx: { limit: '2026-05-20' } }), open(5, 400, { ctx: { limit: '2026-07-20' } }), open(6, 90, { aside: { why: 'yours' } }), chart(7, [['a', 1]], 'yes')]; assert.deepEqual(awaiting(list, now).map((x) => x.record.id).sort(), ['c1', 'c3', 'c4']);
});

test('an outcome is recorded, its lesson is written, and the next reading is told of it', async () => {
  const S = createStandIn(), store = openMemoryStore(), desk = deskWith(standInPlatform(S), store), cast = async (q, i) => { const { record, saving } = await desk.cast(input(q, i)); await saving; return record.id; }, a = await cast('Will I get the first post?', 0), b = await cast('Will I get the second post?', 1), c = await cast('Will I get the third post?', 0);
  const wrong = (id) => (desk.find(id).answer === 'yes' ? 'no' : 'yes'); assert.equal(await desk.settle(a, { actual: wrong(a), story: 'They took somebody else.' }), undefined); const r = desk.find(a); assert.equal(r.outcome, 'wrong'); assert.match(r.lesson, /carried over by a third planet/); assert.ok(r.review.held.length && r.review.misled.length && r.review.missed.length); assert.equal(desk.state.memory.rules.length, 1); assert.deepEqual((await store.get('settings', 'memory')).rules[0].held, [a]); assert.match(S.log.at(-1).text, /They took somebody else\./);
  await desk.settle(b, { actual: desk.find(b).answer === 'unclear' ? 'yes' : desk.find(b).answer }); assert.match(S.log.at(-1).text, /M1 \(held 1, failed 0; any\)/); const L = desk.learned(); assert.deepEqual([L.tally.total, L.rules[0].held.length], [2, 2]); const past = desk.memoryFor(desk.find(c)); assert.match(past.memory, /Will I get the first post\?[^]*They took somebody else\./); assert.match(past.memory, /M1 \(held 2, failed 0/); assert.match(past.record, /2 charts with a known outcome/); assert.doesNotMatch(past.memory, /third post/);
  // A corrected outcome replaces the old evidence, a removed chart takes its own along.
  await desk.unsettle(a); assert.equal(desk.find(a).lesson, ''); assert.deepEqual(desk.state.memory.rules.map((x) => x.held), [[b], [b]].slice(0, desk.state.memory.rules.length)); await desk.remove(b); assert.equal(desk.state.memory.rules.length, 0); assert.equal(desk.learned().tally.total, 0);
});
test('without Claude, or when it fails, the outcome still counts', async () => {
  const off = deskWith({ hosted: false }), { record, saving } = await off.cast(input('Will I get the post?')); await saving; await off.settle(record.id, { actual: 'no' }); assert.equal(off.learned().tally.total, 1); const S = createStandIn({ slip: () => { throw { code: 'rate_limited', reason: 'usage_limit' }; } }), desk = deskWith(standInPlatform(S)), two = await desk.cast(input('Will I get the post?')); await two.saving; const trouble = await desk.settle(two.record.id, { actual: 'yes' }); assert.equal(trouble.code, 'rate_limited'); assert.ok(desk.find(two.record.id).outcome); assert.equal(desk.learned().tally.total, 1);
});
