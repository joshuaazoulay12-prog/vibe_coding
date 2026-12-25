// The first guesses the form makes from the words of a question. All questions here are invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { askedAs, calledIn, contextFor, guessHouse, guessPerson, guessSexes, guessSides, guessSubject, guessTopic, nobodyYet } from '../app/js/guess.js';
import { TOPICS, topicById } from '../app/js/topics.js';
import { EVERYDAY } from './everyday.mjs';

test('everyday questions get the right kind, person and house', () => {
  const wrong = []; for (const x of EVERYDAY) {
    assert.ok(topicById(x.topic), x.topic); const kind = guessTopic(x.text), who = guessSubject(x.text, x.topic); if (kind !== x.topic) wrong.push(`${x.text} kind ${kind}, not ${x.topic}`); if (who !== x.subject) wrong.push(`${x.text} person ${who}, not ${x.subject}`);
    if (x.house && guessHouse(x.text, x.topic) !== x.house) wrong.push(`${x.text} house ${guessHouse(x.text, x.topic)}, not ${x.house}`);
  }
  assert.deepEqual(wrong, []); assert.deepEqual(TOPICS.map((t) => t.id).filter((id) => !EVERYDAY.some((x) => x.topic === id)), [], 'every kind has an example');
});

test('questions put the other way round are noticed', () => {
  const rows = {
    reverse: ['leave Will I still be living in Spain on June 10th, 2027?', 'leave Will I stay in the UK?', 'leave Will I be living here in June?', 'job_keep Will I lose my job?', 'job_keep Will my post be cut?', 'job_keep Is my boss trying to get rid of me?', 'faithful Is my husband cheating on me?', 'faithful Is he on dating apps behind my back?', 'faithful Is there a third person in our marriage?', 'faithful Is my boyfriend talking to other women?',
      'love_state Will we break up?', 'love_state Is he bored with me?', 'love_state Has he lost feelings for me?', 'love_state Is my marriage over?', 'love_state Does she only want my money?', 'love_state Will he fall out of love with me?', 'love_will Will I be alone forever?', 'reunite Is it really over with my ex?', 'survive Is my father going to die?', 'survive Is this disease fatal?',
      'lawsuit Will I be found guilty?', 'contest Will I lose the race?', 'study Will I fail chemistry?', 'visa Will my application be rejected?', 'travel Will my flight be cancelled?', 'property_sell Will the buyers pull out?', 'property_buy Are there hidden problems with this house?', 'inherit Will my stepmother cut me out of the will?', 'estate Did my father leave me out of his will?', 'estate Has my dad disinherited me?', 'estate Will my mother leave me nothing?', 'parcel Has my parcel been lost in the mail?', 'rumour Is he lying?', 'foe Can I trust him?', 'foe Is this man trustworthy?', 'job_take Should I quit my job?', 'job_take Should I hand in my notice?', 'job_get Did they choose another candidate for the job?', 'person Is my son in danger?', 'birth Will I have a miscarriage?', 'gamble Will I lose money on this investment?', 'siege Will the town hold out?', 'message Is she ignoring my messages on purpose?', 'lost Is my wallet gone for good?', 'buy_item Is this bag fake?'],
    plain: ['leave Will I be living in Spain by June?', 'leave When will we move house?', 'lost Where is my wedding ring?', 'health What is wrong with me?', 'health Is it cancer?', 'health Will my back pain go away?', 'survive How long does he have to live?', 'job_keep When will I lose my job?', 'election Who will win the election?', 'stolen Was my phone stolen?', 'stolen Did I lose my purse or was it stolen?', 'pregnant Will it be a boy or a girl?', 'move Should I stay or move?', 'buy_item Is this painting fake or original?', 'war Will our troops leave?', 'faithful Who is the other woman?', 'gamble Should I sell my shares now?', 'lawsuit Will we settle out of court?', 'reunite Is my ex still in love with me?', 'lost I lost my glasses, where are they?', 'message Why hasn\u2019t he called me?', 'birth Will the baby come early?', 'pet_lost Is my dog with someone else now?'],
    straight: ['leave Will I move abroad?', 'leave Will I still move to Canada?', 'leave Will my son move out this year?', 'job_keep Will I keep my job?', 'job_keep Will I survive the layoffs?', 'love_state Does he regret leaving me?', 'love_state Will he choose me over her?', 'love_state Does he love me?', 'health Will my mother recover?', 'health Is this medicine good for me?', 'survive Will my dog survive?', 'lawsuit Will the jury find me not guilty?', 'lawsuit Will I win my case?', 'stolen Will I get my stolen car back?', 'faithful Can I trust my boyfriend?', 'love_will Will he marry me?', 'danger Will my house flood?', 'other Will the shop close?', 'reunite Will my ex come back?', 'war Will our army win the battle?', 'election Will the mayor be re-elected?', 'money_owed Will he pay me back?', 'person Is my missing friend alive?', 'sibling Will the neighbours stop fighting with me?'],
  };
  const wrong = []; for (const [want, list] of Object.entries(rows)) for (const row of list) { const at = row.indexOf(' '), got = askedAs(row.slice(at + 1), row.slice(0, at)) ?? 'straight'; if (got !== want) wrong.push(`${row} is ${got}, not ${want}`); }
  assert.deepEqual(wrong, []);
});

