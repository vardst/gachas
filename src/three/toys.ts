// The 24 figures, modelled in clay. Each fits in a box about 1.7 tall, centred on the origin,
// and looks towards you. Animals have faces, objects do not.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getUnit } from '../data/roster';
import { clay, dent, egg, join, patch, roll, rope, skin, type Lump } from './clay';

type V3 = [number, number, number];
interface Place { at?: V3; scale?: V3 | number; turn?: V3 }

const INK = '#1d1714';
const WHITE = '#fffaf0';
/** Clay that has not been painted yet. */
const RAW = '#cdbd9f';
const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

class Kit {
  readonly group = new THREE.Group();
  private readonly id: string;
  private readonly raw: boolean;
  private lumps = 0;
  constructor(id: string, raw: boolean) { this.id = id; this.raw = raw; }

  mat(paint: string): THREE.Material {
    const color = this.raw ? RAW : paint;
    let m = matCache.get(color);
    if (!m) {
      // Eyes are beads, everything else is clay.
      m = color === INK ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05 }) : clay(color, this.raw ? 0.9 : 0.72, 0.6);
      matCache.set(color, m);
    }
    return m;
  }
  put(g: THREE.BufferGeometry, color: string, { at = [0, 0, 0], scale = 1, turn = [0, 0, 0] }: Place = {}): THREE.Mesh {
    const mesh = new THREE.Mesh(g, this.mat(color));
    mesh.position.set(...at);
    if (typeof scale === 'number') mesh.scale.setScalar(scale); else mesh.scale.set(...scale);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }
  /** A lump of clay with its own skin. */
  lump(color: string, l: Lump, cell = 0.032) { return this.put(geo(`${this.id} ${this.lumps++}`, () => skin(l, cell)), color); }
  ball(color: string, p: Place) { return this.put(geo('ball', () => new THREE.SphereGeometry(1, 28, 20)), color, p); }
  slab(color: string, w: number, h: number, d: number, r: number, p: Place) {
    return this.put(geo(`slab${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 4, r)), color, p);
  }
  /** Turned on a wheel: the outline from the middle of the top to the middle of the foot, corners softened. */
  spin(color: string, points: [number, number][], p: Place = {}) {
    return this.put(geo(`${this.id} ${this.lumps++}`, () => {
      const line = points.map(([x, y]) => new THREE.Vector2(x, y)), soft: THREE.Vector2[] = [line[0]];
      for (let i = 1; i < line.length - 1; i++) {
        const a = line[i - 1], b = line[i], c = line[i + 1];
        const r = Math.min(0.05, a.distanceTo(b) * 0.45, b.distanceTo(c) * 0.45);
        const u = b.clone().add(a.clone().sub(b).setLength(r)), v = b.clone().add(c.clone().sub(b).setLength(r));
        soft.push(...new THREE.QuadraticBezierCurve(u, b, v).getPoints(5));
      }
      soft.push(line[line.length - 1]);
      return new THREE.LatheGeometry(soft.reverse(), 44);
    }), color, p);
  }
  tubeAlong(color: string, r: number, points: V3[], closed = false) {
    return this.put(geo(`${this.id} ${this.lumps++}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v)), closed), 120, r, 14, closed)), color);
  }
  sheet(color: string, depth: number, draw: (s: THREE.Shape) => void, p: Place = {}, bevel = 0.04) {
    return this.put(geo(`${this.id} ${this.lumps++}`, () => {
      const shape = new THREE.Shape();
      draw(shape);
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 24 });
      g.translate(0, 0, -depth / 2);
      return g;
    }), color, p);
  }
  /** Two beads with a glint, sitting in the surface at `z`. */
  eyes(x: number, y: number, z: number, r = 0.075, cx = 0) {
    for (const s of [-1, 1]) {
      this.ball(INK, { at: [cx + s * x, y, z], scale: [r, r * 1.12, r * 0.7] });
      this.ball(WHITE, { at: [cx + s * x + r * 0.3, y + r * 0.42, z + r * 0.58], scale: r * 0.24 });
    }
  }
}

const both = (f: (s: 1 | -1) => void) => { f(-1); f(1); };
const ring = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i); };

