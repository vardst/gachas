// The live machine: turn the crank, take the capsule, open it.
import * as THREE from 'three';
import type { Theme } from '../data/themes';
import type { PullResult } from '../engine/types';
import { play } from '../lib/sound';
import { frameCabinet, frameTable } from './camera';
import { Capsule } from './capsule';
import { Develop } from './develop';
import { Kit } from './kit';
import { addDaylight, setUpRenderer } from './light';
import { capsuleColor, Machine, type MachineSpec } from './machine';
import { Cabinet } from './cabinet';
import { setTable, type TableTop } from './table';
import { buildToy, forgetToys, loadToy } from './toys';

/** A part of the picture that is free for the toys, in pixels from its top left corner. */
export interface Area { x: number; y: number; w: number; h: number }
/** Where a revealed toy stands, as shares of the stage. */
export interface Spot { x: number; y: number; size: number }

type Ease = (t: number) => number;
const linear: Ease = t => t;
const inOut: Ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const out: Ease = t => 1 - (1 - t) ** 3;
const back: Ease = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

interface Tween { t: number; time: number; ease: Ease; run: (k: number) => void; done: () => void }
interface Bit { mesh: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; life: number; max: number }
interface Shown { toy: THREE.Group; capsule: Capsule; spot: THREE.Vector3; size: number }

const TAU = Math.PI * 2;
const NEAR = 7;
/** On the table a machine is turned a little, so that its side can be seen. */
const TURN = -0.2;

export interface StageOptions {
  spec: MachineSpec;
  theme: Theme;
  table: TableTop;
  reduced: boolean;
  /** The visitor turned the crank by hand. */
  onCrank: () => boolean;
  /** The browser took the 3D away, so this stage is of no more use. */
  onLost: () => void;
}

export class Stage {
  readonly machine: Machine;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(22, 1, 0.1, 80);
  private readonly show = new THREE.Group();
  private readonly veil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly rays: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
  private readonly kit = new Kit();
  private readonly canvas: HTMLCanvasElement;
  private readonly opt: StageOptions;
  private readonly dropLight: () => void;
  private readonly develop: Develop;
  private tweens: Tween[] = [];
  private bits: Bit[] = [];
  private shown: Shown[] = [];
  private speed = 1;
  private raf = 0;
  private last = 0;
  private dirty = true;
  private dead = false;
  private aspect = 1;
  private guard = 0;
  /** Slow pictures in a row, and how far the quality has been turned down for them. */
  private late = 0;
  private thrift = 0;
  private clicks = 0;
  private grab: { angle: number; turned: number; id: number } | null = null;
  private moved = false;
  /** Where across the picture the machine stands. */
  private at = 0.5;
  /** The height of its part in pixels, and the free places around the lettering by their middles. */
  private inner = 1;
  private free: Area[] = [];
  private readonly collection: Cabinet;
  private owned: string[] = [];
  busy = false;
  /** On a narrow screen the camera can go up to the cabinet. */
  near = false;
  private shape: Parameters<Stage['resize']> | null = null;
  /** True when the click that is about to arrive only ends a turn of the crank. */
  private tail = false;

  constructor(canvas: HTMLCanvasElement, opt: StageOptions) {
    this.canvas = canvas;
    this.opt = opt;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    setUpRenderer(this.renderer);
    const { sun, drop } = addDaylight(this.scene, this.renderer);
    this.dropLight = drop;
    this.develop = new Develop(this.renderer, this.scene, this.cam, sun);
    this.machine = new Machine(opt.spec);
    this.scene.add(this.machine.group, this.cam);
    this.cam.add(this.show);
    this.machine.group.rotation.y = TURN;
    setTable(this.kit, this.scene, { top: opt.table, turn: TURN, round: opt.spec.dist === 'sugoroku', onChange: () => this.wake() });
    this.collection = new Cabinet(this.kit, opt.theme.body, opt.theme.trim, ({ sugoroku: 0.3, preview: 0.12 } as Partial<Record<string, number>>)[opt.spec.dist] ?? 0, () => this.wake());
    this.scene.add(this.collection.group);

    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color(opt.table.wall).multiplyScalar(0.8), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    this.veil.position.z = -NEAR - 1.6;
    this.veil.renderOrder = 10;
    this.veil.visible = false;
    const star = new THREE.Shape();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      star.moveTo(0, 0);
      star.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
      star.lineTo(Math.cos(a + TAU / 28) * 9, Math.sin(a + TAU / 28) * 9);
      star.lineTo(0, 0);
    }
    this.rays = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: '#F7C93E', transparent: true, opacity: 0, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    this.rays.position.z = -NEAR - 1.5;
    this.rays.renderOrder = 11;
    this.rays.visible = false;
    this.show.add(this.veil, this.rays);
    this.show.traverse(o => { o.frustumCulled = false; });

