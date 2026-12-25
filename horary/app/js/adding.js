// New books on their way to the shelf: one block for each file, from opening it to saving it. The work itself is in queue.js.
import { $, h, show } from './dom.js';
import { count, twoStep } from './pieces.js';
import { SCHOOLS } from './schools.js';
import { createQueue, guessLens } from './queue.js';

const KIND = { pdf: 'A PDF', epub: 'An e-book', word: 'A Word file', html: 'A web page', text: 'A text file', photos: 'Photos' }, num = (n) => n.toLocaleString('en-US');
/** The files the picker offers. What a file really is, the app reads from its first bytes. */
export const ACCEPT = '.pdf,.epub,.docx,.html,.htm,.xhtml,.txt,.md,application/pdf,application/epub+zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/html,text/plain,text/markdown,image/jpeg,image/png,image/webp,image/gif';
export const lensOptions = (now) => [h('option', { value: '' }, 'None of the nine'), SCHOOLS.map((s) => h('option', { value: s.id, selected: s.id === now }, s.name))];
export const bar = (part, label) => h('div', { class: 'progress', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(part * 100)) }, h('i', { style: { width: `${part * 100}%` } }));
/** A line with a bar that can be moved on without making it anew, so that a button beside it stays where it is. */
export function moving(label) { const box = bar(0, label), line = h('p'); return { nodes: [box, line], to(part, text) { box.firstElementChild.style.width = `${part * 100}%`; box.setAttribute('aria-valuenow', String(Math.round(part * 100))); if (line.textContent !== text) line.textContent = text; } }; }

