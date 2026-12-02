import * as THREE from 'three';
import { sunShafts } from './sunShafts';
import { SKY } from './sky';

const COUNT = 140;
/** The dust lives in a box this many meters around the camera (it wraps around as you move). */
const R = 9;

/**
 * Golden hour dust: at sunrise and sunset a few tiny sparkles of dust drift slowly through the air
 * around you, lighting up warm when you look towards the low sun (like dust in a sunbeam). One small
 * Points object that follows the camera (the motes wrap around in the shader); hidden (no draw call)
 * the rest of the day, at night and in the rain.
 */
export class GoldenDust {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;

  constructor() {
    const pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      pos.set([(Math.random() * 2 - 1) * R, Math.random() * 4, (Math.random() * 2 - 1) * R], i * 3);
      seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uSun: { value: SKY.sunDir }, uPx: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `
        attribute float seed;
        uniform float uTime, uStrength, uPx;
        uniform vec3 uSun;
        varying float vA;
        void main() {
          // Slow drift and a lazy wobble; wrapped into the box around the camera.
          vec3 p = position + vec3(sin(uTime * 0.13 + seed) * 1.5 + uTime * 0.12, sin(uTime * 0.21 + seed * 1.7) * 0.6, cos(uTime * 0.11 + seed * 0.7) * 1.5);
          vec3 rel = mod(p - cameraPosition + vec3(${R.toFixed(1)}, 0.0, ${R.toFixed(1)}), vec3(${(2 * R).toFixed(1)}, 1e4, ${(2 * R).toFixed(1)})) - vec3(${R.toFixed(1)}, 0.0, ${R.toFixed(1)});
          vec3 w = vec3(cameraPosition.x + rel.x, p.y + 0.3, cameraPosition.z + rel.z);
          vec4 mv = viewMatrix * vec4(w, 1.0);
          float d = -mv.z;
          // Bright when you look towards the sun (light scattered forward), faint otherwise; twinkling.
          float toSun = max(dot(normalize(w - cameraPosition), normalize(uSun)), 0.0);
          float tw = 0.6 + 0.4 * sin(uTime * (1.3 + fract(seed) * 2.0) + seed * 5.0);
          vA = uStrength * tw * (0.12 + pow(toSun, 3.0) * 0.9) * smoothstep(0.6, 1.5, d) * (1.0 - smoothstep(${(R * 0.7).toFixed(1)}, ${R.toFixed(1)}, length(rel.xz)));
          gl_PointSize = uPx * clamp(26.0 / d, 1.5, 6.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          if (vA < 0.005) discard;
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = vA * (1.0 - smoothstep(0.1, 1.0, r));
          gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * a, 1.0);
        }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.points.visible = false;
  }

  /** Every frame: the game clock (minutes), how much it rains (0..1), how dark (0..1), the pixel ratio. */
  update(dt: number, clock: number, rain: number, night: number, pixelRatio: number) {
    const k = sunShafts(clock) * (1 - Math.min(1, rain * 2)) * (1 - night);
    this.points.visible = k > 0.01;
    if (!this.points.visible) return;
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uStrength.value = k;
    this.mat.uniforms.uPx.value = pixelRatio;
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
    this.points.removeFromParent();
  }
}
