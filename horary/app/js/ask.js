// The Ask screen: the question, the moment, the place, and the sky as it stands.
import { $, h, show } from './dom.js';
import { mountFigure } from './figure.js';
import { formatCoordinate, formatOffset, formatWhen, instantToJd, isSharp, jdToMs, offsetAt, parseCoordinates, partOfDay, toJulianDay, wallClock } from './time.js';
import { SUBJECTS, topicById } from './topics.js';
import { guessHouse, guessPerson, guessSexes, guessSides, guessTopic } from './guess.js';
import { asksHouse, asksSides, houseList, kindOptions, personOptions, sideOptions, verdictLine } from './pieces.js';
import { FIXED_WORDS, formatPosition } from './chart.js';
import { daysUntil, deadlineIn, deadlineOf, takesDeadline, withDeadline } from './deadline.js';
import { parseReply } from './asking.js';
import { imagePrompt, placePrompt } from './talk.js';
import { requestsFor } from './reader.js';

const FIELDS = ['question', 'topic', 'subject', 'date', 'hour', 'minute', 'second', 'place', 'coords', 'me', 'them', 'sides', 'house', 'background', 'limit', 'zonemode', 'offset'], CHOICES = ['when', 'half', 'where', 'depth', 'power'], CHECKS = ['web', 'julian'];
const TZ = 'https://cdn.jsdelivr.net/npm/@photostructure/tz-lookup@11.8.0/tz.js';
const chosen = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value, jdNow = () => Date.now() / 86400000 + 2440587.5;

/** How many letters at the start and the end of a text one edit left as they were. */
function kept(a, b) { let p = 0, s = 0; while (p < a.length && a[p] === b[p]) p++; while (s < Math.min(a.length, b.length) - p && a.at(-1 - s) === b.at(-1 - s)) s++; return p + s; }

/** The time zone at a point, from the zone borders; falls back to the nearest town's zone. */
let borders; const zoneBorders = () => (borders ??= new Promise((ok) => { const tag = h('script', { src: TZ, on: { load: () => ok(window.tzlookup ?? null), error: () => ok(null) } }); document.head.append(tag); }));

/** Shrinks a picture to what Claude can use and turns it into a common format. */
export async function preparePicture(file) {
  let bitmap; try { bitmap = await createImageBitmap(file); } catch { throw new Error(`${file.name} cannot be opened here. Save it as JPEG or PNG and try again.`); }
  const k = Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * k)); canvas.height = Math.max(1, Math.round(bitmap.height * k));
  const ink = canvas.getContext('2d'); ink.fillStyle = '#fff'; ink.fillRect(0, 0, canvas.width, canvas.height); ink.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close?.();
  return { name: file.name, blob: await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9)) };
}

