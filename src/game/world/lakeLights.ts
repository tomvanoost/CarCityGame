import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRIDGE, LAKE } from '../city/outskirts';
import { NIGHT } from '../city/materials';
import { groundHeight } from '../play/collision';

/** Bridge lamps over the water: every this many meters, on both sides. */
const STEP = 40;

/**
 * Lamps along the car bridge over the lake, and at night their warm light shimmering on the water:
 * a long wobbly streak under each lamp that always stretches towards you, like a real reflection.
 * Posts + heads are one merged mesh (the heads glow after dark); the reflections are one instanced
 * mesh of flat additive quads (the ripples in the shader), turned towards the camera every frame and
 * only drawn at night near the lake. 2 draw calls.
 */
export class LakeLights {
  readonly group = new THREE.Group();
  private posts: THREE.Mesh;
  private heads: THREE.Mesh;
  private headMat: THREE.MeshBasicMaterial;
  private refl: THREE.InstancedMesh;
  private reflMat: THREE.ShaderMaterial;
  private lamps: { x: number; z: number; y: number }[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private up = new THREE.Vector3(0, 1, 0);

  constructor() {
    const postParts: THREE.BufferGeometry[] = [], headParts: THREE.BufferGeometry[] = [];
    const inLake = (x: number, z: number) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2 < 0.97;
    for (let z = BRIDGE.z0 + BRIDGE.ramp + 20; z <= BRIDGE.z1 - BRIDGE.ramp - 20; z += STEP) {
      for (const s of [-1, 1]) {
        const x = BRIDGE.x + s * (BRIDGE.half + 0.15);
        if (!inLake(x, z)) continue;
        const y = groundHeight(BRIDGE.x + s * (BRIDGE.half - 1), z);
        this.lamps.push({ x, z, y });
        postParts.push(new THREE.CylinderGeometry(0.06, 0.08, 4, 6).translate(x, y + 2, z));
        postParts.push(new THREE.BoxGeometry(0.7, 0.07, 0.07).translate(x - s * 0.3, y + 4, z)); // arm over the deck
        headParts.push(new THREE.SphereGeometry(0.28, 10, 6).translate(x - s * 0.6, y + 3.85, z));
      }
    }
    this.posts = new THREE.Mesh(mergeGeometries(postParts)!, new THREE.MeshStandardMaterial({ color: '#2f3640', roughness: 0.5, metalness: 0.4 }));
    this.posts.castShadow = true;
    this.headMat = new THREE.MeshBasicMaterial({ color: '#f4ead2', toneMapped: false });
    this.heads = new THREE.Mesh(mergeGeometries(headParts)!, this.headMat);
    postParts.concat(headParts).forEach((g) => g.dispose());

    // Reflections: a flat quad from the lamp's spot on the water towards the viewer (local +Z = towards you).
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const seed = new Float32Array(this.lamps.map((_, i) => i * 7.13 + 1.7));
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
    this.reflMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uNight: NIGHT },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float seed;
        varying vec2 vUv;
        varying float vSeed;
        void main() {
          vUv = vec2(position.x + 0.5, position.z);
          vSeed = seed;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime, uNight;
        varying vec2 vUv;
        varying float vSeed;
        float h(float p) { return fract(sin(p * 127.1) * 43758.5453); }
        void main() {
          // Broken horizontal ripples: thin bands across the streak that flicker and drift.
          float row = floor(vUv.y * 46.0);
          float band = step(0.35, h(row + floor(uTime * 3.0 + vSeed) * 13.7 + vSeed));
          // Each band wobbles sideways a little and is a bit shorter or longer.
          float wob = (h(row * 1.7 + vSeed + floor(uTime * 2.0)) - 0.5) * 0.35;
          float across = 1.0 - smoothstep(0.08, 0.5, abs(vUv.x - 0.5 - wob) / (0.55 + 0.45 * h(row + 3.1)));
          // Brightest right under the lamp, fading towards you.
          float along = smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(0.15, 0.95, vUv.y));
          float a = across * band * along * smoothstep(0.3, 0.8, uNight) * 1.5;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * a, 1.0);
        }`,
    });
    this.refl = new THREE.InstancedMesh(geo, this.reflMat, Math.max(1, this.lamps.length));
    this.refl.count = this.lamps.length;
    this.refl.frustumCulled = false;
    this.refl.renderOrder = 2;
    this.refl.visible = false;
    this.group.add(this.posts, this.heads, this.refl);
  }

  /** Every frame: the camera (the streaks turn towards it). */
  update(dt: number, cam: THREE.Vector3) {
    const night = NIGHT.value;
    // Lamp heads: pale by day, warm glowing after dark.
    this.headMat.color.setRGB(0.95 + 0.9 * night, 0.92 + 0.35 * night, 0.82 - 0.3 * night);
    const near = Math.hypot(cam.x - LAKE.x, cam.z - LAKE.z) < Math.max(LAKE.rx, LAKE.rz) + 450;
    this.refl.visible = night > 0.3 && near && cam.y > -0.5;
    if (!this.refl.visible) return;
    this.reflMat.uniforms.uTime.value += dt;
    this.lamps.forEach((l, i) => {
      const dx = cam.x - l.x, dz = cam.z - l.z, d = Math.hypot(dx, dz);
      // The streak gets longer the further away (and lower) you look from.
      const len = THREE.MathUtils.clamp(d * 0.8, 10, 170), w = THREE.MathUtils.clamp(d * 0.015, 0.9, 3);
      this.q.setFromAxisAngle(this.up, Math.atan2(dx, dz));
      this.m.compose(new THREE.Vector3(l.x, 0.03, l.z), this.q, new THREE.Vector3(w, 1, len));
      this.refl.setMatrixAt(i, this.m);
    });
    this.refl.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.group.removeFromParent();
  }
}
