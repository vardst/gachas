import { describe, expect, it } from 'vitest';
import { combos, getCombo, type Combo } from '../data/primitives';
import { fiveStars, threeStars } from '../data/roster';
import {
  addMoney, canAfford, craft, fiveOdds, measure, newState, pickSpark, priceOf, pull, redeemSpark, refillBox, toggleWish,
} from './engine';
import measured from '../data/measured.json';
import { featuredOdds, fivesOut, oddsNow, onlyThrees } from '../play/status';
import { RNG } from './rng';
import { BOX_SIZE, boxCounts, choicesFor, rulesFor } from './rules';
import { PULL_COST, SHARDS_PER_CRAFT, START_TICKETS, STEPS, type EngineState, type PullResult } from './types';

const combo = (slug: string): Combo => {
  const c = getCombo(slug);
  if (!c) throw new Error(`no combo ${slug}`);
  return c;
};
function start(c: Combo, seed = 1): { rng: RNG; s: EngineState } {
  const rng = new RNG(seed);
  const s = newState(rng, c);
  s.coins = Infinity;
  s.tickets = 0;
  return { rng, s };
}
function play(c: Combo, turns: number, by = 1, seed = 1): { s: EngineState; all: PullResult[] } {
  const { rng, s } = start(c, seed);
  const all: PullResult[] = [];
  while (all.length < turns) all.push(...pull(rng, s, c, by));
  return { s, all };
}
function longestGap(all: PullResult[], rarity: number): number {
  let gap = 0, max = 0;
  for (const r of all) { gap = r.rarity >= rarity ? 0 : gap + 1; max = Math.max(max, gap); }
  return max;
}

describe('every machine', () => {
  it('keeps its promises over 400 turns', () => {
    for (const c of combos) {
      const rules = rulesFor(c);
      for (const by of [1, 10]) {
        const { s, all } = play(c, 400, by, c.id);
        expect(all.length, c.slug).toBe(400);
        expect(s.turns).toBe(400);
        for (const r of all) expect(r.unit.rarity, c.slug).toBe(r.rarity);
        if (rules.hardPity) expect(longestGap(all, 5), c.slug).toBeLessThan(rules.hardPity + (c.dist.id === 'box' ? 90 : 0));
        else expect(all.some(r => r.hardPity || r.softPity), c.slug).toBe(false);
        if (rules.floor && c.dist.id !== 'box') expect(longestGap(all, 4), c.slug).toBeLessThan(10);
        if (c.guarantee.id === 'pure') expect(all.some(r => r.batchFloor), c.slug).toBe(false);
        expect(Object.values(s.owned).reduce((a, b) => a + b, 0)).toBe(400);
      }
    }
  });
});

describe('odds', () => {
  it('match the printed rate on a machine without safety nets', () => {
    const { all } = play(combo('flat-standard-pure-single'), 200000, 10);
    expect(all.filter(r => r.rarity === 5).length / all.length).toBeCloseTo(0.006, 2.7);
    expect(all.filter(r => r.rarity === 4).length / all.length).toBeCloseTo(0.051, 2.3);
  });
  it('are doubled on a festival banner', () => {
    expect(rulesFor(combo('flat-fes-pure-single')).five).toBe(0.012);
  });
  it('climb during soft pity and reach 1 at hard pity', () => {
    const c = combo('flat-limited-soft-single');
    const rules = rulesFor(c);
    const at = (sinceFive: number) => fiveOdds({ ...newState(new RNG(1), c).luck, sinceFive }, rules);
    expect(at(73)).toBe(0.006);
    expect(at(74)).toBeGreaterThan(0.006);
    expect(at(80)).toBeGreaterThan(at(75));
    expect(at(89)).toBe(1);
  });
  it('do not lose the 5★ chance on a batch-floor turn', () => {
    const c = combo('flat-standard-batch-single');
    let fives = 0;
    const rng = new RNG(3);
    const s = newState(rng, c);
    s.coins = Infinity;
    for (let i = 0; i < 20000; i++) {
      s.luck.sinceFour = 9;
      if (pull(rng, s, c, 1)[0].rarity === 5) fives++;
    }
    expect(fives).toBeGreaterThan(70);
  });
});

describe('the odds on the wall', () => {
  it('are certain when the next turn is', () => {
    for (const slug of ['preview-limited-pure-single', 'sugoroku-limited-pure-single']) {
      const c = combo(slug), { rng, s } = start(c, 5);
      for (let i = 0; i < 2000; i++) {
        const odds = oddsNow(c, s), got = pull(rng, s, c, 1)[0];
        if (odds === 1) expect(got.rarity, slug).toBe(5);
        if (odds === 0) expect(got.rarity, slug).not.toBe(5);
      }
    }
  });
});