export function mountAsk({ platform, desk, places, say, explain, go, castChart, hourColour }) {
  let limits = { claude: false, images: 0, webSearch: false }; platform.limits().then((l) => { limits = l; if (l.claude) $('topichint').textContent = 'Picked from your words as you type, then checked by Claude when you cast. What you choose yourself stays.'; });
  /** What was chosen by hand. The rest follows the words of the question. */
  const own = { topic: false, subject: false, house: false, sides: false, me: false, them: false, limit: false };
  let spot = null, guessed = null, was = '', longest = 0, checking = null, pictures = [], figure = null, busy = false, visible = false, ready = null, sky = null, looking = 0, typedAt = 0, fixing = null, again = '', keptKey = '';
  $('system').textContent = `${FIXED_WORDS}. Swiss Ephemeris 3.02.`;

  $('topic').append(h('option', { value: '' }, 'Type your question first'), ...kindOptions()); $('subject').append(...personOptions()); $('sides').append(...sideOptions()); let offered = null;

  // ---- Kind of question ----
  const kind = () => topicById($('topic').value), words = () => $('question').value;
  function fitTopic() {
    const t = kind(), list = houseList(t); for (const box of $('view-ask').querySelectorAll('[data-for]')) { const what = box.dataset.for; box.hidden = !(what === 'lover' ? t?.lover : what === 'sides' ? asksSides(t) : what === 'limit' ? takesDeadline(t) : asksHouse(t)); }
    $('houselabel').textContent = t?.housesLabel ?? 'House of the matter'; if (list !== offered) { offered = list; own.house = false; show($('house'), list.map((x) => h('option', { value: x.house }, x.label))); }
    if (!own.house) $('house').value = String((t && guessHouse(words(), t.id)) ?? list[0].house); if (!own.sides) $('sides').value = guessSides(words(), t?.id);
    $('subject').options[0].textContent = t?.selfLabel ?? SUBJECTS[0].label; fitPerson(); fitLimit();
  }
  /** The day the question was asked, where it was asked. */
  function askedDay() { if (chosen('when') === 'set' && $('date').value) { const [year, month, day] = $('date').value.split('-').map(Number); return { year, month, day }; } return wallClock(Date.now(), here()?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone); }
  /** A deadline written into the question is filled in, where it can be seen and changed. */
  function fitLimit() {
    if (own.limit) return; const found = deadlineIn(words(), kind()?.id, askedDay()); $('limit').value = found?.date ?? ''; $('limithint').textContent = found ? `Read from your words: \u201C${found.words}\u201D. Change or clear it if that is wrong.` : 'Leave this empty if there is no deadline.';
  }
  function fitPerson() {
    const t = kind(), guess = t ? guessPerson(words(), t.id) : null; if (!own.subject) $('subject').value = String(guess?.house ?? 1); const about = Number($('subject').value);
    $('subjecthint').textContent = !own.subject && guess && !guess.sure ? 'The question does not say who this is. If it is your child, a friend or a relative, choose that here.' : ''; $('melabel').textContent = about === 1 ? 'You are' : 'The one you ask for is';
    const sexes = t?.lover ? guessSexes(words(), t.id, about) : {}; if (!own.me) $('me').value = (about === 1 ? ready?.state.prefs.me : sexes.me) ?? ''; if (!own.them) $('them').value = sexes.them ?? '';
  }
  // Wiping the question, or putting another in its place, starts afresh: what was chosen by hand for the old one no longer holds.
  $('question').addEventListener('input', () => {
    typedAt = Date.now(); touched(); $('twin').hidden = true; const text = words().trim(), over = (was.length > 8 && kept(was, text) < 0.4 * was.length) || (text.length < 4 && longest > 8); if (over) { for (const k of Object.keys(own)) own[k] = false; longest = 0; } was = text; longest = Math.max(longest, text.length);
    if (!own.topic) $('topic').value = text.length > 5 ? guessTopic(words()) : ''; fitTopic(); drawSky();
  });
  $('topic').addEventListener('change', () => { touched(); own.topic = $('topic').value !== ''; fitTopic(); });
  for (const k of ['subject', 'house', 'sides', 'me', 'them']) $(k).addEventListener('change', () => { touched(); own[k] = true; if (k === 'house' || k === 'sides') own.topic = true; fitPerson(); }); // a house or a side is chosen from the list of one kind, so that kind stands too

  $('limit').addEventListener('change', () => { touched(); own.limit = true; $('limithint').textContent = $('limit').value ? 'Set by you.' : 'No deadline.'; });

  // ---- The moment ----
  const pad = (n) => String(n).padStart(2, '0'), exact = () => chosen('where') === 'exact', here = () => spot ?? guessed;
  function typedTime() {
    const [year, month, day] = $('date').value.split('-').map(Number), hour = Number($('hour').value), minute = Number($('minute').value || 0), second = Number($('second').value || 0), clean = (id) => /^\d{1,2}$/.test($(id).value.trim());
    if (!year) throw new Error('Choose the date you asked it.'); if (!clean('hour') || hour < 1 || hour > 12) throw new Error('Type the hour from 1 to 12, then choose AM or PM.'); if ($('minute').value.trim() && (!clean('minute') || minute > 59)) throw new Error('Type the minutes from 0 to 59.'); if ($('second').value.trim() && (!clean('second') || second > 59)) throw new Error('Type the seconds from 0 to 59, or leave them empty.');
    return { year, month, day, hour: (hour % 12) + (chosen('half') === 'PM' ? 12 : 0), minute, second };
  }
  function typedOffset() { const m = $('offset').value.trim().replace('\u2212', '-').match(/^(?:UTC|GMT)?\s*([+-]?)(\d{1,2})(?::?([0-5]\d)|\.(\d+))?$/i); if (!m || +m[2] > 15) throw new Error('Type the offset from UTC in hours, for example -5 or +5:30.'); return (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + (m[3] ? +m[3] : m[4] ? Number(`0.${m[4]}`) * 60 : 0)); }
  /** Everything about the moment and the place, or an error in plain words. */
  function moment(eph, loose = false, now = Date.now()) {
    const at = loose ? here() : spot; if (!at) throw new Error(exact() ? 'Type the coordinates, for example 45.5089, -73.5617.' : 'Choose the town or city where you asked it.');
    if (chosen('when') === 'now') { const ms = now; return { jd: instantToJd(eph, ms), ms, sharp: true, lat: at.lat, lon: at.lon, clock: at.zone, offset: offsetAt(at.zone, ms), hour: wallClock(ms, at.zone).hour, notes: [], whenText: formatWhen(ms / 86400000 + 2440587.5, at.zone, { weekday: true, seconds: true }) }; }
    const mode = $('zonemode').value, t = typedTime(), sharp = $('second').value.trim() !== '', gregorian = !(mode !== 'zone' && $('julian').checked), r = toJulianDay(eph, t, { mode, zone: at.zone, offset: mode === 'offset' ? typedOffset() : 0, lon: at.lon, gregorian }), clock = mode === 'zone' ? at.zone : Math.round(r.offset * 60) / 60;
    const typed = `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][t.month - 1]} ${t.day}, ${t.year}, ${$('hour').value}:${pad(t.minute)}${sharp ? `:${pad(t.second)}` : ''} ${chosen('half')}`;
    return { jd: r.jd, ms: r.ms, sharp, lat: at.lat, lon: at.lon, clock, offset: r.offset, hour: t.hour, notes: r.notes, whenText: mode === 'zone' ? formatWhen(r.ms / 86400000 + 2440587.5, at.zone, { weekday: true, seconds: sharp }) : `${typed}, ${mode === 'offset' ? formatOffset(r.offset) : mode === 'lmt' ? 'local mean time' : 'sundial time'}${gregorian ? '' : ', Julian calendar'}` };
  }
  function tick() {
    const at = here(), now = chosen('when') === 'now'; let text = '';
    if (now) text = `${formatWhen(jdNow(), at?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone, { weekday: true, seconds: true })}. The chart takes the second you press the button.`;
    else if (ready) { try { const m = moment(ready.eph, true), speed = Math.abs(sky?.chart.ascSpeed ?? 0) / 24; text = [`${m.whenText}, ${partOfDay(m.hour)}${typeof m.clock === 'string' ? `, ${formatOffset(m.offset)}` : ''}.`, m.ms > Date.now() + 60000 ? 'That is still to come. Check the date, and AM or PM.' : '', m.sharp ? '' : `Cast for the start of that minute. Add the seconds if you know them${speed > 1 ? `: each one moves the rising degree by about ${Math.round(speed)}\u2033` : ''}.`, ...m.notes].filter(Boolean).join(' '); } catch (e) { text = $('date').value && $('hour').value ? e.message : 'The clock time where you were, with AM or PM.'; } }
    if ($('clock').textContent !== text) $('clock').textContent = text;
  }
  for (const id of ['when-now', 'when-set']) $(id).addEventListener('change', () => { const set = chosen('when') === 'set'; $('settime').hidden = !set; if (set && !$('date').value) { const d = new Date(); $('date').value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; $('hour').value = String(d.getHours() % 12 || 12); $('minute').value = pad(d.getMinutes()); $('second').value = ''; $(d.getHours() < 12 ? 'half-am' : 'half-pm').checked = true; } fitLimit(); drawSky(); tick(); });
  for (const id of ['date', 'hour', 'minute', 'second', 'half-am', 'half-pm', 'offset', 'julian']) $(id).addEventListener('input', () => { typedAt = Date.now(); if (id === 'date') fitLimit(); drawSky(); tick(); });
  $('zonemode').addEventListener('change', () => { $('offset').hidden = $('zonemode').value !== 'offset'; $('oldstyle').hidden = $('zonemode').value === 'zone'; if ($('zonemode').value !== 'zone' && chosen('when') === 'now') { $('when-set').click(); } tick(); drawSky(); });

  // ---- The place ----
  const savedPlaces = () => ready?.state.prefs.places ?? [], sameSpot = (a, b) => a && b && Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lon - b.lon) < 1e-5;
  /** Places kept under a name: one press puts them in, and the one in use can be forgotten. */
  function keptPlaces() {
    const list = savedPlaces(), mine = list.find((x) => sameSpot(x, spot)), key = `${list.map((x) => `${x.name}|${x.lat}|${x.lon}`).join('\n')}#${mine?.name ?? ''}`; $('savedplaces').hidden = !list.length; $('keepbox').hidden = !spot || !!mine || !exact() || !ready;
    if (key === keptKey) return; keptKey = key; // the buttons stay as they are while nothing about them changed, so that a press is never lost
    show($('savedplaces'), list.map((x) => h('button', { type: 'button', 'aria-pressed': String(x === mine), class: x === mine ? 'go' : null, on: { click: () => takePlace(x) } }, x.name)), mine ? h('button', { type: 'button', class: 'plain', on: { click: async () => { await ready.prefer({ places: savedPlaces().filter((x) => x !== mine) }); keptPlaces(); } } }, `Forget \u201C${mine.name}\u201D`) : null);
  }
  function takePlace(x) { looking++; spot = { ...x }; if (exact()) $('coords').value = `${x.lat}, ${x.lon}`; else $('place').value = x.label; closeList(); describeSpot(); tick(); drawSky(); ready?.prefer({ place: spot, exact: exact() ? $('coords').value : undefined }); }
  $('keepplace').addEventListener('click', async () => { const name = $('placename').value.trim(); if (!name || !spot || !ready) { $('placename').focus(); return; } await ready.prefer({ places: [...savedPlaces().filter((x) => x.name !== name), { ...spot, name, label: spot.label }].slice(-12) }); $('placename').value = ''; keptPlaces(); });
  $('placename').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('keepplace').click(); } });
  const nearName = (at) => at.short ?? at.label.split(',')[0];
  function describeSpot() { const at = spot; keptPlaces(); if (!at) return; const when = chosen('when') === 'now' ? Date.now() : (() => { try { return moment(ready?.eph).ms; } catch { return Date.now(); } })(); $('wherehint').textContent = `${at.how ? `${at.how}. ` : ''}${formatCoordinate(at.lat, 'N', 'S')} ${formatCoordinate(at.lon, 'E', 'W')}. Time zone ${at.zone.replaceAll('_', ' ')}, ${formatOffset(offsetAt(at.zone, when))}.${at.also ? ` ${at.also}` : ''}`; }
  function choose(place) { spot = { lat: place.lat, lon: place.lon, zone: place.zone, label: place.label, ...(place.near ? { also: `${place.near[0].toUpperCase()}${place.near.slice(1)}. If you meant another place of this name, use exact coordinates.` } : {}) }; $('place').value = place.label; closeList(); describeSpot(); tick(); drawSky(); ready?.prefer({ place: spot }); }
  const list = $('placelist'); let found = [], active = -1;
  function closeList() { list.hidden = true; $('place').setAttribute('aria-expanded', 'false'); $('place').removeAttribute('aria-activedescendant'); active = -1; }
  function mark(i) { active = i; [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i))); if (i >= 0) { $('place').setAttribute('aria-activedescendant', `place-${i}`); list.children[i].scrollIntoView({ block: 'nearest' }); } }
  async function lookUp() {
    const text = $('place').value.trim(), mine = ++looking; if (text.length < 2) { closeList(); return; }
    let all; try { $('wherehint').textContent = 'Searching\u2026'; all = await places(); } catch (e) { $('wherehint').textContent = `The place list did not load. Use exact coordinates. (${explain(e)})`; return; }
    if (mine !== looking) return; found = all.search(text);
    show(list, found.map((p, i) => h('li', { id: `place-${i}`, role: 'option', 'aria-selected': 'false', on: { mousedown: (e) => { e.preventDefault(); choose(p); } } }, p.label, p.near ? h('small', null, p.near) : null)), limits.webSearch ? h('li', { id: `place-${found.length}`, role: 'option', 'aria-selected': 'false', on: { mousedown: (e) => { e.preventDefault(); webPlace(text); } } }, `Find \u201C${text}\u201D on the web, for a street address`) : null);
    const any = list.children.length > 0; list.hidden = !any; $('place').setAttribute('aria-expanded', String(any)); $('wherehint').textContent = found.length ? 'Choose the right one from the list. Small places can share a name, so check the town beside it.' : `No town or city by that name. ${limits.webSearch ? 'Search the web for it, or u' : 'U'}se exact coordinates.`;
  }
  let typing; $('place').addEventListener('input', () => { spot = null; typedAt = Date.now(); keptPlaces(); clearTimeout(typing); typing = setTimeout(lookUp, 140); });
  $('place').addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!list.hidden) mark((active + (e.key === 'ArrowDown' ? 1 : list.children.length - 1) + (active < 0 && e.key === 'ArrowUp' ? 1 : 0)) % list.children.length); } else if (e.key === 'Enter' && !list.hidden) { e.preventDefault(); const i = Math.max(0, active); if (found[i]) choose(found[i]); else webPlace($('place').value.trim()); } else if (e.key === 'Escape') closeList(); });
  $('place').addEventListener('blur', () => setTimeout(closeList, 120));
  /** An address the town list cannot know. Claude searches the web; the person sees where the figures come from. */
  async function webPlace(text) {
    closeList(); $('wherehint').textContent = 'Claude is looking this address up on the web\u2026';
    try { const r = await platform.ask(placePrompt(text), { webSearch: true, cache: false }), v = parseReply(r.text); if (!v?.found || !Number.isFinite(Number(v.latitude)) || Math.abs(v.latitude) > 90 || Math.abs(v.longitude) > 180) throw new Error('not found'); $('where-exact').click(); $('coords').value = `${Number(v.latitude)}, ${Number(v.longitude)}`; await readCoordinates(String(v.name || text).slice(0, 120), `Found on the web, please check: ${String(v.how ?? '').slice(0, 200)}`); } catch (e) { $('wherehint').textContent = e.message === 'not found' ? 'The web search did not find that address. Paste its coordinates from a map.' : explain(e); }
  }
  async function readCoordinates(label, note) {
    const text = $('coords').value, p = parseCoordinates(text), mine = ++looking; spot = null; keptPlaces(); if (!p) { $('wherehint').textContent = text.trim() ? 'Not readable as coordinates yet. Try 45.5089, -73.5617, or paste a Google Maps link.' : 'Latitude, then longitude. North and east are positive. You can paste a Google Maps link.'; return; }
    $('wherehint').textContent = 'Finding the time zone\u2026'; const [all, zoneOf] = await Promise.all([places().catch(() => null), Promise.race([zoneBorders(), new Promise((r) => setTimeout(() => r(null), 6000))])]); if (mine !== looking) return;
    const near = all?.nearest(p.lat, p.lon); let zone = null; try { zone = zoneOf?.(p.lat, p.lon) ?? null; offsetAt(zone, Date.now()); } catch { zone = null; } zone ??= near?.zone; if (!zone) { $('wherehint').textContent = 'The time zone could not be found. Check your connection and try again.'; return; }
    const by = near ? `${near.distanceKm < 1 ? 'in' : `${near.distanceKm.toFixed(near.distanceKm < 10 ? 1 : 0)} km from`} ${near.label}` : ''; spot = { ...p, zone, short: label?.split(',')[0] || (near && near.distanceKm < 25 ? near.label.split(',')[0] : `${formatCoordinate(p.lat, 'N', 'S')} ${formatCoordinate(p.lon, 'E', 'W')}`), label: label || (near ? `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}, ${by}` : `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`), how: by ? `${by[0].toUpperCase()}${by.slice(1)}` : '', also: [note, near && zone !== near.zone ? `The nearest town uses ${near.zone.replaceAll('_', ' ')}.` : ''].filter(Boolean).join(' ') };
    describeSpot(); tick(); drawSky(); ready?.prefer({ place: spot, exact: text });
  }
  $('coords').addEventListener('input', () => { spot = null; typedAt = Date.now(); looking++; keptPlaces(); clearTimeout(typing); // the old place never stands in for the one being typed
    typing = setTimeout(() => readCoordinates(), 260); });
  for (const id of ['where-town', 'where-exact']) $(id).addEventListener('change', () => { $('townbox').hidden = exact(); $('coords').hidden = !exact(); if (exact()) { if (spot && !$('coords').value) $('coords').value = `${spot.lat}, ${spot.lon}`; readCoordinates(); $('coords').focus(); } else { spot = null; keptPlaces(); $('wherehint').textContent = 'The place sets the houses, so choose the one where you asked.'; $('place').focus(); if ($('place').value) lookUp(); } });

  // ---- The living figure ----
  function drawSky() {
    if (!ready || !visible) return; const at = here(); if (!at) return; let m; try { m = moment(ready.eph, true); } catch { m = { jd: jdNow(), lat: at.lat, lon: at.lon, clock: at.zone }; }
    const key = `${chosen('when') === 'now' ? `now${Math.floor(Date.now() / 15000)}` : m.jd.toFixed(6)}|${m.lat}|${m.lon}`; if (key !== sky?.key) { try { sky = { key, chart: castChart(ready.eph, m, {}) }; } catch { return; } hourColour(sky.chart); }
    const options = { title: $('question').value.trim() || 'Your question goes here', note: `${formatWhen(m.ms ? m.ms / 86400000 + 2440587.5 : m.jd, m.clock, { seconds: !!m.sharp })}, ${nearName(at)}` }, c = sky.chart; if (figure) figure.update(c, options); else figure = mountFigure($('skyfigure'), c, { shape: 'square', ...options });
    $('skyline').textContent = `${chosen('when') === 'now' ? 'The sky now' : 'The sky then'}${spot ? '' : ` over ${nearName(at)}, until you choose your place`}: ${formatPosition(c.asc, true)} rising.${c.hour ? ` The hour belongs to ${c.hour.ruler === 'Sun' || c.hour.ruler === 'Moon' ? `the ${c.hour.ruler}` : c.hour.ruler}, which gives this page its colour.` : ''}`;
  }
  setInterval(() => { if (visible && !document.hidden) { tick(); if (chosen('when') === 'now' && Date.now() - typedAt > 1500 && !sky?.key.startsWith(`now${Math.floor(Date.now() / 15000)}|`)) drawSky(); } }, 1000);

  // ---- Pictures ----
  const picture = (x) => h('li', null, h('img', { src: x.url, alt: x.name }), h('button', { type: 'button', class: 'plain', on: { click: () => { URL.revokeObjectURL(x.url); pictures = pictures.filter((p) => p !== x); shots(); } } }, 'Remove'), h('button', { type: 'button', class: 'plain', on: { click: () => readChart(x) } }, 'Take date and place from it'));
  function shots() { show($('shots'), pictures.map(picture)); $('pictures').value = ''; }
  async function addPictures(files) { $('shotnote').textContent = ''; for (const f of files) { if (pictures.length >= (limits.images || 5)) { $('shotnote').textContent = `Up to ${limits.images || 5} pictures for each chart. You can show Claude more of them later, on the chart\u2019s own page.`; break; } try { const p = await preparePicture(f); pictures.push({ ...p, url: URL.createObjectURL(p.blob) }); } catch (e) { $('shotnote').textContent = e.message; } } shots(); }
  $('pictures').addEventListener('change', () => addPictures([...$('pictures').files]));
  for (const [event, over] of [['dragover', true], ['dragleave', false], ['drop', false]]) $('drop').addEventListener(event, (e) => { e.preventDefault(); $('drop').classList.toggle('over', over); if (event === 'drop') addPictures([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))); });
  async function readChart(x) {
    $('shotnote').textContent = 'Claude is reading the picture\u2026'; limits = await platform.limits(); if (!limits.images) { $('shotnote').textContent = 'Claude cannot look at pictures in this view.'; return; }
    try {
      const v = parseReply((await platform.ask(imagePrompt, { images: [x.blob], cache: false })).text) ?? {}, got = [], d = /^(\d{4})-(\d\d)-(\d\d)$/.test(v.date ?? ''), t = String(v.time ?? '').match(/^(\d{1,2}):(\d\d)(?::(\d\d))?/);
      if (d || t) { if (!$('when-set').checked) $('when-set').click(); if (d) { $('date').value = v.date; got.push('date'); } if (t) { const hr = +t[1]; $('hour').value = String(hr % 12 || 12); $('minute').value = t[2]; $('second').value = t[3] ?? ''; $(hr < 12 ? 'half-am' : 'half-pm').checked = true; got.push('time'); } }
      const p = parseCoordinates(`${v.latitude ?? ''} ${v.longitude ?? ''}`); if (p) { $('where-exact').click(); $('coords').value = `${p.lat}, ${p.lon}`; await readCoordinates(v.place ? String(v.place).slice(0, 120) : ''); got.push('coordinates'); } else if (v.place) { if (exact()) $('where-town').click(); $('place').value = String(v.place).slice(0, 120); lookUp(); got.push('place'); }
      if (v.question && !$('question').value.trim()) { $('question').value = String(v.question).slice(0, 500); $('question').dispatchEvent(new Event('input')); got.push('question'); }
      $('shotnote').textContent = got.length ? `Filled in from the picture: ${got.join(', ')}.${v.zone ? ` It names the zone ${String(v.zone).slice(0, 40)}.` : ''} Check each one before you cast.` : `No date, time or place is written on it. ${String(v.seen ?? '').slice(0, 240)}`; tick(); drawSky();
    } catch (e) { $('shotnote').textContent = explain(e); }
  }

  // ---- Correcting an earlier chart, or asking the same thing again ----
  /** While the time or the place of an earlier chart is being put right: { record, same }. `same` holds until the question or its kind is changed. */
  function touched() { if (!fixing) return; fixing.same = false; if ($('fixing').hidden) fixing = null; }
  const notice = (box, ...kids) => { show(box, ...kids); box.hidden = false; };
  function stopFixing() { fixing = null; $('fixing').hidden = true; }
  /** Puts an earlier chart back into the form, so that its time or its place can be put right. */
  async function fix(record) {
    const d = await desk; reset(); const c = record.ctx, ms = record.moment.ms ?? jdToMs(record.moment.jd), w = wallClock(ms, record.clock), fixed = typeof record.clock !== 'string', exactly = fixed || /^-?\d+\.\d+, /.test(record.place);
    $('question').value = record.question; $('background').value = record.background ?? ''; was = record.question.trim(); longest = was.length; for (const k of Object.keys(own)) own[k] = true;
    $('topic').value = record.topic; own.house = false; own.sides = false; fitTopic(); own.house = own.sides = true; $('subject').value = String(c.subject); if (c.house && asksHouse(kind())) $('house').value = String(c.house); if (c.sides) $('sides').value = c.sides; $('me').value = c.me ?? ''; $('them').value = c.them ?? ''; fitPerson(); $('limit').value = deadlineOf(record) ?? ''; $('limithint').textContent = '';
    $('when-set').checked = true; $('settime').hidden = false; $('date').value = `${String(w.year).padStart(4, '0')}-${pad(w.month)}-${pad(w.day)}`; $('hour').value = String(w.hour % 12 || 12); $('minute').value = pad(w.minute); $('second').value = isSharp(record) ? pad(w.second) : ''; $(w.hour < 12 ? 'half-am' : 'half-pm').checked = true;
    if (fixed) { $('zonemode').value = 'offset'; $('offset').hidden = $('oldstyle').hidden = false; $('offset').value = String(record.clock / 60); $('julian').checked = false; }
    $(exactly ? 'where-exact' : 'where-town').checked = true; $('townbox').hidden = exactly; $('coords').hidden = !exactly;
    if (exactly) { $('coords').value = `${record.moment.lat}, ${record.moment.lon}`; await readCoordinates(); } else { spot = { lat: record.moment.lat, lon: record.moment.lon, zone: record.clock, label: record.place }; $('place').value = record.place; describeSpot(); }
    fixing = { record, same: true }; notice($('fixing'), h('p', null, h('strong', null, 'You are correcting an earlier chart. '), `It was cast for ${record.whenText}, ${record.place}. Put the time or the place right, then cast it. The old chart is kept but no longer counts.`), h('div', { class: 'buttons' }, h('button', { type: 'button', on: { click: () => { stopFixing(); reset(); go(`chart-${record.id}`); } } }, 'Leave it as it was')));
    fitLimit(); drawSky(); tick(); return d;
  }
  /** The same words were cast before: is this a correction, or is the question asked again? */
  function twin(old, press) {
    const ask = (text, go_, cls) => h('button', { type: 'button', class: cls, on: { click: go_ } }, text);
    notice($('twin'), h('p', null, h('strong', null, 'You have asked this before. '), `On ${old.whenText} the app said \u201C${verdictLine(old)}\u201D with ${old.confidence} of 100. A question asked again in earnest may have a new chart, and Warnock (pages 10 to 11) expects it to say the same.`),
      h('div', { class: 'buttons' }, ask('Ask it again', () => { $('twin').hidden = true; press(); }, 'go'), old.actual ? null : ask('This corrects that chart', () => { $('twin').hidden = true; fixing = { record: old, same: false }; press(); }), ask('Open that chart', () => go(`chart-${old.id}`)))); $('twin').scrollIntoView({ block: 'center' }); $('twin').querySelector('button').focus({ preventScroll: true });
  }

  // ---- Casting ----
  $('askform').addEventListener('submit', async (e) => {
    const pressed = Date.now(); e.preventDefault(); if (busy) return; const out = $('askproblem'), stop = (text, id) => { out.textContent = text; $(id)?.focus(); }; out.textContent = '';
    const question = words().trim(); if (!question) return stop('Type your question first.', 'question');
    if (ready && !fixing && again !== question) { const old = ready.askedBefore(question); if (old) { again = ''; twin(old, () => { again = question; $('askform').requestSubmit(); }); return; } }
    busy = true; $('cast').disabled = true; $('cast').textContent = 'Casting\u2026'; $('twin').hidden = true;
    try {
      // The moment is taken first: Claude's check of the kind can take a few seconds.
      const d = await desk, mending = fixing; if (exact() && !spot && $('coords').value.trim()) { clearTimeout(typing); await readCoordinates(); } const m = moment(d.eph, false, pressed); if (own.limit && $('limit').value && daysUntil($('limit').value, m.jd, m.offset) <= 0) throw Object.assign(new Error('The deadline is before the question was asked.'), { field: 'limit' });
      const depth = chosen('depth'), power = chosen('power'), web = $('web').checked, background = $('background').value.trim(), at = spot, pick = Object.fromEntries(Object.keys(own).filter((k) => own[k]).map((k) => [k, k === 'subject' || k === 'house' ? Number($(k).value) : $(k).value]));
      const kept = mending?.same ? mending.record : null, ask = !kept && depth !== 'rules' && limits.claude && !(own.topic && own.subject); if (ask) { checking = new AbortController(); $('skip').hidden = false; $('askstatus').textContent = 'Claude is checking what kind of question this is. The chart keeps the moment you pressed the button.'; }
      const found = kept ? { topic: kept.topic, kind: kept.kind, ctx: withDeadline(kept.ctx, deadlineOf(kept), kept.ctx.limitBy ?? 'you', m.jd, m.offset) } : await d.decide({ question, background, pick, ask, signal: checking?.signal, asked: askedDay(), jd: m.jd, offset: m.offset }); if (!found) { $('topic').options[0].textContent = 'Choose the kind'; $('topic').value = ''; fitTopic(); throw Object.assign(new Error('The app cannot tell what kind of question this is. Choose the kind, then cast the chart.'), { field: 'topic' }); }
      $('skip').hidden = true; $('askstatus').textContent = ''; await new Promise((r) => setTimeout(r, 30)); const { ctx } = found;
      const { record, saving } = await d.cast({ question, background, topic: found.topic, ctx, kind: found.kind, moment: { jd: m.jd, ms: m.ms, lat: m.lat, lon: m.lon }, sharp: m.sharp, ...(mending ? { replaces: mending.record.id } : {}), clock: m.clock, whenText: m.whenText, offset: m.offset, place: at.label, depth, power, web, images: pictures.map(({ blob, name }) => ({ blob, name })) });
      saving.then((trouble) => { if (trouble) { say(`This chart was not saved. ${explain(trouble)}`); return; } const lost = d.find(record.id)?.picturesLost; if (lost) say('The pictures are used for this reading but could not be saved with the chart.'); });
      again = ''; stopFixing(); d.prefer({ place: at, depth, power, web, ...(own.me && ctx.subject === 1 ? { me: $('me').value } : {}) }); go(`chart-${record.id}`); if (depth !== 'rules' && platform.hosted) d.read(record.id, { mode: depth, web, power });
      reset();
    } catch (err) { stop(err.message ?? explain(err), err.field); } finally { busy = false; checking = null; $('skip').hidden = true; $('askstatus').textContent = ''; $('cast').disabled = false; $('cast').textContent = 'Cast the chart'; }
  });
  $('skip').addEventListener('click', () => checking?.abort());
  function reset() { for (const id of ['question', 'background', 'limit']) $(id).value = ''; for (const k of Object.keys(own)) own[k] = false; was = ''; longest = 0; $('topic').options[0].textContent = 'Type your question first'; $('topic').value = ''; $('when-now').checked = true; $('settime').hidden = true; $('date').value = ''; $('second').value = ''; $('web').checked = ready?.state.prefs.web ?? true; $('zonemode').value = 'zone'; $('offset').hidden = $('oldstyle').hidden = true; for (const x of pictures) URL.revokeObjectURL(x.url); pictures = []; shots(); $('shotnote').textContent = ''; fitTopic(); }

  function usual(prefs) { if (prefs?.depth && !visibleChoice) $(`depth-${prefs.depth}`)?.click(); if (!visibleChoice) { if (prefs?.power && $(`power-${prefs.power}`)) $(`power-${prefs.power}`).checked = true; if (typeof prefs?.web === 'boolean') $('web').checked = prefs.web; } keptPlaces(); if (prefs?.place && !spot && !$('place').value && !$('coords').value) { spot = prefs.place; if (prefs.exact && prefs.place.how !== undefined) { $('where-exact').checked = true; $('townbox').hidden = true; $('coords').hidden = false; $('coords').value = prefs.exact; } else $('place').value = spot.label; describeSpot(); tick(); drawSky(); } fitPerson(); }
  let visibleChoice = false; for (const id of ['depth-full', 'depth-quick', 'depth-rules', 'power-best', 'power-mixed', 'power-light', 'web']) $(id).addEventListener('input', () => { visibleChoice = true; });
  function weigh(books) { if (!books.length) return; const n = requestsFor(books), pages = books.reduce((s, b) => s + b.pageCount, 0); $('fullnote').textContent = `${pages.toLocaleString('en-US')} pages in about ${n.pages} requests, then about ${n.rest} more for the judgement and the answer. It can take twenty minutes or more and uses a lot of your Claude plan. The page has to stay open; what is done is kept.`; }
  desk.then((d) => { ready = d; d.on((what) => { if (what === 'prefs') usual(d.state.prefs); if (what === 'books') weigh(d.state.books); }); usual(d.state.prefs); weigh(d.state.books); tick(); drawSky(); }, () => {});
  // Until a place is chosen, show the sky over the largest town in the device's time zone.
  places().then((all) => { if (spot) return; const zone = Intl.DateTimeFormat().resolvedOptions().timeZone; guessed = all.largestIn(zone) ?? all.search('London, United Kingdom')[0]; tick(); drawSky(); }, () => {});
  fitTopic(); tick();

  return {
    enter() { visible = true; tick(); if (sky) hourColour(sky.chart); drawSky(); }, leave() { visible = false; }, fix,
    state: () => ({ fields: Object.fromEntries(FIELDS.map((id) => [id, $(id).value])), choices: Object.fromEntries(CHOICES.map((n) => [n, chosen(n)])), checks: Object.fromEntries(CHECKS.map((id) => [id, $(id).checked])), own: { ...own }, spot }),
    restore(s) { if (!s?.fields?.question && !s?.fields?.background) return; $('topic').value = s.fields.topic ?? ''; fitTopic(); for (const [id, v] of Object.entries(s.fields)) if ($(id)) $(id).value = v; for (const [n, v] of Object.entries(s.choices ?? {})) { const x = document.querySelector(`input[name="${n}"][value="${v}"]`); if (x) x.checked = true; } for (const [id, v] of Object.entries(s.checks ?? {})) $(id).checked = v; Object.assign(own, s.own ?? { topic: !!s.touched, subject: !!s.named }); was = words().trim(); longest = was.length; spot = s.spot ?? null; $('settime').hidden = chosen('when') !== 'set'; $('townbox').hidden = exact(); $('coords').hidden = !exact(); $('offset').hidden = $('zonemode').value !== 'offset'; $('oldstyle').hidden = $('zonemode').value === 'zone'; fitTopic(); describeSpot(); },
  };
}
