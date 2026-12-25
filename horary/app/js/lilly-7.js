// Lilly's rules for matters of the 7th house: marriage, reunion, faithfulness, things lost or stolen, strays and
// fugitives, lawsuits, war and sieges, partners, trade, and a person named as an enemy. See lilly.js for how they are weighed.
import * as X from './paths.js';
import { CLASSICAL, EXALTATION, PLANET_NATURE, modeOf } from './tables.js';
import { ANGLES, BENEFIC, HARD, LIGHTS, MALEFIC, SOFT, cap } from './lilly-terms.js';
import { HOUSE_BEARING, WAY } from './describe.js';
import { turned } from './topics.js';

// CA 321, by the planet your ruler last left, or else by the planet whose sign it is in
const LOST_BY = { Saturn: 'forgetfulness: it was laid somewhere and not remembered, or illness had a part in it', Jupiter: 'too much on your mind, or trusting someone else with it', Mars: 'haste, fear or anger', Sun: 'the head of the household, or an outing', Venus: 'company and merrymaking', Mercury: 'letters, writing or an errand', Moon: 'too much everyday use, or an errand run by someone else' };

export function seventh(k, T) {
  const { chart, P, A, B, Q, H, h, self, topic, uses, remark, n, heading, worth, worthWords, burnt, nearCusp, occupants, nodeIn, inHouse, ord, list, moonHelps, withTail, path } = k;
  const { L, C, me, my, conjOrSoft, joins, now, soft, crosses, strikes, leaves, beholds, casts, blesses, nears, quickens, received, sick, free, hurtBy, above, houseOf, mode, last, next, t, theme, sourceOf, names } = T;
  const evilIn = (house) => MALEFIC.find((m) => m !== A && m !== B && houseOf(m) === house) ?? null;
  const goodIn = (house) => BENEFIC.find((p) => p !== A && p !== B && houseOf(p) === house && free(p)) ?? null;
  const north = (house) => nodeIn(house).includes('NorthNode'), south = (house) => nodeIn(house).includes('SouthNode');
  const kindTo = (house) => BENEFIC.find((p) => houseOf(p) === house || SOFT.includes(casts(p, C[house]))) ?? null, hardTo = (house) => MALEFIC.find((p) => houseOf(p) === house || HARD.includes(casts(p, C[house]))) ?? null;
  const goes = (p) => X.neighbours(chart, p).next, left = (p) => X.neighbours(chart, p).last;
  const the = (p) => (LIGHTS.includes(p) ? `the ${p}` : p);

  return {
    // ---------- love ----------
    // Marriage (CA 302 to 309, 317 to 318)
    marriage() {
      const heavy = X.lighter(A, B) ? B : A, wound = A === B ? null : hurtBy(heavy, [A, B]), V = P.Venus;
      const chain = last && next && last.with !== next.with && ![last.with, next.with].includes('Moon') ? joins(last.with, next.with) : null;
      const lost = A !== B && [A, B].every((p) => P[p].angularity === 'cadent' && !chart.signAspect(P[p].sign, P[P[p].dignity.house].sign));
      theme('Marriage', [
        t(joins('Moon', 'Venus') && V.swift && !V.retrograde && V.own.length && P.Moon.own.length, 'love.moonVenus', 1.8, 'The Moon applies to Venus, and both are in dignity, with Venus direct and swift.', 'CA 303'),
        t(houseOf('Moon') === h(10), 'love.moonTenth', 0.8, 'The Moon is in the 10th: friends or acquaintances bring it about.', 'CA 304'),
        t(chain && !HARD.includes(chain.aspect), 'love.moonChain', 1.4, () => `${n(last.with)}, which the Moon has left, goes to ${n(next.with)}, which she is going to.`, 'CA 304'),
        t(A !== B && houseOf(B) === H && P[B].own.includes('house') && !path, 'love.contented', -1.6, `${n(B)} is in its own house and sign: free from love, with little mind to marry.`, 'CA 305'),
        t(lost, 'love.cadent', -1.6, `${n(A)} and ${n(B)} are both cadent and unseen by the planets that rule their signs: hopes at first, then delay and no marriage.`, 'CA 303'),
        t(path && (wound || P[heavy].angularity === 'cadent') && P[heavy].debility.length + (wound ? 1 : 0), 'love.brokenOff', -1.8, () => `${n(heavy)}, which receives the other\u2019s light, is ${wound ? `struck by ${wound}` : `cadent and ${worthWords(P[heavy])}`}: what looks likely now may be broken off.`, 'CA 310 to 311'),
      ], 4);
      const block = path?.block ?? (A === B ? null : heading(A, B)?.blockers.find((x) => x.power >= 0.35)), who = block?.by ?? wound;
      if (who) remark('What would hinder it', `${cap(the(who))} gets in the way. In this chart it rules ${sourceOf(who)}.`, ['CA 305 to 306']);
      if (path?.via) remark('Who can bring it about', `${n(path.via)} carries it. In this chart it rules ${sourceOf(path.via)}.`, ['CA 304 to 305, 317']);
      if (A !== B && (houseOf(A) === H || houseOf(B) === Q)) remark('Who loves more', `${houseOf(B) === Q ? `The other person\u2019s ruler is in the ${ord(Q)}` : `${cap(my)} ruler is in the ${ord(H)}`}. By the older rule ${houseOf(B) === Q ? 'the other person loves' : `${me} love`} more. Lilly found the reverse in his own practice.`, ['CA 305, 317']);
    },

    // Living together, and whether love lasts (CA 309 to 310, 459)
    agreement() {
      const D = P.Moon.dignity.house, X4 = P.Moon.dignity.exaltation, greet = [D, X4].filter(Boolean).find((p) => p !== 'Moon' && soft('Moon', p));
      const lords = [...new Set([L(11), L(7), L(3)])].filter((p) => p !== A), kind = lords.filter((p) => soft(p, A)), cross = lords.filter((p) => crosses(p, A));
      const badMoon = P.Moon.debility.includes('fall') || MALEFIC.find((m) => crosses('Moon', m)), sour = [[Q, my], [H, 'the other\u2019s']].map(([x, whose]) => [occupants(x).find((p) => p !== 'Moon' && !MALEFIC.includes(p) && (P[p].retrograde || burnt(P[p]))), x, whose]).filter(([p]) => p);
      theme('Agreement', [
        t(greet, 'agree.moonHost', 1, (p) => `The Moon has a good aspect of ${n(p)}, her own host: they agree well.`, 'CA 309'),
        t(kind.length, 'agree.lords', () => 0.7 * kind.length, () => `Of the rulers of the 11th, 7th and 3rd, ${names(kind)} ${kind.length === 1 ? 'beholds' : 'behold'} ${n(A)} kindly: love between the two.`, 'CA 459'),
        t(cross.length, 'agree.lordsCross', () => -0.7 * cross.length - (cross.includes(L(12)) ? 0.5 : 0), () => `Of the rulers of the 11th, 7th and 3rd, ${names(cross)} ${cross.length === 1 ? 'crosses' : 'cross'} ${n(A)} by square or opposition: love in words only.`, 'CA 459'),
        ...sour.map(([p, x, whose]) => t(true, 'agree.sour', -0.8, `${n(p)}, ${P[p].retrograde ? 'retrograde' : 'combust'}, is in the ${ord(x)} house: strife from ${whose} side.`, 'CA 310')),
        t(badMoon, 'agree.moonBad', -1, () => `The Moon is ${P.Moon.debility.includes('fall') ? 'in her fall' : `at a hard angle to ${badMoon}`}: quarrels.`, 'CA 310'),
        t(evilIn(h(4)), 'agree.fourth', -1.1, (m) => `${m} is in the ${ord(h(4))} house: a parting, or the wish for one.`, 'CA 310'),
        t(evilIn(h(10)), 'agree.tenth', -0.8, (m) => `${m} is in the ${ord(h(10))} house: constant quarrelling.`, 'CA 310'),
        t([8, 12].map(h).includes(houseOf('Moon')), 'agree.moonHouse', -0.7, `The Moon is in ${inHouse('Moon')}: troubles and grief for both.`, 'CA 310'),
        t(uses.ownLove && A !== B && houseOf(B) === Q, 'agree.ownFinding', -0.8, `${n(B)} is in the ${ord(Q)}: by the older rule the other person loves more, but Lilly found the reverse.`, 'CA 317'),
        t(uses.ownLove && A !== B && houseOf(A) === H, 'agree.ownFinding', 1.2, `${n(A)} is in the ${ord(H)}: by the older rule ${me} love more, but Lilly found that the other person does.`, 'CA 317'),
      ], 4);
      const worst = [['Sun', 'the man'], ['Venus', 'the woman'], ['Moon', 'both']].filter(([p]) => P[p].debility.length || burnt(P[p]) || hurtBy(p)); if (worst.length) remark('Who has the harder part', cap(`${worst.map(([p, who]) => `${the(p)} is afflicted, which falls on ${who}`).join('; ')}.`), ['CA 309']);
    },

    // Someone who left: will they come back? The 7th belongs to the one who went away (CA 318 to 319, 330)
    reunite() {
      const asc = C[Q], V = P.Venus, sees = casts(B, asc), rising = modeOf(chart.houses[Q].sign), mediator = CLASSICAL.find((p) => ![A, B, 'Moon'].includes(p) && blesses(p, asc, 3) && free(p));
      const three = A !== B && moonHelps ? [now(A, B), now('Moon', A), now('Moon', B)] : [], M = casts('Moon', asc), nearSun = P.Moon.sunDistance <= 17, looks = SOFT.includes(casts('Venus', asc));
      const lights = looks && above('Sun') ? 1.5 : looks && above('Venus') ? 1 : 0;
      theme('Return', [
        t(sees && !HARD.includes(sees), 'reunite.sees', 2.8, `${n(B)} beholds the rising degree by ${sees}: the one who left comes back.`, 'CA 318'),
        t(!sees && mediator, 'reunite.mediator', 1.5, (p) => `${n(p)} beholds the rising degree, where ${n(B)} does not: a go-between can reconcile them.`, 'CA 318 to 319'),
        t(lights, 'reunite.lights', lights, `The Sun is ${above('Sun') ? 'above' : 'under'} the earth and Venus looks kindly on the rising degree: back again, ${above('Sun') ? 'without much noise' : 'after pleading and delay'}.`, 'CA 319'),
        t(M && !nearSun && !chart.moon.waxing, 'reunite.moonWaning', 1.3, 'The Moon, past the full and clear of the Sun, beholds the rising degree: soon and easily.', 'CA 319'),
        t(M && !HARD.includes(M) && chart.moon.waxing && !nearSun, 'reunite.moonWaxing', 0.9, 'The Moon, increasing, looks kindly on the rising degree: back again, but only after much asking.', 'CA 319'),
        t(!V.oriental && V.retrograde && V.towardSun, 'reunite.venusReturns', 1.6, 'Venus follows the Sun, retrograde and closing on it: they come back of their own accord.', 'CA 319, 330'),
        t(!V.towardSun && V.sunDistance > 8.5 && V.sunDistance <= 20, 'reunite.venusFree', 0.7, 'Venus has just come out from under the Sun: the one who stayed is sorry too.', 'CA 319'),
        t(three.length && three.every((x) => x?.aspect === 'trine'), 'reunite.trines', 2.5, `${n(A)}, the Moon and ${n(B)} are all in trine: a return.`, 'CA 330'),
        t(crosses(A, B) && !received(A, B) && !received(B, A), 'reunite.never', -2.8, () => `${n(A)} and ${n(B)} face each other by ${now(A, B).aspect} without reception: never, says Lilly.`, 'CA 330'),
        t(ANGLES.includes(houseOf('Mars')) && received('Moon', 'Mars') && rising === 'movable', 'reunite.apart', -1.5, 'Mars, in an angle, holds the Moon, and a movable sign rises: they are content to stay apart.', 'CA 330'),
      ], 5);
    },

    // Is the person faithful? Lilly tells the astrologer to be sparing here, or silent (CA 312 to 316)
    faithful() {
      const S = [...new Set([B, 'Venus', 'Moon'])], fixed = S.every((p) => mode(p) === 'fixed'), lit = (set) => S.some((p) => set.some((q) => q !== p && now(q, p)));
      const guest = occupants(H).find((p) => p !== B && p !== A), M = P.Moon, alone = CLASSICAL.every((p) => p === B || p === A || now(p, B)?.aspect !== 'conjunction');
      const trust = P[B].own.includes('house') || P[B].own.includes('exaltation') ? `${n(B)} is ${worthWords(P[B])}` : ['Sun', 'Jupiter'].some((p) => p !== B && now(B, p)?.aspect === 'trine' && (chart.reception(B, p).by.length || chart.reception(p, B).by.length)) ? `${n(B)} is in trine to the Sun or Jupiter, with reception` : soft('Moon', B) && X.mutualReception(chart, 'Moon', B) ? `the Moon and ${n(B)} are in good aspect and receive each other` : P.Venus.sign === 4 && !hurtBy('Venus') ? 'Venus is in Leo, unafflicted' : M.sign === 10 && !strikes('Moon', 'Mars') ? 'the Moon is in Aquarius, free from Mars' : null;
      theme('Loyalty', [
        t(trust, 'faithful.tested', 2.5, (x) => `${cap(x)}. Lilly calls this a sign of honesty that he found ever true.`, 'CA 312'),
        t(fixed && !lit(MALEFIC), 'faithful.fixed', 1.3, `${names(S)} are in fixed signs, clear of Saturn and Mars.`, 'CA 312 to 313'),
        t(joins(A, B) && (A === 'Moon' || B === 'Moon' || joins('Moon', A)), 'faithful.toYou', 1.6, `${B === 'Moon' ? `${n(B)} is` : A === 'Moon' ? `${n(B)} is` : `${n(B)} and the Moon are both`} joined to ${n(A)}: not at fault.`, 'CA 314'),
        t(B !== 'Moon' && !goes(B), 'faithful.void', 1.4, `${n(B)} goes to no other planet: there is nobody else.`, 'CA 314, 316'),
        t(!guest, 'faithful.empty', 0.8, `No other planet is in the ${ord(H)} house: nobody else is shown.`, 'CA 316'),
        t(guest === 'Sun' || north(H), 'faithful.sun', 0.9, `${guest === 'Sun' ? 'The Sun' : 'The North Node'} is in the ${ord(H)} house: no secret friend.`, 'CA 316'),
        t(alone && B !== 'Sun' && B !== 'Moon' && chart.nodes.NorthNode.sign === P[B].sign && Math.abs(chart.nodes.NorthNode.lon - P[B].lon) <= 5, 'faithful.node', 0.9, `${n(B)} is with the North Node: blameless.`, 'CA 315'),
        t(guest && !['Sun', 'Venus', 'Mercury', 'Mars'].includes(guest) ? guest : null, 'faithful.guest', -0.9, (p) => `${n(p)} is in the ${ord(H)} house: someone else is on their mind.`, 'CA 316'),
        t(S.every((p) => mode(p) === 'movable') && lit(MALEFIC), 'faithful.tempted', -0.5, 'The signs are movable and the infortunes look on: tempted, but holding back.', 'CA 312'),
        t(fixed && lit(['Mars']) && !received(B, 'Mars'), 'faithful.mars', -1.4, 'Mars looks on the fixed signs of the person: the suspicion is not baseless.', 'CA 312 to 313'),
      ], 4);
      if (withTail('Moon')) remark('What others say', 'The Moon is with the South Node. Lilly reads it once as old guilt, and then in general as false reports and slander about the person. It settles nothing.', ['CA 313']);
      remark('Lilly\u2019s own advice here', 'He tells astrologers to be sparing with this judgement, or silent, because a mistaken answer does great harm. Treat it as something to talk about, never as proof.', ['CA 313 to 314']);
    },

    // ---------- things, animals and people gone ----------
    // Getting a lost thing back (CA 319 to 324, 355 to 359, 366, 393, 467 to 468)
    recovery() {
      const M = P.Moon, D = M.dignity.house, E = M.dignity.term, two = L(2), goods = h(2), mine = B === two && B !== A, pof = chart.lot('Fortune'), F = pof.dispositor, sm = now('Sun', 'Moon'), ill = [6, 8, 12].map(L);
      const freed = D === 'Moon' || D === A ? null : ill.find((x) => x !== D && x !== A && leaves(D, x)), hostHome = freed && (joins(D, A) || nears(D, C[goods])), helper = [E, D].find((p) => p && ![A, B, 'Moon'].includes(p) && !(hostHome && p === D) && joins(p, A));
      const sound = (p) => free(p) && !hurtBy(p), rise = EXALTATION[chart.houses[Q].sign], backward = CLASSICAL.filter((p) => P[p].retrograde && nearCusp(P[p].lon, goods, 5, 5)), eight = L(8), tenth = LIGHTS.filter((p) => houseOf(p) === h(10));
      theme('Recovery', [
        t(helper, 'found.host', 1.6, (p) => `${n(p)}, ${p === D ? 'the Moon\u2019s host' : 'ruler of the Moon\u2019s term'}, and ${n(A)} are coming together: ${me} get it back.`, 'CA 355 to 356'),
        t(hostHome, 'found.hostFreed', 1.8, () => `${n(D)}, the Moon\u2019s host, leaves ${n(freed)}, ruler of an unlucky house, and goes to ${joins(D, A) ? n(A) : `the ${ord(goods)} cusp`}.`, 'CA 320, 323'),
        t([A, ...(moonHelps ? ['Moon'] : [])].find((p) => nears(p, C[Q])), 'found.cusp', 1.2, (p) => `${n(p)} is closing on an aspect to the rising degree: found by asking and careful searching.`, 'CA 356'),
        t(moonHelps && E && ![A, B, D].includes(E) && joins('Moon', E), 'found.moonTerm', 0.9, `The Moon goes to ${n(E)}, ruler of her term.`, 'CA 356'),
        t(houseOf('Moon') === goods, 'found.moonSecond', () => (occupants(goods).some((p) => BENEFIC.includes(p)) || now('Moon', two)?.aspect === 'trine' ? 1.6 : 0.9), `The Moon is in the ${ord(goods)} house.`, 'CA 320, 355, 358, 468'),
        t(houseOf('Moon') === h(7) && now('Moon', A)?.aspect === 'trine', 'found.moonSeventh', 1.5, `The Moon is in the ${ord(h(7))} house in trine with ${n(A)}.`, 'CA 355'),
        t(houseOf('Moon') === h(10) && occupants(goods).some((p) => now('Moon', p)?.aspect === 'trine'), 'found.moonTenth', 1.5, `The Moon is in the ${ord(h(10))} house in trine with a planet in the ${ord(goods)}.`, 'CA 355'),
        t(houseOf('Venus') === Q && B !== 'Venus', 'found.venusFirst', 1.3, `Venus is in the ${ord(Q)} house.`, 'CA 355'),
        t(houseOf('Jupiter') === goods && !P.Jupiter.retrograde, 'found.jupiterSecond', 1.5, `Jupiter is in the ${ord(goods)} house, direct.`, 'CA 355'),
        t(sm?.aspect === 'trine' && !sm.applying, 'found.lightsTrine', 1.2, 'The Sun and Moon are in trine.', 'CA 355, 358'),
        t(LIGHTS.every((p) => casts(p, C[goods]) === 'trine'), 'found.lightsSecond', 1.5, `The Sun and Moon both throw a trine to the ${ord(goods)} cusp.`, 'CA 355'),
        t(LIGHTS.every((p) => beholds(p, Q)), 'found.lightsSee', 1.8, `The Sun and Moon both behold the ${ord(Q)} house: it cannot stay lost, says Lilly, but is soon discovered.`, 'CA 357'),
        t(sm && sm.aspect !== 'trine', 'found.lightsAngles', () => (LIGHTS.every((p) => P[p].angularity === 'angular') ? 1 : 0.4), () => `The Sun and Moon behold each other by ${sm.aspect}: found at length, with labour.`, 'CA 358, 366'),
        t(!chart.signAspect(P.Sun.sign, M.sign) && LIGHTS.every((p) => !casts(p, pof.lon)), 'found.lightsBlind', -0.7, 'The Sun and Moon behold neither each other nor the Part of Fortune.', 'CA 366'),
        t(houseOf('Sun') === Q && ![6, 10].includes(P.Sun.sign) && B !== 'Sun', 'found.sunFirst', 1.8, `The Sun is in the ${ord(Q)} house.`, 'CA 324, 358, 366'),
        t(tenth.length, 'found.lightTenth', () => (tenth.length === 2 ? 2 : 1), () => (tenth.length === 2 ? `The Sun and Moon are both in the ${ord(h(10))} house: a sudden recovery.` : `The ${tenth[0]} is in the ${ord(h(10))} house.`), 'CA 358, 366'),
        t(houseOf('Moon') === Q && BENEFIC.some((p) => houseOf(p) === Q), 'found.moonHelped', 0.8, `The Moon is in the ${ord(Q)} house together with a fortune.`, 'CA 358'),
        t(mine && houseOf(B) === h(4), 'found.fourth', 1.2, `${n(B)} is in the ${ord(h(4))} house.`, 'CA 355'),
        t([D, E].every((p) => p && quickens(p) && sound(p)), 'found.whole', 1.8, () => `${names([...new Set([D, E])])}, ${D === E ? 'host of the Moon and ruler of her term' : 'the Moon\u2019s host and the ruler of her term'}, ${D === E ? 'is' : 'are'} quickening and free of the infortunes: it comes back whole.`, 'CA 355 to 356'),
        t([D, E].every((p) => p && !quickens(p)), 'found.part', -1.2, () => `${names([...new Set([D, E])])}, ${D === E ? 'host of the Moon and ruler of her term' : 'the Moon\u2019s host and the ruler of her term'}, ${D === E ? 'is' : 'are'} slowing down: the greater part is lost.`, 'CA 356'),
        t(L(10) !== D && conjOrSoft(now(L(10), D)), 'found.tenHost', 0.6, `${n(L(10))}, ruler of the ${ord(h(10))}, agrees with ${D === 'Moon' ? 'the Moon, who is in her own sign' : `${n(D)}, the Moon\u2019s host`}.`, 'CA 357'),
        t(F !== A && F !== B && (joins(F, A) || nears(F, C[goods]) || nears(F, pof.lon) || (F !== 'Moon' && moonHelps && joins(F, 'Moon'))), 'found.fortuneRuler', 1.2, `${n(F)}, ruler of the Part of Fortune, goes to ${my} side of the chart.`, 'CA 357'),
        t(mine && P[B].own.includes('exaltation'), 'found.exalted', () => (joins('Moon', B) ? 1.5 : 1), `${n(B)} is exalted: great hope of recovery${B !== 'Moon' && joins('Moon', B) ? ', and soon, since the Moon goes to it' : ''}.`, 'CA 358 to 359'),
        t(mine && B !== 'Sun' && P[B].underBeams && !P[B].towardSun, 'found.leavesSun', 1.4, `${n(B)} is coming out from under the Sun.`, 'CA 366'),
        t(D !== 'Moon' && D !== A && (houseOf(D) === h(3) || beholds(D, Q) === 'sextile'), 'found.hostThird', 0.6, `${n(D)}, the Moon\u2019s host, is ${houseOf(D) === h(3) ? `in the ${ord(h(3))} house` : 'in sextile to the rising sign'}: some hope.`, 'CA 320'),
        t(D !== 'Moon' && next?.with !== D && now('Moon', D), 'found.hostSees', 0.6, `The Moon is in aspect with ${n(D)}, her host.`, 'CA 320, 323'),
        t(BENEFIC.find((p) => next?.with !== p && now('Moon', p)), 'found.honest', 0.7, (p) => `The Moon is in aspect with ${p}: if somebody has it, they mean to give it back.`, 'CA 320, 323'),
        t(A !== 'Sun' && B !== 'Sun' && SOFT.includes(joins('Sun', A)?.aspect), 'found.sunToYou', 1.2, () => `The Sun and ${n(A)} are coming to a ${joins('Sun', A).aspect}.`, 'CA 393'),
        t(moonHelps && rise && ![A, B, 'Moon', D].includes(rise) && conjOrSoft(joins('Moon', rise)), 'found.moonGuest', 1.2, `The Moon goes to ${n(rise)}, which is exalted in the rising sign.`, 'CA 393'),
        t(![A, B].includes(eight) && conjOrSoft(joins(eight, A)), 'found.eighth', 1.2, `${n(eight)}, ruler of the ${ord(h(8))}, comes to ${n(A)}.`, 'CA 356, 393'),
        t(north(Q), 'found.node', 0.8, `The North Node is in the ${ord(Q)} house.`, 'CA 468'),
        t(P[B].retrograde && B !== A, 'found.turnsBack', 0.9, `${n(B)} is retrograde: it turns up again by chance.`, 'CA 468'),
        t(backward.length, 'found.backward', () => 0.6 * Math.min(2, backward.length), () => `${list(backward)}, retrograde, ${backward.length > 1 ? 'are' : 'is'} on the ${ord(goods)} cusp: a quick and unexpected recovery.`, 'CA 468'),
        t(burnt(M) || M.underBeams, 'found.moonBurnt', () => (burnt(M) ? -1.8 : -1), `The Moon is ${burnt(M) ? 'combust' : 'under the Sun\u2019s beams'}: not recovered, or only with much pain and labour.`, 'CA 358'),
        t(mine && !beholds(B, Q) && !chart.signAspect(P[B].sign, P[A].sign), 'found.unseen', -1.3, `${n(B)} beholds neither the ${ord(Q)} house nor ${n(A)}.`, 'CA 366'),
        t(ill.find((x) => ![A, B, 'Moon'].includes(x) && next?.with !== x && strikes(x, 'Moon')), 'found.illHands', -1.1, (x) => `The Moon is afflicted by ${n(x)}, ruler of an unlucky house: whoever has it does not want to part with it.`, 'CA 323'),
      ], 4.5);
      const from = left(A)?.with ?? P[A].dignity.house;
      if (!topic.animal && from) remark('How it was lost', `${left(A) ? `${n(A)} last left ${the(from)}` : `${n(A)} is in a sign of ${the(from)}`}. Lilly reads that as ${LOST_BY[from]}.`, ['CA 321']);
      if (sick(two) || hurtBy(two) || evilIn(goods) || south(goods)) remark('All of it, or a part', `The ${ord(goods)} house or its ruler is hindered: Lilly would not expect all of it back.`, ['CA 357']);
      const meet = [B !== A && joins(A, B), moonHelps && joins('Moon', B)].find((d) => d && P[d.fast].retrograde); if (meet) remark('How soon', `${n(meet.fast)} makes the aspect by retrograde motion: suddenly, before you look for it.`, ['CA 357']);
    },

    // The one who took it (CA 356 to 359, 366)
    theft() {
      const S = L(7) === B ? null : L(7), eight = L(8), evil = S && MALEFIC.find((m) => m !== S && joins(S, m)), kind = S && BENEFIC.find((b) => b !== S && joins(S, b));
      if (!S) return;
      theme('The thief', [
        t(houseOf(S) === Q, 'thief.inFirst', 1.8, `${n(S)}, ruler of the ${ord(h(7))}, is in the ${ord(Q)} house: what was taken is given back.`, 'CA 357, 359'),
        t(conjOrSoft(now(S, A)), 'thief.toYou', 1.5, () => `${n(S)}, ruler of the ${ord(h(7))}, is in ${now(S, A).aspect} with ${n(A)}: ${me} get it back by searching.`, 'CA 357, 359'),
        t(houseOf(A) === h(7), 'thief.search', 0.9, `${n(A)} is in the ${ord(h(7))} house: found after much asking.`, 'CA 359'),
        t(S !== 'Sun' && burnt(P[S]), 'thief.burnt', 1, `${n(S)}, ruler of the ${ord(h(7))}, is combust.`, 'CA 357'),
        t(last?.with === A && next?.with === S, 'thief.moonCarries', 0.9, `The Moon leaves ${n(A)} and goes to ${n(S)}: the thief is found.`, 'CA 359'),
        t(evil && [S, evil].some((p) => P[p].angularity === 'angular'), 'thief.taken', 1.1, `${n(S)} is joined to ${evil} in an angle: the thief is caught.`, 'CA 359'),
        t(kind && free(kind) && !P[kind].underBeams, 'thief.escapes', -0.9, `${n(S)} is joined to ${kind}, a fortune in good condition: the thief is not caught.`, 'CA 359'),
        t(LIGHTS.every((p) => p === S || now(p, S)), 'thief.seen', 0.9, `The Sun and Moon both behold ${n(S)}: the thief cannot hide.`, 'CA 358'),
        t(next && MALEFIC.includes(next.with), 'thief.moonEvil', 0.7, () => `The Moon goes to ${next.with}: the thief is found, which Lilly says he often saw come true.`, 'CA 359'),
        t(next && P[next.with].retrograde, 'thief.moonRetro', 0.7, () => `The Moon goes to ${n(next.with)}, which is retrograde: a return.`, 'CA 359'),
        t(eight !== S && now(S, eight)?.aspect === 'conjunction', 'thief.withEighth', -1, `${n(S)} is with ${n(eight)}, ruler of the ${ord(h(8))}.`, 'CA 366'),
      ], 2.5);
      const shield = BENEFIC.find((b) => b !== S && now(S, b) && [3, 11].map(h).includes(houseOf(b))); if (shield) remark('Who would shelter them', `${n(S)} is in aspect with ${shield} in the ${ord(houseOf(shield))} house: ${houseOf(shield) === h(11) ? 'friends' : 'people who do not know them'}.`, ['CA 366']);
    },

    // Animals gone astray (CA 319 to 328, 392 to 394, 467 to 468)
    stray() {
      const M = P.Moon, D = M.dignity.house, E = M.dignity.term, death = chart.houses[turned(houseOf('Moon'), 8)].ruler, twelve = L(12), s = houseOf(B);
      const toDeath = ['Moon', ...(D === 'Moon' ? [] : [D])].find((p) => ![A, B].includes(death) && p !== death && joins(p, death)), kindDeath = toDeath && SOFT.includes(joins(toDeath, death).aspect), hurt = hurtBy(B);
      const sees = B === 'Moon' ? null : soft(B, 'Moon') ?? (D !== B && D !== 'Moon' ? soft(B, D) : null), stops = B === 'Moon' || sees ? null : crosses(B, 'Moon') ?? (D !== B && D !== 'Moon' ? crosses(B, D) : null);
      theme('The animal', [
        t(soft(B, A) && !joins(B, A), 'stray.sees', 1, `${n(B)} looks kindly on ${n(A)}: it is had again.`, 'CA 328'),
        t(sees, 'stray.moonSees', 1.2, `${n(B)} looks kindly on the Moon or her host: it is had again.`, 'CA 328'),
        t(stops, 'stray.held', -0.7, `${n(B)} is at a hard angle to the Moon or her host: it is being held somewhere.`, 'CA 328'),
        t([E, L(4)].find((p) => p && p !== A && now(p, A)?.aspect === 'conjunction'), 'stray.lords', 1.2, (p) => `${n(p)}, ${p === E ? 'ruler of the Moon\u2019s term' : `ruler of the ${ord(h(4))}`}, is with ${n(A)}.`, 'CA 325'),
        t(B !== 'Sun' && now(B, 'Sun')?.aspect === 'trine', 'stray.sun', 1.1, `${n(B)} is in trine with the Sun.`, 'CA 325'),
        t(moonHelps && ![A, D, B].includes(twelve) && next?.with === twelve, 'stray.moonTwelfth', 1.2, `The Moon goes to ${n(twelve)}, ruler of the ${ord(h(12))}.`, 'CA 319'),
        t(moonHelps && ![A, B, D, twelve].includes(next?.with) && ![Q, h(2)].includes(houseOf('Moon')), 'stray.moonNone', -1.5, `The Moon goes neither to ${n(A)} nor to her host, and is in neither the ${ord(Q)} nor the ${ord(h(2))} house.`, 'CA 320'),
        t(toDeath, 'stray.death', () => (kindDeath ? -0.8 : -2), (p) => `${n(p)} goes to ${n(death)}, ruler of the 8th house from the Moon.`, 'CA 322, 324 to 325'),
        t(s === h(8) && MALEFIC.some((m) => houseOf(m) === h(4) && now(m, B)?.aspect === 'square'), 'stray.eighth', -2, `${n(B)} is in the ${ord(h(8))} house, square to an infortune in the ${ord(h(4))}.`, 'CA 325'),
        t(hurt, 'stray.hurt', () => (P[B].angularity === 'cadent' ? -1.8 : -1.2), (m) => `${n(B)} is struck by ${m}${P[B].angularity === 'cadent' ? ' and cadent' : ''}: lost, driven off or stolen.`, 'CA 325'),
        t(P[B].retrograde && B !== L(2) && joins(B, L(2)), 'stray.turns', 1.4, `${n(B)}, retrograde, goes back to ${n(L(2))}, ruler of ${my} goods: quickly and unexpectedly.`, 'CA 467'),
        t(south(h(7)), 'stray.cannotKeep', 0.6, `The South Node is in the ${ord(h(7))} house: whoever took it cannot keep it.`, 'CA 467'),
      ], 4.5);
      const shut = houseOf('Moon') === h(12) || [6, 12].map(h).includes(s), officer = [9, 10].map(h).includes(s), slips = mode(A) === 'movable' && [3, 9, 10].map(h).includes(houseOf(A)), long = [1, 4, 8, 12].map(h).includes(houseOf('Saturn')), grim = houseOf('Moon') === h(12) && strikes('Mars', 'Moon');
      if (shut || officer) remark('Taken in somewhere', `${officer ? `${n(B)} is in the ${ord(s)} house: Lilly would look with an officer or whoever is in charge` : 'Lilly would expect it to be shut up in the pound'}. Today that means shelters, vets, the city and nearby yards.${long && !slips ? ' Saturn\u2019s place shows it may be kept there for long.' : ''}${slips ? ' It is likely to get out.' : ''}${grim ? ' Mars strikes the Moon there, so look soon.' : ''}`, ['CA 324 to 325, 327 to 328']);
      const parts = (p) => { const g = CLASSICAL.filter((c) => c !== p).map((c) => leaves(p, c)).filter(Boolean).sort((x, y) => y.days - x.days)[0]; return g ? (g.fast === p ? 'own' : 'taken') : null; }, how = parts(D) ?? parts(L(2));
      remark('Did it run or was it taken', { own: `${D === 'Moon' ? 'The Moon, who is in her own sign,' : `${n(D)}, the Moon\u2019s host,`} or the ruler of ${my} goods is leaving another planet: it went by itself.`, taken: `Another planet is leaving ${D === 'Moon' ? 'the Moon, who is in her own sign,' : `${n(D)}, the Moon\u2019s host,`} or the ruler of ${my} goods: somebody took it or drove it off.` }[how] ?? 'Neither the Moon\u2019s host nor the ruler of your goods has left any planet: it is still near where it was.', ['CA 321 to 323']);
      remark('The ground it is on', `${n(B)} is ${{ angular: 'in an angle: shut in, close by', succedent: 'in a succedent house: in a field or garden near at hand', cadent: 'in a cadent house: on open ground and still wandering' }[P[B].angularity]}. The ${mode(B)} sign adds ${{ movable: 'hills or high ground', fixed: 'level ground, near a new building or freshly turned earth', common: 'water, ditches or rushes' }[mode(B)]}.`, ['CA 326 to 327']);
    },

    // Someone who ran away (CA 328 to 330, 359, 390 to 394, 470)
    fugitive() {
      const S = B, M = P.Moon, both = moonHelps ? [S, 'Moon'] : [S], evil = MALEFIC.find((m) => m !== S && joins(S, m)), kind = BENEFIC.find((b) => b !== S && joins(S, b) && free(b) && !P[b].underBeams), still = CLASSICAL.find((p) => p !== S && P[p].stationary && now(p, S)?.aspect === 'conjunction' && P[S].angularity !== 'cadent');
      const worse = both.find((p) => { const a = left(p), b = goes(p); return a && b && BENEFIC.includes(a.with) && MALEFIC.includes(b.with); });
      const seized = both.map((p) => [p, CLASSICAL.find((x) => x !== p && x !== A && houseOf(x) === 7 && crosses(x, p) && (MALEFIC.includes(x) || x === 'Sun' || P[x].debility.length))]).find(([, x]) => x);
      theme('The runaway', [
        t(seized, 'run.never', 3, ([p, x]) => `${n(p)} is struck by ${the(x)} from the 7th house: taken again. Lilly says this never fails.`, 'CA 470'),
        t(moonHelps && (houseOf('Moon') === Q || conjOrSoft(joins('Moon', A))), 'run.moonToYou', 1.6, `The Moon ${houseOf('Moon') === Q ? `is in the ${ord(Q)} house` : `goes kindly to ${n(A)}`}: a return.`, 'CA 328'),
        t(worse, 'run.worse', 1.5, (p) => `${n(p)} leaves a fortune for an infortune: they come back, or are stopped so that they must.`, 'CA 328 to 329'),
        t(evil && [S, evil].some((p) => P[p].angularity === 'angular'), 'run.taken', 1.8, `${n(S)} is joined to ${evil} in an angle: found, upon a good search.`, 'CA 329'),
        t(evil && ![S, evil].some((p) => P[p].angularity === 'angular'), 'run.stopped', houseOf(evil ?? S) === 9 ? 1.4 : 0.9, `${n(S)} is joined to ${evil}, out of the angles: held up on the way.`, 'CA 329'),
        t(still, 'run.station', 1.2, (p) => `${n(S)} is with ${n(p)}, which stands still: they do not know which way to go.`, 'CA 329'),
        t(S !== 'Sun' && (burnt(P[S]) || (P[S].underBeams && P[S].towardSun)), 'run.burnt', 1.8, `${n(S)} is ${burnt(P[S]) ? 'combust' : 'entering combustion'}: found, whether they like it or not.`, 'CA 329'),
        t(moonHelps && ((next && (MALEFIC.includes(next.with) || P[next.with].retrograde)) || withTail('Moon')), 'run.moonEvil', 1.4, () => `The Moon ${withTail('Moon') ? 'is with the South Node' : `goes to ${n(next.with)}, ${MALEFIC.includes(next.with) ? 'an infortune' : 'which is retrograde'}`}: found or back again, after a hard time.`, 'CA 329'),
        t(last?.with === S && next?.with === A, 'run.repents', 1.8, `The Moon leaves ${n(S)} and goes to ${n(A)}: they are sorry and will send someone to speak for them.`, 'CA 329'),
        t(last?.with === A && next?.with === S, 'run.news', 0.6, `The Moon leaves ${n(A)} and goes to ${n(S)}: news of them soon.`, 'CA 329'),
        t(moonHelps && last && BENEFIC.includes(last.with), 'run.quick', 1.1, () => `The Moon has just left ${last.with}: back quickly.`, 'CA 330'),
        t(moonHelps && SOFT.includes(chart.signAspect(M.sign, 3)), 'run.threeDays', 1.2, 'The Moon looks kindly on her own sign: back, or heard of, within about 3 days if the distance allows.', 'CA 330'),
        t(houseOf(S) === 12, 'run.held', 0.9, `${n(S)} is in the 12th house: already held somewhere.`, 'CA 323'),
        t(kind && !evil ? kind : null, 'run.sheltered', -1.2, (b) => `${n(S)} is joined to ${b}, a fortune in good condition: they find shelter and are not caught.`, 'CA 359'),
      ], 5.5);
      const lead = worth(P[S]) > worth(M) ? S : 'Moon'; remark('Which way', `${lead === 'Moon' ? 'The Moon' : n(S)} is the stronger witness: ${WAY[P[lead].sign]} by its sign, ${HOUSE_BEARING[houseOf(lead)]} by its place in the chart.`, ['CA 329, 391, 394']);
      remark('How long to search', chart.moon.waxing ? 'The Moon is increasing: a long search.' : 'The Moon is decreasing: found soon and with less trouble.', ['CA 329']);
      if (evil && A !== evil && now(A, evil)) remark('At what price', `${n(A)} is in aspect with ${evil}, which holds them: someone may want money before they come back.`, ['CA 329 to 330']);
    },

    // ---------- conflict ----------
    // A lawsuit (CA 369, 372 to 376, 403)
    law() {
      const J = chart.houses[10].ruler, sides = A === B ? [] : [[A, 1, 'your side', Q, h(2)], [B, -1, 'the other side', H, h(8)]], evil = (p) => MALEFIC.find((m) => ![A, B].includes(m) && (joins(p, m) || now(p, m)?.aspect === 'conjunction'));
      const lit = (p) => LIGHTS.some((x) => x !== p && (x === 'Sun' ? P[p].cazimi || (now(x, p) && now(x, p).aspect !== 'conjunction') : now(x, p))) || (!LIGHTS.includes(p) && [3, 4].includes(P[p].sign)), friend = (p) => CLASSICAL.find((x) => ![A, B].includes(x) && received(p, x) && now(p, x));
      const count = (...set) => CLASSICAL.filter((p) => ![A, B].includes(p) && set.includes(houseOf(p))).length, crowd = sides.length ? count(Q, h(2)) - count(H, h(8)) : 0, stranger = occupants(10).find((p) => ![A, B, J].includes(p) && !P[p].own.length && !chart.reception(p, J).by.length && !chart.reception(J, p).by.length);
      theme('The case', [
        ...sides.flatMap(([p, s, who, house]) => [
          t(evil(p) && P[p].angularity === 'cadent', 'law.overcome', -2 * s, () => `${n(p)} is joined to ${evil(p)} from a cadent house: ${who} is overcome.`, 'CA 369'),
          t(friend(p), 'law.received', 0.9 * s, (x) => `${n(p)} is received by ${n(x)}: ${who} is able and has friends to help.`, 'CA 373'),
          t(lit(p), 'law.lights', 0.7 * s, `${n(p)} has the Sun or Moon behind it: ${who} has power.`, 'CA 374'),
          t(J !== A && J !== B && X.lighter(J, p) && joins(J, p), 'law.judgeHelps', 1.4 * s, `${n(J)} comes to ${n(p)} and helps ${who} without being asked.`, 'CA 374'),
          t(MALEFIC.find((m) => ![A, B].includes(m) && houseOf(m) === house && !nearCusp(P[m].lon, house, 3, 3)), 'law.harm', -1 * s, (m) => `${m} is in the ${ord(house)} house: the most trouble and loss falls on ${who}.`, 'CA 375'),
        ]),
        t(Math.abs(crowd) >= 2, 'law.friends', 0.9 * Math.sign(crowd), `More planets stand in the houses of ${crowd > 0 ? 'your' : 'the other'} side: ${crowd > 0 ? 'you have' : 'they have'} more friends.`, 'CA 375'),
      ], 4);
      if (sides.length && evil(A) && evil(B)) remark('What it costs both', 'Both rulers are joined to infortunes: both sides lose by this suit.', ['CA 369']); else if (sides.length && [A, B].every((p) => P[p].angularity === 'angular')) remark('Evenly matched', 'Both rulers are in angles: neither side overcomes the other easily.', ['CA 369']);
      const block = sides.length ? heading(A, B)?.blockers.find((x) => x.by === J) : null, words = [J === 'Saturn' ? 'Saturn rules the 10th: a judge who does not judge as they should' : houseOf(J) === 10 && P[J].own.includes('house') ? `${n(J)} is in the 10th in its own sign: a fair judgement` : null, sides.length && J !== A && J !== B && received(A, J) && received(B, J) ? `${n(J)} receives both sides: the judge brings them to terms before a full trial` : null, block ? `${n(J)} gets between the two rulers: the court itself keeps them from settling` : null, stranger ? `${n(stranger)} is in the 10th without dignity: neither side will be content with the ruling` : null].filter(Boolean);
      if (words.length) remark('The judge', `${words.join('. ')}.`, ['CA 373 to 375']);
      remark('How long', { fixed: 'Fixed signs hold the 1st and 7th: both are set on going through with it.', movable: 'Movable signs hold the 1st and 7th: neither has much stomach for it, and it ends soon.', common: 'Common signs hold the 1st and 7th: a long case, from one court to another.' }[modeOf(chart.houses[Q].sign)], ['CA 375']);
      if (sides.length && heading(A, B)) { const first = X.lighter(A, B) ? A : B; remark('Who offers peace first', `${n(first)} is the lighter planet: ${first === A ? 'your side' : 'the other side'}.`, ['CA 372 to 373']); }
    },

    // Two sides in a fight or a contest (CA 366 to 368)
    sides() {
      if (H !== turned(Q, 7) || A === B) return;
      const two = L(2), eight = L(8), near = (house) => [10, 11, 12, 1, 2, 3].map((x) => turned(Q, x)).includes(house), others = CLASSICAL.filter((p) => ![A, B, 'Moon'].includes(p)), gap = others.reduce((s, p) => s + (near(houseOf(p)) ? 1 : -1), 0), far = (p, house) => houseOf(p) === house && !nearCusp(P[p].lon, house, 3, 3);
      const mine = houseOf(A) === h(8) || (eight !== A && (now(A, eight)?.aspect === 'conjunction' || houseOf(eight) === Q)), theirs = houseOf(B) === h(2) || (two !== B && (now(B, two)?.aspect === 'conjunction' || houseOf(two) === H));
      theme('The two sides', [
        t(gap, 'side.halves', () => Math.max(-1, Math.min(1, gap * 0.25)), `Planets that belong to neither side: ${others.filter((p) => near(houseOf(p))).length || 'none'} in the half of the chart that favours your side, ${others.filter((p) => !near(houseOf(p))).length || 'none'} in the other half.`, 'CA 368'),
        t(BENEFIC.find((p) => others.includes(p) && free(p) && far(p, Q)), 'side.fortune', 1, (p) => `${p} is in the ${ord(Q)} house, on your side.`, 'CA 367 to 368'),
        t(BENEFIC.find((p) => others.includes(p) && free(p) && far(p, H)), 'side.fortune', -1, (p) => `${p} is in the ${ord(H)} house, on the other side.`, 'CA 367 to 368'),
        t(MALEFIC.find((p) => others.includes(p) && far(p, Q)), 'side.infortune', -1, (p) => `${p} is in the ${ord(Q)} house, against your side.`, 'CA 367 to 368'),
        t(MALEFIC.find((p) => others.includes(p) && far(p, H)), 'side.infortune', 1, (p) => `${p} is in the ${ord(H)} house, against the other side.`, 'CA 367 to 368'),
        t(mine, 'side.eighth', -1.2, `${n(A)} is tied to the ${ord(h(8))} house or its ruler: the greatest danger is on your side.`, 'CA 368'),
        t(theirs, 'side.second', 1.2, `${n(B)} is tied to the ${ord(h(2))} house or its ruler: the greatest danger is on the other side.`, 'CA 368'),
      ], 3);
    },

    // The houses of a war, read for the side that asks (CA 380 to 383)
    war() {
      const strongMars = houseOf('Mars') === h(5) && worth(P.Mars) >= 1.5, evilTen = [houseOf('Saturn') === h(10) && 'Saturn', south(h(10)) && 'The South Node', houseOf('Mars') === h(10) && (sick('Mars') || P.Mars.peregrine) && 'Mars'].find(Boolean), foreign = (house) => MALEFIC.find((m) => m !== L(house) && EXALTATION[chart.houses[h(house)].sign] !== m && (houseOf(m) === h(house) || HARD.includes(casts(m, C[h(house)])))), bad1 = hardTo(Q), good1 = kindTo(Q);
      theme('War houses', [
        t(good1 && !bad1, 'war.cause', 1, `${good1} favours the ${ord(Q)} house: a good cause and sound management.`, 'CA 380 to 381'),
        t(bad1 && !good1, 'war.illCause', -1.2, `${bad1} is in or strikes the ${ord(Q)} house: badly managed, or no just cause to begin with.`, 'CA 380 to 381'),
        t(foreign(2), 'war.supplies', -1.2, (m) => `${m} is in or strikes the ${ord(h(2))} house: if it comes to war, your side has the worst of it.`, 'CA 381'),
        t(!foreign(2) && kindTo(h(2)), 'war.supplies', 1.2, (p) => `${p} favours the ${ord(h(2))} house.`, 'CA 381'),
        t(strongMars || kindTo(h(5)), 'war.troops', 0.6, 'The 5th house is favoured: good soldiers, ready to obey.', 'CA 381'),
        t(!strongMars && evilIn(h(5)), 'war.badTroops', -0.6, (m) => `${m} is in the ${ord(h(5))} house: poor soldiers.`, 'CA 381'),
        t(goodIn(h(7)), 'war.ableFoe', -0.8, (p) => `${p} is in the ${ord(h(7))} house: the enemy is no fool.`, 'CA 382'),
        t(evilIn(h(7)), 'war.weakFoe', 0.8, (m) => `${m} is in the ${ord(h(7))} house: the enemy is weak and will use craft before force.`, 'CA 382'),
        t(evilTen, 'war.badCommand', -1.8, (m) => `${m} is in the ${ord(h(10))} house: the design is likely to be overthrown by those in command.`, 'CA 382'),
        t(!evilTen && kindTo(h(10)), 'war.command', 1.2, (p) => `${p} favours the ${ord(h(10))} house: an able commander.`, 'CA 382'),
        t(goodIn(h(11)), 'war.advisers', 0.5, (p) => `${p} is in the ${ord(h(11))} house: sound advisers.`, 'CA 382'),
        t(evilIn(h(11)), 'war.badAdvisers', -0.5, (m) => `${m} is in the ${ord(h(11))} house: loyal advisers who do not know their business.`, 'CA 382 to 383'),
        t(goodIn(h(12)), 'war.resolved', -0.8, (p) => `${p} is in the ${ord(h(12))} house: the other side is well provided and will stand to the last.`, 'CA 383'),
        t(evilIn(h(12)), 'war.divided', 0.8, (m) => `${m} is in the ${ord(h(12))} house: the other side doubts itself and is divided.`, 'CA 383'),
      ], 4.5);
      const link = A === B ? null : now(A, B), carry = A === B ? null : X.translations(chart, A, B).find((x) => HARD.includes(x.aspect) || HARD.includes(x.firstAspect)), heavy = X.lighter(A, B) ? B : A, calm = carry && received(carry.via, heavy);
      remark('Will there be a battle', link && (HARD.includes(link.aspect) || (link.aspect === 'conjunction' && P[A].angularity === 'angular')) ? `${n(A)} and ${n(B)} are in ${link.aspect}: yes.` : carry && !calm ? `${n(carry.via)} carries light between ${n(A)} and ${n(B)} by a hard aspect: yes.` : calm ? `${n(heavy)} receives ${n(carry.via)}, which goes between the two: it is settled without a fight.` : 'None of Lilly\u2019s signs of a battle is there.', ['CA 383']);
      if (houseOf('Mars') === h(12) || south(h(12))) remark('Treachery', `${houseOf('Mars') === h(12) ? 'Mars' : 'The South Node'} is in the ${ord(h(12))} house: your side has reason to fear it.`, ['CA 383']);
      if (houseOf('Saturn') === h(8) && P.Saturn.retrograde) remark('Losses', `Saturn is retrograde in the ${ord(h(8))} house: many prisoners and much ruin.`, ['CA 382']); else if (goodIn(h(8))) remark('Losses', `${goodIn(h(8))} is in the ${ord(h(8))} house: no great slaughter.`, ['CA 382']);
    },

    // Whether a besieged place is taken: the 1st attacks, the 4th is the place (CA 379 to 380, 401 to 403)
    siege() {
      const G = B, seven = L(7), inside = MALEFIC.find((m) => ![A, G].includes(m) && houseOf(m) === H), aid = [...BENEFIC.filter((p) => ![A, G].includes(p) && houseOf(p) === H && free(p)), ...(north(H) ? ['The North Node'] : [])][0], held = inside && BENEFIC.some((b) => conjOrSoft(now(b, inside))), bond = A !== G && (received(G, A) || received(A, G)), gapTo = (p) => Math.abs(((P[p].lon - C[H] + 540) % 360) - 180);
      const weak = !free(A) || hurtBy(A), sup = L(2), M = moonHelps ? joins('Moon', A) : null, wounded = hurtBy(G) || MALEFIC.find((m) => m !== G && now(m, G)?.aspect === 'conjunction');
      theme('The siege', [
        t(A !== G && ![12, 8, 6].map(h).includes(houseOf(A)) && (received(G, A) || (G !== 'Moon' && received(G, 'Moon'))), 'siege.yields', 2.5, `${received(G, A) ? n(A) : 'The Moon'} receives ${n(G)}, who commands the place: it is taken.`, 'CA 379'),
        t(M && chart.reception('Moon', A).by.length, 'siege.moon', 1.6, () => `The Moon goes to ${n(A)} by ${M.aspect}, with reception and nothing in between.`, 'CA 401 to 402'),
        t(houseOf(G) !== H && !beholds(G, H) && houseOf(seven) !== H, 'siege.unseen', 1.5, `${n(G)}, who commands the place, does not behold it.`, 'CA 379'),
        t(wounded && (sick(G) || withTail(G)), 'siege.commander', 2, () => `${n(G)}, who commands the place, is ${P[G].debility.length ? worthWords(P[G]) : 'in poor condition'} and struck by ${wounded}: probably taken.`, 'CA 379, 402'),
        t(inside && !held && !aid ? inside : null, 'siege.inside', nearCusp(P[inside ?? 'Mars'].lon, H, 3, 3) ? 0.5 : 2, (m) => `${m} is in the ${ord(H)} house without help from a fortune: it cannot hold out long.`, 'CA 379'),
        t(A !== G && !weak && BENEFIC.some((b) => b !== A && (houseOf(b) === Q || now(b, A)?.aspect === 'conjunction')) && [A, 'Moon'].some((p) => beholds(p, H)), 'siege.fortune', 1.5, `${n(A)} is in good condition with a fortune beside it, and the ${ord(H)} house is beheld: surrendered or taken.`, 'CA 380'),
        t(houseOf(G) === H && free(G) && !hurtBy(G), 'siege.holds', -1.6, `${n(G)} is in the ${ord(H)} house itself, strong and free: the place holds.`, 'CA 379'),
        t(seven !== G && houseOf(seven) === H && free(seven) && !hurtBy(seven), 'siege.relief', -2, `${n(seven)}, ruler of the ${ord(h(7))}, is in the ${ord(H)} house and free: the place is not taken.`, 'CA 379'),
        t(aid && A !== G && !bond && (!inside || !BENEFIC.includes(aid) || gapTo(aid) < gapTo(inside)) ? aid : null, 'siege.protected', -2, (p) => `${p} is in the ${ord(H)} house, and there is no reception between ${n(A)} and ${n(G)}: the place is not taken.`, 'CA 379 to 380'),
        t(weak && (evilIn(h(2)) || (sup !== A && (P[sup].retrograde || crosses(sup, A)))), 'siege.deserted', -1.8, `${n(A)} is afflicted and the ${ord(h(2))} house is too: the besiegers\u2019 own people leave them, for want of pay or supplies.`, 'CA 380'),
      ], 6);
      if (south(H) || inside) remark('From the inside', `${south(H) ? 'The South Node' : inside} is in the ${ord(H)} house: Lilly would suspect that someone within means to give it up.`, ['CA 379']);
      const five = turned(H, 2), store = BENEFIC.find((p) => houseOf(p) === five) ?? (worth(P[chart.houses[five].ruler]) >= 1.5 ? chart.houses[five].ruler : null); remark('What they have inside', store ? `${n(store)} is strong for the ${ord(five)} house: they do not lack supplies.` : MALEFIC.some((m) => houseOf(m) === five) ? `An infortune is in the ${ord(five)} house: supplies are short or badly kept.` : 'Nothing marks their supplies as either plentiful or short.', ['CA 379, 401 to 402']);
    },

    // A person named as an enemy (CA 383 to 385)
    foe() {
      const watched = moonHelps ? [A, 'Moon'] : [A], from = turned(houseOf('Moon'), 12), ally = A === B ? null : CLASSICAL.find((p) => ![A, B, 'Moon'].includes(p) && now(p, B) && watched.some((x) => crosses(p, x) && !received(p, x) && !received(x, p))), hit = A === B ? null : watched.map((x) => crosses(B, x)).find(Boolean);
      theme('A named person', [
        t(A !== B && (houseOf(B) === h(12) || (moonHelps && houseOf(B) === from)), 'foe.twelfth', 1.4, `${n(B)} is in the ${houseOf(B) === h(12) ? `${ord(h(12))} house` : '12th house from the Moon'}.`, 'CA 384'),
        t(ally, 'foe.ally', 1.1, (p) => `${n(B)} is in aspect with ${n(p)}, which strikes ${my} side without reception.`, 'CA 384'),
      ], 2.5);
      if (hit) remark('Past, or still to come', `${hit.applying ? 'The aspect is still closing: the quarrel is not over and will grow.' : 'The aspect is past: the dispute has been, and is fading.'} ${hit.aspect === 'square' ? 'A square can be mended, says Lilly.' : 'An opposition is not mended, says Lilly.'}`, ['CA 384 to 385']);
      const crowd = occupants(h(7)).filter((p) => p !== A); if (crowd.length >= 3) remark('Others with them', `${names(crowd)} are in the ${ord(h(7))} house: Lilly found that many planets there show many enemies.`, ['CA 384']);
    },

    // ---------- agreements ----------
    // Partnership (CA 369 to 370, 377 to 379)
    partners() {
      const good7 = goodIn(H) ?? (BENEFIC.includes(B) && houseOf(B) === H && free(B) ? B : null), good1 = goodIn(Q) ?? (BENEFIC.includes(A) && houseOf(A) === Q && free(A) ? A : null), heat = (p) => PLANET_NATURE[p], opposite = A !== B && heat(A).heat !== heat(B).heat && heat(A).moist !== heat(B).moist;
      const pair = moonHelps ? [A, 'Moon'] : [A], bond = X.mutualReception(chart, A, B) || pair.some((p) => p !== B && chart.reception(p, B).by.some((x) => x !== 'face')) || (A !== B && chart.reception(B, A).by.some((x) => x !== 'face')), modes = [...pair, B].map(mode), all = (m) => modes.every((x) => x === m), ends = last && next ? [last.with, next.with] : [], good = (p) => BENEFIC.includes(p), bad = (p) => MALEFIC.includes(p), pof = chart.lot('Fortune'), four = L(4), eleven = L(11);
      const both = MALEFIC.find((m) => ![A, B].includes(m) && crosses(m, A) && crosses(m, B)), robs = [B, L(8)].find((p) => p !== A && HARD.includes(casts(p, pof.lon)));
      const end = [four !== eleven && (soft(four, eleven) || X.mutualReception(chart, four, eleven)) && `${n(four)} and ${n(eleven)}, rulers of the ${ord(h(4))} and ${ord(h(11))}, agree`, goodIn(h(4)) && `${goodIn(h(4))} is in the ${ord(h(4))} house`, BENEFIC.find((p) => ![A, B].includes(p) && soft(p, A) && soft(p, B)) && 'a fortune looks kindly on both rulers'].find(Boolean);
      theme('Partnership', [
        t(good7 && good1, 'partner.both', 2, `${good1} and ${good7}, both fortunes, are in the ${ord(Q)} and ${ord(H)} houses: it shall be, and good comes of it.`, 'CA 369'),
        t(opposite, 'partner.unlike', -0.5, `${n(A)} and ${n(B)} are of opposite natures: often at odds.`, 'CA 369'),
        t(all('common'), 'partner.common', 1.4, 'The rulers are in common signs: gainful, and each keeps faith.', 'CA 378'),
        t(pair.every((p) => mode(p) === 'movable') && !bond, 'partner.movable', -1, `${names(pair)} ${pair.length > 1 ? 'are' : 'is'} in movable signs without reception: contention, made up again, and lasting mistrust.`, 'CA 377 to 378'),
        t(all('fixed') && !bond, 'partner.fixed', -0.4, 'The rulers are in fixed signs without reception: it lasts long and brings little.', 'CA 378'),
        t(both, 'partner.bothStruck', -1.8, (m) => `${m} strikes both rulers: ill for both, and neither deals fairly.`, 'CA 378'),
        t(ends.length && good(ends[0]) && good(ends[1]), 'partner.wellWell', 0.8, 'The Moon goes from one fortune to the other: it begins well and ends well.', 'CA 378'),
        t(ends.length && good(ends[0]) && bad(ends[1]), 'partner.wellIll', -0.8, 'The Moon leaves a fortune for an infortune: a good start, and strife at the end.', 'CA 378'),
        t(ends.length && bad(ends[0]) && bad(ends[1]), 'partner.illIll', -1.2, 'The Moon goes from one infortune to the other: grumbling at the start and lawsuits at the end.', 'CA 378'),
        t(goodIn(h(10)), 'partner.credit', 0.8, (p) => `${p} is in the ${ord(h(10))} house: good standing for both.`, 'CA 378'),
        t(goodIn(h(2)), 'partner.gain', 0.8, (p) => `${p} is in the ${ord(h(2))} house: best for ${me === 'you' ? 'you' : 'the one asked about'}.`, 'CA 378'),
        t(evilIn(h(2)) ?? (south(h(2)) ? 'The South Node' : null), 'partner.cheated', -1.3, (p) => `${p} is in the ${ord(h(2))} house: little gain, bad debts, or being cheated.`, 'CA 378'),
        t(evilIn(Q), 'partner.falseYou', -0.8, (m) => `${m} is in the ${ord(Q)} house: ${self ? 'your own side is not dealing straight' : 'the one asked about is not dealing straight'}.`, 'CA 378'),
        t(robs, 'partner.robs', -1.5, (p) => `${n(p)} strikes the Part of Fortune: expect no great good from this partner, who may dip into the common money.`, 'CA 379'),
        t(end, 'partner.end', 1.1, (x) => `${cap(x)}: a good end can be expected.`, 'CA 378'),
      ], 4.5);
      if (A !== B) { const gain = (p) => worth(P[p]) + (P[p].own.includes('exaltation') ? 1 : 0) - (P[p].angularity === 'cadent' ? 1.5 : 0), d = gain(A) - gain(B); remark('Who does better out of it', Math.abs(d) < 1 ? 'The two rulers are about equal.' : `${n(d > 0 ? A : B)} is the stronger: ${d > 0 ? (self ? 'you' : 'the one asked about') : 'the partner'}.`, ['CA 369 to 370']); }
      remark('How long it lasts', { fixed: 'The rulers are in fixed signs: a long partnership.', movable: 'The rulers are in movable signs: quarrels and reconciliations.', common: 'The rulers are in common signs: steady and profitable.' }[modes[0] === modes.at(-1) ? modes[0] : ''] ?? 'One ruler is steadier than the other: the trouble turns out less than it first looks.', ['CA 377 to 378']);
    },

    // Buying or selling goods (CA 376 to 377)
    trade() {
      const seven = L(7), light = LIGHTS.concat('Mercury').find((p) => ![A, seven].includes(p) && houseOf(p) === Q && (p === 'Sun' ? CLASSICAL.every((x) => x === 'Sun' || now('Sun', x)?.aspect !== 'conjunction') : !MALEFIC.some((m) => strikes(m, p)))), first = A === seven ? null : X.lighter(A, seven) ? A : seven, sold = last?.with;
      theme('The bargain', [
        t(goodIn(Q) ?? light, 'trade.easy', 1.4, (p) => `${cap(the(p))} is in the ${ord(Q)} house: done quickly and without much labour.`, 'CA 376'),
        t(evilIn(Q) ?? (south(Q) ? 'The South Node' : null), 'trade.labour', -1.4, (p) => `${p} is in the ${ord(Q)} house: labour and difficulty.`, 'CA 376'),
      ], 2);
      if (first) remark('Who brings it about', `${n(first)} is the lighter planet: ${first === A ? me : 'the other side'} will push the deal along.`, ['CA 376']);
      const shady = [evilIn(Q) || south(Q) ? (self ? 'your own side' : 'the one asked about') : null, evilIn(H) || south(H) ? 'the other side' : null].filter(Boolean); if (shady.length) remark('Whom to watch', `An infortune or the South Node stands with ${list(shady)}: someone looks for a trick there.`, ['CA 376 to 377']);
      if (sold && sold !== 'Sun' && (burnt(P[sold]) || (P[sold].underBeams && P[sold].towardSun))) remark('If you sell', `${n(sold)}, which the Moon last left, is going into the Sun: what is sold now is not got back.`, ['CA 377']); else if (sold && free(sold) && !hurtBy(sold)) remark('If you sell', `${n(sold)}, which the Moon last left, is free: it could be bought back in time, or something as good.`, ['CA 377']);
    },
  };
}
