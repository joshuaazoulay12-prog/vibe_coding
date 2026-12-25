// The memory in words: every chart that came out right or wrong, the lesson each one left, and the working rules drawn from them.
// All of it goes into each later reading. A working rule carries the charts it held and failed in, so it can be trusted, doubted or
// given up; when an outcome is corrected or a chart is thrown away, its evidence goes with it.
import { clip, joined, list, prose } from './asking.js';
import { calibration, lensRecord, OUTCOMES, similar } from './learn.js';
import { SCHOOLS, schoolById } from './schools.js';
import { topicById, TOPICS } from './topics.js';
import { answerWords } from './voice.js';

/** Charts that teach: the outcome is known, and the chart was not put aside (a wrong clock time, a trial). */
export const settledOnly = (charts, except) => charts.filter((r) => r.actual && !r.aside && r.id !== except);
const groupOf = (topic) => topicById(topic)?.group ?? 'General', words = (r) => answerWords(topicById(r.topic), r.ctx);
export const saidWords = (r) => (r.answer === 'unclear' ? 'no clear answer' : words(r)[r.answer]), happenedWords = (r) => (r.actual === 'partly' ? 'partly, or mixed' : words(r)[r.actual]);
const NAMES = { right: 'right', wrong: 'wrong', partly: 'partly right', open: 'no answer was given' }, GROUPS = [...new Set(TOPICS.map((t) => t.group))];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Totals: { total, right, wrong, partly, open, kinds: [{ group, total, right }] }. */
export function tallyCharts(charts) {
  const settled = settledOnly(charts), count = (o) => settled.filter((r) => r.outcome === o).length;
  return { total: settled.length, right: count('right'), wrong: count('wrong'), partly: count('partly'), open: count('open'), kinds: GROUPS.map((group) => { const own = settled.filter((r) => groupOf(r.topic) === group && r.outcome in OUTCOMES); return { group, total: own.length, right: own.reduce((s, r) => s + OUTCOMES[r.outcome], 0) }; }).filter((x) => x.total) };
}

// ---- Working rules ----
const MOST = 60;
export const emptyMemory = () => ({ next: 1, rules: [], history: [] });
/** A working rule with its evidence as of now, counting only charts that still teach. */
export function standing(rule, ids) { const held = rule.held.filter((x) => ids.has(x)), failed = rule.failed.filter((x) => ids.has(x)); return { ...rule, held, failed, state: !held.length && !failed.length ? 'gone' : failed.length > held.length ? 'given up' : failed.length ? 'mixed' : held.length > 1 ? 'proven' : 'new' }; }
/** Working rules with evidence, the best supported first. `group` puts rules for the same kind of question ahead. */
export function rulesNow(memory, charts, group = null) {
  const ids = new Set(settledOnly(charts).map((r) => r.id)), worth = (r) => r.held.length - 1.5 * r.failed.length + (group && r.group === group ? 2 : r.group === 'any' ? 1 : 0);
  return (memory?.rules ?? []).map((r) => standing(r, ids)).filter((r) => r.state !== 'gone').sort((a, b) => worth(b) - worth(a));
}
/** Takes a chart's evidence out of the memory. */
export function forgetChart(memory, id) { const drop = (x) => x.filter((c) => c !== id), rules = memory.rules.map((r) => ({ ...r, held: drop(r.held), failed: drop(r.failed) })).filter((r) => r.held.length || r.failed.length); return { ...memory, rules, history: memory.history.filter((h) => h.chart !== id) }; }
/** Writes what one outcome taught into the memory. */
export function applyReview(memory, review, record, at = new Date().toISOString()) {
  const m = forgetChart({ ...emptyMemory(), ...memory }, record.id), rules = m.rules.map((r) => ({ ...r })), changes = []; let next = m.next;
  for (const x of review.rules) {
    const old = rules.find((r) => r.id === x.id); if (!old && x.id) continue;
    if (old) { (x.does === 'failed' ? old.failed : old.held).push(record.id); if (x.text && x.does !== 'failed') old.text = x.text; old.changed = at; changes.push({ id: old.id, does: x.does }); } else { const id = `M${next++}`; rules.push({ id, text: x.text, group: x.group, held: [record.id], failed: [], made: at, changed: at }); changes.push({ id, does: 'new' }); }
  }
  // When there are too many, those with the least behind them make room.
  while (rules.length > MOST) { const worst = rules.reduce((a, b) => (b.held.length - b.failed.length < a.held.length - a.failed.length || (b.held.length - b.failed.length === a.held.length - a.failed.length && b.changed < a.changed) ? b : a)); rules.splice(rules.indexOf(worst), 1); }
  return { next, rules, history: [...m.history, { at, chart: record.id, outcome: record.outcome, changes }].slice(-200) };
}

