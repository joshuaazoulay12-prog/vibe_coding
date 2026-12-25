// The figure of the heavens in two forms: the square figure of Lilly's printed charts, with the
// question written in the middle, and the round wheel with every degree in its true place.
import { h, s, show } from './dom.js';
import { glyphAt, glyphName } from './glyphs.js';
import { CLASSICAL, HOUSE_MEANING, OUTER, SIGNS } from './tables.js';
import { formatPosition } from './chart.js';

const norm = (x) => ((x % 360) + 360) % 360, gap = (a, b) => ((a - b + 540) % 360) - 180;
const degMin = (lon) => { const t = Math.floor((norm(lon) % 30) * 60 + 1e-6); return [Math.floor(t / 60), String(t % 60).padStart(2, '0')]; };
const LOT_SHORT = { Spirit: 'Sp', Eros: 'Er', Necessity: 'Ne', Courage: 'Co', Victory: 'Vi', Nemesis: 'Nm', Marriage: 'Ma', Career: 'Ca', Children: 'Ch', FortuneSect: 'Fn' };

/** Everything that has a place in the figure, in one list. */
export function bodies(chart, lots = ['Fortune']) {
  const list = [...CLASSICAL, ...OUTER].map((id) => ({ id, lon: chart.planets[id].lon, house: chart.planets[id].house, retro: chart.planets[id].retrograde, kind: OUTER.includes(id) ? 'outer' : 'planet' }));
  for (const id of ['NorthNode', 'SouthNode']) list.push({ id, lon: chart.nodes[id].lon, house: chart.nodes[id].house, kind: 'node' });
  for (const l of chart.lots) if (lots.includes(l.id)) list.push({ id: l.id, lon: l.lon, house: l.house, kind: 'lot', label: l.label });
  return list;
}
const nameOf = (b) => b.label ?? glyphName(b.id);
const mark = (b, x, y, size, halo) => (b.kind === 'lot' && b.id !== 'Fortune' ? s('text', { x, y: y + size * 0.3, 'text-anchor': 'middle', class: 'lot', 'font-size': size * 0.8 }, LOT_SHORT[b.id] ?? b.id.slice(0, 2)) : halo ? s('g', null, glyphAt(b.id, x, y, size, { class: 'glyph halo' }), glyphAt(b.id, x, y, size)) : glyphAt(b.id, x, y, size));

function pickable(node, b, chart, pick) {
  if (!pick) return node;
  const go = () => pick(b.id); node.setAttribute('role', 'button'); node.setAttribute('tabindex', '0'); node.setAttribute('aria-label', `${nameOf(b)}, ${formatPosition(b.lon)}, house ${b.house}`);
  node.addEventListener('click', go); node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); return node;
}

// ---- The square figure ------------------------------------------------------------------------------
// Corners of each house on a unit square, and the direction in which its lines of text are stacked.
const Q = 0.25, H = 0.5, T = 0.75;
const CELLS = [null,
  [[0, H], [Q, Q], [Q, T]], [[0, H], [Q, T], [0, 1]], [[0, 1], [Q, T], [H, 1]], [[H, 1], [Q, T], [T, T]], [[H, 1], [T, T], [1, 1]], [[1, 1], [T, T], [1, H]],
  [[1, H], [T, T], [T, Q]], [[1, H], [T, Q], [1, 0]], [[1, 0], [T, Q], [H, 0]], [[H, 0], [T, Q], [Q, Q]], [[H, 0], [Q, Q], [0, 0]], [[0, 0], [Q, Q], [0, H]]];
/** The width free inside a triangle at height y: [left, right], or null outside it. */
function free(cell, y) { const xs = []; for (let i = 0; i < 3; i++) { const [a, b] = [cell[i], cell[(i + 1) % 3]]; if ((a[1] <= y && b[1] >= y) || (b[1] <= y && a[1] >= y)) { if (a[1] === b[1]) { xs.push(a[0], b[0]); } else xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); } } return xs.length ? [Math.min(...xs), Math.max(...xs)] : null; }

