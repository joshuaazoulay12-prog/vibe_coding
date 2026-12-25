// The reading of the books, the saved data and the learning, with invented books and a stand-in for Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEphemeris } from '../app/js/ephemeris.js';
import { createDesk } from '../app/js/desk.js';
import { openMemoryStore, fitReading, DOC_LIMIT } from '../app/js/store.js';
import { splitPages, indexPages, locate, citeLabel, PART_BYTES } from '../app/js/library.js';
import { readText, saveBook, readScans } from '../app/js/books.js';
import { planReading, partPrompt, parseReply, checkNotes, readLibrary, jobPages, fitRequest, kindPrompt, cleanKind, verdictPrompt } from '../app/js/reader.js';
import { SUBJECTS, topicById, TOPICS } from '../app/js/topics.js';
import { guessTopic, guessSubject } from '../app/js/guess.js';
import { answerWords, sideWords } from '../app/js/voice.js';
import { reliability, weigher, trackRecord, calibration } from '../app/js/learn.js';
import { confidence, strengthOf } from '../app/js/confidence.js';
import { createPlaces } from '../app/js/places.js';

const data = (name) => readFileSync(new URL(`../app/data/${name}`, import.meta.url)), eph = await loadEphemeris(data('swisseph3.wasm'));
const WORDS = 'ruler house moon applies separates trine square strong weak angle cadent servant letter harvest garden river stone copper market winter summer candle ladder window harbour silver barley orchard saddle lantern'.split(' ');
let seed = 7; const pick = () => WORDS[(seed = (seed * 48271) % 2147483647) % WORDS.length], page = (n, words = 420) => ({ n, p: n > 4 ? n - 4 : undefined, t: `Leaf ${n}. ${Array.from({ length: words }, pick).join(' ')}.` });
const book = { id: 'invented', title: 'An Invented Book', author: 'Nobody', short: 'Nobody', lens: null }, pages = Array.from({ length: 160 }, (_, i) => page(i + 1)), shelf = [{ book, parts: splitPages(pages) }], topic = topicById('job_get');
const MONTREAL = { jd: 2461399.388887512, lat: 45.5088, lon: -73.5878 }, input = (question, id, jd = MONTREAL.jd) => ({ question, background: '', topic: id, ctx: {}, moment: { ...MONTREAL, jd }, clock: 'America/Toronto', whenText: 'some day', place: 'Montreal' });

test('every page of every book is in a request, once, and no request is too long', () => {
  const jobs = planReading(shelf, 'full'); assert.ok(jobs.length > 1); assert.deepEqual(jobs.flatMap((j) => j.groups.flatMap((g) => g.pages.map((p) => p.n))), pages.map((p) => p.n)); assert.equal(jobs.reduce((s, j) => s + jobPages(j), 0), 160);
  for (const j of jobs) { const text = partPrompt(j, 'x'.repeat(20000), topic); assert.ok(Buffer.byteLength(text) <= 262144); for (const g of j.groups) for (const p of g.pages) assert.ok(text.includes(p.t)); } assert.ok(shelf[0].parts.every((part) => Buffer.byteLength(JSON.stringify(part)) <= PART_BYTES + 4096));
});

test('a quote is kept only when it stands on a page', () => {
  const index = indexPages(pages), words = pages[40].t.split(' '), true_ = words.slice(30, 46).join(' '), hit = locate(index, true_, pages[40].p); assert.equal(hit?.page.n ?? hit?.n, 41);
  const job = planReading(shelf, 'full')[0], out = checkNotes(job, { notes: [{ page: '37', quote: true_, applies: 'x', side: 'yes', weight: 3, kind: 'rule' }, { page: '37', quote: 'these words were made up and stand in no book at all anywhere', applies: 'x', side: 'no', weight: 3, kind: 'rule' }] });
  assert.equal(out.notes.length, 1); assert.equal(out.dropped, 1); assert.match(out.notes[0].cite, /Nobody p\.\s*37/); assert.match(citeLabel(book, pages[1]), /file p\.\s*2/);
});

