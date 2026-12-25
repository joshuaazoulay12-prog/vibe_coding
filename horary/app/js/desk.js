// The work behind the screens: casting and judging, saving, the reading of the books, outcomes and
// what they teach. It knows nothing about the page, so it can be tested on its own.
import { article, judge } from './judge.js';
import { confidence, steadiness } from './confidence.js';
import { factSheet } from './facts.js';
import { bodyParts, whereLost } from './describe.js';
import { topicById } from './topics.js';
import { contextFor, guessSubject, guessTopic } from './guess.js';
import { aboutSelf, aboutThem, answerWords, nameOf } from './voice.js';
import { actualSign, calibration, reliability, review, similar, trackRecord, weigher } from './learn.js';
import { createLibrary, removeBook, saveBook } from './books.js';
import { fitReading, newId } from './store.js';
import { daysUntil, deadlineIn, deadlineOf, takesDeadline, withDeadline } from './deadline.js';
import { isSharp } from './time.js';
import * as Reader from './reader.js';

/** Charts that teach: the outcome is known, and the chart was not put aside (a wrong clock time, a trial). */
const settledOnly = (list, except) => list.filter((r) => r.actual && !r.aside && r.id !== except);
const plainWords = (t) => String(t).normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const slim = (t) => ({ id: t.id, group: t.group, points: Math.round(t.points * 100) / 100, text: t.text, refs: t.refs, schools: t.schools });

