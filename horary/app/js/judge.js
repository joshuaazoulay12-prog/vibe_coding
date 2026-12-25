// The judgement engine. It reads a cast chart for one type of question and returns testimonies:
// each has an id (so its track record can be learned), points for or against a "yes", a plain
// sentence, and the pages it comes from. Points are this app's own scale; no attached book gives
// numbers for testimonies of perfection. The rules are the books'; the weights are a judgement.
import { castChart, MAJOR, formatPosition } from './chart.js';
import { createSky, norm180 } from './sky.js';
import { CLASSICAL, EXALTATION, HOUSE_MEANING, PLANET_NATURE, RULER, SIGNS, inGroup, modeOf } from './tables.js';
import { SCHOOLS } from './schools.js';
import { SIDES, topicById, turned } from './topics.js';
import * as X from './paths.js';
import { lillyRules } from './lilly.js';
import { cites } from './lilly-terms.js';
import { WELL, bonattiRules } from './bonatti.js';
import { struck } from './lunations.js';
import { takesDeadline } from './deadline.js';
import { aboutSelf, aboutSides, aboutThem, answerWords, inUnits, nameOf, sideNames, sideWords } from './voice.js';

const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
const BENEFIC = ['Jupiter', 'Venus'], MALEFIC = ['Saturn', 'Mars'];
const UNIT_DAYS = { hours: 1 / 24, days: 1, weeks: 7, months: 30.44, years: 365.25 };
const VOID_OK = [1, 3, 8, 11]; // Taurus, Cancer, Sagittarius, Pisces (CA 122)

export function span(days) {
  const d = Math.abs(days);
  if (d < 2) { const h = Math.max(1, Math.round(d * 24)); return `${h} hour${h === 1 ? '' : 's'}`; }
  if (d < 28) return `${Math.round(d)} days`;
  if (d < 120) return `${Math.round(d / 7)} weeks`;
  return `${Math.round(d / 30.44)} months`;
}
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Essential condition of a planet on a small scale, about -3 to +3. */
/** "Sun" and "Moon" take an article in a sentence. */
export const article = (text) => String(text).replace(/\b([Tt]he |New |Full )?(Sun|Moon)\b/g, (all, the, name, at, whole) => (the ? all : `${at === 0 || /[.?!] $/.test(whole.slice(0, at)) ? 'The' : 'the'} ${name}`));

export const worth = (p) => (p.own.includes('house') ? 3 : p.own.includes('exaltation') ? 2.7
  : p.debility.length ? (p.own.length ? -1.8 : -3) : p.own.includes('triplicity') ? 1.5 : p.own.includes('term') ? 0.6 : p.own.includes('face') ? 0.2 : -0.8);
export const worthWords = (p) => {
  if (p.own.includes('house')) return `in its own sign, ${SIGNS[p.sign]}`;
  if (p.own.includes('exaltation')) return `exalted in ${SIGNS[p.sign]}`;
  if (p.debility.includes('detriment')) return `in its detriment, ${SIGNS[p.sign]}`;
  if (p.debility.includes('fall')) return `in its fall, ${SIGNS[p.sign]}`;
  if (p.own.length) return `in its own ${p.own[0]} in ${SIGNS[p.sign]}`;
  return `peregrine in ${SIGNS[p.sign]}`;
};