describe('what the page says about a box', () => {
  it('never promises a toy that is no longer inside', () => {
    for (const slug of combos.filter(c => c.dist.id === 'box').map(c => c.slug)) {
      const c = combo(slug), rules = rulesFor(c), { rng, s } = start(c, 7);
      for (let i = 0; i < 400; i++) {
        const out = fivesOut(c, s), threes = onlyThrees(c, s), odds = oddsNow(c, s), featured = featuredOdds(c, s);
        const got = pull(rng, s, c, 1)[0];
        if (out) expect(odds, slug).toBe(0);
        if (odds === 1) expect(got.rarity, slug).toBe(5);
        if (odds === 0) expect(got.rarity, slug).not.toBe(5);
        if (threes) expect(got.rarity, slug).toBe(3);
        if (got.rarity === 5 && rules.rateUp && !out) {
          if (featured === 0) expect(rules.featuredFive, slug).not.toContain(got.unit);
          if (featured === 1) expect(rules.featuredFive, slug).toContain(got.unit);
        }
      }
    }
  });
});

describe('rate-up', () => {
  it('always gives the featured toy after a loss', () => {
    for (const slug of ['flat-limited-pity_5050-single', 'flat-limited-pity_7030-single', 'flat-limited-radiance-single']) {
      const fives = play(combo(slug), 30000, 10).all.filter(r => r.rarity === 5);
      fives.forEach((r, i) => { if (r.rateUpLoss) expect(fives[i + 1]?.rateUpHit ?? true).toBe(true); });
    }
  });
  it('wins the flip at about the stated rate', () => {
    const flips = play(combo('flat-limited-pity_7030-single'), 200000, 10).all
      .filter(r => r.rarity === 5 && !r.carryOverConsumed);
    expect(flips.filter(r => r.rateUpHit).length / flips.length).toBeCloseTo(0.7, 1);
  });
  it('radiance really raises the odds after losing in a row', () => {
    const won = (slug: string) => {
      const flips = play(combo(slug), 200000, 10).all.filter(r => r.rarity === 5 && !r.carryOverConsumed);
      return flips.filter(r => r.rateUpHit).length / flips.length;
    };
    expect(won('flat-limited-radiance-single')).toBeGreaterThan(0.58);
  });
});

describe('box', () => {
  const c = combo('box-limited-batch-single');
  it('hands out exactly what is in it, then refills', () => {
    const { all } = play(c, BOX_SIZE, 10);
    const n = boxCounts(c);
    expect(all.filter(r => r.rarity === 5)).toHaveLength(n.five);
    expect(all.filter(r => r.rarity === 4)).toHaveLength(n.four);
    expect(all.filter(r => threeStars.includes(r.unit))).toHaveLength(n.three);
    const { rng, s } = start(c);
    for (let i = 0; i < 9; i++) pull(rng, s, c, 10);
    expect(s.luck.box).toHaveLength(0);
    pull(rng, s, c, 1);
    expect(s.luck.box).toHaveLength(BOX_SIZE - 1);
    refillBox(s, c);
    expect(s.luck.box).toHaveLength(BOX_SIZE);
  });
});

describe('preview', () => {
  it('delivers the capsules it showed, and pity still holds', () => {
    const c = combo('preview-limited-soft-single');
    const { rng, s } = start(c, 9);
    for (let i = 0; i < 300; i++) {
      const shown = s.queue.map(q => q.result.unit.id);
      expect(shown).toHaveLength(3);
      const got = pull(rng, s, c, i % 2 ? 1 : 10).map(r => r.unit.id);
      expect(got.slice(0, 3)).toEqual(shown.slice(0, got.length));
    }
  });
});

describe('step-up', () => {
  it('keeps the promise of each step and its price', () => {
    const c = combo('step_up-limited-pure-single');
    const { rng, s } = start(c, 4);
    for (let i = 0; i < 100; i++) {
      const step = STEPS[i % STEPS.length];
      expect(priceOf(s, c, 10)).toBe(PULL_COST * 10 * step.price);
      const got = pull(rng, s, c, 10);
      if (step.floor) expect(Math.max(...got.map(r => r.rarity))).toBeGreaterThanOrEqual(step.floor);
    }
  });
  it('does not climb on single turns', () => {
    const c = combo('step_up-limited-pure-single');
    const { rng, s } = start(c);
    pull(rng, s, c, 1);
    expect(s.step).toBe(0);
  });
});

describe('track', () => {
  it('pays a featured 5★ on every tenth tile and at least a 4★ on the fives', () => {
    const { all } = play(combo('sugoroku-limited-pure-single'), 200);
    all.forEach((r, i) => {
      if ((i + 1) % 10 === 0) expect(r.rarity).toBe(5);
      else if ((i + 1) % 5 === 0) expect(r.rarity).toBeGreaterThanOrEqual(4);
      if (r.tilePrize && r.rarity === 5) expect(r.unit.id).toBe('aria');
    });
  });
});

