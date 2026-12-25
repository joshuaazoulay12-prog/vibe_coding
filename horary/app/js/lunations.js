// New and Full Moons around the moment of a chart, and which of them are eclipses. Everything is worked out from the Swiss
// Ephemeris places and distances of the Sun and the Moon: an eclipse happens when, near the New or Full Moon, the two shadows
// come close enough. The tests hold the results against a published list of eclipses.
import { equator, norm180, norm360 } from './sky.js';
import { RULER } from './tables.js';

// The Moon's size: its mean edge, and the slightly smaller size NASA's lists take for the dark cone, because light passes through valleys.
const RAD = Math.PI / 180, AU = 149597870.7, EARTH = 6378.137, MOON = 0.2725076 * EARTH, DARK = 0.272281 * EARTH, SUN = 695700;
const RATE = 360 / 29.530588853; // degrees a day the Moon gains on the Sun, on average

/** The latest (dir -1) or next (dir 1) time the Moon stands `angle` degrees ahead of the Sun: 0 is New, 180 is Full. */
export function syzygy(sky, jd, angle, dir) {
  const ahead = (t) => sky.lon('Moon', t) - sky.lon('Sun', t);
  let t = dir < 0 ? jd - norm360(ahead(jd) - angle) / RATE : jd + norm360(angle - ahead(jd)) / RATE;
  for (let i = 0; i < 12; i++) { const off = norm180(ahead(t) - angle); t -= off / 12.19; if (Math.abs(off) < 1e-7) break; }
  // Asked for at the very moment itself, the root may land a hair on the wrong side.
  if ((t - jd) * dir < -1e-6) return syzygy(sky, t + dir * 20, angle, dir);
  return { jd: t, kind: angle === 0 ? 'New Moon' : 'Full Moon', sun: sky.lon('Sun', t), moon: sky.lon('Moon', t) };
}

const point = ({ lon, lat }) => { const l = lon * RAD, b = lat * RAD; return [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)]; };
const between = (a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; return Math.atan2(Math.hypot(x, y, z), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]); };

/**
 * What kind of eclipse, if any, a New or Full Moon brings somewhere on the earth: null, or { type, jd, lon }, where `jd` is the
 * moment the two are nearest and `lon` the place in the zodiac. Solar: total, annular, annular and total, partial. Lunar:
 * total, partial, penumbral.
 */
export function eclipseAt(sky, s) {
  const solar = s.kind === 'New Moon', off = (t) => { const S = sky.at('Sun', t), M = sky.at('Moon', t); return between(point(solar ? S : { lon: S.lon + 180, lat: -S.lat }), point(M)); };
  if (Math.abs(sky.at('Moon', s.jd).lat) > 2) return null;
  let a = s.jd - 0.15, b = s.jd + 0.15; for (let i = 0; i < 40; i++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (off(p) < off(q)) b = q; else a = p; }
  const jd = (a + b) / 2, gap = off(jd), S = sky.at('Sun', jd), M = sky.at('Moon', jd), sunFar = S.dist * AU, moonFar = M.dist * AU;
  const sunParallax = Math.asin(EARTH / sunFar), moonParallax = Math.asin(EARTH / moonFar), sunHalf = Math.asin(SUN / sunFar), moonHalf = Math.asin(MOON / moonFar);
  const lon = solar ? s.sun : s.moon;
  if (solar) {
    // The line through the Sun and the Moon, the axis of the shadow, passes this many earth radii from the earth's centre.
    const apart = Math.sqrt(sunFar ** 2 + moonFar ** 2 - 2 * sunFar * moonFar * Math.cos(gap)), axis = moonFar * sunFar * Math.sin(gap) / apart / EARTH;
    if (gap > moonParallax - sunParallax + sunHalf + moonHalf) return null;
    // Length of the dark cone against the distance of the ground it falls on: at the earth's middle plane, and at the nearest ground.
    const slope = Math.asin((SUN - DARK) / apart), cone = DARK / Math.sin(slope), plane = Math.cos(gap) * moonFar, wide = Math.abs(plane - cone) * Math.tan(slope) / EARTH;
    if (axis > 0.9972 + wide) return { type: 'partial solar eclipse', jd, lon };
    const ground = plane - Math.sqrt(Math.max(0, 1 - axis * axis)) * EARTH;
    return { type: cone > plane ? 'total solar eclipse' : cone > ground ? 'annular and total solar eclipse' : 'annular solar eclipse', jd, lon };
  }
  const dark = 1.01 * moonParallax + sunParallax, umbra = dark - sunHalf, penumbra = dark + sunHalf; // Danjon's rule, which NASA's lists use: the air widens the earth's shadow, its flatness narrows it, together 1.01
  if (gap + moonHalf < umbra) return { type: 'total lunar eclipse', jd, lon }; if (gap - moonHalf < umbra) return { type: 'partial lunar eclipse', jd, lon };
  return gap - moonHalf < penumbra ? { type: 'penumbral lunar eclipse', jd, lon } : null;
}

const kept = new WeakMap();
/** The New and Full Moons on either side of the moment of a chart, and every eclipse of the Sun and Moon within `days` of it, nearest first. */
export function lunations(sky, days = 100) {
  let v = kept.get(sky); if (v?.days === days) return v; const jd = sky.jd0;
  const around = [0, 180].flatMap((angle) => [syzygy(sky, jd, angle, -1), syzygy(sky, jd, angle, 1)]), last = around.filter((x) => x.jd <= jd).sort((a, b) => b.jd - a.jd)[0], next = around.filter((x) => x.jd > jd).sort((a, b) => a.jd - b.jd);
  const eclipses = []; for (const angle of [0, 180]) for (const dir of [-1, 1]) for (let t = jd; ;) { const s = syzygy(sky, t, angle, dir); if (Math.abs(s.jd - jd) > days) break; const e = eclipseAt(sky, s); if (e) eclipses.push({ ...e, days: e.jd - jd }); t = s.jd + dir * 5; }
  v = { days, last, next, eclipses: eclipses.sort((a, b) => Math.abs(a.days) - Math.abs(b.days)) }; kept.set(sky, v); return v;
}

/** Which of the two lights stood above the horizon of the chart's place at a New or Full Moon. */
export function lightAbove(chart, s) {
  const { ra, dec } = equator(s.sun, 0, s.jd), turn = (chart.armc + 360.98564736629 * (s.jd - chart.jd) - ra) * RAD, here = chart.lat * RAD;
  return Math.sin(here) * Math.sin(dec * RAD) + Math.cos(here) * Math.cos(dec * RAD) * Math.cos(turn) >= 0 ? 'Sun' : 'Moon';
}
/** The New or Full Moon before the question, with the ruler of its place: at a Full Moon the place of the light that was up (Ptolemy's rule, general knowledge). */
export function lastLunation(chart) { const s = lunations(chart.sky).last, lon = s.kind === 'New Moon' || lightAbove(chart, s) === 'Sun' ? s.sun : s.moon; return { ...s, lon, ruler: RULER[Math.floor(norm360(lon) / 30)] }; }
/** The nearest eclipse whose place lies within `orb` degrees of a longitude. A penumbral one is barely an eclipse and is left out. */
export const struck = (chart, lon, orb) => lunations(chart.sky).eclipses.filter((e) => !e.type.startsWith('penumbral')).map((e) => ({ ...e, orb: Math.abs(norm180(e.lon - lon)) })).find((e) => e.orb <= orb) ?? null;
