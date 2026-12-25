// The books on the shelf: saving a new one, taking one off, loading them all, noticing one that is there already, and keeping what
// Claude has read of a scan that is not finished yet.
import { indexPages, joinWords, pageName, splitPages } from './library.js';
import { byRuns } from './pdfs.js';

export const idFor = (title) => title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'book';
const COMMON = new Set('horary astrology astrological astrologer astrologers introduction guide handbook complete modern classical traditional their about books'.split(' '));
const two = (n) => String(n).padStart(2, '0'), surname = (author, title) => author.replace(/\b(?:jr|sr|phd|ph\.d|ed|eds)\b\.?/gi, '').split(/\s+and\s+|[;&]/)[0].trim().replace(/,.*$/, '').split(/\s+/).at(-1) || title.split(/\s+/)[0];

/**
 * Saves the parts first and the title page last, so a half-saved book never shows up. `firstPrinted` is the page of the file that is
 * numbered 1 in the book; it overrules the numbers found on the pages. Pages without any text are named in the book's record.
 */
export async function saveBook(store, { title, author, lens, pages, style = 'pdf', firstPrinted, kind = '', note = '', left = null }, onProgress) {
  const shift = Number.isInteger(firstPrinted) ? firstPrinted : null, named = joinWords(pages).map((p) => { const printed = shift === null ? p.p : p.n - shift + 1 > 0 ? p.n - shift + 1 : undefined; return { n: p.n, ...(printed ? { p: printed } : p.s && shift === null ? { s: p.s } : {}), t: p.t, ...(p.c ? { c: p.c } : {}) }; }), kept = named.filter((p) => p.t);
  if (!kept.length) throw new Error('No text was found in this file.');
  const books = await store.list('books'), taken = new Set(books.map((b) => b.id)), names = new Set(books.map((b) => b.short)), short = surname(author, title); let id = idFor(title); for (let k = 2; taken.has(id); k++) id = `${idFor(title)}-${k}`;
  // Two books by one author must not share the short name that citations use.
  const words = title.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 4 && !names.has(`${short} ${w}`)), others = new Set(books.filter((b) => b.short === short || b.short.startsWith(`${short} `)).flatMap((b) => b.title.toLowerCase().split(/[^\p{L}\p{N}]+/u))), word = words.find((w) => !COMMON.has(w.toLowerCase()) && !others.has(w.toLowerCase())) ?? words.find((w) => !others.has(w.toLowerCase())) ?? words[0], own = !names.has(short) ? short : word ? `${short} ${word}` : `${short} ${books.length + 1}`;
  const parts = splitPages(kept); for (let i = 0; i < parts.length; i++) { await store.set('parts', `${id}-${two(i + 1)}`, { book: id, part: i + 1, pages: parts[i] }); onProgress?.(i + 1, parts.length); }
  const empty = named.filter((p) => !p.t), meta = { title, author, lens: lens || null, short: own, pageStyle: style, pageCount: kept.length, pdfPages: pages.length, characters: kept.reduce((s, p) => s + p.t.length, 0), parts: parts.length, builtIn: false, added: new Date().toISOString(), ...(kind ? { kind } : {}), ...(note ? { note } : {}), ...(left ? { left } : {}), ...(empty.length ? { empty: empty.slice(0, 200).map((p) => pageName({ pageStyle: style }, p)) } : {}) };
  await store.set('books', id, meta); return { ...meta, id };
}
/** Bonatti's Considerations come with the app, because the text is free of copyright. `file` is what data/bonatti.json holds. */
export async function saveFree(store, { book, pages }) { await store.set('parts', `${book.id}-01`, { book: book.id, part: 1, pages }); await store.set('books', book.id, book); return book; }
/** Takes a book off the shelf with everything that was drawn from it: what a study found, one that was stopped halfway, and its worked charts. */
export async function removeBook(store, book) {
  await store.remove('books', book.id); for (let i = 1; i <= book.parts; i++) await store.remove('parts', `${book.id}-${two(i)}`);
  const half = await store.get('parts', `${book.id}~study`).catch(() => null); for (const doc of [...(book.study?.docs ?? []), ...(half?.docs ?? []), ...(half ? [`${book.id}~study`] : [])]) await store.remove('parts', doc).catch(() => {}); if (book.study?.charts?.kept) await store.remove('cases', book.id).catch(() => {});
}

/** The whole library, loaded once and kept in memory while the page is open. */
export function createLibrary(store) {
  const cache = new Map(), order = ['lilly', 'frawley', 'warnock', 'houlding', 'bonatti'];
  const rank = (b) => (order.includes(b.id) ? order.indexOf(b.id) : 10), sorted = (books) => [...books].sort((a, b) => rank(a) - rank(b) || String(a.added ?? '').localeCompare(String(b.added ?? '')));
  return {
    sorted,
    async load(books, onProgress) {
      const out = [], total = books.reduce((s, b) => s + b.parts, 0); let n = 0;
      for (const book of sorted(books)) {
        const key = `${book.id}:${book.parts}:${book.characters}`; if (!cache.has(key)) { const parts = []; for (let i = 1; i <= book.parts; i++) { const d = await store.get('parts', `${book.id}-${two(i)}`); if (!d) throw new Error(`Part ${i} of \u201C${book.title}\u201D is missing. Remove the book and add it again.`); parts.push(d.pages); onProgress?.(++n, total); } cache.set(key, parts); } else { n += book.parts; onProgress?.(n, total); }
        out.push({ book, parts: cache.get(key) });
      }
      return out;
    },
  };
}

