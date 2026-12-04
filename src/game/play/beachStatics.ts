import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges meshes that never move (the beach towel and parasol, the flag poles and line, the volleyball net) into
 * one vertex-colored mesh: one draw call instead of one each. The originals are hidden (their own code keeps them
 * for disposing). Meshes without vertex colors get their material color baked in.
 */
export function mergeStatics(meshes: THREE.Mesh[]): THREE.Mesh {
  const parts = meshes.map((m) => {
    m.updateWorldMatrix(true, false);
    let g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    if (!g.getAttribute('color')) {
      const c = (m.material as THREE.MeshStandardMaterial).color ?? new THREE.Color('#ffffff'), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    m.visible = false;
    return g;
  });
  const merged = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
  parts.forEach((p) => p.dispose());
  merged.castShadow = true;
  merged.receiveShadow = true;
  return merged;
}
