import type { Combo } from '../data/primitives';
import { fiveStars, fourStars, threeStars, type Rarity, type Unit } from '../data/roster';
import { RNG } from './rng';
import { buildBox, choicesFor, rulesFor, type Rules } from './rules';
import {
  createInitialState, PREVIEW_SIZE, PULL_COST, SHARDS_PER_CRAFT, STEPS, TRACK_LENGTH, WISHLIST_MAX,
  type EngineState, type Luck, type PullResult,
} from './types';

interface Extra {
  floor?: 4 | 5;
  fiveRate?: number;
}

const SOFT_PITY_TOP = 0.32;
const RADIANCE_STEP = 0.1;
const RADIANCE_MAX = 0.9;

/** Odds of a 5★ on the next turn, ignoring floors. */
export function fiveOdds(luck: Luck, rules: Rules, base = rules.five): number {
  if (rules.hardPity && luck.sinceFive + 1 >= rules.hardPity) return 1;
  if (!rules.softPity || luck.sinceFive < rules.softPity) return base;
  const progress = (luck.sinceFive - rules.softPity + 1) / (rules.hardPity - rules.softPity);
  return base + (SOFT_PITY_TOP - base) * Math.min(1, progress);
}

export function rateUpOdds(luck: Luck, rules: Rules): number {
  if (!rules.rateUp) return 0;
  if (luck.carryOver) return 1;
  return rules.adaptive ? Math.min(RADIANCE_MAX, rules.rateUp + luck.lossStreak * RADIANCE_STEP) : rules.rateUp;
}

/** Roll one capsule and move the luck counters on. Touches nothing else. */
function roll(rng: RNG, luck: Luck, combo: Combo, wishlist: string[], extra: Extra = {}): PullResult {
  const rules = rulesFor(combo);
  const isBox = combo.dist.id === 'box';
  const flags: Partial<PullResult> = {};
  let floor: 3 | 4 | 5 = 3;

  if (extra.floor) { floor = extra.floor; }
  let tileFloor: 3 | 4 | 5 = 3;
  if (combo.dist.id === 'sugoroku') {
    luck.tile = (luck.tile + 1) % TRACK_LENGTH;
    flags.tile = luck.tile;
    tileFloor = luck.tile % 10 === 0 ? 5 : luck.tile % 5 === 0 ? 4 : 3;
  }
  if (isBox && luck.box.length === 0) luck.box = buildBox(combo);

  const has = (r: Rarity) => !isBox || luck.box.some(u => u.rarity === r);
  const base = isBox
    ? luck.box.filter(u => u.rarity === 5).length / luck.box.length
    : rules.five * (extra.fiveRate ?? 1);
  const four = isBox ? luck.box.filter(u => u.rarity === 4).length / luck.box.length : rules.four;
  const odds = has(5) ? fiveOdds(luck, rules, base) : 0;
  const r = rng.next();

  let rarity: Rarity = r < odds ? 5 : r < odds + four ? 4 : 3;
  if (rarity === 5 && odds > base) {
    if (odds === 1) flags.hardPity = true;
    else flags.softPity = true;
  }
  if (rarity === 3 && rules.floor && luck.sinceFour >= 9 && (has(4) || has(5))) {
    rarity = has(4) ? 4 : 5;
    flags.batchFloor = true;
  }
  if (tileFloor > rarity) {
    rarity = tileFloor as Rarity;
    flags.tilePrize = true;
    delete flags.batchFloor;
  }
  if (floor > rarity) {
    rarity = floor as Rarity;
    flags.stepFloor = true;
    delete flags.batchFloor;
  }
  // A box can run out of a rarity before it runs out of capsules.
  if (!has(rarity)) rarity = ([3, 4, 5] as Rarity[]).find(has)!;

  let unit: Unit;
  if (rarity === 5) {
    const pool = isBox ? luck.box.filter(u => u.rarity === 5) : fiveStars;
    unit = pickFive(rng, luck, combo, rules, pool, wishlist, flags);
    luck.sinceFive = 0;
    luck.sinceFour = 0;
  } else {
    const pool = isBox ? luck.box.filter(u => u.rarity === rarity) : rarity === 4 ? fourStars : threeStars;
    const favourites = rarity === 4 ? pool.filter(u => rules.featuredFour.includes(u)) : [];
    unit = !isBox && favourites.length > 0 && rng.chance(0.5) ? rng.pick(favourites) : rng.pick(pool);
    luck.sinceFive += 1;
    luck.sinceFour = rarity === 4 ? 0 : luck.sinceFour + 1;
  }
  if (isBox) luck.box.splice(luck.box.findIndex(u => u.id === unit.id), 1);
  return { unit, rarity, ...flags };
}

