// A last day written into the question: "by June 30th", "within the next 6 weeks", "still be here on September 1st".
// It is only a first reading. The form shows the date it found, and the person can change or clear it.
import { topicById } from './topics.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', DAY = '(\\d{1,2})(?:st|nd|rd|th)?', YEAR = '(?:,? (?:of )?(\\d{4}))?';
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, couple: 2, eighteen: 18 };
const NUMBER = `(\\d{1,3}|${Object.keys(COUNT).join('|')})`, UNIT = '(day|week|fortnight|month|year)s?';
/**
 * Whether a last day means anything for this kind: only where one event is asked for that may come in time or too late. A match, an
 * exam or a journey takes place on its day, and a job that is kept until June is not an event of June.
 */
export const takesDeadline = (topic) => !!topic && ['union', 'property', 'leave', 'lost', 'release', 'survive'].includes(topic.mode) && topic.id !== 'study';

const days = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000, iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10), lastOf = (y, m) => days(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - 1;
const real = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
/** Gregorian Easter Sunday (the anonymous algorithm printed by Meeus, Astronomical Algorithms, chapter 8). */
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), k = (19 * a + b - Math.floor(b / 4) - g + 15) % 30, i = Math.floor(c / 4), l = (32 + 2 * e + 2 * i - k - (c % 4)) % 7, m = Math.floor((a + 11 * k + 22 * l) / 451), n = k + l - 7 * m + 114; return days(y, Math.floor(n / 31), (n % 31) + 1); }

/**
 * The last day that counts, or null. `asked` is the local date of the question: { year, month, day }.
 * Returns { date: 'YYYY-MM-DD', words } with the words it was read from.
 */
