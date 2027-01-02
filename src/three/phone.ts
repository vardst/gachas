// The machine on a phone, played with the hands: put a coin in the slot, twist the capsule open,
// pull the cabinet up like a drawer.
import * as THREE from 'three';
import type { PullResult } from '../engine/types';
import { play } from '../lib/sound';
import { DRAWER } from './cabinet';
import { poseClose, type Pose, poseTable, setPose } from './camera';
import { Capsule } from './capsule';
import { Coins, ROLL } from './coins';
import { capsuleColor } from './machine';
import { back, inOut, linear, out, type Spot, Stage, type StageOptions, TAU } from './stage';
import { buildToy, loadToy, toyBounds } from './toys';

export type Ask = 'one' | 'ten' | null;
/** Where things are in the picture, in pixels. */
export interface Marks { stack: Point; strip: Point; slot: Point; top: Point }
interface Point { x: number; y: number }

export interface PhoneOptions extends StageOptions {
  /** Coins for so many turns were put in. False when they cannot be taken. */
  onBuy: (turns: 1 | 10) => boolean;
  onAsk: (ask: Ask) => void;
  onMarks: (marks: Marks) => void;
  onDrawer: (open: boolean) => void;
  /** A figure was touched, or something else was. */
  onToy: (toy: { id: string; x: number; y: number } | null) => void;
  onAway: () => void;
  /** A figure has arrived in the cabinet. */
  onStored: () => void;
}

/** Room under the coins for their labels and the tab of the cabinet, in pixels. */
const FOOT = 138;
/** Where a single capsule comes to rest, and how big it is. */
const PLACE = new THREE.Vector3(-2.15, 0, 4.2), BIG = 0.86;
/** Ten of them, in rows of three and two. */
const TEN = [3, 2, 3, 2].flatMap((n, row) => Array.from({ length: n }, (_, i) => new THREE.Vector3((i - (n - 1) / 2) * 1.5, 0, 3.7 + row * 1.95)));
const SMALL = 0.52, TRAY = 0.22;
/** The single capsule leans to one side. */
const LEAN = -0.13;
/** How far from the eye the front of the drawer is. */
const DRAWER_AT = 4;

const shadow = new THREE.MeshStandardMaterial({ color: '#2c201b', roughness: 0.9 });
/** The notched rim by which a lid is twisted. */
const rim = (() => {
  const s = new THREE.Shape(), n = 36;
  for (let i = 0; i <= n * 4; i++) {
    const a = (i / (n * 4)) * TAU, r = i % 4 < 2 ? 1.065 : 1.045;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.holes.push(new THREE.Path().absarc(0, 0, 0.98, 0, TAU, true));
  return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 48 }).rotateX(-Math.PI / 2).translate(0, 0.06, 0);
})();
const rimPaint = new THREE.MeshPhysicalMaterial({ color: '#f6eede', roughness: 0.35, clearcoat: 0.6 });

interface Ball { capsule: Capsule; toy: THREE.Group; shade: THREE.Group; at: THREE.Vector3; r: number; size: number; rarity: number; open: boolean }

export class PhoneStage extends Stage {
  private readonly o: PhoneOptions;
  private readonly coins: Coins;
  private w = 1;
  private h = 1;
  private title = 0;
  private pose: Pose | null = null;
  private home!: Pose;
  private one!: Pose;
  private ten!: Pose;
  private balls: Ball[] = [];
  private asking: Ask = null;
  private answer: (() => void) | null = null;
  private twisted = 0;
  private ticks = 0;
  /** How far the drawer is open, from 0 to 1. */
  private pulled = 0;
  private jolt = 0;
  /** Coins that the finger has already put in. */
  private paid: 0 | 1 | 10 = 0;
  private held: { n: 1 | 10; thing: THREE.Object3D; id: number } | null = null;
  private finger: { id: number; x: number; y: number; far: number; was: number; time: number } | null = null;
  private spin = 0;
  private calls = 0;

  constructor(canvas: HTMLCanvasElement, opt: PhoneOptions) {
    super(canvas, { ...opt, plan: 'drawer' });
    this.o = opt;
    this.coins = new Coins(this.kit);
    this.scene.add(this.coins.group);
    this.collection.group.visible = false;
    this.develop.soft = true;
    this.gravity = 9;
    this.floor = 0.02;
  }

  // ---- the picture ----

