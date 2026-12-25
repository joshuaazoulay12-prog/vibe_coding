// PDF files: the text of every page, which pages need to be looked at as pictures, where drawings and charts stand on them, and the
// page numbers printed in the book.
import { tidy } from './library.js';
import { stopped } from './asking.js';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/';
const SCANNED = 40; // fewer letters than this on a page means it is a picture, or blank
/** Claude is shown pictures of about 1.2 million points, so nothing is gained by larger ones. */
export const POINTS = 1.4e6;
let lib = null;

export async function openPdf(data, base = PDFJS) {
  lib = await import(`${base}legacy/build/pdf.min.mjs`); lib.GlobalWorkerOptions.workerSrc = `${base}legacy/build/pdf.worker.min.mjs`;
  // Scans often hold their pages as JPEG 2000, JBIG2 or fax pictures. claude.ai lets a page load scripts from there and nothing else, so the decoders come as scripts.
  try { return await lib.getDocument({ data, wasmUrl: `${base}wasm/`, useWasm: false }).promise; } catch (e) { throw new Error(e?.name === 'PasswordException' ? 'This PDF is locked with a password. Save an unlocked copy and add that.' : `This PDF could not be opened (${e?.message ?? 'unknown reason'}).`); }
}
const pageText = (content) => { let t = ''; for (const i of content.items) { t += i.str ?? ''; if (i.hasEOL) t += '\n'; } return tidy(t); };

/** Is this the text of a faulty font table: signs from nowhere, or hardly any letters? Such a page has to be read from its picture. */
export function broken(t) {
  const all = t.replace(/\s/g, ''); if (all.length < 200) return false; const odd = (all.match(/[\uE000-\uF8FF\uFFFD\u0000-\u001F\u0080-\u009F]/g) ?? []).length, plain = (all.match(/[\p{L}\p{N}]/gu) ?? []).length;
  return odd > all.length * 0.015 || plain < all.length * 0.6;
}

const by = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const around = (m, [x0, y0, x1, y1]) => { const xs = [], ys = []; for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) { xs.push(m[0] * x + m[2] * y + m[4]); ys.push(m[1] * x + m[3] * y + m[5]); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
/** The one stretch of a page that holds its pictures and drawings, in the page's own measure, or null. `ops` is pdf.js's list of drawing steps. */
export function drawnOn(ops, OPS, view) {
  const whole = area(view), stack = [], boxes = [], lines = []; let m = [1, 0, 0, 1, 0, 0]; const clip = (b) => [Math.max(b[0], view[0]), Math.max(b[1], view[1]), Math.min(b[2], view[2]), Math.min(b[3], view[3])];
  ops.fnArray.forEach((f, i) => {
    const a = ops.argsArray[i]; if (f === OPS.save) stack.push(m); else if (f === OPS.restore) m = stack.pop() ?? m; else if (f === OPS.transform) m = by(m, a); else if (f === OPS.paintFormXObjectBegin) { stack.push(m); if (a?.[0]) m = by(m, a[0]); } else if (f === OPS.paintFormXObjectEnd) m = stack.pop() ?? m;
    else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject) boxes.push(clip(around(m, [0, 0, 1, 1]))); else if (f === OPS.constructPath && a?.[2]?.length === 4 && Number.isFinite(a[2][0])) { const b = clip(around(m, a[2])); if (area(b) < whole * 0.9) lines.push(b); }
  });
  if (lines.length >= 12) boxes.push(...lines); if (!boxes.length) return null; const all = boxes.reduce(join), wide = view[2] - view[0];
  return area(all) >= whole * 0.045 && all[2] - all[0] > wide * 0.13 && all[3] - all[1] > wide * 0.1 ? all : null;
}

/** { pages, scanned, broken, drawings, title, author, labels }: pages without text, pages with useless text, and [{ n, box }] for pages with pictures. */
export async function readPdf(pdf, { onProgress, signal, OPS = lib?.OPS } = {}) {
  const pages = [], scanned = [], bad = [], drawings = [], sizes = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    if (signal?.aborted) throw stopped(); const page = await pdf.getPage(n), t = pageText(await page.getTextContent()), view = page.view; sizes.push([view[2] - view[0], view[3] - view[1], page.rotate ?? 0]); pages.push({ n, t });
    if (t.replace(/\s/g, '').length < SCANNED) scanned.push(n); else if (broken(t)) bad.push(n); else if (OPS) { const box = await page.getOperatorList().then((ops) => drawnOn(ops, OPS, view), () => null); if (box && area(box) < area(view) * 0.85) drawings.push({ n, box }); }
    page.cleanup(); onProgress?.(n, pdf.numPages);
  }
  const info = (await pdf.getMetadata().catch(() => null))?.info ?? {}, labels = await pdf.getPageLabels?.().catch(() => null);
  return { pages: withNumbers(pages, labels), scanned, broken: bad, drawings, sizes, title: tidy(String(info.Title ?? '')), author: tidy(String(info.Author ?? '')) };
}

const roman = /^[ivxlc]+$/;
/**
 * The numbers printed in the book, where they can be told: a number in the first or the last lines of the pages that runs on with
 * them, or else the labels the file gives its pages. Pages get `p`, or `s` for a number such as xii.
 */
