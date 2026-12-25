// Shared by the tests of the reading: invented books, a moment, and a desk with a stand-in for Claude behind it.
import { readFileSync } from 'node:fs';
import { loadEphemeris } from '../app/js/ephemeris.js';
import { createDesk } from '../app/js/desk.js';
import { openMemoryStore } from '../app/js/store.js';
import { splitPages } from '../app/js/library.js';
import { saveBook } from '../app/js/books.js';
import { planReading } from '../app/js/reader.js';
import { topicById } from '../app/js/topics.js';
import { standInPlatform } from './standin.mjs';

export const data = (name) => readFileSync(new URL(`../app/data/${name}`, import.meta.url)), eph = await loadEphemeris(data('swisseph3.wasm'));
const WORDS = 'ruler house moon applies separates trine square strong weak angle cadent servant letter harvest garden river stone copper market winter summer candle ladder window harbour silver barley orchard saddle lantern'.split(' ');
let seed = 7; const pick = () => WORDS[(seed = (seed * 48271) % 2147483647) % WORDS.length];
export const page = (n, words = 420) => ({ n, p: n > 4 ? n - 4 : undefined, t: `Leaf ${n}. ${Array.from({ length: words }, pick).join(' ')}.` });
export const book = { id: 'invented', title: 'An Invented Book', author: 'Nobody', short: 'Nobody', lens: null }, second = { id: 'second', title: 'A Second Book', author: 'Another Person', lens: null }, pages = Array.from({ length: 160 }, (_, i) => page(i + 1)), shelf = [{ book, parts: splitPages(pages) }], topic = topicById('job_get'), jobs = planReading(shelf, 'full');
export const MONTREAL = { jd: 2461399.388887512, lat: 45.5088, lon: -73.5878 }, input = (question, id, jd = MONTREAL.jd) => ({ question, background: '', topic: id, ctx: {}, moment: { ...MONTREAL, jd }, clock: 'America/Toronto', whenText: 'some day', place: 'Montreal' });
export const fault = (code, more = {}) => Object.assign(new Error(code), { code, ...more });
export const deskWith = (platform, store = openMemoryStore()) => { const desk = createDesk({ platform, eph, store, rest: () => null, wait: 1 }); desk.start(); return desk; };
/** Two books on the shelf and some charts in the folder. */
export const setUp = async (standIn, more = {}, charts = 1) => {
  const store = openMemoryStore(); await saveBook(store, { ...book, pages }); await saveBook(store, { ...second, pages: pages.slice(0, 30) }); const desk = deskWith(standInPlatform(standIn, more), store); await new Promise((r) => setTimeout(r, 15));
  const records = []; for (let i = 0; i < charts; i++) { const { record, saving } = await desk.cast(input(`Will I get the job at the bank${i ? ` number ${i}` : ''}?`, 'job_get', MONTREAL.jd + i * 3.21)); await saving; records.push(record); } return { store, desk, id: records[0].id, records };
};
