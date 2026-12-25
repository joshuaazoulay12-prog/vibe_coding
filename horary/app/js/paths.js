// How two significators come together (the ways a matter perfects, CA 124 to 128), what stands in
// the way (CA 110 to 113), and when it happens. Every date comes from the real ephemeris.
import { MAJOR } from './chart.js';
import { norm180 } from './sky.js';
import { ASPECTS, CHALDEAN, EXALTATION, ORBS, RULER, modeOf } from './tables.js';

const ANGLE = Object.fromEntries(ASPECTS.map((a) => [a.name, a.angle]));
export const isMajor = (e) => e.aspect in ANGLE;
export const isHard = (aspect) => aspect === 'square' || aspect === 'opposition';
export const lighter = (a, b) => CHALDEAN.indexOf(a) > CHALDEAN.indexOf(b);
const strong = (r) => r.by.some((k) => MAJOR.includes(k));

/** Half the sum of two planets' orbs: the distance at which their light meets (CA 107). */
export const reach = (chart, a, b) => ((ORBS[chart.opts.orbs][a] ?? 4) + (ORBS[chart.opts.orbs][b] ?? 4)) / 2;

function measure(chart, a, b, e) {
  const P = chart.planets;
  const orb = Math.abs(Math.abs(norm180(P[a].lon - P[b].lon)) - ANGLE[e.aspect]);
  const fast = Math.abs(P[a].speed) >= Math.abs(P[b].speed) ? a : b;
  // Degrees the quicker planet really travels before the aspect is exact (Frawley 32, 53, 70).
  const travel = Math.abs(norm180(chart.sky.lon(fast, e.jd) - P[fast].lon));
  const gapAt = (t) => Math.abs(Math.abs(norm180(chart.sky.lon(a, t) - chart.sky.lon(b, t))) - ANGLE[e.aspect]);
  // `turns`: they are moving apart now and only meet after one of them changes direction.
  const turns = e.days > 0 && gapAt(chart.jd + 0.02) > gapAt(chart.jd);
  return { a, b, aspect: e.aspect, jd: e.jd, days: e.days, orb, inOrb: orb <= reach(chart, a, b), fast, travel, turns };
}

/**
 * Third planets that reach either significator first: prohibition and frustration (CA 110 to 113). A planet comes between
 * by its body or by any aspect (CA 110 to 111). Frawley asks it of a trine as well (20), so a kind aspect counts for a
 * little less than a hard one and not for little. `pushes`: the question only asks when, for something sure to come, and
 * then what is met on the way delays it (Frawley 52).
 */
export function interference(chart, a, b, days, pushes = false) {
  const list = [];
  for (const c of chart.bodies) {
    if (c === a || c === b) continue;
    for (const to of [a, b]) {
      const e = chart.sky.contacts(to, c).future.find((x) => isMajor(x) && x.days < days - 1e-4);
      if (!e) continue;
      const other = to === a ? b : a;
      // A blocker ruled by the planet it is supposed to keep away cannot prohibit (Frawley 20).
      const ruled = chart.planets[c].dignity.house === other;
      const base = isHard(e.aspect) || e.aspect === 'conjunction' ? 1 : 0.7;
      // One in strong mutual reception with the planet it reaches does hold it back (Frawley 83).
      const bond = mutualReception(chart, c, to)?.strong ? 1.25 : 1;
      const power = Math.min(1, base * bond * (ruled ? 0.1 : 1) * (c === 'Moon' ? 0.15 : 1)) * (pushes ? 0.5 : 1);
      list.push({ by: c, to, aspect: e.aspect, days: e.days, ruled, power });
    }
  }
  return list.sort((x, y) => y.power - x.power);
}

/** The next aspect the two planets complete before either leaves its sign. */
export function direct(chart, a, b, pushes = false) {
  const e = chart.sky.contacts(a, b).future.find(isMajor);
  return e ? { kind: 'direct', ...measure(chart, a, b, e), blockers: interference(chart, a, b, e.days, pushes) } : null;
}

/** The aspect they last completed in these signs, and how far they have moved apart. */
export function separated(chart, a, b) {
  const e = chart.sky.contacts(a, b).past.find(isMajor);
  return e ? { kind: 'separated', ...measure(chart, a, b, e) } : null;
}

