// The terms Lilly uses again and again (joined, received, afflicted, beholding, a fortune in good
// condition), measured once on one chart so that every rule in lilly-1-6.js, lilly-7.js and lilly-8-12.js means the same by them.
import * as X from './paths.js';
import { MAJOR } from './chart.js';
import { norm180 } from './sky.js';
import { CLASSICAL, EXALTATION, modeOf } from './tables.js';

export const BENEFIC = ['Jupiter', 'Venus'], MALEFIC = ['Saturn', 'Mars'], LIGHTS = ['Sun', 'Moon'], ANGLES = [1, 4, 7, 10];
export const HARD = ['square', 'opposition'], SOFT = ['sextile', 'trine'];
/** What each house stands for, in plain words. */
export const OF_HOUSE = [null, 'your own doing', 'money', 'siblings, neighbours or a journey', 'a parent, or a house or land', 'children, pleasure or play', 'illness, staff or a parent\u2019s kin', 'an opponent, a rival or a lawsuit', 'death, or the other side\u2019s money', 'in-laws, belief, study or a long journey', 'a parent, a boss or an official', 'friends', 'hidden dealing or slander'];
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** One mention for each book, its pages in order: "CA 125", "Frawley 63" and "CA 61, 124 to 126" become "CA 61, 124 to 126" and "Frawley 63". */
export function cites(refs) {
  const books = new Map(); for (const r of new Set(refs)) { const m = /^([A-Z][A-Za-z]*) (\d+(?: to \d+)?(?:, \d+(?: to \d+)?)*)$/.exec(r), [book, pages] = m ? [m[1], m[2].split(', ')] : [r, []]; books.set(book, [...(books.get(book) ?? []), ...pages]); }
  const ends = (p) => { const [a, b = a] = p.split(' to ').map(Number); return [a, b]; }, inside = (p, q) => { const [a, b] = ends(p), [c, d] = ends(q); return a >= c && b <= d; };
  return [...books].map(([book, all]) => { const pages = [...new Set(all)]; return [book, pages.filter((p) => !pages.some((q) => q !== p && inside(p, q))).sort((p, q) => ends(p)[0] - ends(q)[0]).join(', ')].filter(Boolean).join(' '); });
}

