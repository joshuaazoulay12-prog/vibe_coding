// A chart and its reading as plain text, to save or send to someone.
import { factSheet } from './facts.js';
import { judgedAs, outcomeWord, sidesOf, signed, verdictLine } from './pieces.js';
import { formatWhen, isSharp, whenAsked } from './time.js';
import { deadlineOf } from './deadline.js';
import { FIXED_WORDS } from './chart.js';
import { inUnits } from './voice.js';
import { SCHOOLS } from './schools.js';
import { bandWord } from './confidence.js';

export function asText({ record: r, result, describe }, reading, happened) {
  const L = [], line = (t = '') => L.push(t), head = (t) => { line(); line(t.toUpperCase()); }, v = reading?.verdict, notes = new Map((reading?.notes ?? []).map((n) => [n.id, n])), cites = (ids) => { const c = ids.map((id) => notes.get(id)?.cite).filter(Boolean); return c.length ? ` [${[...new Set(c)].join('; ')}]` : ''; };
  const sides = sidesOf(r), units = (a) => (a ? [...new Set(a)].join(' or ') : '');
  line(r.question); line(`Asked ${r.whenText}, ${r.place}. ${judgedAs(r)}`); line(`The chart is cast for ${whenAsked(r)}${isSharp(r) ? '' : ' (the start of the minute)'}. ${FIXED_WORDS}.`); if (deadlineOf(r)) line(`It counts only if it happens by ${deadlineOf(r)}.`); if (r.aside) line('This chart is put aside and does not count in the memory.'); if (r.background) line(`Background: ${r.background}`);
  line(); line(`${verdictLine(r)}. Confidence ${r.confidence} of 100 (${bandWord(r.confidence)} testimony).`); line('The confidence measures how strongly the chart, the rules and the books agree. It is not a proven chance.');
  if (v) { head('The reading of the books'); line(v.headline); for (const s of v.sections) { line(); line(s.title); line(s.text + cites(s.notes)); } if (v.timing) { line(); line('Timing'); line(v.timing); } if (v.advice) { line(); line('What you can do'); line(v.advice); } if (v.pictures) { line(); line('The pictures'); line(v.pictures); }
    head(`Speaks for ${sides.yes}`); for (const x of v.for) line(`- ${x.text}${cites(x.notes)}`); head(`Speaks for ${sides.no}`); for (const x of v.against) line(`- ${x.text}${cites(x.notes)}`); if (v.overrule) { line(); line(`Where the reading weighs things differently from the rules: ${v.overrule}`); }
    head('Passages quoted'); for (const n of reading.notes) line(`${n.cite}: \u201C${n.quote}\u201D`); if (v.web) { head('Looked up on the web'); line(v.web); for (const s of v.sources) line(`${s.title}: ${s.url}`); } }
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
  head('The chart in full'); line(factSheet(result, { question: r.question, background: '', whenText: r.whenText, placeText: r.place, lat: r.moment.lat, lon: r.moment.lon, zone: r.clock, sharp: isSharp(r) }, { testimonies: false }));
  line(); line('Positions by Swiss Ephemeris, copyright Astrodienst AG.'); return `${L.join('\n')}\n`;
}
