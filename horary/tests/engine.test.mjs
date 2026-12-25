// The ephemeris against NASA/JPL's DE421 (worked out with another program, Skyfield), and the chart built on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEphemeris, BODY } from '../app/js/ephemeris.js';
import { castChart, planetaryHour, antiscion, dignitiesAt, formatPosition, DEFAULTS, FIXED, FIXED_WORDS } from '../app/js/chart.js';
import { toJulianDay, resolveLocal, parseCoordinates, isValidDate } from '../app/js/time.js';
import { norm180 } from '../app/js/sky.js';
import { CHALDEAN, SIGNS, TERMS } from '../app/js/tables.js';
import { SCHOOLS } from '../app/js/schools.js';
import { judge } from '../app/js/judge.js';
import { factSheet } from '../app/js/facts.js';

const file = (path) => new URL(path, import.meta.url), eph = await loadEphemeris(readFileSync(file('../app/data/swisseph3.wasm')));
const gap = (a, b) => Math.abs(norm180(a - b)) * 3600, near = (a, b, within, what) => assert.ok(gap(a, b) <= within, `${what}: ${gap(a, b).toFixed(3)} seconds of arc apart`);
const MONTREAL = { lat: 45.5088, lon: -73.5878 }, moment = { jd: 2461399.388887512, ...MONTREAL };

test('Swiss Ephemeris 3.02 is inside', () => assert.equal(eph.version(), '3.02.00'));

test('planets agree with JPL DE421 from 1901 to 2039', () => {
  for (const row of JSON.parse(readFileSync(file('./jpl-de421.json')))) for (const [name, [lon, lat]] of Object.entries(row.bodies)) {
    const p = eph.body(row.jd, BODY[name]), within = name === 'Moon' ? 3 : 1; near(p.lon, lon, within, `${name} ${row.jd}`); near(p.lat, lat, within, `${name} latitude ${row.jd}`);
  }
});

test('years outside the data are refused, never estimated', () => {
  assert.throws(() => eph.body(eph.julday(1150, 1, 1, 12), BODY.Mars), /1200 to 2399/); assert.throws(() => eph.body(eph.julday(2410, 1, 1, 12), BODY.Moon), /1200 to 2399/);
  assert.ok(eph.body(eph.julday(1200, 1, 9, 0), BODY.Saturn).lon >= 0); assert.ok(eph.body(eph.julday(2399, 12, 31, 0), BODY.Pluto).lon >= 0);
});

test('clock time to Universal Time', () => {
  const at = (y, mo, d, h, mi, zone, which) => toJulianDay(eph, { year: y, month: mo, day: d, hour: h, minute: mi }, { mode: 'zone', zone, which });
  assert.equal(at(2026, 12, 24, 16, 20, 'America/Toronto').offset, -300); assert.equal(at(2026, 7, 1, 16, 20, 'America/Toronto').offset, -240); assert.equal(at(1942, 7, 1, 12, 0, 'Europe/London').offset, 120);
  assert.throws(() => at(2026, 3, 8, 2, 30, 'America/Toronto'), /skipped/); const early = at(2026, 11, 1, 1, 30, 'America/Toronto', 0), late = at(2026, 11, 1, 1, 30, 'America/Toronto', 1); assert.ok(Math.abs((late.jd - early.jd) * 24 - 1) < 1e-6); assert.match(early.notes[0], /twice/);
  assert.equal(resolveLocal('Asia/Kolkata', { year: 2026, month: 1, day: 1, hour: 0, minute: 0 })[0].offset, 330);
  const mean = toJulianDay(eph, { year: 1646, month: 1, day: 10, hour: 12, minute: 0 }, { mode: 'lmt', lon: -15, gregorian: false }); assert.ok(Math.abs(mean.jd - (eph.julday(1646, 1, 10, 13, false))) < 1e-9);
  assert.ok(!isValidDate(1900, 2, 29)); assert.ok(isValidDate(1900, 2, 29, false)); assert.ok(isValidDate(2000, 2, 29));
});