test('love with nobody in view yet is told apart from a love already there', () => {
  for (const q of ['Will I ever get married?', 'When will I meet my future husband?', 'Will I find love in June?', 'Will my daughter ever get married?', 'Is marriage in the cards for me?', 'Will I be alone forever?', 'Is there someone new coming into my life?']) assert.equal(nobodyYet(q, 'love_will'), true, q);
  for (const q of ['Will I marry him?', 'Will I marry Daniel?', 'Will we get married?', 'Will something happen between us?', 'Will my grandson marry his girlfriend?', 'Is there any chance of a romance with my neighbour?', 'Will I marry my boyfriend?', 'Does this friendship turn into love?']) assert.equal(nobodyYet(q, 'love_will'), false, q);
  assert.equal(nobodyYet('Will I ever be paid?', 'money_owed'), false);
});

test('people are called what the question calls them', () => {
  const rows = [['Will my grandmother recover?', 'health', 4, 'grandmother'], ['Will my sister\u2019s husband recover?', 'health', 9, 'sister\u2019s husband'], ['Will Anna recover?', 'health', 7, 'Anna'], ['Will the president survive?', 'survive', 10, 'the president'], ['Will the baby survive?', 'survive', 5, 'the baby'], ['Will he recover?', 'health', 7, ''], ['Will I recover?', 'health', 1, ''], ['Will my mum and dad sell their house?', 'property_sell', 4, 'parents'], ['Is the missing girl alive?', 'person', 1, '']];
  for (const [q, kind, house, name] of rows) { const p = guessPerson(q, kind); assert.equal(p.house, house, q); assert.equal(calledIn(q, kind, house), name, q); }
  assert.equal(guessPerson('Will he recover?', 'health').sure, false); assert.equal(guessPerson('Will my uncle recover?', 'health').sure, true);
  assert.equal(calledIn('Will my sister\u2019s husband recover?', 'health', 3), 'sister', 'a person chosen by hand is named from the words too'); assert.equal(calledIn('Will my grandmother recover?', 'health', 7), '');
});

test('man and woman are taken from the words in questions of love, and only there', () => {
  const rows = [['Will he marry me?', 'love_will', 1, undefined, 'man'], ['Does she love me?', 'love_state', 1, undefined, 'woman'], ['Is my husband faithful?', 'faithful', 1, undefined, 'man'], ['Will my ex-girlfriend come back to me?', 'reunite', 1, undefined, 'woman'], ['Will she marry him?', 'love_will', 7, 'woman', 'man'], ['Will my daughter marry her boyfriend?', 'love_will', 5, 'woman', 'man'], ['Will my partner stay with me?', 'love_state', 1, undefined, undefined], ['Will he keep his job?', 'job_keep', 7, undefined, undefined]];
  for (const [q, kind, house, me, them] of rows) { const got = guessSexes(q, kind, house); assert.deepEqual([got.me, got.them], [me, them], q); }
});

test('what was chosen by hand goes before the words, and the rest comes from them', () => {
  assert.deepEqual(contextFor('Will my grandmother recover?', 'health'), { subject: 4, called: 'grandmother' }); assert.deepEqual(contextFor('Will my grandmother recover?', 'health', { subject: 9 }), { subject: 9 }); assert.deepEqual(contextFor('Will I lose my job?', 'job_keep'), { subject: 1, asked: 'reverse' }); assert.deepEqual(contextFor('Will I lose my job?', 'job_keep', { asked: '' }), { subject: 1 });
  assert.deepEqual(contextFor('Will my mother leave me anything?', 'estate'), { subject: 1, house: 11 }); assert.deepEqual(contextFor('Will my mother leave me anything?', 'estate', { house: 5 }), { subject: 1, house: 5 }); assert.equal(contextFor('Will it rain?', 'other', { house: 3 }).house, 3);
  assert.equal(contextFor('Will the mayor be re-elected?', 'election').sides, 'holder'); assert.equal(contextFor('Will the mayor be re-elected?', 'election', { sides: 'us' }).sides, 'us'); assert.equal(contextFor('Will we win the match?', 'contest').sides, 'us'); assert.equal(guessSides('Will my candidate be re-elected?'), 'us'); assert.equal(guessSides('Will he defend his title?'), 'holder');
  const love = contextFor('Will I ever marry?', 'love_will', { me: 'woman' }); assert.equal(love.open, true); assert.equal(love.me, 'woman'); assert.equal(contextFor('Will I marry him?', 'love_will').open, undefined);
});
