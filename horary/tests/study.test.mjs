// Studying an added book: every page proved, rules and method kept only with their quotation, worked charts cast again and held
// against what the book prints, and what all of it does to later charts. The books and the people in them are invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStandIn, pagesOf, standInPlatform } from './standin.mjs';
import { book, deskWith, eph, fault, input, MONTREAL, page, pages, second } from './shelf.mjs';
import { splitPages } from '../app/js/library.js';
import { saveBook } from '../app/js/books.js';
import { planReading } from '../app/js/reader.js';
import { BODY } from '../app/js/ephemeris.js';
import { formatPosition } from '../app/js/chart.js';
import { judge } from '../app/js/judge.js';
import { toJulianDay } from '../app/js/time.js';
import { GUIDE } from '../app/js/council.js';
import { openMemoryStore } from '../app/js/store.js';
import { castAgain, chartsPrompt, checkStudy, cleanCharts, cleanDigest, digestPrompt, gather, judgeCharts, lensSettings, methodLines, positionIn, studyPrompt } from '../app/js/study.js';

const LONDON = { lat: 51.5, lon: -0.1167 }, ASKED = { year: 1991, month: 5, day: 3, hour: 16, minute: 12, second: 0 };
/** What a book would print for a chart: whole minutes, "12 Libra 34". */
const printed = (jd, at = LONDON) => { const h = eph.houses(jd, at.lat, at.lon, 'R'), say = (x) => { const [deg, min, sign] = formatPosition(x).match(/^(\d+)\u00B0(\d+)\u2032 (\w+)$/).slice(1); return `${deg} ${sign} ${min}`; }; return { asc: say(h.asc), mc: say(h.mc), moon: say(eph.body(jd, BODY.Moon).lon), sun: say(eph.body(jd, BODY.Sun).lon) }; };
const when = (t = ASKED, how = { mode: 'zone', zone: 'Europe/London' }) => toJulianDay(eph, t, { lon: LONDON.lon, ...how }).jd, real = printed(when());

const TALE = `A clerk asked whether the post at the mill would be hers. The chart rises with ${real.asc} and the Moon stands at ${real.moon}.`, END = 'Nine days later the letter came and she began on the first of June', WAY = 'I count a planet as combust only when it is within eight degrees of the Sun and no further';
const leaves = pages.map((p) => (p.n === 9 ? { ...p, t: `${p.t} ${TALE} ${END}.` } : p.n === 20 ? { ...p, t: `${WAY}. ${p.t}` } : p)), shelf = [{ book, parts: splitPages(leaves) }], jobs = planReading(shelf, 'full');
const chart = { find: END, question: 'Will the clerk get the post at the mill?', asked: '3 May 1991, 4.12 pm BST, London', asc: real.asc, moon: real.moon, mc: '', sun: '', judged: 'Yes, for the two rulers meet.', came: 'The letter came after nine days and she began in June.', cut: '' }, sorted = { X1: { kind: 'job_get', person: 1, came: 'yes', ended: 'She got it', ...ASKED, zone: 'Europe/London', lat: 51.5, lon: -0.12 } };
const lines = { charts: [chart], method: [{ find: WAY, about: 'combustion', claim: 'A planet is combust within eight degrees.' }], sorted, settings: { combust: { value: 8, points: ['P1'] }, outers: { value: 'main', points: ['P1'] } } };

test('every page of the book is asked for, with proof of its first and last words', () => {
  const text = studyPrompt(jobs[0]); assert.match(text.slice(0, 900), /You are studying a book on horary astrology/); assert.equal(pagesOf(text).length, jobs[0].groups[0].pages.length);
  assert.equal(jobs.reduce((s, j) => s + pagesOf(studyPrompt(j)).length, 0), 160); assert.match(text, /leaving none out/); assert.doesNotMatch(text, /undefined|null\]/);
});