  /** `clear` is how many pixels the title takes. */
  override resize(w: number, h: number, _top: number, _inner: number, _at: number, clear: number): void {
    if (!w || !h) return;
    this.w = w; this.h = h; this.title = clear;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, [2, 1, 0.75, 0.6][this.thrift]));
    this.renderer.setSize(w, h, false);
    this.develop.resize();
    const fov = this.cam.fov, wide = this.opt.spec.dist === 'sugoroku' ? 4 : 3.5;
    this.home = poseTable(fov, w, h, this.machine.top, wide, clear, FOOT, 4.05);
    this.one = poseClose(fov, w, h, new THREE.Vector3(PLACE.x, BIG, PLACE.z), 2.75, 3.5, 0.13, 0.52, 0.4);
    this.ten = poseClose(fov, w, h, new THREE.Vector3(0, 0.3, 6.6), 4.7, 8, 0.95, 0.47, 0.05);
    if (!this.busy) this.setView(this.shown.length ? (this.shown.length === 1 ? this.one : this.ten) : this.home);
    this.pull(this.pulled);
    this.wake();
  }
  private setView(p: Pose): void {
    this.pose = p;
    setPose(this.cam, this.jolt ? { ...p, shift: p.shift + this.jolt } : p, this.w, this.h);
    this.develop.focus = p.focus;
    this.develop.lens = p.lens;
    this.sendMarks();
    this.wake();
  }
  private fly(to: () => Pose, time: number, ease = inOut): Promise<void> {
    const from = this.pose!, call = ++this.calls;
    return this.tween(time, k => {
      if (call !== this.calls) return;
      const b = to(), mix = (x: number, y: number) => x + (y - x) * k;
      this.setView(k === 1 ? b : { pos: from.pos.clone().lerp(b.pos, k), quat: from.quat.clone().slerp(b.quat, k), shift: mix(from.shift, b.shift), focus: mix(from.focus, b.focus), lens: mix(from.lens, b.lens) });
    }, ease);
  }
  /** A knock that the camera feels. */
  private kick(a: number): void {
    void this.tween(0.32, k => { this.jolt = Math.sin(k * 22) * (1 - k) ** 2 * a; if (k === 1) this.jolt = 0; if (this.pose) this.setView(this.pose); });
  }
  private px(v: THREE.Vector3): Point {
    const p = v.clone().project(this.cam);
    return { x: ((p.x + 1) / 2) * this.w, y: ((1 - p.y) / 2) * this.h };
  }
  private slot(): THREE.Vector3 {
    const c = this.machine.crank.position;
    return this.machine.group.localToWorld(new THREE.Vector3(-0.7, c.y, c.z + 0.1));
  }
  private sendMarks(): void {
    const { home } = this.coins;
    this.o?.onMarks({
      stack: this.px(new THREE.Vector3(home[1].x, 0, home[1].z + 0.5)), strip: this.px(new THREE.Vector3(home[10].x, 0, home[10].z + 0.42)),
      slot: this.px(this.slot()), top: this.px(new THREE.Vector3(home[1].x, this.coins.top + 0.1, home[1].z)),
    });
  }
  /** How many turns can be paid for, up to five, and whether ten can. */
  setMoney(one: number, ten: boolean): void {
    if (this.busy) return;
    this.coins.setTurns(one, ten);
    this.sendMarks();
    this.wake();
  }
  private buzz(ms: number | number[]): void { if (!this.opt.reduced) navigator.vibrate?.(ms); }

  // ---- the drawer ----

  get drawer(): number { return this.pulled; }
  /** Pull the drawer out by a share `k` of its height. */
  pull(k: number): void {
    this.pulled = k;
    const g = this.collection.group;
    g.visible = this.plain = k > 0.001;
    if (!this.pose) return;
    // The machine goes up with it, so that its sign stays in sight.
    if (!this.busy && !this.shown.length) this.setView({ ...this.home, shift: this.home.shift + (Math.min(1, k) * Math.max(0, this.title - 52)) / this.h });
    const H = 2 * DRAWER_AT * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)), W = (H * this.w) / this.h;
    const s = Math.min(W / (DRAWER.w - 0.03), (H * 0.84) / DRAWER.h), tall = DRAWER.h * s;
    const lift = Math.max(0, Math.min(H * 0.8 - tall, 0.45 * s)), bottom = -H / 2 - this.pose.shift * H;
    g.scale.setScalar(s);
    // Above the last bit it goes a little further than it should and comes back.
    // It hangs in front of the eye, but does not belong to it: the eye moves a little while the picture develops.
    g.position.set(0, bottom + (tall + lift) * (k - 1) + lift, -DRAWER_AT - (DRAWER.d / 2) * s).applyMatrix4(this.cam.matrixWorld);
    g.quaternion.copy(this.cam.quaternion);
    const mix = (a: number, b: number) => a + (b - a) * Math.min(1, k);
    this.develop.focus = k > 0 ? DRAWER_AT : this.pose.focus;
    this.develop.lens = k > 0 ? mix(0.001, 0.006) : this.pose.lens;
    this.wake();
  }
  setDrawer(open: boolean): void {
    if (this.busy || this.shown.length || !this.pose) return;
    const from = this.pulled, to = open ? 1 : 0;
    this.o.onToy(null);
    this.o.onDrawer(open);
    if (this.opt.reduced || from === to) { this.pull(to); return; }
    play('drop');
    void this.tween(open ? 0.42 : 0.28, k => this.pull(from + (to - from) * k), open ? t => 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2 : inOut).then(() => { if (open) this.buzz(8); });
  }

  // ---- the turn ----

  protected override async run(results: PullResult[], left: number | null, after: () => void): Promise<Spot[]> {
    const here = Promise.all(results.map(r => loadToy(r.unit.id)));
    const { reduced } = this.opt, ten = results.length > 1, free = results[0].sparkRedeemed || results[0].shardCraft;
    if (this.pulled) { this.pull(0); this.o.onDrawer(false); }
    await this.clear();
    const { crank } = this.machine;
    if (!reduced && !free) {
      await this.pay(ten ? 10 : 1);
      await this.turn(ten);
      crank.rotation.z = 0;
    }
    if (left !== null) this.machine.setCount(left);
    if (reduced || this.thrift > 1) { this.machine.pile.shake(1.1); this.machine.pile.settle(); this.machine.sync(); }
    after();
    await here;

    this.balls = results.map((r, i) => this.ball(r, i, ten));
    this.shown = this.balls.map(b => ({ toy: b.toy, capsule: b.capsule, spot: b.at, size: b.size }));
    if (reduced) {
      this.setView(ten ? this.ten : this.one);
      this.coins.group.visible = false;
      for (const b of this.balls) { b.open = true; b.toy.visible = true; b.toy.position.copy(this.feet(b)); b.toy.scale.setScalar(b.size); }
      return this.spots();
    }
    void this.wait(ten ? 0.35 : 0.3).then(() => this.fly(() => (ten ? this.ten : this.one), ten ? 1 : 0.85));
    if (ten) void this.wait(0.5).then(() => { this.coins.group.visible = false; });
    await Promise.all(this.balls.map((b, i) => this.roll(b, ten ? i * 0.1 : 0, ten)));
    await this.ask(ten ? 'ten' : 'one');
    if (!ten) await this.pop(this.balls[0]);
    return this.spots();
  }
  /** Wait for the hands. */
  private async ask(what: 'one' | 'ten'): Promise<void> {
    if (this.dead) return;
    this.speed = 1;
    this.asking = what;
    this.twisted = 0; this.ticks = 0;
    this.o.onAsk(what);
    await new Promise<void>(done => { this.answer = done; });
    this.answer = null;
    this.asking = null;
    this.finger = null;
    this.o.onAsk(null);
  }
  override destroy(): void {
    super.destroy();
    this.answer?.();
  }

  private async pay(n: 1 | 10): Promise<void> {
    const { coins } = this, slot = this.slot(), by = this.paid;
    this.paid = 0;
    // Somebody who turned the crank by hand does not want to wait for the coin.
    const quick = this.machine.crank.rotation.z !== 0;
    if (n === 1) {
      const coin = this.held?.thing ?? this.take();
      this.held = null;
      const from = coin.position.clone(), turn = coin.rotation.clone(), size = coin.scale.x;
      const near = slot.clone().add(new THREE.Vector3(-0.05, 0, 0.35));
      if (!by) await this.tween(quick ? 0.22 : 0.46, k => {
        coin.position.lerpVectors(from, near, k);
        coin.position.y += Math.sin(k * Math.PI) * 0.75;
        coin.rotation.set(turn.x + k * TAU, 0, (k * Math.PI) / 2);
        coin.scale.setScalar(size + (0.16 - size) * k);
      }, inOut);
      const at = coin.position.clone(), r = coin.rotation.clone(), s = coin.scale.x;
      await this.tween(0.13, k => {
        coin.position.lerpVectors(at, slot, k);
        coin.rotation.set(r.x * (1 - k), r.y * (1 - k), r.z + (Math.PI / 2 - r.z) * k);
        coin.scale.setScalar(s + (0.14 - s) * k);
      }, t => t * t);
      coin.removeFromParent();
      this.clink(1);
    } else {
      const { strip } = coins;
      this.held = null;
      const from = strip.position.clone(), r = strip.rotation.clone(), s = strip.scale.x;
      const near = slot.clone().add(new THREE.Vector3(0.1, -0.28, 0.95));
      await this.tween(by ? 0.16 : quick ? 0.3 : 0.5, k => {
        strip.position.lerpVectors(from, near, k);
        strip.position.y += by ? 0 : Math.sin(k * Math.PI) * 0.5;
        strip.rotation.set(0, r.y * (1 - k), 0.35 * k);
        strip.scale.setScalar(s + (0.62 - s) * k);
      }, inOut);
      strip.updateMatrixWorld();
      const into = strip.worldToLocal(slot.clone());
      await Promise.all([...coins.roll].map(async (c, i) => {
        await this.wait(i * 0.055);
        const a = c.position.clone();
        await this.tween(0.15, k => { c.position.lerpVectors(a, into, k); c.position.y += Math.sin(k * Math.PI) * 0.22; }, linear);
        c.visible = false;
        this.clink(1 + i * 0.05);
      }));
      const p = strip.position.clone();
      void this.tween(0.35, k => { strip.position.set(p.x - k * 1.4, Math.max(0.02, p.y + k * 0.5 - k * k * 2.2), p.z + k * 0.6); strip.rotation.z = 0.35 + k * 2; strip.scale.setScalar(0.62 * (1 - k * 0.9)); }, linear).then(() => { strip.visible = false; });
    }
  }
  /** The top coin of the stack, free to move. */
  private take(): THREE.Mesh {
    const c = this.coins.coin();
    c.position.copy(this.coins.home[1]);
    c.position.y = Math.max(0, this.coins.top - 0.1);
    this.coins.lift();
    this.coins.group.add(c);
    return c;
  }
  private clink(pitch: number): void {
    play('coin', pitch);
    this.buzz(12);
    const g = this.machine.group;
    void this.tween(0.16, k => { g.position.z = -Math.sin(k * Math.PI) * 0.05; });
  }
  private async turn(ten: boolean): Promise<void> {
    const { crank, group, pile } = this.machine;
    const from = crank.rotation.z;
    this.clicks = 0;
    // First a little the other way.
    if (from === 0) await this.tween(0.14, k => { crank.rotation.z = 0.2 * k; group.scale.set(1 + 0.012 * k, 1 - 0.018 * k, 1 + 0.012 * k); }, out);
    const a = crank.rotation.z, to = -TAU * (ten ? 2 : 1);
    pile.shake(ten ? 1.7 : 1.2);
    await this.tween(ten ? 0.95 : 0.62, k => {
      crank.rotation.z = a + (to - a) * k;
      const q = Math.sin(k * Math.PI * (ten ? 10 : 6)) * (1 - k);
      group.rotation.z = q * 0.014;
      group.scale.set(1 - q * 0.008, 1 + q * 0.014, 1 - q * 0.008);
      if (Math.floor(Math.abs(crank.rotation.z) / 0.84) !== Math.floor(this.clicks / 2)) this.buzz(5);
      this.ratchet();
    }, inOut);
    group.rotation.z = 0;
    group.scale.setScalar(1);
    this.kick(0.004);
  }

  private ball(r: PullResult, i: number, ten: boolean): Ball {
    const { id } = r.unit;
    const capsule = new Capsule(capsuleColor(r.rarity, this.opt.theme.capsules, r.unit.name.length + i), r.rarity === 5);
    const edge = new THREE.Mesh(rim, rimPaint);
    edge.castShadow = true;
    capsule.lid.add(edge);
    // The blur goes by depth, so the glass must have one.
    capsule.lid.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).depthWrite = true; });
    // It sits low in the coloured half and looks out of the clear one.
    const b = toyBounds(id), low = -0.34, wide = (b.max.x - b.min.x) / 2, tall = b.max.y - b.min.y;
    let fit = 0.2;
    while (Math.hypot(wide * fit * 0.75, low + tall * fit) < 0.9 && wide * fit < 0.86) fit += 0.01;
    // Before it is open only the shape of the figure can be seen.
    const shade = buildToy(id);
    shade.traverse(o => { if (o instanceof THREE.Mesh) { o.material = shadow; o.castShadow = o.receiveShadow = false; } });
    shade.scale.setScalar(fit);
    shade.position.y = low - b.min.y * fit;
    shade.rotation.y = -0.3;
    capsule.group.add(shade);
    capsule.group.visible = false;
    const toy = buildToy(id);
    toy.visible = false;
    const size = (ten ? 0.66 : 1.12) * Math.min(1, 1.7 / (b.max.x - b.min.x));
    this.scene.add(capsule.group, toy);
    return { capsule, toy, shade, at: ten ? TEN[i] : PLACE, r: ten ? SMALL : BIG, size, rarity: r.rarity, open: false };
  }
  /** Where the middle of a figure is when it stands at its place. */
  private feet(b: Ball): THREE.Vector3 { return b.at.clone().setY(-toyBounds(b.toy.userData.id as string).min.y * b.size); }

  /** Out of the chute, into the tray, and over the edge on to the table. */
  private async roll(b: Ball, delay: number, ten: boolean): Promise<void> {
    const { chute, tray, flap, group } = this.machine, g = b.capsule.group;
    const a = group.localToWorld(chute.clone()), t = group.localToWorld(tray.clone());
    await this.wait(delay);
    g.visible = true;
    g.scale.setScalar(TRAY);
    await this.tween(ten ? 0.1 : 0.2, k => {
      g.position.lerpVectors(a, t, k);
      g.rotation.x = k * 2;
      flap.rotation.x = -Math.sin(k * Math.PI) * 1.1;
    }, out);
    play('drop');
    if (!ten) { this.buzz(15); await this.wait(0.12); }
    const end = b.at.clone().setY(b.r), turns = TAU * (ten ? 1 : 2), side = end.x - t.x;
    // One high jump, then a lower one; each time it touches the table it gives a little.
    await this.tween(ten ? 0.62 : 0.85, k => {
      const s = TRAY + (b.r - TRAY) * Math.min(1, k * 1.25), hop = k < 0.62 ? Math.sin((k / 0.62) * Math.PI) * 0.9 : Math.abs(Math.sin(((k - 0.62) / 0.38) * Math.PI)) * 0.2;
      g.position.set(t.x + side * k, t.y + (s - t.y) * Math.min(1, k / 0.5) + hop, t.z + (end.z - t.z) * k);
      g.rotation.x = 2 + (turns - 2) * k;
      g.rotation.z = -Math.sin(k * Math.PI) * side * 0.5;
      const q = Math.max(0, 1 - Math.abs(k - 0.63) / 0.07) * 0.14;
      g.scale.set(s * (1 + q), s * (1 - q), s * (1 + q));
    }, linear);
    play('drop');
    if (!ten) this.buzz(10);
    g.rotation.set(0, 0, 0);
    await this.tween(0.2, k => { if (!ten) g.rotation.z = LEAN * k; const q = Math.sin(k * Math.PI) * 0.09; g.scale.set(b.r * (1 + q), b.r * (1 - q), b.r * (1 + q)); g.position.y = b.r * (1 - q); });
  }

  /** Turn the lid by a share `k` of what opens it. */
  private twist(k: number): void {
    const b = this.balls[0];
    if (!b) return;
    this.twisted = k;
    const { lid, base, group } = b.capsule;
    lid.rotation.y = -k * 2.6;
    lid.position.y = k * 0.13;
    lid.rotation.z = -k * k * 0.07;
    base.rotation.y = k * 0.5;
    group.rotation.z = LEAN + Math.sin(k * 34) * 0.03 * k;
    group.position.x = b.at.x;
    const n = Math.floor(k * 9);
    if (n !== this.ticks) { this.ticks = n; play('ratchet'); this.buzz(6); }
    this.wake();
  }
  /** Open what is there without twisting. */
  openAll(): void {
    if (this.asking === 'one') {
      const from = this.twisted;
      if (this.finger) this.finger = null;
      const done = this.answer;
      void this.tween(0.45 * (1 - from) + 0.05, k => { if (this.answer === done) this.twist(from + (1 - from) * k); }, t => t * t).then(() => { if (this.answer === done) done?.(); });
    } else if (this.asking === 'ten') this.balls.filter(b => !b.open).forEach((b, i) => void this.wait(i * 0.09).then(() => this.crack(b)));
  }

  /** The big one comes apart. */
  private async pop(b: Ball): Promise<void> {
    const { group: g, lid, base } = b.capsule, { r, rarity } = b;
    // A rarer capsule takes a little longer to give.
    const time = rarity === 5 ? 0.55 : rarity === 4 ? 0.3 : 0.12;
    await this.tween(time, k => {
      const q = 0.13 * k;
      g.scale.set(r * (1 + q), r * (1 - q), r * (1 + q));
      g.position.set(b.at.x + Math.sin(k * time * 80) * 0.03 * k, r * (1 - q), b.at.z);
    }, out);
    await this.wait(0.05);
    play('pop');
    if (rarity === 5) play('five'); else if (rarity === 4) play('four');
    this.buzz(rarity === 5 ? [30, 40, 60] : 28);
    this.kick(rarity === 5 ? 0.016 : 0.008);
    this.burst(new THREE.Vector3(b.at.x, r * 1.2, b.at.z + 0.2), r, rarity === 5 ? 60 : rarity === 4 ? 26 : 10, rarity, this.scene);
    g.scale.setScalar(r);
    g.position.set(b.at.x, r, b.at.z);
    b.shade.visible = false;
    b.open = true;
    b.toy.visible = true;
    const end = this.feet(b), small = b.shade.scale.x * r;
    this.scene.attach(lid);
    this.scene.attach(base);
    const l = lid.position.clone(), c = base.position.clone(), turn = lid.rotation.y;
    await Promise.all([
      // The lid flies over and comes to lie on the table, the other half rolls aside.
      this.tween(0.72, k => {
        lid.position.set(l.x + k * 0.98, Math.max(0.02, l.y * (1 - k) + Math.sin(Math.min(1, k * 1.05) * Math.PI) * 1.15), l.z - k * 1.5);
        lid.rotation.set(0, turn, -TAU * k);
        lid.scale.setScalar(r * (1 - 0.3 * k));
      }, linear).then(() => play('ratchet')),
      this.tween(0.5, k => {
        base.position.set(c.x - k * 0.92, c.y + (r * 0.68 - c.y) * k, c.z - k * 1.5);
        base.rotation.z = Math.sin(k * Math.PI) * 0.4 + k * 0.25;
        base.scale.setScalar(r * (1 - 0.32 * k));
      }, out),
      this.tween(0.52, k => {
        const s = small + (b.size - small) * Math.min(1, k * 1.5);
        b.toy.position.set(b.at.x, r + (end.y - r) * k + Math.sin(k * Math.PI) * 0.95, b.at.z);
        b.toy.rotation.y = -0.35 - (1 - k) * TAU;
        const q = 0.12 * Math.sin(k * Math.PI);
        b.toy.scale.set(s * (1 - q), s * (1 + q), s * (1 - q));
      }, linear).then(() => this.land(b, 0.2)),
    ]);
  }
  /** A figure comes down on its feet. */
  private async land(b: Ball, soft: number): Promise<void> {
    play('drop');
    const y = this.feet(b).y;
    await this.tween(0.36, k => {
      const q = Math.sin(k * Math.PI * 2.5) * (1 - k) * soft;
      b.toy.scale.set(b.size * (1 + q * 0.7), b.size * (1 - q), b.size * (1 + q * 0.7));
      b.toy.position.y = y * (1 - q);
    });
    b.toy.scale.setScalar(b.size);
    b.toy.position.y = y;
  }
  /** One of ten comes apart. */
  private async crack(b: Ball): Promise<void> {
    if (b.open) return;
    b.open = true;
    const { group: g, lid, base } = b.capsule, { r } = b;
    await this.tween(0.08, k => g.scale.set(r * (1 + 0.16 * k), r * (1 - 0.16 * k), r * (1 + 0.16 * k)), out);
    play('pop');
    if (b.rarity === 5) play('five');
    this.buzz(b.rarity === 5 ? [25, 30, 50] : 12);
    if (b.rarity > 3) { this.kick(b.rarity === 5 ? 0.009 : 0.003); this.burst(new THREE.Vector3(b.at.x, r * 1.4, b.at.z), r, b.rarity === 5 ? 30 : 14, b.rarity, this.scene); }
    b.shade.visible = false;
    b.toy.visible = true;
    const end = this.feet(b), from = b.size * 0.5;
    g.scale.setScalar(r);
    await Promise.all([
      this.tween(0.42, k => {
        lid.position.set(k * 0.5, k * 3.2 - k * k * 1.2, -k * 0.6);
        lid.rotation.z = -k * 3;
        lid.scale.setScalar(Math.max(0.001, 1 - k * k));
        base.scale.setScalar(Math.max(0.001, 1 - k * 1.4));
        base.position.y = -k * 0.9;
      }, linear).then(() => { g.visible = false; }),
      this.tween(0.34, k => {
        b.toy.position.set(b.at.x, end.y + Math.sin(k * Math.PI) * 0.7, b.at.z);
        b.toy.scale.setScalar(from + (b.size - from) * k);
        b.toy.rotation.y = -0.2 - (1 - k) * 4;
      }, back).then(() => this.land(b, 0.22)),
    ]);
    if (this.asking === 'ten' && this.balls.every(x => x.open && !x.capsule.group.visible)) this.answer?.();
  }

  /** The figures jump into the cabinet, and the machine is back. */
  override async clear(): Promise<void> {
    if (!this.shown.length) return;
    const old = this.balls;
    this.shown = []; this.balls = [];
    this.spin = 0;
    this.coins.group.visible = true;
    if (!this.paid) this.coins.reset();
    if (this.opt.reduced) this.setView(this.home);
    else {
      const view = this.wait(0.12).then(() => this.fly(() => this.home, 0.75));
      await Promise.all([view, ...old.map(async (b, i) => {
        const { toy, capsule } = b;
        void this.tween(0.3, k => { for (const p of [capsule.lid, capsule.base]) if (p.parent === this.scene) p.scale.setScalar(BIG * 0.7 * (1 - k)); });
        if (!this.owned.includes(toy.userData.id as string)) { toy.visible = false; return; }
        this.cam.attach(toy);
        const from = toy.position.clone(), s = toy.scale.x, r = toy.rotation.clone();
        await this.wait(i * 0.05);
        await this.tween(0.5, k => {
          const H = 2 * DRAWER_AT * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
          const to = new THREE.Vector3(0, -H / 2 - this.pose!.shift * H + (34 / this.h) * H, -DRAWER_AT);
          toy.position.lerpVectors(from, to, k);
          toy.position.y += Math.sin(k * Math.PI) * 0.16 * -toy.position.z * 0.35;
          toy.scale.setScalar(s + (0.02 - s) * k);
          toy.rotation.set(r.x * (1 - k), r.y + k * 5, r.z * (1 - k));
        }, t => t * t * (2.2 - 1.2 * t));
        toy.visible = false;
        play('coin', 0.8 + i * 0.05);
        this.buzz(8);
        this.o.onStored();
      })]);
    }
    old.forEach(b => { for (const o of [b.toy, b.capsule.group, b.capsule.lid, b.capsule.base]) o.removeFromParent(); b.capsule.dispose(); });
    this.bits.forEach(b => b.mesh.removeFromParent());
    this.bits = [];
    this.collection.sync(this.owned);
    this.wake();
  }
  override spots(): Spot[] {
    return this.balls.map(b => {
      const p = this.px(b.at.clone().setZ(b.at.z + (this.balls.length > 1 ? 0.52 : 0.5)));
      return { x: p.x / this.w, y: p.y / this.h, size: 0 };
    });
  }
  protected override idle(now: number): void {
    if (this.asking === 'one' && !this.finger && !this.twisted && !this.opt.reduced) {
      // It rocks now and then: somebody in there wants to get out.
      const b = this.balls[0], t = (now / 1000) % 1.7, k = t < 0.5 ? Math.sin(t * TAU * 4) * (0.5 - t) * 0.16 : 0;
      b.capsule.group.rotation.z = LEAN + k;
      b.capsule.group.position.x = b.at.x - k * b.r;
      this.dirty = true;
    }
    if (this.asking === 'ten') {
      const left = this.balls.filter(b => !b.open);
      left.forEach((b, i) => { const t = (now / 1000 + i * 0.37) % 2.6; b.capsule.group.rotation.z = t < 0.4 ? Math.sin(t * TAU * 5) * (0.4 - t) * 0.3 : 0; });
      this.dirty = true;
    }
    // The finger turns the figure.
    if (this.shown.length === 1 && !this.busy) this.shown[0].toy.rotation.y += this.spin;
  }

  // ---- hands ----

  /** What is under the finger on the table: the coins for one turn or for ten. */
  private coinAt(e: { clientX: number; clientY: number }): 1 | 10 | 0 {
    const box = this.canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    const { home } = this.coins, a = this.px(new THREE.Vector3(home[1].x, 0.2, home[1].z)), b = this.px(new THREE.Vector3(home[10].x, 0.15, home[10].z));
    const unit = this.px(new THREE.Vector3(home[1].x + 1, 0.2, home[1].z)).x - a.x;
    if (this.coins.top && Math.hypot(x - a.x, y - a.y) < Math.max(44, unit * 0.62)) return 1;
    if (this.coins.strip.visible && Math.abs(x - b.x) < unit * 1.15 && Math.abs(y - b.y) < Math.max(36, unit * 0.5)) return 10;
    return 0;
  }
  private get ready(): boolean { return !this.busy && !this.shown.length && this.pulled === 0; }
  protected override touch(e: TouchEvent): void {
    const t = e.touches[0];
    if (this.asking || this.pulled > 0 || (this.ready && (this.coinAt(t) || this.crankAngle(t).near))) e.preventDefault();
  }
  override tookClick(): boolean { return true; }

  protected override down(e: PointerEvent): void {
    if (this.finger || this.held) return;
    this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, was: this.pulled, time: performance.now() };
    if (this.asking || this.pulled > 0) this.canvas.setPointerCapture(e.pointerId);
    if (this.asking === 'ten') this.touchBall(e);
    if (!this.ready) return;
    const n = this.coinAt(e);
    if (!n) { super.down(e); if (this.grab) this.finger = null; return; }
    this.canvas.setPointerCapture(e.pointerId);
    const thing = n === 1 ? this.take() : this.coins.strip;
    this.held = { n, thing, id: e.pointerId };
    this.buzz(8);
    this.follow(e);
  }
  protected override move(e: PointerEvent): void {
    const f = this.finger;
    if (!f || f.id !== e.pointerId) {
      if (this.grab) super.move(e);
      else if (e.pointerType === 'mouse') this.canvas.style.cursor = this.ready && (this.coinAt(e) || this.crankAngle(e).near) ? 'grab' : '';
      return;
    }
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    f.far += Math.hypot(dx, dy);
    if (this.held) { if (f.far > 6) this.follow(e); return; }
    if (this.pulled > 0) { this.pull(Math.max(0.01, Math.min(1, this.pulled - dy / (this.h * 0.75)))); return; }
    if (this.asking === 'ten') { this.touchBall(e); return; }
    if (this.asking === 'one') {
      if (f.far < 6) return;
      this.twist(Math.min(1, this.twisted + Math.hypot(dx, dy) / (this.w * 0.85)));
      if (this.twisted >= 1) this.answer?.();
      return;
    }
    if (this.shown.length === 1 && !this.busy) { this.spin += dx * 0.012; this.wake(); }
  }
  protected override up(e: PointerEvent): void {
    if (this.grab) { super.up(e); return; }
    const f = this.finger;
    if (!f || f.id !== e.pointerId) return;
    this.finger = null;
    const tap = e.type === 'pointerup' && f.far < 9;
    if (this.held) {
      if (tap && this.o.onBuy(this.held.n)) return;
      this.drop();
      return;
    }
    if (this.pulled > 0) {
      if (!tap) { this.setDrawer(this.pulled > (performance.now() - f.time < 260 ? 0.97 : 0.72)); return; }
      const toy = this.toyAt(e);
      if (toy) { this.o.onToy(toy); this.hop(toy.id); play('pop'); this.buzz(8); } else if (this.above(e)) this.setDrawer(false); else this.o.onToy(null);
      return;
    }
    if (this.asking === 'one') {
      if (tap) this.openAll();
      else if (this.twisted) { const k0 = this.twisted; void this.tween(0.25, k => { if (this.asking === 'one' && !this.finger) this.twist(k0 * (1 - k)); }, out); }
      return;
    }
    if (!tap || this.asking) return;
    if (this.busy) { this.skip(); return; }
    if (this.shown.length) { this.o.onAway(); return; }
    if (this.hits(e)) this.hint();
  }
  /** Is this point over the front of the drawer that has the handle, or higher? */
  private above(e: { clientY: number }): boolean {
    const top = this.px(this.collection.group.localToWorld(new THREE.Vector3(0, 4.98, DRAWER.d / 2))).y;
    return e.clientY - this.canvas.getBoundingClientRect().top < top;
  }
  /** Where the handle is, in pixels. */
  handle(): Point { this.cam.updateMatrixWorld(); return this.px(this.collection.group.localToWorld(new THREE.Vector3(0, 5.2, DRAWER.d / 2))); }
  /** The machine was touched, but it wants a coin: it rattles, and the coins jump. */
  private hint(): void {
    if (this.opt.reduced) return;
    const { group, pile } = this.machine, { stack } = this.coins;
    pile.shake(0.7);
    play('ratchet');
    this.buzz(8);
    void this.tween(0.35, k => { group.rotation.z = Math.sin(k * TAU * 2.5) * (1 - k) * 0.02; });
    void this.wait(0.12).then(() => this.tween(0.42, k => { if (this.held) return; stack.position.y = Math.abs(Math.sin(k * TAU)) * (1 - k) * 0.5; })).then(() => { stack.position.y = 0; });
  }
  private touchBall(e: PointerEvent): void {
    const box = this.canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    for (const b of this.balls) {
      if (b.open) continue;
      const c = this.px(b.at.clone().setY(b.r)), edge = this.px(b.at.clone().setY(b.r).setX(b.at.x + b.r));
      if (Math.hypot(x - c.x, y - c.y) < Math.max(26, (edge.x - c.x) * 1.15)) void this.crack(b);
    }
  }
  /** The coins go where the finger is, on a slope from the table up to the slot. */
  private follow(e: PointerEvent): void {
    const { held } = this;
    if (!held) return;
    const slot = this.slot(), home = this.coins.home[held.n], box = this.canvas.getBoundingClientRect();
    const up = new THREE.Vector3(0, slot.y - 0.25, slot.z + 0.25 - home.z), normal = new THREE.Vector3(1, 0, 0).cross(up).normalize();
    const ray = new THREE.Raycaster();
    // A little above the finger, where it can be seen.
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / this.w) * 2 - 1, 1 - ((e.clientY - box.top - 26) / this.h) * 2), this.cam);
    const p = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, new THREE.Vector3(0, 0.25, home.z)), new THREE.Vector3());
    if (!p) return;
    p.y = Math.max(0.05, p.y);
    const k = Math.max(0, Math.min(1, 1 - p.distanceTo(slot) / 2.2));
    held.thing.position.copy(p);
    if (held.n === 1) { held.thing.rotation.set(0.5 * (1 - k), 0, (k * Math.PI) / 2); held.thing.scale.setScalar(Coins.R + (0.17 - Coins.R) * k); }
    else { held.thing.rotation.set(0.25, -0.1, 0.2 * k); held.thing.scale.setScalar(ROLL * (1 - 0.45 * k)); }
    this.wake();
    const a = this.px(p), b = this.px(slot);
    if (Math.hypot(a.x - b.x, a.y - b.y) > (held.n === 1 ? 34 : 62)) return;
    this.paid = held.n;
    this.finger = null;
    if (!this.o.onBuy(held.n)) { this.paid = 0; this.drop(); }
  }
  /** Let go of the coins: they fall back where they were. */
  private drop(): void {
    const { held, coins } = this;
    this.held = null;
    if (!held) return;
    const { thing, n } = held, from = thing.position.clone(), r = thing.rotation.clone(), s = thing.scale.x;
    const to = coins.home[n].clone().setY(n === 1 ? Math.max(0, coins.top - 0.1) : 0), size = n === 1 ? Coins.R : ROLL;
    void this.tween(0.28, k => {
      thing.position.lerpVectors(from, to, k);
      thing.position.y += Math.sin(k * Math.PI) * 0.25;
      thing.rotation.set(r.x * (1 - k), n === 1 ? 0 : -0.1, r.z * (1 - k));
      thing.scale.setScalar(s + (size - s) * k);
    }, inOut).then(() => { play('drop'); if (n === 1) { thing.removeFromParent(); coins.lift(true); } this.wake(); });
  }
}
