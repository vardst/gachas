import * as THREE from 'three';

/**
 * Clear glass: you see it at its rim and where the window shines on it, and hardly at all
 * where you look straight through. `face` and `rim` say how milky it is there.
 */
export function glass(face: number, rim: number, side: THREE.Side = THREE.FrontSide, power = 2.6): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, roughness: 0.05, depthWrite: false, side });
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        diffuseColor.a *= mix(${face.toFixed(3)}, ${rim.toFixed(3)}, pow(1.0 - abs(dot(normal, normalize(vViewPosition))), ${power.toFixed(2)}));`)
      // A reflection is as bright on thin glass as on thick.
      .replace('#include <opaque_fragment>', `outgoingLight = totalDiffuse + min(reflectedLight.indirectSpecular * 1.5 + min(reflectedLight.directSpecular, vec3(0.25)), vec3(6.0)) / max(diffuseColor.a, 0.02);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `glass${face},${rim},${power}`;
  return m;
}
