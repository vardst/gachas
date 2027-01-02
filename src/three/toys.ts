// The 24 figures. Their shapes and colours are files in public/figures, made by scripts/figures.py.
// Each fits in a box 1.7 tall, centred on the origin, and looks towards you.
// 4★ and 5★ are glazed like ceramic, 3★ are plain painted clay.
import * as THREE from 'three';
import { getUnit } from '../data/roster';
import { figureFile } from '../lib/words';

/** Clay that has not been painted yet. */
const RAW = '#cdbd9f';

interface Figure { shape: THREE.BufferGeometry; paint: THREE.Material }
const loading = new Map<string, Promise<void>>();
const figures = new Map<string, Figure>();
const bare = new THREE.MeshPhysicalMaterial({ color: RAW, roughness: 0.9, sheen: 0.25, sheenRoughness: 0.7, sheenColor: new THREE.Color('#fff6e6') });

async function bytes(url: string): Promise<ArrayBuffer> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return answer.arrayBuffer();
}
function shapeFrom(data: ArrayBuffer): THREE.BufferGeometry {
  const [corners, indices] = new Uint32Array(data, 0, 2);
  const g = new THREE.BufferGeometry();
  let at = 8;
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, at, indices), 1));
  at += Math.ceil(indices / 2) * 4;
  g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(data, at, corners * 4), 4, true));
  at += corners * 8;
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(data, at, corners * 4), 4, true));
  at += corners * 4;
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(data, at, corners * 2), 2, true));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
function paintFrom(map: THREE.Texture, glazed: boolean): THREE.Material {
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return glazed
    ? new THREE.MeshPhysicalMaterial({ map, roughness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.14 })
    : new THREE.MeshPhysicalMaterial({ map, roughness: 0.78 });
}

/** Fetch a figure. Afterwards `buildToy` can make as many of it as needed. */
export function loadToy(id: string): Promise<void> {
  let p = loading.get(id);
  if (!p) {
    const get = async () => {
      const [data, map] = await Promise.all([bytes(figureFile(id, 'bin')), new THREE.TextureLoader().loadAsync(figureFile(id, 'webp'))]);
      figures.set(id, { shape: shapeFrom(data), paint: paintFrom(map, (getUnit(id)?.rarity ?? 3) > 3) });
    };
    p = get().catch(get).catch(e => {
      // Without it the turn must still come to its end, so a ball in its colour takes its place.
      console.warn(`No figure for ${id}.`, e);
      figures.set(id, { shape: new THREE.SphereGeometry(0.6, 32, 24), paint: new THREE.MeshPhysicalMaterial({ color: getUnit(id)?.color, roughness: 0.6 }) });
      figures.get(id)!.shape.computeBoundingBox();
      loading.delete(id);
    });
    loading.set(id, p);
  }
  return p;
}
const figure = (id: string): Figure => {
  const f = figures.get(id);
  if (!f) throw new Error(`${id} is not loaded`);
  return f;
};

/** `raw` is the same figure before it was painted, for one that has not been won. */
export function buildToy(id: string, raw = false): THREE.Group {
  const { shape, paint } = figure(id);
  const toy = new THREE.Group();
  const mesh = new THREE.Mesh(shape, raw ? bare : paint);
  mesh.castShadow = mesh.receiveShadow = true;
  toy.add(mesh);
  toy.userData.id = id;
  return toy;
}
/** The box around a figure of size 1. */
export const toyBounds = (id: string): THREE.Box3 => figure(id).shape.boundingBox!;

/** Free the graphics memory. The figures themselves stay, so the next machine has them at once. */
export function forgetToys(): void {
  bare.dispose();
  for (const { shape, paint } of figures.values()) {
    shape.dispose();
    (paint as THREE.MeshPhysicalMaterial).map?.dispose();
    paint.dispose();
  }
}
