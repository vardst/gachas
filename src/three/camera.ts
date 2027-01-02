import * as THREE from 'three';
import { CABINET_TOP } from './cabinet';

/** Point the camera at a machine of a given height so that all of it fits. */
export function frame(cam: THREE.PerspectiveCamera, top: number, width: number, aspect: number, margin = 1.08): void {
  cam.aspect = aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const byHeight = (top * margin) / 2 / t;
  const byWidth = (width * margin) / 2 / t / aspect;
  const dist = Math.max(byHeight, byWidth) + 1.1;
  const mid = top / 2;
  cam.position.set(0, mid + dist * 0.09, dist);
  cam.lookAt(0, mid - 0.02, 0);
  cam.updateProjectionMatrix();
}

/**
 * The same, for a machine on the table. On a narrow screen the cabinet stands in front of it.
 * `clear` is the share of the height that the lettering takes: the cabinet must stay below it.
 * `corner` is the near left corner of the cabinet, which must stay inside the picture.
 */
export function frameTable(cam: THREE.PerspectiveCamera, top: number, aspect: number, front: boolean, at: number, clear: number, corner: THREE.Vector3): void {
  cam.clearViewOffset();
  cam.aspect = aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const low = front ? -2.55 : -0.56;
  let high = top + (front ? 0.15 : 0.24);
  let back = 1;
  for (let i = 0; i < 60; i++) {
    const half = (high - low) / 2, mid = (high + low) / 2;
    const dist = Math.max(half / t, (front ? 2.15 : 6.7 / (2 * at)) / t / aspect) * back + 1.2;
    cam.position.set(0, mid + dist * (front ? 0.27 : 0.115), dist);
    cam.lookAt(0, mid, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // The knob of the domes. Stepping back lowers it, because the table keeps its place.
    if (front) break;
    if (at + corner.clone().project(cam).x / 2 < 0.03) { back += 0.03; continue; }
    if ((1 - CABINET_TOP.clone().project(cam).y) / 2 > clear) break;
    high += 0.25;
  }
}

/** Close to the cabinet on a narrow screen: all of its width, from a little above. */
export function frameCabinet(cam: THREE.PerspectiveCamera, aspect: number, around: THREE.Box3): void {
  cam.clearViewOffset();
  cam.aspect = aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), size = around.getSize(new THREE.Vector3()), mid = around.getCenter(new THREE.Vector3());
  const dist = Math.max((size.x * 1.06) / 2 / t / aspect, (size.y * 1.2) / 2 / t) + size.z / 2;
  cam.position.set(mid.x, mid.y + dist * 0.16, mid.z + dist);
  cam.lookAt(mid);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
