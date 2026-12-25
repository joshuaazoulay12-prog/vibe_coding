// Lilly's rules for matters of the 8th to the 12th house: length of life, a partner's money, things feared, journeys, the
// return of someone away, letters, study, permits, dreams, posts and trades, friends and hopes, hidden enemies, ill
// wishes and prison. See lilly.js for how they are weighed.
import * as X from './paths.js';
import { CLASSICAL, EXALTATION, RULER, SIGNS, modeOf } from './tables.js';
import { ANGLES, BENEFIC, HARD, LIGHTS, MALEFIC, OF_HOUSE, SOFT, cap } from './lilly-terms.js';
import { HOUSE_BEARING } from './describe.js';

// Lilly's trades by sign (CA 450 to 451), put into today's words. His printed list leaves Cancer out.
const WORK = ['metal, engines and vehicles, building, livestock or butchery', 'farming, gardening, food, textiles or household goods', 'writing, office work, accounts, surveying, astronomy, astrology or painting', null, 'heat, metal, clocks or glass, horses, or service in a great house', 'secretarial work, teaching, accounts, printing, politics or astrology', 'poetry, speaking, music, fabrics or teaching', 'surgery, pharmacy or medicine, casting metal, brewing or wine, or work on the water', 'the livestock trade, chemistry, religion, cooking or baking', 'provisions, veterinary work, jewellery, farming, wool or metals', 'building, sailing or finishing ships, or trade', 'entertainment, singing, games, brewing or fish'];
// CA 428, by the planet the Moon goes to next
const SENT_BY = { Sun: 'someone in power', Saturn: 'older people', Jupiter: 'people of standing or of religion', Mars: 'soldiers, or people who live by force and speed', Venus: 'women, or a wish for pleasant things', Mercury: 'trade, study, or a wish to see the world' };

