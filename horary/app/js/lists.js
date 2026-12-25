// Lilly's longer lists: what every degree of the zodiac is (CA 116 to 118), which parts of the body each planet shows in each
// sign (CA 119 to 120), and which countries and towns lie under each sign (CA 94 to 99). Copied from the attached edition and
// checked against pictures of its pages. All of it describes; none of it votes.
import { place } from './chart.js';

/** Runs of degrees in each sign: a letter, and the degree the run ends with. */
const runs = (text) => text.split('|').map((row) => row.split(' ').map((x) => [x[0], Number(x.slice(1))]));
const SEX = runs('M8 F9 M15 F22 M30|F5 M11 F17 M21 F24 M30|F5 M16 F22 M26 F30|M2 F8 M10 F12 M23 F27 M30|M5 F8 M15 F23 M30|F8 M12 F20 M30|M5 F15 M20 F27 M30|M4 F14 M17 F25 M30|M2 F5 M12 F24 M30|M11 F19 M30|M5 F15 M21 F25 M27 F30|M10 F20 M23 F28 M30');
const LIGHT = runs('D3 L8 D16 L20 V24 L29 V30|D3 L7 V12 L15 V20 L28 D30|L4 D7 L12 V16 L22 D27 V30|L12 D14 V18 S20 L28 V30|D10 S20 V25 L30|D5 L8 V10 L16 S22 V27 D30|L5 D10 L18 D21 L27 V30|D3 L8 V14 L22 S24 V29 D30|L9 D12 L19 S23 L30|D7 L10 S15 L19 D22 V25 D30|S4 L9 D13 L23 V25 D30|D6 L12 D18 L22 V25 L28 D30');
const PITTED = [[6, 11, 16, 23, 29], [5, 12, 24, 25], [2, 12, 17, 26, 30], [12, 17, 23, 26, 30], [6, 13, 15, 22, 23, 28], [8, 13, 16, 21, 22], [1, 7, 20, 30], [9, 10, 22, 23, 27], [7, 12, 15, 24, 27, 30], [7, 17, 22, 24, 29], [1, 12, 17, 22, 24, 29], [4, 9, 24, 27, 28]];
const LAME = [[], [6, 7, 8, 9, 10], [], [9, 10, 11, 12], [18, 27, 28], [], [], [19, 28], [1, 7, 8, 18, 19], [26, 27, 28, 29], [18, 19], []];
const FORTUNATE = [[19], [3, 15, 27], [11], [1, 2, 3, 4, 15], [2, 5, 7, 19], [3, 14, 20], [3, 15, 21], [7, 18, 20], [12, 20], [12, 13, 14, 20], [7, 16, 17, 20], [13, 20]];
const WORD = { M: 'masculine', F: 'feminine', L: 'light', D: 'dark', S: 'smoky', V: 'void' };

/** What Lilly's table says of the degree a longitude falls in. Degrees are counted from one: 8°20′ is in the ninth (CA 117). */
export function degreeAt(lon) {
  const { sign, degree } = place(lon), number = Math.floor(degree) + 1, of = (table) => WORD[table[sign].find(([, end]) => number <= end)[0]];
  return { sign, number, sex: of(SEX), light: of(LIGHT), pitted: PITTED[sign].includes(number), lame: LAME[sign].includes(number), fortunate: FORTUNATE[sign].includes(number) };
}