/** They were heading for an aspect but one turns back or changes sign first: refranation (CA 111). */
export function refrained(chart, a, b) {
  return chart.aspects.find((x) => x.refrains && ((x.a === a && x.b === b) || (x.a === b && x.b === a))) ?? null;
}

/** The last and next aspect of a planet with any other classical planet, inside its present sign. */
export function neighbours(chart, t) {
  let last = null, next = null;
  for (const c of chart.bodies) {
    if (c === t) continue;
    const { past, future } = chart.sky.contacts(t, c), p = past.find(isMajor), f = future.find(isMajor);
    if (p && (!last || p.days > last.days)) last = { ...p, with: c };
    if (f && (!next || f.days < next.days)) next = { ...f, with: c };
  }
  return { last, next };
}

/** A lighter planet leaves one significator and next reaches the other (CA 111, 125; Frawley 134). */
export function translations(chart, a, b) {
  const found = [];
  for (const t of chart.bodies) {
    if (t === a || t === b || !lighter(t, a) || !lighter(t, b)) continue;
    const { last, next } = neighbours(chart, t);
    if (!last || !next) continue;
    const there = last.with === a && next.with === b, back = last.with === b && next.with === a;
    if (!there && !back) continue;
    const left = measure(chart, t, last.with, last), to = measure(chart, t, next.with, next);
    const received = [a, b].filter((h) => chart.reception(t, h).by.some((k) => k !== 'face'));
    found.push({ kind: 'translation', via: t, a, b, from: last.with, to: next.with, aspect: next.aspect, firstAspect: last.aspect, days: next.days, jd: next.jd, fresh: left.inOrb, received, fast: t, travel: to.travel, blockers: [] });
  }
  return found;
}

/** The Moon can still carry a planet's light after passing another, while the first is within reach (CA 182). */
export function carried(chart, a, b) {
  if (a === 'Moon' || b === 'Moon') return null;
  const { last, next } = neighbours(chart, 'Moon'); if (!last || !next || ![a, b].includes(next.with)) return null;
  const from = next.with === a ? b : a, e = chart.sky.contacts('Moon', from).past.find(isMajor); if (!e || last.with === from || !measure(chart, 'Moon', from, e).inOrb) return null;
  const to = measure(chart, 'Moon', next.with, next), received = [a, b].filter((h) => chart.reception('Moon', h).by.some((k) => k !== 'face'));
  return { kind: 'translation', via: 'Moon', a, b, from, past: last.with, to: next.with, aspect: next.aspect, firstAspect: e.aspect, days: next.days, jd: next.jd, received, fast: 'Moon', travel: to.travel, blockers: [] };
}

/** One of them applies kindly to a third planet that is in strong mutual reception with the other (CA 457). */
export function bridge(chart, a, b) {
  const found = [];
  for (const c of chart.bodies) for (const [from, to] of [[a, b], [b, a]]) {
    if (c === a || c === b || !mutualReception(chart, c, to)?.strong) continue;
    const d = direct(chart, from, c); if (!d || !d.inOrb || d.turns || isHard(d.aspect) || d.blockers.some((x) => x.power >= 0.35)) continue;
    found.push({ ...d, kind: 'bridge', via: c, from, to });
  }
  return found.sort((x, y) => x.days - y.days)[0] ?? null;
}

/** Both now apply, within orb, to one heavier planet that both receive (CA 126; Frawley 18 omits the reception). */
export function collections(chart, a, b) {
  const found = [];
  for (const c of chart.bodies) {
    if (c === a || c === b || !lighter(a, c) || !lighter(b, c)) continue;
    const x = direct(chart, a, c), y = direct(chart, b, c);
    if (!x || !y || x.turns || y.turns || !x.inOrb || !y.inOrb) continue;
    const later = x.days > y.days ? x : y;
    const received = [a, b].filter((host) => chart.reception(c, host).by.length);
    found.push({ kind: 'collection', via: c, a, b, aspect: later.aspect, days: later.days, jd: later.jd, received, fast: later.fast, travel: later.travel, blockers: [] });
  }
  return found;
}

