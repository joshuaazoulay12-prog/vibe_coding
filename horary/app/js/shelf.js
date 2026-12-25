// The Books page: adding books, what is on the shelf and what the study of each added book found, searching the pages, and what the
// app knows of each of the nine astrologers.
import { $, h, prose, show } from './dom.js';
import { count, fold, table, twoStep } from './pieces.js';
import { SCHOOLS, schoolById } from './schools.js';
import { citeLabel } from './library.js';
import { requestsFor } from './reader.js';
import { ACCEPT, lensOptions, mountAdding, moving } from './adding.js';
import { lensSettings, SETTINGS } from './study.js';
import { claudeName } from './answer.js';

const num = (n) => n.toLocaleString('en-US'), day = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
export function mountShelf({ desk, platform, say, explain }) {
  const root = $('view-books'), cards = new Map(), halves = new Map(); let d = null, limits = { claude: false, images: 0 }, visible = false, built = false, adding = null;

  function build() {
    if (built) return; built = true;
    const file = h('input', { type: 'file', id: 'bookfile', accept: ACCEPT, multiple: true, on: { change: (e) => { take([...e.target.files]); e.target.value = ''; } } }), drop = h('div', { class: 'drop' }, h('label', { for: 'bookfile' }, 'Add books'), file, h('p', { class: 'hint' }, 'PDF, EPUB, Word, web page, plain text, or photos of the pages. You can choose several at once, or drop them here. The text is saved in your private storage for this app; the file itself is not kept.'));
    // A file dropped beside the field would otherwise replace the page with the file.
    const carries = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files'); for (const [event, over] of [['dragover', true], ['dragleave', false], ['drop', false]]) root.addEventListener(event, (e) => { if (!carries(e)) return; e.preventDefault(); drop.classList.toggle('over', over); if (event === 'drop') take([...e.dataTransfer.files]); });
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, 'Books'), h('p', { class: 'lede', id: 'shelfline' }), h('p', { id: 'addline' })), h('div', { class: 'stackit' }, drop, h('p', { class: 'problem', id: 'addproblem', role: 'alert' })))),
      h('div', { class: 'paper wrap' }, h('section', { id: 'adding', hidden: true }), h('section', null, h('h2', null, 'On the shelf'), h('ul', { class: 'shelf', id: 'shelf' }), h('p', { id: 'shelfempty' }), h('div', { id: 'free', hidden: true })),
        h('section', null, h('h2', null, 'Find words in the books'), h('form', { class: 'inline', on: { submit: (e) => { e.preventDefault(); search(); } } }, h('input', { id: 'look', type: 'search', autocomplete: 'off', 'aria-label': 'Words to find', placeholder: 'collection of light' }), h('button', { class: 'go' }, 'Find')), h('div', { id: 'found', 'aria-live': 'polite' })), h('section', null, h('h2', null, 'The nine astrologers'), h('div', { id: 'nine' }))));
  }
  function take(files) { if (!files.length) return; if (!adding) { $('addproblem').textContent = 'The app is still loading. Try again in a moment.'; return; } $('addproblem').textContent = ''; adding.add(files); }

  // ---- The shelf ----
  const run = (b) => d.state.studies.get(b.id), without = (l) => [l.blank ? `${count(l.blank, 'page')} without text` : '', l.broken ? `${count(l.broken, 'page')} whose text makes no sense` : '', l.pictures ? count(l.pictures, 'picture') : ''].filter(Boolean).join(', ');
  function shelf() {
    if (!built || !d) return; const books = d.state.books, pages = books.reduce((s, b) => s + b.pageCount, 0), need = requestsFor(books);
    $('shelfline').textContent = !d.state.ready.books ? 'Opening the shelf\u2026' : books.length ? `${count(books.length, 'book')}, ${count(pages, 'page')}. For a full reading Claude goes through all of them, in about ${count(need.pages, 'request')}, every time.` : 'The shelf is empty. Add a book so that Claude has something to read.';
    $('addline').textContent = `${books.filter((b) => !b.builtIn).length < 2 ? 'This is the place for your last two books, and for any other. ' : ''}Claude studies each new book page by page. From then on it is read in full for every chart, and its author\u2019s way of judging goes to the judges.`;
    $('shelfempty').textContent = books.length ? '' : d.state.ready.books ? 'No books yet.' : 'Opening the shelf\u2026'; $('shelfempty').hidden = books.length > 0;
    for (const [id, c] of cards) if (!books.some((b) => b.id === id)) { c.node.remove(); cards.delete(id); }
    // A card is moved only when its place is another one: moving it would take the keyboard's place on it away.
    for (const [i, b] of books.entries()) { if (!cards.has(b.id)) cards.set(b.id, { node: h('li', { class: 'entry' }) }); const c = cards.get(b.id), at = $('shelf').children[i] ?? null; card(b, c); if (at !== c.node) $('shelf').insertBefore(c.node, at); }
    free(books); nine(books);
  }
  /** Bonatti's book is free of copyright and lies ready in the app's own files. */
  function free(books) {
    const box = $('free'), away = d.state.ready.books && !books.some((b) => b.id === 'bonatti'); if (box.hidden === !away) return; box.hidden = !away; if (!away) return;
    const put = h('button', { type: 'button', on: { click: async () => { put.disabled = true; try { const got = await fetch('data/bonatti.json'); if (!got.ok) throw new Error('The book could not be loaded. Try again in a moment.'); await d.addFree(await got.json()); say('The book is on the shelf.'); } catch (e) { say(explain(e)); } put.disabled = false; } } }, 'Put it on the shelf');
    show(box, h('div', { class: 'status' }, h('p', null, 'Guido Bonatti\u2019s 146 Considerations, in the English edition of 1676, are free of copyright and come with the app: 125 pages.'), h('div', { class: 'buttons' }, put)));
  }
  /** A card is made anew only when something in it changed, so that an open part stays open and a button stays under the finger. */
  function card(b, c) {
    const r = run(b), sign = JSON.stringify([b.title, b.author, b.lens, b.study?.at, r?.stage, r?.error?.code, halves.get(b.id), limits.claude]); if (sign !== c.sign) { c.sign = sign; c.move = null; show(c.node, h('div', { class: 'stackit' }, h('div', null, h('h3', null, b.title), h('p', null, `${b.author}. ${count(b.pageCount, b.pageStyle === 'text' ? 'section' : 'page')} with text${b.pdfPages > b.pageCount ? ` of ${num(b.pdfPages)}` : ''}, ${num(b.characters)} letters.${b.lens && !b.builtIn ? ` Read as the method of ${schoolById(b.lens)?.name}.` : ''}`), b.about ? h('p', { class: 'hint' }, b.about) : null, b.left ? h('p', { class: 'hint' }, `Not in the text: ${without(b.left)}.${b.empty?.length && b.empty.length <= 12 ? ` Pages left out: ${b.empty.join(', ')}.` : ''}`) : null), b.builtIn ? null : study(b, c)),
      h('div', { class: 'stackit' }, b.builtIn ? null : change(b), twoStep('Remove', `Take \u201C${b.title}\u201D off the shelf?${b.builtIn ? '' : ' What its study found goes with it.'} ${b.free ? 'You can put it back at any time.' : 'You would have to add the file again.'}`, 'Remove it', async () => { try { await d.removeBook(b); say('The book is off the shelf.'); } catch (e) { say(explain(e)); } }))); }
    if (r?.busy && c.move) { const [part, text] = STEP[r.stage]?.(r) ?? [0, '']; c.move.to(part, r.waiting ? `${text} Claude is busy just now. This waits a little and goes on by itself.` : text); }
  }
  function change(b) {
    const title = h('input', { id: `t-${b.id}`, value: b.title, maxlength: 160 }), author = h('input', { id: `a-${b.id}`, value: b.author, maxlength: 120 }), lens = h('select', { id: `l-${b.id}` }, lensOptions(b.lens));
    return h('details', { class: 'change' }, h('summary', null, 'Change title, author or method'), h('form', { on: { submit: async (e) => { e.preventDefault(); try { await d.editBook(b.id, { title: title.value, author: author.value, lens: lens.value }); say('Saved.'); } catch (err) { say(explain(err)); } } } }, h('div', { class: 'field' }, h('label', { for: title.id }, 'Title'), title), h('div', { class: 'field' }, h('label', { for: author.id }, 'Author'), author), h('div', { class: 'field' }, h('label', { for: lens.id }, 'Whose method it teaches'), lens), h('div', { class: 'buttons' }, h('button', null, 'Save'))));
  }

  // ---- The study of an added book ----
  /** How the app's own rules did on the worked charts whose end the book tells. They had never met these, so it is a fair test. */
  const fair = (x, tried) => (x.kept === 1 ? `The app\u2019s own rules, which had never met this book, ${x.unclear ? 'found no clear answer in that chart' : x.agree ? 'gave the right answer for that chart' : 'gave the wrong answer for that chart'}.` : `On these the app\u2019s own rules, which had never met this book, gave ${tried > 0 ? `the right answer ${num(x.agree)} of ${count(tried, 'time')}${x.unclear ? ` and no clear answer ${count(x.unclear, 'more time')}` : ''}` : 'no clear answer'}.`);
  const STEP = {
    waiting: () => [0, 'Its study waits for the book before it.'], opening: () => [0, 'Opening its pages\u2026'], reading: (r) => [r.pages ? (0.86 * r.read) / r.pages : 0, r.read ? `Claude has gone through ${num(r.read)} of ${count(r.pages, 'page')}.` : `Claude is going through its ${count(r.pages, 'page')}\u2026`],
    charts: (r) => [0.88, r.charts ? `Every page is read. ${r.charts === 1 ? 'Its one worked chart is' : `Its ${num(r.charts)} worked charts are`} sorted and cast again\u2026` : 'Every page is read.'], method: () => [0.94, 'Claude puts together how this author judges\u2026'], saving: () => [0.99, 'Saving what was found\u2026'],
  };
  function study(b, c) {
    const r = run(b), begin = (label, more, cls) => h('button', { type: 'button', class: cls ?? null, on: { click: () => d.study(b.id, more) } }, label), cost = requestsFor([b]).pages + 2, half = halves.get(b.id);
    if (r?.busy) { c.move = moving(`Study of ${b.title}`); return h('div', { class: 'status' }, c.move.nodes, h('p', { class: 'hint' }, 'Keep this page open. What was read is saved as it comes in.'), h('button', { type: 'button', on: { click: () => d.stopStudy(b.id) } }, 'Stop')); }
    if (r?.error) { const lost = r.error.code === 'pages_missing', stopped = r.error.code === 'cancelled'; return h('div', { class: 'status' }, h('p', stopped ? null : { class: 'problem' }, stopped ? `The study was stopped.${r.read ? ` ${num(r.read)} of ${count(r.pages, 'page')} are read and kept.` : ''}` : explain(r.error)), h('div', { class: 'buttons' }, begin(lost ? 'Ask for them once more' : r.read ? 'Go on with the study' : 'Try again', undefined, 'go'), lost ? begin(`Finish without ${r.error.count === 1 ? 'it' : 'them'}`, { partial: true }) : null)); }
    if (b.study) return found(b, begin);
    if (!limits.claude) return h('p', { class: 'hint' }, 'Not studied yet. Claude can do that when the page is open on claude.ai.');
    if (half === undefined) { halves.set(b.id, null); d.studyWaiting(b.id).then((x) => { if (x) { halves.set(b.id, x.read); shelf(); } }).catch(() => {}); }
    return h('div', { class: 'status' }, h('p', null, half ? `Its study was interrupted. ${num(half)} of ${count(b.pageCount, 'page')} are read and kept.` : 'Not studied yet. Claude reads its pages for every chart; a study also gives the judges its author\u2019s method and compares later charts with its worked ones.'), h('div', { class: 'buttons' }, begin(half ? 'Go on with the study' : `Have Claude study it (about ${count(cost, 'request')})`, undefined, 'go')));
  }
  function found(b, begin) {
    const s = b.study, x = s.charts ?? {}, tried = x.kept - x.unclear, models = Object.entries(s.models ?? {}).map(([name, n]) => `${claudeName(name)} (${count(n, 'request')})`).join(', ');
    return h('div', null, h('p', null, `Studied on ${day(s.at)}: ${num(s.proven)} of ${count(s.pages, 'page')} proven read, ${count(s.rules, 'rule')}, ${count(s.points, 'point')} of method${x.found ? `, ${count(x.found, 'worked chart')}` : ''}.`), s.horary === 'no' ? h('p', { class: 'hint' }, 'Claude finds that this book is not about questions of this kind. It still makes every reading longer, so you may want to take it off.') : null,
      s.silent?.length ? h('p', { class: 'hint' }, `Not proven read: ${count(s.silent.length, 'page')}.`) : null,
      fold('What the study found', async () => {
        const all = await d.findings(b), name = schoolById(b.lens)?.name, sets = Object.entries(s.settings ?? {}).filter(([k]) => SETTINGS[k]), value = (k, v) => (SETTINGS[k].degrees ? `${v}\u00B0 of the Sun` : SETTINGS[k].words[v]), quote = (r) => h('small', null, `\u201C${r.quote}\u201D ${r.cite}`);
        return [s.about ? h('p', { class: 'prose' }, s.about) : null, s.method ? [h('h3', null, 'How this author judges'), h('div', { class: 'prose' }, prose(s.method)), h('p', { class: 'hint' }, 'This goes to the judges of every new chart.')] : h('p', { class: 'hint' }, 'The book says little about its author\u2019s own way of judging.'), s.apart ? [h('h3', null, 'Where it goes its own way'), h('div', { class: 'prose' }, prose(s.apart))] : null,
          sets.length ? [h('h3', null, name ? `What it settles for ${name}` : 'What it settles'), h('p', { class: 'prose' }, name ? `The app judges in this manner for ${name} from now on. Switch off what you do not want.` : 'The app keeps no separate judgement for this author, so this only goes to Claude.'), sets.map(([k, v]) => { const text = h('span', null, `${SETTINGS[k].name}: ${value(k, v.value)}`, quote(v)); return name ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: !v.off, on: { change: (e) => { d.setUse(b.id, k, e.target.checked).catch((err) => say(explain(err))); } } }), text) : h('p', { class: 'tick' }, text); })] : null,
          all.charts.length ? [h('h3', null, 'Its worked charts'), h('p', { class: 'prose' }, `${x.cast ? `${num(x.cast)} of ${num(x.found)} could be cast again and came out as the book prints them.` : 'None could be cast again and proven against the book.'} ${x.kept ? `The book tells how ${x.kept === 1 ? 'one of them' : `${num(x.kept)} of them`} ended. ${fair(x, tried)} New charts are compared with ${x.kept === 1 ? 'it' : 'them'}.` : ''}`),
            table([['Question', 'name'], ['Where'], ['What happened'], ['The app\u2019s rules']], all.charts.map((r) => [r.title, r.cite, r.ended || r.came || 'The book does not say.', r.answer ? (r.answer === 'unclear' ? 'No clear answer' : r.answer === 'yes' ? 'Yes' : 'No') : `Not cast: ${r.why ?? 'something is missing'}.`]))] : null,
          h('div', { class: 'folds' }), all.method.length ? fold(`${count(all.method.length, 'point')} of method, with the author\u2019s words`, () => h('ul', { class: 'points' }, all.method.map((r) => h('li', null, r.claim, ' ', quote(r))))) : null, all.rules.length ? fold(`${count(all.rules.length, 'rule')}, with the author\u2019s words`, () => h('ul', { class: 'points' }, all.rules.map((r) => h('li', null, r.rule, ' ', quote(r))))) : null,
          fold('Page by page', () => table([['Page', 'name'], ['What it teaches']], all.pages.map((p) => [String(p[0]), p[2] ? p[1] || 'Nothing to judge by.' : 'Claude did not prove that it read this page.']))), models ? h('p', { class: 'hint' }, `Studied by ${models}.`) : null, limits.claude ? h('div', { class: 'buttons' }, begin('Study it once more')) : null];
      }));
  }
  function nine(books) {
    const sets = lensSettings(books), manner = (s) => { const o = { ...s.options, ...sets[s.id]?.options }, u = { ...s.uses, ...sets[s.id]?.uses }; return `${o.triplicity === 'dorothean' ? 'Three rulers for each triplicity' : 'Lilly\u2019s triplicities'}, ${u.strictures ? 'warnings before judgement heeded' : 'warnings before judgement set aside'}, ${u.outers >= 0.5 ? 'outer planets used' : u.outers > 0 ? 'outer planets used a little' : 'no outer planets'}.${sets[s.id] ? ` From the book you added: ${Object.entries(books.filter((b) => b.lens === s.id).reduce((all, b) => ({ ...all, ...b.study?.settings }), {})).filter(([k, v]) => SETTINGS[k] && !v.off).map(([k, v]) => `${SETTINGS[k].name.toLowerCase().replace(/uranus|neptune|pluto/g, (w) => w[0].toUpperCase() + w.slice(1))} ${SETTINGS[k].degrees ? `${v.value}\u00B0` : SETTINGS[k].words[v.value]}`).join('; ')}.` : ''}`; };
    show($('nine'), table([['Astrologer', 'name'], ['Books on the shelf'], ['How the app judges in this manner'], ['What that rests on']], SCHOOLS.map((s) => { const own = books.filter((b) => b.lens === s.id); return [h('strong', null, s.name), own.length ? own.map((b) => b.title).join('; ') : 'None', manner(s), s.status === 'book' ? `${s.note ?? 'The attached book.'} Each rule names its page.` : `${s.note}${own.length ? ' You added a book, so this method now counts, and Claude reads the book itself for each chart.' : ' Shown for comparison and not counted until you add a book.'}`]; })));
  }

  // ---- Searching ----
  async function search() {
    const words = $('look').value.trim(), box = $('found'); if (words.length < 3) return; show(box, h('p', null, 'Searching\u2026'));
    try {
      // A word that was parted at the end of a line is found whole.
      const lib = await d.loadLibrary(), plain = (t) => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").toLowerCase(), want = plain(words).replace(/\s+/g, ' '), hits = []; let total = 0;
      for (const { book, parts } of lib) for (const p of parts.flat()) { const t = p.t.normalize('NFKC').replace(/(\p{L})[-\u00AD]\n\s*(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' '), at = plain(t).indexOf(want); if (at < 0) continue; total++; if (hits.length < 60) hits.push({ book, p, before: t.slice(Math.max(0, at - 130), at), mid: t.slice(at, at + want.length), after: t.slice(at + want.length, at + want.length + 170) }); }
      show(box, h('h3', null, total ? `\u201C${words}\u201D is on ${count(total, 'page')}` : `\u201C${words}\u201D is not in the books`), total ? h('ul', { class: 'points' }, hits.map((x) => h('li', null, h('strong', null, `${citeLabel(x.book, x.p)}. `), `\u2026${x.before}`, h('mark', null, x.mid), `${x.after}\u2026`, h('button', { type: 'button', class: 'plain', on: { click: (e) => e.currentTarget.replaceWith(h('div', { class: 'page' }, h('p', { class: 'hint' }, `Page ${x.p.n} of the file`), x.p.t)) } }, 'Show the whole page')))) : h('p', { class: 'prose' }, 'Try fewer words. The older books spell differently: Lilly writes \u201Cradicall\u201D, \u201Csicke\u201D and \u201Conely\u201D.'), total > hits.length ? h('p', { class: 'hint' }, `The first ${hits.length} are shown.`) : null);
    } catch (e) { show(box, h('p', { class: 'problem' }, `The books could not be opened. ${explain(e)}`)); }
  }
  return {
    async enter() {
      visible = true; build(); try { if (!d) { d = await desk; adding = mountAdding({ box: $('adding'), desk: d, platform, say, explain }); adding.refresh(); platform.limits().then((l) => { limits = l; shelf(); }); d.on((what) => { if (['books', 'study'].includes(what)) shelf(); }); } } catch { $('shelfline').textContent = 'The app did not finish loading. Reload the page to try again.'; return; }
      shelf(); setTimeout(() => { if (visible && !d.state.ready.books) $('shelfline').textContent = 'Your books are taking a long time to load. Check your connection, then reload the page.'; }, 10000);
    },
    leave() { visible = false; },
  };
}
