// A chart and its reading as plain text, to save or send to someone.
import { judgedAs, outcomeWord, sidesOf, signed, verdictLine } from './pieces.js';
import { formatWhen, isSharp, whenAsked } from './time.js';
import { deadlineOf } from './deadline.js';
import { FIXED_WORDS } from './chart.js';
import { inUnits } from './voice.js';
import { SCHOOLS } from './schools.js';
import { bandWord } from './confidence.js';

const SURE = { clear: 'clearly shown', likely: 'likely', hint: 'only a hint' };
/** `opened` is what the desk opens for a chart, `sheet` its numbered facts as one text, `reading` the finished reading or a draft. */
export function asText({ record: r, result, describe }, sheet, reading, happened) {
  const L = [], line = (t = '') => L.push(t), head = (t) => { line(); line(t.toUpperCase()); }, v = reading?.verdict, notes = new Map((reading?.notes ?? []).map((n) => [n.id, n])), same = !!reading?.facts?.length && reading.facts.every((f) => sheet.includes(`${f.id} ${f.text}`)), cites = (x) => { const c = [...new Set([...(x.notes ?? []).map((id) => notes.get(id)?.cite).filter(Boolean), ...(same ? x.facts ?? [] : [])])]; return c.length ? ` [${c.join('; ')}]` : ''; };
  const block = (title, x) => { line(); line(`${title}${x.sure ? ` (${SURE[x.sure]})` : ''}`); line(x.text + cites(x)); }, plain = (title, text) => { if (text) { line(); line(title); line(text); } };
  const sides = sidesOf(r), units = (a) => (a ? [...new Set(a)].join(' or ') : '');
  line(r.question); line(`Asked ${r.whenText}, ${r.place}. ${judgedAs(r)}`); line(`The chart is cast for ${whenAsked(r)}${isSharp(r) ? '' : ' (the start of the minute)'}. ${FIXED_WORDS}.`); if (deadlineOf(r)) line(`It counts only if it happens by ${deadlineOf(r)}.`); if (r.aside) line('This chart is put aside and does not count in the memory.'); if (r.background) line(`Background: ${r.background}`);
  line(); line(`${verdictLine(r)}. Confidence ${r.confidence} of 100 (${bandWord(r.confidence)} testimony).`); line('The confidence measures how strongly the chart, the rules and the books agree. It is not a proven chance.');
  if (v) {
    head(v.why ? 'Why' : 'The reading of the books'); line(v.headline); if (v.summary) { line(); line(v.summary); } for (const s of v.why ?? v.sections ?? []) block(s.title, s);
    if (v.life?.length) { head('What it looks like in life'); for (const s of v.life) block(s.title, s); if (v.watch?.length) { line(); line('Signs that show which way it is going'); for (const x of v.watch) line(`- ${x.side === 'yes' || x.side === 'no' ? `Toward ${sides[x.side]}: ` : ''}${x.text}${cites(x)}`); } }
    if (v.timing || v.dates?.length) { head('When'); if (v.timing) line(typeof v.timing === 'string' ? v.timing : `${v.timing.when} ${v.timing.how}`.trim()); for (const x of v.dates ?? []) line(`- ${x.date}: ${x.what}${cites(x)}`); }
    plain('What you can do', v.advice); plain('The pictures', v.pictures); if (v.extras?.length) { head('What else this chart tells you'); for (const x of v.extras) block(x.title, x); }
    head(`Speaks for ${sides.yes}`); for (const x of v.for) line(`- ${x.text}${cites(x)}`); head(`Speaks for ${sides.no}`); for (const x of v.against) line(`- ${x.text}${cites(x)}`); if (v.counter?.text) { plain('The strongest argument against this answer', v.counter.text + cites(v.counter)); if (v.counter.reply) line(`What is held against it: ${v.counter.reply}`); }
    if (v.factors?.length) { head('Every part of the chart, one by one'); let group = ''; for (const x of v.factors) { if (x.group !== group) { group = x.group; line(); line(group); } line(`${x.name}. ${x.side === 'neutral' || !x.weight ? 'Neither way' : `For ${sides[x.side]}, weight ${x.weight} of 3`}. ${x.text}${cites(x)}`); } }
    if (v.judges?.length) { head('How the answer was reached'); for (const j of v.judges) line(`${j.name}: ${j.answer}, ${j.confidence} of 100. ${j.gist}${j.doubt ? ` Doubt: ${j.doubt}` : ''}`); line(`The audit: ${v.audit.answer}, ${v.audit.confidence} of 100. ${v.audit.reason}`); for (const e of v.audit.errors ?? []) line(`- Set aside: ${e.said} In fact: ${e.truth}`); }
    if (v.overrule) plain('Where the reading weighs things differently from the rules', v.overrule); if (v.methods?.length) { head('By each author\u2019s book, as Claude read it'); for (const m of v.methods) line(`${m.author}: ${m.answer}. ${m.why}${cites(m)}`); }
    if (v.flags?.length) { head('Sentences that disagree with the chart and could not be put right'); for (const f of v.flags) line(`- \u201C${f.sentence}\u201D The chart: ${f.truth}.`); }
    if (reading.talk?.length) { head('Asked afterwards'); for (const t of reading.talk) { line(); line(t.q || 'About the pictures'); line(t.a.replace(/\[(N\d+(?:\s*[,;]\s*N\d+)*)\]/g, (_, ids) => cites({ notes: ids.match(/N\d+/g) }).trim())); } }
    head('Passages quoted'); for (const n of reading.notes) line(`${n.cite}: \u201C${n.quote}\u201D`); if (v.web) { head('Looked up on the web'); line(v.web); for (const s of v.sources ?? []) line(`${s.title}: ${s.url}`); }
    const g = reading.log; if (g?.pages) line(`\nPages read: ${g.pages}. Pages whose first and last words came back right: ${g.proven}.`);
  }
  head(`Reasons from the rules (total ${signed(r.score)}; above zero speaks for ${sides.yes})`); for (const t of r.testimonies) line(`${signed(t.points)}  ${t.text} [${t.refs.join('; ')}]`);
  if (result.extra.notes.length) { head('Also in this chart (not counted in the answer)'); for (const x of result.extra.notes) line(`${x.label}: ${x.text} [${x.refs.join('; ')}]`); }
  if (r.timings?.length) {
    head('When, by the rules'); if (r.lead) line(`Main measure: ${r.lead.amount.toFixed(1)} degrees, ${inUnits(r.lead.amount, r.lead.lilly)} on Lilly\u2019s scale, ${units(r.lead.houlding)} on Houlding\u2019s.${r.lead.exact ? ` Exact in the sky ${formatWhen(r.lead.exact, r.clock, { seconds: true })}.` : ''}`); else line('No single measure of time stands out. These are the spans the books would look at.');
    for (const t of r.timings) line(`${t.text}: ${t.amount.toFixed(1)} degrees, ${units(t.lilly)} by Lilly, ${units(t.houlding)} by Houlding${t.exact ? `, exact in the sky ${formatWhen(t.exact, r.clock, { seconds: true })}` : ''} [${t.refs.join('; ')}]`);
  }
  if (describe) { head(describe.title); for (const x of describe.rows) line(`${x.label}: ${x.text} [${x.refs.join('; ')}]`); }
  head('How the confidence was reached'); for (const f of r.factors) line(`${f.label}: ${f.value === null ? 'not used' : f.value.toFixed(2)}. ${f.text}`);
  head('Astrologers\u2019 methods'); for (const l of r.lenses) { const s = SCHOOLS.find((x) => x.id === l.id); line(`${s.name}: ${signed(l.score)}${l.counted ? '' : ' (not counted: no book for this astrologer)'}`); }
  if (r.actual) { head('What really happened'); line(`${happened}${r.happened ? `, ${r.happened}` : ''}. ${outcomeWord[r.outcome] ?? ''}.`); if (r.story) line(r.story); if (r.lesson) line(`Lesson: ${r.lesson}`); }
  if (r.review) for (const [title, list] of [['What rightly showed it', r.review.held], ['What misled the judgement', r.review.misled], ['What deserved more weight', r.review.missed]]) if (list?.length) { line(title); for (const x of list) line(`- ${x.text}`); }
  head('The chart in full'); line(sheet);
  line(); line('Positions by Swiss Ephemeris, copyright Astrodienst AG.'); return `${L.join('\n')}\n`;
}
