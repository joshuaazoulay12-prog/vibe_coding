// The rules. Every kind of question runs through every lens on a spread of charts, and each fault found while testing
// has a check here. Lilly's own worked figures appear as numbers only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEphemeris } from '../app/js/ephemeris.js';
import { antiscion, castChart, planetaryHour } from '../app/js/chart.js';
import { createSky, norm180 } from '../app/js/sky.js';
import { factSheet } from '../app/js/facts.js';
import { article, judge, judgeChart } from '../app/js/judge.js';
import { WHICH, lillyRules } from '../app/js/lilly.js';
import { cites } from '../app/js/lilly-terms.js';
import { interference } from '../app/js/paths.js';
import { SCHOOLS, schoolById } from '../app/js/schools.js';
import { RULER, SIGNS } from '../app/js/tables.js';
import { TOPICS, topicById, turned } from '../app/js/topics.js';
import { guessSubject, guessTopic } from '../app/js/guess.js';
import { aboutThem, answerWords, inUnits, sideWords } from '../app/js/voice.js';

const eph = await loadEphemeris(readFileSync(new URL('../app/data/swisseph3.wasm', import.meta.url)));
const at = (sign, degree, minute = 0) => SIGNS.indexOf(sign) * 30 + degree + minute / 60, apart = (a, b) => Math.abs(norm180(a - b)) * 60;

// A fixed spread of moments from 1900 to 2036. The last one stands inside the polar circle in midsummer, where the Sun does not set.
let seed = 20261225; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const MOMENTS = Array.from({ length: 7 }, () => ({ jd: 2415020.5 + rnd() * 50000, lat: -52 + rnd() * 110, lon: -180 + rnd() * 360 })); MOMENTS.push({ jd: 2461212.9, lat: 71.2, lon: 25.8 });
const CASTS = MOMENTS.map((m) => { const sky = createSky(eph, m.jd); return SCHOOLS.map((school) => ({ school, chart: castChart(eph, m, school.options, sky) })); });
const context = (topic, i) => ({ subject: [1, 5, 7, 1, 3, 10, 6, 12][i % 8], me: ['man', 'woman', undefined][i % 3], them: ['woman', 'man', undefined][i % 3], ...(topic.houses ? { house: topic.houses[i % topic.houses.length].house } : topic.choose ? { house: 1 + (i * 5) % 12 } : {}) });
/** Calls `look` with every judgement of the kinds asked for. */
function each(kinds, look) { for (const topic of TOPICS) { if (kinds && !kinds.includes(topic.id)) continue; CASTS.forEach((casts, i) => { const ctx = context(topic, i); for (const { school, chart } of casts) look({ topic, school, chart, ctx, i, ...judgeChart(chart, topic, { ...ctx, uses: school.uses }) }); }); } }

test('Lilly\u2019s worked house cusps, latitude 52 (Regiomontanus)', () => {
  for (const [day, hour, sidereal, want] of [
    [6, 13.5, 21 + 26 / 60, { 10: at('Aquarius', 19), 11: at('Pisces', 17, 6), 12: at('Taurus', 11, 37), 1: at('Gemini', 25, 31), 2: at('Cancer', 17, 10), 3: at('Leo', 2, 22) }],
    [17, 23 + 20 / 60, 8, { 10: at('Cancer', 28), 11: at('Virgo', 4, 36), 12: at('Libra', 0, 4), 1: at('Libra', 21, 3), 2: at('Scorpio', 13, 57), 3: at('Sagittarius', 15, 46) }],
  ]) {
    const jd = eph.julday(1646, 1, day, hour, false), lon = norm180(sidereal * 15 - eph.houses(jd, 52, 0, 'R').armc), { cusps } = eph.houses(jd, 52, lon, 'R');
    // His table goes by whole degrees of the Midheaven, so a few minutes of arc are his rounding.
    for (const [house, value] of Object.entries(want)) assert.ok(apart(cusps[house], value) < 8, `January ${day}, cusp ${house}: ${apart(cusps[house], value).toFixed(1)}\u2032 apart`);
  }
});