test('coordinates in the usual ways of writing them', () => {
  for (const text of ['45.5089, -73.5617', '45°30′32″N 73°33′42″W', '45 30 32 N, 73 33 42 W', 'https://www.google.com/maps/@45.5089,-73.5617,15z']) { const p = parseCoordinates(text); assert.ok(p && Math.abs(p.lat - 45.5089) < 2e-4 && Math.abs(p.lon + 73.5617) < 2e-4, `${text} gave ${JSON.stringify(p)}`); }
  for (const text of ['', 'Montreal', '95, 10', '45.5', '10, 190']) assert.ok(!parseCoordinates(text), `${text} should be refused`);
});

test('houses: order, opposite cusps, Ascendant and Midheaven', () => {
  const c = castChart(eph, moment); for (let i = 1; i <= 6; i++) near(c.cusps[i] + 180, c.cusps[i + 6], 0.001, `cusp ${i}`); let turn = 0; for (let i = 1; i <= 12; i++) { const step = norm180(c.cusps[(i % 12) + 1] - c.cusps[i]); assert.ok(step > 0, `house ${i} runs forward`); turn += step; } assert.ok(Math.abs(turn - 360) < 1e-6);
  near(c.cusps[1], c.asc, 0.001, 'Ascendant'); near(c.cusps[10], c.mc, 0.001, 'Midheaven');
});

test('every chart is Regiomontanus, in Ptolemy\u2019s terms and the tropical zodiac, whatever is asked for', () => {
  const plain = castChart(eph, moment), forced = castChart(eph, moment, { houseSystem: 'P', terms: 'egyptian', zodiac: 'sidereal' }), R = eph.houses(moment.jd, moment.lat, moment.lon, 'R').cusps, other = eph.houses(moment.jd, moment.lat, moment.lon, 'P').cusps;
  for (let i = 1; i <= 12; i++) { near(plain.cusps[i], R[i], 1e-6, `cusp ${i}`); near(forced.cusps[i], R[i], 1e-6, `cusp ${i} when Placidus is asked for`); } assert.ok(gap(R[2], other[2]) > 600, 'the two systems do differ here');
  assert.deepEqual({ houseSystem: forced.opts.houseSystem, terms: forced.opts.terms, zodiac: forced.opts.zodiac }, { ...FIXED }); assert.throws(() => { FIXED.houseSystem = 'P'; });
  assert.ok(SCHOOLS.length === 9 && SCHOOLS.every((s) => !('houseSystem' in s.options) && !('terms' in s.options)), 'no astrologer brings a setting of their own');
  const r = judge(eph, moment, 'job_get', { houseSystem: 'P' }); for (const l of r.lenses) { for (let i = 1; i <= 12; i++) near(l.chart.cusps[i], R[i], 1e-6, `${l.school.id} cusp ${i}`); for (const p of Object.values(l.chart.planets)) if (p.classical) assert.equal(p.dignity.term, plain.planets[p.name].dignity.term, `${l.school.id} ${p.name}`); }
  assert.ok(factSheet(r, { question: 'q', whenText: 'w', placeText: 'p', lat: 0, lon: 0, zone: 0 }).includes(FIXED_WORDS));
});

test('tropical: the zodiac starts where the Sun stands at the March equinox', () => {
  // 20 March 2026, 14:46 UT, and 23 September 2026, 0:05 UT, by the almanacs (to the minute: the Sun moves 2.5 seconds of arc in one).
  near(eph.body(toJulianDay(eph, { year: 2026, month: 3, day: 20, hour: 14, minute: 46 }, { mode: 'offset' }).jd, BODY.Sun).lon, 0, 3, 'March equinox'); near(eph.body(toJulianDay(eph, { year: 2026, month: 9, day: 23, hour: 0, minute: 5 }, { mode: 'offset' }).jd, BODY.Sun).lon, 180, 3, 'September equinox');
});

