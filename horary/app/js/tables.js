// Fixed tables used by the chart engine. Page references: "CA" = William Lilly, Christian
// Astrology (printed page); Frawley, Warnock and Houlding pages are the PDF or printed pages
// of the attached books, as noted in SOURCES (js/schools.js).

export const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const SIGN_GLYPHS = ['\u2648', '\u2649', '\u264A', '\u264B', '\u264C', '\u264D', '\u264E', '\u264F', '\u2650', '\u2651', '\u2652', '\u2653'].map((g) => g + '\uFE0E');

export const CLASSICAL = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
export const OUTER = ['Uranus', 'Neptune', 'Pluto'];
export const GLYPHS = {
  Sun: '\u2609', Moon: '\u263D', Mercury: '\u263F', Venus: '\u2640', Mars: '\u2642', Jupiter: '\u2643', Saturn: '\u2644',
  Uranus: '\u2645', Neptune: '\u2646', Pluto: '\u2647', NorthNode: '\u260A', SouthNode: '\u260B', Fortune: '\u2297',
};

/** Slowest to fastest. Used for "which planet applies to which" and for planetary hours. */
export const CHALDEAN = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon'];

export const RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
export const EXALTATION = ['Sun', 'Moon', null, 'Jupiter', null, 'Mercury', 'Saturn', null, null, 'Mars', null, 'Venus']; // CA 104
export const EXALTATION_DEGREE = { Sun: 19, Moon: 3, Jupiter: 15, Mercury: 15, Saturn: 21, Mars: 28, Venus: 27 };

// Triplicity rulers by element (fire, earth, air, water): [day, night, participating].
export const TRIPLICITY = {
  lilly: [['Sun', 'Jupiter'], ['Venus', 'Moon'], ['Saturn', 'Mercury'], ['Mars', 'Mars']], // CA 104
  dorothean: [['Sun', 'Jupiter', 'Saturn'], ['Venus', 'Moon', 'Mars'], ['Saturn', 'Mercury', 'Jupiter'], ['Venus', 'Mars', 'Moon']], // Warnock's practice
};

// [ruler, end degree] in each sign; a planet is in the term whose end degree exceeds its own.
const T = (s) => s.split(' ').map((x) => [ABBR[x.slice(0, 2)], Number(x.slice(2))]);
const ABBR = { Su: 'Sun', Mo: 'Moon', Me: 'Mercury', Ve: 'Venus', Ma: 'Mars', Ju: 'Jupiter', Sa: 'Saturn' };
export const TERMS = {
  lilly: [ // CA 104 (source PDF page 128), checked against Houlding's printed table
    'Ju6 Ve14 Me21 Ma26 Sa30', 'Ve8 Me15 Ju22 Sa26 Ma30', 'Me7 Ju14 Ve21 Sa25 Ma30', 'Ma6 Ju13 Me20 Ve27 Sa30',
    'Sa6 Me13 Ve19 Ju25 Ma30', 'Me7 Ve13 Ju18 Sa24 Ma30', 'Sa6 Ve11 Ju19 Me24 Ma30', 'Ma6 Ju14 Ve21 Me27 Sa30',
    'Ju8 Ve14 Me19 Sa25 Ma30', 'Ve6 Me12 Ju19 Ma25 Sa30', 'Sa6 Me12 Ve20 Ju25 Ma30', 'Ve8 Ju14 Me20 Ma26 Sa30',
  ].map(T),
  egyptian: [ // general knowledge, not in the attached books; only offered as an option
    'Ju6 Ve12 Me20 Ma25 Sa30', 'Ve8 Me14 Ju22 Sa27 Ma30', 'Me6 Ju12 Ve17 Ma24 Sa30', 'Ma7 Ve13 Me19 Ju26 Sa30',
    'Ju6 Ve11 Sa18 Me24 Ma30', 'Me7 Ve17 Ju21 Ma28 Sa30', 'Sa6 Me14 Ju21 Ve28 Ma30', 'Ma7 Ve11 Me19 Ju24 Sa30',
    'Ju12 Ve17 Me21 Sa26 Ma30', 'Me7 Ju14 Ve22 Sa26 Ma30', 'Me7 Ve13 Ju20 Ma25 Sa30', 'Ve12 Ju16 Me19 Ma28 Sa30',
  ].map(T),
};
export const FACES = ['Ma Su Ve', 'Me Mo Sa', 'Ju Ma Su', 'Ve Me Mo', 'Sa Ju Ma', 'Su Ve Me', 'Mo Sa Ju', 'Ma Su Ve', 'Me Mo Sa', 'Ju Ma Su', 'Ve Me Mo', 'Sa Ju Ma']
  .map((s) => s.split(' ').map((x) => ABBR[x])); // CA 104