/** They complete an aspect only just after one of them enters its next sign (Frawley 42). */
export function late(chart, a, b) {
  const exits = [chart.sky.exitOf(a), chart.sky.exitOf(b)].filter(Boolean);
  if (!exits.length) return null;
  const exit = Math.min(...exits), fast = Math.max(Math.abs(chart.planets[a].speed), Math.abs(chart.planets[b].speed), 0.05);
  const window = Math.min(5 / fast, 45);
  if (exit - chart.jd > 60) return null;
  const e = chart.sky.scan(a, b, exit + 1e-4, exit + window).find(isMajor);
  if (!e) return null;
  const sign = (x) => Math.floor(chart.sky.lon(x, e.jd) / 30), gives = (guest, host) => RULER[sign(guest)] === host || EXALTATION[sign(guest)] === host;
  // How far past the boundary the one that changes sign has gone when they meet: "the moment it enters" (Frawley 42).
  const mover = chart.sky.exitOf(a) === exit ? a : b, past = chart.sky.lon(mover, e.jd) % 30, beyond = Math.min(past, 30 - past);
  return { kind: 'late', ...measure(chart, a, b, { ...e, days: e.jd - chart.jd }), received: gives(a, b), beyond, blockers: [] };
}

/** Each stands in the other's dignity: a bond even without an aspect (CA 112). */
export function mutualReception(chart, a, b) {
  const x = chart.reception(a, b), y = chart.reception(b, a);
  if (!x.by.length || !y.by.length) return null;
  return { a, b, aBy: x.by, bBy: y.by, strong: strong(x) && strong(y), some: strong(x) || strong(y) };
}

/** The Moon's next aspect to the Part of Fortune before she leaves her sign. Barclay does not call a Moon void that still makes one. */
export function moonToFortune(chart) {
  const { sky, planets: { Moon }, jd } = chart, lot = chart.lot('Fortune').lon, until = sky.exitOf('Moon'), found = [];
  for (const { name, angle } of ASPECTS) for (const at of new Set([angle, (360 - angle) % 360])) {
    const ahead = ((lot + at - Moon.lon) % 360 + 360) % 360; if (Moon.degree + ahead >= 30) continue;
    let t = jd + ahead / Moon.speed; for (let i = 0; i < 6; i++) t -= norm180(sky.lon('Moon', t) - lot - at) / sky.speed('Moon', t);
    if (t > jd && t < until) found.push({ aspect: name, jd: t, days: t - jd });
  }
  return found.sort((x, y) => x.jd - y.jd)[0] ?? null;
}

/** Closest antiscion or contrantiscion still to come within the present signs (or in orb now). */
export function shadow(chart, a, b) {
  const { past, future } = chart.sky.contacts(a, b), pick = (l) => l.find((e) => !isMajor(e)), f = pick(future), p = pick(past);
  const gap = (e) => Math.abs(norm180((e.aspect === 'antiscion' ? chart.planets[b].antiscion : chart.planets[b].contrantiscion) - chart.planets[a].lon));
  const e = [f, p].filter(Boolean).map((x) => ({ ...x, a, b, orb: gap(x), applying: x.days > 0 })).sort((x, y) => x.orb - y.orb)[0];
  return e && e.orb <= (e.applying ? 5 : 1.5) ? e : null;
}

/**
 * Degrees become a span of time. The sign (movable, common, fixed) and the house (cadent, succedent,
 * angular) of the applying planet pick the unit: CA 175 to 176, Frawley 42, 70, 135. Houlding's table
 * (53) runs the houses the other way round, so both answers are kept.
 */
export function timing(chart, path, units) {
  const p = chart.planets[path.fast], sign = { movable: 0, common: 1, fixed: 2 }[modeOf(p.sign)];
  const span = (house) => { const m = (sign + house) / 2; return [units[Math.floor(m)], units[Math.ceil(m)]]; };
  const lilly = span({ cadent: 0, succedent: 1, angular: 2 }[p.angularity]);
  const houlding = span({ angular: 0, succedent: 1, cadent: 2 }[p.angularity]);
  return { amount: path.travel, planet: path.fast, sign: modeOf(p.sign), house: p.angularity, lilly, houlding, exact: path.jd, days: path.days };
}
