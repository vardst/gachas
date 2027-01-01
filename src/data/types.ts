// Type taxonomy: classifies each combo into one of ~50 "types".
// Named flavors get dedicated types; everything else buckets by (dist × guarantee-family).

import type { Combo, GuaranteeId, DistId } from './primitives';
import { combos } from './primitives';

export type GuaranteeFamily = 'pure' | 'batch' | 'pity' | 'spark' | 'shards' | 'full';

export function guaranteeFamily(gid: GuaranteeId): GuaranteeFamily {
  if (gid === 'pure') return 'pure';
  if (gid === 'batch') return 'batch';
  if (gid === 'full_suite') return 'full';
  if (['hard', 'soft', 'pity_5050', 'pity_7030', 'radiance'].includes(gid)) return 'pity';
  if (['spark_only', 'spark_pity'].includes(gid)) return 'spark';
  return 'shards';
}

export interface GachaType {
  key: string;
  title: string;
  /** The same name, set in two lines for the card on the machine. */
  sign: [string, string];
  subtitle: string;
  flavor: string;
  category: 'named' | 'generic';
  mechanicFocus: 'pity' | 'spark' | 'shards' | 'pure' | 'batch' | 'full' | 'box' | 'preview' | 'sugoroku' | 'wishlist' | 'step_up';
}

// Machines named after a real game or format.
export const NAMED_TYPES: Record<string, GachaType> = {
  'hoyoverse-standard': {
    key: 'hoyoverse-standard',
    title: 'HoYoverse Standard',
    sign: ['HoYoverse', 'Standard'],
    subtitle: 'Flat rates · Limited banner · 50/50 + carry-over',
    flavor: 'The pattern of Honkai: Star Rail, Zenless Zone Zero and Genshin before 5.0. A 5★ is a coin flip between the featured toy and any other. Lose the flip and the next 5★ is the featured one for certain.',
    category: 'named',
    mechanicFocus: 'pity',
  },
  'genshin-radiance': {
    key: 'genshin-radiance',
    title: 'Genshin 5.0+',
    sign: ['Genshin 5.0+', 'Capturing Radiance'],
    subtitle: 'Flat rates · Limited · Adaptive 55/45 + carry-over',
    flavor: 'Genshin from version 5.0 on. The flip starts at 55%, and each flip you lose in a row adds 10% to the next one. Losing still makes the next 5★ the featured one.',
    category: 'named',
    mechanicFocus: 'pity',
  },
  'granblue-classic': {
    key: 'granblue-classic',
    title: 'Granblue Classic',
    sign: ['Granblue', 'Classic'],
    subtitle: 'Flat rates · Permanent pool · Spark only',
    flavor: 'Granblue Fantasy and Nikke. The odds never improve, but after 300 turns you simply take the toy you want.',
    category: 'named',
    mechanicFocus: 'spark',
  },
  'arknights-limited': {
    key: 'arknights-limited',
    title: 'Arknights Limited',
    sign: ['Arknights', 'Limited'],
    subtitle: 'Flat rates · Limited · Soft+Hard pity + Spark',
    flavor: 'Two ceilings at once: pity makes a 5★ certain by turn 90, and 300 turns buy the limited toy outright.',
    category: 'named',
    mechanicFocus: 'spark',
  },
  'anniversary-megabanner': {
    key: 'anniversary-megabanner',
    title: 'Anniversary Megabanner',
    sign: ['Anniversary', 'Megabanner'],
    subtitle: 'Flat rates · Festival · Full suite of guarantees',
    flavor: 'The once-a-year party. Odds are doubled, and pity, rate-up, carry-over, spark and shards are all switched on.',
    category: 'named',
    mechanicFocus: 'full',
  },
  'dragalia-box': {
    key: 'dragalia-box',
    title: 'Dragalia Box',
    sign: ['Dragalia', 'Box'],
    subtitle: 'Box draw · Finite pool · 10× batch floor',
    flavor: 'Named after the late Dragalia Lost. There are 90 capsules in the box and nothing goes back in, so 90 turns get you everything.',
    category: 'named',
    mechanicFocus: 'box',
  },
  'festival-box': {
    key: 'festival-box',
    title: 'Festival Box',
    sign: ['Festival', 'Box'],
    subtitle: 'Box · Festival banner · Anniversary-scale',
    flavor: 'A box for a festival: still 90 capsules, but with six 5★ toys instead of three, and two of them are featured.',
    category: 'named',
    mechanicFocus: 'box',
  },
  'sekai-step-up': {
    key: 'sekai-step-up',
    title: 'Sekai Step-Up',
    sign: ['Sekai', 'Step-Up'],
    subtitle: 'Step-up cycles · Limited · Spark + Pity',
    flavor: 'The Project Sekai hook. Five tens in a row, each with a better promise, ending in a certain featured 5★. Spark and pity run underneath.',
    category: 'named',
    mechanicFocus: 'step_up',
  },
  'festival-step-up': {
    key: 'festival-step-up',
    title: 'Festival Step-Up',
    sign: ['Festival', 'Step-Up'],
    subtitle: 'Step-up · Festival banner',
    flavor: 'The same five steps on a festival banner, so the normal odds are doubled as well.',
    category: 'named',
    mechanicFocus: 'step_up',
  },
  'solo-leveling-model': {
    key: 'solo-leveling-model',
    title: 'Solo Leveling Wishlist',
    sign: ['Solo Leveling', 'Wishlist'],
    subtitle: 'Wishlist · Limited · Spark + Pity',
    flavor: 'Solo Leveling: Arise. You choose up to three 5★ toys and every 5★ is one of them, with pity and spark on top.',
    category: 'named',
    mechanicFocus: 'wishlist',
  },
  'transparent-reveal': {
    key: 'transparent-reveal',
    title: 'Transparent Reveal',
    sign: ['Transparent', 'Reveal'],
    subtitle: 'Preview · Limited · Soft+Hard pity',
    flavor: 'The next three capsules sit in the window. Nothing is a surprise, which regulators like and revenue usually does not.',
    category: 'named',
    mechanicFocus: 'preview',
  },
  'sugoroku-track': {
    key: 'sugoroku-track',
    title: 'Sugoroku Track',
    sign: ['Sugoroku', 'Track'],
    subtitle: 'Board-advancement gacha · Event-scale',
    flavor: 'Each turn moves the pawn one tile along a 40-tile track. Every fifth tile pays at least a 4★ and every tenth a 5★.',
    category: 'named',
    mechanicFocus: 'sugoroku',
  },
};

