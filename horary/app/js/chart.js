// Casts a horary chart and derives every traditional condition the judgement rules need.
import { BODY } from './ephemeris.js';
import { createSky, norm180, norm360 } from './sky.js';
import {
  ASPECTS, CHALDEAN, CLASSICAL, ELEMENT, EXALTATION, FACES, HOUSE_ANGULARITY, HOUSE_JOY, HOUSE_SCORE, MEAN_MOTION, MODERN_RULER, ORBS,
  OUTER, PLANET_NATURE, RULER, SIGNS, STARS, TERMS, TRIPLICITY, elementOf, isMasculine, modeOf,
} from './tables.js';

/** The same for every chart and every astrologer. No setting can change these. */
export const FIXED = Object.freeze({ houseSystem: 'R', terms: 'Ptolemy', zodiac: 'tropical' });
export const FIXED_WORDS = 'Regiomontanus houses, Ptolemy\u2019s terms, tropical zodiac';
export const DEFAULTS = {
  ...FIXED, node: 'true', rulers: 'traditional', triplicity: 'lilly', orbs: 'lillyWide',
  fiveDegree: 5, fiveDegreeSameSign: true, combust: 8.5, beams: 17, cazimi: 17 / 60, fortune: 'lilly',
};

export const place = (lon) => {
  const l = norm360(lon), sign = Math.floor(l / 30);
  return { lon: l, sign, degree: l - sign * 30 };
};
export const formatPosition = (lon, seconds = false) => {
  const unit = seconds ? 3600 : 60;
  // Truncate, never round up into the next degree or sign: 29:59:58 must stay in its sign.
  const total = Math.floor(norm360(lon) * unit + 1e-6), sign = Math.floor(total / (30 * unit)), rest = total - sign * 30 * unit;
  const pad = (n) => String(n).padStart(2, '0');
  const d = Math.floor(rest / unit);
  return seconds ? `${d}\u00B0${pad(Math.floor((rest % 3600) / 60))}\u2032${pad(rest % 60)}\u2033 ${SIGNS[sign]}` : `${d}\u00B0${pad(rest % 60)}\u2032 ${SIGNS[sign]}`;
};
export const antiscion = (lon) => norm360(180 - lon);

const fallOf = (sign) => EXALTATION[(sign + 6) % 12];
const rulerOf = (sign, opts) => (opts.rulers === 'modern' && MODERN_RULER[sign]) || RULER[sign];
const detrimentOf = (sign, opts) => rulerOf((sign + 6) % 12, opts);
/** The planets that rule and are judged: the seven, or all ten for a method that gives three signs to the modern ones. */
const rulersOf = (opts) => (opts.rulers === 'modern' ? [...CLASSICAL, ...OUTER] : CLASSICAL);

/** Every planet holding a dignity (or debility) at a longitude. */
export function dignitiesAt(lon, isDay, opts) {
  const { sign, degree } = place(lon);
  const trip = TRIPLICITY[opts.triplicity][elementOf(sign)];
  return {
    house: rulerOf(sign, opts), exaltation: EXALTATION[sign],
    triplicity: trip[isDay ? 0 : 1], triplicityAll: trip,
    term: TERMS[sign].find(([, end]) => degree < end)[0],
    face: FACES[sign][Math.min(2, Math.floor(degree / 10))],
    detriment: detrimentOf(sign, opts), fall: fallOf(sign),
  };
}

const POINTS = { house: 5, exaltation: 4, triplicity: 3, term: 2, face: 1 };
export const MAJOR = ['house', 'exaltation'];

/** Dignities a given planet holds at a longitude, strongest first. */
export function holds(planet, lon, isDay, opts) {
  const d = dignitiesAt(lon, isDay, opts), out = [];
  if (d.house === planet) out.push('house');
  if (d.exaltation === planet) out.push('exaltation');
  if (opts.triplicity === 'dorothean' ? d.triplicityAll.includes(planet) : d.triplicity === planet) out.push('triplicity');
  if (d.term === planet) out.push('term');
  if (d.face === planet) out.push('face');
  return out;
}