export function eighthToTwelfth(k, T) {
  const { chart, P, A, B, Q, H, h, remark, n, heading, worth, worthWords, burnt, nearCusp, occupants, nodeIn, inHouse, ord, span, list, moonHelps, path } = k;
  const { L, C, me, my, conjOrSoft, joins, now, soft, crosses, strikes, leaves, beholds, casts, received, sick, free, fortune, hurtBy, above, houseOf, mode, last, next, t, theme, sourceOf, several, names } = T;
  const evilIn = (house) => MALEFIC.find((m) => m !== A && m !== B && houseOf(m) === house) ?? null;
  const goodIn = (house) => BENEFIC.find((p) => p !== A && p !== B && houseOf(p) === house && free(p)) ?? null;
  const south = (house) => nodeIn(house).includes('SouthNode'), sound = (p) => free(p) && !hurtBy(p), the = (p) => (LIGHTS.includes(p) ? `the ${p}` : p);
  const goes = (p) => X.neighbours(chart, p).next, left = (p) => X.neighbours(chart, p).last, low = (p) => P[p].raw <= 6, radical = (x) => chart.houses[x].ruler;

  /** The rulers of the 11th, 7th and 3rd show good will or its absence (CA 459). */
  const goodWill = (weight) => {
    const lords = [...new Set([L(11), L(7), L(3)])].filter((p) => p !== A), kind = lords.filter((p) => soft(p, A)), cross = lords.filter((p) => crosses(p, A));
    return [
      t(kind.length, 'agree.lords', () => weight * kind.length, () => `Of the rulers of the 11th, 7th and 3rd, ${names(kind)} ${kind.length === 1 ? 'beholds' : 'behold'} ${n(A)} kindly: good will.`, 'CA 459'),
      t(cross.length, 'agree.lordsCross', () => -weight * cross.length - (cross.includes(L(12)) ? 0.5 : 0), () => `Of the rulers of the 11th, 7th and 3rd, ${names(cross)} ${cross.length === 1 ? 'crosses' : 'cross'} ${n(A)} by square or opposition: friendship in words only.`, 'CA 459'),
    ];
  };

  return {
    // ---------- 8th house ----------
    // Whether someone outlives a danger or a stated time (CA 408 to 411)
    lifespan() {
      const eight = L(8), hit = eight === A ? null : joins(A, eight), open = hit && !hit.blockers.some((x) => !x.ruled) ? hit : null, one = open && received(A, eight) && !chart.reception(eight, A).by.length;
      const kind = BENEFIC.find((p) => p !== A && p !== eight && joins(A, p) && worth(P[p]) >= 1.5 && sound(p)), moonBad = burnt(P.Moon) || P.Moon.debility.length > 0 || hurtBy('Moon'), evil = MALEFIC.find((m) => m !== A && m !== eight && joins(A, m) && !received(A, m));
      const rescue = open && !one ? CLASSICAL.find((p) => ![A, eight, 'Moon'].includes(p) && joins(A, p) && (received(A, p) || received('Moon', p))) : null;
      theme('Length of life', [
        t(kind, 'life.fortune', 1.5, (p) => `${n(A)} is joined to ${p}, a fortune in good strength that does not rule the 8th: ${me} outlive the time in question.`, 'CA 408'),
        t(one, 'life.received', 5.5, `${n(eight)} receives ${n(A)}, and not the other way round: then the contact does no harm.`, 'CA 408'),
        t(rescue, 'life.rescued', 3.5, (p) => `${n(p)} is joined to ${n(A)} and receives ${received(A, p) ? 'it' : 'the Moon'}: the danger passes in this time.`, 'CA 408'),
        t(eight !== A && leaves(A, eight), 'life.past', 1, `${n(A)} is moving away from ${n(eight)}: not likely for many years.`, 'CA 410'),
        t(evil && moonBad, 'life.evil', -2.5, () => `${n(A)} is joined to ${evil}, which does not receive it, and the Moon is afflicted too.`, 'CA 408'),
      ], 6);
      remark('Lilly\u2019s own caution here', 'He wants several strong signs together before anyone speaks of death, and he gives the ruler of the 1st far more weight than the Moon. No chart takes the place of a doctor.', ['CA 410 to 411']);
    },

    // A partner's money, a legacy (CA 412 to 413, 421)
    portion() {
      const pof = chart.lot('Fortune'), F = pof.dispositor, two = L(2), term = chart.termAt(C[H]), elder = [radical(4), radical(10)].find((p) => p !== B && conjOrSoft(now(p, B)));
      theme('The money', [
        t(BENEFIC.includes(term), 'portion.term', 0.8, `The ${ord(H)} cusp is in the term of ${term}: good hope of money there.`, 'CA 413'),
        t(houseOf(B) === H && sound(B), 'portion.ownHouse', elder ? 2.4 : 1.6, () => `${n(B)} is in the ${ord(H)} house, its own, and unhindered${elder ? `, in good aspect with ${n(elder)}` : ''}: an inheritance or a legacy.`, 'CA 413'),
        t(pof.house === H && [1, 4, 6, 8, 10, 11].includes(pof.sign) && BENEFIC.some((p) => SOFT.includes(casts(p, pof.lon))), 'portion.fortune', 1.3, `The Part of Fortune is in the ${ord(H)} house in ${SIGNS[pof.sign]}, with a good aspect of a fortune.`, 'CA 413'),
        t(SOFT.includes(casts(F, pof.lon)) || BENEFIC.some((p) => p !== F && soft(F, p)), 'portion.fortuneRuler', 0.8, `${n(F)}, ruler of the Part of Fortune, looks kindly on it or is in good aspect with a fortune.`, 'CA 413'),
        t(B !== two && houseOf(B) === h(2), 'portion.comes', 2, `${n(B)} is in the ${ord(h(2))} house: ${me} get what was promised.`, 'CA 413'),
        t(last?.with === B && next?.with === F && ![A, two].includes(F), 'portion.moonCarries', 1, `The Moon carries the light of ${n(B)} to ${n(F)}, ruler of the Part of Fortune.`, 'CA 421'),
      ], 4);
      const evil = MALEFIC.find((m) => m !== B && houseOf(m) === H && P[m].peregrine), rows = [evil && `${evil} is peregrine in the ${ord(H)} house: little of what is promised, or a bitter dispute over it`, B !== 'Sun' && burnt(P[B]) && `${n(B)} is combust: slow, and those who owe it can hardly pay`, south(H) && !goodIn(H) && `The South Node is in the ${ord(H)} house and no fortune is there: more is promised than will be given`, B !== two && now(B, two)?.aspect === 'opposition' && `${n(B)} and ${n(two)} are opposed: never without a great deal of wrangling`].filter(Boolean);
      if (rows.length) remark('What stands in the way', `${rows.join('. ')}.`, ['CA 413']);
    },

    // A thing feared: will harm come? Here plus means that it does (CA 148, 414)
    fear() {
      const fallen = [A, 'Moon'].find((p) => P[p].angularity === 'cadent' && (sick(p) || hurtBy(p))), both = A !== 'Moon' && houseOf(A) === h(12) && houseOf('Moon') === h(12), risen = [10, 11].map(h).includes(houseOf(A)), kind = BENEFIC.find((b) => b !== A && joins(A, b));
      const chiefs = [...new Set([A, P.Sun.dignity.house, P.Moon.dignity.house])], rank = (p) => worth(P[p]) + (P[p].angularity === 'angular' ? 1 : P[p].angularity === 'cadent' ? -1 : 0), chief = chiefs.reduce((a, b) => (rank(b) > rank(a) ? b : a));
      const guard = ['Sun', ...BENEFIC].find((p) => p !== chief && soft(chief, p)), foe = [...MALEFIC, 'Mercury'].find((p) => p !== chief && strikes(chief, p)), weak = (chief !== 'Sun' && burnt(P[chief])) || worth(P[chief]) <= -1.5, goal = next && next.with !== A ? next.with : null;
      theme('The fear', [
        t(both, 'fear.bothTwelfth', 2, `${n(A)} and the Moon are both in the ${ord(h(12))} house: the fear is well founded.`, 'CA 414'),
        t(!both && fallen, 'fear.fallen', 1.3, (p) => `${n(p)} is afflicted and cadent: there is some cause for the fear.`, 'CA 414'),
        t(kind, 'fear.fortune', () => -1.6 - (joins(A, kind).orb <= 1 ? 0.4 : 0) - (houseOf(kind) === h(10) && joins('Moon', kind) ? 0.6 : 0), (b) => `${n(A)} is joined to ${b}: it does ${me === 'you' ? 'you' : 'them'} no harm.`, 'CA 414'),
        t(!kind && risen, 'fear.risen', -1.3, `${n(A)} has risen out of the ${ord(h(12))} into ${inHouse(A)}: it does not touch ${me === 'you' ? 'you' : 'them'}.`, 'CA 414'),
        t(goal && MALEFIC.includes(goal), 'fear.moonEvil', 0.9, `The Moon applies to ${goal}, an infortune: the fear is true.`, 'CA 414'),
        t(goal && BENEFIC.includes(goal) && !MALEFIC.some((m) => received('Moon', m)), 'fear.moonFortune', -0.9, `The Moon applies to ${goal}, a fortune: the fear is false.`, 'CA 414'),
        t(goal && [6, 8, 12].map(h).includes(houseOf('Moon')) && P[goal ?? 'Moon'].angularity === 'cadent', 'fear.vanishes', -1, `The Moon, in ${inHouse('Moon')}, applies to a planet in a cadent house: it comes to nothing.`, 'CA 414'),
        t(guard && !weak && !foe ? guard : null, 'fear.guarded', -1.4, (p) => `${n(chief)}, the strongest of the rulers of the rising sign, the Sun\u2019s sign and the Moon\u2019s sign, is in ${now(chief, p).aspect} with ${the(p)}: no harm follows.`, 'CA 148'),
        t(!guard && (weak || foe), 'fear.exposed', 1.2, () => `${n(chief)}, the strongest of the rulers of the rising sign, the Sun\u2019s sign and the Moon\u2019s sign, is ${foe ? `struck by ${foe}` : burnt(P[chief]) ? 'combust' : worthWords(P[chief])}: some misfortune follows.`, 'CA 148'),
      ], 4);
      if (foe) remark('Where trouble would come from', `${foe} strikes ${n(chief)}. In this chart it rules ${sourceOf(foe)}.`, ['CA 148']);
      if (now('Moon', 'Sun')?.aspect === 'trine') remark('Will it come out', 'The Moon is in trine with the Sun: everything comes to light quickly.', ['CA 414']);
    },

    // ---------- 9th house ----------
    // A long journey (CA 422 to 425, 428 to 432)
    voyage() {
      const ten = L(10), clear = !MALEFIC.some((m) => m !== B && (houseOf(m) === H || HARD.includes(casts(m, C[H])))), kind = BENEFIC.find((b) => b !== B && SOFT.includes(casts(b, C[H]))), company = MALEFIC.find((m) => m !== B && now(m, B)?.aspect === 'conjunction'), six = L(6);
      const moonLow = houseOf('Moon') === h(6) || (six !== 'Moon' && now('Moon', six)?.aspect === 'opposition'), helped = moonLow && ((free(A) && worth(P[A]) >= 1.5) || houseOf(A) === h(11));
      theme('The journey', [
        t(BENEFIC.includes(B) && free(B) && clear, 'voyage.kindRuler', 0.9, `${n(B)} is a fortune in good condition, and no infortune touches the ${ord(H)} house.`, 'CA 422'),
        t(kind && clear ? kind : null, 'voyage.kindAspect', 0.9, (b) => `${b} throws a good aspect to the ${ord(H)} cusp, and no infortune does.`, 'CA 422'),
        t(A !== ten && sound(A) && sound(ten), 'voyage.firstTenth', 1.2, `${n(A)} and ${n(ten)}, ruler of the ${ord(h(10))}, are both in good condition.`, 'CA 422'),
        t([A, B, 'Moon'].every(sound) && clear, 'voyage.allWell', 1.2, `${list([...[...new Set([A, B, 'Moon'])].map(n), `the ${ord(H)} house`])} are all in good condition: a fortunate journey.`, 'CA 429'),
        t(A !== B && houseOf(B) === Q && sound(B), 'voyage.quick', 0.8, `${n(B)} is in the ${ord(Q)} house and in good condition: it goes quickly and well.`, 'CA 429'),
        t(company, 'voyage.evilCompany', -1.6, (m) => `${n(B)} is with ${m}: trouble on the way, and little gained.`, 'CA 422'),
        t(moonLow, 'voyage.moonSixth', helped ? -0.6 : -1.5, `The Moon is ${houseOf('Moon') === h(6) ? `in the ${ord(h(6))} house` : `opposite ${n(six)}, ruler of the ${ord(h(6))}`}: illness or hindrance on the way${helped ? `, but ${n(A)} is well placed, so it is done in the end` : ''}.`, 'CA 425'),
      ], 4);
      const watch = [...MALEFIC.filter((m) => m !== B && (houseOf(m) === H || m === company)), ...(south(H) ? ['The South Node'] : [])];
      if (watch.length) remark('What to look out for', `${watch.map((x) => `${x}: ${{ Mars: 'theft, or a feverish illness', Saturn: 'loss of belongings, or illness', 'The South Node': 'being deceived' }[x]}`).join('. ')}.`, ['CA 422 to 424']);
      const at = (x) => (evilIn(x) || south(x) ? 'ill' : goodIn(x) ? 'well' : null), gains = [at(h(10)), at(h(8))], after = at(h(2));
      if (gains.some(Boolean) || after) remark('What it brings', `${gains.includes('ill') ? `An infortune or the South Node is in the ${ord(at(h(8)) === 'ill' ? h(8) : h(10))} house: little to be gained there` : gains.includes('well') ? `A fortune is in the ${ord(at(h(8)) === 'well' ? h(8) : h(10))} house: something is to be gained there` : 'Nothing marks gain or loss while away'}.${after ? ` The ${ord(h(2))} house is ${after === 'well' ? 'helped: things go well after the return' : 'hindered: less success after the return'}.` : ''}`, ['CA 422 to 423, 431 to 432']);
      const short = [P[B].swift && mode(B) === 'movable' && mode('Moon') === 'movable', A !== B && !!path, A !== B && houseOf(B) === Q, houseOf(A) === h(7), houseOf(L(7)) === Q].filter(Boolean).length, long = [A, B].every((p) => P[p].angularity === 'angular') && modeOf(chart.houses[Q].sign) === 'fixed';
      remark('How long', long ? 'The rulers are in angles and the angles are fixed: a long stay, or slow going.' : `${short >= 2 ? 'Several of Lilly\u2019s signs of a short journey are there.' : short ? 'One of Lilly\u2019s signs of a short journey is there.' : 'None of Lilly\u2019s signs of a short journey is there.'}${mode(B) === 'common' ? ` ${n(B)} is in a common sign: the plan changes on the way.` : mode(B) === 'fixed' ? ` ${n(B)} is in a fixed sign: longer than planned.` : ''}`, ['CA 424 to 425, 429']);
      const best = BENEFIC.filter(free).sort((a, b) => worth(P[b]) - worth(P[a]))[0], worst = MALEFIC.filter((m) => m !== A).map((m) => HOUSE_BEARING[houseOf(m)]); if (best) remark('Which direction is best', `${HOUSE_BEARING[houseOf(best)]}, where ${best} stands. Less favoured: ${list([...new Set([...worst, HOUSE_BEARING[chart.nodes.SouthNode.house]])])}, the places of Saturn, Mars and the South Node.`.replace(/^./, (c) => c.toUpperCase()), ['CA 431']);
      remark('What is behind it', `${n(B)} is in the ${ord(houseOf(B))} house, which has to do with ${OF_HOUSE[((houseOf(B) - Q + 12) % 12) + 1]}.${next ? ` The Moon goes to ${n(next.with)}: ${SENT_BY[next.with]}.` : ''}`, ['CA 428']);
    },

    // Someone away: will they come home, and when? The places are the houses of the chart as cast (CA 406 to 407, 425 to 428)
    homecoming() {
      const S = B, p = P[S], s = p.house, ten = radical(10), to = CLASSICAL.filter((x) => x !== S && x !== A && joins(S, x)), toIn = (...set) => to.find((x) => set.includes(houseOf(x))), meetsIn = (x) => CLASSICAL.find((q) => q !== S && houseOf(q) === x && now(q, S));
      const seen = !!beholds(S, 1) || (H !== 1 && !!beholds(S, H)), anchored = to.some((x) => ANGLES.includes(houseOf(x))) || (A !== S && joins(S, A) && ANGLES.includes(houseOf(A))), hurt = sick(S) || hurtBy(S), adrift = p.angularity === 'cadent' && !seen && !anchored;
      const holder = [[4, 'held back, and not free to come'], [6, 'unwell'], [8, 'afraid of the road'], [12, 'as good as shut up']].map(([x, what]) => [L(x), what, x]).find(([x]) => x !== S && x !== A && strikes(x, S) && (MALEFIC.includes(x) || crosses(x, S)));
      const back = (p.retrograde && beholds(S, 1)) || to.some((x) => P[x].retrograde && beholds(S, 1)) || (moonHelps && next && P[next.with].retrograde && beholds('Moon', 1)), farAway = [4, 7, 9, 3].map(radical), moonHome = !last || !next || last.with === S || next.with === S ? 0 : farAway.includes(last.with) && (next.with === A || above(next.with)) ? 1.3 : low(last.with) && (next.with === A || above(next.with)) ? 0.7 : 0;
      theme('Homecoming', [
        t(adrift, 'home.adrift', hurt ? -3.2 : -2, `${n(S)} is cadent, sees neither the rising sign nor its own house, and goes to nothing in an angle: they are not thinking of coming back${hurt ? '. It is afflicted besides, so Lilly gives no hope of a return' : ''}.`, 'CA 406, 426'),
        t([3, 9].includes(s) && meetsIn(1), 'home.onTheWay', 2.2, (x) => `${n(S)} is in ${inHouse(S)} and in aspect with ${n(x)} in the 1st: getting ready, or already on the way.`, 'CA 406, 426'),
        t((s === 2 && meetsIn(9)) || ([2, 8].includes(s) && toIn(10)), 'home.gathering', 1.6, `${n(S)} is in ${inHouse(S)} and tied to a planet in the ${s === 2 && meetsIn(9) ? '9th' : '10th'}: gathering the means to come home.`, 'CA 406, 426'),
        t(s === 10 || toIn(1, 10), 'home.thinking', 1.6, `${n(S)} is ${s === 10 ? 'in the 10th house' : 'joined to a planet in the 1st or 10th'}: thinking of coming back, and coming.`, 'CA 425'),
        t(!adrift && ([3, 5, 9, 12].includes(s) || toIn(3, 5, 9, 12)), 'home.returns', 0.9, `${n(S)} is ${[3, 5, 9, 12].includes(s) ? `in ${inHouse(S)}` : 'joined to a planet in the 3rd, 5th, 9th or 12th'}: they come through this absence and return.`, 'CA 406'),
        t([4, 7].includes(s), 'home.later', 0.4, `${n(S)} is in ${inHouse(S)}: back in the end, but in no hurry${s === 4 ? ', and later still for being in the 4th' : ''}.`, 'CA 406, 425'),
        t(back, 'home.sudden', 1.8, `${p.retrograde ? `${n(S)} is retrograde` : 'A retrograde planet is being joined'} and the rising sign is beheld: a sudden return, when not expected.`, 'CA 406, 426'),
        t(ten !== S && (joins(S, ten) || houseOf(ten) === 1 || received(S, ten) || (moonHelps && received('Moon', ten))), 'home.speedy', 1.5, `${n(ten)}, ruler of the 10th, ${houseOf(ten) === 1 ? 'is in the 1st' : joins(S, ten) ? `is joined by ${n(S)}` : `receives ${received(S, ten) ? n(S) : 'the Moon'}`}: coming, and quickly.`, 'CA 427'),
        t(s === 2, 'home.rising', 1.2, `${n(S)} is in the 2nd, rising toward the Ascendant.`, 'CA 427'),
        t(moonHelps && moonHome, 'home.moonCarries', moonHome, () => `The Moon leaves ${n(last.with)}${farAway.includes(last.with) ? ', ruler of a far place,' : ', under the earth,'} and goes to ${n(next.with)}${next.with === A ? '' : ', above the earth'}: they return.`, 'CA 407, 426'),
        t(moonHelps && [3, 7, 9].includes(houseOf('Moon')) && joins('Moon', S), 'home.moonFar', 0.6, `The Moon, in ${inHouse('Moon')}, goes to ${n(S)}: coming.`, 'CA 426'),
        t(s === 8, 'home.eighth', hurt ? -3 : 0.3, `${n(S)} is in the 8th house${hurt ? ' and afflicted there: Lilly fears they do not return' : ', without other harm: delayed, but back in the end'}.`, 'CA 407'),
        t(S !== 'Sun' && burnt(p) && (nearCusp(p.lon, 8) || nearCusp(p.lon, h(8)) || [radical(8), L(8)].includes('Sun')), 'home.burnt', -1.2, `${n(S)} is combust, with the Sun tied to the 8th house: a grave hindrance.`, 'CA 427'),
        t(holder, 'home.held', -1.3, ([x, what, house]) => `${n(x)}, ruler of their ${ord(house)}, strikes ${n(S)}: ${what}.`, 'CA 406'),
        t(P.Moon.dignity.house !== S && P.Moon.dignity.house !== 'Moon' && sick(P.Moon.dignity.house), 'home.moonHost', -0.7, `${n(P.Moon.dignity.house)}, the Moon\u2019s host, is afflicted: delay.`, 'CA 426'),
      ], 5);
      const d = A === S ? null : heading(A, S), step = p.retrograde ? null : (p.sign + 1) % 12, own = step !== null && RULER[step] === S ? 30 - p.degree : null;
      const lines = [d && !d.turns && SOFT.includes(d.aspect) && `${n(A)} and ${n(S)} come to a ${d.aspect} in ${span(d.days)}: news of them about then`, d && !d.turns && d.aspect === 'conjunction' && `${n(A)} and ${n(S)} meet in ${span(d.days)}: home about then`, own && `${n(S)} has ${own.toFixed(1)}\u00B0 to go before its own sign, ${SIGNS[step]}. Lilly counts those degrees: ${{ movable: 'a movable sign makes the stay short', common: 'a common sign makes it longer', fixed: 'a fixed sign makes it long' }[mode(S)]}`].filter(Boolean);
      if (lines.length) remark('When', `${lines.join('. ')}.`, ['CA 407']);
      if (['Mercury', 'Moon'].some((x) => x !== S && [1, 10].includes(houseOf(x)))) remark('Word from them', 'Mercury or the Moon is in the 1st or 10th house: a letter or news very shortly.', ['CA 427']);
      const was = left(S), will = goes(S); if (was || will) remark('Behind and ahead of them', `${was ? `${n(S)} last left ${n(was.with)}, which rules ${sourceOf(was.with)}` : `${n(S)} has left no planet in this sign`}. ${will ? `It goes next to ${n(will.with)}, which rules ${sourceOf(will.with)}` : 'It goes to no planet in this sign'}.`, ['CA 427']);
      if (p.degree < 1.5 || p.degree > 28.5) remark('On the move', `${n(S)} is ${(p.degree > 28.5) !== p.retrograde ? 'about to change' : 'only just into'} its sign: they are leaving one place for another.`, ['CA 427']);
    },

    // Letters and messages (CA 236 to 238, 427 to 428)
    letters() {
      const soon = ['Moon', 'Mercury'].filter((p) => p !== B && [Q, h(10)].includes(houseOf(p))), post = L(5), near = post === A ? null : heading(post, A), from = ['Mercury', 'Moon'].map((p) => left(p)?.with).filter(Boolean), good = from.some((p) => BENEFIC.includes(p)), bad = from.some((p) => MALEFIC.includes(p));
      theme('News', [
        t(soon.length, 'letters.soon', 1.3 + 0.5 * (soon.length - 1), () => `${cap(list(soon.map(the)))} ${soon.length > 1 ? 'are' : 'is'} in the ${ord(Q)} or ${ord(h(10))} house: a letter or news very shortly.`, 'CA 427'),
        t(moonHelps && ![A, B].includes(post) && last?.with === post && next?.with === A, 'letters.moonBrings', 1.2, `The Moon leaves ${n(post)}, ruler of the messenger, and comes to ${n(A)}: news arrives.`, 'CA 237 to 238'),
      ], 2.5);
      if (good || bad) remark('Good news or bad', good && bad ? 'Mercury and the Moon last left one fortune and one infortune: some of each.' : good ? 'Mercury or the Moon last left a fortune: good news.' : 'Mercury or the Moon last left an infortune: not good news.', ['CA 428']);
      if (near && SOFT.includes(near.aspect) && !near.turns) remark('A likely day', `${n(post)}, ruler of the messenger, comes to a ${near.aspect} of ${n(A)} in ${span(near.days)}. Lilly usually heard something on or near that day.`, ['CA 237']);
    },

    // Knowledge, study and what comes of it (CA 429 to 430)
    study() {
      const N = L(9), nine = h(9), link = N === A ? null : now(N, A), hit = MALEFIC.map((m) => [m, [N, A].find((p) => p !== m && strikes(m, p) && !received(p, m))]).find(([m, p]) => p && m !== N && m !== A), foe = MALEFIC.find((m) => m !== N && m !== A && houseOf(m) === nine && worth(P[m]) < 1.5), ends = N === 'Moon' ? [] : [goes('Moon')?.with, goes(N)?.with];
      theme('Knowledge', [
        t(link && SOFT.includes(link.aspect) && free(N), 'study.sees', () => (received(A, N) || received(N, A) ? 2.4 : 1.8), () => `${n(N)}, ruler of the ${ord(nine)}, is in good condition and in ${link.aspect} with ${n(A)}${received(A, N) || received(N, A) ? ', with reception' : ''}: the knowledge is real, and good comes of it.`, 'CA 429'),
        t(link && HARD.includes(link.aspect), 'study.noGain', -0.6, () => `${n(N)}, ruler of the ${ord(nine)}, is in ${link.aspect} with ${n(A)}: ${me} know a good deal, but little comes of it.`, 'CA 429'),
        t(hit, 'study.wearied', -1.3, ([m, p]) => `${m} strikes ${n(p)} without reception: much effort, and no mastery.`, 'CA 429'),
        t(goodIn(nine), 'study.fortuneNinth', 1.3, (p) => `${p} is in the ${ord(nine)} house, the house of learning.`, 'CA 430'),
        t(foe, 'study.evilNinth', -1.3, (m) => `${m} is in the ${ord(nine)} house, the house of learning, without dignity there.`, 'CA 430'),
        t(N !== A && sick(N) && !link, 'study.unseen', -1.3, `${n(N)}, ruler of the ${ord(nine)}, is afflicted and does not behold ${n(A)}: little knowledge, or none that serves.`, 'CA 430'),
        t(ends.length && ends.every((p) => BENEFIC.includes(p)), 'study.bothKind', 1.3, `The Moon and ${n(N)} both go to a fortune: the knowledge is there.`, 'CA 430'),
        t(ends.length && ends.every((p) => MALEFIC.includes(p)), 'study.bothEvil', -1.3, `The Moon and ${n(N)} both go to an infortune: the knowledge is not there.`, 'CA 430'),
      ], 4);
    },

    // Visa, permit, admission: Lilly's preferment of the 9th house (CA 432 to 434)
    grant() {
      const four = L(4), watched = moonHelps ? [A, 'Moon'] : [A], giver = ['Sun', 'Jupiter'].find((p) => p !== A && houseOf(p) === Q && soft(A, p));
      const spoiled = watched.find((p) => houseOf(p) === H && (P[p].retrograde || burnt(P[p]) || MALEFIC.some((m) => m !== p && crosses(p, m) && !received(p, m)))), clash = MALEFIC.find((m) => m !== B && m !== A && joins(A, m)?.aspect === 'conjunction' && !received(A, m) && !received(m, A));
      theme('Helpers', [
        t(path && beholds(B, H), 'grant.beholds', 0.8, `${n(B)} beholds the ${ord(H)} house: granted, with effort.`, 'CA 432'),
        t(giver, 'grant.giver', 1.8, (p) => `${n(A)} has a good aspect of ${the(p)} in the ${ord(Q)}: the approval is obtained.`, 'CA 432'),
        t(four !== B && conjOrSoft(joins(B, four)), 'grant.end', 1.2, `${n(B)} is joined to ${n(four)}, ruler of the end: done without much labour.`, 'CA 434'),
        t(spoiled, 'grant.spoiled', -2.2, (p) => `${n(p)} is in the ${ord(H)} house but afflicted there: it fails after it seemed nearly done.`, 'CA 432'),
        t(clash, 'grant.clash', -1.8, (m) => `${n(A)} meets ${m} without reception: nothing is performed.`, 'CA 433'),
        t(P[B].angularity === 'cadent' && houseOf(B) !== H, 'grant.cadent', -0.7, `${n(B)} is cadent: it fails, or comes late and against all hope.`, 'CA 433'),
        t(moonHelps && worth(P.Moon) >= 1.5, 'grant.friends', 0.6, 'The Moon is well dignified: many people help.', 'CA 434'),
      ], 4);
    },

    // Dreams: does harm follow? Plus means that none does. None of the other attached books treats this (CA 434 to 437)
    dream() {
      const inside = occupants(H).filter((p) => p !== A), makers = [...new Set([B, ...inside])].filter((p) => p !== A), harm = makers.find((p) => crosses(p, A)), hits = A === B ? [] : [2, 3, 4, 5, 6, 7, 8, 10, 11, 12].filter((x) => ![A, B].includes(L(x)) && crosses(B, L(x)));
      const show = [9, 10, 1, 7, 4, 3].map(h).find((x) => occupants(x).length), teller = show ? occupants(show).reduce((a, b) => (Math.abs(((P[b].lon - C[show] + 540) % 360) - 180) < Math.abs(((P[a].lon - C[show] + 540) % 360) - 180) ? b : a)) : null, first = goodIn(Q), kind = ['Sun', ...BENEFIC].find((p) => p !== A && now(A, p)?.aspect === 'trine'), foe = evilIn(Q) ?? evilIn(H);
      theme('The dream', [
        t(true, 'dream.default', 1, 'A dream has no effect unless the chart ties it to you.', 'CA 435'),
        t(harm, 'dream.strikes', -3.8, (p) => `${n(p)}, ${p === B ? `ruler of the ${ord(H)}` : `in the ${ord(H)} house`}, is in ${now(p, A).aspect} with ${n(A)}: trouble follows, says Lilly, usually to the person.`, 'CA 435'),
        t(hits.includes(2), 'dream.money', -1.3, () => `${n(B)}, ruler of the ${ord(H)}, crosses ${n(L(2))}, ruler of ${my} money: some loss there.`, 'CA 435'),
        t(goodIn(H) ?? (BENEFIC.includes(B) && houseOf(B) === H ? B : null), 'dream.goodNinth', 2, (p) => `${p} is in the ${ord(H)} house: no harm comes of the dream.`, 'CA 435'),
        t(first, 'dream.goodFirst', 2, (p) => `${p} is in the ${ord(Q)} house: no harm comes of the dream.`, 'CA 435'),
        t(kind, 'dream.kindTrine', 2, (p) => `${n(A)} is in trine with ${the(p)}: no harm comes of the dream.`, 'CA 435'),
        t(foe, 'dream.infortune', -1.8, (m) => `${m} is in the ${ord(houseOf(m))} house.`, 'CA 435'),
        t(!foe && MALEFIC.find((m) => m !== A && m !== harm && crosses(m, A)), 'dream.struck', -1.2, (m) => `${n(A)} is struck by ${m}.`, 'CA 435'),
        t(!show, 'dream.vain', 2, 'No planet is in the 9th, 10th, 1st, 7th, 4th or 3rd house: an empty dream, with nothing to follow.', 'CA 435'),
      ], 6);
      if (teller) remark('What the dream is about', `${n(teller)} speaks for it, from the ${ord(show)} house. In this chart it rules ${sourceOf(teller)}.`, ['CA 434 to 436']);
      if (houseOf('Saturn') === H || south(H)) { const from = [9, 10].flatMap((s) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((x) => chart.houses[h(x)].sign === s)); remark('Where the fright comes from', `${houseOf('Saturn') === H ? 'Saturn' : 'The South Node'} is in the ${ord(H)} house: a frightening dream. Its cause lies with the houses that begin in Capricorn or Aquarius${from.length ? `: ${several([...new Set(from)])}` : ', and none does here'}.`, ['CA 434 to 435']); }
      if (hits.length) remark('What it might touch', `${n(B)} is at a hard angle to what rules ${several(hits)}.`, ['CA 435']);
    },

    // ---------- 10th house ----------
    // Getting a post (CA 444 to 446, 457)
    office() {
      const helper = ['Sun', ...BENEFIC].find((p) => p !== A && p !== B && conjOrSoft(joins(A, p)) && (p === 'Sun' ? joins(A, p).aspect !== 'conjunction' : fortune(p))), watched = moonHelps ? [A, 'Moon'] : [A];
      const evil = MALEFIC.map((m) => [m, watched.find((p) => p !== m && crosses(m, p) && !received(p, m))]).find(([m, p]) => p && ![A, B].includes(m)), host = MALEFIC.find((m) => m !== A && m !== B && houseOf(m) === H && (P[m].own.includes('house') || P[m].own.includes('exaltation')));
      const four = L(4), end = four !== A && four !== B ? [A, B, ...(moonHelps ? ['Moon'] : [])].find((p) => conjOrSoft(joins(p, four))) : null;
      theme('Helpers', [
        t(helper, 'office.helper', 1.3, (p) => `${n(A)} is joined to ${p === 'Sun' ? 'the Sun, giver of honours' : `${p}, a fortune in good condition`}.`, 'CA 444 to 445'),
        t(moonHelps && chart.reception('Moon', B).by.some((x) => x !== 'face'), 'office.receivesMoon', 0.9, `${n(B)} receives the Moon.`, 'CA 445'),
        t(goodIn(Q), 'office.fortuneFirst', 1.2, (p) => `${p}, a fortune, is in the ${ord(Q)} house.`, 'CA 446'),
        t(host, 'office.evilHost', 1.8, (p) => `${p} is an infortune, but the ${ord(H)} house is its own: it performs the matter.`, 'CA 446'),
        t(houseOf(B) === Q && MALEFIC.find((m) => m !== A && m !== B && joins(B, m) && houseOf(m) === Q && worth(P[m]) >= 2.5 && !P[m].retrograde), 'office.importunity', 1, (m) => `${n(B)} is joined to ${m}, strong in the ${ord(Q)}: it is obtained by asking again and again.`, 'CA 445'),
        t(end, 'office.end', 1.4, (p) => `${n(p)} is joined to ${n(four)}, ruler of the end of the matter: it is done in the end.`, 'CA 446, 457'),
        t(evil, 'office.agent', -1.2, ([m, p]) => `${m} strikes ${n(p)} without reception: the person acting for ${me === 'you' ? 'you' : 'them'} spoils things or falls out with ${me === 'you' ? 'you' : 'them'}.`, 'CA 446'),
      ], 4);
      if (path?.via) remark('Who can bring it about', `${n(path.via)} carries it. In this chart it rules ${sourceOf(path.via)}.`, ['CA 445']);
    },

    // Keeping a post (CA 447 to 448)
    keep() {
      const heavy = X.lighter(A, B) ? B : A, other = heavy === A ? B : A, angle = [1, 7, 10].map(h), anchors = [A, B, ...(moonHelps ? ['Moon'] : [])], four = h(4), M = moonHelps ? next?.with : null, D = P.Moon.dignity.exaltation;
      const steady = [...new Set(anchors)].flatMap((p) => CLASSICAL.filter((x) => ![A, B, 'Moon'].includes(x) && x !== p && X.lighter(p, x)).map((x) => [p, x])).find(([p, x]) => angle.includes(houseOf(x)) && joins(p, x)), gone = A !== B && !joins(A, B) && leaves(A, B);
      const third = CLASSICAL.find((x) => x !== A && x !== B && (x === L(3) || x === L(9) || [h(3), h(9)].includes(houseOf(x))) && goes(A)?.with === x), after = third && T.course(A).filter((e) => e.with !== third)[0], again = after && angle.includes(houseOf(after.with));
      const lowOffice = !(P[heavy].angularity === 'angular' && P[heavy].house !== 4) && low(heavy) && P[heavy].house !== 1, patron = lowOffice && CLASSICAL.find((x) => x !== heavy && x !== other && received(heavy, x) && now(heavy, x));
      const swornFoe = RULER[(EXALTATION.indexOf(A) + 6) % 12], shifting = moonHelps && ANGLES.includes(houseOf(A)) && ANGLES.includes(houseOf('Moon')) && modeOf(chart.houses[Q].sign) === 'movable' && !(D && joins('Moon', D));
      const stray = M && !(M === B && houseOf(B) === H) && !P[M].own.length && !(BENEFIC.includes(M) && SOFT.includes(next.aspect) && [h(3), h(9)].includes(houseOf(M)));
      theme('Holding the post', [
        t(steady, 'keep.steady', 1.6, ([p, x]) => `${n(p)} is joined to ${n(x)}, a slower planet in ${inHouse(x)}: the post holds until ${x} turns back, nears the Sun or leaves its sign.`, 'CA 447'),
        t(moonHelps && B !== 'Moon' && joins('Moon', B) && houseOf(B) === H, 'keep.moonToRuler', 2, `The Moon is joined to ${n(B)}, which is in the ${ord(H)}: ${me} are not put out of it.`, 'CA 448'),
        t(patron, 'keep.returns', 1.2, (x) => `${n(heavy)} is low in the chart but received by ${n(x)}: out for a time, then back with more honour.`, 'CA 447'),
        t(again && !gone, 'keep.again', 1.4, () => `${n(A)} goes to ${n(third)}, tied to the ${ord(h(3))} or ${ord(h(9))}, and after that to ${n(after.with)} in an angle: the post is kept.`, 'CA 447'),
        t(shifting, 'keep.shifting', -1.6, `${n(A)} and the Moon are in angles, and the angles are movable signs: ${me} leave this post.`, 'CA 448'),
        t(stray, 'keep.moonStray', -1.2, () => `The Moon goes to ${n(M)}, which has no dignity where it stands: ${me} leave.`, 'CA 448'),
        t(M && [7, 9].includes(P[M ?? 'Moon'].sign), 'keep.moonOpposed', -1.2, () => `The Moon goes to ${n(M)} in ${SIGNS[P[M].sign]}, a sign opposite to her own dignities.`, 'CA 448'),
        t(moonHelps && houseOf('Moon') === four && modeOf(chart.houses[four].sign) === 'movable', 'keep.moonFourth', () => (joins('Moon', L(4)) && P[L(4)].peregrine ? -1.8 : -1.3), `The Moon is in the ${ord(four)} house in a movable sign: ${me} leave.`, 'CA 448'),
      ], 4);
      if (A !== B && heavy === B && (joins(A, B) || (moonHelps && joins('Moon', B))) && [H, h(11), h(5)].includes(houseOf(B)) && sound(B) && !beholds(B, H)) remark('Moved to another post', `${n(B)} is free and in ${inHouse(B)}, but does not behold the ${ord(H)}: Lilly expects a transfer to another post of trust.`, ['CA 448']);
      if (swornFoe && swornFoe !== A && now(swornFoe, A)) remark('What people will say', `${n(swornFoe)}, ruler of the sign opposite ${A}\u2019s exaltation, is in aspect with it: expect false reports, and that they are believed.`, ['CA 447']);
    },

    // Getting back a post once held (CA 448 to 450)
    back() {
      const four = L(4), ten = B, heavy = X.lighter(A, ten) ? ten : A, M = moonHelps ? next?.with : null, host = CLASSICAL.find((x) => x !== A && received(A, x) && sound(x)), in9 = M && houseOf(M) === h(9) ? M : null, near = in9 && [0, 1, 4, 6, 7, 9, 10].includes(P[in9].sign);
      const seated = CLASSICAL.find((x) => x !== ten && x !== A && houseOf(x) === H && joins(ten, x)), wrecked = [ten, 'Moon'].every((p) => ANGLES.includes(houseOf(p)) && MALEFIC.some((m) => m !== p && now(m, p)?.aspect === 'conjunction')), lost = moonHelps && ten !== 'Moon' && joins('Moon', ten) ? T.course('Moon').find((e) => e.with !== ten && e.days > joins('Moon', ten).days)?.with : null;
      theme('Getting it back', [
        t(path && beholds(heavy, H), 'back.beholds', 1.2, `${n(heavy)}, the slower of the two, beholds the ${ord(H)} house: ${me} get it back and hold it.`, 'CA 449'),
        t(M && [Q, H].includes(houseOf(M)) && M !== ten, 'back.moonAngle', 1.6, () => `The Moon goes to ${n(M)} in ${inHouse(M)}: ${me} are restored${mode('Moon') === 'movable' ? ', and soon' : ''}.`, 'CA 449'),
        t(seated, 'back.seated', 1.5, (x) => `${n(ten)} is joined to ${n(x)} in the ${ord(H)} house: back to the post.`, 'CA 449'),
        t(four !== ten && X.lighter(ten, four) && leaves(ten, four), 'back.leavesFourth', 1.2, `${n(ten)} has left ${n(four)}, ruler of the ${ord(h(4))}.`, 'CA 449'),
        t(A !== ten && X.lighter(ten, A) && joins(ten, A), 'back.comesToYou', 0.8, `${n(ten)} is the lighter and comes to ${n(A)}: ${me} return and stay.`, 'CA 449'),
        t(host, 'back.received', 1.5, (x) => `${n(A)} is received by ${n(x)}, which is unhindered: a return.`, 'CA 449'),
        t(!host && !CLASSICAL.some((x) => x !== A && received(A, x)), 'back.unreceived', -1.5, `${n(A)} is received by no planet: no return, says Lilly.`, 'CA 449'),
        t(in9 && !BENEFIC.includes(in9), 'back.goesAway', -1.5, `The Moon goes to ${n(in9 ?? A)} in the ${ord(h(9))}: moving away from it, or little wish to return.`, 'CA 449'),
        t(in9 && BENEFIC.includes(in9), 'back.fortuneNinth', near ? 1.2 : -0.8, `The Moon goes to ${n(in9 ?? A)}, a fortune in the ${ord(h(9))}: ${near ? 'back to the post' : 'a post somewhere else'}.`, 'CA 449'),
        t(wrecked, 'back.wrecked', -2.5, `${ten === 'Moon' ? `${n(ten)} is in an angle with an infortune beside her` : `${n(ten)} and the Moon are both in angles with an infortune beside them`}: never restored.`, 'CA 450'),
        t(lost && P[lost].peregrine && low(lost), 'back.handsOn', -0.8, () => `After ${n(ten)} the Moon goes on to ${n(lost)}, peregrine and under the earth.`, 'CA 449'),
      ], 5);
    },

    // What work suits someone (CA 450 to 451)
    profession() {
      const rank = (p) => worth(P[p]) + (P[p].angularity === 'angular' ? 1 : P[p].angularity === 'cadent' ? -1 : 0) - (sick(p) ? 0.5 : 0), S = rank('Mars') >= rank('Venus') ? 'Mars' : 'Venus', sign = P[S].sign, heat = S === 'Mars' || ['Mars', 'Sun'].some((p) => chart.reception(S, p).by.length);
      remark('Kinds of work', `Of Mars and Venus, the planets of trades, ${S} is the stronger here. It is in ${SIGNS[sign]}. ${WORK[sign] ? `In today\u2019s words, Lilly\u2019s list for that sign is ${WORK[sign]}.` : 'Lilly\u2019s printed list has no entry for Cancer. By the nature of the sign: work with water or liquids.'}${heat && [0, 4, 8].includes(sign) ? ' Work with fire or heat is favoured.' : ''}${P[S].own.includes('exaltation') ? ` ${S} is exalted: aim higher than the ordinary trades of the list.` : ''}`, ['CA 450 to 451']);
      remark('The ruler of the work', `${n(B)} is ${worthWords(P[B])}, in ${inHouse(B)}: the work is tied to ${OF_HOUSE[((houseOf(B) - Q + 12) % 12) + 1]}.`, ['CA 450']);
    },

    // ---------- 11th house ----------
    // Friendship and agreement (CA 370, 458 to 459)
    friends() {
      const seven = L(7), kind = goodIn(h(7)), true_ = kind && [kind, seven].some((p) => p !== A && (SOFT.includes(casts(p, C[Q])) || soft(p, A)));
      theme('Agreement', [...goodWill(0.8), t(kind, 'friend.sincere', true_ ? 1.3 : 0.8, (p) => `${p} is in the ${ord(h(7))} house${true_ ? ' and looks kindly on your side' : ''}: the good will is real.`, 'CA 370')], 3);
      if (kind) remark('How long it lasts', `${kind} has ${(P[kind].retrograde ? P[kind].degree : 30 - P[kind].degree).toFixed(0)}\u00B0 left in a ${mode(kind)} sign. Lilly counts them as ${{ movable: 'days', common: 'months', fixed: 'years' }[mode(kind)]}.`, ['CA 370']);
    },

    // A thing hoped for (CA 457 to 459)
    hope() {
      const D = P.Moon.dignity.house, takes = D === 'Moon' ? null : D, m = takes ? mode(takes) : null, lucky = A !== 'Moon' && [A, 'Moon'].every((p) => BENEFIC.includes(goes(p)?.with) && P[p].angularity !== 'cadent');
      theme('Helpers', [
        t(ANGLES.includes(houseOf(B)) && CLASSICAL.some((p) => p !== B && received(B, p) && now(B, p)), 'hope.angleReceived', 1.6, `${n(B)} is in an angle and received: it comes about as wished.`, 'CA 458'),
        t(CLASSICAL.find((p) => p !== A && received(A, p) && now(A, p) && free(p)), 'hope.youReceived', 1.4, (p) => `${n(A)} is received by ${n(p)}: what ${me} hope for is obtained, if it is possible at all.`, 'CA 458'),
        t(lucky, 'hope.fortunes', 1.5, `${n(A)} and the Moon both go to a fortune, and neither is cadent.`, 'CA 459'),
      ], 3.5);
      if (takes) remark('How much of it', `${n(takes)}, the Moon\u2019s host, is in a ${m} sign: ${{ common: 'expect a part of it', movable: 'expect little more than the name of it', fixed: 'expect the whole' }[m]}.${sick(takes) ? ' That planet is afflicted, so the thing takes damage once it is yours.' : CLASSICAL.some((p) => p !== takes && received(takes, p) && now(takes, p)) ? ' It is itself received: more than was hoped.' : ''}`, ['CA 458']);
    },

    // ---------- 12th house ----------
    // A hidden enemy, not named (CA 383 to 385, 460 to 461)
    secret() {
      const S = B, crowd = occupants(h(7)).filter((p) => p !== A), hit = A === S ? null : crosses(S, A), six = L(6), ten = L(10), s = houseOf(S);
      theme('Hidden enemies', [
        t(moonHelps && crosses(S, 'Moon'), 'secret.moon', 1.6, () => `${n(S)} strikes the Moon by ${crosses(S, 'Moon').aspect}: someone bears you a grudge.`, 'CA 384'),
        t(hit && [2, 4, 10].map(h).includes(s), 'secret.unseen', 0.6, `${n(S)} strikes ${n(A)} from ${inHouse(S)}, a place at a hard angle to the Ascendant or out of its sight: done in secret.`, 'CA 460'),
        t(crowd.length >= 3, 'secret.crowd', 1, `${names(crowd)} are in the ${ord(h(7))} house: many planets there show many enemies.`, 'CA 384'),
      ], 2.5);
      const about = [six !== S && (s === h(6) || now(S, six)?.aspect === 'conjunction' || houseOf(six) === H) && 'they are not well', ten !== S && now(S, ten)?.aspect === 'conjunction' && 'they stand well with someone in power, so it is better not to provoke them', [4, 8].map(h).includes(s) && 'they are ailing or low in spirits'].filter(Boolean);
      if (A !== S) remark('What can be said of them', `${n(S)} is in ${inHouse(S)}, which has to do with ${OF_HOUSE[((s - Q + 12) % 12) + 1]}.${about.length ? ` By Lilly\u2019s rules ${about.join('; ')}.` : ''} This describes a possibility. It accuses nobody.`, ['CA 460 to 461']);
      if (hit) remark('Can it be mended', `${hit.aspect === 'square' ? 'The aspect is a square, which Lilly says can be mended.' : 'The aspect is an opposition, which Lilly says is not mended.'} ${hit.applying ? 'It is still closing, so it is not over.' : 'It is past, and fading.'}`, ['CA 384 to 385']);
    },

    // A curse or an ill wish. Plus means that Lilly's signs of it are there (CA 250, 464 to 465, 468 to 469)
    illWish() {
      const S = B, eight = L(8), six = L(6), one = A === S, struck = one || strikes(S, A) || houseOf(S) === Q || casts(S, C[Q], 3) || (S !== 'Moon' && strikes(S, 'Moon'));
      const old = [houseOf(S) === h(6) && `${n(S)} is in the ${ord(h(6))}`, six !== S && houseOf(six) === h(12) && `${n(six)}, ruler of the ${ord(h(6))}, is in the ${ord(h(12))}`, !one && houseOf(A) === h(12) && `${n(A)} is in the ${ord(h(12))}`, eight !== A && houseOf(eight) === Q && `${n(eight)}, ruler of the ${ord(h(8))}, is in the ${ord(Q)}`, houseOf(A) === h(8) && `${n(A)} is in the ${ord(h(8))}`].filter(Boolean), kind = ['Jupiter', 'Venus', 'Sun'].find((p) => p !== A && p !== S && soft(A, p));
      theme('Ill wish', [
        t(true, 'curse.default', -2.5, 'Without strong signs, Lilly answers no and looks for natural causes.', 'CA 468 to 469'),
        t(!struck, 'curse.untouched', -3.5, `${n(S)} does not touch ${n(A)}, the Ascendant or the Moon: Lilly rules it out.`, 'CA 468'),
        t(one, 'curse.oneRuler', 1.6, `${n(A)} rules both the ${ord(Q)} and the ${ord(h(12))}.`, 'CA 464'),
        t(one && A === 'Saturn' && ((P.Saturn.retrograde && houseOf('Saturn') === h(12)) || [7, 8].map(h).includes(houseOf('Saturn'))) && six === 'Moon' && joins('Moon', 'Saturn'), 'curse.saturn', 2, 'Saturn rules both the 1st and the 12th, is badly placed, and the Moon, ruler of the 6th, goes to it.', 'CA 464'),
        t(!one && houseOf(S) === Q, 'curse.inFirst', 1.6, `${n(S)} is in the ${ord(Q)} house.`, 'CA 464 to 465'),
        t((A !== 'Sun' && burnt(P[A])) || (houseOf(A) === h(12) && (sick(A) || hurtBy(A))) || (!one && now(A, S)?.aspect === 'conjunction'), 'curse.ruler', 1.5, `${n(A)} is ${A !== 'Sun' && burnt(P[A]) ? 'combust' : !one && now(A, S)?.aspect === 'conjunction' ? `with ${n(S)}` : `afflicted in the ${ord(h(12))} house`}.`, 'CA 464'),
        t(A !== 'Moon' && houseOf('Moon') === h(12) && [A, S].some((p) => p !== 'Moon' && now('Moon', p)?.aspect === 'opposition'), 'curse.moon', 1.2, `The Moon is in the ${ord(h(12))} house, opposite ${n(A)} or ${n(S)}.`, 'CA 465'),
        t(old.length, 'curse.old', Math.min(1.6, 0.6 * old.length), `${old.join('; ')}: signs in the older rule, which Lilly trusted less.`, 'CA 250, 464'),
        t(kind, 'curse.shielded', -1.5, (p) => `${n(A)} is in good aspect with ${the(p)}.`, 'CA 469'),
      ], 6);
      remark('Read this first', 'Lilly prints one such case in full. He answered that nobody had bewitched the person, sent them back to their doctors, and they recovered. Look for ordinary causes first, and see a doctor if you feel ill.', ['CA 468 to 469']);
    },

    // Prison and captivity (CA 461 to 464, 470 to 472)
    prison() {
      const M = P.Moon, twelve = L(12), four = L(4), eight = L(8), Me_ = P.Mercury, end = radical(4), grave = [1, 4, 10, 11], to = CLASSICAL.filter((x) => x !== A && joins(A, x)), D = M.dignity.house, moves = mode(A) === 'movable';
      const jail = twelve !== A && now(twelve, A) && (joins(twelve, A) || joins(A, twelve)), harsh = to.find((x) => x !== twelve && x !== eight && ANGLES.includes(houseOf(x)) && !BENEFIC.includes(x)), handed = A !== 'Moon' ? joins('Moon', A) : null, kindMercury = BENEFIC.find((b) => now('Mercury', b)), leavesHome = four !== A && leaves(A, four), nextGood = to.find((x) => BENEFIC.includes(x));
      theme('Release', [
        t(end !== four && end !== A && soft(A, end), 'prison.end', moves ? 2.2 : 1.2, `${n(A)} is in ${soft(A, end)?.aspect ?? 'aspect'} with ${n(end)}, ruler of the 4th of the chart and of the end of the matter${moves ? ', and in a movable sign' : ''}: a short imprisonment.`, 'CA 472'),
        t(moves && (P[A].own.includes('exaltation') || P[A].own.includes('house')), 'prison.strongMovable', 1.2, `${n(A)} is ${worthWords(P[A])}, a movable sign: soon over.`, 'CA 472'),
        t(handed && chart.reception('Moon', A).by.some((x) => ['house', 'exaltation'].includes(x)), 'prison.moonReceived', 1.5, `The Moon goes to ${n(A)} with strong reception.`, 'CA 471'),
        t(handed && !chart.reception('Moon', A).by.length, 'prison.moonGives', -0.9, `The Moon hands her power to ${n(A)} without reception: an evil sign here.`, 'CA 461'),
        t(jail, 'prison.jailer', -1.3, `${n(A)} and ${n(twelve)}, ruler of the ${ord(h(12))}, are joined: still held.`, 'CA 461'),
        t(eight !== A && joins(A, eight), 'prison.eighth', -2, `${n(A)} goes to ${n(eight)}, ruler of the ${ord(h(8))}: Lilly\u2019s gravest sign in this question.`, 'CA 461'),
        t(harsh, 'prison.angle', () => (MALEFIC.includes(harsh) ? -1.4 : -0.7), (x) => `${n(A)} gives its power to ${n(x)} in an angle.`, 'CA 461'),
        t(mode('Moon') === 'movable' && mode('Mercury') === 'movable' && BENEFIC.some((b) => now('Moon', b) || now('Mercury', b)), 'prison.bothMovable', 1.3, 'The Moon and Mercury are in movable signs with an aspect of a fortune.', 'CA 462'),
        t(A === 'Mercury' && kindMercury, 'prison.mercury', 1, (b) => `Mercury, ruler of the ${ord(Q)}, is in aspect with ${b}.`, 'CA 462'),
        t(houseOf('Jupiter') === Q && A !== 'Jupiter', 'prison.jupiterFirst', 1.3, `Jupiter is in the ${ord(Q)} house.`, 'CA 462'),
        t(houseOf('Venus') === Q && houseOf('Moon') === Q, 'prison.venusFirst', 1.6, `Venus is in the ${ord(Q)} house with the Moon: Venus frees sooner than Jupiter.`, 'CA 462 to 463'),
        t(now('Mercury', 'Jupiter')?.aspect === 'conjunction' && ['Mercury', 'Jupiter'].some((p) => now('Moon', p)), 'prison.mercuryJupiter', 1, 'Mercury is with Jupiter, and the Moon beholds them.', 'CA 462'),
        t(D !== 'Moon' && !BENEFIC.includes(D) && BENEFIC.some((b) => conjOrSoft(now(D, b))), 'prison.moonHost', 1, `${n(D)}, the Moon\u2019s host, is in good aspect with a fortune.`, 'CA 462'),
        t(leavesHome && nextGood, 'prison.goesFree', 1, `${n(A)} has left ${n(four)}, ruler of the ${ord(h(4))}, and goes to ${nextGood}: a surer sign of getting out.`, 'CA 462'),
        t((A !== 'Sun' && !P[A].towardSun && P[A].sunDistance > 8.5 && P[A].sunDistance <= 20) || (A !== 'Moon' && M.underBeams), 'prison.slipsOut', 1.1, `${A !== 'Sun' && !P[A].towardSun && P[A].sunDistance > 8.5 && P[A].sunDistance <= 20 ? `${n(A)} is coming out from under the Sun` : 'The Moon is under the Sun\u2019s beams'}: a sign of escape.`, 'CA 462'),
        t([A, 'Moon'].find((p) => grave.includes(P[p].sign) && (sick(p) || hurtBy(p))), 'prison.heavySign', -1.3, (p) => `${n(p)} is afflicted in ${SIGNS[P[p].sign]}: a long confinement.`, 'CA 462'),
        t(P[A].debility.length && M.sign === 10, 'prison.fallen', -1, `${n(A)} has lost its dignity and the Moon is in Aquarius: a long confinement.`, 'CA 463'),
        t([A, 'Moon'].find((p) => houseOf(p) === h(8)), 'prison.eighthHouse', -1.3, (p) => `${n(p)} is in the ${ord(h(8))} house: a long confinement.`, 'CA 463'),
        t(A !== 'Mercury' && MALEFIC.some((m) => now('Mercury', m)?.aspect === 'conjunction'), 'prison.mercuryIll', -0.7, 'Mercury is with an infortune: more misery.', 'CA 463'),
        t(!chart.moon.waxing && next && BENEFIC.includes(next.with) && sound(A) && !evilIn(Q) && !south(Q), 'prison.best', 1.5, `The Moon is waning and goes to ${next?.with}, and the ${ord(Q)} house and its ruler are free: Lilly wishes a prisoner nothing better.`, 'CA 463'),
      ], 6);
      if ([A, 'Moon'].some((p) => mode(p) === 'common')) remark('Once is not all', `${[...new Set([A, 'Moon'])].filter((p) => mode(p) === 'common').map((p) => (p === 'Moon' ? 'the Moon' : n(p))).map((x, i) => (i ? x : cap(x))).join(' and ')} in a common sign: they may be confined a second time.`, ['CA 461']);
      if (Me_.retrograde && A === 'Mercury') remark('Slow going', 'Mercury, their ruler, is retrograde, which slows everything here.', ['CA 462']);
    },
  };
}
