// The folder of every chart cast, with the ones whose outcome should be known by now at the top.
import { $, h, show } from './dom.js';
import { count, outcomeWord, placeShort, sidesOf, verdictLine } from './pieces.js';
import { whenAsked } from './time.js';
import { topicById } from './topics.js';
import { answerWords, bare } from './voice.js';

const COLOURED = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']);
/** A tiny square figure in the colour of the hour the question was asked. */
const stamp = (r) => { const box = h('span', { class: 'stamp', 'data-hour': COLOURED.has(r.hour) ? r.hour : 'Moon', title: r.hour ? `Hour of ${r.hour}` : '', 'aria-hidden': 'true' }); return box; };

export function mountFolder({ desk, platform, say, explain }) {
  const root = $('view-charts'); let d = null, visible = false, words = '', kind = 'all', built = false, saving = null, more = false;
  const KINDS = [['all', 'All'], ['waiting', 'Waiting for an outcome'], ['right', 'Right'], ['wrong', 'Wrong'], ['partly', 'Partly right'], ['open', 'Was unclear'], ['aside', 'Put aside']];
  const fits = (r) => (kind === 'all' || (kind === 'aside' ? !!r.aside : kind === 'waiting' ? !r.actual && !r.aside : r.outcome === kind && !r.aside)) && (!words || [r.question, r.background, r.place, r.story, r.lesson, topicById(r.topic)?.label].join(' ').toLowerCase().includes(words));

  function build() {
    if (built) return; built = true;
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, 'Your charts'), h('div', { id: 'tally', class: 'stackit' })), h('div', { id: 'due' }))),
      h('div', { class: 'paper wrap' }, h('section', null, h('h2', null, 'Every chart'), h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: 'find' }, 'Search your charts'), h('input', { id: 'find', type: 'search', autocomplete: 'off', on: { input: (e) => { words = e.target.value.trim().toLowerCase(); list(); } } })), h('div', { class: 'field' }, h('label', { for: 'kind' }, 'Show'), h('select', { id: 'kind', on: { change: (e) => { kind = e.target.value; list(); } } }, KINDS.map(([v, t]) => h('option', { value: v }, t))))), h('div', { id: 'folder' })), h('section', { id: 'keep' })));
  }
  function row(r) {
    return h('li', null, h('a', { href: `#chart-${r.id}` }, stamp(r), h('span', { class: 'asked' }, r.question), h('span', { class: 'said' }, `${verdictLine(r)}, ${r.confidence} of 100${r.complete ? '' : ', rules only'}`), h('span', { class: 'hint' }, `${whenAsked(r)}, ${placeShort(r.place)}`), h('span', { class: 'came' }, r.aside ? (r.aside.why === 'corrected' ? 'Put aside: its time or place was corrected.' : 'Put aside: it does not count.') : r.actual ? `${outcomeWord[r.outcome]}.` : 'Outcome not recorded yet.')));
  }
  function list() {
    const all = d.state.charts, some = all.filter(fits), box = $('folder');
    if (!d.state.ready.charts) { show(box, h('p', null, d.state.trouble ? explain(d.state.trouble) : 'Opening the folder\u2026')); return; }
    show(box, all.length === 0 ? h('div', { class: 'stackit' }, h('p', { class: 'lede' }, 'No charts yet. Each question you ask is kept here with its chart, its reading and what came of it.'), h('div', { class: 'buttons' }, h('a', { class: 'button go', href: '#ask' }, 'Ask a question'))) : some.length === 0 ? h('p', null, 'No chart fits this search.') : h('ul', { class: 'folder' }, some.map(row)));
  }
  /** Charts past their last day, or past the time they gave themselves. One press records the outcome. */
  function due(L) {
    const box = $('due'), all = L.awaiting.map((x) => x.record), some = more ? all : all.slice(0, 3); if (!all.length || saving) { if (!saving) show(box); return; }
    const settle = async (r, actual) => {
      saving = r.id; const row = $(`due-${r.id}`); for (const b of row.querySelectorAll('button')) b.disabled = true; const trouble = d.settle(r.id, { actual }).catch((e) => e);
      show(row, h('p', null, h('strong', null, 'Saved. '), platform.hosted ? 'Claude is working out what this chart teaches. ' : '', h('a', { href: `#chart-${r.id}` }, 'Add how it went'), ' if you have a minute: your own words teach the app the most.')); const wrong = await trouble; saving = null; if (wrong) say(d.find(r.id)?.actual ? `The outcome is saved. The lesson could not be written: ${explain(wrong)}` : explain(wrong)); if (visible) setTimeout(() => { if (visible && !saving) record(); }, 2500);
    };
    show(box, h('h2', { class: 'small' }, 'What became of these?'), h('p', { class: 'hint' }, 'Their outcome should be known by now. Each one you record makes the next charts better.'), h('ul', { class: 'due' }, some.map((r) => { const t = answerWords(topicById(r.topic), r.ctx), sides = sidesOf(r), name = (k) => (sides.worded ? bare(t[k]) : k === 'yes' ? 'Yes' : 'No'); return h('li', { id: `due-${r.id}` }, h('p', null, h('a', { href: `#chart-${r.id}` }, r.question), ` ${whenAsked(r)}.`), h('div', { class: 'buttons' }, ['yes', 'no'].map((k) => h('button', { type: 'button', on: { click: () => settle(r, k) } }, name(k))), h('button', { type: 'button', on: { click: () => settle(r, 'partly') } }, 'Partly'))); })),
      all.length > some.length ? h('button', { type: 'button', class: 'plain', on: { click: () => { more = true; record(); } } }, `Show ${count(all.length - some.length, 'more chart')}`) : null);
  }
  function record() {
    const L = d.learned(), all = d.state.charts.filter((r) => !r.aside), waiting = all.filter((r) => !r.actual).length, t = L.tally, clear = t.right + t.wrong + t.partly;
    show($('tally'), h('p', { class: 'lede' }, all.length ? `${count(all.length, 'chart')}. ${t.total ? `Outcomes so far: ${t.right} right, ${t.wrong} wrong${t.partly ? `, ${t.partly} partly right` : ''}${t.open ? `, ${t.open} without a clear answer` : ''}.` : 'No outcome is recorded yet.'}` : 'Nothing here yet.'), waiting && all.length ? h('p', null, `${waiting} still ${waiting === 1 ? 'waits' : 'wait'} for you to record what happened.`) : null, clear ? h('p', null, h('a', { href: '#memory' }, 'See what the app has learned from them')) : null); due(L);
    show($('keep'), d.state.charts.length ? [h('h2', null, 'Keep a copy'), h('p', { class: 'prose' }, 'One file with every chart, answer, outcome and lesson, and the working rules in the memory.'), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: async () => { try { await platform.save('horary-charts.json', JSON.stringify({ saved: new Date().toISOString(), charts: d.state.charts, memory: d.state.memory }, null, 1), 'application/json'); } catch (e) { say(explain(e)); } } } }, 'Save all charts'))] : null);
  }
  const draw = () => { if (visible && d) { list(); record(); } };
  return {
    async enter() { visible = true; more = false; build(); show($('folder'), h('p', null, 'Opening the folder\u2026')); try { if (!d) { d = await desk; let wait; d.on((what) => { if (['charts', 'chart', 'trouble'].includes(what)) { clearTimeout(wait); wait = setTimeout(draw, 60); } }); } } catch { show($('folder'), h('p', null, 'The app did not finish loading. Reload the page to try again.')); return; } draw(); setTimeout(() => { if (visible && !d.state.ready.charts) show($('folder'), h('p', null, 'Your saved charts are taking a long time to load. Check your connection, then reload the page.')); }, 10000); },
    leave() { visible = false; },
  };
}
