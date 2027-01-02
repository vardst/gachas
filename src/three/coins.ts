// The coins on the table of a phone: a stack for one turn and a paper strip for ten.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Kit } from './kit';
import { touch } from './table';

/** A coin of radius 1 that lies flat, with a raised rim and a star. */
function coinShape(): THREE.BufferGeometry {
  const h = 0.24;
  const side: [number, number][] = [[0, 0], [0.94, 0], [1, 0.05], [1, h - 0.05], [0.95, h], [0.83, h], [0.78, h - 0.05], [0, h - 0.05]];
  // Every ring twice, so that the edges stay crisp.
  const parts = side.slice(1).map((p, i) => new THREE.LatheGeometry([side[i], p].map(([x, y]) => new THREE.Vector2(x, y)), 56).toNonIndexed());
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.24 : 0.56; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const star = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, h - 0.06, 0);
  return mergeGeometries([...parts, star.toNonIndexed()])!;
}
/** The size of the strip. */
export const ROLL = 1.22;
export const THICK = 0.24;

export class Coins {
  readonly group = new THREE.Group();
  readonly stack = new THREE.Group();
  readonly strip = new THREE.Group();
  readonly home = { 1: new THREE.Vector3(-1.2, 0, 3.5), 10: new THREE.Vector3(0.84, 0, 3.55) };
  static readonly R = 0.5;
  private readonly kit: Kit;
  private readonly rolled: THREE.Object3D[] = [];
  private turns = 0;

  constructor(kit: Kit) {
    this.kit = kit;
    for (let i = 0; i < 5; i++) {
      const c = this.coin();
      c.position.set(Math.sin(i * 7.1) * 0.022, i * THICK * Coins.R, Math.cos(i * 4.3) * 0.022);
      c.rotation.y = i * 1.3;
      this.stack.add(c);
    }
    const paper = kit.own('coin paper', () => new THREE.MeshStandardMaterial({ color: '#f4ead2', roughness: 0.85 }));
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) => {
      const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.45);
      kit.keep(g);
      const m = new THREE.Mesh(g, paper);
      m.position.set(x, y, z); m.rotation.x = tilt; m.castShadow = m.receiveShadow = true;
      this.strip.add(m);
    };
    part(1.62, 0.03, 0.56, 0, 0.018, 0);
    part(1.62, 0.17, 0.03, 0, 0.085, 0.28, 0.32);
    part(1.62, 0.17, 0.03, 0, 0.085, -0.28, -0.32);
    for (let i = 0; i < 10; i++) {
      const c = this.coin();
      c.scale.setScalar(0.27);
      // They lean on each other like books.
      c.rotation.set(0, 0.75, 0.95);
      c.position.set(-0.58 + i * 0.137, 0.25, 0);
      this.strip.add(c);
      this.rolled.push(c);
    }
    touch(kit, this.group, [this.home[1].x + 0.03, this.home[1].z], [1.35, 1.3]);
    touch(kit, this.group, [this.home[10].x + 0.03, this.home[10].z], [2.3, 1.1], -0.1);
    this.group.add(this.stack, this.strip);
    this.reset();
  }
  coin(): THREE.Mesh {
    const m = new THREE.Mesh(this.kit.geo('coin', coinShape), this.kit.own('coin', () => new THREE.MeshStandardMaterial({ color: '#f6c460', roughness: 0.38, metalness: 0.25 })));
    m.scale.setScalar(Coins.R);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  /** Both lie in their places again, as many as can be paid for. */
  reset(): void {
    this.stack.position.copy(this.home[1]);
    this.strip.position.copy(this.home[10]);
    this.strip.rotation.set(0, -0.1, 0);
    this.strip.scale.setScalar(ROLL);
    this.rolled.forEach((c, i) => { c.visible = true; c.position.set(-0.58 + i * 0.137, 0.25, 0); });
    this.setTurns(this.turns);
  }
  setTurns(one: number, ten = this.strip.visible): void {
    this.turns = one;
    this.stack.children.forEach((c, i) => { c.visible = i < one; });
    this.strip.visible = ten;
  }
  /** How high the stack is. */
  get top(): number { return Math.min(5, this.turns) * THICK * Coins.R; }
  /** Take the top one off; `back` puts it there again. */
  lift(back = false): void { const c = this.stack.children[Math.min(5, this.turns) - 1]; if (c) c.visible = back; }
  /** The coins still in the strip. */
  get roll(): THREE.Object3D[] { return this.rolled; }
}