// Full orbs in degrees; two planets are in orb within the sum of their half-orbs (CA 107).
export const ORBS = {
  lillyWide: { Saturn: 10, Jupiter: 12, Mars: 7.5, Sun: 17, Venus: 8, Mercury: 7, Moon: 12.5 },
  lillyNarrow: { Saturn: 9, Jupiter: 9, Mars: 7, Sun: 15, Venus: 7, Mercury: 7, Moon: 12 },
};

// Mean daily motion in degrees, as Lilly gives it in each planet's chapter (CA 57 to 80).
export const MEAN_MOTION = {
  Saturn: 2 / 60 + 1 / 3600, Jupiter: 4 / 60 + 59 / 3600, Mars: 31 / 60 + 27 / 3600, Sun: 59 / 60 + 8 / 3600,
  Venus: 59 / 60 + 8 / 3600, Mercury: 59 / 60 + 8 / 3600, Moon: 13 + 10 / 60 + 36 / 3600,
};

export const ASPECTS = [
  { name: 'conjunction', angle: 0, glyph: '\u260C' }, { name: 'sextile', angle: 60, glyph: '\u26B9' },
  { name: 'square', angle: 90, glyph: '\u25A1' }, { name: 'trine', angle: 120, glyph: '\u25B3' },
  { name: 'opposition', angle: 180, glyph: '\u260D' },
];

export const ELEMENT = ['fire', 'earth', 'air', 'water'];
export const MODE = ['movable', 'fixed', 'common'];
export const elementOf = (sign) => sign % 4;
export const modeOf = (sign) => MODE[sign % 3];
export const isMasculine = (sign) => sign % 2 === 0;

export const PLANET_NATURE = {
  Saturn: { heat: 'cold', moist: 'dry', sect: 'day', gender: 'M', kind: 'malefic' },
  Jupiter: { heat: 'hot', moist: 'moist', sect: 'day', gender: 'M', kind: 'benefic' },
  Mars: { heat: 'hot', moist: 'dry', sect: 'night', gender: 'M', kind: 'malefic' },
  Sun: { heat: 'hot', moist: 'dry', sect: 'day', gender: 'M', kind: 'neutral' },
  Venus: { heat: 'cold', moist: 'moist', sect: 'night', gender: 'F', kind: 'benefic' },
  Mercury: { heat: 'cold', moist: 'dry', sect: null, gender: null, kind: 'neutral' },
  Moon: { heat: 'cold', moist: 'moist', sect: 'night', gender: 'F', kind: 'neutral' },
};

/** Descriptive sign groups used in judgement. Barren/fertile: Houlding 126, 131; Frawley 72, 136. */
export const SIGN_GROUPS = {
  fertile: [3, 7, 11], barren: [2, 4, 5], mute: [3, 7, 11], bestial: [0, 1, 4, 8, 9], humane: [2, 5, 6, 10],
  doubleBodied: [2, 5, 8, 11], shortAscension: [9, 10, 11, 0, 1, 2], longAscension: [3, 4, 5, 6, 7, 8],
};
export const inGroup = (group, sign) => SIGN_GROUPS[group].includes(sign);

export const HOUSE_ANGULARITY = [null, 'angular', 'succedent', 'cadent', 'angular', 'succedent', 'cadent', 'angular', 'succedent', 'cadent', 'angular', 'succedent', 'cadent'];
export const HOUSE_JOY = { Mercury: 1, Moon: 3, Venus: 5, Mars: 6, Sun: 9, Jupiter: 11, Saturn: 12 }; // Houlding xxiv, 133

// Lilly's table of accidental fortitudes and debilities (CA 115).
export const HOUSE_SCORE = { 1: 5, 10: 5, 7: 4, 4: 4, 11: 4, 2: 3, 5: 3, 9: 2, 3: 1, 12: -5, 8: -2, 6: -2 };

