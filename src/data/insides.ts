// What rattles in the capsules of each machine, and the colour of the lamp under its lid.

export type Filling = 'star' | 'heart' | 'gem' | 'die' | 'ring' | 'pearl' | 'cone' | 'egg';

const INSIDES: Record<string, [Filling, string]> = {
  'hoyoverse-standard': ['star', '#bcd2ff'],
  'genshin-radiance': ['gem', '#fff2c0'],
  'granblue-classic': ['pearl', '#ffffff'],
  'arknights-limited': ['die', '#ffe9b8'],
  'anniversary-megabanner': ['star', '#fff0b0'],
  'dragalia-box': ['gem', '#ffd98a'],
  'festival-box': ['ring', '#ffd9a8'],
  'sekai-step-up': ['heart', '#bffaf2'],
  'festival-step-up': ['heart', '#fff0f5'],
  'solo-leveling-model': ['gem', '#d3c2ff'],
  'transparent-reveal': ['pearl', '#f0fff6'],
  'sugoroku-track': ['die', '#fff0d0'],
  'flat-pure': ['die', '#ffd0a0'],
  'flat-batch': ['egg', '#fffbe0'],
  'flat-pity': ['pearl', '#d8fbff'],
  'flat-spark': ['heart', '#fff0f6'],
  'flat-shards': ['gem', '#ffe0a0'],
  'flat-full': ['star', '#ffe9b0'],
  'step_up-pure': ['gem', '#ffcf8a'],
  'step_up-batch': ['cone', '#fffbe0'],
  'step_up-pity': ['ring', '#fff0c8'],
  'step_up-spark': ['star', '#ffe2c0'],
  'step_up-shards': ['gem', '#fff3d0'],
  'step_up-full': ['star', '#e6f2ff'],
  'box-pure': ['die', '#fff3d6'],
  'box-batch': ['cone', '#fffbe8'],
  'box-pity': ['ring', '#ffffff'],
  'box-shards': ['gem', '#ffdca0'],
  'preview-pure': ['egg', '#c8f4ff'],
  'preview-batch': ['ring', '#fff3d6'],
  'preview-pity': ['pearl', '#fff0c8'],
  'preview-spark': ['heart', '#fff6fa'],
  'preview-shards': ['egg', '#fff6e0'],
  'wishlist-pure': ['star', '#fff0c8'],
  'wishlist-batch': ['cone', '#fff6dc'],
  'wishlist-pity': ['pearl', '#fffdf0'],
  'wishlist-spark': ['heart', '#ffe2b0'],
  'wishlist-shards': ['star', '#ffe9b8'],
  'wishlist-full': ['star', '#fff0c8'],
};

export function insideFor(typeKey: string): { filling: Filling; lamp: string } {
  const [filling, lamp] = INSIDES[typeKey] ?? ['gem', '#fff3dc'];
  return { filling, lamp };
}
