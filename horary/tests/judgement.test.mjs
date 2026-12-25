// Whole readings from the first page to the finished answer, what happens when something fails on the way, and questions asked
// afterwards. The books are invented and a stand-in answers in place of Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openMemoryStore, DOC_LIMIT } from '../app/js/store.js';
import { saveBook } from '../app/js/books.js';
import { JUDGES, settleReading } from '../app/js/council.js';
import { chartTools, quotedPages, searchPages } from '../app/js/tools.js';
import { topicById } from '../app/js/topics.js';
import { asText } from '../app/js/report.js';
import { createStandIn, pagesOf, standInPlatform } from './standin.mjs';
import { book, deskWith, eph, fault, input, jobs, pages, setUp } from './shelf.mjs';

test('a running reading is stopped and starts afresh when the kind is changed', async () => {
  const store = openMemoryStore(); await saveBook(store, { ...book, pages }); const S = createStandIn({ delay: 15 }), desk = deskWith(standInPlatform(S), store); await new Promise((r) => setTimeout(r, 20));
  const { record, saving } = await desk.cast(input('Will I get the job at the bank?', 'job_get')); await saving; const reading = desk.read(record.id, { mode: 'full', power: 'light' }); await new Promise((r) => setTimeout(r, 40)); assert.ok(desk.state.runs.get(record.id).busy); const before = S.log.length;
  await desk.rejudge(record.id, { topic: 'wage', ctx: { subject: 1 } }); await reading; for (let i = 0; i < 200 && !desk.find(record.id).reading; i++) await new Promise((r) => setTimeout(r, 20));
  const now = desk.find(record.id); assert.equal(now.topic, 'wage'); assert.equal(now.reading.answer, 'yes'); assert.equal(now.power, 'light', 'it goes on with the strength that was chosen'); const later = S.log.slice(before).filter((x) => x.kind === 'pages'); assert.ok(later.length >= jobs.length && later.every((x) => x.text.includes(topicById('wage').label) && !x.text.includes(topicById('job_get').label)));
  assert.deepEqual((await store.list('readings')).map((x) => x.id.replace(record.id, '')).sort(), ['', '~facts1', '~notes1', '~pages1'], 'the working copies are gone');
});
test('a whole reading proves every page of every book, and its answer has every part', async () => {
  const S = createStandIn(), { store, desk, id } = await setUp(S), v = await desk.read(id, { mode: 'full', web: true }); assert.equal(desk.state.runs.get(id), undefined); const saved = await desk.reading(id), chart = desk.find(id);
  assert.deepEqual([saved.log.pages, saved.log.proven, saved.log.unproven.length], [190, 190, 0]); const books = await desk.pagesOf(id); assert.deepEqual(books.map((b) => b.pages.length), [160, 30]); assert.ok(books.every((b) => b.pages.every((x) => x[2] === 2))); assert.deepEqual(books[0].pages.map((x) => x[0]), pages.map((p) => p.n), 'in the order of the book');
  assert.deepEqual(S.count, { web: 1, pages: 6, judge: 3, parts: 3, audit: 1, why: 1, life: 1, extras: 1 }); assert.ok(v.why.length === 8 && v.life.length === 7 && v.extras.length >= 8 && v.factors.length > 50 && v.judges.length === 3); assert.ok(v.counter.text && v.audit.reason && v.timing && v.web && v.sources[0].url && !v.pictures && !v.gaps.length); assert.ok(saved.log.words > 3000);
  assert.equal(chart.reading.answer, 'yes'); assert.equal(chart.reading.pages, 190); assert.ok(['yes', 'no', 'unclear'].includes(chart.answer)); assert.ok(chart.factors.some((f) => f.id === 'reading' && /60 parts in 100/.test(f.text)) || chart.factors.length); for (const d of await store.list('readings')) assert.ok(Buffer.byteLength(JSON.stringify(d)) <= DOC_LIMIT, d.id);
  for (const x of S.log) assert.ok(Buffer.byteLength(x.text) <= 262144 - 6000 && x.options.cache === false, x.kind); assert.ok(S.log.filter((x) => x.kind === 'judge').every((x) => !/TESTIMONIES OF THE APP|WHAT THE APP/.test(x.text)), 'the judges do not see the score of the rules'); assert.match(S.log.find((x) => x.kind === 'audit').text, /\bR1\b/);
  await desk.remove(id); assert.deepEqual(await store.list('readings'), []);
});
test('a false statement about the chart is found and put right before anybody reads it', async () => {
  let wrongLine = ''; const S = createStandIn({ slip: (kind, n, text) => (kind === 'extras' ? { extras: Array.from({ length: 6 }, (_, i) => ({ title: `Point ${i}`, text: i === 2 ? wrongLine : 'A second person is involved and says little about it.', sure: 'likely', notes: [], facts: [] })) } : undefined) }), { desk, id } = await setUp(S), c = desk.open(id).chart, sun = c.planets.Sun;
  wrongLine = `The Sun is in the ${sun.house === 4 ? 'fifth' : 'fourth'} house. It brings somebody older into the matter.`; const v = await desk.read(id, { mode: 'full' }), said = v.extras[2].text; assert.doesNotMatch(said, /The Sun is in the f/); assert.match(said, /as the numbered facts give it[^]*somebody older/); assert.equal(S.count.repair, 1); const { log } = await desk.reading(id); assert.deepEqual([log.found, log.corrected, v.flags.length], [1, 1, 0]);
});
test('a usage limit stops a reading, and it goes on later without asking anything twice', async () => {
  let full = true; const S = createStandIn({ slip: (kind) => { if (full && kind === 'audit') throw fault('rate_limited', { reason: 'usage_limit' }); } }), { desk, id, store } = await setUp(S); await desk.read(id, { mode: 'full' }); const run = desk.state.runs.get(id); assert.deepEqual([run.busy, run.error.code, run.failedAt], [false, 'rate_limited', 'auditing']);
  const draft = await desk.reading(id); assert.ok(draft.draft && draft.parts === 6 && draft.stages.includes('judgeA')); const before = { ...S.count }; full = false; await desk.read(id, { mode: 'full', power: 'mixed' }); assert.ok(desk.find(id).reading); assert.deepEqual([S.count.pages, S.count.judge, S.count.parts], [before.pages, before.judge, before.parts]); assert.equal(S.count.audit, 2); assert.equal((await store.list('readings')).some((x) => x.id.includes('draft')), false);
});
test('a book added in between makes the reading start afresh with it', async () => {
  let full = true; const S = createStandIn({ slip: (kind) => { if (full && kind === 'audit') throw fault('rate_limited', { reason: 'usage_limit' }); } }), { desk, id, store } = await setUp(S); await desk.read(id, { mode: 'full' }); full = false; const before = S.count.pages; await saveBook(store, { title: 'A Third Book', author: 'Third Person', lens: null, pages: pages.slice(40, 52) }); await new Promise((r) => setTimeout(r, 20)); await desk.read(id, { mode: 'full' });
  assert.equal(desk.find(id).reading.pages, 202); assert.ok(S.count.pages >= before + 6);
});
test('when many pages fail the reading waits, and goes on without them only when told to', async () => {
  const S = createStandIn({ slip: (kind, n, text) => { if (kind !== 'pages') return undefined; const all = pagesOf(text), out = all.filter((p) => !/^Leaf (?:7\d|8\d)\./.test(p.text)); return { pages: (out.length ? out : [{ name: 'none', text: '' }]).map((p) => ({ p: p.name, first: p.text.split(/\s+/).slice(0, 7).join(' '), last: p.text.split(/\s+/).slice(-7).join(' '), says: '-', notes: [] })) }; } }), { desk, id } = await setUp(S);
  await desk.read(id, { mode: 'full' }); const run = desk.state.runs.get(id); assert.deepEqual([run.error?.code, run.error?.count], ['pages_missing', 20]); const asked = S.count.pages; await desk.read(id, { mode: 'full', partial: true }); assert.equal(S.count.pages, asked); const { log } = await desk.reading(id); assert.deepEqual([log.pages, log.proven, log.unproven.length], [190, 170, 20]); assert.match(log.unproven[0], /^Nobody 6\d|^Nobody 7\d/);
});
test('one judge, or the part on daily life, may fail and is named; the rest stands', async () => {
  const S = createStandIn({ slip: (kind, n, text) => { if (kind === 'life') return 'no'; if (kind === 'judge' && text.includes(JUDGES[1].brief)) return 'no'; } }), { desk, id } = await setUp(S), v = await desk.read(id, { mode: 'full' }); assert.deepEqual(v.gaps, ['life', 'judges']); assert.equal(v.judges.length, 2); assert.ok(v.why.length === 8 && v.extras.length);
});
test('only what is missing is written when the reading is asked for again, and then the working copies go', async () => {
  let broken = true; const S = createStandIn({ slip: (kind) => (broken && kind === 'life' ? 'no' : undefined) }), { desk, id, store } = await setUp(S), first = await desk.read(id, { mode: 'full', power: 'best' }); assert.deepEqual(first.gaps, ['life']); assert.ok((await store.list('readings')).some((x) => x.id.includes('draft')));
  broken = false; const before = { ...S.count }, kept = (await desk.reading(id)).verdict.headline, v = await desk.read(id, { mode: 'full', power: 'mixed', web: false }); assert.deepEqual(v.gaps, []); assert.equal(v.life.length, 7); assert.equal(v.headline, kept);
  const asked = Object.fromEntries(Object.keys(S.count).map((k) => [k, S.count[k] - before[k]]).filter(([, n]) => n)); assert.deepEqual(asked, { life: 1 }); assert.ok(!(await store.list('readings')).some((x) => x.id.includes('draft'))); assert.equal((await desk.reading(id)).log.proven, 190);
});
test('the numbered facts are kept with the reading, and the text report tells everything in plain words', async () => {
  const S = createStandIn(), { desk, id, store } = await setUp(S); await desk.read(id, { mode: 'full' }); const got = await desk.reading(id), now = await desk.factsOf(id); assert.ok(got.facts.length > 60); assert.ok(got.facts.every((f) => /^[FR]\d+$/.test(f.id) && f.text)); assert.deepEqual(got.facts.filter((f) => f.id[0] === 'F').map((f) => f.text), now.rows.filter((r) => r.id?.[0] === 'F').map((r) => r.text));
  const text = asText(desk.open(id), now.text, got, ''); for (const x of ['WHY', 'WHAT IT LOOKS LIKE IN LIFE', 'WHAT ELSE THIS CHART TELLS YOU', 'EVERY PART OF THE CHART, ONE BY ONE', 'HOW THE ANSWER WAS REACHED', 'THE CHART IN FULL', 'Pages read: 190']) assert.ok(text.includes(x), x); assert.doesNotMatch(text, /undefined|NaN|\[object|\bnull\b/); assert.match(text, /\[Nobody p\.\s\d+; F\d+/, 'facts are named by number while the numbers still fit');
  assert.doesNotMatch(asText(desk.open(id), now.text, { ...got, facts: [{ id: 'F1', text: 'Something else.' }] }, ''), /; F\d+/, 'and not when they no longer do');
  // A reading saved by an earlier version of the app: other parts, the notes inside, no facts.
  const old = { verdict: { answer: 'yes', confidence: 61, headline: 'It comes.', sections: [{ title: 'The answer', text: 'It does.', notes: ['N1'] }], for: [{ text: 'A trine.', notes: [] }], against: [], methods: [{ author: 'Nobody', answer: 'yes', why: 'A trine.', notes: [] }], timing: 'Within weeks.', advice: '', pictures: '', overrule: '', web: '', sources: [], cut: false }, notes: [{ id: 'N1', book: 'invented', page: 9, cite: 'Nobody p. 5', quote: 'ruler house', applies: 'x', side: 'yes', weight: 2, kind: 'rule' }], log: { parts: [], of: 1, seconds: 5, left: 0 }, talk: [] };
  await store.set('readings', id, old); const back = await desk.reading(id), report = asText(desk.open(id), now.text, back, ''); assert.match(report, /It does\.\s\[Nobody p\.\s5\]/); assert.match(report, /Within weeks\./); assert.doesNotMatch(report, /undefined|NaN|\[object/);
});
test('the figure of a reading follows the auditor and the judges, and falls where they part', () => {
  const j = (id, answer, confidence) => ({ id, answer, confidence }), all = [j('A', 'yes', 80), j('B', 'yes', 80), j('C', 'yes', 80)], one = [j('A', 'yes', 80), j('B', 'no', 80), j('C', 'yes', 80)]; assert.deepEqual(settleReading(all, j('', 'yes', 80)), { answer: 'yes', confidence: 80 }); const split = settleReading(one, j('', 'yes', 80)); assert.equal(split.answer, 'yes'); assert.ok(split.confidence < 60);
  assert.equal(settleReading([j('A', 'yes', 60), j('B', 'no', 60)], j('', 'unclear', 40)).answer, 'unclear'); const trusted = settleReading(one, j('', 'no', 20), { B: { weight: 2 }, A: { weight: 0.4 }, C: { weight: 0.4 } }); assert.equal(trusted.answer, 'no');
});

// ---- Further questions ----
test('a further question may open the books, and its quotes are looked up', async () => {
  const S = createStandIn({ lines: { useTools: 'harvest garden river' } }), { desk, id } = await setUp(S); await desk.read(id, { mode: 'full' }); const steps = [], entry = await desk.follow(id, { text: 'And the pay?', onStep: (x) => steps.push(x) }), ask = S.log.at(-1); assert.equal(ask.kind, 'follow'); assert.deepEqual(ask.options.tools.map((t) => t.name), ['search_books', 'open_page', 'sky_at', 'earlier_charts']); for (const t of ask.options.tools) assert.ok(t.description.length <= 1000 && JSON.stringify(t.inputSchema).length < 4000);
  assert.ok(entry.heard.length && entry.quotes.length === 1 && /^(Nobody|Person)/.test(entry.quotes[0].cite)); assert.deepEqual(steps, ['thinking', 'checking']); assert.equal((await desk.reading(id)).talk.length, 1); await desk.follow(id, { text: 'And then?', web: true }); assert.ok(S.log.some((x) => x.kind === 'web' && x.options.webSearch && !x.options.tools));
});
test('the lookups answer from the shelf, the sky and the folder, and a slip comes back as a message', async () => {
  const S = createStandIn(), { desk, id } = await setUp(S, {}, 2), record = desk.find(id), heard = [], library = await desk.loadLibrary(), tools = Object.fromEntries(chartTools({ shelf: library, eph, record, charts: desk.state.charts, heard }).map((t) => [t.name, t])), hits = searchPages(library, 'Leaf 88'); assert.equal(hits[0].page.n, 88);
  assert.match(tools.open_page.execute({ book: 'nobody', page: '84' }), /page 84\]\nLeaf 88\./); assert.equal((tools.open_page.execute({ book: 'An Invented Book', page: 'p. 84', next: true }).match(/\[An Invented Book/g) ?? []).length, 2); assert.throws(() => tools.open_page.execute({ book: 'nobody', page: '9999' }), /no page 9999/); assert.throws(() => tools.open_page.execute({ book: 'Ptolemy', page: '1' }), /shelf holds/); assert.throws(() => tools.sky_at.execute({ date: 'soon' }), /YYYY-MM-DD/); assert.throws(() => tools.sky_at.execute({ date: '2026-13-01' }), /no date/);
  assert.match(tools.sky_at.execute({ date: '2026-12-21', time: '15:50' }), /Sun: (?:29\u00B059\u2032\d\d\u2033 Sagittarius|0\u00B000\u2032\d\d\u2033 Capricorn)/); assert.equal(tools.earlier_charts.execute({ words: 'number' }).length, 1); assert.equal(tools.earlier_charts.execute({ words: 'zebra' }), 'No other chart matches.'); assert.ok(heard.length > 3); assert.deepEqual(quotedPages(library, 'It says \u201Cthese words stand in no book that was ever printed\u201D.'), []);
});
