// Sculpted models (.glb files, made with Tripo) for the worlds, loaded once and shared.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const held = new Map<string, Promise<THREE.Group>>();

/** Stands a model on the floor, centred, and scales it to a height. Generated models come in any size and place. */
export function stand(model: THREE.Object3D, height: number): THREE.Group {
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const k = size.y > 0 ? height / size.y : 1;
  const group = new THREE.Group();
  model.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
  const scaled = new THREE.Group();
  scaled.scale.setScalar(k);
  scaled.add(model);
  group.add(scaled);
  group.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return group;
}

/** A fresh copy of a model. Copies share their geometry and textures, so only `forget` may free those. */
export async function model(url: string, height: number): Promise<THREE.Group> {
  let first = held.get(url);
  if (!first) {
    first = loader.loadAsync(url).then(g => g.scene);
    held.set(url, first);
    // A failed download must not stay, or the model could never come back.
    first.catch(() => held.delete(url));
  }
  return stand((await first).clone(true), height);
}

/** Frees a model that no world on the page uses any more. */
export async function forget(url: string): Promise<void> {
  const first = held.get(url);
  held.delete(url);
  const scene = await first?.catch(() => undefined);
  scene?.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.Material[]) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}
