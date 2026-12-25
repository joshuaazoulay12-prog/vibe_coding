// Descriptive judgement: where a lost thing is, which part of the body, which direction.
// These rules describe; they do not vote on the yes or no.
import { SIGNS, elementOf } from './tables.js';
import { norm360 } from './sky.js';

// Lilly's own compass by sign (CA 204), and the usual house compass (Houlding 63 to 92).
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const LONG = { N: 'north', S: 'south', E: 'east', W: 'west' };
const words = (c) => (c.length === 1 ? LONG[c] : c.length === 2 ? `${LONG[c[0]]}-${LONG[c[1]]}` : `${LONG[c[0]]} to ${LONG[c[1]]}-${LONG[c[2]]}`);
// Degrees clockwise from north: movable signs hold the quarter itself, the others lean from it.
const SIGN_BEARING = [90, 168.75, 258.75, 0, 78.75, 191.25, 270, 11.25, 101.25, 180, 281.25, 348.75];
/** The same compass in words, by sign. */
export const WAY = SIGN_BEARING.map((b) => words(COMPASS[Math.round(b / 22.5) % 16]));
export const HOUSE_BEARING = [null, 'east', 'east to north-east', 'north to north-east', 'north', 'north to north-west', 'west to north-west', 'west', 'west to south-west', 'south to south-west', 'south', 'south to south-east', 'east to south-east'];
const QUARTER = ['east', 'south', 'west', 'north']; // by element: fire, earth, air, water

const ROOM = {
  1: 'the part of the house you use most, or where you keep your own things', 10: 'a workplace, hall, dining room or the first room after the entrance', 7: 'the part your partner uses most',
  4: 'the oldest part or the middle of the house, or where the eldest person sleeps', 3: 'near a sibling, a neighbour or in the car', 9: 'with someone you know, away from home', 5: 'a place of leisure or children', 11: 'with a friend, some way off',
  2: 'with your other belongings', 6: 'a work corner, a pet’s place or a sick room', 8: 'among another person’s things', 12: 'somewhere shut away or hidden',
};
/** The lowest and the highest house, as Frawley 115 reads them for a building. */
const LEVEL = { 4: 'the lowest part, such as a basement or the ground floor, or the oldest part', 10: 'the highest part, such as the top floor, or a workplace' };
const PLACE = {
  fire: 'near heat or a wall: a fireplace, stove, boiler, or metal', earth: 'low down: on or near the floor or ground', air: 'high up: a shelf, the top of furniture, an upper room, near a window', water: 'near water: a kitchen, bathroom, laundry or pipes',
};
const AMONG = { Venus: 'clothes, linen, jewellery or something decorative', Mercury: 'papers, books, bags, a desk or a drawer', Moon: 'kitchen things, liquids or laundry', Sun: 'something bright, valuable or on display', Mars: 'tools, blades, metal or a stove', Jupiter: 'large or costly things, books, or a place of worship', Saturn: 'old or dark things, storage, rubbish or a cellar' };
const ELEMENTS = ['fire', 'earth', 'air', 'water'];