export function deadlineIn(question, topicId, asked) {
  if (!takesDeadline(topicById(topicId))) return null; const text = String(question).replace(/[\u2018\u2019\u02BC`]/g, "'").replace(/\s+/g, ' '), { year, month, day } = asked, today = days(year, month, day), all = [];
  // "The job I applied for in March" looks back, and so does "since May".
  const past = (at) => /\b(?:after|since|from|ago|last|past)(?: the)? $/i.test(text.slice(0, at)) || /\b(?:i|we|he|she|they|that|which|who) (?:already |just |had |have |has |was |were )?(?:\w{2,}ed|went|saw|met|had|took|gave|sent|made|bought|lost|left|said|told|got|did|was|were|began|wrote|spoke)\b[^,.?!]*$/i.test(text.slice(0, at));
  const add = (m, n, { weak = false } = {}) => { if (n === null || past(m.index)) return; const lead = text.slice(0, m.index).match(/\b(by|before|until|till|on|in|at|during|within|as of|no later than|not later than|up to|through)(?: the)? $/i)?.[1].toLowerCase() ?? ''; if (weak && !lead) return; all.push({ n: lead === 'before' ? n - 1 : n, words: `${lead ? `${lead} ` : ''}${m[0].trim()}`, at: m.index }); };
  const scan = (re, f) => { for (const m of text.matchAll(new RegExp(`\\b${re}`, 'gi'))) f(m); };
  const monthOf = (word) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1, dated = (y, m, d) => { if (y) return real(y, m, d) ? days(y, m, d) : null; const n = real(year, m, d) ? days(year, m, d) : null; return n !== null && n >= today ? n : real(year + 1, m, d) ? days(year + 1, m, d) : null; };
  const span = (count, unit) => { const k = COUNT[count.toLowerCase()] ?? Number(count), u = unit.toLowerCase(); if (u === 'day') return today + k; if (u === 'week') return today + 7 * k; if (u === 'fortnight') return today + 14 * k; const m = month - 1 + (u === 'year' ? 12 * k : k), y = year + Math.floor(m / 12), mm = (m % 12) + 1; return Math.min(days(y, mm, 1) + day - 1, lastOf(y, mm)); };

  scan(`(?:within|in|over|during)(?: the)?(?: (?:next|coming|following))? ${NUMBER}(?: more)?(?: of)? ${UNIT}(?:' time)?\\b(?! ago)`, (m) => add(m, span(m[1], m[2])));
  scan(`(?:in )?(?:less than|under|no more than) ${NUMBER} ${UNIT}\\b`, (m) => add(m, span(m[1], m[2]))); scan(`(?:next|coming) ${NUMBER} ${UNIT}\\b`, (m) => add(m, span(m[1], m[2]))); scan(`${NUMBER} ${UNIT} from (?:now|today)\\b`, (m) => add(m, span(m[1], m[2])));
  scan('(\\d{4})-(\\d\\d)-(\\d\\d)\\b', (m) => add(m, real(+m[1], +m[2], +m[3]) ? days(+m[1], +m[2], +m[3]) : null));
  // 3/31/2027 is plain; 3/4/2027 could be March or April, so it is left alone.
  scan('(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4})\\b', (m) => { const a = +m[1], b = +m[2]; if (a > 12 || a === b) add(m, dated(+m[3], b, a)); else if (b > 12) add(m, dated(+m[3], a, b)); });
  scan(`${MONTH} (?:the )?${DAY}(?!\\d)(?:${YEAR})\\b`, (m) => add(m, dated(m[3] ? +m[3] : 0, monthOf(m[1]), +m[2]))); scan(`(?:the )?${DAY}(?: of)? ${MONTH}${YEAR}\\b`, (m) => add(m, dated(m[3] ? +m[3] : 0, monthOf(m[2]), +m[1])));
  // A month alone: its last day. "Before March" ends with February.
  const months = (m, word, y) => { const mm = monthOf(word), yy = y ? +y : lastOf(year, mm) >= today ? year : year + 1, first = /\bbefore $/i.test(text.slice(0, m.index)); add(m, first ? days(yy, mm, 1) : lastOf(yy, mm), { weak: true }); };
  scan(`(?:the )?end of ${MONTH}${YEAR}\\b`, (m) => add(m, lastOf(m[2] ? +m[2] : lastOf(year, monthOf(m[1])) >= today ? year : year + 1, monthOf(m[1])))); scan(`(?:next |this )?${MONTH}(?! (?:the )?\\d{1,2}(?:st|nd|rd|th)?\\b(?!\\d))${YEAR}\\b`, (m) => { if (!/^may$/i.test(m[0]) || m.index > 0) months(m, m[1], m[2]); });
  scan('(?:the )?end of (?:the |this )?(week|month|year)\\b', (m) => add(m, { week: today + ((7 - new Date(today * 86400000).getUTCDay()) % 7), month: lastOf(year, month), year: lastOf(year, 12) }[m[1].toLowerCase()]));
  scan('(this|next) (week|weekend|month|year)\\b', (m) => { const next = m[1].toLowerCase() === 'next', sunday = today + ((7 - new Date(today * 86400000).getUTCDay()) % 7), u = m[2].toLowerCase(); add(m, u === 'month' ? (next ? lastOf(month === 12 ? year + 1 : year, (month % 12) + 1) : lastOf(year, month)) : u === 'year' ? lastOf(year + (next ? 1 : 0), 12) : sunday + (next ? 7 : 0)); });
  scan('(?:the )?end of (?:the year )?(2[01]\\d\\d)\\b', (m) => add(m, lastOf(+m[1], 12)));
  scan('(?:year )?(20\\d\\d|21\\d\\d)\\b(?![-/.]\\d)', (m) => { if (!/[\d/.-]$|(?:st|nd|rd|th),? $|\d,? $|\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)\w*\.?,? $/i.test(text.slice(0, m.index))) { const first = /\bbefore $/i.test(text.slice(0, m.index)); add(m, first ? days(+m[1], 1, 1) : lastOf(+m[1], 12), { weak: true }); } });
  scan("(today|tonight|tomorrow|christmas(?: day| eve)?|new year(?:'s)?(?: day| eve)?|valentine's(?: day)?|easter|halloween)\\b", (m) => { const w = m[1].toLowerCase(), fixed = (mm, d) => dated(0, mm, d); add(m, w === 'tomorrow' ? today + 1 : w.startsWith('to') ? today : w === 'christmas eve' ? fixed(12, 24) : w.startsWith('christmas') ? fixed(12, 25) : /new year's eve/.test(w) ? fixed(12, 31) : w.startsWith('new') ? fixed(1, 1) : w.startsWith('val') ? fixed(2, 14) : w === 'halloween' ? fixed(10, 31) : easter(year) >= today ? easter(year) : easter(year + 1)); });
  scan(`(this |next )?(${DAYS.join('|')})\\b`, (m) => { const lead = /\b(?:by|before|until|till) $/i.test(text.slice(0, m.index)); if (!m[1] && !lead) return; const gap = (DAYS.indexOf(m[2].toLowerCase()) - new Date(today * 86400000).getUTCDay() + 7) % 7 || 7; add(m, today + gap + (/^next/i.test(m[1] ?? '') && gap < 7 ? 7 : 0)); });

  // The latest one named is the last day; one that has already gone by sets no limit.
  const best = all.filter((x) => x.n >= today).sort((a, b) => b.n - a.n || b.words.length - a.words.length)[0]; return best ? { date: iso(best.n), words: best.words } : null;
}

/** Days from the moment of the question to the end of a last day, by the clock used for the question. */
export function daysUntil(date, jd, offsetMinutes = 0) { return Date.parse(`${date}T23:59:59Z`) / 86400000 - offsetMinutes / 1440 + 2440587.5 - jd; }
/** The same context with another last day, or with none. `by` says who set it: you, claude or words. */
export function withDeadline({ limit, limitDays, limitBy, ...ctx }, date, by, jd, offsetMinutes) { return date ? { ...ctx, limit: date, limitBy: by, limitDays: Math.round(daysUntil(date, jd, offsetMinutes) * 100) / 100 } : ctx; }
/** The last day of a saved chart. Charts from before it was kept as a date only have the number of days. */
export const deadlineOf = (record) => (record.ctx.limitDays ? record.ctx.limit ?? new Date((record.moment.jd + record.ctx.limitDays - 2440587.5) * 86400000 - 3600000 + (record.offset ?? 0) * 60000).toISOString().slice(0, 10) : null);
