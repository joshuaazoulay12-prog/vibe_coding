// What the people in a chart are like, drawn from the sign and the planet that stand for them: looks, temper, work and age. For a
// theft: who may have it, how many they were, where they are and where the goods are. The tables are Lilly's, in this app's own words
// (CA 57 to 100, 123, 331 to 366, 394 to 399): his trades are put into their modern counterparts, his words for people into plain ones.
// They describe and never vote, and they prove nothing about any real person.
//
// Held against thirteen people whom Lilly and Warnock describe beside their charts, 28 of 43 details of height, build, face, hair and
// colouring agree; the same descriptions held against the other people’s charts agree in 47 per cent. That is no fair test, because the
// rules were written with those pages in view.
import { CLASSICAL, EXALTATION, HOUSE_MEANING, PLANET_NATURE, RULER, SIGNS, elementOf, inGroup, isMasculine, modeOf } from './tables.js';
import { norm180, norm360 } from './sky.js';
import { sight } from './bonatti.js';
import { neighbours } from './paths.js';
import { HOUSE_BEARING, WAY } from './describe.js';

const ord = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const HARD = ['square', 'opposition'], cap = (s) => s[0].toUpperCase() + s.slice(1), low = (s) => s[0].toLowerCase() + s.slice(1);

// Height runs from -1 (short) to 1 (tall), build from -1 (lean) to 1 (full). Face, hair and colouring are words that are counted.
const SIGN_LOOK = [
  { tall: -0.3, full: -0.8, face: 'long', hair: null, skin: 'dark', more: 'dark eyebrows, a long neck, thick shoulders' },
  { tall: -1, full: 1, face: 'broad', hair: 'dark', skin: null, more: 'a broad forehead, large eyes, thick lips, strong shoulders' },
  { tall: 1, full: -0.2, face: null, hair: 'dark', skin: 'dark', more: 'long arms, a quick hazel eye, always active' },
  { tall: -1, full: 0.3, face: 'round', hair: 'brown', skin: 'pale', more: 'small eyes, the upper body larger than the lower' },
  { tall: 0.6, full: 0.7, face: 'round', hair: 'fair', skin: 'ruddy', more: 'broad shoulders, large eyes, much curling hair, a fierce look' },
  { tall: 0, full: -0.7, face: null, hair: 'dark', skin: 'ruddy', more: 'pleasant rather than striking, a small high voice, well spoken' },
  { tall: 1, full: -0.5, face: 'round', hair: 'fair', skin: 'clear', more: 'well made, smooth long hair' },
  { tall: -0.6, full: 0.9, face: 'broad', hair: 'dark', skin: 'dark', more: 'thick curling hair, a short neck' },
  { tall: 0.5, full: 0.2, face: 'long', hair: 'brown', skin: 'ruddy', more: 'good-looking and strong, light chestnut hair' },
  { tall: -0.5, full: -0.9, face: 'long', hair: 'dark', skin: null, more: 'a narrow chin, a long thin neck, a thin beard' },
  { tall: -0.4, full: 0.6, face: 'long', hair: 'fair', skin: 'clear', more: 'solidly built, very clear skin' },
  { tall: -1, full: 0.8, face: 'broad', hair: null, skin: 'pale', more: 'stoops a little' },
];
const SIGN_PAGE = [94, 94, 95, 95, 95, 96, 97, 97, 98, 98, 99, 99];
const PLANET_LOOK = {
  Saturn: { tall: 0, full: -0.7, face: 'broad', hair: 'dark', skin: 'dark', more: 'small dark eyes that look down, heavy brows, little beard, stooping' },
  Jupiter: { tall: 1, full: 0.6, face: 'long', hair: 'brown', skin: 'ruddy', more: 'a high forehead, large grey eyes, soft hair, a grave way of speaking' },
  Mars: { tall: 0, full: -0.3, face: null, hair: 'reddish', skin: 'ruddy', more: 'big bones, sharp hazel eyes, a bold look, often a mark or scar in the face' },
  Sun: { tall: 0.6, full: 0.6, face: 'round', hair: 'fair', skin: 'ruddy', more: 'large sharp eyes, hair that soon grows thin, a clear voice' },
  Venus: { tall: -0.4, full: 0.1, face: 'round', hair: 'brown', skin: 'clear', more: 'fine eyes, red lips, dimples, well shaped and neatly dressed' },
  Mercury: { tall: 0.8, full: -1, face: 'long', hair: 'dark', skin: 'dark', more: 'a high forehead, a long nose, thin lips, long arms and fingers' },
  Moon: { tall: 0.2, full: 0.9, face: 'round', hair: null, skin: 'pale', more: 'grey eyes, one a little larger than the other, short full hands' },
};
const TEMPER = {
  Saturn: ['deep, reserved, spare with words and gifts, patient at work, careful with money, severe', 'envious, mistrustful, fearful, sluggish, stubborn, hides what they think, never content', 'CA 58'],
  Jupiter: ['generous, fair, keeps faith, wants to do good to everyone, modest, kind to family', 'wastes what they own, easily cheated, stubborn in wrong beliefs, careless, humbles themselves without need', 'CA 62 to 63'],
  Mars: ['bold, sure of themselves, competitive, takes risks, obeys nobody, speaks of their own deeds, prudent in their own affairs', 'quarrelsome, rash, ungrateful, not to be trusted, forces things', 'CA 66'],
  Sun: ['faithful, keeps promises to the letter, likes to lead, sound judgement, few words and deliberate ones, generous', 'proud, restless, domineering, spends too much and lives on others', 'CA 70'],
  Venus: ['quiet, pleasant, neat, loves music and good company, warm in love, trusting, no friend of hard work', 'spends freely on pleasure, careless of reputation, unfaithful, lazy', 'CA 73 to 74'],
  Mercury: ['quick, curious, eloquent, learns without a teacher, good at argument and trade, likes to travel', 'restless, talks too much, boasts, gossips, bends the truth, changes their mind', 'CA 77 to 78'],
  Moon: ['gentle, peace-loving, fond of anything new, changeable, timid, lives for the present, learns many trades', 'idle, unsettled, without foresight, drinks, content nowhere', 'CA 81'],
};
const WORK = {
  Saturn: 'farming, building, mining, gardening, heavy or dirty work, or someone retired', Jupiter: 'law, teaching, religion, public office, counselling, or a student', Mars: 'army, police, surgery or medicine, metal, machines, cooking, carpentry, sport',
  Sun: 'someone in charge: government, management, public office, or gold and jewellery', Venus: 'music, art, fashion, textiles, beauty, design, entertainment', Mercury: 'writing, accounts, trade, teaching, computing, law, post and transport', Moon: 'travel, the sea, food and drink, nursing, cleaning, driving, work with the general public',
};
const WORK_PAGE = { Saturn: 'CA 59', Jupiter: 'CA 63', Mars: 'CA 67', Sun: 'CA 71', Venus: 'CA 74', Mercury: 'CA 78', Moon: 'CA 81' };
/** Hair of Mars by the element of its sign (CA 85). */
const MARS_HAIR = ['reddish', 'brown', 'reddish', 'fair'];
/** Aquarius is fair unless Saturn, its ruler, is in Capricorn or Aquarius; then the hair is dark (CA 99). */
const signLook = (c, s) => (s === 10 && [9, 10].includes(c.planets.Saturn.sign) ? { ...SIGN_LOOK[s], hair: 'dark', skin: 'ruddy', more: 'solidly built, uneven teeth' } : SIGN_LOOK[s]);
const planetLook = (c, p) => {
  const x = c.planets[p], own = { ...PLANET_LOOK[p] };
  // Before the Sun in the morning or after it in the evening changes the height (CA 58, 63, 67, 74, 78).
  const shift = { Saturn: [-0.4, 0], Jupiter: [0, -0.8], Mars: [0.5, -0.3], Venus: [0.8, -0.3], Mercury: [-0.6, 0] }[p]; if (shift && x.oriental !== null) own.tall += shift[x.oriental ? 0 : 1];
  if (p === 'Mars') own.hair = MARS_HAIR[elementOf(x.sign)]; return own;
};
export const HAIR = { dark: 'dark hair', brown: 'brown hair', fair: 'fair hair', reddish: 'reddish or sandy hair' }, SKIN = { dark: 'darker colouring', ruddy: 'a ruddy or tanned colouring', pale: 'pale', clear: 'a clear, fair skin' }, FACE = { long: 'a long face', round: 'a round face', broad: 'a broad face' };