    // The machine casts the shadows, and it only moves when it is played.
    this.renderer.shadowMap.autoUpdate = false;
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('touchstart', this.onTouch, { passive: false });
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    document.addEventListener('visibilitychange', this.onVisible);
    this.raf = requestAnimationFrame(this.tick);
  }

  /**
   * The canvas is `w` by `h`; the machine fills only the part from `top` down for `inner` pixels.
   * The room goes on above and below it, under the menu and the buttons. `at` is where across the
   * picture the machine stands. `free` lists the places where the toys that come out may stand;
   * without any, the machine stands behind its cabinet and the toys fill its part of the picture.
   */
  resize(w: number, h: number, top: number, inner: number, at: number, clear: number, free: Area[]): void {
    if (!w || !h || !inner) return;
    this.shape = [w, h, top, inner, at, clear, free];
    this.at = at;
    this.aspect = w / inner;
    this.inner = inner;
    const front = free.length === 0;
    // From pixels to the space the toys stand in, where the middle of the machine's part is zero.
    const u = this.viewH() / inner;
    this.free = free.map(a => ({ x: (a.x + a.w / 2 - at * w) * u, y: (top + inner / 2 - a.y - a.h / 2) * u, w: a.w * u, h: a.h * u }));
    this.collection.arrange(front);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1, 0.75, 0.6][this.thrift]));
    this.renderer.setSize(w, h, false);
    this.develop.resize();
    const around = new THREE.Box3().setFromObject(this.collection.group);
    if (!front) this.near = false;
    if (this.near) frameCabinet(this.cam, w / inner, around);
    else frameTable(this.cam, this.machine.top, w / inner, front, at, clear / inner, new THREE.Vector3(around.min.x, 0, around.max.z));
    this.cam.setViewOffset(w, inner, (0.5 - at) * w, -top, w, h);
    // On a narrow screen the cabinet stands well in front of the machine, and both must be sharp.
    this.develop.lens = front ? 0.05 : 0.23;
    this.develop.focus = this.cam.position.distanceTo(this.near ? around.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, this.machine.top / 2, front ? 3 : 0.7));
    this.layout();
    this.wake();
  }
  destroy(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    window.clearInterval(this.guard);
    this.finishAll();
    this.collection.close();
    const c = this.canvas;
    c.removeEventListener('webglcontextlost', this.onLost);
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('touchstart', this.onTouch);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.dropLight();
    this.develop.dispose();
    this.kit.dispose();
    forgetToys();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
  wake(): void { this.dirty = true; }
  /** Hurry the running animation along. */
  skip(): void { if (this.busy) this.speed = 7; }

  // ---- the turn ----

  /** Run one purchase from coin to open capsules. `count` is how many capsules stay in a box afterwards. */
  async play(results: PullResult[], left: number | null, after: () => void): Promise<Spot[]> {
    this.busy = true;
    this.speed = 1;
    // A hidden or overloaded tab draws nothing. The turn must still come to its end.
    window.clearInterval(this.guard);
    this.guard = window.setInterval(() => { if (performance.now() - this.last > 900) this.advance(0.5); }, 500);
    try { return await this.run(results, left, after); } finally {
      window.clearInterval(this.guard);
      this.speed = 1;
      this.busy = false;
      this.wake();
    }
  }
  private async run(results: PullResult[], left: number | null, after: () => void): Promise<Spot[]> {
    const here = Promise.all(results.map(r => loadToy(r.unit.id)));
    await this.clear();
    await this.approach(false);
    const ten = results.length > 1;
    const crank = this.machine.crank;
    if (!this.opt.reduced && !results[0].sparkRedeemed && !results[0].shardCraft) {
      if (crank.rotation.z === 0) await this.dropCoin();
      const from = crank.rotation.z;
      const to = -TAU * (ten ? 2 : 1);
      this.machine.pile.shake(ten ? 1.7 : 1.1);
      this.clicks = 0;
      await this.tween(ten ? 1 : 0.75, k => {
        crank.rotation.z = from + (to - from) * k;
        this.ratchet();
      }, inOut);
      crank.rotation.z = 0;
    }
    if (left !== null) this.machine.setCount(left);
    // On a slow computer the capsules would hang in the air for a long time.
    if (this.opt.reduced || this.thrift > 1) { this.machine.pile.shake(1.1); this.machine.pile.settle(); this.machine.sync(); }
    after();

    await here;
    const { at: spots, size } = this.plan(results.length);
    this.shown = results.map((r, i) => {
      const capsule = new Capsule(capsuleColor(r.rarity, this.opt.theme.capsules, r.unit.name.length + i), r.rarity === 5);
      const toy = buildToy(r.unit.id);
      toy.visible = false;
      for (const o of [capsule.group, toy]) o.traverse(m => { m.renderOrder = 12; m.castShadow = false; m.receiveShadow = false; });
      capsule.lid.traverse(m => { m.renderOrder = 13; });
      capsule.group.visible = false;
      this.show.add(capsule.group, toy);
      return { toy, capsule, spot: spots[i], size };
    });
    if (this.opt.reduced) {
      this.veil.visible = true;
      this.veil.material.opacity = 0.992;
      this.shown.forEach(s => { s.toy.visible = true; s.toy.position.copy(s.spot); s.toy.scale.setScalar(s.size); });
    } else {
      const fly = this.shown.map((s, i) => this.deliver(s, i, ten));
      this.fadeVeil(0.992, 0.45, ten ? 0.15 : 0.5);
      await Promise.all(fly);
      await Promise.all(results.map((r, i) => this.open(this.shown[i], r, ten ? i * 0.11 : 0, ten)));
    }
    return this.spots();
  }

  /** Put the toys away and show the machine again. */
  async clear(): Promise<void> {
    if (this.shown.length === 0) return;
    const old = this.shown;
    this.shown = [];
    const { collection } = this;
    if (!this.opt.reduced) {
      // Each toy walks over to its own place on the table.
      this.fadeVeil(0, 0.35);
      await Promise.all(old.map(async (s, i) => {
        if (!this.owned.includes(s.toy.userData.id as string)) { s.toy.visible = false; return; }
        const p = collection.spot(s.toy.userData.id as string);
        const to = this.show.worldToLocal(p.at.clone()), from = s.toy.position.clone(), r = s.toy.rotation.y;
        await this.wait(i * 0.04);
        await this.tween(0.55, k => {
          // The glass goes up for a 5★ and comes down over it.
          collection.lift(p.id, Math.sin(Math.min(1, k * 1.6) * Math.PI / 2));
          s.toy.position.lerpVectors(from, to, k);
          s.toy.position.y += Math.sin(k * Math.PI) * 0.5;
          s.toy.scale.setScalar(s.size + (p.size - s.size) * k);
          s.toy.rotation.y = r + (p.turn - r) * k;
        }, inOut);
        play('drop');
        s.toy.visible = false;
        collection.show(p.id);
        await this.tween(0.3, k => collection.lift(p.id, 1 - k), inOut);
      }));
    }
    this.veil.visible = this.rays.visible = false;
    this.veil.material.opacity = this.rays.material.opacity = 0;
    old.forEach(s => { this.show.remove(s.toy, s.capsule.group); s.capsule.dispose(); });
    this.bits.forEach(b => this.show.remove(b.mesh));
    this.bits = [];
    collection.sync(this.owned);
    this.wake();
  }
  /** The toys won so far. New ones appear on the table once they are put away. */
  setOwned(ids: string[]): void {
    this.owned = ids;
    if (this.shown.length || this.busy) return;
    this.collection.sync(ids);
    this.wake();
  }
  /** The toy on the table under the pointer, and where its name can be written. */
  toyAt(e: { clientX: number; clientY: number }): { id: string; x: number; y: number } | null {
    if (this.busy || this.shown.length) return null;
    const box = this.canvas.getBoundingClientRect();
    let best: { id: string; x: number; y: number } | null = null, near = this.near ? 1.5 : 1;
    for (const id of this.collection.ids()) {
      const { at, size } = this.collection.spot(id);
      const px = (v: THREE.Vector3) => { const p = v.project(this.cam); return { x: ((p.x + 1) / 2) * box.width, y: ((1 - p.y) / 2) * box.height }; };
      const c = px(at.clone()), up = px(at.clone().setY(at.y + size));
      const r = Math.max(14, c.y - up.y), d = Math.hypot(e.clientX - box.left - c.x, e.clientY - box.top - c.y) / r;
      // Of two that overlap, the one in front was added with a greater z.
      if (d < near) { near = d; best = { id, x: c.x / box.width, y: up.y / box.height }; }
    }
    return best;
  }
  /** Is this point on the cabinet, as it stands in front of the machine on a narrow screen? */
  onCabinet(e: { clientX: number; clientY: number }): boolean {
    if (!this.shape || this.shape[6].length || this.busy || this.shown.length) return false;
    const box = this.canvas.getBoundingClientRect(), around = new THREE.Box3().setFromObject(this.collection.group);
    const a = new THREE.Vector3(around.min.x, around.min.y, around.max.z).project(this.cam), b = new THREE.Vector3(around.max.x, around.max.y, around.min.z).project(this.cam);
    const x = ((e.clientX - box.left) / box.width) * 2 - 1, y = 1 - ((e.clientY - box.top) / box.height) * 2;
    return x > a.x && x < b.x + (b.x - a.x) * 0.05 && y > a.y && y < b.y;
  }
  /** Go up to the cabinet, or back to where all of the machine is in the picture. */
  async approach(near: boolean): Promise<void> {
    if (near === this.near || !this.shape) return;
    const { cam } = this, p0 = cam.position.clone(), q0 = cam.quaternion.clone();
    this.near = near;
    this.resize(...this.shape);
    if (this.opt.reduced) return;
    const p1 = cam.position.clone(), q1 = cam.quaternion.clone();
    await this.tween(0.5, k => { cam.position.lerpVectors(p0, p1, k); cam.quaternion.slerpQuaternions(q0, q1, k); cam.updateMatrixWorld(); }, inOut);
  }
  /** A toy that is touched jumps. */
  hop(id: string): void {
    const toy = this.collection.get(id);
    if (!toy || this.opt.reduced) return;
    const { at, size } = this.collection.local(id);
    void this.tween(0.4, k => {
      const q = 1 + Math.sin(k * Math.PI * 2) * 0.08;
      toy.position.y = at.y + Math.sin(k * Math.PI) * size * 0.45;
      toy.scale.set(size / q, size * q, size / q);
    });
  }

  private async dropCoin(): Promise<void> {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.025, 32),
      new THREE.MeshStandardMaterial({ color: '#F2BE2E', metalness: 0.8, roughness: 0.25 }),
    );
    const slot = new THREE.Vector3(-0.7, this.machine.crank.position.y, this.machine.crank.position.z + 0.04);
    this.machine.group.add(coin);
    await this.tween(0.26, k => {
      coin.position.set(slot.x - (1 - k) * 0.5, slot.y + Math.sin(k * Math.PI) * 0.35 - (1 - k) * 0.3, slot.z + (1 - k) * 1.6);
      coin.rotation.set(0, 0, Math.PI / 2);
      coin.rotation.y = (1 - k) * 6;
    }, out);
    play('coin');
    await this.tween(0.1, k => coin.scale.setScalar(1 - k * 0.98));
    this.machine.group.remove(coin);
    coin.geometry.dispose();
  }

  private async deliver(s: Shown, i: number, ten: boolean): Promise<void> {
    const { chute, tray, flap } = this.machine;
    const g = s.capsule.group;
    const world = (v: THREE.Vector3) => this.show.worldToLocal(this.machine.group.localToWorld(v.clone()));
    const a = world(chute), b = world(tray);
    await this.wait(ten ? i * 0.07 : 0);
    g.visible = true;
    play('drop');
    const small = 0.24;
    await this.tween(ten ? 0.14 : 0.3, k => {
      g.position.lerpVectors(a, b, k);
      if (!ten) g.position.y += Math.abs(Math.sin(k * Math.PI * 2)) * 0.1 * (1 - k);
      g.rotation.x = k * 4;
      g.scale.setScalar(small);
      flap.rotation.x = -Math.sin(k * Math.PI) * 1.1;
    }, out);
    if (!ten) await this.wait(0.22);
    const big = s.size * 1.12;
    const r0 = g.rotation.x;
    await this.tween(ten ? 0.42 : 0.55, k => {
      g.position.lerpVectors(b, s.spot, k);
      g.position.y += Math.sin(k * Math.PI) * 0.35;
      g.scale.setScalar(small + (big - small) * k);
      g.rotation.x = r0 + (TAU + 0.12 - r0) * k;
      g.rotation.z = Math.sin(k * Math.PI) * 0.6;
    }, inOut);
  }

  private async open(s: Shown, r: PullResult, delay: number, ten: boolean): Promise<void> {
    const g = s.capsule.group;
    await this.wait(delay);
    // A rarer capsule takes a little longer to give.
    const effort = (r.rarity === 5 ? 0.75 : r.rarity === 4 ? 0.4 : 0.2) * (ten ? 0.6 : 1);
    if (r.rarity === 5 && !ten) this.glow(s.spot, effort);
    await this.tween(effort, k => {
      g.rotation.z = Math.sin(k * effort * 62) * 0.13 * k;
      g.scale.setScalar(s.size * 1.12 * (1 + k * 0.06));
    }, linear);
    play('pop');
    if (r.rarity === 5) play('five'); else if (r.rarity === 4 && !ten) play('four');
    if (r.rarity >= 4) this.burst(s.spot, s.size, r.rarity === 5 ? (ten ? 26 : 54) : 14, r.rarity);
    s.toy.visible = true;
    s.toy.position.copy(s.spot);
    const { lid, base } = s.capsule;
    await Promise.all([
      this.tween(0.5, k => {
        lid.position.set(k * 1.1, k * 2.4 - k * k * 0.6, 0);
        lid.rotation.z = -k * 2.4;
        base.position.set(-k * 0.5, -k * k * 2.8, 0);
        base.rotation.z = k * 1.6;
        g.scale.setScalar(s.size * 1.12 * (1 - k * 0.75));
      }, linear).then(() => { g.visible = false; }),
      this.tween(0.5, k => s.toy.scale.setScalar(Math.max(0.001, s.size * k)), back),
      this.tween(0.75, k => { s.toy.rotation.y = -0.35 - (1 - k) * 5; }, out),
    ]);
  }

  private glow(at: THREE.Vector3, time: number): void {
    this.rays.visible = true;
    this.rays.position.x = at.x; this.rays.position.y = at.y;
    void this.tween(time, k => { this.rays.material.opacity = 0.5 * k; }, out);
  }
  private burst(at: THREE.Vector3, size: number, count: number, rarity: number): void {
    const colors = rarity === 5 ? ['#F7C93E', '#F2695C', '#5CC7A4', '#62B4E6', '#EE7FA0'] : ['#9B7BE0', '#D9C9FA'];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(scrap, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide, toneMapped: false, transparent: true }));
      mesh.renderOrder = 14;
      mesh.position.copy(at);
      mesh.scale.setScalar(size * (0.1 + Math.random() * 0.12));
      const a = Math.random() * TAU, v = size * (2.5 + Math.random() * 5);
      this.show.add(mesh);
      this.bits.push({
        mesh, v: new THREE.Vector3(Math.cos(a) * v, Math.sin(a) * v + size * 2.5, Math.random() * size),
        spin: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), life: 0, max: 1.1 + Math.random() * 0.8,
      });
    }
  }
  private fadeVeil(to: number, time: number, delay = 0): void {
    const from = this.veil.material.opacity;
    this.veil.visible = true;
    void this.wait(delay).then(() => this.tween(time, k => { this.veil.material.opacity = from + (to - from) * k; }));
  }
  private ratchet(): void {
    const n = Math.floor(Math.abs(this.machine.crank.rotation.z) / 0.42);
    if (n !== this.clicks) { this.clicks = n; play('ratchet'); }
  }

  // ---- where the toys stand ----

  private viewH(): number { return 2 * NEAR * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)); }
  /** The places for `n` toys: of the free areas, the one where they can be largest. */
  private plan(n: number): { size: number; at: THREE.Vector3[] } {
    const H = this.viewH();
    if (!this.free.length) {
      const cols = n === 1 ? 1 : this.aspect > 1.25 ? 5 : this.aspect > 0.72 ? 4 : 3;
      const rows = Math.ceil(n / cols), w = (H * this.aspect * 0.96) / cols, h = (H * 0.9) / rows;
      return n === 1 ? { size: Math.min(w * 0.3, h * 0.24), at: rowsOf(n, cols, 0, h * 0.06, w, h) }
        : { size: Math.min(w * 0.36, h * 0.3), at: rowsOf(n, cols, 0, h * 0.08, w, h) };
    }
    // The name under a toy has a fixed size on the screen.
    const label = ((n === 1 ? 110 : 44) * H) / this.inner;
    let best = { size: 0, at: [] as THREE.Vector3[] };
    for (const a of this.free) for (const cols of n === 1 ? [1] : [5, 2]) {
      const rows = Math.ceil(n / cols), w = a.w / cols, h = a.h / rows;
      const size = Math.min(w * (n === 1 ? 0.3 : 0.36), (h - label) * (n === 1 ? 0.3 : 0.42));
      if (size > best.size) best = { size, at: rowsOf(n, cols, a.x, a.y + label / 2, w, h) };
    }
    return best;
  }
  private toShare(p: THREE.Vector3, size: number): Spot {
    const H = this.viewH(), W = H * this.aspect;
    return { x: this.at + p.x / W, y: 0.5 - p.y / H, size: size / H };
  }
  /** New places for the toys on show, after the stage changed shape. */
  private layout(): void {
    const n = this.shown.length;
    if (!n || this.busy) return;
    const { at: spots, size } = this.plan(n);
    this.shown.forEach((s, i) => { s.spot.copy(spots[i]); s.size = size; s.toy.position.copy(spots[i]); s.toy.scale.setScalar(size); });
    this.rays.position.x = spots[0].x; this.rays.position.y = spots[0].y;
  }
  spots(): Spot[] { const n = this.shown.length; if (!n) return []; const { at, size } = this.plan(n); return at.map(p => this.toShare(p, size)); }

  // ---- time ----

  private tween(time: number, run: (k: number) => void, ease: Ease = linear): Promise<void> {
    if (this.dead) { run(1); return Promise.resolve(); }
    return new Promise(done => { this.tweens.push({ t: 0, time, ease, run, done }); this.wake(); });
  }
  private wait(time: number): Promise<void> { return time > 0 ? this.tween(time, () => {}) : Promise.resolve(); }
  private finishAll(): void { const all = this.tweens; this.tweens = []; all.forEach(t => t.done()); }

  private readonly tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const gap = Math.min(0.25, (now - this.last) / 1000 || 0);
    // The heap needs small steps, but a turn takes the same time on every computer.
    const dt = Math.min(0.05, gap);
    this.last = now;
    this.ease(gap);
    this.advance(gap * this.speed);
    if (this.machine.update(dt)) this.dirty = true;
    for (const b of this.bits) {
      b.life += dt;
      b.v.y -= dt * 2.6;
      b.v.multiplyScalar(1 - dt * 1.6);
      b.mesh.position.addScaledVector(b.v, dt);
      b.mesh.rotation.x += b.spin.x * dt; b.mesh.rotation.y += b.spin.y * dt; b.mesh.rotation.z += b.spin.z * dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (b.max - b.life) / 0.3);
      this.dirty = true;
    }
    this.bits = this.bits.filter(b => { if (b.life < b.max) return true; this.show.remove(b.mesh); return false; });
    if (this.shown.length && !this.busy && !this.opt.reduced) {
      this.shown.forEach((s, i) => { s.toy.rotation.y = -0.35 + Math.sin(now / 1400 + i) * 0.35; });
      this.rays.rotation.z += dt * 0.12;
      this.dirty = true;
    }
    if (this.dirty) {
      this.renderer.shadowMap.needsUpdate = true;
      this.dirty = false;
      this.develop.draw();
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).drawn = this.renderer.info.render;
    } else if (!this.develop.done && !this.busy && !this.shown.length && !this.grab && this.thrift < 2 && !document.hidden) {
      this.develop.more(gap);
      this.late = 0;
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).developed = this.develop.done;
    }
  };
  /** A computer that cannot keep up gets a coarser picture. */
  private ease(gap: number): void {
    this.late = gap > 0.045 ? this.late + 1 : Math.max(0, this.late - 1);
    if (this.late < 15 || this.thrift === 3) return;
    this.late = 0;
    this.thrift++;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1, 0.75, 0.6][this.thrift]));
    this.develop.resize();
    this.wake();
  }
  /** Move every running animation on by `dt` seconds. */
  private advance(dt: number): void {
    if (!this.tweens.length) return;
    const now = this.tweens;
    for (const t of now) { t.t += dt; t.run(t.ease(Math.min(1, t.t / t.time))); }
    this.tweens = this.tweens.filter(t => t.t < t.time);
    now.forEach(t => { if (t.t >= t.time) t.done(); });
    this.dirty = true;
  }
  private readonly onLost = (e: Event): void => { e.preventDefault(); if (!this.dead) this.opt.onLost(); };
  private readonly onVisible = (): void => { this.last = performance.now(); this.wake(); };

  // ---- hands on the crank ----

  private crankAngle(e: { clientX: number; clientY: number }): { angle: number; near: boolean } {
    const box = this.canvas.getBoundingClientRect();
    const at = (x: number) => {
      const p = this.machine.crank.localToWorld(new THREE.Vector3(x, 0, 0.2)).project(this.cam);
      return { x: box.left + ((p.x + 1) / 2) * box.width, y: box.top + ((1 - p.y) / 2) * box.height };
    };
    const c = at(0), edge = at(0.5);
    const r = Math.hypot(edge.x - c.x, edge.y - c.y);
    const dx = e.clientX - c.x, dy = e.clientY - c.y;
    return { angle: Math.atan2(dy, dx), near: Math.hypot(dx, dy) < Math.max(r * 1.15, 30) };
  }
  /** Is this point on the machine? A click anywhere on it buys a turn. */
  hits(e: { clientX: number; clientY: number }): boolean {
    const box = this.canvas.getBoundingClientRect();
    const at = (x: number, y: number) => new THREE.Vector3(x, y, 1).project(this.cam);
    const a = at(-1.35, 0), b = at(1.35, this.machine.top);
    const x = ((e.clientX - box.left) / box.width) * 2 - 1, y = 1 - ((e.clientY - box.top) / box.height) * 2;
    return x > a.x && x < b.x && y > a.y && y < b.y;
  }
  /** A finger on the crank turns it; anywhere else it scrolls the page. */
  private readonly onTouch = (e: TouchEvent): void => {
    if (!this.busy && !this.shown.length && !this.near && !this.onCabinet(e.touches[0]) && this.crankAngle(e.touches[0]).near) e.preventDefault();
  };
  /** Ask once per click whether it was meant for the crank. */
  tookClick(): boolean { const t = this.tail; this.tail = false; return t; }
  private readonly onDown = (e: PointerEvent): void => {
    this.tail = false;
    // Behind the cabinet the crank is out of reach.
    if (this.busy || this.shown.length || this.near || this.onCabinet(e)) return;
    const { angle, near } = this.crankAngle(e);
    if (!near) return;
    this.tail = true;
    this.grab = { angle, turned: 0, id: e.pointerId };
    this.moved = false;
    this.clicks = 0;
    this.canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  private readonly onMove = (e: PointerEvent): void => {
    if (this.grab && e.pointerId === this.grab.id) {
      const { angle } = this.crankAngle(e);
      let d = angle - this.grab.angle;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      this.grab.angle = angle;
      this.grab.turned = Math.max(0, this.grab.turned + d);
      if (this.grab.turned > 0.12) this.moved = true;
      this.machine.crank.rotation.z = -this.grab.turned;
      this.ratchet();
      if (this.moved) this.machine.pile.shake(0.25);
      this.wake();
      if (this.grab.turned > 2.8) this.letGo(true);
      return;
    }
    if (e.pointerType === 'mouse') {
      this.canvas.style.cursor = this.busy || this.shown.length ? 'pointer' : this.crankAngle(e).near ? 'grab' : this.hits(e) ? 'pointer' : '';
    }
  };
  private readonly onUp = (e: PointerEvent): void => {
    if (!this.grab || e.pointerId !== this.grab.id) return;
    this.letGo(e.type === 'pointerup' && !this.moved);
  };
  private letGo(buy: boolean): void {
    this.grab = null;
    const crank = this.machine.crank;
    if (buy && this.opt.onCrank()) return;
    const from = crank.rotation.z;
    if (from !== 0) void this.tween(0.25, k => { if (!this.busy) crank.rotation.z = from * (1 - k); }, out);
  }
}

const scrap = new THREE.PlaneGeometry(1, 0.6);

/** Places in rows around a middle, each row centred. */
function rowsOf(n: number, cols: number, x: number, y: number, w: number, h: number): THREE.Vector3[] {
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    return new THREE.Vector3(x + ((i % cols) - (inRow - 1) / 2) * w, y + ((rows - 1) / 2 - row) * h, -NEAR);
  });
}
