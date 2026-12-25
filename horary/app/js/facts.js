// Everything the app has calculated about a chart, written out for Claude to read with the books. Claude is told to
// take these figures as given and never to calculate positions itself. Each line has a number, F1, F2 and so on (R1, R2
// for what the app's own rules found), and Claude must name the lines a statement rests on, so the app can check it.
import { FIXED_WORDS, antiscion, formatPosition, place } from './chart.js';
import { span, worthWords } from './judge.js';
import { norm180 } from './sky.js';
import { formatWhen } from './time.js';
import { edges, edgeWords } from './edges.js';
import { finerPoints } from './finer.js';
import { CLASSICAL, HOUSE_MEANING, OUTER, SIGNS } from './tables.js';

const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const sg = (v, d = 1) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(d)}`;
const NODE = { NorthNode: 'North Node', SouthNode: 'South Node' };
/** "weeks or months", or one word when both readings agree. */
const either = (units) => [...new Set(units)].join(' or ');
const NAMED = new RegExp(`\\b(${[...CLASSICAL, ...OUTER].join('|')})\\b`, 'g');
/** The planets a line is about. "of the nature of Mars" is about a star, not about Mars. */
const planetsIn = (text) => [...new Set(String(text).replace(/of the nature of [^.;)]*/g, '').match(NAMED) ?? [])];

/**
 * The lines of the fact sheet: { head } for a heading, { text } for a line without a number, and { id, kind, about, text } for a
 * fact. `kind` says what sort of fact it is and `about` which planets, houses, lots or points it names.
 */
export function factRows(result, info, { testimonies = true, describe = null } = {}) {
  const c = result.lead.chart, P = c.planets, S = result.significators, rows = [], when = (jd) => formatWhen(jd, info.zone, { seconds: true }), at = (lon) => formatPosition(lon, true); let n = 0, r = 0;
  const head = (t) => rows.push({ head: t }), say = (text) => rows.push({ text }), fact = (kind, about, text, more) => { rows.push({ id: `F${++n}`, kind, about, text, ...more }); }, rule = (about, text, points) => { rows.push({ id: `R${++r}`, kind: 'rule', about, text, points }); };

  say(`QUESTION: ${info.question}`);
  if (info.background) say(`BACKGROUND GIVEN BY THE PERSON: ${info.background}`);
  say(`ASKED: ${info.whenText}, ${info.placeText} (latitude ${info.lat.toFixed(4)}, longitude ${info.lon.toFixed(4)}). The time is known to the ${info.sharp ? 'second' : 'minute, and the chart is cast for the start of that minute'}.`);
  if (info.deadline) say(`IT ONLY COUNTS IF IT HAPPENS BY: ${info.deadline}`);
  const { label, yes, no, asked } = result.topic;
  say(`KIND OF QUESTION: ${label} "Yes" means: ${yes}. "No" means: ${no}.${asked === 'reverse' ? ' The person asks it the other way round, so a plain yes to their own words is the "no" here.' : asked === 'plain' ? ' The question itself is not answered by a bare yes or no.' : ''}`);

  head('WHO IS WHO');
  fact('seat', [S.querent, `H${S.querentHouse}`], `${S.about === 'you' ? 'The person asking' : S.about ?? 'The person asked about'} is the ${ord(S.querentHouse)} house, ruler ${S.querent}`);
  fact('seat', [S.quesited, `H${S.quesitedHouse}`], `The matter asked about is the ${ord(S.quesitedHouse)} house, ruler ${S.quesited}`);
  fact('seat', ['Moon'], `The Moon ${S.moon ? 'is a co-ruler of the person asking' : 'is not used as a co-ruler here'}`);
  fact('seat', Object.keys(S.roles), `Roles: ${Object.entries(S.roles).map(([p, x]) => `${p} = ${x.join(', ')}`).join('; ')}`);
  fact('system', [], `${FIXED_WORDS}; ${c.isDay ? 'day' : 'night'} chart; positions from the Swiss Ephemeris`);
  if (c.hour) fact('hour', [c.hour.ruler, c.hour.dayRuler], `Day of ${c.hour.dayRuler}, hour of ${c.hour.ruler} (${c.hour.isDay ? 'day' : 'night'} hour ${c.hour.number})`);

  head('HOUSE CUSPS');
  for (let h = 1; h <= 12; h++) { const x = c.houses[h], other = x.almuten.filter((p) => p !== x.ruler); fact('house', [`H${h}`, x.ruler, ...x.planets, ...x.nodes], `${ord(h)}: ${at(c.cusps[h])}, ruler ${x.ruler}${other.length ? `, most dignities at the cusp ${other.join(' and ')}` : ''}${x.planets.length ? `; holds ${x.planets.join(', ')}` : ''}${x.nodes.length ? `; ${x.nodes.map((k) => NODE[k]).join(', ')}` : ''}${x.intercepted.length ? `; intercepted ${x.intercepted.map((s) => SIGNS[s]).join(', ')}` : ''} (${HOUSE_MEANING[h]})`); }

  head('PLANETS');
  for (const name of CLASSICAL) {
    const p = P[name], bits = [at(p.lon), `house ${p.house}${p.carried ? ` (by the 5-degree rule; bodily in ${p.raw})` : ''}`, p.retrograde ? 'retrograde' : 'direct', `${(Math.abs(p.speed) * 60).toFixed(1)}' a day (${p.swift ? 'swift' : 'slow'})`, worthWords(p)];
    if (p.own.length) bits.push(`own dignities: ${p.own.join(', ')}`); if (p.debility.length) bits.push(`debility: ${p.debility.join(', ')}`);
    if (p.cazimi) bits.push('cazimi'); else if (p.combust) bits.push(`combust, ${p.towardSun ? 'moving into' : 'leaving'} the Sun`); else if (p.underBeams) bits.push(`under the beams, ${p.towardSun ? 'moving toward' : 'leaving'} the Sun`);
    if (p.stationary) bits.push('stationary'); if (p.joy) bits.push('in its joy'); if (p.hayz) bits.push('in hayz');
    if (name !== 'Sun' && p.nextStation && p.nextStation.jd - c.jd < 60) bits.push(`changes direction ${when(p.nextStation.jd)}`);
    if (p.leavesSign && p.leavesSign - c.jd < 90) bits.push(`leaves ${SIGNS[p.sign]} ${when(p.leavesSign)}`);
    const d = p.dignity; bits.push(`stands in the house of ${d.house}, exaltation of ${d.exaltation ?? 'none'}, triplicity of ${d.triplicity}, term of ${d.term}, face of ${d.face}, detriment of ${d.detriment}, fall of ${d.fall ?? 'none'}`);
    bits.push(`Lilly's score ${sg(p.score.total, 0)}`, `antiscion ${formatPosition(p.antiscion)}`);
    fact('planet', [name], `${name}: ${bits.join('; ')}`);
  }
  for (const name of OUTER) fact('planet', [name], `${name}: ${at(P[name].lon)}; house ${P[name].house}; ${P[name].retrograde ? 'retrograde' : 'direct'}`);
  for (const k of ['NorthNode', 'SouthNode']) fact('node', [k], `${NODE[k]}: ${at(c.nodes[k].lon)}, house ${c.nodes[k].house}`);

  head('ASPECTS IN ORB');
  for (const a of c.aspects) fact('aspect', [a.a, a.b], `${a.a} ${a.aspect} ${a.b}, ${a.orb.toFixed(2)} degrees, ${a.applying ? 'applying' : 'separating'}${a.inSign ? '' : ', out of sign'}${a.exact ? `, exact ${when(a.exact.jd)} (${a.exact.days >= 0 ? 'in ' : ''}${span(a.exact.days)}${a.exact.days < 0 ? ' ago' : ''})` : a.refrains ? ', but it never completes in these signs' : ''}`);
  const near = shadows(c); for (const x of near) fact('shadow', [x.a, x.b], `${x.a} ${x.kind} ${x.b}, ${x.orb.toFixed(2)} degrees`);

  const next = comingAspects(result); if (next.length) { head('EXACT ASPECTS STILL TO COME, in the order they happen, while both planets stay in the signs they hold now'); for (const e of next) fact('coming', [e.a, e.b], `${e.a} ${e.aspect} ${e.b}: ${when(e.jd)}, in ${span(e.days)}`); }

  head('THE MOON');
  const m = c.moon; fact('moon', ['Moon'], `${m.phase}, ${m.waxing ? 'increasing' : 'decreasing'} in light${m.viaCombusta ? ', in the via combusta' : ''}`);
  fact('moon', ['Moon', m.last?.b].filter(Boolean), `Her last aspect: ${m.last ? `${m.last.aspect} ${m.last.b}, ${span(m.last.days)} ago` : 'nothing recent'}`);
  fact('moon', ['Moon', ...m.upcoming.map((e) => e.b)], `Her next aspects: ${m.upcoming.length ? m.upcoming.map((e) => `${e.aspect} ${e.b} in ${span(e.days)}`).join(', then ') : 'nothing before she changes sign (void of course)'}${m.afterSignChange ? `. After changing sign: ${m.afterSignChange.aspect} ${m.afterSignChange.b}` : ''}`);

  head('RECEPTIONS (the first planet stands in the listed dignity of the second)');
  for (const x of c.receptions) fact('reception', [x.guest, x.host], `${x.guest} in the ${[...x.by, ...x.against].join(', ')} of ${x.host}`);
  for (const x of c.mutual) fact('mutual', [x.a, x.b], `Mutual reception: ${x.a} and ${x.b} (${x.a} in the ${x.aBy[0]} of ${x.b}, ${x.b} in the ${x.bBy[0]} of ${x.a})`);

  head('LOTS'); for (const l of c.lots) fact('lot', [`L:${l.id}`, l.dispositor], `${l.label}: ${at(l.lon)}, house ${l.house}, ruler ${l.dispositor} (${l.formula}; ${l.source})`);
  head('FIXED STARS'); if (c.stars.length) for (const s of c.stars) fact('star', [s.point.startsWith('cusp ') ? `H${s.point.slice(5)}` : s.point], `${s.point} with ${s.label} (${s.orb.toFixed(1)} degrees; nature ${s.nature})`); else fact('star', [], 'None of the 43 stars is in orb of a planet, a node or a cusp');
  head('CAUTIONS BEFORE JUDGEMENT'); if (result.cautions.length) for (const x of result.cautions) fact('caution', planetsIn(x.text), `${x.text} [${x.refs.join('; ')}]`); else fact('caution', [], 'None of the traditional warnings applies');
  if (result.timings.length) { head('TIME: spans of degrees that could be read as time'); for (const t of result.timings) fact('time', planetsIn(t.text), `${t.text}: ${t.amount.toFixed(1)} units, ${either(t.lilly)} by Lilly's scale, ${either(t.houlding)} by Houlding's${t.exact ? `; it is exact in the sky ${when(t.exact)}` : ''}`); }
  if (info.eph) { const close = edges(info.eph, c, { houses: [S.querentHouse, S.quesitedHouse], rulers: [S.querent, S.quesited] }).slice(0, 8); head('IF THE CLOCK WERE A LITTLE OFF: changes within ten minutes'); if (close.length) for (const e of close) fact('clock', planetsIn(e.text), edgeWords(e)); else fact('clock', [], 'No cusp changes its sign and no planet its house'); }
  if (describe) { head(describe.title.toUpperCase()); for (const x of describe.rows) fact('describe', planetsIn(`${x.label} ${x.text}`), `${x.label}: ${x.text} [${x.refs.join('; ')}]`); }
  // Last of the numbered facts, so that the numbers above stay the same whatever is added here.
  if (info.eph) for (const g of finerPoints(info.eph, result, info)) { head(g.name.toUpperCase()); for (const x of g.rows) fact('finer', planetsIn(x.text), `${x.text} [${x.refs.join('; ')}]`, { group: g.id, name: g.name }); }
  if (testimonies) {
    head(`WHAT THE APP'S RULES FOUND (total ${sg(result.score)}; above zero favours "yes")`); for (const t of result.testimonies) rule(planetsIn(t.text), `${sg(t.points)} ${t.text} [${t.refs.join('; ')}]`, t.points);
    if (result.extra.notes.length) { head('REMARKS FROM THE RULES (they do not vote)'); for (const x of result.extra.notes) rule(planetsIn(`${x.label} ${x.text}`), `${x.label}: ${x.text} [${x.refs.join('; ')}]`, 0); }
  }
  return rows;
}