export function judgeChart(chart, topic, ctx = {}) {
  const P = chart.planets, uses = ctx.uses ?? SCHOOLS[0].uses, weight = ctx.weight ?? (() => 1);
  const own = uses.lilly; // Lilly's own conditions. Frawley teaches several of them differently, so his lens leaves them out.
  const testimonies = [];
  /** Records one testimony. The same sentence never counts twice: a planet can rule two things, and then the stronger value stands. */
  const say = (id, group, points, text, refs) => {
    if (!points) return;
    const entry = { id, group, base: points, points: points * weight(id), text: voice(text), refs }, twin = testimonies.findIndex((t) => t.text === entry.text);
    if (twin < 0) testimonies.push(entry); else if (Math.abs(points) > Math.abs(testimonies[twin].base)) testimonies[twin] = entry;
  };
  const lord = (h) => chart.houses[h].ruler;
  const subject = topic.away && (ctx.subject ?? 1) === 1 ? 7 : ctx.subject ?? 1, h = (n) => turned(subject, n); // someone away with no relation named belongs to the 7th (CA 328)
  const self = aboutSelf(topic, { subject }), who = nameOf(topic, { subject, called: ctx.called }), names = sideNames(topic, ctx), voice = (text) => article(names ? aboutSides(text, names) : self ? text : aboutThem(text, who));
  const seats = topic.mode === 'contest' && !topic.siege ? SIDES.find((s) => s.id === ctx.sides && s.id !== 'us') : null;
  const Q = seats ? seats.houses[0] : topic.asker ? 1 : h(1);
  const H = seats ? seats.houses[1] : (topic.choose || topic.houses) && ctx.house ? h(ctx.house) : h(topic.house);
  const A = lord(Q), B = lord(H);
  const moonAllowed = !['health', 'survive'].includes(topic.mode) || uses.moonInHealth;
  const moonHelps = moonAllowed && A !== 'Moon' && B !== 'Moon';
  const listed = uses.bonatti && WELL.includes(topic.mode); // his list of the Moon's afflictions counts these once: see bonatti.js

  const role = {}; const addRole = (p, r) => { (role[p] ??= []).includes(r) || role[p].push(r); };
  addRole(A, names ? names[0] : topic.siege ? 'the attackers' : topic.mode === 'contest' && subject === 1 ? 'your side' : who);
  addRole(B, names ? names[1] : topic.thing);
  if (moonHelps) addRole('Moon', topic.away || names ? 'the flow of events' : `also ${who}, and the flow of events`);
  const n = (p) => (role[p] ? `${p} (${role[p][0]})` : p);
  const inHouse = (p) => `the ${ord(P[p].house)} house`;
  const burnt = (p) => p.combust && !p.own.includes('house') && P.Sun.dignity.house !== p.name; // Frawley 24, 48, 62
  const major = (r) => r.by.some((k) => MAJOR.includes(k));
  /** Burnt in the Sun's own sign or exaltation: Lilly makes less of it, because the Sun receives the planet (CA 220, 256). */
  const hosted = (p) => own && p.name !== 'Sun' && major(chart.reception(p.name, 'Sun'));
  const nearCusp = (lon, house, before = 5, after = 5) => { const d = norm180(lon - chart.cusps[house]); return d >= -before && d <= after; };
  const occupants = (house) => chart.houses[house].planets.filter((p) => P[p].classical);
  const nodeIn = (house) => chart.houses[house].nodes;
  /** Signs that take long to rise: Cancer to Sagittarius, or the other six south of the equator (CA 92). */
  const slowRising = (sign) => inGroup(chart.lat < 0 ? 'shortAscension' : 'longAscension', sign);
  const extra = { notes: [] }, remark = (label, text, refs) => { extra.notes.push({ label: names ? aboutSides(label, names) : self ? label : aboutThem(label, who), text: voice(text), refs }); };
  const heading = (a, b) => X.direct(chart, a, b, !!ctx.when);

  // ---------- pieces shared by many questions ----------

  function pathScore(d, w = 1) {
    const pa = P[d.a], pb = P[d.b], r1 = chart.reception(d.a, d.b), r2 = chart.reception(d.b, d.a);
    const oneWay = major(r1) || major(r2), both = major(r1) && major(r2), any = r1.by.length || r2.by.length;
    const weak = [pa, pb].filter((p) => p.debility.length || p.retrograde || burnt(p)).length;
    const dignified = [pa, pb].every((p) => worth(p) >= 0.6), long = own && slowRising(pa.sign) && slowRising(pb.sign), houses = r1.by.includes('house') && r2.by.includes('house');
    let v = { conjunction: 8 * { angular: 1, succedent: 0.9, cadent: 0.7 }[pb.angularity], trine: 7.5 - weak, sextile: long ? (dignified || oneWay ? 5 : any ? 4 : 3) : 7 - weak, square: long ? 6 - weak : dignified || oneWay ? 4.5 : any ? 3 : own ? 0.5 : 1, opposition: own ? (houses ? 1 : -2) : both ? 2.5 : oneWay ? 0 : -2 }[d.aspect];
    v += both ? 3.5 : oneWay ? 2 : any ? 0.7 : 0;
    v -= 1.2 * (r1.against.length + r2.against.length > 0 ? 1 : 0);
    if (d.aspect === 'conjunction' && (d.a === 'Sun' || d.b === 'Sun')) v -= 2.5; // a union with the Sun also burns
    if (!d.inOrb && v > 0) v *= 0.8;
    if (d.turns && v > 0) v *= 0.35;
    // A planet with a part of its own in the question does not cut the others off by a kind aspect, as Lilly judged at CA 220.
    const block = d.blockers.find((x) => x.power >= 0.35 && !(own && role[x.by] && ['sextile', 'trine'].includes(x.aspect)));
    if (block && v > 0) v = v * (1 - block.power) - 2 * block.power;
    const notes = [];
    if (both) notes.push('each receives the other in a strong dignity'); else if (oneWay) notes.push(`with reception (${major(r1) ? `${d.b} receives ${d.a}` : `${d.a} receives ${d.b}`})`); else if (any) notes.push('with a small reception');
    if (r1.against.length) notes.push(`${d.a} stands in the ${r1.against[0]} of ${d.b}`); if (r2.against.length) notes.push(`${d.b} stands in the ${r2.against[0]} of ${d.a}`);
    if (long && d.aspect === 'square') notes.push('in signs of long ascension, where a square works much like a trine'); if (long && d.aspect === 'sextile') notes.push('in signs of long ascension, where a sextile works more like a square');
    if (d.turns) notes.push('but they are moving apart now, and meet only after one of them turns');
    if (block) notes.push(`but ${block.by} reaches ${block.to} first by ${block.aspect}, in ${span(block.days)}, and ${ctx.when ? 'delays it' : block.power >= 0.95 ? 'prevents it' : 'gets in the way'}`);
    const refs = { conjunction: ['CA 125'], trine: ['CA 125'], sextile: ['CA 125'], square: ['CA 125'], opposition: ['CA 125', 'Frawley 55, 63'] }[d.aspect].concat(long && ['square', 'sextile'].includes(d.aspect) ? ['CA 181, 220, 401'] : [], block ? ['CA 110 to 113, 125, 301', ctx.when ? 'Frawley 52' : 'Frawley 20, 26, 83', 'Warnock 28'] : []);
    return { ...d, block, score: v * w, id: `path.${d.aspect}${oneWay ? '.received' : ''}${block ? '.blocked' : ''}`, refs, text: `${n(d.a)} applies to ${n(d.b)} by ${d.aspect}, exact in ${span(d.days)}${notes.length ? `: ${notes.join('; ')}` : ''}.` };
  }

  const unfit = (p) => P[p].retrograde || P[p].debility.length > 0 || burnt(P[p]); // a poor go-between (CA 317 to 318)
  /** Every way the listed pairs of significators can come together, best first. */
  function allPaths(pairs) {
    const found = [], seen = new Set();
    for (const { a, b, w = 1 } of [...pairs].sort((x, y) => (y.w ?? 1) - (x.w ?? 1))) {
      const key = [a, b].sort().join(); if (a === b || seen.has(key)) continue; seen.add(key);
      const d = heading(a, b);
      if (d) found.push(pathScore(d, w));
      for (const t of X.translations(chart, a, b)) {
        const v = (t.received.length ? 6.5 : 4) * (t.fresh ? 1 : 0.6) * (own && unfit(t.via) ? 0.6 : 1) - (X.isHard(t.aspect) ? 1.5 : 0), end = P[t.to];
        if (own && MALEFIC.includes(t.to) && (end.retrograde || end.debility.length || burnt(end)) && ![t.via, t.from].some((x) => chart.reception(t.to, x).by.length)) { found.push({ ...t, spoiled: true, score: -1.5 * w, id: 'path.translation.spoiled', refs: ['CA 186'], text: `${n(t.via)} carries the light from ${n(t.from)} to ${n(t.to)}, but ${t.to} is an afflicted infortune that nobody receives: the matter is spoiled at the end.` }); continue; }
        found.push({ ...t, score: v * w, id: `path.translation${t.received.length ? '.received' : ''}`, refs: ['CA 111, 125 to 126', 'Frawley 53, 134'], text: `${n(t.via)} carries the light from ${n(t.from)} to ${n(t.to)}, done in ${span(t.days)}${t.received.length ? `, and is received by ${list(t.received)}` : ', without reception'}: a go-between brings it about.` });
      }
      const far = own ? X.carried(chart, a, b) : null;
      if (far) found.push({ ...far, score: (far.received.length ? 6.5 : 4) * 0.6 * w - (X.isHard(far.aspect) ? 1 : 0), id: 'path.chain', refs: ['CA 181 to 183'], text: `The Moon, still within reach of ${n(far.from)}, goes on past ${far.past} to ${n(far.to)}, done in ${span(far.days)}: she carries the light of both to the end.` });
      const link = own && !d && w === 1 ? X.bridge(chart, a, b) : null;
      if (link) found.push({ ...link, score: 4 * w, id: 'path.bridge', refs: ['CA 457'], text: `${n(link.from)} applies to ${n(link.via)} by ${link.aspect}, in ${span(link.days)}, and ${link.via} and ${n(link.to)} receive each other: it reaches ${link.to} through that bond.` });
      for (const c of X.collections(chart, a, b)) {
        if (d && !d.blockers.some((x) => x.power >= 0.35)) continue;
        const v = P[c.via], sick = v.retrograde || burnt(v);
        if (own && topic.office) { if (!sick && v.angularity !== 'cadent') { found.push({ ...c, score: 5 * w, id: 'path.collection.office', refs: ['CA 433 to 434, 446'], text: `${n(a)} and ${n(b)} both hand their light to ${n(c.via)}, which is direct, clear of the Sun and not cadent: the post is obtained through that person.` }); continue; } }
        else if (own && (MALEFIC.includes(c.via) || sick) && ![a, b].every((x) => chart.reception(x, c.via).by.length)) { found.push({ ...c, spoiled: true, score: -1.5 * w, id: 'path.collection.spoiled', refs: ['CA 186'], text: `${n(a)} and ${n(b)} both hand their light to ${n(c.via)}, ${MALEFIC.includes(c.via) ? 'an infortune' : `which is ${v.retrograde ? 'retrograde' : 'combust'}`} that does not receive them both: it spoils the matter.` }); continue; }
        found.push({ ...c, score: [2, 3, 5.5][c.received.length] * w, id: 'path.collection', refs: ['CA 126', 'Frawley 18'], text: `${n(a)} and ${n(b)} both apply to ${n(c.via)}, which collects their light${c.received.length === 2 ? ' and is received by both' : ''}: a third party can join them.` });
      }
      const m = X.mutualReception(chart, a, b);
      const parted = X.separated(chart, a, b)?.inOrb ? 0.3 : 1;
      if (m && !d) found.push({ kind: 'reception', a, b, score: (m.strong ? 4.5 : m.some ? 0.8 : 0.4) * parted * w, id: `path.reception.${m.strong ? 'strong' : 'weak'}`, refs: ['CA 112', 'Frawley 10'], text: `${n(a)} and ${n(b)} receive each other (${m.aBy[0]} and ${m.bBy[0]}), a bond without an aspect${parted < 1 ? ', and they are moving apart' : ''}.` });
      const s = X.shadow(chart, a, b);
      if (s && uses.antiscia && s.applying) found.push({ ...s, kind: 'shadow', score: (s.aspect === 'antiscion' ? 5 : 1.5) * uses.antiscia * w * (d ? 0.4 : 1), id: `path.${s.aspect}`, refs: ['Frawley 16, 26', 'Warnock 75, 131'], text: `${n(a)} and ${n(b)} meet by ${s.aspect} (orb ${s.orb.toFixed(1)}\u00B0), a hidden or indirect link.` });
      if (!d) {
        const l = X.late(chart, a, b);
        const good = l && l.beyond <= 2.5 && l.aspect !== 'opposition' && (l.received || !X.isHard(l.aspect));
        if (l?.aspect === 'opposition') found.push({ ...pathScore(l, w), score: -1.2 * w, kind: 'direct', id: 'path.late.opposition', refs: ['Warnock 47'], text: `${n(a)} and ${n(b)} come to an opposition just after a change of sign, in ${span(l.days)}: a poor omen, or something you would regret.` });
        if (good) found.push({ ...pathScore(l, w), score: (l.received ? 4.5 : 1.5) * w, kind: 'late', id: `path.late${l.received ? '.received' : ''}`, refs: ['Frawley 41 to 42'], text: `${n(a)} and ${n(b)} complete a ${l.aspect} just after a change of sign, in ${span(l.days)}${l.received ? ', with reception by then' : ''}: it comes, with difficulty or delay.` });
      }
    }
    return found.sort((x, y) => y.score - x.score);
  }

  /** Adds the paths as testimonies and reports whether anything perfects at all. */
  function perfection(pairs, { none = -5, scale = 1 } = {}) {
    const all = allPaths(pairs), good = all.filter((p) => p.score >= 1), share = [1, 0.35, 0.2];
    good.slice(0, 3).forEach((p, i) => say(p.id, 'Perfection', p.score * share[i] * scale, p.text, p.refs));
    const bad = all.filter((p) => p.score < 1 && (p.kind === 'direct' || p.spoiled)).slice(0, 2);
    bad.forEach((p) => say(p.id, 'Perfection', Math.min(p.score, -0.5) * (good.length ? 0.4 : 1) * scale, p.text, p.refs));
    const main = pairs[0];
    if (!good.length && main && main.a !== main.b) {
      const turnedBack = X.refrained(chart, main.a, main.b), gone = X.separated(chart, main.a, main.b);
      if (turnedBack) say('path.refrains', 'Perfection', -1.5 * scale, `${n(main.a)} and ${n(main.b)} approach a ${turnedBack.aspect} but one turns back or leaves its sign first.`, ['CA 111', 'Frawley 36']);
      else if (gone?.inOrb) say('path.separating', 'Perfection', -1 * scale, `${n(main.a)} and ${n(main.b)} are parting from a ${gone.aspect} that was exact ${span(gone.days)} ago: the chance has passed.`, ['CA 110', 'Warnock 25']);
      const met = bad.find((p) => p.kind === 'direct' && p.a === main.a && p.b === main.b);
      if (own && met?.aspect === 'square' && !met.block) say('path.hopes', 'Perfection', none * 0.5 * scale, `${n(main.a)} and ${n(main.b)} have only that square, without reception or dignity: hopes, and no ground to say it will be done.`, ['CA 125, 317']);
      else say('path.none', 'Perfection', none * scale, met ? `Nothing better brings ${n(main.a)} and ${n(main.b)} together: no go-between, collection or strong reception.` : `Nothing brings ${n(main.a)} and ${n(main.b)} together: no aspect, go-between, collection or strong reception.`, ['CA 124 to 128', 'Frawley 35', 'Warnock 30 to 38']);
    }
    return { best: good[0] ?? null, all };
  }

  function voidMoon(points = -4) {
    if (!moonAllowed || !chart.moon.voidOfCourse) return;
    if (uses.fortuneMoon && X.moonToFortune(chart)) return; // Barclay: not void while she still meets the Part of Fortune
    const kind = VOID_OK.includes(P.Moon.sign);
    say('moon.void', 'Moon', kind ? points * 0.35 : points, `The Moon is void of course: it completes no aspect before leaving ${SIGNS[P.Moon.sign]}${kind ? ', though in this sign it still performs somewhat' : ''}.`, ['CA 112, 122, 299', 'Frawley 35', 'Warnock 50, 95']);
  }
  function nextMoon(scale = 1) {
    const e = chart.moon.next;
    if (own && !listed && moonAllowed && burnt(P.Moon)) say('moon.combust', 'Moon', -1.8 * scale, `The Moon is combust${P.Moon.towardSun ? ' and still closing on the Sun' : ''}: no affliction hurts her more.`, ['CA 301']);
    if (own && !listed && moonAllowed && e && P[e.b].debility.includes('fall')) say('moon.toFallen', 'Moon', -1 * scale, `The Moon applies to ${n(e.b)}, which is in its fall: trouble and delay.`, ['CA 299']);
    if (own && !listed && moonAllowed && P.Moon.sign === 9 && topic.mode !== 'keep') say('moon.capricorn', 'Moon', -0.8 * scale, 'The Moon is in Capricorn, opposite her own sign.', ['CA 301']);
    if (!moonAllowed || !e || !uses.strictures && scale < 1) return;
    const other = e.b, r = chart.reception('Moon', other), received = r.by.some((k) => k !== 'face');
    if (other === A || other === B) return;
    // A benefic that keeps her from the planet she is wanted for is no help here.
    const bars = A !== 'Moon' && B !== 'Moon' && heading('Moon', B)?.blockers.some((x) => x.by === other && x.power >= 0.35);
    if (BENEFIC.includes(other) && !bars) say('moon.toBenefic', 'Moon', scale * (X.isHard(e.aspect) ? 0.6 : worth(P[other]) > 0 ? 1.8 : 1.2), `The Moon next reaches ${other} by ${e.aspect}, in ${span(e.days)}.`, ['CA 298 to 299']);
    if (MALEFIC.includes(other) && !received) say('moon.toMalefic', 'Moon', scale * (X.isHard(e.aspect) || e.aspect === 'conjunction' ? -1.8 : -0.5), `The Moon next reaches ${other} by ${e.aspect}, in ${span(e.days)}, without reception.`, ['CA 299, 301']);
  }
  /** A planet in its last three degrees shows the condition it is about to have (Frawley 38, 126). */
  function outlook(name) {
    const p = P[name], left = p.retrograde ? p.degree : 30 - p.degree; if (left > 3 || p.stationary) return null;
    const sign = (p.sign + (p.retrograde ? 11 : 1)) % 12, now = worth(p);
    if (now < 1.5 && (RULER[sign] === name || EXALTATION[sign] === name)) return { sign, v: 6, words: `its ${RULER[sign] === name ? 'own sign' : 'exaltation'}: a marked improvement` };
    if (now > -1 && (RULER[(sign + 6) % 12] === name || EXALTATION[(sign + 6) % 12] === name)) return { sign, v: -3, words: `its ${RULER[(sign + 6) % 12] === name ? 'detriment' : 'fall'}: things get worse` };
    return now <= -1.5 ? { sign, v: 1.2, words: 'and leaves its debility behind' } : null;
  }
  const withTail = (name) => chart.nodes.SouthNode.sign === P[name].sign && Math.abs(norm180(P[name].lon - chart.nodes.SouthNode.lon)) <= 5;
  /** Condition of a significator. `s` scales it; `tag` names whose it is. */
  /** The strength of both sides. One planet that rules both is counted once, with the two weights together (2 at most). */
  function strengths(ofMatter, ofPerson, options = {}) {
    if (A === B) state(A, Math.min(2, ofMatter + ofPerson), { ...options, tag: 'querent' });
    else { state(B, ofMatter, { ...options, tag: 'quesited' }); state(A, ofPerson, { ...options, tag: 'querent' }); }
  }

  function state(name, s, { house = true, tag = 'sig', ahead = tag !== 'quesited' || ['condition', 'quality'].includes(topic.mode) } = {}) {
    const p = P[name], w = worth(p);
    if (Math.abs(w) >= 1.5) say(`${tag}.${w > 0 ? 'dignified' : 'debilitated'}`, 'Condition', (w / 3) * 1.6 * s, `${n(name)} is ${worthWords(p)}.`, ['CA 101 to 104, 301']);
    if (p.cazimi) say(`${tag}.cazimi`, 'Condition', 2.5 * s, `${n(name)} is cazimi, in the heart of the Sun.`, ['CA 113', 'Frawley 29']);
    else if (burnt(p)) say(`${tag}.combust`, 'Condition', (p.towardSun ? -3.5 : -2) * (hosted(p) ? 0.5 : 1) * s, `${n(name)} is combust${p.towardSun ? ' and still moving toward the Sun' : ', though now leaving the Sun'}${hosted(p) ? ', but the Sun receives it, which takes away much of the harm' : ''}.`, hosted(p) ? ['CA 113, 220, 256'] : ['CA 113, 300', 'Frawley 23, 39']);
    else if (p.underBeams) say(`${tag}.beams`, 'Condition', -0.7 * s, `${n(name)} is under the Sun\u2019s beams.`, ['CA 113, 300']);
    if (p.retrograde) say(`${tag}.retrograde`, 'Condition', -1 * s, `${n(name)} is retrograde.`, ['CA 299']);
    if (own) {
      if (!p.retrograde && p.stationary?.turns === 'retrograde') say(`${tag}.station`, 'Condition', -0.7 * s, `${n(name)} is in its first station, about to turn back.`, ['CA 299']);
      if (name === 'Moon' && p.slow && !listed) say('moon.slow', 'Condition', -0.5 * s, `${n(name)} moves less than 13\u00B010\u2032 a day, which Lilly treats much like retrograde motion.`, ['CA 80']);
      if (name !== 'Sun' && p.sunDistance >= 175) say(`${tag}.oppositeSun`, 'Condition', -2 * s, `${n(name)} stands opposite the Sun: it can bring nothing to completion.`, ['CA 300']);
      if (withTail(name) && !(p.angularity === 'angular' && w >= 1.5)) say(`${tag}.southNode`, 'Condition', -1.5 * s, `${n(name)} is with the South Node: hindrance and damage.`, ['CA 83, 301']);
    }
    const o = ahead ? outlook(name) : null; if (o) say(`${tag}.${o.v > 0 ? 'improving' : 'worsening'}`, 'Condition', Math.min(6, o.v * s), `${n(name)} is about to enter ${SIGNS[o.sign]}, ${o.words}.`, ['Frawley 38, 44, 126']);
    if (house && p.angularity === 'angular') say(`${tag}.angular`, 'Condition', 1 * s, `${n(name)} is angular, in ${inHouse(name)}.`, ['CA 301', 'Houlding xxiv']);
    if (tag === 'querent' && p.peregrine && !p.debility.length) say('querent.peregrine', 'Condition', -0.9 * s, `${n(name)} is ${worthWords(p)}: little strength to bring it about.`, ['CA 112, 301', 'Warnock 24, 91']);
    if (house && [6, 8, 12].includes(p.house)) say(`${tag}.weakHouse`, 'Condition', -1 * s, `${n(name)} is in ${inHouse(name)}, a weak place.`, ['CA 115', 'Houlding xxiv']);
  }
  function tenants(house, s, label) {
    for (const p of occupants(house)) {
      if (p === A || p === B || (subject !== 1 && p === lord(1))) continue; // you, looking on, are not an affliction
      const w = worth(P[p]);
      if (BENEFIC.includes(p) && P[p].debility.length) say('house.beneficWeak', 'House', -1.2 * s, `${p}, ${worthWords(P[p])}, is in the ${ord(house)} house, ${label}: a benefic too weak to help.`, ['Frawley 119', 'CA 300']);
      else if (BENEFIC.includes(p)) say('house.benefic', 'House', (P[p].retrograde ? 0.8 : 2) * (own && !P[p].own.length ? 0.6 : 1) * s, `${p} is in the ${ord(house)} house, ${label}.`, ['CA 298 to 302', 'Houlding 126']);
      if (MALEFIC.includes(p)) say('house.malefic', 'House', (w >= 1.5 ? -0.4 : -2.4) * s, `${p}, ${worthWords(P[p])}, is in the ${ord(house)} house, ${label}.`, ['CA 299 to 302', 'Houlding 126']);
    }
    if (nodeIn(house).includes('SouthNode')) say('house.southNode', 'House', -1.9 * s, `The South Node is in the ${ord(house)} house, ${label}, and brings loss.`, ['CA 173, 302', 'Frawley 10, 17']);
    if (nodeIn(house).includes('NorthNode')) say('house.northNode', 'House', 1 * s, `The North Node is in the ${ord(house)} house, ${label}, and brings increase.`, ['Frawley 24, 50']);
  }
  /** The two nearest stars at each point count, and all stars together weigh 2 at most either way: they colour an answer and do not make it. */
  function stars(names, s = 1) {
    const room = { 1: 2, [-1]: 2 }, seen = {};
    for (const x of chart.stars) {
      if (!x.tone || !names.includes(x.point) || (seen[x.point] = (seen[x.point] ?? 0) + 1) > 2) continue;
      const side = Math.sign(x.tone), size = Math.min(room[side], Math.abs(x.tone) * (x.book ? (x.orb <= 1 ? 1.3 : 0.5) : 0.5) * s * uses.stars); room[side] -= size;
      say(side > 0 ? 'star.good' : 'star.bad', 'Fixed star', side * size, `${x.point.startsWith('cusp ') ? `The ${ord(Number(x.point.slice(5)))} cusp` : n(x.point)} is with the star ${x.label} (orb ${x.orb.toFixed(1)}\u00B0), of the nature of ${x.nature.replace(', ', ' and ')}.`, [x.book ?? 'nature: general knowledge']);
    }
  }
  function outers(points, s = 1) {
    if (!uses.outers) return;
    const sense = { Uranus: 'sudden breaks and separation', Neptune: 'confusion or deception', Pluto: 'being forced out' };
    for (const o of Object.keys(sense)) for (const { label, lon } of points) {
      const orb = Math.abs(norm180(P[o].lon - lon)), opp = Math.abs(180 - orb);
      if (orb <= 2.5 || opp <= 1.5) say(`outer.${o}`, 'Outer planet', -1.6 * s * uses.outers, `${o} stands ${orb <= 2.5 ? 'on' : 'opposite'} ${label} (within ${Math.min(orb, opp).toFixed(1)}\u00B0): ${sense[o]}.`, ['Frawley 61, 68', 'Warnock 19, 84, 113, 128']);
    }
  }
  const cuspPoint = (house) => ({ label: `the cusp of the ${ord(house)}`, lon: chart.cusps[house] });
  const planetPoint = (p) => ({ label: n(p), lon: P[p].lon });

  /** Accidental power for contests: place and trouble count far more than dignity (Frawley 12, 16, 28). */
  function power(name, own, enemy) {
    const p = P[name], why = []; let v = 0;
    const add = (x, t) => { v += x; why.push(t); };
    if (enemy && nearCusp(p.lon, enemy, 5, 30) && p.house === enemy) add(-3.5, `in the other side\u2019s house`);
    else if (p.house === own) add(3.5, 'in its own house');
    else if (p.house === 10) add(3.5, 'in the 10th, on top');
    else if ([1, 4, 7].includes(p.house)) add(2, `angular in the ${ord(p.house)}`);
    else if (p.house === 11) add(1, 'in the 11th');
    else if ([6, 12].includes(p.house)) add(-2.5, `weak in the ${ord(p.house)}`);
    else if (p.house === 8) add(-1.5, 'weak in the 8th');
    else if ([3, 9].includes(p.house)) add(-0.7, `cadent in the ${ord(p.house)}`);
    if (Math.abs(norm180(p.lon - chart.mc)) <= 3) add(2, 'on the Midheaven, in charge');
    if (uses.antiscia) for (const a of [1, 10]) if (Math.abs(norm180(p.antiscion - chart.cusps[a])) <= 1.5) add(1.5, `with its antiscion on the ${a === 1 ? 'Ascendant' : 'Midheaven'}`);
    if (p.cazimi) add(5, 'cazimi'); else if (burnt(p)) add(-5, 'combust'); else if (p.underBeams) add(-1, 'under the beams');
    if (p.retrograde) add(-1.5, 'retrograde');
    if (p.own.includes('exaltation')) add(2, 'exalted'); else if (p.own.includes('house')) add(1.5, 'in its own sign'); else if (p.debility.length) add(-1.5, `in ${p.debility[0]}`);
    for (const [node, x] of [['NorthNode', 1.5], ['SouthNode', -2]]) if (Math.abs(norm180(p.lon - chart.nodes[node].lon)) <= 3) add(x, `with the ${node === 'NorthNode' ? 'North' : 'South'} Node`);
    for (const x of chart.aspects) {
      if (!x.inSign || x.orb > 3 || (x.a !== name && x.b !== name)) continue;
      const o = x.a === name ? x.b : x.a; if (!P[o].classical || o === A || o === B) continue;
      const kind = P[o].debility.length ? -1 : BENEFIC.includes(o) ? 1 : MALEFIC.includes(o) && !major(chart.reception(name, o)) ? -1 : 0;
      if (kind) add(kind * (X.isHard(x.aspect) || x.aspect === 'conjunction' ? 1.5 : 0.9), `${kind > 0 ? 'helped' : 'hurt'} by ${o}`);
    }
    return { v, why };
  }

  // ---------- one method per kind of question ----------

  let timingPath = null;
  const methods = {
    union() {
      const pairs = [{ a: A, b: B }];
      if (['money_owed', 'inherit', 'estate'].includes(topic.id)) { addRole(lord(h(2)), 'your purse'); pairs.push({ a: lord(h(2)), b: B, w: 0.9 }); }
      if (topic.id === 'money_owed') { const w = worth(P[B]); say(w >= 1.5 ? 'debt.canPay' : 'debt.cannotPay', 'Condition', w >= 1.5 ? 2 : w < 0 || w === 0.2 ? -2.5 : -1, `${n(B)} is ${worthWords(P[B])}: ${w >= 1.5 ? 'they have the money' : 'they do not have the full amount'}.`, ['Frawley 31, 41']); }
      if (topic.id === 'wage' && subject !== 1) { const pay = lord(11); addRole(pay, 'the institution\u2019s money'); if (pay !== A) pairs.push({ a: A, b: pay, w: 0.9 }); if (pay !== 'Moon') pairs.push({ a: 'Moon', b: pay, w: 0.75 }); }
      if (topic.id === 'parcel') { const pack = lord(h(8)); addRole(pack, 'the package'); pairs.unshift({ a: A, b: pack }); pairs.push({ a: lord(h(2)), b: pack, w: 0.8 }); if (moonHelps) pairs.push({ a: 'Moon', b: pack, w: 0.8 }); }
      if (topic.id === 'message') { const other = lord(h(7)); addRole(other, 'the other person'); pairs.push({ a: A, b: other, w: 0.9 }, { a: A, b: 'Mercury', w: 0.6 }); if (other !== A && other !== B) { const r = [A, ...(moonHelps ? ['Moon'] : [])].map((to) => [to, chart.reception(other, to)]), bad = r.find(([, x]) => x.against.length), good = r.find(([, x]) => major(x)); if (bad) say('love.theyDislikeYou', 'Reception', -2.2, `${n(other)} stands in the ${bad[1].against[0]} of ${n(bad[0])}: not well disposed to you.`, ['Frawley 67 to 68']); else if (good) say('love.theyValueYou', 'Reception', 1.4, `${n(other)} stands in the ${good[1].by[0]} of ${n(good[0])}: well disposed to you.`, ['Frawley 58 to 68']); } }
      if (moonHelps) pairs.push({ a: 'Moon', b: B, w: A === B ? 0.35 : 0.75 });
      for (const p of occupants(H)) if (p !== A && p !== B && p !== 'Moon' && nearCusp(P[p].lon, H, 5, 10)) { addRole(p, `in the house of ${topic.thing}`); pairs.push({ a: A, b: p, w: 0.5 }); }
      if (topic.lover) pairs.push(...naturalPairs());
      if (A === B) say('one.ruler', 'Perfection', 3, `${A} rules both ${who} and ${topic.thing}: they are already tied together.`, ['Warnock 50, 56, 60']);
      const { best } = perfection(pairs, { none: A === B ? 0 : own && topic.returns ? -2.5 : -5 });
      timingPath = best;
      // Dwelling in houses (CA 126 to 127, 304, 445)
      if (B !== A && P[B].house === Q) say('house.theyCome', 'House', 3.5, `${n(B)} is in the ${ord(Q)} house: ${topic.thing} comes to ${who}.`, ['CA 126, 304, 445']);
      if (A !== B && P[A].house === H) say('house.youGo', 'House', topic.id === 'job_get' ? 2.5 : 1.2, `${n(A)} is in the ${ord(H)} house: ${who === 'you' ? 'you want' : `${who} wants`} this and must work for it.`, ['CA 304, 445']);
      if ((moonHelps || (B === 'Moon' && A !== 'Moon')) && P.Moon.house === H) say('house.moonThere', 'House', 1.2, `The Moon is in the ${ord(H)} house, the house of the matter${B === 'Moon' ? ', and rules it' : ''}.`, ['CA 304, 444, 457']);
      tenants(H, 0.9, `the house of ${topic.thing}`);
      if (A === B) state(A, 2, { tag: 'querent' }); else { state(B, 0.7, { tag: 'quesited' }); state(A, topic.asker ? 0.3 : 1.1, { tag: 'querent' }); }
      voidMoon(best?.kind === 'late' ? -1.2 : best && best.a !== 'Moon' ? -2 : -4); nextMoon(0.8);
      stars([A, B, `cusp ${H}`], 0.8);
      if (topic.lover) { regard(0.8); lovers(); }
      if (topic.gain) wealth();
      if (topic.fertility) fertility();
      if (topic.id === 'job_get') {
        const rival = lord(h(7)), r = chart.reception(A, B);
        if (major(r) && A !== B) say('job.received', 'Reception', 1.5, `${n(B)} receives ${n(A)}: the employer is well disposed.`, ['CA 445', 'Warnock 52']);
        if (r.against.length) say('job.unwelcome', 'Reception', -1.5, `${n(A)} stands in the ${r.against[0]} of ${n(B)}: the fit is poor.`, ['CA 301', 'Warnock 50, 56']);
        if (P[B].house === h(7) && B !== A && Q !== h(7)) say('job.theirPocket', 'House', -2.2, `${n(B)} is in the 7th house, in a competitor\u2019s pocket.`, ['Frawley 33']);
        const mine = heading(A, B), theirs = rival !== A && rival !== B ? heading(rival, B) : null;
        if (theirs && theirs.inOrb && (!mine || theirs.days < mine.days) && !X.isHard(theirs.aspect)) say('job.rival', 'Perfection', -2, `${rival} (a competitor) reaches ${n(B)} first, in ${span(theirs.days)}.`, ['Frawley 33']);
      }
      if (topic.authority) { const j = lord(h(topic.authority)); addRole(j, 'the authority'); const r = chart.reception(A, j); if (major(r)) say('authority.receives', 'Reception', 1.5, `${n(j)} receives ${n(A)}: the authority favours ${who}.`, ['CA 374']); if (r.against.length) say('authority.against', 'Reception', -1.5, `${n(A)} stands in the ${r.against[0]} of ${n(j)}.`, ['CA 374']); }
      outers([cuspPoint(H), planetPoint(B)], 0.7);
    },

    love() {
      const pairs = [{ a: A, b: B }]; if (moonHelps) pairs.push({ a: 'Moon', b: B, w: 0.6 }); pairs.push(...naturalPairs());
      const all = allPaths(pairs), best = all.find((p) => p.score >= 1); timingPath = best ?? all[0] ?? null;
      if (best) say(best.id, 'Perfection', best.score * 0.6, best.text, best.refs);
      else if (A !== B) say('path.none', 'Perfection', -2.2, `Nothing joins ${n(A)} and ${n(B)}: no aspect, go-between or strong reception.`, ['CA 304 to 305', 'Warnock 30 to 38']);
      const worst = all.find((p) => p.kind === 'direct' && p.score < 0); if (worst) say(worst.id, 'Perfection', worst.score, worst.text, worst.refs);
      const gone = A !== B && !best ? X.separated(chart, A, B) : null; if (gone?.inOrb) say('path.separating', 'Perfection', -2, `${n(A)} and ${n(B)} are parting from a ${gone.aspect} that was exact ${span(gone.days)} ago.`, ['CA 110', 'Warnock 25']);
      regard(1);
      if (A !== B && P[B].house === Q) say('house.theyCome', 'House', 2, `${n(B)} is in the ${ord(Q)} house: the other person cares more and comes to you.`, ['CA 304']);
      if (A !== B && P[A].house === H) say('house.youGo', 'House', -0.8, `${n(A)} is in the ${ord(H)} house: you care more, and they hold the power.`, ['CA 304', 'Warnock 35']);
      const mode = modeOf(chart.houses[Q].sign);
      if (mode === 'fixed') say('angles.fixed', 'House', 1.5, 'Fixed signs hold the 1st and 7th: things stay as they are.', ['Warnock 19 to 20', 'CA 300']);
      if (mode === 'movable') say('angles.movable', 'House', -1, 'Movable signs hold the 1st and 7th: things change quickly.', ['CA 300', 'Warnock 81']);
      if (chart.houses[Q].degree >= 27) say('angles.late', 'House', -1, 'The last degrees of a sign are rising: the situation is about to change.', ['CA 122, 298', 'Warnock 22 to 23']);
      tenants(H, 1.1, 'the house of the partner'); tenants(Q, 0.8, 'your own house');
      strengths(0.7, 0.6, { house: false });
      voidMoon(-1.5); nextMoon(0.8); lovers(); stars([A, B, `cusp ${Q}`, `cusp ${H}`]);
      outers([cuspPoint(Q), cuspPoint(H), planetPoint(A), planetPoint(B)]);
    },

    contest() {
      if (!names) addRole(B, topic.siege ? 'the one holding the place' : topic.court ? 'the opponent' : 'the other side');
      const [ours, others] = topic.siege ? ['the attackers', 'the place under attack'] : ['your side', 'the other side'];
      const mine = power(A, Q, topic.siege ? 0 : H), theirs = A === B ? { v: 0, why: [] } : power(B, H, Q);
      if (A !== B) {
        const gap = mine.v - theirs.v;
        say(gap > 0 ? 'contest.stronger' : 'contest.weaker', 'Strength', Math.max(-9, Math.min(9, gap)) || 0.01, `${n(A)}: ${mine.why.join(', ') || 'nothing notable'}. ${n(B)}: ${theirs.why.join(', ') || 'nothing notable'}. ${cap(gap > 0 ? ours : others)} ${topic.siege && gap > 0 ? 'are' : 'is'} stronger.`, ['Frawley 12, 16, 28', 'CA 369, 373']);
      }
      for (const [house, s] of [[Q, 1], [H, -1]]) {
        const side = s > 0 ? ours : others;
        for (const p of occupants(house)) {
          if (p === A || p === B || !nearCusp(P[p].lon, house, 3, 3)) continue;
          const good = BENEFIC.includes(p) && !P[p].debility.length, bad = MALEFIC.includes(p) || P[p].debility.length;
          if (good || bad) say(good ? 'contest.cuspHelp' : 'contest.cuspHarm', 'House', (good ? 2 : -2.2) * s, `${p} sits on the cusp of the ${ord(house)} and ${good ? 'helps' : 'hurts'} ${side}.`, ['Frawley 11', 'CA 367, 375']);
        }
        if (nodeIn(house).includes('NorthNode')) say('contest.node', 'House', 1 * s, `The North Node is with ${side}.`, ['Frawley 10, 24']);
        if (nodeIn(house).includes('SouthNode')) say('contest.node', 'House', -1.5 * s, `The South Node is with ${side}.`, ['Frawley 10, 17']);
      }
      if (moonHelps) {
        const { next, last } = X.neighbours(chart, 'Moon'), s = topic.vote ? 3 : 1.5;
        const to = next && (next.with === A || next.with === B) ? next : null;
        if (to) say('contest.moonTo', 'Moon', (to.with === A ? s : -s), `The Moon${topic.vote ? ' (the voters)' : ''} next goes to ${n(to.with)}, in ${span(to.days)}.`, ['Frawley 14, 20', 'CA 376']);
        else if (!topic.vote && last && (last.with === A || last.with === B)) say('contest.moonFrom', 'Moon', last.with === A ? 0.7 : -0.7, `The Moon last left ${n(last.with)}.`, ['CA 366, 376']);
      }
      if (topic.court) {
        const w = worth(P[A]); if (w <= -1.5) say('court.unfit', 'Condition', -2.5, `${n(A)} is ${worthWords(P[A])}: in no shape to carry a case.`, ['Warnock 81', 'CA 370, 373']);
        if (chart.houses[Q].degree >= 27) say('angles.late', 'House', -1.2, 'The last degrees of a sign are rising: the case is close to its end.', ['Warnock 81', 'CA 122']);
        const J = lord(10), V = lord(4); addRole(J, 'the judge'); addRole(V, 'the verdict');
        if (J !== A && J !== B) {
          const rA = chart.reception(A, J), rB = chart.reception(B, J), f = (r) => (major(r) ? 1.8 : 0) - (r.against.length ? 1.8 : 0);
          const v = f(rA) - f(rB); if (v) say('court.judge', 'Reception', v, `${n(J)} ${v > 0 ? 'leans toward your side' : 'leans toward the other side'} by reception.`, ['CA 374', 'Frawley 26']);
          if (P[J].retrograde) say('court.judgeSlow', 'Condition', -0.5, `${n(J)} is retrograde: the court delays or does not follow due order.`, ['CA 374']);
        }
        if (V !== A && V !== B && A !== B) { const a = heading(V, A), b = heading(V, B); if (a || b) { const mineFirst = a && (!b || a.days < b.days); say('court.verdict', 'Perfection', mineFirst ? 1.8 : -1.8, `${n(V)} goes first to ${n(mineFirst ? A : B)}.`, ['Frawley 25', 'CA 375']); } }
        const d = A === B ? null : heading(A, B), m = A === B ? null : X.mutualReception(chart, A, B);
        if (d && !X.isHard(d.aspect)) remark('Settling out of court', m ? 'The two sides can settle without a trial.' : 'The two sides can settle, but only after one round in court.', ['CA 372']);
        else if (d && m) remark('Settling out of court', 'They come to terms, but only after one round in court.', ['CA 372']);
      }
      timingPath = A === B ? null : heading(A, B);
      if (A === B) for (const p of occupants(Q)) if (MALEFIC.includes(p)) say('contest.cuspHarm', 'House', -2, `${p} in the ${ord(Q)} house hurts your side.`, ['CA 375']);
      stars([A], 0.8);
    },

    title() {
      const pairs = [{ a: A, b: B }];
      const { best } = perfection(pairs, { none: A === B ? 0 : -4 }); timingPath = best;
      if (P[A].house === 10) say('title.inTenth', 'House', 3, `${n(A)} is in the 10th, the house of victory.`, ['Frawley 22']); if (P[B].house === Q && A !== B) say('house.theyCome', 'House', 3, `${n(B)} is in the ${ord(Q)} house.`, ['Frawley 22', 'CA 445']);
      const rival = CLASSICAL.filter((p) => p !== A && p !== B && nearCusp(P[p].lon, 10, 3, 5)); if (rival.length) say('title.someoneElse', 'House', -2, `${list(rival)} sits on the Midheaven: someone else takes it.`, ['Frawley 22']);
      const next = X.neighbours(chart, 'Moon').next; if (next?.with === B && A !== 'Moon' && A !== B) say('title.moonOther', 'Moon', -1.2, `The Moon, not your ruler, goes to ${n(B)}: another takes it.`, ['Frawley 22']);
      const p = P[A], mine = power(A, Q, h(7)); if (mine.why.length) say(mine.v > 0 ? 'contest.stronger' : 'contest.weaker', 'Strength', Math.max(-4, Math.min(4, mine.v * 0.7)), `${n(A)}: ${mine.why.join(', ')}.`, ['Frawley 12, 23 to 24']);
      for (const [node, x, w] of [['SouthNode', -3, 'diminishes'], ['NorthNode', 2, 'increases']]) { const gap = norm180(chart.nodes[node].lon - p.lon) * (p.retrograde ? -1 : 1); if (gap > 0 && gap < 12 && chart.nodes[node].sign === p.sign) say('title.nodeAhead', 'Perfection', x, `${n(A)} moves next to the ${node === 'NorthNode' ? 'North' : 'South'} Node, which ${w}.`, ['Frawley 23 to 24']); }
      nextMoon(0.5);
    },

    condition() {
      strengths(1.8, 0.8); if (A !== B && P[B].peregrine && !P[B].debility.length) say('quesited.peregrine', 'Condition', -1.5, `${n(B)} is ${worthWords(P[B])}, with no strength of its own.`, ['CA 112, 299', 'Frawley 39']);
      tenants(H, 1.2, `the house of ${topic.thing}`);
      if (A !== B) {
        const toMe = chart.reception(B, A), mine = chart.reception(A, B), pairs = [{ a: A, b: B }]; if (moonHelps) pairs.push({ a: 'Moon', b: B, w: 0.6 });
        if (toMe.against.length) say('matter.harmsYou', 'Reception', -2, `${n(B)} stands in the ${toMe.against[0]} of ${n(A)}: it does not do you good.`, ['Frawley 47 to 48', 'CA 301']);
        if (major(toMe)) say('matter.servesYou', 'Reception', 1.6, `${n(B)} stands in the ${toMe.by[0]} of ${n(A)}: it serves your interest.`, ['CA 112', 'Frawley 47']);
        if (mine.against.length) say('matter.unhappy', 'Reception', -1.8, `${n(A)} stands in the ${mine.against[0]} of ${n(B)}: you would not be happy with it.`, ['CA 301', 'Warnock 50, 56']);
        const all = allPaths(pairs), best = all.find((p) => p.score >= 1), bad = all.find((p) => p.kind === 'direct' && p.score < 0);
        if (best) { say(best.id, 'Perfection', Math.min(1.5, best.score * 0.25), best.text, best.refs); timingPath = best; } else say('path.none', 'Perfection', -1, `Nothing joins ${n(A)} and ${n(B)}.`, ['CA 124 to 128']);
        if (bad) say(bad.id, 'Perfection', bad.score, bad.text, bad.refs);
        if (P[B].house === Q) say('house.theyCome', 'House', 2, `${n(B)} is in the ${ord(Q)} house and comes to you.`, ['CA 126, 445']);
      } else say('one.ruler', 'Perfection', 1.5, `${A} rules both ${who} and ${topic.thing}.`, ['Warnock 50, 56, 60']);
      if (topic.profitHouse) {
        const F = lord(h(topic.profitHouse)); addRole(F, 'the profit'); const p = P[F], w = worth(p);
        if (F !== B && F !== A) { say(w > 0 ? 'profit.good' : 'profit.poor', 'Condition', (w / 3) * 2.2, `${n(F)} is ${worthWords(p)}.`, ['Frawley 38 to 44', 'Houlding 87']); if (burnt(p)) say('profit.combust', 'Condition', -2, `${n(F)} is combust: the profit is destroyed.`, ['Frawley 39']); }
        tenants(h(topic.profitHouse), 0.7, 'the house of its profit');
      }
      if (topic.journey) for (const [house, label] of [[1, 'the start'], [10, 'the way'], [7, 'the destination'], [4, 'the return']]) if (house !== H) tenants(house, 0.5, `${label} of the journey`);
      voidMoon(-2); nextMoon(1); stars([B, `cusp ${H}`, A]); outers([cuspPoint(H), planetPoint(B)]);
    },

    property() {
      const seven = lord(h(7)), four = lord(h(4)), ten = lord(h(10)), sell = topic.side === 'sell';
      role[B] = role[B].filter((r) => r !== topic.thing); if (!role[B].length) delete role[B];
      addRole(seven, sell ? 'the buyer or tenant' : topic.side === 'rent' ? 'the landlord' : 'the seller'); addRole(four, 'the property'); addRole(ten, 'the price');
      const pairs = [{ a: A, b: seven }]; if (moonHelps && seven !== 'Moon') pairs.push({ a: 'Moon', b: seven, w: 0.7 });
      if (four !== A && four !== seven) pairs.push(sell ? { a: seven, b: four, w: 0.7 } : { a: A, b: four, w: own ? 1 : 0.8 });
      if (own && !sell && moonHelps && four !== 'Moon' && four !== seven) pairs.push({ a: 'Moon', b: four, w: 0.6 }); // CA 205, 220
      const others = occupants(h(7)).filter((p) => p !== A && p !== seven && p !== 'Moon'); for (const p of others) { addRole(p, 'in the house of the other side'); pairs.push({ a: A, b: p, w: 0.6 }); }
      if (A === seven) say('one.ruler', 'Perfection', 2, `${A} rules both sides of the deal.`, ['Warnock 50, 60']);
      const done = [seven, ...others].filter((p) => p !== A).map((p) => X.separated(chart, A, p)).find((g) => g?.inOrb && g.aspect !== 'opposition' && (X.mutualReception(chart, g.a, g.b) || chart.reception(g.a, g.b).by.length || chart.reception(g.b, g.a).by.length));
      const { best } = perfection(pairs, { none: A === seven ? 0 : done ? -1.5 : -5 }); timingPath = best;
      if (!best && done) say('deal.done', 'Perfection', 3, `${n(done.a)} has just completed a ${done.aspect} with ${n(done.b)}, with reception: the deal may already be settled.`, ['Frawley 50, 57']);
      if (P[four].house === Q || P[A].house === h(4)) say('deal.houses', 'House', sell ? 0.5 : 2, P[four].house === Q ? `${n(four)} is in the ${ord(Q)} house.` : `${n(A)} is in the ${ord(h(4))} house.`, ['CA 205']);
      if (seven !== A && P[seven].house === Q) say('house.theyCome', 'House', 2.5, `${n(seven)} is in the ${ord(Q)} house: the other side comes to you.`, ['CA 304, 376']);
      state(four, sell ? 0.7 : 1.5, { tag: 'property' }); tenants(h(4), sell ? 0.6 : 1.3, 'the house of the property');
      if (four !== ten) { const f = worth(P[four]), t = worth(P[ten]); if (Math.abs(f - t) >= 1.5) { const text = f > t ? 'The property is in better shape than its price: the price is low for what it is.' : 'The price is in better shape than the property: the price is too high for what it is.'; remark('The price', text, ['Warnock 86, 102']); say('deal.price', 'Condition', sell ? (f > t ? 0.4 : -0.8) : f > t ? 1 : -2.6, text, ['Warnock 86, 102']); } }
      state(seven, sell ? 0.9 : 0.4, { house: sell, tag: 'quesited' }); if (A !== seven && A !== four) state(A, 1, { tag: 'querent' }); voidMoon(-3); nextMoon(0.7); stars([four, `cusp ${h(4)}`, seven], 0.7); outers([cuspPoint(h(4)), planetPoint(four), cuspPoint(h(7))], 0.7);
    },

    stay() {
      const here = A, there = B, home = lord(h(4)); addRole(home, 'the present home');
      const score = (name) => { const p = P[name]; return worth(p) + (p.angularity === 'angular' ? 1 : [6, 8, 12].includes(p.house) ? -1.2 : 0) - (burnt(p) ? 3 : 0) - (p.retrograde ? 0.8 : 0); };
      if (here !== there) {
        const gap = Math.max(-4, Math.min(4, (score(here) + (home !== there && home !== here ? 0.5 * score(home) : 0)) - score(there)));
        say(gap > 0 ? 'stay.stronger' : 'stay.weaker', 'Strength', gap || 0.01, `${n(here)} is ${worthWords(P[here])} in ${inHouse(here)}; ${n(there)} is ${worthWords(P[there])} in ${inHouse(there)}. ${gap > 0 ? 'Here looks better.' : 'There looks better.'}`, ['CA 370 to 371', 'Frawley 47 to 51']);
        const r = chart.reception(there, here); if (r.against.length) say('stay.thereHarms', 'Reception', 2, `${n(there)} stands in the ${r.against[0]} of ${n(here)}: the new place does you harm.`, ['Frawley 47 to 48']); if (major(r)) say('stay.thereWelcomes', 'Reception', -1.5, `${n(there)} stands in the ${r.by[0]} of ${n(here)}: the new place serves you.`, ['Frawley 47 to 48']);
        if (P[here].house === H) say('stay.goingThere', 'House', -2, `${n(here)} is already in the ${ord(H)} house, the place you would go to.`, ['Frawley 47 to 51', 'Warnock 86']);
      }
      for (const [house, s, l] of [[Q, 1, 'where you are'], [h(4), 0.8, 'the present home'], [H, -1, 'where you would go']]) tenants(house, s, l);
      const flow = (name) => { const { last, next } = X.neighbours(chart, name); if (!last || !next) return 0; const bad = (e) => MALEFIC.includes(e.with), good = (e) => BENEFIC.includes(e.with); return bad(last) && good(next) ? -1 : good(last) && bad(next) ? 1 : 0; };
      for (const name of new Set([A, 'Moon'])) { const f = flow(name); if (f) say(f > 0 ? 'stay.flowStay' : 'stay.flowGo', 'Moon', 2.2 * f, `${n(name)} leaves ${f > 0 ? 'a benefic for a malefic: stay' : 'a malefic for a benefic: go'}.`, ['CA 370 to 371']); }
      if (home !== here && P[home].house === h(7)) say('stay.homeInSeventh', 'House', 1.8, `${n(home)} is in the ${ord(h(7))} house: an argument against moving.`, ['CA 212', 'Warnock 99']);
      if (modeOf(P[A].sign) === 'fixed') say('stay.fixed', 'Condition', 1, `${n(A)} is in a fixed sign, which stays put.`, ['Frawley 49']);
      if (P[A].degree >= 28) say('stay.leavingSign', 'Condition', -1.5, `${n(A)} is about to leave its sign: a move is close.`, ['Warnock 22 to 23', 'Frawley 126']);
      if (chart.moon.voidOfCourse) say('stay.void', 'Moon', 1.2, 'The Moon is void of course: nothing changes.', ['Frawley 35']);
      outers([cuspPoint(Q), cuspPoint(h(4))], 0.8); timingPath = here === there ? null : heading(here, there);
    },

    /**
     * Will they go, or still be there on a given day? This asks what happens; `stay` above asks what is best. Here is the 1st, the
     * present home the 4th, the other place the 7th (Warnock 86). Yes means they go.
     */
    leave() {
      const home = lord(h(4)), last = (p) => (P[p].retrograde ? P[p].degree <= 2 : P[p].degree >= 28), mode = (sign) => modeOf(sign); addRole(home, 'the present home');
      const pairs = [{ a: A, b: B }]; if (moonHelps) pairs.push({ a: 'Moon', b: B, w: 0.8 });
      const { best } = perfection(pairs, { none: -2.5, scale: 0.8 }); timingPath = best;
      if (P[B].house === Q) say('leave.placeComes', 'House', 2.5, `${n(B)} is in the ${ord(Q)} house: the other place draws you in.`, ['Warnock 133', 'CA 126, 304']);
      if (P[A].house === H) say('leave.going', 'House', 2.5, `${n(A)} is already in the ${ord(H)} house, the place you would go to.`, ['Frawley 47 to 51', 'Warnock 86']);
      if (P[A].house === h(4)) say('leave.atHome', 'House', -2.2, `${n(A)} is in the ${ord(h(4))} house, your present home: you stay.`, ['Warnock 88 to 89']);
      if (home !== A && P[home].house === H) say('leave.homeInSeventh', 'House', -1.2, `${n(home)} is in the ${ord(H)} house: an argument against moving.`, ['CA 212', 'Warnock 99']);
      const m = mode(P[A].sign), rising = mode(chart.houses[Q].sign);
      say(`leave.${m}`, 'Condition', { fixed: -2.4, common: 0.5, movable: 1 }[m], `${n(A)} is in ${m === 'fixed' ? 'a fixed sign, which stays put' : m === 'movable' ? 'a movable sign, which shows change' : 'a common sign, which shows travel'}.`, m === 'common' ? ['Warnock 89'] : ['Frawley 49 to 50', 'CA 300']);
      if (moonHelps && mode(P.Moon.sign) !== 'common') say('leave.moonSign', 'Moon', mode(P.Moon.sign) === 'fixed' ? -0.8 : 0.5, `The Moon is in a ${mode(P.Moon.sign)} sign.`, ['CA 300']);
      if (rising !== 'common') say('leave.angles', 'Condition', rising === 'fixed' ? -0.8 : 0.8, `${cap(rising)} signs are on the ${ord(Q)} and ${ord(H)} houses: ${rising === 'fixed' ? 'things are likely to go on as they are' : 'things are on the move'}.`, [rising === 'fixed' ? 'Warnock 97' : 'Warnock 133']);
      if (last(A)) say('leave.changing', 'Condition', 2.4, `${n(A)} is about to leave its sign: a change is at hand.`, ['Warnock 98 to 99', 'Frawley 126']);
      if (home !== A && last(home)) say('leave.homeChanging', 'Condition', 1.4, `${n(home)} is about to leave its sign: the home is about to change.`, ['Warnock 98 to 99']);
      if (chart.houses[Q].degree >= 27) say('leave.lastDegrees', 'Condition', 1.2, `The last degrees of ${SIGNS[chart.houses[Q].sign]} are on the ${ord(Q)} cusp: the situation is about to change.`, ['Warnock 98 to 99']);
      if (P[A].stationary) say('leave.still', 'Condition', -1.5, `${n(A)} is standing still.`, ['Frawley 46']);
      for (const [house, s, l] of [[Q, 1, 'where you are'], [h(4), 0.8, 'the present home']]) for (const p of occupants(house)) {
        if (p === A || p === B || p === home) continue; const bad = MALEFIC.includes(p) && worth(P[p]) < 1.5;
        if (bad) say('leave.pushed', 'House', 0.9 * s, `${p}, ${worthWords(P[p])}, is in the ${ord(house)} house, ${l}, and makes it hard to stay.`, ['CA 212 to 214']); else if (BENEFIC.includes(p) && !P[p].debility.length) say('leave.comfort', 'House', -0.9 * s, `${p} is in the ${ord(house)} house, ${l}, and makes it good to stay.`, ['CA 214']);
      }
      const from = X.neighbours(chart, 'Moon').last?.with; if (moonHelps && (BENEFIC.includes(from) || MALEFIC.includes(from))) say('leave.moonFrom', 'Moon', BENEFIC.includes(from) ? -0.5 : 0.5, `The Moon has just left ${from}, ${BENEFIC.includes(from) ? 'which speaks for staying' : 'which speaks for going'}.`, ['CA 213 to 214']);
      voidMoon(-3);
      if (uses.outers) for (const [point, l] of [[Q, 'where you are'], [h(4), 'the present home']]) { const orb = Math.abs(norm180(P.Uranus.lon - chart.cusps[point])); if (orb <= 2.5) say('leave.uranus', 'Outer planet', 1.2 * uses.outers, `Uranus stands on the ${ord(point)} cusp (within ${orb.toFixed(1)}\u00B0), ${l}: a sudden change.`, ['Frawley 61, 68', 'Warnock 19, 84']); }
      const size = (p) => worth(P[p]) + (P[p].angularity === 'angular' ? 1 : [6, 8, 12].includes(P[p].house) ? -1.2 : 0) - (burnt(P[p]) ? 3 : 0) - (P[p].retrograde ? 0.8 : 0), better = size(A) + (home !== A && home !== B ? 0.5 * size(home) : 0) - size(B);
      remark('Where you would be better off', Math.abs(better) < 0.8 ? `${n(A)} is ${worthWords(P[A])} and ${n(B)} is ${worthWords(P[B])}: neither place is clearly the better one.` : `${n(A)} is ${worthWords(P[A])} in ${inHouse(A)}; ${n(B)} is ${worthWords(P[B])} in ${inHouse(B)}. ${better > 0 ? 'Where you are now looks better' : 'The other place looks better'}, which is a separate matter from what will happen.`, ['CA 212, 370 to 371', 'Warnock 131 to 133']);
      const boss = lord(h(10)), work = chart.reception(boss, home).by.length || P[boss].house === h(4); if (work && boss !== A) remark('Work and home', `${n(boss)}, ruler of the ${ord(h(10))}, ${P[boss].house === h(4) ? `is in the ${ord(h(4))} house` : `stands in a dignity of ${n(home)}`}: work is tied to the present home.`, ['Warnock 132']);
    },

    keep() {
      const heavy = X.lighter(A, B) ? B : A, p = P[heavy];
      if (p.angularity === 'angular' && p.house !== 4) say('keep.angular', 'House', 3.5, `${n(heavy)}, the slower of the two, is angular in ${inHouse(heavy)}: the post is kept.`, ['CA 447']);
      else if (p.raw >= 1 && p.raw <= 6 && p.house !== 1) say('keep.under', 'House', -2.5, `${n(heavy)}, the slower of the two, is under the earth in ${inHouse(heavy)}.`, ['CA 447']);
      if (A !== B) { const all = allPaths([{ a: A, b: B }]), best = all.find((x) => x.score >= 1); timingPath = best ?? null; if (best) say(best.id, 'Perfection', best.score * 0.6, best.text, best.refs); const gone = !best && X.separated(chart, A, B); if (gone?.inOrb) say('path.separating', 'Perfection', -2, `${n(A)} and ${n(B)} are parting.`, ['CA 447']); } else say('one.ruler', 'Perfection', 2, `${A} rules both ${who} and the job.`, ['Warnock 50, 60']);
      if (P.Moon.house === H && moonHelps) say('keep.moon10', 'Moon', 1.5, 'The Moon is in the 10th.', ['CA 447']);
      if (P.Moon.sign === 9) say('keep.moonCapricorn', 'Moon', -1.2, 'The Moon is in Capricorn.', ['CA 448']);
      const L4 = lord(h(4)); if (P[L4].house === h(4) && modeOf(P[L4].sign) === 'movable') say('keep.lord4', 'House', -1.5, `${n(L4)}, ruler of the 4th, is in the 4th in a movable sign.`, ['CA 448']);
      strengths(1, 1.2); tenants(H, 1.2, 'the house of the job'); voidMoon(-2); nextMoon(1); outers([cuspPoint(H), planetPoint(B), planetPoint(A)]);
    },

    lost() {
      const T = B, p = P[T], disp = P.Moon.dignity.house, gone = topic.theft || topic.animal;
      if (!gone) say('lost.default', 'Nature', 2.5, 'A thing only mislaid does not need an aspect to be found.', ['Frawley 109, 113, 115']);
      if (p.angularity === 'angular') say('lost.angular', 'House', topic.animal ? 1 : 2.5, `${n(T)} is angular: it is close by${topic.animal ? '' : ', at home or where you spend your time'}.`, ['CA 202', 'Frawley 114']); else if (p.angularity === 'cadent') say('lost.cadent', 'House', -1, `${n(T)} is cadent: far off or hard to reach.`, ['Houlding 53', 'CA 324']);
      if (T !== A) {
        const all = allPaths([{ a: A, b: T }, ...(moonHelps ? [{ a: 'Moon', b: T, w: 0.85 }] : [])]), best = all.find((x) => x.score >= 1); timingPath = best ?? null;
        if (best) say(best.id, 'Perfection', best.score * 0.6, best.text, best.refs);
        if (p.house === Q) say('lost.inFirst', 'House', 3, `${n(T)} is in your own house: it comes back to you.`, ['CA 202, 357']);
        if (P[A].house === H) say('lost.search', 'House', 1, `${n(A)} is in the ${ord(H)} house: found after a long search.`, ['CA 357']);
      } else say('one.ruler', 'Perfection', 1.5, `${A} rules both ${who} and ${topic.thing}: it is still ${self ? 'with you or among your things' : 'with them or among their things'}.`, ['Frawley 106 to 116']);
      if (moonAllowed && 'Moon' !== A && 'Moon' !== T) {
        const e = chart.moon.next;
        if (e && [A, disp].includes(e.b)) say('lost.moonTo', 'Moon', 2, `The Moon next goes to ${n(e.b)}${e.b === disp && e.b !== A ? ', its own ruler' : ''}: recovery is likely.`, ['CA 323']);
        if (P.Moon.house === Q) say('lost.moonFirst', 'Moon', 1.8, 'The Moon is in the 1st house.', ['CA 323 to 324']);
        const sun = chart.sky.contacts('Moon', 'Sun').future.find(X.isMajor); if (sun?.aspect === 'trine') say('lost.moonSun', 'Moon', 1.5, 'The Moon goes to a trine of the Sun.', ['CA 324']);
        if (e && ['Jupiter', 'Venus'].includes(e.b)) say('moon.toBenefic', 'Moon', 1.5, `The Moon next reaches ${e.b}: it is in honest hands.`, ['CA 323']);
        const ill = [6, 8, 12].map((x) => lord(h(x))); if (e && ill.includes(e.b) && X.isHard(e.aspect) && ![A, T].includes(e.b)) say('lost.moonIll', 'Moon', -1.5, `The Moon next meets ${e.b}, ruler of an unlucky house, by ${e.aspect}.`, ['CA 323']);
      }
      const above = (x) => P[x].raw >= 7;
      if (!above('Sun') && !above('Moon')) say('lost.lightsBelow', 'Luminaries', gone ? -2.4 : -0.8, 'The Sun and Moon are both under the earth.', ['CA 357, 366']); else if (above('Sun') && above('Moon')) say('lost.lightsAbove', 'Luminaries', 1, 'The Sun and Moon are both above the earth.', ['CA 357, 366']);
      if (burnt(p)) say('lost.combust', 'Condition', -2.4, `${n(T)} is combust: hidden or not recovered.`, ['CA 366', 'Houlding 14']); if (p.house === h(8) && T !== A) say('lost.eighth', 'House', own && topic.animal ? -0.8 : -2.4, `${n(T)} is in the ${ord(h(8))} house${self ? '' : ', the 8th from them'}.`, [own && topic.animal ? 'CA 325, 357, 393' : 'CA 357']);
      if (worth(p) >= 1.5) say('lost.safe', 'Condition', 1, `${n(T)} is ${worthWords(p)}: it is safe.`, ['Frawley 106 to 116']);
      for (const m of occupants(H)) if (MALEFIC.includes(m) && m !== T && m !== A) say('house.malefic', 'House', -1.5, `${m} is in the ${ord(H)} house: part may be lost.`, ['CA 357']); if (nodeIn(H).includes('SouthNode')) say('house.southNode', 'House', -1.5, `The South Node is in the ${ord(H)} house.`, ['CA 357']);
      const L8 = lord(h(8)); if (T !== A && L8 !== A && P[L8].house === Q) say('lost.lord8', 'House', 1.5, `${L8}, ruler of the 8th, is in the 1st.`, ['CA 356']);
      voidMoon(-1);
      if (topic.animal) { const D = lord(turned(H, 8)), d = D !== T ? heading(T, D) : null; if (d?.inOrb && D !== A) say('animal.death', 'Perfection', -4, `${n(T)} applies to ${D}, ruler of its house of death, by ${d.aspect}.`, ['CA 324 to 325', 'Frawley 97, 103']); for (const o of BENEFIC) { const e = T === o ? null : heading(T, o); if (e?.inOrb) say('animal.fortune', 'Perfection', 1.5, `${n(T)} applies to ${o}.`, ['CA 325']); } if ([2, 5, 11].includes(p.house)) say('animal.goodHouse', 'House', 1, `${n(T)} is in ${inHouse(T)}.`, ['CA 325']); }
      const t = theft(T); extra.theft = !!topic.theft || t.likely; remark(topic.theft ? 'Was it stolen?' : 'Lost or stolen?', `${t.likely ? 'The chart leans toward theft' : 'The chart does not make theft likely'}${t.signs.length ? `: ${t.signs.join('; ')}` : ''}.`, ['CA 321 to 322, 331 to 333']);
    },

    pregnant() {
      const d = A === B ? null : heading(A, B), gone = A === B ? null : X.separated(chart, A, B), five = P[B], m = moonHelps ? heading('Moon', B) : null, mGone = moonHelps ? X.separated(chart, 'Moon', B) : null;
      if (A === B) remark('One ruler for both', `${A} rules both ${who} and ${topic.thing}, so there is no aspect between them to look for. The Moon and the houses decide.`, ['CA 222 to 229']);
      if (!uses.applyPregnant) {
        if (gone) say('pregnant.separating', 'Perfection', 5, `${n(A)} has already met ${n(B)} by ${gone.aspect}: it has happened.`, ['Frawley 76 to 77']);
        if (d && !gone) say('pregnant.applying', 'Perfection', -4, `${n(A)} has yet to meet ${n(B)}: not yet.`, ['Frawley 76 to 77']);
        if (!d && !gone && mGone?.inOrb) say('pregnant.moonFrom', 'Moon', 2, `The Moon has just met ${n(B)}.`, ['Frawley 76 to 77']);
        if (A !== B && !d && !gone && !mGone?.inOrb) say('path.none', 'Perfection', -4, `Nothing has joined ${n(A)} and ${n(B)}.`, ['Frawley 76 to 77']);
        if (five.stationary) say('pregnant.station', 'Condition', -2, `${n(B)} is stationary.`, ['Frawley 76']);
      } else {
        const met = (d?.inOrb && d) || (gone?.inOrb && gone); if (met && !X.isHard(met.aspect)) say('pregnant.aspect', 'Perfection', 3, `${n(A)} beholds ${n(B)} by ${met.aspect}.`, ['CA 226, 229']); else if (met) say('pregnant.aspect', 'Perfection', 1, `${n(A)} beholds ${n(B)} by ${met.aspect}.`, ['CA 222, 226']);
        if (m?.inOrb || mGone?.inOrb) say('pregnant.moonAspect', 'Moon', 1.5, `The Moon beholds ${n(B)}.`, ['CA 226']);
        for (const t of A === B ? [] : X.translations(chart, A, B)) say('path.translation', 'Perfection', 2, `${t.via} carries the light between ${n(A)} and ${n(B)}.`, ['CA 226']);
        if (A !== B && !met && !(m?.inOrb || mGone?.inOrb)) say('path.none', 'Perfection', -3, `Nothing joins ${n(A)} and ${n(B)}.`, ['CA 228']);
      }
      if (A !== B && P[B].house === Q) say('house.theyCome', 'House', 3, `${n(B)} is in the ${ord(Q)} house.`, ['CA 229']); if (A !== B && P[A].house === H) say('house.youGo', 'House', 2.5, `${n(A)} is in the ${ord(H)} house.`, ['CA 229']);
      if (uses.applyPregnant && moonHelps && P.Moon.house === H) say('house.moonThere', 'House', 1.5, `The Moon is in the ${ord(H)} house.`, ['CA 226']);
      const J = P.Jupiter; if (uses.applyPregnant && [1, 5, 11, 7].includes(J.house) && !burnt(J) && !J.debility.length) say('pregnant.jupiter', 'House', 1.8, `Jupiter is in ${inHouse('Jupiter')}, unafflicted.`, ['CA 227, 255']);
      if (uses.applyPregnant) { const barren = [Q, H].filter((x) => [4, 5].includes(chart.houses[x].sign)); if (barren.length) say('pregnant.barren', 'Nature', -2.5 * barren.length, `Leo or Virgo is on the cusp of the ${list(barren.map(ord))}.`, ['CA 223']); const to = X.neighbours(chart, A).next; if (to && P[to.with].retrograde && to.with !== B) say('pregnant.toRetrograde', 'Perfection', -1.2, `${n(A)} next joins ${to.with}, which is retrograde.`, ['CA 228']); }
      tenants(H, 1.1, 'the house of children'); if (burnt(P.Venus)) say('pregnant.venusBurnt', 'Condition', -1, 'Venus is combust.', ['CA 226']); state(B, 0.6, { tag: 'quesited' });
    },

    when() {
      say('when.assumed', 'Perfection', 3, 'The question takes the event as certain and asks only when.', ['Frawley 52']);
      const pairs = [{ a: B, b: A }]; if (moonHelps) pairs.push({ a: 'Moon', b: B, w: 0.7 }, { a: 'Moon', b: A, w: 0.5 });
      const all = allPaths(pairs.filter((x) => x.a !== x.b)), best = all.find((p) => ['direct', 'late'].includes(p.kind)) ?? all[0]; timingPath = best ?? null;
      if (best) say(best.id, 'Perfection', 2, best.text, best.refs);
      const exit = chart.sky.exitOf(B); if (exit) remark('The change of sign', `${n(B)} leaves ${SIGNS[P[B].sign]} in ${span(exit - chart.jd)}, after ${(P[B].retrograde ? P[B].degree : 30 - P[B].degree).toFixed(1)}\u00B0: a change of state, often the birth itself.`, ['Frawley 74, 79']);
      state(B, 0.8, { tag: 'quesited' }); tenants(H, 0.8, 'the house of children'); tenants(h(12), 0.4, 'the house of confinement');
    },

    health() {
      const six = lord(h(6)), deaths = [...new Set([lord(h(8)), lord(8)])].filter((p) => p !== A); role[B] = [A === B ? `${who} and the illness` : 'the illness']; for (const d of deaths) addRole(d, 'ruler of the 8th');
      let danger = false;
      for (const D of deaths) {
        const d = heading(A, D); if (!d || !d.inOrb) continue; const block = d.blockers.find((x) => x.power >= 0.35), bond = X.mutualReception(chart, A, D);
        if (block) { say('death.blocked', 'Perfection', -0.7, `${n(A)} moves toward ${n(D)}, but ${block.by} stands in the way first.`, ['Frawley 95, 97, 105']); continue; }
        danger = true; say(bond ? 'death.received' : 'death.contact', 'Perfection', bond ? 1.5 : X.isHard(d.aspect) || d.aspect === 'conjunction' ? -6 : -3.5, bond ? `${n(A)} and ${n(D)} receive each other: recovery after despair.` : `${n(A)} applies to ${n(D)} by ${d.aspect}, exact in ${span(d.days)}.`, bond ? ['CA 254'] : ['Frawley 97, 103', 'CA 255']);
      }
      if (!danger) say('death.none', 'Perfection', own ? 1.5 : 3, `${n(A)} completes no aspect with a ruler of the 8th${own ? '' : ': death is not shown'}.`, own ? ['CA 250, 283'] : ['Frawley 97, 103']);
      const p = P[A]; if (burnt(p) && p.towardSun) say('querent.toSun', 'Condition', hosted(p) ? -2 : -4, `${n(A)} is moving into the Sun${hosted(p) ? ', which receives it: a little hope remains' : ''}.`, hosted(p) ? ['CA 256'] : ['CA 113, 256, 300', 'Warnock 126']); else if (p.underBeams && p.towardSun) say('querent.toSun', 'Condition', -3, `${n(A)} is under the beams and going to combustion.`, ['CA 256', 'Warnock 126']); else if (p.combust && !p.towardSun) say('querent.fromSun', 'Condition', 1.5, `${n(A)} is leaving the Sun: the worst is passing.`, ['CA 405']);
      const w = worth(p); say(w > 0 ? 'querent.dignified' : 'querent.debilitated', 'Condition', (w / 3) * 2.2, `${n(A)} is ${worthWords(p)}.`, ['CA 253 to 254']);
      if ([4, 6, 8, 12].includes(p.house)) say('querent.weakHouse', 'Condition', p.house === 8 ? -2.4 : -1.2, `${n(A)} is in ${inHouse(A)}.`, ['CA 255', 'Houlding 75']); else if ([1, 10, 11, 5, 3].includes(p.house)) say('querent.goodHouse', 'Condition', 1.2, `${n(A)} is in ${inHouse(A)}.`, ['CA 254']);
      if (six !== A) { const d = heading(A, six), g = X.separated(chart, A, six); if (d?.inOrb && (X.isHard(d.aspect) || d.aspect === 'conjunction')) say('illness.nearing', 'Perfection', -2, `${n(A)} applies to ${n(six)} by ${d.aspect}.`, ['CA 253']); else if (g?.inOrb) say('illness.leaving', 'Perfection', 2, `${n(A)} is moving away from ${n(six)}.`, ['CA 253, 405']); const s = worth(P[six]); if (s <= -1.5) say('illness.weak', 'Condition', 0.8, `${n(six)} is ${worthWords(P[six])}: the illness is weak.`, ['CA 253']); }
      tenants(Q, 1, 'the house of the body'); tenants(H, 0.5, 'the house of illness');
      if (moonAllowed && A !== 'Moon') {
        const { last, next } = X.neighbours(chart, 'Moon');
        if (next?.with === A && !X.isHard(next.aspect)) say('moon.toQuerent', 'Moon', 2, `The Moon goes to ${n(A)} by ${next.aspect}: health is promised.`, ['CA 255']);
        if (next && BENEFIC.includes(next.with) && !deaths.includes(next.with)) say('moon.toBenefic', 'Moon', last && MALEFIC.includes(last.with) ? 2.8 : 1.8, `The Moon ${last && MALEFIC.includes(last.with) ? `leaves ${last.with} and ` : ''}goes to ${next.with} by ${next.aspect}.`, ['CA 253 to 254']);
        if (next && (MALEFIC.includes(next.with) || deaths.includes(next.with)) && next.with !== A && !chart.reception('Moon', next.with).by.length) say('moon.toMalefic', 'Moon', X.isHard(next.aspect) || next.aspect === 'conjunction' ? -2.2 : -0.8, `The Moon goes to ${n(next.with)} by ${next.aspect}, without reception.`, ['CA 253']);
        remark('Course of the illness', { fixed: 'The Moon is in a fixed sign: a long illness.', movable: 'The Moon is in a movable sign: it resolves quickly.', common: 'The Moon is in a common sign: not hard to cure, but somewhat long.' }[modeOf(P.Moon.sign)], ['CA 253']);
      }
      for (const b of BENEFIC) { if (b === A || deaths.includes(b)) continue; const e = heading(A, b); if (e?.inOrb && !X.isHard(e.aspect)) say('querent.toBenefic', 'Perfection', 2, `${n(A)} applies to ${b} by ${e.aspect}.`, ['CA 254']); }
      const cure = lord(h(10)); if (cure !== A && cure !== six && !deaths.includes(cure)) { addRole(cure, 'the cure'); const e = heading(A, cure); if (e?.inOrb && !X.isHard(e.aspect)) say('health.cure', 'Perfection', 1.2, `${n(A)} applies to ${n(cure)} by ${e.aspect}.`, ['Houlding 84 to 86']); }
      stars([A, `cusp ${Q}`], 0.8); timingPath = six !== A ? heading(A, six) : null;
    },

    survive() {
      const deaths = [...new Set([lord(h(8)), lord(8)])].filter((p) => p !== A); role[B] = role[B].filter((r) => r !== topic.thing); if (!role[B].length) delete role[B]; for (const d of deaths) addRole(d, 'death');
      say('death.default', 'Nature', 3, 'Death is shown only by contact with a ruler of the 8th, not by a pile of bad signs.', ['Frawley 94, 97']);
      for (const D of deaths) {
        const d = heading(A, D); if (!d) { say('death.none', 'Perfection', 1.5, `${n(A)} does not meet ${n(D)} before changing sign.`, ['Frawley 97, 103, 105']); continue; }
        // Here any planet that gets there first prevents it, the Moon included (Frawley 95, 105).
        const block = d.blockers.filter((x) => !x.ruled).sort((x, y) => x.days - y.days)[0];
        if (d.turns) say('death.turns', 'Perfection', 1, `${n(A)} and ${n(D)} are moving apart.`, ['Frawley 97, 103']);
        else if (block) say('death.blocked', 'Perfection', 1.5, `${n(A)} moves toward ${n(D)}, but ${block.by} meets ${block.to} first by ${block.aspect} and prevents it.`, ['Frawley 95, 97, 105']);
        else { const bond = X.mutualReception(chart, A, D); say(bond ? 'death.received' : 'death.contact', 'Perfection', bond?.strong ? -2 : d.inOrb ? -7 : -4.5, `${n(A)} meets ${n(D)} by ${d.aspect}, in ${span(d.days)}${bond?.strong ? ', though they receive each other' : ''}.`, ['Frawley 97, 103', 'CA 254 to 255']); timingPath = d; }
      }
      const p = P[A]; if (burnt(p) && p.towardSun) say('querent.toSun', 'Condition', -3.5, `${n(A)} is moving into the Sun.`, ['Warnock 126', 'CA 113, 300']);
      for (const b of BENEFIC) { if (b === A || deaths.includes(b)) continue; const e = heading(A, b); if (e?.inOrb && !e.turns) say('querent.toBenefic', 'Perfection', 1, `${n(A)} applies to ${b} by ${e.aspect}.`, ['CA 254']); }
      if (moonAllowed && moonHelps) { const { next } = X.neighbours(chart, 'Moon'); if (next && deaths.includes(next.with) && X.isHard(next.aspect)) say('moon.toDeath', 'Moon', -1.2, `The Moon goes to ${n(next.with)} by ${next.aspect}.`, ['CA 255']); }
      if (subject !== 1 && Q === 8) remark('The 8th house', 'The person\u2019s own house is the 8th, so the radical 8th cannot also show their death.', ['Frawley 97']);
    },

    rumour() {
      const disp = P.Moon.dignity.house, seen = new Set();
      for (const name of [A, 'Moon', disp]) { if (seen.has(name)) continue; seen.add(name); const p = P[name], f = modeOf(p.sign) === 'fixed'; const v = p.angularity === 'angular' ? (f ? 1.8 : 1.2) : p.angularity === 'succedent' ? (f ? 1 : 0.3) : -1; say(v > 0 ? 'rumour.placed' : 'rumour.cadent', 'House', v, `${n(name)} is ${p.angularity} in a ${modeOf(p.sign)} sign.`, ['CA 193 to 194']); }
      const angles = modeOf(chart.houses[1].sign); if (angles === 'fixed') say('rumour.fixedAngles', 'House', 2, 'The angles are in fixed signs.', ['CA 194']); if (angles === 'movable') say('rumour.movableAngles', 'House', -0.7, 'The angles are in movable signs.', ['CA 194']);
      for (const name of ['Moon', 'Mercury']) if (modeOf(P[name].sign) === 'fixed') say('rumour.fixedSign', 'Condition', 1, `${name} is in a fixed sign.`, ['CA 194']);
      const Me = P.Mercury; if (Me.retrograde || burnt(Me) || Me.debility.length) say('rumour.mercury', 'Condition', -2.2, `Mercury is ${Me.retrograde ? 'retrograde' : burnt(Me) ? 'combust' : worthWords(Me)}: the story changes or comes to nothing.`, ['CA 194', 'Frawley 10']);
      const e = chart.moon.next; if (e && BENEFIC.includes(e.b)) say('moon.toBenefic', 'Moon', 1.3, `The Moon goes to ${e.b}.`, ['CA 194']); if (e && P[e.b].retrograde) say('rumour.moonRetro', 'Moon', -1.5, `The Moon goes to ${e.b}, which is retrograde.`, ['CA 194']);
      for (const x of MALEFIC) if (x !== A) { const a = chart.aspects.find((y) => y.inSign && y.orb < 5 && ((y.a === A && y.b === x) || (y.b === A && y.a === x)) && y.aspect !== 'trine' && y.aspect !== 'sextile'); if (a) say('rumour.afflicted', 'Condition', -1.5, `${n(A)} is afflicted by ${x}.`, ['CA 193']); }
      if (B !== A) state(B, 0.6, { tag: 'quesited' }); tenants(H, 0.8, 'the house of news'); if (P[A].combust || P[A].underBeams) remark('Who will know', `${n(A)} is hidden under the Sun: few will learn the truth of it.`, ['CA 194']); voidMoon(-2);
    },

    release() {
      const p = P[A], out = [lord(h(3)), lord(h(9))];
      say(P.Moon.swift ? 'release.moonSwift' : 'release.moonSlow', 'Moon', P.Moon.swift ? 1.3 : -1.3, `The Moon is ${P.Moon.swift ? 'swift: a short stay' : 'slow: a longer stay'}.`, ['CA 461']);
      for (const name of new Set(['Moon', A])) { const { last, next } = X.neighbours(chart, name); if (next && (out.includes(next.with) || [h(3), h(9)].includes(P[next.with].house))) say('release.toExit', 'Perfection', 2.2, `${n(name)} goes to ${n(next.with)}, tied to the 3rd or 9th house.`, ['CA 461']); if (next && BENEFIC.includes(next.with) && next.with !== A) say('moon.toBenefic', 'Moon', 1.6, `${n(name)} goes to ${next.with}.`, ['CA 462']); if (last && [lord(h(4)), lord(h(12))].includes(last.with) && last.with !== A) say('release.leaves', 'Perfection', 1.6, `${n(name)} has left ${n(last.with)}, ruler of a place of confinement.`, ['CA 462']); }
      const fixedIn = [1, 4, 7, 10].filter((x) => P[lord(x)].angularity === 'angular').length; if (fixedIn >= 3) say('release.anglesHeld', 'House', -2, 'The rulers of the angles are themselves in angles.', ['CA 461']);
      if ([4, 12].includes(p.house)) say('release.confined', 'House', -2, `${n(A)} is in ${inHouse(A)}.`, ['CA 461', 'Houlding 89']); if (p.angularity === 'cadent' && p.house !== 12) say('release.cadent', 'House', 1, `${n(A)} is cadent, leaving the angles: a sign of getting out.`, ['CA 462']);
      if (burnt(p)) say('querent.combust', 'Condition', -3, `${n(A)} is combust.`, ['CA 462']); if (p.retrograde) say('querent.retrograde', 'Condition', -1, `${n(A)} is retrograde.`, ['CA 462']);
      const m = modeOf(chart.houses[Q].sign); say(m === 'fixed' ? 'angles.fixed' : 'angles.movable', 'House', { fixed: -1.6, common: -0.4, movable: 1.6 }[m], `A ${m} sign is rising.`, ['CA 461 to 462']);
      state(A, 0.6, { house: false, tag: 'querent' }); tenants(h(11), 0.5, 'which argues against confinement'); timingPath = heading(A, A === 'Moon' ? lord(h(9)) : 'Moon');
    },

    safe() {
      const D = [...new Set([lord(h(8)), lord(8)])].filter((x) => x !== A), p = P[A];
      // Two rules that can both apply: the 4th and 8th of the chart or counted from the person (CA 404), and the 9th to 11th of the chart (CA 151, 164).
      const deep = [4, 8].find((x) => p.house === x || p.house === h(x)), sunk = topic.id === 'ship' && deep === 4;
      if (deep) say('safe.badHouse', 'House', sunk ? -3 : -2, `${n(A)} is in ${inHouse(A)}${p.house === deep ? '' : `, the ${ord(deep)} from them`}: ${sunk ? 'Lilly\u2019s surest sign of a ship that sinks' : 'one sign of loss'}.`, [sunk ? 'CA 165' : topic.id === 'ship' ? 'CA 157' : 'CA 151, 404']);
      if ([9, 10, 11].includes(p.house)) say('safe.goodHouse', 'House', 2, `${n(A)} is in the ${ord(p.house)} house of the chart: ${topic.id === 'ship' ? 'a sign of safety' : 'Lilly found such people alive, whatever was reported'}.`, [topic.id === 'ship' ? 'CA 163 to 164' : 'CA 151']);
      let hit = false; for (const d of D) { const e = heading(A, d), g = X.separated(chart, A, d); if (e?.inOrb && !chart.reception(A, d).by.length) { hit = true; say('death.contact', 'Perfection', -4, `${n(A)} applies to ${d}, ruler of the 8th, by ${e.aspect}.`, ['CA 151, 405']); } if (g?.inOrb && (X.isHard(g.aspect) || g.aspect === 'conjunction')) { hit = true; say('death.past', 'Perfection', -2, `${n(A)} has met ${d}, ruler of the 8th, by ${g.aspect}.`, ['CA 405']); } }
      if (!hit) say('death.none', 'Perfection', 3, `${n(A)} has no contact with a ruler of the 8th.`, ['CA 405', 'Frawley 97']);
      state(A, 1.3, { house: false, tag: 'querent' }); for (const b of BENEFIC) if (b !== A && !D.includes(b)) { const e = heading(A, b); if (e?.inOrb) say('querent.toBenefic', 'Perfection', 1.8, `${n(A)} applies to ${b}.`, ['CA 189, 405']); }
      nextMoon(1); tenants(Q, 1, topic.id === 'ship' ? 'the house of the vessel' : 'the person\u2019s own house');
    },

    quality() {
      const seller = lord(h(7)), goods = lord(h(8)); role[B] = role[B].filter((r) => r !== topic.thing); if (!role[B].length) delete role[B]; addRole(goods, 'the item'); addRole(seller, 'the seller'); const w = worth(P[goods]);
      say(w > 0 ? 'item.dignified' : 'item.debilitated', 'Condition', w >= 2.5 ? 6 : w >= 1 ? 3 : w > 0 ? -1.5 : w <= -1.5 ? -5.5 : -3, `${n(goods)} is ${worthWords(P[goods])}${w > 0 && w < 1 ? ': not worthless, but not what it should be' : ''}.`, ['Frawley 118 to 119']);
      if (burnt(P[goods])) say('item.combust', 'Condition', -2.5, `${n(goods)} is combust.`, ['CA 300']); if (P[goods].retrograde) say('item.retrograde', 'Condition', -1, `${n(goods)} is retrograde.`, ['CA 299']);
      tenants(h(8), 0.8, 'the house of the seller\u2019s goods'); if (seller !== goods && worth(P[seller]) <= -1.5) say('seller.poor', 'Condition', -1, `${n(seller)} is ${worthWords(P[seller])}.`, ['Frawley 118']);
      tenants(Q, 0.5, 'your own house'); outers([cuspPoint(h(8)), planetPoint(goods)], 1);
    },

    gamble() {
      const pot = lord(h(8)); role[B] = ['the bet']; addRole(pot, 'the money to be won'); addRole(lord(h(2)), 'your purse');
      const pairs = [{ a: A, b: pot }, { a: lord(h(2)), b: pot, w: 0.9 }]; if (moonHelps && pot !== 'Moon') pairs.push({ a: 'Moon', b: pot, w: 0.7 }); if (A !== B) pairs.push({ a: A, b: B, w: 0.5 });
      const { best } = perfection(pairs, { none: -4 }); timingPath = best; if (P[pot].house === Q || P[pot].house === h(2)) say('house.theyCome', 'House', 2.5, `${n(pot)} is in ${inHouse(pot)}: the money comes to you.`, ['CA 173 to 174']);
      strengths(0.9, 0.7); tenants(H, 0.9, 'the house of gambling'); tenants(h(2), 0.6, 'the house of your money'); const f = chart.lot('Fortune'); if ([1, 2, 10, 11, 5].includes(f.house)) say('fortune.house', 'Lot', 0.7, `The Part of Fortune is in the ${ord(f.house)} house.`, ['CA 145, 168']); voidMoon(-3); nextMoon(0.8);
    },

    enemy() {
      if (A === B) say('enemy.self', 'House', -0.5, topic.id === 'foe' ? 'One planet rules you and this person.' : 'One planet rules you and your hidden enemies: you may be your own enemy.', topic.id === 'foe' ? ['CA 384'] : ['Houlding 91']);
      else {
        const d = heading(A, B), g = X.separated(chart, A, B), e = d?.inOrb ? d : g?.inOrb ? g : null;
        if (e && (X.isHard(e.aspect) || e.aspect === 'conjunction')) say('enemy.aspect', 'Perfection', [6, 8, 12].includes(P[B].house) ? 4.5 : 3.2, `${n(B)} beholds ${n(A)} by ${e.aspect}, from ${inHouse(B)}.`, ['CA 460']); else if (e) say('enemy.soft', 'Perfection', -1, `${n(B)} meets ${n(A)} only by ${e.aspect}.`, ['CA 460']); else say('enemy.none', 'Perfection', -3.5, `${n(B)} makes no aspect to ${n(A)}.`, ['CA 460']);
        if (P[B].house === Q) say('enemy.inFirst', 'House', 2.2, `${n(B)} is in your own house.`, ['CA 460']); const r = chart.reception(B, A); if (r.against.length) say('enemy.hates', 'Reception', 1.6, `${n(B)} stands in the ${r.against[0]} of ${n(A)}: real ill will.`, ['Frawley 61 to 68']); if (major(r)) say('enemy.likes', 'Reception', -1.6, `${n(B)} stands in the ${r.by[0]} of ${n(A)}: no ill will.`, ['Frawley 61 to 68']);
      }
      for (const p of occupants(H)) if (MALEFIC.includes(p) && p !== A) { const near = nearCusp(P[p].lon, H, 5, 10); say('enemy.malefic', 'House', near ? 1.6 : 0.8, `${p} is in the ${ord(H)} house${near ? '' : ', far from its cusp'}.`, ['CA 460, 469', 'Houlding 89 to 91']); } if (nodeIn(Q).includes('SouthNode')) say('enemy.node', 'House', 0.8, 'The South Node is in your own house.', ['CA 302']);
      if (topic.id === 'enemy' && chart.houses[1].sign === chart.houses[12].sign) remark('Your own part in it', 'One sign holds both the Ascendant and the 12th cusp: you may be your own enemy here. Houlding quotes this from Barclay.', ['Houlding 91']);
    },

    event() {
      const home = lord(h(4)); role[B] = role[B].filter((r) => r !== topic.thing); if (!role[B].length) delete role[B]; addRole(home, 'the home');
      say('event.default', 'Nature', -2, 'Things stay as they are unless the chart shows a harm on its way.', ['Frawley 45', 'Warnock 107 to 112']);
      const harm = new Set([...MALEFIC, lord(h(8)), lord(h(12))]);
      for (const t of new Set([A, home])) for (const m of harm) { if (m === t || m === A || m === home) continue; const d = heading(t, m); if (d?.inOrb && !d.blockers.some((x) => x.power >= 0.35)) { const hard = X.isHard(d.aspect) || d.aspect === 'conjunction', r = major(chart.reception(t, m)); if (hard) say('event.strikes', 'Perfection', (r ? 1 : 3.2) * (worth(P[m]) < 0 ? 1.1 : 0.8) * (BENEFIC.includes(m) ? 0.4 : 1) * (t === 'Moon' ? 0.55 : 1), `${n(m)} comes to ${n(t)} by ${d.aspect} in ${span(d.days)}${r ? ', softened by reception' : ''}.`, ['CA 148, 301', 'Warnock 107 to 112']); } }
      for (const house of new Set([Q, h(4)])) { for (const p of occupants(house)) if (MALEFIC.includes(p) && nearCusp(P[p].lon, house, 5, 6)) say('event.maleficHome', 'House', worth(P[p]) >= 1.5 ? 0.8 : 2.4, `${p} is on the cusp of the ${ord(house)}.`, ['Warnock 107 to 112', 'CA 148']); else if (BENEFIC.includes(p)) say('event.beneficHome', 'House', -1.6, `${p} protects the ${ord(house)} house.`, ['CA 148']); if (nodeIn(house).includes('SouthNode')) say('event.nodeHome', 'House', 1.4, `The South Node is in the ${ord(house)} house.`, ['CA 302']); }
      for (const t of new Set([A, home])) { const w = worth(P[t]); if (Math.abs(w) >= 1.5) say(w > 0 ? 'event.strong' : 'event.weak', 'Condition', w > 0 ? -1.4 : 1, `${n(t)} is ${worthWords(P[t])}.`, ['Frawley 45', 'CA 148']); if (burnt(P[t]) && P[t].towardSun) say('event.burnt', 'Condition', 2, `${n(t)} is moving into the Sun.`, ['CA 300']); }
      if (modeOf(chart.houses[1].sign) === 'fixed') say('angles.fixed', 'House', -1, 'Fixed signs hold the angles: no change.', ['Warnock 19 to 20', 'CA 300']); if (chart.moon.voidOfCourse) say('moon.void', 'Moon', -2, 'The Moon is void of course: nothing comes of it.', ['CA 112', 'Frawley 35']);
      timingPath = null;
    },

    /** Is the other person faithful? Yes unless the chart shows another tie (CA 312 to 316). */
    loyal() {
      say('loyal.default', 'Nature', 2, 'Nobody is called unfaithful unless the chart plainly shows another tie.', ['CA 313 to 314']);
      for (const [name, w] of [[B, 1], ...(own && moonHelps ? [['Moon', 0.6]] : [])]) {
        const others = CLASSICAL.filter((p) => ![A, B, 'Moon'].includes(p));
        const near = others.map((p) => [p, heading(name, p)]).filter(([, d]) => d?.inOrb && !d.turns).sort((x, y) => x[1].days - y[1].days)[0];
        const past = others.map((p) => [p, X.separated(chart, name, p)]).filter(([, g]) => g?.inOrb).sort((x, y) => Math.abs(x[1].days) - Math.abs(y[1].days))[0];
        if (near) say('loyal.other', 'Perfection', (major(chart.reception(name, near[0])) ? -3 : -2) * w, `${n(name)} goes to ${n(near[0])} by ${near[1].aspect}: a tie to someone else.`, ['CA 314 to 316']);
        else if (past) say('loyal.past', 'Perfection', -1 * w, `${n(name)} is leaving ${n(past[0])}: something that is over.`, ['CA 315']);
      }
      const d = A === B ? null : heading(A, B); if (d?.inOrb && !d.turns) say('loyal.toYou', 'Perfection', 1.5, `${n(A)} and ${n(B)} are coming together by ${d.aspect}.`, ['CA 314']);
      regard(0.8); timingPath = null;
    },

    /** Is something hidden there, and will it be found? (CA 215 to 218) */
    hidden() {
      const { best } = perfection([{ a: A, b: B }, ...(moonHelps ? [{ a: 'Moon', b: B, w: 0.7 }] : [])], { none: A === B ? 0 : -2, scale: 0.5 }); timingPath = best;
      if (A !== B && P[B].house === Q) say('house.theyCome', 'House', 2.5, `${n(B)} is in the ${ord(Q)} house: it comes to ${who}.`, ['CA 215 to 218']);
      tenants(H, 1.2, 'the place where it would lie'); if (A !== B) state(B, 0.8, { tag: 'quesited' }); voidMoon(-2); nextMoon(0.6);
    },

    /** Dreams and ill wishes: only Lilly teaches these among the attached books, so his rules say everything for every lens. */
    omen() {},
  };

  const NATURAL = { man: 'Sun', woman: 'Venus' };
  /** The Sun stands for a man and Venus for a woman, unless already one side's ruler (CA 302 to 304; Frawley 58 to 64). */
  function naturalPairs() {
    const me = NATURAL[ctx.me], them = NATURAL[ctx.them], out = [];
    if (!me && !them) return [A, B].some((x) => x === 'Venus' || x === 'Sun') ? [] : [{ a: 'Venus', b: 'Sun', w: 0.3 }];
    const mine = me && me !== B && me !== them ? me : null, theirs = them && them !== A && them !== me ? them : null;
    if (mine && mine !== A) addRole(mine, `${who} as a ${ctx.me}`); if (theirs && theirs !== B) addRole(theirs, `${topic.id === 'faithful' ? topic.thing : 'the other person'} as a ${ctx.them}`);
    if (theirs) out.push({ a: A, b: theirs, w: 0.7 }); if (mine) out.push({ a: mine, b: B, w: 0.6 }); if (mine && theirs) out.push({ a: mine, b: theirs, w: 0.5 });
    return out;
  }
  /** Receptions show who cares for whom: rulers are heads, the Moon is your heart (Frawley 58 to 68). */
  function regard(s) {
    if (A === B) return;
    const body = NATURAL[ctx.them], self = NATURAL[ctx.me];
    if (body && body !== B && body !== A) for (const to of new Set([A, ...(moonHelps ? ['Moon'] : []), ...(self && self !== B ? [self] : [])])) { if (to === body) continue; const r = chart.reception(body, to); if (r.against.length) { say('love.natureDislikes', 'Reception', -1.6 * s, `${n(body)} stands in the ${r.against[0]} of ${n(to)}: ${r.against[0] === 'fall' ? 'disappointed in you' : 'set against you'}.`, ['Frawley 61 to 68']); break; } if (major(r)) { say('love.natureLikes', 'Reception', 1.4 * s, `${n(body)} stands in the ${r.by[0]} of ${n(to)}: drawn to you.`, ['Frawley 58 to 68']); break; } }
    const mine = moonHelps ? [A, 'Moon'] : [A], cares = mine.map((to) => [to, chart.reception(B, to)]), like = cares.find(([, r]) => major(r)), hate = cares.find(([, r]) => r.against.length);
    if (like) say('love.theyValueYou', 'Reception', 2.6 * s, `${n(B)} stands in the ${like[1].by[0]} of ${n(like[0])}: real regard for you.`, ['Frawley 58 to 68', 'CA 112']);
    if (hate) say('love.theyDislikeYou', 'Reception', -2.4 * s, `${n(B)} stands in the ${hate[1].against[0]} of ${n(hate[0])}: ${hate[1].against[0] === 'fall' ? 'disappointment' : 'harm or dislike'}.`, ['Frawley 61 to 68']);
    if (!like && !hate && !cares.some(([, r]) => r.by.some((k) => k === 'triplicity'))) say('love.indifferent', 'Reception', -1.2 * s, `${n(B)} shows no real regard for ${n(A)}${moonHelps ? ' or the Moon' : ''}, good or bad.`, ['Frawley 62']);
    for (const from of mine) { const r = chart.reception(from, B); if (r.against.length) say('love.youDislikeThem', 'Reception', (from === 'Moon' ? -1.6 : -1.2) * s, `${n(from)} stands in the ${r.against[0]} of ${n(B)}: your ${from === 'Moon' ? 'heart' : 'head'} is ${r.against[0] === 'fall' ? 'disappointed in' : 'at odds with'} them.`, ['Frawley 61 to 68']); else if (major(r) && from === A) say('love.youValueThem', 'Reception', 0.8 * s, `${n(A)} stands in the ${r.by[0]} of ${n(B)}: you care for them.`, ['Frawley 58 to 68']); }
  }
  function lovers() {
    const lot = chart.lot('Marriage'), D = lot.dispositor, p = P[D], w = worth(p);
    if (w >= 1.5 || w <= -1.5 || burnt(p)) say(w > 0 && !burnt(p) ? 'lot.marriageGood' : 'lot.marriageBad', 'Lot', burnt(p) ? -1.3 : w > 0 ? 1.1 : -1.1, `The Lot of Marriage is at ${formatPosition(lot.lon)}. Its ruler ${D} is ${burnt(p) ? 'combust' : worthWords(p)}.`, ['Frawley 62 to 68']);
    const sm = chart.aspects.find((x) => x.inSign && ((x.a === 'Sun' && x.b === 'Moon') || (x.a === 'Moon' && x.b === 'Sun'))); if (sm && sm.applying) { if (X.isHard(sm.aspect)) say('love.lightsHard', 'Luminaries', -0.9, `The Sun and Moon apply to ${sm.aspect === 'opposition' ? 'an' : 'a'} ${sm.aspect}: contention.`, ['CA 308']); else say('love.lightsSoft', 'Luminaries', 0.6, `The Sun and Moon apply by ${sm.aspect}.`, ['CA 303, 308']); }
  }
  function wealth() {
    const f = chart.lot('Fortune'), D = f.dispositor, w = worth(P[D]); addRole(D, 'ruler of the Part of Fortune');
    if (Math.abs(w) >= 1.5) say(w > 0 ? 'fortune.rulerGood' : 'fortune.rulerBad', 'Lot', w > 0 ? 1.2 : -1.2, `The Part of Fortune is in ${SIGNS[f.sign]}; its ruler ${D} is ${worthWords(P[D])}.`, ['CA 143 to 145, 168']);
    if ([1, 2, 10, 11, 4, 7, 5].includes(f.house)) say('fortune.house', 'Lot', 0.8, `The Part of Fortune is in the ${ord(f.house)} house.`, ['CA 145, 168']); else if ([6, 8, 12].includes(f.house)) say('fortune.badHouse', 'Lot', -0.9, `The Part of Fortune is in the ${ord(f.house)} house.`, ['CA 145']);
    for (const b of BENEFIC) { const d = Math.abs(norm180(P[b].lon - f.lon)); if ([0, 60, 120].some((x) => Math.abs(d - x) <= 3)) say('fortune.benefic', 'Lot', 1.2, `${b} throws a good aspect to the Part of Fortune.`, ['CA 168']); }
  }
  function fertility(s = 1) {
    const signs = [chart.houses[H].sign, P[B].sign, chart.houses[Q].sign, P[A].sign], good = signs.filter((x) => inGroup('fertile', x)).length, bad = signs.filter((x) => inGroup('barren', x)).length;
    if (good > bad) say('fertile.signs', 'Nature', (good - bad) * 0.8 * s, `Fertile signs (Cancer, Scorpio, Pisces) hold ${good} of the 4 key places, barren signs ${bad}.`, ['CA 222 to 223', 'Frawley 72, 136', 'Houlding 126']); if (bad > good) say('barren.signs', 'Nature', (good - bad) * 0.8 * s, `Barren signs (Gemini, Leo, Virgo) hold ${bad} of the 4 key places, fertile signs ${good}.`, ['CA 223', 'Frawley 72, 136', 'Houlding 131']);
    if (topic.fertility) { const J = P.Jupiter; if ([1, 3, 5, 9, 11].includes(J.house) && !burnt(J) && !J.debility.length) say('fertile.jupiter', 'House', 1.2, `Jupiter is in ${inHouse('Jupiter')}, free of affliction.`, ['CA 226']); if (burnt(P.Venus)) say('fertile.venusBurnt', 'Condition', -1, 'Venus is combust.', ['CA 226']); }
  }
  /** Signs that the thing was taken rather than mislaid (CA 322, 331 to 333). */
  function theft(T) {
    const signs = [], thief = lord(h(7)); let v = 0;
    const strangers = CLASSICAL.filter((p) => P[p].angularity === 'angular' && P[p].peregrine && ![A, T].includes(p)); // no dignity at all, as he defines it there
    if (strangers.length) { v += 1; signs.push(`${list(strangers)} peregrine in an angle (CA 331)`); }
    if (thief !== A && thief !== T) { for (const [t, label] of [[T, 'the object'], [A, 'you'], ['Moon', 'the Moon']]) { if (t === thief) continue; const x = chart.aspects.find((y) => y.inSign && ((y.a === t && y.b === thief) || (y.b === t && y.a === thief)) && ['conjunction', 'square', 'opposition'].includes(y.aspect)); if (x) { v += 1; signs.push(`${thief}, ruler of the 7th, in ${x.aspect} with ${label} (CA 322)`); } } if (P[thief].house === Q) { v += 1; signs.push(`${thief}, ruler of the 7th, in the 1st: someone of the household (CA 331)`); } }
    const parted = X.neighbours(chart, A).last; if (parted?.with === 'Jupiter' || parted?.with === T) { v -= 1; signs.push(`your ruler last left ${parted.with}: you laid it down and forgot it (CA 333)`); }
    if (parted?.with === 'Saturn') { v -= 1; signs.push('your ruler last left Saturn: forgetfulness (CA 321)'); }
    return { likely: v >= 2, score: v, signs };
  }

  methods[topic.mode]();
  standsInTheWay(); goBetween();
  if ((own && uses.kinds !== false) || topic.mode === 'omen') lillyRules({ chart, P, A, B, Q, H, h, lord, subject, topic, ctx, uses, say, remark, n, addRole, heading, major, worth, worthWords, burnt, nearCusp, occupants, nodeIn, inHouse, ord, span, list, moonHelps, moonAllowed, role, withTail, slowRising, self, who, path: timingPath });
  if (uses.bonatti) bonattiRules({ chart, P, A, B, Q, H, topic, say, remark, n, list, moonAllowed, path: timingPath }); else if (own && WELL.includes(topic.mode)) eclipse();
  // A time limit in the question: compare it with the soonest reading of the degrees (Frawley 32, 95).
  const pace = timingPath?.travel !== undefined && timingPath.kind !== 'separated' ? X.timing(chart, timingPath, topic.units) : null;
  if (ctx.limitDays && pace && takesDeadline(topic)) {
    const soonest = pace.amount * UNIT_DAYS[pace.lilly[0]], fits = soonest <= ctx.limitDays * 1.15;
    say(fits ? 'limit.within' : 'limit.beyond', 'Timing', fits ? 0.5 : topic.mode === 'survive' ? 4 : -9, `It needs ${inUnits(pace.amount, [pace.lilly[0]])} and the limit is ${span(ctx.limitDays)}: ${fits ? 'it fits' : 'too late'}.`, ['Frawley 32, 95', 'CA 175 to 176']);
  }

  /** Who or what comes between: the planet that gets there first, told by the houses it rules and the one it stands in (CA 301, nos. 33 and 38). */
  function standsInTheWay() {
    if (['contest', 'omen', 'lost'].includes(topic.mode)) return; const pairs = [[A, B], ...(moonHelps ? [['Moon', B]] : [])];
    for (const [a, b] of pairs) {
      const d = a === b ? null : heading(a, b), x = d?.blockers.find((y) => y.power >= 0.35 && y.by !== A && y.by !== B); if (!x) continue;
      const own = chart.houses.slice(1).filter((c) => c.ruler === x.by).map((c) => ((c.number - subject + 12) % 12) + 1), at = ((P[x.by].house - subject + 12) % 12) + 1;
      remark('Who or what comes between', `${x.by} reaches ${n(x.to)} by ${x.aspect} in ${span(x.days)}, before ${n(a)} and ${n(b)} can meet.${own.length ? ` It rules the ${list(own.map(ord))} house${own.length > 1 ? 's' : ''} (${own.map((k) => HOUSE_MEANING[k]).join('; ')})` : ' It rules no house cusp'} and stands in the ${ord(at)} (${HOUSE_MEANING[at]}). Look there for the person or the cause.`, ['CA 301', 'Frawley 117']); return;
    }
  }

  /** Whoever carries or collects the light is a person or thing of the houses that planet rules (Bonatti 66 to 67). */
  function goBetween() {
    const t = timingPath; if (!t?.via || t.spoiled || [A, B].includes(t.via)) return; const own = chart.houses.slice(1).filter((c) => c.ruler === t.via).map((c) => ((c.number - subject + 12) % 12) + 1);
    remark('The go-between', `${t.via} joins the two sides.${own.length ? ` It rules the ${list(own.map(ord))} house${own.length > 1 ? 's' : ''} (${own.map((k) => HOUSE_MEANING[k]).join('; ')})` : ' It rules no house cusp'} and stands in the ${ord(((P[t.via].house - subject + 12) % 12) + 1)}: look there for the person, or the thing, that brings it about.`, ['Bonatti 66 to 67', 'Houlding 141']);
  }
  /** An eclipse at hand on the Ascendant or on a main ruler (CA 266, 301). The books give no span of time: a hundred days either side is this app's reading, and three degrees its measure of "the place". */
  function eclipse() {
    for (const [name, lon] of [['the Ascendant', chart.asc], [n(A), P[A].lon], [n(B), P[B].lon]]) {
      const e = struck(chart, lon, 3); if (!e) continue;
      say('eclipse.strikes', 'Nature', -1.5, `The ${e.type} ${e.days < 0 ? `${Math.round(-e.days)} days before` : `${Math.round(e.days)} days after`} the question falls ${e.orb.toFixed(1)}\u00B0 from ${name}: harm when it is least expected, even if all looks fair.`, ['CA 301', topic.mode === 'health' || topic.mode === 'survive' ? 'CA 266' : 'Bonatti 52']); return;
    }
  }

  /** Every span of degrees the books would read as time: aspects to come, and degrees left in a sign. */
  function timings() {
    const out = [], seen = new Set(), other = Object.keys(role).filter((p) => ![A, B, 'Moon'].includes(p));
    const add = (kind, path, text, refs) => { if (path.travel < 0.05 || path.travel > 30) return; const t = X.timing(chart, path, topic.units); out.push({ kind, text: voice(text), refs, ...t }); };
    const pairs = [[A, B], ['Moon', B], ['Moon', A], ...other.flatMap((p) => [[A, p], [B, p]])];
    for (const [a, b] of pairs) {
      const key = [a, b].sort().join(); if (a === b || seen.has(key)) continue; seen.add(key);
      const d = heading(a, b); if (d) add('aspect', d, `${n(d.fast)} must travel ${d.travel.toFixed(1)}\u00B0 to complete its ${d.aspect} with ${n(d.fast === a ? b : a)}${d.blockers.some((x) => x.power >= 0.35) ? ' (another planet gets there first)' : ''}`, ['CA 175 to 176', 'Frawley 32, 52, 70']);
    }
    for (const p of new Set([A, B, 'Moon'])) { const exit = chart.sky.exitOf(p), left = P[p].retrograde ? P[p].degree : 30 - P[p].degree; if (exit && Number.isFinite(exit)) add('sign', { fast: p, travel: left, jd: exit, days: exit - chart.jd }, `${n(p)} has ${left.toFixed(1)}\u00B0 left before it leaves ${SIGNS[P[p].sign]}`, ['Frawley 74, 79, 135']); }
    // About to rise: the degrees until it reaches the Ascendant (Frawley 124).
    for (const p of new Set([A, B, 'Moon'])) { const below = norm180(P[p].lon - chart.asc); if (below > 0.3 && below <= 15) add('rising', { fast: p, travel: below, jd: null, days: null }, `${n(p)} is ${below.toFixed(1)}\u00B0 below the Ascendant and about to rise`, ['Frawley 124']); }
    return out;
  }

  const score = testimonies.reduce((s, t) => s + t.points, 0), when = timings();
  // Release and birth are often shown by a change of sign (Frawley 79, 135).
  const lead = pace ?? (topic.mode === 'release' ? when.find((t) => t.kind === 'sign' && t.planet === A) : topic.mode === 'when' ? when.find((t) => t.kind === 'sign' && t.planet === B) : null) ?? null;
  return {
    score, testimonies: testimonies.sort((a, b) => Math.abs(b.points) - Math.abs(a.points)),
    significators: { querent: A, quesited: B, querentHouse: Q, quesitedHouse: H, moon: moonHelps, about: names ? names[0] : topic.siege ? 'the attackers' : who, roles: self || names ? role : Object.fromEntries(Object.entries(role).map(([p, list]) => [p, list.map((r) => aboutThem(r, who))])) },
    timing: lead, timings: when, path: timingPath, extra,
    cautions: uses.strictures ? cautions(chart, topic, { A, B, Q, H, uses }) : [],
  };
}

