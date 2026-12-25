// Everything calculated about a chart, as tables, and a short account of any body that is touched.
import { h } from './dom.js';
import { glyph, glyphName } from './glyphs.js';
import { FIXED_WORDS, formatPosition } from './chart.js';
import { formatWhen } from './time.js';
import { span, worthWords } from './judge.js';
import { CLASSICAL, HOUSE_MEANING, OUTER, SIGNS, STARS } from './tables.js';
import { ord, planet, position, signed, table } from './pieces.js';

const cap = (t) => t[0].toUpperCase() + t.slice(1), apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const daily = (v) => { const m = Math.round(Math.abs(v) * 60); return `${Math.floor(m / 60)}\u00B0${String(m % 60).padStart(2, '0')}\u2032`; };
const soon = (days) => (days >= 0 ? `in ${span(days)}` : `${span(days)} ago`);

/** The states that make a planet stronger or weaker, in words. */
export function states(p, c, when) {
  const out = []; if (p.retrograde) out.push('retrograde'); if (p.cazimi) out.push('in the heart of the Sun (cazimi)'); else if (p.combust) out.push(`combust, ${p.towardSun ? 'moving into' : 'leaving'} the Sun`); else if (p.underBeams) out.push('under the Sun\u2019s beams');
  if (p.stationary) out.push('standing still'); if (p.joy) out.push('in the house of its joy'); if (p.hayz) out.push('in hayz (day or night, place and sign all suit it)');
  if (p.nextStation && p.name !== 'Sun' && p.name !== 'Moon' && p.nextStation.jd - c.jd < 60) out.push(`turns ${p.nextStation.turns} ${when(p.nextStation.jd)}`); if (p.leavesSign && p.leavesSign - c.jd < 60) out.push(`leaves ${SIGNS[p.sign]} ${when(p.leavesSign)}`);
  return out;
}
const lists = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const touches = (c, lon, self) => [...CLASSICAL, ...OUTER].filter((n) => n !== self).map((n) => [glyphName(n), c.planets[n].lon]).concat([['the Ascendant', c.asc], ['the Midheaven', c.mc], ['the 7th cusp', c.cusps[7]], ['the 4th cusp', c.cusps[4]]]).filter(([, l]) => apart(l, lon) <= 1.5).map(([n, l]) => `${n} (${apart(l, lon).toFixed(1)}\u00B0)`);

