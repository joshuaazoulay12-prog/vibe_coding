// Guido Bonatti's considerations, from "Anima Astrologiae" (London 1676: his Latin put into English by Henry Coley and published by
// William Lilly). Page numbers are the printed pages. The general rules he shares with Lilly are in judge.js; here is what his lens
// adds: seventeen ways the Moon is afflicted and ten ways another planet is, the ruler of the last New or Full Moon, eclipses,
// the Nodes, Mars in an angle, and what is undone after it seemed done.
//
// Settled here, because he leaves it open or speaks for his own tables: his lists count aspects still to be completed, since he
// calls a planet free one minute after the exact aspect (24); the ends of signs are read by Ptolemy's terms, like every chart in
// this app; the Moon has "little light" in the last 27 degrees before the New Moon; the angles "of the thing asked" are the 1st,
// 4th, 7th and 10th counted from its house. Of his eighth affliction of planets only the part about dignity is counted, because the
// part about the Sun runs against his page 62.
import { MAJOR } from './chart.js';
import { degreeAt } from './lists.js';
import { lastLunation, struck } from './lunations.js';
import { neighbours } from './paths.js';
import { norm180, norm360 } from './sky.js';
import { CLASSICAL, HOUSE_MEANING, TERMS, modeOf } from './tables.js';

const MALEFIC = ['Saturn', 'Mars'], BENEFIC = ['Jupiter', 'Venus'], HARD = ['conjunction', 'square', 'opposition'], SOFT = ['sextile', 'trine'], NODE = { NorthNode: 'North Node', SouthNode: 'South Node' };
const ord = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
/** The aspect two signs have, if they see each other at all. */
export const sight = (a, b) => ({ 0: 'conjunction', 2: 'sextile', 3: 'square', 4: 'trine', 6: 'opposition' })[Math.min((b - a + 12) % 12, (a - b + 12) % 12)] ?? null;
/** His "perfect reception": the guest stands in the host's house or exaltation, or in two of its smaller dignities (7 to 8, 10). */
export const taken = (chart, guest, host) => { const by = chart.reception(guest, host).by; return by.some((k) => MAJOR.includes(k)) || by.length >= 2; };
/** The aspects a planet is still completing with the other six, nearest first. */
const joins = (chart, p) => chart.aspects.filter((x) => x.inSign && x.applying && !x.refrains && (x.a === p || x.b === p)).map((x) => ({ aspect: x.aspect, orb: x.orb, days: x.exact?.days ?? 1e9, with: x.a === p ? x.b : x.a })).filter((x) => CLASSICAL.includes(x.with)).sort((x, y) => x.days - y.days);
/** The nearer Node and how far off it is in the zodiac. */
export const nearNode = (chart, lon) => Object.keys(NODE).map((k) => ({ name: NODE[k], orb: Math.abs(norm180(chart.nodes[k].lon - lon)), house: chart.nodes[k].house, lon: chart.nodes[k].lon })).sort((a, b) => a.orb - b.orb)[0];
/** Between two planets of one kind: the one it last left and the one it next meets, by any aspect. */
export function hemmed(chart, p) {
  const { last, next } = neighbours(chart, p); if (!last || !next || last.with === next.with) return null;
  const kind = [MALEFIC, BENEFIC].find((k) => k.includes(last.with) && k.includes(next.with)); return kind ? { good: kind === BENEFIC, last, next } : null;
}
const hurt = (chart, p) => joins(chart, p).find((x) => MALEFIC.includes(x.with) && HARD.includes(x.aspect) && !taken(chart, p, x.with));
/** One it is joining that stands in its own fall or detriment; for the Moon also one in hers (7). */
const ruined = (chart, p) => { const x = joins(chart, p).find((y) => chart.planets[y.with].debility.length || (p === 'Moon' && [7, 9].includes(chart.planets[y.with].sign))); return x && { ...x, why: chart.planets[x.with].debility.length ? `which is in its ${chart.planets[x.with].debility[0]}` : 'which stands in the sign of her fall or detriment' }; };