test('a rule, a point of method or a chart without its words in the book is dropped', async () => {
  const reply = JSON.parse((await createStandIn({ lines }).ask(studyPrompt(jobs[0]))).text), first = reply.pages[1];
  first.rules.push({ quote: 'These words stand nowhere in the invented book that was given', rule: 'A rule that somebody made up on the spot.' }); first.method.push({ quote: 'Neither do these words, whoever may claim that they were read', about: 'moon', claim: 'Something the author never said.' });
  reply.pages.find((x) => x.method.length && x !== first).method[0].about = 'the kitchen';
  const got = checkStudy(jobs[0], reply); assert.equal(got.missing.length, 0); assert.equal(got.dropped, 2); assert.equal(got.charts.length, 1); assert.equal(got.charts[0].quote, END); assert.equal(got.method.length, 1); assert.equal(got.method[0].about, 'other'); assert.ok(got.rules.length > 5 && got.rules.every((r) => /^Nobody (?:file )?p\.\u00A0\d+$/.test(r.cite)));
  reply.pages[3].last = 'and so it ends with words of its own making'; delete reply.pages[5]; const less = checkStudy(jobs[0], { pages: reply.pages.filter(Boolean) }); assert.equal(less.missing.length, 2);
  const found = gather(shelf, { p01: got, p02: got }); assert.equal(found.rules.length, got.rules.length); assert.equal(found.charts[0].id, 'X1'); assert.equal(found.method[0].id, 'P1');
});

test('positions are read the way books print them', () => {
  const at = (t) => { const x = positionIn(t); return x && Math.round(x.lon * 36000) / 36000; }; assert.equal(at('12 Leo 34'), Math.round((132 + 34 / 60) * 36000) / 36000); assert.equal(at('3\u00B006\u2032 of Virgo'), 153.1); assert.equal(at('Leo 12'), 132); assert.equal(at('0 Aries 00'), 0); assert.equal(at('29\u00B059\u2032 Pisces'), Math.round((359 + 59 / 60) * 36000) / 36000); assert.equal(at('7\u264F45'), 217.75); assert.equal(at('15.5 Sag.'), 255.5); assert.equal(Math.round(at('18 Cnc 21 30') * 3600), 108 * 3600 + 21 * 60 + 30);
  assert.equal(positionIn('12 Leo').fine, false); assert.equal(positionIn('12 Leo 34').fine, true); for (const t of ['', 'rising', '45 Leo 10', '12 Leo 75', 'house 7', null]) assert.equal(positionIn(t), null);
});