// Members of the body by planet and sign. The table follows a count: each planet has the head in its own sign, the neck in the
// next, and so on down to the feet. In 83 of its 84 places the counted member is printed. The Sun in Cancer is the one exception:
// the attached edition prints "Knees", which belongs to Taurus, where the count gives the feet. The feet are used here.
const PART = { head: 'head', neck: 'neck', throat: 'throat', eyes: 'eyes', arms: 'arms', shoulders: 'shoulders', hands: 'hands', breast: 'breast', stomach: 'stomach', heart: 'heart', back: 'back', belly: 'belly', guts: 'small intestine', bowels: 'bowels', reins: 'kidneys and loins', secrets: 'private parts', thighs: 'thighs', knees: 'knees', legs: 'lower legs', ankles: 'ankles', feet: 'feet' };
const MEMBERS = {
  Saturn: 'breast arms|heart breast|belly heart|reins belly secrets|secrets reins|thighs secrets feet|knees thighs|knees legs|legs feet|head feet|neck head|arms shoulders neck',
  Jupiter: 'neck throat heart belly|shoulders arms belly neck|breast reins secrets|heart secrets thighs|belly thighs knees|reins knees|secrets legs head eyes|thighs feet|knees head thighs|legs neck eyes knees|feet arms shoulders breast|head breast heart',
  Mars: 'belly head|reins throat|secrets arms breast|thighs breast|knees heart belly|legs belly|feet reins secrets|head secrets arms thighs|throat thighs hands feet|arms shoulders knees legs|breast legs heart|heart feet belly ankles',
  Sun: 'thighs|knees|legs ankles|feet|head|throat|shoulders arms|breast heart|heart belly|belly back|reins secrets|secrets thighs',
  Venus: 'reins feet|secrets head|thighs throat|knees shoulders arms|legs breast heart|feet stomach heart belly|head guts|throat reins secrets|shoulders arms secrets thighs|breast heart thighs|heart knees|belly legs neck throat',
  Mercury: 'secrets legs|thighs feet|knees head|legs throat eyes|feet arms shoulders throat|head breast heart|throat heart stomach belly|shoulders arms bowels back|breast reins heart secrets|stomach heart secrets|bowels thighs heart|reins knees secrets thighs',
  Moon: 'knees head|legs throat|feet shoulders arms thighs|head breast stomach|throat stomach heart|arms shoulders bowels|breast reins heart belly|stomach heart secrets belly|bowels thighs back|reins knees thighs|secrets legs ankles|thighs feet',
};
/** The parts of the body a planet shows in a sign, in the order the table names them. */
export const membersOf = (planet, sign) => MEMBERS[planet].split('|')[sign].split(' ').map((w) => PART[w]);

// Names are put into today's spelling; where the old name is not certain it is left out. Vienna and Croatia stand under two signs.
const LANDS = [
  'Germany, Swabia, Poland, Burgundy, France, England, Denmark, Upper Silesia, Judea, Syria; Florence, Capua, Naples, Ferrara, Verona, Utrecht, Marseille, Augsburg, Caesarea, Padua, Bergamo',
  'Great Poland, northern Sweden, Russia, Ireland, Switzerland, Lorraine, Campania, Persia, Cyprus, Parthia; Novgorod, Parma, Bologna, Palermo, Mantua, Siena, Brescia, Karlstadt, Nantes, Leipzig, W\u00FCrzburg',
  'Lombardy, Brabant, Flanders, the west and south-west of England, Armenia; London, Leuven, Bruges, Nuremberg, Cordoba, Mainz, Bamberg, Cesena',
  'Scotland, Zeeland, Holland, Prussia, Tunis, Algiers; Constantinople, Venice, Milan, Genoa, Amsterdam, York, Magdeburg, Wittenberg, Cadiz',
  'Italy, Bohemia, the Alps, Turkey, Sicily, Apulia; Rome, Syracuse, Cremona, Ravenna, Damascus, Prague, Linz, Koblenz, Bristol',
  'southern Greece, Croatia, the land of Athens, Mesopotamia, Africa, the south-west of France; Paris, Jerusalem, Rhodes, Lyon, Toulouse, Basel, Heidelberg, Brindisi',
  'Upper Austria, Savoy, Alsace, Livonia; Lisbon, Frankfurt, Vienna, Piacenza, Thebes, Arles, Freiburg, Speyer',
  'northern Bavaria, wooded Norway, Barbary, Fez, Catalonia; Valencia, Urbino, Friuli, Vienna, Messina, Ghent, Frankfurt on the Oder',
  'Spain, Hungary, Slavonia, Moravia, Dalmatia; Buda, Toledo, Narbonne, Cologne',
  'Thrace, Macedonia, Albania, Bulgaria, south-west Saxony, the West Indies, Styria, Orkney, Hesse; Oxford, Mechelen, Cleves, Brandenburg',
  'Tartary, Croatia, Wallachia, Muscovy, Westphalia, Piedmont, western and southern Bavaria, Media, Arabia; Hamburg, Bremen, Montferrat, Pesaro, Trento, Ingolstadt',
  'Calabria, Portugal, Normandy, northern Egypt; Alexandria, Reims, Worms, Compostela',
].map((x) => { const [lands, towns] = x.split('; ').map((y) => y.split(', ')); return { lands, towns }; });
export const landsOf = (sign) => LANDS[sign];