/** The free lines in a cell, l high, the first at y0: [middle, height, width] of each, or null when one falls outside. */
function linesIn(cell, size, n, l, y0) {
  const out = []; for (let i = 0; i < n; i++) { const y = y0 + i * l, a = free(cell, (y - l * 0.42) / size), b = free(cell, (y + l * 0.42) / size); if (!a || !b) return null; const left = Math.max(a[0], b[0]) * size, right = Math.min(a[1], b[1]) * size; out.push([(left + right) / 2, y, right - left]); }
  return out;
}
/** How many marks go on each line when a line holds as many as its width allows. Null when they do not all fit. */
function shareOut(lines, count, unit) {
  const caps = lines.map((r) => Math.max(0, Math.floor(r[2] / unit))); let left = count;
  const out = caps.map((cap, i) => { const later = caps.slice(i + 1).reduce((s, x) => s + x, 0), take = Math.min(cap, Math.max(Math.ceil(left / (caps.length - i)), left - later)); left -= take; return take; });
  return left > 0 ? null : out;
}
/** Places a house's cusp (head wide) and its marks (unit wide each) in its triangle, one to a line where that fits, else several, with the most room to spare (all in pixels). */
function placeIn(cell, size, count, head, unit, l) {
  const ys = cell.map((p) => p[1] * size), top = Math.min(...ys), bottom = Math.max(...ys);
  for (let k = count; k >= Math.min(1, count); k--) {
    let best = null;
    for (let y0 = top + l * 0.55; y0 + k * l <= bottom - l * 0.55; y0 += 2) { const lines = linesIn(cell, size, k + 1, l, y0), shares = lines && shareOut(lines.slice(1), count, unit); if (!shares) continue; const room = Math.min(lines[0][2] - head, ...shares.map((n, i) => lines[i + 1][2] - n * unit)); if (room >= 0 && room > (best?.room ?? -1)) best = { lines, shares, room }; }
    if (best) { const spots = []; best.shares.forEach((n, i) => { for (let j = 0; j < n; j++) spots.push([best.lines[i + 1][0] + (j - (n - 1) / 2) * unit, best.lines[i + 1][1]]); }); return { head: best.lines[0], spots }; }
  }
  return null;
}
function squareFigure(chart, size, { title, note, lots, pick, roles }) {
  const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'figure square' }), list = bodies(chart, lots), small = size < 420, line = (a, b) => s('line', { x1: a[0] * size, y1: a[1] * size, x2: b[0] * size, y2: b[1] * size });
  svg.append(s('rect', { x: 1, y: 1, width: size - 2, height: size - 2, class: 'frame' }), s('rect', { x: Q * size, y: Q * size, width: H * size, height: H * size, class: 'middle' }));
  const lines = s('g', { class: 'lines' }); for (const [a, b] of [[[0, 0], [Q, Q]], [[1, 0], [T, Q]], [[1, 1], [T, T]], [[0, 1], [Q, T]], [[H, 0], [Q, Q]], [[H, 0], [T, Q]], [[1, H], [T, Q]], [[1, H], [T, T]], [[H, 1], [T, T]], [[H, 1], [Q, T]], [[0, H], [Q, T]], [[0, H], [Q, Q]]]) lines.append(line(a, b)); svg.append(lines);
  for (let n = 1; n <= 12; n++) {
    const cell = CELLS[n], here = list.filter((b) => b.house === n).sort((a, b) => gap(a.lon, chart.cusps[n]) - gap(b.lon, chart.cusps[n]));
    const [d, m] = degMin(chart.cusps[n]), sign = SIGNS[Math.floor(norm(chart.cusps[n]) / 30)], angular = n % 3 === 1;
    // Try the full text first, then without minutes, then glyphs only, then smaller glyphs, until it fits its triangle.
    const f = small ? 13 : size < 560 ? 15 : 18, turned = here.some((b) => b.retro);
    for (const mode of [0, 1, 2, 3]) {
      const full = mode === 0, g = f * (mode === 3 ? 0.95 : 1.15), l = [f * 1.36, f * 1.28, f * 1.28, f * 1.08][mode], unit = full ? f * (turned ? 4.6 : 4.05) : mode === 1 ? f * (turned ? 3.4 : 2.95) : g * 1.25, head = f * (full ? 4 : 2.85), at = placeIn(cell, size, here.length, head, unit, l);
      if (!at && mode < 3) continue;
      const [x, y] = at?.head ?? [cell.reduce((a, p) => a + p[0], 0) * size / 3, cell.reduce((a, p) => a + p[1], 0) * size / 3], cg = f * 1.15;
      svg.append(s('g', { class: `cusp${angular ? ' angle' : ''}` }, s('title', null, `House ${n} begins at ${formatPosition(chart.cusps[n])}: ${HOUSE_MEANING[n]}`), s('text', { x: x - f * (full ? 0.75 : 0.77), y: y + f * 0.35, 'text-anchor': 'middle', 'font-size': f }, full ? `${d}\u00B0${m}\u2032` : `${d}\u00B0`), glyphAt(sign, x + f * (full ? 1.38 : 0.81), y, cg)));
      (at?.spots ?? []).forEach(([px, py], i) => {
        const b = here[i], [bd, bm] = degMin(b.lon), left = px - unit / 2, words = `${bd}\u00B0${full ? `${bm}\u2032` : ''}`, wide = (String(bd).length * 0.475 + 0.3 + (full ? 1.15 : 0)) * f;
        const node = s('g', { class: `body ${b.kind}${roles?.[b.id] ? ' main' : ''}` }, s('title', null, `${nameOf(b)} ${formatPosition(b.lon)}${b.retro ? ', retrograde' : ''}`), s('rect', { x: left, y: py - l / 2, width: unit, height: l, class: 'hit' }), mark(b, mode > 1 ? px : left + g * 0.55, py, g), mode > 1 ? null : s('text', { x: left + g * 1.25, y: py + f * 0.35, 'font-size': f }, words), mode < 2 && b.retro ? glyphAt('retrograde', left + g * 1.25 + wide + f * 0.27, py, f * 0.7) : null);
        svg.append(pickable(node, b, chart, pick));
      });
      break;
    }
  }
  if (!small) for (let n = 1; n <= 12; n++) { const [, b, c] = CELLS[n], tip = CELLS[n].find((p) => p[0] % 0.5 || p[1] % 0.5), mid = CELLS[n].reduce((a, p) => [a[0] + p[0] / 3, a[1] + p[1] / 3], [0, 0]), at = n % 3 === 1 ? [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2] : tip, away = Math.hypot(mid[0] - at[0], mid[1] - at[1]), k = 13 / size / away; svg.append(s('text', { x: (at[0] + (mid[0] - at[0]) * k * (n % 3 === 1 ? 1 : 1.7)) * size + (n === 10 || n === 4 ? -0.21 * size : 0), y: (at[1] + (mid[1] - at[1]) * k * (n % 3 === 1 ? 1 : 1.7)) * size + (n === 1 || n === 7 ? -0.21 * size : 0) + 4.5, 'text-anchor': 'middle', 'font-size': 13, class: 'number' }, n)); }
  // The question in the middle, as Lilly printed it: ordinary text laid over the drawing.
  return h('div', { class: 'figbox', style: { width: `${size}px` } }, svg, h('div', { class: 'inscription', style: { padding: `${small ? 4 : 9}px` } }, h('p', { class: 'asked' }, title || ''), note ? h('p', { class: 'moment' }, note) : null));
}

