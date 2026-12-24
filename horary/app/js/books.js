// Adding a book: text is taken from the file page by page. Pages that are only pictures of text
// are read by Claude, a few at a time. Then the book is cut into parts and saved with the others.
import { splitPages, tidy } from './library.js';
import { STOPS } from './reader.js';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/legacy/build/';
const SCANNED = 40; // fewer letters than this on a page means it is a picture, or blank

const stopped = () => Object.assign(new Error('Stopped'), { code: 'cancelled' });
export async function openPdf(data, base = PDFJS) {
  const lib = await import(`${base}pdf.min.mjs`); lib.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  try { return await lib.getDocument({ data, isEvalSupported: false }).promise; } catch (e) { throw new Error(e?.name === 'PasswordException' ? 'This PDF is locked with a password. Save an unlocked copy and add that.' : `This PDF could not be opened (${e?.message ?? 'unknown reason'}).`); }
}
const pageText = (content) => { let t = ''; for (const i of content.items) { t += i.str ?? ''; if (i.hasEOL) t += '\n'; } return tidy(t); };

/** Returns { pages, scanned, title, author }. `scanned` lists page numbers that hold no text. */
export async function readPdf(pdf, { onProgress, signal } = {}) {
  const pages = [], scanned = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    if (signal?.aborted) throw stopped();
    const page = await pdf.getPage(n), t = pageText(await page.getTextContent()); pages.push({ n, t }); if (t.replace(/\s/g, '').length < SCANNED) scanned.push(n); page.cleanup(); onProgress?.(n, pdf.numPages);
  }
  const info = (await pdf.getMetadata().catch(() => null))?.info ?? {};
  return { pages, scanned, title: tidy(String(info.Title ?? '')), author: tidy(String(info.Author ?? '')) };
}

/** Plain text and Markdown: a form feed or a "Page 12" line starts a page; otherwise about 2,500 letters make one. */
export function readText(text) {
  const byFeed = text.split('\f'); if (byFeed.length > 3) return byFeed.map((t, i) => ({ n: i + 1, t: tidy(t) }));
  const marks = [...text.matchAll(/^[^\p{L}\p{N}\n]*page\s+(\d{1,4})[^\p{L}\p{N}\n]*$/gimu)];
  if (marks.length > 3) return marks.map((m, i) => ({ n: Number(m[1]), t: tidy(text.slice(m.index + m[0].length, marks[i + 1]?.index)) }));
  const pages = []; let t = ''; for (const line of tidy(text).split('\n')) { t += `${line}\n`; if (t.length > 2500) { pages.push({ n: pages.length + 1, t: tidy(t) }); t = ''; } } if (t.trim()) pages.push({ n: pages.length + 1, t: tidy(t) });
  return pages;
}

export async function pageImage(pdf, n, longest = 1500) {
  const page = await pdf.getPage(n), base = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: longest / Math.max(base.width, base.height) }), canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height); await page.render({ canvasContext: canvas.getContext('2d'), viewport, canvas }).promise; page.cleanup();
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
}
const scanPrompt = (batch) => `These ${batch.length} pictures are pages of a book its owner has scanned, in this order: ${batch.map((n) => `page ${n}`).join(', ')}. Type out all the text on each page, exactly as printed, keeping the spelling, for the owner\u2019s own searchable copy. Write astrological symbols as words (Mars, trine, Leo). Describe a chart drawing in one line in square brackets. Start each page with a line "=== PAGE n ===". If a page is blank write [blank]. Add nothing else.`;
export function splitScan(text, batch) {
  const out = new Map(), marks = [...String(text).matchAll(/^=+ *PAGE (\d+) *=+ *$/gim)];
  marks.forEach((m, i) => { const n = Number(m[1]); if (batch.includes(n)) out.set(n, tidy(String(text).slice(m.index + m[0].length, marks[i + 1]?.index)).replace(/^\[blank\]$/i, '')); });
  return out;
}
/** Reads picture pages with Claude. Pages that fail stay empty and are counted; three failed requests with nothing read end the run. */
export async function readScans({ ask, pdf, pages, scanned, onProgress, signal, image = pageImage, size = 3 }) {
  const byNumber = new Map(pages.map((p) => [p.n, p])), left = scanned.filter((n) => !byNumber.get(n).read); let failed = 0, read = 0, errors = 0;
  for (let i = 0; i < left.length; i += size) {
    if (signal?.aborted) throw stopped();
    const batch = left.slice(i, i + size), images = []; for (const n of batch) images.push(await image(pdf, n));
    try { const r = await ask(scanPrompt(batch), { images, signal, cache: false, modelTier: 'default' }), found = splitScan(r.text, batch); for (const n of batch) if (found.has(n)) { byNumber.get(n).t = found.get(n); byNumber.get(n).read = true; read++; } else failed++; } catch (e) { if (signal?.aborted || STOPS.has(e?.code) || (!read && ++errors >= 3)) throw e; failed += batch.length; }
    onProgress?.(Math.min(i + size, left.length), left.length);
  }
  return { failed };
}