/** Which of his seventeen afflictions the Moon has (6 to 9): [{ id, text }]. */
export function moonHarm(chart) {
  const P = chart.planets, M = P.Moon, ahead = norm360(M.lon - P.Sun.lon), d = degreeAt(M.lon), node = nearNode(chart, M.lon), hard = hurt(chart, 'Moon'), fallen = ruined(chart, 'Moon'), h = hemmed(chart, 'Moon'), ruler = chart.houses[1].ruler, out = [], add = (id, test, text) => { if (test) out.push({ id, text }); };
  add('sun', M.towardSun ? M.sunDistance <= 15 : M.sunDistance <= 12, `${M.sunDistance.toFixed(1)}\u00B0 from the Sun, ${M.towardSun ? 'going into his rays' : M.sunDistance < 5 ? 'only just past him' : 'past the worst but still faint'}`);
  add('debility', M.debility.length, `in her ${M.debility[0]}`); add('fallen', fallen, fallen && `joined to ${fallen.with}, ${fallen.why}`);
  add('full', ahead >= 168 && ahead < 180, 'in the last 12\u00B0 before she stands opposite the Sun');
  add('hard', hard, hard && `going to the ${hard.aspect} of ${hard.with} without reception`);
  add('node', node.orb <= 12, `${node.orb.toFixed(1)}\u00B0 from the ${node.name}`); add('gemini', M.sign === 2, 'in Gemini, the twelfth sign from her own');
  add('end', M.degree >= TERMS[M.sign].at(-2)[1], 'at the end of a sign, in the term of an infortune');
  const poor = [6, 8, 9, 12], there = joins(chart, 'Moon').find((x) => poor.includes(P[x.with].house)), alone = poor.includes(M.house) && ruler !== 'Moon' && !taken(chart, 'Moon', ruler) && !taken(chart, ruler, 'Moon');
  add('house', alone || there || M.house === 3, alone ? `in the ${ord(M.house)} house without reception with the Ascendant` : there ? `joined to ${there.with} in the ${ord(P[there.with].house)} house` : 'in the 3rd house, a cadent one, though it is her joy');
  add('combusta', chart.moon.viaCombusta, 'in the combust way'); const lost = !M.own.length && 'without any dignity where she is'; add(chart.moon.voidOfCourse ? 'void' : 'wild', chart.moon.voidOfCourse || lost, chart.moon.voidOfCourse ? `void of course${lost ? ` and ${lost}` : ''}` : lost); add('slow', M.slow, 'slow');
  add('light', ahead > 333, 'almost without light'); add('besieged', h && !h.good, h && `between ${h.last.with} and ${h.next.with}`);
  add('lame', d.lame, 'in a lame degree'); add('pitted', d.pitted, 'in a pitted degree'); add('smoky', d.light === 'smoky', 'in a smoky degree'); add('dark', d.light === 'dark', 'in a dark degree');
  return out;
}

/** Which of his ten afflictions another planet has (9 to 10): [{ id, text }]. */
export function planetHarm(chart, name) {
  if (name === 'Moon') return moonHarm(chart);
  const P = chart.planets, p = P[name], asc = chart.houses[1].sign, hard = hurt(chart, name), fallen = ruined(chart, name), h = hemmed(chart, name), node = nearNode(chart, p.lon), out = [], add = (id, test, text) => { if (test) out.push({ id, text }); }, blind = !sight(p.sign, asc), next = joins(chart, name)[0], left = neighbours(chart, name).last;
  add('cadent', p.angularity === 'cadent' || blind, p.angularity === 'cadent' ? `cadent, in the ${ord(p.house)} house` : 'in a sign that does not see the Ascendant');
  add('retrograde', p.retrograde, 'retrograde'); add('sun', name !== 'Sun' && !p.cazimi && p.sunDistance <= 15, 'within 15\u00B0 of the Sun');
  add('hard', hard, hard && `going to the ${hard.aspect} of ${hard.with} without reception`); add('besieged', h && !h.good && ![h.last.with, h.next.with].some((x) => taken(chart, name, x)), h && `between ${h.last.with} and ${h.next.with}`);
  add('fallen', fallen, fallen && `joined to ${fallen.with}, ${fallen.why}`);
  add('partner', next && (!sight(P[next.with].sign, asc) || (left && taken(chart, name, left.with) && !taken(chart, name, next.with))), next && (!sight(P[next.with].sign, asc) ? `joined to ${next.with}, which does not see the Ascendant` : `leaving ${left?.with}, that received it, for ${next.with}, that does not`));
  add('wild', p.peregrine, 'without any dignity where it is'); add('node', node.orb <= 5 && Math.abs(p.lat) < 0.5, `with the ${node.name} and without latitude`); add('own', p.debility.includes('detriment'), 'in the seventh sign from its own');
  return out;
}

// Kinds where "yes" means that a thing comes about, and kinds where it means that all goes well for the one asked about.
export const DONE = ['union', 'keep', 'property', 'gamble', 'leave', 'lost', 'hidden', 'release', 'title'], WELL = [...DONE, 'condition', 'contest', 'health', 'survive', 'safe', 'love', 'when'];
const FROM_OTHERS = ['job_get', 'job_back', 'wage', 'money_owed', 'inherit', 'estate', 'visa', 'treasure'];