export function createDesk({ platform, eph, store, rest = () => new Promise((r) => setTimeout(r, 0)), wait }) {
  const state = { charts: [], books: [], cases: [], prefs: {}, ready: { charts: false, books: false }, stale: false, trouble: null, runs: new Map() }, listeners = new Set(), library = createLibrary(store), pictures = new Map();
  const tell = (what, id) => { for (const f of listeners) f(what, id); };
  const find = (id) => state.charts.find((c) => c.id === id);
  const place = (record) => { const i = state.charts.findIndex((c) => c.id === record.id); state.charts = i < 0 ? [record, ...state.charts] : state.charts.map((c, k) => (k === i ? record : c)); };
  const lensBooks = () => [...new Set(state.books.map((b) => b.lens).filter(Boolean))];
  async function keep(record) { place(record); tell('chart', record.id); try { await store.set('charts', record.id, record); state.trouble = null; } catch (e) { state.trouble = e; tell('trouble'); throw e; } }

  function start() {
    const fail = (e) => { state.trouble = e; tell('trouble'); };
    const stops = [
      store.watch('charts', (rows, cached) => { state.charts = rows.sort((a, b) => String(b.made).localeCompare(String(a.made))); state.stale = cached; state.ready.charts ||= !cached || rows.length > 0; tell('charts'); }, fail),
      store.watch('books', (rows, cached) => { state.books = library.sorted(rows); state.ready.books ||= !cached || rows.length > 0; tell('books'); }, fail),
    ];
    store.list('cases').then((rows) => { state.cases = rows.flatMap((r) => r.cases ?? []); tell('cases'); }).catch(() => {});
    store.get('settings', 'prefs').then((p) => { if (p) { state.prefs = { ...p, ...state.prefs }; tell('prefs'); } }).catch(() => {});
    return () => stops.forEach((f) => f?.());
  }

  const context = (r) => ({ ...r.ctx, books: lensBooks(), weight: weigher(reliability(settledOnly(state.charts, r.id))) });
  /** The learned weights in force for a chart, so the same judgement can be shown again later. */
  const weights = (result, weight) => Object.fromEntries([...new Set(result.lenses.flatMap((l) => l.testimonies.map((t) => t.id)))].map((id) => [id, Math.round(weight(id) * 1000) / 1000]).filter(([, w]) => w !== 1));
  /** Judges a record's moment again with everything known now. */
  async function assess(record, reading) {
    const ctx = context(record), result = judge(eph, record.moment, record.topic, ctx), steady = await steadiness(eph, record.moment, record.topic, ctx, result, rest, isSharp(record)), track = trackRecord(settledOnly(state.charts, record.id), record.topic), c = confidence(result, { steady, reading, track });
    const L = result.lead;
    return { result, fields: {
      answer: c.answer, confidence: c.value, complete: c.complete, factors: c.factors, score: Math.round(result.score * 100) / 100, ruleAnswer: result.answer, agreement: result.agreement, weights: weights(result, ctx.weight), testimonies: result.testimonies.map(slim), cautions: result.cautions.map(({ id, cost, text, refs }) => ({ id, cost, text, refs })),
      lenses: result.lenses.map((l) => ({ id: l.school.id, score: Math.round(l.score * 100) / 100, counted: l.counted })), timings: result.timings.slice(0, 10).map(({ sky, ...t }) => t), lead: result.timing ? { planet: result.timing.planet, exact: result.timing.exact ?? null, amount: result.timing.amount, lilly: result.timing.lilly, houlding: result.timing.houlding, days: result.timing.days } : null,
      hour: L.chart.hour?.ruler ?? null, rising: L.chart.houses[1].sign,
    } };
  }

  /** Asks Claude which kind of question this is and whom it is about. Null when it cannot say in time. The first request of a visit may wait for the person's consent, so it gets longer. */
  async function sort(input, { signal, ms = platform.met?.() === false ? 90000 : 25000 } = {}) {
    const control = new AbortController(), off = () => control.abort(); signal?.addEventListener('abort', off, { once: true }); let timer;
    try {
      const ask = platform.ask(Reader.kindPrompt(input), { modelTier: 'default', cache: false, signal: control.signal }), late = new Promise((_, no) => { control.signal.addEventListener('abort', () => no(new Error('late')), { once: true }); timer = setTimeout(off, ms); }); ask.catch(() => {});
      return Reader.cleanKind(Reader.parseReply((await Promise.race([ask, late])).text));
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
   * input: { question, background, topic, ctx, kind, moment:{jd,ms,lat,lon}, sharp, clock, whenText, offset, place, depth, web, replaces?, images:[{blob,name}] } */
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
    const result = judge(eph, record.moment, record.topic, { ...record.ctx, books: record.lenses?.filter((l) => l.counted).map((l) => l.id) ?? [], weight: (t) => record.weights?.[t] ?? 1 }), chart = result.lead.chart, S = result.significators, topic = result.topic;
    const describe = topic.mode === 'lost' ? { title: 'Where to look', rows: whereLost(chart, S.quesitedHouse, S.quesited).out } : ['health', 'survive'].includes(topic.mode) ? { title: 'Parts of the body shown', rows: bodyParts(chart, S.querentHouse, topic.mode === 'health' ? S.quesitedHouse : ((S.querentHouse + 4) % 12) + 1) } : null;
    if (describe) describe.rows = describe.rows.map((x) => ({ ...x, text: article(aboutSelf(topic, record.ctx) ? x.text : aboutThem(x.text, nameOf(topic, record.ctx))) }));
    return { record, result, chart, describe };
  }
  const facts = (record, result) => factSheet(result, { question: record.question, background: record.background, whenText: record.whenText, placeText: record.place, lat: record.moment.lat, lon: record.moment.lon, zone: record.clock, sharp: isSharp(record), deadline: deadlineOf(record), eph });

  const wordsOf = (r) => answerWords(topicById(r.topic), r.ctx), happenedWords = (r) => (r.actual === 'partly' ? 'partly, or mixed' : wordsOf(r)[r.actual]), saidWords = (r) => (r.answer === 'unclear' ? 'no clear answer' : wordsOf(r)[r.answer]);
  /** Earlier charts and worked examples that resemble this one. */
  function alike(record) {
    const own = similar(settledOnly(state.charts, record.id), record.topic, record.testimonies ?? [], 4), cases = similar(state.cases, record.topic, record.testimonies ?? [], 4).filter((x) => x.overlap > 0.12);
    return { own: own.map((x) => x.record), cases: cases.map((x) => x.record) };
  }
  const caseLine = (c) => `- ${c.cite}: \u201C${c.title}\u201D. In the book it came out: ${c.ended}.`;
  function lessons(record) { const group = topicById(record.topic).group; return settledOnly(state.charts, record.id).filter((r) => r.lesson && topicById(r.topic)?.group === group).slice(0, 5); }

  async function picturesFor(record) {
    if (pictures.has(record.id)) return pictures.get(record.id); const out = [];
    for (const x of record.images ?? []) if (x.asset) { const blob = await platform.picture(x.asset); if (blob) out.push(blob); }
    return out;
  }

  // A reading in progress has a document of its own, so an earlier finished one stays until the new one is done.
  const draftOf = (id) => `${id}~draft`;
  /** Reads the books for a chart and gives the final judgement. Picks up where an earlier try stopped. */
  async function read(id, { mode = 'full', web = false, partial = false } = {}) {
    const record = find(id); if (!record || state.runs.get(id)?.busy) return;
    const control = new AbortController(), run = { busy: true, stage: 'opening', parts: [], mode, web, stop: () => control.abort(), error: null, started: Date.now() }; let over; run.over = new Promise((ok) => { over = ok; }); state.runs.set(id, run); const step = (stage) => { run.stage = stage; tell('run', id); }; step('opening');
    try {
      if (!state.books.length) throw Object.assign(new Error('No books are stored yet. Add them on the Books page first.'), { code: 'no_books' });
      const shelf = await library.load(state.books, (n, total) => { run.loading = [n, total]; tell('run', id); });
      const { result, fields } = await assess(record, null), topic = result.topic, sheet = facts(record, result), S = result.significators;
      const jobs = Reader.planReading(shelf, mode, { refs: topic.refs, query: `${record.question} ${topic.label} ${topic.thing} ${S.querent} ${S.quesited}` }), key = `${mode}:${state.books.map((b) => `${b.id}.${b.parts}`).join()}`;
      const saved = await store.get('readings', draftOf(id)), done = saved?.key === key ? { ...saved.results } : {};
      const status = new Map(jobs.map((j) => [j.id, { id: j.id, title: Reader.jobTitle(j), pages: Reader.jobPages(j), state: done[j.id] ? 'done' : 'waiting', found: done[j.id]?.notes.length ?? 0 }])); run.parts = [...status.values()]; step('reading');
      let results = done;
      if (!partial) results = await Reader.readLibrary({ ask: platform.ask, jobs, facts: sheet, topic, done, signal: control.signal, wait,
        onState: (job, now) => { const x = status.get(job.id); if (x.state === now) return; x.state = now; tell('run', id); },
        onPart: async (job, r, all) => { status.get(job.id).found = r.notes.length; tell('run', id); await store.set('readings', draftOf(id), fitReading({ key, mode, at: new Date().toISOString(), results: all })).catch((e) => { state.trouble = e; tell('trouble'); }); } });
      const limits = await platform.limits(), notes = Reader.collectNotes(results, jobs), like = alike({ ...record, testimonies: fields.testimonies }), images = limits.images ? (await picturesFor(record)).slice(0, limits.images) : [], describe = open(id).describe;
      const found = web && limits.webSearch ? await lookUp(run, step, { question: record.question, when: record.whenText, signal: control.signal }) : null; step('weighing');
      const past = [...like.own.map((r) => `- \u201C${r.question}\u201D (${r.whenText}). Judged: ${saidWords(r)}, ${r.confidence} of 100. What happened: ${happenedWords(r)}.${r.story ? ` ${r.story}` : ''}${r.lesson ? ` Lesson: ${r.lesson}` : ''}`), ...lessons(record).filter((r) => !like.own.includes(r)).map((r) => `- Lesson from \u201C${r.question}\u201D: ${r.lesson}`)];
      const track = trackRecord(settledOnly(state.charts, id), record.topic), request = Reader.fitRequest((some) => Reader.verdictPrompt({ facts: sheet, topic, notes: some, past, examples: like.cases.map(caseLine), record: track.all.total ? `${track.all.right} of ${track.all.total} judged charts came out as said; ${track.same.right} of ${track.same.total} for this kind of question.` : 'No outcomes recorded yet.', images: images.length, web: found, extra: describe ? `${describe.title}: ${describe.rows.map((x) => `${x.label}: ${x.text}`).join(' ')}` : '' }), notes, limits.bytes - 6000);
      const verdict = await Reader.giveVerdict({ ask: platform.ask, prompt: request.text, notes, images, signal: control.signal, wait, onText: (x) => { run.written = x?.text?.length ?? 0; tell('run', id); } });
      if (found) { verdict.web = found.text; verdict.sources = found.sources; }
      const final = await assess(record, verdict), parts = Object.values(results), now = new Date().toISOString();
      const log = { mode, at: now, seconds: Math.round((Date.now() - run.started) / 1000), of: jobs.length, left: request.left, parts: jobs.filter((j) => results[j.id]).map((j) => { const r = results[j.id]; return { title: r.title, pages: r.pages, characters: r.characters, notes: r.notes.length, dropped: r.dropped, seen: r.seen, checks: r.checks, truncated: r.truncated }; }) };
      await store.change('readings', id, (old) => fitReading({ key, mode, at: now, verdict, notes, log, talk: old?.talk })); await store.remove('readings', draftOf(id)).catch(() => {});
      await keep({ ...find(id), ...final.fields, reading: { at: now, mode, headline: verdict.headline, answer: verdict.answer, confidence: verdict.confidence, pages: parts.reduce((s, r) => s + r.pages, 0), parts: parts.length, of: jobs.length, notes: notes.length, images: images.length } });
      run.busy = false; state.runs.delete(id); tell('chart', id); return verdict;
    } catch (e) { run.busy = false; run.error = e; run.stage = 'stopped'; tell('run', id); } finally { over(); }
  }
  /** Judges the same moment again as another kind of question or about somebody else. A reading made for the old kind no longer fits and goes; one that was running starts afresh. */
  async function rejudge(id, { topic, ctx, limit }) {
    const run = state.runs.get(id), again = run?.busy ? { mode: run.mode, web: run.web } : null; if (run?.busy) { run.stop(); await run.over; } state.runs.delete(id);
    const old = find(id), was = deadlineOf(old), last = takesDeadline(topicById(topic)) ? limit ?? was : null, record = { ...old, topic, ctx: withDeadline(ctx, last || null, last === was ? old.ctx.limitBy ?? 'you' : 'you', old.moment.jd, old.offset ?? 0), kind: { by: 'you' }, reading: null }, { fields } = await assess(record, null);
    const saved = await store.get('readings', id); if (saved?.talk?.length) await store.set('readings', id, { talk: saved.talk }); else if (saved) await store.remove('readings', id); await store.remove('readings', draftOf(id)).catch(() => {});
    await keep({ ...record, ...fields }); if (again) read(id, again); return find(id);
  }
  /** Facts from the web, in a request of their own. A failed search never costs the reading. */
  async function lookUp(run, step, input) { step('searching'); try { return await Reader.searchWeb({ ask: platform.ask, ...input }); } catch (e) { if (Reader.STOPS.has(e?.code)) throw e; return { text: 'The web search did not work, so nothing was looked up.', sources: [] }; } }
  /** One more request about a chart: a question, pictures, or both. The answer is kept with the reading. */
  async function follow(id, { text, images = [], web = false, onText, onStep, signal }) {
    const record = find(id), { result } = open(id), saved = await store.get('readings', id), limits = await platform.limits(), notes = saved?.notes ?? [], talk = saved?.talk ?? [];
    if (images.length > limits.images) throw new Error(limits.images ? `Claude takes up to ${limits.images} pictures at a time here.` : 'Claude cannot look at pictures in this view.');
    const found = web && limits.webSearch ? await lookUp(null, (x) => onStep?.(x), { question: record.question, more: text, when: record.whenText, signal }) : null; onStep?.('thinking');
    const sheet = facts(record, result), request = Reader.fitRequest((some) => Reader.followPrompt({ facts: sheet, verdict: saved?.verdict, notes: some, talk: talk.slice(-4), text, images: images.length, web: found }), notes, limits.bytes - 6000);
    const r = await platform.ask(request.text, { modelTier: 'complex', cache: false, signal, onText, ...(images.length ? { images: images.map((x) => x.blob) } : {}) });
    const kept = []; for (const x of images) { try { const up = await platform.upload(x.blob); kept.push({ name: x.name, ...(up ? { asset: up.id } : {}) }); } catch { kept.push({ name: x.name }); } }
    const entry = { at: new Date().toISOString(), q: text, a: String(r.text ?? '').trim().slice(0, 9000), images: kept, sources: found?.sources ?? [], ...(r.truncated ? { cut: true } : {}) };
    await store.change('readings', id, (now) => fitReading({ ...now, talk: [...(now?.talk ?? []), entry].slice(-40) })); return entry;
  }
  const stop = (id) => state.runs.get(id)?.stop();
  /** The finished reading, or the parts of one that was interrupted. */
  async function reading(id) { const done = await store.get('readings', id); if (done?.verdict) return done; const draft = await store.get('readings', draftOf(id)); return draft ? { ...draft, talk: done?.talk } : done; }

  /** Records what really happened, then asks Claude for the lesson. actual: 'yes' | 'no' | 'partly'. */
  async function settle(id, { actual, happened = '', story = '' }) {
    const record = find(id), outcome = actual === 'partly' ? 'partly' : record.answer === 'unclear' ? 'open' : actual === record.answer ? 'right' : 'wrong';
    await keep({ ...record, actual, outcome, happened, story, lesson: '', settledAt: new Date().toISOString() });
    if (!platform.hosted) return;
    try {
      const r = find(id), { text } = await platform.ask(Reader.lessonPrompt({ question: r.question, topic: topicById(r.topic), said: saidWords(r), words: wordsOf(r), confidence: r.confidence, happened: `${happenedWords(r)}${happened ? `, on ${happened}` : ''}`, story, testimonies: r.testimonies, headline: r.reading?.headline }), { modelTier: 'default', cache: false });
      if (text?.trim() && find(id)?.actual) await keep({ ...find(id), lesson: text.trim().slice(0, 1500) });
    } catch (e) { tell('lesson', id); return e; }
  }
  const unsettle = (id) => keep({ ...find(id), actual: null, outcome: null, happened: '', story: '', lesson: '', settledAt: null });
  async function remove(id) { const r = find(id), talked = ((await store.get('readings', id).catch(() => null))?.talk ?? []).flatMap((t) => t.images ?? []); stop(id); state.charts = state.charts.filter((c) => c.id !== id); state.runs.delete(id); tell('charts'); await store.remove('charts', id); await store.remove('readings', id); await store.remove('readings', draftOf(id)); for (const x of [...(r?.images ?? []), ...talked]) if (x.asset) await platform.forget(x.asset).catch(() => {}); }
  async function prefer(more) { state.prefs = { ...state.prefs, ...more }; await store.set('settings', 'prefs', state.prefs).catch(() => {}); }

  /** What the outcomes have taught so far. */
  function learned() {
    const settled = settledOnly(state.charts), table = [...reliability(settled).values()], text = new Map(); for (const r of settled) for (const t of r.testimonies ?? []) if (!text.has(t.id)) text.set(t.id, t.text);
    return { settled: settled.length, track: trackRecord(settled, 'general').all, bands: calibration(settled), rows: table.map((x) => ({ ...x, text: text.get(x.id) })).sort((a, b) => b.total - a.total || Math.abs(b.weight - 1) - Math.abs(a.weight - 1)), lessons: settled.filter((r) => r.lesson) };
  }

  return { state, start, sort, decide, cast, aside, countAgain, askedBefore, rejudge, open, read, follow, stop, reading, settle, unsettle, remove, prefer, alike, learned, review, actualSign, facts, find, happenedWords, on: (f) => { listeners.add(f); return () => listeners.delete(f); },
    addBook: (book, progress) => saveBook(store, book, progress), removeBook: (book) => removeBook(store, book), loadLibrary: (progress) => library.load(state.books, progress) };
}