/** `finer` are the groups of finer points, for the chart they were worked out for. */
export function chartTables(chart, { clock, roles = {}, pair = [], school, finer = [] }) {
  const c = chart, P = c.planets, old = (n) => c.bodies.includes(n), when = (jd, o) => formatWhen(jd, clock, { seconds: true, ...o }), m = c.moon, part = (title, ...kids) => h('details', { class: 'part-of' }, h('summary', null, title), kids);
  const planets = [...CLASSICAL, ...OUTER].map((n) => { const p = P[n], full = old(n); return [h('span', null, planet(n), roles[n] ? h('small', null, lists(roles[n])) : null), h('span', { class: 'nowrap' }, position(p.lon), p.retrograde ? [' ', glyph('retrograde', { size: 14 })] : null), `${p.house}${p.carried ? ` (within 5\u00B0 of its cusp, bodily in ${p.raw})` : ''}`, `${daily(p.speed)}${full ? `, ${p.swift ? 'swift' : 'slow'}` : ''}`, full ? cap([worthWords(p), ...states(p, c, when)].join('; ')) : p.retrograde ? 'Retrograde' : 'Direct', full ? signed(p.score.total, 0) : '']; });
  for (const n of ['NorthNode', 'SouthNode']) planets.push([planet(n), position(c.nodes[n].lon), String(c.nodes[n].house), daily(c.nodes[n].speed), n === 'NorthNode' ? 'Brings increase' : 'Brings loss', '']);
  const dignities = c.bodies.map((n) => { const d = P[n].dignity; return [planet(n), ...['house', 'exaltation', 'triplicity', 'term', 'face', 'detriment', 'fall'].map((k) => d[k] ?? 'none')]; });
  const points = c.bodies.map((n) => { const s = P[n].score; return [planet(n), signed(s.essential, 0), signed(s.accidental, 0), signed(s.total, 0), s.items.map((x) => `${x.label} ${signed(x.points, 0)}`).join(', ')]; });
  const houses = Array.from({ length: 12 }, (_, i) => { const x = c.houses[i + 1]; return [ord(i + 1), position(x.lon), planet(x.ruler), lists(x.almuten), [...x.planets, ...x.nodes].length ? lists([...x.planets, ...x.nodes].map(glyphName)) : '', `${cap(HOUSE_MEANING[i + 1])}${x.intercepted.length ? `. Holds all of ${x.intercepted.map((s) => SIGNS[s]).join(', ')}` : ''}`]; });
  const aspects = [...c.aspects].sort((a, b) => (!old(a.a) || !old(a.b)) - (!old(b.a) || !old(b.b)) || a.orb - b.orb).map((a) => { const main = pair.includes(a.a) && pair.includes(a.b), text = h(main ? 'strong' : 'span', { class: 'nowrap' }, glyph(a.a, { size: 17 }), glyph(a.aspect, { size: 15 }), glyph(a.b, { size: 17 }), `${a.a} ${a.aspect} ${a.b}`); return [text, `${a.orb.toFixed(2)}\u00B0`, `${a.applying ? 'Coming together' : 'Moving apart'}${a.inSign ? '' : ', out of sign'}`, a.exact ? `${when(a.exact.jd)}, ${soon(a.exact.days)}` : a.refrains ? 'Turns away before it is exact' : '']; });
  const receptions = c.receptions.map((r) => [planet(r.guest), planet(r.host), r.by.length ? `Welcomed: in its ${lists(r.by)}` : '', r.against.length ? `Unwelcome: in its ${lists(r.against)}` : '']);
  const lots = c.lots.map((l) => [l.label, position(l.lon), String(l.house), planet(l.dispositor), l.formula, l.source === 'hermetic' ? 'The usual formula. The attached books do not print it' : l.source === 'customary' ? 'Customary. The attached books do not print it' : l.source]);
  const stars = c.stars.map((s) => [h('span', { class: 'nowrap' }, glyph('star', { size: 14 }), s.label), position(s.lon), s.point.startsWith('cusp') ? `${ord(Number(s.point.slice(5)))} cusp` : glyphName(s.point), `${s.orb.toFixed(1)}\u00B0`, s.magnitude.toFixed(1), s.nature, s.tone > 0 ? 'Helps' : s.tone < 0 ? 'Harms' : 'Mixed', s.book ?? 'General knowledge']);
  const mirror = c.bodies.map((n) => { const a = touches(c, P[n].antiscion, n), b = touches(c, P[n].contrantiscion, n); return [planet(n), position(P[n].antiscion, false), a.join(', '), position(P[n].contrantiscion, false), b.join(', ')]; });
  return [
    part('Planets', table([['Body', 'name'], ['Place'], ['House', 'num'], ['Moves a day'], ['Condition'], ['Lilly\u2019s points', 'num']], planets)),
    part('Whose dignities each planet stands in', table([['Planet', 'name'], ['House'], ['Exaltation'], ['Triplicity'], ['Term'], ['Face'], ['Detriment'], ['Fall']], dignities, { stack: false })),
    part('Lilly\u2019s points for strength and weakness', table([['Planet', 'name'], ['Essential', 'num'], ['Accidental', 'num'], ['Total', 'num'], ['Made up of']], points)),
    part('Houses', table([['House', 'name'], ['Begins at'], ['Ruler'], ['Strongest there'], ['Holds'], ['Stands for']], houses)),
    part('Aspects', table([['Aspect', 'name'], ['Off by', 'num'], ['Now'], ['Exact']], aspects)),
    part('Receptions', table([['Planet', 'name'], ['In the sign or degrees of'], ['Good'], ['Bad']], receptions), c.mutual.length ? h('p', null, `Mutual: ${c.mutual.map((x) => `${x.a} and ${x.b} (${x.aBy[0]} and ${x.bBy[0]})${x.strong ? ', strong' : ''}`).join('; ')}.`) : null),
    part('The Moon\u2019s course', h('div', { class: 'prose' }, h('p', null, `${cap(m.phase)}, ${m.waxing ? 'growing' : 'fading'} in light, ${daily(P.Moon.speed)} a day.${m.viaCombusta ? ' She is in the via combusta (15\u00B0 Libra to 15\u00B0 Scorpio).' : ''}`), h('p', null, m.last ? `She last made a ${m.last.aspect} with ${m.last.b}, ${span(m.last.days)} ago.` : 'She has made no recent aspect.'), h('p', null, m.upcoming.length ? `Next, before she leaves ${SIGNS[P.Moon.sign]}: ${m.upcoming.map((e) => `${e.aspect} with ${e.b} ${when(e.jd)}`).join('; ')}.` : 'She makes no other aspect before she leaves her sign: void of course.'), m.afterSignChange ? h('p', null, `After that, in the next sign: ${m.afterSignChange.aspect} with ${m.afterSignChange.b}.`) : null)),
    part('Lots', table([['Lot', 'name'], ['Place'], ['House', 'num'], ['Ruler'], ['Worked out as'], ['Where from']], lots)),
    part('Fixed stars', stars.length ? table([['Star', 'name'], ['Place'], ['With'], ['Off by', 'num'], ['Brightness', 'num'], ['Nature of'], ['Effect'], ['Where from']], stars) : h('p', null, `None of the ${STARS.length} stars the app follows is close enough to a planet, node or house cusp.`)),
    part('Antiscia', h('p', { class: 'hint' }, 'An antiscion is a planet\u2019s mirror point across the line from 0\u00B0 Cancer to 0\u00B0 Capricorn; the contrantiscion is opposite to it.'), table([['Planet', 'name'], ['Antiscion'], ['Touches'], ['Contrantiscion'], ['Touches']], mirror)),
    ...(finer.length ? [part('Finer points', h('p', { class: 'hint' }, 'What else the books and the nine astrologers look at. These lines describe. They do not count in the rules\u2019 answer, but Claude weighs them in a reading.'), h('div', { class: 'prose' }, finer.map((g) => [h('h3', null, g.name), h('ul', { class: 'points' }, g.rows.map((x) => h('li', null, `${x.text} `, h('span', { class: 'hint' }, x.refs.join('; ')))))])))] : []),
    part('Day, hour and how it was calculated', h('div', { class: 'prose' }, c.hour ? h('p', null, `Day of ${c.hour.dayRuler}, hour of ${c.hour.ruler}: hour ${c.hour.number} of the ${c.hour.isDay ? 'day' : 'night'}, from ${when(c.hour.start)} to ${when(c.hour.end)} (${Math.round(c.hour.minutes)} minutes).`) : h('p', null, 'The Sun does not rise or set here on this date, so there are no planetary hours.'), h('p', null, `${c.isDay ? 'Day' : 'Night'} chart. ${FIXED_WORDS}, true node${school ? `, judged the way of ${school}` : ''}. The terms are the table Lilly prints \u201Caccording to Ptolomy\u201D (CA 104). Triplicities ${c.opts.triplicity === 'lilly' ? 'as Lilly prints them' : 'by the older scheme with three rulers'}.${c.opts.rulers === 'modern' ? ' Pluto rules Scorpio, Uranus Aquarius and Neptune Pisces, as this astrologer has it.' : ''}`), h('p', null, `Julian day ${c.jd.toFixed(6)}. Ascendant ${formatPosition(c.asc, true)}, Midheaven ${formatPosition(c.mc, true)}.`))),
  ];
}

