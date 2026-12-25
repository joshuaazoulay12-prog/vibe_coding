// What Claude may look up by itself while it answers a further question about a chart: any page of the books, a search through all of
// them, the sky and the houses at another moment, and the person's earlier charts. Everything stays on this page; nothing is sent
// anywhere but to Claude, and nothing can be changed.
import { castChart, formatPosition } from './chart.js';
import { indexPages, locate, pageName } from './library.js';
import { happenedWords, saidWords } from './memory.js';
import { toJulianDay } from './time.js';
import { CLASSICAL, OUTER, SIGNS } from './tables.js';

const plain = (t) => String(t ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase(), wordsOf = (t) => plain(t).match(/[\p{L}\p{N}]{2,}/gu) ?? [];
const text = (v, n = 200) => String(v ?? '').trim().slice(0, n);

/** Pages that hold the words, the best first: rare words and words close together count for more. */
export function searchPages(shelf, query, most = 8) {
  const want = [...new Set(wordsOf(query))].slice(0, 12); if (!want.length) return []; const all = shelf.flatMap(({ book, parts }) => parts.flat().map((page) => ({ book, page, low: plain(page.t) }))), seen = new Map(want.map((w) => [w, all.filter((x) => x.low.includes(w)).length])), phrase = wordsOf(query).join(' ');
  return all.map((x) => {
    const has = want.filter((w) => x.low.includes(w)); if (!has.length) return null; let score = has.reduce((s, w) => s + Math.log((all.length + 1) / (seen.get(w) + 0.5)), 0) * (has.length / want.length); if (want.length > 1 && x.low.replace(/[^\p{L}\p{N}]+/gu, ' ').includes(phrase)) score *= 2;
    const at = has.map((w) => x.low.indexOf(w)).sort((a, b) => a - b), rare = [...has].sort((a, b) => seen.get(a) - seen.get(b))[0], mid = x.low.indexOf(rare), from = Math.max(0, mid - 220); return { ...x, score, near: at, excerpt: x.page.t.slice(from, from + 520).replace(/\s+/g, ' ').trim() };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, most);
}
/** A book by its short name, title or author. */
const bookBy = (shelf, name) => { const w = plain(name); return shelf.find((x) => plain(x.book.short) === w) ?? shelf.find((x) => [x.book.short, x.book.title, x.book.author].some((t) => t && (plain(t).includes(w) || w.includes(plain(t))))); };

/** The tools for one question. `heard` collects what was opened, so the page can show where an answer comes from. */
export function chartTools({ shelf, eph, record, charts, heard = [] }) {
  const note = (what) => { heard.push(what); }, zone = record.clock, names = shelf.map((x) => x.book.short).join(', ');
  const tools = [
    {
      name: 'search_books', description: `Searches the full text of every book on the person's shelf (${names}) and returns up to 8 pages with an excerpt around the rarest word. Use old spellings and other words for the same thing when the first try finds little.`.slice(0, 1000),
      inputSchema: { type: 'object', properties: { words: { type: 'string', description: 'The words to look for, two to six of them' } }, required: ['words'] },
      execute({ words }) { const hits = searchPages(shelf, text(words)); note({ kind: 'search', words: text(words), found: hits.length }); if (!hits.length) return 'No page holds these words.'; return hits.map((h) => ({ book: h.book.short, page: pageName(h.book, h.page), excerpt: h.excerpt })); },
    },
    {
      name: 'open_page', description: 'Returns the whole text of a page of one book, and of the next page when asked. Give the page as search_books names it or as it is printed.',
      inputSchema: { type: 'object', properties: { book: { type: 'string', description: `One of: ${names}` }, page: { type: 'string' }, next: { type: 'boolean', description: 'Also the page after it' } }, required: ['book', 'page'] },
      execute({ book, page, next }) {
        const found = bookBy(shelf, text(book)); if (!found) throw new Error(`No such book. The shelf holds: ${names}.`); const pages = found.parts.flat(), want = text(page).replace(/^(?:p\.?|page)\s*/i, ''), i = pages.findIndex((p) => pageName(found.book, p) === want), k = i >= 0 ? i : pages.findIndex((p) => String(p.p ?? p.n) === want.replace(/\D/g, '')); if (k < 0) throw new Error(`There is no page ${want} in ${found.book.short}.`);
        const some = pages.slice(k, k + (next === true ? 2 : 1)); for (const p of some) note({ kind: 'page', book: found.book.id, page: p.n, cite: `${found.book.short} ${pageName(found.book, p)}` }); return some.map((p) => `[${found.book.title}, page ${pageName(found.book, p)}]\n${p.t}`).join('\n\n').slice(0, 30000);
      },
    },
    {
      name: 'sky_at', description: `Calculates the planets, nodes and house cusps with the Swiss Ephemeris for another date and time at the place of this chart (time zone ${typeof zone === 'string' ? zone : 'as in the chart'}). Tropical zodiac, Regiomontanus houses. Use it for questions about later dates.`,
      inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' }, time: { type: 'string', description: 'HH:MM or HH:MM:SS, 24-hour; noon when left out' } }, required: ['date'] },
      execute({ date, time }) {
        const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text(date)), t = /^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(text(time)) ?? [0, 12, 0, 0]; if (!d) throw new Error('Give the date as YYYY-MM-DD.'); const wall = { year: +d[1], month: +d[2], day: +d[3], hour: +t[1], minute: +t[2], second: +(t[3] ?? 0) };
        if (wall.month < 1 || wall.month > 12 || wall.day < 1 || wall.day > 31 || wall.hour > 23 || wall.minute > 59) throw new Error('This is no date or time.'); const { jd } = toJulianDay(eph, wall, typeof zone === 'string' && zone.includes('/') ? { mode: 'zone', zone } : { mode: 'offset', offset: record.offset ?? 0 }), c = castChart(eph, { jd, lat: record.moment.lat, lon: record.moment.lon }); note({ kind: 'sky', date: d[0] });
        return [...[...CLASSICAL, ...OUTER].map((p) => { const x = c.planets[p]; return `${p}: ${formatPosition(x.lon, true)}, house ${x.house}${x.retrograde ? ', retrograde' : ''}${x.combust ? ', combust' : ''}${x.own?.length ? `, own ${x.own.join(' and ')}` : ''}`; }), `North Node: ${formatPosition(c.nodes.NorthNode.lon, true)}`, `Ascendant: ${formatPosition(c.asc, true)}. Midheaven: ${formatPosition(c.mc, true)}`, `Cusps: ${Object.keys(c.houses).map((h) => `${h} ${formatPosition(c.cusps[h], false)}`).join(', ')}`].join('\n');
      },
    },
    {
      name: 'earlier_charts', description: 'Lists the person\u2019s other charts with the question, the judgement, what really happened and the lesson. Words are optional: without them the latest come.',
      inputSchema: { type: 'object', properties: { words: { type: 'string' } } },
      execute({ words }) { const want = wordsOf(text(words)), rows = charts.filter((r) => r.id !== record.id && !r.aside).map((r) => ({ r, hit: want.filter((w) => plain(`${r.question} ${r.story ?? ''} ${r.lesson ?? ''} ${r.background ?? ''}`).includes(w)).length })).filter((x) => !want.length || x.hit).sort((a, b) => b.hit - a.hit || String(b.r.made).localeCompare(String(a.r.made))).slice(0, 12); note({ kind: 'charts', found: rows.length }); return rows.length ? rows.map(({ r }) => ({ question: text(r.question, 240), asked: r.whenText, judged: `${saidWords(r)}, ${r.confidence} of 100`, outcome: r.actual ? `${r.outcome}: ${happenedWords(r)}` : 'not known yet', lesson: text(r.lesson, 400) })) : 'No other chart matches.'; },
    },
  ];
  // A slip while looking something up goes back to Claude as a message and never ends the answer.
  return tools;
}
/** Passages in an answer that stand on a page of the books word for word: [{ quote, cite, page, book }]. */
export function quotedPages(shelf, answer) {
  const quotes = [...String(answer ?? '').matchAll(/[\u201C"]([^\u201C\u201D"]{25,600})[\u201D"]/g)].map((m) => m[1]); if (!quotes.length) return [];
  const out = []; for (const { book, parts } of shelf) { const index = indexPages(parts.flat()); for (const q of quotes) { const hit = locate(index, q); if (hit && !out.some((x) => x.quote === hit.text)) out.push({ quote: hit.text, book: book.id, page: hit.page.n, cite: `${book.short} ${pageName(book, hit.page)}` }); } } return out;
}
export { SIGNS };
