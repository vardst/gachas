import * as THREE from 'three';
import type { Theme } from '../data/themes';
import type { Unit } from '../data/roster';

function fit(ctx: CanvasRenderingContext2D, text: string, width: number, size: number, font: string): number {
  let s = size;
  do { ctx.font = `${s}px ${font}`; s -= 2; } while (ctx.measureText(text).width > width && s > 20);
  return s + 2;
}

/** The printed card on top of a machine: its name and the toys it is known for. */
export function paintSign(lines: [string, string], theme: Theme, toys: HTMLImageElement[], w = 1024, h = 490): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = theme.sign;
  ctx.fillRect(0, 0, w, h);
  // Sun rays behind the toys, as on the real cards.
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = theme.ink;
  ctx.translate(w * 0.5, h * 1.05);
  for (let i = 0; i < 24; i += 2) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, w, Math.PI + (i * Math.PI) / 24, Math.PI + ((i + 1) * Math.PI) / 24);
    ctx.fill();
  }
  ctx.restore();
  const hasToys = toys.length > 0;
  const size = h * (hasToys ? 0.6 : 0);
  toys.forEach((img, i) => {
    const gap = w / (toys.length + 0.7);
    ctx.drawImage(img, gap * (i + 0.85) - size / 2, h - size + 4, size, size);
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.ink;
  const display = '"Dela Gothic One", "Zen Maru Gothic", sans-serif';
  const [big, small] = lines;
  const top = hasToys ? h * 0.17 : h * 0.4;
  const s = fit(ctx, big, w * 0.92, h * 0.29, display);
  ctx.fillText(big, w / 2, top);
  if (small) {
    fit(ctx, small, w * 0.86, h * 0.14, display);
    ctx.fillText(small, w / 2, top + s * 0.6 + h * 0.055);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function paintPlate(text: string, sub: string, ground: string, ink: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '96px "Dela Gothic One", sans-serif';
  ctx.fillText(text, 128, 112);
  ctx.font = '700 40px "Zen Maru Gothic", sans-serif';
  ctx.fillText(sub, 128, 190);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const images = new Map<string, Promise<HTMLImageElement>>();
export function loadToyImage(unit: Unit): Promise<HTMLImageElement> {
  let p = images.get(unit.id);
  if (!p) {
    p = new Promise((done, fail) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = fail;
      img.src = unit.image;
    });
    images.set(unit.id, p);
  }
  return p;
}

export async function loadFonts(): Promise<void> {
  await Promise.allSettled([
    document.fonts.load('40px "Dela Gothic One"'),
    document.fonts.load('700 40px "Zen Maru Gothic"'),
  ]);
}
