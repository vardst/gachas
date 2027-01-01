// Paint for each machine. Plain machines are coloured by their safety net, so a colour means the
// same thing in every row. Named machines have a paint job of their own.

export interface Theme {
  body: string;
  trim: string;
  sign: string;
  ink: string;
  capsules: string[];
}

const CREAM = '#FFF6E4';
const BROWN = '#33231d';

const FAMILY: Record<string, Theme> = {
  pure:   { body: '#DE4B3C', trim: CREAM, sign: CREAM, ink: '#C23A2D', capsules: ['#DE4B3C', '#F6B93B', '#F4F1E6', '#3E7CC2'] },
  batch:  { body: '#6FB552', trim: CREAM, sign: CREAM, ink: '#3E7A2A', capsules: ['#6FB552', '#F4C534', '#F08A5D', '#F4F1E6'] },
  pity:   { body: '#4B93D1', trim: CREAM, sign: CREAM, ink: '#2767A3', capsules: ['#4B93D1', '#F4C534', '#F4F1E6', '#F2695C'] },
  spark:  { body: '#EE7FA0', trim: CREAM, sign: CREAM, ink: '#B93F66', capsules: ['#EE7FA0', '#8FD3C8', '#F7D65A', '#F4F1E6'] },
  shards: { body: '#F0A430', trim: CREAM, sign: CREAM, ink: '#A85F0A', capsules: ['#F0A430', '#4FB0AE', '#E4573D', '#F4F1E6'] },
  full:   { body: '#8C6BC8', trim: '#F7D65A', sign: CREAM, ink: '#5E3FA0', capsules: ['#8C6BC8', '#F7D65A', '#EE7FA0', '#6FC3B8'] },
};

const NAMED: Record<string, Theme> = {
  'hoyoverse-standard':     { body: '#F4F3EE', trim: '#3D63C9', sign: '#3D63C9', ink: '#ffffff', capsules: ['#3D63C9', '#8FC4F2', '#F4F3EE', '#B49BEA'] },
  'genshin-radiance':       { body: '#2F9C95', trim: '#F3CE6B', sign: '#F8E7B8', ink: '#23625e', capsules: ['#2F9C95', '#F3CE6B', '#F4F1E6', '#E77F54'] },
  'granblue-classic':       { body: '#7FC8EC', trim: '#ffffff', sign: '#ffffff', ink: '#1F6FA8', capsules: ['#7FC8EC', '#ffffff', '#2E6DB4', '#F4C534'] },
  'arknights-limited':      { body: '#3C4148', trim: '#E9E7E1', sign: '#E9E7E1', ink: '#2b2f35', capsules: ['#3C4148', '#F2C230', '#E9E7E1', '#D2543F'] },
  'anniversary-megabanner': { body: '#F7C93E', trim: '#E4573D', sign: '#E4573D', ink: '#FFF6E4', capsules: ['#E4573D', '#4B93D1', '#6FB552', '#EE7FA0', '#8C6BC8', '#F7C93E'] },
  'dragalia-box':           { body: '#9A5B38', trim: '#F3CE6B', sign: '#F8E7B8', ink: '#6d3b20', capsules: ['#9A5B38', '#5E9E4A', '#F3CE6B', '#C9412F'] },
  'festival-box':           { body: '#F58FB4', trim: '#FFF6E4', sign: '#D83F6E', ink: '#ffffff', capsules: ['#F58FB4', '#7ED0C0', '#F7D65A', '#8C6BC8', '#ffffff'] },
  'sekai-step-up':          { body: '#35BDB2', trim: '#FF8FB1', sign: '#ffffff', ink: '#16857c', capsules: ['#35BDB2', '#FF8FB1', '#ffffff', '#F7D65A'] },
  'festival-step-up':       { body: '#FFB3CF', trim: '#6A5ACD', sign: '#6A5ACD', ink: '#ffffff', capsules: ['#FFB3CF', '#6A5ACD', '#7ED0C0', '#F7D65A'] },
  'solo-leveling-model':    { body: '#4C3A92', trim: '#B9A2FF', sign: '#B9A2FF', ink: '#2c1f63', capsules: ['#4C3A92', '#B9A2FF', '#5BC0EB', '#F4F1E6'] },
  'transparent-reveal':     { body: '#E6F2EA', trim: '#2FA36B', sign: '#2FA36B', ink: '#ffffff', capsules: ['#2FA36B', '#9FDDBB', '#ffffff', '#F4C534'] },
  'sugoroku-track':         { body: '#F2853A', trim: '#FFF0D6', sign: '#FFF0D6', ink: '#A84A0F', capsules: ['#F2853A', '#3E7CC2', '#F4F1E6', '#5FAE55', '#F4C534'] },
};

export function themeFor(typeKey: string): Theme {
  return NAMED[typeKey] ?? FAMILY[typeKey.split('-').pop()!] ?? FAMILY.pity;
}

export { BROWN };