/** `box` is the section on the page; it hides itself while there is nothing in it. */
export function mountAdding({ box, desk, platform, say, explain }) {
  const nodes = new Map(), list = h('ul', { class: 'shelf' }), all = h('div', { class: 'buttons' }), halves = h('div', { class: 'stackit' }), q = createQueue({ desk, platform, tell: draw }); let drafts = [], drawn = '';
  show(box, h('h2', null, 'Being added'), all, list, halves);
  const names = (numbers) => (numbers.length > 12 ? '' : ` (${numbers.length === 1 ? 'page' : 'pages'} ${numbers.join(', ')})`);

  const DOING = {
    waiting: () => [0, 'Waits for the file before it.'], opening: (x) => (x.step[1] ? [x.step[0] / x.step[1], `Taking the text from page ${num(x.step[0])} of ${num(x.step[1])}\u2026`] : [0, 'Opening the file\u2026']),
    scanning: (x) => [x.step[0] / x.step[1], `Claude has typed out ${num(x.step[0])} of ${count(x.step[1], 'page')}.`], looking: (x) => [x.step[0] / x.step[1], `Claude has described ${num(x.step[0])} of ${count(x.step[1], 'picture')}.`], saving: (x) => [x.step[1] ? x.step[0] / x.step[1] : 0, 'Saving the book\u2026'],
  };
  function step(x) { const [part, text] = DOING[x.state](x); nodes.get(x.key).move.to(part, x.waiting ? `${text} Claude is busy just now. This waits a little and goes on by itself.` : text); }

  function body(x) {
    if (DOING[x.state]) { const move = moving(`Progress of ${x.name}`); nodes.get(x.key).move = move; return [h('h3', null, x.name), move.nodes, ['scanning', 'looking'].includes(x.state) ? h('p', { class: 'hint' }, 'Keep this page open. What Claude has read is saved as it comes in, so you can stop and go on later.') : null, x.state === 'saving' ? null : h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => q.stop(x.key) } }, x.state === 'waiting' ? 'Leave it out' : 'Stop'))]; }
    if (x.state === 'failed') return [h('h3', null, x.name), h('p', { class: 'problem', role: 'alert' }, /import|fetch|module/i.test(x.error?.message ?? '') ? 'The PDF reader could not be loaded. Check your connection and add the file again.' : explain(x.error)), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => q.drop(x.key) } }, 'Close'))];
    return ready(x);
  }

  function ready(x) {
    const { blank, broken } = q.unread(x), open = [...blank, ...broken], plates = q.pictures(x), cost = q.costs(x), letters = q.letters(x), pages = x.book.pages, claude = x.limits.images > 0, id = (name) => `${name}${x.key}`, form = x.book.kind === 'pdf' || x.book.kind === 'photos', first = pages.find((p) => p.p === 1), named = pages.filter((p) => p.p).length > pages.length / 2;
    const ask = (label, n, act) => (claude ? h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: act } }, `${label} (${count(n, 'request')})`)) : h('p', { class: 'hint' }, 'Claude can do that when the page is open on claude.ai.'));
    const keep = (key) => ({ input: (e) => { x[key] = e.target.value; } }), lens = h('select', { id: id('lens'), on: { change: (e) => { x.lens = e.target.value; } } }, lensOptions(x.lens));
    const about = [h('h3', null, x.name),
      h('p', null, x.book.style === 'text' ? `${KIND[x.book.kind] ?? 'A file'} without page numbers. The app cut it into ${count(pages.length, 'section')} of about 2,500 letters and will cite those.` : `${KIND[x.book.kind] ?? 'A file'} of ${count(pages.length, 'page')}${x.book.style === 'print' ? ' with their printed numbers' : ''}, ${letters ? `${num(letters)} letters of text` : 'with no text to read yet'}.`, x.kept?.pages ? ` Claude had typed out ${num(x.kept.pages)} of them before; they are back in place.` : ''),
      x.same ? h('div', { class: 'notice' }, h('p', null, h('strong', null, x.same.here ? 'The same text is in this list already' : 'The same text is on the shelf already'), `, as \u201C${x.same.book.title}\u201D. A second copy makes every reading longer and tells Claude nothing new.`), h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'go', on: { click: () => q.drop(x.key) } }, 'Leave it out'), h('button', { type: 'button', on: { click: () => q.keepBoth(x.key) } }, 'Add it all the same'))) : null,
      open.length ? h('div', { class: 'field' }, h('p', null, blank.length === pages.length ? (x.book.kind === 'photos' ? 'Claude types the pages out from your photos, so that they can be read, searched and cited.' : 'This file is a scan: its pages are pictures, with no text in them. Claude can type them out.') : [blank.length ? `${count(blank.length, 'page')}${names(blank)} ${blank.length === 1 ? 'holds' : 'hold'} no text. ${blank.length === 1 ? 'It may be empty or a picture.' : 'They may be empty, or pictures.'} ` : '', broken.length ? `On ${count(broken.length, 'page')}${names(broken)} the text in the file makes no sense, because of how the file was made.` : '']), ask(open.length === 1 ? 'Have Claude read it' : `Have Claude read ${open.length === pages.length ? 'them all' : `these ${num(open.length)}`}`, cost.scan, () => q.scan(x.key))) : null,
      plates.length ? h('div', { class: 'field' }, h('p', null, `${count(plates.length, 'picture or drawing', 'pictures or drawings')}, perhaps charts, ${plates.length === 1 ? 'is' : 'are'} not part of the text. Claude can write down what ${plates.length === 1 ? 'it shows' : 'they show'}, so that ${plates.length === 1 ? 'it counts' : 'they count'} in every reading.`), ask(plates.length === 1 ? 'Have Claude describe it' : 'Have Claude describe them', cost.pictures, () => q.describe(x.key))) : null,
      x.book.unseen ? h('p', { class: 'hint' }, `${count(x.book.unseen, 'picture')} on this page ${x.book.unseen === 1 ? 'is' : 'are'} only linked and not part of the file, so ${x.book.unseen === 1 ? 'it stays' : 'they stay'} out.`) : null,
    ], fields = h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: id('title') }, 'Title'), h('input', { id: id('title'), value: x.title, maxlength: 160, on: keep('title') })), h('div', { class: 'field' }, h('label', { for: id('author') }, 'Author'), h('input', { id: id('author'), value: x.author, maxlength: 120, on: { input: (e) => { x.author = e.target.value; const g = guessLens(x.author); if (g && g !== x.lens) { x.lens = g; lens.value = g; } } } })),
        h('div', { class: 'field' }, h('label', { for: id('lens') }, 'Whose method it teaches'), lens, h('p', { class: 'hint' }, 'That astrologer\u2019s judgement then counts in the answer.')), form ? h('div', { class: 'field' }, h('label', { for: id('first') }, 'Page of the file that is numbered 1 in the book'), h('input', { id: id('first'), inputmode: 'numeric', value: x.first, maxlength: 5, on: keep('first') }), h('p', { class: 'hint' }, named ? `The app found the printed numbers${first ? `: page 1 is page ${first.n} of the file` : ''}. Fill this in only if that is wrong.` : 'Leave empty to cite the pages of the file.')) : null), rest = [
      letters ? h('details', null, h('summary', null, 'See the text of the first pages'), h('div', { class: 'page' }, pages.filter((p) => p.t).slice(0, 5).map((p) => h('p', null, h('strong', null, x.book.style === 'text' ? `Section ${p.n}` : p.p ? `Page ${p.p}, page ${p.n} of the file` : `Page ${p.s ?? p.n}`), `\n${p.t.slice(0, 1500)}`))),
        x.book.kind === 'pdf' && x.book.look && cost.whole > cost.scan ? h('div', { class: 'field' }, h('p', { class: 'hint' }, 'Are words broken or missing? Then the text inside the file is poor, and Claude can type every page out from its picture instead.'), ask('Have Claude read every page', cost.whole, () => q.scan(x.key, { whole: true }))) : null) : null,
      x.limits.claude && letters ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: x.study, on: { change: (e) => { x.study = e.target.checked; } } }), h('span', null, `Have Claude study it right away, in about ${count(cost.study, 'request')}`, h('small', null, 'Claude goes through every page once and takes down the author\u2019s rules and way of judging. The app casts the worked charts again and compares later charts with them. Without the study Claude still reads every page for each new chart.'))) : null,
      x.said ? h('p', { role: 'status' }, x.said) : null, x.error ? h('p', { class: 'problem', role: 'alert' }, explain(x.error)) : null,
      h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'go', disabled: !letters, on: { click: async () => { const made = await q.save(x.key); if (made) say(`\u201C${made.title}\u201D is on the shelf. Claude reads it for every new chart.`); } } }, 'Add to the shelf'), h('button', { type: 'button', on: { click: () => q.drop(x.key) } }, 'Leave it out'))];
    return [h('div', { class: 'fields' }, h('div', { class: 'stackit' }, about), fields), rest];
  }

  function draw(x) {
    if (!x) { for (const [key, n] of nodes) if (!q.find(key)) { n.node.remove(); nodes.delete(key); } for (const y of q.items) if (!nodes.has(y.key)) { nodes.set(y.key, { node: h('li', { class: 'entry new' }), state: null }); list.append(nodes.get(y.key).node); one(y); } } else if (nodes.has(x.key)) one(x);
    const some = q.ready(), known = new Set(q.items.map((y) => y.book?.mark)), rest = drafts.filter((d) => !known.has(d.mark)), sign = `${some.length}|${rest.map((d) => d.mark + d.at).join()}`; list.hidden = !q.items.length; box.hidden = !q.items.length && !rest.length; if (sign === drawn) return; drawn = sign;
    show(all, some.length > 1 ? h('button', { type: 'button', class: 'go', on: { click: async () => { const made = await q.saveAll(); if (made.length) say(`${count(made.length, 'book')} ${made.length === 1 ? 'is' : 'are'} on the shelf. Claude reads ${made.length === 1 ? 'it' : 'them'} for every new chart.`); } } }, `Add all ${some.length} books`) : null); all.hidden = some.length < 2;
    show(halves, rest.map((d) => h('div', { class: 'notice' }, h('p', null, h('strong', null, d.name), `: Claude has read a part of this file${d.at ? `, last on ${new Date(d.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}. Add the same file again to go on where it stopped.`), twoStep('Forget it', 'Delete what Claude has read of this file?', 'Delete it', async () => { await desk.drafts.drop(d.mark); await refresh(); })))); halves.hidden = !rest.length;
  }
  function one(x) {
    const n = nodes.get(x.key), busy = !!DOING[x.state]; if (n.state !== x.state || !busy) { const inside = n.node.contains(document.activeElement); n.state = x.state; show(n.node, h('div', { class: 'stackit' }, body(x))); if (inside) { const title = n.node.querySelector('h3'); title.tabIndex = -1; title.focus({ preventScroll: true }); } } if (busy) step(x);
  }
  async function refresh() { drafts = await desk.drafts.list().catch(() => []); draw(); }
  return { refresh, busy: () => q.items.some((x) => DOING[x.state]), add(files) { if (!files.length) return; q.add(files); box.hidden = false; const title = $('adding').querySelector('h2'); title.tabIndex = -1; title.focus({ preventScroll: true }); box.scrollIntoView({ block: 'start' }); } };
}
