// Small parts the screens share: names with their signs, tables that fold up on a phone, and the
// two-sided bars. Everywhere in the app a filled bar to the right speaks for yes and an outlined
// bar to the left speaks for no, so no meaning hangs on colour.
import { h } from './dom.js';
import { glyph, glyphName } from './glyphs.js';
import { formatPosition } from './chart.js';
import { SIDES, SUBJECTS, topicById, TOPICS } from './topics.js';
import { answerWords, sideWords, whose } from './voice.js';
import { HOUSE_MEANING } from './tables.js';

export const ord = (n) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
export const signed = (v, digits = 1) => `${Math.abs(v) < 0.5 * 10 ** -digits ? '' : v < 0 ? '\u2212' : '+'}${Math.abs(v).toFixed(digits)}`;
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
export const planet = (id, after) => h('span', { class: 'nowrap' }, glyph(id, { size: 18 }), glyphName(id), after);
/** A short name for the place of a chart: the town, or "near Milton-Parc" for exact coordinates. */
export function placeShort(place) { const m = String(place).match(/^-?\d+\.\d+, -?\d+\.\d+(?:, (?:in|([\d.]+) km from) ([^,]+))?/); return m ? (m[2] ? `${m[1] ? 'near ' : ''}${m[2]}` : m[0]) : String(place).split(',')[0]; }
export const position = (lon, seconds = true) => { const [deg, sign] = formatPosition(lon, seconds).split(' '); return h('span', { class: 'nowrap' }, `${deg} `, glyph(sign, { size: 16 }), sign); };

/** cols: [label, class?]. On a phone each row becomes a small block with the labels beside the values. */
export function table(cols, rows, { stack = true, cls = '' } = {}) {
  return h('div', { class: 'scroll', tabindex: stack ? null : '0' }, h('table', { class: `${stack ? 'stack ' : ''}${cls}` }, h('thead', null, h('tr', null, cols.map(([label, c]) => h('th', { class: c, scope: 'col' }, label)))),
    h('tbody', null, rows.map((row) => h('tr', null, row.map((v, i) => h('td', { class: cols[i][1], 'data-l': cols[i][0] }, v)))))));
}

/** A part that is folded away and only made when it is first opened. `make` may take its time. */
export function fold(label, make, { cls = 'part-of', open = false } = {}) {
  const node = h('details', { class: cls }, h('summary', null, label)); let made = false;
  const fill = async () => { if (made || !node.open) return; made = true; let kids; try { kids = await make(); } catch (e) { made = false; kids = h('p', { class: 'hint' }, e?.message ?? 'This could not be opened.'); } for (const k of [kids].flat(Infinity)) if (k !== null && k !== undefined && k !== false) node.append(k); };
  node.addEventListener('toggle', fill); if (open) { node.open = true; fill(); } return node;
}

/** What the two sides of a record are called: yes and no, or the two answers in words where a bare yes or no would mislead. */
export const sidesOf = (record) => sideWords(topicById(record.topic), record.ctx);
const PLAIN_SIDES = { yes: 'yes', no: 'no', worded: false };
/** A testimony's weight, drawn from a centre line. `full` is the size that fills one side. */
export function lean(points, full = 6, sides = PLAIN_SIDES) { return h('span', { class: 'lean', role: 'img', 'aria-label': `${signed(points)} toward ${points < 0 ? sides.no : sides.yes}` }, h('i', { class: points < 0 ? 'no' : 'yes', style: { '--w': `${Math.min(1, Math.abs(points) / full) * 50}%` } })); }

/** The answer and its confidence on one scale: No at one end, Yes at the other. Longer answers stand under the bar. */
export function scale(answer, value, sides = PLAIN_SIDES) {
  const side = answer === 'yes' ? 'yes' : answer === 'no' ? 'no' : null, at = side ? value / 2 : 0, end = (k) => (sides.worded ? sides[k].slice(1, -1) : k === 'yes' ? 'Yes' : 'No');
  return h('div', { class: `scale${sides.worded ? ' worded' : ''}`, role: 'img', 'aria-label': side ? `Confidence ${value} of 100, toward ${sides[side]}` : 'No clear answer' }, h('span', { class: 'end' }, end('no')), h('div', { class: 'rule' }, side ? h('i', { class: side, style: { '--w': `${at}%` } }) : null, h('b', { style: { left: `${side === 'no' ? 50 - at : 50 + at}%` } }, side ? String(value) : '?')), h('span', { class: 'end' }, end('yes')));
}

export function verdictLine(record) { const t = answerWords(topicById(record.topic), record.ctx); return record.answer === 'yes' ? t.yes : record.answer === 'no' ? t.no : 'The chart gives no clear answer'; }
export const outcomeWord = { right: 'The answer was right', partly: 'Partly right', wrong: 'The answer was wrong', open: 'It had given no clear answer' };

/** A button that asks once more, in place, before it does something that cannot be undone. */
export function twoStep(label, question, yes, act) {
  const box = h('div', { class: 'buttons' }), first = h('button', { type: 'button', on: { click: () => { box.replaceChildren(h('span', null, question), sure, no); sure.focus(); } } }, label);
  const sure = h('button', { type: 'button', class: 'go', on: { click: async () => { sure.disabled = true; try { await act(); } finally { sure.disabled = false; } } } }, yes), no = h('button', { type: 'button', on: { click: () => { box.replaceChildren(first); first.focus(); } } }, 'Keep it');
  box.append(first); return box;
}

// ---- Choices shared by the question form and the chart page ----
export const kindOptions = () => [...new Set(TOPICS.map((t) => t.group))].map((group) => h('optgroup', { label: group }, TOPICS.filter((t) => t.group === group).map((t) => h('option', { value: t.id }, t.label))));
export const personOptions = (topic) => SUBJECTS.map((x) => h('option', { value: x.house }, x.house === 1 && topic?.selfLabel ? topic.selfLabel : x.label));
export const sideOptions = () => SIDES.map((x) => h('option', { value: x.id }, x.label));
const TWELVE = HOUSE_MEANING.map((x, n) => ({ house: n, label: `${ord(n)}: ${x}` })).filter((x) => x.house);
/** The houses to choose from: all twelve, or the few that fit this kind of question. */
export const houseList = (topic) => topic?.houses ?? TWELVE;
export const asksHouse = (topic) => !!(topic?.choose || topic?.houses), asksSides = (topic) => topic?.mode === 'contest' && !topic.court && !topic.siege;
/** "Judged as ..., about your grandmother, shown by the 4th house." */
export function judgedAs(record) {
  const t = topicById(record.topic), c = record.ctx, other = c.subject > 1, side = asksSides(t) && c.sides && c.sides !== 'us' ? SIDES.find((x) => x.id === c.sides).label.replace(' (I back neither)', '').replace(/^My /, 'Your ') : '';
  const parts = [t.choose ? `Judged by the ${ord(c.house)} house${other ? ' counted from that person' : ''} (${HOUSE_MEANING[c.house]})` : `Judged as \u201C${t.label}\u201D`];
  if (t.houses && c.house) parts.push(lower(t.houses.find((x) => x.house === c.house)?.label ?? '')); if (side) parts.push(lower(side)); if (other) parts.push(`about ${whose(c) ?? 'someone'}, shown by the ${ord(c.subject)} house`);
  return `${parts.filter(Boolean).join(', ')}.${record.kind?.by === 'claude' ? ' Claude chose this from your words.' : record.kind?.by === 'words' ? ' The app picked this from your words.' : ''}`;
}
const lower = (text) => text && text[0].toLowerCase() + text.slice(1);
