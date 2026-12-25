// What the page can use where it runs. On claude.ai: Claude itself, private storage, uploads and
// downloads. Opened from a plain web server: the chart and the rules still work, storage is the
// browser's own, and the reading by Claude is switched off.
export const fault = (code, message, more) => Object.assign(new Error(message), { code }, more);

export function createPlatform(w = globalThis) {
  const api = w.claude, hosted = typeof api?.use === 'function', memo = new Map();
  const use = (name) => { if (!hosted) return Promise.resolve(null); if (!memo.has(name)) memo.set(name, Promise.resolve().then(() => api.use(name)).catch(() => null)); return memo.get(name); };
  let limits, met = false;
  return {
    hosted, use, hot: api?.hot ?? null,
    /** Has Claude answered since the page was opened? Before that, a request may be waiting for the person's consent. */
    met: () => met,
    /** Asks Claude. The service rejects with plain, sometimes frozen objects; callers get a real error with the same code. */
    async ask(input, options = {}) {
      const sample = await use('sample'); if (!sample) throw fault('no_claude', 'Claude cannot be reached from this page.');
      try { const r = await sample(input, options); met = true; return r; } catch (e) { throw fault(options.signal?.aborted ? 'cancelled' : e?.code ?? 'upstream_error', e?.message ?? 'Claude did not answer.', { reason: e?.reason ?? null }); }
    },
    /** { claude, images: how many pictures one request may carry, webSearch, tools: how many tools a request may offer Claude, bytes: the longest request } */
    limits() { return (limits ??= use('sample').then(async (s) => { if (!s) return { claude: false, images: 0, webSearch: false, tools: 0, bytes: 262144 }; let l = null; try { l = await s.limits(); } catch { /* text still works */ } return { claude: true, images: l?.images ? Math.max(1, l.images.maxCount ?? 1) : 0, webSearch: !!l?.webSearch, tools: l?.tools ? Math.max(1, l.tools.maxCount ?? 1) : 0, bytes: l?.maxPromptBytes ?? 262144 }; })); },
    async upload(blob) { const assets = await use('assets'); if (!assets) return null; const r = await assets.upload(blob); return { id: r.id, url: `/_blob/${r.id}` }; },
    async forget(id) { const assets = await use('assets'); if (assets) await assets.delete(id); },
    /** A saved picture, read back so Claude can look at it again. Null when it is gone. */
    async picture(id) {
      const src = `/_blob/${id}`; try { const r = await fetch(src); if (r.ok) { const b = await r.blob(); if (b.type.startsWith('image/')) return b; } } catch { /* some views show a picture but do not let the page fetch it */ }
      try { const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9)); } catch { return null; }
    },
    /** Offers a file. Resolves false when the person declines. */
    async save(filename, text, type = 'text/plain') {
      if (hosted) { const d = await use('downloads'); if (!d) throw fault('save_unavailable', 'Saving files is not available here.'); try { await d.save({ filename, data: text }); return true; } catch (e) { if (e?.code === 'declined') return false; throw fault(`save_${e?.code ?? 'unavailable'}`, e?.message ?? 'The file was not saved.'); } }
      const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); return true;
    },
  };
}

const KEPT = 'What was already read is kept, so you can continue later.';
const SAID = {
  // Claude
  cancelled: 'Stopped. What was already read is kept.', not_granted: 'You declined to let this page use Claude. Reload the page to be asked again.', rate_limited: `Claude takes no more requests from this page for now. ${KEPT}`,
  session_expired: 'You are signed out. Sign in to Claude again, then reload the page.', sampling_disabled: 'Claude is not available to this page on your account.', refused: 'Claude declined this request.', empty_completion: 'Claude gave no answer. Try again.', bad_reply: 'Claude\u2019s answer could not be read. Try again.', invalid_json: 'Claude\u2019s answer could not be read. Try again.', queue_overflow: `Too many requests were waiting at once. ${KEPT}`,
  prompt_too_large: 'This is more text than Claude takes in one request.', image_rejected: 'One of the pictures could not be used. Take it out or try another copy.', images_unavailable: 'Claude cannot look at pictures in this view.', tools_unavailable: 'Claude cannot look things up in your books in this view. Ask again without that.', invalid_request: 'This request could not be sent. Try again, or ask for less at once.', upstream_error: 'Claude could not be reached. Try again in a moment.', no_claude: 'Claude cannot be reached from this page. Open it on claude.ai while signed in.',
  not_declared: 'This page cannot use Claude in this view.', capability_disabled: 'This page cannot use Claude in this view.', capability_removed: 'This page cannot use Claude in this view. Update the Claude app, or open the page in a browser.',
  no_books: 'No books are on the shelf yet. Add them on the Books page first.',
  // saved data
  store_quota_exceeded: 'Your storage for this app is full. Delete some charts or books and try again.', store_resource_exhausted: 'Too much was being saved at once. Wait a moment and try again.', store_revoked: 'This page lost its connection to your saved data. Reload the page.', store_invalid_argument: 'This could not be saved. It may be too large, or your account may only be allowed to look at this page.', store_unavailable: 'Your saved data could not be reached. Check your connection and try again.',
  // files
  save_rate_limited: 'Another file is still waiting for your answer. Finish that one first.', save_host_unavailable: 'This app cannot save files. Open the page in a browser to save it.', save_unavailable: 'Saving files is not available here.',
};
/** Plain words for a failure, so the person knows what to do next. */
export function explain(e) {
  const code = typeof e?.code === 'string' ? e.code : ''; if (code === 'rate_limited' && e.reason === 'usage_limit') return `You have reached your Claude usage limit for now. ${KEPT}`;
  if (code === 'pages_missing') return `${e.count === 1 ? 'One page' : `${e.count} pages`} could not be read, also when asked for again. ${KEPT}`; if (SAID[code]) return SAID[code]; if (code.startsWith('store_')) return SAID.store_unavailable; if (code.startsWith('save_')) return SAID.save_unavailable;
  return code ? SAID.upstream_error : e?.message ? String(e.message) : 'Something went wrong. Try again.';
}
