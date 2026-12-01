import * as THREE from 'three';
import { WEATHER } from './weather';

const COUNT = 14;
/** Seconds a footprint stays (fading out). */
const LIFE = 7;
/** A step every this many meters. */
const STRIDE = 0.62;

/** A soft dark shoe print (sole and heel), drawn once on a small canvas. */
function printTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.filter = 'blur(1.5px)';
  g.beginPath(); g.ellipse(16, 20, 10, 16, 0, 0, Math.PI * 2); g.fill(); // sole
  g.beginPath(); g.ellipse(16, 50, 8, 10, 0, 0, Math.PI * 2); g.fill(); // heel
  return new THREE.CanvasTexture(c);
}

/**
 * Wet footprints: right after a rain shower, while the streets are still wet, walking leaves a short
 * trail of darker footprints (left, right, left...) that fade out after a few seconds; none once the
 * street is dry. One instanced mesh of at most 14 small decals.
 */
export class Footprints {
  readonly mesh: THREE.InstancedMesh;
  private born = new Float32Array(COUNT).fill(-99);
  private fade: THREE.InstancedBufferAttribute;
  private next = 0;
  private side = 1;
  private walked = 0;
  private last: { x: number; z: number } | null = null;
  private time = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);

  constructor() {
    const geo = new THREE.PlaneGeometry(0.13, 0.28).rotateX(-Math.PI / 2);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
    geo.setAttribute('fade', this.fade);
    const mat = new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: printTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    // Each print fades on its own (per-instance opacity).
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade;\nvarying float vFade;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= vFade * 0.32;');
    };
    mat.customProgramCacheKey = () => 'footprints1';
    this.mesh = new THREE.InstancedMesh(geo, mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    for (let i = 0; i < COUNT; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
  }

  /** Every frame: where you walk (null when driving / riding) and whether it rains right now. */
  update(dt: number, walker: { x: number; y: number; z: number; heading: number } | null, raining: boolean) {
    this.time += dt;
    const wet = WEATHER.wet.value;
    // Only after the rain (while it pours you can't see prints anyway) and while it's still wet.
    if (walker && wet > 0.15 && !raining) {
      if (this.last) this.walked += Math.hypot(walker.x - this.last.x, walker.z - this.last.z);
      this.last = { x: walker.x, z: walker.z };
      if (this.walked >= STRIDE) {
        this.walked = 0;
        this.side = -this.side;
        const s = Math.sin(walker.heading), c = Math.cos(walker.heading);
        const x = walker.x + c * 0.11 * this.side, z = walker.z - s * 0.11 * this.side;
        this.q.setFromAxisAngle(this.up, walker.heading);
        this.m.compose(new THREE.Vector3(x, walker.y + 0.02, z), this.q, new THREE.Vector3(1, 1, 1));
        this.mesh.setMatrixAt(this.next, this.m);
        this.born[this.next] = this.time;
        this.next = (this.next + 1) % COUNT;
        this.mesh.instanceMatrix.needsUpdate = true;
      }
    } else this.last = walker ? { x: walker.x, z: walker.z } : null;
    let any = false;
    for (let i = 0; i < COUNT; i++) {
      const f = Math.max(0, 1 - (this.time - this.born[i]) / LIFE) * Math.min(1, wet * 2);
      this.fade.setX(i, f);
      if (f > 0.01) any = true;
    }
    this.fade.needsUpdate = true;
    this.mesh.visible = any;
  }

  dispose() {
    this.mesh.geometry.dispose();
    const mat = this.mesh.material as THREE.MeshBasicMaterial;
    mat.alphaMap?.dispose();
    mat.dispose();
    this.mesh.removeFromParent();
  }
}
