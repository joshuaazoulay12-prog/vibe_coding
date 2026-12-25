// The books: cutting them into parts Claude can read in one go, finding a quote on its page,
// and choosing pages for the shorter reading.
export const PART_CHARS = 205000, PART_BYTES = 232000;
const bytes = (s) => new TextEncoder().encode(s).length;

export const tidy = (t) => t.replace(/\u0000/g, '').replace(/[ \t\u00A0]+/g, ' ').replace(/ *\r?\n */g, '\n').replace(/\n{2,}/g, '\n').trim();

const PARTED = /(\p{L}+)(?:- *\n|\u00AD\s+) *(\p{Ll}\p{L}*)/gu;
const OPENING = /^(?:un|re|in|im|en|em|ex|de|dis|mis|pre|pro|con|com|cor|sub|super|over|under|inter|trans|out|up|fore|non)$/, ENDING = /^(?:[ts]?ions?|ity|ities|ings?|ments?|ness|[ai]ble|[ai]bly|ally|[ae]nce|[ae]ncy|tures?|ies|ers?|est|ous|ives?|ical|ism|ists?)$/;
/**
 * Puts words together again that were parted at the end of a line. The book itself tells which hyphens belong: where it has the word
 * whole elsewhere the hyphen goes, and where the halves are words of their own the hyphen stays. No letter is changed.
 */
export function joinWords(pages) {
  if (!pages.some((p) => /\p{L}- *\n|\u00AD/u.test(p.t ?? ''))) return pages;
  const known = new Set(), linked = new Set(), open = pages.map((p) => (p.t ?? '').replace(/\u00AD(?=\p{L})/gu, ''));
  for (const x of open) { const t = x.replace(PARTED, ' ').toLowerCase(); for (const w of t.match(/\p{L}+/gu) ?? []) known.add(w); for (const w of t.match(/\p{L}+-\p{L}+/gu) ?? []) linked.add(w); }
  const apart = (a, b) => linked.has(`${a}-${b}`) || (known.has(b) && b.length > 2 && !ENDING.test(b) && !OPENING.test(a) && (known.has(a) || a.length > 3));
  const join = (all, a, b) => `${a}${!known.has((a + b).toLowerCase()) && apart(a.toLowerCase(), b.toLowerCase()) ? '-' : ''}${b}`;
  return pages.map((p, i) => (p.t ? { ...p, t: open[i].replace(PARTED, join).replace(/\u00AD\s*/g, '-') } : p));
}

const plain = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/**
 * Where words stand on a page: [from, to] in its text, or null. Accents, capitals, line ends and what stands between two words make
 * no difference, and a word that is parted on the page is found whole. The first word has to begin there, unless `inside` is set.
 */
export function findWords(t, words, inside = false) {
  const said = plain(String(words ?? '')).match(/[\p{L}\p{N}]+/gu); if (!said) return null;
  const low = plain(t), m = new RegExp(`(${inside ? '' : '^|[^\\p{L}\\p{N}]'})(${said.map((w) => [...w].join('(?:[-\\u00AD]\\s*)?')).join('[^\\p{L}\\p{N}]{1,6}')})`, 'u').exec(low); if (!m) return null;
  const from = m.index + m[1].length, to = from + m[2].length; if (low.length === t.length) return [from, to];
  // Some letters became two or none: count along until the same place is reached.
  const at = (k) => { let i = 0, n = 0; while (i < t.length && n < k) n += plain(t[i++]).length; return i; }; return [at(from), at(to)];
}

/** pages: [{ n, p?, t }] in order. Returns parts that each fit in one request. */
export function splitPages(pages) {
  const parts = []; let part = [], chars = 0, size = 0;
  for (const page of pages) {
    if (!page.t) continue;
    // A single page longer than a part (a text file without page breaks) is cut into pieces.
    const pieces = page.t.length <= 60000 ? [page] : page.t.match(/[\s\S]{1,60000}/g).map((t) => ({ ...page, t }));
    for (const piece of pieces) {
      const b = bytes(piece.t) + 40;
      if (part.length && (chars + piece.t.length > PART_CHARS || size + b > PART_BYTES)) { parts.push(part); part = []; chars = 0; size = 0; }
      part.push(piece); chars += piece.t.length + 12; size += b;
    }
  }
  if (part.length) parts.push(part);
  return parts;
}

