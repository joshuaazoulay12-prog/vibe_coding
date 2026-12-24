// Saved charts, readings, books and what has been learned. On claude.ai they sit in the person's own
// private area of the page's database, which nobody else can open, the page's other visitors included.
// Elsewhere they stay in this browser. Lists: charts, readings, books, parts, cases, settings.
const LISTS = ['charts', 'readings', 'books', 'parts', 'cases', 'settings'];
export const DOC_LIMIT = 250 * 1024;

/** One write at a time for each document. */
function inTurn() { const last = new Map(); return (key, job) => { const p = (last.get(key) ?? Promise.resolve()).catch(() => {}).then(job); last.set(key, p); return p; }; }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function twice(job) { try { return await job(); } catch (e) { if (e?.code !== 'unavailable') throw e; await wait(400 + Math.random() * 900); return job(); } }
const plain = (v) => JSON.parse(JSON.stringify(v)); // drops undefined values and frozen snapshots

function accountStore(db, uid) {
  const col = (list) => db.collection(`data/users/${uid}/lists/${list}`), turn = inTurn(), rows = (s) => s.docs.map((d) => ({ ...d.data(), id: d.id }));
  return {
    kind: 'account',
    async list(list) { return rows(await twice(() => col(list).limit(1000).get())); },
    async get(list, id) { const s = await twice(() => col(list).doc(id).get()); return s.exists ? { ...s.data(), id } : null; },
    set(list, id, value) { const body = plain(value); delete body.id; return turn(`${list}/${id}`, () => twice(() => col(list).doc(id).set(body))); },
    remove(list, id) { return turn(`${list}/${id}`, () => twice(() => col(list).doc(id).delete())); },
    watch(list, next, fail) { return col(list).limit(1000).onSnapshot((s) => next(rows(s), !!s.metadata?.fromCache), fail); },
  };
}

function localStore(kind, io) {
  const turn = inTurn(), listeners = new Map();
  const tell = async (list) => { const set = listeners.get(list); if (set?.size) { const all = await io.list(list); for (const f of set) f(all, false); } };
  return {
    kind, list: io.list, get: io.get,
    set(list, id, value) { const body = { ...plain(value), id }; return turn(`${list}/${id}`, async () => { await io.set(list, body); await tell(list); }); },
    remove(list, id) { return turn(`${list}/${id}`, async () => { await io.remove(list, id); await tell(list); }); },
    watch(list, next, fail) { const set = listeners.get(list) ?? new Set(); set.add(next); listeners.set(list, set); io.list(list).then((all) => next(all, false), fail); return () => set.delete(next); },
  };
}
function memoryIo() { const m = new Map(LISTS.map((l) => [l, new Map()])); return { list: async (l) => [...m.get(l).values()].map(plain), get: async (l, id) => (m.get(l).has(id) ? plain(m.get(l).get(id)) : null), set: async (l, v) => { m.get(l).set(v.id, v); }, remove: async (l, id) => { m.get(l).delete(id); } }; }
function deviceIo(idb) {
  const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), at = (l, mode) => idb.transaction(l, mode).objectStore(l);
  return { list: (l) => done(at(l, 'readonly').getAll()), get: async (l, id) => (await done(at(l, 'readonly').get(id))) ?? null, set: (l, v) => done(at(l, 'readwrite').put(v)), remove: (l, id) => done(at(l, 'readwrite').delete(id)) };
}

export async function openStore(platform, w = globalThis) {
  if (platform.hosted) {
    const [db, user] = await Promise.all([platform.use('db'), platform.use('user')]), uid = db && user ? await user.id().catch(() => null) : null;
    return uid ? accountStore(db, uid) : localStore('none', memoryIo());
  }
  try {
    const open = w.indexedDB.open('horary', 1); open.onupgradeneeded = () => { for (const l of LISTS) open.result.createObjectStore(l, { keyPath: 'id' }); };
    const idb = await new Promise((ok, no) => { open.onsuccess = () => ok(open.result); open.onerror = () => no(open.error); });
    return localStore('device', deviceIo(idb));
  } catch { return localStore('none', memoryIo()); }
}
export const openMemoryStore = () => localStore('none', memoryIo());

export const newId = (now = Date.now()) => `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`; // sorts by time

/** Trims the lightest notes until a reading fits in one document. */
export function fitReading(reading, limit = DOC_LIMIT) {
  const size = (v) => new TextEncoder().encode(JSON.stringify(v)).length, copy = plain(reading); let weight = 1;
  while (size(copy) > limit && weight <= 3) { for (const r of Object.values(copy.results ?? {})) { const kept = r.notes.filter((n) => n.weight > weight); r.trimmed = (r.trimmed ?? 0) + r.notes.length - kept.length; r.notes = kept; } weight++; }
  return copy;
}
