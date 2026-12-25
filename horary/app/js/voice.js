// Speaks about the right person. Every rule and answer is written as if people asked about themselves. When the
// question is about somebody else, "you" becomes "they", or that person's name where "they" already means another.
export const WHO = { 1: 'you', 7: 'the partner', 5: 'the child', 4: 'the father', 10: 'the mother or boss', 3: 'the sibling or neighbour', 11: 'the friend', 6: 'the employee or pet', 9: 'the teacher or in-law', 12: 'the aunt or uncle' };

const words = (list) => new Set(list.split(' '));
const MODAL = words('may might can could would will should must did laid hid'), VERB = words('are were have do care want get gain keep find leave lose pass agree go feel look sell hear allow use hold come ask spend live need know wish serve'), IRREGULAR = { are: 'is', were: 'was', have: 'has', do: 'does', go: 'goes', pass: 'passes', wish: 'wishes' };
const BEFORE = words('to for with of about from against toward towards like than near in on by between');

/** Is the question about the asker? Someone away and coming home is always asked about by the asker. */
export function aboutSelf(topic, ctx = {}) { return !!topic.asker || ((ctx.subject ?? 1) === 1 && !topic.self); }

/** The name used for the person or thing the question is about. */
export function nameOf(topic, ctx = {}) { const s = ctx.subject ?? 1; return aboutSelf(topic, ctx) ? 'you' : s === 1 ? topic.self : WHO[s] ?? 'the person'; }

/** Turns a sentence about "you" into one about the person named. */
export function aboutThem(text, who) {
  const clash = /\b(they|them|their|theirs)\b/i.test(text), cap = (word, model) => (model[0] === 'Y' ? word[0].toUpperCase() + word.slice(1) : word);
  return String(text).replace(/\b([Yy]ou)(rself|rs|r)?\b( [a-z]+)?/g, (all, you, ending, next = '', at, whole) => {
    if (ending === 'rself') return cap('themselves', you) + next;
    if (ending) return cap(clash ? `${who}\u2019s` : ending === 'rs' ? 'theirs' : 'their', you) + next;
    const verb = next.trim(), before = whole.slice(0, at).match(/([A-Za-z]+) $/)?.[1].toLowerCase(), acts = !BEFORE.has(before) && (MODAL.has(verb) || VERB.has(verb));
    if (!clash) return cap(acts ? 'they' : 'them', you) + next;
    return cap(who, you) + (acts && VERB.has(verb) ? ` ${IRREGULAR[verb] ?? `${verb}s`}` : next);
  });
}

/** What yes and no mean for this question, said about the right person. */
export function answerWords(topic, ctx) {
  if (aboutSelf(topic, ctx)) return { yes: topic.yes, no: topic.no };
  const who = nameOf(topic, ctx); return { yes: aboutThem(topic.yes, who), no: aboutThem(topic.no, who) };
}
