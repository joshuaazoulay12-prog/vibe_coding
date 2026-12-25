// Adding books: what a file is, the text of every page out of each kind of file, page numbers, books already on the shelf, scans that
// were stopped half-way. All files are put together here from invented text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asFile, docx, epub, zip } from './files.mjs';
import { page, pages as leaves, book as invented, fault } from './shelf.mjs';
import { createStandIn, standInPlatform } from './standin.mjs';
import { openZip, readableText } from '../app/js/unzip.js';
import { decode, pageTexts, wordPages } from '../app/js/markup.js';
import { cutText, kindOf, openBook, readText } from '../app/js/formats.js';
import { broken, byRuns, drawnOn, partsOfPage, withNumbers } from '../app/js/pdfs.js';
import { createDrafts, createLibrary, removeBook, sameText, saveBook, saveFree, settleNumbers } from '../app/js/books.js';
import { citeLabel, findWords, joinWords, pageName } from '../app/js/library.js';
import { pageBatches, readPictures, readScans, scanPrompt, splitPictures, splitScan } from '../app/js/scans.js';
import { createAsker } from '../app/js/asking.js';
import { openMemoryStore } from '../app/js/store.js';

const letters = (t) => t.replace(/\s+/g, ''), sentence = (n, long = 12) => Array.from({ length: long }, (_, i) => page(n * 31 + i, 14).t).join(' '), bytes = (s) => new TextEncoder().encode(s);

test('zip files open whether their entries are packed or not, and a damaged or locked one says so', async () => {
  for (const packed of [true, false]) { const z = openZip(zip({ 'a.txt': 'candle', 'b/ä.txt': 'orchard \u2019 lantern' }, { packed })); assert.deepEqual(z.names, ['a.txt', 'b/ä.txt']); assert.equal(await z.text('a.txt'), 'candle'); assert.equal(await z.text('b/ä.txt'), 'orchard \u2019 lantern'); assert.equal(await z.text('c.txt'), null); assert.equal(z.size('a.txt'), 6); }
  const whole = zip({ 'a.txt': sentence(8, 40) }); assert.throws(() => openZip(whole.subarray(0, whole.length - 30)), /damaged/); await assert.rejects(openZip(zip({ 'a.txt': 'x' }, { locked: true })).text('a.txt'), /password/);
  const hurt = whole.slice(); hurt.fill(255, 40, 60); await assert.rejects(openZip(hurt).text('a.txt'), /damaged/);
});

test('the kind of a file is read from its bytes, not from its name', () => {
  const at = (n, s) => { const b = new Uint8Array(200); b.set(bytes(s), n); return b; };
  for (const [b, name, kind] of [[bytes('%PDF-1.7 x'), 'a.txt', 'pdf'], [zip({ a: 'x' }), 'a.epub', 'zip'], [new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]), 'a', 'image'], [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]), 'a', 'image'], [at(4, 'ftypheic'), 'a.jpg', 'heic'], [at(60, 'BOOKMOBI'), 'a.pdf', 'kindle'], [bytes('whatever'), 'a.azw3', 'kindle'], [new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]), 'a.doc', 'doc'], [bytes('{\\rtf1 x'), 'a.doc', 'rtf'], [bytes('AT&TFORM....'), 'a.djvu', 'djvu'],
    [bytes('<!DOCTYPE html><html><p>x'), 'a.txt', 'html'], [bytes('\uFEFF<?xml version="1.0"?>\n<html>'), 'a', 'html'], [bytes('<p>part of a page'), 'a.htm', 'html'], [bytes('Of the first house. <b>'), 'a.txt', 'text'], [new Uint8Array([0xff, 0xfe, 0x41, 0, 0x42, 0]), 'a.txt', 'text'], [new Uint8Array(300).map((_, i) => i % 7), 'a.txt', 'other']]) assert.equal(kindOf(b, name), kind, `${name} ${kind}`);
});

test('files that cannot be read say what to do instead', async () => {
  for (const [b, name, says] of [[bytes('{\\rtf1 x'), 'a.rtf', /save it as \.docx or PDF/], [bytes('x'), 'a.mobi', /Kindle/], [new Uint8Array(0), 'a.pdf', /empty/], [zip({ 'song.mp3': 'x' }), 'a.zip', /no book/], [bytes('  \n '), 'a.txt', /No text/]]) await assert.rejects(openBook(asFile(b, name)), says, name);
});

