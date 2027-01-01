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