export const idFor = (title) => title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'book';

/** Saves the parts first and the title page last, so a half-saved book never shows up. */
export async function saveBook(store, { title, author, lens, pages, firstPrinted }, onProgress) {
  const shift = Number.isInteger(firstPrinted) ? firstPrinted : null, kept = pages.filter((p) => p.t).map((p) => ({ n: p.n, ...(shift !== null && p.n - shift + 1 > 0 ? { p: p.n - shift + 1 } : {}), t: p.t }));
  if (!kept.length) throw new Error('No text was found in this file.');
  const taken = new Set((await store.list('books')).map((b) => b.id)); let id = idFor(title); for (let k = 2; taken.has(id); k++) id = `${idFor(title)}-${k}`;
  const parts = splitPages(kept);
  for (let i = 0; i < parts.length; i++) { await store.set('parts', `${id}-${String(i + 1).padStart(2, '0')}`, { book: id, part: i + 1, pages: parts[i] }); onProgress?.(i + 1, parts.length); }
  const surname = author.trim().split(/\s+/).at(-1) || title.split(/\s+/)[0], meta = { title, author, lens: lens || null, short: surname, pageStyle: 'pdf', pageCount: kept.length, pdfPages: pages.length, characters: kept.reduce((s, p) => s + p.t.length, 0), parts: parts.length, builtIn: false, added: new Date().toISOString() };
  await store.set('books', id, meta); return { ...meta, id };
}
export async function removeBook(store, book) { await store.remove('books', book.id); for (let i = 1; i <= book.parts; i++) await store.remove('parts', `${book.id}-${String(i).padStart(2, '0')}`); }

/** The whole library, loaded once and kept in memory while the page is open. */
export function createLibrary(store) {
  const cache = new Map(), order = ['lilly', 'frawley', 'warnock', 'houlding'];
  const rank = (b) => (order.includes(b.id) ? order.indexOf(b.id) : 10), sorted = (books) => [...books].sort((a, b) => rank(a) - rank(b) || String(a.added ?? '').localeCompare(String(b.added ?? '')));
  return {
    sorted,
    async load(books, onProgress) {
      const out = [], total = books.reduce((s, b) => s + b.parts, 0); let n = 0;
      for (const book of sorted(books)) {
        const key = `${book.id}:${book.parts}:${book.characters}`; if (!cache.has(key)) { const parts = []; for (let i = 1; i <= book.parts; i++) { const d = await store.get('parts', `${book.id}-${String(i).padStart(2, '0')}`); if (!d) throw new Error(`Part ${i} of \u201C${book.title}\u201D is missing. Remove the book and add it again.`); parts.push(d.pages); onProgress?.(++n, total); } cache.set(key, parts); } else { n += book.parts; onProgress?.(n, total); }
        out.push({ book, parts: cache.get(key) });
      }
      return out;
    },
  };
}