// Stars the attached books actually use come first; the rest are the customary bright or
// ecliptic stars, whose natures here are general knowledge rather than book citations.
export const STARS = [
  { id: 'Regulus', nature: 'Mars, Jupiter', tone: 1, orb: 6, book: 'CA 115, 179 (+6, within 6 degrees)' },
  { id: 'Spica', nature: 'Venus, Mars', tone: 1, orb: 5, book: 'CA 115, 179 (+5, within 5 degrees)' },
  { id: 'Algol', nature: 'Saturn, Jupiter', tone: -1, orb: 5, book: 'CA 115 (-5, within 5 degrees); Warnock 44 to 96' },
  { id: 'Alcyone', nature: 'Moon, Mars', tone: -1, orb: 1.5, book: 'Warnock 44 to 96' },
  { id: 'Antares', nature: 'Mars, Jupiter', tone: -1, orb: 1.5, book: 'named by Lilly' },
  { id: 'Zuben Elgenubi', nature: 'Saturn, Mars', tone: -1, orb: 1.5, book: 'Warnock 44 to 96' },
  { id: 'Acumen', nature: 'Mars, Moon', tone: -1, orb: 1.5, book: 'Warnock 44 to 96' },
  { id: 'Aculeus', nature: 'Mars, Moon', tone: -1, orb: 1.5 },
  { id: 'Aldebaran', nature: 'Mars', tone: 0, orb: 1.5 }, { id: 'Rigel', nature: 'Jupiter, Saturn', tone: 1, orb: 1.5 },
  { id: 'Bellatrix', nature: 'Mars, Mercury', tone: 0, orb: 1.5 }, { id: 'Capella', nature: 'Mars, Mercury', tone: 1, orb: 1.5 },
  { id: 'Betelgeuse', nature: 'Mars, Mercury', tone: 1, orb: 1.5 }, { id: 'Sirius', nature: 'Jupiter, Mars', tone: 1, orb: 1.5 },
  { id: 'Castor', nature: 'Mercury', tone: 0, orb: 1.5 }, { id: 'Pollux', nature: 'Mars', tone: -1, orb: 1.5 },
  { id: 'Procyon', nature: 'Mercury, Mars', tone: 0, orb: 1.5 }, { id: 'Praesepe Cluster', nature: 'Mars, Moon', tone: -1, orb: 1.5 },
  { id: 'Asellus Borealis', nature: 'Mars, Sun', tone: -1, orb: 1.5 }, { id: 'Asellus Australis', nature: 'Mars, Sun', tone: -1, orb: 1.5 },
  { id: 'Alphard', nature: 'Saturn, Venus', tone: -1, orb: 1.5 }, { id: 'Zosma', nature: 'Saturn, Venus', tone: -1, orb: 1.5 },
  { id: 'Denebola', nature: 'Saturn, Venus', tone: -1, orb: 1.5 }, { id: 'Vindemiatrix', nature: 'Saturn, Mercury', tone: -1, orb: 1.5 },
  { id: 'Algorab', nature: 'Mars, Saturn', tone: -1, orb: 1.5 }, { id: 'Arcturus', nature: 'Mars, Jupiter', tone: 1, orb: 1.5 },
  { id: 'Alphecca', nature: 'Venus, Mercury', tone: 1, orb: 1.5 }, { id: 'Zuben Eschamali', nature: 'Jupiter, Mercury', tone: 1, orb: 1.5 },
  { id: 'Unukalhai', nature: 'Saturn, Mars', tone: -1, orb: 1.5 }, { id: 'Ras Alhague', nature: 'Saturn, Venus', tone: -1, orb: 1.5 },
  { id: 'Lesath', nature: 'Mercury, Mars', tone: -1, orb: 1.5 }, { id: 'Facies', nature: 'Sun, Mars', tone: -1, orb: 1.5 },
  { id: 'Vega', nature: 'Venus, Mercury', tone: 1, orb: 1.5 }, { id: 'Altair', nature: 'Mars, Jupiter', tone: 0, orb: 1.5 },
  { id: 'Deneb Algedi', nature: 'Saturn, Jupiter', tone: 0, orb: 1.5 }, { id: 'Fomalhaut', nature: 'Venus, Mercury', tone: 1, orb: 1.5 },
  { id: 'Deneb Adige', nature: 'Venus, Mercury', tone: 0, orb: 1.5 }, { id: 'Achernar', nature: 'Jupiter', tone: 1, orb: 1.5 },
  { id: 'Markab', nature: 'Mars, Mercury', tone: -1, orb: 1.5 }, { id: 'Scheat', nature: 'Mars, Mercury', tone: -1, orb: 1.5 },
  { id: 'Mirach', nature: 'Venus', tone: 1, orb: 1.5 }, { id: 'Hamal', nature: 'Mars, Saturn', tone: -1, orb: 1.5 },
  { id: 'Menkar', nature: 'Saturn', tone: -1, orb: 1.5 },
];

export const HOUSE_MEANING = [null,
  'querent; the ship; whoever the querent stands with', 'movable goods and money; lost property', 'siblings, neighbours, messages, short trips, contracts, cars',
  'father; land and buildings; the end of the matter', 'children, pregnancy, pleasure, gambling', 'illness, employees, small animals',
  'spouse, partner, opponent, the other party, the thief', "death; the other party's money; loss", 'long journeys, learning, religion, law advice',
  'career, boss, judge, honour; mother; the price; the cure', 'friends, hopes; profit of the job', 'secret enemies, prison, large animals, self-undoing',
];
