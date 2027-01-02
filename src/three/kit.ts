// The shapes and paints of one scene: each is made once, and all are freed together.
import * as THREE from 'three';

export class Kit {
  readonly group = new THREE.Group();
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private readonly owned = new Map<string, THREE.Material>();
  private readonly loose: { dispose(): void }[] = [];
  private seed = 7;

  rnd(a = 0, b = 1): number { this.seed = (this.seed * 16807) % 2147483647; return a + (this.seed / 2147483647) * (b - a); }
  geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geos.get(key);
    if (!g) { g = make(); this.geos.set(key, g); }
    return g;
  }
  /** A material of any kind, made once. */
  own<M extends THREE.Material>(key: string, make: () => M): M {
    let m = this.owned.get(key) as M | undefined;
    if (!m) { m = make(); this.owned.set(key, m); this.keep(m); }
    return m;
  }
  /** Freed together with everything else. */
  keep(d: { dispose(): void }): void { this.loose.push(d); }
  dispose(): void { [...this.geos.values(), ...this.loose].forEach(d => d.dispose()); }
}
