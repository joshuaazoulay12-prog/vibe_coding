// Small parts the screens share: names with their signs, tables that fold up on a phone, and the
// two-sided bars. Everywhere in the app a filled bar to the right speaks for yes and an outlined
// bar to the left speaks for no, so no meaning hangs on colour.
import { h } from './dom.js';
import { glyph, glyphName } from './glyphs.js';
import { formatPosition } from './chart.js';
import { topicById } from './topics.js';
import { answerWords } from './voice.js';

export const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
export const signed = (v, digits = 1) => `${Math.abs(v) < 0.5 * 10 ** -digits ? '' : v < 0 ? '\u2212' : '+'}${Math.abs(v).toFixed(digits)}`;
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const planet = (id, after) => h('span', { class: 'nowrap' }, glyph(id, { size: 18 }), glyphName(id), after);
export const position = (lon) => { const [deg, sign] = formatPosition(lon).split(' '); return h('span', { class: 'nowrap' }, `${deg} `, glyph(sign, { size: 16 }), sign); };

/** cols: [label, class?]. On a phone each row becomes a small block with the labels beside the values. */
export function table(cols, rows, { stack = true, cls = '' } = {}) {
  return h('div', { class: 'scroll', tabindex: stack ? null : '0' }, h('table', { class: `${stack ? 'stack ' : ''}${cls}` }, h('thead', null, h('tr', null, cols.map(([label, c]) => h('th', { class: c, scope: 'col' }, label)))),
    h('tbody', null, rows.map((row) => h('tr', null, row.map((v, i) => h('td', { class: cols[i][1], 'data-l': cols[i][0] }, v)))))));
}

/** A testimony's weight, drawn from a centre line. `full` is the size that fills one side. */
export function lean(points, full = 6) { return h('span', { class: 'lean', role: 'img', 'aria-label': `${signed(points)} toward ${points < 0 ? 'no' : 'yes'}` }, h('i', { class: points < 0 ? 'no' : 'yes', style: { '--w': `${Math.min(1, Math.abs(points) / full) * 50}%` } })); }

/** The answer and its confidence on one scale: No at one end, Yes at the other. */
export function scale(answer, value) {
  const side = answer === 'yes' ? 'yes' : answer === 'no' ? 'no' : null, at = side ? value / 2 : 0;
  return h('div', { class: 'scale', role: 'img', 'aria-label': side ? `Confidence ${value} of 100, toward ${side}` : 'No clear answer' }, h('span', { class: 'end' }, 'No'), h('div', { class: 'rule' }, side ? h('i', { class: side, style: { '--w': `${at}%` } }) : null, h('b', { style: { left: `${side === 'no' ? 50 - at : 50 + at}%` } }, side ? String(value) : '?')), h('span', { class: 'end' }, 'Yes'));
}

export function verdictLine(record) { const t = answerWords(topicById(record.topic), record.ctx); return record.answer === 'yes' ? t.yes : record.answer === 'no' ? t.no : 'The chart gives no clear answer'; }
export const outcomeWord = { right: 'The answer was right', partly: 'Partly right', wrong: 'The answer was wrong', open: 'It had given no clear answer' };

/** A button that asks once more, in place, before it does something that cannot be undone. */
export function twoStep(label, question, yes, act) {
  const box = h('div', { class: 'buttons' }), first = h('button', { type: 'button', on: { click: () => { box.replaceChildren(h('span', null, question), sure, no); sure.focus(); } } }, label);
  const sure = h('button', { type: 'button', class: 'go', on: { click: async () => { sure.disabled = true; try { await act(); } finally { sure.disabled = false; } } } }, yes), no = h('button', { type: 'button', on: { click: () => { box.replaceChildren(first); first.focus(); } } }, 'Keep it');
  box.append(first); return box;
}