test('text of any alphabet is read as it was written', () => {
  assert.equal(readableText(bytes('H\u00E9l\u00E8ne \u201Cx\u201D')), 'H\u00E9l\u00E8ne \u201Cx\u201D'); assert.equal(readableText(new Uint8Array([0x48, 0xe9, 0x93, 0x78, 0x94])), 'H\u00E9\u201Cx\u201D'); assert.equal(readableText(new Uint8Array([0xff, 0xfe, 0x41, 0, 0xe9, 0])), 'A\u00E9'); assert.equal(readableText(new Uint8Array([0xfe, 0xff, 0, 0x41])), 'A');
  assert.equal(decode('Tom &amp; Ann&#8217;s &eacute;t&#xe9; &frac12; &unknown; 5 &lt; 6 &rdquo;'), 'Tom & Ann\u2019s \u00E9t\u00E9 \u00BD &unknown; 5 < 6 \u201D');
});

test('markup gives up its words in order, with notes, headings and hidden parts told apart', () => {
  const [x] = pageTexts('<head><title>no</title></head><script>var no = "<p>no</p>";</script><h1>Of <em>Hours</em></h1><p>The ruler of the hour<sup>12</sup> agrees with the as\u00ADcendant.<br/>It is the 3<sup>rd</sup> time.</p><!-- no --><table><tr><td>Sun</td><td>Leo</td></tr></table><style>no</style><p>Last &mdash; line</p>');
  assert.equal(x.text, 'Of Hours\nThe ruler of the hour [12] agrees with the ascendant.\nIt is the 3rd time.\nSun | Leo\nLast \u2014 line'); assert.deepEqual(x.heads, ['Of Hours']);
  const cut = pageTexts('<p>one</p><span epub:type="pagebreak" id="p7" title="7"/><p>two</p><a role="doc-pagebreak" aria-label="Page 8"></a><p>three</p><div epub:type="pagebreak" id="pgxii">xii</div><p>four</p>'); assert.deepEqual(cut.map((y) => [y.label, y.text]), [[null, 'one'], ['7', 'two'], ['8', 'three'], ['xii', 'four']]);
  assert.equal(pageTexts('<p>Mars<a href="#n1" epub:type="noteref">1</a> and Venus<sup><a epub:type="noteref">2</a></sup> or the Sun<a role="doc-noteref"><sup>3</sup></a>.</p>')[0].text, 'Mars [1] and Venus [2] or the Sun [3].'); assert.deepEqual(pageTexts('<p>one</p><h2 id="p9">Of Mars</h2><p>two</p>', new Map([['', '1'], ['p9', '9']])).map((y) => [y.label, y.text, y.heading]), [[null, 'one', ''], ['9', 'Of Mars\ntwo', 'Of Mars']]);
});

test('a table keeps its rows and cells, one that only lays out a page does not', () => {
  assert.equal(pageTexts('<table><tr><th>Planet</th><th>House</th></tr><tr><td><p>Sun</p></td><td></td><td><p>five</p><p>or six</p></td></tr></table><p>end</p>')[0].text, 'Planet | House\nSun | | five or six\nend'); const long = sentence(3, 6); assert.equal(pageTexts(`<table><tr><td><h1>Menu</h1></td><td><p>${long}</p><p>${long}</p></td></tr></table>`)[0].text, `Menu\n${long}\n${long}`);
  const cell = (t) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`; assert.equal(wordPages(`<w:tbl><w:tr>${cell('Sun')}${cell('')}${cell('5')}</w:tr><w:tr>${cell('Moon')}${cell('x')}${cell('4')}</w:tr></w:tbl><w:p><w:r><w:t>end</w:t></w:r></w:p>`)[0].text, 'Sun | | 5\nMoon | x | 4\nend');
});

test('running text is cut at the end of a sentence and no letter is lost', () => {
  const long = `${sentence(1, 40)}\n${sentence(2, 60)}`, cut = cutText(long); assert.equal(letters(cut.join('')), letters(long)); assert.ok(cut.length > 3 && cut.every((t) => t.length < 3600), cut.map((t) => t.length).join()); assert.ok(cut.slice(0, -1).filter((t) => t.endsWith('.')).length >= cut.length - 2);
  const bare = 'x'.repeat(9000); assert.equal(letters(cutText(bare).join('')), bare);
});

test('plain text: page lines, form feeds, or neither', () => {
  const T = Array.from({ length: 6 }, (_, i) => sentence(i, 5)), over = readText(T.map((t, i) => `Page ${i + 11}\n${t}`).join('\n')), under = readText(T.map((t, i) => `${t}\n- Page ${i + 1} -`).join('\n')), feeds = readText(T.join('\f')), plain = readText(`# First things\n${T[0]}\n${sentence(90, 40)}\n## Later\n${sentence(91, 60)}`);
  assert.deepEqual([over.style, over.pages.map((p) => p.p)], ['print', [11, 12, 13, 14, 15, 16]]); assert.deepEqual(under.pages.map((p) => [p.p, letters(p.t)]), T.map((t, i) => [i + 1, letters(t)])); assert.deepEqual([feeds.style, feeds.pages.length], ['pdf', 6]); assert.equal(plain.style, 'text'); assert.equal(plain.pages[0].c, 'First things'); assert.equal(plain.pages.at(-1).c, 'Later');
});

