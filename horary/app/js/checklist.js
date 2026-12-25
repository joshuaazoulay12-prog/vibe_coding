// Every part of the chart, one by one, so that nothing is passed over: seven planets, three outer planets, two nodes, twelve houses,
// every lot, every star contact, every aspect, antiscion and mutual reception, the Moon's last and next steps, the planetary hour,
// the cautions, the measures of time, the exactness of the clock and the finer points group by group. Claude must say of each what it
// means for the question; for a chart that has not been read yet the app's own rules speak in its place.
import { CLASSICAL, HOUSE_MEANING, OUTER } from './tables.js';

const ord = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
export const GROUPS = ['The seven planets', 'Outer planets and nodes', 'The twelve houses', 'Aspects', 'Antiscia', 'Receptions', 'The Moon\u2019s path', 'Lots', 'Fixed stars', 'Hour, warnings, time and clock', 'Finer points'];
/** Two planets named in any order. */
const pairOf = (x) => x.about.filter((a) => /^[A-Z][a-z]+$/.test(a)).slice(0, 2);

/** The list for one chart: [{ id, group, name, fact, facts, rules }]. `rows` are the numbered lines of the fact sheet, those of the app's own rules included. */
export function checklist(rows, result) {
  const all = rows.filter((x) => x.id), of = (kind) => all.filter((x) => x.kind === kind), rules = of('rule'), S = result.significators, items = [];
  const about = (...names) => rules.filter((r) => names.every((n) => r.about.includes(n))), text = (list) => list.map((r) => r.text.replace(/^[+-][\d.]+ /, ''));
  const add = (group, id, name, main, more = [], said = []) => items.push({ id, group: GROUPS[group], name, fact: main.map((x) => x.text).join('. '), facts: [...new Set([...main, ...more].map((x) => x.id))].slice(0, 20), rules: [...new Set(text(said))].slice(0, 6) });
  const role = (p) => (S.roles[p] ? ` (${S.roles[p].join(', ')})` : '');

  for (const p of CLASSICAL) add(0, p, `${p}${role(p)}`, of('planet').filter((x) => x.about[0] === p), [...of('seat'), ...of('aspect'), ...of('star'), ...of('reception').filter((x) => x.about[0] === p), ...of('mutual')].filter((x) => x.about.includes(p)), about(p));
  for (const p of OUTER) add(1, p, p, of('planet').filter((x) => x.about[0] === p), of('aspect').filter((x) => x.about.includes(p)), about(p));
  for (const [k, name] of [['NorthNode', 'North Node'], ['SouthNode', 'South Node']]) add(1, k, name, of('node').filter((x) => x.about[0] === k), of('star').filter((x) => x.about.includes(k)), rules.filter((r) => r.text.includes(name)));
  for (let h = 1; h <= 12; h++) add(2, `H${h}`, `${ord(h)} house: ${HOUSE_MEANING[h]}`, of('house').filter((x) => x.about[0] === `H${h}`), of('star').filter((x) => x.about.includes(`H${h}`)), rules.filter((r) => new RegExp(`\\b(?:the )?${ord(h)}(?: house| cusp)?\\b`).test(r.text)));
  const aspects = of('aspect'); aspects.forEach((x, i) => { const [a, b] = pairOf(x); if (i < 18) add(3, `A${i + 1}`, `${a} and ${b}`, [x], of('coming').filter((y) => y.about.includes(a) && y.about.includes(b)), about(a, b)); });
  if (aspects.length > 18) add(3, 'A-rest', 'Weaker aspects', aspects.slice(18));
  if (!aspects.length) add(3, 'A-none', 'Aspects', [{ id: '', text: 'No two bodies are in orb of an aspect' }]);
  const shadows = of('shadow'); shadows.slice(0, 8).forEach((x, i) => { const [a, b] = x.about; add(4, `X${i + 1}`, `${a} and ${b}`, [x], [], about(a, b).filter((r) => /antisc/i.test(r.text))); }); if (!shadows.length) add(4, 'X-none', 'Antiscia', [{ id: '', text: 'No planet or angle meets another by antiscion within two degrees' }]);
  add(5, 'R-main', `${S.querent} and ${S.quesited}`, of('reception').filter((x) => x.about.includes(S.querent) && x.about.includes(S.quesited)).concat(of('reception').some((x) => x.about.includes(S.querent) && x.about.includes(S.quesited)) ? [] : [{ id: '', text: `${S.querent} and ${S.quesited} stand in none of each other\u2019s dignities` }]), [], about(S.querent, S.quesited).filter((r) => /recei|recept/i.test(r.text)));
  of('mutual').slice(0, 8).forEach((x, i) => add(5, `R${i + 1}`, pairOf(x).join(' and '), [x], [], about(...pairOf(x)).filter((r) => /recept/i.test(r.text))));
  const [phase, last, next] = of('moon'); for (const [id, name, x, test] of [['M-phase', 'Her light and place', phase, /waxing|waning|light|combusta|increas|decreas/i], ['M-last', 'What she leaves behind', last, /last aspect|separat|past/i], ['M-next', 'What she comes to', next, /void|next|applies|appl/i]]) if (x) add(6, id, name, [x], [], about('Moon').filter((r) => test.test(r.text)));
  for (const x of of('lot')) add(7, x.about[0], x.text.split(':')[0], [x], [], rules.filter((r) => /\b(?:Lot|Part)\b/.test(r.text) && r.text.includes(x.text.split(':')[0].replace(/ \(.*/, ''))));
  of('star').forEach((x, i) => add(8, `S${i + 1}`, x.text.split(' (')[0], [x], [], rules.filter((r) => /\bstar\b/i.test(r.text) && r.text.includes(x.text.split(' with ')[1]?.split(' (')[0] ?? '\u0000'))));
  if (of('hour').length) add(9, 'hour', 'Planetary hour', of('hour'), [], rules.filter((r) => /\bhour of\b|planetary hour/i.test(r.text)));
  add(9, 'cautions', 'Warnings before judgement', of('caution')); if (of('time').length) add(9, 'time', 'Measures of time', of('time')); if (of('clock').length) add(9, 'clock', 'If the clock were a little off', of('clock')); if (of('describe').length) add(9, 'describe', 'What the signs describe', of('describe'));
  // A finer group is one part of the list, and its own lines say what the books find there.
  const finer = of('finer'); for (const id of new Set(finer.map((x) => x.group))) { const own = finer.filter((x) => x.group === id); items.push({ id: `P-${id}`, group: GROUPS[10], name: own[0].name, fact: '', facts: own.map((x) => x.id).slice(0, 20), rules: own.map((x) => x.text) }); }
  return items;
}
/** The list cut into requests of about the same size. */
export function inShares(items, most = 36) { const n = Math.ceil(items.length / most), size = Math.ceil(items.length / n); return Array.from({ length: n }, (_, i) => items.slice(i * size, (i + 1) * size)).filter((x) => x.length); }