/** What a planet's dignities at a longitude are worth together. */
export const pointsAt = (planet, lon, isDay, opts) => holds(planet, lon, isDay, opts).reduce((s, k) => s + POINTS[k], 0);

export function almuten(lon, isDay, opts) {
  const scores = rulersOf(opts).map((p) => [p, pointsAt(p, lon, isDay, opts)]);
  const best = Math.max(...scores.map((s) => s[1]));
  return scores.filter((s) => s[1] === best).map((s) => s[0]);
}

function rawHouse(lon, cusps) {
  for (let h = 1; h <= 12; h++) {
    const start = cusps[h], end = cusps[(h % 12) + 1];
    if (norm360(lon - start) < norm360(end - start)) return h;
  }
  return 12;
}

/** House with the five-degree rule: a planet just before a cusp counts in the next house. */
export function houseOf(lon, cusps, opts) {
  const raw = rawHouse(lon, cusps), next = (raw % 12) + 1;
  const gap = norm360(cusps[next] - lon);
  const sameSign = place(lon).sign === place(cusps[next]).sign;
  const carried = opts.fiveDegree > 0 && gap <= opts.fiveDegree && (sameSign || !opts.fiveDegreeSameSign);
  return { house: carried ? next : raw, raw, carried, toNextCusp: gap, fromCusp: norm360(lon - cusps[raw]) };
}

const signAspect = (a, b) => {
  const d = Math.min((b - a + 12) % 12, (a - b + 12) % 12);
  return { 0: 'conjunction', 2: 'sextile', 3: 'square', 4: 'trine', 6: 'opposition' }[d] ?? null;
};

const WEEKDAY_RULER = ['Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Sun']; // JD mod 7: 0 = Monday

export function planetaryHour(eph, jd, lat, lon) {
  const latest = (event) => {
    let found = null;
    for (let t = jd - 1.6, i = 0; i < 4; i++) {
      const r = eph.riseSet(t, BODY.Sun, event, lon, lat);
      if (r === null || r > jd) break;
      found = r; t = r + 0.01;
    }
    return found;
  };
  const rise = latest('rise'), set = latest('set');
  if (rise === null || set === null) return null; // polar day or night: no sunrise to divide
  const isDay = rise > set;
  const start = isDay ? rise : set;
  const end = eph.riseSet(start + 0.01, BODY.Sun, isDay ? 'set' : 'rise', lon, lat);
  if (end === null) return null;
  const length = (end - start) / 12, index = Math.min(11, Math.floor((jd - start) / length));
  // The planetary day begins at the preceding sunrise, so night hours belong to that day.
  const weekday = Math.floor(rise + lon / 360 + 0.5) % 7;
  const dayRuler = WEEKDAY_RULER[weekday];
  const number = (isDay ? 0 : 12) + index;
  const ruler = CHALDEAN[(CHALDEAN.indexOf(dayRuler) + number) % 7];
  return { dayRuler, ruler, isDay, number: index + 1, start: start + index * length, end: start + (index + 1) * length, sunrise: rise, sunset: isDay ? end : set, minutes: length * 1440 };
}

