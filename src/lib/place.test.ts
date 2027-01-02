import * as THREE from 'three';
import { expect, test } from 'vitest';
import { ALL_TYPES } from '../data/types';
import { stand } from '../three/models';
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

test('a model of any size stands on the floor at the height asked for', () => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(40, 80, 20));
  mesh.position.set(300, -50, 7);
  const box = new THREE.Box3().setFromObject(stand(mesh, 2));
  expect(box.min.y).toBeCloseTo(0);
  expect(box.max.y).toBeCloseTo(2);
  expect(box.getCenter(new THREE.Vector3()).x).toBeCloseTo(0);
});