/** Eight witnesses for the place of a mislaid thing, by majority (CA 202 to 204). */
export function whereLost(chart, thingHouse, thing) {
  const P = chart.planets, H = chart.houses, f = chart.lot('Fortune');
  const witnesses = [
    ['Ascendant', H[1].sign], [`${H[1].ruler}, ruler of the 1st`, P[H[1].ruler].sign], ['4th cusp', H[4].sign], [`${H[4].ruler}, ruler of the 4th`, P[H[4].ruler].sign],
    ['Moon', P.Moon.sign], ['cusp of the thing’s house', H[thingHouse].sign], [`${thing}, its ruler`, P[thing].sign], ['Part of Fortune', f.sign],
  ];
  const tally = [0, 0, 0, 0]; for (const [, s] of witnesses) tally[elementOf(s)]++;
  const top = Math.max(...tally), leaders = tally.map((n, i) => (n === top ? i : -1)).filter((i) => i >= 0);
  // The greater number carries it; the signs inside that quarter say which way it leans (CA 204).
  let direction = leaders.length === 4 ? 'No direction leads: the eight witnesses are split evenly between the four quarters.' : `No single direction leads: ${leaders.map((i) => QUARTER[i]).join(' and ')} have ${top} of the eight witnesses each.`;
  if (leaders.length === 1) { let x = 0, y = 0; for (const [, s] of witnesses) if (elementOf(s) === leaders[0]) { const r = (SIGN_BEARING[s] * Math.PI) / 180; x += Math.sin(r); y += Math.cos(r); } direction = `Toward the ${words(COMPASS[Math.round(norm360((Math.atan2(x, y) * 180) / Math.PI) / 22.5) % 16])}: ${top} of 8 witnesses are in ${ELEMENTS[leaders[0]]} signs.`; }
  const p = P[thing], edge = Math.min(p.degree, 30 - p.degree), out = [];
  out.push({ label: 'Direction', text: direction, refs: ['CA 203 to 204'] });
  out.push({ label: 'Kind of spot', text: `${PLACE[ELEMENTS[elementOf(p.sign)]][0].toUpperCase()}${PLACE[ELEMENTS[elementOf(p.sign)]].slice(1)} (${thing} is in ${SIGNS[p.sign]}, ${ELEMENTS[elementOf(p.sign)]}).`, refs: ['CA 203'] });
  // The planet that rules the thing's sign tells what it lies among, its state what those things are like, its own house more of the place (Frawley 106 to 107, 115).
  const host = p.dignity.house, q = P[host], sun = host === 'Sun' || host === 'Moon' ? `the ${host}` : host; if (host !== thing) out.push({ label: 'Among', text: `${thing} is in a sign of ${sun}: ${AMONG[host]}${q.debility.length || q.combust ? `, and dirty, worn or broken ones, since ${sun} is ${q.debility.length ? `in its ${q.debility[0]}` : 'combust'}` : q.own.some((k) => ['house', 'exaltation'].includes(k)) ? `, and good or well-kept ones, since ${sun} is in dignity` : ''}. ${sun[0].toUpperCase()}${sun.slice(1)} itself is in house ${q.house}, which tells more of the place: ${LEVEL[q.house] ?? ROOM[q.house]}.`, refs: ['Frawley 106 to 107, 115'] });
  out.push({ label: 'Room', text: `${thing} is in house ${p.house}: ${ROOM[p.house]}.`, refs: ['CA 202', 'CA 324'] });
  out.push({ label: 'How far', text: { angular: 'Angular: at home or where you spend your time.', succedent: 'Succedent: not far, but not right at hand.', cadent: 'Cadent: further off, or hard to reach.' }[p.angularity], refs: ['CA 202, 324', 'Houlding 53'] });
  if (edge <= 1.5) out.push({ label: 'Between places', text: `${thing} is on the edge of a sign: look behind something, between two rooms or near a threshold.`, refs: ['CA 203'] });
  const gap = Math.abs(((P.Moon.lon - P[H[1].ruler].lon + 540) % 360) - 180); if (H[1].ruler !== 'Moon') out.push({ label: 'Moon', text: `The Moon stands ${gap < 30 ? 'within' : 'more than'} 30° from ${H[1].ruler}: ${gap < 30 ? 'near you' : 'further from you'}.`, refs: ['CA 323'] });
  return { witnesses: witnesses.map(([label, s]) => ({ label, sign: SIGNS[s] })), out };
}

// CA 245: parts of the body by house; signs follow the same order from Aries.
export const BODY_BY_SIGN = ['head and face', 'throat and neck', 'arms, shoulders and hands', 'stomach, breast and lungs', 'back, heart and liver', 'lower belly and bowels', 'bladder, kidneys and reproductive organs', 'spine, groin', 'hips and thighs', 'knees', 'shins and calves', 'feet'];
export function bodyParts(chart, subjectHouse, illnessHouse) {
  const P = chart.planets, H = chart.houses, L = H[illnessHouse].ruler, own = H[subjectHouse].ruler, rel = (h) => ((h - subjectHouse + 12) % 12);
  return [
    { label: `Sign on the ${illnessHouse === 6 ? '6th' : 'house of illness'}`, text: `${SIGNS[H[illnessHouse].sign]}: ${BODY_BY_SIGN[H[illnessHouse].sign]}`, refs: ['CA 245'] },
    { label: `${L}, ruler of the illness`, text: `in ${SIGNS[P[L].sign]}: ${BODY_BY_SIGN[P[L].sign]}; in house ${P[L].house}: ${BODY_BY_SIGN[rel(P[L].house)]}`, refs: ['CA 245'] },
    { label: `${own}, ruler of the person`, text: `in ${SIGNS[P[own].sign]}: ${BODY_BY_SIGN[P[own].sign]}`, refs: ['CA 245'] },
    { label: 'Moon', text: `in ${SIGNS[P.Moon.sign]}: ${BODY_BY_SIGN[P.Moon.sign]}`, refs: ['CA 245'] },
  ];
}
