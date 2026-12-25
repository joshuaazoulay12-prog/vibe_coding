// What a file the person adds really is, and the pages of text in it: PDF, EPUB, Word, web page, plain text, or photos of pages.
// The kind is read from the file's own first bytes, so a wrong ending in its name does no harm.
import { tidy } from './library.js';
import { openZip, readableText } from './unzip.js';
import { local, pageTexts, walk, wordPages } from './markup.js';
import { openPdf, pagePicture, partsOfPage, photoPicture, photoSize, readPdf } from './pdfs.js';

const PAGE = 2500, starts = (b, ...codes) => codes.every((c, i) => b[i] === c), ascii = (b, from, n) => String.fromCharCode(...b.subarray(from, from + n));
const KINDLE = 'Kindle files cannot be opened here. Add the book as a PDF or an EPUB without copy protection.', NOT_READ = {
  kindle: KINDLE, doc: 'This is the old Word format. Open it in Word, save it as .docx or PDF, and add that.', rtf: 'Open this file in a word processor, save it as .docx or PDF, and add that.', djvu: 'DjVu files cannot be opened here. Save the book as a PDF and add that.', heic: 'This photo is in Apple\u2019s HEIC format, which this browser cannot open. Save it as JPEG and add that.',
  pack: 'This zip file holds no book the app knows. Unpack it and add the files in it.', other: 'The app cannot read this kind of file. PDF, EPUB, Word (.docx), web pages, plain text and photos of pages work.',
};
/** What kind of file these bytes are: pdf, zip, image, html, text, or one of the kinds that cannot be read. */
export function kindOf(b, name = '') {
  if (ascii(b, 0, 1024).includes('%PDF-')) return 'pdf'; if (starts(b, 0x50, 0x4b, 3, 4)) return 'zip';
  if (starts(b, 0xff, 0xd8, 0xff) || starts(b, 0x89, 0x50, 0x4e, 0x47) || ascii(b, 0, 4) === 'GIF8' || (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP')) return 'image'; if (/^ftyp(heic|heix|hevc|mif1|msf1|avif)/.test(ascii(b, 4, 8))) return 'heic';
  if (['BOOKMOBI', 'TEXtREAd'].includes(ascii(b, 60, 8)) || ascii(b, 0, 4) === 'TPZ0' || /\.(azw\d?|kfx|mobi|prc)$/i.test(name)) return 'kindle'; if (starts(b, 0xd0, 0xcf, 0x11, 0xe0)) return 'doc'; if (ascii(b, 0, 5) === '{\\rtf') return 'rtf'; if (ascii(b, 0, 8) === 'AT&TFORM') return 'djvu';
  const head = b.subarray(0, 4096), wide = starts(b, 0xff, 0xfe) || starts(b, 0xfe, 0xff); if (!wide && head.reduce((n, c) => n + (c < 9 || (c > 13 && c < 32 && c !== 27) ? 1 : 0), 0) > head.length / 100) return 'other';
  return /^\uFEFF?\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<(?:!doctype\s+html|html|head|body)\b/i.test(readableText(head)) || /\.x?html?$/i.test(name) ? 'html' : 'text';
}

/** Cuts running text into pages of about 2,500 letters, at the end of a paragraph or at least of a sentence. No letter is lost. */
export function cutText(text, size = PAGE) {
  const out = []; let page = ''; const turn = () => { if (page.trim()) out.push(page.trim()); page = ''; };
  for (const line of tidy(text).split('\n')) for (const bit of line.length > size * 1.4 ? line.match(new RegExp(`[\\s\\S]{1,${size}}(?:[.!?:;][\\u2019\\u201D"')]?(?=\\s)|$)|[\\s\\S]{1,${size}}`, 'g')) : [line]) { if (page && page.length + bit.length > size * 1.25) turn(); page += `${bit}\n`; if (page.length >= size) turn(); }
  turn(); return out;
}
/** Names the chapter of each page: the last heading before it, or the one it opens with. */
function chapters(pages, heads) { let now = '', k = 0; return pages.map((t) => { const flat = t.replace(/\s+/g, ' ').replace(/^#+ */, ''); let first = ''; while (k < heads.length && flat.includes(heads[k])) { now = heads[k++]; first ||= now; } const c = first && flat.startsWith(first) ? first : now; return c ? { t, c } : { t }; }); }

/** Plain text and Markdown. Form feeds or lines such as "Page 12" part the pages; without them about 2,500 letters make one. */
export function readText(text) {
  const byFeed = text.split('\f'); if (byFeed.length > 3) return { pages: byFeed.map((t, i) => ({ n: i + 1, t: tidy(t) })), style: 'pdf' };
  const marks = [...text.matchAll(/^[^\p{L}\p{N}\n]*page\s+(\d{1,4})[^\p{L}\p{N}\n]*$/gimu)];
  if (marks.length > 3) {
    // Such a line stands over its page, unless a good deal of text comes before "Page 1": then it stands under it. What is left over keeps its place without a number.
    const before = tidy(text.slice(0, marks[0].index)), last = marks.at(-1), after = tidy(text.slice(last.index + last[0].length)), under = Number(marks[0][1]) === 1 && before.length > 400 && after.length < 400, out = [];
    if (under) { marks.forEach((m, i) => out.push({ p: Number(m[1]), t: tidy(text.slice(i ? marks[i - 1].index + marks[i - 1][0].length : 0, m.index)) })); if (after) out.push({ t: after }); } else { for (const t of cutText(before)) out.push({ t }); marks.forEach((m, i) => out.push({ p: Number(m[1]), t: tidy(text.slice(m.index + m[0].length, marks[i + 1]?.index)) })); }
    return { pages: out.map((x, i) => ({ n: i + 1, ...x })), style: 'print' };
  }
  const heads = [...text.matchAll(/^#{1,3} +(.+?) *#*$/gm)].map((m) => m[1].replace(/\s+/g, ' ').trim()); return { pages: chapters(cutText(text), heads).map((x, i) => ({ n: i + 1, ...x })), style: 'text' };
}

const roman = (t) => /^[ivxlc]+$/.test(t), near = (base, href) => decodeURIComponent(new URL(href, `http://book/${base.split('/').map(encodeURIComponent).join('/')}`).pathname.slice(1)), withSpot = (base, href) => { const [file, spot = ''] = String(href ?? '').split('#'); return [near(base, file), decodeURIComponent(spot)]; };
/** Pages out of parts with or without printed numbers. Text before a chapter's first page mark still belongs to the page before it. */
function joinParts(parts) {
  const known = parts.filter((x) => x.label && x.text).length;
  if (known < 5) return { pages: chapters(parts.reduce((files, x) => { const last = files.at(-1); if (last?.file === x.file) last.text += `\n${x.text}`; else files.push({ file: x.file, text: x.text }); return files; }, []).flatMap((x) => cutText(x.text)), parts.flatMap((x) => x.heads)).map((x, i) => ({ n: i + 1, ...x })), style: 'text' };
  const out = []; for (const x of parts) { if (x.label !== null) out.push({ label: x.label, t: x.text, c: x.heading }); else if (out.length) { const last = out.at(-1); if (x.text) last.t = last.t ? `${last.t}\n${x.text}` : x.text; if (x.heads.length) last.c ||= x.heads[0]; } else for (const t of cutText(x.text)) out.push({ label: '', t, c: x.heading }); }
  return { pages: out.map((x, i) => ({ n: i + 1, ...(/^\d+$/.test(x.label) && Number(x.label) ? { p: Number(x.label) } : roman(x.label) ? { s: x.label } : {}), t: tidy(x.t), ...(x.c ? { c: x.c } : {}) })), style: 'print' };
}
/** Pictures inside a book get a private sign in the text, so that their place survives the cutting into pages. */
const FIRST = 0xE000, MOST = 6000, SMALL = 4000; // smaller pictures than 4 KB are ornaments
function pictureSigns(zip, type) {
  const list = []; return { list, sign(path) { if (!path || !zip.has(path) || zip.size(path) < SMALL || !/\.(jpe?g|png|gif|webp)$/i.test(path) || list.length >= MOST) return ''; list.push(async () => new Blob([await zip.bytes(path)], { type: type(path) })); return String.fromCharCode(FIRST + list.length - 1); } };
}
const imageType = (path) => `image/${path.split('.').at(-1).toLowerCase().replace('jpg', 'jpeg')}`;
/** Takes the signs out again: { pages, pictures: [{ n, load }], scanned }. A page that is nothing but a picture counts as scanned. */
function findPictures(pages, list) {
  const pictures = [], scanned = [], only = new Map(); const clean = pages.map((x) => { const here = [...x.t].map((c) => c.charCodeAt(0) - FIRST).filter((k) => k >= 0 && k < list.length), t = here.length ? tidy(x.t.replace(/[\uE000-\uF770]/g, '')) : x.t; if (here.length && t.replace(/\s/g, '').length < 40) { scanned.push(x.n); only.set(x.n, here.map((k) => list[k])); } else for (const k of here) pictures.push({ n: x.n, load: list[k] }); return { ...x, t }; });
  return { pages: clean, pictures, scanned, only };
}

async function readEpub(zip) {
  let root = ''; walk(await zip.text('META-INF/container.xml'), { open(name, read) { if (local(name) === 'rootfile') root ||= read()['full-path'] ?? ''; } }); const pack = root && await zip.text(root); if (!pack) throw new Error('This e-book has no list of its chapters, so it cannot be read. Try another copy.');
  const items = new Map(), order = [], said = { title: [], creator: [] }; let field = null, toc = null;
  walk(pack, { open(name, read) { const what = local(name), a = read(); if (what === 'item') items.set(a.id, { path: near(root, a.href ?? ''), type: a['media-type'] ?? '', nav: /\bnav\b/.test(a.properties ?? '') }); else if (what === 'spine') toc = a.toc; else if (what === 'itemref') order.push(a.idref); else if (said[what]) { field = what; said[what].push(''); } }, close(name) { if (local(name) === field) field = null; }, text(t) { if (field) said[field][said[field].length - 1] += t; } });
  const chaptersOf = order.map((id) => items.get(id)).filter((x) => x && /html|svg|xml/.test(x.type)), locks = zip.has('META-INF/encryption.xml') ? await zip.text('META-INF/encryption.xml') : '', shut = new Set(); if (locks) walk(locks, { open(name, read) { if (local(name) === 'cipherreference') shut.add(decodeURIComponent(read().URI ?? '')); } });
  if (chaptersOf.some((x) => shut.has(x.path))) throw new Error('This e-book is protected against copying, so its text cannot be taken out. Add an unprotected EPUB or a PDF.');
  // Printed page numbers: from the e-book's own list of pages, and from marks in the text.
  const marks = new Map(), mark = (file, spot, label) => { if (!marks.has(file)) marks.set(file, new Map()); marks.get(file).set(spot, label.trim()); }, nav = [...items.values()].find((x) => x.nav), ncx = items.get(toc) ?? [...items.values()].find((x) => /dtbncx/.test(x.type));
  if (nav && zip.has(nav.path)) { let on = false, href = null, words = ''; walk(await zip.text(nav.path), { open(name, read) { if (local(name) === 'nav') { const a = read(); on = /page-?list/.test(`${a['epub:type'] ?? ''} ${a.role ?? ''}`); } else if (on && name === 'a') { href = read().href; words = ''; } }, close(name) { if (local(name) === 'nav') on = false; else if (on && name === 'a' && href) { mark(...withSpot(nav.path, href), words); href = null; } }, text(t) { if (href) words += t; } }); }
  if (!marks.size && ncx && zip.has(ncx.path)) { let on = false, words = ''; walk(await zip.text(ncx.path), { open(name, read) { const what = local(name); if (what === 'pagetarget') { on = true; words = ''; } else if (on && what === 'content') mark(...withSpot(ncx.path, read().src), words); }, close(name) { if (local(name) === 'pagetarget') on = false; }, text(t) { if (on) words += t; } }); }
  const parts = [], signs = pictureSigns(zip, (path) => [...items.values()].find((x) => x.path === path)?.type || imageType(path));
  for (const [i, x] of chaptersOf.entries()) { const markup = await zip.text(x.path); if (!markup) throw new Error(`A chapter of this e-book is missing from the file (${x.path}). Try another copy.`); const own = marks.get(x.path), some = pageTexts(markup, own, (src) => (/^(data|https?):/.test(src) ? '' : signs.sign(src ? near(x.path, src) : ''))); if (own?.has('') && some[0].label === null) some[0].label = own.get('').toLowerCase(); parts.push(...some.map((s) => ({ ...s, file: i }))); }
  const { pages, style } = joinParts(parts); return { ...findPictures(pages, signs.list), style, title: tidy(said.title[0] ?? ''), author: said.creator.map(tidy).filter(Boolean).join(' and ') };
}
async function readWord(zip) {
  const xml = await zip.text('word/document.xml'), links = new Map(), signs = pictureSigns(zip, imageType); walk((await zip.text('word/_rels/document.xml.rels')) ?? '', { open(name, read) { if (local(name) === 'relationship') { const a = read(); links.set(a.Id, a.TargetMode === 'External' ? '' : near('word/document.xml', a.Target ?? '')); } } });
  const headings = new Set(); let id = ''; walk((await zip.text('word/styles.xml')) ?? '', { open(name, read) { if (name === 'w:style') id = read()['w:styleId'] ?? ''; else if (name === 'w:name' && id && /^(heading [1-3]|title)$/i.test(read()['w:val'] ?? '')) headings.add(id); } });
  const some = wordPages(xml, { headings, footnotes: (await zip.text('word/footnotes.xml')) ?? '', endnotes: (await zip.text('word/endnotes.xml')) ?? '', picture: (id) => signs.sign(links.get(id)) }), core = (await zip.text('docProps/core.xml')) ?? '', said = { title: '', creator: '' }; let field = null; walk(core, { open(name) { const what = local(name); if (what in said) field = what; }, close() { field = null; }, text(t) { if (field) said[field] += t; } });
  // Word notes where its pages ended when it last laid out the text. Without that the text is cut into sections.
  const pages = some.length > 2 ? some.map((x, i) => ({ n: i + 1, t: x.text, ...(x.heading ? { c: x.heading } : {}) })) : chapters(cutText(some.map((x) => x.text).join('\n')), some.flatMap((x) => x.heads)).map((x, i) => ({ n: i + 1, ...x }));
  return { ...findPictures(pages, signs.list), style: some.length > 2 ? 'pdf' : 'text', title: tidy(said.title), author: tidy(said.creator) };
}
function readPage(markup) {
  let title = '', on = false, author = ''; walk(markup, { open(name, read) { if (name === 'title') on = true; else if (name === 'meta') { const a = read(); if (/^author$/i.test(a.name ?? '')) author = a.content ?? ''; } }, close(name) { if (name === 'title') on = false; }, text(t) { if (on) title += t; } });
  return { ...joinParts(pageTexts(markup).map((x) => ({ ...x, file: 0 }))), title: tidy(title), author: tidy(author), unseen: (markup.match(/<img\b/gi) ?? []).length };
}

/**
 * The pages of a PDF or of photos as Claude would look at them. A scan of two facing pages becomes two pages, and from there on every
 * page keeps the number it has in the file as its name. A large page is shown in two parts.
 */
function asLooked(pages, sizes, scanned, draw) {
  const bare = new Set(scanned), at = new Map(), out = [], empty = [], moved = new Map();
  for (const x of pages) {
    const [w, h, turn] = sizes[x.n - 1], view = partsOfPage(turn % 180 ? h : w, turn % 180 ? w : h);
    if (view.spread && bare.has(x.n)) for (const [k, part] of view.parts.entries()) { const n = out.length + 1; out.push({ n, s: `${x.n}, ${k ? 'right' : 'left'} half`, t: '' }); empty.push(n); at.set(n, { file: x.n, parts: [part] }); } else { const n = out.length + 1; out.push({ ...x, n, ...(n !== x.n && !x.p && !x.s ? { s: String(x.n) } : {}) }); if (bare.has(x.n)) empty.push(n); moved.set(x.n, n); at.set(n, { file: x.n, parts: view.parts, sides: view.spread }); }
  }
  return { pages: out, scanned: empty, moved, look: { count: (n) => at.get(n)?.parts.length ?? 0, sides: (n) => !!at.get(n)?.sides, pictures: async (n) => { const x = at.get(n), some = []; for (const part of x.parts) some.push(await draw(x.file, part)); return some; } } };
}
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
/** The same file always gets the same mark, so that a scan that was half read goes on where it was. */
export const markOf = async (data) => hex(await crypto.subtle.digest('SHA-256', data)).slice(0, 24);

/**
 * Opens one file, or several photos of pages: { kind, style, title, author, mark, pages: [{ n, p?, s?, t, c? }], scanned, broken,
 * pictures: [{ n, load }], unseen, look }. `scanned` are pages without text, `broken` pages whose text is useless, `pictures` are
 * drawings beside the text, and `unseen` counts pictures that cannot be reached. `look` gives the pictures of a page for Claude;
 * `style` says what a page's number means: a page of the file (pdf), a printed page (print), or a stretch of text (text).
 */
export async function openBook(files, { signal, onProgress, pdf = { open: openPdf, read: readPdf } } = {}) {
  const file = [files].flat()[0], data = new Uint8Array(await file.arrayBuffer()), kind = data.length ? kindOf(data, file.name) : 'empty', none = { scanned: [], broken: [], pictures: [], unseen: 0, look: null }; if (kind === 'empty') throw new Error('This file is empty.');
  if (kind === 'image') return photoBook([files].flat()); if (NOT_READ[kind]) throw new Error(NOT_READ[kind]); const mark = await markOf(data);
  if (kind === 'pdf') {
    const doc = await pdf.open(data), r = await pdf.read(doc, { signal, onProgress }), { moved, ...seen } = asLooked(r.pages, r.sizes, r.scanned, (n, part) => pagePicture(doc, n, { part }));
    return { ...none, kind, style: 'pdf', title: r.title, author: r.author, mark, ...seen, broken: r.broken.map((n) => moved.get(n)), pictures: r.drawings.map(({ n, box }) => ({ n: moved.get(n), load: () => pagePicture(doc, n, { box }) })), close: () => doc.destroy?.() };
  }
  let book = null; if (kind === 'zip') { const zip = openZip(data); if (zip.has('META-INF/container.xml')) book = { kind: 'epub', ...(await readEpub(zip)) }; else if (zip.has('word/document.xml')) book = { kind: 'word', ...(await readWord(zip)) }; else throw new Error(NOT_READ[/\.(azw\d?|kfx)$/i.test(file.name) ? 'kindle' : 'pack']); }
  else book = { kind, ...(kind === 'html' ? readPage(readableText(data)) : { title: '', author: '', ...readText(readableText(data)) }) };
  const { only, ...rest } = book; if (!rest.pages.some((p) => p.t) && !rest.scanned?.length) throw new Error('No text was found in this file. If its pages are pictures, save it as a PDF and add that: Claude can read those.');
  return { ...none, ...rest, mark, look: only?.size ? { count: (n) => only.get(n)?.length ?? 0, sides: () => false, pictures: async (n) => Promise.all(only.get(n).map(async (load) => photoPicture(await load()))) } : null, pictures: (rest.pictures ?? []).map((x) => ({ n: x.n, load: async () => photoPicture(await x.load()) })) };
}
/** Several photos are the pages of one book, in the order of their names. */
async function photoBook(files) {
  const photos = [...files].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })), sizes = []; let marks = ''; for (const f of photos) { const size = await photoSize(f); if (!size) throw new Error(`${f.name} could not be opened as a picture. Save it as JPEG and add it again.`); sizes.push(size); marks += await markOf(await f.arrayBuffer()); }
  // A photo is looked at in two parts when it holds more detail than one picture can carry.
  const { moved, ...seen } = asLooked(photos.map((_, i) => ({ n: i + 1, t: '' })), sizes.map(([w, h]) => (w * h > 2.4e6 ? [w, h] : [w / 9, h / 9])), photos.map((_, i) => i + 1), (n, part) => photoPicture(photos[n - 1], part));
  return { kind: 'photos', style: 'pdf', title: '', author: '', mark: await markOf(new TextEncoder().encode(marks)), ...seen, broken: [], pictures: [], unseen: 0 };
}
