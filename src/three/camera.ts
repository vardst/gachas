import * as THREE from 'three';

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

/** The same, for a machine on the table. On a narrow screen there is room for toys in front of it. */
export function frameTable(cam: THREE.PerspectiveCamera, top: number, aspect: number, front: boolean, at: number): void {
  cam.aspect = aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const low = front ? -1.78 : -0.42, high = top + (front ? 0.15 : 0.34);
  const half = (high - low) / 2, mid = (high + low) / 2;
  const dist = Math.max(half / t, (front ? 2.1 : 7.1 / (2 * at)) / t / aspect) + 1.2;
  cam.position.set(0, mid + dist * (front ? 0.27 : 0.2), dist);
  cam.lookAt(0, mid, 0);
  cam.updateProjectionMatrix();
}