test('answers with words around them, or cut off, are still read', () => {
  assert.deepEqual(parseReply('Here it is: {"notes":[]} Good luck.').notes, []); const cut = parseReply('{"opening":{},"notes":[{"page":"1","quote":"a b c"},{"page":"2","quo'); assert.equal(cut.notes.length, 1); assert.ok(cut.cut); assert.equal(parseReply('I cannot help with that.'), null);
});

const jobs = planReading(shelf, 'full'), good = async () => ({ text: '{"opening":{},"notes":[]}' }), run = (ask, more) => readLibrary({ ask, jobs, facts: '', topic, wait: 1, ...more });
test('one bad answer is asked again; a lasting fault ends the reading after three; a usage limit at once', async () => {
  let calls = 0; const all = await run(async () => (++calls === 1 ? { text: 'no idea' } : good())); assert.equal(Object.keys(all).length, jobs.length); assert.equal(calls, jobs.length + 1);
  calls = 0; const many = Array.from({ length: 9 }, (_, i) => ({ ...jobs[0], id: `j${i}` })); await assert.rejects(readLibrary({ ask: async () => { calls++; return { text: 'no idea' }; }, jobs: many, facts: '', topic, wait: 1 }), { code: 'bad_reply' }); assert.ok(calls <= 4, `${calls} requests`);
  calls = 0; await assert.rejects(readLibrary({ ask: async () => { calls++; throw Object.assign(new Error('limit'), { code: 'rate_limited' }); }, jobs: many, facts: '', topic, wait: 1 }), { code: 'rate_limited' }); assert.ok(calls <= 2);
});
test('a stopped reading goes on where it stopped', async () => { const first = { [jobs[0].id]: { notes: [], pages: 1 } }; let calls = 0; await run(async () => { calls++; return good(); }, { done: first }); assert.equal(calls, jobs.length - 1); });
test('scanned pages: a lasting fault does not use up request after request', async () => { let calls = 0; const pages_ = Array.from({ length: 60 }, (_, i) => ({ n: i + 1, t: '' })); await assert.rejects(readScans({ ask: async () => { calls++; throw Object.assign(new Error('x'), { code: 'upstream_error' }); }, pdf: null, pages: pages_, scanned: pages_.map((p) => p.n), image: async () => new Blob(['x']) })); assert.equal(calls, 3); });

test('a text book is cut into pages, saved and read back whole', async () => {
  const store = openMemoryStore(), text = Array.from({ length: 12 }, (_, i) => `- Page ${i + 1} -\n${page(i + 1, 300).t}`).join('\n'), cut = readText(text); assert.equal(cut.length, 12); const meta = await saveBook(store, { title: 'My Notes', author: 'Anthony Louis', lens: 'louis', pages: cut }); assert.equal(meta.short, 'Louis');
  const parts = (await store.list('parts')).filter((p) => p.book === meta.id); assert.equal(parts.flatMap((p) => p.pages).map((p) => p.t).join('|'), cut.map((p) => p.t).join('|')); const again = await saveBook(store, { title: 'My Notes', author: 'Anthony Louis', lens: 'louis', pages: cut }); assert.notEqual(again.id, meta.id);
});
test('a long reading is trimmed to fit, and what the judgement refers to stays', () => { const notes = Array.from({ length: 900 }, (_, i) => ({ id: `N${i + 1}`, weight: 1 + (i % 3), quote: 'word '.repeat(60), applies: 'x'.repeat(200) })), out = fitReading({ verdict: { headline: 'see', sections: [{ notes: ['N1', 'N4'] }] }, notes }); assert.ok(Buffer.byteLength(JSON.stringify(out)) <= DOC_LIMIT); assert.ok(['N1', 'N4'].every((id) => out.notes.some((n) => n.id === id))); assert.ok(out.unsaved > 0); });
test('a judgement request that is too long drops the lightest notes first', () => { const notes = Array.from({ length: 300 }, (_, i) => ({ id: `N${i}`, weight: 1 + (i % 3), t: 'z'.repeat(1000) })), r = fitRequest((some) => some.map((n) => n.t).join(''), notes, 150000); assert.ok(Buffer.byteLength(r.text) <= 150000); assert.ok(r.left > 0); });

