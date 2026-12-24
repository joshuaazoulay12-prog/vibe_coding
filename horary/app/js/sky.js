// Motion over time: when planets change sign, turn, and perfect aspects with each other.
// Every "will it perfect?" answer in the app comes from these real ephemeris searches,
// never from adding degrees by hand.
import { BODY } from './ephemeris.js';
import { ASPECTS } from './tables.js';

export const norm360 = (x) => ((x % 360) + 360) % 360;
export const norm180 = (x) => { const y = norm360(x); return y > 180 ? y - 360 : y; };

const STEP = { Moon: 0.2, Mercury: 1, Venus: 1, Sun: 1, Mars: 1, Jupiter: 2, Saturn: 2, Uranus: 4, Neptune: 4, Pluto: 4 };
const HORIZON_DAYS = 1100; // about three years: longer than any classical planet stays in one sign

/** Bisection on a sign change of f in [a, b]; about 0.1 second of time precision. */
function solve(f, a, b) {
  let fa = f(a);
  for (let i = 0; i < 60 && b - a > 1e-6; i++) {
    const m = (a + b) / 2, fm = f(m);
    if ((fa <= 0) === (fm <= 0)) { a = m; fa = fm; } else b = m;
  }
  return (a + b) / 2;
}

export function createSky(eph, jd0) {
  const cache = new Map();
  const at = (body, jd) => {
    const key = `${body}@${jd}`;
    let v = cache.get(key);
    if (!v) { v = eph.body(jd, BODY[body]); cache.set(key, v); }
    return v;
  };
  const lon = (body, jd) => at(body, jd).lon;
  const speed = (body, jd) => at(body, jd).lonSpeed;

  /** Next (dir 1) or previous (dir -1) time the body crosses a sign boundary. */
  function signChange(body, dir) {
    const sign = Math.floor(lon(body, jd0) / 30), step = STEP[body] * dir;
    for (let t = jd0; Math.abs(t - jd0) < HORIZON_DAYS; t += step) {
      const next = t + step;
      if (Math.floor(lon(body, next) / 30) !== sign) {
        const inside = (x) => (Math.floor(lon(body, x) / 30) === sign ? -1 : 1);
        let a = t, b = next;
        for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (inside(m) < 0) a = m; else b = m; }
        return (a + b) / 2;
      }
    }
    return null;
  }

  function station(body, dir) {
    if (body === 'Sun' || body === 'Moon') return null;
    const step = STEP[body] * dir;
    for (let t = jd0; Math.abs(t - jd0) < HORIZON_DAYS; t += step) {
      if ((speed(body, t) < 0) !== (speed(body, t + step) < 0)) {
        const when = solve((x) => speed(body, x), Math.min(t, t + step), Math.max(t, t + step));
        return { jd: when, turns: speed(body, when + 0.5) < 0 ? 'retrograde' : 'direct', lon: lon(body, when) };
      }
    }
    return null;
  }

  // Aspect exact when lonA - lonB hits one of these; antiscia when lonA + lonB does.
  const DIFFERENCES = ASPECTS.flatMap(({ name, angle }) => (angle === 0 || angle === 180 ? [[angle, name]] : [[angle, name], [360 - angle, name]]));
  const SUMS = [[180, 'antiscion'], [0, 'contrantiscion']];

  function scan(a, b, from, to) {
    const found = [];
    const step = Math.min(STEP[a], STEP[b]);
    const search = (value, targets) => {
      let t = from, v = value(from);
      while (t < to) {
        const next = Math.min(t + step, to), w = value(next);
        for (const [angle, name] of targets) {
          const d0 = norm180(v - angle), d1 = norm180(w - angle);
          if (Math.abs(d0) < 60 && Math.abs(d1) < 60 && (d0 <= 0) !== (d1 <= 0)) {
            const when = solve((x) => norm180(value(x) - angle), t, next);
            found.push({ jd: when, a, b, aspect: name });
          }
        }
        t = next; v = w;
      }
    };
    search((x) => norm360(lon(a, x) - lon(b, x)), DIFFERENCES);
    search((x) => norm360(lon(a, x) + lon(b, x)), SUMS);
    return found.sort((p, q) => p.jd - q.jd);
  }

  const memo = (fn) => { const m = new Map(); return (...k) => { const key = k.join('|'); if (!m.has(key)) m.set(key, fn(...k)); return m.get(key); }; };
  const exitOf = memo((body) => signChange(body, 1));
  const entryOf = memo((body) => signChange(body, -1));
  const nextStation = memo((body) => station(body, 1));
  const lastStation = memo((body) => station(body, -1));
  const limit = (body, dir) => (dir > 0 ? exitOf(body) ?? jd0 + HORIZON_DAYS : entryOf(body) ?? jd0 - HORIZON_DAYS);

  /** All contacts between two bodies while both stay in the signs they hold now. */
  const contacts = memo((a, b) => {
    const from = Math.max(limit(a, -1), limit(b, -1)), to = Math.min(limit(a, 1), limit(b, 1));
    const list = scan(a, b, from, to).map((e) => ({ ...e, days: e.jd - jd0 }));
    return { past: list.filter((e) => e.days <= 0).reverse(), future: list.filter((e) => e.days > 0), until: to - jd0 };
  });

  return { jd0, at, lon, speed, scan, exitOf, entryOf, nextStation, lastStation, contacts };
}
