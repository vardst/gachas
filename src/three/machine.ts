// A capsule machine built to order: one cabinet per mechanic, painted in the type's colours.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { DistId } from '../data/primitives';
import type { Theme } from '../data/themes';
import { Capsule, CapsuleCrowd } from './capsule';
import { glass } from './glass';
import { Pile, type Room } from './pile';
import { paintPlate } from './sign';
import { buildToy, loadToy } from './toys';
import type { Filling } from '../data/insides';

export interface MachineSpec {
  dist: DistId;
  theme: Theme;
  sign: THREE.Texture;
  /** Capsules behind the glass. */
  count: number;
  /** What is in the capsules, and the colour of the lamp inside the glass. */
  filling?: Filling;
  lamp?: string;
  /** Painted by hand, for the table. */
  handmade?: boolean;
}

function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Capsules behind the glass of a full machine. */
export const HEAP: Record<DistId, number> = { flat: 52, step_up: 52, box: 90, preview: 44, sugoroku: 38, wishlist: 52 };

const W = 2.5, D = 2.1;

/** House paint: a little duller than the colour on the screen. */
export function matte(hex: string): THREE.Color {
  const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 };
  c.getHSL(h);
  return c.setHSL(h.h, h.s * 0.95, h.l * (h.l > 0.75 ? 0.985 : 0.97));
}
/** Uneven paint. */
export function brushed(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!, rnd = seeded(9);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const up = rnd() > 0.5 ? 255 : 0, w = 8 + rnd() * 50, h = 1 + rnd() * 5;
    x.fillStyle = `rgba(${up},${up},${up},${0.03 + rnd() * 0.06})`;
    x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, w, h, rnd() * 0.3, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class Machine {
  readonly group = new THREE.Group();
  readonly crank = new THREE.Group();
  readonly flap = new THREE.Group();
  /** Where a capsule appears, and where it comes to rest in the tray. */
  readonly chute = new THREE.Vector3();
  readonly tray = new THREE.Vector3();
  readonly pile: Pile;
  readonly crowd: CapsuleCrowd;
  readonly top: number;
  private readonly spec: MachineSpec;
  private readonly random = seeded(42);
  private readonly lamps: THREE.MeshStandardMaterial[] = [];
  private readonly pawn = new THREE.Group();
  private readonly tiles: THREE.Vector3[] = [];
  private readonly slots: THREE.Group[] = [];
  private readonly paint: THREE.MeshPhysicalMaterial;
  private readonly trim: THREE.MeshPhysicalMaterial;
  private readonly metal = new THREE.MeshStandardMaterial({ color: '#d9d4cb', roughness: 0.24, metalness: 0.9 });
  private readonly dark = new THREE.MeshStandardMaterial({ color: '#2a211d', roughness: 0.8 });
  private readonly glass = glass(0.05, 0.35);

  constructor(spec: MachineSpec) {
    this.spec = spec;
    const { dist, theme } = spec;
    this.paint = new THREE.MeshPhysicalMaterial({ color: theme.body, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22 });
    this.trim = new THREE.MeshPhysicalMaterial({ color: theme.trim, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 });
    if (spec.handmade) {
      // Brushed on by hand: duller, and never quite flat.
      const bumps = brushed();
      for (const m of [this.paint, this.trim]) { m.color = matte(m === this.paint ? theme.body : theme.trim); m.roughness = 0.58; m.clearcoat = 0.18; m.clearcoatRoughness = 0.45; m.bumpMap = bumps; m.bumpScale = 0.6; }
    }
    const round = dist === 'sugoroku';
    const bodyH = 2.05;
    const glassH = dist === 'box' ? 2.3 : dist === 'preview' ? 1.5 : 1.75;
    const r = dist === 'box' ? 0.198 : 0.235;
    const room: Room = round
      ? { kind: 'ball', x: 1.08, y: 1.08, z: 1.08, floor: bodyH + 0.16 }
      : { kind: 'box', x: W / 2 - 0.14, y: glassH / 2, z: D / 2 - 0.14, floor: bodyH + 0.06 };
    this.pile = new Pile(spec.count, r, room, this.random);
    this.crowd = new CapsuleCrowd(Math.max(spec.count, 90), theme.capsules, spec.count, spec.filling);
    this.group.add(this.crowd.group);
    this.sync();

    this.top = round ? this.buildRound(bodyH) : this.buildBoxy(bodyH, glassH);
    this.buildLamp(round ? bodyH + 2.18 : bodyH + 0.02 + glassH, round);
    this.buildFront(round ? 1.02 : D / 2, bodyH);
    if (dist === 'step_up') this.buildStairs(bodyH + glassH + 0.34);
    if (dist === 'preview') this.buildWindow(bodyH);
    if (dist === 'wishlist') this.buildStands(bodyH + glassH + 0.34);
    this.group.traverse(o => { if (o instanceof THREE.Mesh && o.material !== this.glass && !(o instanceof THREE.InstancedMesh)) { o.castShadow = true; o.receiveShadow = true; } });
  }

  private add(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.group): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  private block(w: number, h: number, d: number, radius: number) { return new RoundedBoxGeometry(w, h, d, 5, radius); }

  private buildBoxy(bodyH: number, glassH: number): number {
    const { dist, sign } = this.spec;
    for (const x of [-0.95, 0.95]) for (const z of [-0.75, 0.75]) this.add(new THREE.CylinderGeometry(0.13, 0.16, 0.14, 20), this.dark, x, 0.07, z);
    this.add(this.block(W, bodyH - 0.12, D, 0.16), this.paint, 0, 0.12 + (bodyH - 0.12) / 2, 0);
    this.add(this.block(W + 0.08, 0.16, D + 0.08, 0.07), this.trim, 0, bodyH + 0.02, 0);
    const y0 = bodyH + 0.08;
    const pane = this.add(new THREE.BoxGeometry(W - 0.12, glassH, D - 0.12), this.glass, 0, y0 + glassH / 2, 0);
    pane.renderOrder = 5;
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      this.add(this.block(0.13, glassH + 0.04, 0.13, 0.05), this.trim, x * (W / 2 - 0.07), y0 + glassH / 2, z * (D / 2 - 0.07));
    }
    const lid = y0 + glassH;
    this.add(this.block(W + 0.08, 0.26, D + 0.08, 0.1), this.paint, 0, lid + 0.12, 0);
    const lock = this.add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20), this.metal, 0, lid + 0.12, D / 2 + 0.05);
    lock.rotation.x = Math.PI / 2;

    const roof = lid + 0.25;
    const raised = dist === 'step_up' ? 0.62 : dist === 'wishlist' ? 0.95 : 0;
    const signH = 1.16;
    const z = raised ? -D / 2 + 0.3 : 0.25;
    if (raised) for (const x of [-0.85, 0.85]) this.add(new THREE.CylinderGeometry(0.045, 0.045, raised + 0.2, 16), this.metal, x, roof + raised / 2, z);
    this.board(W - 0.12, signH, roof + raised + signH / 2 + 0.03, z, sign);
    return roof + raised + signH + 0.1;
  }

  /** A lamp under the lid that lights the capsules. */
  private buildLamp(y: number, round: boolean): void {
    const color = this.spec.lamp ?? '#fff3dc';
    const glow = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    if (this.spec.handmade) { /* A painted model has no lamp to see, only a little light from above. */ }
    else if (round) this.add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 32), glow, 0, y - 0.03, 0);
    else for (const z of [-0.7, 0.7]) this.add(this.block(W - 0.5, 0.06, 0.1, 0.03), glow, 0, y, z);
    const lamp = new THREE.PointLight(color, this.spec.handmade ? 2.2 : 5, 3.4, 1.6);
    lamp.position.set(0, y - 0.25, 0.15);
    this.group.add(lamp);
  }

  private board(w: number, h: number, y: number, z: number, map: THREE.Texture): void {
    this.add(this.block(w, h, 0.14, 0.06), this.trim, 0, y, z);
    const face = this.add(new THREE.PlaneGeometry(w - 0.12, h - 0.12), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }), 0, y, z + 0.075);
    face.castShadow = false;
  }

  private buildRound(bodyH: number): number {
    const { theme } = this.spec;
    this.add(new THREE.CylinderGeometry(1.12, 1.2, 0.2, 56), this.trim, 0, 0.1, 0);
    this.add(new THREE.CylinderGeometry(1.02, 1.02, bodyH - 0.3, 56), this.paint, 0, 0.2 + (bodyH - 0.3) / 2, 0);
    // The board runs all the way round, one tile per turn.
    const boardY = bodyH + 0.02;
    this.add(new THREE.CylinderGeometry(1.72, 1.6, 0.18, 72), this.trim, 0, boardY, 0);
    const tile = this.block(0.19, 0.06, 0.27, 0.025);
    const mats = {
      start: new THREE.MeshStandardMaterial({ color: '#2E9C6A', roughness: 0.5 }),
      five: new THREE.MeshStandardMaterial({ color: '#F2BE2E', roughness: 0.3, metalness: 0.4 }),
      four: new THREE.MeshStandardMaterial({ color: '#8C6BC8', roughness: 0.5 }),
      plain: new THREE.MeshStandardMaterial({ color: theme.body, roughness: 0.55 }),
    };
    for (let i = 0; i < 40; i++) {
      // Tile 0 faces the front.
      const a = Math.PI / 2 - (i / 40) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * 1.46, boardY + 0.11, Math.sin(a) * 1.46);
      this.add(tile, i === 0 ? mats.start : i % 10 === 0 ? mats.five : i % 5 === 0 ? mats.four : mats.plain, p.x, p.y, p.z).rotation.y = Math.PI / 2 - a;
      this.tiles.push(p);
    }
    const red = new THREE.MeshPhysicalMaterial({ color: '#D9402F', roughness: 0.25, clearcoat: 1 });
    this.add(new THREE.CylinderGeometry(0.03, 0.12, 0.3, 24), red, 0, 0.18, 0, this.pawn);
    this.add(new THREE.SphereGeometry(0.095, 24, 16), red, 0, 0.36, 0, this.pawn);
    this.group.add(this.pawn);
    this.setTile(0);
    const c = bodyH + 0.16 + 1.08;
    this.add(new THREE.CylinderGeometry(0.72, 0.86, 0.3, 48), this.paint, 0, bodyH + 0.24, 0);
    this.add(new THREE.SphereGeometry(1.1, 56, 36), this.glass, 0, c, 0).renderOrder = 5;
    this.add(new THREE.CylinderGeometry(0.42, 0.56, 0.2, 48), this.paint, 0, c + 1.03, 0);
    this.add(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 16), this.metal, 0, c + 1.2, 0);
    this.board(2.3, 1.08, c + 1.8, 0, this.spec.sign);
    return c + 2.36;
  }

  private buildFront(z: number, bodyH: number): void {
    const { theme } = this.spec;
    const panel = this.add(this.block(1.9, bodyH - 0.5, 0.14, 0.06), this.trim, 0, 0.12 + (bodyH - 0.12) / 2, z);
    const f = z + 0.07;
    panel.receiveShadow = true;
    const cy = bodyH - 0.68;

    // Crank: a round dial with a bar to grip.
    this.crank.position.set(0, cy, f);
    const dial = this.add(new THREE.CylinderGeometry(0.4, 0.43, 0.12, 56), this.paint, 0, 0, 0.06, this.crank);
    dial.rotation.x = Math.PI / 2;
    this.add(new THREE.TorusGeometry(0.4, 0.035, 14, 56), this.metal, 0, 0, 0.12, this.crank);
    this.add(this.block(0.66, 0.17, 0.22, 0.08), this.metal, 0, 0, 0.2, this.crank);
    const dot = this.add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16), this.paint, 0.24, 0, 0.315, this.crank);
    dot.rotation.x = Math.PI / 2;
    this.group.add(this.crank);

    // Coin slot and price.
    this.add(this.block(0.32, 0.42, 0.06, 0.03), this.metal, -0.7, cy, f + 0.02);
    this.add(new THREE.BoxGeometry(0.035, 0.24, 0.02), this.dark, -0.7, cy, f + 0.05);
    const price = new THREE.MeshStandardMaterial({ map: paintPlate('160', 'coins', theme.sign, theme.ink), roughness: 0.5 });
    this.add(this.block(0.4, 0.4, 0.05, 0.025), this.paint, 0.7, cy, f + 0.015);
    this.add(new THREE.PlaneGeometry(0.33, 0.33), price, 0.7, cy, f + 0.045);

    // Chute with a swinging flap and a tray under it.
    const hy = 0.56;
    this.add(this.block(0.86, 0.66, 0.1, 0.05), this.paint, 0, hy, f + 0.01);
    this.add(new THREE.BoxGeometry(0.68, 0.5, 0.02), this.dark, 0, hy, f + 0.062);
    this.flap.position.set(0, hy + 0.24, f + 0.075);
    const door = this.add(this.block(0.66, 0.46, 0.03, 0.014), glass(0.04, 0.3), 0, -0.23, 0, this.flap);
    door.renderOrder = 4;
    this.group.add(this.flap);
    this.add(this.block(0.94, 0.07, 0.5, 0.03), this.paint, 0, hy - 0.33, f + 0.22);
    this.add(this.block(0.94, 0.16, 0.06, 0.03), this.paint, 0, hy - 0.27, f + 0.45);
    for (const s of [-1, 1]) this.add(this.block(0.06, 0.16, 0.5, 0.03), this.paint, s * 0.45, hy - 0.27, f + 0.22);
    this.chute.set(0, hy, f - 0.1);
    this.tray.set(0, hy - 0.08, f + 0.22);
  }

  private buildStairs(y: number): void {
    for (let i = 0; i < 5; i++) {
      const h = 0.16 + i * 0.13;
      this.add(this.block(0.4, h, 0.62, 0.05), this.paint, -0.88 + i * 0.44, y + h / 2, 0.42);
      const lamp = new THREE.MeshStandardMaterial({ color: '#b9a994', roughness: 0.35, emissive: '#FFB52E', emissiveIntensity: 0 });
      this.add(new THREE.SphereGeometry(0.1, 24, 16), lamp, -0.88 + i * 0.44, y + h + 0.05, 0.42);
      this.lamps.push(lamp);
    }
    this.setStep(0);
  }
  private buildWindow(bodyH: number): void {
    // Three clear berths across the front, in the order the capsules will drop.
    const y = bodyH + 0.5, z = D / 2 + 0.32;
    this.add(this.block(W - 0.1, 0.12, 0.72, 0.05), this.trim, 0, y - 0.44, z);
    this.add(this.block(W - 0.1, 0.1, 0.72, 0.045), this.trim, 0, y + 0.44, z);
    for (const x of [-1.15, -0.385, 0.385, 1.15]) this.add(this.block(0.07, 0.84, 0.7, 0.03), this.trim, x, y, z);
    for (let i = 0; i < 3; i++) {
      const slot = new THREE.Group();
      slot.position.set(-0.77 + i * 0.77, y, z);
      this.group.add(slot);
      this.slots.push(slot);
    }
    const front = this.add(new THREE.BoxGeometry(W - 0.14, 0.8, 0.02), this.glass, 0, y, z + 0.34);
    front.renderOrder = 6;
  }
  private buildStands(y: number): void {
    for (let i = 0; i < 3; i++) {
      const x = -0.78 + i * 0.78;
      this.add(new THREE.CylinderGeometry(0.3, 0.33, 0.14, 40), this.trim, x, y + 0.07, 0.4);
      this.add(new THREE.TorusGeometry(0.3, 0.03, 12, 40), this.metal, x, y + 0.14, 0.4).rotation.x = Math.PI / 2;
      const slot = new THREE.Group();
      slot.position.set(x, y + 0.5, 0.4);
      this.group.add(slot);
      this.slots.push(slot);
    }
  }

  /** Light the stairs up to and including the current step. */
  setStep(step: number): void {
    this.lamps.forEach((m, i) => { m.emissiveIntensity = i === step ? 1.6 : 0; m.color.set(i === step ? '#FFD98A' : i < step ? '#F2BE2E' : '#b9a994'); });
  }
  setTile(tile: number): void { this.pawn.position.copy(this.tiles[tile % 40] ?? new THREE.Vector3()); }
  /** Toys on the wishlist stands, or waiting in the preview window. Ends when all of them stand there. */
  async setSlots(ids: string[], rarities?: number[]): Promise<void> {
    await Promise.all(this.slots.map(async (slot, i) => {
      const id = ids[i];
      if (slot.userData.id === id) return;
      slot.userData.id = id;
      slot.clear();
      if (!id) return;
      await loadToy(id);
      // Another one may have taken the place by now.
      if (slot.userData.id !== id || slot.children.length) return;
      const toy = buildToy(id);
      toy.scale.setScalar(rarities ? 0.25 : 0.44);
      slot.add(toy);
      if (rarities) {
        const c = new Capsule(capsuleColor(rarities[i], this.spec.theme.capsules, i), rarities[i] === 5);
        c.group.scale.setScalar(0.325);
        c.group.rotation.x = 0.16;
        c.base.children.forEach(o => { o.castShadow = false; });
        slot.add(c.group);
      }
    }));
  }
  /** Match the heap to the number of capsules really left in a box. */
  setCount(n: number): void {
    while (this.pile.pos.length > n) { this.crowd.remove(this.pile.take()); }
    while (this.pile.pos.length < n) { this.pile.add(this.random, true); this.crowd.add(this.crowd.size); }
    this.sync();
  }
  sync(): void { this.crowd.sync(this.pile.pos, this.pile.rot, this.pile.r); }
  update(dt: number): boolean {
    const moved = this.pile.update(dt);
    if (moved) this.sync();
    return moved;
  }
}

export function capsuleColor(rarity: number, palette: string[], i: number): string {
  return rarity === 5 ? '#F2BE2E' : rarity === 4 ? '#9B7BE0' : palette[i % palette.length];
}
