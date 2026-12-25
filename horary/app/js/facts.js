// Everything the app has calculated about a chart, written out for Claude to read with the books.
// Claude is told to take these figures as given and never to calculate positions itself.
import { FIXED_WORDS, formatPosition } from './chart.js';
import { span, worthWords } from './judge.js';
import { formatWhen } from './time.js';
import { edges, edgeWords } from './edges.js';
import { CLASSICAL, HOUSE_MEANING, OUTER, SIGNS } from './tables.js';

const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const sg = (v, d = 1) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(d)}`;

/** "weeks or months", or one word when both readings agree. */
const either = (units) => [...new Set(units)].join(' or ');

export function factSheet(result, info, { testimonies = true } = {}) {
  const c = result.lead.chart, P = c.planets, L = [], line = (s = '') => L.push(s), when = (jd) => formatWhen(jd, info.zone, { seconds: true }), at = (lon) => formatPosition(lon, true);
  const S = result.significators;
  line(`QUESTION: ${info.question}`);
  if (info.background) line(`BACKGROUND GIVEN BY THE PERSON: ${info.background}`);
  line(`ASKED: ${info.whenText}, ${info.placeText} (latitude ${info.lat.toFixed(4)}, longitude ${info.lon.toFixed(4)}). The time is known to the ${info.sharp ? 'second' : 'minute, and the chart is cast for the start of that minute'}.`);
  if (info.deadline) line(`IT ONLY COUNTS IF IT HAPPENS BY: ${info.deadline}`);
  const { label, yes, no, asked } = result.topic;
  line(`KIND OF QUESTION: ${label} "Yes" means: ${yes}. "No" means: ${no}.${asked === 'reverse' ? ' The person asks it the other way round, so a plain yes to their own words is the "no" here.' : asked === 'plain' ? ' The question itself is not answered by a bare yes or no.' : ''}`);
  line(`HOUSES USED: ${S.about === 'you' ? 'the person asking' : S.about ?? 'the person asked about'} is the ${ord(S.querentHouse)} house, ruler ${S.querent}; the matter is the ${ord(S.quesitedHouse)} house, ruler ${S.quesited}. The Moon ${S.moon ? 'is a co-ruler of the person asking' : 'is not used as a co-ruler here'}.`);
  line(`ROLES: ${Object.entries(S.roles).map(([p, r]) => `${p} = ${r.join(', ')}`).join('; ')}`);
  line(`SYSTEM: ${FIXED_WORDS}; ${c.isDay ? 'day' : 'night'} chart. Positions from the Swiss Ephemeris.`);
  if (c.hour) line(`PLANETARY HOUR: day of ${c.hour.dayRuler}, hour of ${c.hour.ruler} (${c.hour.isDay ? 'day' : 'night'} hour ${c.hour.number}).`);
  line(); line('HOUSE CUSPS');
  for (let h = 1; h <= 12; h++) line(`${ord(h)}: ${at(c.cusps[h])}, ruler ${c.houses[h].ruler}${c.houses[h].planets.length ? `; holds ${c.houses[h].planets.join(', ')}` : ''}${c.houses[h].nodes.length ? `; ${c.houses[h].nodes.map((n) => (n === 'NorthNode' ? 'North Node' : 'South Node')).join(', ')}` : ''}${c.houses[h].intercepted.length ? `; intercepted ${c.houses[h].intercepted.map((s) => SIGNS[s]).join(', ')}` : ''} (${HOUSE_MEANING[h]})`);
  line(); line('PLANETS');
  for (const n of CLASSICAL) {
    const p = P[n], bits = [at(p.lon), `house ${p.house}${p.carried ? ` (by the 5-degree rule; bodily in ${p.raw})` : ''}`, p.retrograde ? 'retrograde' : 'direct', `${(Math.abs(p.speed) * 60).toFixed(1)}' a day (${p.swift ? 'swift' : 'slow'})`, worthWords(p)];
    if (p.own.length) bits.push(`own dignities: ${p.own.join(', ')}`); if (p.debility.length) bits.push(`debility: ${p.debility.join(', ')}`);
    if (p.cazimi) bits.push('cazimi'); else if (p.combust) bits.push(`combust, ${p.towardSun ? 'moving into' : 'leaving'} the Sun`); else if (p.underBeams) bits.push(`under the beams, ${p.towardSun ? 'moving toward' : 'leaving'} the Sun`);
    if (p.stationary) bits.push('stationary'); if (p.joy) bits.push('in its joy'); if (p.hayz) bits.push('in hayz');
    if (n !== 'Sun' && p.nextStation && p.nextStation.jd - c.jd < 60) bits.push(`changes direction ${when(p.nextStation.jd)}`);
    if (p.leavesSign && p.leavesSign - c.jd < 90) bits.push(`leaves ${SIGNS[p.sign]} ${when(p.leavesSign)}`);
    const d = p.dignity; bits.push(`stands in the house of ${d.house}, exaltation of ${d.exaltation ?? 'none'}, triplicity of ${d.triplicity}, term of ${d.term}, face of ${d.face}, detriment of ${d.detriment}, fall of ${d.fall ?? 'none'}`);
    bits.push(`Lilly's score ${sg(p.score.total, 0)}`, `antiscion ${formatPosition(p.antiscion)}`);
    line(`${n}: ${bits.join('; ')}`);
  }
  for (const n of OUTER) line(`${n}: ${at(P[n].lon)}; house ${P[n].house}; ${P[n].retrograde ? 'retrograde' : 'direct'}`);
  line(`North Node: ${at(c.nodes.NorthNode.lon)}, house ${c.nodes.NorthNode.house}. South Node: ${at(c.nodes.SouthNode.lon)}, house ${c.nodes.SouthNode.house}.`);
  line(); line('ASPECTS IN ORB');
  for (const a of c.aspects) line(`${a.a} ${a.aspect} ${a.b}, ${a.orb.toFixed(2)} degrees, ${a.applying ? 'applying' : 'separating'}${a.inSign ? '' : ', out of sign'}${a.exact ? `, exact ${when(a.exact.jd)} (${a.exact.days >= 0 ? 'in ' : ''}${span(a.exact.days)}${a.exact.days < 0 ? ' ago' : ''})` : a.refrains ? ', but it never completes in these signs' : ''}`);
  line(); line('THE MOON');
  const m = c.moon; line(`${m.phase}, ${m.waxing ? 'increasing' : 'decreasing'} in light${m.viaCombusta ? ', in the via combusta' : ''}. Last: ${m.last ? `${m.last.aspect} ${m.last.b}, ${span(m.last.days)} ago` : 'nothing recent'}. Next: ${m.upcoming.length ? m.upcoming.map((e) => `${e.aspect} ${e.b} in ${span(e.days)}`).join(', then ') : 'nothing before it changes sign (void of course)'}. ${m.afterSignChange ? `After changing sign: ${m.afterSignChange.aspect} ${m.afterSignChange.b}.` : ''}`);
  line(); line('RECEPTIONS (the first planet stands in the listed dignity of the second)');
  for (const r of c.receptions) line(`${r.guest} in the ${[...r.by, ...r.against].join(', ')} of ${r.host}`);
  if (c.mutual.length) line(`Mutual: ${c.mutual.map((x) => `${x.a} and ${x.b} (${x.aBy[0]}/${x.bBy[0]})`).join('; ')}`);
  line(); line('LOTS');
  for (const l of c.lots) line(`${l.label}: ${at(l.lon)}, house ${l.house}, ruler ${l.dispositor} (${l.formula}; ${l.source})`);
  line(); line('FIXED STARS');
  line(c.stars.length ? c.stars.map((s) => `${s.point} with ${s.label} (${s.orb.toFixed(1)} degrees; nature ${s.nature})`).join('; ') : 'none in orb');
  line(); line('CAUTIONS BEFORE JUDGEMENT'); line(result.cautions.length ? result.cautions.map((x) => `${x.text} [${x.refs.join('; ')}]`).join('\n') : 'none');
  line(); line('TIME: spans of degrees that could be read as time'); for (const t of result.timings) line(`${t.text}: ${t.amount.toFixed(1)} units, ${either(t.lilly)} by Lilly's scale, ${either(t.houlding)} by Houlding's${t.exact ? `; it is exact in the sky ${when(t.exact)}` : ''}`);
  if (info.eph) { const near = edges(info.eph, c, { houses: [S.querentHouse, S.quesitedHouse], rulers: [S.querent, S.quesited] }); line(); line('IF THE CLOCK WERE A LITTLE OFF: changes within ten minutes'); line(near.length ? near.slice(0, 8).map(edgeWords).join(' ') : 'none: no cusp changes its sign and no planet its house'); }
  if (testimonies) { line(); line(`WHAT THE APP'S RULES FOUND (total ${sg(result.score)}; above zero favours "yes")`); for (const t of result.testimonies) line(`${sg(t.points)} ${t.text} [${t.refs.join('; ')}]`); if (result.extra.notes.length) { line(); line('REMARKS FROM THE RULES (they do not vote)'); for (const x of result.extra.notes) line(`${x.label}: ${x.text} [${x.refs.join('; ')}]`); } }
  return L.join('\n');
}