export function withNumbers(pages, labels = null) {
  const seen = pages.map((x) => { const L = x.t.split('\n').filter((l) => l.trim()), ends = [...L.slice(0, 2), ...L.slice(-2)].filter((l) => l.length < 90); return new Set(ends.flatMap((l) => [...l.matchAll(/(?:^|[^\d.,:\u00B0])(\d{1,4})(?![\d:\u00B0]|[.,]\d)/g)].map((m) => Number(m[1])))); });
  const own = byRuns(pages, seen), told = own.some((x) => x.p), given = labels?.length === pages.length && labels.some((l, i) => l && l !== String(i + 1)) ? labels.map((l) => String(l ?? '').trim().toLowerCase()) : null;
  if (!given) return own; return (told ? own : pages).map((x, i) => (x.p ? x : roman.test(given[i]) ? { ...x, s: given[i] } : !told && /^\d+$/.test(given[i]) && Number(given[i]) ? { ...x, p: Number(given[i]) } : x));
}
/**
 * Keeps a number only where it runs on with its neighbours, and fills in the pages between. `seen` holds the numbers found on each
 * page. A short run that goes back or jumps ahead of the long ones is chance: the numbers of houses, chapters or years.
 */
export function byRuns(pages, seen) {
  const votes = new Map(); seen.forEach((set, i) => { for (const p of set) { const d = p - i; votes.set(d, [...(votes.get(d) ?? []), i]); } });
  const runs = [], kept = []; for (const [d, at] of votes) { let run = [at[0]]; for (const i of [...at.slice(1), Infinity]) { if (i - run.at(-1) <= 6) run.push(i); else { if (run.length >= 4) runs.push({ d, from: run[0], to: run.at(-1), hits: run.length }); run = [i]; } } }
  for (const r of runs.sort((a, b) => b.hits - a.hits)) if (kept.every((k) => (r.to < k.from ? r.to + r.d < k.from + k.d : r.from > k.to && r.from + r.d > k.to + k.d) || (r.hits >= 25 && (r.to < k.from || r.from > k.to)))) kept.push(r);
  if (kept.reduce((n, k) => n + k.hits, 0) < pages.length * 0.35) return pages; // too few to be the numbers of the pages
  const out = pages.map(() => null), set = (i, d) => { if (i >= 0 && i < out.length && i + d > 0) out[i] ??= i + d; }; kept.sort((a, b) => a.from - b.from);
  for (const r of kept) for (let i = r.from; i <= r.to; i++) set(i, r.d); kept.forEach((r, k) => { const next = kept[k + 1]; if (next?.d === r.d) for (let i = r.to + 1; i < next.from; i++) set(i, r.d); });
  const first = kept[0], last = kept.at(-1); if (first) for (let i = first.from - 1; i >= 0 && first.from - i < 6; i--) set(i, first.d); if (last) for (let i = last.to + 1; i < last.to + 3; i++) set(i, last.d);
  return pages.map((x, i) => (out[i] ? { ...x, p: out[i] } : x));
}

// ---- Pictures of pages ----
/** How a page is shown to Claude: a scan of two facing pages as its halves, a large page in two overlapping parts, so that small print stays readable. Parts are [left, top, width, height] from 0 to 1. */
export function partsOfPage(width, height, large = 400000) {
  if (width > height * 1.2) return { spread: true, parts: [[0, 0, 0.51, 1], [0.49, 0, 0.51, 1]] };
  return { spread: false, parts: width * height > large ? [[0, 0, 1, 0.52], [0, 0.48, 1, 0.52]] : [[0, 0, 1, 1]] };
}
/** Is the whole canvas one colour? Then there is nothing on it to read. */
function bare(canvas) { const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; for (let i = 4; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) > 12 || Math.abs(d[i + 1] - d[1]) > 12 || Math.abs(d[i + 2] - d[2]) > 12) return false; return true; }
/** The canvas as a JPEG; `blank` on it says that nothing can be seen. */
const jpeg = (canvas) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(Object.assign(b, { blank: bare(canvas) })) : no(new Error('This page could not be drawn.'))), 'image/jpeg', 0.88));
/** A picture of a page or of one part of it: [left, top, width, height] from 0 to 1, or `box` in the page's own measure. */
export async function pagePicture(pdf, n, { part = [0, 0, 1, 1], box = null } = {}) {
  const page = await pdf.getPage(n), flat = page.getViewport({ scale: 1 }); let [x, y, w, h] = [part[0] * flat.width, part[1] * flat.height, part[2] * flat.width, part[3] * flat.height];
  if (box) { const [x0, y0, x1, y1] = around(flat.transform, box), pad = 14; x = Math.max(0, x0 - pad); y = Math.max(0, y0 - pad); w = Math.min(flat.width, x1 + pad) - x; h = Math.min(flat.height, y1 + pad) - y; }
  const scale = Math.min(6, Math.sqrt(POINTS / (w * h))), viewport = page.getViewport({ scale }), canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
  await page.render({ canvasContext: canvas.getContext('2d'), canvas, viewport, transform: [1, 0, 0, 1, -x * scale, -y * scale] }).promise; page.cleanup(); return jpeg(canvas);
}
/** The same for a photo of a page. */
export async function photoPicture(blob, part = [0, 0, 1, 1]) {
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => { throw new Error('One of the pictures could not be opened. Save it as JPEG and add it again.'); }), w = part[2] * img.width, h = part[3] * img.height, scale = Math.min(1, Math.sqrt(POINTS / (w * h))), canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale)); const pen = canvas.getContext('2d'); pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height); pen.drawImage(img, part[0] * img.width, part[1] * img.height, w, h, 0, 0, canvas.width, canvas.height); img.close?.(); return jpeg(canvas);
}
export const photoSize = async (blob) => { const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null), size = img ? [img.width, img.height] : null; img?.close?.(); return size; };
