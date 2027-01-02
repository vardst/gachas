// Solids, patterns and small props that the worlds behind the machines are built from.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type V3 = [number, number, number];
export interface Paint { glow?: number; rough?: number; metal?: number; clear?: number; flat?: boolean }
export type Pattern = 'plain' | 'planks' | 'tiles' | 'checks' | 'stripes' | 'dots' | 'bricks' | 'grid' | 'diamonds' | 'scales' | 'waves' | 'speckle' | 'tatami';
export type Drift = 'snow' | 'petals' | 'bubbles' | 'sparks' | 'confetti' | 'fireflies' | 'dust' | 'leaves' | 'embers' | 'stars';

const TAU = Math.PI * 2;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

/** A square of pattern that repeats without a seam. */
function paintPattern(kind: Pattern, a: string, b: string): HTMLCanvasElement {
  const n = 256;
  const [c, x] = canvas(n, n);
  x.fillStyle = a; x.fillRect(0, 0, n, n);
  x.fillStyle = b; x.strokeStyle = b; x.lineWidth = 6;
  const rect = (...r: [number, number, number, number]) => x.fillRect(...r);
  if (kind === 'planks') for (let i = 0; i < 4; i++) { rect(i * 64, 0, 4, n); rect(i * 64, (i * 97) % n, 64, 4); }
  if (kind === 'tiles') { rect(0, 0, n, 5); rect(0, 128, n, 5); rect(0, 0, 5, n); rect(128, 0, 5, n); }
  if (kind === 'checks') { rect(0, 0, 128, 128); rect(128, 128, 128, 128); }
  if (kind === 'stripes') { rect(0, 0, 64, n); rect(128, 0, 64, n); }
  if (kind === 'dots') for (const [u, v] of [[64, 64], [192, 192]]) { x.beginPath(); x.arc(u, v, 24, 0, TAU); x.fill(); }
  if (kind === 'bricks') for (let r = 0; r < 4; r++) { rect(0, r * 64, n, 6); for (let i = 0; i < 2; i++) rect(i * 128 + (r % 2) * 64, r * 64, 6, 64); }
  if (kind === 'grid') for (let i = 0; i < 2; i++) { rect(i * 128, 0, 3, n); rect(0, i * 128, n, 3); }
  if (kind === 'diamonds') { x.beginPath(); x.moveTo(128, 0); x.lineTo(256, 128); x.lineTo(128, 256); x.lineTo(0, 128); x.fill(); }
  if (kind === 'scales') for (let r = 0; r < 5; r++) for (let i = -1; i < 3; i++) { x.beginPath(); x.arc(i * 128 + (r % 2) * 64 + 64, r * 64, 62, 0, Math.PI); x.stroke(); }
  if (kind === 'waves') for (let r = 0; r < 4; r++) { x.beginPath(); for (let i = 0; i <= 64; i++) x.lineTo(i * 4, r * 64 + 32 + Math.sin((i / 32) * TAU) * 12); x.stroke(); }
  if (kind === 'speckle') for (let i = 0; i < 46; i++) { x.beginPath(); x.arc((i * 73) % 240 + 8, (i * 151) % 240 + 8, 2 + (i % 4), 0, TAU); x.fill(); }
  if (kind === 'tatami') { rect(0, 0, n, 9); rect(0, 128, n, 9); rect(0, 0, 9, 128); rect(128, 128, 9, 128); }
  return c;
}

interface Mote { x: number; y: number; z: number; s: number; p: number; v: number }

export class Kit {
  readonly group = new THREE.Group();
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private readonly mats = new Map<string, THREE.MeshStandardMaterial>();
  private readonly owned = new Map<string, THREE.Material>();
  private readonly loose: { dispose(): void }[] = [];
  private readonly moves: ((t: number) => void)[] = [];
  private seed = 7;
  /** Props are added here; `into` changes it for a while. */
  private parent: THREE.Object3D = this.group;