const strong = (p) => p.own.some((k) => ['house', 'exaltation', 'triplicity'].includes(k)) || (p.own.length > 1 && !p.debility.length), poor = (p) => p.debility.length > 0 || p.combust;
/** The words that carry the most weight: one, or those that are level. */
function most(all) { const n = new Map(); for (const [x, weight] of all) if (x) n.set(x, (n.get(x) ?? 0) + weight); const top = Math.max(...n.values()); return [...n].filter(([, v]) => v === top).map(([x]) => x); }

/**
 * Looks by the greater number of witnesses (CA 100): the sign on the cusp, the sign of its ruler, the Moon's sign and the ruler itself;
 * then the rulers of the terms the planet and the cusp stand in, which vary the picture a little (CA 389, 391; Warnock 16), and a planet
 * close to the cusp. Much latitude makes the body fuller, little makes it leaner (CA 58, 363, 391).
 */
export function looks(c, p, house = null) {
  const P = c.planets, x = P[p], cusp = house && c.houses[house].sign, w = [], add = (from, look, weight = 1) => w.push({ from, weight, ...look });
  if (house) add(`${SIGNS[cusp]} on the ${ord(house)}`, signLook(c, cusp));
  add(p, planetLook(c, p)); add(`its sign ${SIGNS[x.sign]}`, signLook(c, x.sign)); if (p !== 'Moon') add(`the Moon in ${SIGNS[P.Moon.sign]}`, signLook(c, P.Moon.sign));
  const own = x.dignity.term, at = house ? c.termAt(c.cusps[house]) : null; if (own && own !== p) add(`${own}, ruler of its term`, planetLook(c, own), 0.5); if (at && at !== p) add(`${at}, ruler of the cusp\u2019s term`, planetLook(c, at), 0.5);
  if (house) for (const q of c.houses[house].planets.filter((y) => y !== p && P[y].classical && Math.abs(norm180(P[y].lon - c.cusps[house])) <= 10)) add(`${q} near the cusp`, planetLook(c, q));
  const sum = w.reduce((s, y) => s + y.weight, 0), mean = (k) => w.reduce((s, y) => s + y[k] * y.weight, 0) / sum, off = Math.abs(x.lat), wide = p === 'Sun' ? 0 : off >= 1 ? 0.2 : off <= 0.3 ? -0.2 : 0, tall = mean('tall'), full = mean('full') + wide;
  const said = [tall > 0.5 ? 'tall' : tall > 0.2 ? 'rather tall' : tall < -0.5 ? 'short' : tall < -0.2 ? 'rather short' : 'of middle height', full > 0.5 ? 'full and solid in build' : full > 0.2 ? 'rather full in build' : full < -0.5 ? 'lean' : full < -0.2 ? 'rather lean' : 'of average build'], found = { tall, full };
  for (const [k, words] of [['face', FACE], ['hair', HAIR], ['skin', SKIN]]) { const m = most(w.map((y) => [y[k], y.weight])); found[k] = m; if (m.length === 1) said.push(words[m[0]]); else if (m.length === 2) said.push(`${words[m[0]]} or ${words[m[1]]}`); }
  // A humane, airy sign with the ruler or the Moon in the same element gives good looks and good company (CA 100).
  const fine = !!house && elementOf(cusp) === 2 && [x.sign, P.Moon.sign].some((s) => elementOf(s) === 2);
  return { text: said.join(', '), more: [...new Set([PLANET_LOOK[p].more, signLook(c, house ? cusp : x.sign).more])], from: w.map((y) => y.from), fine, found, refs: [`CA ${[...new Set([house ? SIGN_PAGE[cusp] : null, SIGN_PAGE[x.sign]].filter(Boolean))].sort((a, b) => a - b).join(', ')}, 100, 389`] };
}

