// Lilly's rules for matters of the 1st to the 6th house: ships and absent people, money, siblings, news,
// short trips, land and homes, hidden things, children, sickness. See lilly.js for how they are weighed.
import * as X from './paths.js';
import { norm180 } from './sky.js';
import { CLASSICAL, EXALTATION, RULER, SIGNS, isMasculine, modeOf } from './tables.js';
import { ANGLES, BENEFIC, HARD, LIGHTS, MALEFIC, SOFT, cap } from './lilly-terms.js';
import { WAY } from './describe.js';

// CA 158
const SHIP = ['the front of the ship', 'under the front, toward the water', 'the rudder or stern', 'the bottom', 'the top, above the water', 'the belly', 'the part at the waterline', 'the crew\u2019s quarters', 'the crew', 'the two ends', 'the captain', 'the oars, or whatever drives it'];
// CA 189 to 191, by house of the figure
const ABSENT = [null, 'content, and well liked where they are', 'not able to come away for now', 'in no bad place, and no harm comes of it', 'earning a living there, or settled', 'cheerful and glad of the company', 'unwell if a hard aspect joins in', 'still where they first went, neither well nor badly off', 'afraid of the worst', 'gone on further than they first planned', 'at work, and in good standing', 'safe with friends', 'uneasy, and unsure of ever getting back'];
// CA 151
const LATELY = { 6: 'have lately been ill', 8: 'have been in danger, and are past it', 12: 'have been troubled in mind, or afraid of arrest', 2: 'have been short of money', 7: 'have been in a quarrel', 9: 'have been held up on the way', 3: 'have been held up on the way' };
const KIND = { Sun: 'gold, or something close to it in value', Moon: 'silver, crystal or jewels', Mars: 'brass, glass or iron', Saturn: 'antiques, coal or stone', Jupiter: 'silver, rich cloth or tin', Venus: 'household goods, jewels or linen', Mercury: 'pictures, coins, writings or books' }; // CA 216 to 217
const GROUND = { fire: 'hilly, dry and hard', earth: 'level, and good for grazing or crops', air: 'mixed: neither hilly nor flat, part good and part not', water: 'close to a river or plenty of water' }; // CA 207

