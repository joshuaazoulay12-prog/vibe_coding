// The folder of every chart cast, how the app has done, and what it has learned from the outcomes.
import { $, h, prose, show } from './dom.js';
import { count, lean, outcomeWord, placeShort, table, verdictLine } from './pieces.js';
import { whenAsked } from './time.js';
import { topicById } from './topics.js';

const COLOURED = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']);
/** A tiny square figure in the colour of the hour the question was asked. */
const stamp = (r) => { const box = h('span', { class: 'stamp', 'data-hour': COLOURED.has(r.hour) ? r.hour : 'Moon', title: r.hour ? `Hour of ${r.hour}` : '', 'aria-hidden': 'true' }); return box; };

export function mountFolder({ desk, platform, say, explain }) {
  const root = $('view-charts'); let d = null, visible = false, words = '', kind = 'all', built = false;
  const KINDS = [['all', 'All'], ['waiting', 'Waiting for an outcome'], ['right', 'Right'], ['wrong', 'Wrong'], ['partly', 'Partly right'], ['open', 'Was unclear'], ['aside', 'Put aside']];
  const fits = (r) => (kind === 'all' || (kind === 'aside' ? !!r.aside : kind === 'waiting' ? !r.actual && !r.aside : r.outcome === kind && !r.aside)) && (!words || [r.question, r.background, r.place, r.story, topicById(r.topic)?.label].join(' ').toLowerCase().includes(words));

  function build() {
    if (built) return; built = true;
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, 'Your charts'), h('div', { id: 'tally', class: 'stackit' })), h('div', { id: 'bands' }))),
      h('div', { class: 'paper wrap' }, h('section', null, h('h2', null, 'Every chart'), h('div', { class: 'fields' }, h('div', { class: 'field' }, h('label', { for: 'find' }, 'Search your charts'), h('input', { id: 'find', type: 'search', autocomplete: 'off', on: { input: (e) => { words = e.target.value.trim().toLowerCase(); list(); } } })), h('div', { class: 'field' }, h('label', { for: 'kind' }, 'Show'), h('select', { id: 'kind', on: { change: (e) => { kind = e.target.value; list(); } } }, KINDS.map(([v, t]) => h('option', { value: v }, t))))), h('div', { id: 'folder' })), h('section', { id: 'learned' }), h('section', { id: 'keep' })));
  }
  function row(r) {
    return h('li', null, h('a', { href: `#chart-${r.id}` }, stamp(r), h('span', { class: 'asked' }, r.question), h('span', { class: 'said' }, `${verdictLine(r)}, ${r.confidence} of 100${r.complete ? '' : ', rules only'}`), h('span', { class: 'hint' }, `${whenAsked(r)}, ${placeShort(r.place)}`), h('span', { class: 'came' }, r.aside ? (r.aside.why === 'corrected' ? 'Put aside: its time or place was corrected.' : 'Put aside: it does not count.') : r.actual ? `${outcomeWord[r.outcome]}.` : 'Outcome not recorded yet.')));
  }
  function list() {
    const all = d.state.charts, some = all.filter(fits), box = $('folder');
    if (!d.state.ready.charts) { show(box, h('p', null, d.state.trouble ? explain(d.state.trouble) : 'Opening the folder\u2026')); return; }
    show(box, all.length === 0 ? h('div', { class: 'stackit' }, h('p', { class: 'lede' }, 'No charts yet. Each question you ask is kept here with its chart, its reading and what came of it.'), h('div', { class: 'buttons' }, h('a', { class: 'button go', href: '#ask' }, 'Ask a question'))) : some.length === 0 ? h('p', null, 'No chart fits this search.') : h('ul', { class: 'folder' }, some.map(row)));
  }
  function record() {
    const L = d.learned(), all = d.state.charts.filter((r) => !r.aside), open = all.filter((r) => r.actual && r.answer === 'unclear').length, waiting = all.filter((r) => !r.actual).length, t = L.track;
    show($('tally'), h('p', { class: 'lede' }, all.length ? `${count(all.length, 'chart')}. ${t.total ? `Of ${count(t.total, 'chart')} with a clear answer and a known outcome, ${Number.isInteger(t.right) ? t.right : t.right.toFixed(1)} came out as the app said (${Math.round((100 * t.right) / t.total)}%).` : 'No outcome is recorded yet.'}` : 'Nothing here yet.'), waiting && all.length ? h('p', null, `${waiting} still ${waiting === 1 ? 'waits' : 'wait'} for you to record what happened.${open ? ` ${open} had no clear answer and ${open === 1 ? 'is' : 'are'} not counted.` : ''}`) : null);
    const used = L.bands.filter((b) => b.total); show($('bands'), used.length ? [h('h2', { class: 'small' }, 'Did the confidence hold up?'), h('div', { class: 'bands' }, L.bands.map((b) => { const share = b.total ? b.right / b.total : 0; return h('div', { class: 'row', role: 'img', 'aria-label': `Confidence ${b.from} to ${b.to}: ${b.right} of ${b.total} right` }, h('span', null, `${b.from} to ${b.to}`), h('span', { class: 'track' }, b.total ? h('i', { style: { width: `${share * 100}%` } }) : null), h('span', null, b.total ? `${b.right} of ${b.total}` : 'none yet')); })), h('p', { class: 'hint' }, 'Each line is a band of stated confidence and the share of its charts that came out as said. Few charts prove little: wait for ten or more in a band.')] : null);
    const moved = L.rows.filter((x) => Math.abs(x.weight - 1) > 0.02);
    show($('learned'), h('h2', null, 'What the app has learned'), L.settled ? [h('p', { class: 'prose' }, `${count(L.settled, 'outcome')} so far. Every reason used in a chart is checked against what happened. Its weight starts at 1, as if it had been right in 9 of 14 earlier charts, and moves from there, never below 0.5 or above 1.45.`),
      moved.length ? table([['Reason, as it was worded in one of your charts', 'name'], ['Pointed right', 'num'], ['Weight now', 'num'], ['Change', 'weigh']], moved.slice(0, 40).map((x) => [x.text, `${x.hits} of ${x.total}`, x.weight.toFixed(2), lean(x.weight - 1, 0.5)])) : null,
      L.lessons.length ? [h('h3', null, 'Lessons written down'), h('ul', { class: 'points' }, L.lessons.slice(0, 20).map((r) => h('li', null, h('a', { href: `#chart-${r.id}` }, r.question), prose(r.lesson))))] : null] : h('p', { class: 'prose' }, 'Nothing yet. Open a chart and record what really happened, right or wrong. The app then weighs each reason by how often it has pointed the right way for you, and gives Claude the lessons when a similar question comes up.'));
    show($('keep'), d.state.charts.length ? [h('h2', null, 'Keep a copy'), h('p', { class: 'prose' }, 'One file with every chart, answer, outcome and lesson.'), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: async () => { try { await platform.save('horary-charts.json', JSON.stringify({ saved: new Date().toISOString(), charts: d.state.charts }, null, 1), 'application/json'); } catch (e) { say(explain(e)); } } } }, 'Save all charts'))] : null);
  }
  const draw = () => { if (visible && d) { list(); record(); } };
  return {
    async enter() { visible = true; build(); show($('folder'), h('p', null, 'Opening the folder\u2026')); try { if (!d) { d = await desk; let wait; d.on((what) => { if (['charts', 'chart', 'trouble'].includes(what)) { clearTimeout(wait); wait = setTimeout(draw, 60); } }); } } catch { show($('folder'), h('p', null, 'The app did not finish loading. Reload the page to try again.')); return; } draw(); setTimeout(() => { if (visible && !d.state.ready.charts) show($('folder'), h('p', null, 'Your saved charts are taking a long time to load. Check your connection, then reload the page.')); }, 10000); },
    leave() { visible = false; },
  };
}
