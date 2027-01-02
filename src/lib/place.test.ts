import { expect, test } from 'vitest';
import { ALL_TYPES } from '../data/types';
import { placeOf } from './place';

test('every machine has one place, and the walk visits them all', () => {
  const keys = Object.keys(ALL_TYPES);
  let key = keys[0];
  const seen = new Set<string>();
  for (let i = 0; i < keys.length; i++) { seen.add(key); key = placeOf(key).after.type.key; }
  expect(seen.size).toBe(keys.length);
  expect(key).toBe(keys[0]);
  const p = placeOf('box-shards');
  expect(p.stops).toHaveLength(keys.length);
  expect(placeOf(p.after.type.key).before.type.key).toBe('box-shards');
});
