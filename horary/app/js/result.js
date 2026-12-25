// One chart on the page: the answer and how sure it is, the reading of the books, the reasons, the
// chart in full, what really happened, and the charts most like it.
import { $, h, prose, show } from './dom.js';
import { mountFigure } from './figure.js';
import { account, chartTables } from './heavens.js';
import { asksHouse, asksSides, count, fold, houseList, judgedAs, kindOptions, lean, outcomeWord, personOptions, placeShort, scale, sideOptions, sidesOf, signed, table, twoStep, verdictLine } from './pieces.js';
import { SCHOOLS, schoolById } from './schools.js';
import { topicById } from './topics.js';
import { contextFor, guessHouse, guessPerson } from './guess.js';
import { answerWords, bare, inUnits } from './voice.js';
import { bandWord } from './confidence.js';
import { formatWhen, isSharp, whenAsked } from './time.js';
import { deadlineOf, takesDeadline } from './deadline.js';
import { edges, edgeWords } from './edges.js';
import { FIXED_WORDS } from './chart.js';
import { asText } from './report.js';
import { checklist } from './checklist.js';
import { requestsFor } from './reader.js';
import { council, extras, life, parts, readingLog, rests, share, sides as bothSides, steps, times, why } from './answer.js';
import { preparePicture } from './ask.js';

