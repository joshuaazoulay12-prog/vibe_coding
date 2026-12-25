// Reads the question's own words: what kind it is, whom it is about and what to call them, and whether it asks
// the thing the other way round. These are only first guesses: the form shows them, and the person can change them.
import { topicById, turned } from './topics.js';

const plain = (text) => String(text).replace(/[\u2018\u2019\u02BC`]/g, "'").replace(/\s+/g, ' ').trim();
/** "I want to know if my mother will recover" is a question about the mother. */
const LEAD = /^(?:(?:so|hi|hello|hey|please|ok|okay|well|and|but|now|(?:my |the )?question(?: is)?|i(?:'d| would)? (?:just |really )?(?:want|wanted|need|like|love|wish) to (?:know|ask|find out|see|understand)|i(?:'m| am) (?:wondering|asking|curious)|i wonder|(?:can|could) you (?:please )?(?:tell|show) me|(?:please )?tell me|do you (?:think|know|see))(?: (?:if|whether|about|that))?[\s,:.]+)+/i;

// ---- The people ----
// The house of each person, counted from the one who has them: siblings, cousins and neighbours 3rd (CA 52, Houlding 44, 67),
// parents and grandparents 4th (Houlding 44, 69), mother 10th (CA 210, Houlding 85), father's kin 6th (Houlding 75, CA 305 to 306),
// mother's kin 12th (Frawley 133, Houlding 91), grandchildren, the spouse's siblings, teachers and students 9th (Houlding 83),
// step-children and friends 11th (Houlding 87), staff, tenants and pets 6th (Houlding 75), horses and cattle 12th (Houlding 90),
// employers 10th (Houlding 84 to 85), the partner and anyone else 7th (Houlding 77 to 78). The rest follow by turning the
// chart (CA 125): a nephew is the child (5th) of a sibling (3rd), so the 7th; a wife's father is the 4th from the 7th, so the 10th.
const HOUSES = [
  [4, '(?:mother|mom|mum)[- ]in[- ]law'], [10, '(?:father|dad)[- ]in[- ]law|parents[- ]in[- ]law|in-?laws'], [9, '(?:brother|sister)s?[- ]in[- ]law'], [11, '(?:son|daughter)s?[- ]in[- ]law'],
  [11, 'step[- ]?(?:children|child|kids?|sons?|daughters?)'], [4, 'step[- ]?(?:father|dad)'], [10, 'step[- ]?(?:mother|mom|mum)'], [3, '(?:step|half)[- ]?(?:brother|sister|sibling)s?'],
  [9, '(?:great[- ]?)?grand[- ]?(?:children|child|kids?|sons?|daughters?|baby|babies)'], [4, '(?:great[- ]?)?grand[- ]?(?:father|mother|parent|dad|daddy|mom|mum|ma|pa)s?|granny|gran|nana|nanna|nan'],
  [12, 'maternal (?:uncle|aunt|cousin|kin|relative)s?'], [6, '(?:paternal )?(?:uncles?|aunts?|aunt(?:ie|y))'],
  [7, 'business partner|husband|wife|partner|spouse|boyfriend|girlfriend|fianc(?:\u00E9e|\u00E9|ee|e)|lover|crush|ex(?:[- ](?:husband|wife|partner|boyfriend|girlfriend|spouse))?|other half|man|nephews?|nieces?|colleagues?|co-?workers?|(?:room|flat|house)-?mates?|clients?|customers?|landlord|landlady|lawyer|solicitor|attorney|doctor|dentist|surgeon|therapist|agent|rival|opponent'],
  [10, 'mother|mommy|mom|mummy|mum|mamma|mama|boss|manager|supervisor|employer'], [4, 'father|daddy|dad|papa|parents?|folks'],
  [5, 'sons?|daughters?|children|child|kids?|baby|babies|twins|triplets|toddler|teenager|(?:little|baby|eldest|oldest|youngest) (?:girl|boy)|firstborn|little one|newborn|god(?:sons?|daughters?|child|children)'],
  [3, 'brothers?|sisters?|siblings?|cousins?|neighbou?rs?'], [11, 'best friends?|friends?|bestie|buddy|pal'],
  [9, 'teacher|professor|tutor|mentor|priest|pastor|rabbi|imam|guru|students?|pupils?'],
  [6, 'employees?|assistant|secretary|tenants?|lodger|nanny|babysitter|cleaner|housekeeper|maid|gardener|carer|caregiver|nurse|staff|dogs?|cats?|pupp(?:y|ies)|kittens?|kitty|pets?|rabbits?|bunny|hamster|guinea pig|parrot|budgie|birds?|tortoise|turtle|goats?|sheep|pigs?|chickens?'],
  [12, 'horses?|pony|ponies|mare|stallion|foal|cows?|bull|donkey|mule|camel|cattle'],
];
const KIN = HOUSES.map(([, words]) => words).join('|'), houseOf = (word) => HOUSES.find(([, words]) => new RegExp(`^(?:${words})$`, 'i').test(word))[0];
const LIKE = '(?:(?:older|younger|elder|elderly|little|big|baby|eldest|oldest|youngest|middle|only|first|second|third|late|dear|poor|sick|ill|pregnant|missing|lost|runaway|adult|grown|unborn|teenage|adopted|twin|best|close|good|old|new|former|current|estranged|beloved|own|future|\\d+[- ]year[- ]old) )*';
const MINE = new RegExp(`\\b(?:my|our) ${LIKE}(${KIN})\\b(?!-)`, 'gi'), NEXT = new RegExp(`^(?: [\\w-]+)?(?:'s|') ${LIKE}(${KIN})\\b(?!-)`, 'i');
const SIDE = /^ (?:[\w-]+ )?(?:on|from) my (mother|mom|mum|father|dad)'?s? side/i, BOTH = /^ and (?:my )?(?:dad|father|mom|mum|mother)\b/i;
/** Parents and grandparents called by name alone: "Will Grandma recover?" */
const CALLED = /(^|[^\w'])(?:(the|an?|his|her|their|your|this|that|any|every|be|become|single|another|new) )?(mom|mommy|mum|mummy|mama|mother|dad|daddy|papa|father|grandma|grandpa|granddad|grandmother|grandfather|granny|nana|auntie|aunt|uncle)\b(?!'?s? (?:in law|day|tongue|board|nature|company)|-)/gi;
const SELF = '(?:i|me|we|us)';

/** Every person named by their tie to the asker, in the order they come: { house, called, at, end, owner, first }. */
function people(text) {
  const found = [];
  for (const m of text.matchAll(MINE)) {
    let word = m[1].toLowerCase(), house = houseOf(word), called = word, end = m.index + m[0].length; const chain = [{ house, called }], side = text.slice(end).match(SIDE);
    if (side && /^(?:uncle|aunt|cousin|grand)/.test(word)) { const mother = /^m/i.test(side[1]); house = /^grand/.test(word) ? (mother ? 1 : 4) : mother ? 12 : /^cousin/.test(word) ? 6 : house; end += side[0].length; }
    if (BOTH.test(text.slice(end)) && /^(?:dad|father|mom|mum|mother)$/.test(word)) { house = 4; called = 'parents'; end += text.slice(end).match(BOTH)[0].length; }
    for (let next; (next = text.slice(end).match(NEXT));) { word = next[1].toLowerCase(); house = turned(house, houseOf(word)); called = `${called}\u2019s ${word}`; end += next[0].length; chain.push({ house, called }); }
    found.push({ house, called, at: m.index, end, first: chain[0], chain, late: /\blate \S+$/i.test(m[0]) || /^(?:great[- ]?)?grand[- ]?(?:father|mother|parent|dad|mom|mum|ma\b|pa\b)|^(?:granny|gran|nana|nanna|nan)$/.test(chain[0].called), owner: /^(?: [\w-]+)?(?:'s|')(?= )/.test(text.slice(end)) });
  }
  for (const m of text.matchAll(CALLED)) { const at = m.index + m[1].length; if (!m[2] && !found.some((x) => at >= x.at && at < x.end) && !/\bmy $/i.test(text.slice(0, at))) found.push({ house: houseOf(m[3].toLowerCase()), called: m[3].toLowerCase(), at, end: m.index + m[0].length, owner: /^(?: [\w-]+)?(?:'s|')(?= )/.test(text.slice(m.index + m[0].length)) }); }
  return found.map((x) => ({ first: { house: x.house, called: x.called }, chain: [x], ...x })).sort((a, b) => a.at - b.at);
}
const ASKS = '(?:will|would|is|are|was|were|does|do|did|has|have|had|should|shall|can|could|may|might|must)', WHAT = "(?:when|where|how|why|what|which|who|by when|in what)(?:'s)?";
const NOT_NAMES = /^(?:I|The|An?|This|That|These|Those|It|My|Our|Your|His|Her|Their|He|She|They|We|You|There|All|Any\w*|Some\w*|Every\w*|No|God|Covid\S*|\w+day|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter)$/;
/** A person called by name where the question's subject stands: "Will Anna get the job?" */
function nameIn(text) {
  const lead = text.match(new RegExp(`^(?:${WHAT} (?:\\w+ ){0,3}?)?${ASKS} `, 'i')), name = lead && text.slice(lead[0].length).match(/^(?:(?:Mr|Mrs|Ms|Dr)\.? )?\p{Lu}[\p{L}-]+/u)?.[0];
  return name && !NOT_NAMES.test(name) ? name : null;
}

const LOVE = new Set(['love_will', 'love_state', 'reunite', 'faithful']), LOST = new Set(['lost', 'stolen', 'pet_lost', 'horse_lost']);
// Kinds where the person named is the one who falls ill, travels, sits the exam or is away.
const OWN = new Set(['health', 'survive', 'pregnant', 'conceive', 'birth', 'person', 'return', 'runaway', 'prison', 'study', 'visa', 'travel', 'trip', 'move', 'leave', 'general', 'hope']);
// Kinds where the person named hopes or loses, unless "me" or "my house" shows that it is the asker who does.
const GOODS = new Set(['job_get', 'job_back', 'job_keep', 'job_take', 'profession', 'business', 'wage', 'inherit', 'estate', 'gamble', 'money_gain', 'money_owed', 'property_buy', 'property_rent', 'property_sell', 'lawsuit', 'contest', 'tournament', 'danger', 'curse']);
const ILL = new Set(['health', 'survive', 'pregnant', 'conceive', 'birth', 'person']), SIDES_OF = new Set(['contest', 'tournament', 'election', 'war', 'siege']);
const NAMED = new Set(['job_get', 'job_back', 'job_keep', 'job_take', 'profession', 'wage', 'inherit', 'pregnant', 'conceive', 'birth', 'survive', 'health', 'study', 'visa', 'prison', 'lawsuit']);
/** "Will my boss give me a raise?" is about the asker, whoever does it. */
const TO_ME = /\b(?:giv(?:e|es|ing)|leav(?:e|es|ing)|pay(?:s|ing)?|lend(?:s|ing)?|let(?:ting)?|help(?:s|ing)?|send(?:s|ing)?|tak(?:e|es|ing)|bring(?:ing)?|support(?:s|ing)?|choos(?:e|es|ing)|pick(?:ing)?|offer(?:ing)?|accept(?:s|ing)?|admit(?:s|ting)?|pass(?:es|ing)?|grant(?:s|ing)?|approv(?:e|es|ing)|get(?:s|ting)?|make(?:s)?|buy(?:s|ing)?) (?:me|us)\b/i;
const DECIDES = /^(?:'?\w+ )?(?:approve|grant|accept|issue|reject|refuse|deny|offer|hire|choose|pick|promote|fire|sell|lower|renew|extend|cancel|cut|turn|shut|evict|close|let|give|admit|call|lend|pay)\b/i;
const ANIMAL = /\b(?:dogs?|cats?|pupp(?:y|ies)|kittens?|kitty|pets?|rabbits?|bunny|hamster|guinea pig|parrot|budgie|birds?|tortoise|turtle|goats?|sheep|pigs?|chickens?|horses?|pony|ponies|mare|stallion|foal|cows?|bull|donkey|mule|camel|cattle)$/;
const CHILD = /^(?:baby|babies|child|children|kids?|twins|triplets|firstborn|little one|newborn)$/;

/** Whom the question is about, as { house, called, sure }. `sure` is false when "he" or "Anna" could be anyone, so the form can say so. */
export function guessPerson(question, topicId) {
  const topic = topicById(topicId), usual = { house: topic?.away ? 7 : 1, called: '', sure: !topic?.away }, me = { house: 1, called: '', sure: true }, text = plain(question).replace(LEAD, ''); if (!topic) return me;
  const all = people(text), as = (x) => ({ house: x.house, called: x.called, sure: true }), other = (called = '') => ({ house: 7, called, sure: false });
  const asker = new RegExp(`^(?:${WHAT}\\b[^?]*? )?(?:am|${ASKS}) (?:i|we)\\b|^(?:i|we)\\b`, 'i').test(text) || /\band (?:i|me)\b|\b(?:me|i) and my\b/i.test(text);
  const mention = new RegExp(`\\b${SELF}\\b`, 'i').test(text), thing = [...text.matchAll(/\b(?:my|our)\b/gi)].find((m) => !all.some((x) => x.at === m.index))?.index ?? -1;
  // Someone who only comes along ("a trip with my mother") is not the one it is about; "wrong with my dog" is.
  const x = all.find((p) => { const before = text.slice(0, p.at); return /\b(?:wrong|matter|going on|happen(?:ing)?|happened|up) (?:with|to) $/i.test(before) || !/\b(?:with|from|against|near|than|without|by|before|after|until|because of|visit|see|to) (?:the |a |an )?$/i.test(before); });
  const he = /\b(?:he|she|they|his|her|their|him|them)\b/i, pronoun = text.match(/\b(?:he|she|they|his|her|their)\b/i);
  if (LOST.has(topicId)) {
    // Whose object or animal is it? "My dog's leash" is still the asker's, and so is what a grandparent or "my late father" left behind.
    const keeps = (p) => ![6, 12].includes(p.first.house) || /uncle|aunt|cousin/.test(p.called), pet = all.find((p) => p.chain.length > 1 && keeps(p) && ANIMAL.test(p.called)); if (pet) return as(pet.chain.at(-2));
    const owner = all.find((p) => p.owner && keeps(p)); if (owner) return owner.late ? me : as(owner);
    const seeker = all.find((p) => keeps(p) && p !== owner && new RegExp(`^ (?:ever |finally |still )?(?:find|get|recover|lose|lost|leave|left|misplace|mislay|forget|see)\\b.*\\b(?:his|her|their) `, 'i').test(text.slice(p.end))); if (seeker) return as(seeker);
    return !asker && !mention && thing < 0 && !all.length && /\b(?:his|her|their) (?!own\b)\w/i.test(text) ? other() : me;
  }
  if (LOVE.has(topicId)) {
    const kin = all.find((p) => (p.first.house !== 7 || /nephew|niece/.test(p.first.called)) && !/\b(?:with|between|for|from) $/i.test(text.slice(0, p.at))); if (kin && !asker && !mention) return { ...kin.first, sure: true };
    const third = /\b(?:they|he|she)\b.*\b(?:marry|married|wed|wedding|divorc\w*|split up|break up|(?:get|stay|be|end up|back) (?:back )?together)\b/i.test(text) && topicId !== 'faithful';
    const couple = nameIn(text) && /\b(?:marry|married|divorc\w*|split up|break up|together)\b/i.test(text); return (third || couple) && !asker && !mention && thing < 0 && !/\b(?:propose|the one)\b/i.test(text) ? other() : me;
  }
  if (topicId === 'message') { const p = all.find((q) => /^ (?:ever |finally )?(?:hear|get|receive|be told)\b/i.test(text.slice(q.end))); return p && !mention && !asker ? as(p) : me; }
  if (topicId === 'birth' || topicId === 'conceive' || topicId === 'pregnant') {
    if (/\bgrand[- ]?(?:child|children|kids?|baby|babies|son|daughter)\b|\b(?:be|become) (?:a |an )?grand(?:mother|father|parent|ma|pa)s?\b/i.test(text)) return { house: 5, called: 'child', sure: true };
    const mother = all.find((p) => !CHILD.test(p.called)); if (!mother || asker || (/^(?:son|daughter)$/.test(mother.called) && /\b(?:be born|born|arrive|due)\b/i.test(text))) return asker || all.length || !pronoun ? me : other();
    return TO_ME.test(text) ? me : as(mother);
  }
  if (topicId === 'inherit' || topicId === 'estate') { const heir = x && !x.owner && !/^ (?:leav\w*|giv\w*|disinherit\w*|cut)\b/i.test(text.slice(x.end)) ? x : null; if (heir && !asker && !mention && heir.at === Math.min(...all.map((p) => p.at))) return as(heir); return !all.length && pronoun && !asker && !mention && thing < 0 && /\binherit/i.test(text) ? other() : me; }
  if (!OWN.has(topicId) && !GOODS.has(topicId)) return usual;
  if (x) {
    if (/lawyer|solicitor|attorney|agent/.test(x.called) && !x.owner) return me;
    if (topicId === 'money_owed' && !/^(?:'s? \w+)? (?:ever |finally |still )?(?:get|receive|obtain|qualify|win|be (?:paid|repaid|approved|refunded|granted|lent))\b/i.test(text.slice(x.end))) return me;
    if (asker) return ILL.has(topicId) && new RegExp(`\\b(?:i|we) (?:\\w+ ){0,2}?(?:take|save|help|treat|operate on|put|have|let|cure|heal|nurse|get|give|bring|euthani[sz]e|spay|neuter|vaccinate) $`, 'i').test(text.slice(0, x.at)) ? as(x) : usual.house === 7 ? as(x) : me;
    if (thing >= 0 && thing < x.at) return me; if (GOODS.has(topicId) && (mention || thing >= 0)) return me; if (!ILL.has(topicId) && TO_ME.test(text)) return me;
    return as(x);
  }
  const great = text.match(/\bthe (president|king|queen|prince|princess|pope|prime minister|chancellor|governor|mayor|emperor)\b/i); if (great && !topic.self && !SIDES_OF.has(topicId) && !asker && !mention) return { house: 10, called: `the ${great[1].toLowerCase()}`, sure: true };
  if (topic.self || SIDES_OF.has(topicId)) return me; if (asker || (!ILL.has(topicId) && (mention || thing >= 0))) return usual;
  if (ILL.has(topicId)) { const the = text.match(/\bthe (baby|babies|kids|children|child|twins|dog|cat|puppy|kitten|horse|pony)\b/i); if (the) return { house: houseOf(the[1].toLowerCase()), called: `the ${the[1].toLowerCase()}`, sure: true }; const someone = text.match(/\b(?:the|this|that) (?:\w+ )?(man|woman|boy|girl|patient|driver|victim|singer|actor|actress|player|pilot|stranger|old man|old woman)\b/i); if (someone) return { house: 7, called: `the ${someone[1].toLowerCase()}`, sure: false }; }
  const name = NAMED.has(topicId) ? nameIn(text) : null; if (name) return DECIDES.test(text.slice(text.indexOf(name) + name.length).trim()) && !ILL.has(topicId) ? usual : other(name);
  if (pronoun && he.test(text)) { const rest = text.slice(pronoun.index + pronoun[0].length).trim(); if (!ILL.has(topicId) && DECIDES.test(rest)) return usual; if (/^they$/i.test(pronoun[0]) && /^(?:property|danger)/.test(topicId) && !/\b(?:jail|prison|arrested|evicted)\b/i.test(text)) return usual; return other(); }
  return usual;
}
export const guessSubject = (question, topicId) => guessPerson(question, topicId).house;

/** What to call the person shown by a house, in the question's own words: "grandmother", "Anna", or '' when it does not say. */
export function calledIn(question, topicId, house) {
  if (house === 1) return ''; const guess = guessPerson(question, topicId); if (guess.house === house && guess.called) return guess.called;
  const text = plain(question).replace(LEAD, ''), all = people(text), p = all.find((x) => x.house === house) ?? all.map((x) => x.first).find((x) => x.house === house); return p?.called ?? (all.length ? '' : nameIn(text) ?? '');
}
/** The house of the matter where the kind leaves it open: whose estate it is, or whose doing. */
export function guessHouse(question, topicId) {
  const text = plain(question).replace(LEAD, '');
  if (topicId === 'estate') return /\b(?:mother|mom|mum|mama|grandmother|grandma)\b/i.test(text) && !/\b(?:father|dad)\b/i.test(text) ? 11 : 5;
  if (topicId === 'other') { const p = people(text).find((x) => x.house !== 1), the = text.match(/\b(?:the|this|that|a) (dog|cat|puppy|kitten|horse|pony|teacher|priest|neighbou?r|boss|employee|tenant|nanny|cleaner)\b/i); return p ? p.house : the ? houseOf(the[1].toLowerCase()) : 7; }
  return undefined;
}

// ---- The kind of question ----
/** Other words for the same thing, so the key words of each kind need only one. */
const SAME = [[/\b(?:cottage|bungalow|villa|town ?house|maisonette|duplex|loft|cabin|penthouse|farm ?house|mansion|chalet|condominium|plot of land|building plot)\b/gi, 'house'], [/\b(?:hubby|spouse to be)\b/gi, 'husband'], [/\b(?:bloke|dude|lad)\b/gi, 'man'], [/\b(?:automobile|vehicle|suv|honda|toyota|ford|bmw|tesla(?! (?:stock|shares)))\b/gi, 'car'], [/\b(?:gonna)\b/gi, 'going to'], [/\b(?:wanna)\b/gi, 'want to'], [/\b(what|who|when|where|how|why)'s\b/gi, '$1 is']];
const THINGS = 'rings?|earrings?|ear ?buds|necklace|(?:gold |silver )?chain|bracelet|jewell?ery|jewels?|watch|brooch|pendant|cash|keys?|wallet|purse|(?:hand ?|school ?|gym ?)?bags?|backpack|rucksack|luggage|suitcase|phone|cell ?phone|mobile|iphone|laptop|computer|tablet|ipad|camera|headphones|airpods|charger|remote(?: control)?|(?:sun)?glasses|passport|id(?: card)?|licen[cs]e|card|documents?|papers?|paperwork|certificates?|contract|deed|files?|folder|notebook|diary|journal|books?|photos?|photographs?|pictures?|album|clothes|dress|coat|jacket|scarf|hat|gloves?|shoes?|boots?|umbrella|car|van|bike|bicycle|motorcycle|scooter|toys?|teddy(?: bear)?|doll|leash|lead|collar|carrier|saddle|tickets?|tools?|hammer|drill|medals?|coins?|stamps?|recipes?|guitar|violin|hearing aids?|dentures|usb(?: stick| drive)?|hard drive|memory card|stuff|belongings|heirloom|blanket|tape|cd|dvd';
const PETS = 'cats?|dogs?|pets?|parrot|birds?|budgie|kittens?|kitty|puppy|puppies|rabbits?|bunny|hamster|tortoise|turtle|horse|pony|mare|cow|cattle|donkey|sheep|goat|pig';
const OWNER = "(?:my|our|the|his|her|their|\\w+'s|\\w+s')", rx = (s) => new RegExp(s, 'i');
const LOSING = [
  rx(`^where\\b(?!.*\\b(?:buy|purchase|live|move|travel|go on|find an?|get an?)\\b).*\\b(?:${THINGS}|(?:his|her|the|'s) will|letters?|money|painting|gold)\\b`), rx(`\\b(?:lost|missing|misplaced?|mislaid|can't find|cannot find|turn up|left behind|been found|be found|vanish\\w*|disappear\\w*)\\b.*\\b(?:${THINGS})\\b|\\b(?:${THINGS})\\b.*\\b(?:lost|missing|misplaced?|mislaid|turn up|left behind|been found|be found|gone|vanish\\w*|disappear\\w*)\\b`),
  rx(`\\b(?:find|locate|recover|look for) ${OWNER} (?:[\\w']+ ){0,3}?(?:${THINGS})\\b`), rx(`\\bsee ${OWNER} (?:[\\w']+ ){0,3}?(?:${THINGS}) again\\b`), rx(`\\b(?:did|have|had) (?:i|we|he|she|they|my [\\w' ]+?) (?:lose|lost|leave|left|put|drop|dropped|forget|forgotten|misplace|misplaced)\\b.*\\b(?:${THINGS})\\b`),
  rx(`\\b(?:${THINGS}) (?:left (?:on|in|at|behind)|fall|fallen|drop|dropped|slip|slipped|show up|be handed in)\\b`),
  rx(`^(?:is|are) ${OWNER} (?:[\\w']+ ){0,2}?(?:${THINGS}) (?:still )?(?:in|at|under|behind|inside|near|on|somewhere|here|there)\\b`),
];
const THEFT = rx(`\\b(?:steal\\w*|stole|stolen|theft|thie(?:f|ves)|robbed|burgl\\w*|(?:broke|broken) in(?:to)?|break-?in)\\b|^(?:who|did|has|have|was|were)\\b(?! (?:i|we)\\b).*\\b(?:take|took|taken|taking) ${OWNER} (?:[\\w']+ ){0,3}?(?:${THINGS}|money)\\b|^(?:was|were|has|have) ${OWNER} (?:[\\w']+ ){0,3}?(?:${THINGS}|money) (?:been )?taken\\b`);
const GOES = '(?:going|headed|heading|leading)';
const PERSON = `(?:brother|sister|son|daughter|child|husband|wife|partner|father|mother|dad|mum|mom|friend|cousin|uncle|aunt|boyfriend|girlfriend|neighbou?r|nephew|niece|grand\\w+)`;
const GONE = rx(`\\bmissing (?:person|people|man|men|woman|women|boy|girl|children|teenager|passengers?|hikers?|crew|sailors?|soldiers?|climbers?|tourists?|\\w+ (?:passengers?|crew)|${PERSON})\\b|\\bwhere(?:'s| is) my ${LIKE}${PERSON}\\b(?!')|\\bis my ${LIKE}${PERSON} (?:missing|dead|ok|okay|safe|alive|in danger|hurt)\\b`);
/** "Will it arrive?" is asked of ships, journeys, money and people as well as of parcels. The first row leaves the matter to the usual words. */
const ARRIVAL = [[/\b(?:parcel|package|deliver\w*|shipment|order|letter|e-?mail|baby|visa|permit|passport)\b/i, null], [topicById('ship').key, 'ship'], [/\barriv\w* (?:safe(?:ly)? |on time |late )?(?:in|at|to) (?!home)\w/i, 'travel'], [/\b(?:flight|plane|train|bus|coach)\b|\b(?:will|do|shall|can|should) (?:i|we)\b/i, 'travel'], [/\b(?:money|payment|salary|cheque|check|funds)\b/i, 'money_owed'], [rx(`\\b(?:my (?:${KIN})|he|she|guests?|visitors?|parents?|family)\\b`), 'return']];
/** Wordings that would otherwise be taken for something else, tried in this order before the key words of each kind. */
const FIRST = [
  [/\b(?:my|this|that|the|a|his|her|last night's) (?:\w+ )?dreams?\b(?! (?:job|house|home|flat|car|man|woman|girl|guy|wedding|school|college|university|company|holiday|vacation|trip|partner|role|career|come)\b)|\bi (?:dreamt|dreamed|had a dream)\b/i, 'dream'],
  [/\bwin (?:him|her|them|my (?:ex\b.*|husband|wife|boyfriend|girlfriend|partner)) back\b|\b(?:give|gives|giving) (?:it|us|me|our \w+) (?:another|a second) (?:go|try|chance|shot)\b/i, 'reunite'], [/\b(?:walk down the aisle|tie the knot|get hitched)\b/i, 'love_will'], [/\b(?:future for (?:us|me and|my \w+ and)|(?:grow|growing|grown|drift|drifting|drifted) apart)\b/i, 'love_state'],
  [(t) => /\b(?:sleep(?:s|ing)? with|on the side)\b/i.test(t) && /\b(?:husband|wife|boyfriend|girlfriend|partner|spouse|fianc\S*|he|she)\b/i.test(t), 'faithful'], [rx(`\\b(?:mare|horse|pony|stallion|gelding|foal)\\b.*\\b(?:caught|found|back|home|return\\w*)\\b`), 'horse_lost'],
  [/\b(?:deathbed|at death's door|(?:will|going to) (?:\w+ )?kill (?:me|him|her|them|my \w+))\b/i, 'survive'], [/\b(?:burn(?:t|ed|s|ing)? down|catch fire|go up in flames)\b/i, 'danger'], [/\b(?:com\w+|return\w*|get\w*|be) (?:back |home )?from (?:the )?(?:army|navy|war|front|service|deployment)\b/i, 'return'],
  [/\b(?:voted|vote (?:him|her|them)) (?:out|in|into)\b/i, 'election'], [/\b(?:reach|make|get (?:in)?to) the (?:semi-?|quarter-?)?finals?\b/i, 'tournament'], [/\bwhen (?:my )?(?:dad|father|mum|mom|mother|parents) (?:dies?|pass(?:es)?(?: away)?|(?:is|are) gone)\b/i, 'estate'],
  [/^(?:is|are|does|do|has|have) (?:my|this|he|she|they)\b(?! \w+ (?:in danger|at risk)).*\b(?:plotting|scheming|conspiring|working|turn(?:ed|ing)) against (?:me|us)\b|\bout to get me\b/i, 'foe'], [/\b(?:stop(?:s|ped|ping)?|quit) (?:writing|calling|texting|talking|messaging|replying|answering|speaking)\b/i, 'message'],
  [/\b(?:what|which) (?:line|kind|sort|type) of (?:work|job|career|profession)\b|\b(?:work|job|career|profession) (?:would|will|should|might) suit\b/i, 'profession'], [/\bif (?:i|we|he|she) (?:left|leave|quit|stay\w*|took|take|accept\w*)\b.*\b(?:job|company|firm|post|position|offer)\b/i, 'job_take'], [/\b(?:forced|pushed|driven|thrown) out of (?:my|his|her|their|the|a) (?:\w+ )?(?:post|job|position|office|company|role|seat)\b/i, 'job_keep'], [/\bpay ?(?:rise|increase|raise|bump)\b/i, 'wage'],
  [rx(`\\b(?:bakery|shops?|stores?|caf(?:e|\u00E9)|restaurant|salon|studio|agency|start-?up|gallery|hotel|pub|bar|practice|clinic|food truck|garage) (?:\\w+ ){0,3}?(?:make it|survive|succeed|do well|last|thrive|fail|take off|make money|go under|stay open|pick up)\\b|\\bopen (?:an?|another|my|our|the) (?:\\w+ )?(?:bakery|shop|store|caf(?:e|\u00E9)|restaurant|salon|studio|agency|gallery|hotel|pub|bar|practice|clinic|branch)\\b`), 'business'],
  [/\b(?:is|are|was) (?:this|that|these|the) (?:[\w-]+ ){1,4}any good\b(?!.*\b(?:doctor|lawyer|job|school)\b)/i, 'buy_item'], [/\b(?:take|get) (?:this|that|the|an?) (?:\w+ )?(?:apartment|flat|room|studio) (?:on|in|at|near|by)\b/i, 'property_rent'], [/\bsell(?:ing)? (?:my|our|the|their|his|her) (?:\w+ )?(?:farm|ranch|barn|garage)\b/i, 'property_sell'],
  [/\b(?:plumber|builder|mechanic|contractor|electrician|cleaner|nanny|babysitter|gardener|handyman|assistant|housekeeper|carer) (?:\w+ )?(?:do (?:a|an) (?:good|proper|decent) job|do well|turn up|be any good)\b/i, 'employee'], [/\b(?:all right|alright|ok|okay|safe|well) (?:out|over|up|down) there\b/i, 'person'],
  [/\b(?:curse[ds]?|hex(?:ed)?|jinx(?:ed)?|evil eye|witch\w*|black magic|voodoo|spell on)\b/i, 'curse'], [/\b(?:scam\w*|hoax|fraud|phishing|legit)\b/i, 'rumour'], [/\b(?:rumou?rs|lies|gossip\w*|talking) about (?:me|us)\b/i, 'enemy'],
  [(t) => /\b(?:steal\w*|embezzl\w*) from (?:me|us)\b/i.test(t) && /^(?:is|are) my\b/i.test(t) && /\b(?:employee|assistant|nanny|cleaner|staff|tenant|housekeeper|maid|carer|babysitter|secretary)\b/i.test(t), 'employee'], [/^(?:is|are) (?:my|this|he|she|they)\b.*\b(?:steal\w*|embezzl\w*) from (?:me|us)\b/i, 'foe'],
  [/^is it true\b/i, 'rumour'], [/\b(?:war|fighting|conflict) (?:\w+ )?(?:end|over|stop|finish)\b|\bpeace (?:deal|talks|treaty)\b|\bcease-?fire\b|\btruce\b/i, 'other'], [/\bthere (?:\w+ )?be (?:a |another )?(?:\w+ )?war\b|\binvade\b/i, 'danger'], [/\b(?:child support|alimony|spousal support)\b|\b(?:owes?|owed) (?:me|us)\b|\bwhat (?:he|she|they) owes?\b|\b(?:return|give back|pay back|repay|bring back) (?:the|my|our) (?:money|loan|cash)\b|\blent (?:him|her|them|my)\b/i, 'money_owed'],
  [rx(`\\b(?:${PETS})\\b.*\\b(?:with someone else|taken in|picked up|got out|get (?:him|her|it) back|(?:still )?(?:in|around|near) the (?:neighbou?rhood|area|house|garden|street))\\b`), 'pet_lost'],
  [/\b(?:sell|buy|hold|keep) (?:my |our |the |these |those |some |more )?(?:\w+ )?(?:stocks?|shares|bitcoins?|crypto\w*|ethereum|bonds)\b/i, 'gamble'], [/\binvestors?\b|\btrust (?:this|the|that|my) (?:\w+ )?(?:company|firm|supplier|client)\b/i, 'partnership'], [/\b(?:this person|my (?:friend|colleague|co-?worker|boss|neighbou?r|cousin|brother|sister|roommate)) (?:just |only )?using me\b/i, 'foe'],
  [/\b(?:this|that|the|my|our) (?:new )?(?:plumber|builder|mechanic|contractor|electrician|cleaner|nanny|babysitter|gardener|handyman|assistant|employee|tenant) (?:be |really )?(?:honest|reliable|any good|good|trustworthy|work out|competent)\b/i, 'employee'],
  [/\bignoring (?:my|our) (?:texts?|messages?|calls?|e-?mails?|letters?)\b/i, 'message'],
  [/\b(?:problems?|defects?|issues|faults?|damage|damp|costs?|fees) (?:with|in|of) (?:this|the|that) (?:house|flat|home|apartment|condo|land|property)\b/i, 'property_buy'], [/\b(?:come|be|get|return\w*) (?:back|home)\b.*\bhospital\b/i, 'return'], [/\bstay (?:in|at|with) (?:my|this|the) (?:\w+ )?(?:job|position|company|role|career|post)\b|\bshould (?:i|we) (?:look for|find|get|apply for|seek) (?:an? )?(?:new|another|different|better) (?:job|position)\b|\b(?:is|are|will|would) (?:the|this|that|my) (?:new )?(?:job|position|role)\b.*\b(?:good|right|bad|better|suit\w*|make me)\b/i, 'job_take'],
  [/\b(?:someone|somebody|anyone|anybody|people|nobody|he|she|they|(?:the|this|that|an?) (?:\w+ )?(?:couple|buyers?|family|man|woman|person)|my \w+) (?:who [\w ]+? )?(?:ever |finally )?(?:buy|rent|want|take) (?:my|our) (?:house|flat|home|apartment|condo|land|property|place)\b|\b(?:price|offer|buyer) for (?:my|our|the) (?:house|flat|home|apartment|condo|land|property)\b/i, 'property_sell'], [/\b(?:price|offer|buyer) for (?:my|our|this|the|these)\b/i, 'trade'],
  [(t) => /\bbe with (?:him|her|them|someone|\p{Lu}\p{Ll}+)\b(?!.*\bagain\b)/u.test(t), 'love_will'],
  [rx(`^where(?:'s| is| are).*\\b(?:package|parcel|delivery|shipment|order)\\b|\\b(?:package|parcel|shipment|(?:my|the|our) (?:delivery|order))\\b.*\\b(?:lost|missing|delayed|stuck|on (?:the|its) way|come|get here)\\b`), 'parcel'], [/^where(?:'s| is| are).*\b(?:refund|payment|deposit|salary|paycheck|pay ?check|loan)\b/i, 'money_owed'], [/^where(?:'s| is).*\bvisa\b/i, 'visa'],
  [rx(`\\b(?:relationship|marriage|we|things between us) (?:is |are )?${GOES}\\b(?! to\\b)`), 'love_state'], [rx(`\\bcareer (?:is )?${GOES}\\b|\\bhow is my career\\b`), 'profession'], [rx(`\\bbusiness (?:is )?${GOES}\\b`), 'business'], [rx(`\\b(?:life|everything|all this|this) (?:is )?${GOES}\\b(?! to)`), 'general'],
  [/\b(?:future|next) (?:husband|wife|spouse|partner|love)\b/i, 'love_will'], [/^where (?:should|shall|can|could|would|do) (?:i|we|he|she|they|my [\w' ]+?) (?:live|move|settle|relocate|be living)\b/i, 'move'],
  [/\bleav\w* (?:the|his|her|their|my|our) (?:\w+ )?(?:house|flat|home|apartment|farm|land|property|money|estate) to (?:me|us|him|her|them|my|our)\b/i, 'inherit'], [/^where (?:will|am|is|are) (?:i|we|he|she|they|my [\w' ]+?) (?:going to )?(?:live|living|move|moving|settle|relocate|be living)\b/i, 'leave'],
  [(t) => /^(?:will|am|is|are) (?:i|we|he|she|they|my [\w' ]+?) still (?:be )?(?:here|there|in\b)/i.test(t) && /\bstill (?:be )?(?:here\b|there\b|in (?:the )?(?!Love\b|Touch\b|Pain\b)\p{Lu})/u.test(t), 'leave'], [/\bstill be in love\b/i, 'love_state'], [/\blive with (?:him|her|them|my (?:boyfriend|girlfriend|partner|fianc\S*))\b/i, 'love_will'], [/^will (?:the|my|our) (?:\w+ )?(?:dog|cat|puppy|kitten|horse|pony|rabbit|baby|patient) (?:live|make it|pull through)\??$/i, 'survive'],
  [/\bmov\w+ back in\b|\bmy ex\b.*\bmov\w+ back\b/i, 'reunite'], [/\bstill (?:be )?work(?:ing)? (?:at|for|with|here|there)\b/i, 'job_keep'],
  [(t) => /\b(?:hid|hide|hides|hidden|hiding|bury|buried|stash\w*)\b/i.test(t) && !rx(`\\b(?:${PETS})\\b`).test(t) && !/\b(?:i|we) (?:hid|hide|bury|buried|stash\w*)\b/i.test(t) && /\b(?:where|treasure|money|gold|cash|something|anything|jewel\w*|will|here|house|land|garden|ground)\b/i.test(t) && !/\bhid(?:e|ing|den)? (?:something|anything|things|it|the truth) from\b/i.test(t), 'treasure'],
  [(t) => /\bwhere did (?:i|we) hide\b/i.test(t) || (LOSING.some((re) => re.test(t)) && !THEFT.test(t) && !/\b(?:buy|purchase)\b/i.test(t)), 'lost'], [(t) => THEFT.test(t) && !rx(`\\b(?:steal|stole|stolen) (?:my |the |our )?(?:${PETS})\\b`).test(t), 'stolen'],
  [/\b(?:custody|(?:legal|court) (?:battle|fight|case))\b/i, 'lawsuit'], [/\b(?:in(?:to)? business with|business partner(?!.*\b(?:steal|cheat|against)))\b/i, 'partnership'], [/\bget into (?:medicine|nursing|dentistry|law)\b/i, 'visa'], [/\b(?:pay off|out of debt|clear (?:my|our) debts?|debt[- ]free|(?:financ\w+|money|income|savings) (?:\w+ ){0,3}?(?:get better|improve|recover|turn around|pick up))\b/i, 'money_gain'], [/\b(?:loan|mortgage|overdraft|insurance|line of credit|credit card application)\b/i, 'money_owed'],
  [/\b(?:job|position|career)\b.*\bworth\b/i, 'job_take'], [/\b(?:relationship|marriage)\b.*\bworth\b/i, 'love_state'], [/\bwill\b.*\b(?:be|get|become|fall) pregnant\b/i, 'conceive'], [/\bin (?:my |his |her |the |our )?(?:\w+'s? )?will\b(?! \w)/i, 'inherit'], [/\bdisinherit\w*\b|\b(?:leav\w*|left) (?:me|us|him|her|them) (?:out of|nothing|anything|something|everything|a penny|any money)\b/i, 'inherit'], [/\b(?:advice|recommendation)\b/i, 'advice'], [/^(?:is|was|are|were) .*\btrue\??$/i, 'rumour'],
  [(t) => nameIn(t) && /\b(?:likes?|wants?|loves?|miss(?:es)?|fanc(?:y|ies)) me\b/i.test(t), 'love_state'], [(t) => nameIn(t) && /\b(?:live|make it|pull through|survive)\??$/i.test(t), 'survive'], [(t) => nameIn(t) && /\bbe (?:ok|okay|all right|alright|fine|well)\b/i.test(t), 'health'], [(t) => nameIn(t) && /\bthe one\??$/i.test(t), 'love_will'],
  [(t) => /\b(?:go|going|fly|flying|get) (?:back )?to (?:the )?(?!University|College|School|Court|Heaven|Hell|War|Mass|Church)\p{Lu}\p{Ll}+/u.test(t), 'travel'],
  [/\b(?:rent|lease|tenancy)\b.*\b(?:renew\w*|extend\w*)\b|\b(?:renew|extend)\w* (?:my|our|the) (?:lease|tenancy)\b/i, 'property_rent'], [/\b(?:contract|position|post) (?:be |get )?(?:renewed|extended|terminated)\b|\b(?:renew|extend|terminate) my contract\b/i, 'job_keep'],
  [/\b(?:someone|somebody|anyone|anybody|people) (?:ever |finally )?buy (?:my|our)\b/i, 'trade'], [/\bcome home to me\b/i, 'reunite'], [/\bstay with my (?:\w+ )?(?:company|employer|firm)\b/i, 'job_take'], [/\bfrom (?:my|our) (?:father|mother|parents?|dad|mum|mom)(?:'s|s'|s)? estate\b/i, 'estate'], [/\bget into (?!trouble|debt|shape|politics|business|a\b|an\b|the\b|this\b|my\b)\p{Lu}/u, 'visa'], [/\b(?:my|her|his|the) \w+'s (?:delivery|labou?r)\b/i, 'birth'],
  [/\bsell (?:me|us) (?:the|his|her|their|this|that)\b.*\b(?:house|flat|home|apartment|condo|land|property)\b/i, 'property_buy'], [/\bmove in (?:with (?:him|her|them|my (?:boyfriend|girlfriend|partner|fianc\S*))|together)\b|\bliv(?:e|ing) together\b/i, 'love_will'],
  [(t) => /\btrust\b/i.test(t) && /\b(?:husband|wife|boyfriend|girlfriend|spouse|fianc\S*|(?:my|this) partner)\b/i.test(t), 'faithful'],
];
const ORDER = ['horse_lost', 'pet_lost', 'runaway', 'stolen', 'treasure', 'faithful', 'pregnant', 'birth', 'conceive', 'siege', 'war', 'danger', 'prison', 'election', 'lawsuit', 'property_rent', 'property_sell', 'property_buy', 'leave', 'move', 'buy_item', 'trade', 'job_back', 'profession', 'job_keep', 'job_take', 'job_get', 'business', 'reunite', 'love_state', 'love_will', 'curse', 'survive', 'health', 'visa', 'wage', 'estate', 'money_owed', 'gamble', 'inherit', 'dream', 'message', 'lost', 'parcel', 'tournament', 'contest', 'study', 'ship', 'return', 'trip', 'travel', 'advice', 'rumour', 'foe', 'enemy', 'partnership', 'employee', 'person', 'sibling', 'friend', 'money_gain', 'hope', 'general'];
/** A will is the parents' own (\u201Cmy mother's will\u201D, \u201Cwill my father leave me anything\u201D) or somebody else's. */
const PARENT = "\\bmy (?:late |own |dear )?(?:mother|mom|mum|mama|father|dad|daddy|papa|parents|folks)", PARENTAL = rx(`${PARENT}(?:'s|s')? (?:last )?(?:will(?! \\w)|testament|estate|inheritance)\\b|${PARENT} (?:(?!inherit)[\\w']+ ){0,3}?(?:leav\\w*|left|cut|disinherit\\w*|bequeath\\w*)\\b`);
/** Best guess from the wording; the person can always change it. Earlier, more specific kinds win ties. */
export const guessTopic = (question) => { const id = kindOf(question); return id === 'inherit' && PARENTAL.test(plain(question)) ? 'estate' : id; };
function kindOf(question) {
  const text = SAME.reduce((t, [re, word]) => t.replace(re, word), plain(question).replace(LEAD, ''));
  if (/\barriv\w*/i.test(text)) { const id = ARRIVAL.find(([re]) => re.test(text))?.[1]; if (id) return id; }
  const amends = text.match(/\b(friend|brother|sister|sibling|cousin|neighbou?r)s? (?:ever )?(?:speak|talk) to me again\b/i); if (amends) return /friend/i.test(amends[1]) ? 'friend' : 'sibling';
  if (/\b(?:contact|text|call|write|message|reply to|talk to|email|speak to|reach out to) (?:me|us)\b/i.test(text) && !/important to|\binterview\b/i.test(text)) return 'message';
  if (/\bhear (?:back |anything )?from\b/i.test(text)) return 'message';
  const early = FIRST.find(([test]) => (typeof test === 'function' ? test(text) : test.test(text))); if (early) return early[1];
  if (GONE.test(text)) return 'person'; if (/\b(?:rain|snow|weather|sunny)\b/i.test(text)) return 'other';
  return ORDER.find((id) => topicById(id).key?.test(text)) ?? 'other';
}

// ---- How the question is put ----
const T = (s) => rx(`\\b(?:${s})\\b`);
const DISOWN = T('disinherit\\w*|cut (?:me |us |him |her |them |my \\w+ )?(?:out|off)|(?:leave|left) (?:me |us |him |her |them |my \\w+ )?(?:out|nothing)|out of (?:the|his|her|their|my \\w+\'s) will|nothing');
/** Words that make a "yes" to the question the "no" of the kind: "Will I lose my job?" is asked of the kind "Will I keep my job?". */
const REVERSE = {
  love_will: T('alone|(?:stay|remain|be) single|never'), love_state: T("break(?:ing)? ?up|split(?:ting)? up|divorc\\w*|(?:leav(?:e|ing)|dump(?:ing)?|los(?:e|ing)) (?:me|him|her|them|my|his|their)|over(?! (?:me|her|him|them|us|the|my|his|this|that|it|again)\\b)|fall(?:ing)? apart|fail|end(?:ing)?|(?:bored|tired|sick|fed up|angry|mad|upset|annoyed) (?:with|of|at)|(?:los(?:e|t|ing)) (?:interest|feelings|his feelings|her feelings|their feelings|love)|(?:fall(?:ing|en)?|fell) out of love|(?:only|just) (?:want\\w*|after|using|playing|in it)|using me|playing with|toying|leading me on|cold|distant"),
  faithful: T("cheat\\w*|affair|unfaithful|disloyal|infidel\\w*|someone else|somebody else|another|other (?:m[ae]n|wom[ae]n|girls?|guys?)|third|seeing (?:someone|somebody)|sleeping|married|taken|hiding|lying|mistress|dating|tinder|behind my back|flirt\\w*|secret|two-?timing"), reunite: T('over(?! (?:me|her|him|them|us|the|my|his|this|that|it|again)\\b)|mov(?:e|ed|ing) on|never|for good|permanent'),
  job_get: T('reject\\w*|turn(?:ed)? (?:me |him |her )?down|refus\\w*|passed over|(?:another|other) (?:candidate|person)|someone else|unemployed'), job_keep: T('los(?:e|ing)|fired?|firing|sack\\w*|dismiss\\w*|laid off|let go|let (?:me|him|her|them|us) go|replac\\w*|demot\\w*|redundan\\w*|terminat\\w*|(?:be |get |being )?(?:cut|eliminated|abolished|axed|outsourced)|get rid of|push\\w* (?:me|him|her) out|at risk|in danger|in jeopardy|on the line'), job_take: T('quit\\w*|leav(?:e|ing)|resign\\w*|chang(?:e|ing)|switch\\w*|notice|look for (?:another|a new|a different|a better)|mistake'), business: T('fail\\w*|bankrupt\\w*|(?:close|shut) (?:down|up)|go under|collapse|flop|lose'),
  wage: T('cut|reduc\\w*|lower\\w*|den(?:y|ied)|los(?:e|ing)'), gamble: T('los(?:e|ing)|crash\\w*|fall|drop|(?:go|going) down|collapse'), money_owed: T('refus\\w*|default|den(?:y|ied)|reject\\w*|never'), money_gain: T('los(?:e|ing)|broke|poor|poverty|bankrupt\\w*|struggl\\w*'),
  inherit: DISOWN, estate: DISOWN, property_sell: T('fall through|collapse|(?:back|pull|drop)(?:ing)? out'), property_buy: T('fall through|lose (?:the|this|our|my)|wrong with|problems?|defects?|issues|faults?|damp|mistake|haunted|overpriced'), property_rent: T('fall through|evict\\w*'), partnership: T('fall through|collapse|fail|(?:back|pull) out|mistake'), conceive: T('infertile|childless|barren|never'), birth: T('miscarr\\w*|lose (?:the|my|this|our|her)|difficult|complicat\\w*'),
  survive: T('die|dying|death|dead|fatal|kill\\w*|terminal|life[- ]threatening|pass away'), lawsuit: T('los(?:e|ing)|convicted|guilty|sentenced|sued'), contest: T('lose|losing|beaten|knocked out|eliminated|relegated'), tournament: T('lose|losing|knocked out|eliminated|relegated'), election: T('lose|losing|voted out|unseat\\w*|oust\\w*|defeated|beaten'), war: T('lose|losing|defeated'), siege: T('hold|resist|survive|withstand'),
  visa: T('denied|rejected|refused|declined|turned down|revoked|deport\\w*|waitlist\\w*'), study: T('fail\\w*|flunk|expelled'), travel: T('cancel\\w*|delay\\w*|crash|miss|wrong|dangerous|stuck'), trip: T('cancel\\w*|delay\\w*|crash|wrong|dangerous'), ship: T('sink|sunk|lost|wreck\\w*'), prison: T('(?:stay|remain|kept|be) (?:in|locked)'),
  message: T('ignor\\w*|block\\w*|ghost\\w*|never|stop'), parcel: T('lost|stuck|missing|delayed|stolen'), rumour: T('lying|lies?|liar|fake|false|scam\\w*|fraud|hoax|untrue|made up'), advice: T('bad|harmful|mislead\\w*|dishonest|wrong'), foe: T('trust\\w*|on my side|my back|(?:mean|means|meant) (?:me )?well|good (?:intentions|person)|honest'), danger: T('safe|spared|escape|avoid|protected|ok|okay|fine|all right|alright'),
  person: T('dead|hurt|harmed|danger|injured|killed|died'), friend: T('lose|stop|end|fall out|over|betray\\w*|angry|mad|upset|using me'), sibling: T('fight|argue|quarrel|fall out|disagree'), return: T('gone for good|never|stay away'), runaway: T('gone for good|never|stay away'), lost: T('gone for good|lost for good|gone forever|lost forever|destroyed'), pet_lost: T('dead|gone for good|gone forever|run over'), horse_lost: T('dead|gone for good|gone forever'), buy_item: T('fake|broken|scam|bad|defective|rip-?off|replica|counterfeit|overpriced|break down'), trade: T('fall through'), employee: T('bad|lazy|steal\\w*|dishonest|fire'),
  leave: T('still|remain(?:ing)?|stay(?:ing)?|keep(?:ing)? living|(?:live|living|be) here'), pregnant: T('not pregnant|false alarm'), general: T('bad|worse|hard|unlucky'), dream: T('bad|harm|warning|evil'),
};
/** Words that undo the reversal: "not guilty", "Does he regret leaving me?", "Will I survive the layoffs?" */
const TWICE = { love_state: /\bregret|\bstop (?:being )?(?:angry|mad|upset)|\bnot (?:leave|over)/i, lawsuit: /\bnot guilty\b/i, survive: /\bnot (?:die|dying)\b|\bsurvive\w*\b/i, job_keep: /\bsurvive\b|\bavoid\b/i, faithful: /\bfaithful\b.*\banother chance/i, foe: /\b(?:not|dis|mis|un)[- ]?trust/i, study: /\bwithout failing\b/i, leave: /\bstill (?:move|moving|leave|relocate|emigrate|get to (?:move|leave))\b/i };
/** Kinds with one clear yes. A question that lacks these words is not answered by a bare yes or no. */
const STRAIGHT = { health: T("recover\\w*|better|well|heal\\w*|cured?|ok|okay|fine|all right|alright|work|help|improve|walk again|remission|safe(?:ly)?|successful|good for|benefit"), survive: T('survive\\w*|live|pull through|make it|alive|come out'), reunite: T("back|again|return\\w*|reconcil\\w*|reunit\\w*|together|chance"), stolen: T('back|find|found|recover\\w*|returned|see'), war: T('win|beat|defeat|victor\\w*'), election: T('win|beat|elected|re-?elected|defeat') };
const PLAIN = { birth: /\b(?:early|premature|late|c-section|ca?esarean)\b/i, pet_lost: /\bsome(?:one|body) else\b/i, love_will: /\balready (?:know|met)\b/i, property_sell: /^should\b/i, partnership: /^should\b|\bgood (?:business )?partner\b|\btrust\b/i, lawsuit: /\bsettle|^should\b/i, travel: /\b(?:i|we) (?:travel|go abroad)\b/i, gamble: /\bsell\b/i, study: /^should\b/i, pregnant: /\b(?:boy|girl|twins|sex|gender)\b/i, property_rent: /\blandlord|\blandlady/i, tournament: /\bqualify\b/i, business: /\bgood (?:name|time)\b/i, wage: /\bask\b/i, trade: /^should\b/i, inherit: /^am i\b/i, leave: /\b(?:be|am|is|are) (?:living|residing|based)\b|\blive (?:in|at|on|there)\b/i };
const cleaned = (question) => plain(question).replace(LEAD, '');
/** How the question is put: 'reverse' when its yes is the kind's no, 'plain' when a bare yes or no would not answer it. */
export function askedAs(question, topicId) {
  const text = cleaned(question), topic = topicById(topicId); if (!topic || topic.choose) return undefined;
  if (/(?:^|[.,;!?] ?)(?:what|who|whom|whose|which|how|why|when|where)\b/i.test(text) || /\bor\b/i.test(text)) return 'plain';
  if (REVERSE[topicId]?.test(text) && !TWICE[topicId]?.test(text)) return 'reverse';
  return (STRAIGHT[topicId] && !STRAIGHT[topicId].test(text)) || PLAIN[topicId]?.test(text) ? 'plain' : undefined;
}
/** A question about love with nobody in view yet: "Will I ever get married?" */
export function nobodyYet(question, topicId) {
  if (topicId !== 'love_will') return false; const text = cleaned(question).replace(/^\S+/, '');
  if ([...text.matchAll(/\p{Lu}\p{Ll}+/gu)].some((m) => !NOT_NAMES.test(m[0]))) return false;
  return !/\b(?:him|he|she|they|them|we|us|our|his|her(?! own)|this (?:man|woman|person|guy|girl|friendship|relationship)|together|my (?:boyfriend|girlfriend|partner|fianc\S*|ex|crush|husband|wife)|(?:with|marry|and|between) my)\b|\w's\b/iu.test(text);
}

// ---- Man or woman ----
const MEN = /^(?:husband|boyfriend|fianc(?:\u00E9|e)|man|men|guy|boy|groom|father|dad|daddy|papa|son|brother|uncle|nephew|grand[- ]?(?:father|pa|dad|daddy|son)|step[- ]?(?:father|dad|son|brother)|(?:father|son|brother)[- ]in[- ]law|he|him|his)$/i;
const WOMEN = /^(?:wife|girlfriend|fianc(?:\u00E9e|ee)|woman|women|lady|girl|bride|mother|mom|mommy|mum|mummy|mama|daughter|sister|aunt|auntie|aunty|niece|grand[- ]?(?:mother|ma|mom|mum|daughter)|granny|gran|nana|nan|step[- ]?(?:mother|mom|mum|daughter|sister)|(?:mother|daughter|sister)[- ]in[- ]law|she|her|hers)$/i;
const sexOf = (word) => (MEN.test(word ?? '') ? 'man' : WOMEN.test(word ?? '') ? 'woman' : undefined);
const TIE = 'husband|wife|boyfriend|girlfriend|fianc(?:\u00E9e|\u00E9|ee|e)';
/** Is each of the two a man or a woman? Only where the words say so, and only for love: { me, them }, `me` being the one it is asked for. */
export function guessSexes(question, topicId, house = 1) {
  if (!topicById(topicId)?.lover) return {}; let text = cleaned(question); const name = house > 1 ? calledIn(question, topicId, house) : '';
  if (name) text = text.replace(new RegExp(`\\b${name.replace(/\u2019/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), ' ');
  const first = text.match(new RegExp(`^${ASKS} (?:my (?:\\w+ )??(?:ex[- ])?(${TIE})|(he|she))\\b(?!')`, 'i')), own = text.match(new RegExp(`\\b(?:my|the|a|an|future|ex)[- ](?:\\w+ )??(?:ex[- ])?(${TIE})\\b(?!')`, 'i')) ?? (house > 1 ? text.match(new RegExp(`\\b(${TIE})\\b(?!')`, 'i')) : null);
  const he = /\b(?:he|him|his)\b/i.test(text), she = /\b(?:she|her|hers)\b/i.test(text), noun = text.match(/\b(?:this|that|a|the|right|nice|good|same|new) (?:\w+ )??(man|guy|woman|girl|lady)\b/i);
  const pair = house > 1 && !name ? text.match(/\b(he|she)\b(?:.*?\b(him|her)\b)?/i) : null; // "Will she marry him?"
  if (pair) return { me: sexOf(pair[1]), them: sexOf(own?.[1] ?? pair[2]) };
  return { me: sexOf(name.split(' ').at(-1)), them: sexOf(first?.[1] ?? first?.[2]) ?? sexOf(own?.[1]) ?? (house === 1 && he !== she ? (he ? 'man' : 'woman') : undefined) ?? (noun && !/\b(?:other|another|third)\b/i.test(text) ? sexOf(noun[1] === 'guy' ? 'man' : noun[1]) : undefined) };
}

/** "Will the mayor be re-elected?" or "Who will win the election?" sets the one in power against a challenger, and the asker backs neither. */
const INCUMBENT = /\b(?:re-?elect\w*|(?:keep|retain|defend|hold(?: on to)?) (?:his|her|their|its|the) (?:seat|title|belt|crown|office|championship)|(?:stay|remain) in (?:power|office)|second term|voted out|unseat\w*|incumbent|challenger|(?:the|this|that) (?:mayor|governor|president|prime minister|premier|chancellor|senator|government|ruling party|(?:reigning |defending |title )(?:champions?|holders?))\b.*\b(?:win|lose|beaten|beat|defeated|survive))\b/i;
export function guessSides(question, topicId) {
  const text = cleaned(question); if (topicId === 'war' || /\b(?:i|we|my|our|us)\b/i.test(text)) return 'us';
  if (/^(?!who\b).*\b(?:challenger|opposition|underdog)\b.*\b(?:win|beat|defeat|unseat|take)\b/i.test(text) && !/\bor\b/i.test(text)) return 'challenger';
  return INCUMBENT.test(text) || (/^(?:who|which (?:candidate|party))\b/i.test(text) && /\b(?:elections?|vote|votes|presidency|elected|mayor|president|governor|leadership)\b/i.test(text)) ? 'holder' : 'us';
}
/**
 * What the judge needs besides the moment. `pick` holds what was chosen by hand or found by Claude: subject, called, house, sides,
 * me, them, asked, open. Whatever it leaves out is taken from the question's own words.
 */
/** "When will my parcel come?": the thing is taken for granted and only the time is asked. "Will it come, and when?" is not one of these. */
export const asksWhen = (question) => /^\W*(?:(?:and|so|but|ok|okay|please|tell me|can you tell me|i want to know|do you know)\W+)*(?:when(?! (?:it comes|i|we|they|he|she) )\b|how soon\b|how (?:long|many (?:hours|days|weeks|months|years))\b.*\b(?:until|till|before|take|be|wait)\b|(?:on|in|by|at|around)?\s*(?:what|which) (?:day|date|week|month|year|time)\b)/i.test(question);
export function contextFor(question, topicId, pick = {}) {
  const topic = topicById(topicId), subject = pick.subject ?? guessSubject(question, topicId), ctx = { subject }, has = (k) => pick[k] !== undefined;
  const called = subject > 1 ? pick.called || calledIn(question, topicId, subject) : '', asked = has('asked') ? pick.asked : askedAs(question, topicId), open = has('open') ? pick.open : nobodyYet(question, topicId);
  if (called) ctx.called = called; if (asked) ctx.asked = asked; if (open) ctx.open = true; if (has('when') ? pick.when : asksWhen(question)) ctx.when = true;
  if (topic.lover) { const sexes = guessSexes(question, topicId, subject); for (const k of ['me', 'them']) { const v = has(k) ? pick[k] : sexes[k]; if (v) ctx[k] = v; } }
  if (topic.mode === 'contest' && !topic.court && !topic.siege) ctx.sides = pick.sides || guessSides(question, topicId);
  if (topic.choose || topic.houses) ctx.house = pick.house || guessHouse(question, topicId);
  return ctx;
}