/** Classify a combo into a type key. */
export function classifyCombo(combo: Combo): string {
  const { dist, banner, guarantee } = combo;

  // Named matches (order matters: more specific first).
  if (dist.id === 'flat' && banner.id === 'limited' && guarantee.id === 'pity_5050') return 'hoyoverse-standard';
  if (dist.id === 'flat' && banner.id === 'limited' && guarantee.id === 'radiance') return 'genshin-radiance';
  if (dist.id === 'flat' && banner.id === 'standard' && guarantee.id === 'spark_only') return 'granblue-classic';
  if (dist.id === 'flat' && banner.id === 'limited' && guarantee.id === 'spark_pity') return 'arknights-limited';
  if (dist.id === 'flat' && banner.id === 'fes' && guarantee.id === 'full_suite') return 'anniversary-megabanner';
  if (dist.id === 'box' && banner.id === 'standard' && guarantee.id === 'batch') return 'dragalia-box';
  if (dist.id === 'box' && banner.id === 'fes') return 'festival-box';
  if (dist.id === 'step_up' && banner.id === 'limited' && guarantee.id === 'spark_pity') return 'sekai-step-up';
  if (dist.id === 'step_up' && banner.id === 'fes') return 'festival-step-up';
  if (dist.id === 'wishlist' && banner.id === 'limited' && guarantee.id === 'spark_pity') return 'solo-leveling-model';
  if (dist.id === 'preview' && banner.id === 'limited') return 'transparent-reveal';
  if (dist.id === 'sugoroku') return 'sugoroku-track';

  // Generic bucket: distribution × guarantee family.
  const family = guaranteeFamily(guarantee.id);
  return `${dist.id}-${family}`;
}

