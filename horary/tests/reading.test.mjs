// The reading of the books, the saved data and the learning, with invented books and a stand-in for Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { castChart } from '../app/js/chart.js';
import { createDesk } from '../app/js/desk.js';
import { openMemoryStore, fitReading, DOC_LIMIT } from '../app/js/store.js';
import { closesWith, opensWith, splitPages, indexPages, locate, citeLabel, PART_BYTES } from '../app/js/library.js';
import { readText, saveBook, readScans } from '../app/js/books.js';
import { createAsker, fitRequest, parseReply, STOPS } from '../app/js/asking.js';
import { checkPart, collectPages, jobPages, partPrompt, planReading, readLibrary, requestsFor, tallyPages } from '../app/js/reader.js';
import { cleanKind, kindPrompt } from '../app/js/kinds.js';
import { judgePrompt, JUDGES, whyPrompt } from '../app/js/council.js';
import { SUBJECTS, topicById, TOPICS } from '../app/js/topics.js';
import { guessTopic, guessSubject } from '../app/js/guess.js';
import { answerWords, sideWords } from '../app/js/voice.js';
import { confidence, strengthOf } from '../app/js/confidence.js';
import { createPlaces } from '../app/js/places.js';
import { createStandIn, pagesOf, standInPlatform } from './standin.mjs';
import { book, data, deskWith, eph, fault, input, jobs, MONTREAL, page, pages, shelf, topic } from './shelf.mjs';

test('every page of every book is in a request, once, and no request is too long', () => {
  const jobs = planReading(shelf, 'full'); assert.ok(jobs.length > 1); assert.deepEqual(jobs.flatMap((j) => j.groups.flatMap((g) => g.pages.map((p) => p.n))), pages.map((p) => p.n)); assert.equal(jobs.reduce((s, j) => s + jobPages(j), 0), 160);
  for (const j of jobs) { const text = partPrompt(j, 'x'.repeat(20000), topic); assert.ok(Buffer.byteLength(text) <= 262144); for (const g of j.groups) for (const p of g.pages) assert.ok(text.includes(p.t)); } assert.ok(shelf[0].parts.every((part) => Buffer.byteLength(JSON.stringify(part)) <= PART_BYTES + 4096));
  // Small books share a request, and letters that need more room than Latin ones are counted as such.
  const small = ['One', 'Two', 'Three'].map((short, i) => ({ book: { ...book, id: short, short }, parts: splitPages(pages.slice(i * 6, i * 6 + 6)) })); assert.equal(planReading(small, 'full').length, 1); assert.equal(planReading(small, 'full')[0].groups.length, 3);
  const greek = Array.from({ length: 90 }, (_, i) => ({ n: i + 1, t: `\u03C6\u03CD\u03BB\u03BB\u03BF ${i + 1} ${'\u65E5\u6708\u661F '.repeat(900)}` })), far = planReading([{ book, parts: splitPages(greek) }], 'full'); assert.equal(far.reduce((s, j) => s + jobPages(j), 0), 90); for (const j of far) assert.ok(Buffer.byteLength(partPrompt(j, 'x'.repeat(20000), topic)) <= 262144);
});

