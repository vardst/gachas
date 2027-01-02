// The cabinet for the toys that were won: 3★ and 4★ on the shelves, every 5★ on its own pedestal under glass.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roster } from '../data/roster';
import type { Kit } from './kit';
import { brushed } from './machine';
import { touch } from './table';
import { buildToy } from './toys';

interface Place { id: string; at: THREE.Vector3; size: number; turn: number }

const W = 4.95, D = 0.95, SHELF = 0.84, TOP = 1.66, FOOT = 0.12;
const PEDESTAL = 0.13, GLASS = 0.39;

/** How high the glass reaches. */
export const CABINET_TOP = TOP + 0.11 + PEDESTAL + 0.5 + GLASS * 0.95;

export class Cabinet {
  readonly group = new THREE.Group();
  private readonly kit: Kit;
  private readonly places = new Map<string, Place>();
  private readonly domes = new Map<string, THREE.Group>();
  private readonly toys = new Map<string, { toy: THREE.Group; shade: THREE.Mesh }>();

  constructor(kit: Kit, body: string, trim: string) {
    this.kit = kit;
    const bumps = brushed();
    kit.keep(bumps);
    const coat = (color: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.58, clearcoat: 0.18, clearcoatRoughness: 0.45, bumpMap: bumps, bumpScale: 1.1 });
    const paint = kit.own('cabinet paint', () => coat(body));
    const cream = kit.own('cabinet cream', () => coat(luminance(trim) > 0.55 ? trim : '#f3ead6'));
    // The inside is lit a little by itself, or the shelves would be a dark hole.
    const inside = kit.own('cabinet inside', () => new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.8, emissive: '#f3ead6', emissiveIntensity: 0.2 }));
    const glass = kit.own('dome', () => {
      const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, roughness: 0.03, clearcoat: 1, depthWrite: false });
      // Glass shows at its edges and hardly at all where you look straight through it.
      m.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          diffuseColor.a = mix(0.05, 0.62, pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.6));`);
      };
      return m;
    });

    const board = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
      this.add(new RoundedBoxGeometry(w, h, d, 4, Math.min(0.035, Math.min(h, w, d) * 0.45)), m, x, y + h / 2, z);
    board(W, 0.11, D, paint, 0, FOOT, 0);
    board(W - 0.1, 0.06, D - 0.08, inside, 0, SHELF, 0);
    board(W - 0.2, 0.02, D - 0.1, inside, 0, FOOT + 0.1, 0.01);
    board(W + 0.06, 0.11, D + 0.06, paint, 0, TOP, 0);
    board(W - 0.06, TOP - FOOT, 0.05, inside, 0, FOOT, -D / 2 + 0.04);
    for (const s of [-1, 1]) {
      board(0.11, TOP - FOOT + 0.04, D, paint, s * (W / 2 - 0.055), FOOT, 0);
      for (const z of [-1, 1]) this.add(new THREE.CylinderGeometry(0.1, 0.075, FOOT + 0.02, 24), paint, s * (W / 2 - 0.2), FOOT / 2, z * (D / 2 - 0.17));
    }
    touch(kit, this.group, [0, 0], [W * 1.12, D * 1.7]);

    const line = (rarity: number, y: number, z: number, width: number, size: number) => {
      const row = roster.filter(u => u.rarity === rarity);
      return row.map((u, i) => {
        const x = (i / (row.length - 1) - 0.5) * width;
        // Under glass even the widest wings must fit.
        const fits = rarity === 5 ? Math.min(size, (GLASS - 0.03) / reach(u.id), 0.78 / tall(u.id)) : size;
        this.places.set(u.id, { id: u.id, at: new THREE.Vector3(x, y, z), size: fits, turn: 0.16 + Math.sin(i * 12.9 + rarity) * 0.14 });
        return { id: u.id, x };
      });
    };
    line(3, FOOT + 0.12, 0.14, W - 0.74, 0.225);
    line(4, SHELF + 0.06, 0.08, W - 0.84, 0.3);
    const top = TOP + 0.11;
    for (const { id, x } of line(5, top + PEDESTAL, 0, W - 0.98, 0.42)) {
      this.add(kit.geo('pedestal', () => new THREE.LatheGeometry(points([[0, 0], [0.43, 0], [0.45, 0.02], [0.45, PEDESTAL - 0.025], [0.425, PEDESTAL], [0, PEDESTAL]]), 64)), cream, x, top, 0);
      const dome = new THREE.Group();
      const round: [number, number][] = Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * Math.PI / 2) * GLASS, 0.5 + Math.sin((k / 12) * Math.PI / 2) * GLASS * 0.95]);
      const bell = new THREE.Mesh(kit.geo('bell', () => new THREE.LatheGeometry(points([[GLASS + 0.015, 0], [GLASS + 0.015, 0.02], [GLASS, 0.03], ...round]), 56)), glass);
      bell.renderOrder = 7;
      dome.add(bell);
      dome.position.set(x, top + PEDESTAL, 0);
      this.group.add(dome);
      this.domes.set(id, dome);
    }
    this.arrange(false);
  }
  private add(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): void {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    this.kit.keep(g);
    this.group.add(o);
  }

  /** Beside the machine, or smaller and in front of it on a narrow screen. */
  arrange(front: boolean): void {
    if (front) { this.group.position.set(0, 0, 6.3); this.group.scale.setScalar(0.68); }
    else { this.group.position.set(-5.2, 0, -0.55); this.group.scale.setScalar(1); }
  }
  /** Where a toy stands inside the cabinet. */
  local(id: string): Place {
    const p = this.places.get(id)!;
    return { ...p, at: p.at.clone().setY(p.at.y - lowest(id) * p.size) };
  }
  /** The same place, seen from the room. */
  spot(id: string): Place {
    const p = this.local(id), k = this.group.scale.x;
    return { ...p, at: p.at.multiplyScalar(k).add(this.group.position), size: p.size * k };
  }
  /** Raise the glass over a 5★; 0 is down. */
  lift(id: string, k: number): void {
    const dome = this.domes.get(id);
    if (dome) dome.position.y = TOP + 0.11 + PEDESTAL + k * 1.1;
  }
  show(id: string): void {
    if (this.toys.has(id)) return;
    const toy = buildToy(id), p = this.local(id);
    toy.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
    toy.position.copy(p.at);
    toy.scale.setScalar(p.size);
    toy.rotation.y = p.turn;
    const shade = touch(this.kit, this.group, [p.at.x + 0.02, p.at.z], [p.size * 1.9, p.size * 1.6]);
    shade.position.y = this.places.get(id)!.at.y + 0.004;
    this.group.add(toy);
    this.toys.set(id, { toy, shade });
  }
  sync(owned: string[]): void {
    for (const [id, t] of this.toys) if (!owned.includes(id)) { this.group.remove(t.toy, t.shade); this.toys.delete(id); }
    owned.forEach(id => this.show(id));
    for (const id of this.domes.keys()) this.lift(id, 0);
  }
  get(id: string): THREE.Group | undefined { return this.toys.get(id)?.toy; }
  ids(): string[] { return [...this.toys.keys()]; }
}

const points = (p: [number, number][]) => p.map(([x, y]) => new THREE.Vector2(x, y));
function luminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.21 * c.r + 0.72 * c.g + 0.07 * c.b;
}
const boxes = new Map<string, THREE.Box3>();
function bounds(id: string): THREE.Box3 {
  let b = boxes.get(id);
  if (!b) { b = new THREE.Box3().setFromObject(buildToy(id), true); boxes.set(id, b); }
  return b;
}
/** How far a toy of size 1 reaches below its middle, to the sides, and from foot to head. */
const lowest = (id: string) => bounds(id).min.y;
const reach = (id: string) => Math.max(-bounds(id).min.x, bounds(id).max.x);
const tall = (id: string) => bounds(id).max.y - bounds(id).min.y;
