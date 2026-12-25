// The memory: every chart that came out right or wrong with the lesson it left, the working rules drawn from them, what each reason
// is worth by now, and who has been right how often. All of it goes into every later chart.
import { $, h, prose, show } from './dom.js';
import { count, fold, lean, outcomeWord, table, verdictLine } from './pieces.js';
import { whenAsked } from './time.js';
import { topicById } from './topics.js';
import { schoolById } from './schools.js';

const STANDING = { proven: 'Has held more than once', new: 'Seen once so far', mixed: 'Held and failed', 'given up': 'Given up' };
const JUDGES = { A: 'First judge, by the books\u2019 order of weight', B: 'Second judge, by the strongest case on each side', C: 'Third judge, by each author\u2019s method', audit: 'The audit' };

export function mountMemory({ desk, platform, say, explain }) {
  const root = $('view-memory'); let d = null, visible = false, built = false, kind = 'all', busy = null;
  function build() {
    if (built) return; built = true;
    show(root, h('div', { class: 'band' }, h('div', { class: 'wrap two' }, h('div', { class: 'stackit' }, h('h1', null, 'What the app has learned'), h('div', { id: 'known', class: 'stackit' })), h('div', { id: 'bands' }))),
      h('div', { class: 'paper wrap' }, h('section', { id: 'rules' }), h('section', { id: 'lessons' }), h('section', { id: 'worth' }), h('section', { id: 'voices' })));
  }
  const link = (id) => { const r = d.find(id); return r ? h('li', null, h('a', { href: `#chart-${id}` }, r.question), ` ${outcomeWord[r.outcome]}.`) : null; }, of = (x) => `${Number.isInteger(x.right) ? x.right : x.right.toFixed(1)} of ${x.total}`;

  function known(L) {
    const t = L.tally; show($('known'), t.total ? [h('p', { class: 'lede' }, `${count(t.total, 'chart')} with a known outcome: ${t.right} right, ${t.wrong} wrong${t.partly ? `, ${t.partly} partly right` : ''}${t.open ? `, ${t.open} without a clear answer` : ''}.`), h('p', null, 'Every one of them goes into each new chart: as the weight of the reasons, as working rules, as lessons Claude reads, and in the confidence figure.'), t.kinds.length > 1 ? h('p', { class: 'hint' }, `By kind: ${t.kinds.map((x) => `${x.group} ${of(x)}`).join(', ')}.`) : null]
      : [h('p', { class: 'lede' }, 'Nothing yet. Open a chart and record what really happened, right or wrong.'), h('p', null, 'Claude then works out what the chart teaches. The lesson, the weight of every reason used and your record so far go into each later chart.'), h('div', { class: 'buttons' }, h('a', { class: 'button go', href: '#charts' }, 'See your charts'))]);
    const used = L.bands.filter((b) => b.total); show($('bands'), used.length ? [h('h2', { class: 'small' }, 'Did the confidence hold up?'), h('div', { class: 'bands' }, L.bands.map((b) => { const share = b.total ? b.right / b.total : 0; return h('div', { class: 'row', role: 'img', 'aria-label': `Confidence ${b.from} to ${b.to}: ${b.right} of ${b.total} right` }, h('span', null, `${b.from} to ${b.to}`), h('span', { class: 'track' }, b.total ? h('i', { style: { width: `${share * 100}%` } }) : null), h('span', null, b.total ? of(b) : 'none yet')); })), h('p', { class: 'hint' }, 'Each line is a band of stated confidence and the share of its charts that came out as said. Few charts prove little: wait for ten or more in a band.')] : null);
  }
  function rules(L) {
    const good = L.rules.filter((r) => r.state !== 'given up'), old = L.rules.filter((r) => r.state === 'given up'), one = (r) => h('li', null, r.text, h('p', { class: 'hint' }, `${STANDING[r.state]}: right in ${count(r.held.length, 'chart')}, wrong in ${r.failed.length}. ${r.group === 'any' ? 'For any question.' : `For questions of the kind ${r.group}.`}`), fold('The charts behind it', () => h('ul', { class: 'points plainer' }, [...r.held, ...r.failed].map(link)), { cls: 'cites' }));
    $('rules').hidden = !L.tally.total; show($('rules'), h('h2', null, 'Working rules from your own charts'), h('p', { class: 'prose' }, 'After each outcome Claude writes down what the chart teaches as rules that can be tested. Later outcomes support them or count against them. A rule that fails more often than it holds is given up and no longer used.'),
      good.length ? h('ul', { class: 'points' }, good.map(one)) : h('p', { class: 'hint' }, platform.hosted ? 'None yet. They come with the lessons below.' : 'Claude writes them when the page is open on claude.ai.'), old.length ? fold(`${count(old.length, 'rule')} given up`, () => h('ul', { class: 'points' }, old.map(one))) : null);
  }
  /** Every settled chart, right or wrong, with the lesson it left. */
  function lessons(L) {
    const all = [...L.charts].sort((a, b) => String(b.settledAt ?? '').localeCompare(String(a.settledAt ?? ''))), some = all.filter((r) => kind === 'all' || r.outcome === kind), without = all.filter((r) => !r.review); $('lessons').hidden = !all.length; if (!all.length) return;
    const pick = h('select', { id: 'lessonkind', on: { change: (e) => { kind = e.target.value; lessons(d.learned()); $('lessonkind').focus(); } } }, [['all', 'All'], ['right', 'Right'], ['wrong', 'Wrong'], ['partly', 'Partly right'], ['open', 'Was unclear']].map(([v, t]) => h('option', { value: v, selected: v === kind }, t)));
    show($('lessons'), h('h2', null, 'Every outcome and its lesson'), h('div', { class: 'field narrow' }, h('label', { for: 'lessonkind' }, 'Show'), pick),
      without.length && platform.hosted ? h('div', { class: 'stackit' }, h('p', { class: 'hint', role: 'status' }, busy ? `Claude is writing lesson ${busy.at} of ${busy.all}\u2026` : `${count(without.length, 'outcome')} ${without.length === 1 ? 'has' : 'have'} not been worked through by Claude yet.`), h('div', { class: 'buttons' }, busy ? h('button', { type: 'button', on: { click: () => { busy.stop = true; } } }, 'Stop after this one') : h('button', { type: 'button', on: { click: () => catchUp(without) } }, without.length === 1 ? 'Write its lesson' : `Write the ${without.length} lessons`))) : null,
      some.length ? h('ul', { class: 'lessons' }, some.map((r) => h('li', null, h('h3', null, h('a', { href: `#chart-${r.id}` }, r.question)), h('p', { class: 'hint' }, `${whenAsked(r)}. ${topicById(r.topic)?.group ?? ''}.`), h('p', null, h('strong', null, `${outcomeWord[r.outcome]}. `), `The app said \u201C${verdictLine(r)}\u201D with ${r.confidence} of 100. What happened: ${d.happenedWords(r)}.`), r.lesson ? prose(r.lesson) : h('p', { class: 'hint' }, d.state.lessons.has(r.id) ? 'Claude is writing the lesson\u2026' : 'No lesson yet.')))) : h('p', null, 'No outcome of this sort.'));
  }
  /** One after the other, so that each lesson can build on the rules of the one before. */
  async function catchUp(list) {
    busy = { at: 0, all: list.length, stop: false }; for (const r of [...list].reverse()) { if (busy.stop) break; busy.at++; lessons(d.learned()); const trouble = await d.learnFrom(r.id).catch((e) => e); if (trouble) { say(`The lesson could not be written: ${explain(trouble)}`); break; } } busy = null; draw();
  }
  function worth(L) {
    const moved = L.rows.filter((x) => Math.abs(x.weight - 1) > 0.005); $('worth').hidden = !L.tally.total; show($('worth'), h('h2', null, 'What each reason is worth by now'), h('p', { class: 'prose' }, 'Every reason starts with weight 1. After each outcome all weights are worked out afresh from all your charts together. A reason that pointed the wrong way loses weight only as far as the whole judgement was wrong, and one that was rightly outweighed loses nothing. One chart moves them a little, many charts move them a lot, never below 0.35 or above 1.8.'),
      moved.length ? table([['Reason, as it was worded in one of your charts', 'name'], ['Pointed right', 'num'], ['Weight now', 'num'], ['Change', 'weigh']], moved.slice(0, 60).map((x) => [x.text, `${x.hits} of ${x.total}`, x.weight.toFixed(2), lean(x.weight - 1, 0.8)])) : h('p', { class: 'hint' }, 'No weight has moved yet.'), moved.length > 60 ? h('p', { class: 'hint' }, `The 60 that moved most are shown, of ${moved.length}.`) : null);
  }
  function voices(L) {
    $('voices').hidden = !L.tally.total; const T = L.trust, share = Math.round(T.share * 100), J = L.judges, rows = [['The answer you were given', L.track, 'What the confidence figure is checked against'], ['The app\u2019s rules alone', T.rules, `Count for ${100 - share} parts of 100 in a chart whose books were read`], ['The reading of the books', T.reading, `Counts for ${share} parts of 100`], ...Object.entries(JUDGES).map(([k, name]) => [name, J[k], `Followed ${J[k].weight.toFixed(2)} times as much as at the start`]), ...Object.entries(L.lenses).filter(([, x]) => x.total).map(([id, x]) => [`The rules in the manner of ${schoolById(id).name}`, x, ''])];
    show($('voices'), h('h2', null, 'Who has been right'), h('p', { class: 'prose' }, 'Each voice in a judgement has its own record. The ones that are right more often are followed more. The rules and the reading are compared only on charts that had both.'), table([['Voice', 'name'], ['Right', 'num'], ['What it counts for now']], rows.map(([name, x, what]) => [h('strong', null, name), x.total ? of(x) : 'no record yet', what])));
  }
  const draw = () => { if (!visible || !d) return; if (!d.state.ready.charts) { show($('known'), h('p', null, d.state.trouble ? explain(d.state.trouble) : 'Opening the memory\u2026')); return; } const L = d.learned(); known(L); rules(L); lessons(L); worth(L); voices(L); };
  return {
    async enter() { visible = true; build(); try { if (!d) { d = await desk; let wait; d.on((what) => { if (['charts', 'chart', 'memory', 'trouble'].includes(what)) { clearTimeout(wait); wait = setTimeout(draw, 80); } }); } } catch { show($('known'), h('p', null, 'The app did not finish loading. Reload the page to try again.')); return; } draw(); },
    leave() { visible = false; },
  };
}
