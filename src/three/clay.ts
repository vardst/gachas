// Modelling clay. A figure is made of lumps that run into each other where they touch, as if
// pressed together by hand. Each lump is a distance field; the skin is laid over it here.
import * as THREE from 'three';

type V3 = [number, number, number];
/** How far a point is from the surface (less than zero inside), and the box the lump fits in. */
export interface Lump { f: (x: number, y: number, z: number) => number; lo: V3; hi: V3 }

const boxed = (f: Lump['f'], c: V3, r: number): Lump => ({ f, lo: [c[0] - r, c[1] - r, c[2] - r], hi: [c[0] + r, c[1] + r, c[2] + r] });

/** An egg, turned by Euler angles. */
export function egg(at: V3, r: V3 | number, turn?: V3): Lump {
  const [a, b, c] = typeof r === 'number' ? [r, r, r] : r, [cx, cy, cz] = at;
  const m = turn && new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).elements;
  return boxed((x, y, z) => {
    let p = x - cx, q = y - cy, s = z - cz;
    if (m) { const u = p, v = q, w = s; p = m[0] * u + m[1] * v + m[2] * w; q = m[4] * u + m[5] * v + m[6] * w; s = m[8] * u + m[9] * v + m[10] * w; }
    const k0 = Math.sqrt((p / a) ** 2 + (q / b) ** 2 + (s / c) ** 2);
    const k1 = Math.sqrt((p / (a * a)) ** 2 + (q / (b * b)) ** 2 + (s / (c * c)) ** 2);
    return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }, at, Math.max(a, b, c));
}
/** A sausage from `a` to `b`, thicker at one end if the two radii differ. */
export function roll(a: V3, b: V3, ra: number, rb = ra): Lump {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = dx * dx + dy * dy + dz * dz || 1e-9, r = Math.max(ra, rb);
  return {
    f: (x, y, z) => {
      const p = x - a[0], q = y - a[1], s = z - a[2], t = Math.max(0, Math.min(1, (p * dx + q * dy + s * dz) / l));
      return Math.sqrt((p - dx * t) ** 2 + (q - dy * t) ** 2 + (s - dz * t) ** 2) - (ra + (rb - ra) * t);
    },
    lo: [0, 1, 2].map(i => Math.min(a[i], b[i]) - r) as V3, hi: [0, 1, 2].map(i => Math.max(a[i], b[i]) + r) as V3,
  };
}
/** Sausages end to end. */
export const rope = (points: V3[], r: number | ((t: number) => number), soft = 0.02): Lump => {
  const at = typeof r === 'number' ? () => r : r, n = points.length - 1;
  return join(soft, ...points.slice(1).map((p, i) => roll(points[i], p, at(i / n), at((i + 1) / n))));
};
/** Press lumps together; `soft` is how wide the seam is smoothed. */
export function join(soft: number, ...l: Lump[]): Lump {
  return {
    f: (x, y, z) => {
      let d = l[0].f(x, y, z);
      for (let i = 1; i < l.length; i++) {
        const e = l[i].f(x, y, z), h = Math.max(soft - Math.abs(d - e), 0) / soft;
        d = Math.min(d, e) - h * h * soft * 0.25;
      }
      return d;
    },
    lo: [0, 1, 2].map(i => Math.min(...l.map(q => q.lo[i])) - soft / 4) as V3, hi: [0, 1, 2].map(i => Math.max(...l.map(q => q.hi[i])) + soft / 4) as V3,
  };
}
/** A thin sheet of another colour laid over `body` where `where` is. */
export const patch = (body: Lump, where: Lump, thick = 0.018): Lump => ({
  f: (x, y, z) => { const a = body.f(x, y, z) - thick, b = where.f(x, y, z), h = Math.max(0.03 - Math.abs(a - b), 0) / 0.03; return Math.max(a, b) + h * h * 0.0075; },
  lo: where.lo, hi: where.hi,
});
/** `body` with a soft dent where `hole` is. */
export const dent = (body: Lump, hole: Lump, soft = 0.05): Lump => ({
  f: (x, y, z) => { const a = body.f(x, y, z), b = -hole.f(x, y, z), h = Math.max(soft - Math.abs(a - b), 0) / soft; return Math.max(a, b) + h * h * soft * 0.25; },
  lo: body.lo, hi: body.hi,
});