/** Temper by the planet and its state, with whatever colours it: a planet in the house, or the closest one in aspect (CA 123). */
export function temper(c, p, house = null) {
  const P = c.planets, x = P[p], [good, bad, page] = TEMPER[p], first = (s) => s.split(', ').slice(0, 3).join(', '), said = strong(x) ? good : poor(x) ? bad : `between its two sides: ${first(good)}, but also ${first(bad)}`;
  const inside = house ? c.houses[house].planets.filter((q) => q !== p && P[q].classical) : [], near = c.aspects.filter((y) => y.inSign && [y.a, y.b].includes(p) && CLASSICAL.includes(y.a) && CLASSICAL.includes(y.b)).sort((a, b) => a.orb - b.orb).map((y) => ({ q: y.a === p ? y.b : y.a, aspect: y.aspect })).filter((y) => !inside.includes(y.q))[0];
  const tone = (q, hard) => first(TEMPER[q][hard || poor(P[q]) ? 1 : 0]), colour = [...inside.slice(0, 2).map((q) => `${q} in the ${ord(house)} adds: ${tone(q, false)}`), ...(near ? [`${near.q} by ${near.aspect} adds: ${tone(near.q, HARD.includes(near.aspect))}`] : [])];
  const man = PLANET_NATURE[p].gender === 'M', nerve = p !== 'Mercury' && man ? (isMasculine(x.sign) ? 'more daring, a masculine planet in a masculine sign' : 'less daring, a masculine planet in a feminine sign') : null;
  return { text: said, state: strong(x) ? 'strong' : poor(x) ? 'weak' : 'middling', colour, nerve, civil: inGroup('humane', house ? c.houses[house].sign : x.sign), refs: [page, 'CA 88 to 90, 123'] };
}

