// The 0 to 100 confidence figure. It measures how strongly, and how consistently, everything points
// one way: the rules, the full reading of the books, the astrologers' methods, the exactness of the
// time, Lilly's cautions, and how often this app has been right for you. It is not a proven probability.
import { judge } from './judge.js';

/** How far the clock is moved for the re-casts, in seconds: a moment read to the second is tried within a minute, one read to the minute within four. */
const SHIFTS = { sharp: [-60, -30, -15, 15, 30, 60], plain: [-240, -120, -60, 60, 120, 240] };

/** Re-casts the chart a little earlier and later: does the answer survive an imprecise clock? `rest` lets the page breathe between runs. */
export async function steadiness(eph, moment, topicId, ctx, result, rest = () => null, sharp = false) {
  const runs = []; for (const s of sharp ? SHIFTS.sharp : SHIFTS.plain) { await rest(); const r = judge(eph, { ...moment, jd: moment.jd + s / 86400 }, topicId, ctx, { countedOnly: true }); runs.push({ seconds: s, score: r.score, answer: r.answer }); }
  const same = runs.filter((r) => r.answer === result.answer || (Math.sign(r.score) === Math.sign(result.score) && result.answer !== 'unclear')).length;
  return { runs, same, total: runs.length, sharp };
}

export const strengthOf = (score) => 1 - Math.exp(-Math.abs(score) / 5);
const signOf = (answer) => (answer === 'yes' ? 1 : answer === 'no' ? -1 : 0);

/**
 * `reading` is the full-book reading's verdict: { answer, confidence }. `track` and `trust` come from learn.js.
 * The verdict blends the rules and the reading; the factors then scale how sure it is.
 */
export function confidence(result, { steady, reading = null, track = null, trust = null } = {}) {
  const rules = Math.sign(result.score) * strengthOf(result.score);
  const book = reading ? signOf(reading.answer) * Math.min(0.97, Math.max(0, reading.confidence / 100)) : null;
  const share = trust?.share ?? 0.6, blend = book === null ? rules : (1 - share) * rules + share * book;
  const answer = Math.abs(blend) < 0.14 ? 'unclear' : blend > 0 ? 'yes' : 'no';
  const cost = result.cautions.reduce((s, c) => s + c.cost * (c.schools.length / Math.max(1, result.lenses.filter((l) => l.counted).length)), 0);
  const says = (side) => { const text = result.topic.sides[side]; return result.topic.sides.worded ? text : `\u201C${text}\u201D`; };
  const factors = [
    { id: 'rules', label: 'The rules', value: Math.abs(rules), kind: 'part', text: `The testimonies add up to ${result.score > 0 ? '+' : '\u2212'}${Math.abs(result.score).toFixed(1)}, which points to ${result.answer === 'unclear' ? 'no clear answer' : says(result.answer)}.` },
    { id: 'reading', label: 'The reading of the books', value: book === null ? null : Math.abs(book), kind: 'part', text: book === null ? 'Not done yet, so the figure rests on the rules alone and is held down by a tenth.' : signOf(reading.answer) === 0 ? 'It found no clear answer.' : `It points to ${says(reading.answer)}, ${Math.sign(book) === Math.sign(rules) ? 'the same way as' : 'against'} the rules. It counts for ${Math.round(share * 100)} parts in 100 and the rules for ${Math.round((1 - share) * 100)}${trust?.reading.total ? `, given that in your charts the readings were right in ${trust.reading.right} of ${trust.reading.total} and the rules in ${trust.rules.right} of ${trust.rules.total}` : ''}.` },
    { id: 'lenses', label: 'Astrologers’ methods', value: 0.6 + 0.4 * result.agreement, kind: 'scale', text: `${Math.round(result.agreement * result.lenses.filter((l) => l.counted).length)} of ${result.lenses.filter((l) => l.counted).length} counted methods point the same way.` },
    { id: 'cautions', label: 'Cautions before judgement', value: Math.max(0.7, 1 - cost), kind: 'scale', text: result.cautions.length ? `${result.cautions.length} of the traditional warnings ${result.cautions.length === 1 ? 'applies' : 'apply'}.` : 'None of the traditional warnings applies.' },
    { id: 'time', label: 'Exactness of the time', value: steady ? 0.7 + 0.3 * (steady.same / steady.total) : 1, kind: 'scale', text: steady ? `The time is known to the ${steady.sharp ? 'second' : 'minute'}. The answer holds in ${steady.same} of ${steady.total} re-casts, ${steady.sharp ? '15, 30 and 60 seconds' : '1, 2 and 4 minutes'} either side.` : 'Not tested.' },
    { id: 'record', label: 'Your track record', value: track ? track.factor : 1, kind: 'scale', text: track && track.all.total ? `${track.same.right} of ${track.same.total} right for this kind of question, ${track.all.right} of ${track.all.total} overall. ${Math.abs(track.factor - 1) < 0.01 ? 'That leaves the figure as it is.' : `That ${track.factor > 1 ? 'raises' : 'lowers'} the figure by ${Math.round(Math.abs(track.factor - 1) * 100)} of every 100.`}` : 'No outcomes recorded yet, so it neither helps nor hurts.' },
  ];
  let value = Math.abs(blend) * (book === null ? 0.9 : 1);
  for (const f of factors) if (f.kind === 'scale') value *= f.value;
  return { value: Math.round(Math.min(0.97, value) * 100), answer, blend, factors, complete: book !== null };
}
export const bandWord = (v) => (v >= 75 ? 'strong' : v >= 55 ? 'fair' : v >= 35 ? 'modest' : v >= 15 ? 'weak' : 'very weak');
