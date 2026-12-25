// The finer points, Bonatti's considerations, New Moons and eclipses, and the settings of the nine. The books' own worked figures appear
// as numbers only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEphemeris } from '../app/js/ephemeris.js';
import { castChart, houseOf, place } from '../app/js/chart.js';
import { createSky, norm180, norm360 } from '../app/js/sky.js';
import { factRows, factSheet } from '../app/js/facts.js';
import { GROUPS, checklist } from '../app/js/checklist.js';
import { article, judge } from '../app/js/judge.js';
import { finerPoints, marks, ninthPart, twelfthPart } from '../app/js/finer.js';
import { moonHarm, planetHarm, sight } from '../app/js/bonatti.js';
import { degreeAt, landsOf, membersOf, placesIn } from '../app/js/lists.js';
import { eclipseAt, lastLunation, lightAbove, lunations, struck, syzygy } from '../app/js/lunations.js';
import { moonToFortune, neighbours } from '../app/js/paths.js';
import { FACE, HAIR, SKIN, age, howMany, looks, sexOf, temper, thief, whoTook } from '../app/js/people.js';
import { SCHOOLS, schoolById } from '../app/js/schools.js';
import { CLASSICAL, OUTER, RULER, SIGNS } from '../app/js/tables.js';
import { TOPICS } from '../app/js/topics.js';

