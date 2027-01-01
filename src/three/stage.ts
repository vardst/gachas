// The live machine: turn the crank, take the capsule, open it.
import * as THREE from 'three';
import type { Theme } from '../data/themes';
import type { PullResult } from '../engine/types';
import { play } from '../lib/sound';
import { frame } from './camera';
import { Capsule } from './capsule';
import { addLight, setUpRenderer } from './light';
import { capsuleColor, Machine, type MachineSpec } from './machine';
import { buildToy, forgetToys } from './toys';

/** Where a revealed toy stands, as shares of the stage. */
export interface Spot { x: number; y: number; size: number }

type Ease = (t: number) => number;
const linear: Ease = t => t;
const inOut: Ease = t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const out: Ease = t => 1 - (1 - t) ** 3;
const inQuad: Ease = t => t * t;
const back: Ease = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

interface Tween { t: number; time: number; ease: Ease; run: (k: number) => void; done: () => void }
interface Bit { mesh: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; life: number; max: number }
interface Shown { toy: THREE.Group; capsule: Capsule; spot: THREE.Vector3; size: number }

const TAU = Math.PI * 2;
const NEAR = 7;
/** How far behind the machine the wall stands. */
const BACK = 1.5;

export interface StageOptions {
  spec: MachineSpec;
  theme: Theme;
  wall: string;
  reduced: boolean;
  /** The visitor turned the crank by hand. */
  onCrank: () => boolean;
}

export class Stage {
  readonly machine: Machine;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(22, 1, 0.1, 80);
  private readonly show = new THREE.Group();
  private readonly veil: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly rays: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
  private readonly canvas: HTMLCanvasElement;
  private readonly opt: StageOptions;
  private readonly dropLight: () => void;
  private tweens: Tween[] = [];
  private bits: Bit[] = [];
  private shown: Shown[] = [];
  private speed = 1;
  private raf = 0;
  private last = 0;
  private dirty = true;
  private dead = false;
  private aspect = 1;
  private clicks = 0;
  private grab: { angle: number; turned: number; id: number } | null = null;
  private moved = false;
  private look = 0;
  private lookTo = 0;
  busy = false;
  /** True when the click that is about to arrive only ends a turn of the crank. */
  private tail = false;

  constructor(canvas: HTMLCanvasElement, opt: StageOptions) {
    this.canvas = canvas;
    this.opt = opt;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    setUpRenderer(this.renderer);
    this.dropLight = addLight(this.scene, this.renderer);
    this.machine = new Machine(opt.spec);
    this.scene.add(this.machine.group, this.cam);
    this.cam.add(this.show);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 12 + BACK), new THREE.ShadowMaterial({ opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = 6 - BACK / 2;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.ShadowMaterial({ opacity: 0.13 }));
    wall.position.set(0, 7, -BACK);
    ground.receiveShadow = wall.receiveShadow = true;
    this.scene.add(ground, wall);

    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: opt.wall, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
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

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('touchstart', this.onTouch, { passive: false });
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('pointerleave', this.onLeave);
    document.addEventListener('visibilitychange', this.onVisible);
    this.raf = requestAnimationFrame(this.tick);
  }

  resize(w: number, h: number): void {
    if (!w || !h) return;
    this.aspect = w / h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    frame(this.cam, this.machine.top, 3.5, this.aspect, 1.1);
    this.layout();
    this.wake();
  }
  destroy(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.finishAll();
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('touchstart', this.onTouch);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    c.removeEventListener('pointerleave', this.onLeave);
    document.removeEventListener('visibilitychange', this.onVisible);
    this.dropLight();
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
    await this.clear();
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
    after();

    const spots = this.grid(results.length);
    this.shown = results.map((r, i) => {
      const capsule = new Capsule(capsuleColor(r.rarity, this.opt.theme.capsules, r.unit.name.length + i), r.rarity === 5);
      const toy = buildToy(r.unit.id);
      toy.visible = false;
      for (const o of [capsule.group, toy]) o.traverse(m => { m.renderOrder = 12; m.castShadow = false; m.receiveShadow = false; });
      capsule.lid.traverse(m => { m.renderOrder = 13; });
      capsule.group.visible = false;
      this.show.add(capsule.group, toy);
      return { toy, capsule, spot: spots[i], size: this.sizeFor(results.length) };
    });
    if (this.opt.reduced) {
      this.veil.visible = true;
      this.veil.material.opacity = 0.96;
      this.shown.forEach(s => { s.toy.visible = true; s.toy.position.copy(s.spot); s.toy.scale.setScalar(s.size); });
    } else {
      const fly = this.shown.map((s, i) => this.deliver(s, i, ten));
      this.fadeVeil(0.96, 0.45, ten ? 0.15 : 0.5);
      await Promise.all(fly);
      await Promise.all(results.map((r, i) => this.open(this.shown[i], r, ten ? i * 0.11 : 0, ten)));
    }
    this.speed = 1;
    this.busy = false;
    this.wake();
    return spots.map(p => this.toShare(p, this.sizeFor(results.length)));
  }

