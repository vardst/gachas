// The place each machine stands in. Every machine has its own: a sky or a room, a floor,
// props, and something that moves.
import type { Kit, Pattern, V3 } from './kit';
import * as THREE from 'three';

/** What floats inside the capsules behind the glass. */
export type Filling = 'star' | 'heart' | 'gem' | 'die' | 'ring' | 'pearl' | 'cone' | 'egg';

export interface World {
  /** Colours of the sky from the top down to the horizon. */
  sky: [string, string, string];
  /** Floor: a pattern in two colours, and how wide one repeat is. */
  floor: [Pattern, string, string, number];
  /** Dark worlds get light lettering. */
  night?: boolean;
  /** Behind the toys once they are out. */
  veil: string;
  /** Lamps to the left and right of the machine, and the light inside its glass. */
  glow: [string, string, string];
  filling: Filling;
  /** Stars, and a sun or moon: colour, x, y and radius. */
  stars?: boolean;
  disc?: [string, number, number, number];
  build: (k: Kit) => void;
}

const TAU = Math.PI * 2;
const RAINBOW = ['#F2695C', '#F7A541', '#F7D65A', '#6FC28B', '#62B4E6', '#A98BE0', '#F59BB6'];
const both = (f: (side: number) => void) => { f(-1); f(1); };