function pickFive(
  rng: RNG, luck: Luck, combo: Combo, rules: Rules, pool: Unit[], wishlist: string[], flags: Partial<PullResult>,
): Unit {
  if (combo.dist.id === 'wishlist' && wishlist.length > 0) {
    flags.wishlistHit = true;
    return rng.pick(pool.filter(u => wishlist.includes(u.id)));
  }
  const featured = pool.filter(u => rules.featuredFive.includes(u));
  const others = pool.filter(u => !rules.featuredFive.includes(u));
  if (featured.length === 0) return rng.pick(pool);
  // The featured prize of a track is always the featured toy.
  if (flags.tilePrize || flags.stepFloor) return rng.pick(featured);
  if (rules.rateUp) {
    if (luck.carryOver) {
      // Winning by carry-over keeps the losing streak: only a won coin flip ends it.
      luck.carryOver = false;
      flags.carryOverConsumed = true;
      flags.rateUpHit = true;
      return rng.pick(featured);
    }
    if (others.length === 0 || rng.chance(rateUpOdds(luck, rules))) {
      luck.lossStreak = 0;
      flags.rateUpHit = true;
      return rng.pick(featured);
    }
    luck.carryOver = true;
    luck.lossStreak += 1;
    flags.rateUpLoss = true;
    return rng.pick(others);
  }
  return !isBoxCombo(combo) && rng.chance(0.5) ? rng.pick(featured) : rng.pick(pool);
}

const isBoxCombo = (combo: Combo) => combo.dist.id === 'box';
const copyLuck = (l: Luck): Luck => ({ ...l, box: l.box.slice() });

const SHARD_VALUE: Record<Rarity, number> = { 3: 1, 4: 3, 5: 25 };

function collect(state: EngineState, combo: Combo, result: PullResult): PullResult {
  const rules = rulesFor(combo);
  const id = result.unit.id;
  if (rules.shards && state.owned[id] && !result.shardCraft) {
    result.shards = SHARD_VALUE[result.rarity];
    state.shards += result.shards;
  }
  state.owned[id] = (state.owned[id] ?? 0) + 1;
  if (result.rarity === 5) state.fives += 1;
  if (rules.featuredFive.includes(result.unit)) state.featured += 1;
  state.history.push(result);
  return result;
}

/** Keep the next capsules of a preview machine lined up. */
export function fillPreview(rng: RNG, state: EngineState, combo: Combo): void {
  if (combo.dist.id !== 'preview') return;
  while (state.queue.length < PREVIEW_SIZE) {
    const result = roll(rng, state.ahead, combo, state.wishlist);
    state.queue.push({ result, after: copyLuck(state.ahead) });
  }
}

export function newState(rng: RNG, combo: Combo): EngineState {
  const state = createInitialState(combo);
  if (isBoxCombo(combo)) state.luck.box = buildBox(combo);
  fillPreview(rng, state, combo);
  return state;
}

/** What a batch costs. On a step-up machine the current step sets the price of ten. */
export function priceOf(state: EngineState, combo: Combo, count: number): number {
  const full = PULL_COST * count;
  return combo.dist.id === 'step_up' && count === 10 ? full * STEPS[state.step].price : full;
}

/** Tickets go first, then coins, then paid coins. */
export function canAfford(state: EngineState, combo: Combo, count: number): boolean {
  const rate = priceOf(state, combo, count) / count;
  const byTicket = Math.min(state.tickets, count);
  return state.coins + state.paid >= rate * (count - byTicket);
}

function pay(state: EngineState, combo: Combo, count: number): boolean {
  if (!canAfford(state, combo, count)) return false;
  const rate = priceOf(state, combo, count) / count;
  const byTicket = Math.min(state.tickets, count);
  const due = rate * (count - byTicket);
  const fromCoins = Math.min(state.coins, due);
  state.tickets -= byTicket;
  state.coins -= fromCoins;
  state.paid -= due - fromCoins;
  state.spent += rate * count;
  return true;
}

