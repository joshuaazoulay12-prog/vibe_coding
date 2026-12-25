// The moment of the question: seconds, what hangs on them, last days read from the words, and charts put right afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEphemeris } from '../app/js/ephemeris.js';
import { castChart, formatPosition } from '../app/js/chart.js';
import { steadiness } from '../app/js/confidence.js';
import { deadlineIn, deadlineOf, daysUntil, takesDeadline, withDeadline } from '../app/js/deadline.js';
import { createDesk } from '../app/js/desk.js';
import { edges, edgeWords, spell } from '../app/js/edges.js';
import { factSheet } from '../app/js/facts.js';
import { asksWhen, contextFor, guessTopic } from '../app/js/guess.js';
import { judge } from '../app/js/judge.js';
import { cleanKind, kindPrompt } from '../app/js/reader.js';
import { norm180 } from '../app/js/sky.js';
import { openMemoryStore } from '../app/js/store.js';
import { formatWhen, instantToJd, isSharp, partOfDay, toJulianDay, wallClock, whenAsked } from '../app/js/time.js';
import { TOPICS, topicById } from '../app/js/topics.js';

const eph = await loadEphemeris(readFileSync(new URL('../app/data/swisseph3.wasm', import.meta.url)));
const HERE = { lat: 45.5088, lon: -73.5878 }, asked = { year: 2026, month: 11, day: 3 }; // a Tuesday
const clock = (time) => toJulianDay(eph, { year: 2026, month: 11, day: 3, ...time }, { mode: 'zone', zone: 'America/Toronto' });

test('a second is a second: in the time, the houses and the planets', () => {
  const a = clock({ hour: 16, minute: 7, second: 0 }), b = clock({ hour: 16, minute: 7, second: 41 }); assert.ok(Math.abs((b.jd - a.jd) * 86400 - 41) < 1e-3); assert.equal(b.ms - a.ms, 41000);
  const one = castChart(eph, { jd: a.jd, ...HERE }), two = castChart(eph, { jd: b.jd, ...HERE }), moved = (x, y) => norm180(y - x) * 3600;
  assert.ok(Math.abs(moved(one.asc, two.asc) - (((one.ascSpeed + two.ascSpeed) / 2) * 3600 * 41) / 86400) < 0.05, 'the Ascendant moves as fast as its speed says'); assert.ok(moved(one.asc, two.asc) > 300); assert.ok(Math.abs(moved(one.planets.Moon.lon, two.planets.Moon.lon) - (one.planets.Moon.speed * 3600 * 41) / 86400) < 0.05);
  assert.notEqual(formatPosition(one.asc, true), formatPosition(two.asc, true)); assert.match(formatPosition(one.asc, true), /^\d+\u00B0\d\d\u2032\d\d\u2033 \w+$/);
});

test('"right now" and a typed time give the same moment to the second', () => {
  const typed = clock({ hour: 16, minute: 7, second: 41 }), now = instantToJd(eph, Date.UTC(2026, 10, 3, 21, 7, 41)); assert.ok(Math.abs(typed.jd - now) * 86400 < 1e-3); assert.deepEqual(wallClock(typed.ms, 'America/Toronto'), { year: 2026, month: 11, day: 3, hour: 16, minute: 7, second: 41 }); assert.equal(wallClock(typed.ms, 330).hour, 2);
  assert.equal(formatWhen(typed.ms / 86400000 + 2440587.5, 'America/Toronto', { seconds: true }), 'Nov 3, 2026, 4:07:41 PM'); assert.deepEqual([0, 9, 15, 20, 23].map(partOfDay), ['in the night', 'in the morning', 'in the afternoon', 'in the evening', 'late at night']);
});

test('older charts tell whether their seconds were known', () => {
  const at = (second) => ({ moment: { jd: clock({ hour: 9, minute: 30, second }).jd } }); assert.equal(isSharp(at(0)), false); assert.equal(isSharp(at(27)), true); assert.equal(isSharp({ ...at(0), sharp: true }), true); assert.equal(isSharp({ ...at(27), sharp: false }), false);
  const r = { ...at(27), clock: 'America/Toronto', sharp: true }; r.moment.ms = Date.UTC(2026, 10, 3, 14, 30, 27); assert.equal(whenAsked(r), 'Nov 3, 2026, 9:30:27 AM');
});