// ---- The round wheel --------------------------------------------------------------------------------
/** Pushes marks apart along the circle until neighbours are at least `min` degrees apart. */
export function spread(lons, min) {
  const order = lons.map((lon, i) => ({ i, lon: norm(lon), at: norm(lon) })).sort((a, b) => a.lon - b.lon), n = order.length; if (n < 2) return lons.map(norm);
  const start = order.reduce((best, x, i) => { const d = norm(order[(i + 1) % n].lon - x.lon); return d > best[0] ? [d, (i + 1) % n] : best; }, [-1, 0])[1], row = order.slice(start).concat(order.slice(0, start)), base = row[0].lon; row.forEach((x) => { x.p = norm(x.lon - base); x.home = x.p; });
  const step = Math.min(min, 360 / n); for (let k = 0; k < 400; k++) { let moved = false; for (let i = 1; i < n; i++) { const d = step - (row[i].p - row[i - 1].p); if (d > 0.01) { row[i].p += d / 2; row[i - 1].p -= d / 2; moved = true; } } for (const x of row) x.p += (x.home - x.p) * 0.02; if (!moved) break; }
  for (let i = 1; i < n; i++) if (row[i].p - row[i - 1].p < step) row[i].p = row[i - 1].p + step;
  const out = []; for (const x of row) out[x.i] = norm(x.p + base); return out;
}
function wheelFigure(chart, size, { lots, pick, roles, pair }) {
  const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'figure wheel' }), C = size / 2, big = size >= 480, R = C - (big ? 12 : 6), ring = big ? 34 : 25, R1 = R - ring, stack = big ? 86 : 44, R2 = R1 - stack, R3 = R2 - (big ? 22 : 17), f = big ? 14 : 13, g = big ? 21 : 18;
  const pt = (lon, r) => { const a = ((180 + gap(lon, chart.asc)) * Math.PI) / 180; return [C + r * Math.cos(a), C - r * Math.sin(a)]; }, seg = (lon, a, b, cls) => { const p = pt(lon, a), q = pt(lon, b); return s('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: cls }); };
  svg.append(s('circle', { cx: C, cy: C, r: R, class: 'frame' }), s('circle', { cx: C, cy: C, r: R1, class: 'ring' }), s('circle', { cx: C, cy: C, r: R2, class: 'ring' }), s('circle', { cx: C, cy: C, r: R3, class: 'middle' }));
  const ticks = s('g', { class: 'ticks' }); for (let d = 0; d < 360; d += big ? 1 : 5) ticks.append(seg(d, R1, R1 + (d % 10 === 0 ? 6 : d % 5 === 0 ? 4.5 : 2.5))); svg.append(ticks);
  for (let i = 0; i < 12; i++) { svg.append(seg(i * 30, R1, R, 'signline')); const [x, y] = pt(i * 30 + 15, R1 + ring * 0.56); svg.append(s('g', { class: 'sign' }, s('title', null, SIGNS[i]), glyphAt(SIGNS[i], x, y, big ? 21 : 17))); }
  for (let n = 1; n <= 12; n++) {
    const cusp = chart.cusps[n], angle = n % 3 === 1; svg.append(seg(cusp, R3, R1, `cuspline${angle ? ' angle' : ''}`));
    const mid = cusp + norm(chart.cusps[(n % 12) + 1] - cusp) / 2, [x, y] = pt(mid, (R2 + R3) / 2); svg.append(s('text', { x, y: y + 4.5, 'text-anchor': 'middle', class: 'number', 'font-size': 13 }, s('title', null, HOUSE_MEANING[n]), n));
  }
  // Aspect lines: solid for sextile and trine, dashed for square and opposition, heavy for the pair that answers.
  const web = s('g', { class: 'aspects' }); for (const a of chart.aspects) { if (OUTER.includes(a.a) || OUTER.includes(a.b)) continue; const p = pt(chart.planets[a.a].lon, R3), q = pt(chart.planets[a.b].lon, R3), main = pair && pair.includes(a.a) && pair.includes(a.b); web.append(s('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], class: `${['square', 'opposition'].includes(a.aspect) ? 'hard' : 'soft'}${a.applying ? ' applying' : ''}${main ? ' main' : ''}` }, s('title', null, `${a.a} ${a.aspect} ${a.b}, ${a.orb.toFixed(1)}\u00B0 ${a.applying ? 'applying' : 'separating'}`))); } svg.append(web);
  // Labels keep clear of the house lines; the pin still shows the true place.
  const keep = ((g * 0.62 + 3) / (R1 - g - f)) * (180 / Math.PI), clear = (lon) => { for (let n = 1; n <= 12; n++) { const d = ((lon - chart.cusps[n] + 540) % 360) - 180; if (Math.abs(d) < keep) return chart.cusps[n] + (d < 0 ? -1 : 1) * (keep * 0.98 + Math.abs(d) * 0.02); } return lon; };
  const list = bodies(chart, lots), at = spread(list.map((b) => clear(b.lon)), ((g + 3) / (R1 - g * 0.8)) * (180 / Math.PI));
  list.forEach((b, i) => {
    const [d, m] = degMin(b.lon), node = s('g', { class: `body ${b.kind}${roles?.[b.id] ? ' main' : ''}` }), p0 = pt(b.lon, R1), p1 = pt(b.lon, R1 - 5), p2 = pt(at[i], R1 - 10); node.append(s('title', null, `${nameOf(b)} ${formatPosition(b.lon)}${b.retro ? ', retrograde' : ''}`), s('polyline', { points: [p0, p1, p2].map((p) => p.map((v) => v.toFixed(1)).join()).join(' '), class: 'pin' }));
    let r = R1 - 10 - g / 2; let [x, y] = pt(at[i], r); node.append(s('circle', { cx: x, cy: y, r: g * 0.62, class: 'hit' }), mark(b, x, y, g, true)); r -= g / 2 + f * 0.62; [x, y] = pt(at[i], r); node.append(s('text', { x, y: y + f * 0.35, 'text-anchor': 'middle', 'font-size': f }, `${d}\u00B0`));
    if (big) { r -= f * 1.3; [x, y] = pt(at[i], r); node.append(s('text', { x, y: y + 4.3, 'text-anchor': 'middle', 'font-size': 13, class: 'minutes' }, m)); if (b.retro) { r -= f * 1.05; [x, y] = pt(at[i], r); node.append(glyphAt('retrograde', x, y, 11)); } }
    svg.append(pickable(node, b, chart, pick));
  });
  for (const star of chart.stars) { const [x, y] = pt(star.lon, R1 + 3); svg.append(s('g', { class: 'star' }, s('title', null, `${star.label} with ${star.point}, ${star.orb.toFixed(1)}\u00B0`), glyphAt('star', x, y, big ? 11 : 9))); }
  for (const [lon, label] of [[chart.asc, 'Ascendant'], [chart.mc, 'Midheaven']]) svg.append(seg(lon, R1, R, 'angleline'), s('title', null, label));
  return svg;
}

/** The largest type at which the question still fits its square. */
function fitInscription(host) {
  const box = host.querySelector('.inscription'), text = box?.firstChild; if (!text) return;
  for (let size = Math.min(34, box.clientWidth / 7.5); size >= 13; size -= 1) { text.style.fontSize = `${size}px`; if (box.scrollHeight <= box.clientHeight && text.scrollWidth <= text.clientWidth) break; }
}

/**
 * Draws the figure into `host` and redraws it when its width changes.
 * Returns { update(chart, options), stop() }.
 */
export function mountFigure(host, chart, options = {}) {
  let current = chart, opts = { shape: 'square', lots: ['Fortune'], max: 620, ...options }, last = 0;
  const draw = () => {
    const width = Math.floor(Math.min(host.clientWidth, opts.max)); if (width < 200 || !current) return; last = width;
    const drawn = (opts.shape === 'wheel' ? wheelFigure : squareFigure)(current, width, opts), svg = drawn.matches('svg') ? drawn : drawn.querySelector('svg'); svg.setAttribute('role', opts.pick ? 'group' : 'img'); svg.setAttribute('aria-label', opts.label ?? `Chart with ${formatPosition(current.asc)} rising`); show(host, drawn); fitInscription(host);
  };
  const watch = new ResizeObserver(() => { if (Math.abs(Math.min(host.clientWidth, opts.max) - last) >= 1) draw(); }); watch.observe(host); draw();
  return { update(next, more) { current = next ?? current; opts = { ...opts, ...more }; draw(); }, stop: () => watch.disconnect() };
}
