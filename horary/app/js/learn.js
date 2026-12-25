// Learning from outcomes, in figures. Every chart whose result is known changes how much each testimony counts, how far the rules
// and the reading of the books are trusted, which of the three judges is followed more, and how sure the app may be. All of it
// starts from a cautious middle and moves with the evidence, so one lucky or unlucky chart changes little and many change a lot.
import { topicById } from './topics.js';

export const OUTCOMES = { right: 1, partly: 0.5, wrong: 0 };
const clamp = (x, low, high) => Math.min(high, Math.max(low, x)), odds = (p) => Math.log(p / (1 - p));

/** +1 when things turned out "yes", -1 for "no", 0 when unknown or mixed. */
export function actualSign(record) {
  if (record.actual === 'yes') return 1; if (record.actual === 'no') return -1;
  const said = record.answer === 'yes' ? 1 : record.answer === 'no' ? -1 : 0;
  return record.outcome === 'right' ? said : record.outcome === 'wrong' ? -said : 0;
}

/** A chart's testimonies as they stood before any learning: one sum for each rule. */
function bare(record) { const sum = new Map(); for (const t of record.testimonies ?? []) if (t.points) sum.set(t.id, (sum.get(t.id) ?? 0) + t.points / (record.weights?.[t.id] || 1)); return sum; }

// How much one point of testimony is worth against chance, how strongly a weight is held near 1, and how far it may go. The three
// were chosen by simulation (see the Method page): with rules that truly differ in reliability this gains more than counting hits,
// and where there is nothing to learn it does no harm.
const WORTH = 0.25, HOLD = 4, LOW = 0.35, HIGH = 1.8;
/**
 * The record of every testimony: how often it pointed the right way, and the weight it has earned. The weights are fitted to all
 * outcomes together (a logistic regression that is held near 1), so a testimony is blamed only as far as the whole judgement was
 * wrong, and small ones that were rightly outweighed lose nothing.
 */
export function reliability(records) {
  const charts = records.map((r) => ({ sign: actualSign(r), sum: bare(r) })).filter((c) => c.sign), table = new Map(), rows = new Map();
  charts.forEach((c, j) => { for (const [id, points] of c.sum) { if (!points) continue; const row = table.get(id) ?? { id, hits: 0, total: 0, weight: 1 }; row.total++; if (Math.sign(points) === c.sign) row.hits++; table.set(id, row); const list = rows.get(id) ?? []; list.push([j, points]); rows.set(id, list); } });
  const score = charts.map((c) => [...c.sum.values()].reduce((s, x) => s + x, 0));
  for (let round = 0; round < 25; round++) {
    let moved = 0;
    for (const [id, list] of rows) {
      const row = table.get(id); let slope = -HOLD * (row.weight - 1), bend = HOLD;
      for (const [j, points] of list) { const x = WORTH * points, p = 1 / (1 + Math.exp(-WORTH * score[j] * charts[j].sign)); slope += (1 - p) * charts[j].sign * x; bend += p * (1 - p) * x * x; }
      const now = clamp(row.weight + slope / bend, LOW, HIGH), step = now - row.weight; if (Math.abs(step) < 1e-5) continue; for (const [j, points] of list) score[j] += step * points; row.weight = now; moved = Math.max(moved, Math.abs(step));
    }
    if (moved < 1e-4) break;
  }
  return table;
}
/** Weight for a testimony id: 1 until your own charts say otherwise. */
export const weigher = (table) => (id) => table.get(id)?.weight ?? 1;

/** How often something was right among charts where it spoke, starting from 65% with the weight of twenty charts. */
const START = 0.65, FIRM = 20;
const rateOf = (right, total) => (right + START * FIRM) / (total + FIRM);
/** How often each of several voices was right: { rules: { right, total }, … }. `voices` maps a name to a function giving 'yes', 'no' or anything else for silence. */
function hearing(records, voices) {
  const out = Object.fromEntries(Object.keys(voices).map((k) => [k, { right: 0, total: 0 }]));
  for (const r of records) { const sign = actualSign(r); if (!sign) continue; for (const [k, say] of Object.entries(voices)) { const s = say(r); if (s !== 'yes' && s !== 'no') continue; out[k].total++; if ((s === 'yes' ? 1 : -1) === sign) out[k].right++; } }
  return out;
}
/**
 * How far the reading of the books counts against the app's own rules. It starts at six parts in ten, because the auditor of a
 * reading has already seen and weighed what the rules found; from there it moves by which of the two has been right more often.
 */