test('the kind of question and who it is about are read from the words', () => {
  for (const [q, id] of [['Will I get the job at the bank?', 'job_get'], ['Where is my passport?', 'lost'], ['Am I pregnant?', 'pregnant'], ['Will he call me?', 'message'], ['Will my house sell this spring?', 'property_sell'], ['Was my bike stolen?', 'stolen'], ['Will we win the lawsuit?', 'lawsuit'], ['Will my cat come home? She is missing.', 'pet_lost']]) assert.equal(guessTopic(q), id, q);
  for (const [q, id, house] of [['Will my mother recover from the flu?', 'health', 10], ['Will my son pass the exam?', 'study', 5], ['Is my husband going to recover?', 'health', 7], ['Will I recover?', 'health', 1], ['Where is my passport?', 'lost', 1]]) assert.equal(guessSubject(q, id), house, q);
});

test('outcomes move the weights slowly and within bounds', () => {
  const chart = (actual, n) => Array.from({ length: n }, (_, i) => ({ id: `${actual}${i}`, topic: 'job_get', answer: 'yes', confidence: 60, actual, outcome: actual === 'yes' ? 'right' : 'wrong', testimonies: [{ id: 'path.trine', points: 3 }, { id: 'moon.weak', points: -1 }] })), w = (list, id) => weigher(reliability(list))(id);
  assert.equal(w([], 'path.trine'), 1); assert.ok(w(chart('yes', 3), 'path.trine') > 1 && w(chart('yes', 3), 'path.trine') < 1.15); assert.ok(w(chart('no', 8), 'path.trine') < 0.8 && w(chart('no', 8), 'moon.weak') > 1); assert.ok(w(chart('no', 500), 'path.trine') >= 0.5 && w(chart('yes', 500), 'path.trine') <= 1.45);
  assert.ok(trackRecord(chart('no', 20), 'job_get').factor < 0.8); assert.ok(trackRecord(chart('yes', 40), 'job_get').factor > 1.05); assert.equal(calibration([...chart('yes', 3), ...chart('no', 1)]).find((b) => b.from === 45).right, 3);
});

test('confidence stays between 0 and 97 and falls when anything speaks against it', () => {
  const result = (score, agreement = 1, cautions = []) => ({ topic: { sides: sideWords(topic) }, score, answer: score > 0 ? 'yes' : 'no', agreement, cautions, lenses: [{ counted: true, score }], testimonies: [] }), v = (r, more) => confidence(r, { steady: { same: 4, total: 4, runs: [] }, ...more }).value;
  for (const s of [-60, -4, 0.1, 4, 60]) { const x = v(result(s)); assert.ok(x >= 0 && x <= 97); } assert.ok(v(result(8)) > v(result(3))); assert.ok(v(result(8)) > v(result(8, 0.4))); assert.ok(v(result(8)) > v(result(8, 1, [{ id: 'a', cost: 0.1, schools: ['lilly'] }]))); assert.ok(v(result(8)) > v(result(8), { steady: { same: 1, total: 4, runs: [] } })); assert.ok(strengthOf(0) === 0 && strengthOf(5) < 1);
});

test('a chart is judged, saved, settled and learned from', async () => {
  const store = openMemoryStore(), desk = createDesk({ platform: { hosted: false }, eph, store, rest: () => null }); desk.start(); const { record, saving } = await desk.cast(input('Will I get the job at the bank?', 'job_get')); assert.equal(await saving, null); assert.ok(['yes', 'no', 'unclear'].includes(record.answer) && record.confidence >= 0 && record.confidence <= 100 && record.testimonies.length > 3);
  const again = await desk.cast(input('Will I get the job at the bank?', 'job_get')); assert.equal(again.record.score, record.score); await desk.settle(record.id, { actual: record.answer === 'yes' ? 'no' : 'yes', story: 'It went the other way.' }); assert.equal(desk.find(record.id).outcome, 'wrong');
  const after = await desk.cast(input('Will I get the job at the bank?', 'job_get')); await again.saving; await after.saving; assert.ok(Math.abs(after.record.score) < Math.abs(record.score), `${record.score} then ${after.record.score}`); assert.equal((await store.list('charts')).length, 3); assert.equal(desk.learned().settled, 1);
});

