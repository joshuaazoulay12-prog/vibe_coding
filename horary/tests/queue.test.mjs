// Books on their way to the shelf: several files at once, scans and drawings read by Claude, copies noticed, nothing lost when a step
// fails or is stopped. The books are invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStandIn, standInPlatform } from './standin.mjs';
import { book, deskWith, fault, page, pages } from './shelf.mjs';
import { openBook } from '../app/js/formats.js';
import { createQueue, guessLens, LIMIT, numberScanned, titleOf } from '../app/js/queue.js';
import { oneDoor } from '../app/js/asking.js';
import { saveBook } from '../app/js/books.js';
import { openMemoryStore } from '../app/js/store.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms = 3000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw new Error('it never came'); await tick(2); } };
const textFile = (name, seed, n = 12) => new File([Array.from({ length: n }, (_, i) => page(seed + i, 300).t).join('\f')], name, { type: 'text/plain' });
/** A scan as the PDF reader hands it over: pages without text, each one a picture. */
const scan = (mark, n, more = {}) => ({ kind: 'pdf', style: 'pdf', title: '', author: '', mark, pages: Array.from({ length: n }, (_, i) => ({ n: i + 1, t: '' })), scanned: Array.from({ length: n }, (_, i) => i + 1), broken: [], pictures: [], unseen: 0, look: { count: () => 1, sides: () => false, pictures: async (k) => [new Blob([`picture ${k}`])] }, close() { this.closed = true; }, ...more });
const make = async ({ standIn = createStandIn(), store = openMemoryStore(), open = openBook, more = {} } = {}) => { const platform = standInPlatform(standIn, more), desk = deskWith(platform, store); await tick(10); const seen = [], q = createQueue({ desk, platform, open, wait: 1, tell: (x) => seen.push(x ? `${x.key}:${x.state}` : 'list') }); return { q, desk, store, seen, standIn }; };

test('several files are opened one after the other, photos together make one book, and a bad file stops nobody', async () => {
  const opened = [], open = async (files, o) => { opened.push(files.map((f) => f.name).join('+')); return files[0].type.startsWith('image/') ? { ...scan('photos', files.length), kind: 'photos' } : openBook(files, o); }, { q, seen } = await make({ open });
  const done = q.add([textFile('first_book.txt', 200), new File(['x'], 'b.jpg', { type: 'image/jpeg' }), new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2])], 'old.doc'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }), textFile('second.txt', 300)]); assert.deepEqual(q.items.map((x) => x.name), ['first_book.txt', 'old.doc', 'second.txt', '2 photos']); await done;
  assert.deepEqual(q.items.map((x) => x.state), ['ready', 'failed', 'ready', 'ready']); assert.deepEqual(opened, ['first_book.txt', 'old.doc', 'second.txt', 'b.jpg+a.jpg']); assert.match(q.items[1].error.message, /old Word format/); assert.equal(q.items[0].title, 'first book'); assert.ok(seen.indexOf('1:ready') < seen.indexOf('2:opening')); assert.equal(q.ready().length, 2, 'photos without text cannot go on the shelf yet');
  const big = textFile('huge.pdf', 1); Object.defineProperty(big, 'size', { value: LIMIT + 1 }); await q.add([big]); assert.match(q.items.at(-1).error.message, /larger than 300 MB/); q.drop(q.items.at(-1).key); assert.equal(q.items.length, 4);
});

test('all books that are ready go on the shelf together and are studied one by one', async () => {
  const { q, desk, store, standIn } = await make(); await q.add([textFile('Frawley notes.txt', 200), textFile('plain.txt', 300)]); assert.deepEqual(q.items.map((x) => x.lens), ['frawley', '']); assert.ok(q.costs(q.items[0]).study >= 3); q.items[1].study = false;
  const made = await q.saveAll(); assert.equal(made.length, 2); assert.equal(q.items.length, 0); await until(() => desk.state.books.find((b) => b.id === made[0].id)?.study); const books = await store.list('books'); assert.equal(books.find((b) => b.id === made[0].id).lens, 'frawley'); assert.equal(books.find((b) => b.id === made[1].id).study, undefined); assert.ok(standIn.count.study >= 1);
});

