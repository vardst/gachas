// The table every machine stands on: a birch top against a painted wall, in daylight,
// with room for one small thing that belongs to the machine.
import * as THREE from 'three';
import type { Kit } from './kit';
import { model } from './models';

export interface TableTop {
  /** Paint on the wall. Dark enough that cream lettering can be read on it. */
  wall: string;
  /** A sculpted thing beside the machine: the file, its height, where it stands and how it is turned. */
  thing?: { file: string; height: number; at: [number, number]; turn: number };
}

const WALL_Z = -3.6;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

/** Roller marks and filler under the paint. */
function plaster(rnd: () => number): THREE.CanvasTexture {
  const [c, x] = canvas(512, 512);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const r = 3 + rnd() * 26, u = rnd() * 512, v = rnd() * 512, up = rnd() > 0.5 ? 255 : 0;
    for (const du of [-512, 0, 512]) for (const dv of [-512, 0, 512]) {
      if (u + du < -r || u + du > 512 + r || v + dv < -r || v + dv > 512 + r) continue;
      const g = x.createRadialGradient(u + du, v + dv, 0, u + du, v + dv, r);
      g.addColorStop(0, `rgba(${up},${up},${up},.07)`); g.addColorStop(1, `rgba(${up},${up},${up},0)`);
      x.fillStyle = g; x.fillRect(u + du - r, v + dv - r, r * 2, r * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The window is on the left, so the wall gets darker to the right and towards the corners. */
function falloff(): THREE.CanvasTexture {
  const [c, x] = canvas(256, 128);
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#e6e6e6'); g.addColorStop(0.62, '#a8a8a8'); g.addColorStop(1, '#6e6e6e');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The soft dark line where a thing touches the table. */
export function touch(kit: Kit, scene: THREE.Object3D, at: [number, number], size: [number, number], turn = 0, dark = 0.5): THREE.Mesh {
  const g = kit.geo('touch', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const m = new THREE.Mesh(g, kit.own('touch', () => {
    const [c, x] = canvas(128, 128);
    const r = x.createRadialGradient(64, 64, 20, 64, 64, 64);
    r.addColorStop(0, 'rgba(58,36,18,1)'); r.addColorStop(0.55, 'rgba(58,36,18,.5)'); r.addColorStop(1, 'rgba(58,36,18,0)');
    x.fillStyle = r; x.fillRect(0, 0, 128, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: dark });
  }));
  m.position.set(at[0], 0.006, at[1]);
  m.rotation.y = turn;
  m.scale.set(size[0], 1, size[1]);
  m.renderOrder = 1;
  scene.add(m);
  return m;
}

export interface TableOptions {
  top: TableTop;
  /** How far the machine is turned, and how much room it takes. */
  turn: number;
  round: boolean;
  /** Something arrived late and the picture must be drawn again. */
  onChange: () => void;
}

export function setTable(kit: Kit, scene: THREE.Scene, o: TableOptions): void {
  const rnd = () => kit.rnd();
  scene.background = new THREE.Color(o.top.wall).multiplyScalar(0.6);
  scene.add(kit.group);
  const bump = plaster(rnd), fall = falloff();
  bump.repeat.set(7, 3.5);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 24), kit.own('wall', () => new THREE.MeshStandardMaterial({ color: new THREE.Color(o.top.wall).lerp(new THREE.Color('#5c6670'), 0.24).multiplyScalar(1.85), map: fall, bumpMap: bump, bumpScale: 1.6, roughness: 0.82 })));
  wall.position.set(0, 11, WALL_Z);
  const grain = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}table/birch.webp`, o.onChange);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.MirroredRepeatWrapping;
  grain.repeat.set(2, 1.8);
  grain.anisotropy = 8;
  const table = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), kit.own('table', () => new THREE.MeshStandardMaterial({ map: grain, color: new THREE.Color(1.24, 1.15, 1.16), roughness: 0.62, envMapIntensity: 0.75 })));
  table.rotation.x = -Math.PI / 2;
  table.position.z = WALL_Z + 12;
  table.receiveShadow = true;
  kit.group.add(wall, table);
  for (const t of [bump, fall, grain, wall.geometry, table.geometry]) kit.keep(t);

  touch(kit, kit.group, [0, 0], o.round ? [3.1, 3.1] : [3.5, 3.1], o.turn);
  const { thing } = o.top;
  if (thing) {
    void model(`${import.meta.env.BASE_URL}table/${thing.file}.glb`, thing.height).then(g => {
      g.position.set(thing.at[0], 0, thing.at[1]);
      g.rotation.y = thing.turn;
      const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
      touch(kit, kit.group, [thing.at[0], thing.at[1]], [size.x * 1.1, size.z * 1.35]);
      kit.group.add(g);
      o.onChange();
    }).catch(e => console.warn(`The ${thing.file} did not load.`, e));
  }
}
