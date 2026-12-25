// Local clock time and place to Universal Time. The IANA time-zone history comes from the
// browser itself (Intl), so daylight saving and past rule changes are handled offline.

const formatters = new Map();
function partsIn(zone, ms) {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    formatters.set(zone, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const year = p.era === 'BC' ? 1 - Number(p.year) : Number(p.year);
  return { year, month: +p.month, day: +p.day, hour: +p.hour, minute: +p.minute, second: +p.second };
}
const utcMs = (y, mo, d, h, mi, s) => { const t = new Date(Date.UTC(2000, mo - 1, d, h, mi, s)); t.setUTCFullYear(y, mo - 1, d); return t.getTime(); };

/** UTC offset in minutes (east positive) that a zone used at an instant. */
export function offsetAt(zone, ms) {
  const p = partsIn(zone, ms);
  return (utcMs(p.year, p.month, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000;
}

export const formatOffset = (min) => {
  const a = Math.abs(min), h = Math.floor(a / 60), m = Math.floor(a % 60), s = Math.round((a % 1) * 60);
  return `UTC${min < 0 ? '\u2212' : '+'}${h}:${String(m).padStart(2, '0')}${s ? ':' + String(s).padStart(2, '0') : ''}`;
};

/**
 * Every instant that shows this clock time in the zone: none in a spring-forward gap,
 * two in an autumn overlap, otherwise one.
 */
export function resolveLocal(zone, { year, month, day, hour, minute, second = 0 }) {
  const naive = utcMs(year, month, day, hour, minute, second);
  const offsets = new Set([-36, -12, 0, 12, 36].map((h) => offsetAt(zone, naive + h * 3600e3)));
  return [...offsets].map((o) => ({ ms: naive - o * 60000, offset: o }))
    .filter((c) => offsetAt(zone, c.ms) === c.offset).sort((a, b) => a.ms - b.ms);
}

export const isValidDate = (y, m, d, gregorian = true) => {
  if (![y, m, d].every(Number.isInteger) || m < 1 || m > 12 || d < 1) return false;
  const leap = y % 4 === 0 && (!gregorian || y % 100 !== 0 || y % 400 === 0);
  return d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
};

/**
 * Turns what the person typed into a Julian day (UT1).
 * mode: 'zone' (IANA zone), 'offset' (fixed minutes), 'lmt' (local mean time), 'apparent' (sundial time).
 */
export function toJulianDay(eph, t, { mode, zone, offset = 0, lon = 0, gregorian = true, which = 0 }) {
  if (!isValidDate(t.year, t.month, t.day, gregorian)) throw new Error('That date does not exist in the chosen calendar.');
  const second = t.second ?? 0, notes = [];
  let minutes, ms = null; // offset east of UT; the instant in UTC, where the clock was a civil one
  if (mode === 'zone') {
    if (!gregorian) throw new Error('Old-calendar dates need local mean, apparent or fixed-offset time.');
    const found = resolveLocal(zone, { ...t, second });
    if (found.length === 0) throw new Error(`The clocks in ${zone} skipped ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')} that day (they moved forward). Check the time.`);
    if (found.length > 1) notes.push(`This clock time happened twice (clocks moved back). Using the ${which ? 'second' : 'first'} one.`);
    ({ offset: minutes, ms } = found[Math.min(which, found.length - 1)]);
    if (t.year < 1970) notes.push('Time-zone records before 1970 can be incomplete. Check the UTC offset shown.');
  } else if (mode === 'offset') minutes = offset;
  else minutes = lon * 4;

  const hours = t.hour + t.minute / 60 + second / 3600;
  let jd = eph.julday(t.year, t.month, t.day, 0, gregorian) + (hours - minutes / 60) / 24;
  if (mode === 'apparent') for (let i = 0; i < 3; i++) jd = eph.julday(t.year, t.month, t.day, 0, gregorian) + (hours - minutes / 60) / 24 - eph.equationOfTime(jd);
  // From 1972 civil time is UTC; the library applies leap seconds and UT1 itself.
  if (jd > 2441317.5 && mode !== 'lmt' && mode !== 'apparent') {
    const u = eph.revjul(jd + 1e-9), h = Math.floor(u.hour), m = Math.floor((u.hour - h) * 60);
    jd = eph.utcToJd(u.year, u.month, u.day, h, m, Math.max(0, Math.round(((u.hour - h) * 60 - m) * 60 * 1000) / 1000) % 60).ut1;
  }
  if (mode === 'offset' && gregorian) ms = utcMs(t.year, t.month, t.day, t.hour, t.minute, second) - minutes * 60000;
  return { jd, ms: ms ?? Math.round(jdToMs(jd)), offset: minutes, notes };
}
/** An instant on the device's clock (milliseconds) as a Julian day in UT1, the same way typed times are turned. */
export function instantToJd(eph, ms = Date.now()) { const d = new Date(ms); return ms < 63072000000 ? ms / 86400000 + 2440587.5 : eph.utcToJd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds() + d.getUTCMilliseconds() / 1000).ut1; }
/** The words that make a wrong AM or PM easy to see. */
export const partOfDay = (hour) => (hour < 5 ? 'in the night' : hour < 12 ? 'in the morning' : hour < 18 ? 'in the afternoon' : hour < 22 ? 'in the evening' : 'late at night');
/** What the clock on the wall shows at an instant: { year, month, day, hour, minute, second }. `clock` is a zone's name or a fixed offset in minutes. */
export const wallClock = (ms, clock) => (typeof clock === 'number' ? partsIn('UTC', ms + clock * 60000) : partsIn(clock || 'UTC', ms));
/** Was the moment known to the second? Charts from before this was kept: yes when they were cast with "Right now", which shows in the seconds. */
export function isSharp(record) { if (typeof record.sharp === 'boolean') return record.sharp; const s = (((record.moment.jd - 0.5) * 86400) % 60 + 60) % 60; return Math.min(s, 60 - s) > 1.1; }
/** The question's own moment in words, with seconds when they are known. */
export const whenAsked = (record, options = {}) => formatWhen(record.moment.ms ? record.moment.ms / 86400000 + 2440587.5 : record.moment.jd, record.clock, { seconds: isSharp(record), ...options });

export const jdToMs = (jd) => (jd - 2440587.5) * 86400000;
/** `clock` is a time zone's name, or a fixed offset in minutes. */
export function formatWhen(jd, clock, { time = true, weekday = false, seconds = false } = {}) {
  const o = { year: 'numeric', month: 'short', day: 'numeric', ...(weekday ? { weekday: 'long', month: 'long' } : {}), ...(time ? { hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}) } : {}) }, fixed = typeof clock === 'number', ms = Math.round(jdToMs(jd) / 1000) * 1000;
  try { return new Intl.DateTimeFormat('en-US', { ...o, timeZone: fixed || !clock ? 'UTC' : clock }).format(new Date(ms + (fixed ? clock * 60000 : 0))).replace(/\u202F/g, ' ') + (time && !clock && !fixed ? ' UTC' : ''); } catch { return new Date(ms).toUTCString(); }
}

