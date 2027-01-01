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
