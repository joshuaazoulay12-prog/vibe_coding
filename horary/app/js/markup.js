// Plain text out of the markup of web pages, e-books and Word documents: every word in its order, with page numbers and headings
// where the file marks them. Works on the text alone, so it runs the same in the browser and in the tests.
const NAMES = '160:nbsp,iexcl,cent,pound,curren,yen,brvbar,sect,uml,copy,ordf,laquo,not,shy,reg,macr,deg,plusmn,sup2,sup3,acute,micro,para,middot,cedil,sup1,ordm,raquo,frac14,frac12,frac34,iquest,Agrave,Aacute,Acirc,Atilde,Auml,Aring,AElig,Ccedil,Egrave,Eacute,Ecirc,Euml,Igrave,Iacute,Icirc,Iuml,ETH,Ntilde,Ograve,Oacute,Ocirc,Otilde,Ouml,times,Oslash,Ugrave,Uacute,Ucirc,Uuml,Yacute,THORN,szlig,agrave,aacute,acirc,atilde,auml,aring,aelig,ccedil,egrave,eacute,ecirc,euml,igrave,iacute,icirc,iuml,eth,ntilde,ograve,oacute,ocirc,otilde,ouml,divide,oslash,ugrave,uacute,ucirc,uuml,yacute,thorn,yuml 338:OElig,oelig 352:Scaron,scaron 376:Yuml 402:fnof 710:circ 732:tilde 913:Alpha,Beta,Gamma,Delta,Epsilon,Zeta,Eta,Theta,Iota,Kappa,Lambda,Mu,Nu,Xi,Omicron,Pi,Rho 931:Sigma,Tau,Upsilon,Phi,Chi,Psi,Omega 945:alpha,beta,gamma,delta,epsilon,zeta,eta,theta,iota,kappa,lambda,mu,nu,xi,omicron,pi,rho,sigmaf,sigma,tau,upsilon,phi,chi,psi,omega 977:thetasym,upsih 982:piv 8194:ensp,emsp 8201:thinsp 8204:zwnj,zwj,lrm,rlm 8211:ndash,mdash 8216:lsquo,rsquo,sbquo 8220:ldquo,rdquo,bdquo 8224:dagger,Dagger,bull 8230:hellip 8240:permil 8242:prime,Prime 8249:lsaquo,rsaquo 8254:oline 8260:frasl 8364:euro 8465:image 8472:weierp 8476:real 8482:trade 8501:alefsym 8592:larr,uarr,rarr,darr,harr 8629:crarr 8656:lArr,uArr,rArr,dArr,hArr 8704:forall 8706:part,exist 8709:empty 8711:nabla,isin,notin 8715:ni 8719:prod 8721:sum,minus 8727:lowast 8730:radic 8733:prop,infin 8736:ang 8743:and,or,cap,cup,int 8756:there4 8764:sim 8773:cong 8776:asymp 8800:ne,equiv 8804:le,ge 8834:sub,sup,nsub 8838:sube,supe 8853:oplus 8855:otimes 8869:perp 8901:sdot 8968:lceil,rceil,lfloor,rfloor 9001:lang,rang 9674:loz 9824:spades 9827:clubs 9829:hearts,diams';
const named = new Map([['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', '\u2019']]); for (const run of NAMES.split(' ')) { const [from, names] = run.split(':'); names.split(',').forEach((name, i) => named.set(name, String.fromCodePoint(Number(from) + i))); }
const point = (n) => { try { return n > 0 ? String.fromCodePoint(n) : ''; } catch { return ''; } };
export const decode = (t) => t.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,31}));?/g, (all, dec, hex, name) => (dec ? point(Number(dec)) : hex ? point(parseInt(hex, 16)) : named.get(name) ?? all));

export const local = (name) => name.replace(/^.*:/, '');
const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([A-Za-z_][\w:.-]*)((?:[\s/](?:"[^"]*"|'[^']*'|[^'">])*)?)>|[^<]+|</g;
export function attributes(text) { const out = {}; for (const m of text.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) out[m[1]] ??= decode(m[2] ?? m[3] ?? m[4]); return out; }
/** Walks through markup: on.open(name, attributes, closed), on.close(name), on.text(text). Names come in small letters. */
export function walk(markup, on) {
  for (const m of markup.matchAll(TOKEN)) {
    if (m[3]) { const name = m[3].toLowerCase(), closed = /\/\s*$/.test(m[4]); if (m[2]) on.close?.(name); else on.open?.(name, () => attributes(m[4]), closed); } else if (m[1] !== undefined) on.text?.(m[1]); else if (m[0][0] !== '<' || m[0] === '<') on.text?.(decode(m[0]));
  }
}