export function firstToSixth(k, T) {
  const { chart, P, A, B, Q, H, h, self, topic, remark, n, heading, worth, worthWords, burnt, nearCusp, occupants, nodeIn, ord, span, list, moonHelps, moonAllowed, slowRising, path } = k;
  const { L, C, me, my, conjOrSoft, joins, now, soft, crosses, strikes, leaves, casts, blesses, received, holds, sick, free, fortune, hurtBy, above, houseOf, mode, last, next, t, theme, sourceOf, names } = T;
  const day = { movable: 'days', common: 'weeks', fixed: 'months' };
  const eighth = (x) => (self || x !== L(8) ? 'ruler of the 8th' : 'ruler of their 8th');
  /** Which of the given houses a planet rules, counted from the person: "ruler of the 6th and 12th". */
  const rulerOf = (x, houses) => `ruler of ${self ? 'the' : 'their'} ${list(houses.filter((y) => L(y) === x).map(ord))}`;
  const evilIn = (house, except = []) => MALEFIC.find((m) => m !== A && m !== B && !except.includes(m) && houseOf(m) === house) ?? null;
  const goodIn = (house) => BENEFIC.find((p) => houseOf(p) === house) ?? null;
  const north = (house) => nodeIn(house).includes('NorthNode'), south = (house) => nodeIn(house).includes('SouthNode');
  const kindly = (p, lon) => SOFT.includes(casts(p, lon));
  const roughly = (p, lon) => HARD.includes(casts(p, lon));

  /** What a home or a piece of land costs (CA 208). */
  function price() {
    const ten = L(10), p = P[ten], w = worth(p), up = p.angularity === 'angular' && !p.retrograde && w >= 1.5, down = p.angularity === 'cadent' || p.retrograde || p.slow || w <= -1.5;
    remark('What it will cost', `${n(ten)}, ruler of the ${ord(h(10))}, ${up ? 'is angular, direct and strong: the price is high' : down ? `is ${[p.angularity === 'cadent' && 'cadent', p.retrograde && 'retrograde', !p.retrograde && p.slow && 'slow', w <= -1.5 && 'weak'].filter(Boolean).join(', ')}: the price does not go high` : 'is neither strong nor weak: a middling price'}.`, ['CA 208']);
  }

  return {
    // ---------- 1st house ----------
    ship() {
      const L8s = [...new Set([L(8), chart.houses[8].ruler])].filter((x) => x !== A), evil = evilIn(Q), bond = evil && [A, 'Moon'].some((p) => received(p, evil)), ruin = houseOf(A) === h(8) ? [8, 12, 4, 6].map(L).find((x) => now(x, A)) : null;
      const well = free(A) && !hurtBy(A) && ![4, 8].map(h).includes(houseOf(A)) && !L8s.some((x) => now(x, A)), moonIll = burnt(P.Moon) || !!hurtBy('Moon') || !above('Moon'), D = P.Moon.dignity.house;
      const calm = BENEFIC.some((p) => P[p].angularity !== 'cadent' && free(p)) && MALEFIC.every((m) => P[m].angularity === 'cadent' || P[m].underBeams || P[m].combust);
      theme('Ship', [
        t(evil && holds(evil, h(8)), 'ship.malefic', bond ? -1.2 : -3, `${evil}, which has power in the ${ord(h(8))} house, stands in the ${ord(Q)}${bond ? ', with reception: a wreck that some escape' : ''}.`, 'CA 157'),
        t(ruin, 'ship.eighth', () => (received(A, ruin) ? -1.2 : -3), (x) => `${n(A)} is in the ${ord(h(8))} house and in aspect with ${n(x)}.`, 'CA 157'),
        t(burnt(P.Moon), 'ship.moonBurnt', -1.6, 'The Moon is combust.', 'CA 157'),
        t(!above('Moon'), 'ship.moonBelow', -0.8, 'The Moon is under the earth.', 'CA 157, 165'),
        t([A, 'Moon'].every(above), 'ship.above', 1, `${A === 'Moon' ? `${n(A)} is` : `${n(A)} and the Moon are both`} above the earth.`, 'CA 163 to 164'),
        t(![A, 'Jupiter', 'Venus', ...[4, 6, 8, 12].map(L)].includes(L(11)) && soft(L(11), A), 'ship.eleventh', 1, () => `${n(L(11))}, ruler of the ${ord(h(11))}, is in good aspect with ${n(A)}.`, 'CA 164'),
        t(next && SOFT.includes(next.aspect) && P[next.with].angularity === 'angular' && ![...BENEFIC, L(8)].includes(next.with), 'ship.moonAngle', 1, () => `The Moon goes by ${next.aspect} to ${n(next.with)}, in an angle: reason to hope.`, 'CA 164'),
        t(well && !evil && !moonIll, 'ship.free', 2.6, `The rising sign${A === 'Moon' ? '' : ', the Moon'} and ${n(A)} are ${A === 'Moon' ? 'both' : 'all'} free from misfortune: people and goods are safe.`, 'CA 157'),
        t(well && A !== 'Moon' && evil && moonIll, 'ship.peopleSaved', 1.2, `The rising sign and the Moon are afflicted and ${n(A)} is well placed: the vessel may be lost, the people are saved.`, 'CA 157'),
        t(calm, 'ship.calm', 1.8, 'The fortunes hold the angles or the houses next to them, and Saturn and Mars are out of the way.', 'CA 158'),
        ...MALEFIC.filter((m) => m !== A && P[m].angularity !== 'cadent' && houseOf(m) !== Q).map((m) => t(true, 'ship.hindrance', (P[m].angularity === 'angular' ? -1.2 : -0.6) * (BENEFIC.some((b) => conjOrSoft(now(b, m))) ? 0.5 : 1), `${m} is ${P[m].angularity}: ${m === 'Saturn' ? 'delay, a leak or running aground' : 'fire, breakage or enemies'}.`, 'CA 158 to 160')),
      ], 5);
      const at = MALEFIC.filter((m) => P[m].angularity !== 'cadent').sort((x, y) => (P[x].angularity === 'angular' ? 0 : 1) - (P[y].angularity === 'angular' ? 0 : 1))[0];
      if (at) remark('Which part is at risk', `${at} is in ${SIGNS[P[at].sign]}. In Lilly\u2019s list of a ship\u2019s parts that is ${SHIP[P[at].sign]}.`, ['CA 158 to 160']);
      if (P[A].retrograde) remark('Turning back', `${n(A)} is retrograde: it goes on for a while, then turns back or puts in somewhere.`, ['CA 160']);
      if ([A, D].every((p) => P[p].slow)) remark('How fast', 'Both rulers are slow: a long voyage.', ['CA 161']); else if ([A, D].every((p) => P[p].swift)) remark('How fast', 'Both rulers are swift: sooner than expected.', ['CA 161']);
      const pof = chart.lot('Fortune'), two = L(2), gain = [...BENEFIC, 'North Node'].find((p) => (p === 'North Node' ? north(h(2)) : houseOf(p) === h(2) || two === p || pof.dispositor === p));
      if (gain) remark('The cargo', `${gain} helps the house of goods or the Part of Fortune: a good profit.`, ['CA 161']); else if (sick(two) && MALEFIC.some((m) => ['conjunction', ...HARD].includes(casts(m, pof.lon)))) remark('The cargo', `${n(two)} and the Part of Fortune are both afflicted: a loss on the goods.`, ['CA 160 to 161']);
    },

    // Someone absent: alive, well, or in trouble (CA 151 to 152, 189 to 192, 197, 404 to 405)
    absent() {
      const s = houseOf(A), foe = MALEFIC.find((m) => m !== A && crosses(m, A)), joined = MALEFIC.find((m) => m !== A && strikes(m, A)), eight = [...new Set([L(8), chart.houses[8].ruler])].filter((x) => x !== A);
      const kind = BENEFIC.find((b) => b !== A && !joins(A, b) && (soft(b, A) || (crosses(b, A) && received(A, b)))), help = BENEFIC.find((b) => b !== A && conjOrSoft(now(b, A)));
      const death = eight.find((x) => { const a = strikes(x, A), m = strikes(x, 'Moon'); return a && m && [a, m].every((e) => ['conjunction', 'opposition'].includes(e.aspect)); });
      theme('Absent person', [
        t(s === Q && !joined, 'absent.ownHouse', 1.5, `${n(A)} is in its own house, clear of Saturn and Mars: in health.`, 'CA 189'),
        t(foe, 'absent.struck', () => (received(A, foe) ? -0.4 : -1.3), (m) => `${m} strikes ${n(A)} by ${now(m, A).aspect}${received(A, m) ? ', with reception: in distress, and able to get out of it' : ': alive, but in great trouble'}.`, 'CA 189'),
        t(kind, 'absent.blessed', () => (received(A, kind) ? 1.6 : 1.1), (b) => `${b} looks kindly on ${n(A)}: in good health and content.`, 'CA 189'),
        t(s === 10 && joined, 'absent.tenthStruck', -2, (m) => `${n(A)} is in the 10th and struck by ${m}: the worst is to be feared.`, 'CA 191'),
        t([8, h(8)].includes(s) && help, 'absent.eighthHelped', 1.6, (b) => `${n(A)} is in the ${ord(s)} house but joined to ${b}: unwell, and nothing worse.`, 'CA 190'),
        t(death, 'absent.threeJoined', -2.5, (x) => `${names([...new Set([A, 'Moon'])])} ${A === 'Moon' ? 'is' : 'are'} joined with or opposite ${x}, ${eighth(x)}: very ill or dead.`, 'CA 151'),
        t(eight.find((x) => houseOf(x) === Q), 'absent.eighthInFirst', -1.5, (x) => `${x}, ${eighth(x)}, is in the ${ord(Q)} house.`, 'CA 151'),
        t(A !== 'Moon' && [4, h(4)].includes(s) && houseOf('Moon') === s, 'absent.bothFourth', -1.5, `${n(A)} and the Moon are both in the ${ord(s)} house.`, 'CA 151'),
        t(last && next && SOFT.includes(last.aspect) && !(HARD.includes(next.aspect) && MALEFIC.includes(next.with)), 'absent.moonKind', 1.5, () => `The Moon leaves a ${last.aspect} of ${n(last.with)} and goes on to ${n(next.with)} without harm: alive and well.`, 'CA 197'),
      ], 5);
      remark('How they are', `${n(A)} is in the ${ord(s)} house of the chart: ${ABSENT[s]}.`, ['CA 189 to 191']);
      const from = CLASSICAL.filter((p) => p !== A).map((p) => [p, leaves(A, p)]).filter(([, g]) => g && (HARD.includes(g.aspect) || g.aspect === 'conjunction')).sort((x, y) => y[1].days - x[1].days)[0], why = from && [8, 6, 12, 2, 7, 9, 3].find((x) => L(x) === from[0]);
      if (why) remark('What has happened lately', `${n(A)} has just left ${from[0]}, ruler of their ${ord(why)} house: they ${LATELY[why]}.`, ['CA 151']);
      const eleven = L(11), news = eleven !== A && eleven !== 'Moon' ? heading(eleven, A) : null, moon = A === 'Moon' ? null : heading('Moon', A);
      if (news && SOFT.includes(news.aspect) && !news.turns) remark('When news may come', `${n(eleven)}, ruler of their 11th house, comes to a ${news.aspect} of ${n(A)} in ${span(news.days)}: news about then.`, ['CA 151 to 152']);
      else if (moon && SOFT.includes(moon.aspect)) remark('When news may come', `The Moon comes to a ${moon.aspect} of ${n(A)} after ${moon.travel.toFixed(0)}\u00B0. In a ${mode('Moon')} sign Lilly counts that as ${moon.travel.toFixed(0)} ${day[mode('Moon')]}.`, ['CA 152']);
    },

    // ---------- 2nd house ----------
    // Wealth (CA 167 to 173, 181 to 186)
    wealth() {
      const pof = chart.lot('Fortune'), D = pof.dispositor, good = [1, 2, 4, 7, 10, 11], bound = [A, B, 'Jupiter'], pairs = [[A, B], [A, 'Jupiter'], [B, 'Jupiter']].filter(([a, b]) => a !== b);
      const together = pairs.every(([a, b]) => now(a, b)?.aspect === 'conjunction') && bound.every((p) => good.includes(houseOf(p)));
      const friendly = pairs.every(([a, b]) => conjOrSoft(now(a, b)) && X.mutualReception(chart, a, b));
      const quick = CLASSICAL.filter((p) => P[p].swift && !P[p].retrograde).length, backward = CLASSICAL.filter((p) => P[p].retrograde).length;
      const angular = CLASSICAL.filter((p) => P[p].angularity === 'angular').length;
      const targets = [[B, C[H], `the ${ord(H)} cusp`], [B, P[B].lon, n(B)], [null, pof.lon, 'the Part of Fortune']];
      const struck = MALEFIC.filter((m) => m !== A && m !== B).map((m) => [m, targets.find(([, lon]) => ['conjunction', ...HARD].includes(casts(m, lon, 4)))]).find(([m, x]) => x && !(x[0] && received(x[0], m)));
      theme('Wealth', [
        t(together || friendly, 'wealth.assured', 3, `${names([...new Set(bound)])} are joined together: Lilly\u2019s most certain sign of lasting wealth.`, 'CA 172'),
        t(quick >= 5 && backward <= 1, 'wealth.swift', 1, `${quick} of the 7 planets are direct and swift.`, 'CA 167 to 168, 181'),
        t(angular >= 5, 'wealth.angular', 1, `${angular} of the 7 planets are in angles.`, 'CA 167'),
        ...BENEFIC.filter((p) => p !== A).map((p) => t(blesses(p, C[Q]) || (casts(p, C[Q]) === 'square' && slowRising(P[p].sign) && slowRising(chart.houses[Q].sign)), 'wealth.ascendant', 0.9, `${p} throws a good aspect to the ${ord(Q)} cusp.`, 'CA 168, 181')),
        t(houseOf('Jupiter') === h(10) && free('Jupiter'), 'wealth.jupiterTenth', 1.2, `Jupiter is in the ${ord(h(10))} house: plenty of trade or work.`, 'CA 183'),
        t(struck, 'wealth.struck', -1.4, ([m, x]) => `${m} strikes ${x[2]}.`, 'CA 172'),
      ], 4);
      const helper = [...BENEFIC, A, 'Moon'].find((p) => p !== B && (conjOrSoft(joins(p, B)) || blesses(p, pof.lon, 4) || blesses(p, C[H], 4))) ?? (path?.via ?? null);
      remark('By what means', `${houseOf(B) === h(2) ? `${n(B)} is in its own house: by ${my} own work. ` : houseOf(B) === Q ? `${n(B)} is in the ${ord(Q)}: it comes with less labour than expected. ` : ''}${helper ? `The planet that helps most is ${n(helper)}, which rules ${sourceOf(helper)}.` : `The ruler of the Part of Fortune is ${D}, which rules ${sourceOf(D)}.`}`, ['CA 168 to 172']);
      if (struck) remark('What stands in the way', `${struck[0]} does the harm. In this chart it rules ${sourceOf(struck[0])}.`, ['CA 172 to 173']);
      const firm = [modeOf(chart.houses[H].sign) === 'fixed', pof.house === H, ANGLES.includes(houseOf('Jupiter')) && worth(P.Jupiter) >= 2.5, mode('Venus') === 'fixed' || mode('Moon') === 'fixed'].filter(Boolean).length;
      remark('Will it last', firm >= 3 ? `${firm} of Lilly\u2019s 4 signs of lasting wealth are there.` : firm ? `Only ${firm} of Lilly\u2019s 4 signs of lasting wealth ${firm === 1 ? 'is' : 'are'} there: it may come and go.` : 'None of Lilly\u2019s signs of lasting wealth is there.', ['CA 186']);
    },

    // Money lent, owed or asked for (CA 173 to 174)
    debt() {
      const two = L(2), purse = [A, two, ...(moonHelps ? ['Moon'] : [])], comes = [Q, h(2)].includes(houseOf(B)) && B !== A && B !== two;
      const stake = (p) => chart.reception(A, p).by.length > 0 || holds(p, Q);
      const helper = [A, ...(moonHelps ? ['Moon'] : [])].flatMap((a) => CLASSICAL.filter((p) => ![A, B, 'Moon'].includes(p)).map((p) => [a, p, joins(a, p)])).find(([a, p, d]) => d && !d.blockers.some((x) => x.power >= 0.35) && ((fortune(p) && (stake(p) || [10, 11].map(h).includes(houseOf(p)))) || (MALEFIC.includes(p) && stake(p) && received(a, p))));
      theme('Reception', [
        t(comes && !purse.some((p) => received(B, p)), 'debt.unreceived', houseOf(B) === Q ? -4.5 : -1.5, `${n(B)} comes to the ${ord(houseOf(B))} house but nobody receives it there: a refusal, or more harm than good.`, 'CA 174'),
        t(comes && purse.find((p) => received(B, p)), 'debt.received', 1, (p) => `${n(B)} is in the ${ord(houseOf(B))} house and ${n(p)} receives it.`, 'CA 173 to 174'),
        t(helper, 'debt.helper', 1.8, ([a, p]) => `${n(a)} is joined to ${p}${BENEFIC.includes(p) ? `, a fortune with a stake in ${my} house or well placed` : ', an infortune that receives it'}: the business is done.`, 'CA 174'),
      ], 5);
    },

    // Pay from an employer or an institution (CA 174 to 175)
    pay() {
      const inside = occupants(H).filter((p) => ![A, B, 'Moon'].includes(p)), seat = [A, ...(moonHelps ? ['Moon'] : [])].flatMap((a) => inside.map((p) => [a, p, joins(a, p)])).find(([, p, d]) => d && fortune(p));
      const evil = [A, ...(moonHelps ? ['Moon'] : [])].map((a) => [a, MALEFIC.find((m) => m !== a && joins(a, m))]).find(([, m]) => m && m === B);
      theme('Reception', [
        t(seat, 'pay.fortuneThere', 2, ([a, p]) => `${n(a)} is joined to ${p}, a fortune in the house of the money.`, 'CA 175'),
        t(evil && received(evil[0], evil[1]) ? evil : null, 'pay.wearisome', 0.6, ([a, m]) => `${m} receives ${n(a)}: the money comes, after much asking and doubt.`, 'CA 175'),
        t(evil && !received(evil[0], evil[1]) && !received(evil[1], evil[0]) ? evil : null, 'pay.never', -3, ([a, m]) => `${n(a)} goes to ${m}, an infortune, without reception: Lilly says it is never obtained.`, 'CA 175'),
      ], 4);
    },

    // ---------- 3rd house ----------
    // Agreement with a sibling, neighbour, parent or child (CA 187 to 189, 195, 234)
    kin() {
      const gone = A === B ? null : X.separated(chart, A, B), theirIll = [...MALEFIC, 'SouthNode'].find((m) => (m === 'SouthNode' ? south(H) : m !== B && houseOf(m) === H && worth(P[m]) < 1.5)), myIll = [...MALEFIC, 'SouthNode'].find((m) => (m === 'SouthNode' ? south(Q) : m !== A && houseOf(m) === Q));
      const say_ = (m) => (m === 'SouthNode' ? 'The South Node' : m);
      theme('Agreement', [
        t(A !== B && BENEFIC.includes(B) && free(B), 'kin.kindRuler', 1, `${n(B)} is a benefic in good condition.`, 'CA 188'),
        t(!path && kindly(B, C[Q]), 'kin.theyLook', 1.3, `${n(B)} looks kindly on the ${ord(Q)} cusp.`, 'CA 188'),
        t(!path && A !== B && kindly(A, C[H]), 'kin.youLook', 1.3, `${n(A)} looks kindly on the ${ord(H)} cusp.`, 'CA 188'),
        t(gone && SOFT.includes(gone.aspect), 'kin.lastKind', 0.8, () => `The last aspect between ${n(A)} and ${n(B)} was a ${gone.aspect}.`, 'CA 195'),
        t(gone && HARD.includes(gone.aspect), 'kin.lastHard', -0.8, () => `The last aspect between ${n(A)} and ${n(B)} was a ${gone.aspect}.`, 'CA 195'),
        t(theirIll, 'kin.noGood', -1, (m) => `${say_(m)} is in the ${ord(H)} house${m === 'SouthNode' ? '' : ' without dignity'}: any peace now does not last.`, 'CA 188'),
      ], 3.5);
      if (myIll || theirIll) remark('Where the fault lies', `${[myIll && `${say_(myIll)} is in the ${ord(Q)} house, which puts it on ${self ? 'you' : 'the person asked about'}`, theirIll && `${say_(theirIll)} is in the ${ord(H)} house, which puts it on ${topic.thing}`].filter(Boolean).join('. ')}.`, ['CA 188, 234']);
      else { const kind = [goodIn(Q) && (self ? 'you' : 'the person asked about'), goodIn(H) && topic.thing].filter(Boolean); if (kind.length) remark('Where the good will comes from', `The fortunes are placed with ${list(kind)}.`, ['CA 195']); }
    },

    // Reports and rumours (CA 192 to 194, 200, 428)
    news() {
      const M = P.Moon, D = M.dignity.house, asc = C[Q], toYou = A !== 'Moon' ? joins('Moon', A) : null, clash = crosses('Moon', 'Mercury'), onAngle = MALEFIC.filter((m) => ANGLES.some((x) => nearCusp(P[m].lon, x)));
      const friend = [...new Set([A, 'Moon', D])].flatMap((p) => ['Jupiter', 'Venus', 'Sun'].filter((b) => b !== p && soft(p, b)).map((b) => [p, b]))[0], goes = X.neighbours(chart, 'Mercury').next, lie = mode('Mercury') === 'movable' ? MALEFIC.find((m) => now(m, 'Mercury')) : null;
      theme('Truth', [
        t([Q, h(10), h(11), h(3)].includes(M.house) && (!last || !HARD.includes(last.aspect)) && conjOrSoft(toYou), 'news.true', 2.6, `The Moon, in the ${ord(M.house)} house, leaves a kind aspect and goes to ${n(A)} by ${toYou?.aspect}: true, and to ${my} advantage.`, 'CA 192'),
        t(clash && !['Moon', 'Mercury'].some((p) => kindly(p, asc)), 'news.lies', -2.6, () => `The Moon and Mercury are in ${clash.aspect}, and neither looks kindly on the rising degree: false, and meant to frighten.`, 'CA 192'),
        t(onAngle.length && modeOf(chart.houses[1].sign) === 'movable' && M.angularity === 'cadent' && worth(M) < 1.5, 'news.unsettled', -2.6, () => `${list(onAngle)} ${onAngle.length > 1 ? 'are' : 'is'} on the angles, the angles are movable and the Moon is cadent and weak: false.`, 'CA 200'),
        t(friend, 'news.friendly', 0.9, ([p, b]) => `${n(p)} is in good aspect with ${b}.`, 'CA 193'),
        t(goes && sick(goes.with), 'news.mercuryTo', -0.9, () => `Mercury goes to ${goes.with}, which is ${P[goes.with].retrograde ? 'retrograde' : burnt(P[goes.with]) ? 'combust' : worthWords(P[goes.with])}: it comes to nothing.`, 'CA 194'),
        t(lie, 'news.letterLie', -1.2, (m) => `Mercury is in a movable sign and in aspect with ${m}: a letter or message that says this is not to be trusted.`, 'CA 428'),
      ], 5);
      const harm = [6, 8, 12].map(L).find((x) => x !== A && (houseOf(x) === Q || crosses(x, A))) ?? MALEFIC.find((m) => m !== A && ((houseOf(m) === Q && P[m].retrograde) || crosses(m, A) || HARD.includes(casts(m, asc)))), safe = goodIn(Q) ?? ['Moon', 'Mercury'].find((p) => p !== L(11) && P[p].own.length && soft(p, L(11)));
      if (safe || harm) remark('Good or bad for you', safe && !harm ? `${safe} ${goodIn(Q) ? `is in the ${ord(Q)} house` : `is in good aspect with the ruler of the ${ord(h(11))}`}: no harm comes to ${me} from it.` : harm && !safe ? `${harm} strikes ${my} side: it can do ${self ? 'you' : 'them'} harm if it is true.` : `Mixed: ${safe} protects, ${harm} harms.`, ['CA 193']);
      if (goodIn(Q) || !free('Moon') || hurtBy('Moon')) remark('If the news is bad', `${goodIn(Q) ? `${goodIn(Q)} is in the ${ord(Q)} house` : 'The Moon is afflicted'}. Lilly takes that as a strong sign that bad news is false or turns to good.`, ['CA 194']);
    },

    // Is the advice honest? (CA 194)
    advice() {
      const ten = h(10), kind = ['Sun', ...BENEFIC].find((p) => houseOf(p) === ten), evil = MALEFIC.find((p) => houseOf(p) === ten), three = [chart.houses[Q].sign, P[A].sign, P.Moon.sign].every((s) => modeOf(s) === 'movable');
      theme('Good faith', [
        t(kind ?? (north(ten) ? 'The North Node' : null), 'advice.kind', 2.4, (p) => `${p} is in the ${ord(ten)} house: honest, and meant for ${my} good.`, 'CA 194'),
        t(evil ?? (south(ten) ? 'The South Node' : null), 'advice.evil', -2.6, (p) => `${p} is in the ${ord(ten)} house: deceitful.`, 'CA 194'),
        t(joins('Moon', A), 'advice.moon', 1.8, `The Moon goes to ${n(A)}: honest.`, 'CA 194'),
        t(three, 'advice.movable', -2.6, `The rising sign${A === 'Moon' ? ` and ${n(A)} are both` : `, ${n(A)} and the Moon are all`} in movable signs: a trap.`, 'CA 194'),
      ], 5);
    },

    // A short trip (CA 195 to 196)
    trip() {
      const there = [B, ...occupants(H)].filter((p) => p !== 'Moon'), signs = chart.signAspect(P.Moon.sign, chart.houses[Q].sign), quick = signs === 'sextile' || (signs === 'square' && !slowRising(P.Moon.sign) && !slowRising(chart.houses[Q].sign)), guest = occupants(H).find((p) => BENEFIC.includes(p) && p !== A && conjOrSoft(now(A, p)));
      const items = [
        t(P[A].swift && !P[A].retrograde, 'trip.swift', 0.8, `${n(A)} is swift.`, 'CA 195'),
        t(A !== B && chart.reception(A, B).by.length, 'trip.dignity', 1, `${n(A)} stands in a dignity of ${n(B)}.`, 'CA 196'),
        t(A !== B && conjOrSoft(now(A, B)), 'trip.joined', 1.5, () => `${n(A)} and ${n(B)} are in ${now(A, B).aspect}.`, 'CA 196'),
        t(guest, 'trip.guest', 1.2, (p) => `${n(A)} is in good aspect with ${p} in the ${ord(H)} house.`, 'CA 196'),
        t(moonAllowed && there.find((p) => joins('Moon', p)), 'trip.moonTo', 1.4, (p) => `The Moon goes to ${n(p)}.`, 'CA 196'),
        t(quick, 'trip.moonSees', 0.8, `The Moon beholds the rising sign by ${signs}.`, 'CA 196'),
        t(P.Moon.swift, 'trip.moonSwift', 0.6, 'The Moon is swift.', 'CA 196'),
      ].filter(Boolean);
      theme('Short trip', items.length ? items : [t(true, 'trip.none', -2, 'None of Lilly\u2019s signs for going is there.', 'CA 195 to 196')], 5);
      const lead = worth(P[B]) >= worth(P.Moon) ? B : 'Moon', s = worth(P[lead]) > 0 ? P[lead].sign : chart.houses[H].sign; remark('Which way', `The strongest witness is in ${SIGNS[s]}: ${WAY[s]}.`, ['CA 196, 204']);
    },

    // ---------- 4th house ----------
    // Buying a home or land (CA 204 to 208, 219 to 221)
    purchase() {
      const seven = L(7), four = L(4), offer = joins(seven, A), gift = joins(four, A), field = h(4), sign = chart.houses[field].sign, evil = evilIn(field), kind = goodIn(field) ?? (north(field) ? 'The North Node' : null);
      theme('Purchase', [
        t(seven !== A && offer && offer.fast === seven && !HARD.includes(offer.aspect), 'buy.willing', 0.9, `${n(seven)} comes toward ${n(A)}: the seller is willing.`, 'CA 205'),
        t(four !== A && four !== seven && gift && gift.fast === four && received(four, A), 'buy.received', 1.4, `${n(four)} comes to ${n(A)}, which receives it.`, 'CA 205'),
        t(moonHelps && houseOf('Moon') === field, 'buy.moonFourth', 1, `The Moon is in the ${ord(field)} house.`, 'CA 205'),
      ], 3);
      if (evil || sick(four)) remark('How long you will keep it', `${evil ? `${evil} is in the ${ord(field)} house` : `${n(four)} is ${P[four].retrograde ? 'retrograde' : burnt(P[four]) ? 'combust' : worthWords(P[four])}`}: it does not stay long in the family.`, ['CA 205 to 206']); else if (kind || houseOf(four) === field) remark('How long you will keep it', `${kind ?? n(four)} is in the ${ord(field)} house: good success with it, and it can stay in the family a long time.`, ['CA 206']);
      price();
      remark('The ground', `${SIGNS[sign]} is on the ${ord(field)} cusp: ${GROUND[['fire', 'earth', 'air', 'water'][sign % 4]]}.`, ['CA 207']);
    },

    // Selling or letting: who presses for it, and the price (CA 208, 376 to 377)
    sale() {
      const seven = L(7), first = A === seven ? null : X.lighter(A, seven) ? A : seven;
      if (first) remark('Who moves first', `${n(first)} is the lighter planet: ${first === A ? me : 'the other side'} will bring it about.`, ['CA 376']);
      price();
    },

    // Renting (CA 208 to 209)
    lease() {
      const [one, seven, ten, four] = [Q, h(7), h(10), h(4)], L7 = L(7), L4 = L(4), pof = chart.lot('Fortune');
      const mineOk = houseOf(A) === one || kindly(A, C[one]) ? n(A) : goodIn(one) ?? (pof.house === one && !MALEFIC.some((m) => ['conjunction', ...HARD].includes(casts(m, pof.lon))) ? 'The Part of Fortune' : null), badMe = MALEFIC.find((m) => houseOf(m) === one);
      const theirsOk = houseOf(L7) === seven || kindly(L7, C[seven]) ? n(L7) : goodIn(seven), badThem = MALEFIC.find((m) => m !== L7 && houseOf(m) === seven), goes = BENEFIC.find((b) => houseOf(b) === ten || kindly(b, C[ten])), stops = MALEFIC.find((m) => houseOf(m) === ten || roughly(m, C[ten]));
      const endOk = goodIn(four) ?? (houseOf(L4) === four || kindly(L4, C[four]) ? n(L4) : null), endBad = MALEFIC.find((m) => houseOf(m) === four);
      theme('Lease', [
        t(mineOk && !badMe, 'lease.wants', 1.5, () => `${mineOk} favours the ${ord(one)} house: ${me} want the place and can do well in it.`, 'CA 208 to 209'),
        t(badMe, 'lease.regret', -2, (m) => `${m} is in the ${ord(one)} house: regret, or no real will to take it.`, 'CA 209'),
        t(theirsOk, 'lease.landlord', 1, (p) => `${p} favours the ${ord(seven)} house: the landlord keeps their word.`, 'CA 209'),
        t(badThem, 'lease.terms', -1.2, (m) => `${m} is in the ${ord(seven)} house: read the terms with care, the landlord is out for themselves.`, 'CA 209'),
        t(goes, 'lease.goes', 1.3, (b) => `${b} favours the ${ord(ten)} house: it goes through in spite of some friction.`, 'CA 209'),
        t(stops, 'lease.stops', -2.2, (m) => `${m} is in or strikes the ${ord(ten)} house: it is not taken, over repairs or work to be done.`, 'CA 209'),
        t(endOk, 'lease.end', 1.3, (p) => `${p} favours the ${ord(four)} house, the end of the matter: both sides are pleased.`, 'CA 209'),
        t(endBad, 'lease.badEnd', -1.5, (m) => `${m} is in the ${ord(four)} house, the end of the matter: neither side is pleased.`, 'CA 209'),
      ], 6);
      price();
    },

    // Something from a parent\u2019s estate (CA 210 to 211)
    estate() {
      const two = L(2), parent = ((H + 10) % 12) + 1, PL = chart.houses[parent].ruler, pof = chart.lot('Fortune'), purse = occupants(h(2)), hit = B === A ? null : (MALEFIC.find((m) => m !== B && crosses(m, B)) ?? (burnt(P[B]) ? 'Sun' : null));
      const evil = MALEFIC.find((m) => houseOf(m) === parent && m !== PL && !P[m].own.length), back = two !== B ? heading(two, B) : null;
      theme('Inheritance', [
        t(two !== B && houseOf(B) === h(2) && houseOf(two) === H, 'estate.exchange', 3, `${n(B)} and ${n(two)} stand in each other\u2019s houses: no doubt of a good share.`, 'CA 210'),
        t(P[B].retrograde || hit, 'estate.wasted', -1.6, `${n(B)} is ${P[B].retrograde ? 'retrograde' : `struck by ${hit}`}: part of it is spent or goes elsewhere.`, 'CA 210'),
        t(pof.dispositor === B && [Q, h(2)].includes(houseOf(B)), 'estate.fortune', 2.2, `${n(B)} rules the Part of Fortune and is in the ${ord(houseOf(B))} house.`, 'CA 211'),
        t(BENEFIC.find((b) => houseOf(b) === H && purse.some((p) => p !== b && soft(b, p))), 'estate.benefic', 1.5, (b) => `${b}, in the ${ord(H)} house, looks kindly on a planet in ${my} house of money.`, 'CA 211'),
        t(last?.with === B && next && [two, A].includes(next.with) && SOFT.includes(next.aspect), 'estate.moon', 2.2, () => `The Moon leaves ${n(B)} and goes to a ${next.aspect} of ${n(next.with)}: strong and sure hopes.`, 'CA 211'),
        t(evil, 'estate.nothingNow', -1.3, (m) => `${m} is in the ${ord(parent)} house without dignity: the parent has little to part with.`, 'CA 211'),
        t(back && SOFT.includes(back.aspect) && (P[two].retrograde || P[B].retrograde), 'estate.sudden', 1, `${n(two)} and ${n(B)} meet by retrograde motion: it comes suddenly, when least expected.`, 'CA 211'),
      ], 5);
      if (hit) remark('Who turns it aside', `${n(hit)} does the harm. In this chart it rules ${sourceOf(hit)}.`, ['CA 210']);
      if (evil) { const out = chart.sky.exitOf(evil); remark('When to ask', `Not while ${evil} is in ${SIGNS[P[evil].sign]}${out ? `, which it leaves in ${span(out - chart.jd)}` : ''}. If it cannot wait, ask on a day when ${evil} is in good aspect with ${BENEFIC.includes(A) ? 'Jupiter or Venus' : `Jupiter, Venus or ${n(A)}`}.`, ['CA 211']); }
      const three = L(3), tie = (p) => (p === PL ? 3 : (conjOrSoft(now(p, PL)) ? 2 : 0) + (received(p, PL) || received(PL, p) ? 1 : 0)); if (three !== A && tie(three) !== tie(A)) remark('Whom the parent favours', tie(three) > tie(A) ? `The ruler of ${my} siblings stands closer to the parent\u2019s ruler, ${PL}, than ${n(A)} does.` : `${n(A)} stands closer to the parent\u2019s ruler, ${PL}, than the ruler of ${my} siblings does.`, ['CA 211']);
    },

    // Stay or move (CA 212 to 214, 370)
    removal() {
      const four = L(4), seven = B, two = L(2), strong = (p) => free(p) && P[p].swift && worth(P[p]) > 0, left = [6, 8, 12].map(L).find((x) => x !== A && HARD.includes(leaves(A, x)?.aspect)), with_ = (p, set) => set.find((x) => x !== p && now(x, p)?.aspect === 'conjunction');
      theme('Stay or go', [
        t(houseOf(four) === h(7) && [four, A, seven].every(strong), 'move.allStrong', 1, `${names([...new Set([four, A, seven])])} are strong, direct and swift.`, 'CA 212'),
        t(with_(seven, BENEFIC) && with_(four, MALEFIC), 'move.badHome', -1.6, `${n(four)} is with an infortune while ${n(seven)} is with a fortune: harm comes from staying.`, 'CA 212'),
        t(left, 'move.leftEvil', -1.6, (x) => `${n(A)} has just left a hard aspect of ${n(x)}: Lilly advises to go.`, 'CA 212'),
        t(worth(P[two]) <= -1.5 || (two !== A && [6, 8, 12].map(h).includes(houseOf(two))), 'move.poor', -0.8, `${n(two)}, ruler of ${my} money, is weak or badly placed.`, 'CA 212'),
        t(last && BENEFIC.includes(last.with), 'move.moonBenefic', 0.9, () => `The Moon has just left ${last.with}: stay.`, 'CA 213 to 214'),
        t(last && MALEFIC.includes(last.with), 'move.moonMalefic', -0.9, () => `The Moon has just left ${last.with}: go.`, 'CA 214'),
      ], 4);
      this.surroundings();
    },
    /** What is wrong with the present place, and which way to go (CA 212 to 213). Remarks only: they serve "will I move?" as well as "should I?". */
    surroundings() {
      const four = L(4), two = L(2), pof = chart.lot('Fortune'), vex = (x) => x !== A && (houseOf(x) === Q || !!crosses(x, A)), why = [vex(L(6)) && 'health or staff', vex(L(12)) && 'slander or hidden ill will', (sick(two) || (two !== A && crosses(two, A)) || [6, 8, 12].map(h).includes(pof.house)) && 'money', vex(L(10)) && 'reputation or trade', (sick(four) || evilIn(h(4))) && 'the house itself', vex(L(7)) && 'rivals close by'].filter(Boolean);
      remark('What is wrong where you are', why.length ? `The chart points to ${list(why)}.` : 'Nothing in the chart marks the present place as harmful.', ['CA 212 to 213']);
      const best = CLASSICAL.filter((p) => !MALEFIC.includes(p) || worth(P[p]) >= 2.5).map((p) => [p, worth(P[p]) + (P[p].angularity === 'angular' ? 1 : 0) + (p === A || p === two || conjOrSoft(now(p, A)) || conjOrSoft(now(p, two)) ? 1.5 : 0) - (P[p].retrograde || burnt(P[p]) ? 2 : 0)]).sort((x, y) => y[1] - x[1])[0][0];
      remark('Which way to go, if you go', `${n(best)} is the strongest planet that is friendly to ${my} side, in ${SIGNS[P[best].sign]}: ${WAY[P[best].sign]}.`, ['CA 213, 204']);
    },

    // Something hidden or buried (CA 215 to 218)
    treasure() {
      const inside = [...BENEFIC, ...MALEFIC].find((p) => houseOf(p) === H && (BENEFIC.includes(p) || (P[p].own.includes('house') && free(p)))), S = inside ?? B, high = [...BENEFIC].find((p) => ANGLES.includes(houseOf(p)) && houseOf(p) !== H && free(p)), pof = chart.lot('Fortune'), D = pof.dispositor, two = L(2), seven = L(7);
      const link = S === A ? null : joins(S, A), light = LIGHTS.find((p) => houseOf(p) === Q && free(p)), dark = LIGHTS.every((p) => P[p].angularity === 'cadent' && !chart.signAspect(P[p].sign, chart.houses[Q].sign));
      theme('Hidden things', [
        t(inside && P[inside].own.includes('house'), 'hidden.ownSign', 3.5, () => `${n(inside)} is in the ${ord(H)} house in its own sign: something of value is there, without dispute.`, 'CA 216'),
        t(inside && !P[inside].own.includes('house') ? inside : null, 'hidden.benefic', 1.8, (p) => `${n(p)} is in the ${ord(H)} house: something is probably there.`, 'CA 216'),
        t(north(H), 'hidden.node', 1.8, `The North Node is in the ${ord(H)} house: something is probably there.`, 'CA 216'),
        t(high, 'hidden.angle', 1.4, (p) => `${n(p)}, a fortune, is in an angle: something is there and has not been moved.`, 'CA 218'),
      ], 5);
      theme('Getting it', [
        t(link && !HARD.includes(link.aspect), 'hidden.reach', 1.6, `${n(S)}${S === B ? '' : ', which stands for the thing,'} comes to ${n(A)}.`, 'CA 217'),
        t(link && HARD.includes(link.aspect), 'hidden.labour', 0.6, `${n(S)}${S === B ? '' : ', which stands for the thing,'} comes to ${n(A)} by a hard aspect: with much labour.`, 'CA 217'),
        t(light, 'hidden.light', 1.2, (p) => `${p === 'Sun' ? 'The Sun' : 'The Moon'} is in the ${ord(Q)} house, unafflicted.`, 'CA 217'),
        t(pof.house === Q && houseOf(D) === Q, 'hidden.fortune', 1.3, `The Part of Fortune and its ruler are in the ${ord(Q)} house.`, 'CA 217'),
        t(dark, 'hidden.dark', -1.6, `The Sun and Moon are both cadent and do not behold the ${ord(Q)} house: little hope.`, 'CA 217'),
        t(!chart.signAspect(P[A].sign, chart.houses[Q].sign) && P[A].sign !== chart.houses[Q].sign, 'hidden.unseen', -1.3, `${n(A)} does not behold the ${ord(Q)} house: no hope of getting it.`, 'CA 217 to 218'),
      ], 3.5);
      const gone = MALEFIC.find((m) => [4, 7].map(h).includes(houseOf(m)) && !P[m].own.length); remark('If you hid it yourself', [two, B].every((p) => P[p].angularity === 'angular') ? `${two === B ? `${n(two)} is in an angle` : `${n(two)} and ${n(B)} are both in angles`}: it is still there.` : gone ? `${gone}, without dignity, is in the ${ord(houseOf(gone))} house: part or all of it has been taken.` : 'The chart does not settle whether it has been moved.', ['CA 215']);
      remark('What it may be', `${n(S)}: ${KIND[S]}${S === seven ? '' : `. The ruler of the ${ord(h(7))}, ${seven}, adds ${KIND[seven]}`}.`, ['CA 216 to 217']);
      remark('Where and how deep', `${SIGNS[P[S].sign]} is ${{ fixed: 'a fixed sign: in the ground', common: 'a common sign: in or near a wall', movable: 'a movable sign: high up, or in the roof' }[mode(S)]}. ${n(S)} has gone ${P[S].degree.toFixed(0)}\u00B0 into it: ${P[S].degree < 10 ? 'near the surface' : P[S].degree < 20 ? 'at a middling depth' : 'deep'}.`, ['CA 218']);
    },

    // ---------- 5th house ----------
    // Having a child at all (CA 222 to 226)
    children() {
      const seven = L(7), J = P.Jupiter, good = ['conjunction', ...SOFT], receiver = X.neighbours(chart, B).next?.with, evil = MALEFIC.filter((m) => m !== A && m !== B && HARD.includes(casts(m, C[H]))), dry = [Q, H].filter((x) => [4, 5].includes(chart.houses[x].sign));
      theme('Children', [
        t((A !== seven && houseOf(A) === h(7)) || (B !== seven && houseOf(B) === h(7)) || (seven !== A && houseOf(seven) === H), 'child.exchange', 1.3, `${cap(my)} ruler and the rulers of the ${ord(H)} and ${ord(h(7))} stand in one another\u2019s houses.`, 'CA 223'),
        t(BENEFIC.find((b) => good.includes(casts(b, C[H])) && houseOf(b) !== H), 'child.blessed', 1.3, (b) => `${b} looks kindly on the ${ord(H)} cusp: hope of a child before long.`, 'CA 224'),
        t([1, 5, 10, 11].map(h).includes(houseOf(A)) && BENEFIC.some((b) => b !== A && good.includes(casts(b, C[Q]))) && P.Jupiter.angularity !== 'cadent' && free('Jupiter'), 'child.wellPlaced', 1.2, `${n(A)} is in the ${ord(houseOf(A))} house, a fortune beholds the ${ord(Q)}, and Jupiter is well placed.`, 'CA 224'),
        t(receiver && P[receiver].angularity !== 'cadent' && free(receiver), 'child.receiver', 0.8, () => `${n(B)} hands its light to ${n(receiver)}, which is clear of affliction.`, 'CA 222 to 223, 226'),
        t(receiver && sick(receiver), 'child.receiverSick', -0.8, () => `${n(B)} hands its light to ${n(receiver)}, which is afflicted.`, 'CA 226'),
        t(dry.length, 'child.barren', -0.9 * dry.length, `Leo or Virgo is on the cusp of the ${list(dry.map(ord))}.`, 'CA 223'),
        t(evil.length, 'child.struck', -1.2, () => `${list(evil)} strike${evil.length > 1 ? '' : 's'} the ${ord(H)} cusp.`, 'CA 226'),
        t(sick('Moon') || hurtBy('Moon'), 'child.moon', -1, 'The Moon is afflicted.', 'CA 224'),
        t(J.angularity === 'cadent' || J.house === h(8) || J.underBeams, 'child.jupiter', -0.7, `Jupiter is ${J.underBeams ? 'under the Sun\u2019s beams' : `in the ${ord(J.house)} house`}.`, 'CA 224'),
      ], 4);
      const year = { 1: 'the first year', 2: 'the second year', 10: 'the third year', 7: 'the fourth year', 4: 'the fifth year' }[((houseOf(B) - Q + 12) % 12) + 1]; if (year) remark('Which year', `${n(B)} is in the ${ord(houseOf(B))} house: ${year}, by Lilly\u2019s rule. A swift planet or a movable sign brings it sooner, a fixed sign later.`, ['CA 223 to 224']);
    },

    // With child now (CA 226 to 233)
    withChild() {
      const five = H, angle = [A, B].map((p) => [p, X.neighbours(chart, p).next?.with]).find(([p, x]) => x && P[x].angularity === 'angular' && received(p, x)), rise = modeOf(chart.houses[Q].sign), heart = BENEFIC.find((b) => P[b].cazimi), V = MALEFIC.find((m) => now(m, 'Venus')?.aspect === 'conjunction'), host = P[A].dignity.house;
      theme('With child', [
        t(rise === 'fixed' && goodIn(Q), 'preg.fixed', 2.5, () => `A fixed sign rises with ${goodIn(Q)} in it: Lilly says to predict it always.`, 'CA 228'),
        t([Q, h(10)].includes(houseOf(B)) && worth(P[B]) >= 1.5 && B !== A, 'preg.fifthStrong', 2, `${n(B)} is strong in the ${ord(houseOf(B))} house.`, 'CA 228'),
        t(angle, 'preg.angle', 1.3, ([p, x]) => `${n(p)} hands its light to ${n(x)}, in an angle and with reception.`, 'CA 227'),
        t(kindly(A, C[Q]) && P[A].angularity !== 'cadent', 'preg.sees', 0.7, `${n(A)} looks kindly on the ${ord(Q)} cusp.`, 'CA 227'),
        t(host !== A && received(A, host) && chart.reception(host, A).by.length, 'preg.received', 1, `${n(A)} and ${n(host)} receive each other.`, 'CA 227'),
        t(next && (houseOf(next.with) === five || holds(next.with, five)) && next.with !== B, 'preg.moonFifth', 0.9, () => `The Moon hands her light to ${n(next.with)}, tied to the ${ord(five)} house.`, 'CA 227'),
        t(next && [A, B].includes(next.with) && [Q, h(10)].includes(houseOf(next.with)), 'preg.moonAngle', 1.2, () => `The Moon goes to ${n(next.with)} in the ${ord(houseOf(next.with))} house.`, 'CA 227'),
        t(heart, 'preg.cazimi', 1.6, (b) => `${b}, a fortune, is in the heart of the Sun.`, 'CA 232'),
        t(V && (sick(V) || P[V].slow || [4, 5, 9].includes(P[V].sign)), 'preg.venusHurt', -1.6, () => `Venus is with ${V}, which is itself afflicted.`, 'CA 228'),
        t(MALEFIC.find((m) => m !== A && m !== B && crosses(m, B)), 'preg.fifthStruck', -1.2, (m) => `${m} strikes ${n(B)}.`, 'CA 228'),
      ], 4.5);
      boyOrGirl(); twins();
      const from = ['Moon', B, chart.hour?.ruler].filter((p, i, a) => p && a.indexOf(p) === i).map((p) => X.neighbours(chart, p).last).filter(Boolean).sort((x, y) => y.days - x.days)[0]; if (from) remark('How far along, by the old rule', `The latest aspect left behind is a ${from.aspect}: ${{ trine: 'the 3rd or 5th month', sextile: 'the 2nd or 6th month', square: 'the 4th month', opposition: 'the 7th month', conjunction: 'the 1st month' }[from.aspect]}. A scan is the way to know.`, ['CA 231']);
    },

    // The birth (CA 230 to 233)
    birth() {
      const gap = Math.abs(norm180(P[B].lon - C[H])); remark('Counting by signs', `${n(B)} is ${gap.toFixed(0)}\u00B0 from the ${ord(H)} cusp. Lilly gives a month to each sign, which makes about ${(gap / 30).toFixed(1)} months.`, ['CA 232']);
      const seen = [chart.houses[Q].sign, P[A].sign, P.Moon.sign, P[B].sign, chart.houses[H].sign, ...occupants(Q).map((p) => P[p].sign)], light = seen.filter(isMasculine).length;
      remark('Day or night', light * 2 === seen.length ? 'The witnesses are evenly split: near sunrise or sunset.' : `${Math.max(light, seen.length - light)} of ${seen.length} witnesses are in ${light * 2 > seen.length ? 'day signs: by day' : 'night signs: by night'}.`, ['CA 232']);
      boyOrGirl(); mother();
    },

    // ---------- 6th house ----------
    // Sickness: signs of recovery and of danger (CA 243 to 258, 282 to 290)
    sickness() {
      const six = L(6), eight = [...new Set([L(8), chart.houses[8].ruler])].filter((x) => x !== A), M = P.Moon, own = A === 'Moon' ? [A] : [A, 'Moon'], time = chart.isDay ? 'Sun' : 'Moon', s = houseOf(A), afflicted = (p) => sick(p) || !!hurtBy(p);
      const clean = (p) => !P[p].retrograde && !burnt(P[p]) && !P[p].debility.length && !P[p].peregrine && !P[p].slow && ![6, 8].map(h).includes(houseOf(p)) && !hurtBy(p) && ![12, 6, 8].map(L).some((x) => now(x, p));
      const guard = ['Sun', 'Jupiter', 'Venus', 'Moon'].find((p) => p !== A && houseOf(p) === Q && !eight.includes(p) && p !== six && !hurtBy(p) && ![...eight, six].some((x) => crosses(x, p))), safe = [...new Set(['Sun', 'Moon', A])], fine = safe.filter((p) => !afflicted(p) && !eight.some((x) => now(x, p)));
      const sunJ = eight.includes('Jupiter') && eight.length === 1 ? null : conjOrSoft(now('Jupiter', 'Sun')), out = P[A].retrograde ? 99 : 30 - P[A].degree, into = (P[A].sign + 1) % 12, gains = out <= 3 && P[A].swift && ![6, 12].map((x) => chart.houses[h(x)].sign).includes(into) && (RULER[into] === A || EXALTATION[into] === A);
      theme('Signs of recovery', [
        t(own.every(clean), 'well.clear', 2.6, `${names(own)} ${own.length > 1 ? 'are both' : 'is'} strong, direct and free of the infortunes and of the rulers of the 6th, 8th and 12th.`, 'CA 250 to 251'),
        t(guard, 'well.inFirst', 3, (p) => `${n(p)} is in the ${ord(Q)} house, untouched by the rulers of the 6th and 8th: no surer argument of health.`, 'CA 254, 285'),
        t(eight.find((x) => burnt(P[x])), 'well.eighthBurnt', 1.6, (x) => `${x}, ${eighth(x)}, is itself combust: not this time.`, 'CA 285'),
        t(sunJ, 'well.jupiterSun', 1.8, 'Jupiter is in good aspect with the Sun: Lilly says not to fear, even if the person\u2019s ruler goes to the ruler of the 8th.', 'CA 285'),
        t(fine.length >= 2, 'well.two', 1.5, `${names(fine)} are free from affliction and from the ruler of the 8th.`, 'CA 283'),
        t(s === h(8) && eight.some((x) => received(A, x)), 'well.receivedEighth', 2.6, `${n(A)} is in the 8th house but received by its ruler: recovery beyond expectation.`, 'CA 254, 283'),
        t([4, 8].map(h).includes(s) && !afflicted(A) && !eight.some((x) => received(A, x)), 'well.deepPlace', s === h(8) ? 2 : 1.2, `${n(A)} is in the ${ord(s)} house but unafflicted: recovery.`, 'CA 251'),
        t([3, 8, 11, 1, 6].includes(M.sign) && BENEFIC.some((b) => now(b, 'Moon')) && !hurtBy('Moon'), 'well.moonHost', 1.2, `The Moon is in ${SIGNS[M.sign]}, a sign of her own or of a fortune, and in aspect with one.`, 'CA 254'),
        t(now('Moon', 'Jupiter')?.aspect === 'conjunction', 'well.moonJupiter', M.sign === 9 ? 0.6 : 1.3, 'The Moon is with Jupiter.', 'CA 254'),
        t(BENEFIC.find((b) => houseOf(b) === h(10) && !eight.includes(b)), 'well.tenth', 1, (b) => `${b} is in the ${ord(h(10))} house.`, 'CA 254'),
        t(gains, 'well.newSign', 1.4, `${n(A)} is swift and about to enter ${SIGNS[into]}, where it is strong: a turn for the better.`, 'CA 251, 268'),
        t(houseOf(six) === h(8) && houseOf(L(8)) === h(6) && six !== L(8) && soft(six, L(8)), 'well.exchange', 1.5, 'The rulers of the 6th and 8th stand in each other\u2019s houses in good aspect: nature is not overcome.', 'CA 249'),
      ], 5);
      const violent = chart.stars.find((x) => ['Antares', 'Zuben Elgenubi', 'Aldebaran', 'Algol'].includes(x.id) && x.point === `cusp ${Q}`), author = MALEFIC.find((m) => houseOf(m) === h(6) && m !== A) ?? six, pair = last && next ? [last.with, next.with].sort().join() : '', near = MALEFIC.find((m) => m !== A && nearCusp(P[m].lon, Q, 5, 5));
      const down = next && !above(next.with) && HARD.includes(next.aspect) && X.neighbours(chart, A).next?.with === next.with && HARD.includes(X.neighbours(chart, A).next.aspect), dead = eight.find((x) => P[x].angularity === 'angular');
      theme('Signs of danger', [
        t(burnt(P[A]) && s === Q, 'ill.burntFirst', -1.5, `${n(A)} is combust in the ${ord(Q)} house itself.`, 'CA 257'),
        t(eight.find((x) => own.every((p) => now(x, p)?.aspect === 'conjunction') && !BENEFIC.some((b) => b !== x && now(b, A))), 'ill.bothEighth', -3, (x) => `${names(own)} ${own.length > 1 ? 'are both' : 'is'} with ${x}, ${eighth(x)}, and no fortune steps in.`, 'CA 256'),
        t(dead && P[A].angularity === 'cadent' ? dead : null, 'ill.eighthAngular', () => (MALEFIC.includes(dead) ? -3 : -2.4), (x) => `${x}, ${eighth(x)}, is in an angle while ${n(A)} is cadent: Lilly calls this always mortal.`, 'CA 256'),
        t(moonAllowed && next && [8, h(8)].includes(houseOf(next.with)) && next.with !== A, 'ill.moonToEighth', -1.5, () => `The Moon goes to ${n(next.with)} in the ${ord(houseOf(next.with))} house.`, 'CA 256'),
        t(last && next && last.with === A && eight.includes(next.with), 'ill.carried', -3, () => `The Moon carries the light of ${n(A)} to ${next.with}, ${eighth(next.with)}.`, 'CA 256, 290'),
        t(eight.find((x) => houseOf(x) === Q) && own.every(afflicted), 'ill.eighthInFirst', -2, `The ruler of the 8th is in the ${ord(Q)} house, and ${names(own)} ${own.length > 1 ? 'are' : 'is'} afflicted.`, 'CA 256'),
        t(s === h(8) && afflicted(A) && (sick('Moon') || worth(M) < 0), 'ill.weakEighth', -1.5, `${n(A)} is afflicted in the 8th house and the Moon is weak.`, 'CA 256'),
        t([4, 6, 7, 12].map(L).find((x) => x !== A && now(x, A)?.aspect === 'conjunction'), 'ill.joined', -1.3, (x) => `${n(A)} is bodily with ${x}, ${rulerOf(x, [4, 6, 7, 12])}: seldom good for a sick person.`, 'CA 256'),
        t(eight.find((x) => houseOf(x) === h(10)) && (([4, 6, 7].map(h).includes(s) && afflicted(A)) || !above(A)), 'ill.eighthTenth', -1.8, `The ruler of the 8th is in the ${ord(h(10))} house and ${n(A)} is below the earth or struck.`, 'CA 257, 283'),
        t(eight.find((x) => x !== 'Moon' && P[x].retrograde && strikes(x, 'Moon')), 'ill.eighthRetro', -1.6, (x) => `${x}, ${eighth(x)}, is retrograde and strikes the Moon.`, 'CA 257'),
        t(eight.find((x) => houseOf(x) === h(7)) && own.every((p) => P[p].angularity === 'cadent' && hurtBy(p)), 'ill.eighthSeventh', -1.6, `The ruler of the 8th is in the ${ord(h(7))} house, and ${names(own)} ${own.length > 1 ? 'are' : 'is'} cadent and struck.`, 'CA 257'),
        t(violent, 'ill.star', -1.6, () => `The violent star ${violent.label} is rising.`, 'CA 257'),
        t(near && (holds(near, 8) || holds(near, h(8))) ? near : null, 'ill.killerFirst', -2, (m) => `${m}, which also has power in the 8th, stands on the ${ord(Q)} cusp.`, 'CA 257, 290'),
        t(MALEFIC.find((m) => m !== A && now(m, 'Moon')?.aspect === 'conjunction' && next?.with !== m) && !BENEFIC.some((b) => conjOrSoft(now(b, 'Moon'))), 'ill.moonMalefic', -1.5, 'The Moon is with an infortune and no fortune helps her.', 'CA 257'),
        t(!chart.moon.waxing && M.slow && next?.with === 'Saturn' && (HARD.includes(next.aspect) || next.aspect === 'conjunction'), 'ill.moonWanes', -1.8, 'The Moon, waning and slow, goes to Saturn.', 'CA 252'),
        t(time !== A && [...new Set([...MALEFIC, six])].find((m) => m !== time && m !== A && strikes(m, time)), 'ill.light', -1.8, (m) => `The ${time}, light of the time, is struck by ${n(m)}.`, 'CA 256, 258, 290'),
        t(LIGHTS.every((p) => !above(p)), 'ill.lightsBelow', LIGHTS.some(afflicted) ? -2.2 : -1.4, `The Sun and Moon are both under the earth${LIGHTS.some(afflicted) ? ', and one is afflicted' : ''}.`, 'CA 283'),
        t(['Mars,Sun', 'Saturn,Sun', 'Mars,Saturn'].includes(pair), 'ill.between', -1.2, () => `The Moon is caught between ${last.with} and ${next.with}.`, 'CA 258'),
        t([8, 12].map(h).includes(houseOf(six)), 'ill.sixthLord', -1, `${n(six)} is in the ${ord(houseOf(six))} house: more to go through before it leaves.`, 'CA 249'),
        t(down, 'ill.below', -1.3, () => `${A === 'Moon' ? `${n(A)} goes` : `${n(A)} and the Moon both go`} by hard aspect to ${n(next.with)}, under the earth.`, 'CA 283'),
        t(houseOf('Moon') === h(4) && author !== 'Moon' && joins('Moon', author), 'ill.toTheEnd', -1.6, `The Moon is in the ${ord(h(4))} house, ${self ? 'the end of the matter' : 'the 4th from them'}, and goes to ${author}, author of the illness: it stays to the end.`, 'CA 288'),
        t([...new Set(['Sun', 'Moon', A, six])].every((p) => mode(p) === 'fixed'), 'ill.fixed', -1, 'The Sun, the Moon and both rulers are in fixed signs: long, and hard to cure.', 'CA 251, 288'),
      ], 7);
      const sign = chart.houses[h(6)].sign, long = [modeOf(sign) === 'fixed' && `${SIGNS[sign]}, a fixed sign, is on the ${ord(h(6))}`, six === 'Saturn' && (mode('Saturn') === 'fixed' || P.Saturn.retrograde || P.Saturn.slow) && 'Saturn rules it and is fixed, slow or retrograde', worth(P[six]) > worth(P[A]) + 1 && `${n(six)} is stronger than ${n(A)}`].filter(Boolean), short = [(modeOf(sign) === 'movable' || sign === 11) && `${SIGNS[sign]} is on the ${ord(h(6))} and acts quickly`, chart.houses[h(6)].degree >= 27 && `the last degrees of a sign are on the ${ord(h(6))}: it is nearly over or about to change`, P[six].angularity === 'cadent' && `${n(six)} is cadent`, worth(P[A]) > worth(P[six]) + 1 && `${n(A)} is stronger than ${n(six)}`].filter(Boolean);
      if (long.length || short.length) remark('How long', `${long.length > short.length ? 'Long' : short.length > long.length ? 'Short' : 'Of middling length'}: ${list([...long, ...short])}.`, ['CA 248 to 250']);
      const helper = BENEFIC.map((b) => [b, b === A || eight.includes(b) ? null : joins(A, b)]).find(([, d]) => d); if (helper) { const [b, d] = helper; remark('When it turns', `${n(A)} reaches ${b} after ${d.travel.toFixed(0)}\u00B0, in ${span(d.days)}. In a ${mode(d.fast)} sign Lilly counts degrees as ${{ movable: 'days', common: 'weeks or months', fixed: 'months or years' }[mode(d.fast)]}.`, ['CA 267']); }
      const seven = L(7), ten = L(10), badDoctor = seven !== A && seven !== six && afflicted(seven), badCure = (ten !== A && ten !== six && afflicted(ten)) || evilIn(h(10)); if (badDoctor || badCure) remark('The doctor and the treatment', `${[badDoctor && `${n(seven)}, which stands for the doctor, is afflicted`, badCure && 'the 10th house, which stands for the treatment, is afflicted'].filter(Boolean).join(', and ')}. Lilly would look for ${badDoctor && !badCure ? 'another doctor' : badCure && !badDoctor ? 'another treatment' : 'another doctor and another treatment'}.`.replace(/^./, (c) => c.toUpperCase()), ['CA 282']);
      const two = L(2); if (two !== A && strikes(two, A) && !received(A, two)) remark('What it costs', `${two}, ruler of the money, strikes ${n(A)}: a costly cure.`, ['CA 285']);
      remark('Plain to see, or hidden', [1, 9, 10, 11].map(h).includes(houseOf(six)) ? `${n(six)} is in the ${ord(houseOf(six))} house: the illness shows itself.` : [4, 7, 8, 12].map(h).includes(houseOf(six)) ? `${n(six)} is in the ${ord(houseOf(six))} house: the illness is hidden, or not yet understood.` : `${n(six)} is in the ${ord(houseOf(six))} house, which does not settle it.`, ['CA 284']);
      const body = !!near || hurtBy('Moon') || sick('Moon'), mind = afflicted(A) && afflicted(M.dignity.house); if (body !== mind) remark('Body or mind', body ? 'The rising sign or the Moon is afflicted and their rulers are not: it lies in the body.' : 'The rulers are afflicted and the rising sign and Moon are not: it lies in the spirits more than in the body.', ['CA 284']);
    },
  };

  // Shared by the questions about a child
  function boyOrGirl() {
    const male = (p) => (['Venus', 'Moon'].includes(p) ? false : p === 'Mercury' ? P.Mercury.oriental : true), seen = [isMasculine(chart.houses[Q].sign), isMasculine(P[A].sign), isMasculine(chart.houses[H].sign), isMasculine(P[B].sign), isMasculine(P.Moon.sign), ...(chart.hour ? [male(chart.hour.ruler)] : [])], boys = seen.filter(Boolean).length;
    remark('Boy or girl, by the old rule', boys * 2 === seen.length ? `The ${seen.length} witnesses are evenly split.` : `${Math.max(boys, seen.length - boys)} of ${seen.length} witnesses point to a ${boys * 2 > seen.length ? 'boy' : 'girl'}.`, ['CA 228, 230 to 231']);
  }
  function twins() {
    const two = (s) => [2, 5, 8, 11].includes(s), lucky = BENEFIC.some((b) => [Q, H].includes(houseOf(b))); if (two(chart.houses[Q].sign) && lucky && (LIGHTS.every((p) => two(P[p].sign)) || (two(chart.houses[H].sign) && two(P[B].sign)))) remark('Twins', 'Double signs hold the key places and a fortune is with them: more than one is possible.', ['CA 229 to 230']);
  }
  function mother() {
    const bad = [L(8), L(4)].filter((x) => x !== A), clear = !evilIn(Q) && !bad.some((x) => joins(A, x) || HARD.includes(leaves(A, x)?.aspect)), moon = next && ([...BENEFIC, 'Sun'].includes(next.with) || SOFT.includes(next.aspect));
    remark('The mother', clear || moon ? 'Lilly\u2019s signs of a safe delivery for the mother are there.' : 'Lilly\u2019s signs of a safe delivery are not there. That proves nothing, and it is a question for a doctor or midwife.', ['CA 233']);
  }
}