/**
 * Reads coordinates in any common form: "45.5088, -73.5878", "45N30 73W35", "45°30'32\"N 73°35'16\"W",
 * "77 W 03", or a Google Maps link. Returns { lat, lon } or null.
 */
export function parseCoordinates(text) {
  const s = String(text).trim();
  const link = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ?? s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ?? s.match(/[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i);
  if (link) return check(+link[1], +link[2]);
  if (/https?:/i.test(s)) return null;
  const plain = s.match(/^\(?\s*([+\-\u2212]?\d+(?:\.\d+)?)\s*\u00B0?\s*[,;\s]\s*([+\-\u2212]?\d+(?:\.\d+)?)\s*\u00B0?\s*\)?$/);
  if (plain) return check(+plain[1].replace('\u2212', '-'), +plain[2].replace('\u2212', '-'));
  const found = {};
  const num = '(\\d+(?:\\.\\d+)?)', gap = '[\\s\u00B0\u00BA\u2032\u2019\'\u2033\u201D":]*';
  const minor = `(?:${num}(?![\\d.]*\\s*[NSEW]))?`; // a number that belongs to the next coordinate is not minutes
  const patterns = [new RegExp(`${num}\\s*([NSEW])\\s*${minor}${gap}${minor}${gap}`, 'gi'), new RegExp(`${num}${gap}${num}?${gap}${num}?${gap}([NSEW])`, 'gi')];
  // "45N30" puts the letter after the degrees; "45°30'N" puts it last.
  const letterInside = /\d\s*[NSEW]\s*\d/i.test(s) && !/[\u00B0\u00BA'\u2032]/.test(s);
  for (const m of s.matchAll(patterns[letterInside ? 0 : 1])) {
    const [d, letter, mi, se] = letterInside ? [m[1], m[2], m[3], m[4]] : [m[1], m[4], m[2], m[3]];
    if (+(mi ?? 0) >= 60 || +(se ?? 0) >= 60) return null;
    const v = +d + +(mi ?? 0) / 60 + +(se ?? 0) / 3600, L = letter.toUpperCase();
    if (L === 'N' || L === 'S') found.lat = L === 'S' ? -v : v; else found.lon = L === 'W' ? -v : v;
  }
  return found.lat === undefined || found.lon === undefined ? null : check(found.lat, found.lon);
}
const check = (lat, lon) => (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null);

export function formatCoordinate(value, positive, negative) {
  const total = Math.round(Math.abs(value) * 3600), d = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return `${d}\u00B0${String(m).padStart(2, '0')}\u2032${String(s).padStart(2, '0')}\u2033${value < 0 ? negative : positive}`;
}