test('Lilly\u2019s worked antiscion and contra-antiscion', () => { assert.ok(apart(antiscion(at('Leo', 20, 35)), at('Taurus', 9, 25)) < 0.01); assert.ok(apart(antiscion(at('Leo', 20, 35)) + 180, at('Scorpio', 9, 25)) < 0.01); });

test('Lilly\u2019s worked planetary hours, London, 15 March 1646 old style', () => {
  // The year began on 25 March, so by modern reckoning this is 1647. He reads the clock by the Sun.
  const lon = -0.1, noon = eph.julday(1647, 3, 15, 12 - lon / 15, false), jd = (h) => noon + (h - 12) / 24 - eph.equationOfTime(noon);
  assert.ok(apart(eph.body(jd(12), 0).lon, at('Aries', 4, 47)) < 8, 'the Sun he gives for that noon, which his tables put 6 minutes of arc too far on');
  for (const [hour, ruler] of [[9.5, 'Mars'], [17 + 20 / 60, 'Sun'], [23 + 10 / 60, 'Mars']]) { const h = planetaryHour(eph, jd(hour), 51.53, lon); assert.equal(h.dayRuler, 'Moon'); assert.equal(h.ruler, ruler, `${hour} h`); }
});

test('Leo is long in rising and Aquarius short, as Lilly reads them from his table', () => {
  const jd = eph.julday(1646, 1, 6, 0, false), zero = eph.houses(jd, 52, 0, 'R').armc;
  /** Sidereal time, in minutes, at which a degree of the zodiac rises. */
  const rising = (lon) => { let x = 0; for (let i = 0; i < 60; i++) { const h = eph.houses(jd, 52, norm180(x * 15 / 60 - zero), 'R'), gap = norm180(lon - h.asc); if (Math.abs(gap) < 1e-6) break; x += gap * 60 / Math.max(5, 15 * h.ascSpeed / 360.98565); } return ((x % 1440) + 1440) % 1440; };
  for (const [sign, d1, m1, t1, d2, m2, t2] of [['Leo', 0, 21, 18, 29, 40, 186], ['Aquarius', 0, 57, 964, 29, 28, 1028]]) { const from = rising(at(sign, d1, m1)), to = rising(at(sign, d2, m2)); assert.ok(Math.abs(from - t1) <= 1.5, `${sign} begins at ${from.toFixed(1)} minutes, his table has ${t1}`); assert.ok(Math.abs(to - t2) <= 1.5, `${sign} ends at ${to.toFixed(1)}, his table has ${t2}`); }
});