/** Planets and angles that meet by antiscion or contrantiscion within two degrees. */
export function shadows(c, orb = 2) {
  const points = [...CLASSICAL.map((p) => [p, c.planets[p].lon]), ['Ascendant', c.asc], ['Midheaven', c.mc]], out = [];
  points.forEach(([a, x], i) => { for (const [b, y] of points.slice(i + 1)) { if (a === 'Ascendant' && b === 'Midheaven') continue; const near = Math.abs(norm180(antiscion(x) - y)), far = Math.abs(norm180(antiscion(x) + 180 - y)); if (near <= orb) out.push({ a, b, kind: 'by antiscion with', orb: near }); else if (far <= orb) out.push({ a, b, kind: 'by contrantiscion with', orb: far }); } });
  return out.sort((p, q) => p.orb - q.orb);
}

/** Every exact aspect still to come among the seven planets, in order, while both stay in the signs they hold now. */
export function comingAspects(result, most = 26) {
  const c = result.lead.chart, list = c.moon.upcoming.map((e) => ({ a: 'Moon', b: e.b, aspect: e.aspect, jd: e.jd, days: e.days })), far = Math.min(400, Math.max(45, ...result.timings.filter((t) => t.exact).map((t) => t.exact - c.jd + 1)));
  CLASSICAL.forEach((a, i) => { for (const b of CLASSICAL.slice(i + 1)) if (a !== 'Moon' && b !== 'Moon') for (const e of c.sky.contacts(a, b).future) if (!e.aspect.includes('antisc') && e.days <= far) list.push({ a, b, aspect: e.aspect, jd: e.jd, days: e.days }); });
  return list.sort((x, y) => x.jd - y.jd).slice(0, most);
}

/** The lines as text. With `ids` each fact starts with its number. */
export function factText(rows, { ids = true } = {}) { return rows.map((x, i) => (x.head ? `${i ? '\n' : ''}${x.head}` : ids && x.id ? `${x.id} ${x.text}` : x.text)).join('\n'); }
export const factSheet = (result, info, options) => factText(factRows(result, info, options), { ids: false });
/** The sign a longitude falls in, in words. */
export const signOf = (lon) => SIGNS[place(lon).sign];