test('what changes with the clock is found to the second, and is really so', () => {
  let cusps = 0, houses = 0; const ord = (n) => new RegExp(`\\b${n}(?:st|nd|rd|th) house`);
  for (let i = 0; i < 24; i++) {
    const m = { jd: 2461347.3 + i * 0.437, ...HERE }, c = castChart(eph, m), list = edges(eph, c, { houses: [1, 7], rulers: ['Moon'] }); assert.ok(list.every((e, k) => Math.abs(e.seconds) <= 600 && (!k || Math.abs(e.seconds) >= Math.abs(list[k - 1].seconds))));
    for (const e of list) {
      const dir = Math.sign(e.seconds), after = castChart(eph, { ...m, jd: m.jd + e.seconds / 86400 }), before = castChart(eph, { ...m, jd: m.jd + (e.seconds - 2 * dir) / 86400 }), sign = (x, k) => Math.floor(x.cusps[k] / 30), house = (x) => (x.planets[e.planet] ?? x.nodes[e.planet]).house;
      if (e.what === 'cusp') { cusps++; assert.notEqual(sign(after, e.house), sign(c, e.house), edgeWords(e)); assert.equal(sign(before, e.house), sign(c, e.house), edgeWords(e)); assert.match(e.text, ord(e.house)); } else if (e.what === 'house') { houses++; assert.notEqual(house(after), house(before), edgeWords(e)); assert.match(e.text, ord(house(after))); }
    }
  }
  assert.ok(cusps > 15 && houses > 15, `${cusps} cusps and ${houses} houses looked at`); assert.equal(spell(200), '3 minutes 20 seconds'); assert.equal(spell(-61), '1 minute 1 second'); assert.equal(spell(0), '0 seconds');
});

test('the re-casts are as fine as the time that was given', async () => {
  const m = { jd: clock({ hour: 16, minute: 7, second: 41 }).jd, ...HERE }, ctx = { subject: 1 }, r = judge(eph, m, 'job_get', ctx), seconds = async (sharp) => (await steadiness(eph, m, 'job_get', ctx, r, undefined, sharp)).runs.map((x) => x.seconds);
  assert.deepEqual(await seconds(true), [-60, -30, -15, 15, 30, 60]); assert.deepEqual(await seconds(false), [-240, -120, -60, 60, 120, 240]);
  const sheet = factSheet(r, { question: 'Will I get the post?', whenText: 'x', placeText: 'y', ...HERE, zone: 'America/Toronto', sharp: true, deadline: '2027-01-31', eph }); assert.match(sheet, /known to the second/); assert.match(sheet, /COUNTS IF IT HAPPENS BY: 2027-01-31/); assert.match(sheet, /IF THE CLOCK WERE A LITTLE OFF/); assert.match(sheet, /1st: \d+\u00B0\d\d\u2032\d\d\u2033/);
});

test('a last day is read from the words', () => {
  for (const [question, want] of [
    ['Will I still be living in Peru on June 10th, 2027?', '2027-06-10'], ['Will I be working at the bakery by October 9th, 2027?', '2027-10-09'], ['Will I be working at the bakery within the next 5 months?', '2027-04-03'], ['Will I get the job by the end of January?', '2027-01-31'], ['Will I get the job before March?', '2027-02-28'], ['Will I get the job before March 5?', '2027-03-04'],
    ['Will I get the job I applied for in March?', null], ['Will I get the job I interviewed for on November 12?', null], ['Will he call me by Friday?', '2026-11-06'], ['Will he call me next Friday?', '2026-11-13'], ['Will he call me on Friday?', null], ['Will he call me today?', '2026-11-03'], ['Will he call me tomorrow?', '2026-11-04'], ['Will I get paid this week?', '2026-11-08'],
    ['Will I marry in 2027?', '2027-12-31'], ['Will I marry before 2028?', '2027-12-31'], ['Will I marry this year?', '2026-12-31'], ['Will I marry next year?', '2027-12-31'], ['Will I marry in the next two years?', '2028-11-03'], ['Will I sell my house within a month?', '2026-12-03'], ['Will I sell my house by 31 March 2027?', '2027-03-31'], ['Will I sell my house by the 31st of March?', '2027-03-31'],
    ['Will I sell my house by 3/31/2027?', '2027-03-31'], ['Will I sell my house by 3/4/2027?', null], ['Will I sell my house by 2027-03-04?', '2027-03-04'], ['Will I sell my house by Christmas?', '2026-12-25'], ['Will I sell my house by Easter?', '2027-03-28'], ['Will I sell my house by New Year?', '2027-01-01'], ['Will I sell my house soon?', null], ['Will I sell my house?', null], ['When will I sell my house?', null],
    ['Will I sell 2 houses in 3 months?', '2027-02-03'], ['Will my flight on March 3 go well?', null], ['Will I win my match on Saturday?', null], ['Will I find my ring in the next few days?', null], ['Will I get the job in less than six weeks?', '2026-12-15'], ['May I get the job?', null], ['Will I get the job in May?', '2027-05-31'], ['Will the money come in 10 days?', '2026-11-13'], ['Will the money come 10 days from now?', '2026-11-13'],
    ['Will I get my money back after January 5?', null], ['Will I still be here on 29 February 2028?', '2028-02-29'], ['Will I still be here on February 30?', null], ['Will I get the job by Jan 5th or by Feb 1st?', '2027-02-01'], ['Will I meet someone between now and the end of 2027?', '2027-12-31'], ['Will I be married by 2030?', '2030-12-31'], ['Will he pay me the 500 he owes me by the 5th of January?', '2027-01-05'], ['Will she reply within 24 days?', '2026-11-27'],
    ['Will I keep my job until the end of the year?', null], ['Will I move out during the next 18 months?', '2028-05-03'],
  ]) assert.equal(deadlineIn(question, guessTopic(question), asked)?.date ?? null, want, question);
  for (const t of TOPICS) if (!takesDeadline(t)) assert.equal(deadlineIn('Will it be so by January 5th?', t.id, asked), null, t.id);
});

