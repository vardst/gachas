// The 24 toys, modelled from simple solids. Each fits in a box about 1.7 tall, centred on the origin.
// 3★ toys are one-colour rubber, 4★ are painted vinyl, 5★ are pearl-coated.
// Animals have faces, objects do not.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getUnit, type Rarity } from '../data/roster';

type V3 = [number, number, number];
interface Place { at?: V3; scale?: V3 | number; turn?: V3 }

const INK = '#2b211d';
const WHITE = '#fffaf0';
const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}

class Kit {
  readonly group = new THREE.Group();
  private readonly rarity: Rarity;
  private parent: THREE.Object3D = this.group;
  constructor(rarity: Rarity) { this.rarity = rarity; }

  mat(color: string): THREE.Material {
    const key = `${this.rarity}${color}`;
    let m = matCache.get(key);
    if (!m) {
      m = this.rarity === 3
        ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color(color) })
        : this.rarity === 4
          ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18 })
          : new THREE.MeshPhysicalMaterial({
              color, roughness: 0.28, metalness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08,
              iridescence: 0.5, iridescenceIOR: 1.35,
            });
      matCache.set(key, m);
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
    this.parent.add(mesh);
    return mesh;
  }
  ball(color: string, p: Place) { return this.put(geo('ball', () => new THREE.SphereGeometry(1, 32, 24)), color, p); }
  cone(color: string, p: Place) { return this.put(geo('cone', () => new THREE.ConeGeometry(1, 2, 28)), color, p); }
  tube(color: string, p: Place) { return this.put(geo('tube', () => new THREE.CylinderGeometry(1, 1, 1, 32)), color, p); }
  ring(color: string, r: number, t: number, p: Place) {
    return this.put(geo(`ring${r},${t}`, () => new THREE.TorusGeometry(r, t, 14, 48)), color, p);
  }
  slab(color: string, w: number, h: number, d: number, r: number, p: Place) {
    return this.put(geo(`slab${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 4, r)), color, p);
  }
  spin(key: string, color: string, points: [number, number][], p: Place = {}) {
    return this.put(geo(key, () => {
      const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
      return new THREE.LatheGeometry(curve.getPoints(40).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), 40);
    }), color, p);
  }
  path(key: string, color: string, r: number, points: V3[], p: Place = {}, closed = false) {
    return this.put(geo(key, () => new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v)), closed), 90, r, 14, closed)), color, p);
  }
  cut(key: string, color: string, depth: number, draw: (s: THREE.Shape) => void, p: Place = {}, bevel = 0.07) {
    return this.put(geo(key, () => {
      const shape = new THREE.Shape();
      draw(shape);
      const g = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 24,
      });
      g.translate(0, 0, -depth / 2);
      return g;
    }), color, p);
  }
  eyes(x: number, y: number, z: number, r = 0.075, yaw = 0.25) {
    for (const s of [-1, 1]) {
      this.ball(INK, { at: [s * x, y, z], scale: [r, r * 1.2, r * 0.6], turn: [0, s * yaw, 0] });
      this.ball(WHITE, { at: [s * x + r * 0.3, y + r * 0.45, z + r * 0.5], scale: r * 0.32 });
    }
  }
}

const leaf = (w: number, h: number) => (s: THREE.Shape) => {
  s.moveTo(0, 0);
  s.bezierCurveTo(w, h * 0.25, w, h * 0.7, 0, h);
  s.bezierCurveTo(-w, h * 0.7, -w, h * 0.25, 0, 0);
};

const builders: Record<string, (k: Kit, c: string) => void> = {
  // ---- 3★ rubber, one colour each ----
  ion(k, c) {
    k.ball(c, { scale: 0.34 });
    [0, 1, 2].forEach(i => {
      const a = (i * Math.PI) / 3;
      k.ring(c, 0.72, 0.055, { turn: [Math.PI / 2.6, 0, 0], scale: 1 }).rotation.set(1.15, a * 2, a);
      k.ball(c, { at: [Math.cos(a * 2 + 0.5) * 0.72, Math.sin(a * 2 + 0.5) * 0.6, 0.25], scale: 0.13 });
    });
  },
  jot(k, c) {
    k.group.rotation.z = -0.35;
    k.put(geo('hex', () => new THREE.CylinderGeometry(0.36, 0.36, 0.85, 6)), c, { at: [0, 0.1, 0] });
    k.put(geo('hexcone', () => new THREE.CylinderGeometry(0.34, 0.1, 0.42, 24)), c, { at: [0, -0.52, 0] });
    k.ball(c, { at: [0, -0.74, 0], scale: [0.1, 0.13, 0.1] });
    k.ring(c, 0.33, 0.05, { at: [0, 0.56, 0], turn: [Math.PI / 2, 0, 0] });
    k.ring(c, 0.33, 0.05, { at: [0, 0.65, 0], turn: [Math.PI / 2, 0, 0] });
    k.ball(c, { at: [0, 0.68, 0], scale: [0.33, 0.24, 0.33] });
  },
  knot(k, c) {
    k.put(geo('knot', () => new THREE.TorusKnotGeometry(0.48, 0.17, 160, 20, 2, 3)), c);
  },
  lint(k, c) {
    k.ball(c, { scale: 0.52 });
    for (let i = 0; i < 46; i++) {
      const y = 1 - ((i + 0.5) / 46) * 2;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      k.ball(c, { at: [Math.cos(a) * r * 0.55, y * 0.52, Math.sin(a) * r * 0.55], scale: 0.15 + (i % 3) * 0.02 });
    }
  },
  mote(k, c) {
    k.cut('star', c, 0.18, s => {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.34 : 0.68;
        const a = (i * Math.PI) / 5 + Math.PI / 2;
        if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    }, {}, 0.12);
  },
  nib(k, c) {
    k.cut('nib', c, 0.12, s => {
      s.moveTo(0, -0.8);
      s.bezierCurveTo(0.15, -0.45, 0.45, -0.25, 0.4, 0.1);
      s.lineTo(0.26, 0.4); s.lineTo(-0.26, 0.4); s.lineTo(-0.4, 0.1);
      s.bezierCurveTo(-0.45, -0.25, -0.15, -0.45, 0, -0.8);
      const hole = new THREE.Path();
      hole.absarc(0, 0, 0.1, 0, Math.PI * 2, true);
      s.holes.push(hole);
    });
    k.tube(c, { at: [0, 0.58, 0], scale: [0.3, 0.36, 0.3] });
    k.ring(c, 0.3, 0.05, { at: [0, 0.74, 0], turn: [Math.PI / 2, 0, 0] });
  },
  orb(k, c) {
    k.ball(c, { at: [0, 0.16, 0], scale: 0.58 });
    k.ring(c, 0.38, 0.09, { at: [0, -0.38, 0], turn: [Math.PI / 2, 0, 0] });
    k.spin('orbfoot', c, [[0.3, 0.1], [0.26, 0], [0.34, -0.14], [0.5, -0.24], [0.5, -0.32], [0, -0.33]], { at: [0, -0.45, 0] });
  },
  plait(k, c) {
    for (let s = 0; s < 3; s++) {
      const pts: V3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = (i / 24) * Math.PI * 3 + (s * Math.PI * 2) / 3;
        pts.push([Math.sin(t) * 0.26, 0.62 - (i / 24) * 1.15, Math.sin(t * 2) * 0.13]);
      }
      k.path(`plait${s}`, c, 0.15, pts);
    }
    k.ball(c, { at: [0, 0.68, 0], scale: [0.36, 0.17, 0.26] });
    k.ring(c, 0.17, 0.075, { at: [0, -0.56, 0], turn: [Math.PI / 2, 0, 0] });
    k.cone(c, { at: [0, -0.74, 0], scale: [0.2, 0.13, 0.16] });
  },
  quill(k, c) {
    k.group.rotation.z = -0.3;
    k.cut('quill', c, 0.06, s => {
      s.moveTo(0, -0.35);
      s.bezierCurveTo(0.42, -0.2, 0.44, 0.35, 0.12, 0.85);
      s.bezierCurveTo(-0.1, 0.7, -0.2, 0.55, -0.24, 0.42); s.lineTo(-0.12, 0.34);
      s.lineTo(-0.34, 0.24); s.lineTo(-0.36, 0.02); s.lineTo(-0.16, -0.02); s.lineTo(-0.34, -0.14);
      s.bezierCurveTo(-0.25, -0.3, -0.1, -0.32, 0, -0.35);
    });
    k.path('quillshaft', c, 0.055, [[0, -0.88, 0.02], [0.01, -0.3, 0.08], [0.04, 0.3, 0.1], [0.1, 0.72, 0.08]]);
  },
  ream(k, c) {
    for (let i = 0; i < 6; i++) k.slab(c, 1.05, 0.13, 0.8, 0.04, { at: [0, -0.4 + i * 0.15, 0], turn: [0, [0.1, -0.06, 0.14, 0.02, -0.12, 0.08][i], 0] });
    k.slab(c, 0.2, 1.0, 0.86, 0.04, { at: [-0.05, -0.02, 0], turn: [0, 0.03, 0] });
  },
  sigil(k, c) {
    k.spin('sigil', c, [[0, 0.8], [0.24, 0.74], [0.32, 0.52], [0.2, 0.28], [0.14, 0.05], [0.24, -0.2], [0.52, -0.34], [0.56, -0.48]]);
    k.tube(c, { at: [0, -0.54, 0], scale: [0.58, 0.16, 0.58] });
    k.tube(c, { at: [0, -0.68, 0], scale: [0.48, 0.14, 0.48] });
  },

  // ---- 4★ painted vinyl ----
  briar(k, c) {
    k.spin('pot', '#D9744A', [[0, -0.8], [0.34, -0.8], [0.4, -0.5], [0.46, -0.28]]);
    k.ring('#E58C61', 0.45, 0.08, { at: [0, -0.3, 0], turn: [Math.PI / 2, 0, 0] });
    k.tube('#5b3b2b', { at: [0, -0.3, 0], scale: [0.42, 0.06, 0.42] });
    k.ball(c, { at: [0, 0.12, 0], scale: [0.33, 0.52, 0.33] });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.ball('#6BB877', { at: [Math.cos(a) * 0.29, 0.12, Math.sin(a) * 0.29], scale: [0.06, 0.42, 0.06] });
    }
    k.ball(c, { at: [0.42, 0.06, 0], scale: [0.2, 0.13, 0.15] });
    k.ball(c, { at: [0.54, 0.22, 0], scale: [0.14, 0.24, 0.14] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.ball('#F58FB0', { at: [Math.cos(a) * 0.12, 0.68, Math.sin(a) * 0.12], scale: [0.11, 0.07, 0.11] });
    }
    k.ball('#FFD75E', { at: [0, 0.73, 0], scale: 0.07 });
  },
  cadmus(k, c) {
    const coil: V3[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const r = 0.5 - t * 0.28;
      coil.push([Math.cos(t * 13 + 1.6) * r, -0.62 + t * 0.72, Math.sin(t * 13 + 1.6) * r]);
    }
    coil.push([0.02, 0.28, 0.16], [0, 0.42, 0.2]);
    k.path('snake', c, 0.17, coil);
    k.ball(c, { at: [coil[0][0] + 0.02, -0.62, coil[0][2]], scale: [0.2, 0.17, 0.17] });
    k.ball(c, { at: [0, 0.52, 0.26], scale: [0.31, 0.25, 0.36] });
    k.ball('#F3E38C', { at: [0, 0.44, 0.34], scale: [0.26, 0.17, 0.3] });
    k.eyes(0.17, 0.6, 0.5, 0.07);
    k.path('tongue', '#E2503F', 0.022, [[0, 0.44, 0.6], [0, 0.42, 0.72], [0.05, 0.36, 0.8]]);
    k.ball('#E2503F', { at: [0, 0.8, 0.2], scale: [0.09, 0.09, 0.09] });
    [-1, 1].forEach(s => k.cone('#F7C843', { at: [s * 0.11, 0.8, 0.2], scale: [0.05, 0.09, 0.05], turn: [0, 0, -s * 0.3] }));
  },
  drift(k, c) {
    k.ball(c, { at: [0, -0.1, 0.08], scale: [0.6, 0.5, 0.66] });
    k.ball('#F4F1E6', { at: [0, -0.24, 0.16], scale: [0.54, 0.38, 0.6] });
    k.path('whaletail', c, 0.14, [[0, -0.02, -0.5], [0, 0.18, -0.72], [0, 0.42, -0.72]]);
    [-1, 1].forEach(s => {
      k.ball(c, { at: [s * 0.2, 0.52, -0.7], scale: [0.24, 0.07, 0.15], turn: [0.3, 0, s * 0.45] });
      k.ball(c, { at: [s * 0.6, -0.32, 0.12], scale: [0.24, 0.06, 0.14], turn: [0, 0, -s * 0.6] });
    });
    k.eyes(0.36, 0, 0.56, 0.075, 0.6);
    k.path('spout', '#BFE6F7', 0.05, [[0, 0.36, 0.1], [0, 0.6, 0.1], [0.12, 0.74, 0.1], [0.24, 0.64, 0.1]]);
    k.path('spout2', '#BFE6F7', 0.05, [[0, 0.36, 0.1], [0, 0.6, 0.1], [-0.12, 0.74, 0.1], [-0.24, 0.64, 0.1]]);
  },
  echo(k, c) {
    k.ball(c, { at: [0, -0.06, 0], scale: [0.44, 0.5, 0.4] });
    k.ball('#D9C2F0', { at: [0, -0.2, 0.14], scale: [0.3, 0.32, 0.3] });
    [-1, 1].forEach(s => {
      k.cone(c, { at: [s * 0.25, 0.5, 0], scale: [0.17, 0.2, 0.1], turn: [0, 0, -s * 0.25] });
      k.cone('#F0A9C0', { at: [s * 0.25, 0.48, 0.06], scale: [0.1, 0.14, 0.06], turn: [0, 0, -s * 0.25] });
      k.cut('batwing', '#6A449C', 0.05, sh => {
        sh.moveTo(0, 0.1); sh.bezierCurveTo(0.15, 0.4, 0.4, 0.45, 0.62, 0.42);
        sh.bezierCurveTo(0.55, 0.25, 0.58, 0.05, 0.5, -0.1); sh.quadraticCurveTo(0.38, 0.02, 0.32, -0.2);
        sh.quadraticCurveTo(0.18, -0.05, 0, -0.22);
      }, { at: [s * 0.32, 0, -0.1], turn: [0, s > 0 ? 0.15 : Math.PI - 0.15, 0] }, 0.03);
      k.ball('#F7C843', { at: [s * 0.16, -0.55, 0.1], scale: [0.12, 0.08, 0.15] });
      k.cone(WHITE, { at: [s * 0.07, -0.02, 0.4], scale: [0.028, 0.05, 0.028], turn: [Math.PI, 0, 0] });
    });
    k.eyes(0.17, 0.16, 0.33, 0.08);
  },
  fern(k, c) {
    k.ball(c, { at: [0, -0.28, 0], scale: [0.52, 0.42, 0.44] });
    k.ball('#EAF2C0', { at: [0, -0.32, 0.14], scale: [0.38, 0.34, 0.34] });
    k.ball(c, { at: [0, 0.12, 0.06], scale: [0.5, 0.33, 0.42] });
    [-1, 1].forEach(s => {
      k.ball(c, { at: [s * 0.27, 0.38, 0.14], scale: 0.17 });
      k.ball(WHITE, { at: [s * 0.27, 0.4, 0.21], scale: 0.125 });
      k.ball(INK, { at: [s * 0.27, 0.4, 0.31], scale: [0.065, 0.075, 0.05] });
      k.ball(c, { at: [s * 0.48, -0.5, 0.06], scale: [0.2, 0.24, 0.3] });
      k.ball('#F7C843', { at: [s * 0.34, -0.7, 0.34], scale: [0.18, 0.07, 0.16] });
      k.ball('#F0938A', { at: [s * 0.34, 0.08, 0.37], scale: [0.07, 0.05, 0.04] });
    });
    k.path('frogmouth', '#2F6B2B', 0.022, [[-0.2, 0.06, 0.45], [-0.08, 0.01, 0.48], [0.08, 0.01, 0.48], [0.2, 0.06, 0.45]]);
    k.cut('leafhat', '#2E8B57', 0.03, leaf(0.34, 0.8), { at: [0, 0.52, -0.3], turn: [1.35, 0, 0] }, 0.035);
    k.path('leafstem', '#2E8B57', 0.03, [[0, 0.5, 0.3], [0, 0.66, 0.34], [0.06, 0.78, 0.3]]);
  },
  glint(k, c) {
    k.ball(c, { at: [0.06, 0, 0], scale: [0.6, 0.46, 0.34] });
    k.ball('#FFF3DC', { at: [0.1, -0.14, 0], scale: [0.5, 0.34, 0.32] });
    k.ball('#FFF3DC', { at: [0.02, 0.24, 0], scale: [0.24, 0.24, 0.24] });
    [-1, 1].forEach(s => {
      k.ball('#F7B267', { at: [-0.68, s * 0.2 + 0.02, 0], scale: [0.3, 0.14, 0.05], turn: [0, 0, -s * 0.7] });
      k.ball(INK, { at: [0.42, 0.1, s * 0.25], scale: 0.07 });
      k.ball('#F7B267', { at: [0.05, -0.16, s * 0.34], scale: [0.2, 0.1, 0.04], turn: [s * 0.5, 0, 0.5] });
    });
    k.ball('#F7B267', { at: [-0.02, 0.48, 0], scale: [0.3, 0.16, 0.05], turn: [0, 0, 0.25] });
    k.ring('#E0653A', 0.06, 0.03, { at: [0.66, -0.02, 0], turn: [0, Math.PI / 2, 0] });
    k.group.rotation.y = -0.6;
    k.tube('#62B4E6', { at: [0, -0.76, 0], scale: [0.34, 0.07, 0.34] });
    k.tube('#62B4E6', { at: [0, -0.6, 0], scale: [0.05, 0.34, 0.05] });
  },
  hollow(k, c) {
    k.spin('ghost', c, [[0, 0.76], [0.14, 0.745], [0.34, 0.64], [0.5, 0.34], [0.52, -0.1], [0.6, -0.52]]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      k.ball(c, { at: [Math.cos(a) * 0.48, -0.54, Math.sin(a) * 0.48], scale: [0.2, 0.2, 0.2] });
    }
    k.eyes(0.17, 0.28, 0.45, 0.085);
    k.ball('#C9574F', { at: [0, 0.08, 0.5], scale: [0.07, 0.09, 0.05] });
    [-1, 1].forEach(s => {
      k.ball(c, { at: [s * 0.56, 0.02, 0.12], scale: [0.2, 0.11, 0.12], turn: [0, 0, s * 0.5] });
      k.ball('#F3A9B6', { at: [s * 0.31, 0.16, 0.42], scale: [0.07, 0.045, 0.04] });
    });
  },
  iris(k, c) {
    k.tube('#4E9A5B', { at: [0, -0.4, 0], scale: [0.06, 0.8, 0.06] });
    [-1, 1].forEach(s => k.cut('irisleaf', '#4E9A5B', 0.02, leaf(0.16, 0.8), { at: [0, -0.78, 0], turn: [0, 0, -s * 0.6] }, 0.035));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      k.ball(c, { at: [Math.cos(a) * 0.32, 0.1, Math.sin(a) * 0.32], scale: [0.34, 0.07, 0.24], turn: [0, -a, -0.35] });
      k.ball('#F7C843', { at: [Math.cos(a) * 0.24, 0.17, Math.sin(a) * 0.24], scale: [0.18, 0.05, 0.06], turn: [0, -a, -0.25] });
      const b = a + Math.PI / 3;
      k.ball('#B79BF0', { at: [Math.cos(b) * 0.16, 0.46, Math.sin(b) * 0.16], scale: [0.09, 0.34, 0.22], turn: [0, -b, -0.18] });
    }
    k.tube('#F4F1E6', { at: [0, -0.8, 0], scale: [0.36, 0.08, 0.36] });
  },

  // ---- 5★ pearl ----
  aria(k, c) {
    k.ball(c, { at: [0, -0.08, 0], scale: [0.5, 0.52, 0.56] });
    k.ball('#FFF0C2', { at: [0, -0.16, 0.16], scale: [0.38, 0.4, 0.44] });
    k.ball(c, { at: [0, 0.38, 0.16], scale: 0.34 });
    k.cone('#E8703A', { at: [0, 0.34, 0.56], scale: [0.09, 0.11, 0.09], turn: [Math.PI / 2, 0, 0] });
    k.eyes(0.16, 0.45, 0.45, 0.065);
    [-1, 1].forEach(s => {
      k.ball('#D9982A', { at: [s * 0.46, -0.06, -0.08], scale: [0.1, 0.3, 0.44], turn: [-0.4, s * 0.15, 0] });
      k.tube('#E8703A', { at: [s * 0.16, -0.68, 0.06], scale: [0.035, 0.2, 0.035] });
      k.ball('#E8703A', { at: [s * 0.16, -0.77, 0.12], scale: [0.1, 0.035, 0.14] });
    });
    k.ball('#D9982A', { at: [0, 0.06, -0.66], scale: [0.18, 0.06, 0.34], turn: [0.55, 0, 0] });
    [-0.35, 0, 0.35].forEach(a => k.ball('#E8703A', { at: [Math.sin(a) * 0.14, 0.77, 0.08], scale: [0.05, 0.15, 0.05], turn: [0, 0, -a] }));
  },
  kestrel(k, c) {
    k.ball(c, { at: [0, -0.1, 0], scale: [0.36, 0.52, 0.34] });
    k.ball('#F7E3C4', { at: [0, -0.14, 0.12], scale: [0.27, 0.42, 0.28] });
    k.ball('#8FA3B8', { at: [0, 0.48, 0.06], scale: [0.29, 0.28, 0.3] });
    k.ball('#F7E3C4', { at: [0, 0.4, 0.17], scale: [0.2, 0.17, 0.2] });
    k.cone('#F0B429', { at: [0, 0.42, 0.42], scale: [0.07, 0.1, 0.08], turn: [2.1, 0, 0] });
    k.eyes(0.14, 0.53, 0.3, 0.06);
    [-1, 1].forEach(s => {
      [0, 1, 2, 3].forEach(i => k.ball(i % 2 ? '#A8423C' : c, {
        at: [s * (0.44 + i * 0.1), 0.24 - i * 0.1, -0.1 - i * 0.02],
        scale: [0.36 - i * 0.03, 0.085, 0.07], turn: [0, s * 0.2, s * (0.75 - i * 0.28)],
      }));
      k.ball('#F0B429', { at: [s * 0.13, -0.64, 0.1], scale: [0.09, 0.07, 0.13] });
      k.ball('#A8423C', { at: [s * 0.1, -0.6, -0.26], scale: [0.1, 0.3, 0.05], turn: [0.6, 0, s * 0.2] });
    });
    k.tube('#7A4B2E', { at: [0, -0.74, 0.08], scale: [0.07, 0.9, 0.07], turn: [0, 0, Math.PI / 2] });
  },
  nocturne(k, c) {
    k.ball(c, { at: [0, -0.34, -0.04], scale: [0.42, 0.46, 0.4] });
    k.ball(c, { at: [0, 0.28, 0.08], scale: [0.44, 0.38, 0.38] });
    [-1, 1].forEach(s => {
      k.cone(c, { at: [s * 0.26, 0.64, 0.06], scale: [0.16, 0.17, 0.1], turn: [0, 0, -s * 0.28] });
      k.cone('#F0A9C0', { at: [s * 0.255, 0.62, 0.11], scale: [0.09, 0.11, 0.06], turn: [0, 0, -s * 0.28] });
      k.ball(c, { at: [s * 0.18, -0.7, 0.26], scale: [0.14, 0.1, 0.18] });
      k.ball('#F7D65A', { at: [s * 0.17, 0.32, 0.4], scale: [0.095, 0.11, 0.05], turn: [0, s * 0.3, 0] });
      k.ball(INK, { at: [s * 0.175, 0.32, 0.445], scale: [0.035, 0.085, 0.03] });
    });
    k.ball('#F0A9C0', { at: [0, 0.2, 0.46], scale: [0.045, 0.035, 0.03] });
    k.path('cattail', c, 0.085, [[0.2, -0.6, -0.34], [0.58, -0.58, -0.24], [0.68, -0.25, -0.1], [0.56, 0.02, -0.06]]);
    k.ball(c, { at: [0.56, 0.02, -0.06], scale: 0.088 });
    k.ring('#F7D65A', 0.29, 0.045, { at: [0, -0.04, 0.05], turn: [Math.PI / 2, 0, 0] });
    k.cut('moon', '#F7D65A', 0.04, s => {
      s.absarc(0, 0, 0.15, 0.6, Math.PI * 2 - 0.6, false);
      s.quadraticCurveTo(-0.04, 0, 0.124, 0.085);
    }, { at: [0, -0.2, 0.4], turn: [-0.2, 0, 0.5] }, 0.02);
  },
  tessera(k, c) {
    k.ball(c, { at: [0, -0.16, -0.06], scale: [0.62, 0.5, 0.62] });
    const tiles = ['#F4C534', '#F2695C', '#F4F1E6', '#3F7FD0', '#5CC7A4'];
    let n = 0;
    [[1, 0.04], [6, 0.52], [10, 0.98]].forEach(([count, tilt]) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + tilt;
        const d = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a));
        const m = k.slab(tiles[n++ % tiles.length], 0.26, 0.07, 0.26, 0.03, { at: [d.x * 0.62, d.y * 0.5 - 0.15, d.z * 0.62 - 0.06] });
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d.x / 0.62, d.y / 0.5, d.z / 0.62).normalize());
      }
    });
    k.tube('#F7E3C4', { at: [0, -0.42, -0.06], scale: [0.6, 0.14, 0.6] });
    k.ball('#8FD6B4', { at: [0, 0.06, 0.64], scale: [0.25, 0.25, 0.24] });
    k.ball('#8FD6B4', { at: [0, -0.2, 0.5], scale: [0.16, 0.22, 0.2] });
    k.eyes(0.13, 0.11, 0.84, 0.055);
    [-1, 1].forEach(s => [0.34, -0.42].forEach(z => k.ball('#8FD6B4', { at: [s * 0.44, -0.6, z], scale: [0.17, 0.18, 0.19] })));
    k.cone('#8FD6B4', { at: [0, -0.46, -0.72], scale: [0.08, 0.13, 0.08], turn: [-1.9, 0, 0] });
  },
  vesper(k, c) {
    k.ball(c, { at: [0, -0.36, -0.04], scale: [0.36, 0.44, 0.36] });
    k.ball('#FFF0DC', { at: [0, -0.3, 0.14], scale: [0.24, 0.32, 0.24] });
    k.ball(c, { at: [0, 0.24, 0.08], scale: [0.46, 0.35, 0.36] });
    k.cone('#FFF0DC', { at: [0, 0.14, 0.44], scale: [0.17, 0.17, 0.13], turn: [Math.PI / 2, 0, 0] });
    k.ball(INK, { at: [0, 0.16, 0.62], scale: 0.055 });
    k.eyes(0.19, 0.28, 0.4, 0.06, 0.4);
    [-1, 1].forEach(s => {
      k.cone(c, { at: [s * 0.28, 0.62, 0.04], scale: [0.16, 0.21, 0.09], turn: [0, 0, -s * 0.22] });
      k.cone('#43261f', { at: [s * 0.31, 0.74, 0.045], scale: [0.072, 0.095, 0.05], turn: [0, 0, -s * 0.22] });
      k.ball('#FFF0DC', { at: [s * 0.3, 0.13, 0.27], scale: [0.16, 0.14, 0.14] });
      k.ball('#43261f', { at: [s * 0.16, -0.72, 0.18], scale: [0.11, 0.09, 0.16] });
    });
    k.ball(c, { at: [0.48, -0.3, -0.22], scale: [0.2, 0.36, 0.22], turn: [0, 0, -0.5] });
    k.ball('#FFF0DC', { at: [0.62, -0.02, -0.22], scale: [0.13, 0.18, 0.15], turn: [0, 0, -0.4] });
  },
};

/** Free the shared shapes and paints once no renderer uses them. */
export function forgetToys(): void {
  geoCache.forEach(g => g.dispose());
  matCache.forEach(m => m.dispose());
  geoCache.clear();
  matCache.clear();
}

export function buildToy(id: string): THREE.Group {
  const unit = getUnit(id);
  const build = builders[id];
  if (!unit || !build) throw new Error(`No toy called ${id}`);
  const kit = new Kit(unit.rarity);
  build(kit, unit.color);
  const toy = new THREE.Group();
  toy.add(kit.group);
  toy.userData.id = id;
  return toy;
}