export function terms(k) {
  const { chart, P, h, lord, self, say, n, heading, burnt, list } = k;
  const L = (house) => lord(h(house)), C = chart.cusps, me = self ? 'you' : 'they', my = self ? 'your' : 'their', Me = cap(me);

  const conjOrSoft = (x) => !!x && (x.aspect === 'conjunction' || SOFT.includes(x.aspect));
  /** Joined: going to an aspect or a meeting, already within reach. */
  const joins = (a, b) => { if (a === b) return null; const d = heading(a, b); return d && d.inOrb && !d.turns ? d : null; };
  /** Any aspect between them now, whether coming or going. */
  const now = (a, b) => (a === b ? null : chart.aspects.find((x) => x.inSign && ((x.a === a && x.b === b) || (x.a === b && x.b === a))) ?? null);
  const soft = (a, b) => { const x = now(a, b); return x && SOFT.includes(x.aspect) ? x : null; };
  /** Square or opposite now. */
  const crosses = (a, b) => { const x = now(a, b); return x && HARD.includes(x.aspect) ? x : null; };
  /** Together, square or opposite now. */
  const strikes = (a, b) => { const x = now(a, b); return x && (HARD.includes(x.aspect) || x.aspect === 'conjunction') ? x : null; };
  const leaves = (a, b) => { if (a === b) return null; const g = X.separated(chart, a, b); return g?.inOrb ? g : null; };
  /** Every aspect a planet still completes before it leaves its sign, in order of time. */
  const course = (p) => CLASSICAL.filter((c) => c !== p).flatMap((c) => chart.sky.contacts(p, c).future.filter(X.isMajor).map((e) => ({ ...e, with: c }))).sort((x, y) => x.days - y.days);
  const beholds = (p, house) => chart.signAspect(P[p].sign, chart.houses[house].sign);
  /** The aspect a planet throws to a degree, within five degrees. */
  const casts = (p, lon, within = 5) => { const d = Math.abs(norm180(P[p].lon - lon)); return [['conjunction', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposition', 180]].find(([, a]) => Math.abs(d - a) <= within)?.[0] ?? null; };
  const blesses = (p, lon, within) => ['conjunction', ...SOFT].includes(casts(p, lon, within));
  /** The aspect to a degree that a planet is moving toward and has nearly reached. */
  const nears = (p, lon, within = 6) => { const way = P[p].retrograde ? -1 : 1; return [['conjunction', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposition', 180]].find(([, a]) => [a, -a].some((x) => { const gap = norm180(lon + x - P[p].lon) * way; return gap >= 0 && gap <= within; }))?.[0] ?? null; };
  /** Gaining speed from one day to the next: increasing in motion and number (CA 355). */
  const quickens = (p) => { const day = (d) => Math.abs(norm180(chart.sky.lon(p, chart.jd + d + 1) - chart.sky.lon(p, chart.jd + d))); return day(0) > day(-1); };
  /** Received by house, by exaltation, or by two lesser dignities (CA 408). */
  const received = (guest, host) => { if (guest === host) return false; const by = chart.reception(guest, host).by; return by.some((x) => MAJOR.includes(x)) || by.length > 1; };
  /** A planet with house, exaltation or triplicity where a cusp falls. */
  const holds = (p, house) => { const s = chart.houses[house].sign; return [chart.houses[house].ruler, EXALTATION[s], ...chart.triplicityAt(C[house])].includes(p); };
  const sick = (p) => P[p].retrograde || burnt(P[p]) || P[p].debility.length > 0;
  const free = (p) => !sick(p);
  const fortune = (p) => BENEFIC.includes(p) && free(p);
  /** Struck by Saturn or Mars: together, square or opposite within six degrees, and not received. */
  const hurtBy = (p, except = []) => MALEFIC.find((m) => { if (m === p || except.includes(m)) return false; const x = strikes(m, p); return x && x.orb <= 6 && !received(p, m); }) ?? null;
  const above = (p) => P[p].raw >= 7, houseOf = (p) => P[p].house, mode = (p) => modeOf(P[p].sign);
  const rules = (p) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((x) => lord(h(x)) === p);
  const { last, next } = X.neighbours(chart, 'Moon');

  /** One testimony, or nothing when the condition fails. `text` may use what the condition found. */
  const t = (found, id, v, text, ...refs) => (found ? { id, v: typeof v === 'function' ? v(found) : v, text: typeof text === 'function' ? text(found) : text, refs } : null);
  /** Says one theme's testimonies, each direction held under its ceiling. */
  function theme(group, items, ceiling = 4) {
    const all = items.flat().filter((x) => x?.v);
    for (const sign of [1, -1]) { const side = all.filter((x) => Math.sign(x.v) === sign), sum = side.reduce((s, x) => s + Math.abs(x.v), 0), scale = sum > ceiling ? ceiling / sum : 1; for (const x of side) say(x.id, group, x.v * scale, x.text, x.refs); }
  }
  /** Whose doing it is: the matters of the houses a planet rules (CA 169 to 172, 305 to 306). */
  const sourceOf = (p) => several(rules(p)) || 'no house cusp';
  /** The matters of several houses, set apart by semicolons because each already holds commas. */
  function several(houses) { return [...new Set(houses.map((x) => OF_HOUSE[x]))].join('; '); }
  const names = (a) => list(a.map((p) => n(p)));

  return { L, C, me, my, Me, conjOrSoft, joins, now, soft, crosses, strikes, leaves, course, beholds, casts, blesses, nears, quickens, received, holds, sick, free, fortune, hurtBy, above, houseOf, mode, rules, last, next, t, theme, sourceOf, several, names };
}
