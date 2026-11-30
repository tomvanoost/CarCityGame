import * as THREE from 'three';
import { A2_POINTS, DESERT, DESERT_TOWN, FARM_ROAD, desertAmount } from '../city/outskirts';
import { groundHeight } from '../play/collision';
import { SKY } from './sky';

/** How strong the mirage is (0..1) at this game time (minutes since midnight): the hot middle of the day. */
export function heatAmount(clock: number): number {
  const h = ((clock / 60) % 24 + 24) % 24;
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(10.5, 12, h) * (1 - s(15, 16.5, h));
}

/** The straight desert roads (not in the desert town, where buildings stand along the street). */
const ROADS: { ax: number; az: number; bx: number; bz: number }[] = [
  { ax: DESERT.x0 + 60, az: 0, bx: DESERT_TOWN.x0 - 20, bz: 0 }, // the east road
  { ax: FARM_ROAD.x, az: DESERT_TOWN.z1 + 20, bx: FARM_ROAD.x, bz: DESERT.z1 - 40 }, // south to the farms
  { ax: A2_POINTS[5].x, az: DESERT.z0 + 40, bx: A2_POINTS[5].x, bz: A2_POINTS[5].z - 20 }, // the A2 coming down from the north
];
/** These are highways: a pool in each carriageway, this far from the middle line (m). */
const LANE = 4.6;
/** Distances ahead of the camera (m) where a mirage pool lies: they keep their distance as you drive on. */
const AHEAD = [52, 78, 108, 145];

/**
 * Heat shimmer: around midday on the desert roads a faint, wobbling "wet" mirage lies on the asphalt
 * far ahead, the color of the sky near the horizon, and it stays ahead however far you drive (it's
 * never reached, like a real one). A handful of flat transparent quads in one instanced mesh, the
 * ripple in the shader; hidden (no draw call) outside the desert, in the rain and the rest of the day.
 */
export class HeatShimmer {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private dir = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const seed = new Float32Array(AHEAD.length * 2).map((_, i) => i * 17.3 + 3.1);
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uSky: { value: SKY.horizon } },
      transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: `
        attribute float seed;
        varying vec2 vUv;
        varying float vSeed, vFade;
        varying vec3 vWorld;
        void main() {
          vUv = position.xz + 0.5;
          vSeed = seed;
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          // Only far away: up close a mirage isn't there any more.
          float d = length(cameraPosition.xz - w.xz);
          vFade = smoothstep(34.0, 62.0, d) * (1.0 - smoothstep(175.0, 220.0, d));
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uTime, uStrength;
        uniform vec3 uSky;
        varying vec2 vUv;
        varying float vSeed, vFade;
        varying vec3 vWorld;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
        void main() {
          // Soft blob edges, a bit ragged.
          vec2 c = (vUv - 0.5) * 2.0;
          float edge = 1.0 - smoothstep(0.45, 1.0, length(c * vec2(1.0, 0.8)) + (n(vUv * 4.0 + vSeed) - 0.5) * 0.35);
          // Hot air: thin wavering bands that drift and flicker.
          vec2 p = vWorld.xz * 0.35;
          float wob = n(p + vec2(uTime * 0.7, vSeed)) * 0.6 + n(p * 2.7 - vec2(0.0, uTime * 1.3)) * 0.4;
          float bands = 0.55 + 0.45 * sin(vWorld.x * 1.7 + vWorld.z * 1.7 + wob * 6.0 + uTime * 2.2);
          float a = edge * mix(0.45, 1.0, bands) * smoothstep(0.15, 0.6, wob) * vFade * uStrength * 0.95;
          if (a < 0.003) discard;
          gl_FragColor = vec4(mix(uSky, vec3(1.0), 0.25), a);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, AHEAD.length * 2);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  /** Every frame: the game clock (minutes), the camera and how much it rains (0..1). */
  update(dt: number, clock: number, camera: THREE.Camera, rain: number) {
    const cam = camera.position;
    const k = heatAmount(clock) * desertAmount(cam.x, cam.z) * (1 - Math.min(1, rain * 3));
    // The road you're on (within 40 m of it).
    let road: (typeof ROADS)[number] | null = null, along = 0;
    for (const r of ROADS) {
      const dx = r.bx - r.ax, dz = r.bz - r.az, len = Math.hypot(dx, dz);
      const t = ((cam.x - r.ax) * dx + (cam.z - r.az) * dz) / len;
      const px = r.ax + (dx / len) * t, pz = r.az + (dz / len) * t;
      if (t > -60 && t < len + 60 && Math.hypot(cam.x - px, cam.z - pz) < 40) { road = r; along = t; break; }
    }
    this.mesh.visible = k > 0.02 && !!road;
    if (!this.mesh.visible || !road) return;
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uStrength.value = k;
    // Ahead = the way the camera looks, along the road.
    const dx = road.bx - road.ax, dz = road.bz - road.az, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    camera.getWorldDirection(this.dir);
    const sign = this.dir.x * ux + this.dir.z * uz >= 0 ? 1 : -1;
    this.q.setFromAxisAngle(this.up, Math.atan2(ux, uz));
    const s = new THREE.Vector3();
    AHEAD.forEach((d, i) => {
      for (const lane of [-1, 1]) {
        // Each pool a bit further or nearer than the other side's, so they don't line up.
        const t = along + sign * (d + lane * 6 + 3);
        const x = road!.ax + ux * t, z = road!.az + uz * t;
        // Drifting a little sideways inside its carriageway.
        const side = lane * LANE + Math.sin(this.mat.uniforms.uTime.value * 0.05 + i * 2.1 + lane) * 1.2;
        const off = t < -10 || t > len + 10; // past the road's end: nothing there
        s.set(off ? 0 : 5.5, 1, off ? 0 : 18 + i * 5);
        this.m.compose(new THREE.Vector3(x - uz * side, groundHeight(x, z) + 0.05, z + ux * side), this.q, s);
        this.mesh.setMatrixAt(i * 2 + (lane > 0 ? 1 : 0), this.m);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
