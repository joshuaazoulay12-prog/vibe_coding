// Start-up and navigation. The first screen works at once; the ephemeris, the place list and the
// saved charts arrive behind it.
import { $, h } from './dom.js';
import { createPlatform, explain } from './platform.js';
import { openStore } from './store.js';
import { loadEphemeris } from './ephemeris.js';
import { createDesk } from './desk.js';
import { castChart } from './chart.js';
import { createPlaces } from './places.js';
import { mountAsk } from './ask.js';
import { mountChart } from './result.js';
import { mountFolder } from './folder.js';
import { mountMemory } from './remember.js';
import { mountShelf } from './shelf.js';
import { mountMethod } from './method.js';

const WASM_BYTES = 5507734, platform = createPlatform(window), once = (f) => { let p; return () => (p ??= f().catch((e) => { p = undefined; throw e; })); };

async function download(url, size, onPart) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} could not be loaded (${r.status}).`);
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const reader = r.body.getReader(), chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onPart?.(Math.min(1, got / size)); }
  const all = new Uint8Array(got); let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; } return all;
}

let timer; export function say(text) { const box = $('note'); box.firstElementChild.textContent = text; box.hidden = false; clearTimeout(timer); timer = setTimeout(() => { box.hidden = true; }, 9000); }
$('note').querySelector('button').addEventListener('click', () => { $('note').hidden = true; });

/** Storage may take a while to answer, so calls made before then wait for it. */
function patientStore(opening) {
  const via = (name) => async (...a) => (await opening)[name](...a);
  return { list: via('list'), get: via('get'), set: via('set'), change: via('change'), remove: via('remove'), watch(...a) { let stop = null, over = false; opening.then((s) => { if (!over) stop = s.watch(...a); }); return () => { over = true; stop?.(); }; } };
}

const bar = $('loading'), storing = openStore(platform);
const ephemeris = once(async () => loadEphemeris(await download('data/swisseph3.wasm', WASM_BYTES, (x) => { bar.firstElementChild.style.width = `${x * 100}%`; bar.setAttribute('aria-valuenow', Math.round(x * 100)); })));
const context = {
  platform, say, explain, kind: storing.then((s) => s.kind),
  places: once(async () => createPlaces(new TextDecoder().decode(await download('data/places.txt', 6223040)))),
  desk: ephemeris().then((eph) => { const desk = createDesk({ platform, eph, store: patientStore(storing) }); desk.start(); desk.eph = eph; return desk; }),
  hourColour(chart) { document.body.dataset.hour = chart?.hour?.ruler ?? 'Moon'; }, castChart,
  /** Opens the form with an earlier chart in it, to put its time or place right. */
  fix(record) { views.ask.fix(record).catch((e) => say(explain(e))); context.go('ask'); },
  go(name) { if (location.hash === `#${name}`) route(); else location.hash = name; },
};
context.desk.then(() => { bar.hidden = true; }, (e) => { bar.hidden = true; say(`The ephemeris did not load: ${explain(e)} Reload the page to try again.`); });

const views = { ask: mountAsk(context), chart: mountChart(context), charts: mountFolder(context), memory: mountMemory(context), books: mountShelf(context), method: mountMethod(context) };
let current = null;
async function route() {
  const name = decodeURIComponent(location.hash.slice(1)), id = name.startsWith('chart-') ? name.slice(6) : null, key = id ? 'chart' : name in views && name !== 'chart' ? name : 'ask';
  if (current && current !== key) views[current].leave?.();
  for (const k of Object.keys(views)) $(`view-${k}`).hidden = k !== key;
  for (const a of document.querySelectorAll('.mast nav a')) { if (a.hash === `#${key === 'chart' ? 'charts' : key}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  const moved = current !== null && (current !== key || id); current = key; await views[key].enter?.(id);
  if (moved) { scrollTo(0, 0); const title = $(`view-${key}`).querySelector('h1'); if (title && key !== 'ask') { title.tabIndex = -1; title.focus({ preventScroll: true }); } }
}
addEventListener('hashchange', route);

// A new version of the page reloads it: put back what was being typed.
const hot = platform.hot, begin = (saved) => { views.ask.restore?.(saved?.ask); route(); };
hot?.snapshot?.(() => ({ ask: views.ask.state() })); if (hot?.ready) hot.ready(begin); else begin(hot?.data ?? {});
context.kind.then((kind) => { if (kind === 'none' ) document.querySelector('.foot').append(h('p', null, 'Charts cannot be saved in this view. Open the page while signed in to claude.ai to keep them.')); if (kind === 'device') document.querySelector('.foot').append(h('p', null, 'Charts are saved in this browser only.')); });