const firstOf = (p) => p.t.split(' ').slice(0, 7).join(' '), lastOf = (p) => p.t.split(' ').slice(-7).join(' '), entry = (p, more = {}) => ({ p: String(p.p ?? `file ${p.n}`), first: firstOf(p), last: lastOf(p), says: '-', notes: [], ...more }), whole = (job, change = () => ({})) => ({ pages: job.groups.flatMap((g) => g.pages.map((p) => entry(p, change(p)))) });
test('a page counts as read only when its first and its last words come back', () => {
  const job = jobs[0], list = job.groups[0].pages, all = checkPart(job, whole(job)); assert.equal(all.missing.length, 0); assert.ok(all.says.every((x) => x.ok));
  const bad = checkPart(job, whole(job, (p) => (p === list[3] ? { last: firstOf(p) } : p === list[5] ? { first: 'made up words that open no page here' } : {}))); assert.deepEqual(bad.missing.map((x) => x.n), [list[3].n, list[5].n]); assert.deepEqual([bad.says[3].seen, bad.says[3].ok, bad.says[5].seen], [true, false, false]);
  const out = whole(job); out.pages.splice(7, 1); assert.deepEqual(checkPart(job, out).missing.map((x) => x.n), [list[7].n]); assert.equal(checkPart(job, null).missing.length, list.length);
  const slip = whole(job, (p) => (p === list[2] ? { first: firstOf(p).replace('a', 'e'), last: lastOf(p).toUpperCase() } : {})); assert.equal(checkPart(job, slip).missing.length, 0, 'a small slip in copying is no missing page');
  const swapped = whole(job); [swapped.pages[0].p, swapped.pages[1].p] = [swapped.pages[1].p, swapped.pages[0].p]; assert.equal(checkPart(job, swapped).missing.length, 0, 'the words decide, not the number');
});

test('a page that ends in a few figures, or holds hardly a word, is still proven or not', () => {
  const table = { n: 1, t: `A TABLE OF HOUSES. ${'12 | 26 | 3 | '.repeat(60)}7 | 4 | 31` }, tail = '16 | 7 | 4 | 31'; assert.ok(closesWith({ n: 1, t: `${table.t.slice(0, -10)}${tail}` }, tail)); assert.ok(!closesWith(table, '16 | 7 | 4 | 32')); assert.ok(!closesWith(table, '31')); assert.ok(opensWith(table, 'A TABLE OF HOUSES. 12 |')); assert.ok(closesWith({ n: 2, t: 'FINIS' }, 'Finis.') && opensWith({ n: 2, t: 'FINIS' }, 'FINIS')); assert.ok(!closesWith({ n: 2, t: 'FINIS' }, ''));
  assert.deepEqual(requestsFor([]), { pages: 0, rest: 11 }); const real = jobs.length, said = requestsFor([{ characters: pages.reduce((s, p) => s + p.t.length, 0), pageCount: pages.length }]).pages; assert.ok(Math.abs(said - real) <= 1, `${said} announced, ${real} sent`);
});

test('a quote is kept only when it stands on a page', () => {
  const index = indexPages(pages), words = pages[40].t.split(' '), true_ = words.slice(30, 46).join(' '), hit = locate(index, true_, pages[40].p); assert.equal(hit?.page.n ?? hit?.n, 41);
  const job = jobs.find((j) => j.groups[0].pages.includes(pages[40])), note = (quote) => ({ quote, applies: 'This speaks to the matter at hand.', facts: ['F2', 'F999'], side: 'yes', weight: 3, kind: 'rule' }), out = checkPart(job, whole(job, (p) => (p === pages[40] ? { notes: [note(true_), note('these words were made up and stand in no book at all anywhere')] } : {})), { c: castChart(eph, MONTREAL), rows: [{ id: 'F2', kind: 'planet', about: [], text: '' }], others: [] });
  assert.equal(out.notes.length, 1); assert.equal(out.dropped, 1); assert.match(out.notes[0].cite, /Nobody p\.\s*37/); assert.deepEqual(out.notes[0].facts, ['F2']); assert.match(citeLabel(book, pages[1]), /file p\.\s*2/);
});

test('answers with words around them, or cut off, are still read', () => {
  assert.deepEqual(parseReply('Here it is: {"notes":[]} Good luck.').notes, []); const cut = parseReply('{"pages":[{"p":"1","first":"a b c","notes":[]},{"p":"2","first":"d e'); assert.equal(cut.pages.length, 1); assert.ok(cut.cut); assert.equal(parseReply('I cannot help with that.'), null); assert.equal(parseReply('{"a":"one\ntwo"}').a, 'one\ntwo');
});