/** What his considerations add to the votes of his lens. */
export function bonattiRules({ chart, P, A, B, Q, H, topic, say, remark, n, list, moonAllowed, path }) {
  const M = P.Moon, sides = [...new Set([A, B])], done = DONE.includes(topic.mode), well = WELL.includes(topic.mode), asc = chart.houses[1].sign;
  if (done) {
    const L = lastLunation(chart), r = L.ruler, from = ((P[r].house - H + 12) % 12) + 1, what = `${r}, ruler of the last ${L.kind},`;
    if ([1, 4, 7, 10].includes(from)) say('bonatti.lunation', 'Moon', 1.5, `${what} stands in ${from === 1 ? 'the very house of the matter' : `the ${ord(from)} house from the matter, an angle of it`}: it comes about unless it is spoiled by one\u2019s own fault.`, ['Bonatti 53 to 54']);
    else if (P[r].angularity === 'cadent') say('bonatti.lunationCadent', 'Moon', -1.5, `${what} is cadent and in no angle of the matter: it hardly ever comes about, however good the rest looks.`, ['Bonatti 53 to 54']);
    else if (P[r].house === 1) say('bonatti.lunation', 'Moon', 0.6, `${what} is in the Ascendant: with help from the other rulers it is done with ease.`, ['Bonatti 53 to 54']);
    // Both far from the angles: past 25 degrees after one and not yet 5 before the next (45 to 47, 65). Journeys are the exception.
    const far = (p) => { const since = Math.min(...[1, 4, 7, 10].map((h) => norm360(P[p].lon - chart.cusps[h]))), until = Math.min(...[1, 4, 7, 10].map((h) => norm360(chart.cusps[h] - P[p].lon))); return since > 25 && until > 5; };
    if (!['leave'].includes(topic.mode) && !['return', 'runaway'].includes(topic.id) && B !== 'Moon' && far(B) && far('Moon')) say('bonatti.farFromAngles', 'House', -1.5, `${n(B)} and the Moon are both more than 25\u00B0 past an angle: it is not accomplished.`, ['Bonatti 64 to 65']);
    if (path?.jd && ['direct', 'translation'].includes(path.kind)) {
      const after = CLASSICAL.filter((p) => p !== A && p !== B && p !== path.via && MALEFIC.includes(p) && A !== B).flatMap((p) => chart.sky.contacts(B, p).future.filter((e) => HARD.includes(e.aspect) && e.jd > path.jd && e.jd - path.jd < 40).map((e) => ({ ...e, with: p }))).sort((a, b) => a.jd - b.jd)[0];
      if (after && !taken(chart, B, after.with)) say('bonatti.undone', 'Perfection', -1, `After that, ${n(B)} goes to the ${after.aspect} of ${after.with}, which does not receive it: the thing can come undone after it seems settled.`, ['Bonatti 72 to 73']);
      const third = joins(chart, 'Moon')[0]; if (path.kind === 'direct' && A !== 'Moon' && B !== 'Moon' && third && sides.includes(third.with)) say('bonatti.whole', 'Perfection', 0.8, `The Moon joins ${n(third.with)} as well: rulers and Moon together mean the whole of it is done.`, ['Bonatti 73']);
    }
    if (FROM_OTHERS.includes(topic.id) && !sides.includes('Saturn')) { const x = joins(chart, 'Saturn').find((y) => sides.includes(y.with)); if (x) say('bonatti.saturn', 'Condition', -0.6, `Saturn beholds ${n(x.with)} by ${x.aspect}: a thing wanted from someone else comes hard, with long labour.`, ['Bonatti 63 to 64']); }
  }
  if (!well) return;
  if (moonAllowed) {
    // The void Moon, her next hard aspect and the Nodes have votes of their own; the graver of the rest count three times as much as the small ones.
    // At a random moment she has three or four of the seventeen, worth 0.9 together (measured on 1050 charts), so only what goes beyond that counts.
    const harm = moonHarm(chart), k = harm.length, eased = SOFT.includes(sight(M.sign, asc)), weight = harm.reduce((s, x) => s + (['void', 'hard', 'node'].includes(x.id) ? 0 : ['sun', 'debility', 'fallen', 'full', 'combusta', 'besieged'].includes(x.id) ? 0.6 : 0.2), 0);
    if (weight > 1.15) say('bonatti.moonHarm', 'Moon', -Math.min(1.8, 1.5 * (weight - 0.9)) * (eased ? 0.5 : 1) * (sides.includes('Moon') ? 0.5 : 1), `The Moon has ${k} of Bonatti\u2019s seventeen afflictions, more or graver ones than usual (${list(harm.slice(0, 5).map((x) => x.text))}${k > 5 ? ', and more' : ''})${eased ? ', eased because she sees the Ascendant by a kind aspect' : ''}.`, ['Bonatti 6 to 9, 56 to 57']);
    else if (k < 2 && weight < 0.3 && !harm.some((x) => ['void', 'hard', 'node'].includes(x.id))) say('bonatti.moonFree', 'Moon', 0.8, `The Moon has ${k ? 'only one' : 'none'} of Bonatti\u2019s seventeen afflictions, where three or four are usual.`, ['Bonatti 6 to 9, 50']);
  }
  for (const p of new Set([A, ...(moonAllowed ? ['Moon'] : [])])) {
    const x = nearNode(chart, P[p].lon); if (x.orb > 7 || (p === A && x.name === 'South Node')) continue; // the South Node on a ruler is voted on in judge.js
    say('bonatti.node', 'Condition', x.orb <= 1 ? -1.2 : x.orb <= 3 ? -0.9 : x.orb <= 5 ? -0.6 : -0.3, `${n(p)} is ${x.orb.toFixed(1)}\u00B0 from the ${x.name}: a hindrance, out of the ${ord(x.house)} house (${HOUSE_MEANING[x.house]}).`, ['Bonatti 49 to 50']);
  }
  for (const p of sides) {
    const e = struck(chart, P[p].lon, 12); if (e) {
      const place = Math.floor(e.lon / 30), helper = BENEFIC.find((b) => P[b].sign === place && P[b].own.length), sees = (set) => set.some((b) => P[b].sign !== place && sight(P[b].sign, place));
      say('bonatti.eclipse', 'Nature', helper ? -0.5 : -1.5 - (sees(BENEFIC) ? 0.3 : 0) + (sees(MALEFIC) ? 0.3 : 0), `The place of the ${e.type} ${e.days < 0 ? `${Math.round(-e.days)} days before` : `${Math.round(e.days)} days after`} the question lies ${e.orb.toFixed(1)}\u00B0 from ${n(p)}: damage from there${helper ? `, much reduced by ${helper}, which has dignity there` : ''}.`, ['Bonatti 52']); break;
    }
  }
  for (const p of sides) {
    const x = hurt(chart, p); if (!x) continue; const good = BENEFIC.find((b) => b !== p && Object.values(P[p].dignity).flat().includes(b) && b !== P[p].dignity.detriment && b !== P[p].dignity.fall && SOFT.includes(sight(P[b].sign, P[p].sign)));
    if (good) { say('bonatti.harmLifted', 'Condition', 1, `The threat of ${x.with} against ${n(p)} falls in a dignity of ${good}, which sees the place by a kind aspect: the mischief is taken away.`, ['Bonatti 51 to 52']); break; }
  }
  if (topic.mode !== 'contest' && !sides.includes('Mars') && P.Mars.angularity === 'angular' && ![Q, H].includes(P.Mars.house)) {
    const calm = SOFT.includes(sight(P.Jupiter.sign, P.Mars.sign)) && !P.Jupiter.debility.length, heavy = modeOf(P.Mars.sign) === 'fixed' || asc === 7;
    say('bonatti.mars', 'House', (heavy ? -1.1 : -0.8) * (calm ? 0.35 : 1), `Mars is in an angle, the ${ord(P.Mars.house)} house${heavy ? `, ${asc === 7 ? 'with Scorpio rising' : 'in a fixed sign'}` : ''}: it spoils or lessens the good${calm ? ', though Jupiter\u2019s kind aspect tames it' : ''}.`, ['Bonatti 63']);
  }
  if (['love', 'union'].includes(topic.mode) && H === 7) {
    const bad = MALEFIC.find((p) => !sides.includes(p) && P[p].house === 7 && P[p].peregrine), good = BENEFIC.find((p) => !sides.includes(p) && P[p].house === 7 && !P[p].debility.length && !hurt(chart, p));
    if (bad) remark('Living together', `${bad}, without dignity, is in the 7th: little peace with a partner, and frequent quarrels.`, ['Bonatti 75']); else if (good) remark('Living together', `${good}, unhurt, is in the 7th: good in a partner, along with rivals and envy from outside.`, ['Bonatti 75']);
  }
}