/** Pay for and take `count` capsules. Returns nothing when there is not enough money. */
export function pull(rng: RNG, state: EngineState, combo: Combo, count: number): PullResult[] {
  if (!pay(state, combo, count)) return [];
  const step = combo.dist.id === 'step_up' && count === 10 ? STEPS[state.step] : null;
  const results: PullResult[] = [];
  let best = 3;
  for (let i = 0; i < count; i++) {
    let result: PullResult;
    if (combo.dist.id === 'preview') {
      fillPreview(rng, state, combo);
      const next = state.queue.shift()!;
      result = next.result;
      state.luck = next.after;
    } else {
      // A step promises one good capsule per ten, so only the last one is forced.
      const owed = step?.floor && best < step.floor && i === count - 1;
      result = roll(rng, state.luck, combo, state.wishlist, {
        floor: owed ? step.floor : undefined,
        fiveRate: step?.fiveRate,
      });
    }
    best = Math.max(best, result.rarity);
    state.turns += 1;
    if (rulesFor(combo).spark) state.spark += 1;
    results.push(collect(state, combo, result));
  }
  if (step) state.step = (state.step + 1) % STEPS.length;
  fillPreview(rng, state, combo);
  return results;
}

export function redeemSpark(state: EngineState, combo: Combo, unitId: string): PullResult | null {
  const { spark } = rulesFor(combo);
  const unit = fiveStars.find(u => u.id === unitId);
  if (!spark || state.spark < spark || !unit) return null;
  state.spark -= spark;
  return collect(state, combo, { unit, rarity: 5, sparkRedeemed: true });
}

/** Say which 5★ the spark is for. Choosing it again takes the choice back. */
export function pickSpark(state: EngineState, id: string): void {
  state.sparkPick = state.sparkPick === id ? null : id;
}

export function craft(state: EngineState, combo: Combo, unitId: string): PullResult | null {
  const unit = choicesFor(combo, state.wishlist).find(u => u.id === unitId);
  if (!rulesFor(combo).shards || state.shards < SHARDS_PER_CRAFT || !unit) return null;
  state.shards -= SHARDS_PER_CRAFT;
  return collect(state, combo, { unit, rarity: 5, shardCraft: true });
}

export function toggleWish(state: EngineState, id: string): void {
  if (state.wishlist.includes(id)) state.wishlist = state.wishlist.filter(w => w !== id);
  else if (state.wishlist.length < WISHLIST_MAX) state.wishlist = [...state.wishlist, id];
}

export function addMoney(state: EngineState, combo: Combo): void {
  if (combo.currency.id === 'tickets') state.tickets += 50;
  else if (combo.currency.id === 'dual') state.paid += 16000;
  else state.coins += 16000;
}

export function refillBox(state: EngineState, combo: Combo): void {
  if (isBoxCombo(combo)) state.luck.box = buildBox(combo);
}

/** A copy that can be played on without touching the original. */
export function cloneState(s: EngineState): EngineState {
  return {
    ...s,
    luck: copyLuck(s.luck), ahead: copyLuck(s.ahead),
    wishlist: s.wishlist.slice(), queue: s.queue.slice(), owned: { ...s.owned }, history: s.history.slice(),
  };
}

export interface Measure {
  /** Average turns per 5★. */
  average: number;
  /** Nine waits out of ten are over by this turn. */
  ninety: number;
}

/** Play the machine many times in batches of ten and report how it treats people. */
export function measure(combo: Combo, turns = 200000, seed = 7): Measure {
  const rng = new RNG(seed);
  const state = newState(rng, combo);
  state.coins = Infinity;
  state.tickets = 0;
  const waits: number[] = [];
  let wait = 0;
  for (let i = 0; i < turns; i += 10) {
    for (const r of pull(rng, state, combo, 10)) {
      wait += 1;
      if (r.rarity === 5) { waits.push(wait); wait = 0; }
    }
    state.history.length = 0;
  }
  waits.sort((a, b) => a - b);
  return { average: Math.round(turns / waits.length), ninety: waits[Math.floor(waits.length * 0.9)] };
}