const eph = await loadEphemeris(readFileSync(new URL('../app/data/swisseph3.wasm', import.meta.url)));
const at = (sign, degree, minute = 0) => SIGNS.indexOf(sign) * 30 + degree + minute / 60, date = (jd) => { const d = eph.revjul(jd); return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`; };
let seed = 20270101; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), random = () => ({ jd: 2415020.5 + rnd() * 50000, lat: -52 + rnd() * 110, lon: -180 + rnd() * 360 });
// Moments that follow each other are cast about five times as fast as moments scattered over a century.
const nearby = (i) => ({ jd: 2461399.3 + i * 4.61, lat: 15 + (i * 7) % 40, lon: -120 + (i * 37) % 240 });
const INFO = { question: 'A question?', background: '', whenText: 'then', placeText: 'there', lat: 0, lon: 0, zone: 0, eph };

test('New Moons, Full Moons and every eclipse of ten years, as NASA lists them', () => {
  // Dates and types: https://eclipse.gsfc.nasa.gov/SEdecade/SEdecade2021.html and .../LEdecade/LEdecade2021.html
  const SOLAR = '2021-06-10 annular, 2021-12-04 total, 2022-04-30 partial, 2022-10-25 partial, 2023-04-20 annular and total, 2023-10-14 annular, 2024-04-08 total, 2024-10-02 annular, 2025-03-29 partial, 2025-09-21 partial, 2026-02-17 annular, 2026-08-12 total, 2027-02-06 annular, 2027-08-02 total, 2028-01-26 annular, 2028-07-22 total, 2029-01-14 partial, 2029-06-12 partial, 2029-07-11 partial, 2029-12-05 partial, 2030-06-01 annular, 2030-11-25 total';
  const LUNAR = '2021-05-26 total, 2021-11-19 partial, 2022-05-16 total, 2022-11-08 total, 2023-05-05 penumbral, 2023-10-28 partial, 2024-03-25 penumbral, 2024-09-18 partial, 2025-03-14 total, 2025-09-07 total, 2026-03-03 total, 2026-08-28 partial, 2027-02-20 penumbral, 2027-07-18 penumbral, 2027-08-17 penumbral, 2028-01-12 partial, 2028-07-06 partial, 2028-12-31 total, 2029-06-26 total, 2029-12-20 total, 2030-06-15 partial, 2030-12-09 penumbral';
  const start = eph.julday(2021, 1, 1, 0), end = eph.julday(2031, 1, 1, 0), sky = createSky(eph, start), found = { 0: [], 180: [] }; let moons = 0;
  for (const angle of [0, 180]) for (let t = start; ;) { const s = syzygy(sky, t, angle, 1); if (s.jd > end) break; moons++; assert.ok(Math.abs(norm180(s.moon - s.sun - angle)) < 1e-5); const e = eclipseAt(sky, s); if (e) found[angle].push(`${date(e.jd)} ${e.type.replace(/ (solar|lunar) eclipse$/, '')}`); t = s.jd + 5; }
  assert.equal(found[0].join(', '), SOLAR); assert.equal(found[180].join(', '), LUNAR); assert.equal(moons, 247);
});

test('the lunation before a question is the latest one, with the ruler of the place that counts', () => {
  for (let i = 0; i < 12; i++) {
    const c = castChart(eph, random()), L = lastLunation(c), all = lunations(c.sky); assert.ok(L.jd <= c.jd && c.jd - L.jd < 16, `${c.jd - L.jd}`); assert.ok(all.next[0].jd > c.jd && all.next[0].jd - L.jd < 16); assert.notEqual(all.next[0].kind, L.kind);
    assert.equal(L.ruler, RULER[place(L.lon).sign]); if (L.kind === 'New Moon') assert.equal(L.lon, L.sun); else assert.equal(L.lon, lightAbove(c, L) === 'Sun' ? L.sun : L.moon);
    for (const e of all.eclipses) assert.ok(Math.abs(e.days) <= 100);
    // The light that is up at a Full Moon: the same as in a chart cast for that moment and place.
    if (L.kind === 'Full Moon') { const full = castChart(eph, { jd: L.jd, lat: c.lat, lon: c.lon }), h = houseOf(L.sun, full.cusps, { ...full.opts, fiveDegree: 0 }).house, high = eph.horizontal ? null : h; if (high !== null && Math.abs(norm180(L.sun - full.asc)) > 3 && Math.abs(norm180(L.sun - full.asc - 180)) > 3) assert.equal(lightAbove(c, L) === 'Sun', h >= 7); }
  }
});

test('what Lilly\u2019s table says of each degree', () => {
  const of = (sign, degree) => degreeAt(at(sign, degree)); assert.equal(degreeAt(at('Aries', 8, 20)).number, 9, 'degrees are counted from one');
  // His own reading of the first row: the first eight masculine, the ninth feminine, to 15 masculine, to 22 feminine, to 30 masculine; three dark, light to 8, dark to 16, light to 20, void to 24, light to 29, the last void.
  const row = Array.from({ length: 30 }, (_, i) => of('Aries', i + 0.5)); assert.equal(row.map((x) => x.sex[0]).join(''), `${'m'.repeat(8)}f${'m'.repeat(6)}${'f'.repeat(7)}${'m'.repeat(8)}`); assert.equal(row.map((x) => x.light[0]).join(''), `${'d'.repeat(3)}${'l'.repeat(5)}${'d'.repeat(8)}${'l'.repeat(4)}${'v'.repeat(4)}${'l'.repeat(5)}v`);
  assert.deepEqual(row.filter((x) => x.pitted).map((x) => x.number), [6, 11, 16, 23, 29]); assert.deepEqual(row.filter((x) => x.fortunate).map((x) => x.number), [19]); assert.equal(row.filter((x) => x.lame).length, 0);
  assert.deepEqual(Array.from({ length: 30 }, (_, i) => of('Taurus', i + 0.5)).filter((x) => x.lame).map((x) => x.number), [6, 7, 8, 9, 10]); assert.equal(of('Aquarius', 2.5).light, 'smoky'); assert.equal(of('Leo', 24.9).light, 'void'); assert.equal(of('Leo', 25).light, 'light'); assert.equal(of('Pisces', 29.99).light, 'dark');
});

test('the parts of the body follow Lilly\u2019s count from each planet\u2019s own sign', () => {
  const OWN = { Saturn: [9, 10], Jupiter: [8, 11], Mars: [0, 7], Sun: [4], Venus: [1, 6], Mercury: [2, 5], Moon: [3] };
  const COUNT = [['head', 'eyes'], ['neck', 'throat'], ['arms', 'shoulders', 'hands'], ['breast', 'stomach'], ['heart', 'back'], ['belly', 'small intestine', 'bowels'], ['kidneys and loins'], ['private parts'], ['thighs'], ['knees'], ['lower legs', 'ankles'], ['feet']];
  for (const [p, own] of Object.entries(OWN)) for (let s = 0; s < 12; s++) for (const o of own) assert.ok(membersOf(p, s).some((x) => COUNT[(s - o + 12) % 12].includes(x)), `${p} in ${SIGNS[s]}: ${membersOf(p, s)}`);
  assert.deepEqual(membersOf('Saturn', 2), ['belly', 'heart']); assert.deepEqual(membersOf('Sun', 3), ['feet'], 'the attached edition prints another word here, against the count');
});

test('countries: old names are found under today\u2019s, and a word that only looks like one is left alone', () => {
  const signs = (q) => placesIn(q).map((x) => `${x.named} ${SIGNS[x.sign]}`); assert.deepEqual(signs('Should I move to Spain or to Portugal?'), ['Spain Sagittarius', 'Portugal Pisces']); assert.ok(signs('Will I live in France?').includes('France Aries')); assert.ok(landsOf(3).towns.includes('Venice'));
  assert.deepEqual(signs('Trip to Belgium and Spain?'), ['Belgium Gemini', 'Belgium Gemini', 'Spain Sagittarius']); assert.deepEqual(signs('Paris, Venice or York: will I live in York, in Venice or in Paris?').map((x) => x.split(' ')[0]), ['York', 'Venice', 'Paris']);
  for (const q of ['Will my cat come home?', 'Will Florence call me?', 'Will I find work in New York?', 'Does Lorraine love me?', 'Will I move to Cologneville?']) assert.deepEqual(signs(q), [], q); assert.deepEqual(placesIn('Paris, France', { question: false }).map((x) => x.named), ['Paris', 'France', 'France']);
});

test('marks on the body: Lilly\u2019s own example comes out as he told it', () => {
  // 25 Libra rises with Jupiter there; 4 Aries on the 6th, its ruler Mars in Sagittarius in the 2nd; the Moon 26 43 Pisces in the 5th, whose cusp is 9 Pisces; 4 Leo on the 10th.
  const cusp = { 1: ['Libra', 25, 'Venus'], 5: ['Pisces', 9, 'Jupiter'], 6: ['Aries', 4, 'Mars'], 10: ['Leo', 4, 'Sun'] }, sits = { Jupiter: ['Libra', 28, 1], Venus: ['Gemini', 25, 8], Mars: ['Sagittarius', 15, 2], Moon: ['Pisces', 26 + 43 / 60, 5], Sun: ['Leo', 5, 10] };
  const c = { houses: Array.from({ length: 13 }, (_, h) => (cusp[h] ? { sign: SIGNS.indexOf(cusp[h][0]), degree: cusp[h][1], ruler: cusp[h][2], planets: Object.keys(sits).filter((p) => sits[p][2] === h) } : null)), planets: Object.fromEntries(Object.entries(sits).map(([p, [s, degree, house]]) => [p, { sign: SIGNS.indexOf(s), degree, house, classical: true, debility: [], combust: false }])) };
  const own = Object.fromEntries(marks(c).map((x) => [x.from, x])), has = (x, want) => { for (const [k, v] of Object.entries(want)) assert.equal(x[k], v, `${x.from} ${k}`); };
  has(own['Jupiter in the 1st'], { part: 'face', side: 'right', third: 'lower' }); has(own['1st cusp'], { part: 'bladder, kidneys and reproductive organs', third: 'lower' }); has(own['6th cusp'], { part: 'head and face', third: 'upper' });
  has(own.Mars, { part: 'hips and thighs', side: 'right', third: 'middle', seen: 'behind or inside' }); has(own.Moon, { part: 'feet', side: 'left', third: 'lower', seen: 'behind or inside' });
  const son = Object.fromEntries(marks(c, 5).map((x) => [x.from, x])); has(son['Moon in the 5th'], { part: 'face', side: 'left' }); has(son['5th cusp'], { part: 'feet', side: 'left', third: 'upper' }); has(son['10th cusp'], { part: 'back, heart and liver', side: 'right', third: 'upper' });
});

test('twelfth-parts and ninth-parts', () => {
  assert.equal(SIGNS[place(twelfthPart(at('Leo', 22, 43))).sign], 'Taurus', 'the example Anthony Louis gives'); assert.equal(place(twelfthPart(at('Aries', 0, 1))).sign, 0); assert.equal(SIGNS[place(twelfthPart(at('Aries', 29, 59))).sign], 'Pisces');
  assert.equal(SIGNS[place(ninthPart(at('Aries', 3, 21))).sign], 'Taurus'); assert.equal(SIGNS[place(ninthPart(at('Taurus', 0, 1))).sign], 'Capricorn'); assert.equal(SIGNS[place(ninthPart(at('Cancer', 0, 1))).sign], 'Cancer');
});

test('Bonatti\u2019s lists: every affliction can turn up, each at most once, and the Sun is never burnt', () => {
  const seen = { moon: new Set(), planet: new Set() }; let sum = 0, n = 0;
  for (let i = 0; i < 120; i++) { const c = castChart(eph, nearby(i), schoolById('bonatti').options), m = moonHarm(c); sum += m.length; n++; assert.equal(new Set(m.map((x) => x.id)).size, m.length); for (const x of m) { seen.moon.add(x.id); assert.doesNotMatch(x.text, /undefined|NaN/); } if (i < 60) for (const p of CLASSICAL) if (p !== 'Moon') for (const x of planetHarm(c, p)) { seen.planet.add(x.id); if (p === 'Sun') assert.notEqual(x.id, 'sun'); assert.doesNotMatch(x.text, /undefined|NaN/); } }
  assert.deepEqual([...seen.moon].sort(), ['besieged', 'combusta', 'dark', 'debility', 'end', 'fallen', 'full', 'gemini', 'hard', 'house', 'lame', 'light', 'node', 'pitted', 'slow', 'smoky', 'sun', 'void', 'wild'].sort()); assert.ok(sum / n > 2.5 && sum / n < 4.7, `${sum / n} on average`); assert.equal(seen.planet.size, 10);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((d) => sight(0, d)), ['conjunction', null, 'sextile', 'square', 'trine', null, 'opposition', null]);
});

test('each of the nine judges with its own settings, and only what a book supports counts', () => {
  const r = judge(eph, { jd: 2461399.388887512, lat: 45.5088, lon: -73.5878 }, 'job_get'), by = Object.fromEntries(r.lenses.map((l) => [l.school?.id ?? l.id, l])), scorpio = (rulers) => { for (let h = 0; h < 24; h++) { const x = castChart(eph, { jd: 2461399.4 + h / 24, lat: 45.5, lon: -73.6 }, { rulers }).houses.slice(1).find((y) => y.sign === 7); if (x) return x.ruler; } }; assert.equal(r.lenses.length, 9); assert.equal(r.lenses.filter((l) => l.counted).length, 5);
  assert.deepEqual(SCHOOLS.filter((s) => s.status !== 'book').map((s) => s.id), ['barclay', 'louis', 'caves', 'lavoie']); for (const s of SCHOOLS) if (s.status !== 'book') { assert.ok(s.note && s.web.length, s.id); for (const w of s.web) assert.match(w.url, /^https?:\/\//); }
  assert.deepEqual(by.lavoie.chart.bodies, [...CLASSICAL, ...OUTER]); assert.deepEqual(by.lilly.chart.bodies, CLASSICAL); assert.equal(scorpio('modern'), 'Pluto'); assert.equal(scorpio('traditional'), 'Mars');
  assert.notEqual(r.lead.chart.opts.rulers, 'modern'); assert.equal(judge(eph, { jd: 2461399.388887512, lat: 45.5088, lon: -73.5878 }, 'job_get', { books: ['lavoie'] }).lenses.filter((l) => l.counted).length, 6);
});

test('a Moon that still meets the Part of Fortune is void for Lilly and not for Barclay', () => {
  let met = 0; for (let i = 0; i < 1500 && met < 3; i++) {
    const m = nearby(i), c = castChart(eph, m); if (!c.moon.voidOfCourse || [1, 3, 8, 11].includes(c.planets.Moon.sign)) continue; const f = moonToFortune(c); if (!f) continue; met++; assert.ok(f.days > 0 && f.aspect);
    const r = judge(eph, m, 'other'), of = (id) => r.lenses.find((l) => (l.school?.id ?? l.id) === id); assert.ok(of('lilly').testimonies.some((t) => t.id === 'moon.void')); assert.ok(!of('barclay').testimonies.some((t) => t.id === 'moon.void'));
  } assert.equal(met, 3);
});

test('an eclipse on the Ascendant or a main ruler speaks against a good end, in Lilly\u2019s words and once', () => {
  const sky = createSky(eph, 2461400); let met = 0;
  // Twenty days after each of five eclipses, at the time of day when its place rises.
  for (let day = 2461400; met < 5;) { const next = [0, 180].map((a) => syzygy(sky, day, a, 1)).sort((a, b) => a.jd - b.jd)[0], e = eclipseAt(sky, next); day = next.jd + 5; if (!e || e.type.startsWith('penumbral')) continue; let m = null; for (let k = 0; k < 360 && !m; k++) { const jd = e.jd + 20 + k / 360; if (Math.abs(norm180(eph.houses(jd, 40, 10 * met, 'R').asc - e.lon)) < 1.5) m = { jd, lat: 40, lon: 10 * met }; }
    const quick = castChart(eph, m); assert.ok(struck(quick, quick.asc, 3)); const r = judge(eph, m, 'job_get', {}, { countedOnly: true }), t = r.testimonies.filter((x) => x.id === 'eclipse.strikes'); assert.equal(t.length, 1); met++; assert.ok(t[0].points < 0); assert.match(t[0].text, /from the Ascendant/); const c = r.lenses.find((l) => (l.school?.id ?? l.id) === 'lilly').chart; assert.ok(lunations(c.sky).eclipses.some((e) => !e.type.startsWith('penumbral'))); } assert.equal(met, 5, `${met} charts with an eclipse on the Ascendant`);
});

test('the Sun and the Moon take an article in a sentence, a New Moon keeps its own', () => {
  assert.equal(article('Venus, ruler of the last New Moon, is cadent. Moon joins Sun.'), 'Venus, ruler of the last New Moon, is cadent. The Moon joins the Sun.'); assert.equal(article('the Moon and The Sun'), 'the Moon and The Sun'); assert.equal(article('Full Moon'), 'Full Moon');
});

test('the people: every chart gives looks, a temper and an age in plain words', () => {
  const words = new Set();
  for (let i = 0; i < 90; i++) {
    const c = castChart(eph, nearby(i)), h = 1 + i % 12, p = c.houses[h].ruler, L = looks(c, p, h), T = temper(c, p, h), a = age(c, p);
    assert.match(L.text, /^(tall|rather tall|of middle height|rather short|short), (full and solid in build|rather full in build|of average build|rather lean|lean)/); for (const [k, all] of [['face', FACE], ['hair', HAIR], ['skin', SKIN]]) for (const x of L.found[k]) assert.ok(x in all, `${k} ${x}`); assert.ok(L.more.length && L.refs.every((x) => x.startsWith('CA ')));
    assert.ok(['strong', 'middling', 'weak'].includes(T.state)); if (c.planets[p].debility.length && !c.planets[p].own.length) assert.equal(T.state, 'weak'); words.add(a.word); for (const x of [...a.young, ...a.old]) assert.ok(x.length > 5); if (p === 'Saturn') assert.ok(a.old.includes('Saturn itself')); if (c.planets[p].oriental) assert.ok(a.young.includes('it rises before the Sun'));
    // The quarter of the sky itself: from the Ascendant up to the Midheaven young, from the 4th up to the Ascendant old (CA 337 to 338).
    const up = norm360(c.planets[p].lon - c.asc), top = norm360(c.mc - c.asc), low = norm360(top + 180), young = up > top, old = up < low; assert.equal(a.young.includes('the quarter from the Ascendant to the Midheaven'), young, `${p} ${up} ${top}`); assert.equal(a.old.includes('the quarter from the 4th to the Ascendant'), old, `${p} ${up} ${low}`);
  } assert.ok(words.size >= 4, [...words].join());
});

test('something stolen: Lilly\u2019s own two thefts give the planet he took, his sex and number, and the neighbour', () => {
  const of = (m) => { const c = castChart(eph, m), asker = c.houses[1].ruler, thing = c.houses[2].ruler, t = whoTook(c, { asker, thing }), rows = []; thief(c, t, { asker, thing, role: (p) => p }, (text) => rows.push(text)); return { c, t, rows: rows.join('\n'), sex: sexOf(c, t.planet, t.seventh), many: howMany(c, t.planet, t.others) }; };
  const money = of({ jd: 2322768.20462963, lat: 51.5, lon: -1 / 6 }), fish = of({ jd: 2319377.877453704, lat: 51 + 31 / 60, lon: -23 / 60 });
  assert.equal(money.t.planet, 'Mercury'); assert.equal(money.t.angle, 7); assert.ok(money.sex.man > money.sex.woman); assert.ok(money.many.one.length > money.many.more.length); assert.match(money.rows, /joined to Saturn, ruler of the 3rd and 4th: someone tied to that \(siblings, neighbours/); assert.ok(age(money.c, 'Mercury').word.includes('young'));
  assert.equal(fish.t.planet, 'Jupiter'); assert.equal(fish.t.angle, 7); assert.ok(fish.sex.man > fish.sex.woman); assert.ok(fish.many.one.length > fish.many.more.length); assert.match(fish.rows, /works by water/); assert.ok(looks(fish.c, 'Jupiter').found.full > 0.5);
  for (const x of [money, fish]) assert.match(x.rows.split('\n')[0], /prove nothing against a real person/);
});

test('something stolen: the planet chosen has no dignity in an angle, or rules the 7th or the hour, and is not the owner\u2019s or the thing\u2019s', () => {
  const why = {}; let taken = 0;
  for (let i = 0; i < 240; i++) {
    const c = castChart(eph, nearby(i)), house = 1 + i % 12, asker = c.houses[house].ruler, thing = c.houses[(house % 12) + 1].ruler, t = whoTook(c, { asker, thing, house }), x = c.planets[t.planet]; why[t.why] = (why[t.why] ?? 0) + 1; if ([asker, thing].includes(t.planet)) { taken++; assert.equal(t.why, 'seventh'); }
    if (t.why === 'angle') { assert.equal(x.own.length, 0); assert.ok(x.angularity === 'angular' || x.house === t.h(2)); } else { const other = CLASSICAL.filter((p) => ![asker, thing].includes(p) && !c.planets[p].own.length && c.planets[p].angularity === 'angular'); assert.deepEqual(other, []); if (t.why === 'seventh') assert.equal(t.planet, c.houses[((house + 5) % 12) + 1].ruler); if (t.why === 'hour') assert.equal(t.planet, c.hour.ruler); }
  } assert.ok(why.angle > 120 && why.seventh > 20, JSON.stringify(why)); assert.ok(taken < 8, `${taken}`);
});

test('the part on theft comes for a stolen thing, and for a lost one only where the chart leans to it', () => {
  let shown = 0, left = 0;
  for (let i = 0; i < 40; i++) { const r = judge(eph, nearby(i), i % 4 ? 'lost' : 'stolen', {}, { countedOnly: true }), has = finerPoints(eph, r, INFO).some((g) => g.id === 'thief'), note = r.extra.notes.find((x) => x.label === 'Lost or stolen?'); if (i % 4 === 0) { assert.ok(has); continue; } assert.equal(has, /^The chart leans toward theft/.test(note?.text ?? ''), note?.text); if (has) shown++; else left++; }
  assert.ok(left > 0 && shown + left === 30, `${shown} ${left}`); assert.ok(!finerPoints(eph, judge(eph, nearby(3), 'job_get'), INFO).some((g) => g.id === 'thief'));
});

test('a main ruler that meets nothing more is called void of course, and only then', () => {
  let met = 0; for (let i = 0; i < 60; i++) { const r = judge(eph, nearby(i), 'other', {}, { countedOnly: true }), c = r.lead.chart, own = [r.significators.querent, r.significators.quesited].filter((p) => p !== 'Moon' && !neighbours(c, p).next), said = finerPoints(eph, r, INFO).flatMap((g) => g.rows).filter((x) => /void of course itself/.test(x.text)); assert.equal(said.length, new Set(own).size); met += said.length; } assert.ok(met > 3, `${met}`);
});

test('the finer points are clean sentences with a source, come last in the fact sheet, and each group is on the checklist', () => {
  for (const [i, topic] of TOPICS.entries()) {
    const m = random(), r = judge(eph, m, topic.id, { subject: [1, 1, 5, 7][i % 4] }), info = { ...INFO, lat: m.lat, lon: m.lon, question: 'Should I go from Spain to Vienna?' }, groups = finerPoints(eph, r, info); assert.ok(groups.length >= 12, `${topic.id}: ${groups.length}`);
    for (const g of groups) for (const row of g.rows) { assert.doesNotMatch(row.text, /undefined|NaN|\bnull\b|\[object|\u2014|\s\s|\(\)|\.\.|\s[.,;:]|\b[Tt]he [Tt]he\b|(New|Full) the/, `${topic.id}: ${row.text}`); assert.ok(row.refs.length && row.refs.every((x) => typeof x === 'string' && x), row.text); }
    const rows = factRows(r, info), lines = rows.filter((x) => x.id), first = lines.findIndex((x) => x.kind === 'finer'), rest = lines.slice(first); assert.ok(first > 40); assert.deepEqual(rest.filter((x) => !['finer', 'rule'].includes(x.kind)).map((x) => x.kind), []);
    const items = checklist(rows, r).filter((x) => x.group === GROUPS.at(-1)); assert.deepEqual(items.map((x) => x.id), groups.map((g) => `P-${g.id}`)); for (const x of items) assert.ok(x.rules.length && x.facts.length);
    assert.ok(new TextEncoder().encode(factSheet(r, info)).length < 36000, topic.id);
  }
});
