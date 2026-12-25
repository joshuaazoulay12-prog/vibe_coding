// One chart: the answer and how sure it is, the reading of the books, the reasons, the chart in
// full, what really happened, and the charts most like it.
import { $, h, prose, show } from './dom.js';
import { mountFigure } from './figure.js';
import { account, chartTables } from './heavens.js';
import { asksHouse, asksSides, count, houseList, judgedAs, kindOptions, lean, outcomeWord, personOptions, placeShort, scale, sideOptions, sidesOf, signed, table, twoStep, verdictLine } from './pieces.js';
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

import { preparePicture } from './ask.js';

const BOXES = ['reading', 'more', 'reasons', 'remarks', 'when', 'where', 'sure', 'methods', 'sky', 'outcome', 'alike', 'log', 'end'];
const longDate = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

export function mountChart({ desk, platform, say, explain, go, fix, hourColour }) {
  const root = $('view-chart'); let d = null, id = null, opened = null, figure = null, data = null, lens = '', visible = false, limits = null, box = {}, web = false, settledKey = '', asking = null, changing = null, built = null;
  const rec = () => d.find(id), run = () => d.state.runs.get(id), topic = () => topicById(rec().topic), section = (title, ...kids) => [h('h2', null, title), ...kids];
  const shown = () => (lens ? opened.result.lenses.find((l) => l.school.id === lens) : null), sky = () => shown()?.chart ?? opened.chart, seats = () => shown()?.significators ?? opened.result.significators;

  /** A chart that was put aside, or one that puts another right. */
  function standing(r) {
    const by = r.aside?.by && d.find(r.aside.by), old = r.replaces && d.find(r.replaces); if (!r.aside) return old ? h('p', { class: 'hint' }, 'This chart corrects ', h('a', { href: `#chart-${old.id}` }, 'an earlier one'), `, cast for ${old.whenText}.`) : null;
    return h('div', { class: 'notice' }, h('p', null, h('strong', null, 'This chart is put aside. '), r.aside.why === 'corrected' ? ['Its time or place was wrong', by ? [', and ', h('a', { href: `#chart-${by.id}` }, 'another chart'), ' has taken its place'] : null, '. '] : 'You left it out of the memory. ', 'It is kept here, but it teaches the app nothing and is not in the tallies.'), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => d.countAgain(id).catch((e) => say(explain(e))) } }, 'Count it again')));
  }
  const byWhom = { you: 'as you set it', claude: 'as Claude reads your question', words: 'read from your words' };

  // ---- The answer ----
  function answer() {
    const r = rec();
    const last = deadlineOf(r);
    show(box.answer, h('p', { class: 'question' }, r.question), h('h1', null, verdictLine(r)), scale(r.answer, r.confidence, sidesOf(r)),
      h('p', { class: 'lede' }, `Confidence ${r.confidence} of 100: ${bandWord(r.confidence)} testimony, ${r.complete ? 'from the rules and the books together' : 'from the rules alone'}.${r.lead?.lilly ? ` Time shown: ${inUnits(r.lead.amount, r.lead.lilly)}.` : ''}`),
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
        try { await d.rejudge(mine, { topic: t.id, limit: until.value, ctx: contextFor(r.question, t.id, { subject, called: subject === now.subject ? now.called : undefined, house: Number(f.house.select.value), sides: f.sides.select.value, me: f.me.select.value, them: f.them.select.value }) }); if (mine === id && visible) { lens = ''; lots = null; await fetchReading(); build(); const title = box.answer.querySelector('h1'); title.tabIndex = -1; title.focus(); } } catch (err) { wrong.textContent = explain(err); } finally { send.disabled = false; }
      } } }, h('div', { class: 'pair' }, Object.values(f).map((x) => x.box)), note, wrong, h('div', { class: 'buttons' }, send));
      changing = { note, node: h('details', { class: 'change' }, h('summary', null, 'Change the kind, the person or the deadline'), form) };
    }
    changing.note.textContent = `The moment and the place stay as they are.${r.reading ? ' The reading of the books was made for the old kind, so it is removed.' : run()?.busy ? ' The reading of the books starts again.' : ''}`; return changing.node;
  }
  async function saveText() { try { await platform.save(`horary-${id}.txt`, asText(opened, data, d.happenedWords(rec()))); } catch (e) { say(explain(e)); } }

  // ---- The reading, while it runs and before it starts ----
  const start = (mode, partial) => d.read(id, { mode, web, partial });
  function status() {
    const r = rec(), x = run(), out = []; if (!r) return;
    if (x?.busy) {
      const done = x.parts.filter((p) => p.state === 'done'), pages = done.reduce((s, p) => s + p.pages, 0), all = x.parts.reduce((s, p) => s + p.pages, 0), part = x.stage === 'opening' ? 0 : x.stage === 'searching' ? 0.93 : x.stage === 'weighing' ? 0.95 : (0.92 * done.length) / Math.max(1, x.parts.length);
      out.push(h('div', { class: 'progress', role: 'progressbar', 'aria-label': 'Reading of the books', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(part * 100)) }, h('i', { style: { width: `${part * 100}%` } })), h('p', null, x.stage === 'opening' ? 'Opening the books\u2026' : x.stage === 'searching' ? 'Every page is read. Claude is looking up facts on the web\u2026' : x.stage === 'weighing' ? 'Every page is read. Claude is weighing what it found\u2026' : `Claude is reading the books: ${pages.toLocaleString('en-US')} of ${all.toLocaleString('en-US')} pages so far. Keep this page open.`), h('button', { type: 'button', on: { click: () => d.stop(id) } }, 'Stop'));
    } else if (x?.error) {
      const done = x.parts.filter((p) => p.state === 'done').length; out.push(h('p', { class: 'problem' }, x.error.part ? `${x.error.part}: ` : '', explain(x.error)));
      if (x.error.code !== 'no_books') out.push(h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'go', on: { click: () => start(x.mode) } }, done ? 'Continue the reading' : 'Try again'), done && done < x.parts.length ? h('button', { type: 'button', on: { click: () => start(x.mode, true) } }, `Judge from the ${count(done, 'part')} already read`) : null));
    } else if (!r.reading) {
      if (!limits) return; if (!limits.claude) out.push(h('p', { class: 'hint' }, 'This answer rests on the rules alone. Claude can read the books for it when the page is open on claude.ai.'));
      else { const n = d.state.books.reduce((s, b) => s + b.parts, 0), pages = d.state.books.reduce((s, b) => s + b.pageCount, 0), half = data && !data.verdict ? Object.keys(data.results ?? {}).length : 0;
        out.push(h('p', null, half ? `The reading of the books was interrupted. ${count(half, 'part')} already read ${half === 1 ? 'is' : 'are'} kept.` : 'Claude has not read the books for this chart yet.'), h('div', { class: 'buttons' }, h('button', { type: 'button', class: 'go', on: { click: () => start(data?.mode ?? 'full') } }, half ? 'Continue the reading' : 'Read every page'), half ? null : h('button', { type: 'button', on: { click: () => start('quick') } }, 'Read the pages that fit')), half ? null : h('p', { class: 'hint' }, `Every page means ${pages.toLocaleString('en-US')} pages in ${count(n, 'request')}, then the judgement. It takes several minutes and uses a lot of your Claude plan.`), limits.webSearch ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: web, on: { change: (e) => { web = e.target.checked; } } }), h('span', null, 'Let Claude look up facts about this question on the web')) : null); }
    }
    show(box.status, out);
  }
  const STATE = { waiting: 'Waiting', reading: 'Reading', writing: 'Writing down what applies', done: 'Read', failed: 'Did not work, will be tried again' };
  function progress() {
    const x = run(); show(box.reading, section(x.busy ? 'Claude is reading the books' : 'The reading stopped'), x.parts.length ? table([['Part', 'name'], ['Pages', 'num'], ['Now'], ['Passages that apply', 'num']], x.parts.map((p) => [p.title, String(p.pages), x.busy || p.state === 'done' ? STATE[p.state] ?? p.state : 'Not read', p.state === 'done' ? String(p.found) : ''])) : h('p', null, x.loading ? `Taking part ${x.loading[0]} of ${x.loading[1]} from the shelf.` : ''));
  }

  // ---- The reading, once it is there ----
  const quote = (n) => h('figure', { class: 'quote' }, h('blockquote', null, `\u201C${n.quote}\u201D`), h('figcaption', null, h('strong', null, n.cite), ` ${n.applies}`, h('button', { type: 'button', class: 'plain', on: { click: (e) => wholePage(n, e.currentTarget) } }, 'Show the whole page')));
  async function wholePage(n, button) {
    button.disabled = true; button.textContent = 'Opening the page\u2026';
    try { const shelf = await d.loadLibrary(), found = shelf.find((x) => x.book.id === n.book)?.parts.flat().find((p) => p.n === n.page); if (!found) throw new Error('This page is no longer on the shelf.'); button.replaceWith(h('div', { class: 'page' }, h('p', { class: 'hint' }, `Page ${found.n} of the file`), prose(found.t))); } catch (e) { button.disabled = false; button.textContent = explain(e); }
  }
  function cites(ids, notes) { const found = ids.map((x) => notes.get(x)).filter(Boolean); return found.length ? h('details', { class: 'cites' }, h('summary', null, [...new Set(found.map((n) => n.cite))].join(', ')), found.map(quote)) : null; }
  function reading() {
    const r = rec(), x = run(); if (x && (x.busy || x.parts.length)) { box.reading.hidden = false; return progress(); }
    const v = data?.verdict, sides = sidesOf(r); box.reading.hidden = !v; if (!v) return; const notes = new Map(data.notes.map((n) => [n.id, n])), points = (list) => (list.length ? h('ul', { class: 'points' }, list.map((p) => h('li', null, p.text, cites(p.notes, notes)))) : h('p', { class: 'hint' }, 'Nothing.')), extra = (title, text) => (text ? h('div', null, h('h3', null, title), h('div', null, prose(text))) : null), books = [...new Set(data.notes.map((n) => n.book))];
    show(box.reading, section('The reading', h('p', { class: 'lede' }, v.headline), h('p', { class: 'hint' }, `By itself the reading says ${v.answer === 'unclear' ? 'the testimony is balanced' : sides[v.answer]}, ${v.confidence} of 100. ${count(data.log?.parts.reduce((s, p) => s + p.pages, 0) ?? r.reading?.pages ?? 0, 'page')} read ${formatWhen(Date.parse(data.at) / 86400000 + 2440587.5, Intl.DateTimeFormat().resolvedOptions().timeZone)}. Open a page number to see the passage it rests on.`), v.cut ? h('p', { class: 'problem' }, 'Claude\u2019s answer was cut short, so the last sections are missing. Read the books again to get them.') : null),
      h('div', { class: 'essay' }, v.sections.map((s) => h('div', null, h('h3', null, s.title), h('div', null, prose(s.text), cites(s.notes, notes)))), extra('The likely time', v.timing), extra('What you can do', v.advice), extra('Your pictures', v.pictures), extra('Where it weighs things differently from the rules', v.overrule)),
      h('div', { class: 'fields' }, h('div', null, h('h3', null, `Speaks for ${sides.yes}`), points(v.for)), h('div', null, h('h3', null, `Speaks for ${sides.no}`), points(v.against))),
      v.web ? h('div', { class: 'prose' }, h('h3', null, 'Looked up on the web'), prose(v.web), v.sources.map((s) => h('p', null, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title)))) : null,
      h('details', { class: 'part-of' }, h('summary', null, `All ${count(data.notes.length, 'passage')} that apply to this chart`), books.map((b) => { const list = data.notes.filter((n) => n.book === b); return [h('h3', null, d.state.books.find((x) => x.id === b)?.title ?? list[0].cite.split(/ (?:file )?p\./)[0]), list.map(quote)]; })),
      platform.hosted ? twoStep('Read the books again', 'This replaces the reading above and uses your Claude plan again.', 'Read again', async () => { start(data.mode ?? 'full'); }) : null);
  }

  // ---- Asking more, with or without pictures ----
  function more() {
    box.more.hidden = !limits?.claude; if (box.more.hidden) return; const most = limits.images, talk = data?.talk ?? [], notes = new Map((data?.notes ?? []).map((n) => [n.id, n]));
    const said = (t) => { const used = [...t.a.matchAll(/N\d+/g)].map((m) => m[0]), text = t.a.replace(/\s*\[(N\d+(?:\s*[,;]\s*N\d+)*)\]/g, (_, ids) => { const c = [...new Set(ids.match(/N\d+/g).map((x) => notes.get(x)?.cite).filter(Boolean))]; return c.length ? ` (${c.join(', ')})` : ''; }); return h('div', { class: 'turn' }, h('h3', null, t.q || 'About the pictures'), t.images?.length ? shots(t.images) : null, prose(text), t.cut ? h('p', { class: 'problem' }, 'This answer was cut short.') : null, cites([...new Set(used)], notes), t.sources?.length ? h('p', { class: 'hint' }, 'From the web: ', t.sources.map((s, i) => [i ? ', ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title)])) : null); };
    if (!asking) {
      const x = { pictures: [], control: null, web: false }, list = h('ul', { class: 'shots' }), note = h('p', { class: 'hint', role: 'status' }), live = h('div', { class: 'turn', 'aria-live': 'polite' }), field = h('textarea', { id: 'moretext', rows: 2, maxlength: 2000 }), send = h('button', { class: 'go' }, 'Ask Claude'), halt = h('button', { type: 'button', hidden: true, on: { click: () => x.control?.abort() } }, 'Stop'), files = h('input', { type: 'file', id: 'morepictures', accept: 'image/*', multiple: true, on: { change: async (e) => { note.textContent = ''; for (const f of e.target.files) { if (x.pictures.length >= most) { note.textContent = `Up to ${most} pictures at a time.`; break; } try { const p = await preparePicture(f); x.pictures.push({ ...p, url: URL.createObjectURL(p.blob) }); } catch (err) { note.textContent = err.message; } } e.target.value = ''; draw(); } } });
      const draw = () => show(list, x.pictures.map((p) => h('li', null, h('img', { src: p.url, alt: p.name }), h('button', { type: 'button', class: 'plain', on: { click: () => { URL.revokeObjectURL(p.url); x.pictures = x.pictures.filter((q) => q !== p); draw(); } } }, 'Remove'))));
      x.form = h('form', { on: { submit: async (e) => {
        e.preventDefault(); const text = field.value.trim(), mine = id; if (x.control || (!text && !x.pictures.length)) { if (!x.control) field.focus(); return; } x.control = new AbortController(); send.disabled = true; halt.hidden = false;
        try { await d.follow(mine, { text, images: x.pictures, web: x.web, signal: x.control.signal, onStep: (step) => { note.textContent = step === 'searching' ? 'Claude is looking this up on the web\u2026' : 'Claude is thinking\u2026'; }, onText: (y) => { if (y?.text) { note.textContent = ''; show(live, prose(y.text)); } } }); field.value = ''; for (const p of x.pictures) URL.revokeObjectURL(p.url); x.pictures = []; draw(); note.textContent = ''; if (mine === id) { await fetchReading(); show(live); if (visible) more(); } } catch (err) { note.textContent = explain(err); } finally { x.control = null; send.disabled = false; halt.hidden = true; }
      } } }, h('div', { class: 'field' }, h('label', { for: 'moretext' }, 'Your question or remark'), field), most ? h('div', { class: 'field' }, h('label', { for: 'morepictures' }, 'Pictures, if you have any'), files, list) : null, limits.webSearch ? h('label', { class: 'tick' }, h('input', { type: 'checkbox', on: { change: (e) => { x.web = e.target.checked; } } }), h('span', null, 'Look up facts on the web for this')) : null, note, h('div', { class: 'buttons' }, send, halt)); x.live = live; asking = x;
    }
    show(box.more, section('Ask more about this chart'), h('p', { class: 'prose' }, 'Claude answers from this chart and the passages found for it, and looks at any picture you add. A new matter needs its own chart.'), h('div', { class: 'talk' }, talk.map(said)), asking.live, asking.form);
  }
  const shots = (list) => h('ul', { class: 'shots' }, list.map((x) => h('li', null, x.asset ? h('img', { src: `/_blob/${x.asset}`, alt: x.name, loading: 'lazy' }) : null, h('span', { class: 'hint' }, x.asset ? x.name : `${x.name} (not saved)`))));

  // ---- What the rules say ----
  const from = (refs) => refs.join('; ');
  function reasons() {
    const r = rec(), sides = sidesOf(r), one = shown(), list = one ? one.testimonies : r.testimonies, total = one ? one.score : r.score, counted = r.lenses.filter((l) => l.counted).length;
    show(box.reasons, section(one ? `Reasons by the method of ${one.school.name}` : 'Reasons from the rules', h('p', { class: 'prose' }, `Every rule this chart meets, with the page it comes from (CA is Lilly\u2019s Christian Astrology). A filled bar speaks for ${sides.yes}, an outlined bar for ${sides.no}. Together they come to ${signed(total)}. The weights are this app\u2019s own scale${Object.keys(r.weights ?? {}).length ? ', adjusted by how your own charts turned out' : ''}; the books give none.${one && one.school.status !== 'book' ? ` These are the rules of the four attached books with the settings ${one.school.name} is generally known for, because ${one.counted ? 'the rules were written before you added this astrologer\u2019s book' : 'no book by this astrologer is on the shelf'}.` : ''}`)),
      table([['Weight', 'weigh'], ['Reason', 'name'], ['Where from'], ...(one ? [] : [[`Found by, of ${counted}`]])], list.map((t) => [h('span', { class: 'nowrap' }, lean(t.points, 6, sides), ` ${signed(t.points)}`), t.text, from(t.refs), ...(one ? [] : [t.schools.length === counted ? 'All' : t.schools.map((x) => schoolById(x)?.name.split(' ').at(-1)).join(', ')])])));
  }
  function remarks() {
    const one = shown(), list = one ? one.extra.notes : opened.result.extra.notes; box.remarks.hidden = !list.length; if (!list.length) return;
    show(box.remarks, section('Also in this chart', h('p', { class: 'prose' }, 'What the books read from these positions besides yes or no. None of it counts in the answer.')), table([['About', 'name'], ['What it says'], ['Where from']], list.map((x) => [h('strong', null, x.label), x.text, from(x.refs)])));
  }
  function when() {
    const r = rec(), L = r.lead; box.when.hidden = !r.timings?.length; if (box.when.hidden) return; const units = (a) => (a ? [...new Set(a)].join(' or ') : '');
    show(box.when, section('When'), h('div', { class: 'prose' }, h('p', null, L ? `The main measure is the ${L.amount.toFixed(1)}\u00B0 that ${L.planet === 'Sun' || L.planet === 'Moon' ? `the ${L.planet}` : L.planet ?? 'the faster planet'} has to travel. One degree stands for one unit of time: ${inUnits(L.amount, L.lilly)} on Lilly\u2019s scale${units(L.houlding) === units(L.lilly) ? ' and on Houlding\u2019s' : `, or ${units(L.houlding)} on Houlding\u2019s`}.${L.exact ? ` In the sky itself it is exact ${formatWhen(L.exact, r.clock, { seconds: true })}.` : ''}` : 'No single measure of time stands out, because nothing clearly brings the matter about. These are the spans the books would look at.')),
      table([['What has to happen', 'name'], ['Degrees', 'num'], ['Lilly\u2019s unit'], ['Houlding\u2019s unit'], ['In the sky itself'], ['Where from']], r.timings.map((t) => [t.text, t.amount.toFixed(1), units(t.lilly), units(t.houlding), t.exact ? formatWhen(t.exact, r.clock, { seconds: true }) : '', from(t.refs)])));
  }
  function where() { const w = opened.describe; box.where.hidden = !w; if (w) show(box.where, section(w.title), table([['Sign', 'name'], ['What it says'], ['Where from']], w.rows.map((x) => [h('strong', null, x.label), x.text, from(x.refs)]))); }
  /** What would change if the clock had been a little off. */
  function clockwork() {
    const r = rec(), S = seats(), near = edges(d.eph, opened.chart, { houses: [S.querentHouse, S.quesitedHouse], rulers: [S.querent, S.quesited] }), sharp = isSharp(r);
    return [h('h3', null, 'If the clock were a little off'), h('p', { class: 'prose' }, `The chart is cast ${sharp ? `to the second, for ${whenAsked(r)}` : `for the start of the minute, ${whenAsked(r)}, because the seconds were not given`}. ${near.length ? 'Within ten minutes either way this would change:' : 'Within ten minutes either way no house changes its ruler and no planet its house.'}`), near.length ? h('ul', { class: 'points' }, near.slice(0, 8).map((e) => h('li', null, edgeWords(e), e.weighs ? h('strong', null, ' This touches the planets the answer rests on.') : null))) : null];
  }
  function sure() {
    const r = rec();
    show(box.sure, section('How sure this is'), h('p', { class: 'prose' }, 'The confidence measures how strongly everything points one way. It is not a proven chance of being right. Your own record of outcomes, on the Charts page, is the test of that.'),
      table([['Part of the figure', 'name'], ['Value', 'num'], ['Why']], [...r.factors.map((f) => [h('strong', null, f.label), f.value === null ? '' : f.kind === 'scale' ? `\u00D7 ${f.value.toFixed(2)}` : f.value.toFixed(2), f.text]), [h('strong', null, 'Together'), h('strong', null, `${r.confidence} of 100`), r.complete ? 'Half from the rules and half from the reading, each counted for its own side, then multiplied by the figures under them.' : 'The rules, multiplied by the figures under them and by 0.9 until the books are read.']]),
      r.cautions.length ? [h('h3', null, 'Warnings before judgement'), h('ul', { class: 'points' }, r.cautions.map((c) => h('li', null, `${c.text} `, h('span', { class: 'hint' }, from(c.refs)))))] : null, clockwork());
  }
  function methods() {
    const r = rec(), v = data?.verdict, said = (name) => v?.methods.find((m) => name.toLowerCase().includes(m.author.toLowerCase().split(/\s+/).at(-1))), words = answerWords(topic(), r.ctx), sides = sidesOf(r), long = (side) => (side === 'unclear' ? 'Unclear' : !sides.worded ? (side === 'yes' ? 'Yes' : 'No') : bare(words[side])), word = (x) => long(Math.abs(x) < 0.75 ? 'unclear' : x > 0 ? 'yes' : 'no');
    const basis = (s, counted) => (s.status === 'book' ? 'Rules taken from the attached book.' : `${counted ? 'You added this book, so the method is counted. ' : 'Not counted, because no book by this author is on the shelf. '}${s.note}`);
    show(box.methods, section('Each astrologer\u2019s method'), h('p', { class: 'prose' }, 'The same moment, cast and judged nine ways. Choose a name under the figure to see the whole chart drawn and judged that way.'),
      table([['Astrologer', 'name'], ['By the rules', 'weigh'], ...(v ? [['By the book\u2019s own words']] : []), ['What this rests on']], SCHOOLS.map((s) => { const l = r.lenses.find((x) => x.id === s.id), m = said(s.name); return [h('strong', null, s.name), sides.worded ? [lean(l.score, 12, sides), h('small', null, word(l.score))] : h('span', { class: 'nowrap' }, lean(l.score, 12), ` ${word(l.score)}`), ...(v ? [m ? `${long(m.answer)}. ${m.why}` : ''] : []), basis(s, l.counted)]; })));
  }
  function heavens() { const S = seats(), open = new Set([...box.sky.querySelectorAll('details[open]>summary')].map((x) => x.textContent)), parts = chartTables(sky(), { clock: rec().clock, roles: S.roles, pair: [S.querent, S.quesited], school: shown()?.school.name ?? opened.result.lead.school.name }); for (const p of parts) if (open.has(p.firstChild.textContent)) p.open = true; show(box.sky, section(shown() ? `The chart in full, the way of ${shown().school.name}` : 'The chart in full', h('p', { class: 'prose' }, `${FIXED_WORDS}, as in every chart of this app. Positions by Swiss Ephemeris 3.02, for ${whenAsked(rec())}.`)), parts); }

  // ---- What really happened ----
  function outcome() {
    const r = rec(), t = topic(), key = `${r.actual}|${r.lesson}|${r.outcome}|${r.story}`; if (box.outcome.childElementCount && key === settledKey) return; settledKey = key;
    if (r.actual) {
      const v = d.review(r), names = (list) => h('ul', { class: 'points' }, list.slice(0, 8).map((x) => h('li', null, x.text)));
      show(box.outcome, section('What really happened'), h('p', { class: 'lede' }, `${d.happenedWords(r)}${r.happened ? `, ${longDate(r.happened)}` : ''}.`), h('p', null, `The app had said ${r.answer === 'unclear' ? 'that the chart was unclear' : `\u201C${verdictLine(r)}\u201D with ${r.confidence} of 100`}. ${outcomeWord[r.outcome]}.`), prose(r.story),
        r.lesson ? h('div', { class: 'prose' }, h('h3', null, 'The lesson'), prose(r.lesson)) : platform.hosted ? h('p', { class: 'hint' }, 'Claude writes a short lesson from this chart when it can be reached.') : null,
        v ? h('div', { class: 'fields' }, h('div', null, h('h3', null, 'Pointed the right way'), v.held.length ? names(v.held) : h('p', { class: 'hint' }, 'None.')), h('div', null, h('h3', null, 'Pointed the wrong way'), v.failed.length ? names(v.failed) : h('p', { class: 'hint' }, 'None.'))) : null, h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => d.unsettle(id).catch((e) => say(explain(e))) } }, 'Change what happened')));
      return;
    }
    const pick = (value, label) => h('label', null, h('input', { type: 'radio', name: 'actual', value }), h('span', null, label)), day = h('input', { type: 'date', id: 'happened' }), story = h('textarea', { id: 'story', rows: 3, maxlength: 2000 }), wrong = h('p', { class: 'problem', role: 'alert' }), save = h('button', { class: 'go' }, 'Save what happened');
    show(box.outcome, section('What really happened?'), h('p', { class: 'prose' }, 'Record it once you know, whether the app was right or wrong. From then on it counts in the weight of every reason used here and in the confidence of later charts.'),
      h('form', { on: { submit: async (e) => { e.preventDefault(); const value = box.outcome.querySelector('input[name=actual]:checked')?.value; if (!value) { wrong.textContent = 'Choose what turned out to be true.'; return; } save.disabled = true; const trouble = await d.settle(id, { actual: value, happened: day.value, story: story.value.trim() }).catch((err) => err); if (trouble) say(rec().actual ? `Saved. The lesson could not be written: ${explain(trouble)}` : explain(trouble)); save.disabled = false; } } },
        h('fieldset', { class: 'field' }, h('legend', null, 'What turned out to be true'), h('div', { class: 'choice tall' }, pick('yes', answerWords(t, r.ctx).yes), pick('no', answerWords(t, r.ctx).no), pick('partly', 'Partly, or mixed'))), h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: 'happened' }, 'On what day, if you know'), day), h('div', { class: 'field' }, h('label', { for: 'story' }, 'How it went'), story)), wrong, h('div', { class: 'buttons' }, save)));
  }
  function alike() {
    const r = rec(), a = d.alike(r); box.alike.hidden = !a.own.length && !a.cases.length; if (box.alike.hidden) return;
    show(box.alike, section('Charts like this one'), a.own.length ? table([['Your chart', 'name'], ['It said'], ['What happened']], a.own.map((x) => [h('a', { href: `#chart-${x.id}` }, x.question), `${verdictLine(x)}, ${x.confidence} of 100`, d.happenedWords(x)])) : null, a.cases.length ? table([['Worked example in the books', 'name'], ['How it ended'], ['Where']], a.cases.map((c) => [c.title, `${c.ended[0].toUpperCase()}${c.ended.slice(1)}`, c.cite])) : null);
  }
  function log() {
    const g = data?.log; box.log.hidden = !g; if (!g) return; const total = (k) => g.parts.reduce((s, p) => s + (p[k] || 0), 0);
    show(box.log, h('details', { class: 'part-of' }, h('summary', null, 'What was read, and how it was checked'), h('p', { class: 'prose' }, `${count(total('pages'), 'page')} and ${total('characters').toLocaleString('en-US')} letters went to Claude in ${count(g.parts.length, 'part')} of ${g.of}, in ${count(Math.max(1, Math.round(g.seconds / 60)), 'minute')}. To check that the pages arrived, Claude had to repeat the opening words of up to three pages in each part: ${total('seen')} of ${total('checks')} were right. Each quotation was then looked up on its page; ${total('dropped')} could not be found and were thrown away.${g.left ? ` ${count(g.left, 'lighter passage')} did not fit in the last request and ${g.left === 1 ? 'was' : 'were'} not weighed.` : ''}${data.unsaved ? ` ${count(data.unsaved, 'lighter passage')} did not fit in the saved copy.` : ''} This shows the pages reached Claude. It cannot prove that every line was weighed.`),
      table([['Part', 'name'], ['Pages', 'num'], ['Letters', 'num'], ['Opening words', 'num'], ['Passages kept', 'num'], ['Thrown away', 'num']], g.parts.map((p) => [p.title, String(p.pages), p.characters.toLocaleString('en-US'), `${p.seen} of ${p.checks}`, String(p.notes), String(p.dropped)]))));
  }
  function pictures() { const r = rec(); if (!r.images?.length) return null; return h('div', null, h('h3', null, 'Pictures'), shots(r.images)); }
  function end() { const r = rec(); show(box.end, pictures(), r.aside ? null : twoStep('Leave this chart out of the memory', 'The chart stays here, but it teaches the app nothing and leaves the tallies. Use this for a trial, or a chart cast for the wrong moment.', 'Leave it out', async () => { try { await d.aside(id); } catch (e) { say(explain(e)); } }), twoStep('Delete this chart', 'Delete this chart, its reading and its outcome for good?', 'Delete it', async () => { try { await d.remove(id); go('charts'); say('The chart is deleted.'); } catch (e) { say(explain(e)); } })); }

  // ---- The figure ----
  function lotsFor() { const g = topic().group; return ['Fortune', ...(g === 'Love' ? ['Marriage'] : g === 'Work' ? ['Career'] : g === 'Family' ? ['Children'] : [])]; }
  let lots = null;
  function figureOptions() { const r = rec(), S = seats(); return { shape: d.state.prefs.shape ?? 'square', lots: lots ?? lotsFor(), title: r.question, note: `${whenAsked(r)}, ${placeShort(r.place)}`, roles: S.roles, pair: [S.querent, S.quesited], pick: touch, label: `Chart for: ${r.question}` }; }
  function touch(what) { show(box.touched, account(sky(), what, { clock: rec().clock, roles: seats().roles })); }
  function draw() { if (figure) figure.update(sky(), figureOptions()); else figure = mountFigure(box.figure, sky(), figureOptions()); }
  function controls() {
    const shape = d.state.prefs.shape ?? 'square', pick = (v, label) => h('label', null, h('input', { type: 'radio', name: 'shape', value: v, checked: shape === v, on: { change: () => { d.prefer({ shape: v }); draw(); } } }), h('span', null, label));
    const method = h('select', { id: 'lens', on: { change: (e) => { lens = e.target.value; draw(); show(box.touched); reasons(); remarks(); heavens(); } } }, h('option', { value: '' }, 'All methods together'), SCHOOLS.map((s) => h('option', { value: s.id }, s.name))), chosen = new Set(lots ?? lotsFor());
    show(box.controls, h('div', { class: 'choice', role: 'radiogroup', 'aria-label': 'Shape of the figure' }, pick('square', 'Square'), pick('wheel', 'Wheel')), h('div', { class: 'field' }, h('label', { for: 'lens' }, 'Drawn and judged the way of'), method),
      h('details', null, h('summary', null, 'Lots shown in the figure'), h('div', { class: 'ticks' }, opened.chart.lots.map((l) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: chosen.has(l.id), on: { change: (e) => { if (e.target.checked) chosen.add(l.id); else chosen.delete(l.id); lots = [...chosen]; draw(); } } }), h('span', null, l.label))))));
  }

  // ---- Putting it together ----
  function build() {
    figure?.stop(); figure = null; settledKey = ''; asking = null; changing = null; opened = d.open(id); box = { answer: h('div', { class: 'stackit' }), status: h('div', { class: 'status', 'aria-live': 'polite' }), figure: h('div'), touched: h('div', { class: 'touched', 'aria-live': 'polite' }), controls: h('div', { class: 'controls' }), ...Object.fromEntries(BOXES.map((k) => [k, h('section')])) };
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, box.answer, h('div', { class: 'beside' }, box.figure, box.touched, box.controls))), h('div', { class: 'paper wrap' }, BOXES.map((k) => box[k]))); built = id;
    hourColour(opened.chart); draw(); controls(); refresh();
  }
  function refresh() { opened = d.open(id); answer(); status(); reading(); more(); reasons(); remarks(); when(); where(); sure(); methods(); heavens(); outcome(); alike(); log(); end(); }
  async function fetchReading() { const mine = id, got = await d.reading(id).catch(() => null); if (mine === id) data = got; }
  function missing(title, text) { show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, title), h('p', { class: 'lede' }, text), h('div', { class: 'buttons' }, h('a', { class: 'button go', href: '#charts' }, 'See your charts')))))); }

  // News from the desk only matters once this chart is on the page; it can arrive while the chart is still being opened.
  let last = 0, later = 0; const ready = () => visible && d && built === id && !!rec();
  async function heard(what, which) {
    if (!ready()) return;
    if (what === 'run' && which === id) { if (!run()?.busy) await fetchReading(); if (!ready()) return; const now = Date.now(); clearTimeout(later); if (now - last > 250) { last = now; status(); reading(); } else later = setTimeout(() => { if (ready()) { last = Date.now(); status(); reading(); } }, 260); }
    else if (what === 'chart' && which === id) { await fetchReading(); if (ready()) refresh(); }
    else if (what === 'books') status(); else if (what === 'cases' || what === 'charts') alike();
  }
  return {
    async enter(next) {
      visible = true; id = next; built = null; lens = ''; lots = null; data = null; show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('p', { class: 'lede' }, 'Opening the chart\u2026'))));
      try { if (!d) { d = await desk; d.on(heard); } } catch { missing('The chart cannot be drawn', 'The ephemeris did not load. Reload the page to try again.'); return; }
      for (let i = 0; i < 100 && !rec() && !d.state.ready.charts; i++) await new Promise((r) => setTimeout(r, 100)); if (!visible || id !== next) return;
      if (!rec()) { missing('This chart is not here', d.state.ready.charts ? 'It may have been deleted, or it belongs to someone else.' : 'Your saved charts did not load. Reload the page to try again.'); return; }
      web = !!rec().web; build(); platform.limits().then((l) => { limits = l; if (id === next && ready()) { status(); more(); } }); if (rec().reading || !run()?.busy) { await fetchReading(); if (id === next && ready()) refresh(); }
    },
    leave() { visible = false; built = null; figure?.stop(); figure = null; },
  };
}