// ---- The kind of question, asked of a stand-in for Claude ----
const claude = (reply, more = {}) => ({ hosted: true, met: () => true, limits: async () => ({ claude: true, images: 0, webSearch: false, bytes: 262144 }), ask: async (text, options) => { claude.last = { text, options }; const r = typeof reply === 'function' ? await reply(text, options) : reply; return { text: typeof r === 'string' ? r : JSON.stringify(r) }; }, ...more });
const deskWith = (platform, store = openMemoryStore()) => { const desk = createDesk({ platform, eph, store, rest: () => null, wait: 1 }); desk.start(); return desk; };

test('the request to sort a question names every kind and carries no chart', () => {
  const text = kindPrompt({ question: 'Will my nephew keep his job?', background: 'He works nights.' }); for (const t of TOPICS) assert.ok(text.includes(`\n${t.id}: ${t.label}`), t.id); assert.ok(text.includes('He works nights.') && !/ephemeris|cusp/i.test(text) && text.length < 14000);
  assert.match(kindPrompt({ question: 'x', topic: 'job_keep', subject: 7 }), /already chosen the kind job_keep[^]*about 7/); assert.equal(cleanKind({ kind: 'job_keep', person: 'boss' }), null); assert.equal(cleanKind({ kind: '__proto__', person: 1 }), null); assert.equal(cleanKind({ kind: 'other', person: 1, house: 14 }).house, undefined); assert.equal(cleanKind({ kind: 'health', person: 4, called: '<b>x</b>' }).called, ''); assert.equal(cleanKind({ kind: 'health', person: 4, called: "my sister's son" }).called, 'sister\u2019s son');
});

test('Claude settles the kind and the person, and what was chosen by hand stands', async () => {
  const reply = { kind: 'job_keep', person: 7, called: "sister's son", house: 0, sides: '', asked: 'reversed', nobody: false, self: '', other: '' }, desk = deskWith(claude(reply)), question = 'Is the axe about to come down on my sister\u2019s son?';
  assert.deepEqual(await desk.decide({ question }), { topic: 'job_keep', ctx: { subject: 7, called: 'sister\u2019s son', asked: 'reverse' }, kind: { by: 'claude' } });
  assert.equal(claude.last.options.cache, false); const kept = await desk.decide({ question, pick: { topic: 'health' } }); assert.equal(kept.topic, 'health'); assert.equal(kept.ctx.subject, 7); assert.equal(kept.ctx.asked, 'plain', 'the wording Claude gave for another kind is not used'); assert.equal(kept.kind.by, 'you');
  assert.equal((await desk.decide({ question, pick: { subject: 3 } })).ctx.subject, 3); claude.last = null; await desk.decide({ question, pick: { topic: 'health', subject: 5 } }); assert.equal(claude.last, null, 'nothing is asked when both were chosen by hand');
  const love = deskWith(claude({ kind: 'love_will', person: 1, asked: 'straight', nobody: true, self: '', other: 'man' })); await love.prefer({ me: 'woman' }); assert.deepEqual((await love.decide({ question: 'Will I ever marry?' })).ctx, { subject: 1, open: true, me: 'woman', them: 'man' });
});

test('when Claude cannot say, the guess from the words stands, and an unknown kind is never guessed', async () => {
  const question = 'Will my mother recover?', want = { topic: 'health', ctx: { subject: 10, called: 'mother' }, kind: { by: 'words' } };
  for (const bad of ['no idea', '{"kind":"nonsense","person":1}', () => { throw Object.assign(new Error('no'), { code: 'upstream_error' }); }]) assert.deepEqual(await deskWith(claude(bad)).decide({ question }), want);
  const never = deskWith(claude(() => new Promise(() => {}))), started = Date.now(); assert.equal(await never.sort({ question }, { ms: 30 }), null); const stop = new AbortController(); setTimeout(() => stop.abort(), 30); assert.deepEqual(await never.decide({ question, signal: stop.signal }), want); assert.ok(Date.now() - started < 2000);
  assert.equal(await deskWith(claude('?')).decide({ question: 'Blue or green?' }), null); assert.equal((await deskWith(claude('?')).decide({ question: 'Blue or green?', pick: { topic: 'other', house: 3 } })).ctx.house, 3);
});

