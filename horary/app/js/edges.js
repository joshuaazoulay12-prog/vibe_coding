// How near the moment stands to a change that matters. A chart cast to the second is only as good as the
// clock it was read from, so this looks ten minutes either way for the first point at which a house cusp
// enters another sign (and so gets another ruler), a planet passes into another house, or the planetary
// hour turns. Nothing here votes: it tells the person how much hangs on the exact second.
import { FIXED, houseOf, place } from './chart.js';
import { norm360 } from './sky.js';
import { CLASSICAL, OUTER, RULER, SIGNS } from './tables.js';

const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const the = (p) => (p === 'Sun' || p === 'Moon' ? `the ${p}` : p === 'NorthNode' ? 'the North Node' : p === 'SouthNode' ? 'the South Node' : p);
/** "3 minutes 20 seconds" */
export function spell(seconds) { const t = Math.round(Math.abs(seconds)), m = Math.floor(t / 60), s = t % 60, one = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; return [m ? one(m, 'minute') : '', s || !m ? one(s, 'second') : ''].filter(Boolean).join(' '); }

/**
 * Returns the nearest change of each thing, soonest first: [{ seconds, what, text, weighs }]. `seconds` is negative when the change lies
 * before the moment. `weighs` marks a change that touches the houses or the rulers this question is judged by.
 */
export function edges(eph, chart, { houses = [], rulers = [], within = 600, step = 5 } = {}) {
  const { jd, lat, lon, opts } = chart, P = chart.planets, found = new Map(), names = [...CLASSICAL, ...OUTER];
  const at = (t) => {
    const cusps = eph.houses(jd + t / 86400, lat, lon, FIXED.houseSystem).cusps, signs = cusps.map((c) => (c === undefined ? 0 : place(c).sign)), where = {};
    for (const n of names) where[n] = houseOf(norm360(P[n].lon + (P[n].speed * t) / 86400), cusps, opts).house;
    for (const n of ['NorthNode', 'SouthNode']) where[n] = houseOf(chart.nodes[n].lon, cusps, opts).house; return { signs, where };
  };
  const base = at(0);
  /** The first second at which `differs` holds, between two moments a step apart. */
  const settle = (from, to, differs) => { let a = from, b = to; while (Math.abs(b - a) > 0.5) { const m = (a + b) / 2; if (differs(at(m))) b = m; else a = m; } return to > 0 ? Math.ceil(b) : Math.floor(b); };
  const note = (key, t, dir, differs, tell) => { const id = `${key}|${dir}`; if (found.has(id)) return; const seconds = settle(t - dir * step, t, differs); found.set(id, { seconds, ...tell(at(seconds)) }); };
  for (const dir of [1, -1]) for (let t = dir * step; Math.abs(t) <= within; t += dir * step) {
    const now = at(t);
    for (let k = 1; k <= 12; k++) if (now.signs[k] !== base.signs[k]) note(`cusp${k}`, t, dir, (x) => x.signs[k] !== base.signs[k], (x) => ({ what: 'cusp', house: k, weighs: houses.includes(k) || k === 1, text: `${SIGNS[x.signs[k]]} is on the cusp of the ${ord(k)} house, and its ruler is ${the(RULER[x.signs[k]])} in place of ${the(RULER[base.signs[k]])}` }));
    for (const n of Object.keys(base.where)) if (now.where[n] !== base.where[n]) note(n, t, dir, (x) => x.where[n] !== base.where[n], (x) => ({ what: 'house', planet: n, weighs: rulers.includes(n), text: `${the(n)} counts in the ${ord(x.where[n])} house in place of the ${ord(base.where[n])}` }));
  }
  if (chart.hour) for (const [when, dir] of [[chart.hour.end, 1], [chart.hour.start, -1]]) { const seconds = Math.round((when - jd) * 86400) + (dir < 0 ? -1 : 0); if (Math.abs(seconds) <= within) found.set(`hour|${dir}`, { seconds, what: 'hour', weighs: false, text: 'the planetary hour is another one' }); }
  return [...found.values()].sort((a, b) => Math.abs(a.seconds) - Math.abs(b.seconds));
}
/** One change in a sentence. */
export const edgeWords = (e) => `${spell(e.seconds)} ${e.seconds < 0 ? 'earlier' : 'later'}, ${e.text}.`;