const builders: Record<string, (k: Kit) => void> = {
  // ---- 3★ things, one colour each ----
  ion(k) {
    const arms: V3[] = [[0.62, 0.5, 0.22], [-0.6, 0.52, 0.3], [0.1, -0.16, 0.8]];
    k.lump('#b92f26', join(0.12, ...arms.map(([x, y, z]) => roll([x, y, z], [-x, -y, -z], 0.1)), egg([0, 0, 0], 0.17),
      ...arms.slice(0, 2).flatMap(([x, y, z]) => [egg([x, y, z], 0.2), egg([-x, -y, -z], 0.2)]), egg(arms[2], 0.17), egg([-0.1, 0.16, -0.8], 0.17)));
  },
  jot(k) {
    k.spin('#e3ac2a', [[0, 0.86], [0.1, 0.85], [0.13, 0.7], [0.25, 0.48], [0.27, 0.4], [0.27, -0.84], [0, -0.84]]);
    for (const y of [0.3, -0.66]) k.spin('#3a2b20', [[0, y + 0.05], [0.285, y + 0.05], [0.285, y - 0.05], [0, y - 0.05]]);
  },
  knot(k) {
    for (let n = 0; n < 3; n++) {
      const m = new THREE.Euler(...([[0.5, 0.2, 0], [Math.PI / 2 - 0.2, 0.5, 0.4], [0.4, Math.PI / 2 + 0.3, 0.3]] as V3[])[n]);
      const pts: V3[] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, r = 0.44 + 0.07 * Math.cos(a * 4 + n * 1.5), v = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.16 * Math.sin(a * 2 + n)).applyEuler(m);
        pts.push([v.x, v.y, v.z]);
      }
      k.tubeAlong('#2f63a3', 0.17, pts, true);
    }
    k.ball('#2f63a3', { scale: 0.4 });
  },
  lint(k) {
    const beads: Lump[] = [egg([0, -0.16, 0], [0.42, 0.46, 0.42])];
    for (let i = 0; i < 34; i++) {
      const y = 1 - ((i + 0.5) / 34) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      beads.push(egg([Math.cos(a) * r * 0.43, -0.16 + y * 0.48, Math.sin(a) * r * 0.43], 0.155));
    }
    k.lump('#cf4358', join(0.035, ...beads), 0.03);
    const green = '#4f8a3f';
    k.lump(green, join(0.06, roll([0, 0.3, 0], [0.05, 0.66, 0.02], 0.045), egg([0.3, 0.56, 0.06], [0.28, 0.06, 0.13], [0.2, 0, 0.45]), egg([-0.18, 0.44, 0.08], [0.2, 0.05, 0.11], [0.2, 0, -0.35]), egg([0, 0.34, 0], [0.2, 0.06, 0.2])), 0.025);
  },
  mote(k) {
    const arm = (i: number): V3 => [Math.sin((i * Math.PI * 2) / 5) * 0.6, Math.cos((i * Math.PI * 2) / 5) * 0.6 - 0.02, 0];
    k.lump('#3f8a4a', join(0.16, egg([0, -0.02, 0], [0.34, 0.34, 0.2]), ...[0, 1, 2, 3, 4].map(i => roll([0, -0.02, 0], arm(i), 0.25, 0.12))));
  },
  nib(k) {
    const c = '#d9782a';
    k.sheet(c, 0.1, s => {
      s.moveTo(0, 0.86); s.bezierCurveTo(0.1, 0.5, 0.42, 0.25, 0.38, -0.05); s.lineTo(0.22, -0.4); s.lineTo(-0.22, -0.4); s.lineTo(-0.38, -0.05); s.bezierCurveTo(-0.42, 0.25, -0.1, 0.5, 0, 0.86);
    });
    k.ball('#3a2116', { at: [0, 0.02, 0.07], scale: [0.085, 0.085, 0.035] });
    k.slab('#3a2116', 0.03, 0.56, 0.03, 0.012, { at: [0, 0.34, 0.085] });
    k.spin(c, [[0, -0.34], [0.24, -0.34], [0.26, -0.46], [0.2, -0.5], [0.24, -0.84], [0, -0.84]]);
  },
  orb(k) { k.ball('#6d4f9e', { at: [0, -0.1, 0], scale: 0.64 }); },
  plait(k) {
    const c = '#b8322b', strands: Lump[] = [];
    for (let s = 0; s < 3; s++) {
      const pts: V3[] = [];
      for (let i = 0; i <= 20; i++) { const t = (i / 20) * Math.PI * 2.5 + (s * Math.PI * 2) / 3; pts.push([Math.sin(t) * 0.17, 0.62 - (i / 20) * 1.16, Math.sin(t * 2) * 0.12]); }
      strands.push(rope(pts, 0.14, 0.01));
    }
    strands.forEach(l => k.lump(c, l));
    k.lump(c, join(0.04, egg([0, 0.68, 0], [0.27, 0.15, 0.2], [0, 0, 0.15]), egg([0, -0.58, 0], [0.2, 0.08, 0.17]), egg([-0.07, -0.72, 0], [0.13, 0.15, 0.13]), egg([0.08, -0.72, 0.02], [0.13, 0.15, 0.13])));
  },
  quill(k) {
    k.group.rotation.z = -0.38;
    const c = '#4a8a41', leaf = egg([0, 0.14, 0], [0.42, 0.7, 0.1]), veins: Lump[] = [rope([[0, 0.78, 0.12], [0.015, 0.2, 0.13], [0, -0.6, 0.1]], 0.02)];
    for (let i = 0; i < 4; i++) both(s => veins.push(roll([0, -0.25 + i * 0.23, 0.12], [s * 0.3, 0.0 + i * 0.22, 0.1], 0.016)));
    k.lump(c, join(0.06, dent(leaf, join(0.01, ...veins), 0.03), egg([0, 0.78, 0], [0.07, 0.14, 0.06]), rope([[0, -0.4, 0], [0.02, -0.66, 0], [0.08, -0.88, 0]], 0.065)), 0.022);
  },
  ream(k) { for (let i = 0; i < 6; i++) k.slab(i % 2 ? '#4f8fc0' : '#4584b6', 1.14, 0.155, 0.9, 0.06, { at: [[0.02, -0.03, 0.03, 0, -0.03, 0.01][i], -0.72 + i * 0.17, 0], turn: [0, [0.1, -0.05, 0.12, 0.01, -0.09, 0.06][i], 0] }); },
  sigil(k) {
    k.lump('#77472e', join(0.14, egg([0, 0.52, 0], [0.31, 0.32, 0.31]), roll([0, 0.3, 0], [0, -0.2, 0], 0.13, 0.17), egg([0, -0.28, 0], [0.36, 0.14, 0.32])));
    k.slab('#82502f', 1.06, 0.3, 0.8, 0.09, { at: [0, -0.45, 0] });
    k.slab('#3c3230', 1.12, 0.22, 0.86, 0.06, { at: [0, -0.72, 0] });
  },

  // ---- 4★ painted figures ----
  briar(k) {
    const c = '#3f7f48';
    k.spin('#b5653d', [[0, -0.28], [0.44, -0.28], [0.46, -0.44], [0.4, -0.46], [0.32, -0.86], [0, -0.86]]);
    k.ball('#4b3224', { at: [0, -0.28, 0], scale: [0.38, 0.05, 0.38] });
    const body = join(0.08, egg([0, 0.14, 0], [0.34, 0.52, 0.32]), rope([[0.28, 0.02, 0.02], [0.5, 0.08, 0.02], [0.54, 0.34, 0.02]], 0.13, 0.06), rope([[-0.28, 0.12, 0.02], [-0.47, 0.18, 0.02], [-0.5, 0.36, 0.02]], 0.105, 0.05));
    k.lump(c, body);
    for (let i = 0; i < 46; i++) {
      const a = i * 2.39996, y = -0.24 + (i / 46) * 0.82, r = Math.sqrt(Math.max(0, 1 - ((y - 0.14) / 0.52) ** 2));
      k.ball('#f0ead2', { at: [Math.cos(a) * 0.335 * r, y, Math.sin(a) * 0.315 * r], scale: 0.022 });
    }
    for (let i = 0; i < 5; i++) { k.ball('#f0ead2', { at: [0.54 + Math.sin(i * 2.4) * 0.07, 0.1 + i * 0.07, 0.13], scale: 0.018 }); k.ball('#f0ead2', { at: [-0.49 + Math.sin(i * 2.4) * 0.05, 0.18 + i * 0.05, 0.11], scale: 0.016 }); }
    ring(6, a => k.ball('#dd7089', { at: [0.1 + Math.cos(a) * 0.11, 0.72 + Math.abs(Math.cos(a)) * 0.02, Math.sin(a) * 0.11 + 0.04], scale: [0.095, 0.085, 0.095] }));
    k.ball('#e8b33a', { at: [0.1, 0.77, 0.05], scale: 0.055 });
  },
  cadmus(k) {
    const c = '#5d9440', coil: V3[] = [];
    for (let i = 0; i <= 44; i++) { const t = i / 44, a = -2.2 + t * Math.PI * 4.6, r = 0.47 - t * 0.17; coil.push([Math.cos(a) * r, -0.68 + t * 0.62, Math.sin(a) * r]); }
    const end = coil[coil.length - 1];
    k.lump(c, join(0.03, rope(coil, t => Math.min(0.17, 0.07 + t * 0.6), 0.012), join(0.14, rope([end, [0.16, 0.12, 0.1], [0.06, 0.3, 0.06], [0, 0.45, 0.08]], 0.155, 0.05), egg([-0.02, 0.56, 0.16], [0.3, 0.26, 0.34]))));
    k.eyes(0.17, 0.63, 0.41, 0.07, -0.02);
    k.lump('#c9402f', join(0.02, rope([[-0.02, 0.45, 0.46], [-0.03, 0.42, 0.6], [-0.1, 0.38, 0.68]], 0.02), rope([[-0.03, 0.42, 0.6], [0.03, 0.37, 0.68]], 0.02)), 0.018);
  },
  drift(k) {
    k.group.rotation.y = 0.35;
    const body = join(0.22, egg([-0.14, -0.24, 0], [0.62, 0.5, 0.5]), rope([[0.3, -0.26, 0], [0.62, -0.12, 0], [0.8, 0.14, 0]], t => 0.3 - t * 0.2, 0.1));
    k.lump('#3a72a6', join(0.06, body, egg([0.68, 0.26, 0.1], [0.19, 0.07, 0.11], [0.3, 0, 0.9]), egg([0.94, 0.26, -0.04], [0.19, 0.07, 0.11], [-0.2, 0, -0.35]), egg([0.02, -0.5, 0.46], [0.13, 0.22, 0.06], [0.7, 0, 0.5])), 0.034);
    k.lump('#f0e8d6', patch(body, egg([-0.34, -0.66, 0.06], [0.66, 0.38, 0.62])), 0.03);
    both(s => { k.ball(INK, { at: [-0.38, -0.12, s * 0.44], scale: [0.065, 0.07, 0.05] }); k.ball(WHITE, { at: [-0.37, -0.09, s * 0.485], scale: 0.016 }); });
    k.lump('#7fc0dc', join(0.05, roll([-0.16, 0.22, 0], [-0.16, 0.46, 0], 0.05), rope([[-0.16, 0.46, 0], [-0.26, 0.62, 0], [-0.38, 0.6, 0]], t => 0.05 + t * 0.03), rope([[-0.16, 0.46, 0], [-0.06, 0.62, 0], [0.06, 0.6, 0]], t => 0.05 + t * 0.03), egg([-0.16, 0.66, 0], [0.05, 0.1, 0.05])), 0.024);
  },
  echo(k) {
    const c = '#5b4a68';
    k.lump(c, join(0.1, egg([0, 0.14, 0.04], [0.37, 0.34, 0.33]), egg([0, -0.34, 0], [0.32, 0.38, 0.28]), ...([-1, 1] as const).map(s => roll([s * 0.2, 0.34, 0.02], [s * 0.29, 0.66, 0], 0.13, 0.035))));
    both(s => {
      k.ball('#b98a9c', { at: [s * 0.245, 0.48, 0.1], scale: [0.055, 0.12, 0.03], turn: [0, 0, -s * 0.28] });
      k.sheet('#4b3b58', 0.03, sh => {
        sh.moveTo(0, 0.08); sh.bezierCurveTo(0.14, 0.3, 0.3, 0.42, 0.56, 0.44); sh.bezierCurveTo(0.68, 0.24, 0.72, 0.02, 0.68, -0.24);
        sh.quadraticCurveTo(0.58, -0.08, 0.46, -0.24); sh.quadraticCurveTo(0.34, -0.08, 0.22, -0.26); sh.quadraticCurveTo(0.12, -0.12, 0, -0.22);
      }, { at: [s * 0.24, -0.16, -0.06], turn: [0, s > 0 ? 0.25 : Math.PI - 0.25, 0] }, 0.03);
      k.ball(c, { at: [s * 0.14, -0.72, 0.1], scale: [0.1, 0.07, 0.14] });
      k.lump(WHITE, roll([s * 0.06, 0.02, 0.35], [s * 0.06, -0.05, 0.36], 0.024, 0.008), 0.012);
    });
    k.eyes(0.15, 0.17, 0.33, 0.065);
  },
  fern(k) {
    const c = '#568f3e';
    const body = join(0.14, egg([0, -0.36, 0], [0.46, 0.46, 0.38]), egg([0, 0.16, 0.05], [0.5, 0.32, 0.38]), egg([-0.27, 0.42, 0.1], 0.18), egg([0.27, 0.42, 0.1], 0.18));
    k.lump(c, join(0.07, body, ...([-1, 1] as const).flatMap(s => [egg([s * 0.46, -0.6, 0.02], [0.2, 0.26, 0.3]), roll([s * 0.3, -0.24, 0.26], [s * 0.24, -0.72, 0.4], 0.09, 0.08), egg([s * 0.25, -0.79, 0.46], [0.15, 0.06, 0.14]), egg([s * 0.52, -0.8, 0.22], [0.2, 0.06, 0.18])])));
    k.lump('#e4dc9c', patch(body, egg([0, -0.4, 0.4], [0.27, 0.34, 0.3])), 0.028);
    both(s => { k.ball('#f2e9a8', { at: [s * 0.27, 0.44, 0.19], scale: [0.125, 0.13, 0.11] }); k.ball(INK, { at: [s * 0.265, 0.44, 0.275], scale: [0.07, 0.078, 0.04] }); k.ball(WHITE, { at: [s * 0.265 + 0.025, 0.475, 0.31], scale: 0.016 }); });
    k.lump('#33591f', rope([[-0.26, 0.1, 0.345], [-0.13, 0.03, 0.42], [0, 0.01, 0.44], [0.13, 0.03, 0.42], [0.26, 0.1, 0.345]], 0.016), 0.014);
  },
  glint(k) {
    k.group.rotation.y = 0.3;
    const c = '#dc7426', body = join(0.1, egg([-0.1, -0.12, 0], [0.62, 0.45, 0.3]), egg([0.42, -0.08, 0], [0.22, 0.2, 0.13]));
    const fins = [egg([0.0, 0.34, 0], [0.32, 0.17, 0.05], [0, 0, -0.15]), egg([0.06, -0.58, 0], [0.18, 0.13, 0.05], [0, 0, 0.5]), egg([0.76, 0.1, 0], [0.24, 0.14, 0.05], [0, 0, 0.8]), egg([0.76, -0.26, 0], [0.24, 0.14, 0.05], [0, 0, -0.8]), egg([0.06, -0.24, 0.32], [0.17, 0.11, 0.05], [0, -0.5, -0.5])];
    k.lump(c, join(0.06, body, ...fins));
    for (const [x, w] of [[-0.34, 0.085], [0.06, 0.1], [0.46, 0.06]]) {
      k.lump('#2c211d', patch(body, egg([x, -0.12, 0], [w + 0.03, 0.9, 0.9]), 0.012), 0.024);
      k.lump('#f4ecdb', patch(body, egg([x, -0.12, 0], [w, 0.9, 0.9]), 0.024), 0.024);
    }
    both(s => { k.ball(INK, { at: [-0.54, -0.02, s * 0.2], scale: [0.065, 0.07, 0.05] }); k.ball(WHITE, { at: [-0.54, 0.01, s * 0.245], scale: 0.016 }); });
    k.lump('#2c211d', join(0.03, roll([0.86, 0.26, 0], [0.93, 0.08, 0], 0.035), roll([0.86, -0.42, 0], [0.93, -0.24, 0], 0.035)), 0.02);
  },
  hollow(k) {
    const c = '#eee5d2', legs: Lump[] = [];
    ring(8, a => legs.push(rope([[Math.cos(a) * 0.24, -0.3, Math.sin(a) * 0.24], [Math.cos(a) * 0.4, -0.66, Math.sin(a) * 0.4], [Math.cos(a) * 0.54, -0.76, Math.sin(a) * 0.54]], t => 0.17 - t * 0.07, 0.06)));
    k.lump(c, join(0.09, egg([0, 0.2, 0], [0.45, 0.5, 0.42]), roll([0, 0.1, 0], [0, -0.45, 0], 0.4, 0.36), ...legs), 0.034);
    k.eyes(0.16, 0.18, 0.41, 0.065);
    k.lump('#4a3a33', rope([[-0.07, 0.05, 0.435], [0, 0.025, 0.445], [0.07, 0.05, 0.435]], 0.014), 0.012);
  },
  iris(k) {
    const c = '#63489c', g = '#3f7a3c';
    k.lump(g, join(0.05, rope([[0, -0.84, 0], [0.01, -0.3, 0], [0, 0.1, 0]], 0.055), rope([[0, -0.82, 0.03], [-0.22, -0.5, 0.05], [-0.42, -0.14, 0.05]], t => 0.1 - t * 0.07, 0.05), rope([[0, -0.82, 0.03], [0.22, -0.55, 0.05], [0.44, -0.28, 0.05]], t => 0.1 - t * 0.07, 0.05)));
    const petal = (at: V3, r: V3, turn: V3) => k.lump(c, dent(egg(at, r, turn), egg([at[0], at[1], at[2] + r[2] * 1.5], [r[0] * 0.5, r[1] * 0.8, r[2] * 0.9], turn), 0.06), 0.026);
    petal([0, 0.62, -0.02], [0.17, 0.3, 0.08], [0, 0, 0]);
    petal([-0.24, 0.5, -0.04], [0.14, 0.27, 0.07], [0, 0, 0.65]);
    petal([0.24, 0.5, -0.04], [0.14, 0.27, 0.07], [0, 0, -0.65]);
    petal([-0.3, 0.18, 0.1], [0.3, 0.14, 0.08], [0.3, 0, 0.35]);
    petal([0.3, 0.18, 0.1], [0.3, 0.14, 0.08], [0.3, 0, -0.35]);
    petal([0, 0.06, 0.16], [0.17, 0.3, 0.08], [0.35, 0, 0]);
    k.ball('#e2ad36', { at: [0, 0.22, 0.24], scale: [0.045, 0.15, 0.04], turn: [-0.2, 0, 0] });
  },

  // ---- 5★ ----
  aria(k) {
    const c = '#e3b03a', o = '#cf6330';
    const body = join(0.16, egg([0, -0.26, 0], [0.46, 0.47, 0.42]), egg([0, 0.3, 0.06], [0.33, 0.31, 0.31]));
    k.lump(c, join(0.06, body, ...([-1, 1] as const).map(s => egg([s * 0.46, -0.24, 0.04], [0.13, 0.3, 0.2], [0.15, 0, s * 0.22]))));
    k.lump('#f0cf78', patch(body, egg([0, -0.34, 0.36], [0.26, 0.33, 0.3])), 0.028);
    k.lump('#d97a2c', join(0.02, egg([0, 0.235, 0.39], [0.085, 0.05, 0.1]), egg([0, 0.2, 0.37], [0.06, 0.035, 0.08])), 0.018);
    k.eyes(0.15, 0.33, 0.33, 0.058);
    both(s => k.lump(o, join(0.04, roll([s * 0.16, -0.66, 0.06], [s * 0.16, -0.78, 0.08], 0.05), ...[-0.09, 0, 0.09].map(d => roll([s * 0.16, -0.8, 0.1], [s * 0.16 + d, -0.81, 0.24 - Math.abs(d) * 0.4], 0.045, 0.04))), 0.022));
    k.lump('#c9572e', join(0.05, egg([0, 0.7, 0.02], [0.065, 0.17, 0.06]), egg([-0.1, 0.65, 0.02], [0.055, 0.13, 0.055], [0, 0, 0.5]), egg([0.1, 0.65, 0.02], [0.055, 0.13, 0.055], [0, 0, -0.5])), 0.024);
  },
  kestrel(k) {
    const c = '#bb4038', body = join(0.14, egg([0, -0.24, 0], [0.34, 0.48, 0.33]), egg([0, 0.34, 0.03], [0.29, 0.28, 0.28]));
    k.lump(c, join(0.08, egg([0, -0.24, -0.01], [0.335, 0.475, 0.325]), egg([0, -0.56, -0.3], [0.13, 0.26, 0.07], [0.8, 0, 0])));
    k.lump('#f0e2c8', patch(body, egg([0, -0.3, 0.3], [0.24, 0.42, 0.3]), 0.012), 0.028);
    k.lump('#5a93b8', join(0.05, egg([0, 0.34, 0.03], [0.3, 0.29, 0.29])));
    k.lump('#f4ecdb', patch(body, egg([0, 0.2, 0.28], [0.2, 0.15, 0.22]), 0.03), 0.024);
    k.lump('#e0a030', join(0.02, roll([0, 0.27, 0.3], [0, 0.225, 0.45], 0.065, 0.02)), 0.018);
    k.eyes(0.135, 0.38, 0.275, 0.055);
    both(s => {
      k.lump(c, join(0.03, ...[0, 1, 2, 3].map(i => roll([s * 0.24, 0.04 - i * 0.07, -0.02], [s * (0.72 - i * 0.07), 0.24 - i * 0.18, -0.06 + i * 0.015], 0.1, 0.06))), 0.028);
      k.lump('#e0a030', join(0.04, ...[-0.08, 0, 0.08].map(d => roll([s * 0.14, -0.74, 0.08], [s * 0.14 + d, -0.8, 0.24 - Math.abs(d) * 0.4], 0.055, 0.045))), 0.022);
    });
  },
  nocturne(k) {
    const c = '#484251';
    const body = join(0.13, egg([0, -0.4, -0.06], [0.37, 0.43, 0.36]), egg([0, 0.24, 0.06], [0.38, 0.33, 0.33]), egg([0, -0.1, 0.02], [0.25, 0.26, 0.24]));
    k.lump(c, join(0.06, body, ...([-1, 1] as const).flatMap(s => [
      roll([s * 0.2, 0.44, 0.04], [s * 0.285, 0.74, 0.02], 0.13, 0.03), roll([s * 0.12, -0.2, 0.22], [s * 0.13, -0.74, 0.28], 0.1, 0.09), egg([s * 0.13, -0.78, 0.33], [0.11, 0.07, 0.13]), egg([s * 0.31, -0.66, 0.06], [0.16, 0.2, 0.26])]),
      rope([[0.2, -0.72, -0.26], [0.5, -0.74, -0.16], [0.62, -0.52, -0.08], [0.56, -0.22, -0.06], [0.64, -0.02, -0.06]], 0.08, 0.06)));
    both(s => {
      k.ball('#8a6f7c', { at: [s * 0.25, 0.56, 0.115], scale: [0.06, 0.12, 0.03], turn: [0, 0, -s * 0.28] });
      k.ball('#e6bd3f', { at: [s * 0.155, 0.26, 0.345], scale: [0.095, 0.1, 0.055], turn: [0, s * 0.35, 0] });
      k.ball(INK, { at: [s * 0.16, 0.26, 0.388], scale: [0.05, 0.065, 0.028] });
      k.ball(WHITE, { at: [s * 0.16 + 0.02, 0.29, 0.41], scale: 0.014 });
    });
    k.ball('#a8707c', { at: [0, 0.16, 0.388], scale: [0.035, 0.026, 0.022] });
  },
  tessera(k) {
    k.group.rotation.y = 0.35;
    const g = '#94b384', shell = egg([0.12, -0.24, 0], [0.56, 0.5, 0.5]), paints = ['#c4604e', '#dba63e', '#3f8f84', '#b9584c', '#d9a046', '#4b9a7c', '#c97c6c'];
    k.lump(g, join(0.1, roll([-0.3, -0.5, 0], [0.5, -0.5, 0], 0.22, 0.2), rope([[-0.36, -0.44, 0], [-0.58, -0.24, 0], [-0.66, 0.02, 0]], 0.17, 0.08), egg([-0.72, 0.08, 0], [0.27, 0.24, 0.23]), egg([0.76, -0.56, 0], [0.16, 0.07, 0.08], [0, 0, -0.3]),
      ...([-1, 1] as const).flatMap(s => [roll([-0.26, -0.52, s * 0.3], [-0.3, -0.76, s * 0.34], 0.14, 0.13), roll([0.44, -0.52, s * 0.3], [0.48, -0.76, s * 0.34], 0.14, 0.13)])), 0.034);
    k.lump('#6f8f66', join(0.03, egg([0.12, -0.42, 0], [0.62, 0.12, 0.55])), 0.03);
    k.lump('#54705a', dent(shell, egg([0.12, -0.98, 0], [1, 0.5, 1]), 0.03));
    // The plates are pressed on beside each other, with a groove left between them.
    const plates: V3[] = [[0, 1, 0]];
    ring(6, a => plates.push([Math.cos(a) * 0.84, 0.55, Math.sin(a) * 0.84]));
    ring(9, a => plates.push([Math.cos(a + 0.3) * 1.02, -0.02, Math.sin(a + 0.3) * 1.02]));
    plates.forEach((d, i) => {
      const me: V3 = [0.12 + d[0] * 0.56, -0.24 + d[1] * 0.5, d[2] * 0.5];
      const rest = plates.filter((_, j) => j !== i).map(q => [0.12 + q[0] * 0.56, -0.24 + q[1] * 0.5, q[2] * 0.5] as V3);
      const cellOf: Lump = { lo: [me[0] - 0.36, Math.max(-0.42, me[1] - 0.36), me[2] - 0.36], hi: [me[0] + 0.36, me[1] + 0.36, me[2] + 0.36],
        f: (x, y, z) => { const a = Math.hypot(x - me[0], y - me[1], z - me[2]); let m = -0.38 - y; for (const q of rest) m = Math.max(m, (a - Math.hypot(x - q[0], y - q[1], z - q[2])) * 0.6 + 0.014); return m; } };
      k.lump(paints[i % paints.length], patch(shell, cellOf, 0.035), 0.028);
    });
    both(s => { k.ball(INK, { at: [-0.84, 0.12, s * 0.185], scale: [0.05, 0.056, 0.04] }); k.ball(WHITE, { at: [-0.84, 0.145, s * 0.222], scale: 0.013 }); });
    k.lump('#4e6545', rope([[-0.97, 0.0, 0.08], [-0.9, -0.03, 0.165], [-0.8, 0.0, 0.205]], 0.012), 0.011);
  },
  vesper(k) {
    const c = '#c95a2c', cream = '#f3e6cf', d = '#3a2720';
    const body = egg([0, -0.38, -0.04], [0.34, 0.42, 0.33]), head = join(0.1, egg([0, 0.24, 0.05], [0.43, 0.32, 0.33]), egg([0, 0.13, 0.32], [0.16, 0.12, 0.17]));
    k.lump(c, join(0.07, body, head, egg([0, -0.06, 0.02], [0.22, 0.2, 0.22]), ...([-1, 1] as const).flatMap(s => [roll([s * 0.25, 0.42, 0.02], [s * 0.34, 0.78, 0], 0.14, 0.03), roll([s * 0.15, -0.3, 0.2], [s * 0.15, -0.7, 0.26], 0.1, 0.09), egg([s * 0.29, -0.66, 0.04], [0.15, 0.18, 0.24])])));
    k.lump(cream, patch(body, egg([0, -0.34, 0.3], [0.19, 0.34, 0.26]), 0.03), 0.026);
    both(s => {
      k.lump(cream, patch(head, egg([s * 0.2, 0.06, 0.34], [0.23, 0.14, 0.26]), 0.014), 0.024);
      k.ball(d, { at: [s * 0.15, -0.78, 0.3], scale: [0.115, 0.075, 0.14] });
      k.lump(d, roll([s * 0.322, 0.7, 0], [s * 0.345, 0.8, -0.002], 0.062, 0.035), 0.018);
      k.ball('#8a3f26', { at: [s * 0.285, 0.55, 0.095], scale: [0.065, 0.13, 0.03], turn: [0, 0, -s * 0.25] });
    });
    k.ball(INK, { at: [0, 0.16, 0.5], scale: [0.05, 0.04, 0.04] });
    k.eyes(0.17, 0.27, 0.355, 0.055);
    k.lump(c, rope([[0.16, -0.7, -0.26], [0.5, -0.66, -0.16], [0.66, -0.36, -0.1], [0.64, -0.12, -0.08]], t => 0.11 + Math.sin(t * Math.PI * 0.8) * 0.11, 0.1));
    k.lump(cream, join(0.06, egg([0.65, -0.1, -0.08], [0.17, 0.17, 0.17]), roll([0.65, -0.05, -0.08], [0.6, 0.18, -0.07], 0.14, 0.03)), 0.028);
  },
};

/** Free the graphics memory. The shapes themselves stay, because they take time to model. */
export function forgetToys(): void {
  geoCache.forEach(g => g.dispose());
  matCache.forEach(m => m.dispose());
}

/** `raw` is the same figure before it was painted, for one that has not been won. */
export function buildToy(id: string, raw = false): THREE.Group {
  const unit = getUnit(id);
  const build = builders[id];
  if (!unit || !build) throw new Error(`No toy called ${id}`);
  const kit = new Kit(id, raw);
  build(kit);
  const toy = new THREE.Group();
  toy.add(kit.group);
  toy.userData.id = id;
  return toy;
}