test('without Claude a book is still saved, and nothing is asked', async () => {
  const { q, desk, standIn } = await make({ more: { limits: async () => ({ claude: false, images: 0, webSearch: false, tools: 0, bytes: 262144 }) } }); await q.add([textFile('plain.txt', 300)]); assert.equal(q.items[0].study, false); assert.ok(await q.save(q.items[0].key)); await tick(20); assert.equal(desk.state.books.length, 1); assert.equal(standIn.log.length, 0);
});

test('a second copy is noticed, on the shelf and in the list, and can still be added', async () => {
  const store = openMemoryStore(); await saveBook(store, { ...book, pages: pages.slice(0, 40) }); const { q } = await make({ store }), copy = () => new File([pages.slice(0, 40).map((p) => p.t).join('\f')], 'copy.txt', { type: 'text/plain' });
  await q.add([copy(), textFile('new.txt', 500), textFile('new again.txt', 500), new File([Array.from({ length: 12 }, (_, i) => page(900 + i, 300).t.toUpperCase()).join('\n\n')], 'other.txt')]); const [a, b, c, e] = q.items; assert.equal(a.same.book.title, 'An Invented Book'); assert.equal(a.same.here, undefined); assert.equal(b.same, null);
  assert.ok(!c.same || c.same.here); assert.equal(e.same, null); assert.ok(!q.ready().includes(a)); q.keepBoth(a.key); assert.ok(q.ready().includes(a)); assert.ok(await q.save(a.key));
  const twice = await make(); await twice.q.add([textFile('one.txt', 700), textFile('one.txt', 700)]); const [x, y] = twice.q.items; assert.equal(x.same, null); if (x.book.mark === y.book.mark) assert.equal(y.same.here, true);
});

test('a scan is typed out by Claude, stopped, and goes on where it was after the page was closed', async () => {
  const store = openMemoryStore(), standIn = createStandIn({ delay: 12 }), one = await make({ store, standIn, open: async () => scan('hours', 40) }); await one.q.add([new File(['x'], 'Hours.pdf')]); const x = one.q.items[0]; assert.equal(one.q.letters(x), 0); assert.equal(one.q.costs(x).scan, 10); assert.deepEqual(one.q.unread(x).blank.length, 40);
  const going = one.q.scan(x.key); await until(() => x.step[0] >= 8); one.q.stop(x.key); await going; assert.equal(x.state, 'ready'); assert.match(x.said, /Stopped/); const read = 40 - one.q.unread(x).blank.length; assert.ok(read >= 8 && read < 40); assert.equal((await one.desk.drafts.list()).length, 1);
  const two = await make({ store, standIn, open: async () => scan('hours', 40) }); await two.q.add([new File(['x'], 'Hours.pdf')]); const y = two.q.items[0]; assert.equal(y.kept.pages, read); await two.q.scan(y.key); assert.equal(two.q.unread(y).blank.length, 0); assert.equal(two.q.costs(y).scan, 0);
  const made = await two.q.save(y.key); assert.equal(made.pageCount, 40); assert.equal(made.left, undefined); assert.equal((await two.desk.drafts.list()).length, 0); assert.ok(!(await store.list('parts')).some((p) => p.id.startsWith('~'))); assert.ok(y.book.closed);
});