/** Where Lilly prints the list of each sign. */
export const LANDS_PAGE = [94, 94, 94, 95, 96, 96, 97, 97, 98, 98, 99, 99];

/** Names people use today for places that stand in the lists under another name, or in part under another sign. */
const NOW = {
  France: ['the south-west of France'], England: ['the west and south-west of England'], 'Great Britain': ['England', 'the west and south-west of England'], Britain: ['England', 'the west and south-west of England'], 'United Kingdom': ['England', 'Scotland'], UK: ['England', 'Scotland'],
  Netherlands: ['Holland', 'Zeeland'], Belgium: ['Brabant', 'Flanders'], Sweden: ['northern Sweden'], Greece: ['southern Greece'], Athens: ['the land of Athens'], Norway: ['wooded Norway'], Egypt: ['northern Egypt'], Austria: ['Upper Austria'], Morocco: ['Fez'], Algeria: ['Algiers'], Tunisia: ['Tunis'],
  Iran: ['Persia'], Iraq: ['Mesopotamia'], Istanbul: ['Constantinople'], Czechia: ['Bohemia', 'Moravia'], 'Czech Republic': ['Bohemia', 'Moravia'], Romania: ['Wallachia'], 'Saudi Arabia': ['Arabia'], Bavaria: ['northern Bavaria', 'western and southern Bavaria'], Moscow: ['Muscovy'], Budapest: ['Buda'],
};
const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036F]/g, ''), literal = (s) => plain(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const signsOf = (name) => LANDS.flatMap((x, sign) => ([...x.lands, ...x.towns].includes(name) ? [{ name, sign }] : []));
const LISTED = new Map(); for (const name of new Set([...LANDS.flatMap((x) => [...x.lands, ...x.towns]), ...Object.keys(NOW)])) LISTED.set(name, [...signsOf(name), ...(NOW[name] ?? []).flatMap(signsOf)]);
const BARE = new Map([...LISTED.keys()].map((name) => [plain(name), name])), ANY = [...BARE.keys()].sort((a, b) => b.length - a.length).map(literal).join('|');
const AFTER = /(?:^|[^\p{L}])(?:in|to|from|at|near|around|into|towards?|visit|leave|leaving|outside|via|across|between)\s+(?:the\s+)?$/iu, JOINED = /^\s*(?:,|&|\/|,?\s*(?:and|or|nor|vs\.?|versus|instead of|rather than))\s*(?:(?:in|to|from|at|near)\s+)?(?:the\s+)?$/i;
/**
 * Places of Lilly's lists named in a text, in the order they are named: [{ named, name, sign }], where `name` is how the list has it.
 * In a question a name only counts after a word such as "in" or "to", or in a row with one that does: Florence and Lorraine are also
 * people. "New York" is not York.
 */
export function placesIn(text, { question = true } = {}) {
  const rest = plain(text).replace(/\bNew\s+\p{Lu}\p{L}+/gu, (x) => ' '.repeat(x.length)), found = new Map(); let end = -1;
  for (const m of rest.matchAll(new RegExp(`(?:${ANY})(?!\\p{L})`, 'gu'))) {
    if (/\p{L}$/u.test(rest.slice(0, m.index))) continue; if (question && !AFTER.test(rest.slice(0, m.index)) && !(end >= 0 && JOINED.test(rest.slice(end, m.index)))) continue;
    end = m.index + m[0].length; const named = BARE.get(m[0]); if (!found.has(named)) found.set(named, LISTED.get(named).map((x) => ({ named, ...x })));
  }
  return [...found.values()].flat();
}