  /** Put the toys away and show the machine again. */
  async clear(): Promise<void> {
    if (this.shown.length === 0) return;
    const old = this.shown;
    this.shown = [];
    if (!this.opt.reduced) {
      this.fadeVeil(0, 0.22);
      await this.tween(0.2, k => old.forEach(s => s.toy.scale.setScalar(Math.max(0.001, s.size * (1 - k)))), inQuad);
    }
    this.veil.visible = this.rays.visible = false;
    this.veil.material.opacity = this.rays.material.opacity = 0;
    old.forEach(s => { this.show.remove(s.toy, s.capsule.group); s.capsule.dispose(); });
    this.bits.forEach(b => this.show.remove(b.mesh));
    this.bits = [];
    this.wake();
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
  private cols(n: number): number { return n === 1 ? 1 : this.aspect > 1.25 ? 5 : this.aspect > 0.72 ? 4 : 3; }
  private cell(n: number): { w: number; h: number; rows: number; cols: number } {
    const H = this.viewH(), cols = this.cols(n), rows = Math.ceil(n / cols);
    return { w: (H * this.aspect * 0.96) / cols, h: (H * 0.9) / rows, rows, cols };
  }
  private sizeFor(n: number): number {
    const { w, h } = this.cell(n);
    return n === 1 ? Math.min(w * 0.3, h * 0.24) : Math.min(w * 0.36, h * 0.3);
  }
  private grid(n: number): THREE.Vector3[] {
    const { w, h, rows, cols } = this.cell(n);
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
      const x = ((i % cols) - (inRow - 1) / 2) * w;
      const y = n === 1 ? h * 0.06 : ((rows - 1) / 2 - row) * h + h * 0.08;
      return new THREE.Vector3(x, y, -NEAR);
    });
  }
  private toShare(p: THREE.Vector3, size: number): Spot {
    const H = this.viewH(), W = H * this.aspect;
    return { x: 0.5 + p.x / W, y: 0.5 - p.y / H, size: size / H };
  }
  /** New places for the toys on show, after the stage changed shape. */
  private layout(): void {
    const n = this.shown.length;
    if (!n || this.busy) return;
    const spots = this.grid(n), size = this.sizeFor(n);
    this.shown.forEach((s, i) => { s.spot.copy(spots[i]); s.size = size; s.toy.position.copy(spots[i]); s.toy.scale.setScalar(size); });
    this.rays.position.x = spots[0].x; this.rays.position.y = spots[0].y;
  }
  /** Height of the line where wall and floor meet, as a share of the stage. */
  horizon(): number { return (1 - new THREE.Vector3(0, 0, -BACK).project(this.cam).y) / 2; }
  spots(): Spot[] { const n = this.shown.length; return this.grid(n).map(p => this.toShare(p, this.sizeFor(n))); }

  // ---- time ----

  private tween(time: number, run: (k: number) => void, ease: Ease = linear): Promise<void> {
    if (this.dead) { run(1); return Promise.resolve(); }
    return new Promise(done => { this.tweens.push({ t: 0, time, ease, run, done }); this.wake(); });
  }
  private wait(time: number): Promise<void> { return time > 0 ? this.tween(time, () => {}) : Promise.resolve(); }
  private finishAll(): void { const all = this.tweens; this.tweens = []; all.forEach(t => t.done()); }

  private readonly tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    const fast = dt * this.speed;
    if (this.tweens.length) {
      const done: Tween[] = [];
      for (const t of this.tweens) {
        t.t += fast;
        t.run(t.ease(Math.min(1, t.t / t.time)));
        if (t.t >= t.time) done.push(t);
      }
      this.tweens = this.tweens.filter(t => !done.includes(t));
      done.forEach(t => t.done());
      this.dirty = true;
    }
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
    if (Math.abs(this.look - this.lookTo) > 0.001) {
      this.look += (this.lookTo - this.look) * Math.min(1, dt * 6);
      this.machine.group.rotation.y = this.look;
      this.dirty = true;
    }
    if (this.dirty) { this.dirty = false; this.renderer.render(this.scene, this.cam); }
  };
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
  /** A finger on the crank turns it; anywhere else it scrolls the page. */
  private readonly onTouch = (e: TouchEvent): void => {
    if (!this.busy && !this.shown.length && this.crankAngle(e.touches[0]).near) e.preventDefault();
  };
  /** Ask once per click whether it was meant for the crank. */
  tookClick(): boolean { const t = this.tail; this.tail = false; return t; }
  private readonly onDown = (e: PointerEvent): void => {
    this.tail = false;
    if (this.busy || this.shown.length) return;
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
      const box = this.canvas.getBoundingClientRect();
      if (!this.opt.reduced) this.lookTo = ((e.clientX - box.left) / box.width - 0.5) * 0.32;
      this.canvas.style.cursor = this.busy || this.shown.length ? 'pointer' : this.crankAngle(e).near ? 'grab' : '';
    }
  };
  private readonly onUp = (e: PointerEvent): void => {
    if (!this.grab || e.pointerId !== this.grab.id) return;
    this.letGo(e.type === 'pointerup' && !this.moved);
  };
  private readonly onLeave = (): void => { this.lookTo = 0; };
  private letGo(buy: boolean): void {
    this.grab = null;
    const crank = this.machine.crank;
    if (buy && this.opt.onCrank()) return;
    const from = crank.rotation.z;
    if (from !== 0) void this.tween(0.25, k => { if (!this.busy) crank.rotation.z = from * (1 - k); }, out);
  }
}

const scrap = new THREE.PlaneGeometry(1, 0.6);
