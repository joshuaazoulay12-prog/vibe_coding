// One reading of one chart, from the first page to the finished answer: every page of every book, three judgements made apart, every
// part of the chart, an audit, the full answer, and a last check of each sentence against the chart. Everything is saved as it comes
// in, so a reading that was stopped, or that ran into a limit, goes on where it was.
import { createAsker, fitRequest, list, STOPS } from './asking.js';
import { checkAll } from './claims.js';
import { checklist, inShares } from './checklist.js';
import { factRows, factText } from './facts.js';
import { collectNotes, collectPages, jobPages, jobTitle, pagesBelow, planReading, readLibrary, tallyPages } from './reader.js';
import * as Council from './council.js';
import { searchWeb } from './talk.js';
import { answerWords } from './voice.js';
import { deadlineOf } from './deadline.js';
import { isSharp } from './time.js';
import { DOC_LIMIT } from './store.js';

const size = (v) => new TextEncoder().encode(JSON.stringify(v)).length;
/** A short fingerprint of a text (FNV-1a), to tell whether a saved reading belongs to the same chart, question and books. */
export function mark(text) { let a = 0x811c9dc5; for (let i = 0; i < text.length; i++) { a ^= text.charCodeAt(i); a = Math.imul(a, 0x01000193) >>> 0; } return `${a.toString(36)}.${text.length.toString(36)}`; }
/** Cuts a list into documents that each fit the store. */
function spread(items, limit = DOC_LIMIT - 4096) { const out = []; let part = [], got = 0; for (const x of items) { const s = size(x) + 2; if (part.length && got + s > limit) { out.push(part); part = []; got = 0; } part.push(x); got += s; } if (part.length) out.push(part); return out; }
const settledText = (r) => `${r.ruleAnswer === 'unclear' ? 'no clear answer' : r.ruleAnswer}, with a total of ${r.score > 0 ? '+' : ''}${r.score}`;

/** The numbered facts for a record. */
export function rowsOf(record, result, eph, describe) {
  return factRows(result, { question: record.question, background: record.background, whenText: record.whenText, placeText: record.place, lat: record.moment.lat, lon: record.moment.lon, zone: record.clock, sharp: isSharp(record), deadline: deadlineOf(record), eph }, { describe });
}

