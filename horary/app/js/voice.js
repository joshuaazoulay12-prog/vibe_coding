// Speaks about the right person. Every rule and answer is written as if people asked about themselves. When the
// question is about somebody else, "you" becomes "they", or that person's name where "they" already means another.
// It also keeps a bare yes or no out of the answer where it would mislead ("Will I lose my job?" "Yes, you keep it").

const words = (list) => new Set(list.split(' '));
const MODAL = words('may might can could would will should must did laid hid'), VERB = words('are were have do care want get gain keep find leave lose pass agree go feel look sell hear allow use hold come ask spend live need know wish serve'), IRREGULAR = { are: 'is', were: 'was', have: 'has', do: 'does', go: 'goes', pass: 'passes', wish: 'wishes' };
const BEFORE = words('to for with of about from against toward towards like than near in on by between');
/** "the twins", "the parents" and "the children" are many; "the boss" and "Thomas" are one. */
const many = (who) => /^the /.test(who) && /(?:[^s\u2019]s|children|folks|sheep)$/.test(who);

/** Is the question about the asker? Someone away and coming home is always asked about by the asker. */
export function aboutSelf(topic, ctx = {}) { return !!topic.asker || ((ctx.subject ?? 1) === 1 && !topic.self); }

/** The name used for the person or thing the question is about: its own noun or name, when it gives one. */
export function nameOf(topic, ctx = {}) {
  const s = ctx.subject ?? 1, called = ctx.called; if (aboutSelf(topic, ctx)) return 'you'; if (s === 1) return topic.self;
  return called ? (/^(?:the |\p{Lu})/u.test(called) ? called : `the ${called}`) : s === 5 ? 'the child' : 'the person asked about';
}
/** The same, said to the asker: "your grandmother", "Anna", "the president". Null when the question gives no word for them. */
export const whose = (ctx = {}) => (!ctx.called || (ctx.subject ?? 1) === 1 ? null : /^(?:the |\p{Lu})/u.test(ctx.called) ? ctx.called : `your ${ctx.called}`);

/** Turns a sentence about "you" into one about the person named. */
export function aboutThem(text, who) {
  const clash = /\b(they|them|their|theirs)\b/i.test(text), cap = (word, model) => (model[0] === 'Y' ? word[0].toUpperCase() + word.slice(1) : word), more = many(who);
  return String(text).replace(/\b([Yy]ou)(rself|rs|r)?\b( [a-z]+)?/g, (all, you, ending, next = '', at, whole) => {
    if (ending === 'rself') return cap('themselves', you) + next;
    if (ending) return cap(clash ? `${who}\u2019${more && who.endsWith('s') ? '' : 's'}` : ending === 'rs' ? 'theirs' : 'their', you) + next;
    const verb = next.trim(), before = whole.slice(0, at).match(/([A-Za-z]+) $/)?.[1].toLowerCase(), acts = !BEFORE.has(before) && (MODAL.has(verb) || VERB.has(verb));
    if (!clash) return cap(acts ? 'they' : 'them', you) + next;
    return cap(who, you) + (acts && !more && VERB.has(verb) ? ` ${IRREGULAR[verb] ?? `${verb}s`}` : next);
  });
}

/** What the two sides are called when the asker backs neither: the one in place and the challenger, the side asked about first. */
export function sideNames(topic, ctx = {}) {
  if (topic.mode !== 'contest' || !['holder', 'challenger'].includes(ctx.sides)) return null; const both = [topic.vote ? 'the one in office' : 'the holder', 'the challenger'];
  return ctx.sides === 'holder' ? both : both.reverse();
}
/** Turns a sentence about "your side" and "the other side" into one about those two. */
export const aboutSides = (text, names) => (names ? String(text).replace(/\b(?:([Yy])our side|([Tt])he (?:other side|rival|opponent|enemy))\b/g, (all, mine) => { const name = names[mine ? 0 : 1]; return /^[A-Z]/.test(all) ? name[0].toUpperCase() + name.slice(1) : name; }) : text);

/** Degrees read as time: "about 9 weeks", "about 1 day or week", "less than 1 day". */
export function inUnits(amount, units) { const n = Math.round(amount), words = [...new Set(units)].map((u) => (n > 1 ? u : u.replace(/s$/, ''))); return `${n < 1 ? 'less than 1' : `about ${n}`} ${words.join(' or ')}`; }

/** An answer without its yes or no. */
export const bare = (text) => { const t = text.replace(/^(?:Yes|No), /, ''); return t[0].toUpperCase() + t.slice(1); };
/** What yes and no mean for this question, said about the right person and to the question as it was put. */
export function answerWords(topic, ctx = {}) {
  const sides = sideNames(topic, ctx), pair = sides ? [`Yes, ${sides[0]} wins`, `No, ${sides[1]} wins`] : (ctx.open && topic.open) || [topic.yes, topic.no], turned = ctx.asked === 'reverse' || ctx.asked === 'plain', [yes, no] = turned ? (sides || pair === topic.open ? pair : topic.flat ?? pair).map(bare) : pair;
  if (sides || aboutSelf(topic, ctx)) return { yes, no }; const who = nameOf(topic, ctx); return { yes: aboutThem(yes, who), no: aboutThem(no, who) };
}
/** What to call the two sides of a chart: yes and no, or the two answers themselves where a bare yes or no would mislead. */
export function sideWords(topic, ctx = {}) {
  const { yes, no } = answerWords(topic, ctx); if (/^Yes\b/.test(yes) && /^No\b/.test(no)) return { yes: 'yes', no: 'no', worded: false };
  return { yes: `\u201C${bare(yes)}\u201D`, no: `\u201C${bare(no)}\u201D`, worded: true };
}