test('an e-book without page numbers becomes sections, with every word and its chapters', async () => {
  const chapters = ['Hours', 'Days', 'Years'].map((name, i) => `<h2>${name}</h2>${Array.from({ length: 9 }, (_, k) => `<p>${sentence(i * 10 + k, 8)}</p>`).join('')}`), b = await openBook(asFile(epub({ chapters }), 'x.zip'));
  assert.deepEqual([b.kind, b.style, b.title, b.author], ['epub', 'text', 'The Lantern and the Ladder', 'Ada Farrow']); assert.equal(letters(b.pages.map((p) => p.t).join('')), letters(chapters.join('').replace(/<\/?[^>]+>/g, ' '))); assert.deepEqual([...new Set(b.pages.map((p) => p.c))], ['Hours', 'Days', 'Years']); assert.deepEqual(b.pages.map((p) => p.n), b.pages.map((_, i) => i + 1)); assert.ok(!b.pages.some((p) => p.t.includes('Not to be read')));
  assert.equal(pageName({ pageStyle: 'text' }, b.pages[2]), '3'); assert.equal(citeLabel({ short: 'Farrow', pageStyle: 'text' }, b.pages[2]), 'Farrow section\u00A03');
});

test('an e-book that lists the printed pages is cited by them', async () => {
  const T = Array.from({ length: 12 }, (_, i) => sentence(i + 50, 3)), chapters = [`<p id="i">${T[0]}</p><p id="ii">${T[1]}</p>`, `<p>${T[2]}</p>${[3, 4, 5, 6].map((k) => `<a id="p${k}"></a><p>${T[k]}</p>`).join('')}`, `<p>${T[7]}</p>${[8, 9, 10, 11].map((k) => `<a id="p${k}"></a><p>${T[k]}</p>`).join('')}`];
  const list = [['text/part%201.xhtml#i', 'i'], ['text/part%201.xhtml#ii', 'ii'], ...[3, 4, 5, 6].map((k) => [`text/part%202.xhtml#p${k}`, k - 2]), ...[8, 9, 10, 11].map((k) => [`text/part%203.xhtml#p${k}`, k - 3])], b = await openBook(asFile(epub({ chapters, list }), 'x.epub'));
  assert.equal(b.style, 'print'); assert.deepEqual(b.pages.map((p) => p.p ?? p.s), ['i', 'ii', 1, 2, 3, 4, 5, 6, 7, 8]); assert.equal(letters(b.pages.map((p) => p.t).join('')), letters(T.join(''))); assert.ok(b.pages[1].t.includes(T[2].slice(0, 40)), 'text before the first mark belongs to the page before'); assert.equal(citeLabel({ short: 'Farrow', pageStyle: 'print' }, b.pages[0]), 'Farrow p.\u00A0i');
});

test('an e-book whose page list names whole files, each one a picture', async () => {
  const img = new Uint8Array(20000).fill(3), chapters = Array.from({ length: 7 }, (_, i) => `<div class="page"><img src="../img/${i + 1}.jpg" alt="page ${i + 1}"/></div>`), b = await openBook(asFile(epub({ chapters, list: chapters.slice(1).map((_, i) => [`text/part%20${i + 2}.xhtml`, i + 1]), more: Object.fromEntries(chapters.map((_, i) => [`OEBPS/img/${i + 1}.jpg`, img])) }), 'x.epub'));
  assert.deepEqual(b.pages.map((p) => p.p), [undefined, 1, 2, 3, 4, 5, 6]); assert.deepEqual(b.scanned, [1, 2, 3, 4, 5, 6, 7]); assert.equal(b.look.count(4), 1);
});

