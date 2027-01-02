// The cabinet for the toys that were won, built like stairs: 3★ on the shelf inside, 4★ on silver
// stands on the first step, and on the second every 5★ on a brass pedestal under glass.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roster } from '../data/roster';
import type { Kit } from './kit';
import { glass } from './glass';
import { brushed, matte } from './machine';
import { paintPlate } from './sign';
import { touch } from './table';
import { buildToy, loadToy, toyBounds } from './toys';

/** A drawer for a phone: three wide shelves, one above the other. */
export const DRAWER = { w: 3.6, h: 5.5, d: 1 };
export type Plan = 'steps' | 'drawer';

interface Place { id: string; at: THREE.Vector3; size: number; turn: number }

const W = 5.1, D = 1.6, FOOT = 0.14;
/** How high the two steps are, and how deep the lower one is. */
const LOW = 1.14, HIGH = 2, STEP = 0.8;
const FRONT = D / 2 - STEP / 2, BACK = -D / 2 + (D - STEP) / 2;
const STAND = 0.11, PEDESTAL = 0.25, GLASS = 0.42, WALL = 0.5;
/** Where it stands beside the machine. */
const SIZE = 1.1;
export const CABINET_X = -4.33, CABINET_Z = -0.1;

/** The knob of the glass, the highest point. */
export const CABINET_TOP = new THREE.Vector3(CABINET_X, (HIGH + PEDESTAL + WALL + GLASS * 0.95 + 0.17) * SIZE, CABINET_Z + BACK * SIZE);

export class Cabinet {
  readonly group = new THREE.Group();
  private readonly kit: Kit;
  private readonly places = new Map<string, Place>();
  private readonly domes = new Map<string, THREE.Group>();
  private readonly toys = new Map<string, { toy: THREE.Group; shade: THREE.Mesh; won: boolean }>();

  private readonly plan: Plan;
  private readonly aside: number;
  private readonly onChange: () => void;
  private owned: string[] = [];
  private closed = false;

