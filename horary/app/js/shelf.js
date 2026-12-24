// The shelf: the books Claude reads for each chart, adding and removing them, searching their
// pages, and what the app knows of each of the nine astrologers.
import { $, h, show } from './dom.js';
import { count, table, twoStep } from './pieces.js';
import { SCHOOLS, schoolById } from './schools.js';
import { openPdf, readPdf, readScans, readText } from './books.js';
import { citeLabel } from './library.js';
import { HOUSE_SYSTEMS } from './heavens.js';

const LIMIT = 120 * 1024 * 1024;
export function mountShelf({ desk, platform, say, explain }) {
  const root = $('view-books'); let d = null, limits = { claude: false, images: 0 }, visible = false, built = false, draft = null, control = null, busy = false;
  const status = (text) => { const box = $('addstatus'); if (box) box.textContent = text; };

  function build() {
    if (built) return; built = true;
    const file = h('input', { type: 'file', id: 'bookfile', accept: '.pdf,.txt,.md,application/pdf,text/plain,text/markdown', on: { change: (e) => { if (e.target.files[0]) take(e.target.files[0]); } } }), drop = h('div', { class: 'drop' }, h('label', { for: 'bookfile' }, 'PDF, plain text or Markdown'), file, h('p', { class: 'hint' }, 'The text is taken from the file on your device and saved in your private storage for this app. The file itself is not kept.'));
    for (const [event, over] of [['dragover', true], ['dragleave', false], ['drop', false]]) drop.addEventListener(event, (e) => { e.preventDefault(); drop.classList.toggle('over', over); if (event === 'drop' && e.dataTransfer.files[0]) take(e.dataTransfer.files[0]); });
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, 'Books'), h('p', { class: 'lede', id: 'shelfline' })), h('div', { class: 'stackit' }, h('div', { class: 'field' }, h('label', { for: 'look' }, 'Find words in the books'), h('form', { class: 'inline', on: { submit: (e) => { e.preventDefault(); search(); } } }, h('input', { id: 'look', type: 'search', autocomplete: 'off', placeholder: 'collection of light' }), h('button', { class: 'go' }, 'Find')))))),
      h('div', { class: 'paper wrap' }, h('section', { id: 'found', hidden: true }), h('section', null, h('h2', null, 'On the shelf'), h('div', { id: 'shelf' })), h('section', null, h('h2', null, 'Add a book'), h('p', { class: 'prose', id: 'addline' }), h('div', { id: 'adding', class: 'stackit' }, drop, h('p', { id: 'addstatus', role: 'status' }), h('div', { id: 'draft' }))), h('section', null, h('h2', null, 'The nine astrologers'), h('div', { id: 'nine' }))));
  }

  function shelf() {
    const books = d.state.books, pages = books.reduce((s, b) => s + b.pageCount, 0), parts = books.reduce((s, b) => s + b.parts, 0);
    $('shelfline').textContent = !d.state.ready.books ? 'Opening the shelf\u2026' : books.length ? `${count(books.length, 'book')}, ${count(pages, 'page')}. For a full reading Claude goes through all of them, in ${count(parts, 'request')}, every time.` : 'The shelf is empty. Add a book below so Claude has something to read.';
    show($('shelf'), books.length ? h('ul', { class: 'shelf' }, books.map((b) => h('li', null, h('div', null, h('h3', null, b.title), h('p', null, `${b.author}. ${count(b.pageCount, 'page')} with text${b.pdfPages > b.pageCount ? ` of ${b.pdfPages}` : ''}, ${b.characters.toLocaleString('en-US')} letters.${b.lens && !b.builtIn ? ` Read as the method of ${schoolById(b.lens)?.name}.` : ''}`), b.about ? h('p', { class: 'hint' }, b.about) : null), twoStep('Remove', `Take \u201C${b.title}\u201D off the shelf? You would have to add the file again.`, 'Remove it', async () => { try { await d.removeBook(b); say('The book is off the shelf.'); } catch (e) { say(explain(e)); } })))) : h('p', null, d.state.ready.books ? 'No books yet.' : 'Opening the shelf\u2026'));
    $('addline').textContent = `${books.filter((b) => !b.builtIn).length < 2 ? 'This is the place for your last two books, or any other. ' : ''}Once a book is on the shelf, Claude reads every page of it for each new chart.`;
    show($('nine'), table([['Astrologer', 'name'], ['Books on the shelf'], ['How the app casts and judges in this manner'], ['What that rests on']], SCHOOLS.map((s) => { const own = books.filter((b) => b.lens === s.id), o = s.options; return [h('strong', null, s.name), own.length ? own.map((b) => b.title).join('; ') : 'None', `${HOUSE_SYSTEMS[o.houseSystem ?? 'R']} houses, ${o.triplicity === 'dorothean' ? 'three rulers for each triplicity' : 'Lilly\u2019s triplicities'}, ${s.uses.strictures ? 'warnings before judgement heeded' : 'warnings before judgement set aside'}, ${s.uses.outers >= 0.5 ? 'outer planets used' : s.uses.outers > 0 ? 'outer planets used a little' : 'no outer planets'}.`, s.status === 'book' ? 'The attached book. Each rule names its page.' : `${s.note}${own.length ? ' You added a book, so this method now counts, and Claude reads the book itself for each chart.' : ' Shown for comparison and not counted until you add a book.'}`]; })));
  }

  // ---- Adding ----
  async function take(file) {
    if (busy) return; if (file.size > LIMIT) { status('This file is larger than 120 MB. Split it and add the parts.'); return; }
    busy = true; draft = null; control = new AbortController(); show($('draft'), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => control.abort() } }, 'Stop'))); limits = await platform.limits(); status(`Opening ${file.name}\u2026`);
    try {
      const pdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      if (pdf) { const doc = await openPdf(new Uint8Array(await file.arrayBuffer())), r = await readPdf(doc, { signal: control.signal, onProgress: (n, all) => status(`Taking the text from page ${n} of ${all}\u2026`) }); draft = { ...r, doc }; }
      else draft = { pages: readText(await file.text()), scanned: [], title: '', author: '' };
      draft.title ||= file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(); form();
    } catch (e) { show($('draft')); status(e?.code === 'cancelled' ? 'Stopped.' : /import|fetch|module/i.test(e?.message ?? '') ? 'The PDF reader could not be loaded. Check your connection and try again.' : explain(e)); } finally { busy = false; $('bookfile').value = ''; }
  }
  const lettered = () => draft.pages.reduce((s, p) => s + p.t.length, 0), emptyPages = () => draft.scanned.filter((n) => !draft.pages.find((p) => p.n === n)?.read);
  function form() {
    const x = draft, bare = emptyPages(), all = x.pages.length, keep = (id) => $(id)?.value; const title = keep('btitle') ?? x.title, author = keep('bauthor') ?? x.author, first = keep('bfirst') ?? '', lens = keep('blens') ?? guess(`${x.author} ${x.title}`);
    status(`${count(all, 'page')} opened, ${lettered().toLocaleString('en-US')} letters of text.`);
    show($('draft'), h('form', { on: { submit: (e) => { e.preventDefault(); add(); } } },
      bare.length ? h('div', { class: 'field' }, h('p', null, bare.length === all ? 'This file is a scan: its pages are pictures, with no text in them.' : `${count(bare.length, 'page')} ${bare.length === 1 ? 'holds' : 'hold'} no text. ${bare.length === 1 ? 'It may be blank, or a picture' : 'They may be blank, or pictures'} of text.`), limits.images ? h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: scan } }, `Have Claude read ${bare.length === 1 ? 'it' : 'them'} (${count(Math.ceil(bare.length / Math.min(3, limits.images)), 'request')})`)) : h('p', { class: 'hint' }, 'Claude can read them when the page is open on claude.ai.')) : null,
      h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: 'btitle' }, 'Title'), h('input', { id: 'btitle', value: title, maxlength: 160 })), h('div', { class: 'field' }, h('label', { for: 'bauthor' }, 'Author'), h('input', { id: 'bauthor', value: author, maxlength: 120, on: { change: () => { const g = guess($('bauthor').value); if (g) $('blens').value = g; } } })),
        h('div', { class: 'field' }, h('label', { for: 'blens' }, 'Whose method it teaches'), h('select', { id: 'blens' }, h('option', { value: '' }, 'None of the nine'), SCHOOLS.map((s) => h('option', { value: s.id, selected: s.id === lens }, s.name)))), h('div', { class: 'field' }, h('label', { for: 'bfirst' }, 'Page of the file that is numbered 1 in the book'), h('input', { id: 'bfirst', inputmode: 'numeric', value: first, maxlength: 5 }), h('p', { class: 'hint' }, 'Leave empty to cite the pages of the file.'))),
      h('details', null, h('summary', null, 'See the text of the first pages'), h('div', { class: 'page' }, x.pages.filter((p) => p.t).slice(0, 4).map((p) => h('p', null, h('strong', null, `Page ${p.n}`), `\n${p.t.slice(0, 1500)}`)))), h('div', { class: 'buttons' }, h('button', { class: 'go', disabled: !lettered() }, 'Add to the shelf'), h('button', { type: 'button', on: { click: () => { draft = null; show($('draft')); status(''); } } }, 'Cancel')), h('p', { class: 'problem', id: 'bproblem', role: 'alert' })));
  }
  const guess = (text) => SCHOOLS.find((s) => text.toLowerCase().includes(s.name.split(' ').at(-1).toLowerCase()))?.id ?? '';
  async function scan() {
    if (busy) return; busy = true; control = new AbortController(); const stop = h('button', { type: 'button', on: { click: () => control.abort() } }, 'Stop'), box = $('draft').querySelector('.buttons'); show(box, stop);
    try { const r = await readScans({ ask: platform.ask, pdf: draft.doc, pages: draft.pages, scanned: draft.scanned, size: Math.min(3, limits.images), signal: control.signal, onProgress: (n, all) => status(`Claude has read ${n} of ${count(all, 'picture page')}\u2026`) }); form(); if (r.failed) status(`${count(r.failed, 'page')} could not be read. You can try those again.`); } catch (e) { form(); status(explain(e)); } finally { busy = false; }
  }
  async function add() {
    if (busy || !draft) return; const title = $('btitle').value.trim(), author = $('bauthor').value.trim(), first = $('bfirst').value.trim(), wrong = $('bproblem'); if (!title) { wrong.textContent = 'Give the book a title.'; $('btitle').focus(); return; } if (first && !/^\d+$/.test(first)) { wrong.textContent = 'Type a page number, or leave the field empty.'; $('bfirst').focus(); return; }
    busy = true; try { await d.addBook({ title, author: author || 'Unknown author', lens: $('blens').value, pages: draft.pages, firstPrinted: first ? Number(first) : undefined }, (n, all) => status(`Saving part ${n} of ${all}\u2026`)); draft = null; show($('draft')); status(''); say(`\u201C${title}\u201D is on the shelf. Claude reads it for every new chart.`); } catch (e) { wrong.textContent = explain(e); } finally { busy = false; }
  }

  // ---- Searching ----
  async function search() {
    const words = $('look').value.trim(), box = $('found'); if (words.length < 3) return; box.hidden = false; show(box, h('h2', null, 'Searching\u2026'));
    try {
      const lib = await d.loadLibrary(), plain = (t) => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), want = plain(words).replace(/\s+/g, ' '), hits = []; let total = 0;
      for (const { book, parts } of lib) for (const p of parts.flat()) { const t = p.t.replace(/\s+/g, ' '), at = plain(t).indexOf(want); if (at < 0) continue; total++; if (hits.length < 60) hits.push({ book, p, before: t.slice(Math.max(0, at - 130), at), mid: t.slice(at, at + want.length), after: t.slice(at + want.length, at + want.length + 170) }); }
      show(box, h('h2', null, total ? `\u201C${words}\u201D is on ${count(total, 'page')}` : `\u201C${words}\u201D is not in the books`), total ? h('ul', { class: 'points' }, hits.map((x) => h('li', null, h('strong', null, `${citeLabel(x.book, x.p)}. `), `\u2026${x.before}`, h('mark', null, x.mid), `${x.after}\u2026`, h('button', { type: 'button', class: 'plain', on: { click: (e) => e.currentTarget.replaceWith(h('div', { class: 'page' }, h('p', { class: 'hint' }, `Page ${x.p.n} of the file`), x.p.t)) } }, 'Show the whole page')))) : h('p', { class: 'prose' }, 'Try fewer words. The older books spell differently: Lilly writes \u201Cradicall\u201D, \u201Csicke\u201D and \u201Conely\u201D.'), total > hits.length ? h('p', { class: 'hint' }, `The first ${hits.length} are shown.`) : null);
    } catch (e) { show(box, h('h2', null, 'The books could not be opened'), h('p', null, explain(e))); }
  }
  return {
    async enter() { visible = true; build(); try { if (!d) { d = await desk; d.on((what) => { if (what === 'books' && visible) shelf(); }); } } catch { $('shelfline').textContent = 'The app did not finish loading. Reload the page to try again.'; return; } shelf(); setTimeout(() => { if (visible && !d.state.ready.books) $('shelfline').textContent = 'Your books are taking a long time to load. Check your connection, then reload the page.'; }, 10000); },
    leave() { visible = false; },
  };
}