/** Age by the greater number of ways (CA 337 to 338, 362). The quarters are those of the sky itself, before the five-degree rule. */
export function age(c, p) {
  const P = c.planets, x = P[p], young = [], old = [], quarter = 3 - Math.floor((x.raw - 1) / 3), phase = norm360(P.Moon.lon - P.Sun.lon), asp = c.aspects.filter((y) => y.inSign && [y.a, y.b].includes(p)).map((y) => (y.a === p ? y.b : y.a));
  if (p === 'Saturn') old.push('Saturn itself'); else if (['Venus', 'Mercury'].includes(p)) young.push(`${p} itself`); else if (p === 'Moon') (phase < 180 ? young : old).push(`the Moon in her ${phase < 90 ? 'first' : phase < 180 ? 'second' : phase < 270 ? 'third' : 'last'} quarter`);
  if (x.oriental !== null) (x.oriental ? young : old).push(x.oriental ? 'it rises before the Sun' : 'it sets after the Sun');
  if (x.degree < 10) young.push('the first ten degrees of its sign'); else if (x.degree >= 29) old.push('the last degree of its sign');
  if (quarter === 0) young.push('the quarter from the Ascendant to the Midheaven'); else if (quarter === 3) old.push('the quarter from the 4th to the Ascendant');
  if (x.retrograde) old.push('it is retrograde'); if (p !== 'Saturn' && (RULER[x.sign] === 'Saturn' || asp.includes('Saturn'))) old.push(RULER[x.sign] === 'Saturn' ? 'it is in a sign of Saturn' : 'Saturn is in aspect with it');
  if (p !== 'Venus' && c.aspects.some((y) => y.inSign && y.aspect === 'conjunction' && [y.a, y.b].includes(p) && [y.a, y.b].includes('Venus'))) young.push('Venus is with it');
  const d = young.length - old.length, word = d >= 3 ? 'young' : d >= 1 ? 'on the younger side' : d <= -3 ? 'old' : d <= -1 ? 'on the older side' : 'in middle life';
  // Saturn, Jupiter and Mars by how far the Sun has left them behind, the Moon by how far she has left the Sun (CA 337).
  const gone = ['Saturn', 'Jupiter', 'Mars'].includes(p) ? norm360(P.Sun.lon - x.lon) : p === 'Moon' ? phase : null, years = gone === null ? null : gone < 90 ? 18 : gone < 180 ? 36 : gone < 270 ? 45 : 72;
  return { word, young, old, years };
}
/** One line for the age. */
export const ageLine = (a) => `${a.word} (${[a.young.length ? `younger: ${a.young.join(', ')}` : null, a.old.length ? `older: ${a.old.join(', ')}` : null].filter(Boolean).join('; ') || 'nothing leans either way'})${a.years ? `; by its distance from the Sun toward ${a.years}` : ''}`;

/** Lines on one person: what they look like, what they are like, and for anyone but the asker their work and age. */
export function portrait(c, p, house, row, { who, brief = false }) {
  const L = looks(c, p, house), T = temper(c, p, house), name = who.startsWith('The ') ? low(who) : who;
  row(`${who}, by ${SIGNS[c.houses[house].sign]} on the ${ord(house)} and ${p} in ${SIGNS[c.planets[p].sign]}: ${L.text}${L.fine ? ', good-looking and good company' : ''}. Details: ${L.more.join('; ')}${brief ? '. Where this fits the person asking, the chart fits them too; where it does not, trust it a little less' : ''}`, ...L.refs, ...(brief ? ['CA 122 to 123', 'Warnock 16'] : ['Warnock 16']));
  row(`Temper of ${name}, by ${p}, which is ${T.state} here: ${T.text}${T.colour.length ? `. ${T.colour.join('. ')}` : ''}${T.nerve ? `. ${cap(T.nerve)}` : ''}${T.civil ? '. A humane sign: civil and easy to talk to' : ''}`, ...T.refs);
  if (!brief) row(`Work and age of ${name}: ${WORK[p]}. Age: ${ageLine(age(c, p))}`, `${WORK_PAGE[p]}, 337 to 338, 362`);
}

// ---------- when something was taken ----------
/** Lilly's list by the house in which the ruler of the 7th stands (CA 344 to 345). */
const BY_HOUSE = [null,
  'someone of the household or who uses the house, the last one to be suspected, and who will hardly admit it', 'someone of the household or an acquaintance; money can get it back', 'a relative, a brother or sister, a neighbour often seen, or a messenger',
  'a parent or an old person, or someone who works on the house or land', 'a child, the child of a relative, or a close friend', 'a worker or pupil, an uncle or aunt, or someone ill or unsteady',
  'a partner, or a buyer or seller, though Lilly wants this one taken with care', 'a stranger who seems to belong there: someone who comes by for odd jobs, or an open enemy; it comes back only through kind words or fear', 'someone honest-looking, a student, cleric or traveller, already out of the area',
  'someone well off who has no need of it; Lilly always found a person who lodged in or used the house at the time', 'a friend, or someone known through a service done and trusted; it can come back through them', 'a stranger, envious and poor, who has moved about a good deal'];
