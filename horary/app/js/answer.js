// A finished reading on the page: why, how it plays out in life, when, what else the chart shows, what speaks for and against, every
// part of the chart, how the answer was reached, and which page said what. Each statement can be opened to the passages and the
// numbered facts it rests on. Readings from before this version keep their own shape and are shown as they were written.
import { h, prose } from './dom.js';
import { count, fold, lean, table } from './pieces.js';
import { GROUPS } from './checklist.js';

const SURE = { clear: 'Clearly shown', likely: 'Likely', hint: 'Only a hint' };
const quotes = (t) => `\u201C${t}\u201D`;
/** "claude-name-1-2" as a name to read; a request answered without naming a model gives only its tier. */
export const claudeName = (id) => { const m = /^claude-([a-z]+)-(\d+(?:-\d{1,2}(?!\d))*)/.exec(id); return m ? `Claude ${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2].replaceAll('-', '.')}` : /^claude/i.test(id) ? id : `Claude\u2019s ${id} tier`; };

/** A passage from the books, with a way to its whole page. */
export const quote = (n, c) => h('figure', { class: 'quote' }, h('blockquote', null, quotes(n.quote)), h('figcaption', null, h('strong', null, n.cite), ` ${n.applies}`, n.off ? h('span', { class: 'hint' }, ` (The app checked this remark: ${n.off}.)`) : null, h('button', { type: 'button', class: 'plain', on: { click: (e) => c.page(n, e.currentTarget) } }, 'Show the whole page')));
/** What a statement rests on, folded away: the numbered facts of the chart and the passages. */
export function rests(x, c) {
  const found = (x.notes ?? []).map((i) => c.notes.get(i)).filter(Boolean), facts = (x.facts ?? []).map((i) => c.facts.get(i)).filter(Boolean); if (!found.length && !facts.length) return null;
  const label = [[...new Set(found.map((n) => n.cite))].join(', '), facts.length ? count(facts.length, 'fact of the chart', 'facts of the chart') : ''].filter(Boolean).join('; ');
  return fold(label, () => [facts.length ? h('ul', { class: 'points plainer' }, facts.map((t) => h('li', null, t))) : null, found.map((n) => quote(n, c))], { cls: 'cites' });
}
const essay = (blocks, c) => (blocks?.length ? h('div', { class: 'essay' }, blocks.map((b) => h('div', null, h('h3', null, b.title, b.sure ? h('small', { class: 'sure' }, SURE[b.sure]) : null), h('div', null, prose(b.text), rests(b, c))))) : null);
const extra = (title, text) => (text ? h('div', { class: 'prose' }, h('h3', null, title), prose(text)) : null);
const points = (list, c, none = 'Nothing.') => (list?.length ? h('ul', { class: 'points' }, list.map((p) => h('li', null, p.text, rests(p, c)))) : h('p', { class: 'hint' }, none));

/** Why the answer is what it is. */
export function why(v, c) {
  const blocks = v.why?.length ? v.why : v.sections;
  return [h('p', { class: 'lede' }, v.headline), v.flags?.length ? h('div', { class: 'notice' }, h('p', null, h('strong', null, `${count(v.flags.length, 'sentence')} of this reading ${v.flags.length === 1 ? 'disagrees' : 'disagree'} with the chart and could not be put right.`)), h('ul', { class: 'points' }, v.flags.slice(0, 12).map((f) => h('li', null, `${quotes(f.sentence)} The chart: ${f.truth}.`)))) : null, v.cut ? h('p', { class: 'problem' }, 'Claude\u2019s answer was cut short, so the last sections are missing. Read the books again to get them.') : null, v.summary ? h('div', { class: 'prose' }, prose(v.summary)) : null, essay(blocks, c)];
}
/** How it plays out: the scene, the signs to watch for, what can be done. */
export function life(v, c) {
  if (!v.life?.length) return v.advice || v.pictures ? [extra('What you can do', v.advice), extra('Your pictures', v.pictures)] : null;
  return [essay(v.life, c), v.watch?.length ? [h('h3', null, 'Signs that show which way it is going'), h('ul', { class: 'points' }, v.watch.map((w) => h('li', null, w.side === 'yes' || w.side === 'no' ? h('strong', null, `Toward ${c.sides[w.side]}: `) : null, w.text, rests(w, c))))] : null, extra('What you can do', v.advice), extra('Your pictures', v.pictures)];
}
export function times(v, c) {
  const text = typeof v.timing === 'string' ? v.timing : [v.timing?.when, v.timing?.how].filter(Boolean).join('\n'); if (!text && !v.dates?.length) return null;
  return [text ? h('div', { class: 'prose' }, prose(text)) : null, v.dates?.length ? table([['Day', 'name'], ['What to expect around it']], v.dates.map((d) => [h('strong', null, d.date), [d.what, rests(d, c)]])) : null];
}
export const extras = (v, c) => essay(v.extras, c);
export function sides(v, c) {
  return [h('div', { class: 'fields' }, h('div', null, h('h3', null, `Speaks for ${c.sides.yes}`), points(v.for, c)), h('div', null, h('h3', null, `Speaks for ${c.sides.no}`), points(v.against, c))),
    v.counter?.text ? h('div', { class: 'prose' }, h('h3', null, 'The strongest argument against this answer'), prose(v.counter.text), v.counter.reply ? prose(`What is held against it: ${v.counter.reply}`) : null, rests(v.counter, c)) : null];
}

