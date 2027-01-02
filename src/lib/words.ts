import type { Combo, DistId, GuaranteeId } from '../data/primitives';
import { combos } from '../data/primitives';
import { ALL_TYPES, classifyCombo } from '../data/types';
import type { PullResult } from '../engine/types';
import measuredJson from '../data/measured.json';

const measured = measuredJson as unknown as Record<string, [number, number]>;
export function measuredFor(slug: string): { average: number; ninety: number } {
  const [average, ninety] = measured[slug];
  return { average, ninety };
}

export const MECHANICS: { id: DistId; name: string; text: string }[] = [
  { id: 'flat', name: 'Flat', text: 'The odds stay the same on every turn. What differs is the safety net.' },
  { id: 'step_up', name: 'Step-up', text: 'Five tens in a row, each with a better promise than the last.' },
  { id: 'box', name: 'Box', text: '90 capsules, and nothing goes back in. Empty it and you have everything.' },
  { id: 'wishlist', name: 'Wishlist', text: 'Put three toys on the stands. Every 5★ is one of them.' },
  { id: 'preview', name: 'Preview', text: 'The next three capsules sit in the window before you pay.' },
  { id: 'sugoroku', name: 'Track', text: 'A pawn walks a board of prizes, one tile per turn.' },
];

export const NET_NAMES: Record<GuaranteeId, string> = {
  pure: 'None', batch: 'Tenth-turn floor', hard: 'Hard pity', soft: 'Soft and hard pity',
  pity_5050: 'Pity, 50/50', pity_7030: 'Pity, 70/30', radiance: 'Pity, Capturing Radiance',
  spark_only: 'Spark', spark_pity: 'Spark and pity', shards: 'Shards', shards_pity: 'Shards and pity', full_suite: 'Everything',
};

export const typeOf = (combo: Combo) => ALL_TYPES[classifyCombo(combo)];
export const machineImage = (key: string) => `${import.meta.env.BASE_URL}machines/${key}.webp`;
export const figureFile = (id: string, kind: 'bin' | 'webp') => `${import.meta.env.BASE_URL}figures/${id}.${kind}`;

/** The same machine with one setting changed, or the closest one that exists. */
export function variant(combo: Combo, want: { banner?: string; guarantee?: string; currency?: string }): Combo {
  const same = combos.filter(c => c.dist.id === combo.dist.id);
  const fits = same.filter(c =>
    (!want.banner || c.banner.id === want.banner)
    && (!want.guarantee || c.guarantee.id === want.guarantee)
    && (!want.currency || c.currency.id === want.currency));
  const score = (c: Combo) => (c.banner.id === combo.banner.id ? 2 : 0) + (c.guarantee.id === combo.guarantee.id ? 4 : 0) + (c.currency.id === combo.currency.id ? 1 : 0);
  return fits.reduce((best, c) => (score(c) > score(best) ? c : best), fits[0]);
}

/** Why this capsule came out. */
export function reason(r: PullResult): string {
  if (r.sparkRedeemed) return 'bought with spark';
  if (r.shardCraft) return 'made from shards';
  if (r.carryOverConsumed) return 'featured, owed from last time';
  if (r.rateUpHit) return 'featured, won the flip';
  if (r.rateUpLoss) return 'lost the flip, the next one is featured';
  if (r.stepFloor) return 'promised by this step';
  if (r.tilePrize) return `prize of tile ${r.tile || 40}`;
  if (r.wishlistHit) return 'from your wishlist';
  if (r.hardPity) return 'hard pity';
  if (r.softPity) return 'helped by soft pity';
  if (r.batchFloor) return 'tenth-turn floor';
  if (r.shards) return `duplicate, ${r.shards} ${r.shards === 1 ? 'shard' : 'shards'}`;
  return '';
}
export const num = (n: number) => n.toLocaleString('en-US');
export const pct = (p: number) => `${+(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