/** Lay a skin over a lump. Only the cells near the surface are looked at. */
export function skin({ f, lo, hi }: Lump, cell = 0.03): THREE.BufferGeometry {
  const pad = cell * 2, size = [0, 1, 2].map(i => hi[i] - lo[i] + pad * 2);
  const B = 4, blocks = size.map(s => Math.ceil(s / cell / B)), [nx, ny, nz] = blocks.map(b => b * B + 1);
  const ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  const grid = new Float32Array(nx * ny * nz).fill(1e3), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const near: V3[] = [], reach = B * cell * 1.35;
  for (let k = 0; k < blocks[2]; k++) for (let j = 0; j < blocks[1]; j++) for (let i = 0; i < blocks[0]; i++) {
    const d = f(ox + (i + 0.5) * B * cell, oy + (j + 0.5) * B * cell, oz + (k + 0.5) * B * cell);
    if (Math.abs(d) < reach) near.push([i * B, j * B, k * B]);
  }
  for (const [a, b, c] of near) for (let k = c; k <= c + B; k++) for (let j = b; j <= b + B; j++) for (let i = a; i <= a + B; i++) {
    const n = id(i, j, k);
    if (grid[n] === 1e3) grid[n] = f(ox + i * cell, oy + j * cell, oz + k * cell);
  }
  const at = new Map<number, number>(), pos: number[] = [], nor: number[] = [], tri: number[] = [];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [a, b, c] of near) for (let k = c; k < c + B; k++) for (let j = b; j < b + B; j++) for (let i = a; i < a + B; i++) {
    const n = id(i, j, k);
    let inside = 0;
    for (const q of corner) if (grid[n + q] < 0) inside++;
    if (!inside || inside === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [p, q] of edges) {
      const u = grid[n + corner[p]], v = grid[n + corner[q]];
      if (u < 0 === v < 0) continue;
      const t = u / (u - v);
      x += (p & 1) + ((q & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; m++;
    }
    let px = ox + (i + x / m) * cell, py = oy + (j + y / m) * cell, pz = oz + (k + z / m) * cell;
    const e = cell * 0.3;
    const gx = f(px + e, py, pz) - f(px - e, py, pz), gy = f(px, py + e, pz) - f(px, py - e, pz), gz = f(px, py, pz + e) - f(px, py, pz - e), l = Math.hypot(gx, gy, gz) || 1;
    // Slide the point onto the surface itself.
    const d = Math.max(-cell / 2, Math.min(cell / 2, f(px, py, pz)));
    px -= (gx / l) * d; py -= (gy / l) * d; pz -= (gz / l) * d;
    at.set(n, pos.length / 3);
    pos.push(px, py, pz); nor.push(gx / l, gy / l, gz / l);
  }
  for (const n of at.keys()) {
    const here = grid[n] < 0;
    for (const [step, u, v] of [[1, nx, nx * ny], [nx, nx * ny, 1], [nx * ny, 1, nx]]) {
      if (here === grid[n + step] < 0) continue;
      const a = at.get(n), b = at.get(n - u), c = at.get(n - u - v), d = at.get(n - v);
      if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
      if (here) tri.push(a, b, c, a, c, d); else tri.push(a, c, b, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(tri);
  return g;
}

/** Matte clay with the faint unevenness that fingers leave. */
export function clay(color: string, rough = 0.62, uneven = 1): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).offsetHSL(0, -0.07, 0.01), roughness: rough, sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4) });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vClay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvClay = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)) / max(length(modelMatrix[0].xyz), max(length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vClay;
      float clayHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float clayNoise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(clayHash(i), clayHash(i + vec3(1, 0, 0)), f.x), mix(clayHash(i + vec3(0, 1, 0)), clayHash(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(clayHash(i + vec3(0, 0, 1)), clayHash(i + vec3(1, 0, 1)), f.x), mix(clayHash(i + vec3(0, 1, 1)), clayHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float clayLump(vec3 p) { return clayNoise(p * 6.0) * 0.022 + clayNoise(p * 15.0) * 0.007; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float h = clayLump(vClay + 9.0) * ${uneven.toFixed(2)};
        vec3 sx = dFdx(vClay), sy = dFdy(vClay); float size = max(length(sx), length(sy));
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float seen = max(length(px), length(py));
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * (seen / max(size, 1e-6));
        normal = normalize(abs(det) * normal - grad);
      }`);
  };
  m.customProgramCacheKey = () => `clay${uneven}`;
  return m;
}