// ---- What a reading is told ----
const line = (r) => `- ${NAMES[r.outcome] ?? r.outcome}: \u201C${clip(r.question, 160)}\u201D (${groupOf(r.topic)}). Said ${saidWords(r)}, ${r.confidence} of 100. It was: ${happenedWords(r)}.${r.lesson ? ` ${clip(r.lesson, 260)}` : ''}`;
function detail(r) {
  const v = r.review ?? {}, part = (label, items) => (items?.length ? ` ${label}: ${items.map((x) => clip(x.text, 220)).join(' ')}` : '');
  return `- \u201C${clip(r.question, 240)}\u201D, asked ${r.whenText}. Said ${saidWords(r)}, ${r.confidence} of 100 (${NAMES[r.outcome] ?? r.outcome}). It was: ${happenedWords(r)}${r.happened ? `, on ${r.happened}` : ''}.${r.story ? ` In their words: ${clip(r.story, 500)}` : ''}${part('What held', v.held)}${part('What misled', v.misled)}${part('What was missed', v.missed)}${r.lesson ? ` Lesson: ${clip(r.lesson, 700)}` : ''}`;
}
/**
 * The memory for one reading: { memory, examples, record, used }. The working rules and the most similar charts come in full, every
 * other settled chart in one line, and what no longer fits is counted. `table` is the record of the testimonies (learn.js).
 */
export function recall({ charts, memory, cases = [], record, testimonies = [], table = new Map(), voices = null, limit = 24000 }) {
  const settled = settledOnly(charts, record.id), group = groupOf(record.topic), L = [], used = { charts: settled.length, told: 0, rules: 0 };
  const examples = similar(cases, record.topic, testimonies, 6).filter((x) => x.overlap > 0.12).map(({ record: c }) => `- ${c.cite}: \u201C${c.title}\u201D. In the book it came out: ${c.ended}.`);
  if (!settled.length) return { memory: '', examples, record: 'No outcomes have been recorded yet.', used };
  const rules = rulesNow(memory, charts.filter((r) => r.id !== record.id), group).filter((r) => r.state !== 'given up').slice(0, 30);
  if (rules.length) { L.push('Working rules drawn from those outcomes, with the charts behind each (held, failed). They are observations about few charts, not laws; where one conflicts with a main testimony of the books, say so and weigh both.', ...rules.map((r) => `- ${r.id} (held ${r.held.length}, failed ${r.failed.length}; ${r.group === 'any' ? 'any question' : r.group}): ${r.text}`), ''); used.rules = rules.length; }
  const near = similar(settled, record.topic, testimonies, 5).map((x) => x.record); if (near.length) L.push('The earlier charts most like this one:', ...near.map(detail), ''); used.told = near.length;
  const known = testimonies.map((t) => table.get(t.id)).filter((x, i, a) => x && x.total >= 2 && a.indexOf(x) === i).slice(0, 20), text = new Map(testimonies.map((t) => [t.id, t.text]));
  if (known.length) L.push('How testimonies found in this chart did before (times they pointed the right way):', ...known.map((x) => `- ${x.hits} of ${x.total}: ${clip(text.get(x.id), 160)}`), '');
  const rest = settled.filter((r) => !near.includes(r)).sort((a, b) => (groupOf(b.topic) === group) - (groupOf(a.topic) === group) || String(b.settledAt ?? '').localeCompare(String(a.settledAt ?? ''))), head = 'Every other chart with a known outcome:'; let size = L.join('\n').length + head.length, fit = 0; const lines = [];
  for (const r of rest) { const t = line(r); if (size + t.length > limit) break; lines.push(t); size += t.length + 1; fit++; } used.told += fit;
  if (lines.length) L.push(head, ...lines); if (rest.length > fit) L.push(`and ${plural(rest.length - fit, 'more chart')}, counted in the figures only.`);
  const t = tallyCharts(settled), bands = calibration(settled).filter((b) => b.total), lenses = lensRecord(settled, SCHOOLS.map((x) => x.id)), heard = Object.entries(lenses).filter(([, x]) => x.total >= 2).map(([id, x]) => `${schoolById(id).name} ${x.right} of ${x.total}`), same = t.kinds.find((x) => x.group === group);
  const say = joined([`${plural(t.total, 'chart')} with a known outcome: ${t.right} right, ${t.wrong} wrong, ${t.partly} partly right${t.open ? `, ${t.open} without a clear answer` : ''}.`, same ? `Of this kind (${group}): ${same.right} of ${same.total} right.` : `None of this kind (${group}) yet.`, bands.length ? `By stated confidence: ${bands.map((b) => `${b.from} to ${b.to}, ${b.right} of ${b.total} right`).join('; ')}.` : null, voices?.rules.total ? `The app\u2019s rules alone were right in ${voices.rules.right} of ${voices.rules.total}, the readings of the books in ${voices.reading.right} of ${voices.reading.total}.` : null, heard.length ? `By each astrologer\u2019s settings: ${heard.join(', ')}.` : null]);
  return { memory: L.join('\n').trim(), examples, record: say, used };
}