/** One body in a few lines, shown under the figure when it is touched. */
export function account(chart, id, { clock, roles = {} }) {
  const c = chart, p = c.planets[id] ?? c.nodes[id] ?? c.lot(id); if (!p) return null; const when = (jd) => formatWhen(jd, clock, { seconds: true }), name = p.label ?? glyphName(id), lines = [];
  if (roles[id]) lines.push(`Stands for ${lists(roles[id])}.`);
  if (c.bodies.includes(id)) {
    const own = lists(c.houses.slice(1).filter((x) => x.ruler === id).map((x) => ord(x.number)));
    lines.push(`${own ? `Rules the ${own}. ` : ''}${cap([worthWords(p), ...states(p, c, when)].join('; '))}. Lilly\u2019s points: ${signed(p.score.essential, 0)} essential, ${signed(p.score.accidental, 0)} accidental.`);
    const next = c.aspects.filter((a) => (a.a === id || a.b === id) && a.applying && a.exact).sort((a, b) => a.exact.jd - b.exact.jd)[0]; if (next) lines.push(`Next exact aspect in orb: ${next.aspect} with ${next.a === id ? next.b : next.a}, ${when(next.exact.jd)}.`);
    const host = c.receptions.filter((r) => r.guest === id && r.by.some((k) => k === 'house' || k === 'exaltation')).map((r) => r.host); if (host.length) lines.push(`Received by ${lists(host)}.`);
  } else if (c.planets[id]) lines.push(p.retrograde ? 'Retrograde. It rules no house in this method.' : 'It rules no house in this method.');
  else if (c.nodes[id]) lines.push(id === 'NorthNode' ? 'Brings increase where it falls.' : 'Brings loss where it falls.');
  else lines.push(`${p.formula}. Its ruler is ${p.dispositor}.${p.note ? ` ${p.note}` : ''}`);
  const star = c.stars.filter((s) => s.point === id).map((s) => s.label); if (star.length) lines.push(`With the star ${lists(star)}.`);
  return h('div', { class: 'account' }, h('p', null, h('strong', null, glyph(id, { size: 20 }), ` ${name}, ${formatPosition(p.lon, true)}, house ${p.house}`)), lines.map((t) => h('p', null, t)));
}
