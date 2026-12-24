// What the page can use where it runs. On claude.ai: Claude itself, private storage, uploads and
// downloads. Opened from a plain web server: the chart and the rules still work, storage is the
// browser's own, and the reading by Claude is switched off.
const fault = (code, message) => Object.assign(new Error(message), { code });

export function createPlatform(w = globalThis) {
  const api = w.claude, hosted = typeof api?.use === 'function', memo = new Map();
  const use = (name) => { if (!hosted) return Promise.resolve(null); if (!memo.has(name)) memo.set(name, Promise.resolve().then(() => api.use(name)).catch(() => null)); return memo.get(name); };
  let limits;
  return {
    hosted, use, hot: api?.hot ?? null,
    async ask(input, options = {}) { const sample = await use('sample'); if (!sample) throw fault('unavailable', 'Claude cannot be reached from this page.'); return sample(input, options); },
    limits() { return (limits ??= use('sample').then(async (s) => { if (!s) return { claude: false, images: false, webSearch: false }; try { const l = await s.limits(); return { claude: true, images: !!l?.images, webSearch: !!l?.webSearch }; } catch { return { claude: true, images: false, webSearch: false }; } })); },
    async upload(blob) { const assets = await use('assets'); if (!assets) return null; const r = await assets.upload(blob); return { id: r.id, url: `/_blob/${r.id}` }; },
    async forget(id) { const assets = await use('assets'); if (assets) await assets.delete(id); },
    async save(filename, text, type = 'text/plain') {
      if (hosted) { const d = await use('downloads'); if (!d) throw fault('unavailable', 'Saving files is not available here.'); await d.save({ filename, data: text }); return; }
      const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
  };
}

/** Plain words for a failure, so the person knows what to do next. */
export function explain(e) {
  const m = {
    not_granted: 'You declined to let the page use Claude. Reload the page to be asked again.', permission_denied: 'This page is not allowed to do that.', aborted: 'Stopped. What was already read is kept.',
    rate_limited: 'You have reached your Claude usage limit for now. What was already read is kept, so you can continue later.', unavailable: 'Claude could not be reached. Try again in a moment.', bad_reply: 'Claude\u2019s answer could not be read. Try again.',
    quota_exceeded: 'Your storage for this app is full. Delete some charts or books and try again.', resource_exhausted: 'Too many requests at once. Wait a moment and try again.', revoked: 'This page lost its connection to your saved data. Reload the page.',
  };
  return m[e?.code] ?? (e?.message ? String(e.message) : 'Something went wrong. Try again.');
}