test('drawings are described on their pages, also after a limit, and what stays out is written in the book\u2019s record', async () => {
  let shut = true; const standIn = createStandIn({ slip: (kind, turn) => { if (kind === 'drawings' && turn === 2 && shut) throw fault('rate_limited', { reason: 'usage_limit' }); } }), open = async () => ({ ...scan('wheel', 30), pages: Array.from({ length: 30 }, (_, i) => page(i + 1, 80)), scanned: [30], broken: [12], pictures: Array.from({ length: 9 }, (_, i) => ({ n: i + 2, load: async () => new Blob(['p']) })) }), { q, store } = await make({ standIn, open });
  await q.add([new File(['x'], 'w.pdf')]); const x = q.items[0]; assert.equal(q.costs(x).pictures, 3); await q.describe(x.key); assert.equal(x.error.reason, 'usage_limit'); assert.ok(q.pictures(x).length > 0 && q.pictures(x).length < 9); shut = false; await q.describe(x.key); assert.equal(q.pictures(x).length, 0); assert.match(x.book.pages[1].t, /\[Picture: A round chart with Leo rising/); assert.equal((x.book.pages[1].t.match(/\[Picture:/g) ?? []).length, 1);
  const made = await q.save(x.key); assert.deepEqual(made.left, { blank: 1, broken: 1 }); assert.match((await store.get('parts', `${made.id}-01`)).pages[1].t, /\[Picture:/);
});

test('every page can be read from its picture when the text in the file is poor', async () => {
  const { q } = await make({ open: async () => ({ ...scan('poor', 9), pages: Array.from({ length: 9 }, (_, i) => page(i + 1, 40)), scanned: [], pictures: [{ n: 3, load: async () => new Blob(['p']) }] }) }); await q.add([new File(['x'], 'p.pdf')]); const x = q.items[0], before = x.book.pages[4].t; assert.equal(q.costs(x).scan, 0); assert.equal(q.costs(x).whole, 3); await q.scan(x.key, { whole: true }); assert.notEqual(x.book.pages[4].t, before); assert.equal(q.costs(x).whole, 0); assert.equal(q.pictures(x).length, 0, 'the drawing was described with its page');
});

test('a wrong field or a failing store keeps the book in the list', async () => {
  const { q, store } = await make(); await q.add([textFile('plain.txt', 300)]); const x = q.items[0]; x.title = '  '; assert.equal(await q.save(x.key), null); assert.match(x.error.message, /title/); x.title = 'Plain'; x.first = 'ix'; assert.equal(await q.save(x.key), null); assert.match(x.error.message, /page number/); x.first = '3';
  const set = store.set; store.set = async () => { throw fault('store_quota_exceeded'); }; assert.equal(await q.save(x.key), null); assert.equal(x.state, 'ready'); assert.equal(x.error.code, 'store_quota_exceeded'); store.set = set; const made = await q.save(x.key); assert.equal((await store.get('parts', `${made.id}-01`)).pages.find((p) => p.n === 3).p, 1);
});

test('a file that is left out while it is being opened does not come back', async () => {
  let go; const { q } = await make({ open: () => new Promise((ok) => { go = () => ok(scan('late', 3)); }) }); const adding = q.add([new File(['x'], 'late.pdf'), new File(['x'], 'next.pdf')]); await until(() => go); q.stop(q.items[0].key); assert.equal(q.items.length, 1); go(); await tick(5); await until(() => q.items[0].state === 'opening'); go(); await adding; assert.deepEqual(q.items.map((x) => x.name), ['next.pdf']);
});

test('page numbers read off pictures are believed only where they fit their neighbours', () => {
  const p = (n, printed) => ({ n, t: 'x', ...(printed ? { p: printed } : {}) }); assert.deepEqual(numberScanned([p(1, 11), p(2, 99), p(3, 13), p(4), p(5, 15)], new Set([2, 4])).map((x) => x.p), [11, 12, 13, 14, 15]); assert.deepEqual(numberScanned([p(1, 11), p(2, 11), p(3), p(4), p(5), p(6), p(7), p(8)], new Set([2])).map((x) => x.p), [11, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
  assert.equal(guessLens('Alphee Lavoie, Lose This Book'), 'lavoie'); assert.equal(guessLens('Nobody at all'), ''); assert.equal(guessLens('A guide to cavesidering'), '');
  const t = (title, name, kind = 'pdf') => titleOf({ title, kind }, { name }); assert.equal(t('Microsoft Word - The Hours.doc', 'x.pdf'), 'The Hours'); assert.equal(t('Untitled', 'The_Hours-of day.pdf'), 'The Hours of day'); assert.equal(t('scan0012.pdf', 'Hours.pdf'), 'Hours'); assert.equal(t('', 'IMG_1.jpg', 'photos'), ''); assert.equal(t('1984 and after', 'x.pdf'), '1984 and after');
});

test('work that runs by itself shares one door, and whoever is stopped leaves the line', async () => {
  let now = 0, most = 0; const door = oneDoor(async (x) => { now++; most = Math.max(most, now); await tick(6); now--; if (x === 'bad') throw fault('upstream_error'); return x; }, 2), stop = new AbortController(), all = ['a', 'bad', 'c', 'd', 'e'].map((x) => door(x).catch((e) => e.code)), late = door('f', { signal: stop.signal }).catch((e) => e.code); stop.abort();
  assert.deepEqual(await Promise.all([...all, late]), ['a', 'upstream_error', 'c', 'd', 'e', 'cancelled']); assert.equal(most, 2); assert.equal(await door('g'), 'g'); await assert.rejects(door('h', { signal: stop.signal }), { code: 'cancelled' });
});
