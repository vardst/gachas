import * as THREE from 'three';

const half = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
const lower = half.clone().rotateX(Math.PI);
const band = new THREE.CylinderGeometry(1.035, 1.035, 0.12, 40, 1, true);

export function lidMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: '#ffffff', transparent: true, opacity: 0.3, roughness: 0.06, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide,
  });
}
export function shellMaterial(color = '#ffffff'): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
}

/** One big capsule that can come apart. */
export class Capsule {
  readonly group = new THREE.Group();
  readonly lid = new THREE.Group();
  readonly base = new THREE.Group();
  private readonly shell: THREE.MeshPhysicalMaterial;
  private readonly clear = lidMaterial();
  constructor(color: string, special = false) {
    this.shell = shellMaterial(color);
    if (special) { this.shell.metalness = 0.65; this.shell.roughness = 0.2; }
    const b = new THREE.Mesh(lower, this.shell);
    const r = new THREE.Mesh(band, this.shell);
    b.castShadow = r.castShadow = true;
    this.base.add(b, r);
    this.lid.add(new THREE.Mesh(half, this.clear));
    this.group.add(this.base, this.lid);
  }
  dispose(): void { this.shell.dispose(); this.clear.dispose(); }
}

/** The many small capsules in the heap, drawn in three calls. */
export class CapsuleCrowd {
  readonly group = new THREE.Group();
  private readonly shells: THREE.InstancedMesh;
  private readonly bands: THREE.InstancedMesh;
  private readonly lids: THREE.InstancedMesh;
  private readonly toys: THREE.InstancedMesh;
  private readonly colors: THREE.Color[] = [];
  private readonly toyColors: THREE.Color[] = [];
  private readonly palette: string[];
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();

  constructor(max: number, palette: string[], count: number) {
    this.palette = palette;
    const low = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    this.shells = new THREE.InstancedMesh(low.clone().rotateX(Math.PI), shellMaterial(), max);
    this.bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.04, 1.04, 0.14, 24, 1, true), shellMaterial(), max);
    this.lids = new THREE.InstancedMesh(low, lidMaterial(), max);
    this.toys = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.56, 1), new THREE.MeshStandardMaterial({ roughness: 0.5, flatShading: true }), max);
    this.shells.castShadow = this.shells.receiveShadow = true;
    for (const mesh of [this.shells, this.bands, this.toys, this.lids]) { mesh.frustumCulled = false; this.group.add(mesh); }
    for (let i = 0; i < count; i++) this.add(i);
  }
  add(i: number): void {
    this.colors.push(new THREE.Color(this.palette[i % this.palette.length]));
    this.toyColors.push(new THREE.Color(['#F2695C', '#F4C534', '#5CC7A4', '#62B4E6', '#A98BE0', '#F59BB6'][(i * 5) % 6]));
  }
  remove(i: number): void { this.colors.splice(i, 1); this.toyColors.splice(i, 1); }
  get size(): number { return this.colors.length; }
  sync(pos: THREE.Vector3[], rot: THREE.Quaternion[], r: number): void {
    this.s.setScalar(r);
    pos.forEach((p, i) => {
      this.m.compose(p, rot[i], this.s);
      for (const mesh of [this.shells, this.bands, this.lids, this.toys]) mesh.setMatrixAt(i, this.m);
      this.shells.setColorAt(i, this.colors[i]);
      this.bands.setColorAt(i, this.colors[i]);
      this.toys.setColorAt(i, this.toyColors[i]);
    });
    for (const mesh of [this.shells, this.bands, this.lids, this.toys]) {
      mesh.count = pos.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