/** The same in the 7th, when it stands in a feminine sign. */
const ENEMY = 'an open enemy over something that happened before, who lives some way off and still has it; hard to recover, and Lilly wants this one taken with care';
const FAMILY = { Sun: 'a father or the head of the house', Moon: 'a mother or the lady of the house', Venus: 'a wife or another woman', Saturn: 'an employee, or a stranger who was there by chance', Mars: 'a son, brother or other kinsman', Mercury: 'a youth or a close friend' };
const HOW = { Mars: 'by force', Venus: 'under a show of affection', Mercury: 'by cunning and smooth talk' };
/** Colours, alone and mixed (CA 82, 86, 340). */
const COLOUR = { Saturn: 'black', Jupiter: 'green or ash-grey', Mars: 'red', Sun: 'sandy or saffron yellow', Venus: 'white', Mercury: 'blue-grey', Moon: 'white or pale yellow' };
const MIX = { 'Saturn Jupiter': 'dark green, or dark with spots', 'Saturn Mars': 'dark brown', 'Saturn Sun': 'black with a shining yellow', 'Saturn Venus': 'whitish grey', 'Saturn Mercury': 'black or bluish', 'Saturn Moon': 'deep grey or russet', 'Jupiter Mars': 'light brown with some spots', 'Jupiter Sun': 'a bright, shining red', 'Jupiter Venus': 'greenish grey', 'Jupiter Mercury': 'spotted green', 'Jupiter Moon': 'bright green', 'Mars Sun': 'a deep, shining red', 'Mars Venus': 'light red or crimson', 'Mars Mercury': 'red or reddish brown', 'Mars Moon': 'light brown or light red' };
const HOUSE_COLOUR = [null, 'white', 'green', 'red and yellow', 'red', 'black and white or honey', 'black', 'deep black', 'green and black', 'green and white', 'red and white', 'saffron or yellow', 'green'];
/** Where the thing is inside a house, by the planet in the 4th or its ruler (CA 353). */
const CORNER = { Saturn: 'somewhere dark, dirty or deep where nobody goes', Jupiter: 'among wood, bushes or thorns', Mars: 'a kitchen, a workshop or near a fire', Sun: 'the main room, or where the head of the house sits', Venus: 'where a woman sits, a bed or among clothes', Mercury: 'among pictures, carving, books or food stores', Moon: 'a well, tank or washing place' };

/**
 * The planet that stands for whoever took it: one with no dignity of its own in an angle, the Ascendant first, then the 10th, 7th and
 * 4th, last the 2nd, and nearest its cusp (CA 331, 394 to 396); else the ruler of the 7th, which Lilly himself prefers, the ruler of
 * the hour, or the planet the Moon goes to.
 * The rulers of the asker and of the thing are left out. `house` is the house of the one who lost it: the 2nd and the 7th are counted
 * from it, the angles are those of the sky. Returns { planet, why, angle, others }.
 */
export function whoTook(c, { asker, thing, house = 1 }) {
  const P = c.planets, h = (n) => ((house + n - 2) % 12) + 1, gap = (p, n) => Math.abs(norm180(P[p].lon - c.cusps[n])), free = (p) => p && p !== asker && p !== thing;
  const found = [...new Set([1, 10, 7, 4, h(2)])].flatMap((n) => c.houses[n].planets.filter((p) => P[p].classical && P[p].peregrine && free(p)).sort((a, b) => gap(a, n) - gap(b, n)).map((p) => ({ p, n })));
  const seventh = c.houses[h(7)].ruler, hour = c.hour?.ruler ?? null, goes = c.moon.next?.b ?? null, planet = found[0]?.p ?? [seventh, hour, goes].find(free) ?? seventh;
  return { planet, why: found.length ? 'angle' : planet === seventh ? 'seventh' : planet === hour ? 'hour' : 'moon', angle: found[0]?.n ?? null, others: found.slice(1), seventh, hour, h };
}

/** Man or woman, by the greater number (CA 338 to 339, 362, 396): { man, woman, both }. */
export function sexOf(c, p, seventh = c.houses[7].ruler) {
  const P = c.planets, x = P[p], hour = c.hour?.ruler, G = (q) => { if (q !== 'Mercury') return PLANET_NATURE[q].gender === 'M'; const near = c.aspects.filter((y) => y.inSign && [y.a, y.b].includes('Mercury') && CLASSICAL.includes(y.a) && CLASSICAL.includes(y.b)).sort((a, b) => a.orb - b.orb)[0], by = near && (near.a === 'Mercury' ? near.b : near.a); return by ? PLANET_NATURE[by].gender === 'M' : isMasculine(P.Mercury.sign); };
  const rises = isMasculine(c.houses[1].sign), next = c.moon.next?.b, votes = [G(p)]; let both = false;
  if (hour) { if (rises === G(hour)) votes.push(rises); else both = true; const three = [hour, seventh, RULER[P[seventh].sign]].map(G); if (three.every((y) => y === three[0])) votes.push(three[0]); }
  if (G(p) === isMasculine(P.Moon.sign)) votes.push(G(p)); if (isMasculine(c.houses[1].sign) === isMasculine(c.houses[10].sign)) votes.push(rises);
  if (next && next !== p) { const two = [RULER[P.Moon.sign], next].map(G); if (two[0] === two[1]) votes.push(two[0]); }
  if (x.oriental !== null) { const place = [1, 12, 11, 7, 6, 5].includes(x.house); if (place === x.oriental) votes.push(place); }
  return { man: votes.filter(Boolean).length, woman: votes.filter((y) => !y).length, both };
}

