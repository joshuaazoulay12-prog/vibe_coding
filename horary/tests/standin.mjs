// A stand-in for Claude, for tests and for trying the pages without the service. It knows each kind of request the app sends by its
// opening words and answers in the shape that request asks for. Everything it says is invented.
const between = (text, a, b) => { const i = text.indexOf(a); if (i < 0) return ''; const j = text.indexOf(b, i + a.length); return text.slice(i + a.length, j < 0 ? undefined : j); };
const words = (t) => t.trim().split(/\s+/);

/** The kind of a request, or null for one it does not know. */
export function kindOf(text) {
  for (const [kind, sign] of [
    ['pages', 'judge one chart by reading from their library'], ['judge', 'one of three who do not see each other'], ['parts', 'who goes through one chart part by part'], ['audit', 'who audits a judgement and settles it'], ['why', 'You write the full reasons for a judgement'], ['life', 'You write what a judgement means in real life'],
    ['extras', 'You write what else a chart shows'], ['repair', 'contradict the chart. Put them right'], ['pictures', 'attached to a question put to a horary astrologer'], ['web', 'Search the web for public facts'], ['kind', 'Someone puts a question to a horary astrologer. Sort it'], ['review', 'has been checked against what really happened'],
    ['follow', 'The person asks you something more about it'], ['image', 'This picture may show an astrological chart'], ['place', 'Find the geographic coordinates'], ['scan', 'pages of a book its owner has scanned'], ['study', 'You are studying a book on horary astrology'], ['digest', 'have studied a book on horary astrology page by page'],
  ]) if (text.slice(0, 900).includes(sign)) return kind;
  return null;
}
/** The pages in a page-reading request: [{ name, text }]. */
export function pagesOf(text) {
  const end = text.lastIndexOf('</book>'), body = text.slice(0, end), out = [], marks = [...body.matchAll(/^\[page ([^\]\n]+)\]\n/gm)];
  marks.forEach((m, i) => { out.push({ name: m[1], text: body.slice(m.index + m[0].length, marks[i + 1]?.index).replace(/\n?<\/book>[^]*$/, '').trim() }); }); return out;
}
const factIds = (text) => [...new Set(between(text, '<chart>', '</chart>').match(/\bF\d+\b/g) ?? [])], noteIds = (text) => [...new Set([...between(text, '<notes>', '</notes>').matchAll(/^(N\d+) \[/gm)].map((m) => m[1]))];
const ASTRO = ['The first ruler moves toward the second and nothing stands in between, so the two sides come together before either leaves its sign.', 'What each side wants shows in the dignities they stand in, and here the wish is stronger on one side than on the other.', 'Strength is a matter of place and motion as much as of sign, and a planet near an angle can act on what it wants.', 'The Moon carries the story from what has been said already to what will be said next, and she does it without a gap.', 'A slow planet near the angle makes the matter take longer than anybody hopes, yet it does not turn it round.'];
const LIFE = ['Somebody reads what you sent, puts it aside for a few days, and then comes back to it with a second person in the room.', 'Expect one short message that sounds cooler than it is meant, and after it a longer one that settles the practical side.', 'Money comes up later than you would like, and it is the part where a clear question from you helps most.', 'If it goes the other way, you would notice it first in the silence after a date that had been fixed.', 'One way it could look: a call on a weekday morning, a form to fill in, and a decision before the week is over.'];
const para = (list, n, k = 0) => Array.from({ length: n }, (_, i) => list[(i + k) % list.length]).join(' ');

/**
 * options.answer: the side everything points to. options.slip(kind, count, text): return a reply (string or object), or throw, to
 * misbehave; return undefined to answer as usual. `log` keeps { kind, options, text } of every request.
 */
export function createStandIn({ answer = 'yes', confidence = 68, slip = () => undefined, delay = 0, lines = {} } = {}) {
  const log = [], count = {}; let running = 0, most = 0;
  async function ask(input, options = {}) {
    const text = typeof input === 'string' ? input : input.map((m) => m.content).join('\n'), kind = kindOf(text), turn = (count[kind] ?? 0) + 1; count[kind] = turn; log.push({ kind, options, text }); running++; most = Math.max(most, running);
    try {
      if (delay) await new Promise((ok, no) => { const t = setTimeout(ok, typeof delay === 'function' ? delay(kind) : delay); options.signal?.addEventListener('abort', () => { clearTimeout(t); no({ code: 'cancelled', message: 'aborted' }); }, { once: true }); });
      if (options.signal?.aborted) throw { code: 'cancelled', message: 'aborted' };
      let reply = await slip(kind, turn, text, options); if (reply === undefined) reply = await usual(kind, text, options); const out = typeof reply === 'string' ? reply : JSON.stringify(reply); options.onText?.({ text: out, delta: out });
      return { text: out, truncated: false, modelTierApplied: options.modelTier ?? 'default', ...(options.model ? { modelApplied: options.model } : {}), ...(options.webSearch ? { sources: [{ url: 'https://example.org/notice', title: 'A public notice' }] } : {}) };
    } finally { running--; }
  }
  async function usual(kind, text, options) {
    const F = factIds(text), N = noteIds(text), f = (i) => F[i % Math.max(1, F.length)], n = (i) => (N.length ? [N[i % N.length]] : []), tie = (i) => ({ notes: n(i), facts: F.length ? [f(i * 7 + 8), f(i * 5 + 20)] : [] }), other = answer === 'yes' ? 'no' : 'yes', point = (t, i) => ({ text: t, weight: 1 + (i % 3), ...tie(i) });
    if (kind === 'pages') return { pages: pagesOf(text).map((p, i) => { const w = words(p.text), use = i % 5 === 1 && w.length > 40; return { p: p.name, first: w.slice(0, 7).join(' '), last: w.slice(-7).join(' '), says: i % 3 === 0 ? 'A rule on this page speaks to the matter, because its condition is met here.' : '-', notes: use ? [{ quote: w.slice(12, 28).join(' '), applies: 'This rule fits, because its condition is met by the two rulers.', facts: [f(12), f(30)], side: i % 2 ? answer : other, weight: 1 + (i % 3), kind: 'rule' }] : [] }; }) };
    if (kind === 'judge') return { answer, confidence, gist: `${para(ASTRO, 3)}`, steps: ['Who is who', 'How they meet', 'What stands in the way', 'How strong each is'].map((title, i) => ({ title, text: para(ASTRO, 2, i), ...tie(i) })), for: [0, 1, 2].map((i) => point(ASTRO[i], i)), against: [point(ASTRO[4], 4)], timing: { when: 'within about five weeks', how: 'Five degrees remain, and the signs count in weeks.', ...tie(3) }, doubt: 'The clock may be a little off.', ...(text.includes('"authors"') ? { authors: [{ author: 'Nobody', answer, why: ASTRO[1], ...tie(2) }] } : {}) };
    if (kind === 'parts') { const items = [...between(text, 'leave none out.', '- "side" is what').matchAll(/^(\S+): (.+)$/gm)]; return { parts: items.map((m, i) => ({ id: m[1], side: ['yes', 'neutral', 'no', 'yes'][i % 4], weight: i % 4, text: i % 4 === 1 ? 'It says little for this question.' : LIFE[i % LIFE.length], ...tie(i) })) }; }
    if (kind === 'audit') return { errors: [{ who: 'B', said: 'It was called the slower of the two.', truth: 'It is the faster one.', facts: [f(9)] }], answer, confidence: confidence - 4, reason: para(ASTRO, 4), decisive: [0, 1, 2].map((i) => ({ ...point(ASTRO[i], i), side: answer })), counter: { text: ASTRO[4], reply: 'It slows the matter and does not undo it.', ...tie(4) }, dissent: 'Two put more weight on the Moon than the third does.', rules: '', timing: { when: 'within about five weeks', how: 'Five degrees remain, and the signs count in weeks.', ...tie(3) } };
    const titles = (key) => [...text.slice(text.lastIndexOf(`"${key}":[`)).matchAll(/"title":"([^"]+)"/g)].map((m) => m[1]);
    if (kind === 'why') return { headline: lines.headline ?? 'It comes about, later than you hope and after one more round of questions.', summary: para(ASTRO, 6), why: titles('why').map((title, i) => ({ title, text: `${para(ASTRO, 4, i)}\n\n${para(ASTRO, 3, i + 2)}`, ...tie(i) })), for: [0, 1, 2, 3].map((i) => ({ text: ASTRO[i], ...tie(i) })), against: [{ text: ASTRO[4], ...tie(9) }], methods: [{ author: 'Nobody', answer, why: ASTRO[1], ...tie(2) }] };
    if (kind === 'life') return { life: titles('life').map((title, i) => ({ title, text: para(LIFE, 4, i), ...tie(i) })), timing: para(LIFE, 2), dates: [{ date: 'Around the third week', what: LIFE[1], facts: [f(14)] }], watch: [{ text: LIFE[3], side: other, facts: [f(3)] }, { text: LIFE[0], side: answer, facts: [f(4)] }], advice: para(LIFE, 3, 2), ...(text.includes('"pictures"') ? { pictures: 'The picture shows a chart for the same hour. Its cusps differ by a few minutes of arc.' } : {}) };
    if (kind === 'extras') return { extras: Array.from({ length: 11 }, (_, i) => ({ title: ['Your own mood', 'Who else is involved', 'What they are not telling you', 'Money in it', 'A journey', 'Paperwork', 'Health and strain', 'What comes after', 'A helper', 'A place', 'A date to watch'][i], text: para(LIFE, 3, i), sure: ['clear', 'likely', 'hint'][i % 3], ...tie(i) })) };
    if (kind === 'repair') return { fixes: [...text.matchAll(/^(\d+)\. Sentence: /gm)].map((m) => ({ n: Number(m[1]), text: 'This point stands as the numbered facts give it.' })) };
    if (kind === 'review') return { lesson: 'When the light was carried over by a third planet, look first at whether that planet was free to do it. Weigh the hour less next time.', held: [{ text: 'The contact that came first showed the end.', facts: [f(12)] }], misled: [{ text: 'The good place of the first ruler was given too much room.', facts: [f(8)] }], missed: [{ text: 'The slow planet on the angle.', facts: [f(10)] }], rules: [...[...text.matchAll(/^(M\d+) \(held/gm)].slice(0, 1).map((m) => ({ id: m[1], does: 'held', text: '', group: 'any' })), { id: '', does: 'new', text: `When a third planet reaches the second ruler first, it decides the matter in questions about ${text.length % 7}.`, group: 'any' }] };
    if (kind === 'kind') return { why: 'It asks for a post.', kind: lines.kind ?? 'job_get', person: 1, called: '', house: 0, sides: '', asked: 'straight', nobody: false, when: false, deadline: '', self: '', other: '' };
    if (kind === 'web') return 'The office answers such requests within thirty days, by its notice of October 2026. No later change was found.'; if (kind === 'pictures') return 'The picture shows a wheel with the same rising sign. Nothing else in it bears on the question.';
    if (kind === 'follow') { let extra = ''; if (options.tools?.length && lines.useTools) { const s = options.tools.find((t) => t.name === 'search_books'), got = await s.execute({ words: lines.useTools }); extra = Array.isArray(got) && got.length ? ` The book says \u201C${got[0].excerpt.split(' ').slice(4, 16).join(' ')}\u201D.` : ' Nothing was found.'; } return `It would move the answer a little and not turn it.${N.length ? ` [${N[0]}]` : ''}${extra}\n\n${LIFE[2]}`; }
    if (kind === 'image') return { isChart: true, question: '', date: '2026-11-03', time: '16:07:41', zone: 'EST', place: 'Montreal', latitude: '45n31', longitude: '73w35', houseSystem: 'Regiomontanus', seen: 'A round chart.' };
    if (kind === 'place') return { found: true, name: 'A village', latitude: 45.5, longitude: -73.6, how: 'From a public gazetteer.' };
    if (kind === 'scan') return [...new Set((text.match(/page (\d+)/g) ?? []).map((x) => x.slice(5)))].map((x) => `=== PAGE ${x} ===\nThe text of page ${x} was typed out here from the picture.`).join('\n');
    throw { code: 'invalid_request', message: 'The stand-in does not know this request.' };
  }
  return { ask, log, count, most: () => most };
}
/** A platform for the desk with the stand-in behind it. */
export const standInPlatform = (standIn, more = {}) => ({ hosted: true, met: () => true, limits: async () => ({ claude: true, images: 4, webSearch: true, tools: 8, bytes: 262144 }), ask: async (text, options = {}) => { try { return await standIn.ask(text, options); } catch (e) { throw Object.assign(new Error(e?.message ?? 'x'), { code: e?.code ?? 'upstream_error', reason: e?.reason ?? null }); } }, upload: async () => ({ id: 'picture-1' }), picture: async () => new Blob(['x'], { type: 'image/png' }), forget: async () => {}, ...more });
