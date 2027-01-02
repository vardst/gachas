// The heap of capsules behind the glass: round bodies that push each other apart and settle.
import * as THREE from 'three';

export interface Room { kind: 'box' | 'ball'; x: number; y: number; z: number; floor: number }

const STEP = 1 / 120;
const up = new THREE.Vector3();
const spinAxis = new THREE.Vector3();
const spin = new THREE.Quaternion();

export class Pile {
  readonly pos: THREE.Vector3[] = [];
  readonly rot: THREE.Quaternion[] = [];
  private readonly old: THREE.Vector3[] = [];
  private readonly room: Room;
  readonly r: number;
  private rest = 0;
  private clock = 0;
  private stir = 0;
  /** Capsules that lean on something. Only those can stick; the others fall. */
  private held: boolean[] = [];

  constructor(count: number, r: number, room: Room, random: () => number) {
    this.r = r;
    this.room = room;
    for (let i = 0; i < count; i++) this.add(random);
    for (let i = 0; i < 420; i++) this.step();
    this.calm();
  }
  add(random: () => number, fromTop = false): void {
    const { x, y, z, floor } = this.room;
    const s = this.room.kind === 'ball' ? 0.5 : 0.8;
    const p = new THREE.Vector3(
      (random() - 0.5) * 2 * (x - this.r) * s,
      fromTop ? floor + y * 2 - this.r : floor + this.r + random() * (y * 2 - this.r * 2),
      (random() - 0.5) * 2 * (z - this.r) * s,
    );
    this.pos.push(p);
    this.old.push(p.clone());
    this.rot.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6)));
    this.wake();
  }
  /** Take out the lowest capsule nearest the middle, as the real mechanism does. */
  take(): number {
    let best = -1, low = Infinity;
    this.pos.forEach((p, i) => { const s = p.y + Math.hypot(p.x, p.z) * 0.5; if (s < low) { low = s; best = i; } });
    if (best >= 0) { this.pos.splice(best, 1); this.old.splice(best, 1); this.rot.splice(best, 1); }
    this.wake();
    return best;
  }
  shake(power: number): void { this.stir = Math.max(this.stir, power); this.wake(); }
  wake(): void { this.rest = 0; }
  get moving(): boolean { return this.rest < 40; }
  private calm(): void { this.pos.forEach((p, i) => this.old[i].copy(p)); this.rest = 40; }

  update(dt: number): boolean {
    if (!this.moving) return false;
    this.clock = Math.min(this.clock + dt, STEP * 5);
    while (this.clock >= STEP) { this.step(); this.clock -= STEP; }
    return true;
  }
  /** Let everything fall and come to rest at once. */
  settle(): void { for (let i = 0; i < 400 && this.moving; i++) this.step(); this.calm(); }
  private step(): void {
    const { pos, old, rot, r } = this;
    let motion = 0;
    for (let i = 0; i < pos.length; i++) {
      const p = pos[i], o = old[i];
      const vx = (p.x - o.x) * 0.985, vy = (p.y - o.y) * 0.985, vz = (p.z - o.z) * 0.985;
      o.copy(p);
      p.x += vx; p.y += vy - 9 * STEP * STEP; p.z += vz;
      if (this.stir > 0 && p.y < this.room.floor + this.room.y) {
        // The paddle wheel under the heap pushes capsules round and up.
        const a = Math.atan2(p.z, p.x) + Math.PI / 2;
        p.x += Math.cos(a) * 0.0035 * this.stir;
        p.z += Math.sin(a) * 0.0035 * this.stir;
        p.y += (0.0012 + 0.0022 * ((i * 7) % 5) / 5) * this.stir;
      }
    }
    this.stir = Math.max(0, this.stir - STEP * 1.6);
    this.held = pos.map(p => p.y <= this.room.floor + (this.room.kind === 'ball' ? this.room.y * 0.3 : 0) + r * 1.01);
    for (let k = 0; k < 5; k++) {
      for (let i = 0; i < pos.length; i++) {
        const a = pos[i];
        for (let j = i + 1; j < pos.length; j++) {
          const b = pos[j];
          const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= 4 * r * r || d2 === 0) continue;
          const d = Math.sqrt(d2);
          if (dy > 0) this.held[i] = true; else this.held[j] = true;
          const push = ((2 * r - d) / d) * 0.5;
          a.x += dx * push; a.y += dy * push; a.z += dz * push;
          b.x -= dx * push; b.y -= dy * push; b.z -= dz * push;
        }
        this.contain(a);
      }
    }
    for (let i = 0; i < pos.length; i++) {
      const p = pos[i], o = old[i];
      const dx = p.x - o.x, dz = p.z - o.z;
      const move = Math.hypot(dx, p.y - o.y, dz);
      motion = Math.max(motion, move);
      // Friction: slow contacts stick, so the heap comes to rest.
      if (move < 0.0011 && this.held[i]) o.lerp(p, 0.6);
      const roll = Math.hypot(dx, dz);
      if (roll > 0.0008) {
        spinAxis.set(dz, 0, -dx).normalize();
        rot[i].premultiply(spin.setFromAxisAngle(spinAxis, roll / r));
      }
    }
    this.rest = motion < 0.0012 && this.stir === 0 ? this.rest + 1 : 0;
  }
  private contain(p: THREE.Vector3): void {
    const { kind, x, y, z, floor } = this.room;
    const r = this.r;
    if (kind === 'box') {
      p.x = Math.min(x - r, Math.max(-x + r, p.x));
      p.z = Math.min(z - r, Math.max(-z + r, p.z));
      p.y = Math.min(floor + y * 2 - r, Math.max(floor + r, p.y));
    } else {
      const cy = floor + y;
      up.set(p.x, p.y - cy, p.z);
      const limit = x - r;
      if (up.length() > limit) { up.setLength(limit); p.set(up.x, up.y + cy, up.z); }
      if (p.y < floor + y * 0.3 + r) p.y = floor + y * 0.3 + r;
    }
  }
}