/**
 * A page's name: its printed number, a name of its own (`s`, such as xii), or its place in the file. A book without pages, such as
 * most e-books, is cut into sections, and those are counted.
 */
export const pageName = (book, page) => (page.p ? String(page.p) : page.s ? page.s : book.pageStyle === 'pdf' || book.pageStyle === 'text' ? String(page.n) : `file ${page.n}`);
export const citeLabel = (book, page) => `${book.short} ${page.p || page.s ? `p.\u00A0${page.p ?? page.s}` : book.pageStyle === 'text' ? `section\u00A0${page.n}` : book.pageStyle === 'pdf' ? `p.\u00A0${page.n}` : `file p.\u00A0${page.n}`}`;

// ---- Finding a quote in the text ----------------------------------------------------------------
const letterOrDigit = /[\p{L}\p{N}]/u;
function squash(text, visit) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i); let s = '';
    if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) s = text[i];
    else if (c >= 65 && c <= 90) s = String.fromCharCode(c + 32);
    else if (c > 127) for (const x of text[i].normalize('NFKD')) if (letterOrDigit.test(x)) s += x.toLowerCase();
    for (const x of s) { out += x; visit?.(i); }
  }
  return out;
}

/** Letters and digits of a run of pages in one string, with a way back to the page and character. */
export function indexPages(pages) {
  const chunks = [], where = [];
  pages.forEach((page, k) => { chunks.push(squash(page.t, (i) => where.push(k * 1048576 + i))); });
  return { pages, flat: chunks.join(''), where: Float64Array.from(where) };
}

function distance(a, b, max) { // edit distance, giving up beyond max
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (row[j] < low) low = row[j]; }
    if (low > max) return max + 1; prev = row;
  }
  return prev[b.length];
}

/**
 * Do these words open the page? Letters only, a few slips allowed, and a running head may have been skipped. `least` letters are
 * needed, or the whole page when it is shorter.
 */
export function opensWith(page, words, least = 8) {
  const said = squash(String(words ?? '')).slice(0, 60), text = squash(String(page?.t ?? '').slice(0, 700)); if (!text) return true; if (said.length < Math.min(least, text.length)) return said.length >= 5 && least <= 8 && text.startsWith(said);
  if (text.slice(0, 160 + said.length).includes(said)) return true; const slack = Math.max(1, Math.floor(said.length * 0.15)); return said.length >= 12 && distance(said, text.slice(0, said.length), slack) <= slack;
}

/** The same for the words a page ends with. */
export function closesWith(page, words, least = 8) {
  const said = squash(String(words ?? '')).slice(-60), text = squash(String(page?.t ?? '').slice(-700)); if (!text) return true; if (said.length < Math.min(least, text.length)) return said.length >= 5 && text.endsWith(said);
  if (text.slice(-(160 + said.length)).includes(said)) return true; const slack = Math.max(1, Math.floor(said.length * 0.15)); return said.length >= 12 && distance(said, text.slice(-said.length), slack) <= slack;
}

/**
 * Finds a quote and returns the book's own words, or null when the book does not say it.
 * Small slips (a scan error silently corrected) are allowed, but the text shown is always the page's.
 * `page` is the number Claude was shown: the printed one, or { file: n } for a page without one.
 */
