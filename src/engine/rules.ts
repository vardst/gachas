import type { Combo } from '../data/primitives';
import {
  featuredFor, fiveStars, fourStars, threeStars,
  FIVE_STAR_RATE, FOUR_STAR_RATE, type Unit,
} from '../data/roster';

export const BOX_SIZE = 90;

export interface Rules {
  five: number;
  four: number;
  /** Every tenth turn without a 4★ gives one. */
  floor: boolean;
  /** Turn on which a 5★ is certain, or 0. */
  hardPity: number;
  /** Turns without a 5★ after which the odds start to climb, or 0. */
  softPity: number;
  /** Chance that a 5★ is a featured one, when the machine has a rate-up rule. */
  rateUp: number;
  adaptive: boolean;
  /** Turns per spark, or 0. */
  spark: number;
  shards: boolean;
  featuredFive: Unit[];
  featuredFour: Unit[];
}

const cache = new WeakMap<Combo, Rules>();

export function rulesFor(combo: Combo): Rules {
  let rules = cache.get(combo);
  if (!rules) { rules = readRules(combo); cache.set(combo, rules); }
  return rules;
}

function readRules(combo: Combo): Rules {
  const g = combo.guarantee.id;
  const fes = combo.banner.id === 'fes';
  const box = combo.dist.id === 'box';
  const weapon = combo.banner.id === 'weapon';
  const featured = featuredFor(combo.banner.id);
  const hard = ['hard', 'soft', 'pity_5050', 'pity_7030', 'radiance', 'spark_pity', 'shards_pity', 'full_suite'].includes(g);
  const soft = hard && g !== 'hard';
  // A box holds 90 capsules, so a 90-turn pity would never matter there.
  const hardAt = box ? 40 : weapon ? 80 : 90;
  const softAt = box ? 30 : weapon ? 65 : 74;
  const counts = boxCounts(combo);
  return {
    five: box ? counts.five / BOX_SIZE : FIVE_STAR_RATE * (fes ? 2 : 1),
    four: box ? counts.four / BOX_SIZE : FOUR_STAR_RATE * (fes ? 2 : 1),
    floor: g !== 'pure',
    hardPity: hard ? hardAt : 0,
    softPity: soft ? softAt : 0,
    rateUp: featured.five.length === 0 ? 0
      : g === 'pity_5050' ? 0.5
      : g === 'pity_7030' ? 0.7
      : g === 'radiance' || g === 'full_suite' ? 0.55
      : 0,
    adaptive: g === 'radiance' || g === 'full_suite',
    spark: ['spark_only', 'spark_pity', 'full_suite'].includes(g) ? (fes ? 200 : 300) : 0,
    shards: ['shards', 'shards_pity', 'full_suite'].includes(g),
    featuredFive: featured.five,
    featuredFour: featured.four,
  };
}

export function boxCounts(combo: Combo): { five: number; four: number; three: number } {
  const five = combo.banner.id === 'fes' ? 6 : 3;
  const four = combo.banner.id === 'fes' ? 24 : 15;
  return { five, four, three: BOX_SIZE - five - four };
}

/** Featured toys go in first, then the rest of each rarity in turn. */
export function buildBox(combo: Combo): Unit[] {
  const n = boxCounts(combo);
  const { five, four } = featuredFor(combo.banner.id);
  const fill = (first: Unit[], all: Unit[], count: number) => {
    const order = [...first, ...all.filter(u => !first.includes(u))];
    return Array.from({ length: count }, (_, i) => order[i % order.length]);
  };
  return [...fill(five, fiveStars, n.five), ...fill(four, fourStars, n.four), ...fill([], threeStars, n.three)];
}

/** Toys that shards can be made into. A spark buys any 5★. */
export function choicesFor(combo: Combo, wishlist: string[]): Unit[] {
  if (combo.dist.id === 'wishlist' && wishlist.length > 0) return fiveStars.filter(u => wishlist.includes(u.id));
  const featured = featuredFor(combo.banner.id).five;
  return featured.length > 0 ? featured : fiveStars;
}
