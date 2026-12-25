// The finer points: everything else the books and the nine astrologers look at that the main tables do not show. Degrees and what they
// are called, New and Full Moons and eclipses, who sees whom, afflictions counted, the quarters of the sky, the Nodes, declination,
// twelfth-parts, where help and harm come from, temper, countries, marks on the body, and for an illness the part, the cause and the
// critical days. These lines describe and do not vote. What rests on a web page rather than a book says so in its source.
import { BODY, FLAG } from './ephemeris.js';
import { MAJOR, formatPosition, houseOf, place, pointsAt } from './chart.js';
import { equator, norm180, norm360 } from './sky.js';
import { CLASSICAL, HOUSE_MEANING, PLANET_NATURE, RULER, SIGNS, TRIPLICITY, elementOf, inGroup, isMasculine, modeOf } from './tables.js';
import { BODY_BY_SIGN } from './describe.js';
import { LANDS_PAGE, degreeAt, landsOf, membersOf, placesIn } from './lists.js';
import { lastLunation, lunations } from './lunations.js';
import { hemmed, moonHarm, nearNode, planetHarm, sight } from './bonatti.js';
import { moonToFortune, neighbours } from './paths.js';
import { cites } from './lilly-terms.js';
import { portrait, thief, whoTook } from './people.js';
import { formatWhen } from './time.js';
import { article } from './judge.js';

