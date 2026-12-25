// A chart and its reading as plain text, to save or send to someone.
import { factSheet } from './facts.js';
import { signed, verdictLine, outcomeWord } from './pieces.js';
import { SCHOOLS } from './schools.js';
import { bandWord } from './confidence.js';

export function asText({ record: r, result, describe }, reading, happened) {
  const L = [], line = (t = '') => L.push(t), head = (t) => { line(); line(t.toUpperCase()); }, v = reading?.verdict, notes = new Map((reading?.notes ?? []).map((n) => [n.id, n])), cites = (ids) => { const c = ids.map((id) => notes.get(id)?.cite).filter(Boolean); return c.length ? ` [${[...new Set(c)].join('; ')}]` : ''; };
  line(r.question); line(`Asked ${r.whenText}, ${r.place}.`); if (r.background) line(`Background: ${r.background}`);
  line(); line(`${verdictLine(r)}. Confidence ${r.confidence} of 100 (${bandWord(r.confidence)} testimony).`); line('The confidence measures how strongly the chart, the rules and the books agree. It is not a proven chance.');
  if (v) { head('The reading of the books'); line(v.headline); for (const s of v.sections) { line(); line(s.title); line(s.text + cites(s.notes)); } if (v.timing) { line(); line('Timing'); line(v.timing); } if (v.advice) { line(); line('What you can do'); line(v.advice); } if (v.pictures) { line(); line('The pictures'); line(v.pictures); }
    head('For'); for (const x of v.for) line(`- ${x.text}${cites(x.notes)}`); head('Against'); for (const x of v.against) line(`- ${x.text}${cites(x.notes)}`); if (v.overrule) { line(); line(`Where the reading weighs things differently from the rules: ${v.overrule}`); }
    head('Passages quoted'); for (const n of reading.notes) line(`${n.cite}: \u201C${n.quote}\u201D`); if (v.web) { head('Looked up on the web'); line(v.web); for (const s of v.sources) line(`${s.title}: ${s.url}`); } }
  head(`Reasons from the rules (total ${signed(r.score)}; above zero speaks for yes)`); for (const t of r.testimonies) line(`${signed(t.points)}  ${t.text} [${t.refs.join('; ')}]`);
  if (result.extra.notes.length) { head('Also in this chart (not counted in the answer)'); for (const x of result.extra.notes) line(`${x.label}: ${x.text} [${x.refs.join('; ')}]`); }
  if (describe) { head(describe.title); for (const x of describe.rows) line(`${x.label}: ${x.text} [${x.refs.join('; ')}]`); }
  head('How the confidence was reached'); for (const f of r.factors) line(`${f.label}: ${f.value === null ? 'not used' : f.value.toFixed(2)}. ${f.text}`);
  head('Astrologers\u2019 methods'); for (const l of r.lenses) { const s = SCHOOLS.find((x) => x.id === l.id); line(`${s.name}: ${signed(l.score)}${l.counted ? '' : ' (not counted: no book for this astrologer)'}`); }
  if (r.actual) { head('What really happened'); line(`${happened}${r.happened ? `, ${r.happened}` : ''}. ${outcomeWord[r.outcome] ?? ''}.`); if (r.story) line(r.story); if (r.lesson) line(`Lesson: ${r.lesson}`); }
  head('The chart in full'); line(factSheet(result, { question: r.question, background: '', whenText: r.whenText, placeText: r.place, lat: r.moment.lat, lon: r.moment.lon, zone: r.clock }, { testimonies: false }));
  line(); line('Positions by Swiss Ephemeris, copyright Astrodienst AG.'); return `${L.join('\n')}\n`;
}
