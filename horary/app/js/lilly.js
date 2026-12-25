// Lilly's rules for one kind of question at a time, each with its printed page in Christian Astrology.
//
// judge.js already weighs what the books share: how the two sides meet, how strong each planet is, who stands in
// which house, what the Moon does. These files add what Lilly teaches for a single kind of matter. They run for every
// lens except Frawley's (see schools.js). Lilly gives no numbers. Here his strongest words ("most assured", "never",
// "the surest sign") weigh about 3, a plain testimony about 1 to 1.5 and a small one about 0.5. Each theme has a
// ceiling in both directions, so that a long list of small signs cannot outvote the main one.
import { terms } from './lilly-terms.js';
import { firstToSixth } from './lilly-1-6.js';
import { seventh } from './lilly-7.js';
import { eighthToTwelfth } from './lilly-8-12.js';

/** The rules that belong to each question type (topics.js). A type that is missing here has only the shared rules. */
export const WHICH = {
  love_will: ['marriage'], reunite: ['reunite', 'marriage'], love_state: ['agreement'], faithful: ['faithful'],
  job_get: ['office'], job_back: ['back'], job_keep: ['keep'], profession: ['profession'],
  money_gain: ['wealth'], money_owed: ['debt'], wage: ['pay'], inherit: ['portion'], estate: ['estate'],
  property_buy: ['purchase'], property_sell: ['sale'], property_rent: ['lease'], move: ['removal'], leave: ['surroundings'],
  lost: ['recovery'], stolen: ['recovery', 'theft'], pet_lost: ['recovery', 'stray'], horse_lost: ['recovery', 'stray'], treasure: ['treasure'],
  pregnant: ['withChild'], conceive: ['children'], birth: ['birth'], survive: ['lifespan'], health: ['sickness'],
  lawsuit: ['law'], contest: ['sides'], war: ['sides', 'war'], siege: ['siege'], partnership: ['partners'], enemy: ['secret'], foe: ['foe'], curse: ['illWish'],
  travel: ['voyage'], trip: ['trip'], visa: ['grant'], study: ['study'], ship: ['ship'],
  message: ['letters'], rumour: ['news'], advice: ['advice'],
  friend: ['friends'], sibling: ['kin'], person: ['absent'], return: ['homecoming'], runaway: ['fugitive'], prison: ['prison'],
  trade: ['trade'], danger: ['fear'], dream: ['dream'], hope: ['hope'],
};

export function lillyRules(k) {
  const names = WHICH[k.topic.id]; if (!names) return;
  const T = terms(k), rules = { ...firstToSixth(k, T), ...seventh(k, T), ...eighthToTwelfth(k, T) };
  for (const name of names) rules[name].call(rules);
}
