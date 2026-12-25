// The work behind the screens: casting and judging, saving, the reading of the books, outcomes and
// what they teach. It knows nothing about the page, so it can be tested on its own.
import { article, judge } from './judge.js';
import { confidence, steadiness } from './confidence.js';
import { bodyParts, whereLost } from './describe.js';
import { topicById } from './topics.js';
import { contextFor, guessSubject, guessTopic } from './guess.js';
import { aboutSelf, aboutThem, answerWords, nameOf } from './voice.js';
import { actualSign, balance, calibration, judgeWeights, lensRecord, reliability, review, similar, trackRecord, weigher } from './learn.js';
import { applyReview, awaiting, cleanReview, emptyMemory, forgetChart, happenedWords, recall, reviewPrompt, rulesNow, saidWords, settledOnly, tallyCharts } from './memory.js';
import { createDrafts, createLibrary, removeBook, sameText, saveBook, saveFree } from './books.js';
import { fitReading, newId } from './store.js';
import { daysUntil, deadlineIn, deadlineOf, takesDeadline, withDeadline } from './deadline.js';
import { isSharp } from './time.js';
import { createAsker, fitRequest, oneDoor, parseReply, prose, STOPS } from './asking.js';
import { cleanKind, kindPrompt } from './kinds.js';
import { factText } from './facts.js';
import { finerPoints } from './finer.js';
import { followPrompt, searchWeb } from './talk.js';
import { chartTools, quotedPages } from './tools.js';
import { correct, GUIDE } from './council.js';
import { createReading, rowsOf } from './reading.js';
import { SCHOOLS } from './schools.js';
import { createStudy, lensSettings } from './study.js';

const plainWords = (t) => String(t).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const slim = (t) => ({ id: t.id, group: t.group, points: Math.round(t.points * 100) / 100, text: t.text, refs: t.refs, schools: t.schools });