/** Lilly's considerations before judgement (CA 121 to 123, 298). They limit confidence; they do not vote. */
export function cautions(chart, topic, { A, Q, H, uses }) {
  const out = [], P = chart.planets, add = (id, cost, text, refs) => out.push({ id, cost, text: article(text), refs });
  const deg = chart.houses[1].degree, seventh = H === 7 || topic.house === 7 || ['contest', 'love', 'stay', 'property'].includes(topic.mode);
  if (deg < 3) add('early', 0.12, `Only ${deg.toFixed(1)}\u00B0 is rising: the matter is not ripe yet.`, ['CA 122, 298']);
  if (deg >= 27) add('late', 0.12, `${deg.toFixed(1)}\u00B0 is rising: the matter is already settled, or you have asked elsewhere.`, ['CA 122, 298']);
  if (P.Moon.degree >= 27) add('moonLate', 0.05, 'The Moon is in the last degrees of its sign.', ['CA 122']);
  if (chart.moon.viaCombusta) add('viaCombusta', 0.06, 'The Moon is in the via combusta, 15\u00B0 Libra to 15\u00B0 Scorpio.', ['CA 122', 'Houlding 142', 'Frawley 66, 83']);
  if (chart.moon.voidOfCourse && !VOID_OK.includes(P.Moon.sign) && !(uses.fortuneMoon && X.moonToFortune(chart))) add('void', 0.08, 'The Moon is void of course.', ['CA 122']);
  if (P.Saturn.house === 1) add('saturn1', P.Saturn.retrograde ? 0.1 : 0.06, `Saturn${P.Saturn.retrograde ? ', retrograde,' : ''} is in the 1st: the matter seldom comes to good.`, ['CA 123']);
  if (P.Saturn.house === 7 && !seventh) add('saturn7', 0.08, 'Saturn is in the 7th: the judgement itself may go wrong.', ['CA 123']);
  if (!seventh) { const s = P[chart.houses[7].ruler]; if (s.retrograde || s.debility.length || s.combust) add('lord7', 0.06, `${s.name}, ruler of the 7th and of the astrologer, is ${s.retrograde ? 'retrograde' : s.combust ? 'combust' : worthWords(s)}: take extra care.`, ['CA 122 to 123', 'Houlding 77 to 78']); }
  if (P[A].combust) add('lord1Combust', 0.08, `${A}, ruler of the ${ord(Q)}, is combust.`, ['CA 123']);
  if (uses.hour && chart.hour) {
    const L = chart.houses[1].ruler, r = chart.hour.ruler, a = PLANET_NATURE[r], b = PLANET_NATURE[L] ?? {};
    const trip = chart.triplicityAt(chart.houses[1].lon).includes(r);
    const how = r === L ? `also rules the Ascendant` : trip ? `rules the triplicity of ${SIGNS[chart.houses[1].sign]}` : a.heat === b.heat && a.moist === b.moist ? `shares the nature of ${L}` : null;
    if (!how) add('hour', 0.07, `The hour of ${r === 'Sun' || r === 'Moon' ? `the ${r}` : r} does not agree with ${SIGNS[chart.houses[1].sign]} rising: not radical by the planetary hour.`, ['CA 121, 298', 'Warnock 12']);
  }
  return out;
}