test('Ptolemy\u2019s terms, as Lilly lists them planet by planet (CA 57 to 77)', () => {
  const at = (sign, degree) => dignitiesAt(sign * 30 + degree - 0.5, true, DEFAULTS).term; // Lilly counts the first degree as 1
  for (const [planet, sign, from, to] of [['Saturn', 0, 27, 30], ['Saturn', 4, 1, 6], ['Saturn', 9, 26, 30], ['Jupiter', 1, 16, 22], ['Jupiter', 2, 8, 14], ['Jupiter', 8, 1, 8], ['Mars', 3, 1, 6], ['Mars', 9, 20, 25], ['Mercury', 0, 15, 21], ['Mercury', 5, 1, 7]]) for (let d = from; d <= to; d++) assert.equal(at(sign, d), planet, `${SIGNS[sign]} ${d}`);
  assert.equal(TERMS.length, 12); for (const sign of TERMS) { assert.equal(sign.at(-1)[1], 30); assert.deepEqual([...sign.map((x) => x[0])].sort(), ['Jupiter', 'Mars', 'Mercury', 'Saturn', 'Venus']); }
});

test('lots follow their formulas by day and by night', () => {
  const night = castChart(eph, moment), day = castChart(eph, { ...moment, jd: moment.jd - 0.2 }), at = (c, id) => c.planets[id].lon, lot = (c, id) => c.lots.find((l) => l.id === id)?.lon; assert.ok(!night.isDay && day.isDay);
  for (const c of [day, night]) { near(lot(c, 'Fortune'), c.opts.fortune === 'reversed' && !c.isDay ? c.asc + at(c, 'Sun') - at(c, 'Moon') : c.asc + at(c, 'Moon') - at(c, 'Sun'), 0.01, 'Fortune'); near(lot(c, 'Marriage'), c.cusps[7] + c.asc - at(c, 'Venus'), 0.01, 'Marriage'); near(lot(c, 'Career'), c.mc + at(c, 'Moon') - at(c, 'Sun'), 0.01, 'Career'); }
  assert.ok(['Fortune', 'Spirit', 'Eros', 'Necessity', 'Courage', 'Victory', 'Nemesis', 'Marriage', 'Career'].every((id) => Number.isFinite(lot(day, id))));
});

test('dignities, antiscia, nodes and stars', () => {
  assert.deepEqual([antiscion(0), antiscion(90), antiscion(105)].map((x) => Math.round(x)), [180, 90, 75]); const d = dignitiesAt(19, true, DEFAULTS); assert.equal(d.house, 'Mars'); assert.equal(d.exaltation, 'Sun'); assert.equal(d.detriment, 'Venus'); assert.equal(d.fall, 'Saturn');
  const c = castChart(eph, moment); near(c.nodes.NorthNode.lon + 180, c.nodes.SouthNode.lon, 0.001, 'nodes'); assert.ok(c.stars.length > 0 && c.stars.every((s) => Number.isFinite(s.lon) && s.point)); assert.match(formatPosition(104.9022), /^14°54′ Cancer$/); assert.equal(SIGNS.length, 12);
});

test('the planetary hours run in order from the planet of the day', () => {
  const at = (jd) => planetaryHour(eph, jd, moment.lat, moment.lon), hours = []; let jd = at(moment.jd).sunrise + 1e-5; while (hours.length < 25) { const h = at(jd); hours.push(h); jd = h.end + 1e-5; }
  assert.equal(hours[0].ruler, hours[0].dayRuler); assert.equal(hours[24].ruler, hours[24].dayRuler); assert.notEqual(hours[24].dayRuler, hours[0].dayRuler); assert.ok(Math.abs(hours[24].start - hours[0].start - 1) < 0.002);
  for (let i = 1; i < 25; i++) assert.equal(CHALDEAN.indexOf(hours[i].ruler), (CHALDEAN.indexOf(hours[i - 1].ruler) + 1) % 7);
});