// ---- Asking: limits, refusals and faults ----
const askerFor = (standIn, more = {}) => createAsker(standInPlatform(standIn).ask, { wait: 1, ...more }), readWith = (standIn, { asker, ...more } = {}) => readLibrary({ asker: askerFor(standIn, asker), library: shelf, jobs, facts: '', topic, wait: 1, ...more });
test('pages that were passed over, or whose request failed, are asked for again and fewer at a time', async () => {
  const S = createStandIn({ slip: (kind, n, text) => { if (n === 1) return 'no idea'; if (n === 2) { const got = pagesOf(text).map((p) => ({ p: p.name, first: p.text.split(' ').slice(0, 7).join(' '), last: p.text.split(' ').slice(-7).join(' '), says: '-', notes: [] })); got.splice(4, 3); return { pages: got }; } return undefined; } }), results = await readWith(S), found = collectPages(shelf, results), tally = tallyPages(found);
  assert.deepEqual([tally.pages, tally.proven], [160, 160]); const again = S.log.slice(jobs.length).map((x) => pagesOf(x.text).length); assert.equal(again.reduce((s, x) => s + x, 0), jobPages(jobs[0]) + 3); assert.ok(Math.max(...again) < jobPages(jobs[0]) * 0.7, `${again}`); assert.ok(Object.keys(results).some((id) => id.startsWith('q')));
  const never = createStandIn({ slip: (kind, n, text) => { const all = pagesOf(text), out = all.filter((p) => !p.text.startsWith('Leaf 77.')).map((p) => ({ p: p.name, first: p.text.split(' ').slice(0, 7).join(' '), last: p.text.split(' ').slice(-7).join(' '), says: '-', notes: [] })); return { pages: out.length ? out : [{ p: 'none' }] }; } }), got = tallyPages(collectPages(shelf, await readWith(never))); assert.deepEqual([got.pages, got.proven, got.answered], [160, 159, 159]); assert.equal(never.log.length, jobs.length + 2, 'two more tries and no more');
});
test('a lasting fault ends the reading after three requests, a usage limit at once', async () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ ...jobs[0], id: `j${i}` })), dead = createStandIn({ slip: () => 'no idea' }); await assert.rejects(readWith(dead, { jobs: many }), { code: 'bad_reply' }); assert.ok(dead.log.length <= 5, `${dead.log.length} requests`);
  const limit = createStandIn({ slip: () => { throw fault('rate_limited', { reason: 'usage_limit' }); } }); await assert.rejects(readWith(limit, { jobs: many }), { code: 'rate_limited', reason: 'usage_limit' }); assert.ok(limit.log.length <= 3); assert.ok(STOPS.has('rate_limited'));
});
test('when the service is busy the reading waits once and goes on one at a time; a second time ends it', async () => {
  const waits = [], S = createStandIn({ delay: 3, slip: (kind, n) => { if (n === 2) throw fault('rate_limited'); } }), results = await readWith(S, { asker: { onWait: (on) => waits.push(on) } }); assert.equal(tallyPages(collectPages(shelf, results)).proven, 160); assert.deepEqual(waits, [true, false]); assert.equal(S.log.length, jobs.length + 1);
  const twice = createStandIn({ delay: 1, slip: (kind, n) => { if (n >= 2) throw fault('rate_limited'); } }); await assert.rejects(readWith(twice), { code: 'rate_limited' }); assert.ok(twice.log.length <= 5, `${twice.log.length} requests`);
});
test('the strongest model is asked for, and one refusal is tried again without its name', async () => {
  const S = createStandIn({ slip: (kind, n, text, options) => { if (options.model && n === 1) throw fault('refused'); } }), asker = askerFor(S, { model: 'some-model' }), { value } = await asker.json(partPrompt(jobs[0], '', topic), { work: 'pages' }); assert.ok(value.pages.length); assert.deepEqual(S.log.map((x) => [x.options.model, x.options.modelTier, x.options.effort]), [['some-model', 'complex', 'medium'], [undefined, 'complex', 'medium']]);
  for (const [power, work, want] of [['best', 'judge', ['some-model', 'complex', 'high']], ['mixed', 'pages', [undefined, 'default', undefined]], ['mixed', 'judge', ['some-model', 'complex', 'high']], ['light', 'judge', [undefined, 'complex', undefined]], ['light', 'pages', [undefined, 'default', undefined]]]) { const T = createStandIn(); await askerFor(T, { power, model: 'some-model' }).text(partPrompt(jobs[0], '', topic), { work }); const o = T.log[0].options; assert.deepEqual([o.model, o.modelTier, o.effort], want, `${power} ${work}`); assert.equal(o.cache, false); }
});
test('never more than three requests at once, and the Stop button ends them all', async () => {
  const S = createStandIn({ delay: 4 }); await readWith(S); assert.equal(S.most(), 3); const stop = new AbortController(), T = createStandIn({ delay: 200 }), run = readLibrary({ asker: createAsker(standInPlatform(T).ask, { signal: stop.signal, wait: 1 }), library: shelf, jobs, facts: '', topic, wait: 1, signal: stop.signal }); setTimeout(() => stop.abort(), 20); await assert.rejects(run, { code: 'cancelled' }); assert.equal(T.log.length, 3);
});
test('a stopped reading goes on where it stopped', async () => { const first = { [jobs[0].id]: { id: jobs[0].id, pages: jobPages(jobs[0]), proven: jobPages(jobs[0]), ...checkPart(jobs[0], whole(jobs[0])) } }, S = createStandIn(); await readWith(S, { done: first }); assert.equal(S.log.length, jobs.length - 1); });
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

