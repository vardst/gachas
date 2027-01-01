// Plays every variant of every machine 200,000 times and notes [average turns per 5★, turns by which 9 in 10 have one].
// Run `npm run measure` after changing the rules. Takes a minute or two.
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { combos } = await server.ssrLoadModule('/src/data/primitives.ts');
const { measure } = await server.ssrLoadModule('/src/engine/engine.ts');
const rows = combos.map(c => { const m = measure(c); return ` ${JSON.stringify(c.slug)}: [${m.average}, ${m.ninety}]`; });
writeFileSync('src/data/measured.json', `{\n${rows.join(',\n')}\n}\n`);
await server.close();