const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`), cap = (s) => s[0].toUpperCase() + s.slice(1);
const BENEFIC = ['Jupiter', 'Venus'], MALEFIC = ['Saturn', 'Mars'], HARD = ['conjunction', 'square', 'opposition'], SOFT = ['sextile', 'trine'];
const LOUIS = 'Anthony Louis online', LAVOIE = 'Alphee Lavoie online', BARCLAY = 'Olivia Barclay online';

/** The sign and place a twelfth-part falls in: each 2 1/2 degrees is one sign, counted from the sign itself. */
export const twelfthPart = (lon) => { const { sign, degree } = place(lon); return norm360(sign * 30 + degree * 12); };
/** The ninth-part: each 3 degrees 20 minutes is one sign, counted from the movable sign of the same element. */
export const ninthPart = (lon) => norm360(lon * 9);

/**
 * Marks, moles and scars as Lilly finds them (148 to 150, with his worked chart at 155 to 156). Each entry is a sign, the degree in it,
 * and the planet that answers for it: the person's own cusp and the 6th from it, their rulers and the Moon by where they stand, and on
 * the face any planet in the person's own house. His rule wants the ruler of a feminine sign in a feminine sign too for the left side;
 * his example does without that. Returns [{ from, part, third, side, seen, look }].
 */
export function marks(c, house = 1) {
  const six = ((house + 4) % 12) + 1, P = c.planets, out = [], cusp = (h) => ({ from: `${ord(h)} cusp`, sign: c.houses[h].sign, degree: c.houses[h].degree, by: c.houses[h].ruler, whole: true }), planet = (name) => ({ from: name, sign: P[name].sign, degree: P[name].degree, by: name }), face = c.houses[house].planets.filter((p) => P[p].classical).map((p) => ({ ...planet(p), from: `${p} in the ${ord(house)}`, on: 'face' }));
  for (const x of [...face, cusp(house), planet(c.houses[house].ruler), cusp(six), planet(c.houses[six].ruler), ...(house === 1 ? [planet('Moon')] : [])]) {
    if (out.some((y) => y.from === x.from)) continue; const p = P[x.by], man = isMasculine(x.sign);
    out.push({ from: x.from, part: x.on ?? BODY_BY_SIGN[x.sign], third: x.degree < 10 ? 'upper' : x.degree < 20 ? 'middle' : 'lower', side: man && PLANET_NATURE[x.by].gender === 'M' ? 'right' : !man && (x.whole || PLANET_NATURE[x.by].gender !== 'M') ? 'left' : null, seen: x.on ? null : p.house >= 7 ? 'in front or outside' : 'behind or inside', large: p.debility.length > 0 || p.combust, look: x.by === 'Saturn' ? 'dark' : x.by === 'Mars' ? (elementOf(p.sign) === 0 ? 'a scar or cut' : 'reddish') : null });
  }
  return out;
}

/** The other person in each kind of question: the house, counted from the one it is about, and what to call them. */
const OTHER = {
  love_will: [7, 'The other person'], love_state: [7, 'The other person'], reunite: [7, 'The one who left'], faithful: [7, 'The partner'], job_get: [10, 'The one in charge there'], job_back: [10, 'The one in charge there'], job_keep: [10, 'The one in charge there'], job_take: [10, 'The one in charge there'], wage: [10, 'The employer'],
  money_owed: [7, 'The one who would pay'], property_buy: [7, 'The seller'], property_rent: [7, 'The other side of the deal'], property_sell: [7, 'The buyer or tenant'], buy_item: [7, 'The seller'], trade: [7, 'The other party'], partnership: [7, 'The other party'], lawsuit: [7, 'The opponent'], foe: [7, 'The person named'], enemy: [12, 'The hidden enemy'],
  advice: [7, 'The adviser'], friend: [11, 'The friend'], sibling: [3, 'The sibling or neighbour'], employee: [6, 'The employee or helper'],
};
const kept = new WeakMap();
/** All groups for one chart: [{ id, name, rows: [{ text, refs }] }]. `info` is what the fact sheet gets: the question, the place and the clock. */
export function finerPoints(eph, result, info = {}) {
  const old = kept.get(result); if (old?.question === info.question && old.zone === info.zone) return old.groups;
  const c = result.lead.chart, P = c.planets, S = result.significators, A = S.querent, B = S.quesited, QH = S.querentHouse, MH = S.quesitedHouse, topic = result.topic, groups = [], asc = c.houses[1].sign;
  const when = (jd) => formatWhen(jd, info.zone), soon = (d) => { const n = Math.round(Math.abs(d)); return n < 1 ? 'within a day' : d < 0 ? `${n} day${n === 1 ? '' : 's'} before` : `in ${n} day${n === 1 ? '' : 's'}`; }, turn = (h, n) => ((h + n - 2) % 12) + 1, count = (a, b) => ((a - b + 12) % 12) + 1;
  const person = S.about === 'you' || !S.about ? 'the person asking' : S.about, role = (p) => { const r = [p === A ? `ruler of the ${ord(QH)}` : null, p === B && B !== A ? `ruler of the ${ord(MH)}` : null].filter(Boolean); return r.length ? `${p} (${r.join(', ')})` : p; };
  const main = [...new Set([A, B, 'Moon'])], above = (p) => p.house >= 7, strong = (p) => p.own.some((k) => MAJOR.includes(k)) || (p.own.length > 1 && !p.debility.length), broken = (p) => p.debility.length > 0 || p.combust || p.retrograde, aspects = c.aspects.filter((x) => x.inSign && CLASSICAL.includes(x.a) && CLASSICAL.includes(x.b));
  const group = (id, name, fill) => { const rows = []; fill((text, ...refs) => rows.push({ text: cap(article(text)), refs: cites(refs) })); if (rows.length) groups.push({ id, name, rows }); };
  const fortune = c.lot('Fortune');

  group('degrees', 'What the degrees are called', (row) => {
    const points = [['Ascendant', c.asc], ...main.map((p) => [role(p), P[p].lon])], at = points.map(([name, lon]) => ({ name, lon, ...degreeAt(lon) }));
    row(`${at.map((x) => `${x.name}: ${ord(x.number)} degree of ${SIGNS[x.sign]}, ${x.sex}, ${x.light}`).join('; ')}. Light degrees give a fairer look, dark ones a darker, smoky ones a mixed`, 'CA 116 to 118');
    const mine = at.filter((x) => x.name === 'Ascendant' || x.name === 'Moon' || x.name.startsWith(A)), names = (k) => list(mine.filter(k).map((x) => x.name));
    if (names((x) => x.pitted)) row(`${names((x) => x.pitted)} in a pitted degree: ${person} is at a standstill, does not know which way to turn and needs help to get out`, 'CA 118');
    if (names((x) => x.lame)) row(`${names((x) => x.lame)} in a lame degree: fits a lasting bodily weakness in ${person}, if there is one`, 'CA 118');
    if (names((x) => x.light === 'void' && !x.name.startsWith(A))) row(`${names((x) => x.light === 'void' && !x.name.startsWith(A))} in a void degree: ${person} understands less of this than others suppose`, 'CA 117');
    const purse = turn(QH, 2), rich = [[`${ord(purse)} cusp`, c.cusps[purse]], [`${c.houses[purse].ruler}, its ruler,`, P[c.houses[purse].ruler].lon], ['Jupiter', P.Jupiter.lon], ['the Part of Fortune', fortune.lon]].filter(([, lon]) => degreeAt(lon).fortunate).map(([name]) => name);
    row(rich.length ? `${list([...new Set(rich)])} in a degree of increasing fortune: a sign of wealth` : `Neither the ${ord(purse)} cusp, its ruler, Jupiter nor the Part of Fortune is in a degree of increasing fortune`, 'CA 116, 118');
    const edge = points.filter(([, lon]) => Math.abs(norm180(lon - Math.round(lon / (360 / 28)) * (360 / 28))) <= 1).map(([name]) => name); if (edge.length) row(`${list(edge)} within a degree of a critical degree, an edge of the Moon\u2019s 28 mansions: things come to a head`, LOUIS);
    const last = main.filter((p) => P[p].degree >= 29); for (const p of last) row(`${role(p)} is past 29\u00B0: Bonatti counts its strength in the next sign, ${SIGNS[(P[p].sign + 1) % 12]}`, 'Bonatti 32 to 33');
  });

  group('lunations', 'New Moon, Full Moon and eclipses', (row) => {
    const L = lastLunation(c), all = lunations(c.sky), house = (lon) => houseOf(lon, c.cusps, c.opts).house, r = P[L.ruler], from = count(r.house, MH);
    row(`Last before the question: ${L.kind}, ${when(L.jd)}, at ${formatPosition(L.lon)}, house ${house(L.lon)}. Its ruler ${role(L.ruler)} stands in house ${r.house}, the ${ord(from)} from the matter: ${[1, 4, 7, 10].includes(from) ? 'an angle of the matter, which Bonatti reads as done unless it is spoiled by one\u2019s own fault' : r.angularity === 'cadent' ? 'cadent, and Bonatti says it is then hardly ever done' : 'neither an angle of the matter nor cadent, so it settles nothing'}`, 'Bonatti 53 to 54');
    row(`Next: ${all.next.map((x) => `${x.kind}, ${when(x.jd)}, at ${formatPosition(x.kind === 'New Moon' ? x.sun : x.moon)}, house ${house(x.kind === 'New Moon' ? x.sun : x.moon)}`).join('; ')}`, 'calculated');
    if (!all.eclipses.length) row('No eclipse of the Sun or the Moon within 100 days of the question', 'calculated');
    for (const e of all.eclipses) { const hit = [['the Ascendant', c.asc], ['the Midheaven', c.mc], [`the ${ord(MH)} cusp`, c.cusps[MH]], ...main.map((p) => [role(p), P[p].lon]), ['the Part of Fortune', fortune.lon]].map(([name, lon]) => [name, Math.abs(norm180(lon - e.lon))]).filter(([, d]) => d <= 12).sort((a, b) => a[1] - b[1]); row(`${cap(e.type)}, ${when(e.jd)} (${soon(e.days)}), at ${formatPosition(e.lon)}, house ${house(e.lon)}${hit.length ? `: ${hit.slice(0, 3).map(([name, d]) => `${d.toFixed(1)}\u00B0 from ${name}`).join(', ')}. An eclipse on the Ascendant or a main ruler harms when least expected${e.type.startsWith('penumbral') ? ', though this one is only a faint one' : ''}` : ': on none of the main points'}`, 'CA 301', 'Bonatti 52'); }
  });

  group('sight', 'Who sees whom, and who answers to whom', (row) => {
    const sees = CLASSICAL.filter((p) => sight(P[p].sign, asc)), blind = CLASSICAL.filter((p) => !sees.includes(p)); row(`See the Ascendant by sign: ${list(sees.map(role)) || 'none'}. Do not: ${list(blind.map(role)) || 'none'}`, 'Bonatti 9', 'Houlding 134');
    const away = c.houses.slice(1).filter((h) => !sight(P[h.ruler].sign, h.sign)); if (away.length) row(`Houses whose ruler cannot see them, so that their affairs lack their master\u2019s eye: ${list(away.map((h) => `${ord(h.number)} (${h.ruler})`))}`, 'CA 207, 432', 'Bonatti 59');
    const chain = (p) => { const way = [p]; for (;;) { const host = RULER[P[way.at(-1)].sign]; if (way.includes(host)) return { way, end: host === way.at(-1) ? host : null }; way.push(host); } };
    const chains = main.map(chain).map(({ way, end }) => `${way.join(' \u2192 ')}${end ? ', in its own sign' : ', and round again'}`); row(`Who disposes of whom: ${[...new Set(chains)].join('; ')}. One that ends a line has the final say; in a ring they answer to each other`, 'Houlding 129', 'Frawley 115');
    const near = main.flatMap((p) => CLASSICAL.filter((q) => !main.includes(q) && P[q].house === P[p].house).map((q) => `${q} with ${role(p)} in the ${ord(P[p].house)}`)); if (near.length) row(`In one house together, which counts for something even without an aspect: ${list(near)}`, LAVOIE);
    for (const [h, lord, whom] of [[QH, A, person], ...(MH !== QH ? [[MH, B, 'the matter']] : [])]) {
      const inside = c.houses[h].planets.filter((p) => CLASSICAL.includes(p) && p !== lord), shut = c.houses[h].intercepted.map((s) => ({ s, p: RULER[s] })).filter((x) => x.p !== lord), close = aspects.filter((x) => [x.a, x.b].includes(lord) && x.orb <= 3).map((x) => ({ p: x.a === lord ? x.b : x.a, aspect: x.aspect, orb: x.orb })).filter((x) => !inside.includes(x.p));
      const words = [inside.length ? `${list(inside.map(role))} in the ${ord(h)}` : null, ...shut.map((x) => `${role(x.p)}, ruler of ${SIGNS[x.s]}, which is shut inside the ${ord(h)}`), close.length ? list(close.map((x) => `${role(x.p)} by ${x.aspect}, ${x.orb.toFixed(1)}\u00B0 from exact`)) : null].filter(Boolean); if (words.length) row(`Also speaking for ${whom} beside ${lord}: ${words.join('; ')}. Each helps or hinders by its own nature`, 'Houlding 127', 'CA 48');
    }
    const exact = aspects.filter((x) => x.partile && (main.includes(x.a) || main.includes(x.b))), right = aspects.filter((x) => !['conjunction', 'opposition'].includes(x.aspect) && main.includes(x.a) && main.includes(x.b)); if (exact.length) row(`In the same degree, the strongest contact: ${list(exact.map((x) => `${x.a} ${x.aspect} ${x.b}`))}`, 'CA 106'); if (right.length) row(`Between the main planets ${list(right.map((x) => `${x.dexter} casts the ${x.aspect} to ${x.dexter === x.a ? x.b : x.a} backwards through the signs`))}: a dexter aspect, the more forceful kind`, 'Houlding 128 to 129');
    const three = (sign) => TRIPLICITY.dorothean[elementOf(sign)], order = (sign) => { const [d, n, both] = three(sign); return c.isDay ? [d, n, both] : [n, d, both]; }, word = (p) => `${p}, ${strong(P[p]) ? 'strong' : broken(P[p]) ? 'weak' : 'middling'}`; row(`Beginning, middle and end by the three triplicity rulers of the matter\u2019s sign: ${order(c.houses[MH].sign).map(word).join('; then ')}`, 'Houlding 141');
  });

  group('harm', 'Afflictions counted, and who is hemmed in', (row) => {
    const moon = moonHarm(c); row(`The Moon has ${moon.length || 'none'} of Bonatti\u2019s seventeen afflictions, where three or four are usual${moon.length ? `: ${moon.map((x) => x.text).join('; ')}` : ''}`, 'Bonatti 6 to 9');
    for (const p of new Set([A, B])) if (p !== 'Moon') { const x = planetHarm(c, p); row(`${role(p)} has ${x.length || 'none'} of his ten${x.length ? `: ${x.map((y) => y.text).join('; ')}` : ''}`, 'Bonatti 9 to 10'); }
    for (const p of new Set([A, B])) if (p !== 'Moon' && !neighbours(c, p).next) row(`${role(p)} makes no further aspect before it leaves ${SIGNS[P[p].sign]}: void of course itself, so it brings little about on its own`, 'CA 112', 'Frawley 142');
    for (const p of CLASSICAL) { const h = hemmed(c, p); if (h) row(`${role(p)} stands between ${h.last.with} (${h.last.aspect}, past) and ${h.next.with} (${h.next.aspect}, to come), both ${h.good ? 'benefics: helped on either side' : 'infortunes: hemmed in'}`, 'Bonatti 9 to 10', 'CA 114'); }
  });

  group('sun', 'Before and after the Sun, above and below the earth', (row) => {
    const east = CLASSICAL.filter((p) => P[p].oriental), west = CLASSICAL.filter((p) => p !== 'Sun' && !P[p].oriental); row(`Before the Sun, up ahead of him in the morning: ${list(east.map(role)) || 'none'}. After him, seen in the evening: ${list(west.map(role)) || 'none'}. Saturn, Jupiter and Mars are stronger before him, Venus and Mercury after`, 'CA 114 to 115');
    const partner = new Set([...aspects.filter((x) => x.applying && (x.a === A || x.b === A)).map((x) => (x.a === A ? x.b : x.a)), ...(c.moon.next ? [c.moon.next.b] : [])]), pace = [...partner].filter((p) => ['Saturn', 'Jupiter', 'Mars', 'Venus', 'Mercury'].includes(p)).map((p) => `${p} ${(P[p].oriental) === ['Saturn', 'Jupiter', 'Mars'].includes(p) ? 'sooner' : 'later'}`); if (pace.length) row(`The planet that is met brings it sooner or later by its side of the Sun: ${pace.join(', ')}`, 'CA 300');
    const up = CLASSICAL.filter((p) => above(P[p])), down = CLASSICAL.filter((p) => !above(P[p])); row(`Above the earth: ${list(up.map(role)) || 'none'}. Below: ${list(down.map(role)) || 'none'}. ${up.length > down.length ? 'Most are above, so hidden things are more likely to come to light' : 'Most are below, so more stays out of sight'}`, 'Houlding 125');
    const wide = CLASSICAL.filter((p) => { const { sect, gender } = P[p].nature, up = P[p].raw >= 7; return !P[p].hayz && sect === 'night' && gender === 'F' && !isMasculine(P[p].sign) && up !== c.isDay; }), hayz = CLASSICAL.filter((p) => P[p].hayz); if (hayz.length || wide.length) row(`At ease, as sect, sign and half of the sky all suit it (hayz): ${[hayz.length ? `${list(hayz.map(role))} by Lilly\u2019s rule` : null, wide.length ? `${list(wide.map(role))} by Houlding\u2019s, who wants a planet of the night on the far side of the earth from the Sun` : null].filter(Boolean).join('; ')}. In a question it shows a contented person`, 'CA 113', 'Houlding 36, 132');
    const quarter = (p) => { const h = P[p].house; return h === 12 ? 'days or hours' : h === 11 || h === 10 ? 'half weeks' : h >= 7 ? 'months or weeks' : h >= 4 ? 'years' : 'half years'; }; row(`Time by the quarter each ruler stands in: ${main.map((p) => `${role(p)} ${quarter(p)}`).join('; ')}`, 'Bonatti 54');
  });

  group('nodes', 'The Moon\u2019s Nodes', (row) => {
    const N = c.nodes.NorthNode, T = c.nodes.SouthNode; row(`North Node in house ${N.house} (${HOUSE_MEANING[N.house]}): increase there${N.sign === 2 ? '; it is in Gemini, its exaltation' : N.sign === 8 ? '; it is in Sagittarius, its fall' : ''}. South Node in house ${T.house} (${HOUSE_MEANING[T.house]}): loss or slander from those people and things, so be wary of them`, 'CA 83, 302', 'Bonatti 77, 99');
    for (const p of CLASSICAL) { const x = nearNode(c, P[p].lon); if (x.orb > 12) continue; const toward = Math.abs(norm180(c.sky.lon(p, c.jd + 0.05) - x.lon)) < x.orb, kind = MALEFIC.includes(p) ? (x.name === 'North Node' ? 'less harmful there' : 'its harm is doubled') : BENEFIC.includes(p) ? (x.name === 'North Node' ? 'more helpful there' : 'its help meets rubs and dispute') : main.includes(p) ? 'a hindrance in what is asked' : 'coloured by it'; row(`${role(p)} is ${x.orb.toFixed(1)}\u00B0 from the ${x.name}, moving ${toward ? 'toward' : 'away from'} it: ${kind}${x.orb > 7 ? ', but faint at that distance' : ''}`, 'CA 83, 301', 'Bonatti 49 to 50'); }
  });

  group('declination', 'Parallels of declination', (row) => {
    const dec = (lon, lat = 0) => equator(lon, lat, c.jd).dec, points = [['Ascendant', dec(c.asc)], ['Part of Fortune', dec(fortune.lon)], ...CLASSICAL.map((p) => [p, dec(P[p].lon, P[p].lat)])], found = [];
    points.forEach(([a, x], i) => points.slice(i + 1).forEach(([b, y]) => { if (!main.includes(a) && !main.includes(b)) return; const same = Math.abs(x - y), against = Math.abs(x + y); if (Math.min(same, against) <= 1) found.push({ a, b, d: Math.min(same, against), word: same <= against ? 'parallel' : 'contraparallel' }); }));
    row(found.length ? `As far north or south as each other, within a degree: ${found.sort((p, q) => p.d - q.d).slice(0, 6).map((x) => `${x.a} ${x.word} ${x.b} (${x.d.toFixed(1)}\u00B0)`).join(', ')}. A parallel works like a weak conjunction, a contraparallel like a weak opposition. None of the attached books uses it` : 'No parallel of declination touches the main planets, the Ascendant or the Part of Fortune', LOUIS);
  });

  group('parts', 'Twelfth-parts and ninth-parts', (row) => {
    const say = (lon) => { const s = place(lon).sign; return `${SIGNS[s]} (ruler ${RULER[s]}, house ${P[RULER[s]].house})`; }, points = [['Ascendant', c.asc], ...main.map((p) => [role(p), P[p].lon])];
    row(`Twelfth-parts: ${points.map(([name, lon]) => `${name} in ${say(twelfthPart(lon))}`).join('; ')}. The Ascendant\u2019s shows what is really on the mind behind the question`, 'Bonatti 62', LOUIS); row(`Ninth-part of the Moon: ${say(ninthPart(P.Moon.lon))}. Bonatti asks for it to be watched and gives no method; the count is the usual one`, 'Bonatti 61', 'count: general knowledge');
  });

  group('sources', 'Where help and harm come from', (row) => {
    const good = [...BENEFIC.filter((p) => !P[p].debility.length && !P[p].combust).map((p) => [p, P[p].house]), ['North Node', c.nodes.NorthNode.house]], bad = [...MALEFIC.filter((p) => ![A, B].includes(p)).map((p) => [p, P[p].house]), ['South Node', c.nodes.SouthNode.house]], say = (a) => a.map(([p, h]) => `${p} in the ${ord(h)} (${HOUSE_MEANING[h]})`).join('; ');
    row(`Help: ${say(good)}`, 'CA 302', 'Bonatti 80'); row(`Harm: ${say(bad)}`, 'CA 302', 'Bonatti 77'); const D = P[fortune.dispositor], state = strong(D) ? 'strong' : broken(D) ? 'weak' : 'middling';
    row(`Gain, or loss if it is badly placed, comes from the ${ord(fortune.house)} (${HOUSE_MEANING[fortune.house]}), where the Part of Fortune stands; its ruler ${fortune.dispositor} is ${state}`, 'CA 301', 'Bonatti 60, 74');
    if (P[A].sign !== c.houses[QH].sign) { const k = count(P[A].sign, c.houses[QH].sign); row(`${role(A)} stands in the ${ord(k)} sign from its own, ${SIGNS[c.houses[QH].sign]}: read that like the ${ord(k)} house of ${person} (${HOUSE_MEANING[k]})`, 'Bonatti 59'); }
    const other = c.houses.slice(1).filter((h) => h.ruler === A && h.number !== QH).map((h) => h.number); if (other.length) row(`What ${person} brings about by their own doing lies in the ${list(other.map((h) => `${ord(count(h, QH))} (${HOUSE_MEANING[count(h, QH)]})`))}, which ${A} rules too`, 'Bonatti 86 to 88');
    const afar = c.houses.slice(1).map((h) => h.ruler === c.houses[turn(QH, 8)].ruler && P[h.ruler].house === turn(QH, 8) && broken(P[h.ruler])).some(Boolean); if (afar) row(`${c.houses[turn(QH, 8)].ruler}, ruler of the 8th, is weak in the 8th: harm through a woman\u2019s death or money owed by the dead`, 'CA 302');
  });

  group('temper', 'Temper of the two sides, and the three rulers of the moment', (row) => {
    const mode = (h) => [modeOf(c.houses[h].sign), modeOf(P[c.houses[h].ruler].sign)], word = ([a, b]) => (a !== b ? 'mixed: neither fickle nor stubborn throughout' : { movable: 'changeable, easily turned', fixed: 'firm, stands by what was said', common: 'between the two' }[a]); row(`By the sign on the cusp and its ruler\u2019s sign: ${ord(QH)} ${mode(QH).join(' and ')}, ${word(mode(QH))}${MH !== QH ? `; ${ord(MH)} ${mode(MH).join(' and ')}, ${word(mode(MH))}` : ''}`, 'CA 89');
    const order = (p) => (P[p].sign < 6 ? 'commanding' : 'obeying'); if (A !== B) row(`${role(A)} is in ${order(A) === 'obeying' ? 'an obeying' : 'a commanding'} sign, ${role(B)} in ${order(B) === 'obeying' ? 'an obeying' : 'a commanding'} one${order(A) !== order(B) ? `: ${order(A) === 'commanding' ? A : B} has the upper hand by sign` : ''}`, 'CA 92, 118');
    const mute = [...new Set([A, B, 'Mercury'])].filter((p) => inGroup('mute', P[p].sign)); if (mute.length) row(`In a mute sign, where words are held back if a voice matters here: ${list(mute.map((p) => `${role(p)} in ${SIGNS[P[p].sign]}`))}${mute.includes('Mercury') && aspects.some((x) => HARD.includes(x.aspect) && [x.a, x.b].includes('Mercury') && [x.a, x.b].includes('Saturn')) ? '; the more so with Saturn\u2019s hard aspect to Mercury' : ''}`, 'CA 89', 'Frawley 140');
    const three = [['the Sun\u2019s sign', RULER[P.Sun.sign]], ['the Moon\u2019s sign', RULER[P.Moon.sign]], ['the Ascendant', c.houses[1].ruler]], set = [...new Set(three.map((x) => x[1]))], weigh = (p) => pointsAt(p, c.asc, c.isDay, c.opts), top = set.reduce((a, b) => (weigh(b) > weigh(a) ? b : a)), q = P[top], ruled = (p) => list(c.houses.slice(1).filter((h) => h.ruler === p).map((h) => ord(h.number))) || 'no', kind = aspects.filter((x) => [x.a, x.b].includes(top) && SOFT.includes(x.aspect) && ['Sun', 'Jupiter', 'Venus'].includes(x.a === top ? x.b : x.a)), foul = aspects.filter((x) => [x.a, x.b].includes(top) && HARD.includes(x.aspect) && ['Mars', 'Saturn', 'Mercury'].includes(x.a === top ? x.b : x.a));
    row(`Rulers of the moment: ${three.map(([w, p]) => `${p} for ${w}`).join(', ')}. ${set.filter((p) => P[p].oriental).length} of ${set.length} before the Sun, ${set.filter((p) => P[p].angularity === 'angular').length} angular: all of them so and in kind aspect would be the greatest good`, 'Bonatti 62');
    row(`If something sudden lies behind the question, Lilly looks at the strongest of these in the Ascendant, ${top}. It ${kind.length ? `has a kind aspect with ${list(kind.map((x) => (x.a === top ? x.b : x.a)))}: no harm comes of it` : foul.length ? `is touched by ${list(foul.map((x) => { const p = x.a === top ? x.b : x.a; return `${p}, ruler of the ${ruled(p)}`; }))}: something unpleasant can follow from there` : q.combust || q.debility.length ? `is ${q.combust ? 'combust' : `in its ${q.debility[0]}`}: something unpleasant can follow` : 'is neither helped nor hurt'}`, 'CA 148, 155');
  });

  group('people', 'The people in the chart: looks, temper, work and age', (row) => {
    const absent = topic.id === 'person' && QH === 1, told = new Set([1]), add = (house, who) => { if (!told.has(house)) { told.add(house); portrait(c, c.houses[house].ruler, house, row, { who }); } }, x = OTHER[topic.id];
    portrait(c, c.houses[1].ruler, 1, row, absent ? { who: 'The absent person' } : { who: 'The person asking', brief: true });
    if (QH !== 1 && topic.id !== 'ship') add(QH, cap(person)); if (['return', 'runaway'].includes(topic.id)) add(MH, 'The one who is away'); else if (x) add(turn(QH, x[0]), x[1]);
  });
  if (result.extra?.theft) group('thief', 'If it was taken: who, how many and where', (row) => { const asker = A, thing = B; thief(c, whoTook(c, { asker, thing, house: QH }), { asker, thing, role }, row); });

  group('places', 'Countries and towns by sign', (row) => {
    const asked = placesIn(info.question), about = ['stay', 'leave'].includes(topic.mode) || ['travel', 'trip', 'visa', 'trade', 'business'].includes(topic.id), here = about ? placesIn(info.placeText, { question: false }).map((x) => ({ ...x, here: true })) : []; if (!asked.length && !about) return;
    const verdict = (sign) => { const good = BENEFIC.filter((p) => P[p].sign === sign), own = P[A].sign === sign && !broken(P[A]) ? [A] : [], bad = MALEFIC.filter((p) => P[p].sign === sign && ![A, B].includes(p)); return good.length || own.length ? `favourable, since ${list([...new Set([...own, ...good])])} ${new Set([...own, ...good]).size > 1 ? 'are' : 'is'} there${bad.length ? `, though ${list(bad)} ${bad.length > 1 ? 'stand' : 'stands'} there too` : ''}` : bad.length ? `unfavourable, since ${list(bad)} ${bad.length > 1 ? 'are' : 'is'} there` : `neither: its ruler ${RULER[sign]} is ${strong(P[RULER[sign]]) ? 'strong' : broken(P[RULER[sign]]) ? 'weak' : 'middling'} in house ${P[RULER[sign]].house}`; };
    const told = new Set(); for (const x of [...asked, ...here]) { const key = `${x.named}|${x.sign}`; if (told.has(key) || told.size > 7) continue; told.add(key); row(`${x.here ? 'Where the question was asked: ' : ''}${x.named}${x.name === x.named ? '' : `, by ${x.name},`} is under ${SIGNS[x.sign]} in Lilly\u2019s list: ${verdict(x.sign)}`, `CA ${LANDS_PAGE[x.sign]}, 100`); }
    if (!about) return; const lands = (s) => landsOf(s).lands.slice(0, 7).join(', '), kind = [...new Set([...BENEFIC.map((p) => P[p].sign), ...(broken(P[A]) ? [] : [P[A].sign])])], foul = [...new Set(MALEFIC.filter((p) => ![A, B].includes(p)).map((p) => P[p].sign))].filter((s) => !kind.includes(s));
    row(`Countries that suit ${person}: ${kind.map((s) => `${SIGNS[s]} (${lands(s)})`).join('; ')}`, 'CA 100'); if (foul.length) row(`Countries that do not: ${foul.map((s) => `${SIGNS[s]} (${lands(s)})`).join('; ')}`, 'CA 100');
    const purse = turn(QH, 2), three = [[`the ${ord(purse)} cusp`, c.houses[purse].sign], ['the Part of Fortune', fortune.sign], [`${c.houses[purse].ruler}, ruler of the ${ord(purse)}`, P[c.houses[purse].ruler].sign]], worthOf = (s) => (strong(P[RULER[s]]) ? 2 : broken(P[RULER[s]]) ? 0 : 1), best = three.reduce((a, b) => (worthOf(b[1]) > worthOf(a[1]) ? b : a)); row(`For trade and income: ${SIGNS[best[1]]}, the sign of ${best[0]} (${lands(best[1])})`, 'CA 101');
  });

  if (['health', 'survive'].includes(topic.mode)) group('illness', 'The illness more closely', (row) => illness(c, S, person, role, when, row));

  group('moon', 'The Moon more closely', (row) => {
    const last = c.moon.last, nextFortune = moonToFortune(c); if (c.moon.voidOfCourse) { row(`The Moon is void of course; ${last ? `her last aspect was the ${last.aspect} of ${last.b}, which Lavoie takes as the most telling thing in such a chart` : 'she has no recent aspect either'}`, LAVOIE); row(nextFortune ? `Before she leaves the sign she still makes a ${nextFortune.aspect} to the Part of Fortune, ${soon(nextFortune.days)}: for Barclay that is enough to call her not void` : 'Nor does she touch the Part of Fortune before she leaves the sign, which Barclay would count', BARCLAY); }
    if (eph && c.lat !== undefined) { eph.setTopocentric(c.lon, c.lat, c.alt ?? 0); const seen = eph.body(c.jd, BODY.Moon, FLAG.TOPOCTR).lon, off = norm180(seen - P.Moon.lon) * 60; row(`Seen from the place itself and not from the centre of the earth, she stands at ${formatPosition(seen)}, ${Math.abs(off).toFixed(0)}\u2032 ${off < 0 ? 'behind' : 'ahead of'} her place in the chart, about ${Math.round(Math.abs(off) / 60 / P.Moon.speed * 24 * 10) / 10} hours of her motion. Lavoie times by this; the books and this chart use the centre of the earth`, LAVOIE); }
  });

  group('marks', 'Lilly\u2019s test of the chart: marks on the body', (row) => {
    const words = (all) => all.map((x) => `${[x.part, `${x.third} part`, x.side && `${x.side} side`, x.seen, x.look, x.large && 'a large one'].filter(Boolean).join(', ')} (${x.from})`).join('; '), other = QH !== 1 ? QH : ['love', 'loyal', 'contest', 'enemy'].includes(topic.mode) || ['love_will', 'reunite', 'partnership', 'friend', 'sibling', 'return', 'employee'].includes(topic.id) ? MH : null;
    row(`He looks for a mole, scar or mark on the person asking at: ${words(marks(c))}${aspects.some((x) => [x.a, x.b].includes('Sun') && [x.a, x.b].includes('Moon') && ['conjunction', 'opposition'].includes(x.aspect)) ? '; and near one eye, from the Sun and the Moon together or opposite' : ''}. If they are there, he takes the chart and its time as sound`, 'CA 148 to 150, 155');
    if (other && other !== 1) row(`On the other person, by the ${ord(other)} house and the 6th from it: ${words(marks(c, other))}`, 'CA 150, 156');
  });

  kept.set(result, { question: info.question, zone: info.zone, groups }); return groups;
}

const KIND = {
  Saturn: ['long and tedious; chills, coughs, wasting', ['a lasting fever', null, null, 'from cold and damp'], { fixed: 'it lasts', movable: 'humours flow through the whole body', common: 'it changes, goes and returns' }],
  Jupiter: ['liver and blood', ['the blood is overheated', 'the blood is too thick', 'there is too much blood', 'the blood is too thin'], {}],
  Mars: ['hot fevers', ['burning', null, null, null], { common: 'hard to pin down, comes and goes' }],
  Venus: ['from excess; belly or private parts', ['a fever of one day', null, null, null], {}], Mercury: ['head and nerves, a restless mind, cough', [], {}],
};
const FROM = [null, 'the person\u2019s own doing', 'want or loss of money', 'a sibling, neighbour or journey', 'a parent, house or land', 'food and drink, pleasure or a child', 'work or staff', 'a partner, a lawsuit or trouble in love', 'a death, or other people\u2019s money', 'travel, study or belief', 'work, a superior or a parent', 'friends', 'hidden enemies or confinement'];
/** For a sick person: is there an illness at all, from within or without, of what kind, where, and on which days it turns (CA 119 to 120, 259 to 267). */
function illness(c, S, person, role, when, row) {
  const P = c.planets, A = S.querent, Q = S.querentHouse, six = ((Q + 4) % 12) + 1, eight = ((Q + 6) % 12) + 1, L = c.houses[six].ruler, l = P[L], a = P[A], M = P.Moon, asp = c.aspects.filter((x) => x.inSign), hits = (p, set, kinds) => asp.filter((x) => [x.a, x.b].includes(p) && set.includes(x.a === p ? x.b : x.a) && kinds.includes(x.aspect)).map((x) => ({ by: x.a === p ? x.b : x.a, aspect: x.aspect })), casts = (p, h) => { const d = Math.abs(norm180(P[p].lon - c.cusps[h])); return [60, 120].some((x) => Math.abs(d - x) <= 5); };
  row(`The part that suffers, by the planet of the sick person in its sign: ${role(A)} in ${SIGNS[a.sign]}: ${membersOf(A, a.sign).join(', ')}${A === 'Moon' ? '' : `; the Moon in ${SIGNS[M.sign]}: ${membersOf('Moon', M.sign).join(', ')}`}${[A, 'Moon'].includes(L) ? `; ${L} also rules the illness` : `; ${L}, ruler of the illness, in ${SIGNS[l.sign]}: ${membersOf(L, l.sign).join(', ')}`}${[A, L].some((p) => p === 'Sun') && P.Sun.sign === 3 ? ' (the edition prints knees for the Sun in Cancer; the table\u2019s own count gives the feet)' : ''}`, 'CA 119 to 120');
  const well = [[!HURT(c, Q) && !hits(A, ['Saturn', 'Mars', L].filter((p) => p !== A), ['square', 'opposition']).length && !a.debility.length, 'the Ascendant and its ruler are not afflicted'], [![...MALEFIC].some((p) => P[p].house === six), 'no infortune is in the 6th'], [!([8, 12].map((n) => ((Q + n - 2) % 12) + 1).includes(M.house) && (M.debility.length || hits('Moon', MALEFIC, HARD).length)), 'the Moon is not afflicted in the 8th or 12th'], [BENEFIC.some((p) => P[p].house === Q) || c.nodes.NorthNode.house === Q, 'a benefic or the North Node is in the Ascendant'], [P.Sun.house === six, 'the Sun is in the 6th'], [A !== 'Moon' && hits(A, ['Moon'], SOFT).length > 0, 'the Moon and the ruler are in kind aspect'], [BENEFIC.some((p) => casts(p, Q) || casts(p, six)), 'Jupiter or Venus casts a kind ray to the 1st or 6th']].filter(([yes]) => yes).map(([, x]) => x);
  row(`Lilly\u2019s signs that there is no real illness, ${well.length} of 7: ${well.join('; ') || 'none'}`, 'CA 259');
  const quality = [['hot', 'dry'], ['cold', 'dry'], ['hot', 'moist'], ['cold', 'moist']][elementOf(a.sign)], nature = PLANET_NATURE[A], ill = [[quality[0] !== nature.heat && quality[1] !== nature.moist, `${A} is in a sign contrary to its nature`], [a.house === six, `${A} is in the 6th`], [a.angularity === 'cadent' && a.house !== six, `${A} is cadent`], [a.combust || a.retrograde || a.debility.length, `${A} is ${a.combust ? 'combust' : a.retrograde ? 'retrograde' : `in its ${a.debility[0]}`}`], [hemmed(c, A)?.good === false, `${A} is hemmed in by the infortunes`]].filter(([yes]) => yes).map(([, x]) => x);
  row(`Dariot\u2019s signs that ${person} is truly ill: ${ill.join('; ') || 'none'}`, 'CA 259');
  const outer = hits(A, MALEFIC.filter((p) => p !== L && p !== M.dignity.house), ['square', 'opposition'])[0]; if (outer && a.own.length && !a.debility.length && [1, 10, 11, 5, 9, 7, 4].includes(((a.house - Q + 12) % 12) + 1)) { const from = c.houses.slice(1).filter((h) => h.ruler === outer.by).map((h) => FROM[((h.number - Q + 12) % 12) + 1]); row(`The cause seems to lie outside the body: ${A} is sound but ${outer.by} strikes it by ${outer.aspect}. Look to ${list(from) || FROM[((P[outer.by].house - Q + 12) % 12) + 1]}`, 'CA 260 to 261'); } else row(`No outside cause is shown by Lilly\u2019s rule, so look for it in the body`, 'CA 260');
  if (A !== L) { const mine = a.score.total, its = l.score.total; row(`Strength of ${person} against the illness: ${A} has ${mine} points by Lilly\u2019s table and ${L}, ruler of the 6th from them, ${its}: ${mine > its ? 'they have the means to overcome it' : mine < its ? 'the illness has the upper hand for now' : 'evenly matched'}`, 'Houlding 57, 63, 76', 'CA 115'); }
  const k = KIND[L]; if (k) row(`Kind of illness by ${L}, its ruler, in ${SIGNS[l.sign]}: ${[k[0], k[1][elementOf(l.sign)], k[2][modeOf(l.sign)]].filter(Boolean).join('; ')}${c.houses[((Q + 7) % 12) + 1].ruler !== L && P[c.houses[((Q + 7) % 12) + 1].ruler].house === six ? '. The ruler of the 9th is in the 6th: a hidden cause' : ''}`, 'CA 261 to 263');
  const up = l.house >= 7, left = !isMasculine(l.sign) && asp.some((x) => [x.a, x.b].includes(L) && ['Venus', 'Moon'].includes(x.a === L ? x.b : x.a) && !isMasculine(P[x.a === L ? x.b : x.a].sign)), third = l.degree < 10 ? 'upper' : l.degree < 20 ? 'middle' : 'lower'; row(`Side and place: ${left ? 'the left side' : up && nature && PLANET_NATURE[L].gender === 'M' ? 'the right side' : up ? 'the right side and the upper part' : isMasculine(l.sign) ? 'the front of the body' : 'the back of the body'}; the ${third} part of the member (${L} at ${l.degree.toFixed(0)}\u00B0 of its sign, ${up ? 'above' : 'below'} the earth)`, 'CA 263 to 264');
  const days = [45, 90, 135, 180].map((x) => { let t = c.jd + x / 13.18; for (let i = 0; i < 8; i++) t -= norm180(c.sky.lon('Moon', t) - M.lon - x) / c.sky.speed('Moon', t); const at = c.sky.lon('Moon', t), met = CLASSICAL.filter((p) => p !== 'Moon').flatMap((p) => { const d = Math.abs(norm180(c.sky.lon(p, t) - at)); return [[0, 'conjunction'], [60, 'sextile'], [90, 'square'], [120, 'trine'], [180, 'opposition']].filter(([g]) => Math.abs(d - g) <= 4).map(([, w]) => ({ p, w })); }), kind = met.filter((y) => BENEFIC.includes(y.p) && [...SOFT, 'conjunction'].includes(y.w)), foul = met.filter((y) => [L, c.houses[eight].ruler].includes(y.p) && HARD.includes(y.w)); return `${when(t)} (${x}\u00B0): ${foul.length ? `worse, with the ${list(foul.map((y) => `${y.w} of ${y.p}`))}` : kind.length ? `ease, with the ${list(kind.map((y) => `${y.w} of ${y.p}`))}` : 'a turn without a clear sign'}`; });
  row(`Critical days of an acute illness, counted from the moment of this chart; the hour of going to bed would be better if it is known: ${days.join('; ')}`, 'CA 266');
  const seek = (names, kinds) => names.filter((p) => p !== 'Moon').flatMap((p) => c.sky.scan('Moon', p, c.jd + 1e-4, c.jd + 15).filter((e) => kinds.includes(e.aspect)).map((e) => ({ ...e, p }))).sort((x, y) => x.jd - y.jd).slice(0, 3).map((e) => `${when(e.jd)} (${e.aspect} of ${e.p})`), inSix = CLASSICAL.filter((p) => P[p].house === six), hurting = MALEFIC.filter((p) => hits(A, [p], HARD).length || hits('Moon', [p], HARD).length);
  row(`Harder days to expect as the Moon meets what afflicts: ${seek([...new Set([L, ...inSix, ...hurting])], HARD).join('; ') || 'none in two weeks'}. Easier ones as she meets the rulers of the 1st, 9th, 10th or 11th: ${seek([...new Set([1, 9, 10, 11].map((n) => c.houses[((Q + n - 2) % 12) + 1].ruler))], SOFT).join('; ') || 'none in two weeks'}`, 'CA 267');
}
/** An infortune or the South Node in a house. */
const HURT = (c, h) => MALEFIC.some((p) => c.planets[p].house === h) || c.nodes.SouthNode.house === h;