test('a question put the other way round is explained to Claude and never answered by a bare yes', () => {
  const turned = { ...topicById('job_keep'), ...answerWords(topicById('job_keep'), { asked: 'reverse' }), asked: 'reverse' }, plain = topicById('job_keep'), job = jobs[0], empty = { facts: 'facts', notes: [], memory: '', examples: [] }; assert.equal(turned.yes, 'You keep it');
  const why = (t) => whyPrompt({ facts: 'facts', topic: t, audit: { reason: '', decisive: [], counter: { text: '', reply: '' }, errors: [], timing: {} }, judges: [], parts: [], words: answerWords(t, {}), final: { answer: 'yes', confidence: 50, rules: 'yes' }, memory: '', examples: [], web: null, pictures: '', notes: [] });
  for (const text of [partPrompt(job, 'facts', turned), judgePrompt(JUDGES[0], { ...empty, topic: turned }), why(turned)]) assert.match(text, /the other way round/); for (const text of [partPrompt(job, 'facts', plain), judgePrompt(JUDGES[0], { ...empty, topic: plain }), why(plain)]) assert.doesNotMatch(text, /the other way round/);
  for (const t of TOPICS) for (const asked of ['reverse', 'plain']) for (const subject of [1, 5]) for (const words of Object.values(answerWords(t, { asked, subject, called: 'son' }))) assert.doesNotMatch(words, /^(?:yes|no)\b(?! )|^(?:Yes|No),/, `${t.id}: ${words}`); assert.ok(SUBJECTS.length > 10);
});

test('places are found with their time zone, also without a comma', () => {
  const p = createPlaces(data('places.txt').toString('utf8')); const first = (q) => p.search(q)[0]; assert.equal(first('montreal').zone, 'America/Toronto'); assert.match(first('paris, tx').label, /Texas/); assert.match(first('washington dc').label, /District of Columbia/); assert.equal(first('kolkata').zone, 'Asia/Kolkata'); assert.deepEqual(p.search('x'), []); assert.equal(p.nearest(45.5, -73.57).zone, 'America/Toronto');
});
