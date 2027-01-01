import { featuredFor, fiveStars, type Unit } from './roster';
import { combosForType, type GachaType } from './types';

/** What is printed on the card of a machine: two lines and up to three toys. */
export function signFor(type: GachaType): { lines: [string, string]; toys: Unit[] } {
  const combo = combosForType(type.key)[0];
  const featured = featuredFor(combo.banner.id).five;
  const rest = fiveStars.filter(u => !featured.includes(u));
  const shift = [...type.key].reduce((n, c) => n + c.charCodeAt(0), 0) % rest.length;
  const toys = [...featured, ...rest.slice(shift), ...rest.slice(0, shift)].slice(0, 3);
  // The featured toy stands in the middle.
  return { lines: type.sign, toys: [toys[1], toys[0], toys[2]] };
}