describe('wishlist', () => {
  it('turns every 5★ into a chosen toy and takes three at most', () => {
    const c = combo('wishlist-limited-soft-single');
    const { rng, s } = start(c);
    fiveStars.forEach(u => toggleWish(s, u.id));
    expect(s.wishlist).toHaveLength(3);
    toggleWish(s, s.wishlist[0]);
    expect(s.wishlist).toHaveLength(2);
    for (let i = 0; i < 200; i++) {
      for (const r of pull(rng, s, c, 10)) if (r.rarity === 5) expect(s.wishlist).toContain(r.unit.id);
    }
  });
});

describe('spark and shards', () => {
  it('spark trades 300 turns for the toy of your choice', () => {
    const c = combo('flat-standard-spark_only-single');
    const { rng, s } = start(c);
    for (let i = 0; i < 29; i++) pull(rng, s, c, 10);
    expect(redeemSpark(s, c, 'vesper')).toBeNull();
    pull(rng, s, c, 10);
    expect(redeemSpark(s, c, 'vesper')?.unit.id).toBe('vesper');
    expect(s.spark).toBe(0);
    expect(redeemSpark(s, c, 'vesper')).toBeNull();
  });
  it('spark buys any 5★, also on a featured banner, and remembers the choice', () => {
    const c = combo('flat-limited-spark_pity-single');
    const { rng, s } = start(c);
    pickSpark(s, 'tessera');
    for (let i = 0; i < 30; i++) pull(rng, s, c, 10);
    expect(s.sparkPick).toBe('tessera');
    expect(redeemSpark(s, c, 'ion')).toBeNull();
    expect(redeemSpark(s, c, 'tessera')?.unit.id).toBe('tessera');
    pickSpark(s, 'tessera');
    expect(s.sparkPick).toBeNull();
  });
  it('shards only make featured toys on a featured banner', () => {
    expect(choicesFor(combo('flat-fes-shards_pity-single'), []).map(u => u.id)).toEqual(['aria', 'kestrel']);
  });
  it('shards come from duplicates only', () => {
    const c = combo('flat-standard-shards-single');
    const { s, all } = play(c, 1000, 10);
    const seen = new Set<string>();
    let total = 0;
    for (const r of all) {
      expect(Boolean(r.shards)).toBe(seen.has(r.unit.id));
      seen.add(r.unit.id);
      total += r.shards ?? 0;
    }
    expect(s.shards).toBe(total);
    expect(craft(s, c, 'aria')?.unit.id).toBe('aria');
    expect(s.shards).toBe(total - SHARDS_PER_CRAFT);
  });
});

describe('money', () => {
  it('stops at zero and starts again after adding coins', () => {
    const c = combo('flat-standard-pure-single');
    const rng = new RNG(1);
    const s = newState(rng, c);
    for (let i = 0; i < 10; i++) expect(pull(rng, s, c, 10)).toHaveLength(10);
    expect(s.coins).toBe(0);
    expect(pull(rng, s, c, 1)).toHaveLength(0);
    addMoney(s, c);
    expect(canAfford(s, c, 10)).toBe(true);
  });
  it('spends tickets first and paid coins last', () => {
    const t = combo('flat-standard-pure-tickets');
    const rng = new RNG(1);
    const a = newState(rng, t);
    pull(rng, a, t, 10);
    expect(a.tickets).toBe(START_TICKETS - 10);
    expect(a.coins).toBe(16000);
    const d = combo('flat-standard-pure-dual');
    const b = newState(rng, d);
    addMoney(b, d);
    b.coins = 100;
    pull(rng, b, d, 1);
    expect([b.coins, b.paid]).toEqual([0, 15940]);
  });
});

describe('measured.json', () => {
  it('covers every machine and matches the rules', () => {
    for (const c of combos) expect(measured[c.slug as keyof typeof measured], c.slug).toHaveLength(2);
    // Measuring all of them takes a while, so check a few from each mechanic.
    for (const c of combos.filter((_, i) => i % 60 === 0)) {
      const m = measure(c);
      expect(measured[c.slug as keyof typeof measured], `${c.slug}: run npm run measure`).toEqual([m.average, m.ninety]);
    }
  });
  it('agrees with the odds', () => {
    const plain = measure(combo('flat-standard-pure-single'));
    expect(Math.abs(plain.average - 1 / 0.006)).toBeLessThan(12);
    expect(measure(combo('sugoroku-standard-pure-single')).average).toBeLessThanOrEqual(10);
    expect(measure(combo('flat-standard-hard-single')).ninety).toBeLessThanOrEqual(90);
  });
});