const DIST_LABEL: Record<DistId, string> = {
  flat: 'Flat', step_up: 'Step-Up', box: 'Box', preview: 'Preview', sugoroku: 'Sugoroku', wishlist: 'Wishlist',
};
const FAMILY_LABEL: Record<GuaranteeFamily, string> = {
  pure: 'Pure luck', batch: 'Tenth-turn floor', pity: 'Pity', spark: 'Spark', shards: 'Shards', full: 'Everything',
};
const DIST_TEXT: Record<DistId, string> = {
  flat: 'Every turn is a fresh roll at the same odds.',
  step_up: 'Tens come in a cycle of five steps, and the later steps promise more.',
  box: 'There are 90 capsules in the box and nothing goes back in, so every turn changes the odds.',
  preview: 'The next three capsules sit in the window, so you know what you are paying for.',
  sugoroku: 'Each turn moves a pawn along a track of prizes.',
  wishlist: 'You choose up to three 5★ toys, and every 5★ is one of them.',
};
const FAMILY_TEXT: Record<GuaranteeFamily, string> = {
  pure: 'There is no safety net of any kind.',
  batch: 'The only promise is a 4★ or better at least every tenth turn.',
  pity: 'The longer you go without a 5★, the closer a certain one gets.',
  spark: 'Every turn also counts towards a 5★ of your choice.',
  shards: 'Duplicates melt into shards, and enough shards make a 5★ of your choice.',
  full: 'Pity, a rate-up with carry-over, spark and shards all run at once.',
};

/** Build the full type registry for generic buckets. */
export function buildGenericTypes(): Record<string, GachaType> {
  const byKey: Record<string, { combos: Combo[]; banners: Set<string> }> = {};
  for (const combo of combos) {
    const key = classifyCombo(combo);
    if (NAMED_TYPES[key]) continue;
    if (!byKey[key]) byKey[key] = { combos: [], banners: new Set() };
    byKey[key].combos.push(combo);
    byKey[key].banners.add(combo.banner.name);
  }
  const out: Record<string, GachaType> = {};
  for (const [key, { banners }] of Object.entries(byKey)) {
    const [distId, familyId] = key.split('-') as [DistId, GuaranteeFamily];
    const focus = focusForGeneric(distId, familyId);
    out[key] = {
      key,
      title: `${DIST_LABEL[distId]} · ${FAMILY_LABEL[familyId]}`,
      sign: [DIST_LABEL[distId], FAMILY_LABEL[familyId]],
      subtitle: [...banners].join(', '),
      flavor: `${DIST_TEXT[distId]} ${FAMILY_TEXT[familyId]}`,
      category: 'generic',
      mechanicFocus: focus,
    };
  }
  return out;
}

function focusForGeneric(dist: DistId, family: GuaranteeFamily): GachaType['mechanicFocus'] {
  if (dist === 'box') return 'box';
  if (dist === 'preview') return 'preview';
  if (dist === 'sugoroku') return 'sugoroku';
  if (dist === 'wishlist') return 'wishlist';
  if (dist === 'step_up') return 'step_up';
  if (family === 'full') return 'full';
  if (family === 'pure') return 'pure';
  if (family === 'batch') return 'batch';
  if (family === 'pity') return 'pity';
  if (family === 'spark') return 'spark';
  return 'shards';
}

export const GENERIC_TYPES = buildGenericTypes();

export const ALL_TYPES: Record<string, GachaType> = { ...NAMED_TYPES, ...GENERIC_TYPES };

/** For a type key, return all combos belonging to it. */
export function combosForType(typeKey: string): Combo[] {
  return combos.filter(c => classifyCombo(c) === typeKey);
}

/** For a slug, return its type + all sibling variants. */
export function typeForSlug(slug: string): { type: GachaType; variants: Combo[] } | null {
  const combo = combos.find(c => c.slug === slug);
  if (!combo) return null;
  const key = classifyCombo(combo);
  const type = ALL_TYPES[key];
  if (!type) return null;
  return { type, variants: combosForType(key) };
}
