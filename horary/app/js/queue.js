// Books on their way to the shelf. Each file is opened in its turn and looked through; pages that are pictures can be read by Claude,
// drawings described; then the book is saved and, if wanted, studied. It knows nothing about the page, so it can be tested on its own.
import { openBook } from './formats.js';
import { sameText, settleNumbers } from './books.js';
import { pictureRequests, readPictures, readScans, scanRequests } from './scans.js';
import { requestsFor } from './reader.js';
import { SCHOOLS } from './schools.js';

export const LIMIT = 300 * 1024 * 1024;
const photo = (f) => /^image\//.test(f.type ?? '') || /\.(jpe?g|png|gif|webp|heic|heif)$/i.test(f.name), unfile = (t) => t.replace(/^microsoft word\s*-\s*/i, '').replace(/\.(?:pdf|docx?|indd|qxd|rtf|txt|md|epub|x?html?)$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
/** The title to begin with. What a file says of itself is often only the name it once had, and a photo's name says nothing. */
export function titleOf(book, file) { const own = unfile(book.title ?? ''); return own && !/^(?:untitled|scan|scanned document|document|book|image|page)?[\s\d()-]*$/i.test(own) ? own : book.kind === 'photos' ? '' : unfile(file.name).replace(/-+/g, ' ').replace(/\s+/g, ' ').trim(); }
/** Which of the nine a name points to, or an empty string. */
export const guessLens = (text) => SCHOOLS.find((s) => new RegExp(`\\b${s.name.split(' ').at(-1)}\\b`, 'i').test(text))?.id ?? '';

/** Numbers for pages that were read from pictures. Where most of the book was, its own run of numbers is found; a few plates take theirs from the pages around them. */
export function numberScanned(pages, read) {
  if (read.size * 2 >= pages.length) return settleNumbers(pages); const at = pages.map((x) => (x.p && !read.has(x.n) ? x.p : 0));
  return pages.map((x, i) => {
    if (!read.has(x.n)) return x; let a = i - 1, b = i + 1; while (a >= 0 && i - a < 4 && !at[a]) a--; while (b < at.length && b - i < 4 && !at[b]) b++; const before = at[a] ? at[a] + i - a : 0, after = at[b] ? at[b] - (b - i) : 0, { p, ...rest } = x;
    const right = before && after ? (before === after ? before : 0) : p && p === (before || after) ? p : 0; return right > 0 ? { ...rest, p: right } : rest;
  });
}

