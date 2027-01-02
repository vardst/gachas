// The table every machine stands on: a birch top against a painted wall, in daylight,
// with a few loose capsules and one small thing that belongs to the machine.
import * as THREE from 'three';
import { Capsule, filling } from './capsule';
import type { Kit } from './kit';
import { model } from './models';
import { buildToy } from './toys';
import { roster } from '../data/roster';
import type { Filling } from './worlds';

export interface TableTop {
  /** Paint on the wall. Dark enough that cream lettering can be read on it. */
  wall: string;
  /** A sculpted thing beside the machine: the file, its height, where it stands and how it is turned. */
  thing?: { file: string; height: number; at: [number, number]; turn: number };
}

const WALL_Z = -3.6;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

/** Roller marks and filler under the paint. */
function plaster(rnd: () => number): THREE.CanvasTexture {
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const r = 3 + rnd() * 26, u = rnd() * 512, v = rnd() * 512, up = rnd() > 0.5 ? 255 : 0;
    for (const du of [-512, 0, 512]) for (const dv of [-512, 0, 512]) {
      if (u + du < -r || u + du > 512 + r || v + dv < -r || v + dv > 512 + r) continue;
      const g = x.createRadialGradient(u + du, v + dv, 0, u + du, v + dv, r);
      g.addColorStop(0, `rgba(${up},${up},${up},.07)`); g.addColorStop(1, `rgba(${up},${up},${up},0)`);
      x.fillStyle = g; x.fillRect(u + du - r, v + dv - r, r * 2, r * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The window is on the left, so the wall gets darker to the right and towards the corners. */
function falloff(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 128);
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#e6e6e6'); g.addColorStop(0.62, '#a8a8a8'); g.addColorStop(1, '#6e6e6e');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The soft dark line where a thing touches the table. */
function touch(kit: Kit, scene: THREE.Object3D, at: [number, number], size: [number, number], turn = 0, dark = 0.5): THREE.Mesh {
  const g = kit.geo('touch', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const m = new THREE.Mesh(g, kit.own('touch', () => {
    const [c, x] = canvas(128, 128);
    const r = x.createRadialGradient(64, 64, 20, 64, 64, 64);
    r.addColorStop(0, 'rgba(58,36,18,1)'); r.addColorStop(0.55, 'rgba(58,36,18,.5)'); r.addColorStop(1, 'rgba(58,36,18,0)');
    x.fillStyle = r; x.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: dark });
  }));
  m.position.set(at[0], 0.006, at[1]);
  m.rotation.y = turn;
  m.scale.set(size[0], 1, size[1]);
  m.renderOrder = 1;
  scene.add(m);
  return m;
}

export interface TableOptions {
  top: TableTop;
  capsules: string[];
  filling: Filling;
  /** How far the machine is turned, and how much room it takes. */
  turn: number;
  round: boolean;
  /** Something arrived late and the picture must be drawn again. */
  onChange: () => void;
}

export function setTable(kit: Kit, scene: THREE.Scene, o: TableOptions): void {
  const rnd = () => kit.rnd();
  scene.background = new THREE.Color(o.top.wall).multiplyScalar(0.6);
  scene.add(kit.group);
  const bump = plaster(rnd), fall = falloff();
  bump.repeat.set(7, 3.5);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 24), kit.own('wall', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(o.top.wall).multiplyScalar(1.5), map: fall, bumpMap: bump, bumpScale: 1.6, roughness: 0.82 })));
  wall.position.set(0, 11, WALL_Z);
  const grain = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}table/birch.webp`, o.onChange);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.MirroredRepeatWrapping;
  grain.repeat.set(2, 1.2);
  grain.anisotropy = 8;
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), kit.own('table', () => new THREE.MeshStandardMaterial({ map: grain, color: new THREE.Color(1.12, 1.12, 1.14), roughness: 0.62, envMapIntensity: 0.75 })));
  table.rotation.x = -Math.PI / 2;
  table.position.z = WALL_Z + 8;
  table.receiveShadow = true;
  kit.group.add(wall, table);
  for (const t of [bump, fall, grain, wall.geometry, table.geometry]) kit.keep(t);

  touch(kit, kit.group, [0, 0], o.round ? [3.1, 3.1] : [3.5, 3.1], o.turn);
  // Three capsules that somebody opened the machine for.
  const gem = kit.geo('filling', () => filling(o.filling));
  ([[-2.3, 1.75, 0.3, -0.5], [-2.02, 0.95, 2.1, 0.35], [2, 1.55, 4, -0.2]] as const).forEach(([x, z, spin, tilt], i) => {
    const r = 0.27, c = new Capsule(o.capsules[(i + 2) % o.capsules.length]);
    const inside = new THREE.Mesh(gem, kit.mat(['#E88A80', '#8CC9D6', '#EBC65A'][i], { flat: true, rough: 0.4 }));
    inside.scale.setScalar(0.8); inside.position.y = 0.12;
    c.group.add(inside);
    c.group.scale.setScalar(r);
    c.group.position.set(x, r, z);
    c.group.rotation.set(0.12, spin, tilt * 0.5);
    c.group.traverse(m => { m.castShadow = true; });
    kit.group.add(c.group);
    kit.keep(c);
    touch(kit, kit.group, [x + 0.03, z], [0.62, 0.5]);
  });
  const { thing } = o.top;
  if (thing) {
    void model(`${import.meta.env.BASE_URL}table/${thing.file}.glb`, thing.height).then(g => {
      g.position.set(thing.at[0], 0, thing.at[1]);
      g.rotation.y = thing.turn;
      const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
      touch(kit, kit.group, [thing.at[0], thing.at[1]], [size.x * 1.1, size.z * 1.35]);
      kit.group.add(g);
      o.onChange();
    }).catch(e => console.warn(`The ${thing.file} did not load.`, e));
  }
}

/** Where the visitor's toys may stand: left of the machine, or in front of it on a narrow screen. */
export type Shelf = 'beside' | 'front';
interface Place { at: THREE.Vector3; size: number; turn: number }

function places(shelf: Shelf): Map<string, Place> {
  const map = new Map<string, Place>();
  const rows = [5, 4, 3].map(r => roster.filter(u => u.rarity === r));
  // The rarest stand at the back and are the biggest, like in a family photograph.
  const spec = shelf === 'beside'
    ? [{ z: -2.1, size: 0.5, from: -7.5, to: -3.3 }, { z: -0.5, size: 0.38, from: -7.2, to: -3.0 }, { z: 0.85, size: 0.29, from: -6.9, to: -3.05 }]
    : [{ z: 2.5, size: 0.4, from: -1.7, to: 1.7 }, { z: 3.7, size: 0.3, from: -1.9, to: 1.9 }, { z: 4.8, size: 0.22, from: -1.95, to: 1.95 }];
  rows.forEach((units, r) => units.forEach((u, i) => {
    const { z, size, from, to } = spec[r], k = i / (units.length - 1);
    // Nobody lines toys up with a ruler.
    const wob = Math.sin(i * 12.9 + r * 4.1);
    map.set(u.id, { at: new THREE.Vector3(from + (to - from) * k, 0, z + wob * 0.08), size, turn: 0.12 + wob * 0.28 });
  }));
  return map;
}

/** The toys won so far, standing on the table. */
export class Collection {
  readonly group = new THREE.Group();
  private readonly kit: Kit;
  private shelf: Shelf = 'beside';
  private spots = places('beside');
  private readonly toys = new Map<string, { toy: THREE.Group; low: number; shade: THREE.Mesh }>();
  constructor(kit: Kit) { this.kit = kit; }

  arrange(shelf: Shelf): void {
    if (shelf === this.shelf) return;
    this.shelf = shelf;
    this.spots = places(shelf);
    for (const id of this.toys.keys()) this.stand(id);
  }
  /** Where a toy's middle is, how big it is and which way it looks. */
  spot(id: string): Place {
    const p = this.spots.get(id)!;
    const low = this.toys.get(id)?.low ?? lowest(buildToy(id));
    return { at: new THREE.Vector3(p.at.x, -low * p.size, p.at.z), size: p.size, turn: p.turn };
  }
  sync(owned: string[]): void {
    for (const [id, t] of this.toys) if (!owned.includes(id)) { this.group.remove(t.toy, t.shade); this.toys.delete(id); }
    for (const id of owned) {
      if (this.toys.has(id)) continue;
      const toy = buildToy(id);
      toy.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
      const shade = touch(this.kit, this.group, [0, 0], [1, 1]);
      this.toys.set(id, { toy, low: lowest(toy), shade });
      this.group.add(toy);
      this.stand(id);
    }
  }
  private stand(id: string): void {
    const { toy, shade } = this.toys.get(id)!, p = this.spot(id);
    toy.position.copy(p.at);
    toy.scale.setScalar(p.size);
    toy.rotation.y = p.turn;
    shade.position.set(p.at.x + 0.03, 0.007, p.at.z);
    shade.scale.set(p.size * 2, 1, p.size * 1.7);
  }
  get(id: string): THREE.Group | undefined { return this.toys.get(id)?.toy; }
  ids(): string[] { return [...this.toys.keys()]; }
}
const lows = new Map<string, number>();
function lowest(toy: THREE.Group): number {
  const key = String(toy.userData.id);
  let v = lows.get(key);
  if (v === undefined) { v = new THREE.Box3().setFromObject(toy, true).min.y / (toy.scale.y || 1); lows.set(key, v); }
  return v;
}