const flat = (t) => t.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** The book on the shelf that holds the same text, or null. Twelve stretches from all over the new book are looked up in each of the others. */
export function sameText(shelf, pages) {
  const all = flat(pages.map((p) => p.t).join(' ')); if (all.length < 3000) return null; const some = Array.from({ length: 12 }, (_, i) => { const at = Math.floor(((i + 0.5) / 12) * (all.length - 60)); return all.slice(at, at + 44); });
  for (const { book, parts } of shelf) { const text = indexPages(parts.flat()).flat, hits = some.filter((x) => text.includes(x)).length; if (hits >= 5) return { book, share: hits / some.length }; } return null;
}

/** Page numbers that Claude read off a scan are kept only where they run on; pages between two that agree get theirs. */
export function settleNumbers(pages) {
  const seen = pages.map((x) => new Set(x.p ? [x.p] : [])), bare = pages.map(({ p, ...x }) => x), run = byRuns(bare, seen); if (run.some((x) => x.p)) return run;
  let last = 0; return pages.map((x) => { if (!x.p) return x; if (x.p > last) { last = x.p; return x; } const { p, ...rest } = x; return rest; });
}

// ---- Scans that are not finished ----
const RANGE = 20;
/**
 * What Claude has read of a file before the book is on the shelf, kept under the file's own mark. `list` tells what is waiting,
 * `open` puts everything already read back into a freshly opened file, `keep` saves more of it.
 */
export function createDrafts(store) {
  const read = async () => (await store.get('settings', 'drafts').catch(() => null))?.items ?? {}, doc = (mark, k) => `~${mark}-${k}`, held = new Map(); let last = Promise.resolve();
  const note = (mark, more) => store.change('settings', 'drafts', (old) => { const items = { ...(old?.items ?? {}) }; if (more) items[mark] = { ...(items[mark] ?? {}), ...more, docs: [...new Set([...(items[mark]?.docs ?? []), ...(more.docs ?? [])])] }; else delete items[mark]; return { items }; });
  const change = async (mark, name, k, edit) => { const id = doc(mark, k), now = held.get(id) ?? (await store.get('parts', id)) ?? { draft: true, pages: {}, pictures: {} }; edit(now); held.set(id, now); await store.set('parts', id, now); await note(mark, { name, at: new Date().toISOString(), docs: [id] }); };
  return {
    async list() { return Object.entries(await read()).map(([mark, x]) => ({ mark, ...x })); },
    async open(book) {
      const known = (await read())[book.mark]; if (!known) return { pages: 0, pictures: 0 }; const pages = new Map(book.pages.map((p) => [p.n, p])); let n = 0, m = 0; const docs = await Promise.all(known.docs.map(async (id) => [id, await store.get('parts', id).catch(() => null)]));
      for (const [id, d] of docs) { if (!d) continue; held.set(id, d); for (const [k, x] of Object.entries(d.pages ?? {})) { const p = pages.get(Number(k)); if (p) { Object.assign(p, x, { read: true }); n++; } } }
      for (const [, d] of docs) for (const [k, said] of Object.entries(d?.pictures ?? {})) { const x = book.pictures[Number(k)]; if (x && x.said === undefined) { x.said = said; m++; const p = pages.get(x.n); if (p && said) p.t = `${p.t}\n[Picture: ${said}]`.trim(); } } return { pages: n, pictures: m };
    },
    /** Several requests come back at about the same time, so one is written after the other. */
    keep(book, name, more) { const now = last.catch(() => {}).then(() => write(book, name, more)); last = now; return now; },
    async drop(mark) { const known = (await read())[mark]; if (!known) return; for (const id of known.docs) { held.delete(id); await store.remove('parts', id).catch(() => {}); } await note(mark, null); },
  };
  async function write(book, name, { pages = [], pictures = [] }) {
    const byDoc = new Map(), put = (k, f) => byDoc.set(k, [...(byDoc.get(k) ?? []), f]);
    for (const { n, p, s, t } of pages) put(Math.floor(n / RANGE), (d) => { d.pages[n] = { t, ...(p ? { p } : {}), ...(s ? { s } : {}) }; }); for (const x of pictures) { const i = book.pictures.indexOf(x); if (i >= 0) put(`d${Math.floor(i / RANGE)}`, (d) => { d.pictures[i] = x.said; }); }
    for (const [k, edits] of byDoc) await change(book.mark, name, k, (d) => edits.forEach((f) => f(d)));
  }
}