/**
 * Every part of the chart, group by group. After a reading each part has Claude's words and a weight; before one, it has what the
 * app's rules found there. `items` is the checklist of the chart, asked for only when a group is opened.
 */
export function parts(v, c, items) {
  const said = v?.factors ?? [], number = (side) => said.filter((x) => x.side === side && x.weight > 0).length;
  const facts = (x) => { const it = items().find((y) => y.id === x.id); return it ? it.fact : ''; };
  const rows = (group) => (said.length ? said.filter((x) => x.group === group).map((x) => [[h('strong', null, x.name), h('small', null, facts(x))], x.side === 'neutral' || !x.weight ? h('span', { class: 'hint' }, 'Neither way') : lean((x.side === 'yes' ? 1 : -1) * x.weight, 3, c.sides), [prose(x.text), rests({ notes: x.notes }, c)]]) : items().filter((x) => x.group === group).map((x) => [[h('strong', null, x.name), h('small', null, x.fact)], x.rules.length ? h('ul', { class: 'points plainer' }, x.rules.map((t) => h('li', null, t))) : h('span', { class: 'hint' }, 'No rule speaks about it here.')]));
  const cols = said.length ? [['Part', 'name'], ['Weight', 'weigh'], ['What it says for this question']] : [['Part', 'name'], ['What the rules find there']], groups = said.length ? GROUPS.filter((g) => said.some((x) => x.group === g)) : GROUPS;
  return [h('p', { class: 'prose' }, said.length ? `Claude went through ${count(said.length, 'part')} of this chart one by one. ${number('yes')} speak for ${c.sides.yes}, ${number('no')} for ${c.sides.no}, and the rest say nothing either way. The weights are small, middling or great; what decided is under \u201CHow the answer was reached\u201D.` : 'Each planet, house, aspect, lot, star and warning, with what the app\u2019s rules find there. After a reading Claude\u2019s own words on each stand here.'), groups.map((g) => fold(g, () => table(cols, rows(g))))];
}

/** The three judges, the audit and its corrections. */
export function council(v, c) {
  if (!v.judges?.length) return v.overrule ? extra('Where the reading weighs things differently from the rules', v.overrule) : null; const long = (a) => (a === 'unclear' ? 'No clear answer' : c.long(a)), a = v.audit ?? {};
  return [h('p', { class: 'prose' }, 'Three judges weighed the chart apart from each other, without seeing what the app\u2019s rules had concluded. An auditor then held their work against the numbered facts, named the mistakes and settled the answer.'),
    table([['Who judged', 'name'], ['Said', 'nowrap'], ['In short'], ['Their doubt']], [...v.judges.map((j) => [h('strong', null, j.name), `${long(j.answer)}, ${j.confidence}`, prose(j.gist), j.doubt]), [h('strong', null, 'The audit'), `${long(a.answer)}, ${a.confidence}`, prose(a.reason), a.dissent]]),
    a.decisive?.length ? [h('h3', null, 'What decided'), h('ul', { class: 'points' }, a.decisive.map((p) => h('li', null, p.text, rests(p, c))))] : null,
    a.errors?.length ? fold(`${count(a.errors.length, 'mistake')} the audit found and set aside`, () => h('ul', { class: 'points' }, a.errors.map((e) => h('li', null, `${/^[ABC]$/.test(e.who) ? `Judge ${'ABC'.indexOf(e.who) + 1}` : e.who || 'The work'} said: ${e.said} `, h('strong', null, 'In fact: '), e.truth)))) : null, extra('Where the reading weighs things differently from the rules', v.overrule)];
}