/** `desk` saves, studies and compares; `tell(item)` is called at every change, without an item when the list itself changed. */
export function createQueue({ desk, platform, tell = () => {}, open = openBook, wait }) {
  let items = [], line = Promise.resolve(), next = 1; const find = (key) => items.find((x) => x.key === key), leave = (x) => { x.gone = true; x.control?.abort(); x.book?.close?.(); items = items.filter((y) => y !== x); tell(); };

  /** Photos that come together are the pages of one book; every other file is a book of its own. */
  function add(files) {
    const all = [...files], photos = all.filter(photo), groups = [...all.filter((f) => !photo(f)).map((f) => [f]), ...(photos.length ? [photos] : [])];
    const fresh = groups.map((some) => ({ key: next++, files: some, name: some.length > 1 ? `${some.length} photos` : some[0].name, state: 'waiting', step: [0, 0], error: null, control: new AbortController(), study: true })); items = [...items, ...fresh]; tell();
    for (const x of fresh) line = line.then(() => look(x)); return line;
  }
  /** The book that holds the same text, on the shelf or in this list: { book, share, here } or null. */
  async function compare(x) {
    const others = items.filter((y) => y !== x && y.book), twin = others.find((y) => y.book.mark === x.book.mark && y.key < x.key), near = twin ? { book: { title: twin.title }, share: 1 } : sameText(others.filter((y) => y.key < x.key).map((y) => ({ book: { title: y.title }, parts: [y.book.pages] })), x.book.pages);
    return near ? { ...near, here: true } : desk.sameBook(x.book.pages).catch(() => null);
  }
  async function look(x) {
    if (x.gone) return; x.state = 'opening'; tell(x);
    try {
      if (x.files.some((f) => f.size > LIMIT)) throw new Error('This file is larger than 300 MB. Split it and add the parts.');
      const book = await open(x.files, { signal: x.control.signal, onProgress: (n, all) => { x.step = [n, all]; tell(x); } }); if (x.gone) { book.close?.(); return; }
      x.book = book; const kept = await desk.drafts.open(book).catch(() => ({ pages: 0, pictures: 0 })), read = new Set(book.pages.filter((p) => p.read).map((p) => p.n)); if (read.size) book.pages = numberScanned(book.pages, read);
      Object.assign(x, { kept, title: titleOf(book, x.files[0]), author: book.author ?? '', first: '' }); x.lens = guessLens(`${x.author} ${x.title}`); x.same = await compare(x); if (x.gone) return; x.limits = await platform.limits(); x.study = x.limits.claude; x.state = 'ready';
    } catch (e) { if (x.gone) return; x.state = 'failed'; x.error = e; } tell(x);
  }

  /** Pages whose words Claude could still read off their pictures: { blank: without any text, broken: with text that makes no sense }. */
  function unread(x) { const by = new Map(x.book.pages.map((p) => [p.n, p])), open_ = (list) => list.filter((n) => by.get(n) && !by.get(n).read); return { blank: open_(x.book.scanned), broken: open_(x.book.broken) }; }
  /** Drawings nobody has looked at yet. On a page that was read from its picture they are described already. */
  function pictures(x) { const read = new Set(x.book.pages.filter((p) => p.read).map((p) => p.n)); return x.book.pictures.filter((p) => p.said === undefined && !read.has(p.n)); }
  /** The pages Claude would type out: those without usable text, or with `whole` all that were not read from their picture yet. */
  const toRead = (x, whole) => (whole ? x.book.pages.filter((p) => !p.read).map((p) => p.n) : [...unread(x).blank, ...unread(x).broken].sort((a, b) => a - b)), most = (x) => Math.max(1, Math.min(4, x.limits?.images ?? 0));
  /** How many requests each kind of help would take. */
  const costs = (x) => ({ scan: scanRequests(x.book, toRead(x), most(x)), whole: scanRequests(x.book, toRead(x, true), most(x)), pictures: pictureRequests(pictures(x), most(x)), study: letters(x) ? requestsFor([{ characters: letters(x), pageCount: x.book.pages.filter((p) => p.t).length }]).pages + 2 : 0 });
  const letters = (x) => x.book.pages.reduce((s, p) => s + p.t.length, 0);

  async function work(x, state, total, job) {
    if (x.state !== 'ready') return; Object.assign(x, { state, step: [0, total], error: null, said: '', control: new AbortController() }); tell(x); const { signal } = x.control;
    try { await job({ asker: desk.asker({ signal, onWait: (on) => { x.waiting = on; tell(x); } }), book: x.book, most: most(x), signal, wait, onProgress: (n, all) => { x.step = [n, all]; tell(x); } }); } catch (e) { if (e?.code !== 'cancelled') x.error = e; else x.said = 'Stopped. What was already read is kept.'; }
    if (!x.gone && !x.same && !x.wanted) x.same = await compare(x); if (!x.gone) { x.state = 'ready'; x.waiting = false; tell(x); }
  }
  /** Has Claude type out pages from their pictures: the ones without usable text, or with `whole` every page of the book. */
  function scan(key, { whole = false } = {}) {
    const x = find(key), numbers = toRead(x, whole);
    return work(x, 'scanning', numbers.length, async (o) => { try { const { failed, empty, why } = await readScans({ ...o, numbers, onRead: (some) => desk.drafts.keep(x.book, x.name, { pages: some }).catch(() => { x.said = 'What Claude has read could not be saved for later. Keep this page open until the book is on the shelf.'; }) }); const by = new Map(x.book.pages.map((p) => [p.n, p])), where = empty.map((n) => by.get(n).s ?? n); if (empty.length) x.said = `Nothing can be seen on ${empty.length === 1 ? `page ${where[0]}` : `${empty.length} pages (${where.slice(0, 12).join('; ')}${empty.length > 12 ? ' and others' : ''})`} of the file. `; if (failed.length) x.said = `${x.said ?? ''}${failed.length === 1 ? 'One page' : `${failed.length} pages`} could not be read. You can try again, or add the book without ${failed.length === 1 ? 'it' : 'them'}.`; if (failed.length) x.error = why; } finally { x.book.pages = numberScanned(x.book.pages, new Set(x.book.pages.filter((p) => p.read).map((p) => p.n))); } });
  }
  /** Has Claude say what the drawings show, so that charts printed as pictures can be read and searched too. */
  const describe = (key) => { const x = find(key); return work(x, 'looking', pictures(x).length, async (o) => { const { failed, why } = await readPictures({ ...o, book: { ...x.book, pictures: pictures(x) }, onRead: (some) => desk.drafts.keep(x.book, x.name, { pictures: some }).catch(() => {}) }); if (failed) x.said = `${failed === 1 ? 'One picture' : `${failed} pictures`} could not be described. You can try again.`; if (failed) x.error = why; }); };

  /** Puts a book on the shelf. Resolves to its record, or to null when it could not be saved; then `error` says why and nothing is lost. */
  async function save(key) {
    const x = find(key); if (x.state !== 'ready') return null; const first = String(x.first ?? '').trim(); if (!x.title.trim()) { x.error = new Error('Give the book a title.'); tell(x); return null; } if (first && !/^\d+$/.test(first)) { x.error = new Error('Type a page number, or leave that field empty.'); tell(x); return null; }
    Object.assign(x, { state: 'saving', error: null, step: [0, 0] }); tell(x); const { blank, broken } = unread(x), left = { ...(blank.length ? { blank: blank.length } : {}), ...(broken.length ? { broken: broken.length } : {}), ...(pictures(x).length ? { pictures: pictures(x).length } : {}) };
    try {
      const made = await desk.addBook({ title: x.title.trim(), author: x.author.trim() || 'Unknown author', lens: x.lens, pages: x.book.pages, style: x.book.style, kind: x.book.kind, firstPrinted: first ? Number(first) : undefined, left: Object.keys(left).length ? left : null }, (n, all) => { x.step = [n, all]; tell(x); });
      await desk.drafts.drop(x.book.mark).catch(() => {}); if (x.study && x.limits.claude) desk.study(made.id); leave(x); return made;
    } catch (e) { x.state = 'ready'; x.error = e; tell(x); return null; }
  }
  async function saveAll() { const made = []; for (const x of ready()) { const b = await save(x.key); if (b) made.push(b); } return made; }
  /** Books that could go on the shelf as they are. */
  const ready = () => items.filter((x) => x.state === 'ready' && letters(x) && !x.same);
  return { get items() { return items; }, find, add, scan, describe, save, saveAll, ready, unread, pictures, costs, letters, keepBoth: (key) => { const x = find(key); x.same = null; x.wanted = true; tell(x); }, stop: (key) => { const x = find(key); if (x?.state === 'waiting' || x?.state === 'opening') leave(x); else x?.control.abort(); }, drop: (key) => { const x = find(key); if (x) leave(x); } };
}
