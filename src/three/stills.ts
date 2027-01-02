// Opened by scripts/stills.mjs to photograph the toys and the machines. Not part of the site.
import * as THREE from 'three';
import { roster } from '../data/roster';
import '../fonts.css';
import { ALL_TYPES, combosForType } from '../data/types';
import { insideFor } from '../data/insides';
import { signFor } from '../data/signs';
import { themeFor } from '../data/themes';
import { frame } from './camera';
import { HEAP, Machine } from './machine';
import { loadFonts, loadToyImage, paintSign } from './sign';
import { addLight, setUpRenderer } from './light';
import { buildToy, loadToy } from './toys';

declare global { interface Window { shootToy: (id: string) => Promise<string>; toyIds: string[]; shootMachine: (key: string, w?: number, h?: number) => Promise<string>; machineIds: string[]; ready: boolean } }

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
setUpRenderer(renderer);
document.body.append(renderer.domElement);

const toyScene = new THREE.Scene();
addLight(toyScene, renderer);
const toyCam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
toyCam.position.set(0, 0.7, 5.4);
toyCam.lookAt(0, -0.02, 0);

window.shootToy = async id => {
  await loadToy(id);
  renderer.setSize(512, 512, false);
  const toy = buildToy(id);
  toy.rotation.y = -0.2;
  toyScene.add(toy);
  renderer.render(toyScene, toyCam);
  toyScene.remove(toy);
  return renderer.domElement.toDataURL('image/png');
};
const hall = new THREE.Scene();
addLight(hall, renderer, 2048);
const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 80);

window.shootMachine = async (key, w = 440, h = 680) => {
  await loadFonts();
  const type = ALL_TYPES[key];
  const { lines, toys } = signFor(type);
  const theme = themeFor(key);
  const dist = combosForType(key)[0].dist.id;
  const sign = paintSign(lines, theme, await Promise.all(toys.map(loadToyImage)));
  const m = new Machine({ dist, theme, sign, count: HEAP[dist], ...insideFor(key) });
  if (dist === 'preview') await m.setSlots(['glint', 'mote', 'aria'], [4, 3, 5]);
  if (dist === 'wishlist') await m.setSlots(['kestrel', 'nocturne', 'tessera']);
  m.group.rotation.y = -0.3;
  hall.add(m.group);
  renderer.setSize(w * 2, h * 2, false);
  // Every machine is photographed from the same distance, so their sizes compare.
  frame(cam, 6.1, 3.9, w / h, 1.04);
  renderer.render(hall, cam);
  hall.remove(m.group);
  return renderer.domElement.toDataURL('image/png');
};
window.machineIds = Object.keys(ALL_TYPES);
window.toyIds = roster.map(u => u.id);
window.ready = true;