export function balance(records) {
  const both = records.filter((r) => r.reading && ['yes', 'no'].includes(r.reading.answer) && ['yes', 'no'].includes(r.ruleAnswer)), h = hearing(both, { rules: (r) => r.ruleAnswer, reading: (r) => r.reading.answer }), a = Math.max(0.1, odds(rateOf(h.rules.right, h.rules.total))), b = Math.max(0.1, odds(rateOf(h.reading.right, h.reading.total)));
  return { ...h, share: Math.round(clamp((1.5 * b) / (a + 1.5 * b), 0.35, 0.85) * 100) / 100 };
}
/** How far each of the three judges is followed, and their record. */
export function judgeWeights(records) {
  const from = (id) => (r) => r.reading?.judges?.find((j) => j.id === id)?.answer, h = hearing(records, { A: from('A'), B: from('B'), C: from('C'), audit: (r) => r.reading?.audit?.answer }), middle = odds(START);
  return Object.fromEntries(Object.entries(h).map(([k, x]) => [k, { ...x, weight: Math.round(clamp(odds(rateOf(x.right, x.total)) / middle, 0.4, 2) * 100) / 100 }]));
}
/** The record of each astrologer's method, read from the lens scores saved with each chart. */
export const lensRecord = (records, ids) => hearing(records, Object.fromEntries(ids.map((id) => [id, (r) => { const s = r.lenses?.find((l) => l.id === id)?.score; return Math.abs(s ?? 0) < 0.75 ? '' : s > 0 ? 'yes' : 'no'; }])));

/** How often the app has been right, overall and for this kind of question, and what that does to its confidence. */
export function trackRecord(records, topicId) {
  const group = topicById(topicId)?.group, done = records.filter((r) => r.outcome in OUTCOMES && r.answer !== 'unclear');
  const sum = (list) => ({ total: list.length, right: list.reduce((s, r) => s + OUTCOMES[r.outcome], 0) });
  const all = sum(done), same = sum(done.filter((r) => topicById(r.topic)?.group === group));
  // The same kind of question counts in full, the rest at a third.
  const total = same.total + (all.total - same.total) / 3, right = same.right + (all.right - same.right) / 3, rate = rateOf(right, total);
  return { all, same, rate, factor: clamp(rate / START, 0.5, 1.4) };
}

/** Did the confidence figures mean anything? Hit rate in each band of stated confidence. */
export function calibration(records) {
  const bands = [[0, 25], [25, 45], [45, 65], [65, 85], [85, 101]].map(([from, to]) => ({ from, to: Math.min(to, 100), total: 0, right: 0 }));
  for (const r of records) { if (!(r.outcome in OUTCOMES) || !Number.isFinite(r.confidence)) continue; const b = bands.find((x) => r.confidence >= x.from && (r.confidence < x.to || x.to === 100)); if (b) { b.total++; b.right += OUTCOMES[r.outcome]; } }
  return bands;
}

/** Past charts most like this one: same question type, shared testimonies pointing the same way. */
export function similar(records, topicId, testimonies, max = 4) {
  const mine = new Map(testimonies.map((t) => [t.id, t])), group = topicById(topicId)?.group;
  return records.map((r) => {
    let shared = 0, size = 0;
    for (const t of r.testimonies ?? []) { const m = mine.get(t.id), w = Math.min(4, Math.abs(t.points)); size += w; if (m && Math.sign(m.points) === Math.sign(t.points)) shared += Math.min(w, Math.abs(m.points)); }
    const own = testimonies.reduce((s, t) => s + Math.min(4, Math.abs(t.points)), 0), overlap = size + own - shared ? shared / (size + own - shared) : 0;
    const kind = r.topic === topicId ? 1 : topicById(r.topic)?.group === group ? 0.5 : 0.1;
    return { record: r, likeness: overlap * 0.6 + kind * 0.4, overlap };
  }).filter((x) => x.likeness > 0.3).sort((a, b) => b.likeness - a.likeness).slice(0, max);
}

/** What the outcome says about this chart's reasons, in plain terms. */
export function review(record) {
  const sign = actualSign(record); if (!sign) return null;
  const list = (record.testimonies ?? []).filter((t) => t.points);
  return { held: list.filter((t) => Math.sign(t.points) === sign), failed: list.filter((t) => Math.sign(t.points) !== sign) };
}
