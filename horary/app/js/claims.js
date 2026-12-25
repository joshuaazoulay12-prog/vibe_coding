// Checks prose against the chart. Claude is told to take every position from the numbered facts, and mostly does. This looks
// for the sentences that do not: a planet in the wrong sign or house, moving the wrong way, making an aspect it does not make,
// ruling a house it does not rule, or given a dignity it does not have. It is built to stay silent when in doubt: a sentence
// about a rule in general, about the future, about another person's houses or inside quotation marks is left alone.
import { CLASSICAL, OUTER, SIGNS } from './tables.js';

const PLANET = `(?:${[...CLASSICAL, ...OUTER].join('|')})`, BODY = `(?:${[...CLASSICAL, ...OUTER].join('|')}|North Node|South Node|Ascendant|Midheaven|(?:Lot|Part) of [A-Z][a-z]+)`, SIGN = `(?:${SIGNS.join('|')})`, ASPECT = '(?:conjunction|conjunct|conjoins|conjoining|sextiles?|sextiling|squares?|squaring|trines?|trining|opposition|opposite|opposes|opposing)';
const NUMBER = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const HOUSE = `(?:(\\d{1,2})(?:st|nd|rd|th)|(${Object.keys(NUMBER).join('|')}))`;
const kindOf = (word) => { const w = word.toLowerCase(); return w.startsWith('conj') ? 'conjunction' : w.startsWith('sext') ? 'sextile' : w.startsWith('squ') ? 'square' : w.startsWith('tri') ? 'trine' : 'opposition'; };
const BY_SIGN = { conjunction: [0], sextile: [2, 10], square: [3, 9], trine: [4, 8], opposition: [6] };
/** Words after which a sentence no longer speaks of where things stand at the moment of the question. */
const ELSEWHERE = /\b(?:if|when|whenever|once|after|before|until|till|unless|were|would|could|should|might|may|had|will|later|soon|then|next|enter(?:s|ed|ing)?|leav(?:es|ing)|left|mov(?:es|ed|ing) (?:in)?to|pass(?:es|ed|ing)? into|cross(?:es|ed|ing)?|return(?:s|ed|ing)?|turn(?:s|ed|ing)?|goes|going|becom(?:es|ing)|became|about to|example|case|suppose|says?|teach(?:es)?|rule that|any planet|a planet|antisci\w*|contrantisci\w*|shadow|natal|nativity|minutes? (?:earlier|later)|seconds? (?:earlier|later)|earlier|clock)\b/i;
const NOT = /\b(?:no|not|never|neither|nor|without|lacks?|lacking|cannot|can't|doesn't|does not|isn't|fails?|failing|rather than|instead of|far from|out of)\b/i;
/** What may stand between a planet and its verb: "(you)", or ", ruler of the 9th,". */
const ASIDE = '(?:\\s*\\([^)]{0,60}\\))?(?:,\\s+(?!and\\b|but\\b|which\\b|so\\b)[^,;:.()]{3,70},)?';
const TURNED = /\b(?:from|turned|derived|counted|radical|radix|of the other|partner's|spouse's|their own|his own|her own)\b/i;

/** The sentences of a text, without what stands in quotation marks. */
export function sentences(text) {
  const out = []; let at = 0; const s = String(text ?? '').replace(/[\u201C"][^\u201C\u201D"]{3,600}[\u201D"]/g, (m) => ' '.repeat(m.length));
  for (const m of s.matchAll(/[^.!?\n]+(?:\.(?=\d)[^.!?\n]*)*[.!?\n]*/g)) { at = m.index; if (/\p{L}/u.test(m[0])) out.push({ text: m[0], from: at, to: at + m[0].length }); }
  return out;
}

/**
 * Every statement in `text` that the chart contradicts: [{ sentence, said, truth, facts }]. `c` is the chart, `rows` the numbered
 * lines of the fact sheet, so that the line to look at can be named. `others` are the same moment as other astrologers cast it: a
 * dignity that holds by one of their tables is no mistake.
 */
export function checkClaims(text, c, rows = [], others = []) {
  const P = c.planets, wrong = [], whole = String(text ?? ''), line = (kind, ...about) => rows.find((r) => r.id && (Array.isArray(kind) ? kind : [kind]).includes(r.kind) && about.every((a) => r.about.includes(a))), house = (m, i) => Number(m[i]) || NUMBER[m[i + 1]?.toLowerCase()];
  const casts = [c, ...others], either = (t, m) => /\bor\s+(?:the\s+)?$/.test(t.slice(Math.max(0, m.index - 8), m.index)) || /^\s+or\b/.test(t.slice(m.index + m[1].length));
  const find = (who) => (who.endsWith('Node') ? casts.map((x) => [x.nodes[who.replace(' ', '')], line('node', who.replace(' ', ''))]) : who === 'Ascendant' || who === 'Midheaven' ? [[{ ...c.houses[who === 'Ascendant' ? 1 : 10], degree: c.cusps[who === 'Ascendant' ? 1 : 10] % 30, house: 0 }, line('house', who === 'Ascendant' ? 'H1' : 'H10')]] : / of /.test(who) ? c.lots.filter((l) => l.label.includes(who.split(' of ')[1])).map((l) => [{ ...l, sign: Math.floor(l.lon / 30), degree: l.lon % 30 }, line('lot', `L:${l.id}`)]) : casts.map((x) => [x.planets[who], line('planet', who)])).filter(([x]) => x);
  const flag = (s, said, truth, row) => { if (!wrong.some((w) => w.from === s.from && w.said === said)) wrong.push({ sentence: whole.slice(s.from, s.to).trim(), from: s.from, to: s.to, said, truth, facts: row ? [row.id] : [] }); };
  const TELL = '(?:is|are|stands?|sits?|lies|falls|rests|placed|posited|located|found|stationed|now|still|currently|itself|himself|herself|also|both|here|being|retrograde|direct|combust|peregrine|weak|strong|well|poorly|badly|deep|high|low|just|very|only|very near|close|debilitated|dignified|exalted|afflicted|hidden|bodily|and)';
  for (const s of sentences(whole)) for (const part of clauses(s)) {
    const t = part.text, loose = ELSEWHERE.test(t);
    // Where a planet stands
    if (!loose) {
      for (const m of t.matchAll(new RegExp(`\\b(${BODY})\\b${ASIDE}(?:,?\\s+${TELL}){0,5}\\s+(?:in|at)\\s+(?:(?:the\\s+)?(?:early|late|middle|mid|last|first|final|very\\s+last)\\s+(?:degrees?\\s+(?:of\\s+)?|part\\s+of\\s+)?|the sign(?:\\s+of)?\\s+)?(?:(\\d{1,2})\\s*(?:\u00B0|degrees?)\\s*(?:\\d{1,2}\\s*(?:\u2032|'|minutes?)\\s*)?(?:(?:\\d{1,2}\\s*(?:\u2033|"|seconds?))\\s*)?(?:of\\s+)?)?(${SIGN})\\b(?:\\s+at\\s+(\\d{1,2})\\s*(?:\u00B0|degrees?))?`, 'g'))) {
        if (NOT.test(m[0]) || either(t, m)) continue; const [, who, before, sign, after] = m, deg = before ?? after, all = find(who); if (!all.length) continue; const [p, row] = all[0], real = SIGNS[p.sign];
        if (!all.some(([x]) => SIGNS[x.sign] === sign)) flag(s, `${who} in ${sign}`, `${who} is in ${real}`, row); else if (deg !== undefined && !all.some(([x]) => SIGNS[x.sign] === sign && Math.abs(x.degree - Number(deg)) <= 1.6)) flag(s, `${who} at ${deg}\u00B0`, `${who} is at ${Math.floor(p.degree)}\u00B0 of ${real}`, row);
      }
      for (const m of t.matchAll(new RegExp(`\\b(${SIGN})\\b(?:\\s+is)?\\s+(?:rising|rises|ascending|ascends|on the Ascendant)\\b`, 'g'))) if (SIGNS[c.houses[1].sign] !== m[1] && !NOT.test(t.slice(Math.max(0, m.index - 14), m.index + m[0].length))) flag(s, `${m[1]} rising`, `${SIGNS[c.houses[1].sign]} rises`, line('house', 'H1'));
      for (const m of t.matchAll(new RegExp(`\\b(${SIGN})\\b(?:\\s+is)?\\s+on\\s+(?:the\\s+cusp\\s+of\\s+)?(?:the|your)\\s+${HOUSE}\\b(.{0,20})`, 'g'))) { const n = house(m, 2); if (c.houses[n] && SIGNS[c.houses[n].sign] !== m[1] && !either(t, m) && !TURNED.test(m[4]) && !NOT.test(t.slice(Math.max(0, m.index - 14), m.index + m[0].length))) flag(s, `${m[1]} on cusp ${n}`, `${SIGNS[c.houses[n].sign]} is on the cusp of house ${n}`, line('house', `H${n}`)); }
      for (const m of t.matchAll(new RegExp(`\\b(${BODY})\\b${ASIDE}(?:,?\\s+${TELL}){0,5}\\s+in\\s+(?:the|your)\\s+${HOUSE}\\b(?!\\s+(?:degree|part|from|term|face|sign))(.{0,24})`, 'g'))) {
        const [, who] = m, n = house(m, 2), all = find(who).filter(([x]) => x.house); if (!all.length || either(t, m) || NOT.test(m[0].slice(0, -m[4].length || undefined)) || TURNED.test(m[4]) || TURNED.test(t.slice(Math.max(0, m.index - 24), m.index))) continue;
        const [p, row] = all[0]; if (!all.some(([x]) => n === x.house || n === x.raw)) flag(s, `${who} in house ${n}`, `${who} counts in house ${p.house}${p.carried ? ` (bodily in ${p.raw})` : ''}`, row);
      }
      // Which way it moves, and how the Sun treats it
      for (const m of t.matchAll(new RegExp(`\\b(${PLANET})\\b${ASIDE},?\\s+(?:is\\s+|being\\s+|now\\s+|still\\s+|currently\\s+|also\\s+){0,3}(retrograde|direct|combust|cazimi|peregrine)\\b|\\b([Rr]etrograde|[Dd]irect|[Cc]ombust|[Cc]azimi|[Pp]eregrine)\\s+(${PLANET})\\b`, 'g'))) {
        const who = m[1] ?? m[4], word = (m[2] ?? m[3]).toLowerCase(), p = P[who]; if (!p || NOT.test(t.slice(Math.max(0, m.index - 20), m.index + m[0].length)) || who === 'Sun' && word !== 'peregrine') continue;
        const holds = word === 'retrograde' ? p.retrograde : word === 'direct' ? !p.retrograde : word === 'combust' ? p.combust && !p.cazimi : word === 'cazimi' ? !!p.cazimi : [c, ...others].some((x) => x.planets[who].peregrine);
        if (word === 'direct' && /\bdirect(?:ly)?\s+(?:aspect|contact|link|connection|testimony|perfection|path|route|line|evidence|tie|ruler|meeting|way)/.test(t.slice(m.index))) continue;
        if (word === 'peregrine' && OUTER.includes(who)) continue;
        if (!holds) flag(s, `${who} ${word}`, `${who} is ${word === 'retrograde' ? 'direct' : word === 'direct' ? 'retrograde' : `not ${word}`}`, line('planet', who));
      }
      // Essential dignity
      for (const m of t.matchAll(new RegExp(`\\b(${CLASSICAL.join('|')})\\b${ASIDE}(?:,?\\s+${TELL}){0,4}\\s+(?:(exalted)|in\\s+(?:its|his|her)(?:\\s+own)?\\s+(sign|domicile|home|exaltation|detriment|fall|triplicity|terms?|face))\\b(?!\\s+of\\b)`, 'g'))) {
        const [, who, up, word] = m, p = P[who], want = up ? 'exaltation' : word === 'sign' || word === 'domicile' || word === 'home' ? 'house' : word.replace(/^terms$/, 'term'); if (NOT.test(m[0])) continue;
        if (![c, ...others].some((x) => [...x.planets[who].own, ...x.planets[who].debility].includes(want))) flag(s, `${who} ${up ? 'exalted' : `in its ${word}`}`, `${who} has ${p.own.length ? `its own ${p.own.join(', ')}` : 'no dignity of its own'}${p.debility.length ? ` and is in its ${p.debility.join(', ')}` : ''}`, line('planet', who));
      }
    }
    // Who rules which house
    const ruled = (who, n, m) => { const x = c.houses[n]; if (!x || !P[who] || OUTER.includes(who) || TURNED.test(t.slice(m.index, m.index + m[0].length + 26)) || TURNED.test(t.slice(Math.max(0, m.index - 14), m.index)) || NOT.test(m[0]) || /\b(?:natural|co-?ruler|almuten|exaltation|triplicity)\b/i.test(t.slice(Math.max(0, m.index - 24), m.index + m[0].length))) return; if (x.ruler !== who && !(x.intercepted ?? []).some((k) => P[who] && c.houses.some?.((y) => y?.ruler === who && y.sign === k)) && !(x.intercepted ?? []).length && !(x.almuten ?? []).includes(who)) flag(s, `${who} as ruler of house ${n}`, `house ${n} is ruled by ${x.ruler}`, line('house', `H${n}`)); };
    if (!/\b(?:minutes?|seconds?) (?:earlier|later)\b/i.test(t)) {
      for (const m of t.matchAll(new RegExp(`\\b(${CLASSICAL.join('|')})\\b(?:\\s*\\([^)]{0,60}\\))?,?\\s+(?:is\\s+|as\\s+)?(?:the\\s+|your\\s+)?(?:ruler|lord|lady|rules|ruling)\\s+(?:of\\s+)?(?:the\\s+|your\\s+)${HOUSE}\\b(?!\\s+(?:degree|part|from))`, 'g'))) ruled(m[1], house(m, 2), m);
      for (const m of t.matchAll(new RegExp(`\\b(?:[Tt]he|[Yy]our)\\s+${HOUSE}(?:\\s+house)?\\s*(?:'s|\u2019s)?\\s*,?\\s*(?:is\\s+)?(?:ruled by|(?:ruler|lord)(?:\\s+is|,)?)\\s+(?:the\\s+)?(${CLASSICAL.join('|')})\\b`, 'g'))) ruled(m[3], house(m, 1), m);
    }
    // Aspects between two planets
    if (!NOT.test(t) && !/antisci|shadow|\bsigns?\b/i.test(t)) {
      const V = '(?:is|are|now|also|then|next|soon|will|goes|comes|going|coming|moves|moving|moved|applies|applying|separates|separating|separated|has|have|had|just|recently|already|makes|making|made|forms|forming|perfects|perfecting|completes|completing|completed|reaches|to|from|in|by|into|a|an|the|its|his|her|exact|close|tight|wide|and|toward|towards|of|with)';
      for (const m of t.matchAll(new RegExp(`\\b(${PLANET})\\b(?:\\s*\\([^)]{0,60}\\))?((?:,?\\s+${V}){0,9})\\s+(${ASPECT})\\b((?:\\s+(?:with|of|to|from|the|by|aspect|aspects|towards?|a)){0,4})\\s+(?:retrograde\\s+|combust\\s+|exalted\\s+|debilitated\\s+)?(${PLANET})\\b`, 'g'))) {
        const [, a, verbs, word, , b] = m, kind = kindOf(word); if (a === b || !P[a] || !P[b] || (word === 'opposite' && !/\bis\b/.test(verbs))) continue; if (!fits(c, a, b, kind)) { const real = between(c, a, b); flag(s, `${a} ${kind} ${b}`, real.length ? `between ${a} and ${b} there is ${real.join(' and ')}` : `${a} and ${b} make no aspect in the chart`, line(['aspect', 'coming', 'moon'], a, b)); continue; }
        const lead = `${verbs} ${m[4]}`, way = heading(c, a, b, kind); if (!way) continue;
        if (/\bappl(?:ies|ying)\b/.test(lead) && way < 0) flag(s, `${a} applying to ${b}`, `${a} is separating from ${b}`, line(['aspect', 'moon'], a, b)); else if (/\bseparat(?:es|ing|ed)\b/.test(lead) && way > 0) flag(s, `${a} separating from ${b}`, `${a} is applying to ${b}`, line(['aspect', 'coming', 'moon'], a, b));
      }
    }
  }
  return wrong;
}

/** Pieces of a sentence that each make a statement of their own. */
function clauses(s) { const out = []; let from = 0; for (const m of s.text.matchAll(/;|:|,\s+(?:and|but|while|which|so|yet|because|since|although|though|whereas)\s|\s(?:but|while|whereas|because|although)\s/g)) { out.push({ text: s.text.slice(from, m.index) }); from = m.index; } out.push({ text: s.text.slice(from) }); return out.filter((x) => x.text.trim().length > 8); }

/** Every aspect the chart knows between two planets, now, just past or still to come. */
function known(c, a, b) {
  const pair = (x) => (x.a === a && x.b === b) || (x.a === b && x.b === a), out = c.aspects.filter(pair).map((x) => x.aspect), m = c.moon;
  if (a === 'Moon' || b === 'Moon') { const o = a === 'Moon' ? b : a; for (const e of [m.last, ...m.upcoming, m.next, m.afterSignChange]) if (e?.b === o) out.push(e.aspect); }
  if (CLASSICAL.includes(a) && CLASSICAL.includes(b)) { const list = c.sky.contacts(a, b); for (const e of [...list.past.slice(0, 2), ...list.future]) if (!e.aspect.includes('antisc')) out.push(e.aspect); }
  return [...new Set(out)];
}
/** 1 while an aspect is still to come, -1 when it is past, 0 when it cannot be said. */
function heading(c, a, b, kind) {
  const now = c.aspects.find((x) => x.aspect === kind && ((x.a === a && x.b === b) || (x.a === b && x.b === a))); if (now) return now.orb < 0.02 ? 0 : now.applying ? 1 : -1;
  if (!CLASSICAL.includes(a) || !CLASSICAL.includes(b)) return 0; const list = c.sky.contacts(a, b), on = list.future.some((e) => e.aspect === kind), was = list.past.some((e) => e.aspect === kind); return on === was ? 0 : on ? 1 : -1;
}
const fits = (c, a, b, kind) => known(c, a, b).includes(kind) || BY_SIGN[kind].includes((c.planets[a].sign - c.planets[b].sign + 12) % 12);
const between = (c, a, b) => known(c, a, b).map((x) => `${/^[aeiou]/.test(x) ? 'an' : 'a'} ${x}`);

/** The same check over many texts: [{ where, text }] gives the flagged statements with their place. */
export const checkAll = (texts, c, rows, others) => texts.flatMap(({ where, text }) => checkClaims(text, c, rows, others).map((w) => ({ ...w, where })));