/** `shared` lets several casts of one moment reuse the same planet positions. */
export function castChart(eph, { jd, lat, lon, alt = 0 }, options = {}, shared = null) {
  const opts = { ...DEFAULTS, ...options, ...FIXED };
  const sky = shared?.jd0 === jd ? shared : createSky(eph, jd);
  const h = eph.houses(jd, lat, lon, FIXED.houseSystem);
  const cusps = h.cusps, bodies = rulersOf(opts);
  const sunLon = sky.lon('Sun', jd);
  // Day chart: the Sun stands on the southern side of the Ascendant-Descendant axis.
  const isDay = norm360(sunLon - h.asc) >= 180;

  const planets = {};
  for (const name of [...CLASSICAL, ...OUTER]) {
    const p = sky.at(name, jd), pos = place(p.lon);
    planets[name] = {
      name, ...pos, lat: p.lat, speed: p.lonSpeed, retrograde: p.lonSpeed < 0, ...houseOf(p.lon, cusps, opts),
      classical: CLASSICAL.includes(name), antiscion: antiscion(p.lon), contrantiscion: norm360(-p.lon),
    };
    planets[name].angularity = HOUSE_ANGULARITY[planets[name].house];
  }
  const nodeRaw = eph.body(jd, opts.node === 'mean' ? BODY.MeanNode : BODY.TrueNode);
  const node = (name, l) => ({ name, ...place(l), speed: nodeRaw.lonSpeed, retrograde: nodeRaw.lonSpeed < 0, ...houseOf(l, cusps, opts), antiscion: antiscion(l) });
  const nodes = { NorthNode: node('NorthNode', nodeRaw.lon), SouthNode: node('SouthNode', nodeRaw.lon + 180) };

  for (const name of bodies) Object.assign(planets[name], condition(name));

  function condition(name) {
    const p = planets[name], nature = PLANET_NATURE[name] ?? {};
    const dignity = dignitiesAt(p.lon, isDay, opts), own = holds(name, p.lon, isDay, opts);
    const debility = [];
    if (dignity.detriment === name) debility.push('detriment');
    if (dignity.fall === name) debility.push('fall');
    // Strict (Frawley glossary): peregrine means no dignity and no detriment or fall.
    // Lilly's table also scores a planet with no dignity as peregrine; `peregrine` is that wider sense.
    const peregrine = own.length === 0;
    const fromSun = name === 'Sun' ? null : Math.abs(norm180(p.lon - sunLon));
    const sameSignAsSun = place(sunLon).sign === p.sign;
    const abs = Math.abs(p.speed), mean = MEAN_MOTION[name] ?? abs;
    const oriental = name === 'Sun' ? null : norm360(sunLon - p.lon) < 180; // rises before the Sun
    const next = sky.nextStation(name), last = sky.lastStation(name);
    const nearStation = [next, last].filter(Boolean).sort((a, b) => Math.abs(a.jd - jd) - Math.abs(b.jd - jd))[0] ?? null;
    return {
      nature, dignity, own, debility, peregrine,
      sunDistance: fromSun,
      cazimi: fromSun !== null && fromSun <= opts.cazimi,
      combust: fromSun !== null && fromSun > opts.cazimi && fromSun <= opts.combust && sameSignAsSun,
      underBeams: fromSun !== null && fromSun > opts.cazimi && fromSun <= opts.beams && !(fromSun <= opts.combust && sameSignAsSun),
      towardSun: fromSun !== null && Math.abs(norm180(sky.lon(name, jd + 0.05) - sky.lon('Sun', jd + 0.05))) < fromSun,
      swift: abs > mean, slow: abs < mean, speedRatio: abs / mean, oriental,
      nextStation: next, stationary: nearStation && abs / mean < 0.1 ? nearStation : null,
      leavesSign: sky.exitOf(name), enteredSign: sky.entryOf(name),
      joy: HOUSE_JOY[name] === p.house,
      hayz: inHayz(nature, p),
    };
  }

  // CA 113: diurnal masculine planets by day above the earth in masculine signs; nocturnal
  // feminine planets by night under the earth in feminine signs.
  function inHayz({ sect, gender }, p) {
    const above = norm360(p.lon - h.asc) >= 180;
    if (sect === 'day' && gender === 'M') return isDay && above && isMasculine(p.sign);
    if (sect === 'night' && gender === 'F') return !isDay && !above && !isMasculine(p.sign);
    return false;
  }

  // Aspects currently in orb, with the true date each one perfects or perfected.
  const orbs = ORBS[opts.orbs];
  const aspects = [];
  const names = [...CLASSICAL, ...OUTER];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const a = planets[names[i]], b = planets[names[j]];
      if (!a.classical && !b.classical) continue;
      const between = signAspect(a.sign, b.sign);
      const allowed = ((orbs[a.name] ?? 4) + (orbs[b.name] ?? 4)) / 2;
      const separation = Math.abs(norm180(a.lon - b.lon));
      for (const { name, angle } of ASPECTS) {
        const off = Math.abs(separation - angle);
        if (off > allowed) continue;
        const later = Math.abs(Math.abs(norm180(sky.lon(a.name, jd + 0.02) - sky.lon(b.name, jd + 0.02))) - angle);
        const applying = later < off;
        const list = sky.contacts(a.name, b.name);
        const exact = (applying ? list.future : list.past).find((e) => e.aspect === name) ?? null;
        aspects.push({
          a: a.name, b: b.name, aspect: name, orb: off, applying, inSign: between === name,
          partile: between === name && Math.floor(a.degree) === Math.floor(b.degree),
          exact: exact && { jd: exact.jd, days: exact.days },
          refrains: applying && between === name && !exact, // turns back or leaves the sign first
          dexter: norm360(b.lon - a.lon) > 180 ? b.name : a.name, // the planet casting backwards through the signs
        });
      }
    }
  }

  // Receptions: guest stands in a dignity of host.
  const receptions = [];
  for (const guest of bodies) {
    for (const host of bodies) {
      if (guest === host) continue;
      const by = holds(host, planets[guest].lon, isDay, opts), d = planets[guest].dignity, against = [];
      if (d.detriment === host) against.push('detriment');
      if (d.fall === host) against.push('fall');
      if (by.length || against.length) receptions.push({ guest, host, by, against });
    }
  }
  const reception = (guest, host) => receptions.find((r) => r.guest === guest && r.host === host) ?? { guest, host, by: [], against: [] };
  const mutual = [];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const [a, b] = [bodies[i], bodies[j]], x = reception(a, b).by, y = reception(b, a).by;
    if (x.length && y.length) mutual.push({ a, b, aBy: x, bBy: y, strong: x.some((k) => MAJOR.includes(k)) && y.some((k) => MAJOR.includes(k)) });
  }

  const houses = [null];
  for (let n = 1; n <= 12; n++) {
    const c = place(cusps[n]), end = cusps[(n % 12) + 1];
    const span = norm360(end - cusps[n]);
    const intercepted = SIGNS.map((_, s) => s).filter((s) => { const off = norm360(s * 30 - cusps[n]); return off > 0 && off + 30 <= span; });
    houses.push({
      number: n, ...c, ruler: rulerOf(c.sign, opts), almuten: almuten(cusps[n], isDay, opts), angularity: HOUSE_ANGULARITY[n], intercepted,
      planets: names.filter((p) => planets[p].house === n), nodes: Object.values(nodes).filter((x) => x.house === n).map((x) => x.name),
    });
  }

  // Fixed stars conjunct a planet, node, angle or cusp, judged by ecliptic longitude.
  const stars = [];
  const starPoints = [...Object.values(planets), ...Object.values(nodes)].map((p) => [p.name, p.lon])
    .concat([1, 10, 7, 4, 2, 3, 5, 6, 8, 9, 11, 12].map((n) => [`cusp ${n}`, cusps[n]]));
  for (const s of STARS) {
    const star = eph.star(jd, s.id);
    for (const [point, l] of starPoints) {
      const orb = Math.abs(norm180(star.lon - l));
      if (orb <= s.orb) stars.push({ ...s, label: s.id.replace(' Cluster', ''), ...place(star.lon), magnitude: star.magnitude, latitude: star.lat, point, orb });
    }
  }
  stars.sort((a, b) => a.orb - b.orb);

  const isWaxing = norm360(planets.Moon.lon - sunLon) < 180;
  for (const name of bodies) planets[name].score = scoreCondition(name);

  // Lilly's table of fortitudes and debilities, CA 115.
  function scoreCondition(name) {
    const p = planets[name], items = [];
    const add = (points, label) => items.push({ points, label });
    for (const m of mutual) {
      const other = m.a === name ? m.b : m.b === name ? m.a : null;
      if (!other) continue;
      if (m.aBy.includes('house') && m.bBy.includes('house') && !p.own.includes('house')) add(5, `mutual reception by house with ${other}`);
      else if (m.aBy.includes('exaltation') && m.bBy.includes('exaltation') && !p.own.includes('exaltation')) add(4, `mutual reception by exaltation with ${other}`);
    }
    for (const k of p.own) add(POINTS[k], `in own ${k}`);
    if (p.debility.includes('detriment')) add(-5, 'in detriment');
    if (p.debility.includes('fall')) add(-4, 'in fall');
    if (p.peregrine) add(-5, 'peregrine');
    const essential = items.reduce((s, x) => s + x.points, 0);
    add(HOUSE_SCORE[p.house], `in house ${p.house}`);
    if (name !== 'Sun' && name !== 'Moon') add(p.retrograde ? -5 : 4, p.retrograde ? 'retrograde' : 'direct');
    add(p.swift ? 2 : -2, p.swift ? 'swift' : 'slow'); // Lilly counts this for the Sun too (CA 179)
    if (['Saturn', 'Jupiter', 'Mars'].includes(name)) add(p.oriental ? 2 : -2, p.oriental ? 'oriental' : 'occidental');
    if (['Mercury', 'Venus'].includes(name)) add(p.oriental ? -2 : 2, p.oriental ? 'oriental' : 'occidental');
    if (name === 'Moon') add(isWaxing ? 2 : -2, isWaxing ? 'increasing in light' : 'decreasing in light');
    if (name !== 'Sun') {
      if (p.cazimi) add(5, 'cazimi, in the heart of the Sun');
      else if (p.combust) add(-5, 'combust');
      else if (p.underBeams) add(-4, 'under the Sun\u2019s beams');
      else add(5, 'free from combustion and beams');
    }
    for (const x of aspects) {
      if (!x.partile || (x.a !== name && x.b !== name)) continue;
      const other = x.a === name ? x.b : x.a;
      if (other === 'Jupiter' || other === 'Venus') { const v = { conjunction: 5, trine: 4, sextile: 3 }[x.aspect]; if (v) add(v, `partile ${x.aspect} of ${other}`); }
      if (other === 'Saturn' || other === 'Mars') { const v = { conjunction: -5, opposition: -4, square: -3 }[x.aspect]; if (v) add(v, `partile ${x.aspect} of ${other}`); }
    }
    const partile = (l) => place(l).sign === p.sign && Math.floor(place(l).degree) === Math.floor(p.degree);
    if (partile(nodes.NorthNode.lon)) add(4, 'partile conjunction of the North Node');
    if (partile(nodes.SouthNode.lon)) add(-4, 'partile conjunction of the South Node');
    if (name !== 'Saturn' && name !== 'Mars' && besieged(name)) add(-5, 'besieged by Saturn and Mars');
    for (const s of stars) {
      if (s.point !== name) continue;
      if (s.id === 'Regulus') add(6, 'with Regulus'); else if (s.id === 'Spica') add(5, 'with Spica'); else if (s.id === 'Algol') add(-5, 'with Algol');
    }
    const total = items.reduce((s, x) => s + x.points, 0);
    return { essential, accidental: total - essential, total, items };
  }

  function besieged(name) {
    const p = planets[name].lon, gap = (o) => norm180(planets[o].lon - p);
    const s = gap('Saturn'), m = gap('Mars');
    return s * m < 0 && planets.Saturn.sign === planets[name].sign && planets.Mars.sign === planets[name].sign;
  }

  const lots = castLots();
  function castLots() {
    const L = (n) => planets[n].lon, asc = h.asc, mc = h.mc;
    const lunar = asc + L('Moon') - sunLon, solar = asc + sunLon - L('Moon');
    const sect = (day, night) => norm360(isDay ? day : night);
    const hermeticFortune = sect(lunar, solar), spirit = sect(solar, lunar);
    const make = (id, label, l, formula, source, note = '') => {
      const pos = place(l);
      return { id, label, ...pos, ...houseOf(pos.lon, cusps, opts), dispositor: rulerOf(pos.sign, opts), formula, source, note };
    };
    const f = (day, night) => (isDay ? day : night);
    const list = [
      make('Fortune', 'Fortune (Lilly)', lunar, 'Asc + Moon \u2212 Sun, day and night', 'CA 143 to 144'),
      make('Spirit', 'Spirit', spirit, f('Asc + Sun \u2212 Moon', 'Asc + Moon \u2212 Sun'), 'hermetic'),
      make('Eros', 'Eros', sect(asc + L('Venus') - spirit, asc + spirit - L('Venus')), f('Asc + Venus \u2212 Spirit', 'Asc + Spirit \u2212 Venus'), 'hermetic'),
      make('Necessity', 'Necessity', sect(asc + hermeticFortune - L('Mercury'), asc + L('Mercury') - hermeticFortune), f('Asc + Fortune \u2212 Mercury', 'Asc + Mercury \u2212 Fortune'), 'hermetic'),
      make('Courage', 'Courage', sect(asc + hermeticFortune - L('Mars'), asc + L('Mars') - hermeticFortune), f('Asc + Fortune \u2212 Mars', 'Asc + Mars \u2212 Fortune'), 'hermetic'),
      make('Victory', 'Victory', sect(asc + L('Jupiter') - spirit, asc + spirit - L('Jupiter')), f('Asc + Jupiter \u2212 Spirit', 'Asc + Spirit \u2212 Jupiter'), 'hermetic'),
      make('Nemesis', 'Nemesis', sect(asc + hermeticFortune - L('Saturn'), asc + L('Saturn') - hermeticFortune), f('Asc + Fortune \u2212 Saturn', 'Asc + Saturn \u2212 Fortune'), 'hermetic'),
      make('Marriage', 'Marriage', asc + asc + 180 - L('Venus'), 'Asc + Desc \u2212 Venus', 'Frawley 62'),
      make('Career', 'Career (vocation)', mc + L('Moon') - sunLon, 'MC + Moon \u2212 Sun', 'customary', 'This formula is customary horary practice. None of the attached books prints it.'),
      make('Children', 'Children', asc + L('Jupiter') - L('Mars'), 'Asc + Jupiter \u2212 Mars, day and night', 'CA 232'),
    ];
    if (!isDay) list.splice(1, 0, make('FortuneSect', 'Fortune (hermetic, night)', solar, 'Asc + Sun \u2212 Moon by night', 'hermetic', 'Lilly mentions this night reversal and rejects it (CA 144).'));
    return list;
  }

  // The Moon's story: what she last did, what she does next, and whether she is void of course.
  const moon = moonStory();
  function moonStory() {
    const exit = sky.exitOf('Moon'), entry = sky.entryOf('Moon');
    const events = bodies.filter((p) => p !== 'Moon').flatMap((p) => sky.scan('Moon', p, jd - 2.6, exit + 2.6))
      .filter((e) => !e.aspect.includes('antisc')).map((e) => ({ ...e, days: e.jd - jd })).sort((x, y) => x.jd - y.jd);
    const past = events.filter((e) => e.jd <= jd).reverse(), future = events.filter((e) => e.jd > jd && e.jd < exit);
    const inOrb = future.some((e) => aspects.some((x) => x.applying && x.a === 'Moon' && x.b === e.b && x.aspect === e.aspect)
      || aspects.some((x) => x.applying && x.b === 'Moon' && x.a === e.b && x.aspect === e.aspect));
    const elong = norm360(planets.Moon.lon - sunLon);
    return {
      last: past[0] ?? null, lastInSign: past.find((e) => e.jd > entry) ?? null, upcoming: future, next: future[0] ?? null,
      afterSignChange: events.find((e) => e.jd >= exit) ?? null,
      voidOfCourse: future.length === 0, // makes no further aspect before leaving the sign
      nothingInOrb: !inOrb, leavesSign: exit, elongation: elong, waxing: elong < 180, viaCombusta: planets.Moon.lon >= 195 && planets.Moon.lon < 225,
      phase: ['new', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full', 'waning gibbous', 'last quarter', 'waning crescent'][Math.floor(norm360(elong + 22.5) / 45)],
    };
  }

  return {
    jd, lat, lon, alt, opts, bodies, isDay, sky, cusps, asc: h.asc, mc: h.mc, armc: h.armc, vertex: h.vertex, housesOk: h.ok,
    ascSpeed: h.ascSpeed, planets, nodes, houses, aspects, receptions, reception, mutual, lots, stars, moon,
    lot: (id) => lots.find((l) => l.id === id), hour: planetaryHour(eph, jd, lat, lon), signAspect,
    triplicityAt: (l) => dignitiesAt(l, isDay, opts).triplicityAll, termAt: (l) => dignitiesAt(l, isDay, opts).term, triplicityName: (s) => ELEMENT[elementOf(s)], mode: modeOf,
  };
}