/** The desk hands in what a reading needs to know about the charts: find, open, assess, memory, pictures, keep, and the store and the shelf. */
export function createReading({ platform, store, eph, state, tell, find, open, assess, loadShelf, memoryFor, picturesFor, keep, wait }) {
  const draftOf = (id) => `${id}~draft`, put = (id, value) => store.set('readings', id, value), trouble = (e) => { state.trouble = e; tell('trouble'); };

  /** `partial` goes on with the pages read so far; `fresh` throws away what an earlier try left behind. */
  async function read(id, { mode = 'full', power = state.prefs.power ?? 'best', web = false, partial = false, fresh = false } = {}) {
    const record = find(id); if (!record || state.runs.get(id)?.busy) return;
    const control = new AbortController(), signal = control.signal, run = { busy: true, stage: 'opening', parts: [], done: {}, mode, power, web, pictures: !!record.images?.length, stop: () => control.abort(), error: null, started: Date.now() }; let over; run.over = new Promise((ok) => { over = ok; }); state.runs.set(id, run);
    const news = () => tell('run', id), step = (stage) => { run.stage = stage; news(); }; step('opening');
    let asker = null;
    try {
      if (!state.books.length) throw Object.assign(new Error('No books are stored yet. Add them on the Books page first.'), { code: 'no_books' });
      const shelf = await loadShelf((n, total) => { run.loading = [n, total]; news(); }), limits = await platform.limits(), room = limits.bytes - 6000;
      const { result, fields } = await assess(record, null), topic = result.topic, S = result.significators, rows = rowsOf(record, result, eph, open(id).describe), chart = { c: result.lead.chart, rows, others: result.lenses.map((l) => l.chart) };
      const plain = factText(rows.filter((r) => r.kind !== 'rule' && !/^(WHAT THE APP|REMARKS FROM)/.test(r.head ?? ''))), whole = factText(rows), jobs = planReading(shelf, mode, { refs: topic.refs, query: `${record.question} ${topic.label} ${topic.thing} ${S.querent} ${S.quesited}` }), key = `3:${mode}:${mark(`${state.books.map((b) => `${b.id}.${b.parts}.${b.pageCount}`).join()}|${plain}`)}`;

      // What an earlier try left behind counts only for the same chart, question and books.
      const saved = await store.get('readings', draftOf(id)); let head = { key, mode, power, at: new Date().toISOString(), docs: [], stages: {} }; const results = {};
      if (saved?.key === key && !fresh) { head = { ...saved, power, stages: saved.stages ?? {} }; for (const d of await Promise.all(head.docs.map((x) => store.get('readings', x).catch(() => null)))) if (d?.result) results[d.result.id] = d.result; } else if (saved) await clear(saved.docs);
      const saveHead = () => put(draftOf(id), head).catch(trouble), once = async (name, make) => { if (head.stages[name] === undefined) { head.stages[name] = await make(); await saveHead(); } run.done[name] = true; news(); return head.stages[name]; };
      asker = createAsker(platform.ask, { power, model: state.prefs.model ?? '', signal, wait, onWait: (on) => { run.waiting = on; news(); } }); run.asker = asker;

      const cards = new Map(), card = (j) => { const r = results[j.id]; cards.set(j.id, { id: j.id, title: jobTitle(j), pages: jobPages(j), round: j.round ?? 0, state: r ? 'done' : 'waiting', seen: r?.proven ?? 0, found: r?.notes.length ?? 0 }); }; jobs.forEach(card); run.parts = [...cards.values()];

      // Beside the pages: facts from the web, and what the pictures show. Neither may cost the reading.
      const quiet = (e) => { if (STOPS.has(e?.code)) throw e; return null; };
      const beside = Promise.all([
        web && limits.webSearch ? once('web', () => searchWeb({ asker, question: record.question, when: record.whenText }).catch((e) => quiet(e) ?? { text: '', sources: [], failed: true })) : null,
        record.images?.length && limits.images ? once('pictures', async () => { const images = (await picturesFor(record)).slice(0, limits.images); if (!images.length) return ''; return asker.text(Council.picturesPrompt(plain, images.length), { images }).then((r) => String(r.text ?? '').trim().slice(0, 4000)).catch((e) => quiet(e) ?? ''); }) : '',
      ]); beside.catch(() => {});

      step('reading');
      if (!partial) await readLibrary({ asker, library: shelf, jobs, facts: plain, topic, chart, done: results, signal, wait,
        onPlan: (plan) => { plan.forEach(card); run.parts = [...cards.values()]; news(); },
        onState: (job, now, seen) => { const x = cards.get(job.id); if (x.state === now && x.seen === seen) return; x.state = now; x.seen = now === 'failed' ? 0 : seen; news(); },
        onPart: async (job, r, all) => { results[job.id] = r; cards.get(job.id).found = r.notes.length; const doc = `${id}~${job.id}`; try { await put(doc, { result: r }); if (!head.docs.includes(doc)) head.docs.push(doc); await saveHead(); } catch (e) { trouble(e); } news(); return all; } });
      const [found, pictures] = await beside, notes = collectNotes(shelf, results), pages = collectPages(shelf, results), past = memoryFor(record, fields), silent = pagesBelow(pages, 1);
      if (!pages.some((b) => b.pages.some((x) => x[2]))) throw Object.assign(new Error('No page was read.'), { code: 'bad_reply' });
      // A few stubborn pages are named in the record of the reading. More than that, and the reading waits for the person's word.
      if (!partial && silent.length > Math.max(3, 0.02 * pages.reduce((s, b) => s + b.pages.length, 0))) throw Object.assign(new Error(`${silent.length} pages could not be read.`), { code: 'pages_missing', count: silent.length });

      // Judgements made from fewer passages than there are now no longer count.
      const basis = `${Object.keys(results).length}.${notes.length}`; if (head.basis !== basis) { head.basis = basis; for (const name of Object.keys(head.stages)) if (!['web', 'pictures'].includes(name)) delete head.stages[name]; await saveHead(); }

      // Three judgements made apart, and every part of the chart one by one.
      step('judging'); const items = checklist(rows, result), shares = inShares(items); run.judging = { judges: Council.JUDGES.length, shares: shares.length }; let failure = null, left = 0;
      const fit = (build, some) => { const r = fitRequest(build, some, room); left = Math.max(left, r.left); return r.text; };
      const attempt = (job) => job().catch((e) => { if (STOPS.has(e?.code)) throw e; failure = e; return null; });
      const together = await all([
        ...Council.JUDGES.map((j) => () => attempt(() => once(`judge${j.id}`, async () => Council.cleanJudge(j, (await asker.json(fit((some) => Council.judgePrompt(j, { facts: plain, topic, notes: some, memory: past.memory, examples: past.examples }), notes), { good: (v) => v.answer && Array.isArray(v.steps) })).value, notes, rows)))),
        ...shares.map((share, i) => () => attempt(() => once(`share${i}`, async () => {
          const askParts = async (some) => Council.cleanParts(some, (await asker.json(fit((n) => Council.partsPrompt(some, { facts: plain, topic, notes: n }), Council.notesAbout(notes, some)), { good: (v) => Array.isArray(v.parts) && v.parts.length > 0 })).value, notes, rows), first = await askParts(share);
          const more = first.missing.length ? await askParts(first.missing).catch((e) => quiet(e) ?? { parts: [], missing: first.missing }) : { parts: [], missing: [] }; return { parts: [...first.parts, ...more.parts], missing: more.missing.map((x) => x.id) };
        }))),
      ]), judges = together.slice(0, Council.JUDGES.length).filter(Boolean), parts = together.slice(Council.JUDGES.length).filter(Boolean).flatMap((x) => x.parts);
      if (!judges.length) throw failure ?? new Error('No judgement was made.');
      const mistakes = [...checkAll(judges.flatMap((j) => [{ where: `judgement ${j.id}`, text: j.gist }, ...[...j.steps, ...j.for, ...j.against].map((x) => ({ where: `judgement ${j.id}`, text: x.text }))]), chart.c, rows, chart.others), ...checkAll(parts.map((x) => ({ where: `part ${x.id}`, text: x.text })), chart.c, rows, chart.others)].slice(0, 40);

      step('auditing'); const audit = await once('audit', async () => Council.cleanAudit((await asker.json(fit((some) => Council.auditPrompt({ facts: whole, topic, notes: some, judges, parts, mistakes, memory: past.memory, examples: past.examples, web: found, pictures, record: past.record }), Council.notesInUse(notes, [judges, parts])), { good: (v) => v.answer && v.reason })).value, notes, rows));
      const settled = Council.settleReading(judges, audit, past.judges), final = await assess(record, settled);

      step('writing'); const lines = parts.filter((x) => x.weight > 0 || x.side !== 'neutral'), told = { facts: whole, topic, audit, judges, parts: lines, words: answerWords(topic, record.ctx), final: { ...final.fields, rules: settledText(final.fields) }, memory: past.memory, examples: past.examples, web: found, pictures }, use = Council.notesInUse(notes, [judges, parts, audit], 3);
      const write = (name, prompt, clean, good) => () => once(name, async () => clean((await asker.json(fit((some) => prompt({ ...told, notes: some }), use), { good })).value, notes, rows)), soft = (job) => () => attempt(job);
      const [why, life, extras] = await all([write('why', Council.whyPrompt, Council.cleanWhy, (v) => v.headline && list(v.why).length >= 4), soft(write('life', Council.lifePrompt, Council.cleanLife, (v) => list(v.life).length >= 4)), soft(write('extras', Council.extrasPrompt, Council.cleanExtras, (v) => list(v.extras).length >= 4))]);

      // The whole answer, and every sentence of it held against the chart.
      step('checking'); const verdict = JSON.parse(JSON.stringify({ answer: settled.answer, confidence: settled.confidence, ...why, ...(life ?? { life: [], timing: '', dates: [], watch: [], advice: '', pictures: '' }), extras: extras ?? [], factors: parts, counter: audit.counter, judges: judges.map(({ id: who, name, answer, confidence, gist, doubt, authors }) => ({ id: who, name, answer, confidence, gist, doubt, ...(authors ? { authors } : {}) })), audit: { answer: audit.answer, confidence: audit.confidence, reason: audit.reason, errors: audit.errors, dissent: audit.dissent, decisive: audit.decisive, timing: audit.timing }, overrule: audit.rules, ...(found?.text ? { web: found.text, sources: found.sources } : {}), gaps: [life ? '' : 'life', extras ? '' : 'extras', judges.length < Council.JUDGES.length ? 'judges' : ''].filter(Boolean) }));
      const { found: first, fixed, left: flags } = await Council.correct(asker, [...Council.pieces(verdict)], whole, chart);
      for (const name of ['why', 'life', 'extras', 'for', 'against', 'watch', 'factors']) verdict[name] = (verdict[name] ?? []).filter((x) => x.text); verdict.flags = flags;

      // Saved for good: the answer in one document, the passages and the findings page by page in others.
      const now = new Date().toISOString(), tally = tallyPages(pages), docs = [];
      const log = { mode, power, at: now, seconds: Math.round((Date.now() - run.started) / 1000), ...tally, characters: Object.values(results).filter((r) => !r.id.startsWith('q')).reduce((s, r) => s + r.characters, 0), requests: asker.total.requests, models: Object.fromEntries(asker.used), left, sentences: Council.sentenceCount(verdict), words: Council.wordCount(verdict), corrected: fixed, found: first, unproven: pagesBelow(pages, 2).slice(0, 80), silent: silent.slice(0, 80), memory: past.used, judgeErrors: mistakes.length, parts: Object.values(results).sort((a, b) => a.id.localeCompare(b.id)).map((r) => ({ id: r.id, title: r.title, pages: r.pages, proven: r.proven, characters: r.characters, notes: r.notes.length, dropped: r.dropped, wrong: r.wrong, ...(r.truncated ? { cut: true } : {}) })) };
      for (const [name, rowsToSave] of [['notes', notes], ['facts', rows.filter((r) => r.id).map((r) => ({ id: r.id, text: r.text }))], ['pages', pages.flatMap((b) => spread(b.pages, 200000).map((some) => ({ ...b, pages: some })))]]) for (const [i, part] of spread(rowsToSave).entries()) { const doc = `${id}~${name}${i + 1}`; await put(doc, { [name]: part }); docs.push(doc); }
      const earlier = await store.get('readings', id); await store.change('readings', id, (old) => ({ key, mode, power, at: now, verdict, log, docs, talk: old?.talk ?? [] }));
      // The working copies go, unless a part is still missing: then the next try writes only that part.
      await clear([...(earlier?.docs ?? []).filter((x) => !docs.includes(x)), ...(verdict.gaps.length ? [] : [...head.docs, draftOf(id)])]);
      await keep({ ...find(id), ...final.fields, power, web, reading: { at: now, mode, power, headline: verdict.headline, answer: verdict.answer, confidence: verdict.confidence, pages: tally.pages, proven: tally.proven, notes: notes.length, judges: judges.map((j) => ({ id: j.id, answer: j.answer, confidence: j.confidence })), audit: { answer: audit.answer, confidence: audit.confidence }, images: pictures ? record.images.length : 0 } });
      run.busy = false; state.runs.delete(id); tell('chart', id); return verdict;
    } catch (e) { run.busy = false; run.error = e; run.failedAt = run.stage; run.stage = 'stopped'; news(); } finally { over(); }
  }
  /** Several jobs at once; the first lasting fault wins, but what the others bring in is still saved. */
  async function all(jobs) { const got = await Promise.allSettled(jobs.map((j) => j())), bad = got.find((g) => g.status === 'rejected'); if (bad) throw bad.reason; return got.map((g) => g.value); }
  const clear = async (docs) => { for (const d of docs ?? []) await store.remove('readings', d).catch(() => {}); };

  /** The finished reading with its passages, or what an interrupted one has so far. Readings from before kept their passages inside. */
  async function reading(id) {
    const done = await store.get('readings', id);
    if (done?.verdict) { if (done.notes) return done; const kept = await Promise.all((done.docs ?? []).filter((x) => /~(?:notes|facts)\d/.test(x)).map((x) => store.get('readings', x).catch(() => null))); return { ...done, notes: kept.flatMap((x) => x?.notes ?? []), facts: kept.flatMap((x) => x?.facts ?? []) }; }
    const draft = await store.get('readings', draftOf(id)); return draft ? { draft: true, mode: draft.mode, power: draft.power, parts: draft.docs?.length ?? Object.keys(draft.results ?? {}).length, stages: Object.keys(draft.stages ?? {}), talk: done?.talk } : done;
  }
  /** What every page gave, book by book. Read only when somebody opens it. */
  async function pagesOf(id) { const done = await store.get('readings', id), docs = (done?.docs ?? []).filter((x) => x.includes('~pages')), got = await Promise.all(docs.map((x) => store.get('readings', x))), books = new Map(); for (const b of got.flatMap((x) => x?.pages ?? [])) { const old = books.get(b.book); if (old) old.pages.push(...b.pages); else books.set(b.book, { ...b, pages: [...b.pages] }); } return [...books.values()]; }
  /** Throws away a reading and everything saved with it. The conversation about the chart stays unless `talk` is false. */
  async function drop(id, { talk = true } = {}) {
    const done = await store.get('readings', id).catch(() => null), draft = await store.get('readings', draftOf(id)).catch(() => null);
    if (talk && done?.talk?.length) await store.set('readings', id, { talk: done.talk }); else if (done) await store.remove('readings', id); await clear([...(done?.docs ?? []), ...(draft?.docs ?? []), ...(draft ? [draftOf(id)] : [])]); return done;
  }
  return { read, reading, pagesOf, drop };
}