test('a worked chart is cast again and held against what the book prints', () => {
  const x = { ...ASKED, calendar: 'new', zone: 'Europe/London', offset: null, lat: 51.5, lon: -0.12, ...real }, got = castAgain(eph, x); assert.ok(Math.abs(got.moment.jd - when()) < 1e-6); assert.equal(got.by, 'zone'); assert.ok(got.off.asc < 0.05 && got.off.moon < 0.02);
  // Whole degrees only, as older books print them.
  assert.equal(castAgain(eph, { ...x, asc: real.asc.replace(/ \d+$/, ''), moon: '', mc: '', sun: '' }).by, 'zone');
  // The named zone is wrong by an hour, or the book says pm where am was meant: the angle and the Moon together find the true moment.
  const hour = castAgain(eph, { ...x, zone: '', offset: 0 }); assert.equal(hour.by, 'search'); assert.ok(Math.abs(hour.moment.jd - when()) < 1e-6); const half = castAgain(eph, { ...x, hour: 4 }); assert.equal(half.by, 'search'); assert.ok(Math.abs(half.moment.jd - when()) < 1e-6);
  assert.match(castAgain(eph, { ...x, zone: '', offset: 0, moon: '', sun: '' }).why, /does not come out as printed \(the Ascendant 1\d\.\d\u00B0 away/);
  // Nothing to hold it against, no time, no place, a date that never was: it stays a story.
  assert.match(castAgain(eph, { ...x, asc: '', mc: '', moon: '', sun: '' }).why, /no position/); assert.match(castAgain(eph, { ...x, hour: null }).why, /clock time/); assert.match(castAgain(eph, { ...x, lat: null }).why, /no place/); assert.match(castAgain(eph, { ...x, day: 41 }).why, /no sense/); assert.match(castAgain(eph, { ...x, day: 17 }).why, /not come out/);
  // Old calendar and sundial time.
  const old = { year: 1645, month: 3, day: 10, hour: 15, minute: 20, second: 0 }, jd = toJulianDay(eph, old, { mode: 'apparent', lon: LONDON.lon, gregorian: false }).jd, again = castAgain(eph, { ...old, calendar: 'old', zone: '', offset: null, lat: 51.5, lon: LONDON.lon, ...printed(jd) }); assert.ok(Math.abs(again.moment.jd - jd) < 0.02, 'within the equation of time'); assert.ok(['lmt', 'apparent'].includes(again.by));
});

test('charts cut between two runs of pages are joined, and an end the book does not tell stays unknown', () => {
  const rows = [{ id: 'X1', page: 40, cite: 'Nobody p. 36', question: 'Will the barge come in?', asked: '1 June 1990, noon, Hull', asc: '3 Virgo 10', mc: '', moon: '', sun: '', judged: '', came: '', quote: 'the barge at the quay', cut: 'end' }, { id: 'X2', page: 41, cite: 'Nobody p. 37', question: 'The barge', asked: '', asc: '', mc: '', moon: '4 Leo 20', sun: '', judged: 'Yes', came: 'It came in on Friday.', quote: 'came in on Friday', cut: 'start' }, { id: 'X3', page: 50, cite: 'Nobody p. 46', question: 'Is the cook honest?', asked: '', asc: '', mc: '', moon: '', sun: '', judged: 'No', came: '', quote: 'the cook', cut: '' }];
  const got = cleanCharts(rows, { charts: [{ id: 'X1', title: 'Will the barge come in?', kind: 'ship', person: 1, came: 'unknown', year: 1990, month: 6, day: 1, hour: 12 }, { id: 'X2', joins: 'X1', came: 'yes', ended: 'It came in on Friday', kind: 'ship' }, { id: 'X3', title: 'Is the cook honest?', kind: 'employee', person: 6, came: 'no' }] });
  assert.equal(got.length, 2); assert.equal(got[0].came, 'It came in on Friday.'); assert.equal(got[0].moon, '4 Leo 20'); assert.equal(got[0].actual, 'yes'); assert.equal(got[0].ended, 'It came in on Friday'); assert.equal(got[0].year, 1990); assert.equal(got[1].actual, 'unknown', 'what the author judged is not what happened');
  const bare = cleanCharts(rows, null); assert.equal(bare.length, 3); assert.ok(bare.every((x) => x.kind === null)); assert.match(chartsPrompt(rows), /X2 \[Nobody p\. 37\] \(it began on earlier pages\)/); assert.match(chartsPrompt(rows), /job_get: /);
});

test('only charts that come out as printed and have a known end join the worked examples', async () => {
  const rows = cleanCharts([{ id: 'X1', page: 9, cite: 'Nobody p. 5', ...chart, quote: END }, { id: 'X2', page: 9, cite: 'Nobody p. 5', ...chart, came: '', quote: 'x' }, { id: 'X3', page: 9, cite: 'Nobody p. 5', ...chart, asc: '1 Aries 00', moon: '', quote: 'y' }], { charts: ['X1', 'X2', 'X3'].map((id) => ({ id, ...sorted.X1 })) }), { rows: out, cases } = await judgeCharts(eph, book, rows);
  assert.equal(cases.length, 1); const c = cases[0]; assert.deepEqual(Object.keys(c).sort(), ['actual', 'answer', 'book', 'cite', 'ended', 'id', 'score', 'testimonies', 'title', 'topic']); assert.equal(c.id, 'invented-X1'); assert.equal(c.actual, 'yes'); assert.ok(c.testimonies.length > 3 && c.testimonies.every((t) => t.id && Number.isFinite(t.points)));
  assert.ok(out[1].answer, 'judged, though its end is not told'); assert.match(out[2].why, /does not come out as printed/); assert.equal(out[2].answer, undefined);
});

test('a setting is taken over only when the book\u2019s own words speak of that very thing', () => {
  const points = [{ id: 'P1', about: 'combustion', claim: 'Combust within eight degrees.', quote: WAY, cite: 'Nobody p.\u00A016' }, { id: 'P2', about: 'outers', claim: 'Pluto is used.', quote: 'I give Pluto his place whenever he stands on an angle of the chart', cite: 'Nobody p.\u00A030' }];
  const v = cleanDigest({ about: 'A book.', horary: 'yes', method: 'First the rulers [P1, P9]. Then the rest [P9].', apart: '', settings: { combust: { value: 8, points: ['P1'] }, outers: { value: 'main', points: ['P2'] }, stars: { value: 'none', points: ['P2'] }, hour: { value: 'used', points: [] }, warnings: { value: 'sometimes', points: ['P1'] }, antiscia: 'main' } }, points);
  assert.deepEqual(Object.keys(v.settings), ['outers', 'combust']); assert.equal(v.settings.combust.quote, WAY); assert.equal(v.method, 'First the rulers (Nobody p.\u00A016). Then the rest.');
  assert.deepEqual(cleanDigest({ method: '', settings: { combust: { value: 15, points: ['P1'] } } }, points).settings, {}, 'the words say eight'); assert.deepEqual(cleanDigest({ method: '', settings: { combust: { value: 45, points: ['P1'] } } }, points).settings, {}); assert.match(digestPrompt(book, { points: [...points, { id: 'R1', cite: 'Nobody p. 3', rule: 'A rule.' }], guide: GUIDE }), /have studied a book on horary astrology page by page/);
});

test('what a book settles goes into its author\u2019s column, the latest book last', () => {
  const b = (id, lens, added, settings) => ({ id, lens, added, study: { settings } }), combust = (value, more) => ({ combust: { value, quote: 'q', cite: 'c', ...more } });
  assert.deepEqual(lensSettings([b('late', 'louis', '2026-03', combust(9)), b('early', 'louis', '2026-01', { ...combust(7), hour: { value: 'used' } }), b('off', 'caves', '2026-02', combust(6, { off: true })), b('none', null, '2026-02', combust(5)), { id: 'new', lens: 'lavoie', added: '2026-04' }]), { louis: { options: { combust: 9 }, uses: { hour: true } } });
  const before = judge(eph, MONTREAL, 'job_get', {}), same = judge(eph, MONTREAL, 'job_get', { lensSets: {} }), after = judge(eph, MONTREAL, 'job_get', { lensSets: { lilly: { options: { combust: 12 }, uses: { stars: 0, strictures: false } } } }), of = (r) => r.lenses.find((l) => l.school.id === 'lilly');
  assert.equal(same.score, before.score); assert.equal(of(after).chart.opts.combust, 12); assert.equal(of(before).chart.opts.combust, 8.5); assert.equal(of(after).cautions.length, 0); assert.equal(after.lenses.find((l) => l.school.id === 'frawley').score, before.lenses.find((l) => l.school.id === 'frawley').score, 'the other columns stay as they were');
});

test('with many added books each author still gets a hearing', () => {
  const b = (i) => ({ title: `Book ${i}`, author: 'A', study: { method: `The first step. ${'Another step follows it. '.repeat(150)}`, apart: 'Nothing.' } }), many = methodLines(Array.from({ length: 12 }, (_, i) => b(i))); assert.equal(many.length, 12); assert.ok(many.join('').length <= 12000); assert.ok(many.every((t) => t.endsWith('.'))); assert.ok(methodLines([b(1)])[0].length <= 3000); assert.deepEqual(methodLines([{ title: 'x', author: 'y' }]), []);
});

const shelfWith = async (standIn, more = {}) => { const store = openMemoryStore(); await saveBook(store, { ...second, pages: pages.slice(0, 30) }); const desk = deskWith(standInPlatform(standIn, more), store); await new Promise((r) => setTimeout(r, 15)); const added = await desk.addBook({ ...book, lens: 'louis', pages: leaves }); return { store, desk, added }; };
const docsOf = async (store, id) => (await store.list('parts')).map((d) => d.id).filter((x) => x.startsWith(`${id}~`));

test('a book is studied from its first page to its worked charts, and later charts use what was found', async () => {
  const claude = createStandIn({ lines }), { store, desk, added } = await shelfWith(claude), steps = new Set(); desk.on((what, id) => { if (what === 'study') steps.add(desk.state.studies.get(id)?.stage); });
  assert.equal(await desk.study(added.id), null); const s = (await store.get('books', added.id)).study; assert.ok(['waiting', 'reading', 'charts', 'method', 'saving'].every((x) => steps.has(x)), [...steps].join());
  assert.equal(s.pages, 160); assert.equal(s.proven, 160); assert.equal(s.points, 1); assert.deepEqual(s.charts, { found: 1, cast: 1, kept: 1, agree: s.charts.agree, unclear: s.charts.unclear }); assert.match(s.method, /Nobody p\.\u00A016/); assert.deepEqual(Object.keys(s.settings), ['combust'], 'words about the Sun say nothing about Pluto');
  assert.equal(desk.state.cases.length, 1); assert.equal(desk.state.studies.size, 0); const docs = await docsOf(store, added.id); assert.deepEqual(docs.sort(), [...s.docs].sort(), 'the working copies are gone'); const found = await desk.findings(desk.state.books.find((b) => b.id === added.id)); assert.equal(found.pages.length, 160); assert.equal(found.charts[0].quote, END); assert.ok(found.rules.length > 10);

  // A later chart: the judges hear how this author works, the column follows the book, and the saved chart opens the same way again.
  const { record, saving } = await desk.cast(input('Will I get the job at the bank?', 'job_get')); await saving; assert.deepEqual(record.lensSets, { louis: { options: { combust: 8 }, uses: {} } }); assert.equal(desk.open(record.id).result.lenses.find((l) => l.school.id === 'louis').chart.opts.combust, 8); assert.ok(record.lenses.find((l) => l.id === 'louis').counted);
  await desk.read(record.id); const asked = (kind) => claude.log.filter((x) => x.kind === kind); for (const kind of ['judge', 'audit', 'why']) assert.ok(asked(kind).length && asked(kind).every((x) => x.text.includes('<added_books>') && x.text.includes('looks first at how the two rulers meet')), kind); assert.ok(asked('pages').every((x) => !x.text.includes('<added_books>')));
  await desk.setUse(added.id, 'combust', false); await new Promise((r) => setTimeout(r, 10)); assert.deepEqual(lensSettings(desk.state.books), {});

  await desk.removeBook(added); assert.deepEqual(await docsOf(store, added.id), []); assert.equal(desk.state.cases.length, 0); assert.equal(await store.get('cases', added.id), null); assert.equal((await store.list('parts')).filter((d) => d.id.startsWith(`${added.id}-`)).length, 0);
});

test('a study that was stopped goes on where it was, and one that met a limit says so', async () => {
  let blocked = true; const claude = createStandIn({ lines, slip: (kind, turn) => { if (kind === 'study' && turn === 4 && blocked) throw fault('rate_limited', { reason: 'usage_limit' }); } }), { store, desk, added } = await shelfWith(claude);
  const e = await desk.study(added.id); assert.equal(e.reason, 'usage_limit'); const run = desk.state.studies.get(added.id); assert.equal(run.stage, 'stopped'); assert.equal(run.failedAt, 'reading'); const sent = claude.count.study, waiting = await desk.studyWaiting(added.id); assert.ok(waiting.read > 0 && waiting.read < 160); assert.equal((await store.get('books', added.id)).study, undefined);
  blocked = false; assert.equal(await desk.study(added.id), null); const plan = jobs.length; assert.ok(claude.count.study - sent <= plan - (sent - 1) + 1, 'pages that were read are not asked for again'); assert.equal((await store.get('books', added.id)).study.proven, 160); assert.equal(await desk.studyWaiting(added.id), null);
});

test('taking a book off the shelf while it is being studied leaves nothing behind', async () => {
  const claude = createStandIn({ lines, delay: 15 }), { store, desk, added } = await shelfWith(claude), going = desk.study(added.id); await new Promise((r) => setTimeout(r, 40)); await desk.removeBook(added); const e = await going; assert.equal(e.code, 'cancelled'); assert.equal(await store.get('books', added.id), null); assert.deepEqual(await docsOf(store, added.id), []); assert.equal(desk.state.studies.size, 0);
});

test('pages that never come back are named, and the study can go on without them', async () => {
  const lost = new Set(Array.from({ length: 9 }, (_, i) => String(60 + i))), claude = createStandIn({ lines, slip: async (kind, turn, text) => (kind === 'study' ? { pages: JSON.parse((await createStandIn({ lines }).ask(text)).text).pages.filter((p) => !lost.has(p.p)) } : undefined) }), { store, desk, added } = await shelfWith(claude);
  const e = await desk.study(added.id); assert.equal(e.code, 'pages_missing'); assert.equal(e.count, 9); assert.equal(await desk.study(added.id, { partial: true }), null); const s = (await store.get('books', added.id)).study; assert.equal(s.proven, 151); assert.equal(s.silent.length, 9);
});

test('two books are studied one after the other', async () => {
  const claude = createStandIn({ delay: 2 }), { desk, added } = await shelfWith(claude), other = await desk.addBook({ title: 'Third', author: 'Someone Else', lens: null, pages: Array.from({ length: 12 }, (_, i) => page(i + 1)) }), a = desk.study(added.id), b = desk.study(other.id); assert.equal(desk.state.studies.get(other.id).stage, 'waiting'); assert.equal(await a, null); assert.equal(await b, null); const order = claude.log.filter((x) => ['study', 'digest'].includes(x.kind)).map((x) => (x.text.includes('Someone Else') ? 'b' : 'a')).join(''); assert.match(order, /^a+b+$/);
});
