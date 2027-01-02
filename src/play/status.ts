import type { Combo } from '../data/primitives';
import { fiveOdds, rateUpOdds } from '../engine/engine';
import { getUnit } from '../data/roster';
import { rulesFor } from '../engine/rules';
import { SHARDS_PER_CRAFT, STEPS, TRACK_LENGTH, WISHLIST_MAX, type EngineState } from '../engine/types';
import { measuredFor, num, pct } from '../lib/words';

const turns = (n: number) => (n === 1 ? '1 turn' : `${num(n)} turns`);
/** A box whose 5★ toys are all out has none left to promise. */
export const fivesOut = (combo: Combo, s: EngineState) => combo.dist.id === 'box' && s.luck.box.length > 0 && !s.luck.box.some(u => u.rarity === 5);

/** Only 3★ toys are left in the box. */
export const onlyThrees = (combo: Combo, s: EngineState) => combo.dist.id === 'box' && s.luck.box.length > 0 && s.luck.box.every(u => u.rarity === 3);

/** The chance that the next 5★ is a featured one. A box may have run out of either kind. */
export function featuredOdds(combo: Combo, s: EngineState): number {
  const rules = rulesFor(combo), fives = combo.dist.id === 'box' ? s.luck.box.filter(u => u.rarity === 5) : [];
  const featured = fives.filter(u => rules.featuredFive.includes(u)).length;
  if (fives.length && !featured) return 0;
  if (fives.length && featured === fives.length) return 1;
  return rateUpOdds(s.luck, rules);
}

export function oddsNow(combo: Combo, s: EngineState): number {
  // The next capsule of a preview machine is already drawn, and every tenth tile pays a 5★.
  if (combo.dist.id === 'preview' && s.queue.length) return s.queue[0].result.rarity === 5 ? 1 : 0;
  if (combo.dist.id === 'sugoroku' && s.luck.tile % 10 === 9) return 1;
  if (fivesOut(combo, s)) return 0;
  const rules = rulesFor(combo), { box } = s.luck;
  return fiveOdds(s.luck, rules, combo.dist.id === 'box' && box.length ? box.filter(u => u.rarity === 5).length / box.length : rules.five);
}

/** What this machine does, and how things stand, in short lines. */
export function status(combo: Combo, s: EngineState): [string, string] {
  const [does, stands] = basics(combo, s), { spark } = rulesFor(combo);
  if (!spark || !s.sparkPick) return [does, stands];
  const name = getUnit(s.sparkPick)!.name, left = spark - s.spark;
  return [does, `${stands} ${left > 0 ? `${turns(left)} more and ${name} is yours.` : `${name} is yours to take.`}`];
}
function basics(combo: Combo, s: EngineState): [string, string] {
  const rules = rulesFor(combo), { luck } = s;
  const pity = Math.max(1, rules.hardPity - luck.sinceFive);
  const net = rules.hardPity ? (pity === 1 ? 'The next turn is a 5★.' : `A 5★ is certain within ${turns(pity)}.`)
    : rules.spark ? (s.sparkPick ? 'Every turn counts towards your spark.' : `${num(rules.spark)} turns buy the 5★ you want.`)
    : rules.floor ? 'Every ten turns hold a 4★ or better.' : 'No safety net.';
  switch (combo.dist.id) {
    case 'box': return ['90 capsules. Nothing goes back in.', luck.box.length ? `${luck.box.length} ${luck.box.length === 1 ? 'is' : 'are'} left.` : 'It is empty. The next turn opens a new box.'];
    case 'step_up': return ['Five tens, each with a better promise.', `Next ten: ${STEPS[s.step].name.toLowerCase()}.`];
    case 'preview': return ['You see the next three before you pay.', net];
    case 'sugoroku': { const to = 10 - (luck.tile % 10); return ['One tile per turn. Every tenth pays a 5★.', `You are on tile ${luck.tile} of ${TRACK_LENGTH}, ${to} from the next one.`]; }
    case 'wishlist': return ['Every 5★ is one of the toys you chose.', s.wishlist.length ? `${s.wishlist.length} of ${WISHLIST_MAX} chosen. ${net}` : 'You have not chosen any yet.'];
    default: return [`A 5★ is a ${pct(rules.five)} chance.`, net];
  }
}

/** The short version of the numbers, for the wall. */
export function nerdRows(combo: Combo, s: EngineState): [string, string][] {
  const rules = rulesFor(combo), { luck } = s;
  const rows: [string, string][] = [['5★ on this turn', pct(oddsNow(combo, s))]];
  if (rules.hardPity && !fivesOut(combo, s)) rows.push(['Certain 5★ within', turns(Math.max(1, rules.hardPity - luck.sinceFive))]);
  if (rules.spark) rows.push(['Spark', `${num(s.spark)} of ${rules.spark}`]);
  if (rules.shards) rows.push(['Shards', `${num(s.shards)} of ${SHARDS_PER_CRAFT}`]);
  if (rules.floor && !onlyThrees(combo, s) && rows.length < 3) rows.push(['4★ or better within', turns(Math.max(1, 10 - luck.sinceFour))]);
  rows.push(['Average wait for a 5★', `${num(measuredFor(combo.slug).average)} turns`]);
  return rows;
}

/** The 5★ that a full spark pays out right now. */
export const sparkReady = (combo: Combo, s: EngineState) => { const { spark } = rulesFor(combo); return spark > 0 && s.spark >= spark && s.sparkPick ? getUnit(s.sparkPick)! : null; };

/** Something only the visitor can decide, if there is anything. */
export function waiting(combo: Combo, s: EngineState): string | null {
  const rules = rulesFor(combo);
  if (combo.dist.id === 'wishlist' && s.wishlist.length < WISHLIST_MAX) return s.wishlist.length ? 'Choose more toys' : 'Choose your toys';
  if (rules.shards && s.shards >= SHARDS_PER_CRAFT) return 'Make a 5★ from shards';
  if (rules.spark && !s.sparkPick) return 'Choose your spark';
  return null;
}
