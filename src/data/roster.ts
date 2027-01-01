// The 24 toys. Each one is modelled in src/three/toys.ts and photographed by scripts/stills.mjs.

export type Rarity = 3 | 4 | 5;

export interface Unit {
  id: string;
  name: string;
  rarity: Rarity;
  color: string;
  image: string;
}

// Prefix asset paths with Vite's base URL so they work on GitHub Pages
// (where the site is served from `/gachas/`, not `/`).
const BASE = import.meta.env.BASE_URL;

function mk(id: string, name: string, rarity: Rarity, color: string): Unit {
  return { id, name, rarity, color, image: `${BASE}toys/${id}.webp` };
}

export const roster: Unit[] = [
  mk('aria',    'Aria',    5, '#E9B93A'),
  mk('kestrel', 'Kestrel', 5, '#C9574F'),
  mk('nocturne','Nocturne',5, '#5A4BB0'),
  mk('tessera', 'Tessera', 5, '#1F8C8C'),
  mk('vesper',  'Vesper',  5, '#D8643A'),
  mk('briar',   'Briar',   4, '#4E9A5B'),
  mk('cadmus',  'Cadmus',  4, '#7AB648'),
  mk('drift',   'Drift',   4, '#3B82C4'),
  mk('echo',    'Echo',    4, '#8B5FBF'),
  mk('fern',    'Fern',    4, '#5DAE4B'),
  mk('glint',   'Glint',   4, '#F08A2C'),
  mk('hollow',  'Hollow',  4, '#DCE3F2'),
  mk('iris',    'Iris',    4, '#8D6BD8'),
  mk('ion',     'Ion',     3, '#F2695C'),
  mk('jot',     'Jot',     3, '#F4C534'),
  mk('knot',    'Knot',    3, '#3F7FD0'),
  mk('lint',    'Lint',    3, '#F59BB6'),
  mk('mote',    'Mote',    3, '#5CC7A4'),
  mk('nib',     'Nib',     3, '#F28C3B'),
  mk('orb',     'Orb',     3, '#A98BE0'),
  mk('plait',   'Plait',   3, '#D9483B'),
  mk('quill',   'Quill',   3, '#56A860'),
  mk('ream',    'Ream',    3, '#62B4E6'),
  mk('sigil',   'Sigil',   3, '#9C6B4A'),
];

export const fiveStars = roster.filter(u => u.rarity === 5);
export const fourStars = roster.filter(u => u.rarity === 4);
export const threeStars = roster.filter(u => u.rarity === 3);

export function getUnit(id: string): Unit | undefined {
  return roster.find(u => u.id === id);
}

export const FIVE_STAR_RATE = 0.006;
export const FOUR_STAR_RATE = 0.051;
export const THREE_STAR_RATE = 1 - FIVE_STAR_RATE - FOUR_STAR_RATE;

export function featuredFor(bannerId: string): { five: Unit[]; four: Unit[] } {
  switch (bannerId) {
    case 'standard': return { five: [], four: [] };
    case 'limited':  return { five: [fiveStars[0]], four: [fourStars[0], fourStars[1], fourStars[2]] };
    case 'weapon':   return { five: [fiveStars[1]], four: [fourStars[3]] };
    case 'fes':      return { five: [fiveStars[0], fiveStars[1]], four: [fourStars[0], fourStars[1], fourStars[2]] };
    case 'collab':   return { five: [fiveStars[2]], four: [fourStars[4], fourStars[5]] };
    case 'dual':     return { five: [fiveStars[0], fiveStars[1]], four: [fourStars[0], fourStars[1], fourStars[2]] };
    default:         return { five: [], four: [] };
  }
}
