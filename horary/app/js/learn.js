// Learning from outcomes. Every chart whose result has been recorded is evidence about each
// testimony it contained: did it point the right way or not? The evidence is weighed against a
// strong prior, so one lucky or unlucky chart changes little and many change a lot.
import { topicById } from './topics.js';

const PRIOR = { hits: 9, total: 14 }; // about 64% reliable before anything is known, worth 14 charts
const BASE = PRIOR.hits / PRIOR.total;
export const OUTCOMES = { right: 1, partly: 0.5, wrong: 0 };

/** +1 when things turned out "yes", -1 for "no", 0 when unknown. */
export function actualSign(record) {
  if (record.actual === 'yes') return 1; if (record.actual === 'no') return -1;
  const said = record.answer === 'yes' ? 1 : record.answer === 'no' ? -1 : 0;
  return record.outcome === 'right' ? said : record.outcome === 'wrong' ? -said : 0;
}

export function reliability(records) {
  const table = new Map();
  for (const r of records) {
    const sign = actualSign(r); if (!sign) continue;
    const seen = new Set();
    for (const t of r.testimonies ?? []) {
      if (!t.points || seen.has(t.id)) continue; seen.add(t.id);
      const row = table.get(t.id) ?? { id: t.id, hits: 0, total: 0 };
      row.total++; if (Math.sign(t.points) === sign) row.hits++;
      table.set(t.id, row);
    }
  }
  for (const row of table.values()) { row.rate = (row.hits + PRIOR.hits) / (row.total + PRIOR.total); row.weight = Math.min(1.45, Math.max(0.5, row.rate / BASE)); }
  return table;
}
/** Weight for a testimony id: 1 until your own charts say otherwise. */
export const weigher = (table) => (id) => table.get(id)?.weight ?? 1;

/** How often the app has been right, overall and for this kind of question. */
export function trackRecord(records, topicId) {
  const group = topicById(topicId)?.group, done = records.filter((r) => r.outcome in OUTCOMES && r.answer !== 'unclear');
  const sum = (list) => ({ total: list.length, right: list.reduce((s, r) => s + OUTCOMES[r.outcome], 0) });
  const all = sum(done), same = sum(done.filter((r) => topicById(r.topic)?.group === group));
  // Same kind of question counts in full, the rest at a quarter.
  const total = same.total + (all.total - same.total) / 4, right = same.right + (all.right - same.right) / 4;
  const rate = (right + 3.25) / (total + 5); // starts at 65% and moves with the evidence
  return { all, same, rate, factor: Math.min(1.12, Math.max(0.7, rate / 0.65)) };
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