test('every question, lens and chart: clean sentences, sources named, nothing counted twice', () => {
  const broken = /undefined|NaN|\bnull\b|\[object|\u2014|\s\s|\(\)|\.\.|\s[.,;:]|\b(of of|[Tt]he [Tt]he|is are|they is|they was|you is|you was)\b/; let n = 0;
  each(null, ({ topic, school, i, testimonies, extra, cautions, timings, score }) => {
    const where = `${topic.id}, ${school.id}, chart ${i}`, said = new Set(); n++; assert.ok(Number.isFinite(score), where);
    for (const t of testimonies) { assert.ok(!said.has(t.text), `${where}: twice "${t.text}"`); said.add(t.text); assert.ok(Number.isFinite(t.points) && t.id && t.group, `${where}: ${t.id}`); }
    for (const t of [...testimonies, ...extra.notes, ...cautions, ...timings]) { const text = `${t.label ?? t.kind ?? ''}: ${t.text}`; assert.doesNotMatch(text.replace(/^: /, ''), broken, where); assert.ok(t.refs.length && t.refs.every((x) => typeof x === 'string' && x), `${where}: no source for "${t.text}"`); }
    for (const side of [1, -1]) { const stars = testimonies.filter((t) => t.id.startsWith('star.') && Math.sign(t.base) === side).reduce((s, t) => s + Math.abs(t.base), 0); assert.ok(stars <= 2.0001, `${where}: stars weigh ${stars}`); }
  });
  assert.equal(n, TOPICS.length * SCHOOLS.length * MOMENTS.length); assert.ok(CASTS.at(-1).every(({ chart }) => chart.hour === null || chart.hour.ruler), 'the polar chart is judged too');
});

test('a full judgement and its fact sheet for every kind of question', () => {
  for (const [i, topic] of TOPICS.entries()) {
    const moment = MOMENTS[i % MOMENTS.length], r = judge(eph, moment, topic.id, context(topic, i)); assert.ok(['yes', 'no', 'unclear'].includes(r.answer)); assert.deepEqual(r.lenses.filter((l) => l.counted).map((l) => l.id ?? l.school.id), ['lilly', 'frawley', 'warnock', 'houlding', 'bonatti']); assert.ok(r.agreement > 0 && r.agreement <= 1);
    const sheet = factSheet(r, { question: 'A question?', background: '', whenText: 'then', placeText: 'there', lat: moment.lat, lon: moment.lon, zone: 0 }); assert.doesNotMatch(sheet, /undefined|NaN|\[object/, topic.id); assert.ok(new TextEncoder().encode(sheet).length < 24000, `${topic.id}: the sheet is too long`);
  }
});

test('remarks of every counted lens are kept, the leading lens first', () => {
  for (const id of ['lost', 'person', 'health', 'love_will']) { const r = judge(eph, MOMENTS[1], id), kept = new Map(r.extra.notes.map((x) => [x.label, x.text])); for (const l of r.lenses.filter((x) => x.counted)) for (const x of l.extra.notes) assert.ok(kept.has(x.label), `${id}: "${x.label}" is missing`); for (const x of r.lead.extra.notes) assert.equal(kept.get(x.label), x.text); }
});

test('Lilly\u2019s own rules: each name exists, each kind of question exists, the lenses of Frawley and Lavoie go without', () => {
  for (const id of Object.keys(WHICH)) assert.ok(topicById(id), `${id} is no kind of question`);
  assert.equal(typeof lillyRules, 'function'); for (const s of SCHOOLS) assert.equal(s.uses.lilly, !['frawley', 'lavoie'].includes(s.id), s.id);
  const seen = { lilly: new Set(), frawley: new Set() }; each(Object.keys(WHICH), ({ topic, school, testimonies, extra }) => { for (const x of [...testimonies.map((t) => t.id), ...extra.notes.map((t) => t.label)]) seen[school.id]?.add(`${topic.id} ${x}`); });
  // An omen (a dream, a curse) is judged by Lilly's rules alone, so there every lens uses them.
  for (const id of Object.keys(WHICH)) if (topicById(id).mode !== 'omen') assert.ok([...seen.lilly].some((x) => x.startsWith(`${id} `) && !seen.frawley.has(x)), `${id}: Lilly\u2019s lens adds nothing`);
});

test('one planet for both sides is no missing link', () => {
  let met = 0; each(null, ({ topic, i, significators: s, testimonies }) => { const none = testimonies.filter((t) => t.id === 'path.none'); if (s.querent === s.quesited) { met++; if (topic.id === 'pregnant') assert.equal(none.length, 0, `chart ${i}`); } for (const t of none) assert.doesNotMatch(t.text, /\b(Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn)\b.*\b\1\b/, `${topic.id}, chart ${i}`); }); assert.ok(met > 0, 'no such chart in the spread');
});

test('a fortune that rules the 8th is no helper of the sick', () => {
  let met = 0; each(['health'], ({ chart, ctx, testimonies }) => { for (const p of ['Jupiter', 'Venus']) { if (![turned(ctx.subject, 8), 8].some((x) => chart.houses[x].ruler === p)) continue; met++; for (const t of testimonies) if (['querent.toBenefic', 'moon.toBenefic', 'health.cure'].includes(t.id)) assert.doesNotMatch(t.text, new RegExp(`(goes to|applies to) ${p}\\b`), t.text); } }); assert.ok(met > 0, 'no such chart in the spread');
});

test('a planet that gets there first cuts the meeting off, unless the planet it keeps away rules it', () => {
  const meets = { 'Mars|Saturn': { aspect: 'square', days: 5 }, 'Mars|Venus': { aspect: 'trine', days: 3 }, 'Moon|Mars': { aspect: 'conjunction', days: 1 }, 'Mercury|Mars': { aspect: 'conjunction', days: 12 } };
  const sky = { contacts: (a, b) => ({ past: [], future: [meets[`${a}|${b}`] ?? meets[`${b}|${a}`]].filter(Boolean) }) }, fake = (ruler = {}) => ({ sky, bodies: ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'], planets: Object.fromEntries(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map((p) => [p, { dignity: { house: ruler[p] ?? 'Jupiter' } }])), reception: () => ({ by: [], against: [] }) });
  const met = (chart, pushes) => Object.fromEntries(interference(chart, 'Mars', 'Sun', 10, pushes).map((x) => [x.by, Math.round(x.power * 100) / 100])); assert.deepEqual(met(fake()), { Saturn: 1, Venus: 0.7, Moon: 0.15 }, 'later contacts do not count, and the Moon hardly does');
  assert.deepEqual(met(fake({ Saturn: 'Sun' })), { Venus: 0.7, Moon: 0.15, Saturn: 0.1 }); assert.deepEqual(met(fake(), true), { Saturn: 0.5, Venus: 0.35, Moon: 0.08 }, 'where only the time is asked it delays');
});

test('no meeting that another planet cuts off ever speaks for yes', () => {
  let cut = 0; each(['job_get', 'love_will', 'money_owed', 'other', 'property_buy'], ({ topic, school, testimonies }) => { for (const t of testimonies) if (/^path\..*\.blocked$/.test(t.id) && /prevents it/.test(t.text)) { cut++; assert.ok(t.points <= 0, `${topic.id} ${school.id}: ${t.points} ${t.text}`); } }); assert.ok(cut > 10, `${cut} meetings cut off`);
});

test('leaving a place: yes means going, and an asker who asks "will I still be here" is answered in those words', () => {
  assert.equal(guessTopic('Will I still be living in Peru on June 10th, 2027?'), 'leave'); const t = topicById('leave'), seen = new Set(); assert.match(t.yes, /leave|move|go/i); assert.match(t.no, /stay|remain/i);
  each(['leave'], ({ testimonies, score }) => { assert.ok(Number.isFinite(score)); for (const x of testimonies) if (x.id.startsWith('leave.')) seen.add(x.id); }); assert.ok(seen.size >= 4, [...seen].join());
});

test('a hidden malefic far from the 12th cusp weighs half', () => {
  let near = 0, far = 0; const { options, uses } = schoolById('lilly');
  for (let i = 0; i < 400 && !(near && far); i++) {
    const chart = castChart(eph, { jd: 2451545 + i * 3.37, lat: 48.86, lon: 2.35 }, options);
    for (const t of judgeChart(chart, topicById('enemy'), { subject: 1, uses }).testimonies) if (t.id === 'enemy.malefic') { const p = t.text.match(/Saturn|Mars/)[0], d = norm180(chart.planets[p].lon - chart.cusps[12]), close = d >= -5 && d <= 10; assert.equal(t.base, close ? 1.6 : 0.8, t.text); close ? near++ : far++; }
  }
  assert.ok(near && far, 'both kinds were met');
});

test('the asker\u2019s own planet is no affliction in a question about someone else', () => {
  let met = 0; each(['health', 'pregnant', 'job_get'], ({ chart, ctx, significators: s, testimonies }) => { const mine = chart.houses[1].ruler; if (ctx.subject === 1 || mine === s.querent || mine === s.quesited) return; met++; for (const t of testimonies) if (t.id === 'house.malefic' || t.id === 'house.benefic') assert.ok(!t.text.startsWith(mine), t.text); }); assert.ok(met > 0, 'no such chart in the spread');
});

test('the kinds of question are recognised', () => {
  for (const [text, id] of Object.entries({
    'Will the ship arrive safely?': 'ship', 'Will they ship my order?': 'parcel', 'When will the package arrive?': 'parcel', 'When will the sofa arrive?': 'parcel', 'Will my flight arrive on time?': 'travel', 'When will my sister arrive?': 'return', 'Will the money arrive this week?': 'money_owed', 'Will my baby arrive this week?': 'birth', 'Will the city fall to the siege?': 'siege', 'Will there be a war?': 'danger', 'Who will win the war?': 'war', 'Has somebody put a curse on me?': 'curse', 'Will I get anything from my father\u2019s estate?': 'estate', 'Will I inherit from my aunt?': 'inherit',
    'Where is my ring?': 'lost', 'Will I get the job?': 'job_get', 'Will someone else get the job?': 'job_get', 'Will my ex come back to me?': 'reunite', 'Is my husband cheating on me?': 'faithful', 'Is she seeing someone else?': 'faithful', 'Am I pregnant?': 'pregnant', 'Will I win the lawsuit?': 'lawsuit', 'Will I get into medical school?': 'visa', 'Will my mom be okay?': 'health', 'Is my boss going to fire me?': 'job_keep', 'Will my boss give me a raise?': 'wage', 'Is he the one?': 'love_will', 'Does she still think about me?': 'love_state', 'Will he come back?': 'reunite', 'Will my son come back?': 'return', 'Where is my passport?': 'lost', 'Where is my cat?': 'pet_lost', 'Will my father leave me the house?': 'estate', 'Will my tenant pay the rent?': 'money_owed', 'Will I go to prison?': 'danger', 'Will it rain at the wedding?': 'other', 'Should I buy this house?': 'property_buy', 'Will my son recover?': 'health',
  })) assert.equal(guessTopic(text), id, text);
  assert.equal(guessSubject('Will my son recover?', 'health'), 5); assert.equal(guessSubject('Will my brother come home?', 'return'), 3); assert.equal(guessSubject('Will I win?', 'contest'), 1); assert.equal(guessSubject('Is my boss going to fire me?', 'job_keep'), 1); assert.equal(guessSubject('Will my son get the job?', 'job_get'), 5); assert.equal(new Set(TOPICS.map((t) => t.id)).size, TOPICS.length);
});

test('the words speak about the right person', () => {
  assert.equal(article('Sun and Moon. Moon is void.'), 'The Sun and the Moon. The Moon is void.'); assert.equal(article('the Moon and Mars'), 'the Moon and Mars');
  assert.equal(aboutThem('Yes, you get it back', 'the child'), 'Yes, they get it back'); assert.equal(aboutThem('your side has reason to fear it', 'the child'), 'their side has reason to fear it'); assert.equal(aboutThem('you care for them.', 'the child'), 'the child cares for them.'); assert.equal(aboutThem('your heart is at odds with them.', 'the child'), 'the child\u2019s heart is at odds with them.'); assert.equal(aboutThem('it comes to you', 'the child'), 'it comes to them');
  assert.equal(answerWords(topicById('job_get'), { subject: 1 }).yes, topicById('job_get').yes); assert.equal(answerWords(topicById('job_get'), { subject: 5 }).yes, 'Yes, they get it'); assert.equal(answerWords(topicById('person'), { subject: 1 }).yes, aboutThem(topicById('person').yes, 'them'));
  const own = /\b(you|your|yours|yourself)\b/i; each(null, ({ topic, ctx, school, testimonies, extra, timings, significators }) => { if (ctx.subject === 1 || topic.asker) return; for (const t of [...testimonies, ...extra.notes, ...timings]) assert.doesNotMatch(`${t.label ?? ''} ${t.text}`, own, `${topic.id}, ${school.id}`); assert.doesNotMatch(Object.values(significators.roles).flat().join(' '), own, topic.id); });
});

test('the same chart gives the same answer', () => { const a = judge(eph, MOMENTS[2], 'job_get'), b = judge(eph, MOMENTS[2], 'job_get'); assert.equal(a.score, b.score); assert.deepEqual(a.testimonies.map((t) => t.id), b.testimonies.map((t) => t.id)); assert.ok(Object.keys(RULER).length >= 12 || RULER.length >= 12); assert.equal(schoolById('lilly').status, 'book'); });

test('where the asker backs neither side, both are called by their place', () => {
  for (const id of ['election', 'contest', 'war']) for (const sides of ['holder', 'challenger']) for (const m of MOMENTS.slice(0, 4)) {
    const r = judge(eph, m, id, { subject: 1, sides }), all = [...r.testimonies.map((t) => t.text), ...r.extra.notes.flatMap((x) => [x.label, x.text]), ...r.lenses.flatMap((l) => [...Object.values(l.significators.roles).flat(), ...l.timings.map((t) => t.text)])];
    for (const text of all) assert.doesNotMatch(text, /\byou\b|\byour\b|the other side|the rival|the opponent|the enemy/i, `${id} ${sides}: ${text}`); assert.equal(r.topic.yes, `Yes, ${id === 'election' && sides === 'holder' ? 'the one in office' : `the ${sides}`} wins`);
  }
  assert.deepEqual(answerWords(topicById('election'), { subject: 1, sides: 'challenger', asked: 'plain' }), { yes: 'The challenger wins', no: 'The one in office wins' }); assert.equal(answerWords(topicById('election'), { subject: 1, sides: 'us' }).yes, 'Yes, your candidate wins');
});

test('one fact has one row, and the rows still add up to the score', () => {
  for (const t of TOPICS) for (const m of [MOMENTS[1], MOMENTS[5]]) {
    const r = judge(eph, m, t.id, { subject: 1, ...(t.choose || t.houses ? { house: t.houses?.[0].house ?? 9 } : {}) }), rows = r.testimonies.map((x) => `${x.id.replace(/\.(?:received|blocked)/g, '')}|${x.text.split(': ')[0].replace(/\.$/, '')}|${Math.sign(x.points)}`);
    assert.equal(new Set(rows).size, rows.length, t.id); assert.ok(Math.abs(r.testimonies.reduce((a, x) => a + x.points, 0) - r.score) < 1e-9, `${t.id}: ${r.score}`);
  }
});

test('a bare yes or no is used only where it cannot mislead, and one of anything is singular', () => {
  const job = topicById('job_keep'); assert.deepEqual(sideWords(job, { subject: 1 }), { yes: 'yes', no: 'no', worded: false }); assert.deepEqual(sideWords(job, { subject: 1, asked: 'reverse' }), { yes: '\u201CYou keep it\u201D', no: '\u201CYou leave or lose it\u201D', worded: true });
  assert.equal(inUnits(8.7, ['weeks', 'weeks']), 'about 9 weeks'); assert.equal(inUnits(0.9, ['days', 'weeks']), 'about 1 day or week'); assert.equal(inUnits(0.2, ['days']), 'less than 1 day');
});

test('a line names each book once, with its pages in order', () => {
  assert.deepEqual(cites(['CA 95, 100', 'Warnock 16', 'CA 61', 'CA 124 to 126, 125', 'CA 100']), ['CA 61, 95, 100, 124 to 126', 'Warnock 16']); assert.deepEqual(cites(['Houlding xxiv, 133', 'calculated', 'Anthony Louis online', 'Bonatti 9']), ['Houlding xxiv, 133', 'calculated', 'Anthony Louis online', 'Bonatti 9']); assert.deepEqual(cites(['CA 50 to 56', 'CA 50 to 56', 'CA 52 to 53']), ['CA 50 to 56']);
  for (const m of MOMENTS.slice(0, 3)) for (const { id } of TOPICS.slice(0, 5)) for (const t of judge(eph, m, id).testimonies) { const books = t.refs.map((r) => /^([A-Z]\w*) \d/.exec(r)?.[1]).filter(Boolean); assert.equal(new Set(books).size, books.length, t.refs.join('; ')); }
});