/** The sections in their order, with the names used in the short list at the top. */
const BOXES = { why: 'Why', life: 'In real life', where: 'Where to look', when: 'When', extras: 'What else it shows', both: 'For and against', more: 'Ask more', outcome: 'What happened', parts: 'Every part of the chart', reasons: 'Reasons from the rules', council: 'How it was reached', methods: 'The nine astrologers', sky: 'The chart in full', alike: 'Charts like this one', log: 'What was read', end: '' };
const POWERS = [['best', 'The strongest Claude for everything'], ['mixed', 'The strongest for the judgement, the standard one for the pages'], ['light', 'The standard Claude, lighter on your plan']];
const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export function mountChart({ desk, platform, say, explain, go, fix, hourColour }) {
  const root = $('view-chart'); let d = null, id = null, opened = null, figure = null, data = null, lens = '', visible = false, limits = null, box = {}, web = true, power = 'best', items = null, settledKey = '', asking = null, changing = null, built = null;
  const rec = () => d.find(id), run = () => d.state.runs.get(id), topic = () => topicById(rec().topic), section = (title, ...kids) => [h('h2', null, title), ...kids];
  const shown = () => (lens ? opened.result.lenses.find((l) => l.school.id === lens) : null), sky = () => shown()?.chart ?? opened.chart, seats = () => shown()?.significators ?? opened.result.significators;

  /** Everything the statements of a reading can point to. */
  function links() {
    const r = rec(), sides = sidesOf(r), words = answerWords(topic(), r.ctx); return { sides, notes: new Map((data?.notes ?? []).map((n) => [n.id, n])), facts: new Map((data?.facts ?? []).map((f) => [f.id, f.text])), page: wholePage, long: (side) => (!sides.worded ? (side === 'yes' ? 'Yes' : 'No') : bare(words[side])) };
  }
  /** Fills a section again and leaves open what was open. */
  function fill(node, ...kids) {
    const folds = () => { const seen = new Map(); return [...node.querySelectorAll('details')].filter((x) => !x.parentNode.closest('details')).map((x) => { const t = x.firstChild.textContent, n = (seen.get(t) ?? 0) + 1; seen.set(t, n); return [`${t}#${n}`, x]; }); };
    const open = new Set(folds().filter(([, x]) => x.open).map(([k]) => k)); show(node, ...kids); if (open.size) for (const [k, x] of folds()) if (open.has(k)) x.open = true;
  }
  /** Drawing a part again takes the cursor out of a field in it; this puts it back. */
  const steady = (draw) => { const at = document.activeElement; draw(); if (at && at !== document.activeElement && at.isConnected && root.contains(at)) at.focus({ preventScroll: true }); };

  /** A chart that was put aside, or one that puts another right. */
  function standing(r) {
    const by = r.aside?.by && d.find(r.aside.by), old = r.replaces && d.find(r.replaces); if (!r.aside) return old ? h('p', { class: 'hint' }, 'This chart corrects ', h('a', { href: `#chart-${old.id}` }, 'an earlier one'), `, cast for ${old.whenText}.`) : null;
    return h('div', { class: 'notice' }, h('p', null, h('strong', null, 'This chart is put aside. '), r.aside.why === 'corrected' ? ['Its time or place was wrong', by ? [', and ', h('a', { href: `#chart-${by.id}` }, 'another chart'), ' has taken its place'] : null, '. '] : 'You left it out of the memory. ', 'It is kept here, but it teaches the app nothing and is not in the tallies.'), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => d.countAgain(id).catch((e) => say(explain(e))) } }, 'Count it again')));
  }
  const byWhom = { you: 'as you set it', claude: 'as Claude reads your question', words: 'read from your words' };

  // ---- The answer ----
  function answer() {
    const r = rec();
    const last = deadlineOf(r), line = data?.verdict?.headline;
    show(box.answer, h('p', { class: 'question' }, r.question), h('h1', null, verdictLine(r)), scale(r.answer, r.confidence, sidesOf(r)),
      line ? h('p', { class: 'lede' }, line) : null, h('p', { class: line ? '' : 'lede' }, `Confidence ${r.confidence} of 100: ${bandWord(r.confidence)} testimony, ${r.complete ? 'from the rules and the books together' : 'from the rules alone'}.${r.lead?.lilly ? ` Time shown: ${inUnits(r.lead.amount, r.lead.lilly)}.` : ''}`),
      r.actual ? h('p', null, h('strong', null, `${outcomeWord[r.outcome]}.`), ` What happened: ${d.happenedWords(r)}.`) : null, standing(r), box.status,
      h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => { box.outcome.scrollIntoView({ block: 'start' }); box.outcome.querySelector('input,button')?.focus({ preventScroll: true }); } } }, r.actual ? 'See what was recorded' : 'Record what happened'), h('button', { type: 'button', on: { click: saveText } }, 'Save as text')),
      h('p', { class: 'hint' }, `Asked ${r.whenText}, ${r.place}. ${judgedAs(r)}${last ? ` It counts only if it happens by ${longDate(last)}${r.ctx.limitBy ? `, ${byWhom[r.ctx.limitBy]}` : ''}.` : ''}`), r.background ? h('p', { class: 'hint' }, r.background) : null, r.actual ? null : h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'plain', on: { click: () => fix(rec()) } }, 'Correct the time or place')), change());
  }
  /** Another kind of question or another person for the same moment. The form is made once, so that news from the desk does not wipe what is being chosen. */
  function change() {
    const r = rec(); if (r.actual) return null; const c = r.ctx;
    if (!changing) {
      const mine = id, field = (key, label, options) => { const select = h('select', { id: `new${key}`, on: { change: () => { if (key === 'kind') fit(); else if (key === 'person') sexed(); } } }, options); return { select, box: h('div', { class: 'field' }, h('label', { for: `new${key}` }, label), select) }; }, until = h('input', { type: 'date', id: 'newlimit', value: deadlineOf(r) ?? '' }), sex = () => [['', 'Rather not say'], ['man', 'A man'], ['woman', 'A woman']].map(([v, text]) => h('option', { value: v }, text));
      const f = { kind: field('kind', 'Kind of question', kindOptions()), person: field('person', 'Who it is about', personOptions()), house: field('house', 'House of the matter'), sides: field('sides', 'Who is against whom', sideOptions()), me: field('me', 'You are', sex()), them: field('them', 'The other person is', sex()), limit: { box: h('div', { class: 'field' }, h('label', { for: 'newlimit' }, 'It only counts if it happens by'), until, h('p', { class: 'hint' }, 'Empty means there is no deadline.')) } }, note = h('p', { class: 'hint' }), wrong = h('p', { class: 'problem', role: 'alert' }), send = h('button', { class: 'go' }, 'Judge it again'); let offered = null;
      const picked = () => topicById(f.kind.select.value), about = () => Number(f.person.select.value), sexed = () => { f.me.box.firstChild.textContent = about() === 1 ? 'You are' : 'The one you ask for is'; };
      const fit = (first) => {
        const t = picked(), list = houseList(t); f.house.box.hidden = !asksHouse(t); f.sides.box.hidden = !asksSides(t); f.me.box.hidden = f.them.box.hidden = !t.lover; f.limit.box.hidden = !takesDeadline(t); f.house.box.firstChild.textContent = t.housesLabel ?? 'House of the matter'; f.person.select.options[0].textContent = personOptions(t)[0].textContent;
        if (list !== offered) { offered = list; show(f.house.select, list.map((x) => h('option', { value: x.house }, x.label))); f.house.select.value = String((first && c.house) || guessHouse(r.question, t.id) || list[0].house); }
        if (!first && t.away && about() === 1) f.person.select.value = String(guessPerson(r.question, t.id).house); sexed();
      };
      f.kind.select.value = r.topic; f.person.select.value = String(c.subject); f.sides.select.value = c.sides ?? 'us'; f.me.select.value = c.me ?? ''; f.them.select.value = c.them ?? ''; fit(true);
      const form = h('form', { on: { submit: async (e) => {
        e.preventDefault(); if (send.disabled) return; send.disabled = true; wrong.textContent = ''; const now = rec().ctx, subject = about(), t = picked();
        try { await d.rejudge(mine, { topic: t.id, limit: until.value, ctx: contextFor(r.question, t.id, { subject, called: subject === now.subject ? now.called : undefined, house: Number(f.house.select.value), sides: f.sides.select.value, me: f.me.select.value, them: f.them.select.value }) }); if (mine === id && visible) { await fetchReading(); build(); const title = box.answer.querySelector('h1'); title.tabIndex = -1; title.focus(); } } catch (err) { wrong.textContent = explain(err); } finally { send.disabled = false; }
      } } }, h('div', { class: 'pair' }, Object.values(f).map((x) => x.box)), note, wrong, h('div', { class: 'buttons' }, send));
      changing = { note, node: h('details', { class: 'change' }, h('summary', null, 'Change the kind, the person or the deadline'), form) };
    }
    changing.note.textContent = `The moment and the place stay as they are.${r.reading ? ' The reading of the books was made for the old kind, so it is removed.' : run()?.busy ? ' The reading of the books starts again.' : ''}`; return changing.node;
  }
  async function saveText() { try { await platform.save(`horary-${id}.txt`, asText(opened, d.factsOf(id).text, data, d.happenedWords(rec()))); } catch (e) { say(explain(e)); } }

  // ---- The reading, while it runs and before it starts ----
  const start = (mode, more = {}) => d.read(id, { mode, web, power, ...more });
  const powerField = () => h('div', { class: 'field narrow' }, h('label', { for: 'withpower' }, 'Which Claude'), h('select', { id: 'withpower', on: { change: (e) => { power = e.target.value; d.prefer({ power }); } } }, POWERS.map(([v, label]) => h('option', { value: v, selected: v === power }, label))));
  const webTick = () => (limits.webSearch ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: web, on: { change: (e) => { web = e.target.checked; d.prefer({ web }); } } }), h('span', null, 'Let Claude look up public facts about this question on the web')) : null);
  function status() {
    const r = rec(), x = run(), out = []; if (!r) return;
    if (x?.busy) {
      const part = share(x), now = steps(x).find((q) => q.state === 'now');
      out.push(h('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Reading of the books', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(part * 100)) }, h('i', { style: { width: `${part * 100}%` } })), h('p', null, x.waiting ? 'Claude is busy just now. The reading waits a little and goes on by itself.' : `${now ? `Now: ${now.label[0].toLowerCase()}${now.label.slice(1)}${now.note ? `, ${now.note}` : ''}. ` : ''}Keep this page open. Everything is saved as it comes in.`), h('button', { type: 'button', on: { click: () => d.stop(id) } }, 'Stop'));
    } else if (x?.error) {
      const read = x.parts.reduce((s, p) => s + p.seen, 0), code = x.error.code, reading = ['opening', 'reading'].includes(x.failedAt); out.push(h('p', { class: 'problem' }, x.error.part ? `${x.error.part}: ` : '', code === 'pages_missing' ? `${count(x.error.count, 'page')} could not be read, also when they were asked for again.` : code === 'cancelled' && !read ? 'Stopped before the first pages came back.' : explain(x.error)));
      if (code !== 'no_books') out.push(h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'go', on: { click: () => start(x.mode, { web: x.web, power: x.power }) } }, code === 'pages_missing' ? 'Ask for them once more' : read ? 'Continue the reading' : code === 'cancelled' ? 'Start the reading again' : 'Try again'), x.power !== 'light' && code === 'rate_limited' ? h('button', { type: 'button', on: { click: () => start(x.mode, { web: x.web, power: 'light' }) } }, 'Continue with the standard Claude') : null, read && reading ? h('button', { type: 'button', on: { click: () => start(x.mode, { web: x.web, power: x.power, partial: true }) } }, `Judge from the ${count(read, 'page')} read`) : null));
    } else if (!r.reading) {
      if (!limits) return; if (!limits.claude) out.push(h('p', { class: 'hint' }, 'This answer rests on the rules alone. Claude can read the books for it when the page is open on claude.ai.'));
      else { const n = requestsFor(d.state.books), pages = d.state.books.reduce((s, b) => s + b.pageCount, 0), half = data?.draft;
        out.push(h('p', null, half ? `The reading of the books was interrupted. What it had is kept: ${count(data.parts, 'part')} of the books${data.stages.length ? ` and ${count(data.stages.length, 'step')} of the judgement` : ''}.` : 'Claude has not read the books for this chart yet. The answer above rests on the rules alone.'), h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'go', on: { click: () => start(data?.mode ?? 'full') } }, half ? 'Continue the reading' : 'Read every page'), half ? null : h('button', { type: 'button', on: { click: () => start('quick') } }, 'Read the pages that fit')), powerField(), webTick(), half ? null : h('p', { class: 'hint' }, `Every page means ${pages.toLocaleString('en-US')} pages in about ${count(n.pages, 'request')}, then about ${n.rest} more for three judgements, the audit and the answer. That can take twenty minutes or more and uses a good part of your Claude plan.`)); }
    } else if (data?.verdict?.gaps?.length && platform.hosted) {
      const names = { life: 'the part on how it plays out', extras: 'the part on what else the chart shows', judges: 'one of the three judgements' }; out.push(h('p', null, `Claude could not write ${data.verdict.gaps.map((g) => names[g]).join(' and ')}. The rest stands.`), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => start(data.mode ?? 'full', { web: r.web ?? web }) } }, 'Write what is missing')));
    }
    show(box.status, out);
  }
  const STATE = { waiting: 'Waiting', reading: 'Sent, Claude is reading', writing: 'Writing down what applies', done: 'Read', failed: 'Did not work, asked for again' };
  function progress() {
    const x = run(), list = steps(x), mark = { done: 'Done', now: x.busy ? 'Now' : 'Stopped here', wait: 'Still to come' };
    fill(box.why, section(x.busy ? 'Claude is working on this chart' : 'The reading stopped'), h('ol', { class: 'run' }, list.map((q) => h('li', { class: q.state }, h('span', { class: 'state' }, mark[q.state]), h('span', null, q.label, q.note ? h('small', null, q.note) : null)))),
      x.parts.length ? fold('The books, request by request', () => table([['Part', 'name'], ['Pages', 'num'], ['Now'], ['Pages answered for', 'num'], ['Passages that apply', 'num']], x.parts.map((p) => [`${p.title}${p.round ? ' (asked again)' : ''}`, String(p.pages), x.busy || p.state === 'done' ? STATE[p.state] ?? p.state : 'Not read', p.seen ? String(p.seen) : '', p.state === 'done' ? String(p.found) : '']))) : null);
  }

  // ---- The reading, once it is there ----
  async function wholePage(n, button) { return openPage(n.book, n.page, button); }
  async function openPage(bookId, number, button) {
    button.disabled = true; const label = button.textContent; button.textContent = 'Opening the page\u2026';
    try { const shelf = await d.loadLibrary(), found = shelf.find((x) => x.book.id === bookId)?.parts.flat().filter((p) => p.n === number); if (!found?.length) throw new Error('This page is no longer on the shelf.'); button.replaceWith(h('div', { class: 'page' }, h('p', { class: 'hint' }, `Page ${found[0].p ?? label}, page ${number} of the file`), prose(found.map((p) => p.t).join('\n')))); } catch (e) { button.disabled = false; button.textContent = explain(e); }
  }
  /** The sections that come from a finished reading. While one runs, its steps stand in the first of them. */
  function reading() {
    const r = rec(), x = run(), v = data?.verdict, c = links(), put = (key, title, kids) => { const some = kids && [kids].flat(Infinity).filter(Boolean).length; box[key].hidden = !some; if (some) fill(box[key], section(title), kids); };
    box.why.hidden = false; if (x && (x.busy || x.parts.length)) progress(); else if (v) fill(box.why, section(r.answer === 'unclear' ? 'Why the chart gives no clear answer' : c.sides.worded ? 'Why this is the answer' : `Why ${r.answer}`), why(v, c), h('p', { class: 'hint' }, `By itself the reading says ${v.answer === 'unclear' ? 'the testimony is balanced' : c.sides[v.answer]}, ${v.confidence} of 100. Read ${formatWhen(Date.parse(data.at) / 86400000 + 2440587.5, Intl.DateTimeFormat().resolvedOptions().timeZone)}. Open a page number to see what a statement rests on.`)); else box.why.hidden = true;
    put('life', 'What it looks like in life', v ? life(v, c) : null); put('both', 'For and against', v ? bothSides(v, c) : null);
    when(); remarks(); every(); sure(); methods(); log(); jump();
  }
  /** Every part of the chart, from the reading or from the rules. The list is worked out when a group is first opened. */
  function every() { const v = data?.verdict; fill(box.parts, section('Every part of the chart'), parts(v, links(), () => (items ??= checklist(d.factsOf(id).rows, opened.result)))); }
  /** A short list of what is on this page. */
  function jump() {
    const there = Object.entries(BOXES).filter(([k, name]) => name && !box[k].hidden && box[k].childElementCount); show(box.jump, there.length > 4 ? there.map(([k, name]) => h('button', { type: 'button', class: 'plain', on: { click: () => { const title = box[k].querySelector('h2'); box[k].scrollIntoView({ block: 'start' }); if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); } } } }, name)) : []);
  }

  // ---- Asking more, with or without pictures ----
  function more() {
    box.more.hidden = !limits?.claude; if (box.more.hidden) return; const most = limits.images, talk = data?.talk ?? [], notes = new Map((data?.notes ?? []).map((n) => [n.id, n]));
    const said = (t) => { const used = [...t.a.matchAll(/N\d+/g)].map((x) => x[0]), text = t.a.replace(/\s*\[(N\d+(?:\s*[,;]\s*N\d+)*)\]/g, (_, ids) => { const c = [...new Set(ids.match(/N\d+/g).map((x) => notes.get(x)?.cite).filter(Boolean))]; return c.length ? ` (${c.join(', ')})` : ''; }); return h('div', { class: 'turn' }, h('h3', null, t.q || 'About the pictures'), t.images?.length ? shots(t.images) : null, prose(text), t.cut ? h('p', { class: 'problem' }, 'This answer was cut short.') : null, t.flags?.length ? h('p', { class: 'hint' }, `The app checked this answer against the chart. Not so: ${t.flags.map((f) => `\u201C${f.sentence}\u201D (${f.truth})`).join('; ')}.`) : null, rests({ notes: [...new Set(used)] }, links()), looked(t), t.sources?.length ? h('p', { class: 'hint' }, 'From the web: ', t.sources.map((s, i) => [i ? ', ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title)])) : null); };
    if (!asking) {
      const x = { pictures: [], control: null, web: false }, list = h('ul', { class: 'shots' }), note = h('p', { class: 'hint', role: 'status' }), live = h('div', { class: 'turn', 'aria-live': 'polite' }), field = h('textarea', { id: 'moretext', rows: 2, maxlength: 2000 }), send = h('button', { class: 'go' }, 'Ask Claude'), halt = h('button', { type: 'button', hidden: true, on: { click: () => x.control?.abort() } }, 'Stop'), files = h('input', { type: 'file', id: 'morepictures', accept: 'image/*', multiple: true, on: { change: async (e) => { note.textContent = ''; for (const f of e.target.files) { if (x.pictures.length >= most) { note.textContent = `Up to ${most} pictures at a time.`; break; } try { const p = await preparePicture(f); x.pictures.push({ ...p, url: URL.createObjectURL(p.blob) }); } catch (err) { note.textContent = err.message; } } e.target.value = ''; draw(); } } });
      const draw = () => show(list, x.pictures.map((p) => h('li', null, h('img', { src: p.url, alt: p.name }), h('button', { type: 'button', class: 'plain', on: { click: () => { URL.revokeObjectURL(p.url); x.pictures = x.pictures.filter((q) => q !== p); draw(); } } }, 'Remove'))));
      x.form = h('form', { on: { submit: async (e) => {
        e.preventDefault(); const text = field.value.trim(), mine = id; if (x.control || (!text && !x.pictures.length)) { if (!x.control) field.focus(); return; } x.control = new AbortController(); send.disabled = true; halt.hidden = false;
        try { await d.follow(mine, { text, images: x.pictures, web: x.web, signal: x.control.signal, onStep: (step) => { note.textContent = step === 'searching' ? 'Claude is looking this up on the web\u2026' : step === 'checking' ? 'Checking the answer against the chart\u2026' : 'Claude is thinking. This can take a minute or two\u2026'; }, onText: (y) => { if (y?.text) { note.textContent = ''; show(live, prose(y.text)); } } }); field.value = ''; for (const p of x.pictures) URL.revokeObjectURL(p.url); x.pictures = []; draw(); note.textContent = ''; if (mine === id) { await fetchReading(); show(live); if (visible) more(); } } catch (err) { note.textContent = err?.code === 'cancelled' ? 'Stopped. Your words are still in the box.' : explain(err); } finally { x.control = null; send.disabled = false; halt.hidden = true; }
      } } }, h('div', { class: 'field' }, h('label', { for: 'moretext' }, 'Your question or remark'), field), most ? h('div', { class: 'field' }, h('label', { for: 'morepictures' }, 'Pictures, if you have any'), files, list) : null, limits.webSearch ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', on: { change: (e) => { x.web = e.target.checked; } } }), h('span', null, 'Look up facts on the web for this')) : null, note, h('div', { class: 'buttons' }, send, halt)); asking = { ...x, talk: h('div', { class: 'talk' }) };
      show(box.more, section('Ask more about this chart'), h('p', { class: 'prose' }, `Claude answers from this chart and the passages found for it${limits.tools ? ', and can open any page of your books, your earlier charts and the sky on another date while it answers' : ''}. It looks at any picture you add. A new matter needs its own chart.`), asking.talk, live, x.form);
    }
    fill(asking.talk, talk.map(said));
  }
  /** Where an answer was looked up: pages opened, dates worked out, and quotations found on a page. */
  function looked(t) {
    const pages = [...new Set((t.heard ?? []).filter((x) => x.kind === 'page').map((x) => x.cite))], dates = [...new Set((t.heard ?? []).filter((x) => x.kind === 'sky').map((x) => longDate(x.date)))], searches = (t.heard ?? []).filter((x) => x.kind === 'search').length, bits = [pages.length ? `opened ${pages.join(', ')}` : '', searches ? `searched the books ${searches === 1 ? 'once' : `${searches} times`}` : '', dates.length ? `worked out the sky for ${dates.join(', ')}` : ''].filter(Boolean);
    return [bits.length ? h('p', { class: 'hint' }, `For this answer Claude ${bits.join('; ')}.`) : null, t.quotes?.length ? h('p', { class: 'hint' }, 'Quoted word for word from ', t.quotes.map((q, i) => [i ? ', ' : '', h('button', { type: 'button', class: 'plain within', on: { click: (e) => openPage(q.book, q.page, e.currentTarget) } }, q.cite)]), '.') : null];
  }
  const shots = (list) => h('ul', { class: 'shots' }, list.map((x) => h('li', null, x.asset ? h('img', { src: `/_blob/${x.asset}`, alt: x.name, loading: 'lazy' }) : null, h('span', { class: 'hint' }, x.asset ? x.name : `${x.name} (not saved)`))));

  // ---- What the rules say ----
  const from = (refs) => refs.join('; ');
  function reasons() {
    const r = rec(), sides = sidesOf(r), one = shown(), list = one ? one.testimonies : r.testimonies, total = one ? one.score : r.score, counted = r.lenses.filter((l) => l.counted).length;
    show(box.reasons, section(one ? `Reasons by the method of ${one.school.name}` : 'Reasons from the rules', h('p', { class: 'prose' }, `Every rule this chart meets, with the page it comes from (CA is Lilly\u2019s Christian Astrology). A filled bar speaks for ${sides.yes}, an outlined bar for ${sides.no}. Together they come to ${signed(total)}. The weights are this app\u2019s own scale${Object.keys(r.weights ?? {}).length ? ', adjusted by how your own charts turned out' : ''}; the books give none.${one && one.school.status !== 'book' ? ` These are the rules of the four attached books with the settings ${one.school.name} is generally known for, because ${one.counted ? 'the rules were written before you added this astrologer\u2019s book' : 'no book by this astrologer is on the shelf'}.` : ''}`)),
      table([['Weight', 'weigh'], ['Reason', 'name'], ['Where from'], ...(one ? [] : [[`Found by, of ${counted}`]])], list.map((t) => [h('span', { class: 'nowrap' }, lean(t.points, 6, sides), ` ${signed(t.points)}`), t.text, from(t.refs), ...(one ? [] : [t.schools.length === counted ? 'All' : t.schools.map((x) => schoolById(x)?.name.split(' ').at(-1)).join(', ')])])));
  }
  /** What else the chart shows: the reading's own list, then what the books read from these positions by rule. */
  function remarks() {
    const one = shown(), v = data?.verdict, list = one ? one.extra.notes : opened.result.extra.notes, own = v?.extras?.length ? extras(v, links()) : null; box.extras.hidden = !list.length && !own; if (box.extras.hidden) return;
    const rows = () => table([['About', 'name'], ['What it says'], ['Where from']], list.map((x) => [h('strong', null, x.label), x.text, from(x.refs)]));
    fill(box.extras, section('What else this chart tells you'), own ? h('p', { class: 'prose' }, 'Things you did not ask that bear on your question. None of them changes the answer.') : h('p', { class: 'prose' }, 'What the books read from these positions besides yes or no. None of it counts in the answer.'), own, list.length ? own ? fold(`${count(list.length, 'more remark')} straight from the rules in the books`, rows) : rows() : null);
  }
  function when() {
    const r = rec(), L = r.lead, v = data?.verdict, told = v ? times(v, links()) : null; box.when.hidden = !r.timings?.length && !told; if (box.when.hidden) return; const units = (a) => (a ? [...new Set(a)].join(' or ') : '');
    const measure = r.timings?.length ? [h('div', { class: 'prose' }, h('p', null, L ? `The main measure is the ${L.amount.toFixed(1)}\u00B0 that ${L.planet === 'Sun' || L.planet === 'Moon' ? `the ${L.planet}` : L.planet ?? 'the faster planet'} has to travel. One degree stands for one unit of time: ${inUnits(L.amount, L.lilly)} on Lilly\u2019s scale${units(L.houlding) === units(L.lilly) ? ' and on Houlding\u2019s' : `, or ${units(L.houlding)} on Houlding\u2019s`}.${L.exact ? ` In the sky itself it is exact ${formatWhen(L.exact, r.clock, { seconds: true })}.` : ''}` : 'No single measure of time stands out, because nothing clearly brings the matter about. These are the spans the books would look at.')),
      table([['What has to happen', 'name'], ['Degrees', 'num'], ['Lilly\u2019s unit'], ['Houlding\u2019s unit'], ['In the sky itself'], ['Where from']], r.timings.map((t) => [t.text, t.amount.toFixed(1), units(t.lilly), units(t.houlding), t.exact ? formatWhen(t.exact, r.clock, { seconds: true }) : '', from(t.refs)]))] : null;
    fill(box.when, section('When'), told, told && measure ? [h('h3', null, 'The measures of time in this chart'), measure] : measure);
  }
  function where() { const w = opened.describe; box.where.hidden = !w; if (w) show(box.where, section(w.title), table([['Sign', 'name'], ['What it says'], ['Where from']], w.rows.map((x) => [h('strong', null, x.label), x.text, from(x.refs)]))); }
  /** What would change if the clock had been a little off. */
  function clockwork() {
    const r = rec(), S = seats(), near = edges(d.eph, opened.chart, { houses: [S.querentHouse, S.quesitedHouse], rulers: [S.querent, S.quesited] }), sharp = isSharp(r);
    return [h('h3', null, 'If the clock were a little off'), h('p', { class: 'prose' }, `The chart is cast ${sharp ? `to the second, for ${whenAsked(r)}` : `for the start of the minute, ${whenAsked(r)}, because the seconds were not given`}. ${near.length ? 'Within ten minutes either way this would change:' : 'Within ten minutes either way no house changes its ruler and no planet its house.'}`), near.length ? h('ul', { class: 'points' }, near.slice(0, 8).map((e) => h('li', null, edgeWords(e), e.weighs ? h('strong', null, ' This touches the planets the answer rests on.') : null))) : null];
  }
  /** How the answer was reached: the judges, the audit, then the figure and what could shift it. */
  function sure() {
    const r = rec(), v = data?.verdict;
    fill(box.council, section(v?.judges?.length ? 'How the answer was reached' : 'How sure this is'), v ? council(v, links()) : null, v?.judges?.length ? h('h3', null, 'The confidence figure') : null, h('p', { class: 'prose' }, 'The confidence measures how strongly everything points one way. It is not a proven chance of being right. Your own record of outcomes, on the Memory page, is the test of that.'),
      table([['Part of the figure', 'name'], ['Value', 'num'], ['Why']], [...r.factors.map((f) => [h('strong', null, f.label), f.value === null ? '' : f.kind === 'scale' ? `\u00D7 ${f.value.toFixed(2)}` : f.value.toFixed(2), f.text]), [h('strong', null, 'Together'), h('strong', null, `${r.confidence} of 100`), r.complete ? 'The rules and the reading, each counted for its own side, then multiplied by the figures under them.' : 'The rules, multiplied by the figures under them and by 0.9 until the books are read.']]),
      r.cautions.length ? [h('h3', null, 'Warnings before judgement'), h('ul', { class: 'points' }, r.cautions.map((c) => h('li', null, `${c.text} `, h('span', { class: 'hint' }, from(c.refs)))))] : null, clockwork());
  }
  function methods() {
    const r = rec(), v = data?.verdict, said = (name) => v?.methods?.find((m) => name.toLowerCase().includes(m.author.toLowerCase().split(/\s+/).at(-1))), words = answerWords(topic(), r.ctx), sides = sidesOf(r), long = (side) => (side === 'unclear' ? 'Unclear' : !sides.worded ? (side === 'yes' ? 'Yes' : 'No') : bare(words[side])), word = (x) => long(Math.abs(x) < 0.75 ? 'unclear' : x > 0 ? 'yes' : 'no');
    const basis = (s, counted) => (s.status === 'book' ? s.note ?? 'Rules taken from the attached book.' : `${counted ? 'You added this book, so the method is counted. ' : 'Not counted, because no book by this author is on the shelf. '}${s.note}`);
    fill(box.methods, section('Each astrologer\u2019s method'), h('p', { class: 'prose' }, 'The same moment, cast and judged nine ways. Choose a name under the figure to see the whole chart drawn and judged that way.'),
      table([['Astrologer', 'name'], ['By the rules', 'weigh'], ...(v?.methods?.length ? [['By Claude\u2019s reading of the book']] : []), ['What this rests on']], SCHOOLS.map((s) => { const l = r.lenses.find((x) => x.id === s.id), m = said(s.name); return [h('strong', null, s.name), sides.worded ? [lean(l.score, 12, sides), h('small', null, word(l.score))] : h('span', { class: 'nowrap' }, lean(l.score, 12), ` ${word(l.score)}`), ...(v?.methods?.length ? [m ? [`${long(m.answer)}. ${m.why}`, rests(m, links())] : ''] : []), basis(s, l.counted)]; })));
  }
  function heavens() { const S = seats(), tables = chartTables(sky(), { clock: rec().clock, roles: S.roles, pair: [S.querent, S.quesited], school: shown()?.school.name ?? opened.result.lead.school.name, finer: shown() ? [] : opened.finer() }); fill(box.sky, section(shown() ? `The chart in full, the way of ${shown().school.name}` : 'The chart in full', h('p', { class: 'prose' }, `${FIXED_WORDS}, as in every chart of this app. Positions by Swiss Ephemeris 3.02, for ${whenAsked(rec())}.`)), tables); }

  // ---- What really happened ----
  function outcome() {
    const r = rec(), t = topic(), busy = d.state.lessons.has(id), key = [r.actual, r.lesson, r.outcome, r.story, r.review?.at, busy, !!d.state.memory.rules.length].join('|'); if (box.outcome.childElementCount && key === settledKey) return; settledKey = key;
    if (r.actual) {
      const v = d.review(r), told = r.review, names = (list) => h('ul', { class: 'points' }, list.slice(0, 8).map((x) => h('li', null, x.text))), facts = new Map(d.factsOf(id).rows.filter((x) => x.id).map((x) => [x.id, x.text])), c = { notes: new Map(), facts }, points = (title, list) => (list?.length ? h('div', null, h('h3', null, title), h('ul', { class: 'points' }, list.map((x) => h('li', null, x.text, rests(x, c))))) : null);
      const bore = (told?.rules ?? []).map((x) => ({ ...x, rule: x.id ? d.state.memory.rules.find((m) => m.id === x.id) : d.state.memory.rules.find((m) => m.text === x.text) })), did = { held: 'Held again', failed: 'Failed here', new: 'New' };
      const write = h('button', { type: 'button', on: { click: async () => { write.disabled = true; const trouble = await d.learnFrom(id).catch((e) => e); say(trouble ? `The lesson could not be written: ${explain(trouble)}` : 'The lesson is written.'); write.disabled = false; } } }, r.lesson ? 'Write the lesson again' : 'Let Claude write the lesson');
      show(box.outcome, section('What really happened'), h('p', { class: 'lede' }, `${d.happenedWords(r)}${r.happened ? `, ${longDate(r.happened)}` : ''}.`), h('p', null, `The app had said ${r.answer === 'unclear' ? 'that the chart was unclear' : `\u201C${verdictLine(r)}\u201D with ${r.confidence} of 100`}. ${outcomeWord[r.outcome]}.`), prose(r.story),
        busy ? h('p', { class: 'hint', role: 'status' }, 'Claude is working out what this chart teaches. The outcome is saved already.') : null, r.lesson ? h('div', { class: 'prose' }, h('h3', null, 'The lesson'), prose(r.lesson)) : null,
        told ? [h('div', { class: 'fields' }, points('What rightly showed it', told.held), points('What misled the judgement', told.misled)), points('What deserved more weight', told.missed), bore.length ? h('div', null, h('h3', null, 'Working rules this chart bears on'), h('ul', { class: 'points' }, bore.map((x) => h('li', null, h('strong', null, `${did[x.does] ?? 'Held again'}: `), x.rule?.text ?? x.text)))) : null] : null,
        v ? fold(`The app\u2019s own rules: ${v.held.length} pointed the right way, ${v.failed.length} the wrong way`, () => h('div', { class: 'fields' }, h('div', null, h('h3', null, 'Pointed the right way'), v.held.length ? names(v.held) : h('p', { class: 'hint' }, 'None.')), h('div', null, h('h3', null, 'Pointed the wrong way'), v.failed.length ? names(v.failed) : h('p', { class: 'hint' }, 'None.')))) : null,
        h('p', { class: 'hint' }, r.aside ? 'This chart is put aside, so none of this counts in the memory.' : 'This outcome now counts in the weights, the confidence and the memory that every later chart is judged with.'), h('div', { class: 'buttons' }, platform.hosted && !busy ? write : null, h('button', { type: 'button', on: { click: () => d.unsettle(id).catch((e) => say(explain(e))) } }, 'Change what happened')));
      return;
    }
    const pick = (value, label) => h('label', null, h('input', { type: 'radio', name: 'actual', value }), h('span', null, label)), day = h('input', { type: 'date', id: 'happened' }), story = h('textarea', { id: 'story', rows: 3, maxlength: 2000 }), wrong = h('p', { class: 'problem', role: 'alert' }), save = h('button', { class: 'go' }, 'Save what happened');
    show(box.outcome, section('What really happened?'), h('p', { class: 'prose' }, 'Record it once you know, whether the app was right or wrong. Claude then works out what the chart teaches, and every later chart is judged with that lesson, the weight of each reason used here and your record so far.'),
      h('form', { on: { submit: async (e) => { e.preventDefault(); const value = box.outcome.querySelector('input[name=actual]:checked')?.value; if (!value) { wrong.textContent = 'Choose what turned out to be true.'; return; } save.disabled = true; const trouble = await d.settle(id, { actual: value, happened: day.value, story: story.value.trim() }).catch((err) => err); if (trouble) say(rec().actual ? `Saved. The lesson could not be written: ${explain(trouble)}` : explain(trouble)); save.disabled = false; } } },
        h('fieldset', { class: 'field' }, h('legend', null, 'What turned out to be true'), h('div', { class: 'choice tall' }, pick('yes', answerWords(t, r.ctx).yes), pick('no', answerWords(t, r.ctx).no), pick('partly', 'Partly, or mixed'))), h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: 'happened' }, 'On what day, if you know'), day), h('div', { class: 'field' }, h('label', { for: 'story' }, 'How it went'), story)), wrong, h('div', { class: 'buttons' }, save)));
  }
  function alike() {
    const r = rec(), a = d.alike(r); box.alike.hidden = !a.own.length && !a.cases.length; if (box.alike.hidden) return;
    show(box.alike, section('Charts like this one'), a.own.length ? table([['Your chart', 'name'], ['It said'], ['What happened']], a.own.map((x) => [h('a', { href: `#chart-${x.id}` }, x.question), `${verdictLine(x)}, ${x.confidence} of 100`, d.happenedWords(x)])) : null, a.cases.length ? table([['Worked example in the books', 'name'], ['How it ended'], ['Where']], a.cases.map((c) => [c.title, `${c.ended[0].toUpperCase()}${c.ended.slice(1)}`, c.cite])) : null);
  }
  function log() {
    const g = data?.log; box.log.hidden = !g; if (!g) return; const c = links(), books = [...new Set(data.notes.map((n) => n.book))].map((b) => ({ id: b, title: d.state.books.find((x) => x.id === b)?.title ?? b })), all = [...d.state.books.map((b) => ({ id: b.id, title: b.title })), ...books.filter((b) => !d.state.books.some((x) => x.id === b.id))], v = data.verdict;
    fill(box.log, section('What was read, and how it was checked'), readingLog({ ...data, books: all }, c, { pages: () => d.pagesOf(id), title: `All ${count(data.notes.length, 'passage')} that bear on this chart`, open: openPage }), v?.web ? [h('h3', null, 'Looked up on the web'), h('div', { class: 'prose' }, prose(v.web), (v.sources ?? []).map((s) => h('p', null, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title))))] : null,
      platform.hosted && !run()?.busy ? h('div', { class: 'stackit' }, h('h3', null, 'Read the books again'), limits?.claude ? [powerField(), webTick()] : null, twoStep('Read again', 'This replaces the reading above once the new one is finished, and uses your Claude plan again.', 'Read every page again', async () => { start('full', { fresh: true }); box.answer.scrollIntoView({ block: 'start' }); })) : null);
  }
  function pictures() { const r = rec(); if (!r.images?.length) return null; return h('div', null, h('h3', null, 'Pictures'), shots(r.images)); }
  function end() { const r = rec(); show(box.end, pictures(), h('div', { class: 'stackit' }, r.aside ? null : twoStep('Leave this chart out of the memory', 'The chart stays here, but it teaches the app nothing and leaves the tallies. Use this for a trial, or a chart cast for the wrong moment.', 'Leave it out', async () => { try { await d.aside(id); } catch (e) { say(explain(e)); } }), twoStep('Delete this chart', 'Delete this chart, its reading and its outcome for good?', 'Delete it', async () => { try { await d.remove(id); go('charts'); say('The chart is deleted.'); } catch (e) { say(explain(e)); } }))); }

  // ---- The figure ----
  function lotsFor() { const g = topic().group; return ['Fortune', ...(g === 'Love' ? ['Marriage'] : g === 'Work' ? ['Career'] : g === 'Family' ? ['Children'] : [])]; }
  let lots = null;
  function figureOptions() { const r = rec(), S = seats(); return { shape: d.state.prefs.shape ?? 'square', lots: lots ?? lotsFor(), title: r.question, note: `${whenAsked(r)}, ${placeShort(r.place)}`, roles: S.roles, pair: [S.querent, S.quesited], pick: touch, label: `Chart for: ${r.question}` }; }
  function touch(what) { show(box.touched, account(sky(), what, { clock: rec().clock, roles: seats().roles })); }
  /** The figure is drawn again only when something in it changed. */
  function draw() { if (figure) figure.update(sky(), figureOptions()); else figure = mountFigure(box.figure, sky(), figureOptions()); }
  function controls() {
    const shape = d.state.prefs.shape ?? 'square', pick = (v, label) => h('label', null, h('input', { type: 'radio', name: 'shape', value: v, checked: shape === v, on: { change: () => { d.prefer({ shape: v }); draw(); } } }), h('span', null, label));
    const method = h('select', { id: 'lens', on: { change: (e) => { lens = e.target.value; draw(); show(box.touched); reasons(); remarks(); heavens(); } } }, h('option', { value: '' }, 'All methods together'), SCHOOLS.map((s) => h('option', { value: s.id }, s.name))), chosen = new Set(lots ?? lotsFor());
    show(box.controls, h('div', { class: 'choice', role: 'radiogroup', 'aria-label': 'Shape of the figure' }, pick('square', 'Square'), pick('wheel', 'Wheel')), h('div', { class: 'field' }, h('label', { for: 'lens' }, 'Drawn and judged the way of'), method),
      h('details', null, h('summary', null, 'Lots shown in the figure'), h('div', { class: 'ticks' }, opened.chart.lots.map((l) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: chosen.has(l.id), on: { change: (e) => { if (e.target.checked) chosen.add(l.id); else chosen.delete(l.id); lots = [...chosen]; draw(); } } }), h('span', null, l.label))))));
  }

  // ---- Putting it together ----
  function build() {
    figure?.stop(); figure = null; settledKey = ''; asking = null; changing = null; items = null; opened = d.open(id); box = { jump: h('nav', { class: 'jump', 'aria-label': 'On this page' }), answer: h('div', { class: 'stackit' }), status: h('div', { class: 'status', 'aria-live': 'polite' }), figure: h('div'), touched: h('div', { class: 'touched', 'aria-live': 'polite' }), controls: h('div', { class: 'controls' }), ...Object.fromEntries(Object.keys(BOXES).map((k) => [k, h('section')])) };
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, box.answer, h('div', { class: 'beside' }, box.figure, box.touched, box.controls))), h('div', { class: 'paper wrap' }, box.jump, Object.keys(BOXES).map((k) => box[k]))); built = id;
    hourColour(opened.chart); draw(); controls(); refresh();
  }
  function refresh() { opened = d.open(id); items = null; steady(() => { answer(); status(); where(); more(); outcome(); reasons(); heavens(); alike(); end(); reading(); }); }
  async function fetchReading() { const mine = id, got = await d.reading(id).catch(() => null); if (mine === id) data = got; }
  function missing(title, text) { show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, title), h('p', { class: 'lede' }, text), h('div', { class: 'buttons' }, h('a', { class: 'button go', href: '#charts' }, 'See your charts')))))); }

  // News from the desk only matters once this chart is on the page; it can arrive while the chart is still being opened.
  let last = 0, later = 0; const ready = () => visible && d && built === id && !!rec();
  async function heard(what, which) {
    if (!ready()) return;
    if (what === 'run' && which === id) { if (!run()?.busy) await fetchReading(); if (!ready()) return; const now = Date.now(), redraw = () => { last = Date.now(); steady(() => { status(); reading(); }); }; clearTimeout(later); if (now - last > 250) redraw(); else later = setTimeout(() => { if (ready()) redraw(); }, 260); }
    else if (what === 'chart' && which === id) { await fetchReading(); if (ready()) refresh(); }
    else if (what === 'books') status(); else if (what === 'memory') outcome(); else if (what === 'cases' || what === 'charts') { alike(); jump(); }
  }
  return {
    async enter(next) {
      visible = true; id = next; built = null; lens = ''; lots = null; data = null; show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('p', { class: 'lede' }, 'Opening the chart\u2026'))));
      try { if (!d) { d = await desk; d.on(heard); } } catch { missing('The chart cannot be drawn', 'The ephemeris did not load. Reload the page to try again.'); return; }
      for (let i = 0; i < 100 && !rec() && !d.state.ready.charts; i++) await new Promise((r) => setTimeout(r, 100)); if (!visible || id !== next) return;
      if (!rec()) { missing('This chart is not here', d.state.ready.charts ? 'It may have been deleted, or it belongs to someone else.' : 'Your saved charts did not load. Reload the page to try again.'); return; }
      web = rec().web ?? d.state.prefs.web ?? true; power = rec().power ?? d.state.prefs.power ?? 'best'; build(); platform.limits().then((l) => { limits = l; if (id === next && ready()) { status(); more(); log(); jump(); } }); if (rec().reading || !run()?.busy) { await fetchReading(); if (id === next && ready()) refresh(); }
    },
    leave() { visible = false; built = null; figure?.stop(); figure = null; },
  };
}