export const WORLDS: Record<string, World> = {
  // ---- named machines ----
  'hoyoverse-standard': {
    sky: ['#0d1038', '#2a2a78', '#7a5cc0'], floor: ['tiles', '#39407f', '#5c68bd', 1.6], night: true, veil: '#1b1c52', glow: ['#7aa2ff', '#c58bff', '#bcd2ff'], filling: 'star', stars: true,
    build: k => {
      const planet = k.into([-4.6, 7.2, -14], () => { k.ball('#F0A860', 1.9, [0, 0, 0]); k.ring('#F6DDB0', 2.9, 0.16, [0, 0, 0], [1.25, 0.25, 0]); k.ring('#C98BD6', 3.3, 0.07, [0, 0, 0], [1.25, 0.25, 0]); });
      k.move(t => { planet.rotation.y = t * 0.05; });
      k.ball('#8FD3E8', 0.8, [5.6, 8.4, -13]); k.ball('#E58FB8', 0.42, [3.6, 9.6, -12]);
      // A train to the stars passes behind the platform.
      both(s => k.box('#aab4ff', [60, 0.07, 0.1], [0, 1.05, -6 + s * 0.3], undefined, { glow: 0.5 }));
      const train = k.into([0, 1.1, -6], () => {
        for (let i = 0; i < 4; i++) {
          k.soft(i ? '#2d3a8c' : '#F4F3EE', [2.5, 1.15, 1], [-i * 2.65, 0.75, 0], undefined, undefined, 0.2);
          k.soft('#F2BE2E', [2.52, 0.1, 1.02], [-i * 2.65, 0.45, 0], undefined, undefined, 0.04);
          for (let j = 0; j < 4; j++) k.box('#FFE6A3', [0.36, 0.36, 0.02], [-i * 2.65 - 0.87 + j * 0.58, 0.95, 0.51], undefined, { glow: 1 });
        }
        k.cone('#F4F3EE', 0.5, 0.9, [1.6, 0.7, 0], [0, 0, -Math.PI / 2]); k.halo('#fff2c0', 2.4, [2, 0.7, 0], 0.8);
      });
      k.move(t => { train.position.x = ((t * 2.2 + 12) % 34) - 13; });
      both(s => { k.tube('#F2BE2E', 0.05, 0.07, 3.1, [s * 3.1, 1.55, -1.7]); k.ball('#FFF0C0', 0.24, [s * 3.1, 3.2, -1.7], { glow: 1.2 }); k.halo('#ffe6a0', 2, [s * 3.1, 3.2, -1.6], 0.5); });
      k.soft('#F4F3EE', [1.5, 0.12, 0.5], [-2.9, 0.5, -0.9]); both(s => k.box('#3D63C9', [0.1, 0.5, 0.4], [-2.9 + s * 0.55, 0.25, -0.9]));
      k.soft('#3D63C9', [0.6, 0.85, 0.32], [2.7, 0.43, -0.7], [0, -0.4, 0], undefined, 0.12); k.ring('#F2BE2E', 0.14, 0.03, [2.7, 0.95, -0.7], [0, -0.4, 0], undefined, Math.PI);
      k.drift('stars', 60, ['#ffffff', '#bcd2ff', '#ffe2a8']);
    },
  },
  'genshin-radiance': {
    sky: ['#3f9fd0', '#9fdde0', '#fbeec0'], floor: ['speckle', '#7cc06a', '#98d47c', 2.2], veil: '#dff3e6', glow: ['#fff0b0', '#9ff0e0', '#fff2c0'], filling: 'gem', disc: ['#fff7d6', 5.5, 11, 1.5],
    build: k => {
      const isle = (x: number, y: number, z: number, s: number) => {
        const g = k.into([x, y, z], () => { k.tube('#86c96c', 1.2, 1.1, 0.24, [0, 0, 0]); k.cone('#a58463', 1.1, 1.9, [0, -1.05, 0], [Math.PI, 0.3, 0], { flat: true }, 7); k.tree(0.3, 0, 0.42, '#F3B25C'); k.rock('#cfc6b0', 0.24, [-0.6, 0.2, 0.2]); k.box('#bfeaf2', [0.2, 1.7, 0.06], [-0.9, -0.75, 0.6], undefined, { glow: 0.4, clear: 0.8 }); }, s);
        k.move(t => { g.position.y = y + Math.sin(t * 0.5 + x) * 0.18; });
      };
      isle(-3.7, 5, -5, 1); isle(4.1, 6.3, -8, 1.1); isle(-6.6, 8, -13, 1);
      k.hill('#5fae6a', -6, -15, 6, 2.6); k.hill('#77c27a', 6, -14, 6, 2.1);
      // A wind wheel and an old gate.
      k.tube('#f4efe2', 0.3, 0.5, 3.2, [3.9, 1.6, -5.5]); k.cone('#2F9C95', 0.6, 0.7, [3.9, 3.5, -5.5]);
      const sails = k.into([3.9, 3, -4.95], () => { for (let i = 0; i < 4; i++) k.into([0, 0, 0], () => k.soft('#fbf3dc', [0.36, 1.4, 0.04], [0.1, 0.85, 0])).rotation.z = (i * Math.PI) / 2; });
      k.move(t => { sails.rotation.z = t * 0.5; });
      both(s => k.column('#e6dfcc', -3.3 + s * 0.75, -3.2, 2.5, 0.16)); k.soft('#e6dfcc', [2.3, 0.26, 0.5], [-3.3, 2.7, -3.2]);
      const core = k.into([-3.3, 1.5, -3.2], () => { k.rock('#F3CE6B', [0.3, 0.44, 0.3], [0, 0, 0], undefined, { glow: 0.6 }); k.halo('#ffe9a0', 1.8, [0, 0, 0.1], 0.6); });
      k.move(t => { core.rotation.y = t; });
      for (let i = 0; i < 14; i++) { const x = (i % 2 ? 1 : -1) * k.rnd(1.8, 4.2), z = k.rnd(-2.6, 1); k.tube('#4d9a55', 0.014, 0.014, 0.4, [x, 0.2, z]); k.ball(i % 3 ? '#ffffff' : '#F3CE6B', 0.075, [x, 0.42, z]); }
      k.cloud(-1.8, 9.6, -16, 1.5); k.cloud(7, 9, -17, 1.2);
      k.drift('petals', 26, ['#ffffff', '#fdf3c4', '#c7f0df']);
    },
  },
  'granblue-classic': {
    sky: ['#2f86d6', '#86c9f4', '#e9f6ff'], floor: ['planks', '#b98a5b', '#8c6239', 2.6], veil: '#dff0fb', glow: ['#ffffff', '#bfe6ff', '#ffffff'], filling: 'pearl', disc: ['#fffbe0', -6, 12, 1.3],
    build: k => {
      // The deck of an airship over a sea of cloud.
      for (let i = 0; i < 11; i++) k.cloud(k.rnd(-10, 10), k.rnd(0.2, 1.7), k.rnd(-17, -7), k.rnd(1.2, 2.3));
      k.soft('#8a5a34', [14, 0.16, 0.3], [0, 1.1, -3.3]); for (let i = -9; i <= 9; i++) k.tube('#f2e3c6', 0.06, 0.09, 1, [i * 0.62, 0.5, -3.3], undefined, undefined, 10);
      const ship = (x: number, y: number, z: number, s: number, c: string, v: number) => {
        const g = k.into([x, y, z], () => { k.ball(c, [1.6, 0.66, 0.66], [0, 1.1, 0]); k.ball('#ffffff', [1.62, 0.2, 0.68], [0, 1.1, 0]); k.soft('#8a5a34', [1.5, 0.4, 0.5], [0, 0.1, 0], undefined, undefined, 0.15); both(u => k.box('#5a3d26', [0.03, 0.5, 0.03], [u * 0.5, 0.45, 0])); k.cone('#F4C534', 0.4, 0.5, [-1.65, 1.1, 0], [0, 0, -1.57]); }, s);
        k.move(t => { g.position.x = x + Math.sin(t * v) * 1.4; g.position.y = y + Math.sin(t * 0.7 + x) * 0.15; });
      };
      ship(-4, 4.6, -7, 1, '#2E6DB4', 0.16); ship(5, 7.2, -13, 1.2, '#E4573D', 0.11); ship(-7, 8.6, -17, 1, '#F4C534', 0.13);
      const wheel = k.into([3, 1.3, -1.9], () => { k.ring('#8a5a34', 0.72, 0.08, [0, 0, 0]); for (let i = 0; i < 4; i++) k.box('#a9713f', [1.9, 0.08, 0.06], [0, 0, 0], [0, 0, (i * Math.PI) / 4]); k.ball('#F2BE2E', 0.14, [0, 0, 0.05], { metal: 0.6, rough: 0.3 }); });
      k.move(t => { wheel.rotation.z = Math.sin(t * 0.35) * 0.8; }); k.tube('#8a5a34', 0.12, 0.2, 1.3, [3, 0.65, -2.05]);
      k.tube('#a06a3b', 0.36, 0.36, 0.85, [-2.9, 0.43, -1.4]); for (const y of [0.15, 0.7]) k.ring('#5c6670', 0.37, 0.03, [-2.9, y, -1.4], [Math.PI / 2, 0, 0], { metal: 0.6 });
      k.crate('#c08a50', '#8c6239', 0.6, -3.7, 0, -1.9, 0.3); k.tube('#8a5a34', 0.07, 0.1, 9, [-3.9, 4.5, -2.9]);
      const flag = k.into([-3.9, 6.6, -2.9], () => k.soft('#2E6DB4', [1.3, 0.8, 0.04], [0.7, 0, 0])); k.move(t => { flag.rotation.y = Math.sin(t * 1.4) * 0.25; });
    },
  },
  'arknights-limited': {
    sky: ['#0f1216', '#23282f', '#4a4338'], floor: ['tiles', '#41464d', '#5b6169', 2.2], night: true, veil: '#1c2025', glow: ['#ffb02e', '#ff5a3c', '#ffe9b8'], filling: 'die',
    build: k => {
      k.wall('grid', '#2c3138', '#3a4048', 2.6, '#F2C230', -6);
      for (let i = -3; i <= 3; i++) k.box('#50565f', [0.4, 11, 0.4], [i * 2.5, 5.5, -5.7]);
      // Striped shutter and a catwalk.
      k.picture(5.6, 0.5, [0, 0.55, -5.4], [1024, 92], (x, w, h) => { x.fillStyle = '#F2C230'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1e22'; for (let i = -2; i < 24; i++) { x.beginPath(); x.moveTo(i * 92, h); x.lineTo(i * 92 + 46, h); x.lineTo(i * 92 + 92, 0); x.lineTo(i * 92 + 46, 0); x.fill(); } });
      k.box('#6a717b', [14, 0.14, 1.2], [0, 5.4, -4.8]); k.box('#F2C230', [14, 0.06, 0.06], [0, 6.1, -4.25]); for (let i = -7; i <= 7; i++) k.box('#F2C230', [0.05, 0.7, 0.05], [i * 0.9, 5.75, -4.25]);
      k.crate('#5b6a52', '#39432f', 1.15, -3, 0, -2.3, 0.2); k.crate('#8d5a33', '#54341c', 0.85, -3.1, 1.15, -2.3, -0.2); k.crate('#4c5a6b', '#2c3744', 0.9, 2.9, 0, -2.2, -0.3);
      k.tube('#D2543F', 0.36, 0.36, 0.95, [3.9, 0.48, -2.6]); k.tube('#D2543F', 0.36, 0.36, 0.95, [-4.2, 0.48, -2]);
      both(s => {
        k.tube('#2a2d32', 0.22, 0.26, 0.18, [s * 2.9, 4.1, -4]); k.ball('#FF6A2B', 0.2, [s * 2.9, 4.25, -4], { glow: 1.3 }); k.box('#2a2d32', [0.1, 4, 0.1], [s * 2.9, 2, -4]);
        const beam = k.into([s * 2.9, 4.25, -3.95], () => { k.halo('#ff7a2e', 3.4, [0, 0, 0], 0.8); });
        k.move(t => { const v = 0.55 + 0.45 * Math.sin(t * 3 + s); beam.scale.set(0.5 + v, 0.5 + v, 1); });
      });
      const hook = k.into([1.9, 7.6, -3.6], () => { k.box('#F2C230', [0.06, 3, 0.06], [0, 1.5, 0]); k.ring('#c7ccd2', 0.24, 0.06, [0, -0.2, 0], undefined, { metal: 0.7, rough: 0.3 }, 4.6); }); k.move(t => { hook.rotation.z = Math.sin(t * 0.8) * 0.07; });
      k.drift('embers', 34, ['#ffb24a', '#ff7a3c']);
    },
  },
  'anniversary-megabanner': {
    sky: ['#E4573D', '#F58A4B', '#FFD46B'], floor: ['checks', '#fff1d4', '#F7C93E', 1.5], veil: '#FFE9B0', glow: ['#fff3c0', '#ffc0d4', '#fff0b0'], filling: 'star',
    build: k => {
      k.picture(40, 20, [0, 9, -7], [1024, 512], (x, w, h) => { for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#F7C93E' : '#FFE08A'; x.beginPath(); x.moveTo(w / 2, h * 0.72); x.arc(w / 2, h * 0.72, w, (i / 40) * TAU, ((i + 1) / 40) * TAU); x.fill(); } });
      k.garland(RAINBOW, 7.4, -2.6); k.garland(['#fff2c0', '#FF8FB1', '#9fe3ff'], 6.3, -4.4, true);
      // A three-storey cake.
      k.into([-3.1, 0, -2.3], () => { [[1, 0], [0.74, 0.7], [0.48, 1.35]].forEach(([r, y], i) => { k.tube(['#F59BB6', '#FFF6E4', '#9fdcc8'][i], r, r, 0.66, [0, y + 0.35, 0]); for (let a = 0; a < 12; a++) k.ball(i === 1 ? '#E4573D' : '#ffffff', 0.1, [Math.cos((a / 12) * TAU) * r, y + 0.68, Math.sin((a / 12) * TAU) * r]); }); for (let i = -1; i < 2; i++) { k.tube(RAINBOW[i + 3], 0.035, 0.035, 0.4, [i * 0.22, 2.2, 0.1]); k.flame(i * 0.22, 2.38, 0.1, 0.34); } }, 1.05);
      const gift = (x: number, z: number, s: number, c: string, r: string, y = 0) => { k.soft(c, [s, s, s], [x, y + s / 2, z], [0, 0.3, 0]); k.soft(r, [s * 0.2, s * 1.02, s * 1.02], [x, y + s / 2, z], [0, 0.3, 0]); both(u => k.ring(r, s * 0.16, s * 0.05, [x + u * s * 0.15, y + s * 1.1, z], [0, 0.3, u * 0.5])); };
      gift(2.7, -1.6, 0.9, '#62B4E6', '#fff6e4'); gift(3.8, -2.3, 1.2, '#8C6BC8', '#F7D65A'); gift(2.95, -1.75, 0.55, '#E4573D', '#fff6e4', 0.92); gift(-2.3, -0.7, 0.5, '#6FC28B', '#ffffff');
      RAINBOW.forEach((c, i) => k.balloon(c, (i % 2 ? 1 : -1) * (2.3 + (i % 3) * 0.75), 3.9 + (i % 4) * 0.75, -3.2 - (i % 3)));
      k.drift('confetti', 80, RAINBOW);
    },
  },
  'dragalia-box': {
    sky: ['#1d120e', '#3a2115', '#6a3a1c'], floor: ['speckle', '#6b4a32', '#8a6343', 2], night: true, veil: '#33201a', glow: ['#ffb347', '#ff8a3c', '#ffd98a'], filling: 'gem',
    build: k => {
      // A dragon's cave.
      k.sheet('bricks', '#4a3022', '#37231a', 40, 20, 3, [0, 10, -6.5]);
      for (let i = 0; i < 16; i++) { const x = -7.5 + i; k.cone('#5a3c2a', k.rnd(0.3, 0.6), k.rnd(1, 2.6), [x, 8.2 + k.rnd(0, 0.6), k.rnd(-5.5, -3.5)], [Math.PI, 0, 0], { flat: true }, 7); }
      for (let i = 0; i < 10; i++) k.rock('#5f4230', k.rnd(0.5, 1.1), [(i % 2 ? 1 : -1) * k.rnd(3.6, 6), k.rnd(0, 1.3), k.rnd(-6, -4.5)], [k.rnd(0, 3), k.rnd(0, 3), 0]);
      const gold = (x: number, z: number, r: number, h: number, n: number) => { k.ball('#E3A62A', [r, h, r * 0.8], [x, 0, z], { metal: 0.6, rough: 0.4 }); k.many('tube', ['#F7D15A', '#F2BE2E', '#FFE28A'], Array.from({ length: n }, () => { const a = k.rnd(0, TAU), q = Math.sqrt(k.rnd()); return [[x + Math.cos(a) * r * q, h * Math.sqrt(1 - q * q) + 0.02, z + Math.sin(a) * r * 0.8 * q], [0.11, 0.035, 0.11]] as [V3, V3]; }), { metal: 0.7, rough: 0.25 }); };
      gold(-3.2, -2.5, 1.5, 1.1, 120); gold(3.3, -2.7, 1.6, 0.9, 120); gold(-2.2, -0.3, 0.5, 0.18, 24); gold(2.4, 0, 0.6, 0.2, 26);
      for (const [x, y, z, c] of [[-3.5, 1.05, -2, '#3FB984'], [-2.6, 0.75, -1.7, '#E4405A'], [3, 0.85, -1.9, '#4FA8F0'], [3.9, 0.6, -1.7, '#B06BE8']] as [number, number, number, string][]) k.rock(c, 0.18, [x, y, z], [0.4, 0.3, 0], { glow: 0.5, rough: 0.1 });
      // A little dragon asleep on its egg hoard.
      const d = k.into([3.35, 0.95, -2.9], () => { k.ball('#5E9E4A', [0.8, 0.6, 0.6], [0, 0.4, 0]); k.ball('#5E9E4A', [0.42, 0.36, 0.38], [-0.85, 0.42, 0.35]); k.ball('#79b862', [0.24, 0.2, 0.24], [-1.15, 0.34, 0.5]); both(s => { k.cone('#F3CE6B', 0.07, 0.3, [-0.72, 0.84, 0.35 + s * 0.17], [0, 0, -0.3]); k.ring('#22331b', 0.07, 0.016, [-1.02 - s * 0.02, 0.47, 0.44 + s * 0.2], [0, -0.9, 0], undefined, -Math.PI); }); both(s => k.cone('#3f7a35', 0.5, 1.1, [0.25, 0.95, s * 0.35], [s * 0.6, 0, -0.9], undefined, 3)); k.cone('#5E9E4A', 0.2, 1.3, [1.1, 0.2, 0.3], [0, 0, -1.7]); });
      k.move(t => { d.scale.y = 1 + Math.sin(t * 1.5) * 0.035; });
      k.ball('#F8E7B8', [0.36, 0.48, 0.36], [-3.3, 1.4, -2.6]); k.ball('#C9412F', [0.28, 0.38, 0.28], [-2.5, 1.1, -2.6]);
      both(s => { k.tube('#5b3a22', 0.07, 0.05, 1, [s * 2.3, 3.6, -5.6], [0.4, 0, 0]); k.flame(s * 2.3, 4.05, -5.3, 1.3); });
      k.drift('embers', 40, ['#ffc45a', '#ff8f3c']);
    },
  },
  'festival-box': {
    sky: ['#1a1446', '#47297a', '#d1558e'], floor: ['speckle', '#5a4a78', '#7462a0', 2], night: true, veil: '#3a2468', glow: ['#ff9a5a', '#ff7ab8', '#ffd9a8'], filling: 'ring', stars: true,
    build: k => {
      // A summer night fair with fireworks.
      for (const [x, y, c, p] of [[-4.5, 9, '#FF8FB1', 0], [4.6, 10, '#F7D65A', 1.1], [0.6, 12, '#7EE0D0', 2.2], [-8, 11.5, '#B9A2FF', 2.9]] as [number, number, string, number][]) {
        const g = k.into([x, y, -18], () => { for (let r = 1; r < 4; r++) k.many('ball', [c, '#ffffff'], Array.from({ length: 10 + r * 4 }, (_, i) => { const a = (i / (10 + r * 4)) * TAU; return [[Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, 0], 0.07 + r * 0.02] as [V3, number]; }), { glow: 1 }); });
        k.move(t => { const u = ((t + p) % 3.4) / 3.4; g.scale.setScalar(Math.max(0.001, u < 0.75 ? 1.15 * (1 - (1 - u / 0.75) ** 3) : 1.15 * (1 - (u - 0.75) * 4))); g.position.y = y - u * u * 0.8; });
      }
      const stall = (x: number, c: string, turn: number) => { k.into([x, 0, -3.1], () => { both(s => k.box('#7b4b2c', [0.12, 2.7, 0.12], [s * 1.1, 1.35, 0.5])); k.soft('#a86a3e', [2.4, 1, 0.8], [0, 0.5, 0.4]); k.soft('#fff6e4', [2.5, 0.1, 1], [0, 1.02, 0.4]); for (let i = 0; i < 7; i++) k.soft(i % 2 ? '#ffffff' : c, [0.38, 0.1, 1.5], [-1.14 + i * 0.38, 2.75, 0.45], [0.35, 0, 0], undefined, 0.04); for (let i = 0; i < 5; i++) { k.tube('#e9c48a', 0.02, 0.02, 0.5, [-0.9 + i * 0.45, 1.3, 0.5]); k.ball(RAINBOW[(i * 2) % 7], 0.17, [-0.9 + i * 0.45, 1.6, 0.5], { rough: 0.15 }); } k.halo('#ffc070', 3.2, [0, 1.8, 0.9], 0.35); }).rotation.y = turn; };
      stall(-3.3, '#E4405A', 0.35); stall(3.3, '#3E9CC2', -0.35);
      for (let i = 0; i < 9; i++) k.lantern(['#FF6B4A', '#FFB84A', '#FF8FB1'][i % 3], -5.2 + i * 1.3, 6.6 - Math.abs(Math.sin(i * 1.3)) * 0.5, -2.8 - (i % 2));
      // The gate at the end of the lane.
      both(s => k.tube('#D9402F', 0.2, 0.24, 5, [s * 2.3, 2.5, -9])); k.soft('#D9402F', [6.4, 0.4, 0.5], [0, 5.1, -9], undefined, undefined, 0.1); k.soft('#D9402F', [5.2, 0.28, 0.36], [0, 4.2, -9]); k.soft('#2b1a2a', [6.8, 0.18, 0.6], [0, 5.4, -9]);
      k.drift('fireflies', 24, ['#ffe9a0', '#ffc0d8']);
    },
  },
  'sekai-step-up': {
    sky: ['#0b1b38', '#123a63', '#1f8f95'], floor: ['grid', '#16395a', '#35d0c4', 1.3], night: true, veil: '#0f2c49', glow: ['#35f0dd', '#ff7ab8', '#bffaf2'], filling: 'heart',
    build: k => {
      // A concert, seen from the stage.
      k.picture(11, 6, [0, 5.2, -7.5], [704, 384], (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#35BDB2'); g.addColorStop(0.5, '#5a6fe0'); g.addColorStop(1, '#FF8FB1'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff2e'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 110 - 80, h); x.lineTo(i * 110 - 20, h); x.lineTo(i * 110 + 90, 0); x.lineTo(i * 110 + 30, 0); x.fill(); } });
      const bars = Array.from({ length: 19 }, (_, i) => k.box(i % 2 ? '#aaf7ef' : '#ffd0e2', [0.36, 1, 0.1], [-4.95 + i * 0.55, 3, -7.3], undefined, { glow: 0.9 }));
      k.move(t => bars.forEach((b, i) => { const h = 0.5 + 1.5 * Math.abs(Math.sin(t * 2.6 + i * 1.7) * Math.cos(t * 1.1 + i)); b.scale.y = h; b.position.y = 2.3 + h / 2; }));
      both(s => {
        for (let j = 0; j < 3; j++) { k.soft('#20262f', [1.35, 1.25, 0.9], [s * 3.3, 0.65 + j * 1.28, -2.9], [0, -s * 0.3, 0]); k.ring('#4b5563', 0.42, 0.06, [s * 3.3 - s * 0.14, 0.65 + j * 1.28, -2.42], [0, -s * 0.3, 0]); k.ball('#39424e', [0.3, 0.3, 0.12], [s * 3.3 - s * 0.14, 0.65 + j * 1.28, -2.45]); }
        for (let j = 0; j < 2; j++) {
          const b = k.into([s * (1.8 + j * 2.2), 9, -5], () => k.put(k.geo('beam', () => new THREE.ConeGeometry(1.1, 10, 24, 1, true).translate(0, -5, 0)), j ? '#FF8FB1' : '#35F0DD', [0, 0, 0], 1, undefined, { glow: 0.9, clear: 0.16 }));
          k.move(t => { b.rotation.z = s * 0.18 + Math.sin(t * 0.9 + j * 2 + s) * 0.34; });
        }
      });
      // Light sticks in the front row behind the machine.
      const sticks = Array.from({ length: 26 }, (_, i) => k.into([-6.2 + i * 0.5, 0.2, -4.6 + (i % 3) * 0.5], () => { k.tube(i % 2 ? '#35F0DD' : '#FF8FB1', 0.05, 0.05, 0.72, [0, 0.6, 0], undefined, { glow: 1.1 }, 8); k.tube('#e8eef2', 0.06, 0.06, 0.24, [0, 0.14, 0], undefined, undefined, 8); }));
      k.move(t => sticks.forEach((g, i) => { g.rotation.z = Math.sin(t * 3.4 + (i % 2) * 0.5) * 0.4; }));
      k.drift('sparks', 50, ['#aaf7ef', '#ffd0e2', '#ffffff']);
    },
  },
  'festival-step-up': {
    sky: ['#8fb8f2', '#f5c6e0', '#fff0ea'], floor: ['speckle', '#a9d48c', '#f7c3d8', 1.8], veil: '#fde7ef', glow: ['#ffd6e6', '#fff0d8', '#fff0f5'], filling: 'heart',
    build: k => {
      // Blossom time on temple steps.
      k.hill('#9fcf9a', -7, -15, 7, 3); k.hill('#b8dca6', 7, -15, 7, 2.6); k.cone('#8d9fd6', 7, 7.5, [-2.5, 3.6, -21]); k.cone('#ffffff', 2.4, 2.6, [-2.5, 6.1, -20.95]);
      for (let i = 0; i < 6; i++) k.box(i % 2 ? '#d9d3c6' : '#c9c2b3', [4.4 - i * 0.2, 0.34, 0.9], [0, 0.17 + i * 0.34, -4 - i * 0.9]);
      both(s => k.tube('#D9402F', 0.16, 0.2, 3.6, [s * 1.6, 3.7, -9])); k.soft('#D9402F', [4.6, 0.32, 0.4], [0, 5.5, -9]); k.soft('#D9402F', [3.8, 0.22, 0.3], [0, 4.8, -9]); k.soft('#433066', [4.9, 0.15, 0.5], [0, 5.74, -9]);
      k.tree(-3.3, -2.6, 1.55, '#FFB3CF', '#6b4a44'); k.tree(3.4, -3, 1.7, '#FFC6DC', '#6b4a44'); k.tree(-5.4, -7, 1.7, '#FF9CC0', '#6b4a44'); k.tree(5.3, -7.5, 1.6, '#FFB3CF', '#6b4a44');
      both(s => { k.soft('#c9c2b3', [0.5, 0.2, 0.5], [s * 2.5, 0.1, -1.2]); k.tube('#c9c2b3', 0.12, 0.16, 0.8, [s * 2.5, 0.6, -1.2]); k.soft('#FFE9B0', [0.42, 0.36, 0.42], [s * 2.5, 1.15, -1.2], undefined, { glow: 0.5 }); k.cone('#8f897c', 0.48, 0.34, [s * 2.5, 1.5, -1.2], [0, Math.PI / 4, 0], undefined, 4); });
      k.soft('#E4405A', [1.3, 0.1, 0.9], [3.2, 0.3, 0], [0, -0.2, 0]); k.ball('#ffffff', [0.16, 0.12, 0.16], [3, 0.42, 0]); k.ball('#FF9CC0', [0.1, 0.1, 0.1], [3.4, 0.42, 0.1]); k.ball('#A9D48C', [0.1, 0.1, 0.1], [3.58, 0.42, 0]);
      k.cloud(4, 10, -18, 1.3); k.drift('petals', 90, ['#FFB3CF', '#FFD6E5', '#ffffff', '#FF9CC0']);
    },
  },
  'solo-leveling-model': {
    sky: ['#0a0720', '#1d1147', '#3a2390'], floor: ['tiles', '#2a2350', '#463a86', 1.8], night: true, veil: '#1a1240', glow: ['#8f6bff', '#39c6ff', '#d3c2ff'], filling: 'gem',
    build: k => {
      // The gate to a dungeon.
      k.sheet('bricks', '#231c46', '#171130', 40, 20, 3.4, [0, 10, -8]);
      const gate = k.into([0, 4.6, -7.4], () => {
        k.picture(6.6, 6.6, [0, 0, 0], [512, 512], (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 20, w / 2, w / 2, w / 2); g.addColorStop(0, '#e9fbff'); g.addColorStop(0.28, '#5BC0EB'); g.addColorStop(0.62, '#5a35d0'); g.addColorStop(1, '#5a35d000'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.strokeStyle = '#ffffff8a'; x.lineCap = 'round'; for (let a = 0; a < 5; a++) { x.lineWidth = 7; x.beginPath(); for (let i = 0; i < 60; i++) { const r = 20 + i * 3.4, q = a * 1.257 + i * 0.075; x.lineTo(w / 2 + Math.cos(q) * r, w / 2 + Math.sin(q) * r); } x.stroke(); } }, true);
      });
      k.move(t => { gate.rotation.z = -t * 0.35; gate.scale.setScalar(1 + Math.sin(t * 1.3) * 0.04); });
      for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; k.rock('#4a3f7a', [0.55, 0.4, 0.4], [Math.cos(a) * 3.35, 4.6 + Math.sin(a) * 3.35, -7.2], [0, 0, a]); }
      both(s => { k.column('#4b4180', s * 3.1, -3.4, 5.2, 0.36); k.flame(s * 2.35, 1.5, -2.5, 1); k.tube('#2b2450', 0.2, 0.08, 0.3, [s * 2.35, 1.4, -2.5]); k.tube('#2b2450', 0.05, 0.16, 1.25, [s * 2.35, 0.63, -2.5]); });
      k.crystals('#6C8BFF', -3.5, -1.5, 1, 0.9); k.crystals('#B06BFF', 3.5, -1.6, 1.15, 0.9); k.crystals('#39C6FF', 4.3, -4, 1.4, 0.9); k.crystals('#8F6BFF', -4.6, -4.4, 1.6, 0.9);
      both(s => { k.into([s * 3, 0, -0.5], () => { k.box('#c9d2e6', [0.12, 1.5, 0.03], [0, 1, 0], undefined, { metal: 0.8, rough: 0.2 }); k.box('#F2BE2E', [0.5, 0.08, 0.1], [0, 1.72, 0]); k.tube('#33254f', 0.04, 0.04, 0.32, [0, 1.92, 0]); }).rotation.z = s * 0.2; });
      k.drift('fireflies', 46, ['#8fd8ff', '#c3a8ff']);
    },
  },
  'transparent-reveal': {
    sky: ['#a9dcf0', '#d8f2ec', '#f6fbe8'], floor: ['checks', '#e9f2ea', '#bcdcc8', 1.3], veil: '#e9f7ee', glow: ['#ffffff', '#d8ffe8', '#f0fff6'], filling: 'pearl',
    build: k => {
      // A glasshouse, because there is nothing to hide.
      const frame = '#ffffff';
      for (let i = -6; i <= 6; i++) k.box(frame, [0.09, 8, 0.09], [i * 1.25, 4, -5]);
      for (const y of [0.9, 2.9, 4.9, 6.9]) k.box(frame, [16, 0.09, 0.09], [0, y, -5]);
      k.box('#c9f0ef', [16, 8, 0.03], [0, 4, -5.1], undefined, { clear: 0.22, rough: 0.05 }); k.box('#2FA36B', [16, 0.9, 0.3], [0, 0.45, -5]);
      for (let i = -3; i <= 3; i++) k.box(frame, [0.08, 0.08, 7], [i * 2.1, 8.5, -3], [0.35, 0, 0]);
      for (let i = 0; i < 9; i++) k.tree(-10 + i * 2.5, -10 - (i % 3), 1.5, ['#8fce9a', '#a7d99a', '#77bd8b'][i % 3]);
      const pot = (x: number, z: number, s: number, kind: number) => k.into([x, 0, z], () => {
        k.tube('#d9825b', 0.36, 0.26, 0.5, [0, 0.25, 0]); k.ring('#c9724c', 0.36, 0.05, [0, 0.5, 0], [1.57, 0, 0]);
        if (kind === 0) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; k.ball('#3f9c62', [0.13, 0.75, 0.04], [Math.cos(a) * 0.34, 1.1, Math.sin(a) * 0.34]).rotation.set(Math.sin(a) * 0.55, -a, -Math.cos(a) * 0.55); }
        if (kind === 1) { k.ball('#4fae74', [0.3, 0.55, 0.3], [0, 1, 0]); both(u => k.ball('#4fae74', [0.13, 0.26, 0.13], [u * 0.36, 1.1, 0])); k.ball('#FF9CC0', 0.11, [0, 1.58, 0]); }
        if (kind === 2) { k.tube('#6b4a34', 0.05, 0.07, 1.1, [0, 1, 0]); k.ball('#3f9c62', 0.55, [0, 1.8, 0]); for (let i = 0; i < 9; i++) { const a = i * 2.4; k.ball('#F7A541', 0.1, [Math.cos(a) * 0.48, 1.55 + (i % 4) * 0.17, Math.abs(Math.sin(a)) * 0.5]); } }
      }, s);
      pot(-2.6, -1.3, 1.1, 2); pot(-3.7, -2.4, 1.5, 0); pot(2.6, -1.1, 0.95, 1); pot(3.7, -2.2, 1.45, 2); pot(-3.5, -0.3, 0.7, 1); pot(3.5, 0, 0.75, 0);
      for (let i = 0; i < 5; i++) { const x = [-3.9, -2.5, 2.4, 3.9, 5.2][i], y = 6.7; const g = k.into([x, y, -3], () => { k.box('#ffffff', [0.02, 1.6, 0.02], [0, 0.8, 0]); k.ball('#d9825b', [0.34, 0.24, 0.34], [0, 0, 0]); for (let j = 0; j < 7; j++) k.ball('#5fbb7c', 0.13, [Math.cos(j * 2.3) * 0.3, 0.05 - (j % 4) * 0.25, Math.sin(j * 2.3) * 0.2 + 0.1]); }); k.move(t => { g.rotation.z = Math.sin(t * 0.7 + i) * 0.05; }); }
      for (let i = 0; i < 4; i++) { const c = ['#F7A541', '#62B4E6', '#F59BB6', '#F7D65A'][i]; const w: THREE.Mesh[] = []; const g = k.into([0, 0, 0], () => both(s => w.push(k.ball(c, [0.14, 0.11, 0.015], [s * 0.12, 0, 0])))); k.move(t => { const a = t * 0.4 + i * 1.6; g.position.set(Math.cos(a) * (2.6 + (i % 2)), 3 + Math.sin(a * 2.3) * 1.2 + i * 0.5, -1.8 + Math.sin(a) * 0.7); w.forEach((m, j) => { m.rotation.y = (j ? 1 : -1) * Math.sin(t * 11 + i) * 0.9; }); }); }
      k.drift('dust', 30, ['#ffffff', '#fffbd0']);
    },
  },
  'sugoroku-track': {
    sky: ['#7a3d1c', '#b2622c', '#e69a4c'], floor: ['planks', '#b8733f', '#945527', 3.2], veil: '#ffe6c4', glow: ['#ffe0a8', '#ffc98a', '#fff0d0'], filling: 'die',
    build: k => {
      // The machine is a piece on a giant's game table.
      k.sheet('stripes', '#c9763a', '#bf6c31', 40, 20, 2, [0, 10, -12]);
      k.sheet('checks', '#F4E3C2', '#E4573D', 11, 9, 2.2, [0, 0.02, -2.5], [-Math.PI / 2, 0, 0]);
      const die = (x: number, y: number, z: number, s: number, c: string, dot: string, turn: V3) => k.into([x, y, z], () => {
        k.soft(c, [1, 1, 1], [0, 0, 0], undefined, { rough: 0.25 }, 0.16); const d = (p: V3) => k.ball(dot, 0.095, p);
        for (const [u, v] of [[-0.26, 0.26], [0.26, -0.26], [0, 0], [-0.26, -0.26], [0.26, 0.26]]) d([u, v, 0.47]); for (const [u, v] of [[-0.24, 0.24], [0.24, -0.24], [0, 0]]) d([0.47, u, v]); d([-0.47, 0, 0]); for (const [u, v] of [[-0.25, -0.25], [0.25, 0.25], [-0.25, 0.25], [0.25, -0.25]]) d([u, 0.47, v]);
      }, s).rotation.set(...turn);
      die(-3.2, 0.8, -2.2, 1.6, '#fffaf0', '#D9402F', [0, 0.5, 0]); die(3.4, 0.62, -1.3, 1.25, '#D9402F', '#fffaf0', [0, -0.5, 0]); die(-3.1, 2.15, -2.3, 1.1, '#3E7CC2', '#fffaf0', [0, 0.15, 0]);
      const pawn = (x: number, z: number, s: number, c: string) => k.into([x, 0, z], () => { k.tube(c, 0.55, 0.62, 0.22, [0, 0.11, 0], undefined, { rough: 0.25 }); k.tube(c, 0.17, 0.48, 1.3, [0, 0.85, 0], undefined, { rough: 0.25 }); k.ball(c, 0.42, [0, 1.75, 0], { rough: 0.25 }); }, s);
      pawn(4, -4, 1.5, '#5FAE55'); pawn(-4.9, -4.8, 1.8, '#F4C534'); pawn(2.5, -5.5, 1.5, '#3E7CC2'); pawn(-2.6, 0.2, 0.55, '#8C6BC8');
      for (let i = 0; i < 5; i++) k.into([-4.6 + i * 2.3, 2.6, -8.5], () => { k.soft('#fffaf0', [1.9, 2.8, 0.08], [0, 0, 0], undefined, undefined, 0.03); k.star(RAINBOW[i], 0.6, [0, 0, 0.12]); both(s => k.ball(RAINBOW[i], 0.12, [s * 0.68, s * 1.12, 0.06])); }, 1.2).rotation.set(-0.15, 0, (i - 2) * -0.09);
      k.many('tube', ['#F2BE2E', '#FFE08A'], Array.from({ length: 12 }, (_, i) => [[2.6 + (i % 2) * 0.05, 0.06 + i * 0.1, 0.5], [0.3, 0.09, 0.3]] as [V3, V3]), { metal: 0.6, rough: 0.3 });
      const roll = k.into([4.4, 5.8, -6], () => { k.soft('#fffaf0', [1, 1, 1], [0, 0, 0], undefined, { rough: 0.25 }, 0.16); for (const z of [-0.47, 0.47]) k.ball('#D9402F', 0.16, [0, 0, z]); for (const x of [-0.47, 0.47]) both(s => k.ball('#2b211d', 0.1, [x, s * 0.22, 0])); }, 1.1);
      k.move(t => { roll.rotation.set(t * 0.8, t * 0.6, 0); roll.position.y = 5.8 + Math.sin(t * 1.2) * 0.3; });
      k.drift('dust', 30, ['#ffe9c0']);
    },
  },

  // ---- flat odds ----
  'flat-pure': {
    sky: ['#16081f', '#3a0f3c', '#8d1f4f'], floor: ['checks', '#2a1230', '#E0315B', 1.4], night: true, veil: '#37102f', glow: ['#ff3d6e', '#3de0ff', '#ffd0a0'], filling: 'die',
    build: k => {
      // An arcade after dark.
      k.wall('grid', '#2b1136', '#4a1c58', 1.6, '#FF3D6E', -4.6);
      const neon = (c: string, f: () => void) => { f(); k.halo(c, 4.6, [0, 0, -0.2], 0.35); };
      k.into([-3.2, 5.5, -4.3], () => neon('#ff3d6e', () => { k.star('#FF5A86', 0.75, [0, 0, 0], undefined, { glow: 1.3 }); k.ring('#FFD23D', 1.05, 0.055, [0, 0, 0], undefined, { glow: 1.3 }); }));
      k.into([3.2, 5.7, -4.3], () => neon('#3de0ff', () => { k.ring('#3DE0FF', 0.85, 0.06, [0, 0, 0], undefined, { glow: 1.3 }); k.into([0, 0, 0], () => { for (let i = 0; i < 3; i++) k.ball('#FF5A86', 0.2, [Math.cos(i * 2.09 + 0.5) * 0.4, Math.sin(i * 2.09 + 0.5) * 0.4, 0], { glow: 1.3 }); }); }));
      const cab = (x: number, c: string, s: string, turn: number) => k.into([x, 0, -2.9], () => {
        k.soft(c, [1.3, 1.35, 1.1], [0, 0.68, 0]); k.soft(c, [1.3, 1.6, 0.7], [0, 2.1, -0.2]); k.soft(s, [1.3, 0.38, 0.9], [0, 3.05, -0.05], undefined, { glow: 0.9 }); k.soft('#1b1020', [1.3, 0.12, 0.66], [0, 1.38, 0.3], [0.2, 0, 0]);
        k.picture(1.06, 0.95, [0, 2.15, 0.17], [64, 56], (q, w, h) => { q.fillStyle = '#0c1440'; q.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) { q.fillStyle = RAINBOW[i % 7]; q.fillRect((i % 8) * 8 + 1, 6 + Math.floor(i / 8) * 8, 5, 5); } q.fillStyle = '#ffffff'; q.fillRect(28, 46, 9, 4); q.fillRect(31, 36, 2, 5); });
        k.tube('#d9d4cb', 0.025, 0.025, 0.24, [-0.34, 1.56, 0.36]); k.ball('#FF3D6E', 0.075, [-0.34, 1.7, 0.36]); for (let i = 0; i < 3; i++) k.ball(['#3DE0FF', '#FFD23D', '#6FE08B'][i], [0.06, 0.04, 0.06], [0.05 + i * 0.2, 1.47, 0.42], { glow: 0.7 });
      }).rotation.y = turn;
      cab(-3, '#5b2a8c', '#3DE0FF', 0.35); cab(3, '#C22F4E', '#FFD23D', -0.35); cab(-4.7, '#1f6f8c', '#FF5A86', 0.5); cab(4.7, '#2b7a4b', '#3DE0FF', -0.5);
      k.garland(['#FF3D6E', '#FFD23D', '#3DE0FF'], 7.6, -3.6, true, 0.35); k.drift('dust', 30, ['#ff9ab8', '#9aeaff']);
    },
  },
  'flat-batch': {
    sky: ['#6fbff0', '#bfe6f5', '#f4fbe2'], floor: ['speckle', '#8fca5c', '#a8dc70', 2], veil: '#eaf6d8', glow: ['#fff6cc', '#fff6cc', '#fffbe0'], filling: 'egg', disc: ['#fff6c0', 5, 11.5, 1.4],
    build: k => {
      // A hen farm: ten to a tray.
      k.hill('#7fbf58', -6, -14, 7, 2.6); k.hill('#99cf6a', 6, -15, 8, 2.9); k.hill('#b6dc7e', 0, -18, 9, 3.4);
      k.into([-3.9, 0, -5], () => { k.box('#C9412F', [3, 2.3, 2.2], [0, 1.15, 0]); both(s => k.box('#7c4a36', [1.95, 0.14, 2.6], [s * 0.78, 2.75, 0], [0, 0, -s * 0.62])); k.put(k.geo('gable', () => new THREE.ConeGeometry(1.62, 1.1, 4, 1).rotateY(Math.PI / 4).scale(1.3, 1, 0.94)), '#C9412F', [0, 2.8, 0]); k.box('#fff6e4', [1.1, 1.5, 0.06], [0, 0.75, 1.1]); both(s => k.box('#C9412F', [0.09, 1.7, 0.08], [0, 0.75, 1.13], [0, 0, s * 0.63])); });
      for (let i = -9; i <= 9; i++) { k.soft('#fffaf0', [0.16, 1, 0.08], [i * 0.72, 0.5, -3.2]); } for (const y of [0.35, 0.75]) k.box('#fffaf0', [14, 0.12, 0.06], [0, y, -3.25]);
      const hen = (x: number, z: number, s: number, c: string, p: number) => { const g = k.into([x, 0, z], () => { k.ball(c, [0.36, 0.32, 0.3], [0, 0.42, 0]); k.ball(c, [0.19, 0.24, 0.19], [0.27, 0.74, 0]); k.cone('#F7A541', 0.06, 0.15, [0.5, 0.74, 0], [0, 0, -1.57]); for (let i = 0; i < 3; i++) k.ball('#E4405A', 0.06, [0.18 + i * 0.07, 0.98, 0]); k.ball('#2b211d', 0.03, [0.37, 0.8, 0.14]); k.cone(c, 0.2, 0.4, [-0.38, 0.62, 0], [0, 0, 0.8]); both(u => k.tube('#F7A541', 0.02, 0.02, 0.2, [0, 0.1, u * 0.1])); }, s); k.move(t => { g.rotation.z = Math.max(0, Math.sin(t * 1.6 + p)) * Math.sin(t * 9) * 0.12 - Math.max(0, Math.sin(t * 0.8 + p)) * 0.3; }); g.rotation.y = x < 0 ? -0.2 : 2.7; };
      hen(-2.8, -0.9, 1.1, '#ffffff', 0); hen(2.9, -1, 1.1, '#d99a5b', 2); hen(3.8, -2.1, 1, '#ffffff', 4); hen(-3.9, -1.7, 0.95, '#d99a5b', 5);
      k.tube('#E8C25A', 0.75, 0.75, 1.1, [3.3, 0.75, -3.9], [1.57, 0.3, 0]); k.tube('#DDB44C', 0.75, 0.75, 1.1, [4.6, 0.75, -4.4], [1.57, -0.3, 0]);
      k.soft('#c9a06a', [1.3, 0.14, 0.6], [2.7, 0.08, 0.4], [0, -0.15, 0]); k.many('ball', ['#fff6e4', '#f0cfa4'], Array.from({ length: 10 }, (_, i) => [[2.22 + (i % 5) * 0.24, 0.24, 0.3 + Math.floor(i / 5) * 0.25 - (i % 5) * 0.0], [0.1, 0.13, 0.1]] as [V3, V3]));
      k.cloud(-3, 9, -16, 1.2); k.cloud(3, 10.5, -18, 1); k.drift('leaves', 12, ['#ffffff', '#f7f2d0']);
    },
  },
  'flat-pity': {
    sky: ['#0a4f8f', '#1f86c4', '#6fd0dc'], floor: ['waves', '#e6d3a0', '#f3e4b8', 2.4], veil: '#bfe8f2', glow: ['#aef4ff', '#ffd9a0', '#d8fbff'], filling: 'pearl',
    build: k => {
      // The sea bed.
      for (let i = 0; i < 6; i++) { const m = k.put(k.geo('shaft', () => new THREE.PlaneGeometry(1.3, 16)), '#dffbff', [-6 + i * 2.5, 7, -7 - (i % 3)], 1, [0, 0, 0.32], { clear: 0.13, glow: 1 }); k.move(t => { m.position.x = -6 + i * 2.5 + Math.sin(t * 0.3 + i) * 0.6; }); }
      const coral = (x: number, z: number, s: number, c: string) => k.into([x, 0, z], () => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, l = k.rnd(0.7, 1.3); k.tube(c, 0.07, 0.12, l, [Math.cos(a) * 0.3, l / 2, Math.sin(a) * 0.3], [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], undefined, 10); k.ball(c, 0.11, [Math.cos(a) * (0.3 + l * 0.2), l * 0.97, Math.sin(a) * (0.3 + l * 0.2)]); } }, s);
      coral(-3, -1.7, 1.2, '#F2695C'); coral(3.1, -1.5, 1.1, '#F7A541'); coral(4.3, -3.4, 1.7, '#EE7FA0'); coral(-4.4, -3.8, 1.8, '#A98BE0');
      for (let i = 0; i < 12; i++) { const g = k.into([(i % 2 ? 1 : -1) * k.rnd(2.2, 5.5), 0, k.rnd(-5, -2.5)], () => { for (let j = 0; j < 6; j++) k.ball('#3FA36B', [0.13, 0.34, 0.05], [Math.sin(j) * 0.08, 0.3 + j * 0.5, 0]); }); k.move(t => { g.rotation.z = Math.sin(t * 0.8 + i) * 0.11; }); }
      const fish = (c: string, d: string, y: number, z: number, s: number, v: number, p: number) => { const g = k.into([0, y, z], () => { k.ball(c, [0.5, 0.32, 0.16], [0, 0, 0]); k.ball(d, [0.1, 0.3, 0.165], [0.06, 0, 0]); k.cone(d, 0.28, 0.4, [-0.6, 0, 0], [0, 0, -1.57], undefined, 3); k.ball('#ffffff', 0.07, [0.32, 0.08, 0.11]); k.ball('#1b2a3a', 0.04, [0.34, 0.08, 0.16]); }, s); k.move(t => { const a = t * v + p; g.position.x = Math.sin(a) * 6; g.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; g.position.y = y + Math.sin(t + p) * 0.2; }); };
      fish('#F7A541', '#ffffff', 5.2, -3, 1, 0.28, 0); fish('#F7D65A', '#2767A3', 3.4, -4, 0.9, 0.34, 2); fish('#F59BB6', '#ffffff', 6.8, -5, 1.1, 0.22, 4); fish('#62D6C4', '#2767A3', 2.4, -3, 0.7, 0.3, 5.4); fish('#F2695C', '#F7D65A', 7.6, -6, 1, 0.26, 1);
      k.rock('#5f8fa8', 1, [-5, 0.3, -5]); k.rock('#6c9db4', 0.8, [5.5, 0.2, -5.4]); k.star('#F2695C', 0.26, [-2.4, 0.08, 0.3], [-1.5, 0, 0.3]); k.ball('#ffe0d0', [0.3, 0.12, 0.24], [2.6, 0.1, 0.4]);
      // A chest left open.
      k.into([3.1, 0, -0.5], () => { k.soft('#8a5a34', [0.9, 0.45, 0.6], [0, 0.22, 0]); k.soft('#8a5a34', [0.9, 0.2, 0.6], [0, 0.66, -0.28], [-1, 0, 0]); k.ball('#F2BE2E', [0.38, 0.18, 0.24], [0, 0.45, 0], { metal: 0.6, rough: 0.3 }); }).rotation.y = -0.5;
      k.drift('bubbles', 60, ['#ffffff', '#d5fbff']);
    },
  },
  'flat-spark': {
    sky: ['#ff9cc4', '#ffc7dc', '#fff1e0'], floor: ['dots', '#ffe3ec', '#ffb5d0', 1.6], veil: '#ffe6ef', glow: ['#ffffff', '#c8fff0', '#fff0f6'], filling: 'heart',
    build: k => {
      // Sweet country.
      k.hill('#B9EBDD', -6, -12, 6, 2.5); k.hill('#FFD9A8', 6, -13, 7, 3); k.hill('#F7B6D2', 0, -17, 9, 4);
      const lolly = (x: number, z: number, h: number, r: number, a: string, b: string) => { const g = k.into([x, 0, z], () => { k.tube('#ffffff', 0.06, 0.06, h, [0, h / 2, 0]); k.ball(a, [r, r, r * 0.26], [0, h, 0], { rough: 0.15 }); for (let i = 1; i < 4; i++) k.ring(b, r * 0.27 * i, r * 0.07, [0, h, r * 0.24 - i * 0.02], undefined, { rough: 0.15 }); }); k.move(t => { g.rotation.z = Math.sin(t * 0.9 + x) * 0.03; }); };
      lolly(-3.1, -2, 3.2, 0.85, '#EE5F92', '#ffffff'); lolly(3.3, -2.5, 3.9, 1, '#62CDBB', '#ffffff'); lolly(-4.6, -4.4, 4.9, 1.1, '#F7C93E', '#ffffff'); lolly(4.9, -5, 2.9, 0.9, '#A98BE0', '#ffffff'); lolly(2.5, -1, 1.5, 0.45, '#F2695C', '#FFE9B0');
      const cane = (x: number, z: number, s: number, f: number) => k.into([x, 0, z], () => { for (let i = 0; i < 9; i++) k.tube(i % 2 ? '#ffffff' : '#E4405A', 0.12, 0.12, 0.24, [0, 0.12 + i * 0.24, 0], undefined, { rough: 0.2 }); for (let i = 0; i < 8; i++) { const a = Math.PI - (i / 8) * Math.PI; k.ball(i % 2 ? '#E4405A' : '#ffffff', 0.13, [0.36 * f + Math.cos(a) * 0.36 * (f), 2.16 + Math.sin(a) * 0.36, 0], { rough: 0.2 }); } }, s);
      cane(-2.3, -0.9, 0.8, 1); cane(4.3, -1.5, 1, -1);
      const cup = (x: number, z: number, s: number, c: string) => k.into([x, 0, z], () => { k.tube('#8FD3C8', 0.55, 0.4, 0.6, [0, 0.3, 0]); k.ball(c, [0.66, 0.36, 0.66], [0, 0.72, 0]); k.ball(c, [0.46, 0.3, 0.46], [0, 1.02, 0]); k.ball(c, [0.24, 0.24, 0.24], [0, 1.28, 0]); k.ball('#E4405A', 0.14, [0, 1.55, 0], { rough: 0.15 }); }, s);
      cup(-3.6, -0.6, 0.85, '#FFF6E4'); cup(3.1, -0.1, 0.7, '#F59BB6');
      for (let i = 0; i < 14; i++) k.cone(RAINBOW[i % 7], 0.2, 0.36, [(i % 2 ? 1 : -1) * k.rnd(1.9, 5), 0.16, k.rnd(-4, 1.2)], undefined, { rough: 0.3 });
      k.cloud(-3, 8.4, -11, 1.1, '#ffe0ef'); k.cloud(4, 9.4, -13, 1.3, '#fff0f6'); k.cloud(0, 11, -16, 1, '#ffe0ef'); k.drift('confetti', 34, RAINBOW);
    },
  },
  'flat-shards': {
    sky: ['#2a1408', '#5a2c10', '#a85a1a'], floor: ['speckle', '#8a5426', '#a96d36', 2.2], night: true, veil: '#4a2710', glow: ['#ffb84a', '#4fe0dc', '#ffe0a0'], filling: 'gem',
    build: k => {
      // A mine full of amber.
      k.sheet('scales', '#5b331a', '#472612', 40, 20, 3.2, [0, 10, -7]);
      for (const [x, z, s, c] of [[-3.2, -2.2, 1.5, '#FFB12E'], [3.3, -2.4, 1.7, '#FFC44A'], [-5, -4.6, 2.3, '#FF8F2E'], [5, -5, 2.5, '#FFB12E'], [2.6, -0.7, 0.6, '#4FE0DC'], [-2.5, -0.5, 0.55, '#4FE0DC'], [0.6, -6, 3, '#F0A430']] as [number, number, number, string][]) k.crystals(c, x, z, s, 0.6);
      for (let i = 0; i < 11; i++) k.gem(i % 3 ? '#FFB12E' : '#4FE0DC', [0.3, k.rnd(0.5, 1.1), 0.3], [-6 + i * 1.2, 8.6, -4.5], [Math.PI, i, k.rnd(-0.3, 0.3)], { glow: 0.6 });
      both(s => { k.box('#7a4e2a', [0.3, 7.6, 0.3], [s * 3.9, 3.8, -4]); k.box('#7a4e2a', [0.24, 1.8, 0.24], [s * 3.35, 6.7, -4], [0, 0, s * 0.8]); }); k.box('#7a4e2a', [9, 0.36, 0.36], [0, 7.5, -4]);
      both(s => k.box('#8f979e', [14, 0.08, 0.08], [0, 0.14, -3.1 + s * 0.32], undefined, { metal: 0.7, rough: 0.3 })); for (let i = -8; i <= 8; i++) k.box('#6a4323', [0.2, 0.08, 1], [i * 0.8, 0.05, -3.1]);
      const cart = k.into([0, 0.2, -3.1], () => { k.soft('#5c6670', [1.3, 0.7, 0.9], [0, 0.6, 0]); both(s => both(u => k.tube('#33393f', 0.2, 0.2, 0.08, [s * 0.4, 0.14, u * 0.42], [1.57, 0, 0]))); for (let i = 0; i < 7; i++) k.rock(i % 3 ? '#FFC44A' : '#4FE0DC', 0.22, [-0.42 + i * 0.14, 1 + (i % 2) * 0.12, (i % 3) * 0.2 - 0.2], [i, i, 0], { glow: 0.6, rough: 0.2 }); });
      k.move(t => { cart.position.x = Math.sin(t * 0.3) * 4.4; });
      both(s => k.lantern('#FFD27A', s * 2.5, 6.4, -3.6, 0.9)); k.drift('embers', 36, ['#ffd27a', '#8ff0ec']);
    },
  },
  'flat-full': {
    sky: ['#2c1a66', '#7a3fa6', '#ff9d7a'], floor: ['tiles', '#6a4a9c', '#8f6cc6', 1.6], night: true, veil: '#4a2c86', glow: ['#ffd46b', '#ff8fc0', '#ffe9b0'], filling: 'star', stars: true,
    build: k => {
      // A funfair at dusk, with every ride switched on.
      k.into([-4.2, 5, -9], () => {
        const w = k.into([0, 0, 0], () => { k.ring('#F7D65A', 3, 0.09, [0, 0, 0], undefined, { glow: 0.6 }); k.ring('#F7D65A', 2.3, 0.05, [0, 0, 0], undefined, { glow: 0.6 }); for (let i = 0; i < 6; i++) k.box('#fff0d0', [6, 0.07, 0.07], [0, 0, 0], [0, 0, (i * Math.PI) / 6]); k.many('ball', RAINBOW, Array.from({ length: 36 }, (_, i) => [[Math.cos((i / 36) * TAU) * 3, Math.sin((i / 36) * TAU) * 3, 0.15], 0.09] as [V3, number]), { glow: 1 }); });
        const cars = Array.from({ length: 12 }, (_, i) => k.into([0, 0, 0.25], () => { k.soft(RAINBOW[i % 7], [0.62, 0.5, 0.5], [0, -0.38, 0], undefined, undefined, 0.14); k.cone('#fff0d0', 0.4, 0.24, [0, 0, 0]); }));
        both(s => k.box('#fff0d0', [0.16, 5.7, 0.16], [s * 1.1, -2.6, -0.2], [0, 0, s * 0.38]));
        k.move(t => { w.rotation.z = t * 0.14; cars.forEach((c, i) => { const a = t * 0.14 + (i / 12) * TAU; c.position.set(Math.cos(a) * 3, Math.sin(a) * 3, 0.25); }); });
      });
      const tent = (x: number, z: number, s: number, a: string, b: string) => k.into([x, 0, z], () => { for (let i = 0; i < 12; i++) k.put(k.geo('wedge', () => new THREE.CylinderGeometry(1.5, 1.5, 1.7, 3, 1, true, 0, TAU / 12)), i % 2 ? a : b, [0, 0.85, 0], 1, [0, (i / 12) * TAU, 0]); for (let i = 0; i < 12; i++) k.put(k.geo('roof', () => new THREE.CylinderGeometry(0.02, 1.8, 1.5, 3, 1, true, 0, TAU / 12)), i % 2 ? b : a, [0, 2.45, 0], 1, [0, (i / 12) * TAU, 0]); k.ball('#F7D65A', 0.14, [0, 3.25, 0], { glow: 0.8 }); }, s);
      tent(3.9, -4.2, 1.15, '#E4405A', '#fff6e4'); tent(-3.3, -3.2, 0.72, '#35BDB2', '#fff6e4'); tent(6.4, -8, 1.5, '#F7C93E', '#8C6BC8');
      k.garland(['#FFD46B', '#FF8FC0', '#9FE3FF'], 7.5, -3, true); k.garland(RAINBOW, 6.5, -4.6);
      RAINBOW.slice(0, 5).forEach((c, i) => k.balloon(c, 2.75 + Math.cos(i * 1.3) * 0.35, 2.7 + i * 0.3, -1.6 + Math.sin(i * 1.3) * 0.3, 0.75)); k.drift('fireflies', 28, ['#ffe9a0', '#ffc8e0']);
    },
  },

  // ---- step-up ----
  'step_up-pure': {
    sky: ['#2b0f16', '#7a1f1a', '#ff7a2e'], floor: ['scales', '#3d2224', '#5c2c26', 2.4], night: true, veil: '#4a1a18', glow: ['#ff7a2e', '#ffb84a', '#ffcf8a'], filling: 'gem',
    build: k => {
      // A volcano: every step is hotter.
      k.cone('#4a2628', 7.5, 9, [-1, 3.6, -17], undefined, { flat: true }, 11); k.tube('#FF9A3C', 1, 1.25, 0.6, [-1, 7.3, -17], undefined, { glow: 1.2 }); k.halo('#ff8a3c', 11, [-1, 8, -16], 0.8);
      for (let i = 0; i < 4; i++) { const u = (i - 1.5) / 1.5; const line = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map(j => new THREE.Vector3(-1 + u * (0.7 + j * 0.95) + Math.sin(j * 2.2 + i * 2) * 0.28, 7.1 - j * 1.5, -15.9 + j * 1.05))); k.put(k.geo(`lava${i}`, () => new THREE.TubeGeometry(line, 40, 0.16, 8)), '#FF7A2E', [0, 0, 0], 1, undefined, { glow: 1.1 }); }
      for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2); k.tube('#5a3532', 0.75, 0.85, 0.5 + n * 0.8, [s * (2.7 + n * 0.75), (0.5 + n * 0.8) / 2, -1.5 - n * 1.1], undefined, { flat: true }, 6); }
      for (const [x, z, r] of [[-2.6, 0.5, 0.7], [3, 0.2, 0.9], [-4, -0.4, 0.9]]) { k.ball('#FF8A2E', [r, 0.03, r * 0.6], [x, 0.02, z], { glow: 1.1 }); k.halo('#ff8a3c', r * 3.4, [x, 0.3, z], 0.4); }
      const rocks = Array.from({ length: 7 }, (_, i) => k.rock('#6b3a33', 0.24 + (i % 3) * 0.1, [0, 0, 0], undefined, { glow: 0.25 }));
      k.move(t => rocks.forEach((r, i) => { const u = (t * 0.28 + i * 0.143) % 1; r.position.set(-1 + (i - 3) * 1.9 * u, 7.6 + 9 * u * (0.75 - u) * 2, -15.5 + u * 6); r.rotation.set(t * 2, t + i, 0); }));
      k.drift('embers', 90, ['#ff9a3c', '#ffce6a', '#ff5a2e']);
    },
  },
  'step_up-batch': {
    sky: ['#66b8e0', '#cbeee6', '#fff6d0'], floor: ['waves', '#8ccf72', '#a4de84', 2.2], veil: '#e8f6dc', glow: ['#fff6cc', '#e8ffd0', '#fffbe0'], filling: 'cone', disc: ['#fff3b8', -5.5, 11.5, 1.5],
    build: k => {
      // Rice terraces up a green hill.
      for (let i = 0; i < 6; i++) { const r = 6.4 - i * 0.85; both(s => { const x = s * (5.2 + i * 0.35); k.tube(i % 2 ? '#7cbf5e' : '#93cf6c', r * 0.72, r * 0.76, 0.62, [x, 0.31 + i * 0.62, -9 - i * 0.7]); k.tube('#bfe9ea', r * 0.66, r * 0.66, 0.03, [x, 0.64 + i * 0.62, -9 - i * 0.7], undefined, { rough: 0.1 }); }); }
      const rows: [V3, V3][] = []; for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1; rows.push([[s * (1.9 + (i % 9) * 0.38), 0.17, -2.7 + Math.floor(i / 18) * 0.55], [0.05, 0.36, 0.05]]); } k.many('cone', ['#5fae45', '#79c25a'], rows);
      const hut = (x: number, z: number, s: number, turn: number) => k.into([x, 0, z], () => { k.box('#f2e3c0', [1.6, 1.1, 1.2], [0, 0.55, 0]); k.cone('#c79a4f', 1.5, 1.1, [0, 1.6, 0], [0, Math.PI / 4, 0], undefined, 4); k.box('#7a5236', [0.4, 0.75, 0.04], [0, 0.38, 0.61]); }, s).rotation.y = turn; hut(-3.8, -4.2, 1.2, 0.4); hut(4.6, -5.2, 1, -0.4);
      const wheel = k.into([3.3, 1.2, -3.2], () => { k.ring('#8a5a34', 1, 0.07, [0, 0, 0]); k.ring('#8a5a34', 1, 0.07, [0, 0, 0.5]); for (let i = 0; i < 8; i++) { k.box('#a9713f', [0.3, 0.06, 0.56], [Math.cos((i / 8) * TAU), Math.sin((i / 8) * TAU), 0.25], [0, 0, (i / 8) * TAU]); if (i < 4) k.box('#a9713f', [2, 0.06, 0.06], [0, 0, 0.25], [0, 0, (i * Math.PI) / 4]); } }); k.move(t => { wheel.rotation.z = -t * 0.5; });
      const crane = (x: number, z: number, p: number) => { const g = k.into([x, 0, z], () => { both(s => k.tube('#3a3330', 0.015, 0.015, 0.6, [s * 0.05, 0.3, 0])); k.ball('#ffffff', [0.3, 0.2, 0.18], [0, 0.74, 0]); k.tube('#ffffff', 0.035, 0.05, 0.6, [0.25, 1.05, 0], [0, 0, -0.25]); k.ball('#ffffff', 0.09, [0.34, 1.38, 0]); k.cone('#3a3330', 0.03, 0.28, [0.52, 1.36, 0], [0, 0, -1.65]); k.ball('#E4405A', [0.06, 0.03, 0.06], [0.34, 1.46, 0]); }); k.move(t => { g.rotation.z = Math.sin(t * 0.6 + p) * 0.06; }); }; crane(-2.7, -0.8, 0); crane(2.5, -0.4, 2);
      k.cloud(4, 9.6, -17, 1.3); k.cloud(-1, 11, -18, 1); k.drift('leaves', 14, ['#9fd66e', '#d6ec9a']);
    },
  },
  'step_up-pity': {
    sky: ['#12285a', '#3b66a8', '#f5b58a'], floor: ['planks', '#9fb2c0', '#7b91a2', 2.4], night: true, veil: '#234a82', glow: ['#ffe2a0', '#a8d4ff', '#fff0c8'], filling: 'ring', stars: true,
    build: k => {
      // A lighthouse at the end of a pier: a certain light in the dark.
      const sea = k.sheet('waves', '#2b62a0', '#4a86c2', 50, 15, 3, [0, 0.01, -11.2], [-Math.PI / 2, 0, 0], 0.25); k.move(t => { sea.position.x = Math.sin(t * 0.25) * 0.8; sea.position.y = 0.02 + Math.sin(t * 0.8) * 0.03; });
      k.rock('#5b6b7c', [2.4, 1.3, 1.8], [-4, 0.1, -7.5]);
      k.into([-4, 1, -7.5], () => { for (let i = 0; i < 6; i++) k.tube(i % 2 ? '#E4573D' : '#fff6e4', 0.9 - i * 0.07, 0.97 - i * 0.07, 0.9, [0, 0.45 + i * 0.9, 0]); k.tube('#33465a', 0.85, 0.85, 0.14, [0, 5.45, 0]); k.tube('#FFF0B8', 0.4, 0.4, 0.75, [0, 5.9, 0], undefined, { glow: 1.3 }); k.cone('#E4573D', 0.66, 0.6, [0, 6.55, 0]); k.halo('#fff0b0', 4.5, [0, 5.9, 0.8], 0.8);
        const b = k.into([0, 5.9, 0], () => both(s => k.put(k.geo('ray', () => new THREE.ConeGeometry(1.3, 12, 20, 1, true).translate(0, -6, 0)), '#FFF0B8', [0, 0, 0], 1, [0, 0, s * 1.57], { clear: 0.17, glow: 1 }))); k.move(t => { b.rotation.y = t * 0.6; }); });
      const boat = k.into([4, 0.25, -6.5], () => { k.ball('#E4573D', [1.1, 0.4, 0.45], [0, 0.1, 0]); k.box('#fff6e4', [1.9, 0.08, 0.7], [0, 0.34, 0]); k.tube('#7a5236', 0.04, 0.04, 2.6, [0, 1.6, 0]); k.put(k.geo('sail', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.15, 0); s.quadraticCurveTo(0.9, 1.2, 0, 2.2); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); }), '#fff6e4', [0.07, 0.6, 0]); }); k.move(t => { boat.rotation.z = Math.sin(t * 0.9) * 0.07; boat.position.y = 0.25 + Math.sin(t * 0.8) * 0.06; });
      both(s => { for (let i = 0; i < 3; i++) { k.tube('#6a5140', 0.15, 0.17, 1.2, [s * 2.7, 0.6, 0.6 - i * 1.7]); k.ring('#d9c29a', 0.17, 0.035, [s * 2.7, 0.95, 0.6 - i * 1.7], [1.57, 0, 0]); } });
      k.ring('#E4573D', 0.36, 0.12, [3.3, 0.45, -1.1], [0, -0.3, 0]); k.crate('#b08455', '#7f5a36', 0.7, -3.4, 0, -1.4, 0.3); k.lantern('#FFD27A', -3.4, 1.15, -1.4, 0.8);
      k.drift('snow', 20, ['#ffffff', '#cfe6ff']);
    },
  },
  'step_up-spark': {
    sky: ['#3b2a7a', '#e0609a', '#ffc078'], floor: ['tiles', '#8c5a8a', '#a87aa4', 1.7], night: true, veil: '#7a3a80', glow: ['#ffc078', '#ff8fd0', '#ffe2c0'], filling: 'star', disc: ['#ffe2a0', 3.5, 5.5, 2.3],
    build: k => {
      // A rooftop over the city at sundown.
      for (let i = 0; i < 9; i++) k.block(['#53306e', '#6b3a7c', '#472a66'][i % 3], '#FFD98A', -9 + i * 2.3 + k.rnd(-0.3, 0.3), -12 - (i % 3) * 1.4, k.rnd(1.5, 2.1), k.rnd(3.5, 7.4)); for (let i = 0; i < 6; i++) k.block('#3a2358', '#FFC46B', (i - 2.5) * 2.7, -8.6, 1.9, k.rnd(1.8, 3.4));
      k.soft('#7a4c80', [16, 0.9, 0.3], [0, 0.45, -4]); k.soft('#b98ab4', [16, 0.12, 0.42], [0, 0.95, -4]);
      k.into([-3.5, 0, -2.9], () => { for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box('#5b3d5e', [0.1, 1.2, 0.1], [u * 0.5, 0.6, v * 0.5]); k.tube('#c97a5c', 0.85, 0.85, 1.5, [0, 1.95, 0]); k.cone('#8c4a4a', 0.98, 0.6, [0, 3, 0]); for (const y of [1.45, 2.4]) k.ring('#8c4a4a', 0.86, 0.035, [0, y, 0], [1.57, 0, 0]); });
      k.into([3.6, 0, -3.2], () => { k.box('#4a2f58', [0.1, 3.4, 0.1], [-0.8, 1.7, 0]); k.box('#4a2f58', [0.1, 3.4, 0.1], [0.8, 1.7, 0]); k.soft('#2b1838', [2.3, 1.5, 0.16], [0, 3.6, 0]); k.star('#FFE28A', 0.5, [-0.5, 3.6, 0.16], undefined, { glow: 1.3 }); k.star('#FF8FD0', 0.3, [0.35, 3.8, 0.16], undefined, { glow: 1.3 }); k.star('#8FE6FF', 0.2, [0.75, 3.35, 0.16], undefined, { glow: 1.3 }); k.halo('#ff9ad0', 3.6, [0, 3.6, 0.3], 0.4); });
      k.garland(['#FFE2A0', '#FFC0A0'], 7.1, -2.4, true, 0.6);
      k.soft('#6FC28B', [1.1, 0.16, 0.5], [3, 0.5, -0.9], [0, -0.35, 0]); both(s => k.box('#4a2f58', [0.06, 0.46, 0.4], [3 + s * 0.4, 0.24, -0.9 + s * 0.14], [0, -0.35, 0])); k.tube('#d9825b', 0.28, 0.2, 0.42, [-2.6, 0.21, -1]); k.ball('#4fae74', 0.4, [-2.6, 0.7, -1]);
      const plane = k.into([0, 9.4, -15], () => { k.ball('#ffffff', [0.7, 0.14, 0.14], [0, 0, 0]); k.box('#ffffff', [0.24, 0.04, 1.2], [0, 0, 0]); k.ball('#FF5A5A', 0.06, [0, -0.1, 0.4], { glow: 1.5 }); }); k.move(t => { plane.position.x = ((t * 0.9) % 26) - 13; }); k.drift('fireflies', 20, ['#ffe9a0']);
    },
  },
  'step_up-shards': {
    sky: ['#3f9fd6', '#bfe3e0', '#ffe2a0'], floor: ['waves', '#eec07a', '#f6d296', 3], veil: '#fff0d0', glow: ['#fff0c0', '#ffe0a0', '#fff3d0'], filling: 'gem', disc: ['#fffbe0', 5.5, 12, 1.7],
    build: k => {
      // Stepped pyramids in the desert.
      const pyramid = (x: number, z: number, w: number, n: number) => { for (let i = 0; i < n; i++) k.box(i % 2 ? '#dca558' : '#e6b56b', [w * (1 - i / n), 0.72, w * (1 - i / n)], [x, 0.36 + i * 0.72, z], [0, 0.5, 0]); k.rock('#4FE0DC', 0.4, [x, n * 0.72 + 0.4, z], undefined, { glow: 0.7, rough: 0.1 }); k.halo('#9ff6f0', 2.6, [x, n * 0.72 + 0.4, z + 0.5], 0.6); };
      pyramid(-5, -12, 6.6, 9); pyramid(5.6, -14, 7.5, 7); pyramid(-3.6, -4.4, 2.4, 4);
      k.hill('#e2b068', 9, -10, 6, 1.5); k.hill('#e8ba74', -9, -9, 5, 1.3);
      const palm = (x: number, z: number, s: number) => k.into([x, 0, z], () => { for (let i = 0; i < 7; i++) k.tube('#9a6b40', 0.11, 0.14, 0.42, [Math.sin(i * 0.25) * 0.25, 0.2 + i * 0.4, 0], [0, 0, -0.1]); const top = k.into([0.28, 3, 0], () => { for (let i = 0; i < 8; i++) k.into([0, 0, 0], () => k.ball('#4f9e50', [0.72, 0.05, 0.2], [0.68, -0.14, 0]).rotation.set(0, 0, -0.35)).rotation.y = (i / 8) * TAU; for (let i = 0; i < 3; i++) k.ball('#7a5236', 0.12, [Math.cos(i * 2) * 0.16, -0.16, Math.sin(i * 2) * 0.16]); }); k.move(t => { top.rotation.z = Math.sin(t * 0.9 + x) * 0.05; }); }, s);
      palm(3.3, -2.4, 1.3); palm(4.4, -3.6, 1.6); palm(-4.5, -2.2, 1.2);
      k.into([3, 0, -0.3], () => { k.tube('#5fa35c', 0.19, 0.21, 1.2, [0, 0.6, 0]); k.ball('#5fa35c', 0.19, [0, 1.2, 0]); both(s => { k.tube('#5fa35c', 0.1, 0.1, 0.36, [s * 0.28, 0.6 + s * 0.12, 0], [0, 0, 1.57]); k.tube('#5fa35c', 0.1, 0.1, 0.4, [s * 0.44, 0.78 + s * 0.12, 0]); k.ball('#5fa35c', 0.1, [s * 0.44, 0.98 + s * 0.12, 0]); }); k.ball('#F59BB6', 0.1, [0, 1.42, 0]); });
      k.into([-2.9, 0, -0.6], () => { k.ball('#c97a4c', [0.34, 0.42, 0.34], [0, 0.4, 0]); k.tube('#c97a4c', 0.14, 0.2, 0.2, [0, 0.84, 0]); k.ring('#4FB0AE', 0.34, 0.04, [0, 0.44, 0], [1.57, 0, 0]); }); k.ball('#b5673d', [0.24, 0.3, 0.24], [-3.5, 0.28, -0.3]);
      k.drift('dust', 46, ['#fff0c8', '#ffe2a0']);
    },
  },
  'step_up-full': {
    sky: ['#050a24', '#14275a', '#3f5fb0'], floor: ['tiles', '#6f7c92', '#8b98ad', 2], night: true, veil: '#12224e', glow: ['#ffd46b', '#8fd0ff', '#e6f2ff'], filling: 'star', stars: true, disc: ['#f4efd8', -6, 11, 1.7],
    build: k => {
      // A launch pad, five stages to orbit.
      const r = k.into([3.9, 0.9, -5.6], () => {
        k.tube('#F4F3EE', 0.8, 0.8, 3.6, [0, 2.3, 0]); k.ball('#E4573D', [0.8, 1.6, 0.8], [0, 4.1, 0]); k.tube('#8C6BC8', 0.81, 0.81, 0.4, [0, 1.2, 0]); k.tube('#F7D65A', 0.81, 0.81, 0.16, [0, 3.5, 0]); k.ring('#8fa3b8', 0.34, 0.08, [0, 2.9, 0.76]); k.ball('#8FD0FF', [0.3, 0.3, 0.1], [0, 2.9, 0.77], { glow: 0.7 });
        for (let i = 0; i < 4; i++) k.into([0, 0, 0], () => k.soft('#E4573D', [0.7, 1.2, 0.12], [1, 0.9, 0], [0, 0, 0.25])).rotation.y = 0.5 + (i * Math.PI) / 2; k.tube('#33393f', 0.5, 0.66, 0.4, [0, 0.36, 0]); k.flame(0, -0.3, 0.3, 1.3); k.halo('#ff9a3c', 5, [0, -0.2, 0.9], 0.6);
      }); k.move(t => { r.position.x = 3.9 + Math.sin(t * 31) * 0.012; });
      k.into([-3.9, 0, -5.6], () => { both(s => both(u => k.box('#E4573D', [0.14, 7.5, 0.14], [s * 0.6, 3.75, u * 0.6]))); for (let i = 0; i < 6; i++) { k.box('#E4573D', [1.34, 0.12, 1.34], [0, 0.6 + i * 1.3, 0]); k.box('#F7D65A', [0.08, 1.75, 0.08], [0, 1.25 + i * 1.3, 0.6], [0, 0, i % 2 ? 0.75 : -0.75]); k.ball(i < 5 ? '#FFD46B' : '#FF5A5A', 0.1, [0.75, 0.6 + i * 1.3, 0.75], { glow: 1.4 }); } });
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; const c = k.ball('#dfe6f2', k.rnd(0.35, 0.75), [s * k.rnd(2.5, 5.6), k.rnd(0.05, 0.3), k.rnd(-5, -2.6)], { glow: 0.15 }); const y = c.position.y; k.move(t => { c.position.y = y + Math.sin(t * 0.9 + i) * 0.07; }); }
      const sat = k.into([-2.6, 7.9, -7], () => { k.soft('#c9d2de', [0.5, 0.5, 0.7], [0, 0, 0]); both(s => k.box('#3D63C9', [1, 0.5, 0.04], [s * 0.9, 0, 0], undefined, { metal: 0.3, rough: 0.3 })); k.tube('#F2BE2E', 0.24, 0.04, 0.2, [0, -0.4, 0]); }); k.move(t => { sat.rotation.set(0.3, t * 0.3, 0.3); });
      both(s => k.into([s * 2.9, 0, -0.9], () => { k.cone('#F2853A', 0.28, 0.75, [0, 0.42, 0]); k.soft('#F2853A', [0.66, 0.07, 0.66], [0, 0.04, 0]); k.tube('#ffffff', 0.13, 0.19, 0.16, [0, 0.44, 0]); })); k.drift('stars', 44, ['#ffffff', '#bcd8ff']);
    },
  },

  // ---- boxes ----
  'box-pure': {
    sky: ['#d9a05c', '#e6b878', '#f2d09a'], floor: ['planks', '#b9854f', '#94643a', 2.6], veil: '#f8e6c6', glow: ['#fff0c8', '#ffe0a8', '#fff3d6'], filling: 'die',
    build: k => {
      // An attic stacked with boxes.
      k.sheet('planks', '#c99a62', '#a87843', 40, 20, 3.4, [0, 10, -5.4]); both(s => k.box('#8c5f36', [0.36, 11, 0.5], [s * 3.4, 6.4, -4.9], [0, 0, s * 0.62])); k.box('#8c5f36', [14, 0.4, 0.5], [0, 7, -4.8]);
      k.ring('#fff6e0', 1.05, 0.15, [-0.1, 8.6, -5.1]); k.picture(2, 2, [-0.1, 8.6, -5.25], [64, 64], (x, w) => { x.fillStyle = '#bfe6f5'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, TAU); x.fill(); }, true);
      for (const [x, y, z, w, h, t] of [[-3, 0, -2.4, 1.4, 1.1, 0.15], [-3.1, 1.1, -2.4, 1.1, 0.85, -0.2], [-2.9, 1.95, -2.5, 0.8, 0.6, 0.3], [-4.4, 0, -3.2, 1.5, 1.5, -0.1], [-4.4, 1.5, -3.2, 1.2, 0.9, 0.2], [3.1, 0, -2.3, 1.5, 1.2, -0.2], [3, 1.2, -2.3, 1, 0.8, 0.2], [4.5, 0, -3.3, 1.5, 1.9, 0.1], [4.4, 1.9, -3.3, 1.1, 0.9, -0.3], [2.6, 0, -0.5, 0.7, 0.55, 0.4], [-2.6, 0, -0.3, 0.75, 0.5, -0.35]]) k.carton(x, y, z, w, h, t, ['#c99760', '#d3a56f', '#bd8a52'][Math.abs(Math.round(x * 3)) % 3]);
      // What was in them.
      k.into([-4.3, 2.4, -3.1], () => { k.ball('#b07a4a', [0.34, 0.38, 0.3], [0, 0.36, 0]); k.ball('#b07a4a', 0.28, [0, 0.9, 0]); both(s => { k.ball('#b07a4a', 0.1, [s * 0.2, 1.14, 0]); k.ball('#2b211d', 0.03, [s * 0.1, 0.95, 0.25]); k.ball('#b07a4a', [0.12, 0.2, 0.12], [s * 0.34, 0.46, 0.1]); }); k.ball('#e6c49a', [0.13, 0.1, 0.1], [0, 0.84, 0.22]); });
      k.ball('#E4573D', 0.36, [3, 2.36, -2.2]); k.ring('#fff6e4', 0.365, 0.03, [3, 2.36, -2.2], [0.5, 0, 0]); k.into([3.6, 0, -0.9], () => { k.ring('#3E7CC2', 0.46, 0.05, [0, 0.5, 0]); k.ring('#3E7CC2', 0.46, 0.05, [0.5, 0.5, -0.5]); });
      const bulb = k.into([2.3, 9, -2.4], () => { k.box('#3a2c26', [0.02, 3, 0.02], [0, -1.5, 0]); k.ball('#FFE9A8', 0.2, [0, -3.15, 0], { glow: 1.3 }); k.halo('#ffe2a0', 2.8, [0, -3.15, 0.1], 0.7); }); k.move(t => { bulb.rotation.z = Math.sin(t * 0.9) * 0.08; });
      k.drift('dust', 70, ['#fff3d0', '#ffffff']);
    },
  },
  'box-batch': {
    sky: ['#f7e0a8', '#fbeac0', '#fff3d8'], floor: ['checks', '#fff6e4', '#8cc977', 1.4], veil: '#fdf3d8', glow: ['#ffffff', '#fff0c0', '#fffbe8'], filling: 'cone',
    build: k => {
      // A toy shop.
      k.wall('stripes', '#fdf0c8', '#fbe5aa', 1.7, '#6FB552', -4.2);
      const fill = (x: number, y: number, z: number, i: number) => { const c = RAINBOW[(i * 3) % 7]; const n = i % 5;
        if (n === 0) k.soft(c, [0.34, 0.34, 0.34], [x, y + 0.18, z]); if (n === 1) { k.ball(c, 0.19, [x, y + 0.19, z]); } if (n === 2) { k.tube(c, 0.13, 0.17, 0.34, [x, y + 0.17, z]); k.ball('#fff1d8', 0.13, [x, y + 0.44, z]); } if (n === 3) { k.soft(c, [0.4, 0.17, 0.22], [x, y + 0.17, z]); k.soft(c, [0.2, 0.15, 0.2], [x, y + 0.3, z]); both(s => k.tube('#2b211d', 0.07, 0.07, 0.25, [x + s * 0.12, y + 0.07, z], [1.57, 0, 0], undefined, 12)); } if (n === 4) { for (let j = 0; j < 4; j++) k.ring(RAINBOW[(i + j * 2) % 7], 0.18 - j * 0.035, 0.045, [x, y + 0.05 + j * 0.085, z], [1.57, 0, 0]); } };
      k.shelf('#b8814e', -3.4, -3.6, 2.9, 5, 1, fill); k.shelf('#b8814e', 3.4, -3.6, 2.9, 5, 1, fill);
      both(s => { for (let i = 0; i < 7; i++) k.soft(i % 2 ? '#fff6e4' : '#6FB552', [0.46, 0.1, 1.1], [s * 3.4 - 1.38 + i * 0.46, 5.75, -3.2], [0.5, 0, 0], undefined, 0.04); });
      const train = k.into([0, 6.75, -3.9], () => { ['#E4573D', '#F7C93E', '#62B4E6', '#6FB552'].forEach((c, i) => { k.soft(c, [0.7, 0.42, 0.42], [-i * 0.85, 0.34, 0]); both(s => k.tube('#2b211d', 0.1, 0.1, 0.5, [-i * 0.85 + s * 0.2, 0.1, 0], [1.57, 0, 0], undefined, 14)); }); k.tube('#2b211d', 0.07, 0.07, 0.24, [0.2, 0.65, 0]); }); k.box('#b8814e', [16, 0.08, 0.6], [0, 6.75, -3.9]); k.move(t => { train.position.x = ((t * 1.1) % 15) - 6; });
      const horse = k.into([-2.9, 0, -0.9], () => { both(s => k.ring('#b8814e', 0.9, 0.045, [0, 0.93, s * 0.2], [0, 0, Math.PI * 1.22], undefined, Math.PI * 0.56)); k.ball('#fff6e4', [0.46, 0.26, 0.24], [0, 0.72, 0]); k.ball('#fff6e4', [0.15, 0.32, 0.14], [0.42, 1, 0]).rotation.z = -0.4; k.ball('#fff6e4', [0.24, 0.13, 0.12], [0.62, 1.22, 0]); k.ball('#E4573D', [0.2, 0.08, 0.26], [-0.04, 0.95, 0]); both(s => both(u => k.tube('#fff6e4', 0.05, 0.05, 0.55, [s * 0.28, 0.36, u * 0.15]))); k.ball('#E4573D', [0.08, 0.3, 0.06], [0.28, 1.08, 0]); }); k.move(t => { horse.rotation.z = Math.sin(t * 1.5) * 0.12; });
      for (let i = 0; i < 6; i++) { const [x, y] = [[0, 0], [0.5, 0], [1, 0], [0.25, 0.48], [0.75, 0.48], [0.5, 0.96]][i]; k.soft(RAINBOW[i], [0.46, 0.46, 0.46], [2.5 + x, y + 0.23, -1], [0, 0.1 - i * 0.05, 0]); } k.drift('dust', 16, ['#ffffff']);
    },
  },
  'box-pity': {
    sky: ['#7db7dc', '#c3e0ea', '#f6ead0'], floor: ['tiles', '#a9b3ba', '#8e9aa3', 2.4], veil: '#e2f0f5', glow: ['#ffffff', '#ffe9c0', '#ffffff'], filling: 'ring', disc: ['#fff8dc', -5, 12, 1.3],
    build: k => {
      // A container port.
      k.sheet('waves', '#3f88b8', '#5ca3cc', 50, 12, 3, [0, 0.02, -14], [-Math.PI / 2, 0, 0], 0.3);
      const box = (x: number, y: number, z: number, c: string, w = 2.6) => { k.box(c, [w, 1.15, 1.2], [x, y + 0.58, z]); for (let i = 0; i < 9; i++) k.box(c, [0.1, 1.02, 0.08], [x - w / 2 + 0.2 + (i * (w - 0.4)) / 8, y + 0.58, z + 0.62]); for (const v of [0.05, 1.11]) k.box('#33424e', [w + 0.03, 0.08, 1.24], [x, y + v, z]); };
      box(-3.4, 0, -3, '#E4573D'); box(-3.2, 1.17, -3.1, '#4B93D1'); box(-3.6, 2.34, -3, '#F4C534'); box(-4.2, 3.51, -3, '#5FAE55'); box(3.5, 0, -3.2, '#4B93D1'); box(3.7, 1.17, -3.1, '#F2853A'); box(3.4, 2.34, -3.2, '#8C6BC8'); box(-5.5, 0, -5.4, '#5FAE55'); box(5.8, 0, -5.4, '#E4573D'); box(5.7, 1.17, -5.4, '#F4C534');
      // The crane that never stops.
      k.into([0, 0, -7], () => { both(s => k.box('#F4C534', [0.34, 8.6, 0.34], [s * 5.2, 4.3, 0])); k.box('#F4C534', [13, 0.5, 0.5], [0, 8.5, 0]); for (let i = -6; i <= 6; i++) k.box('#c99a1e', [0.08, 0.72, 0.06], [i, 8.5, 0.26], [0, 0, i % 2 ? 0.7 : -0.7]); });
      const load = k.into([0, 8.3, -6.6], () => { k.soft('#33424e', [0.9, 0.3, 0.6], [0, 0, 0]); both(s => k.box('#33424e', [0.03, 2, 0.03], [s * 0.8, -1, 0], [0, 0, s * 0.18])); box(0, -3.1, 0, '#EE7FA0', 2); }); k.move(t => { load.position.x = Math.sin(t * 0.3) * 3.6; load.rotation.z = Math.cos(t * 0.3) * 0.04; });
      const ship = k.into([-3, 0, -17], () => { k.box('#C23A2D', [9, 1.6, 2], [0, 0.8, 0]); k.box('#fff6e4', [1.5, 2.4, 1.6], [-3.4, 2.6, 0]); for (let i = 0; i < 8; i++) k.box(RAINBOW[i % 7], [1.2, 0.8, 1.6], [-1.6 + (i % 4) * 1.4, 2 + Math.floor(i / 4) * 0.85, 0]); }); k.move(t => { ship.position.x = -3 + Math.sin(t * 0.07) * 4; });
      both(s => { k.cone('#F2853A', 0.26, 0.7, [s * 2.7, 0.38, -0.6]); k.tube('#ffffff', 0.12, 0.18, 0.14, [s * 2.7, 0.42, -0.6]); k.soft('#F2853A', [0.6, 0.07, 0.6], [s * 2.7, 0.04, -0.6]); }); k.tube('#33424e', 0.22, 0.28, 0.6, [3.7, 0.3, -0.8]); k.tube('#33424e', 0.32, 0.32, 0.12, [3.7, 0.64, -0.8]);
      for (let i = 0; i < 3; i++) { const g = k.into([0, 0, 0], () => both(s => k.box('#ffffff', [0.5, 0.05, 0.14], [s * 0.22, 0, 0], [0, 0, s * 0.3]))); k.move(t => { g.position.set(Math.sin(t * 0.25 + i * 2) * 5, 6.7 + i * 0.8 + Math.sin(t + i) * 0.2, -5); g.scale.y = 1 + Math.sin(t * 5 + i) * 0.9; }); }
    },
  },
  'box-shards': {
    sky: ['#1c1210', '#45251a', '#a84a1c'], floor: ['bricks', '#5b4a42', '#3e312b', 1.9], night: true, veil: '#3a2119', glow: ['#ff8f3c', '#ffc46a', '#ffdca0'], filling: 'gem',
    build: k => {
      // A smithy, where broken things are made whole.
      k.sheet('bricks', '#6a4a3c', '#4a3128', 40, 20, 2.2, [0, 10, -5]);
      k.into([-3.5, 0, -3.6], () => { k.soft('#7d6456', [2.6, 2.2, 1.9], [0, 1.1, 0]); k.box('#5f4a3e', [1.5, 6, 1.2], [0, 5, -0.2]); k.cone('#7d6456', 1.7, 1.4, [0, 2.8, 0], [0, 0.785, 0], undefined, 4); k.box('#FF8A2B', [1.5, 1, 0.1], [0, 1.2, 0.95], undefined, { glow: 1.2 }); for (const x of [-0.45, 0, 0.45]) k.flame(x, 0.8, 1.1, 1.1); k.halo('#ff8a3c', 5, [0, 1.3, 1.5], 0.7); });
      k.into([2.9, 0, -1.3], () => { k.tube('#7a5236', 0.42, 0.48, 0.7, [0, 0.35, 0]); k.soft('#58626c', [0.5, 0.3, 0.4], [0, 0.84, 0], undefined, { metal: 0.7, rough: 0.35 }); k.soft('#6b7680', [1.1, 0.24, 0.46], [0, 1.08, 0], undefined, { metal: 0.7, rough: 0.35 }); k.cone('#6b7680', 0.2, 0.5, [-0.76, 1.09, 0], [0, 0, 1.57], { metal: 0.7, rough: 0.35 }); k.rock('#FFB12E', 0.17, [0.1, 1.33, 0], undefined, { glow: 1 }); });
      const hammer = k.into([3.75, 1.3, -1.2], () => { k.tube('#a9713f', 0.05, 0.06, 1, [-0.45, 0.1, 0], [0, 0, 1.45]); k.soft('#8a949e', [0.26, 0.5, 0.28], [-0.95, 0.16, 0], undefined, { metal: 0.7, rough: 0.3 }); }); k.move(t => { const u = (t * 0.7) % 1; hammer.rotation.z = u < 0.7 ? -1 * Math.sin((u / 0.7) * 1.57) : -1 + ((u - 0.7) / 0.3) ** 2; });
      k.box('#8a5a34', [3.4, 0.14, 0.3], [3.5, 4.5, -4.7]); for (let i = 0; i < 5; i++) { const x = 2.2 + i * 0.66; k.box('#3a2c26', [0.03, 0.3, 0.03], [x, 4.3, -4.6]); if (i % 2) k.ring('#9aa5ae', 0.24, 0.05, [x, 3.9, -4.55], undefined, { metal: 0.7, rough: 0.3 }); else { k.box('#c3ccd4', [0.14, 1.1, 0.04], [x, 3.55, -4.55], undefined, { metal: 0.8, rough: 0.25 }); k.box('#F2BE2E', [0.38, 0.08, 0.08], [x, 4.1, -4.55]); } }
      k.crate('#9a6b40', '#6a4626', 0.95, 4.2, 0, -3, 0.2); for (let i = 0; i < 9; i++) k.rock(i % 3 ? '#FFC44A' : '#4FE0DC', 0.17, [3.95 + (i % 3) * 0.25, 1, -3.2 + Math.floor(i / 3) * 0.24], [i, i, 0], { glow: 0.5 }); k.tube('#7a5236', 0.4, 0.34, 0.75, [-2.6, 0.38, -0.8]); k.tube('#4f9ac0', 0.35, 0.35, 0.03, [-2.6, 0.74, -0.8], undefined, { rough: 0.05 });
      k.drift('embers', 80, ['#ffb24a', '#ff7a3c', '#ffe09a']);
    },
  },

  // ---- preview ----
  'preview-pure': {
    sky: ['#0b1a2e', '#16365a', '#2d6c8c'], floor: ['tiles', '#274a63', '#3c6a86', 1.8], night: true, veil: '#163a58', glow: ['#5fe0ff', '#9fb8ff', '#c8f4ff'], filling: 'egg',
    build: k => {
      // The big tank at the aquarium.
      k.box('#123', [14, 0.9, 0.9], [0, 0.45, -4.4]); k.box('#112233', [14, 0.8, 0.9], [0, 8.1, -4.4]); for (let i = -2; i <= 2; i++) k.box('#1d3a52', [0.2, 7.6, 0.5], [i * 3.1, 4.3, -4.2]);
      k.picture(24, 13, [0, 5, -9], [512, 256], (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7af0ff'); g.addColorStop(0.45, '#2a9ad0'); g.addColorStop(1, '#0d3d78'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffff22'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 62, 0); x.lineTo(i * 62 + 26, 0); x.lineTo(i * 62 - 34, h); x.lineTo(i * 62 - 84, h); x.fill(); } });
      const jelly = (x: number, y: number, z: number, s: number, c: string, p: number) => { const g = k.into([x, y, z], () => { k.put(k.geo('bell', () => new THREE.SphereGeometry(0.6, 24, 12, 0, TAU, 0, 1.7)), c, [0, 0, 0], 1, undefined, { glow: 0.6, clear: 0.75 }); for (let i = 0; i < 7; i++) k.ball(c, [0.03, 0.55, 0.03], [Math.cos(i * 0.9) * 0.36, -0.6 - (i % 3) * 0.12, Math.sin(i * 0.9) * 0.36], { glow: 0.5 }); k.halo(c, 2.6, [0, 0, 0.3], 0.4); }, s); k.move(t => { const u = Math.sin(t * 1.3 + p); g.scale.set(s * (1 + u * 0.1), s * (1 - u * 0.12), s * (1 + u * 0.1)); g.position.y = y + Math.sin(t * 0.4 + p) * 0.6; }); };
      jelly(-3.3, 4.6, -5.6, 1, '#FF9CD0', 0); jelly(3.2, 5.6, -5.8, 1.2, '#B9A2FF', 1.5); jelly(4.8, 3.2, -6.5, 0.8, '#8FF0FF', 3); jelly(-5, 6.6, -6.6, 0.9, '#8FF0FF', 4); jelly(-2.2, 7, -7, 0.6, '#FFD0A0', 5);
      const whale = k.into([0, 6.4, -8], () => { k.ball('#3f6fa0', [2, 0.9, 0.8], [0, 0, 0]); k.ball('#dfeef6', [1.7, 0.6, 0.7], [0.15, -0.3, 0.08]); k.cone('#3f6fa0', 0.45, 1.5, [-2.3, 0.15, 0], [0, 0, 1.4]); both(s => k.ball('#3f6fa0', [0.5, 0.1, 0.24], [-3, 0.4, s * 0.3])); k.ball('#16222e', 0.07, [1.35, 0, 0.66]); k.ball('#335f8c', [0.24, 0.5, 0.1], [0.4, -0.7, 0.7]).rotation.z = 0.6; }); k.move(t => { const a = t * 0.14; whale.position.x = Math.sin(a) * 6.5; whale.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; whale.position.y = 6.5 + Math.sin(t * 0.5) * 0.3; });
      // Visitors' rail, and a penguin who got out.
      both(s => { k.tube('#9fb4c2', 0.05, 0.05, 1, [s * 2.2, 0.5, -2.6]); k.tube('#9fb4c2', 0.05, 0.05, 1, [s * 4.6, 0.5, -2.6]); k.tube('#9fb4c2', 0.045, 0.045, 3.2, [s * 3.6, 1, -2.6], [0, 0, 1.57]); });
      const pen = k.into([2.9, 0, -0.7], () => { k.ball('#20303f', [0.36, 0.5, 0.32], [0, 0.52, 0]); k.ball('#ffffff', [0.26, 0.4, 0.2], [0, 0.48, 0.16]); k.ball('#20303f', 0.27, [0, 1.06, 0]); k.ball('#ffffff', [0.17, 0.15, 0.1], [0, 1.03, 0.2]); both(s => { k.ball('#16222e', 0.03, [s * 0.09, 1.09, 0.27]); k.ball('#20303f', [0.07, 0.28, 0.14], [s * 0.37, 0.58, 0]); k.ball('#F7A541', [0.12, 0.05, 0.17], [s * 0.14, 0.05, 0.12]); }); k.cone('#F7A541', 0.05, 0.14, [0, 1.01, 0.34], [1.57, 0, 0]); }); pen.rotation.y = -0.4; k.move(t => { pen.rotation.z = Math.sin(t * 2.2) * 0.09; }); k.soft('#F7D65A', [0.5, 0.5, 0.06], [-2.9, 1.1, -1], [-0.5, 0.3, 0]); k.tube('#9fb4c2', 0.04, 0.05, 1, [-2.9, 0.5, -1.05]);
      k.drift('bubbles', 26, ['#ffffff', '#bff6ff']);
    },
  },
  'preview-batch': {
    sky: ['#8c5a3a', '#c98a5a', '#f0c08a'], floor: ['checks', '#fbeed6', '#c97f5a', 1.3], veil: '#fff0da', glow: ['#ffe9b8', '#ffd9a0', '#fff3d6'], filling: 'ring',
    build: k => {
      // A bakery with the day's trays on show.
      k.wall('tiles', '#fff6e6', '#ecd9ba', 1.1, '#8a5a3a', -4.4);
      const loaf = (x: number, y: number, z: number, i: number) => { const n = i % 4; if (n === 0) { k.ring(['#F59BB6', '#8a5a3a', '#FFF3DC'][i % 3], 0.15, 0.085, [x, y + 0.1, z], [1.3, 0, 0]); } if (n === 1) { k.ball('#d99a52', [0.24, 0.16, 0.17], [x, y + 0.13, z]); for (let j = -1; j < 2; j++) k.box('#f7dca8', [0.03, 0.02, 0.2], [x + j * 0.1, y + 0.28, z], [0, 0.4, 0]); } if (n === 2) { k.tube('#c9814a', 0.14, 0.1, 0.16, [x, y + 0.08, z]); k.ball('#F7C6D6', [0.17, 0.14, 0.17], [x, y + 0.22, z]); k.ball('#E4405A', 0.055, [x, y + 0.38, z]); } if (n === 3) { for (let j = 0; j < 5; j++) k.ball('#dca25a', [0.085, 0.1 - Math.abs(j - 2) * 0.018, 0.1], [x - 0.2 + j * 0.1, y + 0.1, z + Math.abs(j - 2) * 0.03]); } };
      k.shelf('#a06c42', -3.5, -3.8, 3, 4, 1.05, loaf); k.shelf('#a06c42', 3.5, -3.8, 3, 4, 1.05, loaf);
      for (let i = 0; i < 20; i++) k.soft(i % 2 ? '#fff6e6' : '#D9604C', [0.62, 0.1, 1.5], [-5.9 + i * 0.62, 6.4, -3.6], [0.5, 0, 0], undefined, 0.04);
      for (const x of [-3, 0, 3]) { const g = k.into([x, 9.4, -2.6], () => { k.box('#3a2c26', [0.03, 1.8, 0.03], [0, -0.9, 0]); k.cone('#D9604C', 0.55, 0.45, [0, -1.95, 0]); k.ball('#FFF0C0', 0.18, [0, -2.15, 0], { glow: 1.3 }); k.halo('#ffe2a0', 2.6, [0, -2.2, 0.2], 0.5); }); k.move(t => { g.rotation.z = Math.sin(t * 0.7 + x) * 0.03; }); }
      k.into([-3.1, 0, -1.3], () => { k.soft('#8a5a3a', [1.6, 1, 0.9], [0, 0.5, 0]); k.soft('#fff6e6', [1.75, 0.1, 1.02], [0, 1.05, 0]); k.tube('#ffffff', 0.5, 0.2, 0.08, [0, 1.36, 0]); k.tube('#ffffff', 0.05, 0.2, 0.26, [0, 1.2, 0]); k.tube('#FFF3DC', 0.38, 0.38, 0.34, [0, 1.57, 0]); k.tube('#F59BB6', 0.39, 0.39, 0.1, [0, 1.72, 0]); for (let i = 0; i < 6; i++) k.ball('#E4405A', 0.075, [Math.cos(i * 1.05) * 0.27, 1.83, Math.sin(i * 1.05) * 0.27]); });
      k.into([3, 0, -1.2], () => { k.tube('#c99a5e', 0.42, 0.34, 0.7, [0, 0.35, 0], undefined, undefined, 12); for (let i = 0; i < 6; i++) k.ball('#d99a52', [0.09, 0.75, 0.09], [Math.cos(i) * 0.2, 0.95, Math.sin(i) * 0.2]).rotation.set(Math.sin(i) * 0.25, 0, -Math.cos(i) * 0.25); });
      // Steam.
      for (let i = 0; i < 6; i++) { const m = k.ball('#ffffff', 0.16, [0, 0, 0], { clear: 0.3, glow: 0.3 }); k.move(t => { const u = (t * 0.3 + i / 6) % 1; m.position.set(-3.1 + Math.sin(u * 6 + i) * 0.14, 2 + u * 1.8, -1.2); m.scale.setScalar(0.18 * Math.sin(u * Math.PI) + 0.001); }); } k.drift('dust', 30, ['#ffffff', '#fff0d0']);
    },
  },
  'preview-pity': {
    sky: ['#0c1240', '#2b3a8c', '#8f6fc4'], floor: ['diamonds', '#2c346e', '#3c4788', 1.5], night: true, veil: '#1f2866', glow: ['#ffd98a', '#8fa8ff', '#fff0c8'], filling: 'pearl', stars: true,
    build: k => {
      // An observatory: you can see what is coming.
      both(s => k.ring('#3a447f', 9.5, 0.5, [0, 0, -5.5 - (s + 1) * 0.4], undefined, undefined, Math.PI)); for (let i = 1; i < 6; i++) k.box('#3a447f', [0.16, 3.4, 0.3], [Math.cos((i / 6) * Math.PI) * 8.2, Math.sin((i / 6) * Math.PI) * 8.2, -5.6], [0, 0, (i / 6) * Math.PI - 1.57]);
      const sky: V3[] = [[-5, 9, -15], [-3.4, 10.4, -15], [-1.5, 9.6, -15], [-0.4, 11, -15], [2, 10.8, -15], [3.6, 9.2, -15], [5.4, 10, -15], [4.4, 7.4, -15]]; sky.forEach((p, i) => { k.star('#FFF0C0', i % 3 ? 0.16 : 0.26, p, undefined, { glow: 1.4 }); k.halo('#ffe9a8', 1.4, p, 0.5); if (i) { const q = sky[i - 1]; k.box('#aab6ff', [Math.hypot(p[0] - q[0], p[1] - q[1]), 0.035, 0.02], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -15.1], [0, 0, Math.atan2(p[1] - q[1], p[0] - q[0])], { glow: 0.7 }); } });
      const scope = k.into([-3.5, 2.5, -3], () => { k.tube('#F4F3EE', 0.5, 0.42, 2.6, [0, 0.5, 0]); k.tube('#F2BE2E', 0.54, 0.54, 0.2, [0, 1.75, 0], undefined, { metal: 0.6, rough: 0.3 }); k.tube('#F2BE2E', 0.45, 0.45, 0.16, [0, -0.7, 0], undefined, { metal: 0.6, rough: 0.3 }); k.tube('#33395c', 0.16, 0.16, 0.6, [0, -1, 0]); }); scope.rotation.z = -0.6; k.move(t => { scope.rotation.z = -0.6 + Math.sin(t * 0.25) * 0.16; }); for (const a of [0, 2.1, 4.2]) k.tube('#a9713f', 0.07, 0.09, 2.5, [-3.5 + Math.cos(a) * 0.5, 1.15, -3 + Math.sin(a) * 0.5], [Math.sin(a) * -0.4, 0, Math.cos(a) * 0.4]);
      k.into([3.5, 2.7, -3], () => { k.ball('#F7C93E', 0.42, [0, 0, 0], { glow: 0.9 }); k.halo('#ffe08a', 2.4, [0, 0, 0.2], 0.6); [[0.85, 0.12, '#F2695C'], [1.25, 0.18, '#62B4E6'], [1.7, 0.15, '#6FC28B']].forEach(([r, s, c], i) => { k.ring('#F2BE2E', r as number, 0.018, [0, 0, 0], [1.35, 0.1 * i, 0], { metal: 0.7, rough: 0.3 }); const p = k.ball(c as string, s as number, [0, 0, 0]); k.move(t => { const a = t * (0.9 - i * 0.22) + i * 2; p.position.set(Math.cos(a) * (r as number), Math.sin(a) * (r as number) * 0.22, Math.sin(a) * (r as number) * 0.95); }); }); k.tube('#F2BE2E', 0.05, 0.05, 2.2, [0, -1.5, 0], undefined, { metal: 0.6, rough: 0.3 }); k.tube('#5a3d26', 0.5, 0.6, 0.2, [0, -2.6, 0]); });
      for (let i = 0; i < 6; i++) k.soft(RAINBOW[i], [0.9 - (i % 3) * 0.1, 0.16, 0.6], [2.7, 0.08 + i * 0.165, -0.7], [0, i * 0.25 - 0.5, 0], undefined, 0.03); k.ball('#4B93D1', 0.4, [-2.8, 0.75, -0.8]); k.ring('#F2BE2E', 0.48, 0.03, [-2.8, 0.75, -0.8], [0, 0.4, 0], { metal: 0.6, rough: 0.3 }); k.tube('#a9713f', 0.1, 0.3, 0.28, [-2.8, 0.14, -0.8]); k.drift('stars', 50, ['#ffffff', '#ffe9b0']);
    },
  },
  'preview-spark': {
    sky: ['#f7a8c0', '#fbc8c8', '#ffe9d0'], floor: ['checks', '#ffffff', '#7fd0c4', 1.25], veil: '#fff0f0', glow: ['#ffffff', '#ffd6e4', '#fff6fa'], filling: 'heart',
    build: k => {
      // An ice-cream parlour.
      k.wall('stripes', '#ffd3de', '#ffe6ec', 1.3, '#4fb5a8', -4.4);
      k.picture(6, 1.5, [0, 7.7, -4.25], [512, 128], (x, w, h) => { x.fillStyle = '#4fb5a8'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 56); x.fill(); x.fillStyle = '#fff6e4'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(44 + i * 53, h / 2, i % 2 ? 11 : 19, 0, TAU); x.fill(); } }, true);
      const cone = (x: number, y: number, z: number, s: number, c: string[]) => k.into([x, y, z], () => { k.cone('#dca25a', 0.42, 1.3, [0, 0.65, 0], [Math.PI, 0, 0]); k.ring('#c98a45', 0.4, 0.06, [0, 1.28, 0], [1.57, 0, 0]); c.forEach((v, i) => k.ball(v, 0.45 - i * 0.05, [0, 1.55 + i * 0.52, 0], { rough: 0.5 })); k.ball('#E4405A', 0.13, [0, 1.5 + c.length * 0.5, 0], { rough: 0.15 }); k.box('#b06f35', [0.1, 0.8, 0.1], [0.26, 1.9 + c.length * 0.3, 0], [0, 0, -0.35]); }, s);
      const a = cone(-3.4, 1.1, -3, 1.25, ['#F59BB6', '#FFF3D0', '#9fdcc8']), b = cone(3.5, 1.1, -3, 1.25, ['#A9784A', '#F7D65A', '#F2695C']); both(s => k.tube('#ffffff', 0.5, 0.7, 1.3, [s * 3.45, 0.65, -3])); k.move(t => { a.rotation.y = t * 0.5; b.rotation.y = -t * 0.5; });
      both(s => k.into([s * 3, 0, -0.9], () => { k.tube('#dfe3e6', 0.06, 0.06, 0.9, [0, 0.45, 0], undefined, { metal: 0.8, rough: 0.2 }); k.tube('#dfe3e6', 0.34, 0.38, 0.06, [0, 0.03, 0], undefined, { metal: 0.8, rough: 0.2 }); k.tube(s < 0 ? '#E4405A' : '#4fb5a8', 0.4, 0.38, 0.18, [0, 0.96, 0], undefined, { rough: 0.3 }); }));
      k.into([3, 1.06, -0.9], () => { k.tube('#ffffff', 0.2, 0.1, 0.5, [0, 0.3, 0], undefined, { clear: 0.55 }); k.tube('#F59BB6', 0.17, 0.1, 0.4, [0, 0.27, 0]); k.ball('#ffffff', [0.2, 0.15, 0.2], [0, 0.56, 0]); k.ball('#E4405A', 0.07, [0, 0.74, 0]); k.tube('#E4405A', 0.02, 0.02, 0.6, [0.1, 0.72, 0], [0, 0, -0.25]); });
      for (let i = 0; i < 7; i++) { const x = -4.5 + i * 1.5; if (Math.abs(x) < 0.5) continue; const m = k.into([x, 6.6 + (i % 2) * 0.35, -2.8], () => { k.box('#ffffff', [0.015, 2.4, 0.015], [0, 1.2, 0]); k.ball(RAINBOW[i], 0.3, [0, 0, 0], { rough: 0.3 }); }); k.move(t => { m.rotation.z = Math.sin(t * 0.9 + i) * 0.05; }); } k.drift('confetti', 26, ['#F2695C', '#F7D65A', '#4fb5a8', '#ffffff', '#F59BB6']);
    },
  },
  'preview-shards': {
    sky: ['#3a2a24', '#6a4a3c', '#b08a68'], floor: ['diamonds', '#e9dcc6', '#cdb898', 1.6], veil: '#f2e6d2', glow: ['#fff3d0', '#ffe0a8', '#fff6e0'], filling: 'egg',
    build: k => {
      // A museum of old bones and broken pots.
      k.wall('scales', '#8c4a3c', '#7f4235', 1.8, '#e6d3b0', -5);
      const frame = (x: number, y: number, w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) => { k.soft('#D9A93A', [w + 0.3, h + 0.3, 0.12], [x, y, -4.9], undefined, { metal: 0.5, rough: 0.35 }, 0.05); k.picture(w, h, [x, y, -4.82], [256, Math.round((256 * h) / w)], draw); };
      frame(-3.4, 5.9, 2.2, 1.6, (x, w, h) => { x.fillStyle = '#8fc4d8'; x.fillRect(0, 0, w, h); x.fillStyle = '#F7D65A'; x.beginPath(); x.arc(w * 0.7, h * 0.35, 24, 0, TAU); x.fill(); x.fillStyle = '#5a8f5a'; x.beginPath(); x.ellipse(w * 0.3, h * 1.1, w * 0.5, h * 0.6, 0, 0, TAU); x.fill(); x.fillStyle = '#7fb06a'; x.beginPath(); x.ellipse(w * 0.85, h * 1.15, w * 0.5, h * 0.5, 0, 0, TAU); x.fill(); });
      frame(3.5, 6, 1.7, 2, (x, w, h) => { x.fillStyle = '#3d2c4a'; x.fillRect(0, 0, w, h); x.fillStyle = '#F2A23A'; x.beginPath(); x.ellipse(w / 2, h * 0.62, w * 0.26, h * 0.27, 0, 0, TAU); x.fill(); x.fillRect(w * 0.42, h * 0.24, w * 0.16, h * 0.16); x.fillStyle = '#E4573D'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(w / 2 + Math.cos(i * 1.26) * 32, h * 0.19 + Math.sin(i * 1.26) * 32, 20, 0, TAU); x.fill(); } });
      // The dinosaur.
      const d = k.into([3.9, 0.3, -3.2], () => { const B = '#f4e9d0'; for (let i = 0; i < 9; i++) { const a = (i / 8) * 1.9 - 0.4; k.ball(B, 0.15, [1.1 - i * 0.28, 1.6 + Math.sin(a) * 0.5, 0]); if (i > 1 && i < 7) both(s => k.ring(B, 0.4, 0.035, [1.1 - i * 0.28, 1.25 + Math.sin(a) * 0.45, s * 0.02], [0, 1.57, 0.5], undefined, 5)); } for (let i = 0; i < 5; i++) k.ball(B, 0.13, [-1.25 - i * 0.1, 1.95 + i * 0.3, 0]); k.soft(B, [0.85, 0.36, 0.36], [-1.95, 3.45, 0], [0, 0, 0.1]); k.soft(B, [0.7, 0.13, 0.3], [-1.92, 3.12, 0], [0, 0, 0.28]); k.ball('#3a2a24', 0.07, [-1.8, 3.52, 0.17]); for (let i = 0; i < 5; i++) k.cone('#ffffff', 0.035, 0.13, [-2.3 + i * 0.14, 3.24, 0.14], [Math.PI, 0, 0]); both(s => { k.tube(B, 0.08, 0.07, 1.2, [-0.1, 0.72, s * 0.3], [0, 0, 0.12]); k.soft(B, [0.44, 0.1, 0.24], [-0.2, 0.1, s * 0.3]); k.tube(B, 0.04, 0.04, 0.4, [-1.05, 1.5, s * 0.24], [0, 0, 0.6]); }); for (let i = 0; i < 7; i++) k.ball(B, 0.11 - i * 0.01, [1.3 + i * 0.17, 1.35 - i * 0.1, 0]); }); k.soft('#5a3d30', [4.2, 0.3, 1.5], [3.9, 0.15, -3.2]); k.move(t => { d.rotation.y = 0.12 + Math.sin(t * 0.4) * 0.05; });
      const plinth = (x: number, z: number, f: () => void) => k.into([x, 0, z], () => { k.soft('#f2e9da', [0.9, 1.2, 0.9], [0, 0.6, 0]); k.into([0, 1.2, 0], f); k.box('#dff4f6', [0.84, 1.1, 0.84], [0, 1.78, 0], undefined, { clear: 0.18, rough: 0.05 }); });
      plinth(-2.9, -1.9, () => { k.ball('#c9694a', [0.28, 0.34, 0.28], [0, 0.34, 0]); k.tube('#c9694a', 0.13, 0.18, 0.24, [0, 0.74, 0]); k.ring('#2b211d', 0.285, 0.022, [0, 0.36, 0], [1.57, 0, 0]); both(s => k.ring('#c9694a', 0.12, 0.03, [s * 0.26, 0.6, 0])); }); plinth(-4.2, -2.7, () => { k.rock('#4FE0DC', [0.26, 0.4, 0.26], [0, 0.45, 0], undefined, { glow: 0.5, rough: 0.1 }); }); plinth(2.6, -0.7, () => { k.ring('#F2BE2E', 0.25, 0.07, [0, 0.16, 0], [1.57, 0, 0], { metal: 0.7, rough: 0.25 }); for (let i = 0; i < 6; i++) k.cone('#F2BE2E', 0.07, 0.34, [Math.cos(i * 1.05) * 0.25, 0.36, Math.sin(i * 1.05) * 0.25], undefined, { metal: 0.7, rough: 0.25 }); });
      both(s => { k.column('#f2e9da', s * 5.4, -4.2, 8, 0.45); k.tube('#D9A93A', 0.05, 0.05, 1, [s * 2, 0.5, -1.6], undefined, { metal: 0.6, rough: 0.3 }); }); k.drift('dust', 46, ['#fff3d6']);
    },
  },

  // ---- wishlist ----
  'wishlist-pure': {
    sky: ['#3a0a1c', '#7a1530', '#b8243f'], floor: ['planks', '#8a5232', '#6a3b22', 2.2], night: true, veil: '#5a1228', glow: ['#ffe2a0', '#ffb0c8', '#fff0c8'], filling: 'star',
    build: k => {
      // A magician's stage.
      for (let i = 0; i < 24; i++) k.tube(i % 2 ? '#B3203C' : '#99182F', 0.36, 0.42, 11, [-6.9 + i * 0.6, 5.5, -4.6], undefined, undefined, 12);
      for (let i = 0; i < 7; i++) k.ball('#C92A48', [1.05, 0.85, 0.35], [-6 + i * 2, 8.6, -3.7]); k.box('#F2BE2E', [15, 0.14, 0.2], [0, 9.2, -3.4]); both(s => { for (let j = 0; j < 4; j++) k.tube('#C92A48', 0.3, 0.52 - j * 0.03, 8.6, [s * (4.3 + j * 0.45), 4.3, -3.2 - j * 0.1], undefined, undefined, 12); k.ring('#F2BE2E', 0.62, 0.08, [s * 4.5, 3.6, -3.1], [1.57, 0, 0]); });
      const hat = k.into([-3, 0, -1.7], () => { k.tube('#231824', 0.62, 0.52, 1.1, [0, 0.6, 0]); k.tube('#231824', 1, 1, 0.08, [0, 1.15, 0]); k.tube('#E4405A', 0.625, 0.61, 0.2, [0, 0.95, 0]); }); hat.rotation.z = -0.08;
      const bunny = k.into([-3, 1.2, -1.7], () => { k.ball('#ffffff', [0.34, 0.3, 0.3], [0, 0.2, 0]); both(s => { k.ball('#ffffff', [0.09, 0.36, 0.06], [s * 0.14, 0.68, 0]); k.ball('#F7B6C8', [0.045, 0.26, 0.03], [s * 0.14, 0.68, 0.05]); k.ball('#2b211d', 0.04, [s * 0.13, 0.25, 0.27]); k.ball('#ffffff', [0.1, 0.08, 0.1], [s * 0.3, 0.02, 0.24]); }); k.ball('#F59BB6', 0.04, [0, 0.17, 0.3]); }); k.move(t => { bunny.position.y = 0.75 + Math.min(0.5, Math.max(0, Math.sin(t * 0.8) * 1.3)); });
      const cards = Array.from({ length: 7 }, (_, i) => k.into([0, 0, 0], () => { k.soft('#fffaf0', [0.62, 0.9, 0.03], [0, 0, 0], undefined, undefined, 0.012); k.star(i % 2 ? '#E4405A' : '#3a2440', 0.2, [0, 0, 0.03]); })); k.move(t => cards.forEach((c, i) => { const a = t * 0.45 + (i / 7) * TAU; c.position.set(3.1 + Math.cos(a) * 1, 3.4 + Math.sin(a) * 1.5, -2.4 + Math.sin(a) * 0.5); c.rotation.set(0, Math.sin(a) * 0.7, a + 1.57); }));
      k.into([3.1, 0, -1.8], () => { k.tube('#3a2440', 0.06, 0.06, 1.1, [0, 0.55, 0]); k.tube('#3a2440', 0.3, 0.4, 0.08, [0, 0.04, 0]); k.tube('#4a2c86', 0.66, 0.7, 0.12, [0, 1.12, 0]); k.ball('#b9e6ff', 0.34, [0, 1.56, 0], { glow: 0.5, rough: 0.05 }); k.halo('#b9e6ff', 1.8, [0, 1.56, 0.3], 0.6); k.ring('#F2BE2E', 0.24, 0.06, [0, 1.22, 0], [1.57, 0, 0]); });
      both(s => k.put(k.geo('spot', () => new THREE.ConeGeometry(1.8, 10, 28, 1, true).translate(0, -5, 0)), '#FFF0C0', [s * 2.6, 9.5, -3.3], 1, [0.1, 0, -s * 0.28], { glow: 0.9, clear: 0.12 })); for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) k.ball('#FFF0C0', 0.13, [i * 0.72, 0.12, 1.5], { glow: 1.3 });
      k.drift('sparks', 50, ['#ffe9a0', '#ffffff', '#ffc0d8']);
    },
  },
  'wishlist-batch': {
    sky: ['#1a3a6e', '#4a82b8', '#cfe8f4'], floor: ['speckle', '#eef6fb', '#d6e7f2', 2], veil: '#e2f0f8', glow: ['#ffd98a', '#a8dcff', '#fff6dc'], filling: 'cone', disc: ['#fdf8e0', 5, 11.5, 1.2],
    build: k => {
      // A winter village on present day.
      k.hill('#dceaf4', -7, -14, 7, 3); k.hill('#e9f3f9', 6, -15, 8, 3.6); for (let i = 0; i < 9; i++) k.pine(-9 + i * 2.2, -9 - (i % 3) * 1.6, 1.2 + (i % 2) * 0.3, '#3f7a64', '#f4fafd');
      k.into([3.4, 0, -3], () => { k.pine(0, 0, 1.7, '#2F8055'); for (let i = 0; i < 26; i++) { const u = i / 26, a = i * 2.4, r = 1.55 * (1 - u * 0.82); k.ball(['#E4405A', '#F7D65A', '#62B4E6', '#ffffff'][i % 4], 0.115, [Math.cos(a) * r, 1.15 + u * 3.5, Math.sin(a) * r], { glow: 0.5 }); } k.star('#FFE28A', 0.42, [0, 5.25, 0], undefined, { glow: 1.2 }); k.halo('#ffe9a8', 2.6, [0, 5.25, 0.3], 0.7); for (let i = 0; i < 5; i++) { const s = 0.42 + (i % 3) * 0.12, x = -1 + i * 0.5; k.soft(RAINBOW[(i * 2) % 7], [s, s, s], [x, s / 2, 1.25 + (i % 2) * 0.25]); k.box('#ffffff', [s * 0.2, s * 1.03, s * 1.03], [x, s / 2, 1.25 + (i % 2) * 0.25]); } });
      const house = (x: number, z: number, s: number, c: string, turn: number) => k.into([x, 0, z], () => { k.box(c, [2, 1.5, 1.6], [0, 0.75, 0]); both(u => { k.box('#f4fafd', [1.5, 0.22, 1.95], [u * 0.58, 1.95, 0], [0, 0, -u * 0.72]); k.box('#FFE08A', [0.42, 0.46, 0.03], [u * 0.6, 0.85, 0.81], undefined, { glow: 1.1 }); }); k.box('#6b4630', [0.42, 0.85, 0.04], [0, 0.43, 0.81]); k.box('#9a5b4a', [0.32, 0.9, 0.32], [0.55, 2.4, -0.2]); k.halo('#ffd98a', 2.4, [0, 0.9, 1.1], 0.4); }, s).rotation.y = turn; house(-3.9, -4.6, 1.2, '#C9604C', 0.35); house(6.3, -6.5, 1.2, '#5B7FB0', -0.35);
      const man = k.into([-2.9, 0, -1.3], () => { k.ball('#ffffff', 0.56, [0, 0.5, 0]); k.ball('#ffffff', 0.42, [0, 1.24, 0]); k.ball('#ffffff', 0.31, [0, 1.8, 0]); k.cone('#F2853A', 0.06, 0.34, [0, 1.8, 0.42], [1.57, 0, 0]); both(s => { k.ball('#2b211d', 0.04, [s * 0.11, 1.9, 0.27]); k.tube('#6b4630', 0.025, 0.035, 0.75, [s * 0.66, 1.4, 0], [0, 0, -s * 1]); }); k.ring('#E4405A', 0.3, 0.085, [0, 1.54, 0], [1.57, 0, 0]); k.box('#E4405A', [0.15, 0.5, 0.08], [0.2, 1.3, 0.36], [0, 0, 0.15]); k.tube('#33424e', 0.22, 0.24, 0.36, [0, 2.2, 0]); k.tube('#33424e', 0.38, 0.38, 0.05, [0, 2.04, 0]); }); k.move(t => { man.rotation.z = Math.sin(t * 1.1) * 0.03; }); k.garland(['#FFE28A', '#E4405A', '#6FC28B', '#62B4E6'], 7.3, -3.6, true);
      k.drift('snow', 130, ['#ffffff']);
    },
  },
  'wishlist-pity': {
    sky: ['#79c0e8', '#cdeef0', '#fdf6d8'], floor: ['speckle', '#93cf7c', '#abdf90', 2], veil: '#eaf7e6', glow: ['#fff8d8', '#d8f4ff', '#fffdf0'], filling: 'pearl',
    build: k => {
      // A garden with a wishing well.
      for (let i = 0; i < 15; i++) k.ball(i % 2 ? '#5fae62' : '#6fbd6c', [0.85, 1.35, 0.7], [-7 + i, 0.9, -5.4]); k.hill('#8ccf8a', 0, -15, 11, 3.6); k.tree(-5.6, -7.5, 1.8, '#77c074'); k.tree(5.8, -8, 2, '#86cc7c');
      k.into([-3.2, 0, -2.4], () => { for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) k.soft((i + j) % 3 ? '#c9c4bb' : '#b3aea4', [0.48, 0.28, 0.24], [Math.cos(((i + j * 0.5) / 12) * TAU) * 0.88, 0.15 + j * 0.29, Math.sin(((i + j * 0.5) / 12) * TAU) * 0.88], [0, 1.57 - ((i + j * 0.5) / 12) * TAU, 0]); k.tube('#4fa8d0', 0.78, 0.78, 0.04, [0, 0.95, 0], undefined, { rough: 0.05, glow: 0.3 }); both(s => k.box('#8a5a34', [0.14, 2, 0.14], [s * 0.85, 1.95, 0])); both(s => k.box('#4B93D1', [1.5, 0.12, 1.7], [s * 0.6, 3.1, 0], [0, 0, -s * 0.6])); k.tube('#a9713f', 0.07, 0.07, 1.8, [0, 2.45, 0], [0, 0, 1.57]); const b = k.into([0, 1.75, 0], () => { k.box('#d9c29a', [0.03, 0.8, 0.03], [0, 0.4, 0]); k.tube('#a9713f', 0.2, 0.16, 0.34, [0, -0.1, 0]); }); k.move(t => { b.position.y = 1.7 + Math.sin(t * 0.7) * 0.22; }); k.halo('#bff0ff', 2.4, [0, 1.2, 0.8], 0.5); }, 1.05);
      // A fountain, throwing coins back.
      k.into([3.4, 0, -2.6], () => { k.tube('#e6e0d4', 1.25, 1.1, 0.5, [0, 0.25, 0]); k.tube('#6fc4e0', 1.12, 1.12, 0.04, [0, 0.5, 0], undefined, { rough: 0.05 }); k.tube('#e6e0d4', 0.14, 0.22, 1.4, [0, 1, 0]); k.tube('#e6e0d4', 0.66, 0.2, 0.26, [0, 1.7, 0]); k.tube('#6fc4e0', 0.58, 0.58, 0.03, [0, 1.84, 0], undefined, { rough: 0.05 }); const d = Array.from({ length: 24 }, () => k.ball('#d8f4ff', 0.06, [0, 0, 0], { glow: 0.5 })); k.move(t => d.forEach((m, i) => { const u = (t * 0.7 + i / 24) % 1, a = i * 2.4; m.position.set(Math.cos(a) * u * 0.95, 1.9 + 4.4 * u * (0.62 - u) , Math.sin(a) * u * 0.95); })); });
      for (let i = 0; i < 30; i++) { const x = (i % 2 ? 1 : -1) * k.rnd(1.9, 5), z = k.rnd(-4.2, 1); const h = k.rnd(0.25, 0.5), c = ['#F2695C', '#F7D65A', '#ffffff', '#F59BB6', '#A98BE0'][i % 5]; k.tube('#4d9a55', 0.016, 0.016, h, [x, h / 2, z], undefined, undefined, 5); for (let j = 0; j < 5; j++) k.ball(c, 0.055, [x + Math.cos(j * 1.26) * 0.075, h + Math.sin(j * 1.26) * 0.075, z]); k.ball('#F7C93E', 0.045, [x, h, z + 0.03]); }
      k.cloud(-3, 9.6, -16, 1.3); k.cloud(5, 10.4, -18, 1.2); k.drift('petals', 26, ['#ffffff', '#FFD6E5', '#fff3b8']);
    },
  },
  'wishlist-spark': {
    sky: ['#0d1b4a', '#31408c', '#b86fa8'], floor: ['planks', '#7d5a6e', '#624256', 2.2], night: true, veil: '#26306e', glow: ['#ffc46a', '#ff9ac0', '#ffe2b0'], filling: 'heart', stars: true, disc: ['#fdf3d0', 5.2, 11, 1.8],
    build: k => {
      // Wishes sent up in paper lanterns over a lake.
      const lake = k.sheet('waves', '#26407f', '#3a5a9c', 50, 16, 3, [0, 0.01, -11.5], [-Math.PI / 2, 0, 0], 0.15); k.move(t => { lake.position.x = Math.sin(t * 0.2) * 0.7; });
      k.hill('#1f2a5e', -7, -18, 8, 4); k.hill('#26326c', 6, -18.5, 9, 3.2); k.picture(3.6, 4.4, [5.2, 0.05, -12], [64, 128], (x, w) => { x.fillStyle = '#fdf3d066'; for (let i = 0; i < 12; i++) { const q = w * (0.25 + 0.6 * Math.abs(Math.sin(i * 1.7))); x.fillRect((w - q) / 2, i * 10.6, q, 5); } }, true).rotation.x = -1.35;
      const up = Array.from({ length: 22 }, (_, i) => { const s = 0.55 + (i % 4) * 0.16; const g = k.into([0, 0, 0], () => { k.tube(['#FFB04A', '#FF8F6A', '#FFD27A'][i % 3], 0.34, 0.26, 0.66, [0, 0, 0], undefined, { glow: 0.95 }); k.halo('#ffb860', 1.9, [0, -0.1, 0.2], 0.5); }, s); return { g, x: (i % 2 ? 1 : -1) * (1.2 + ((i * 37) % 50) / 9), z: -3.5 - ((i * 53) % 90) / 9, v: 0.16 + (i % 5) * 0.03 }; });
      k.move(t => up.forEach((u, i) => { const q = (t * u.v + i * 1.37) % 12; u.g.position.set(u.x + Math.sin(t * 0.4 + i) * 0.3, 0.6 + q, u.z); u.g.rotation.z = Math.sin(t * 0.8 + i) * 0.08; }));
      for (let i = 0; i < 9; i++) { const x = -6 + i * 1.5, z = -5.2 - (i % 3) * 1.6; const g = k.into([x, 0.1, z], () => { for (let j = 0; j < 6; j++) k.ball('#FFB3CF', [0.13, 0.05, 0.26], [Math.cos(j * 1.05) * 0.2, 0.06, Math.sin(j * 1.05) * 0.2]).rotation.y = 1.57 - j * 1.05; k.ball('#FFE28A', 0.1, [0, 0.13, 0], { glow: 1.3 }); k.tube('#3f7a64', 0.42, 0.42, 0.02, [0, 0, 0]); }); k.move(t => { g.position.y = 0.1 + Math.sin(t * 0.9 + i) * 0.03; }); }
      both(s => { k.tube('#4a3344', 0.11, 0.13, 1.5, [s * 2.7, 0.75, -2.6]); k.tube('#4a3344', 0.11, 0.13, 1.5, [s * 2.7, 0.75, 0.2]); k.box('#8a6478', [0.1, 0.1, 3], [s * 2.7, 1.3, -1.2]); k.lantern('#FFC46A', s * 2.7, 1.95, 0.2, 0.8); k.lantern('#FF8F9A', s * 2.7, 1.95, -2.6, 0.8); }); for (let i = 0; i < 12; i++) k.tube('#4f7a5a', 0.02, 0.035, k.rnd(1.1, 2), [(i % 2 ? 1 : -1) * k.rnd(3.6, 5.2), 0.7, k.rnd(-4.2, -2.6)], [0, 0, k.rnd(-0.15, 0.15)], undefined, 6);
      k.drift('fireflies', 34, ['#ffe9a0', '#ffd0a0']);
    },
  },
  'wishlist-shards': {
    sky: ['#2c1a14', '#5a3724', '#a86e40'], floor: ['tatami', '#8c3f34', '#a8564a', 1.7], night: true, veil: '#4a2b1e', glow: ['#ffcf7a', '#8fd8c8', '#ffe9b8'], filling: 'star',
    build: k => {
      // A library where the books shelve themselves.
      k.sheet('planks', '#5f3c28', '#4a2d1e', 40, 20, 3, [0, 10, -5.2]);
      const books = (x: number, y: number, z: number, i: number) => { for (let j = 0; j < 4; j++) { const h = 0.52 + ((i * 7 + j * 5) % 5) * 0.055; k.box(['#C9412F', '#3F7D8C', '#D9A93A', '#5E8C4A', '#7A4E8C', '#E6D3B0'][(i * 5 + j * 3) % 6], [0.1, h, 0.4], [x - 0.18 + j * 0.115, y + h / 2, z], [0, 0, j === 3 && i % 3 === 0 ? 0.16 : 0]); } };
      k.shelf('#8a5a34', -3.7, -4.3, 3.2, 8, 0.95, books); k.shelf('#8a5a34', 3.7, -4.3, 3.2, 8, 0.95, books);
      k.into([-2.7, 0, -3.5], () => { both(s => k.box('#c08a50', [0.09, 7.4, 0.09], [s * 0.34, 3.6, 0], [-0.1, 0, 0])); for (let i = 0; i < 13; i++) k.box('#c08a50', [0.66, 0.06, 0.08], [0, 0.45 + i * 0.52, 0.34 - i * 0.052]); });
      const fly = Array.from({ length: 7 }, (_, i) => { const w: THREE.Group[] = []; const g = k.into([0, 0, 0], () => both(s => { w.push(k.into([0, 0, 0], () => { k.box(['#C9412F', '#3F7D8C', '#D9A93A', '#7A4E8C'][i % 4], [0.42, 0.03, 0.56], [s * 0.21, 0, 0]); k.box('#fff6e0', [0.38, 0.05, 0.5], [s * 0.2, 0.035, 0]); })); })); return { g, w }; });
      k.move(t => fly.forEach(({ g, w }, i) => { const a = t * 0.28 + (i / 7) * TAU; g.position.set(Math.cos(a) * 3.3, 4.6 + Math.sin(a * 2 + i) * 1.5, -2.8 + Math.sin(a) * 0.8); g.rotation.set(0.5, -a, 0); w.forEach((m, j) => { m.rotation.z = (j ? 1 : -1) * (0.35 + Math.sin(t * 6 + i) * 0.4); }); }));
      k.into([3, 0, -1.2], () => { k.tube('#6a3f26', 0.1, 0.3, 0.9, [0, 0.45, 0]); k.soft('#8a5a34', [1.3, 0.1, 0.9], [0, 0.95, 0]); k.box('#fff6e0', [0.7, 0.05, 0.5], [0, 1.03, 0.05], [0.1, 0.2, 0]); k.tube('#F4ECD8', 0.05, 0.05, 0.3, [-0.45, 1.15, -0.1]); k.flame(-0.45, 1.28, -0.1, 0.4); k.tube('#D9A93A', 0.12, 0.14, 0.05, [-0.45, 1.01, -0.1], undefined, { metal: 0.6, rough: 0.3 }); }); for (let i = 0; i < 7; i++) k.soft(['#C9412F', '#3F7D8C', '#D9A93A', '#5E8C4A'][i % 4], [0.72, 0.15, 0.52], [-2.9, 0.08 + i * 0.155, -0.9], [0, (i * 0.7) % 1 - 0.4, 0], undefined, 0.03); k.rock('#8FE6D8', 0.2, [-2.9, 1.32, -0.9], undefined, { glow: 0.9 });
      for (const x of [-2.2, 2.2]) { const g = k.into([x, 9.4, -2.6], () => { k.box('#3a2c26', [0.03, 2, 0.03], [0, -1, 0]); k.ring('#D9A93A', 0.5, 0.05, [0, -2.1, 0], [1.57, 0, 0], { metal: 0.6, rough: 0.3 }); for (let i = 0; i < 5; i++) k.flame(Math.cos(i * 1.26) * 0.5, -2.05, Math.sin(i * 1.26) * 0.5, 0.42); }); k.move(t => { g.rotation.y = t * 0.1; }); } k.drift('dust', 60, ['#ffe2a0', '#c8fff0']);
    },
  },
  'wishlist-full': {
    sky: ['#120a3c', '#3d1f86', '#c05fc8'], floor: ['diamonds', '#4a3494', '#5c44ac', 1.5], night: true, veil: '#2f1c72', glow: ['#ffd46b', '#ff9ae0', '#fff0c8'], filling: 'star', stars: true, disc: ['#fff3cf', 0, 10.4, 2.5],
    build: k => {
      // A palace in the clouds under falling stars.
      const spire = (x: number, z: number, w: number, h: number, c: string) => { k.tube('#EBDDFB', w, w * 1.06, h, [x, h / 2, z]); k.cone(c, w * 1.35, w * 3.2, [x, h + w * 1.6, z]); k.ball('#F7D65A', w * 0.2, [x, h + w * 3.3, z], { glow: 0.8 }); for (let j = 0; j < 3; j++) k.box('#FFE08A', [w * 0.34, w * 0.62, 0.05], [x, h * (0.45 + j * 0.2), z + w], undefined, { glow: 1.1 }); };
      spire(-3.7, -8, 0.75, 4.6, '#8C6BC8'); spire(3.7, -8, 0.75, 4.6, '#8C6BC8'); spire(-5.4, -9.5, 0.6, 3.2, '#EE7FA0'); spire(5.4, -9.5, 0.6, 3.2, '#EE7FA0'); spire(-2.1, -10, 0.85, 6.6, '#5E3FA0'); spire(2.1, -10, 0.85, 6.6, '#5E3FA0'); k.box('#DCCBF5', [8, 3, 1], [0, 1.5, -9]); for (let i = 0; i < 10; i++) k.box('#DCCBF5', [0.44, 0.4, 1], [-3.8 + i * 0.84, 3.2, -9]);
      for (let i = 0; i < 9; i++) k.cloud(-8 + i * 2, 0.25 + (i % 2) * 0.3, -5.6 - (i % 3) * 0.6, 0.95, '#e6d4fb');
      both(s => { k.column('#EBDDFB', s * 3.1, -2.6, 2.1, 0.22); const g = k.into([s * 3.1, 2.85, -2.6], () => { k.star('#F7D65A', 0.5, [0, 0, 0], undefined, { glow: 0.9 }); k.halo('#ffe28a', 2.8, [0, 0, 0.2], 0.7); }); k.move(t => { g.rotation.y = t * s; g.position.y = 2.85 + Math.sin(t * 1.1 + s) * 0.12; }); k.crystals('#FF9AE0', s * 4.4, -3.2, 1.1, 0.6); k.crystals('#9FB8FF', s * 2.7, -0.6, 0.5, 0.7); });
      const fall = Array.from({ length: 5 }, () => k.into([0, 0, -16], () => { k.star('#FFF3C0', 0.26, [0, 0, 0], undefined, { glow: 1.5 }); k.put(k.geo('tail', () => new THREE.ConeGeometry(0.13, 3.4, 12, 1, true).translate(0, 1.7, 0)), '#FFE9A8', [0, 0, 0], 1, [0, 0, -0.9], { glow: 1.1, clear: 0.45 }); k.halo('#fff0b0', 2, [0, 0, 0.1], 0.6); })); k.move(t => fall.forEach((g, i) => { const u = (t * 0.17 + i * 0.2) % 1; g.position.set(-10 + i * 3.4 - 0 + (1 - u) * 9 - 3, 15 - (1 - u) * 0 - u * 12, -16); g.scale.setScalar(Math.max(0.001, Math.sin(u * Math.PI))); }));
      k.sheet('plain', '#B9447E', '#B9447E', 2.9, 9, 1, [0, 0.015, -2.2], [-1.5708, 0, 0]); both(s => k.sheet('plain', '#F7D65A', '#F7D65A', 0.12, 9, 1, [s * 1.45, 0.02, -2.2], [-1.5708, 0, 0])); k.drift('stars', 70, ['#ffffff', '#ffe9a8', '#ffc8f0']);
    },
  },
};

const DEFAULT = WORLDS['flat-pity'];
export const worldFor = (typeKey: string): World => WORLDS[typeKey] ?? DEFAULT;