const BLOCK = new Set('address article aside blockquote body caption center dd details dialog dir div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main menu nav ol p pre section summary table tbody tfoot thead tr ul text'.split(' ')), HIDDEN = new Set(['head', 'script', 'style', 'template']), SINGLE = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
/**
 * The text of a web page or a chapter of an e-book: [{ label, text, heading, heads }], one entry for each printed page the file marks,
 * the first without a label. `heads` are the headings on it. `marks` maps the ids of page anchors to page numbers, from the list of pages an e-book may carry.
 */
export function pageTexts(markup, marks = new Map(), picture = () => '') {
  const out = [{ label: null, text: '', heading: '', heads: [] }]; let now = out[0], hidden = 0, raised = null, raiser = '', title = null, skip = null, heading = ''; const rows = [], put = (t) => { if (raised !== null) raised += t; else now.text += t; if (title !== null) title += t; }, line = () => { if (now.text && !now.text.endsWith('\n')) now.text += '\n'; };
  walk(markup, {
    open(name, read, closed) {
      if (skip) { if (name === skip.name && !closed && !SINGLE.has(name)) skip.depth++; return; } if (HIDDEN.has(name)) { if (!closed) hidden++; return; } if (hidden) return; const a = read(), type = `${a['epub:type'] ?? ''} ${a.role ?? ''}`, given = (a.id && marks.get(a.id)) || (a.name && marks.get(a.name)) || undefined;
      if (/pagebreak/.test(type) || given !== undefined) {
        const label = given ?? ((a.title || a['aria-label'] || '').match(/[0-9]+|\b[ivxlc]+\b/i)?.[0] ?? a.id?.match(/([0-9]+|[ivxlc]+)$/i)?.[1] ?? ''); now = { label: label.toLowerCase(), text: '', heading, heads: [] }; out.push(now); if (/pagebreak/.test(type)) { if (!closed && !SINGLE.has(name)) skip = { name, depth: 1, text: '' }; return; }
      }
      if (name === 'br' || BLOCK.has(name)) line(); if (name === 'tr' && !closed) rows.push({ page: now, from: now.text.length, cells: [] }); else if ((name === 'td' || name === 'th') && rows.length) rows.at(-1).cells.push(now.text.length); if (raised === null && !closed && (name === 'sup' || /noteref/.test(type))) { raised = ''; raiser = name; } if (/^h[1-3]$/.test(name) && !closed) title = ''; if (name === 'img' || local(name) === 'image') { const alt = (a.alt ?? '').trim(); put(`${alt.length > 3 && !/\.(jpe?g|png|gif|svg)$/i.test(alt) ? ` [Picture: ${alt}]` : ''}${picture(a.src ?? a['xlink:href'] ?? a.href ?? '')} `); }
    },
    close(name) {
      if (skip) { if (name === skip.name && --skip.depth === 0) { const t = skip.text; skip = null; if (t.trim().length > 12) put(t); } return; } if (HIDDEN.has(name)) { hidden = Math.max(0, hidden - 1); return; } if (hidden) return;
      if (raised !== null && BLOCK.has(name)) { now.text += raised; raised = null; } // a raised part that was never closed
      // A raised number is a note's number and is set apart, or it would run into the word before it. Raised letters belong to the word.
      if (name === raiser && raised !== null) { const t = raised; raised = null; now.text += /^\s*\d{1,3}\s*$/.test(t) && /[\p{L}\p{P}]\s*$/u.test(now.text) ? ` [${t.trim()}]` : t; if (title !== null) title += t; }
      if (/^h[1-3]$/.test(name) && title !== null) { heading = title.replace(/\s+/g, ' ').trim().slice(0, 120) || heading; title = null; now.heading ||= heading; if (heading) now.heads.push(heading); } if (name === 'tr' && rows.length) closeRow(rows.pop(), now); if (BLOCK.has(name)) line();
    },
    text(t) { const words = t.replace(/\u00AD/g, '').replace(/[\r\n]+/g, ' '); if (skip) skip.text += words; else if (!hidden) put(words); },
  });
  if (raised) now.text += raised; if (skip && skip.text.trim().length > 12) now.text += skip.text;
  return out.map((x) => ({ ...x, text: tidyLines(x.text) }));
}
/** A row of a table becomes one line, with | between its cells, unless a cell holds whole paragraphs. `row` knows where the row and its cells begin in the page's text. */
function closeRow({ page, from, cells }, now) {
  if (page !== now || !cells.length) return; const parts = cells.map((at, i) => now.text.slice(at, cells[i + 1])), short = parts.map((t) => t.replace(/\s+/g, ' ').trim()), whole = short.every((t) => t.length < 240);
  now.text = `${now.text.slice(0, from)}${whole ? short.join(' | ') : parts.map((t) => t.trim()).filter(Boolean).join('\n')}\n`;
}
const tidyLines = (t) => t.replace(/[ \t\u00A0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();

/** The text of a Word document, page by page as Word last laid it out: [{ text, heading, heads }]. Notes stand at the foot of the page that refers to them. `headings` holds the names of the styles that make a heading. */
export function wordPages(xml, { footnotes = '', endnotes = '', picture = () => '', headings = new Set() } = {}) {
  const notes = { footnotereference: noteTexts(footnotes, 'w:footnote'), endnotereference: noteTexts(endnotes, 'w:endnote') }, out = []; let now, inside = false, skip = 0, style = '', para = '', heading = '', feet = [], number = 0; const rows = [];
  const begin = () => { now = { text: '', heading, heads: [] }; out.push(now); feet = []; }, end = () => { if (feet.length) now.text += `\n${feet.join('\n')}`; }; begin();
  const turn = () => { if (now.text.trim() || para.trim()) { if (para) { now.text += para; para = ''; } end(); begin(); } };
  walk(xml, {
    open(name, read, closed) {
      if (name === 'mc:fallback') { if (!closed) skip++; return; } if (skip) return;
      if (name === 'w:t') inside = !closed; else if (name === 'w:tab') para += ' '; else if (name === 'w:cr') para += '\n'; else if (name === 'w:nobreakhyphen') para += '-'; else if (name === 'w:br') { if (read()['w:type'] === 'page') turn(); else para += '\n'; } else if (name === 'w:lastrenderedpagebreak') turn(); else if (name === 'w:pstyle') style = read()['w:val'] ?? ''; else if (name === 'w:tr' && !closed) rows.push({ page: now, from: now.text.length, cells: [] }); else if (name === 'w:tc' && rows.length) rows.at(-1).cells.push(now.text.length); else if (name === 'a:blip' || name === 'v:imagedata') { const a = read(); para += picture(a['r:embed'] ?? a['r:id'] ?? ''); }
      else if (name === 'w:footnotereference' || name === 'w:endnotereference') { const t = notes[name.slice(2)].get(read()['w:id']); if (t) { para += ` [${++number}]`; feet.push(`[${number}] ${t}`); } }
    },
    close(name) {
      if (name === 'mc:fallback') { skip = Math.max(0, skip - 1); return; } if (skip) return;
      if (name === 'w:t') inside = false; else if (name === 'w:tr' && rows.length) closeRow(rows.pop(), now); else if (name === 'w:p') { if ((headings.has(style) || /^(heading|title)\s*[1-3]?$/i.test(style)) && para.trim()) { heading = para.replace(/\s+/g, ' ').trim().slice(0, 120); now.heading ||= heading; now.heads.push(heading); } now.text += `${para}\n`; para = ''; style = ''; }
    },
    text(t) { if (inside && !skip) para += t; },
  });
  if (para) now.text += para; end(); return out.map((x) => ({ ...x, text: tidyLines(x.text) }));
}
function noteTexts(xml, tag) {
  const out = new Map(); let id = null, inside = false, t = '';
  walk(xml, { open(name, read, closed) { if (name === tag && !closed) { const a = read(); id = a['w:type'] ? null : a['w:id']; t = ''; } else if (name === 'w:t') inside = !closed; else if (name === 'w:tab') t += ' '; }, close(name) { if (name === tag) { if (id !== null && t.trim()) out.set(id, t.replace(/\s+/g, ' ').trim()); id = null; } else if (name === 'w:t') inside = false; else if (name === 'w:p') t += ' '; }, text(x) { if (inside) t += x; } }); return out;
}
