import { ALL_TYPES, combosForType, type GachaType } from '../data/types';
import { MECHANICS } from './words';

export interface Stop { type: GachaType; href: string; number: number }
export interface Place {
  /** Every machine in the order of the hall, this one included. */
  stops: Stop[];
  here: Stop;
  before: Stop;
  after: Stop;
  /** The row of the hall this machine stands in, and its spot there, counted from 1. */
  row: string;
  spot: number;
  rowSize: number;
}

/** The hall shows the machines row by row, so walking from one to the next follows the same order. */
const order = MECHANICS.flatMap(m => Object.values(ALL_TYPES).flatMap(type => {
  const combo = combosForType(type.key)[0];
  return combo?.dist.id === m.id ? [{ type, href: `/play/${combo.slug}`, row: m.name }] : [];
})).map((s, i) => ({ ...s, number: i + 1 }));

/** Where a machine stands among all the others. The walk goes round, so there is always a next one. */
export function placeOf(key: string): Place {
  const at = order.findIndex(s => s.type.key === key);
  if (at < 0) throw new Error(`No machine called ${key}`);
  const round = (d: number) => order[(at + d + order.length) % order.length];
  const mates = order.filter(s => s.row === order[at].row);
  return { stops: order, here: order[at], before: round(-1), after: round(1), row: order[at].row, spot: mates.indexOf(order[at]) + 1, rowSize: mates.length };
}