/** Runs every astrologer's lens over one moment. Only lenses backed by an attached book are counted; `countedOnly` leaves the others out. */
export function judge(eph, moment, topicId, ctx = {}, { countedOnly = false } = {}) {
  const topic = topicById(topicId), sky = createSky(eph, moment.jd), books = ctx.books ?? [];
  // An added book can settle how its author weighs a chart: see study.js. What it settles goes over the app's own setting.
  const lenses = SCHOOLS.filter((s) => !countedOnly || s.status === 'book' || books.includes(s.id)).map((school) => {
    const own = ctx.lensSets?.[school.id], chart = castChart(eph, moment, { ...school.options, ...own?.options }, sky);
    const counted = school.status === 'book' || books.includes(school.id);
    return { school, counted, chart, ...judgeChart(chart, topic, { ...ctx, uses: { ...school.uses, ...own?.uses } }) };
  });
  const counted = lenses.filter((l) => l.counted), score = counted.reduce((s, l) => s + l.score, 0) / counted.length;
  // One row for one fact. The lenses often word the same aspect a little differently ("with a small reception"), so rows are
  // joined by their rule and the words before the first colon; the wording of the lens that counts it for most is shown.
  const merged = new Map();
  for (const l of counted) for (const t of l.testimonies) {
    const share = t.points / counted.length, key = [t.id.replace(/\.(?:received|blocked)/g, ''), t.text.split(': ')[0].replace(/\.$/, ''), Math.sign(t.points)].join('|'), m = merged.get(key) ?? { points: 0, schools: [], refs: [], wordings: new Map() };
    const w = m.wordings.get(t.text) ?? { t, points: 0 }; w.points += share; m.wordings.set(t.text, w); m.points += share; if (!m.schools.includes(l.school.id)) m.schools.push(l.school.id); m.refs.push(...t.refs.filter((r) => !m.refs.includes(r))); merged.set(key, m);
  }
  const joined = [...merged.values()].map(({ wordings, ...m }) => ({ ...[...wordings.values()].reduce((a, b) => (Math.abs(b.points) > Math.abs(a.points) ? b : a)).t, ...m, refs: cites(m.refs) }));
  const cautionMap = new Map(); for (const l of counted) for (const c of l.cautions) { const m = cautionMap.get(c.id) ?? { ...c, schools: [] }; m.schools.push(l.school.id); cautionMap.set(c.id, m); }
  // The fact sheet, the figure and the tables follow one lens. One with the modern rulers is never that one: the books' tables have no place for them.
  const lead = counted.filter((l) => l.chart.opts.rulers !== 'modern').reduce((a, b) => (Math.sign(b.score) === Math.sign(score) && (Math.sign(a.score) !== Math.sign(score) || Math.abs(b.score) > Math.abs(a.score)) ? b : a));
  // Remarks that do not vote: those of the leading lens first, then any the others add.
  const told = new Set(joined.map((t) => t.text)), notes = new Map(); for (const l of [lead, ...counted.filter((x) => x !== lead)]) for (const r of l.extra.notes) if (!notes.has(r.label) && !told.has(r.text)) notes.set(r.label, r);
  return {
    topic: { ...topic, ...answerWords(topic, ctx), sides: sideWords(topic, ctx), asked: ctx.asked }, score, answer: Math.abs(score) < 0.75 ? 'unclear' : score > 0 ? 'yes' : 'no', lenses, lead,
    agreement: counted.filter((l) => Math.sign(l.score) === Math.sign(score)).length / counted.length,
    testimonies: joined.sort((a, b) => Math.abs(b.points) - Math.abs(a.points)), cautions: [...cautionMap.values()],
    timing: lead.timing, timings: lead.timings, significators: lead.significators, extra: { notes: [...notes.values()], theft: !!lead.extra.theft }, sky,
  };
}
