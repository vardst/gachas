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
 * The same, for a machine on the table with its cabinet beside it.
 * `clear` is the share of the height that the lettering takes: the cabinet must stay below it.
 * `corner` is the near left corner of the cabinet, which must stay inside the picture.
 */
export function frameTable(cam: THREE.PerspectiveCamera, top: number, aspect: number, at: number, clear: number, corner: THREE.Vector3): void {
  cam.clearViewOffset();
  cam.aspect = aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const low = -0.56;
  let high = top + 0.24;
  let back = 1;
  for (let i = 0; i < 60; i++) {
    const half = (high - low) / 2, mid = (high + low) / 2;
    const dist = Math.max(half / t, 6.7 / (2 * at) / t / aspect) * back + 1.2;
    cam.position.set(0, mid + dist * 0.115, dist);
    cam.lookAt(0, mid, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // The knob of the domes. Stepping back lowers it, because the table keeps its place.
    if (at + corner.clone().project(cam).x / 2 < 0.03) { back += 0.03; continue; }
    if ((1 - CABINET_TOP.clone().project(cam).y) / 2 > clear) break;
    high += 0.25;
  }
}

/** Where the camera stands, how far the picture is moved up as a share of its height, and what is sharp. */
export interface Pose { pos: THREE.Vector3; quat: THREE.Quaternion; shift: number; focus: number; lens: number }

const looking = new THREE.PerspectiveCamera();
/** From `dist` away at `at`, `pitch` radians from above. */
function look(at: THREE.Vector3, dist: number, pitch: number, lens: number): Pose {
  looking.position.set(at.x, at.y + Math.sin(pitch) * dist, at.z + Math.cos(pitch) * dist);
  looking.lookAt(at);
  return { pos: looking.position.clone(), quat: looking.quaternion.clone(), shift: 0, focus: dist, lens };
}
export function setPose(cam: THREE.PerspectiveCamera, p: Pose, w: number, h: number): void {
  cam.aspect = w / h;
  cam.position.copy(p.pos);
  cam.quaternion.copy(p.quat);
  cam.setViewOffset(w, h, 0, p.shift * h, w, h);
  cam.updateMatrixWorld();
}
/** How far down the picture a point is, as a share of its height. */
function down(fov: number, w: number, h: number, p: Pose, v: THREE.Vector3): number {
  looking.fov = fov;
  setPose(looking, p, w, h);
  return (1 - v.clone().project(looking).y) / 2;
}

/** The whole phone: the machine from `head` pixels down, the coins in front of it above the last `foot` pixels. */
export function poseTable(fov: number, w: number, h: number, top: number, wide: number, head: number, foot: number, coins: number): Pose {
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2)), high = new THREE.Vector3(0, top, 0.2), low = new THREE.Vector3(0, 0, coins);
  const room = (h - head - foot) / h, pitch = 0.2;
  let d = Math.max(7, (wide / 2 / t) / (w / h));
  let p = look(new THREE.Vector3(0, top * 0.4, 1), d, pitch, 0.05);
  while (down(fov, w, h, p, low) - down(fov, w, h, p, high) > room && d < 60) { d += 0.2; p = look(new THREE.Vector3(0, top * 0.4, 1), d, pitch, 0.05); }
  const a = down(fov, w, h, p, high), b = down(fov, w, h, p, low);
  // What is left over goes above and below.
  p.shift = b - (1 - foot / h) + (room - (b - a)) * 0.45;
  return p;
}
/** Close to something `wide` across that stands at `at`, with its middle `down` the picture. */
export function poseClose(fov: number, w: number, h: number, at: THREE.Vector3, wide: number, tall: number, pitch: number, middle: number, lens: number): Pose {
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const p = look(at, Math.max(wide / 2 / t / (w / h), tall / 2 / t), pitch, lens);
  p.shift = 0.5 - middle;
  return p;
}
