import type { Combo } from '../data/primitives';
import type { Rarity, Unit } from '../data/roster';

/** Why a turn came out the way it did. Every flag is true only when that rule really decided the turn. */
export interface PullResult {
  unit: Unit;
  rarity: Rarity;
  hardPity?: boolean;
  softPity?: boolean;
  batchFloor?: boolean;
  stepFloor?: boolean;
  tile?: number;
  tilePrize?: boolean;
  rateUpHit?: boolean;
  rateUpLoss?: boolean;
  carryOverConsumed?: boolean;
  wishlistHit?: boolean;
  sparkRedeemed?: boolean;
  shardCraft?: boolean;
  /** Shards this turn paid out for a duplicate. */
  shards?: number;
}

/** The counters that decide the next roll. */
export interface Luck {
  sinceFive: number;
  sinceFour: number;
  carryOver: boolean;
  lossStreak: number;
  tile: number;
  box: Unit[];
}

export interface QueuedPull {
  result: PullResult;
  /** Counters as they stand once this capsule has been taken. */
  after: Luck;
}

export interface EngineState {
  luck: Luck;
  coins: number;
  paid: number;
  tickets: number;
  /** Coins and paid coins spent; tickets are counted at the price of a turn. */
  spent: number;
  step: number;
  spark: number;
  /** The 5★ that the spark is being saved for. */
  sparkPick: string | null;
  shards: number;
  wishlist: string[];
  queue: QueuedPull[];
  /** Counters after the last queued capsule (preview machines only). */
  ahead: Luck;
  owned: Record<string, number>;
  history: PullResult[];
  turns: number;
  fives: number;
  featured: number;
}

export const PULL_COST = 160;
export const PREVIEW_SIZE = 3;
export const TRACK_LENGTH = 40;
export const SHARDS_PER_CRAFT = 80;
export const WISHLIST_MAX = 3;
export const START_COINS = 16000;
export const START_TICKETS = 50;

export interface Step {
  name: string;
  /** Share of the normal price. */
  price: number;
  fiveRate: number;
  floor?: 4 | 5;
}

/** A step is one batch of ten turns. */
export const STEPS: Step[] = [
  { name: 'Half price', price: 0.5, fiveRate: 1 },
  { name: 'Normal', price: 1, fiveRate: 1 },
  { name: '4★ or better', price: 1, fiveRate: 1, floor: 4 },
  { name: 'Double 5★ odds', price: 1, fiveRate: 2 },
  { name: '5★ for sure', price: 1, fiveRate: 1, floor: 5 },
];

export function createLuck(): Luck {
  return { sinceFive: 0, sinceFour: 0, carryOver: false, lossStreak: 0, tile: 0, box: [] };
}

export function createInitialState(combo: Combo): EngineState {
  return {
    luck: createLuck(),
    ahead: createLuck(),
    coins: START_COINS,
    paid: 0,
    tickets: combo.currency.id === 'tickets' ? START_TICKETS : 0,
    spent: 0,
    step: 0,
    spark: 0,
    sparkPick: null,
    shards: 0,
    wishlist: [],
    queue: [],
    owned: {},
    history: [],
    turns: 0,
    fives: 0,
    featured: 0,
  };
}