/** One or more (CA 339, 361): the signs for each. */
export function howMany(c, p, others = []) {
  const P = c.planets, s = P[p].sign, M = P.Moon, more = [], one = [], angular = (q) => P[q].angularity === 'angular';
  if (others.length) more.push('several planets without dignity are in angles'); if (inGroup('fertile', s) || inGroup('doubleBodied', s)) more.push(`${p} is in ${SIGNS[s]}, a ${inGroup('fertile', s) ? 'fruitful' : 'double-bodied'} sign`);
  if (M.house === 4 && modeOf(M.sign) === 'common') more.push('the Moon is in the 4th in a common sign'); if (M.house === 1 && inGroup('doubleBodied', M.sign)) more.push('the Moon is in the Ascendant in a double-bodied sign'); if (modeOf(c.houses[1].sign) === 'movable') more.push('movable signs are on the 1st and 7th');
  if (angular('Sun') && angular('Moon') && ![null, 'conjunction'].includes(sight(P.Sun.sign, M.sign))) more.push('the Sun and Moon see each other from angles');
  if (modeOf(c.houses[1].sign) === 'fixed') one.push('fixed signs are on the 1st and 7th'); if (modeOf(s) === 'fixed' && !inGroup('fertile', s)) one.push(`${p} is in a fixed sign`); if ([0, 1, 6, 9].includes(s)) one.push(`${p} is in a sign of few children`); if ([1, 7, 10].includes(M.house) && modeOf(M.sign) === 'fixed') one.push('the Moon is in an angle in a fixed sign');
  const long = [...new Set([p, 'Moon'])].filter((q) => inGroup('longAscension', P[q].sign)); if (long.length) one.push(`${list(long)} ${long.length > 1 ? 'are in signs' : 'is in a sign'} of long ascension`); return { more, one };
}

