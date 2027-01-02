// The wall behind each machine, and the thing that stands beside it.
import type { TableTop } from '../three/table';
import { themeFor } from './themes';

/** Wall paints: dull and mid-dark, so the machine is the brightest thing in the room and cream lettering reads. */
const PAINTS = ['#4a6350', '#3f5a6b', '#6b4440', '#57507a', '#2f6261', '#6d5638', '#5f4260', '#44566e'];

const hue = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return 0;
  return ((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
};

const OWN: Record<string, TableTop> = {
  'box-shards': { wall: '#4a6350', thing: { file: 'anvil', height: 0.95, at: [2.75, 0.2], turn: -0.5 } },
};

/** The paint furthest from the colour of the machine, so that the two never melt together. */
export function tableFor(key: string): TableTop {
  if (OWN[key]) return OWN[key];
  const body = hue(themeFor(key).body);
  const far = (p: string) => { const d = Math.abs(hue(p) - body); return Math.min(d, 360 - d); };
  const ranked = [...PAINTS].sort((a, b) => far(b) - far(a)).slice(0, 3);
  return { wall: ranked[[...key].reduce((n, c) => n + c.charCodeAt(0), 0) % ranked.length] };
}