test('a protected e-book is refused, one with only its letters\u2019 shapes hidden is read', async () => {
  const lock = (uri) => ({ 'META-INF/encryption.xml': `<encryption><EncryptedData><CipherData><CipherReference URI="${uri}"/></CipherData></EncryptedData></encryption>` }), chapters = [`<p>${sentence(3)}</p>`];
  await assert.rejects(openBook(asFile(epub({ chapters, more: lock('OEBPS/text/part%201.xhtml') }), 'x.epub')), /protected against copying/); assert.ok((await openBook(asFile(epub({ chapters, more: lock('OEBPS/fonts/a.ttf') }), 'x.epub'))).pages.length);
});

test('pictures in an e-book are found on their pages, and a page that is only a picture counts as a scan', async () => {
  const big = new Uint8Array(20000).fill(7), items = '<item id="g1" href="img/one.png" media-type="image/png"/><item id="g2" href="img/dot.png" media-type="image/png"/>', b = await openBook(asFile(epub({ items, more: { 'OEBPS/img/one.png': big, 'OEBPS/img/dot.png': big.slice(0, 500) }, chapters: [`<p>${sentence(1, 10)}</p><p>Look here <img src="../img/one.png" alt="A wheel for noon"/> and here <img src="../img/dot.png"/>.</p>`, '<img src="../img/one.png"/>'] }), 'x.epub'));
  assert.ok(b.pages[0].t.includes('[Picture: A wheel for noon]')); assert.ok(!/[\uE000-\uF8FF]/.test(b.pages.map((p) => p.t).join(''))); assert.deepEqual(b.pictures.map((x) => x.n), [1]); assert.deepEqual(b.scanned, [2]); assert.equal(b.look.count(2), 1);
});

test('a Word document keeps its pages, headings and notes', async () => {
  const T = [1, 2, 3, 4].map((k) => sentence(k + 70, 3)), b = await openBook(asFile(docx([{ style: 'Heading1', text: 'Of Hours' }, T[0], { text: T[1], page: true, note: 'A note on this.' }, { text: T[2], page: true }, { style: 'Heading2', text: 'Of Days' }, T[3]]), 'x.docx'));
  assert.deepEqual([b.kind, b.style, b.title, b.author, b.pages.length], ['word', 'pdf', 'Notes on Hours', 'Ben Oakley', 3]); assert.ok(b.pages[1].t.endsWith('[1]\n[1] A note on this.'), b.pages[1].t.slice(-60)); assert.equal(b.pages[0].c, 'Of Hours'); assert.equal(b.pages[2].t.includes('Of Days'), true);
  const plain = await openBook(asFile(docx(T.flatMap((t) => [t, t.toUpperCase()])), 'x.docx')); assert.equal(plain.style, 'text'); assert.equal(letters(plain.pages.map((p) => p.t).join('')), letters(T.flatMap((t) => [t, t.toUpperCase()]).join('')));
  const german = await openBook(asFile(docx([{ style: 'berschrift1', text: 'Von den Stunden' }, sentence(81, 40)], { more: { 'word/styles.xml': '<w:styles><w:style w:styleId="berschrift1"><w:name w:val="heading 1"/></w:style></w:styles>' } }), 'x.docx')); assert.ok(german.pages.length > 1 && german.pages.every((p) => p.c === 'Von den Stunden'));
  assert.deepEqual(wordPages('<w:p><w:r><w:t>a</w:t></w:r><mc:AlternateContent><mc:Choice><w:r><w:t>b</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>b</w:t></w:r></mc:Fallback></mc:AlternateContent></w:p>').map((p) => p.text), ['ab']);
});

test('a web page loses its menu of tags and keeps its words', async () => {
  const b = await openBook(asFile(bytes(`<!doctype html><html><head><title>On &amp; Off</title><meta name="author" content="Cy Reed"></head><body><h1>Start</h1><p>${sentence(5, 6)}</p><img src="x.png"></body></html>`), 'page.html')); assert.deepEqual([b.kind, b.title, b.author, b.unseen], ['html', 'On & Off', 'Cy Reed', 1]); assert.ok(b.pages[0].t.startsWith('Start'));
});