/** What was read: every book, every page, and what Claude said of each. `pages` fetches the list, `page` opens one. */
export function readingLog(data, c, { pages, title, open }) {
  const g = data.log; if (!g) return null; const total = (k) => g.parts.reduce((s, p) => s + (p[k] || 0), 0), minutes = count(Math.max(1, Math.round(g.seconds / 60)), 'minute');
  if (g.pages === undefined) return [h('p', { class: 'prose' }, `${count(total('pages'), 'page')} and ${total('characters').toLocaleString('en-US')} letters went to Claude in ${count(g.parts.length, 'part')} of ${g.of}, in ${minutes}. ${total('seen')} of ${total('checks')} opening words asked for were right. ${total('dropped')} quotations could not be found on their page and were thrown away. This reading was made before the app asked for proof of every single page.`)];
  const models = Object.entries(g.models ?? {}).sort((a, b) => b[1] - a[1]).map(([name, n]) => `${claudeName(name)} (${count(n, 'request')})`).join(', '), lost = total('dropped');
  return [h('div', { class: 'prose' }, h('p', null, `${g.mode === 'full' ? 'Every page of every book' : 'The pages that fit the question'}: ${count(g.pages, 'page')} and ${g.characters.toLocaleString('en-US')} letters, in ${count(g.requests, 'request')} and ${minutes}. For each page Claude had to copy its first and its last words, and the app compared both with the book. `, h('strong', null, `${g.proven.toLocaleString('en-US')} of ${g.pages.toLocaleString('en-US')} pages passed.`), g.unproven?.length ? ` Not proven to the end: ${g.unproven.slice(0, 20).join(', ')}${g.pages - g.proven > 20 ? ' and others' : ''}.` : '', g.silent?.length ? ` No answer came for ${g.silent.slice(0, 20).join(', ')}.` : ''),
      h('p', null, `${count(data.notes.length, 'passage')} bore on this chart. Each quotation was looked up on its page, and ${lost ? `${lost} that could not be found ${lost === 1 ? 'was' : 'were'} thrown away` : 'every one was found there'}. The finished answer has about ${g.words.toLocaleString('en-US')} words in ${count(g.sentences, 'sentence')}. The app held every sentence against the chart: ${g.found ? `${g.found} disagreed with it, and ${g.corrected} of those ${g.corrected === 1 ? 'was' : 'were'} put right` : 'none disagreed with it'}.${g.left ? ` ${count(g.left, 'lighter passage')} did not fit in the longest request.` : ''}`),
      h('p', null, `${g.memory?.charts ? `${count(g.memory.charts, 'earlier outcome')} and ${count(g.memory.rules, 'working rule')} went into it. ` : ''}${models ? `Answered by: ${models}. ` : ''}This proves that each page arrived whole and was answered for. It cannot prove how much thought each line was given.`)),
    data.docs?.some((x) => x.includes('~pages')) ? h('div', { class: 'folds' }, [...new Map(data.books.map((b) => [b.id, b])).values()].map((b) => fold(`${b.title}: page by page`, async () => {
      const list = (await pages()).find((x) => x.book === b.id)?.pages ?? []; if (!list.length) return h('p', { class: 'hint' }, 'No page of this book was in this reading.');
      const spoke = list.filter((x) => x[3]).length; let all = spoke > 0 && spoke < list.length ? false : true; const box = h('div'), draw = () => { box.replaceChildren(table([['Page', 'nowrap'], ['What it says for this chart']], list.filter((x) => all || x[3]).map(([n, p, state, says]) => [h('button', { type: 'button', class: 'plain', on: { click: (e) => open(b.id, n, e.currentTarget) } }, p), [says || h('span', { class: 'hint' }, 'Nothing here bears on this chart.'), state === 2 ? null : h('strong', null, state === 1 ? ' Read, but its last words did not come back.' : ' No answer came for this page.')]]))); };
      draw(); return [h('p', { class: 'hint' }, `${count(spoke, 'page')} of ${list.length} had something to say.`), spoke && spoke < list.length ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', on: { change: (e) => { all = e.target.checked; draw(); } } }), h('span', null, 'Show the other pages too')) : null, box];
    }))) : null,
    fold('Request by request', () => table([['Part', 'name'], ['Pages', 'num'], ['Proven', 'num'], ['Letters', 'num'], ['Passages kept', 'num'], ['Thrown away', 'num']], g.parts.map((p) => [`${p.title}${p.id.startsWith('q') ? ' (asked again)' : ''}`, String(p.pages), String(p.proven), p.characters.toLocaleString('en-US'), String(p.notes), String(p.dropped)]))), title ? fold(title, () => data.notes.map((n) => quote(n, c))) : null];
}

/** The steps of a running reading: [{ label, state: 'done'|'now'|'wait', note }]. */
export function steps(x) {
  const order = ['opening', 'reading', 'judging', 'auditing', 'writing', 'checking'], at = order.indexOf(x.busy ? x.stage : x.failedAt ?? 'opening'), state = (k) => (order.indexOf(k) < at ? 'done' : order.indexOf(k) === at ? 'now' : 'wait'), first = x.parts.filter((p) => !p.round), pages = first.reduce((s, p) => s + p.pages, 0), seen = Math.min(pages, x.parts.reduce((s, p) => s + p.seen, 0)), of = (names) => names.filter((n) => x.done[n]).length, shares = x.judging?.shares ?? 0, n = (v) => v.toLocaleString('en-US');
  const beside = (name, label) => ({ label, state: x.done[name] ? 'done' : at >= 1 ? 'now' : 'wait', note: '' });
  return [
    { label: x.mode === 'full' ? 'Read every page of every book' : 'Read the pages that fit the question', state: at < 1 ? 'now' : state('reading'), note: pages ? `${n(seen)} of ${n(pages)} pages` : x.loading ? `opening part ${x.loading[0]} of ${x.loading[1]}` : '' },
    ...(x.web ? [beside('web', 'Look up public facts on the web')] : []), ...(x.pictures ? [beside('pictures', 'Look at your pictures')] : []),
    { label: 'Three judgements, made apart', state: state('judging') === 'now' && of(['judgeA', 'judgeB', 'judgeC']) === 3 ? 'done' : state('judging'), note: at === 2 ? `${of(['judgeA', 'judgeB', 'judgeC'])} of 3` : '' },
    { label: 'Every part of the chart, one by one', state: state('judging'), note: at === 2 && shares ? `${of(Array.from({ length: shares }, (_, i) => `share${i}`))} of ${shares}` : '' },
    { label: 'Audit: hold the judgements against the chart', state: state('auditing'), note: '' },
    { label: 'Write the full answer', state: state('writing'), note: at === 4 ? `${of(['why', 'life', 'extras'])} of 3` : '' },
    { label: 'Check every sentence against the chart', state: state('checking'), note: '' },
  ];
}
/** How far a running reading is, from 0 to 1. The pages are most of the work. */
export function share(x) {
  const order = ['opening', 'reading', 'judging', 'auditing', 'writing', 'checking'], k = order.indexOf(x.stage), from = [0, 0.02, 0.62, 0.8, 0.86, 0.97], span = [0.02, 0.6, 0.18, 0.06, 0.11, 0.02]; if (k < 0) return 0; const first = x.parts.filter((p) => !p.round), pages = first.reduce((s, p) => s + p.pages, 0), done = (names) => names.filter((n) => x.done[n]).length / Math.max(1, names.length);
  const inner = k === 1 ? Math.min(1, x.parts.reduce((s, p) => s + p.seen, 0) / Math.max(1, pages)) : k === 2 ? done(['judgeA', 'judgeB', 'judgeC', ...Array.from({ length: x.judging?.shares ?? 0 }, (_, i) => `share${i}`)]) : k === 4 ? done(['why', 'life', 'extras']) : 0; return from[k] + span[k] * inner;
}
