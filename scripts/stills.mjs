// Photographs every toy and machine.
// Run `npm run stills` after changing a model, a colour, or a sign. Needs Playwright with
// its Chromium (npx playwright install chromium).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const server = await createServer({ server: { port: 5188 } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async () => {
  const page = await browser.newPage();
  page.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  await page.goto('http://localhost:5188/stills.html');
  await page.waitForFunction(() => window.ready);
  return page;
};
// Shrink in the browser and save as WebP.
const shrink = (page, png, w, h, q) => page.evaluate(async ([src, w, h, q]) => {
  const img = new Image(); img.src = src; await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/webp', q);
}, [png, w, h, q]);
const save = (file, url) => writeFile(file, Buffer.from(url.split(',')[1], 'base64'));

await mkdir('public/toys', { recursive: true });
await mkdir('public/machines', { recursive: true });
const first = await open();
for (const id of await first.evaluate(() => window.toyIds)) {
  await save(`public/toys/${id}.webp`, await shrink(first, await first.evaluate(i => window.shootToy(i), id), 320, 320, 0.86));
}
const ids = await first.evaluate(() => window.machineIds);
// The signs show the toys, so the machines come second, a few pages at a time.
await Promise.all([0, 1, 2].map(async n => {
  const page = await open();
  for (let i = n; i < ids.length; i += 3) {
    const png = await page.evaluate(k => window.shootMachine(k), ids[i]);
    await save(`public/machines/${ids[i]}.webp`, await shrink(page, png, 440, 680, 0.84));
  }
}));
await browser.close();
await server.close();