test('printed page numbers are found where they run on, and chance numbers are not', () => {
  const book = Array.from({ length: 60 }, (_, i) => ({ n: i + 1, t: i < 8 ? sentence(i, 3) : `${i % 2 ? 'Of Hours' : `${i - 7}`}\n${sentence(i, 3)}\n${i % 2 ? i - 7 : 'end of leaf'}` })), got = withNumbers(book); assert.equal(got[20].p, 13); assert.equal(got[59].p, 52); assert.ok(got.slice(8).every((x, i) => x.p === i + 1)); assert.equal(got[0].p, undefined);
  const houses = Array.from({ length: 40 }, (_, i) => ({ n: i + 1, t: `the ${1 + (i % 12)} house\n${sentence(i, 3)}` })); assert.ok(withNumbers(houses).every((x) => !x.p)); assert.deepEqual(withNumbers(houses.slice(0, 4).map((x) => ({ n: x.n, t: sentence(x.n, 3) })), ['i', 'ii', '1', '2']).map((x) => x.p ?? x.s), ['i', 'ii', 1, 2]);
  assert.deepEqual(byRuns(Array.from({ length: 10 }, (_, i) => ({ n: i + 1 })), Array.from({ length: 10 }, (_, i) => new Set(i === 4 ? [99] : [i + 21]))).map((x) => x.p), [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
  assert.deepEqual(settleNumbers([{ n: 1, p: 5, t: '' }, { n: 2, t: '' }, { n: 3, p: 7, t: '' }, { n: 4, p: 3, t: '' }]).map((x) => x.p), [5, undefined, 7, undefined]);
});

test('a page of nonsense letters is told from a page of text and from a page of figures', () => { assert.equal(broken(sentence(4, 6)), false); assert.equal(broken('Aries 12 34 | Taurus 3 05 | '.repeat(30)), false); assert.equal(broken('\uF041\uF042 \uF043\uF044'.repeat(60)), true); assert.equal(broken('!"#$ %&/( )=?+ *~\'^ '.repeat(20)), true); assert.equal(broken('\uFFFD'), false); });

test('drawings are found on a page from what is painted there', () => {
  const OPS = { save: 1, restore: 2, transform: 3, paintFormXObjectBegin: 4, paintFormXObjectEnd: 5, paintImageXObject: 6, paintInlineImageXObject: 7, paintImageMaskXObject: 8, constructPath: 9 }, view = [0, 0, 600, 800], list = (...steps) => ({ fnArray: steps.map((s) => OPS[s[0]]), argsArray: steps.map((s) => s[1] ?? null) });
  assert.deepEqual(drawnOn(list(['save'], ['transform', [300, 0, 0, 300, 100, 200]], ['paintImageXObject', ['a']], ['restore']), OPS, view), [100, 200, 400, 500]); assert.equal(drawnOn(list(['save'], ['transform', [500, 0, 0, 4, 50, 700]], ['paintImageXObject', ['a']], ['restore']), OPS, view), null, 'a rule across the page');
  const lines = Array.from({ length: 14 }, (_, i) => ['constructPath', [0, [], new Float32Array([100, 100 + i * 20, 400, 110 + i * 20])]]); assert.deepEqual(drawnOn(list(...lines), OPS, view), [100, 100, 400, 370]); assert.equal(drawnOn(list(...lines.slice(0, 5)), OPS, view), null, 'a few lines under headings'); assert.equal(partsOfPage(900, 600).spread, true); assert.equal(partsOfPage(420, 595).parts.length, 1); assert.equal(partsOfPage(612, 792).parts.length, 2);
});

test('a book is saved with its numbers, its empty pages by name, and a short name of its own', async () => {
  const store = openMemoryStore(), some = [{ n: 1, t: 'cover' }, { n: 2, s: 'ii', t: 'preface' }, { n: 3, p: 1, t: 'one', c: 'Hours' }, { n: 4, p: 2, t: '' }], a = await saveBook(store, { title: 'Horary Hours', author: 'Dr. Ada Farrow', lens: '', pages: some, style: 'pdf', kind: 'pdf' }), [part] = await store.list('parts'); assert.deepEqual(part.pages, [some[0], some[1], some[2]]); assert.deepEqual([a.short, a.pageCount, a.pdfPages, a.empty, a.lens, a.kind], ['Farrow', 3, 4, ['2'], null, 'pdf']);
  const b = await saveBook(store, { title: 'Horary Astrology: Seasons', author: 'Farrow, Ada', pages: some, firstPrinted: 2 }), c = await saveBook(store, { title: 'Seasons', author: 'Ada Farrow and Ben Oakley', pages: some }); assert.equal(b.short, 'Farrow Seasons'); assert.notEqual(c.short, b.short); const parts = await store.list('parts'), its = parts.find((p) => p.book === b.id).pages; assert.deepEqual(its.map((p) => p.p), [undefined, 1, 2]); assert.equal(new Set([a.id, b.id, c.id]).size, 3);
  await store.set('parts', `${a.id}~study`, { book: a.id, docs: [`${a.id}~study-p01`] }); for (const x of ['-p01', '-1-pages1']) await store.set('parts', `${a.id}~study${x}`, { book: a.id }); await store.set('cases', a.id, { cases: [] }); await removeBook(store, { ...a, study: { docs: [`${a.id}~study-1-pages1`], charts: { kept: 1 } } }); assert.ok(!(await store.list('books')).some((x) => x.id === a.id)); assert.ok(!(await store.list('parts')).some((x) => x.book === a.id)); assert.equal((await store.list('cases')).length, 0); await assert.rejects(saveBook(store, { title: 'x', author: 'y', pages: [{ n: 1, t: '' }] }), /No text/);
});

test('words parted at the end of a line are whole again in the saved book, and no letter is lost', async () => {
  const pages = [{ n: 1, t: 'The gardener kept a lantern in the orch-\nard, by the well-\nhead, and wrote of the harvest. An evening-\nstar rose; the market\u00AD day was near.' }, { n: 2, t: 'An orchard needs care. The evening is long, and a star is small. A well has a head of stone. On market day the priority-\nity slipped, and Anne\u00AD Marie saw a lan\u00ADtern.' }, { n: 3, t: 'co-operate, and once more co-\noperate. A prior claim. The con-\ntents were under-\nstood.' }], out = joinWords(pages).map((p) => p.t).join('\n');
  for (const w of ['the orchard, by the well-head,', 'evening-star rose', 'market-day', 'priorityity', 'Anne-Marie', 'a lantern.', 'more co-operate.', 'The contents were understood.']) assert.ok(out.includes(w), w); assert.equal(letters(out).replace(/-/g, ''), letters(pages.map((p) => p.t).join('')).replace(/[-\u00AD]/g, ''));
  const plain = [{ n: 1, t: 'No word is parted here - none.' }]; assert.equal(joinWords(plain), plain);
  const store = openMemoryStore(), made = await saveBook(store, { title: 'Of Gardens', author: 'A. Nobody', pages }); assert.match((await store.get('parts', `${made.id}-01`)).pages[0].t, /in the orchard, by/);
});

test('words are found across line ends, hyphens, accents and capitals, at the start of a word first', () => {
  const t = 'La Fen\u00EAtre: Mars will not still\nthe water-\nmill. Co\u00AD significators meet, void\nof course.', at = (w, inside) => { const f = findWords(t, w, inside); return f && t.slice(...f); };
  assert.equal(at('fenetre'), 'Fen\u00EAtre'); assert.equal(at('MARS will'), 'Mars will'); assert.equal(at('still the'), 'still\nthe'); assert.equal(at('watermill'), 'water-\nmill'); assert.equal(at('water mill'), 'water-\nmill'); assert.equal(at('co-significators'), 'Co\u00AD significators'); assert.equal(at('Void of course'), 'void\nof course');
  assert.equal(at('ill'), null); assert.equal(at('ill', true), 'ill'); assert.equal(at('saturn'), null); assert.equal(at('...'), null); assert.equal(at('(void'), 'void'); const wide = findWords('\uFB01rst \uFB01gure of the sky', 'figure'); assert.deepEqual(wide, [5, 10]);
});

test('Bonatti\u2019s Considerations come with the app: all 146, page by page, and can go off the shelf and back on', async () => {
  const file = JSON.parse(readFileSync(new URL('../app/data/bonatti.json', import.meta.url))), { book: b, pages: all } = file, text = all.map((p) => p.t).join(' ').replace(/\s+/g, ' '); assert.equal(all.length, 125); assert.equal(b.pageCount, 125); assert.equal(b.characters, all.reduce((s, p) => s + p.t.length, 0)); assert.deepEqual(all.slice(-118).map((p) => p.p), Array.from({ length: 118 }, (_, i) => i + 1));
  const WORDS = 'First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth Eleventh Twelfth Thirteenth Fourteenth Fifteenth Sixteenth Seventeenth Eighteenth Nineteenth Twentieth'.split(' '); for (const w of WORDS) assert.match(text, new RegExp(`The ${w}`, 'i'), w); for (let n = 21; n <= 146; n++) assert.match(text, new RegExp(`The ${n}(?!\\d)`), `consideration ${n}`);
  assert.doesNotMatch(text, /[\u017F{}\x00-\x08]/); assert.ok(new TextEncoder().encode(JSON.stringify({ book: b.id, part: 1, pages: all })).length < 250 * 1024, 'fits one document of the storage');
  const store = openMemoryStore(), lib = createLibrary(store); await saveBook(store, { title: 'A Book of Fields', author: 'Ann Field', lens: '', pages: [page(1), page(2), page(3)] }); await saveFree(store, file);
  const shelf = await store.list('books'), [got] = await lib.load(shelf); assert.equal(got.book.id, 'bonatti'); assert.equal(got.parts.flat().length, 125); assert.equal(citeLabel(got.book, got.parts.flat().at(-1)), 'Bonatti p.\u00A0118'); assert.equal(citeLabel(got.book, got.parts.flat()[0]), 'Bonatti file p.\u00A01');
  await removeBook(store, got.book); assert.deepEqual((await store.list('books')).map((x) => x.id), ['a-book-of-fields']); assert.equal(await store.get('parts', 'bonatti-01'), null); await saveFree(store, file); assert.equal((await store.list('books')).length, 2);
});

test('a book that is on the shelf already is noticed, a different one is not', async () => {
  const store = openMemoryStore(), meta = await saveBook(store, { ...invented, pages: leaves }), shelf = await createLibrary(store).load([meta]); const again = leaves.slice(10, 90).map((p) => ({ n: p.n, t: p.t.replace(/ /g, '\n').toUpperCase() })); assert.equal(sameText(shelf, again).book.id, meta.id); assert.equal(sameText(shelf, Array.from({ length: 30 }, (_, i) => ({ n: i + 1, t: sentence(i + 900, 6) }))), null); assert.equal(sameText(shelf, [{ n: 1, t: 'short' }]), null);
});

// ---- Pages and drawings that Claude has to look at ----
const look = (count = 1, sides = false) => ({ count: () => count, sides: () => sides, pictures: async (n) => Array.from({ length: count }, () => new Blob([`picture ${n}`])) }), scanned = (n) => ({ mark: 'abc', pages: Array.from({ length: n }, (_, i) => ({ n: i + 1, t: '' })), scanned: Array.from({ length: n }, (_, i) => i + 1), pictures: [], look: look() }), asker = (S) => createAsker(standInPlatform(S).ask, { wait: 1 });

test('scanned pages go out a few at a time, and what does not come back is asked for once more', async () => {
  const S = createStandIn({ slip: (kind, turn, text) => (/Picture 1: page 1\./.test(text) ? '=== PAGE 1 ===\nfirst\n=== PAGE 2, PRINTED 14 ===\nsecond\n=== PAGE 3 ===\n[blank]' : undefined) }), b = scanned(10), kept = [], r = await readScans({ asker: asker(S), book: b, numbers: b.scanned, most: 4, wait: 1, onRead: (x) => kept.push(...x.map((p) => p.n)) });
  assert.deepEqual(r.failed, []); assert.equal(S.log.length, 4); assert.deepEqual(S.log.map((x) => x.options.images.length).sort(), [1, 2, 4, 4]); assert.equal(b.pages[1].p, 14); assert.equal(b.pages[2].t, ''); assert.ok(b.pages.every((p) => p.read)); assert.deepEqual([...kept].sort((x, y) => x - y), b.scanned); assert.equal(S.log[0].options.cache, false);
});
test('a page on which nothing can be seen is not sent to Claude, and is named', async () => {
  const S = createStandIn(), b = scanned(9), kept = [], bare = [1, 2, 3, 4, 7]; b.look = { ...look(2), pictures: async (n) => [0, 1].map((k) => Object.assign(new Blob([`picture ${n}`]), { blank: bare.includes(n) || (n === 5 && k === 0) })) };
  const r = await readScans({ asker: asker(S), book: b, numbers: b.scanned, most: 4, wait: 1, onRead: (x) => kept.push(...x.map((p) => p.n)) }); assert.deepEqual([r.failed, r.empty, r.why], [[], bare, null]); assert.deepEqual([...kept].sort((x, y) => x - y), b.scanned); assert.ok(b.pages.every((p) => p.read && (bare.includes(p.n) ? p.t === '' : p.t)));
  assert.ok(S.log.every((x) => !bare.some((n) => x.text.includes(`page ${n},`)))); assert.equal(S.log.reduce((n, x) => n + x.options.images.length, 0), 8); assert.ok(S.log.every((x) => x.options.images.length));
  const d = { pages: [{ n: 1, t: 'one' }], pictures: [{ n: 1, load: async () => Object.assign(new Blob(['x']), { blank: true }) }, { n: 1, load: async () => new Blob(['x']) }] }, T = createStandIn({ slip: () => '=== PICTURE 1 ===\nMars 12 Leo.' }); assert.equal((await readPictures({ asker: asker(T), book: d, wait: 1 })).failed, 0); assert.equal(T.log.length, 1); assert.deepEqual(d.pictures.map((x) => x.said), ['', 'Mars 12 Leo.']);
});
test('a lasting fault ends a scan after three requests, a limit at once', async () => {
  const b = scanned(60), S = createStandIn({ slip: () => { throw fault('upstream_error'); } }); await assert.rejects(readScans({ asker: asker(S), book: b, numbers: b.scanned, wait: 1 }), { code: 'upstream_error' }); assert.ok(S.log.length <= 5, `${S.log.length}`); const T = createStandIn({ slip: () => { throw fault('rate_limited', { reason: 'usage_limit' }); } }); await assert.rejects(readScans({ asker: asker(T), book: b, numbers: b.scanned, wait: 1 }), { code: 'rate_limited' }); assert.ok(T.log.length <= 3);
});
test('large pages and spreads are named part by part, and marks are read with care', () => {
  const two = { look: look(2, false) }, sides = { look: look(2, true) }; assert.deepEqual(pageBatches(two, [1, 2, 3, 4, 5], 4), [[1, 2], [3, 4], [5]]); assert.deepEqual(pageBatches({ look: look(1) }, [1, 2, 3, 4, 5], 9), [[1, 2, 3, 4], [5]]); assert.match(scanPrompt(two, [7]), /Picture 1: page 7, upper half part\.\nPicture 2: page 7, lower half part\.|Picture 1: page 7, upper part\.\nPicture 2: page 7, lower part\./); assert.match(scanPrompt(sides, [7]), /page 7, left half\.\nPicture 2: page 7, right half/);
  const got = splitScan('Here you are\n**=== PAGE 4, PRINTED xii ===**\nline one\nline two\n=== PAGE 9 ===\nnot asked for\n=== PAGE 5 ===\n[blank]', [4, 5]); assert.deepEqual([...got], [[4, { t: 'line one\nline two', s: 'xii' }], [5, { t: '' }]]); assert.deepEqual([...splitPictures('=== PICTURE 1 ===\nA chart: Sun in Leo.\n=== PICTURE 2 ===\n[nothing]\n=== PICTURE 7 ===\nx', 2)], [[0, 'A chart: Sun in Leo.'], [1, '']]);
});
test('what a drawing shows is added to its page once, and nothing for an ornament', async () => {
  const b = { pages: [{ n: 1, t: 'one' }, { n: 2, t: 'two' }], pictures: [1, 2, 2].map((n) => ({ n, load: async () => new Blob(['x']) })) }, S = createStandIn({ slip: (kind, turn) => (turn === 1 ? '=== PICTURE 1 ===\nMars 12 Leo.\n=== PICTURE 2 ===\n[nothing]' : '=== PICTURE 1 ===\nThe Moon 3 Aries.') }), r = await readPictures({ asker: asker(S), book: b, wait: 1 }); assert.equal(r.failed, 0); assert.deepEqual(b.pages.map((p) => p.t), ['one\n[Picture: Mars 12 Leo.]', 'two\n[Picture: The Moon 3 Aries.]']); assert.equal(S.log.length, 2);
});
test('a scan that was stopped goes on where it was, and leaves nothing behind when it is done', async () => {
  const store = openMemoryStore(), drafts = createDrafts(store), b = scanned(50); b.pictures = [{ n: 3 }]; for (const n of [1, 2, 30]) Object.assign(b.pages[n - 1], { t: `text ${n}`, read: true, ...(n === 2 ? { p: 9 } : {}) }); await Promise.all([drafts.keep(b, 'Hours.pdf', { pages: [b.pages[0], b.pages[1]] }), drafts.keep(b, 'Hours.pdf', { pages: [b.pages[29]] })]); b.pictures[0].said = 'Mars'; await drafts.keep(b, 'Hours.pdf', { pictures: b.pictures });
  assert.deepEqual((await createDrafts(store).list()).map((x) => [x.mark, x.name, x.docs.length]), [['abc', 'Hours.pdf', 3]]); const later = scanned(50); later.pictures = [{ n: 3 }]; assert.deepEqual(await createDrafts(store).open(later), { pages: 3, pictures: 1 }); assert.deepEqual([later.pages[1].p, later.pages[1].read, later.pages[29].t, later.pages[2].t], [9, true, 'text 30', '[Picture: Mars]']);
  await drafts.drop('abc'); assert.deepEqual(await drafts.list(), []); assert.equal((await store.list('parts')).length, 0); assert.deepEqual(await drafts.open(scanned(2)), { pages: 0, pictures: 0 });
});