export function locate(index, quote, page) {
  const pieces = String(quote ?? '').split(/\s*(?:\u2026|\.{3,}|\[\.*\])\s*/).map((s) => squash(s)).filter((s) => s.length >= 12);
  if (!pieces.length) return null;
  const found = [];
  let exact = true, from = 0;
  for (const q of pieces) {
    let start = nearestHit(index, q, page, from), end = start + q.length;
    if (start < 0) { const f = fuzzy(index, q, page); if (!f) return null; [start, end] = f; exact = false; }
    found.push([start, end]); from = end;
  }
  const texts = found.map(([s, e]) => slice(index, s, e)), k = Math.floor(index.where[found[0][0]] / 1048576);
  return { page: index.pages[k], text: texts.join(' \u2026 ').replace(/\s+/g, ' ').trim(), exact };
}
function nearestHit(index, q, page, from) {
  const { flat, where, pages } = index, far = (p) => (page === undefined ? 0 : page.file ? Math.abs(p.n - page.file) : Math.abs((p.p ?? p.n) - page) + (p.p ? 0 : 0.5)); let best = -1, gap = Infinity;
  for (let i = flat.indexOf(q, from); i >= 0; i = flat.indexOf(q, i + 1)) { const d = far(pages[Math.floor(where[i] / 1048576)]); if (d < gap) { gap = d; best = i; } if (d === 0) break; }
  return best;
}
function fuzzy(index, q, page) {
  const { flat } = index, slack = Math.max(3, Math.floor(q.length * 0.12)), seeds = new Map();
  for (let o = 0; o + 14 <= q.length; o += 7) { const i = nearestHit(index, q.slice(o, o + 14), page, 0); if (i >= 0) { const s = Math.max(0, i - o), key = Math.round(s / 12); seeds.set(key, [(seeds.get(key)?.[0] ?? 0) + 1, s]); } }
  for (const [, s] of [...seeds.values()].sort((a, b) => b[0] - a[0]).slice(0, 4)) {
    let best = null;
    for (const shift of [0, -slack, slack]) for (const grow of [0, -slack, slack]) { const a = Math.max(0, s + Math.round(shift / 2)), b = a + q.length + Math.round(grow / 2), d = distance(q, flat.slice(a, b), slack); if (d <= slack && (!best || d < best[2])) best = [a, b, d]; }
    if (best) return best;
  }
  return null;
}
function slice(index, s, e) { // original characters from the first matched letter to the last
  const a = index.where[s], b = index.where[Math.min(e, index.where.length) - 1], ka = Math.floor(a / 1048576), kb = Math.floor(b / 1048576);
  if (ka === kb) return index.pages[ka].t.slice(a % 1048576, (b % 1048576) + 1);
  return `${index.pages[ka].t.slice(a % 1048576)} ${index.pages[kb].t.slice(0, (b % 1048576) + 1)}`;
}

// ---- The shorter reading: only the pages most likely to matter -------------------------------------
const STOP = new Set('the and for that with this from have will what when where which there their they them your about into than then been were would should could does did not are was his her its our you get got can may how who whom whose shall over under upon more most some any all one two'.split(' '));
const wordsOf = (t) => (t.toLowerCase().match(/\p{L}{4,}/gu) ?? []).filter((w) => !STOP.has(w));

/** library: [{ book, parts: [pages] }]. refs like "CA 202 to 204" or "Frawley 106 to 116" are followed first. */
export function relevantPages(library, { refs = [], query = '', limit = 200000 }) {
  const wanted = new Map(); // book short name to page ranges
  for (const r of refs) { const m = r.match(/^([A-Z][\p{L}]*)\s+([\d ,to]+)/u); if (!m) continue; const who = m[1] === 'CA' ? 'Lilly' : m[1], list = wanted.get(who) ?? []; for (const seg of m[2].split(',')) { const [a, b] = seg.split('to').map((x) => parseInt(x, 10)); if (a) list.push([a, b || a]); } wanted.set(who, list); }
  const all = library.flatMap(({ book, parts }) => parts.flat().map((page) => ({ book, page })));
  const q = [...new Set(wordsOf(query))], seen = new Map(q.map((w) => [w, 0])), sets = all.map(({ page }) => new Set(wordsOf(page.t)));
  for (const s of sets) for (const w of q) if (s.has(w)) seen.set(w, seen.get(w) + 1);
  const scored = all.map((x, i) => {
    const num = x.page.p ?? (x.book.pageStyle === 'pdf' ? x.page.n : 0), cited = (wanted.get(x.book.short) ?? []).some(([a, b]) => num >= a && num <= b);
    let s = cited ? 100 : 0; for (const w of q) if (sets[i].has(w)) s += Math.log(all.length / (1 + seen.get(w)));
    return { ...x, i, s };
  }).sort((a, b) => b.s - a.s);
  const chosen = []; let size = 0;
  for (const x of scored) { if (x.s <= 0 || size + x.page.t.length > limit) continue; chosen.push(x); size += x.page.t.length + 40; }
  return chosen.sort((a, b) => a.i - b.i);
}