test('a last day ends with its last second on the clock of the question, and can be set, changed and cleared', () => {
  const m = clock({ hour: 23, minute: 59, second: 0 }); assert.ok(Math.abs(daysUntil('2026-11-03', m.jd, m.offset) * 86400 - 59) < 1); assert.ok(daysUntil('2026-11-02', m.jd, m.offset) < 0);
  const ctx = withDeadline({ subject: 1 }, '2026-11-13', 'words', m.jd, m.offset); assert.equal(ctx.limitBy, 'words'); assert.equal(ctx.limitDays, 10); assert.deepEqual(withDeadline(ctx, null), { subject: 1 }); assert.equal(deadlineOf({ ctx, moment: m, offset: m.offset }), '2026-11-13'); assert.equal(deadlineOf({ ctx: { limitDays: 10 }, moment: m, offset: m.offset }), '2026-11-13'); assert.equal(deadlineOf({ ctx: {} }), null);
  const v = cleanKind({ kind: 'job_get', person: 1, deadline: '2027-01-31', when: true }); assert.equal(v.limit, '2027-01-31'); assert.equal(v.when, true); assert.equal(cleanKind({ kind: 'job_get', person: 1, deadline: '' }).limit, ''); assert.equal(cleanKind({ kind: 'job_get', person: 1 }).limit, undefined); assert.match(kindPrompt({ question: 'x', today: 'Tuesday, November 3, 2026' }), /asked on Tuesday, November 3, 2026/);
});

test('"when" is only asked where the thing is taken for granted', () => {
  for (const q of ['When will my parcel come?', 'When will I get married?', 'How soon will he call?', 'How long until I hear from them?', 'How long will it take to sell my house?', 'On what day will the baby be born?', 'In what month will I move?', 'How many weeks until the visa comes?', 'Tell me, when will I be paid?']) assert.ok(asksWhen(q), q);
  for (const q of ['Will it come, and when?', 'Will I get the job when I finish school?', 'When I finish school will I get the job?', 'Will he call when he is back?', 'How long is the river?', 'Will my ex come back?']) assert.ok(!asksWhen(q), q);
  assert.equal(contextFor('When will I be paid?', 'wage', { subject: 1 }).when, true); assert.equal(contextFor('Will I be paid?', 'wage', { subject: 1 }).when, undefined);
});