  rnd(a = 0, b = 1): number { this.seed = (this.seed * 16807) % 2147483647; return a + (this.seed / 2147483647) * (b - a); }
  geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geos.get(key);
    if (!g) { g = make(); this.geos.set(key, g); }
    return g;
  }
  mat(color: string, p: Paint = {}): THREE.MeshStandardMaterial {
    const key = color + JSON.stringify(p);
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: p.rough ?? 0.7, metalness: p.metal ?? 0, flatShading: p.flat ?? false });
      // A glowing thing shows its own colour, not the lamps'.
      if (p.glow) { m.emissive.set(color); m.emissiveIntensity = Math.min(1, p.glow * 0.85); m.color.multiplyScalar(Math.max(0.08, 1 - p.glow)); }
      if (p.clear) { m.transparent = true; m.opacity = p.clear; m.depthWrite = false; }
      this.mats.set(key, m);
    }
    return m;
  }
  /** A material of any kind, made once. */
  own<M extends THREE.Material>(key: string, make: () => M): M {
    let m = this.owned.get(key) as M | undefined;
    if (!m) { m = make(); this.owned.set(key, m); this.keep(m); }
    return m;
  }
  /** Freed together with everything else. */
  keep(d: { dispose(): void }): void { this.loose.push(d); }
  move(f: (t: number) => void): void { this.moves.push(f); }
  tick(t: number): void { for (const f of this.moves) f(t); }
  dispose(): void { [...this.geos.values(), ...this.mats.values(), ...this.loose].forEach(d => d.dispose()); }

  /** Everything made inside `make` belongs to one group that can move. */
  into(at: V3, make: () => void, scale = 1): THREE.Group {
    const g = new THREE.Group(), was = this.parent;
    g.position.set(...at); g.scale.setScalar(scale);
    was.add(g); this.parent = g; make(); this.parent = was;
    return g;
  }
  put(g: THREE.BufferGeometry, color: string, at: V3, size: V3 | number = 1, turn: V3 = [0, 0, 0], p: Paint = {}): THREE.Mesh {
    const m = new THREE.Mesh(g, this.mat(color, p));
    m.position.set(...at); m.rotation.set(...turn);
    if (typeof size === 'number') m.scale.setScalar(size); else m.scale.set(...size);
    m.castShadow = m.receiveShadow = !p.clear && !p.glow;
    this.parent.add(m);
    return m;
  }
  box(c: string, size: V3, at: V3, turn?: V3, p?: Paint) { return this.put(this.geo('box', () => new THREE.BoxGeometry(1, 1, 1)), c, at, size, turn, p); }
  soft(c: string, [w, h, d]: V3, at: V3, turn?: V3, p?: Paint, r = 0.08) { return this.put(this.geo(`soft${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r)), c, at, 1, turn, p); }
  ball(c: string, size: V3 | number, at: V3, p?: Paint) { return this.put(this.geo('ball', () => new THREE.SphereGeometry(1, 24, 16)), c, at, size, undefined, p); }
  rock(c: string, size: V3 | number, at: V3, turn?: V3, p?: Paint) { return this.put(this.geo('rock', () => new THREE.IcosahedronGeometry(1, 0)), c, at, size, turn, { flat: true, ...p }); }
  gem(c: string, size: V3 | number, at: V3, turn?: V3, p?: Paint) { return this.put(this.geo('gem', () => new THREE.CylinderGeometry(0.55, 0.8, 2, 6).translate(0, 1, 0)), c, at, size, turn, { flat: true, rough: 0.2, ...p }); }
  tube(c: string, top: number, low: number, h: number, at: V3, turn?: V3, p?: Paint, n = 24) { return this.put(this.geo(`tube${top},${low},${h},${n}`, () => new THREE.CylinderGeometry(top, low, h, n)), c, at, 1, turn, p); }
  cone(c: string, r: number, h: number, at: V3, turn?: V3, p?: Paint, n = 24) { return this.put(this.geo(`cone${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n)), c, at, 1, turn, p); }
  ring(c: string, r: number, t: number, at: V3, turn?: V3, p?: Paint, arc = TAU) { return this.put(this.geo(`ring${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 12, 48, arc)), c, at, 1, turn, p); }
  star(c: string, r: number, at: V3, turn?: V3, p?: Paint) {
    return this.put(this.geo('star', () => {
      const s = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.45 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
      return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }).center();
    }), c, at, r, turn, p);
  }
  /** Many copies of one solid in one call. Each row is x y z, then one or three sizes, then a turn about y. */
  many(shape: 'box' | 'ball' | 'tube' | 'cone', colors: string[], rows: [V3, V3 | number, number?][], p: Paint = {}): THREE.InstancedMesh {
    const g = this.geo(`many${shape}`, () => shape === 'box' ? new THREE.BoxGeometry(1, 1, 1) : shape === 'ball' ? new THREE.SphereGeometry(1, 14, 10) : shape === 'tube' ? new THREE.CylinderGeometry(1, 1, 1, 16) : new THREE.ConeGeometry(1, 1, 12));
    const mat = this.mat('#ffffff', { ...p, glow: undefined }).clone();
    if (p.glow) { mat.dispose(); }
    const m = new THREE.InstancedMesh(g, p.glow ? new THREE.MeshBasicMaterial({ toneMapped: false }) : mat, rows.length);
    const o = new THREE.Object3D(), color = new THREE.Color();
    rows.forEach(([at, size, turn = 0], i) => {
      o.position.set(...at); o.rotation.y = turn;
      if (typeof size === 'number') o.scale.setScalar(size); else o.scale.set(...size);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, color.set(colors[i % colors.length]));
    });
    m.castShadow = m.receiveShadow = !p.glow;
    m.frustumCulled = false;
    this.loose.push(m, m.material as THREE.Material);
    this.parent.add(m);
    return m;
  }

  // ---- surfaces ----

  sheet(kind: Pattern, a: string, b: string, w: number, h: number, tile: number, at: V3, turn: V3 = [0, 0, 0], rough = 0.85): THREE.Mesh {
    const t = new THREE.CanvasTexture(paintPattern(kind, a, b));
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / tile, h / tile); t.anisotropy = 8;
    const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshStandardMaterial({ map: t, roughness: rough });
    this.loose.push(t, g, m);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...at); mesh.rotation.set(...turn); mesh.receiveShadow = true;
    this.parent.add(mesh);
    return mesh;
  }
  /** A room: a wall close behind the machine with a skirting board. */
  wall(kind: Pattern, a: string, b: string, tile: number, skirt: string, z = -3.4): void {
    this.sheet(kind, a, b, 40, 20, tile, [0, 10, z]);
    this.box(skirt, [40, 0.34, 0.12], [0, 0.17, z + 0.06]);
  }
  /** A flat picture hung in the world: a sky, a poster, a screen. */
  picture(w: number, h: number, at: V3, px: [number, number], draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, clear = false): THREE.Mesh {
    const [c, x] = canvas(...px);
    draw(x, ...px);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.PlaneGeometry(w, h), m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false, transparent: clear, depthWrite: !clear });
    this.loose.push(t, g, m);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...at);
    this.parent.add(mesh);
    return mesh;
  }
  /** Soft light that hangs in the air. */
  halo(c: string, size: number, at: V3, strength = 0.7): THREE.Mesh {
    const m = this.picture(size, size, at, [128, 128], (x, w) => {
      const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, c); g.addColorStop(1, `${c}00`);
      x.fillStyle = g; x.fillRect(0, 0, w, w);
    }, true);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.blending = THREE.AdditiveBlending; mat.opacity = strength * 0.6;
    return m;
  }

  // ---- props ----

  cloud(x: number, y: number, z: number, s: number, c = '#ffffff'): THREE.Group {
    const g = this.into([x, y, z], () => {
      for (const [u, v, r] of [[0, 0, 0.62], [0.75, -0.14, 0.46], [-0.75, -0.16, 0.44], [0.3, 0.3, 0.42], [-1.25, -0.3, 0.26], [1.25, -0.3, 0.27]]) this.ball(c, [r, r * 0.86, r * 0.7], [u, v, 0], { glow: 0.22 });
    }, s);
    const p = this.rnd(0, 6);
    this.move(t => { g.position.x = x + Math.sin(t * 0.12 + p) * 0.5; });
    return g;
  }
  tree(x: number, z: number, s: number, leaf: string, trunk = '#7a5236'): void {
    this.into([x, 0, z], () => {
      this.tube(trunk, 0.13, 0.22, 1.7, [0, 0.85, 0]);
      for (const [u, v, w, r] of [[0, 2.5, 0, 0.95], [0.65, 2.1, 0.2, 0.62], [-0.65, 2.15, 0.1, 0.66], [0.1, 3.2, -0.1, 0.62]]) this.ball(leaf, r, [u, v, w]);
    }, s);
  }
  pine(x: number, z: number, s: number, leaf: string, snow?: string): void {
    this.into([x, 0, z], () => {
      this.tube('#6b4630', 0.14, 0.18, 0.6, [0, 0.3, 0]);
      [[1, 1.3, 1.1], [0.78, 1.15, 1.85], [0.54, 1, 2.55]].forEach(([r, h, y]) => {
        this.cone(leaf, r, h, [0, y, 0], undefined, undefined, 9);
        if (snow) this.cone(snow, r * 0.62, h * 0.55, [0, y + h * 0.25, 0], undefined, undefined, 9);
      });
    }, s);
  }
  hill(c: string, x: number, z: number, r: number, h: number): void { this.ball(c, [r, h, r * 0.6], [x, 0, z]); }
  lantern(c: string, x: number, y: number, z: number, s = 1): void {
    const g = this.into([x, y, z], () => {
      this.ball(c, [0.3, 0.36, 0.3], [0, 0, 0], { glow: 0.85 });
      this.tube('#2b211d', 0.14, 0.14, 0.08, [0, 0.35, 0]); this.tube('#2b211d', 0.14, 0.14, 0.08, [0, -0.35, 0]);
      this.tube('#F2BE2E', 0.02, 0.05, 0.22, [0, -0.5, 0]);
    }, s);
    const p = this.rnd(0, 6);
    this.move(t => { g.rotation.z = Math.sin(t * 1.1 + p) * 0.09; });
  }
  balloon(c: string, x: number, y: number, z: number, s = 1): void {
    const g = this.into([x, y, z], () => {
      this.ball(c, [0.42, 0.5, 0.42], [0, 0, 0], { rough: 0.25 });
      this.cone(c, 0.08, 0.12, [0, -0.53, 0]);
      this.tube('#ffffff', 0.008, 0.008, 1.8, [0, -1.45, 0], undefined, undefined, 5);
    }, s);
    const p = this.rnd(0, 6);
    this.move(t => { g.position.y = y + Math.sin(t * 0.8 + p) * 0.14; g.rotation.z = Math.sin(t * 0.6 + p) * 0.06; });
  }
  /** Flags or bulbs on a sagging line. */
  garland(colors: string[], y: number, z: number, bulbs = false, sag = 0.55): void {
    const at = (i: number): V3 => { const u = (i / 26) * 2 - 1; const k = Math.abs(((u * 1.5 + 9) % 1) * 2 - 1); return [u * 7, y - (1 - k * k) * sag, z]; };
    for (let i = 0; i < 26; i++) {
      const a = at(i), b = at(i + 1);
      const m = this.box('#3a2c26', [Math.hypot(b[0] - a[0], b[1] - a[1]), 0.02, 0.02], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]);
      m.castShadow = false;
      const c = colors[i % colors.length];
      if (bulbs) this.ball(c, 0.1, [a[0], a[1] - 0.12, z], { glow: 1.3 });
      else this.cone(c, 0.2, 0.42, [a[0], a[1] - 0.22, z], [Math.PI, 0, 0], undefined, 3);
    }
  }
  crate(c: string, edge: string, s: number, x: number, y: number, z: number, turn = 0): void {
    this.into([x, y + s / 2, z], () => {
      this.box(c, [s, s, s], [0, 0, 0]);
      for (const v of [-1, 1]) { this.box(edge, [s * 1.04, s * 0.13, s * 1.04], [0, (v * s * 0.87) / 2, 0]); this.box(edge, [s * 0.13, s, s * 1.04], [(v * s * 0.9) / 2, 0, 0]); }
    }).rotation.y = turn;
  }
  carton(x: number, y: number, z: number, w: number, h: number, turn = 0, c = '#c99760'): void {
    this.into([x, y + h / 2, z], () => {
      this.box(c, [w, h, w * 0.85], [0, 0, 0]);
      this.box('#e6c99a', [w * 0.16, h * 1.01, w * 0.86], [0, 0, 0]);
      this.box('#7c5836', [w * 0.24, h * 0.16, 0.01], [w * 0.28, -h * 0.28, w * 0.43]);
    }).rotation.y = turn;
  }
  crystals(c: string, x: number, z: number, s: number, glow = 0.45): void {
    this.into([x, 0, z], () => {
      this.gem(c, [0.42, 1.1, 0.42], [0, 0, 0], [0, 0, 0.06], { glow });
      this.gem(c, [0.3, 0.7, 0.3], [0.42, 0, 0.1], [0, 0.4, -0.42], { glow });
      this.gem(c, [0.28, 0.62, 0.28], [-0.4, 0, 0.14], [0.1, 0.9, 0.46], { glow });
      this.gem(c, [0.2, 0.4, 0.2], [0.1, 0, 0.45], [0.5, 0.2, 0], { glow });
    }, s);
  }
  /** A block of flats or an office with lit windows. */
  block(c: string, lit: string, x: number, z: number, w: number, h: number): void {
    this.box(c, [w, h, w * 0.7], [x, h / 2, z]);
    const rows: [V3, V3][] = [];
    for (let i = 0; i < Math.floor(w / 0.34); i++) for (let j = 0; j < Math.floor(h / 0.42) - 1; j++) if (this.rnd() > 0.38) rows.push([[x - w / 2 + 0.24 + i * 0.34, 0.5 + j * 0.42, z + w * 0.35 + 0.01], [0.15, 0.2, 0.01]]);
    if (rows.length) this.many('box', [lit], rows, { glow: 1 });
  }
  column(c: string, x: number, z: number, h: number, r = 0.32): void {
    this.tube(c, r, r * 1.1, h, [x, h / 2, z]);
    this.soft(c, [r * 3, 0.24, r * 3], [x, 0.12, z]); this.soft(c, [r * 3, 0.24, r * 3], [x, h, z]);
  }
  shelf(c: string, x: number, z: number, w: number, levels: number, gap: number, fill: (x: number, y: number, z: number, i: number) => void): void {
    for (const s of [-1, 1]) this.box(c, [0.1, levels * gap + 0.1, 0.62], [x + (s * w) / 2, (levels * gap) / 2, z]);
    for (let j = 0; j <= levels; j++) this.box(c, [w, 0.08, 0.62], [x, j * gap + 0.04, z]);
    const n = Math.floor(w / 0.5);
    for (let j = 0; j < levels; j++) for (let i = 0; i < n; i++) fill(x - w / 2 + (w / n) * (i + 0.5), j * gap + 0.08, z, j * n + i);
  }
  flame(x: number, y: number, z: number, s = 1): void {
    const g = this.into([x, y, z], () => {
      this.put(this.geo('drop', () => new THREE.LatheGeometry([[0, 0], [0.16, 0.08], [0.2, 0.2], [0.12, 0.42], [0, 0.68]].map(([a, b]) => new THREE.Vector2(a, b)), 16)), '#FF8A2B', [0, 0, 0], 1, undefined, { glow: 1.1 });
      this.ball('#FFE28A', [0.1, 0.16, 0.1], [0, 0.18, 0.12], { glow: 1.4 });
      this.halo('#ff9a3c', 2.4, [0, 0.3, 0.05], 0.5);
    }, s);
    const p = this.rnd(0, 6);
    this.move(t => { g.scale.set(s * (1 + Math.sin(t * 9 + p) * 0.06), s * (1 + Math.sin(t * 11 + p) * 0.12), s); });
  }

  // ---- things in the air ----

  drift(kind: Drift, count: number, colors: string[]): void {
    const glow = kind === 'sparks' || kind === 'fireflies' || kind === 'embers' || kind === 'stars' || kind === 'dust';
    const flat = kind === 'petals' || kind === 'confetti' || kind === 'leaves';
    const g = this.geo(`mote${flat}`, () => flat ? new THREE.CircleGeometry(1, 6).scale(1, 0.6, 1) : new THREE.SphereGeometry(1, 10, 8));
    const mat = glow ? new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: kind === 'dust' ? 0.5 : 0.95 })
      : new THREE.MeshStandardMaterial({ roughness: kind === 'bubbles' ? 0.05 : 0.7, side: THREE.DoubleSide, transparent: kind === 'bubbles', opacity: kind === 'bubbles' ? 0.45 : 1 });
    const mesh = new THREE.InstancedMesh(g, mat, count);
    mesh.frustumCulled = false;
    this.loose.push(mesh, mat);
    const size = { snow: 0.05, petals: 0.085, bubbles: 0.11, sparks: 0.03, confetti: 0.075, fireflies: 0.045, dust: 0.022, leaves: 0.1, embers: 0.035, stars: 0.03 }[kind];
    const fall = { snow: -0.42, petals: -0.4, bubbles: 0.55, sparks: 0.3, confetti: -0.7, fireflies: 0, dust: 0.04, leaves: -0.45, embers: 0.6, stars: 0 }[kind];
    const all: Mote[] = Array.from({ length: count }, (_, i) => {
      const z = this.rnd(-9, 2.2);
      // Nothing floats right in front of the machine.
      let x = this.rnd(-6, 6);
      if (z > -1.2 && Math.abs(x) < 1.9) x += x < 0 ? -1.9 : 1.9;
      mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
      return { x, y: this.rnd(0, 9), z, s: size * this.rnd(0.55, 1.4), p: this.rnd(0, 6.3), v: this.rnd(0.7, 1.3) };
    });
    const o = new THREE.Object3D();
    const place = (t: number) => {
      all.forEach((m, i) => {
        const y = (((m.y + fall * m.v * t) % 9) + 9) % 9;
        const sway = flat ? 0.45 : kind === 'fireflies' ? 0.5 : 0.16;
        o.position.set(m.x + Math.sin(t * 0.7 * m.v + m.p) * sway, y + (kind === 'fireflies' ? Math.sin(t * 0.5 + m.p * 2) * 0.4 : 0), m.z);
        o.rotation.set(flat ? t * m.v * 1.6 + m.p : 0, flat ? t * m.v + m.p : 0, m.p);
        const wink = kind === 'fireflies' || kind === 'stars' ? 0.55 + 0.45 * Math.sin(t * 2 * m.v + m.p) : 1;
        // Motes grow in at the edge where they start and shrink where they end.
        o.scale.setScalar(m.s * wink * Math.min(1, y * 2, (9 - y) * 2));
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(0);
    this.move(place);
    this.group.add(mesh);
  }
}
