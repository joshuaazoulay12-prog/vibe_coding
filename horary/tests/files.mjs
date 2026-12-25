// Invented files for the tests of the book reader: zip files, e-books and Word documents, put together here from invented text.
import { crc32, deflateRawSync } from 'node:zlib';

const enc = (v) => (typeof v === 'string' ? Buffer.from(v) : Buffer.from(v));
/** entries: { name: text or bytes }. `packed` deflates them, `locked` sets the password flag. */
export function zip(entries, { packed = true, locked = false } = {}) {
  const files = [], list = []; let at = 0;
  for (const [name, value] of Object.entries(entries)) {
    const raw = enc(value), body = packed ? deflateRawSync(raw) : raw, n = Buffer.from(name), head = Buffer.alloc(30), entry = Buffer.alloc(46), crc = crc32(raw), method = packed ? 8 : 0, flag = locked ? 1 : 0;
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(flag, 6); head.writeUInt16LE(method, 8); head.writeUInt32LE(crc, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(n.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(flag, 8); entry.writeUInt16LE(method, 10); entry.writeUInt32LE(crc, 16); entry.writeUInt32LE(body.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    files.push(head, n, body); list.push(entry, n); at += 30 + n.length + body.length;
  }
  const end = Buffer.alloc(22), dir = Buffer.concat(list); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length / 2, 8); end.writeUInt16LE(list.length / 2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16); return new Uint8Array(Buffer.concat([...files, dir, end]));
}
export const asFile = (bytes, name) => new File([bytes], name);

/** An e-book. chapters: [html]; `list` is a page list for its contents page: [[href, number]]; `more` adds files. */
export function epub({ title = 'The Lantern and the Ladder', author = 'Ada Farrow', chapters, list = null, more = {}, items = '' }) {
  const files = { mimetype: 'application/epub+zip', 'META-INF/container.xml': '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book%20one.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'.replace('%20', ' ') };
  files['OEBPS/book one.opf'] = `<?xml version="1.0"?><package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((_, i) => `<item id="c${i + 1}" href="text/part%20${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}${items}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i + 1}"/>`).join('')}</spine></package>`;
  files['OEBPS/nav.xhtml'] = `<html><body><nav epub:type="toc"><ol><li><a href="text/part%201.xhtml">Start</a></li></ol></nav>${list ? `<nav epub:type="page-list"><ol>${list.map(([href, n]) => `<li><a href="${href}">${n}</a></li>`).join('')}</ol></nav>` : ''}</body></html>`;
  chapters.forEach((c, i) => { files[`OEBPS/text/part ${i + 1}.xhtml`] = `<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Not to be read</title><style>p { color: red }</style></head><body>${c}</body></html>`; });
  return zip({ ...files, ...more });
}

/** A Word document. paragraphs: strings, or { style, text, page: true for a page break before it, note: text of a footnote }. */
export function docx(paragraphs, { title = 'Notes on Hours', author = 'Ben Oakley', more = {}, rels = '' } = {}) {
  const notes = [], xml = paragraphs.map((x) => { const p = typeof x === 'string' ? { text: x } : x; let run = `${p.page ? '<w:r><w:lastRenderedPageBreak/></w:r>' : ''}<w:r><w:t xml:space="preserve">${p.text}</w:t></w:r>`; if (p.note) { notes.push(p.note); run += `<w:r><w:footnoteReference w:id="${notes.length + 1}"/></w:r>`; } if (p.picture) run += `<w:r><w:drawing><a:blip r:embed="${p.picture}"/></w:drawing></w:r>`; return `<w:p>${p.style ? `<w:pPr><w:pStyle w:val="${p.style}"/></w:pPr>` : ''}${run}</w:p>`; }).join('');
  return zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': `<?xml version="1.0"?><w:document><w:body>${xml}</w:body></w:document>`, 'word/_rels/document.xml.rels': `<Relationships>${rels}</Relationships>`, 'docProps/core.xml': `<cp:coreProperties><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator></cp:coreProperties>`,
    ...(notes.length ? { 'word/footnotes.xml': `<w:footnotes><w:footnote w:type="separator" w:id="0"><w:p><w:r><w:t>line</w:t></w:r></w:p></w:footnote>${notes.map((t, i) => `<w:footnote w:id="${i + 2}"><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:footnote>`).join('')}</w:footnotes>` } : {}), ...more });
}
