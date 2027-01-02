import { expect, it } from 'vitest';
import { combos } from '../data/primitives';
import { addMoney, newState, pull } from '../engine/engine';
import { RNG } from '../engine/rng';
import { nerdRows, status, waiting } from './status';

it('says something sensible on every machine, before and after many turns', () => {
  const rng = new RNG();
  for (const combo of combos) {
    const s = newState(rng, combo);
    for (let i = 0; i < 12; i++) {
      const all = [...status(combo, s), ...nerdRows(combo, s).flat(), waiting(combo, s) ?? ''].join(' | ');
      expect(all, `${combo.slug} after ${i} tens`).not.toMatch(/NaN|undefined|Infinity|null|-\d/);
      expect(nerdRows(combo, s).length).toBeLessThanOrEqual(5);
      addMoney(s, combo);
      pull(rng, s, combo, i % 3 ? 10 : 1);
    }
  }
});
