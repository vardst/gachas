import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** The same light for the live machines and for the photographed stills. */
export function setUpRenderer(renderer: THREE.WebGLRenderer): void {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
}

/** Coloured lamps left and right of the machine, as in the world around it. */
export function addGlow(scene: THREE.Scene, left: string, right: string, night: boolean): void {
  ([[left, -1], [right, 1]] as const).forEach(([color, side]) => {
    const lamp = new THREE.PointLight(color, night ? 24 : 7, 14, 1.7);
    lamp.position.set(side * 3.6, 3.6, 1.6);
    scene.add(lamp);
  });
}

export function addLight(scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadowSize = 1024): () => void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.55;
  const sky = new THREE.HemisphereLight('#fff6e6', '#c9a98a', 0.7);
  const key = new THREE.DirectionalLight('#fff1dc', 2.3);
  key.position.set(-3.5, 8, 6.5);
  key.target.position.set(0, 2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -4, near: 1, far: 22 });
  scene.add(sky, key, key.target);
  return () => { env.dispose(); pmrem.dispose(); key.dispose(); };
}

/** A room with one tall window on the left, for the shine on glass and paint. */
function windowRoom(): THREE.Scene {
  const room = new THREE.Scene();
  const pane = (color: string, power: number, w: number, h: number, at: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at); m.lookAt(0, 0, 0); room.add(m);
  };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: '#8d887f', side: THREE.BackSide })));
  pane('#f6f8ff', 9, 7, 13, [-14, 7, 7]);
  pane('#fff4e4', 1.6, 12, 9, [13, 6, 10]);
  pane('#c9a67c', 1, 40, 40, [0, -8, 0]);
  return room;
}

/** Daylight from a window to the left of the table: one soft sun, and the room giving some of it back. */
export function addDaylight(scene: THREE.Scene, renderer: THREE.WebGLRenderer): { sun: THREE.DirectionalLight; drop: () => void } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = windowRoom(), env = pmrem.fromScene(room, 0.02);
  room.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  scene.environment = env.texture;
  scene.environmentIntensity = 0.72;
  const sun = new THREE.DirectionalLight('#fffaf0', 2.1);
  sun.position.set(-7, 8.5, 8);
  sun.target.position.set(0, 1.5, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  scene.add(sun, sun.target);
  return { sun, drop: () => { env.dispose(); pmrem.dispose(); sun.dispose(); } };
}