test('the last day: by hand first, then Claude, then the words', async () => {
  const desk = (reply) => createDesk({ platform: { hosted: true, ask: async () => { if (!reply) throw Object.assign(new Error('no'), { code: 'upstream_error' }); return { text: JSON.stringify(reply) }; }, limits: async () => ({ claude: true, images: 0, webSearch: false, bytes: 262144 }) }, eph, store: openMemoryStore(), rest: () => null, wait: 1 }), m = clock({ hour: 16, minute: 7, second: 41 });
  const ask = { question: 'Will I be working at the bakery by October 9th, 2027?', asked, jd: m.jd, offset: m.offset }, kind = { kind: 'job_get', person: 1, asked: 'straight' }, limit = async (reply, pick) => { const { ctx } = await desk(reply).decide({ ...ask, pick }); return [ctx.limit ?? null, ctx.limitBy ?? null]; };
  assert.deepEqual(await limit(null), ['2027-10-09', 'words']); assert.deepEqual(await limit({ ...kind, deadline: '2027-10-08' }), ['2027-10-08', 'claude']); assert.deepEqual(await limit({ ...kind, deadline: '' }), [null, null]); assert.deepEqual(await limit(kind), ['2027-10-09', 'words']); assert.deepEqual(await limit({ ...kind, deadline: '2020-01-01' }), [null, null], 'a day gone by is no limit');
  assert.deepEqual(await limit({ ...kind, deadline: '2027-10-08' }, { limit: '2027-01-01' }), ['2027-01-01', 'you']); assert.deepEqual(await limit({ ...kind, deadline: '2027-10-08' }, { limit: '' }), [null, null]); assert.deepEqual(await limit({ kind: 'job_keep', person: 1, deadline: '2027-10-08' }), [null, null], 'a kind that takes no last day');
});

test('a corrected chart takes the place of the old one, which is kept and no longer counts', async () => {
  const store = openMemoryStore(), desk = createDesk({ platform: { hosted: false, ask: async () => { throw new Error('no'); }, limits: async () => ({ claude: false }) }, eph, store, rest: () => null }), stop = desk.start(); await new Promise((r) => setTimeout(r, 5));
  const chart = (hour, more = {}) => { const m = clock({ hour, minute: 17 }); return { question: 'Will I be working at the bakery?', background: '', topic: 'job_get', ctx: withDeadline({ subject: 1 }, '2027-01-31', 'words', m.jd, m.offset), moment: { jd: m.jd, ms: m.ms, ...HERE }, sharp: false, clock: 'America/Toronto', offset: m.offset, whenText: 'some day', place: 'Montreal', ...more }; };
  const first = await desk.cast(chart(4)); await first.saving; assert.equal(desk.askedBefore('  will i be working at the BAKERY').id, first.record.id); assert.equal(desk.askedBefore('Will I be working?'), null); await desk.settle(first.record.id, { actual: 'no' }); assert.equal(desk.learned().settled, 1);
  const second = await desk.cast(chart(16, { replaces: first.record.id })); assert.equal(await second.saving, null); const old = desk.find(first.record.id); assert.deepEqual([old.aside.why, old.aside.by], ['corrected', second.record.id]); assert.equal(desk.askedBefore('Will I be working at the bakery?').id, second.record.id); assert.equal(desk.learned().settled, 0, 'what was put aside teaches nothing'); assert.equal(desk.learned().track.total, 0); assert.equal((await store.list('charts')).length, 2);
  await desk.countAgain(first.record.id); assert.equal(desk.learned().settled, 1); await desk.aside(first.record.id); assert.equal(desk.find(first.record.id).aside.why, 'yours'); assert.equal(desk.alike(second.record).own.length, 0); stop();
});

test('judging again keeps the last day where the new kind takes one, and lets it be changed', async () => {
  const desk = createDesk({ platform: { hosted: false, ask: async () => { throw new Error('no'); }, limits: async () => ({ claude: false }) }, eph, store: openMemoryStore(), rest: () => null }), m = clock({ hour: 16, minute: 17 }), { record, saving } = await desk.cast({ question: 'Will I get it?', background: '', topic: 'job_get', ctx: withDeadline({ subject: 1 }, '2026-11-30', 'words', m.jd, m.offset), moment: { jd: m.jd, ms: m.ms, ...HERE }, clock: 'America/Toronto', offset: m.offset, whenText: 'some day', place: 'Montreal' }); await saving;
  const again = async (topic, limit) => { await desk.rejudge(record.id, { topic, ctx: { subject: 1 }, limit }); const { ctx } = desk.find(record.id); return [ctx.limit ?? null, ctx.limitBy ?? null]; };
  assert.deepEqual(await again('wage'), ['2026-11-30', 'words']); assert.deepEqual(await again('wage', '2026-12-15'), ['2026-12-15', 'you']); assert.deepEqual(await again('wage', ''), [null, null]); assert.deepEqual(await again('wage', '2026-12-15'), ['2026-12-15', 'you']); assert.deepEqual(await again('job_keep'), [null, null]); assert.ok(topicById('job_keep'));
});