export function createDesk({ platform, eph, store, rest = () => new Promise((r) => setTimeout(r, 0)), wait }) {
  const state = { charts: [], books: [], cases: [], prefs: {}, memory: emptyMemory(), ready: { charts: false, books: false }, stale: false, trouble: null, runs: new Map(), lessons: new Map(), studies: new Map() }, listeners = new Set(), library = createLibrary(store), pictures = new Map();
  // What the person waits for goes to Claude at once; the long work shares one door.
  const calm = Object.assign(Object.create(platform), { ask: oneDoor(platform.ask) });
  const tell = (what, id) => { for (const f of listeners) f(what, id); };
  const find = (id) => state.charts.find((c) => c.id === id);
  const place = (record) => { const i = state.charts.findIndex((c) => c.id === record.id); state.charts = i < 0 ? [record, ...state.charts] : state.charts.map((c, k) => (k === i ? record : c)); };
  const lensBooks = () => [...new Set(state.books.map((b) => b.lens).filter(Boolean))];
  const loadCases = () => store.list('cases').then((rows) => { state.cases = rows.flatMap((r) => r.cases ?? []); tell('cases'); }).catch(() => {});
  async function keep(record) { place(record); tell('chart', record.id); try { await store.set('charts', record.id, record); state.trouble = null; } catch (e) { state.trouble = e; tell('trouble'); throw e; } }

  function start() {
    const fail = (e) => { state.trouble = e; tell('trouble'); };
    const stops = [
      store.watch('charts', (rows, cached) => { state.charts = rows.sort((a, b) => String(b.made).localeCompare(String(a.made))); state.stale = cached; state.ready.charts ||= !cached || rows.length > 0; tell('charts'); }, fail),
      store.watch('books', (rows, cached) => { state.books = library.sorted(rows); state.ready.books ||= !cached || rows.length > 0; tell('books'); }, fail),
    ];
    loadCases();
    store.get('settings', 'prefs').then((p) => { if (p) { state.prefs = { ...p, ...state.prefs }; tell('prefs'); } }).catch(() => {});
    store.get('settings', 'memory').then((m) => { if (m?.rules) { state.memory = { ...emptyMemory(), ...m }; tell('memory'); } }).catch(() => {});
    return () => stops.forEach((f) => f?.());
  }

  /** The learned weights in force for a chart, so the same judgement can be shown again later. */
  const weights = (result, weight) => Object.fromEntries([...new Set(result.lenses.flatMap((l) => l.testimonies.map((t) => t.id)))].map((id) => [id, Math.round(weight(id) * 1000) / 1000]).filter(([, w]) => w !== 1));
  /** Judges a record's moment again with everything known now. */
  async function assess(record, reading) {
    const past = settledOnly(state.charts, record.id), weight = weigher(reliability(past)), lensSets = lensSettings(state.books), ctx = { ...record.ctx, books: lensBooks(), lensSets, weight }, result = judge(eph, record.moment, record.topic, ctx), steady = await steadiness(eph, record.moment, record.topic, ctx, result, rest, isSharp(record)), track = trackRecord(past, record.topic), c = confidence(result, { steady, reading, track, trust: balance(past) });
    const L = result.lead;
    return { result, fields: {
      answer: c.answer, confidence: c.value, complete: c.complete, factors: c.factors, score: Math.round(result.score * 100) / 100, ruleAnswer: result.answer, agreement: result.agreement, weights: weights(result, weight), lensSets: Object.keys(lensSets).length ? lensSets : null, testimonies: result.testimonies.map(slim), cautions: result.cautions.map(({ id, cost, text, refs }) => ({ id, cost, text, refs })),
      lenses: result.lenses.map((l) => ({ id: l.school.id, score: Math.round(l.score * 100) / 100, counted: l.counted })), timings: result.timings.slice(0, 10).map(({ sky, ...t }) => t), lead: result.timing ? { planet: result.timing.planet, exact: result.timing.exact ?? null, amount: result.timing.amount, lilly: result.timing.lilly, houlding: result.timing.houlding, days: result.timing.days } : null,
      hour: L.chart.hour?.ruler ?? null, rising: L.chart.houses[1].sign,
    } };
  }

  /** Asks Claude which kind of question this is and whom it is about. Null when it cannot say in time. The first request of a visit may wait for the person's consent, so it gets longer. */
  async function sort(input, { signal, ms = platform.met?.() === false ? 90000 : 25000 } = {}) {
    const control = new AbortController(), off = () => control.abort(); signal?.addEventListener('abort', off, { once: true }); let timer;
    try {
      const ask = platform.ask(kindPrompt(input), { modelTier: 'default', cache: false, signal: control.signal }), late = new Promise((_, no) => { control.signal.addEventListener('abort', () => no(new Error('late')), { once: true }); timer = setTimeout(off, ms); }); ask.catch(() => {});
      return cleanKind(parseReply((await Promise.race([ask, late])).text));
    } catch { return null; } finally { clearTimeout(timer); signal?.removeEventListener('abort', off); }
  }
  /**
   * Settles the kind of question and the person before a chart is judged. What was chosen by hand stands; Claude is asked for the
   * rest, and when it cannot be asked the guess from the words stands. `pick` holds the choices made by hand: topic, subject, house,
   * sides, me, them, limit. `asked` is the local day of the question ({ year, month, day }), `jd` and `offset` its moment. Null when nobody can tell the kind.
   */
  async function decide({ question, background = '', pick = {}, ask = true, signal, asked = null, jd = null, offset = 0 }) {
    const has = (k) => pick[k] !== undefined, c = ask && !(has('topic') && has('subject')) ? await sort({ question, background, topic: pick.topic, subject: pick.subject, today: asked ? new Date(Date.UTC(asked.year, asked.month - 1, asked.day)).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) : '' }, { signal }) : null;
    const topic = pick.topic ?? c?.topic ?? guessTopic(question); if (!has('topic') && !has('house') && !c && topic === 'other') return null;
    const same = c?.topic === topic, subject = pick.subject ?? c?.subject, find = (k) => (has(k) ? pick[k] : same && c[k] ? c[k] : undefined), known = subject ?? guessSubject(question, topic);
    const ctx = contextFor(question, topic, { subject: known, called: c?.subject === known ? c.called : undefined, house: find('house'), sides: find('sides'), me: has('me') ? pick.me : known === 1 && state.prefs.me ? state.prefs.me : find('me'), them: find('them'), ...(same ? { asked: c.asked, open: c.open, when: c.when } : {}) });
    // The last day: by hand first, then as Claude reads it, then from the words. Claude may also find that a date in the question sets no limit.
    const [last, by] = has('limit') ? [pick.limit, 'you'] : same && c.limit !== undefined ? [c.limit, 'claude'] : [asked ? deadlineIn(question, topic, asked)?.date : '', 'words'], holds = last && jd !== null && takesDeadline(topicById(topic)) && daysUntil(last, jd, offset) > 0;
    return { topic, ctx: withDeadline(ctx, holds ? last : null, by, jd, offset), kind: { by: has('topic') ? 'you' : c ? 'claude' : 'words' } };
  }

  /** Casts and judges. `saving` resolves to null once the chart is stored, or to what went wrong.
   * input: { question, background, topic, ctx, kind, moment:{jd,ms,lat,lon}, sharp, clock, whenText, offset, place, depth, power, web, replaces?, images:[{blob,name}] } */
  async function cast(input) {
    const id = newId(), { images = [], ...rest_ } = input, record = { id, made: new Date().toISOString(), outcome: null, actual: null, reading: null, images: images.map((x) => ({ name: x.name })), ...rest_ };
    const { fields } = await assess(record, null); Object.assign(record, fields);
    if (images.length) pictures.set(id, images.map((x) => x.blob));
    const saving = keep(record).then(async () => {
      if (record.replaces && find(record.replaces)) await aside(record.replaces, { why: 'corrected', by: id });
      if (!images.length) return; const saved = []; let lost = 0;
      for (const x of images) { try { const up = await platform.upload(x.blob); saved.push({ name: x.name, ...(up ? { asset: up.id } : {}) }); if (!up) lost++; } catch { saved.push({ name: x.name }); lost++; } }
      await keep({ ...find(id), images: saved, picturesLost: lost });
    }).then(() => null, (e) => e);
    return { record, saving };
  }
  /** Keeps a chart out of the memory without losing it. `why`: corrected (another chart has the right time or place) or yours. */
  const aside = (id, { why = 'yours', by = null } = {}) => keep({ ...find(id), aside: { at: new Date().toISOString(), why, ...(by ? { by } : {}) } });
  const countAgain = (id) => keep({ ...find(id), aside: null });
  /** The latest chart cast for the same words, unless it was put aside. */
  const askedBefore = (question) => { const w = plainWords(question); return w ? state.charts.filter((r) => !r.aside && plainWords(r.question) === w).sort((a, b) => String(b.made).localeCompare(String(a.made)))[0] ?? null : null; };

  /** The full chart behind a saved record, for the figure, the tables and the reader. */
  function open(id) {
    const record = find(id); if (!record) return null;
    const result = judge(eph, record.moment, record.topic, { ...record.ctx, books: record.lenses?.filter((l) => l.counted).map((l) => l.id) ?? [], lensSets: record.lensSets ?? {}, weight: (t) => record.weights?.[t] ?? 1 }), chart = result.lead.chart, S = result.significators, topic = result.topic;
    const describe = topic.mode === 'lost' ? { title: 'Where to look', rows: whereLost(chart, S.quesitedHouse, S.quesited).out } : ['health', 'survive'].includes(topic.mode) ? { title: 'Parts of the body shown', rows: bodyParts(chart, S.querentHouse, topic.mode === 'health' ? S.quesitedHouse : ((S.querentHouse + 4) % 12) + 1) } : null;
    if (describe) describe.rows = describe.rows.map((x) => ({ ...x, text: article(aboutSelf(topic, record.ctx) ? x.text : aboutThem(x.text, nameOf(topic, record.ctx))) }));
    return { record, result, chart, describe, finer: () => finerPoints(eph, result, { question: record.question, placeText: record.place, zone: record.clock }) };
  }
  /** The numbered facts of a saved chart, with everything needed to hold a statement against it. */
  function factsOf(id) { const { record, result, describe } = open(id), rows = rowsOf(record, result, eph, describe); return { result, rows, text: factText(rows), chart: { c: result.lead.chart, rows, others: result.lenses.map((l) => l.chart) } }; }

  /** Earlier charts and worked examples that resemble this one. */
  function alike(record) {
    const own = similar(settledOnly(state.charts, record.id), record.topic, record.testimonies ?? [], 4), cases = similar(state.cases, record.topic, record.testimonies ?? [], 4).filter((x) => x.overlap > 0.12);
    return { own: own.map((x) => x.record), cases: cases.map((x) => x.record) };
  }
  /** Everything earlier charts have to say to a new one: working rules, similar charts, every other outcome, and who was right how often. */
  function memoryFor(record, fields = record) { const past = settledOnly(state.charts, record.id); return { ...recall({ charts: state.charts, memory: state.memory, cases: state.cases, record, testimonies: fields.testimonies ?? [], table: reliability(past), voices: balance(past) }), judges: judgeWeights(past) }; }

  async function picturesFor(record) {
    if (pictures.has(record.id)) return pictures.get(record.id); const out = [];
    for (const x of record.images ?? []) if (x.asset) { const blob = await platform.picture(x.asset); if (blob) out.push(blob); }
    return out;
  }
  const loadShelf = (progress) => library.load(state.books, progress), loadBook = async (id) => { const book = state.books.find((b) => b.id === id) ?? (await store.get('books', id)); if (!book) throw new Error('This book is no longer on the shelf.'); return (await library.load([book]))[0]; };
  const studies = createStudy({ platform: calm, store, eph, state, tell, loadBook, loadCases, guide: GUIDE, wait, rest });
  const { read, reading, pagesOf, drop } = createReading({ platform: calm, store, eph, state, tell, find, open, assess, loadShelf, memoryFor, picturesFor, keep, wait });

  /** Judges the same moment again as another kind of question or about somebody else. A reading made for the old kind no longer fits and goes; one that was running starts afresh. */
  async function rejudge(id, { topic, ctx, limit }) {
    const run = state.runs.get(id), again = run?.busy ? { mode: run.mode, web: run.web, power: run.power } : null; if (run?.busy) { run.stop(); await run.over; } state.runs.delete(id);
    const old = find(id), was = deadlineOf(old), last = takesDeadline(topicById(topic)) ? limit ?? was : null, record = { ...old, topic, ctx: withDeadline(ctx, last || null, last === was ? old.ctx.limitBy ?? 'you' : 'you', old.moment.jd, old.offset ?? 0), kind: { by: 'you' }, reading: null }, { fields } = await assess(record, null);
    await drop(id); await keep({ ...record, ...fields }); if (again) read(id, again); return find(id);
  }

  /** One more request about a chart: a question, pictures, or both. Claude may open the books, the sky and earlier charts while it answers. The answer is held against the chart and kept with the reading. */
  async function follow(id, { text, images = [], web = false, onText, onStep, signal }) {
    const record = find(id), facts = factsOf(id), saved = await reading(id), limits = await platform.limits(), notes = saved?.notes ?? [], talk = saved?.talk ?? [], heard = [], asker = createAsker(platform.ask, { power: state.prefs.power ?? 'best', model: state.prefs.model ?? '', signal, wait });
    if (images.length > limits.images) throw new Error(limits.images ? `Claude takes up to ${limits.images} pictures at a time here.` : 'Claude cannot look at pictures in this view.');
    let found = null; if (web && limits.webSearch) { onStep?.('searching'); try { found = await searchWeb({ asker, question: record.question, more: text, when: record.whenText }); } catch (e) { if (STOPS.has(e?.code)) throw e; found = { text: 'The web search did not work, so nothing was looked up.', sources: [] }; } }
    onStep?.('thinking'); const shelf = state.books.length ? await loadShelf() : [], tools = limits.tools ? chartTools({ shelf, eph, record, charts: state.charts, heard }).slice(0, limits.tools) : [];
    const request = fitRequest((some) => followPrompt({ facts: facts.text, verdict: saved?.verdict, notes: some, talk: talk.slice(-4), text, images: images.length, web: found, tools: tools.length > 0 }), notes, limits.bytes - 6000), r = await asker.text(request.text, { work: 'judge', onText, images: images.map((x) => x.blob), ...(tools.length ? { tools } : {}) });
    const answer = { text: prose(r.text, 12000) }; onStep?.('checking'); const checked = await correct(asker, [{ where: 'answer', get: () => answer.text, set: (t) => { answer.text = t; } }], facts.text, facts.chart).catch((e) => { if (e?.code === 'cancelled') throw e; return { found: 0, fixed: 0, left: [] }; });
    const kept = []; for (const x of images) { try { const up = await platform.upload(x.blob); kept.push({ name: x.name, ...(up ? { asset: up.id } : {}) }); } catch { kept.push({ name: x.name }); } }
    const quotes = quotedPages(shelf, answer.text).slice(0, 12), entry = { at: new Date().toISOString(), q: text, a: answer.text, images: kept, sources: found?.sources ?? [], ...(quotes.length ? { quotes } : {}), ...(heard.length ? { heard: heard.slice(0, 30) } : {}), ...(checked.left.length ? { flags: checked.left } : {}), ...(r.truncated ? { cut: true } : {}) };
    await store.change('readings', id, (now) => fitReading({ ...now, talk: [...(now?.talk ?? []), entry].slice(-40) })); return entry;
  }
  const stop = (id) => state.runs.get(id)?.stop();

  const saveMemory = async (edit) => { try { await store.change('settings', 'memory', (old) => edit({ ...emptyMemory(), ...(old ?? state.memory) })); state.memory = { ...emptyMemory(), ...(await store.get('settings', 'memory')) }; } catch (e) { state.trouble = e; tell('trouble'); } tell('memory'); };
  /** Records what really happened, then has Claude work out what it teaches. actual: 'yes' | 'no' | 'partly'. Resolves to the error when the lesson could not be written; the outcome is kept in any case. */
  async function settle(id, { actual, happened = '', story = '' }) {
    const record = find(id), outcome = actual === 'partly' ? 'partly' : record.answer === 'unclear' ? 'open' : actual === record.answer ? 'right' : 'wrong';
    await keep({ ...record, actual, outcome, happened, story, lesson: '', review: null, settledAt: new Date().toISOString() }); if (state.memory.rules.length) await saveMemory((m) => forgetChart(m, id));
    return learnFrom(id);
  }
  /** Works out the lesson of an outcome that is already recorded, and writes it into the memory. */
  async function learnFrom(id) {
    if (!platform.hosted) return undefined; const control = new AbortController(); state.lessons.get(id)?.abort(); state.lessons.set(id, control); tell('chart', id);
    try {
      const r = find(id), facts = factsOf(id), saved = await reading(id), rules = rulesNow(state.memory, state.charts, topicById(r.topic).group), group = topicById(r.topic).group, lessons = settledOnly(state.charts, id).filter((x) => x.lesson && topicById(x.topic)?.group === group).slice(0, 6).map((x) => `${x.outcome}: ${x.lesson}`);
      const asker = createAsker(platform.ask, { power: state.prefs.power ?? 'best', model: state.prefs.model ?? '', signal: control.signal, wait }), { value } = await asker.json(reviewPrompt({ facts: facts.text, record: r, verdict: saved?.verdict, rules, lessons }), { good: (v) => typeof v.lesson === 'string' && v.lesson.length > 20 }), taught = cleanReview(value, facts.rows, rules);
      if (!find(id)?.actual || control.signal.aborted) return undefined; const { rules: drawn, lesson, ...rest_ } = taught; await keep({ ...find(id), lesson, review: { at: new Date().toISOString(), ...rest_, rules: drawn } }); await saveMemory((m) => applyReview(m, taught, find(id))); return undefined;
    } catch (e) { return e?.code === 'cancelled' ? undefined : e; } finally { if (state.lessons.get(id) === control) state.lessons.delete(id); tell('chart', id); }
  }
  async function unsettle(id) { state.lessons.get(id)?.abort(); await keep({ ...find(id), actual: null, outcome: null, happened: '', story: '', lesson: '', review: null, settledAt: null }); if (state.memory.rules.length) await saveMemory((m) => forgetChart(m, id)); }
  async function remove(id) {
    const r = find(id); stop(id); await state.runs.get(id)?.over; state.lessons.get(id)?.abort(); state.charts = state.charts.filter((c) => c.id !== id); state.runs.delete(id); tell('charts'); await store.remove('charts', id); const gone = await drop(id, { talk: false }); if (state.memory.rules.length) await saveMemory((m) => forgetChart(m, id));
    for (const x of [...(r?.images ?? []), ...(gone?.talk ?? []).flatMap((t) => t.images ?? [])]) if (x.asset) await platform.forget(x.asset).catch(() => {});
  }
  async function prefer(more) { state.prefs = { ...state.prefs, ...more }; await store.set('settings', 'prefs', state.prefs).catch(() => {}); }

  /** What the outcomes have taught so far. */
  function learned() {
    const settled = settledOnly(state.charts), table = [...reliability(settled).values()], text = new Map(); for (const r of settled) for (const t of r.testimonies ?? []) if (!text.has(t.id)) text.set(t.id, t.text);
    return { settled: settled.length, tally: tallyCharts(state.charts), track: trackRecord(settled, 'general').all, bands: calibration(settled), rows: table.map((x) => ({ ...x, text: text.get(x.id) })).sort((a, b) => Math.abs(b.weight - 1) - Math.abs(a.weight - 1) || b.total - a.total), charts: settled, rules: rulesNow(state.memory, state.charts), trust: balance(settled), judges: judgeWeights(settled), lenses: lensRecord(settled, SCHOOLS.map((s) => s.id)), awaiting: awaiting(state.charts) };
  }

  return { state, start, sort, decide, cast, aside, countAgain, askedBefore, rejudge, open, read, follow, stop, reading, pagesOf, settle, learnFrom, unsettle, remove, prefer, alike, learned, memoryFor, review, actualSign, factsOf, find, saidWords, happenedWords, on: (f) => { listeners.add(f); return () => listeners.delete(f); },
    asker: (more) => createAsker(calm.ask, { power: state.prefs.power ?? 'best', model: state.prefs.model ?? '', wait, ...more }), drafts: createDrafts(store),
    /** The book on the shelf that holds the same text as these pages: { book, share }, or null. */
    sameBook: async (pages) => (state.books.length ? sameText(await loadShelf(), pages) : null),
    addBook: (book, progress) => saveBook(store, book, progress), loadLibrary: loadShelf,
    /** Puts a wrong title, author or method right. The short name stays, because saved readings cite the book by it. */
    editBook: (id, { title, author, lens }) => store.change('books', id, (old) => ({ ...old, title: title.trim() || old.title, author: author.trim() || old.author, lens: lens || null })), study: studies.study, stopStudy: studies.stop, studyWaiting: studies.waiting, findings: studies.findings, setUse: studies.setUse,
    addFree: (file) => saveFree(store, file),
    async removeBook(book) { studies.stop(book.id); await state.studies.get(book.id)?.over; state.studies.delete(book.id); await removeBook(store, state.books.find((b) => b.id === book.id) ?? book); await loadCases(); } };
}
export { answerWords };