  /** `aside` is how much further from the machine it stands, for a machine with a wide board. */
  constructor(kit: Kit, plan: Plan, body: string, trim: string, aside: number, onChange: () => void) {
    this.kit = kit;
    this.plan = plan;
    this.onChange = onChange;
    this.aside = aside;
    const bumps = brushed();
    kit.keep(bumps);
    const coat = (color: string) => new THREE.MeshPhysicalMaterial({ color: matte(color), roughness: 0.58, clearcoat: 0.18, clearcoatRoughness: 0.45, bumpMap: bumps, bumpScale: 0.6 });
    const paint = kit.own('cabinet paint', () => coat(body));
    const cream = kit.own('cabinet cream', () => coat(luminance(trim) > 0.55 ? trim : '#f3ead6'));
    // The inside is lit a little by itself, or the shelf would be a dark hole.
    const inside = kit.own('cabinet inside', () => { const m = coat(body); m.emissive.copy(m.color); m.emissiveIntensity = 0.16; return m; });
    const silver = kit.own('silver', () => new THREE.MeshStandardMaterial({ color: '#dcdbd8', roughness: 0.36, metalness: 0.6 }));
    const brass = kit.own('brass', () => new THREE.MeshStandardMaterial({ color: '#dba94c', roughness: 0.3, metalness: 0.62 }));
    const clear = kit.own('dome', () => glass(0.03, 0.5));

    const board = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
      this.add(new RoundedBoxGeometry(w, h, d, 4, Math.min(0.035, Math.min(h, w, d) * 0.45)), m, x, y + h / 2, z);
    /** Some of one rarity in a row. */
    const line = (rarity: number, y: number, z: number, width: number, size: number, from = 0, to = 99) => {
      const row = roster.filter(u => u.rarity === rarity).slice(from, to);
      return row.map((u, i) => {
        const x = (i / (row.length - 1) - 0.5) * width;
        this.places.set(u.id, { id: u.id, at: new THREE.Vector3(x, y, z), size, turn: 0.16 + Math.sin(i * 12.9 + rarity) * 0.14 });
        return { id: u.id, x };
      });
    };
    /** A round stand with a metal band: cream, band, cream. */
    const stand = (key: string, r: number, h: number, band: [number, number], metal: THREE.Material, x: number, y: number, z: number) => {
      const [lo, hi] = band;
      this.add(kit.geo(key, () => new THREE.LatheGeometry(points([[0, 0], [r - 0.012, 0], [r, 0.012], [r, h - 0.02], [r - 0.006, h - 0.006], [r - 0.02, h], [0, h]]), 64)), cream, x, y, z);
      this.add(kit.geo(`${key} band`, () => new THREE.LatheGeometry(points([[r - 0.01, lo], [r + 0.01, lo], [r + 0.016, lo + 0.008], [r + 0.016, hi - 0.008], [r + 0.01, hi], [r - 0.01, hi]]), 64)), metal, x, y, z);
    };
    /** The glass over a 5★, with a brass knob. */
    const cover = (id: string, x: number, y: number, z: number, r: number, wall: number) => {
      const dome = new THREE.Group();
      const round: [number, number][] = Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * Math.PI / 2) * r, wall + Math.sin((k / 12) * Math.PI / 2) * r * 0.95]);
      const bell = new THREE.Mesh(kit.geo('bell', () => new THREE.LatheGeometry(points([[r + 0.015, 0], [r + 0.015, 0.02], [r, 0.03], ...round]), 56)), clear);
      bell.renderOrder = 7;
      const knob = new THREE.Mesh(kit.geo('knob', () => new THREE.LatheGeometry(points([[0.085, 0], [0.085, 0.012], [0.035, 0.03], [0.03, 0.05], ...Array.from({ length: 11 }, (_, k): [number, number] => [Math.cos(-1.1 + (k / 10) * (1.1 + Math.PI / 2)) * 0.066, 0.108 + Math.sin(-1.1 + (k / 10) * (1.1 + Math.PI / 2)) * 0.066])]), 32)), brass);
      knob.position.y = wall + r * 0.95 - 0.006;
      knob.castShadow = true;
      dome.add(bell, knob);
      dome.position.set(x, y, z);
      this.group.add(dome);
      this.domes.set(id, dome);
    };
    const shelves = () => {
      const { w, h, d } = DRAWER, z = d / 2;
      board(w, h, 0.06, inside, 0, 0, -z);
      for (const s of [-1, 1]) board(0.11, h, d, paint, s * (w / 2 - 0.055), 0, 0);
      const [low, mid, high, top] = [0.2, 1.75, 3.62, 4.98];
      board(w - 0.04, low, d, paint, 0, 0, 0);
      for (const y of [mid, high]) board(w - 0.04, 0.17, d + 0.02, paint, 0, y - 0.17, 0.01);
      board(w + 0.04, h - top, d + 0.06, paint, 0, top, 0.03);
      // The back row of the 3★ and the 4★ stands a step higher.
      board(w - 0.2, 0.4, 0.42, paint, 0, low, -z + 0.24);
      board(w - 0.2, 0.58, 0.42, paint, 0, mid, -z + 0.24);
      const plate = (text: string, y: number) => {
        board(0.5, 0.2, 0.03, brass, 0, y - 0.185, z + 0.02);
        const map = paintPlate(text, '', '#dba94c', '#3b2a12');
        map.repeat.set(1, 0.4); map.offset.set(0, 0.36);
        kit.keep(map);
        const face = new THREE.Mesh(kit.geo('plate face', () => new THREE.PlaneGeometry(0.44, 0.176)), kit.own(`plate ${text}`, () => new THREE.MeshStandardMaterial({ map, roughness: 0.5 })));
        face.position.set(0, y - 0.085, z + 0.0375);
        this.group.add(face);
      };
      plate('5★', high); plate('4★', mid); plate('3★', low);
      // The dark under each shelf. The sun's shadows do not reach in here.
      const dark = kit.own('shade', () => {
        const c = document.createElement('canvas');
        c.width = 4; c.height = 64;
        const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, 'rgba(46,22,6,.62)'); g.addColorStop(0.35, 'rgba(46,22,6,.22)'); g.addColorStop(1, 'rgba(46,22,6,0)');
        x.fillStyle = g; x.fillRect(0, 0, 4, 64);
        const t = new THREE.CanvasTexture(c);
        kit.keep(t);
        return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
      });
      for (const y of [mid - 0.17, high - 0.17, top]) {
        const m = new THREE.Mesh(kit.geo('shade', () => new THREE.PlaneGeometry(w - 0.22, 1)), dark);
        m.position.set(0, y - 0.5, -z + 0.066);
        m.renderOrder = 1;
        this.group.add(m);
      }
      // On a tall screen there is more wood under the last shelf.
      board(w, 3, d, paint, 0, -3, 0);
      // A cup to pull it by.
      const cup = new THREE.SphereGeometry(0.34, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const pull = new THREE.Mesh(cup, brass);
      pull.scale.set(1, 0.62, 0.5);
      pull.position.set(0, top + 0.14, z + 0.06);
      kit.keep(cup);
      this.group.add(pull);
      board(0.86, 0.05, 0.03, brass, 0, top + 0.1, z + 0.06);
      const back = -z + 0.26, front = z - 0.24;
      line(3, low + 0.4, back, w - 0.95, 0.255, 0, 5);
      line(3, low, front, w - 0.72, 0.27, 5);
      for (const { x } of [...line(4, mid + 0.58 + 0.08, back, w - 1, 0.37, 0, 4)]) stand('stand', 0.3, 0.08, [0, 0.04], silver, x, mid + 0.58, back);
      for (const { x } of [...line(4, mid + 0.08, front, w - 1, 0.39, 4)]) stand('stand', 0.3, 0.08, [0, 0.04], silver, x, mid, front);
      for (const { id, x } of line(5, high + 0.12, 0, w - 0.84, 0.4)) {
        stand('pedestal', 0.325, 0.12, [0.04, 0.085], brass, x, high, 0);
        cover(id, x, high + 0.12, 0, 0.3, 0.46);
      }
    };
    if (plan === 'drawer') {
      shelves();
      this.group.traverse(o => { o.castShadow = o.receiveShadow = false; });
    }
    else {
      board(W - 0.08, HIGH - FOOT, D - STEP, paint, 0, FOOT, BACK);
      board(W, 0.11, STEP, paint, 0, FOOT, FRONT);
      board(W - 0.2, 0.02, STEP - 0.06, inside, 0, FOOT + 0.1, FRONT);
      board(W - 0.1, LOW - FOOT - 0.06, 0.05, inside, 0, FOOT + 0.02, FRONT - STEP / 2 + 0.03);
      board(W + 0.06, 0.13, STEP + 0.04, paint, 0, LOW - 0.13, FRONT + 0.02);
      for (const s of [-1, 1]) {
        board(0.13, LOW - FOOT - 0.03, STEP, paint, s * (W / 2 - 0.065), FOOT, FRONT);
        for (const z of [-1, 1]) this.add(new THREE.CylinderGeometry(0.11, 0.08, FOOT + 0.02, 24), paint, s * (W / 2 - 0.2), FOOT / 2, z * (D / 2 - 0.17));
      }
      touch(kit, this.group, [0, 0], [W * 1.12, D * 1.5]);
      line(3, FOOT + 0.12, FRONT + 0.1, W - 0.82, 0.31);
      for (const { x } of line(4, LOW + STAND, FRONT, W - 0.74, 0.385)) stand('stand', 0.285, STAND, [0, 0.055], silver, x, LOW, FRONT);
      for (const { id, x } of line(5, HIGH + PEDESTAL, BACK, W - 1.04, 0.5)) {
        stand('pedestal', 0.455, PEDESTAL, [PEDESTAL - 0.085, PEDESTAL - 0.03], brass, x, HIGH, BACK);
        cover(id, x, HIGH + PEDESTAL, BACK, GLASS, WALL);
      }
    }
    if (plan === 'steps') { this.group.position.set(CABINET_X - this.aside, 0, CABINET_Z); this.group.scale.setScalar(SIZE); }
    // The best ones come first. Each takes its place as soon as it is here.
    for (const u of [...roster].sort((a, b) => b.rarity - a.rarity)) {
      void loadToy(u.id).then(() => {
        if (this.closed) return;
        const p = this.places.get(u.id)!, b = toyBounds(u.id);
        // Under glass even the widest wings must fit.
        const steps = this.plan === 'steps', [r, high] = steps ? [GLASS, 0.82] : [0.3, 0.68];
        if (u.rarity === 5) p.size = Math.min(p.size, (r - 0.03) / Math.max(-b.min.x, b.max.x), high / (b.max.y - b.min.y));
        // On the stands they may be as wide as the room between them.
        else p.size = Math.min(p.size, (steps ? (u.rarity === 4 ? 0.6 : 0.42) : u.rarity === 4 ? 0.74 : 0.5) / (b.max.x - b.min.x));
        this.show(u.id, this.owned.includes(u.id));
        this.onChange();
      });
    }
  }
  private add(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): void {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    this.kit.keep(g);
    this.group.add(o);
  }

  /** Where a toy stands inside the cabinet. */
  local(id: string): Place {
    const p = this.places.get(id)!;
    return { ...p, at: p.at.clone().setY(p.at.y - toyBounds(id).min.y * p.size) };
  }
  /** The same place, seen from the room. */
  spot(id: string): Place {
    const p = this.local(id);
    this.group.updateWorldMatrix(true, false);
    return { ...p, at: this.group.localToWorld(p.at), size: p.size * this.group.scale.x };
  }
  /** Raise the glass over a 5★; 0 is down. */
  lift(id: string, k: number): void {
    const dome = this.domes.get(id);
    if (dome) dome.position.y = this.places.get(id)!.at.y + k * 1.1;
  }
  /** Stand a figure in its place: painted once it is won, in bare clay until then. */
  show(id: string, won = true): void {
    const old = this.toys.get(id);
    if (old?.won === won) return;
    if (old) this.group.remove(old.toy, old.shade);
    const toy = buildToy(id, !won), p = this.local(id);
    toy.position.copy(p.at);
    toy.scale.setScalar(p.size);
    toy.rotation.y = p.turn;
    const shade = touch(this.kit, this.group, [p.at.x + 0.02, p.at.z], [p.size * 1.9, p.size * 1.6]);
    shade.position.y = this.places.get(id)!.at.y + 0.004;
    if (this.plan === 'drawer') toy.traverse(o => { o.castShadow = o.receiveShadow = false; });
    this.group.add(toy);
    this.toys.set(id, { toy, shade, won });
  }
  sync(owned: string[]): void {
    this.owned = owned;
    for (const id of this.toys.keys()) this.show(id, owned.includes(id));
    for (const id of this.domes.keys()) this.lift(id, 0);
  }
  close(): void { this.closed = true; }
  get(id: string): THREE.Group | undefined { return this.toys.get(id)?.toy; }
  ids(): string[] { return [...this.toys.keys()]; }
}

const points = (p: [number, number][]) => p.map(([x, y]) => new THREE.Vector2(x, y));
function luminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.21 * c.r + 0.72 * c.g + 0.07 * c.b;
}