test('a chart can be judged again as another kind, and the old reading goes', async () => {
  const store = openMemoryStore(), desk = deskWith({ hosted: false }, store), { record, saving } = await desk.cast({ ...input('Will I get the job at the bank?', 'job_get'), ctx: { subject: 1, limitDays: 9 } }); await saving; await store.set('readings', record.id, { verdict: { headline: 'old' }, notes: [], talk: [{ q: 'a', a: 'b' }] });
  await desk.rejudge(record.id, { topic: 'job_keep', ctx: { subject: 5, called: 'son', asked: 'reverse' } }); const now = desk.find(record.id); assert.equal(now.topic, 'job_keep'); assert.equal(now.ctx.limitDays, undefined, 'a post that is kept is no event with a last day'); assert.equal(now.kind.by, 'you'); assert.equal(now.reading, null); assert.equal(now.moment.jd, record.moment.jd); assert.notDeepEqual(now.testimonies, record.testimonies);
  assert.deepEqual(await store.get('readings', record.id), { id: record.id, talk: [{ q: 'a', a: 'b' }] }); assert.deepEqual(answerWords(topicById('job_keep'), now.ctx), { yes: 'They keep it', no: 'They leave or lose it' }); assert.equal((await store.list('charts')).length, 1);
});

test('a running reading is stopped and starts afresh when the kind is changed', async () => {
  const store = openMemoryStore(); await saveBook(store, { ...book, pages }); let part = 0; const asked = [];
  const desk = deskWith(claude((text, { signal }) => { asked.push(text); part++; if (asked.length <= 2) return new Promise((_, no) => signal.addEventListener('abort', () => no(Object.assign(new Error('x'), { code: 'cancelled' })))); return text.includes('final judgement') ? { answer: 'yes', confidence: 60, headline: 'It is so.', sections: [{ title: 'Who is who', text: 'Words.' }], for: [], against: [] } : { opening: {}, notes: [] }; }), store);
  await new Promise((r) => setTimeout(r, 20)); const { record, saving } = await desk.cast(input('Will I get the job at the bank?', 'job_get')); await saving; const reading = desk.read(record.id, { mode: 'full' }); await new Promise((r) => setTimeout(r, 60)); assert.ok(desk.state.runs.get(record.id).busy);
  await desk.rejudge(record.id, { topic: 'wage', ctx: { subject: 1 } }); await reading; for (let i = 0; i < 100 && !desk.find(record.id).reading; i++) await new Promise((r) => setTimeout(r, 20)); assert.equal(desk.find(record.id).topic, 'wage'); assert.equal(desk.find(record.id).reading?.headline, 'It is so.'); assert.ok(asked.at(-1).includes(topicById('wage').label) && !asked.at(-1).includes(topicById('job_get').label));
});

test('a question put the other way round is explained to Claude and never answered by a bare yes', () => {
  const turned = { ...topicById('job_keep'), ...answerWords(topicById('job_keep'), { asked: 'reverse' }), asked: 'reverse' }, plain = topicById('job_keep'), job = jobs[0]; assert.equal(turned.yes, 'You keep it');
  assert.match(partPrompt(job, 'facts', turned), /the other way round/); assert.match(verdictPrompt({ facts: 'facts', topic: turned, notes: [] }), /the other way round[^]*headline/); for (const text of [partPrompt(job, 'facts', plain), verdictPrompt({ facts: 'facts', topic: plain, notes: [] })]) assert.doesNotMatch(text, /the other way round/);
  for (const t of TOPICS) for (const asked of ['reverse', 'plain']) for (const subject of [1, 5]) for (const words of Object.values(answerWords(t, { asked, subject, called: 'son' }))) assert.doesNotMatch(words, /^(?:yes|no)\b(?! )|^(?:Yes|No),/, `${t.id}: ${words}`); assert.ok(SUBJECTS.length > 10);
});

test('places are found with their time zone, also without a comma', () => {
  const p = createPlaces(data('places.txt').toString('utf8')); const first = (q) => p.search(q)[0]; assert.equal(first('montreal').zone, 'America/Toronto'); assert.match(first('paris, tx').label, /Texas/); assert.match(first('washington dc').label, /District of Columbia/); assert.equal(first('kolkata').zone, 'Asia/Kolkata'); assert.deepEqual(p.search('x'), []); assert.equal(p.nearest(45.5, -73.57).zone, 'America/Toronto');
});
