import * as THREE from 'three';

/** Layer for shadow-only copies: the sun's shadow camera sees it, the normal cameras don't. */
export const SHADOW_ONLY_LAYER = 1;

/**
 * Shadows only from the copies near the camera. An InstancedMesh with copies all over the city would
 * otherwise draw every copy into the shadow map, also the ones far outside the shadow area (the
 * shadow pass can't cull single instances). The mesh itself stops casting shadows; a shadow-only copy
 * (on SHADOW_ONLY_LAYER, never seen by the normal cameras) holds just the copies within `radius` of
 * the camera, refreshed every `step` meters.
 */
export class NearShadows {
  readonly proxy: THREE.InstancedMesh;
  private all: THREE.Matrix4[] = [];
  private pos: { x: number; z: number }[] = [];
  private last = { x: Infinity, z: Infinity };

  constructor(mesh: THREE.InstancedMesh, private radius = 170, private step = 30) {
    for (let i = 0; i < mesh.count; i++) {
      const m = new THREE.Matrix4();
      mesh.getMatrixAt(i, m);
      this.all.push(m);
      this.pos.push({ x: m.elements[12], z: m.elements[14] });
    }
    mesh.castShadow = false;
    this.proxy = new THREE.InstancedMesh(mesh.geometry, mesh.material, Math.max(1, mesh.count));
    this.proxy.count = 0;
    this.proxy.castShadow = true;
    this.proxy.receiveShadow = false;
    this.proxy.frustumCulled = false;
    this.proxy.layers.set(SHADOW_ONLY_LAYER);
  }

  /** The camera (or what the shadows follow) is at (x, z). */
  update(x: number, z: number) {
    if (Math.hypot(x - this.last.x, z - this.last.z) < this.step) return;
    this.last = { x, z };
    const r2 = this.radius * this.radius;
    let n = 0;
    this.pos.forEach((p, i) => {
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < r2) this.proxy.setMatrixAt(n++, this.all[i]);
    });
    this.proxy.count = n;
    this.proxy.visible = n > 0;
    this.proxy.instanceMatrix.needsUpdate = true;
  }
}