// ---- After an outcome ----
export function reviewPrompt({ facts, record, verdict = null, rules = [], lessons = [] }) {
  const t = topicById(record.topic), w = words(record), L = ['A horary chart has been checked against what really happened. Work out what it teaches, so that the next charts are judged better. First comes the chart as numbered facts, with what the app\u2019s own rules found (R1 and on).', '', '<chart>', facts, '</chart>', ''];
  if (verdict) { const blocks = verdict.why?.length ? verdict.why : verdict.sections ?? []; L.push('<judgement> What was said at the time', `${verdict.answer}, ${verdict.confidence} of 100. ${verdict.headline}`, ...blocks.map((s) => `${s.title}: ${clip(s.text, 900)}`), verdict.counter?.text ? `The best argument against it was: ${verdict.counter.text}` : null, ...(verdict.judges ?? []).map((j) => `Judge ${j.id} (${j.name}) said ${j.answer}, ${j.confidence}. Doubt: ${j.doubt}`), '</judgement>', ''); }
  if (rules.length) L.push('<working_rules> Drawn from earlier outcomes', ...rules.map((r) => `${r.id} (held ${r.held.length}, failed ${r.failed.length}; ${r.group}): ${r.text}`), '</working_rules>', '');
  if (lessons.length) L.push('<earlier_lessons>', ...lessons.map((x) => `- ${x}`), '</earlier_lessons>', '');
  L.push('<outcome>', `The app said: ${saidWords(record)}, ${record.confidence} of 100.`, `What happened: ${happenedWords(record)}${record.happened ? `, on ${record.happened}` : ''}. The judgement was ${NAMES[record.outcome] ?? record.outcome}.`, record.story ? `In the person\u2019s words: ${record.story}` : null, '</outcome>', '',
    `In this chart "yes" means: ${w.yes}. "no" means: ${w.no}.`, '',
    '1. Go back to the numbered facts and find what in the chart truly showed this outcome, and what pointed the other way.',
    '2. Be honest about hindsight. Any chart can be made to fit once the end is known. Call something missed only if the books\u2019 own order of weight should have given it more room before the end was known.',
    record.outcome === 'right' ? '3. The judgement was right. Say which reasoning earned it and should be kept, and whether something in it was right only by luck.' : '3. Say plainly what led the judgement astray: a testimony given too much weight, one passed over, a rule used where its conditions were not met, or a chart that truly was balanced.',
    `4. Say which working rules this chart bears on: "held" or "failed", by their ids. Add at most two new ones, only where this chart shows something the list does not have. A working rule is one sentence that can be tested on other charts and names its conditions, such as which planets, aspect or house and which kind of question.`, '',
    '- Take every position from the numbered facts, and list their numbers under "facts".', '- One chart proves little. Word everything as something to watch.', '- Plain modern English, no em dashes, no praise.', '',
    `Answer with JSON only: {"lesson":"two to four sentences for the next chart of this kind","held":[{"text":"what pointed the right way","facts":[]}],"misled":[{"text":"what pointed the wrong way, and why it was given weight","facts":[]}],"missed":[{"text":"what deserved more weight","facts":[]}],"rules":[{"id":"M1, or empty for a new one","does":"held|failed|new","text":"the rule, worded better if this chart calls for it","group":"any|${GROUPS.join('|')}"}]}`, `The kind of this question is ${t.group}.`);
  return joined(L);
}
export function cleanReview(v, rows, rules) {
  const lines = new Set(rows.map((r) => r.id).filter(Boolean)), known = new Set(rules.map((r) => r.id)), points = (x) => list(x).slice(0, 8).map((p) => ({ text: prose(p?.text ?? p, 600), facts: list(p?.facts).map(String).filter((f) => lines.has(f)).slice(0, 8) })).filter((p) => p.text), seen = new Set(); let fresh = 0;
  const out = list(v?.rules).map((r) => ({ id: known.has(String(r?.id ?? '').trim()) ? String(r.id).trim() : '', does: ['held', 'failed'].includes(r?.does) ? r.does : 'new', text: prose(r?.text, 400), group: GROUPS.includes(r?.group) ? r.group : 'any' })).filter((r) => { if (r.id ? seen.has(r.id) : r.does !== 'new' || r.text.length < 25 || ++fresh > 2) return false; if (r.id) { seen.add(r.id); if (r.does === 'new') r.does = 'held'; } return true; });
  return { lesson: prose(v?.lesson, 1500), held: points(v?.held), misled: points(v?.misled), missed: points(v?.missed), rules: out };
}

// ---- Waiting for an outcome ----
/** Charts whose outcome should be known by now: past their last day, or past the time the chart itself gave, with a month to spare when neither is known. */
export function awaiting(charts, now = Date.now()) {
  const day = 86400000, due = (r) => { const asked = r.moment.ms ?? Date.parse(r.made); if (r.ctx?.limit) return Date.parse(`${r.ctx.limit}T00:00:00Z`) + day; const t = r.timings?.find((x) => Number.isFinite(x.days))?.days ?? r.lead?.days; return asked + (Number.isFinite(t) ? Math.min(400, Math.max(7, t * 1.25)) : 45) * day; };
  return charts.filter((r) => !r.actual && !r.aside).map((r) => ({ record: r, due: due(r) })).filter((x) => x.due <= now).sort((a, b) => b.due - a.due);
}