/** The lines for something stolen. `taker` comes from whoTook. */
export function thief(c, taker, { asker, thing, role }, row) {
  const { planet: p, why, angle, others, seventh, hour, h } = taker, P = c.planets, x = P[p], S = P[seventh], M = P.Moon, a = P[asker], asc = c.houses[h(1)].sign, between = (q, r) => c.aspects.find((y) => y.inSign && [y.a, y.b].includes(q) && [y.a, y.b].includes(r)), nth = (n) => ((n - h(1) + 12) % 12) + 1;
  row('Lilly could not bear questions about thefts and wrote these rules down for those who came after him. They describe a planet and prove nothing against a real person: accuse nobody on the strength of them', 'CA 394');
  const joined = c.aspects.filter((y) => y.inSign && y.aspect === 'conjunction' && [y.a, y.b].includes(thing) && CLASSICAL.includes(y.a) && CLASSICAL.includes(y.b)).map((y) => (y.a === thing ? y.b : y.a)).filter((q) => q !== asker && q !== p), part = (q) => { const y = between(p, q)?.aspect; return !y ? 'on their own account' : HARD.includes(y) ? `not in league with the first, by the ${y}` : `in league with the first, by the ${y}`; };
  row(`${why === 'angle' ? `Whoever took it is shown by ${role(p)}: it has no dignity of its own and stands in the ${ord(angle)}${p === seventh ? `, and it rules the ${ord(h(7))}` : ''}` : why === 'seventh' ? `No planet without dignity is in an angle or the ${ord(h(2))}, so whoever took it is shown by ${role(p)}, ruler of the ${ord(h(7))}${p === thing || p === asker ? `, although it stands for ${p === thing ? 'the thing' : 'the owner'} as well` : ''}` : `No planet without dignity is in an angle or the ${ord(h(2))}, and ${seventh}, ruler of the ${ord(h(7))}, already stands for ${seventh === asker ? 'the owner' : 'the thing'}, so whoever took it is shown by ${role(p)}, ${why === 'hour' ? 'ruler of the hour' : 'the planet the Moon goes to next'}`}${others.length ? `. Also possible: ${others.map((y) => `${y.p} in the ${ord(y.n)}, ${part(y.p)}`).join('; ')}` : ''}${why !== 'hour' && hour && hour !== p ? `. Ruler of the hour, the older choice: ${hour}` : hour === p && why !== 'hour' ? '. It rules the hour too, which makes it surer' : ''}${joined.length ? `. Frawley would look first at what is joined to ${thing}, the thing itself: ${list(joined)}` : ''}`, 'CA 331, 394 to 396', ...(joined.length ? ['Frawley 128 to 129'] : []));
  const L = looks(c, p), T = temper(c, p), A = age(c, p), off = x.lat, wet = elementOf(x.sign) === 3 && elementOf(P[thing].sign) === 3; row(`Looks: ${L.text}; ${L.more[0]}${Math.abs(off) < 0.1 ? '' : off < 0 ? '; quick on their feet' : '; slow in their movements'}. Temper: ${T.text}. Work: ${WORK[p]}${wet ? `; ${p} and ${thing} are both in water signs: someone who lives or works by water` : ''}`, `CA ${SIGN_PAGE[x.sign]}, 100, 363`, WORK_PAGE[p], ...(wet ? ['CA 397 to 398'] : []));
  const sex = sexOf(c, p, seventh), num = howMany(c, p, others), fall = c.houses[h(7)].degree; row(`Age: ${ageLine(A)}. Two counts in years, which often disagree: ${nth(x.house) * 5} at five for each house, ${Math.round(fall * 2)} at two for each degree on the ${ord(h(7))}. Lilly goes by what most of the ways say`, 'CA 336 to 338, 362');
  row(`${sex.man > sex.woman ? 'A man' : sex.woman > sex.man ? 'A woman' : 'Man or woman is not settled'}, ${Math.max(sex.man, sex.woman)} signs to ${Math.min(sex.man, sex.woman)}${sex.both ? '; the rising sign and the ruler of the hour differ, which Lilly also reads as a man and a woman together' : ''}. ${num.more.length > num.one.length ? 'More than one' : num.one.length > num.more.length ? 'One alone' : 'One or several is not settled'}${num.more.length ? `; for several: ${num.more.join(', ')}` : ''}${num.one.length ? `; for one: ${num.one.join(', ')}` : ''}`, 'CA 338 to 339, 361 to 362, 396');
  const sees = ['Sun', 'Moon'].filter((q) => sight(P[q].sign, asc)), home = ['Sun', 'Moon'].filter((q) => P[q].dignity.house === q), kin = EXALTATION[asc] === p, six = c.houses[h(6)].ruler, near = [sees.length === 2 || home.length === 2 ? `the Sun and Moon both ${sees.length === 2 ? 'see the Ascendant' : 'are in their own signs'}: one of the household` : sees.length ? `the ${sees[0]} sees the Ascendant: no stranger` : null, seventh !== asker && nth(S.house) === 1 ? `${seventh}, ruler of the ${ord(h(7))}, is in the ${ord(h(1))}: one of the household` : null, kin ? `${p} is exalted in the Ascendant: a relative or very close` : null, six !== thing && six !== asker && P[six].house === h(2) ? `${six}, ruler of the ${ord(h(6))}, is in the ${ord(h(2))}: an employee or helper` : null, [3, 4].includes(nth(a.house)) ? `${asker} is in the ${ord(a.house)}: someone who works in their own home, which Lilly often proved true` : null, Math.abs(norm180(P.Sun.lon - c.cusps[h(1)] - 180)) <= 8 ? 'the Sun is opposite the Ascendant: a neighbour across the way' : null].filter(Boolean), far = [[3, 9].includes(((S.house - h(7) + 12) % 12) + 1) ? `${seventh}, ruler of the ${ord(h(7))}, is in the ${ord(((S.house - h(7) + 12) % 12) + 1)} from its own house: a stranger` : null].filter(Boolean);
  const beside = c.aspects.filter((y) => y.inSign && y.aspect === 'conjunction' && y.orb <= 8 && [y.a, y.b].includes(p) && CLASSICAL.includes(y.a) && CLASSICAL.includes(y.b)).map((y) => (y.a === p ? y.b : y.a)).filter((q) => q !== asker && q !== 'Sun')[0], through = beside && c.houses.slice(1).filter((y) => y.ruler === beside).map((y) => nth(y.number));
  row(`Known or a stranger: ${[...near, ...far].join('; ') || 'nothing decides it, as neither the Sun nor the Moon sees the Ascendant, which would mark one of the household'}${near.length && FAMILY[p] ? `. If one of the household, ${p} points to ${FAMILY[p]}` : ''}${through?.length ? `. ${p} is joined to ${beside}, ruler of the ${list(through.map(ord))}: someone tied to that (${through.map((n) => HOUSE_MEANING[n]).join('; ')})` : ''}. By the ruler of the ${ord(h(7))}, ${seventh} in the ${ord(S.house)}: ${nth(S.house) === 7 && !isMasculine(S.sign) ? ENEMY : BY_HOUSE[nth(S.house)]}`, `CA 343 to 345, 361, 364${through?.length ? ', 396' : ''}`);
  const goes = P[neighbours(c, p).next?.with], lead = weigh(M) > weigh(x) ? 'Moon' : p, way = P[lead], gone = [x.degree >= 27 && !x.retrograde ? 'it is leaving its sign' : null, x.combust && !x.towardSun ? 'it is coming away from the Sun' : null, goes && [3, 9].includes(nth(goes.house)) ? `it goes to ${goes.name} in the ${ord(goes.house)}` : null].filter(Boolean), apart = Math.abs(norm180(x.lon - a.lon)), quick = [x.swift, modeOf(x.sign) === 'movable', inGroup('shortAscension', x.sign)].filter(Boolean).length;
  row(`Where they are: ${p} is ${{ angular: 'in an angle: still in the town', succedent: 'in a succedent house: not far off', cadent: 'in a cadent house: gone far' }[x.angularity]}${S.house === h(7) ? `; ${seventh}, ruler of the ${ord(h(7))}, is in its own house: hidden at home and not daring to be seen` : S.angularity === 'angular' ? `; ${seventh}, ruler of the ${ord(h(7))}, is ${strong(S) ? 'strong' : 'weak'} in an angle: ${strong(S) ? 'not yet out of the town' : 'leaving, or gone already'}` : ''}${gone.length ? `; on the move, since ${list(gone)}` : ''}. From ${asker}, ruler of the ${ord(h(1))}, it is ${apart.toFixed(0)}\u00B0 away: ${apart <= 30 ? 'near them' : apart <= 70 ? 'in the same town' : 'further off'}${between(p, asker)?.aspect === 'square' ? ', and by its square out of town' : ''}. Way to look, by ${lead === p ? 'the same planet' : 'the Moon'}${p === 'Moon' ? '' : ', the stronger of the two'}: ${WAY[way.sign]}, and by its house ${HOUSE_BEARING[way.house]}. Any flight is ${x.stationary ? 'uncertain, as it stands still' : quick >= 2 ? 'fast' : quick ? 'neither fast nor slow' : 'slow'}`, 'CA 345 to 348, 363 to 365, 394');
  const F = c.houses[h(4)], four = P[F.ruler], in4 = F.planets.filter((q) => P[q].classical), spot = { movable: 'high up, or in an upper room', fixed: 'in or on the ground, or in a place with one room', common: 'under cover, in a room within a room' }[modeOf(four.sign)];
  row(`Where the thing is, by ${role(F.ruler)}, ruler of the ${ord(h(4))}: ${spot}, toward the ${WAY[four.sign]}. Kind of place: ${[...new Set([...in4, ...(in4.length ? [] : [F.ruler])])].map((q) => `${CORNER[q]} (${q}${in4.includes(q) ? ` in the ${ord(h(4))}` : ''})`).join('; or ')}${P[thing].sign === four.sign && thing !== F.ruler ? `. ${thing} and ${F.ruler} are in one sign: it is still where it was, and thief and goods are together` : ''}${S.angularity === 'angular' ? `. ${seventh}, ruler of the ${ord(h(7))}, is in an angle: they meant to take everything and could not` : S.angularity === 'cadent' && P[c.houses[h(8)].ruler].angularity === 'cadent' ? `. The rulers of the ${ord(h(7))} and ${ord(h(8))} are both cadent: they did not get away with it and do not have it` : ''}`, 'CA 350 to 353');
  const sun = p === 'Sun' ? null : between(p, 'Sun')?.aspect, cadent = CLASSICAL.filter((q) => P[q].angularity === 'cadent').length, own = p === asker ? null : between(p, asker)?.aspect, first = [!S.debility.length && !S.combust && !['Saturn', 'Mars'].some((m) => m !== seventh && HARD.concat('conjunction').includes(between(seventh, m)?.aspect)) ? 'the ruler of the 7th is free of harm' : null, p === 'Jupiter' && !others.length ? 'Jupiter alone stands for them' : null].filter(Boolean), again = [neighbours(c, seventh).last?.with === 'Mars' ? 'the ruler of the 7th has just left Mars' : null, P.Saturn.oriental ? 'Saturn rises before the Sun' : null].filter(Boolean);
  row(`${HOW[p] ? `It was done ${HOW[p]}. ` : ''}${first.length ? `A first offence, since ${list(first)}${again.length ? `; against that, ${list(again)}` : ''}` : again.length ? `Not the first offence, since ${list(again)}` : 'Nothing tells whether it was a first offence'}. ${cadent > 3 || ['conjunction', ...HARD].includes(sun) ? `They become known: ${[cadent > 3 ? 'most planets are cadent' : null, ['conjunction', ...HARD].includes(sun) ? `the Sun is in ${sun} with ${p}` : null].filter(Boolean).join(' and ')}` : sun === 'sextile' ? 'They are suspected but not openly known: the Sun is in sextile' : 'Neither the Sun nor the cadent houses bring them to light'}. ${HARD.includes(own) ? `They are already suspected, by the ${own} to ${asker}` : own === 'conjunction' ? `${p} is with ${asker}: they are close to the person asking` : own ? `They are not suspected, by the ${own} to ${asker}` : `${p} has no aspect with ${asker}, so nothing is shown about suspicion`}`, 'CA 347, 360 to 361');
  const host = RULER[x.sign], pair = [p, host].sort((q, r) => CLASSICAL_ORDER.indexOf(q) - CLASSICAL_ORDER.indexOf(r)).join(' '); row(`Clothes by Lilly\u2019s colours: ${host === p ? COLOUR[p] : MIX[pair] ?? `${COLOUR[p]} and ${COLOUR[host]}`}, and something ${HOUSE_COLOUR[nth(x.house)]} by its house`, 'CA 50 to 56, 82, 86, 340');
}
const CLASSICAL_ORDER = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'], weigh = (p) => p.score.total;
