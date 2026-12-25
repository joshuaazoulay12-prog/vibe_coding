// How a reading asks Claude: at most a few requests at once, one patient wait when the service says it is busy, one more try
// where that can help, and an answer that is always taken apart with care. A long answer that was cut off keeps its whole parts.

const bytes = (s) => new TextEncoder().encode(s).length;
export const clip = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const list = (v) => (Array.isArray(v) ? v : []);
/** Longer text as the page shows it: paragraphs stay, and the long dashes Claude likes become commas. */
export const prose = (v, n) => undash(String(v ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')).trim().slice(0, n);
export const undash = (s) => s.replace(/(\d)\s*[\u2013\u2014]\s*(?=\d)/g, '$1 to ').replace(/\s*\u2014\s*|\s+\u2013\s+/g, ', ').replace(/,\s*,/g, ',').replace(/,\s*([.;:!?])/g, '$1');

/** After these no further request would get through now. */
export const STOPS = new Set(['cancelled', 'not_granted', 'rate_limited', 'session_expired', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'no_claude']);
/** The very same request would fail the same way again. */
export const SAME = new Set(['refused', 'prompt_too_large', 'invalid_request', 'image_rejected', 'images_unavailable', 'transform_error']);
export const stopped = () => Object.assign(new Error('Stopped'), { code: 'cancelled' });
export const pause = (ms, signal) => new Promise((ok, no) => { if (signal?.aborted) { no(stopped()); return; } const off = () => { clearTimeout(t); no(stopped()); }, t = setTimeout(() => { signal?.removeEventListener('abort', off); ok(); }, ms); signal?.addEventListener('abort', off, { once: true }); });

/** Closes JSON that was cut off, leaving out the item it was cut in. */
function mend(s) {
  const open = []; let quoted = false, skip = false, safe = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]; if (quoted) { if (skip) skip = false; else if (c === '\\') skip = true; else if (c === '"') quoted = false; continue; }
    if (c === '"') quoted = true; else if (c === '{' || c === '[') open.push(c === '{' ? '}' : ']'); else if (c === '}' || c === ']') { open.pop(); safe = [i + 1, [...open]]; if (!open.length) break; } else if (c === ',' && (open.length === 1 || open.at(-1) === ']')) safe = [i, [...open]];
  }
  return safe ? s.slice(0, safe[0]) + safe[1].reverse().join('') : null;
}
/** Text inside a string may hold raw line breaks, which JSON does not allow. */
const lines = (s) => { let out = '', quoted = false, skip = false; for (const c of s) { if (quoted && !skip && (c === '\n' || c === '\t')) { out += c === '\n' ? '\\n' : ' '; continue; } if (quoted) { if (skip) skip = false; else if (c === '\\') skip = true; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; out += c; } return out; };
/** JSON out of a reply that may have words around it or be cut off at the end. A mended reply is marked `cut`. */
export function parseReply(text) {
  const raw = String(text ?? ''), a = raw.indexOf('{'); if (a < 0) return null; const b = raw.lastIndexOf('}');
  for (const s of [raw, lines(raw)]) {
    const e = s === raw ? b : s.lastIndexOf('}'); try { return JSON.parse(s.slice(a, e + 1)); } catch { /* words after it, or cut off */ }
    try { const value = JSON.parse(mend(s.slice(a))); if (value && Object.keys(value).length) return { ...value, cut: true }; } catch { /* try the next way */ }
  }
  const notes = [...raw.matchAll(/\{[^{}]*"quote"[^{}]*\}/g)].map((m) => { try { return JSON.parse(m[0]); } catch { return null; } }).filter(Boolean);
  return notes.length ? { notes, cut: true } : null;
}

/**
 * What to ask with, by the choice the person made and the kind of work. `best`: the strongest model for everything. `mixed`: the
 * strongest for the judgement, the standard one for the pages. `light`: no model by name. `model` comes from the person's own
 * settings; without it, or where their account cannot use it, the service answers with the tier.
 */
export function strength(power, work, model) {
  const strong = work !== 'pages' && work !== 'small'; if (work === 'small') return { modelTier: 'default' };
  if (power === 'light') return { modelTier: strong ? 'complex' : 'default' };
  if (power === 'mixed' && !strong) return { modelTier: 'default' };
  return { modelTier: 'complex', ...(model ? { model } : {}), effort: strong ? 'high' : 'medium' };
}

/**
 * The one way out for work that runs by itself: a reading, the study of a book, scanned pages. Side by side they would ask for more
 * at once than the service takes, so at most `width` of their requests are on their way at any time, first come, first served.
 */
export function oneDoor(ask, width = 4) {
  let free = width; const line = [];
  return async (input, options = {}) => {
    const { signal } = options; if (signal?.aborted) throw stopped();
    if (free) free--; else await new Promise((ok, no) => { const go = () => { signal?.removeEventListener('abort', off); ok(); }, off = () => { line.splice(line.indexOf(go), 1); no(stopped()); }; line.push(go); signal?.addEventListener('abort', off, { once: true }); });
    try { return await ask(input, options); } finally { const next = line.shift(); if (next) next(); else free++; }
  };
}

/**
 * One reading's way to Claude. `json(prompt, …)` resolves to { value, truncated } once `good` accepts the answer. `used` counts the
 * requests by the model that answered. After a first "too many requests" everything waits a while and goes on one at a time; a
 * second one ends the run, and so does the person's own usage limit. There is no time limit here: the service ends a request that
 * takes too long, and a request may first have to wait for its turn or for the person's consent.
 */
export function createAsker(ask, { power = 'best', model = '', signal, wait, rest = 75000, together = 3, onWait } = {}) {
  let width = together, running = 0, busy = 0, hold = null, over = null; const line = [], used = new Map(), total = { requests: 0, sent: 0, got: 0 };
  const next = () => { while (running < width && line.length) { running++; line.shift()(); } }, enter = () => new Promise((ok) => { line.push(ok); next(); }), leave = () => { running--; next(); };
  async function once(prompt, options) {
    const own = new AbortController(), off = () => own.abort(); if (signal?.aborted) throw stopped(); signal?.addEventListener('abort', off, { once: true });
    try {
      total.requests++; total.sent += bytes(prompt); const r = await ask(prompt, { ...options, cache: false, signal: own.signal }), who = r.modelApplied ?? r.modelTierApplied ?? options.modelTier ?? 'default'; used.set(who, (used.get(who) ?? 0) + 1); total.got += String(r.text ?? '').length; return r;
    } catch (e) { if (signal?.aborted) throw stopped(); throw e; } finally { signal?.removeEventListener('abort', off); }
  }
  /** One request, with its turn in the line, the wait when the service is busy, and one try without the named model after a refusal. */
  async function send(prompt, options) {
    let o = options;
    for (;;) {
      if (hold) await hold; await enter(); if (over) { leave(); throw over; } if (hold) { leave(); continue; }
      try { return await once(prompt, o); } catch (e) {
        if (e?.code === 'refused' && o.model) { const { model: gone, ...rest_ } = o; o = rest_; continue; }
        // Once a limit is reached for good, whatever still waits in line is not sent any more.
        if (e?.code !== 'rate_limited' || e?.reason === 'usage_limit' || (busy >= 1 && !hold)) { if (STOPS.has(e?.code)) over ??= e; throw e; }
        if (!hold) { busy++; width = 1; onWait?.(true); hold = pause(wait ?? rest, signal).finally(() => { hold = null; onWait?.(false); }); hold.catch(() => {}); }
      } finally { leave(); }
    }
  }
  async function json(prompt, { work = 'judge', good = () => true, tries = 2, images, onText, ...more } = {}) {
    let last; const options = { ...strength(power, work, model), ...more, ...(images?.length ? { images } : {}), ...(onText ? { onText } : {}) };
    for (let attempt = 1; attempt <= tries; attempt++) {
      if (signal?.aborted) throw stopped();
      try { const r = await send(prompt, options), value = parseReply(r.text); if (value && good(value)) return { value, truncated: !!r.truncated || !!value.cut, model: r.modelApplied ?? null }; last = Object.assign(new Error('Claude\u2019s answer could not be read.'), { code: 'bad_reply' }); } catch (e) { if (signal?.aborted) throw stopped(); if (STOPS.has(e?.code) || SAME.has(e?.code)) throw e; last = e; }
      if (attempt < tries) await pause(wait ?? 2500, signal);
    }
    throw last;
  }
  const text = (prompt, { work = 'judge', images, onText, ...more } = {}) => send(prompt, { ...(work === null ? {} : strength(power, work, model)), ...more, ...(images?.length ? { images } : {}), ...(onText ? { onText } : {}) });
  return { json, text, used, total, power, signal };
}

/** Builds a request and, when it is too long, leaves out the lightest notes until it fits. */
export function fitRequest(build, notes, limit) {
  let kept = notes, text = build(kept);
  while (bytes(text) > limit && kept.length) { const out = new Set([...kept].sort((a, b) => a.weight - b.weight).slice(0, Math.ceil(kept.length / 12)).map((n) => n.id)); kept = kept.filter((n) => !out.has(n.id)); text = build(kept); }
  return { text, left: notes.length - kept.length };
}
/** Joins the lines of a request, dropping what is missing and doubled empty lines. */
export const joined = (L) => L.flat().filter((x) => x !== null && x !== undefined && x !== false).filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
