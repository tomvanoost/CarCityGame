import * as THREE from 'three';
import { NIGHT } from '../city/materials';
import { SKY } from './sky';
import { WEATHER } from './weather';

/**
 * Sun glints: now and then a little white star twinkles on top of your car (front of the roof, the
 * hood), where the sun would reflect towards you. Only by day and not in the rain. One Points draw call
 * with at most 4 sprites, a child of the car (so it moves with it); hidden when nothing twinkles.
 */
export class Glints {
  readonly points: THREE.Points;
  private alpha: Float32Array;
  private geo = new THREE.BufferGeometry();
  private mat: THREE.ShaderMaterial;
  private timers: number[];
  private spots: THREE.Vector3[];
  private v = new THREE.Vector3();
  private r = new THREE.Vector3();

  constructor(spots: THREE.Vector3[]) {
    this.spots = spots;
    this.alpha = new Float32Array(Math.max(1, spots.length));
    this.timers = spots.map(() => 1 + Math.random() * 4);
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap((p) => [p.x, p.y, p.z]), 3));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float alpha;
        uniform float uScale;
        varying float vA;
        void main() {
          vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // ~1 m across (the rays are thin), never tiny on screen; pulled a bit towards the camera so the roof doesn't hide it.
          mv.xyz *= 1.0 - 0.25 / max(1.0, length(mv.xyz));
          gl_PointSize = clamp(uScale * 1.0 / -mv.z, 20.0, 90.0) * (0.6 + 0.4 * alpha);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          // A bright little core with four thin rays (a classic sparkle), turned 45° a bit for fun.
          float core = exp(-dot(p, p) * 22.0);
          float rays = exp(-abs(p.x) * 26.0) * (1.0 - abs(p.y)) + exp(-abs(p.y) * 26.0) * (1.0 - abs(p.x));
          vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
          float diag = (exp(-abs(q.x) * 30.0) * (1.0 - abs(q.y)) + exp(-abs(q.y) * 30.0) * (1.0 - abs(q.x))) * 0.35;
          float a = (core + rays * 0.9 + diag) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vec3(1.0, 0.98, 0.9) * a, a);
        }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
    this.points.name = 'CCG_GLINTS';
  }

  /** Every frame. show: driving in the sun (third person); camera for the size and the reflection. */
  update(dt: number, show: boolean, camera: THREE.PerspectiveCamera, viewportHeight: number) {
    const day = 1 - Math.min(1, NIGHT.value * 2.5);
    const ok = show && day > 0.2 && WEATHER.wet.value < 0.3 && this.spots.length > 0;
    let any = false;
    for (let i = 0; i < this.spots.length; i++) {
      let a = 0;
      if (ok) {
        this.timers[i] -= dt;
        if (this.timers[i] < -0.45) this.timers[i] = 2 + Math.random() * 4; // the next twinkle
        if (this.timers[i] < 0) {
          // A quick flash: up and down in ~0.45 s, stronger when the sun reflects towards the camera.
          const k = -this.timers[i] / 0.45;
          this.points.localToWorld(this.v.copy(this.spots[i]));
          const toCam = this.v.subVectors(camera.position, this.v).normalize();
          this.r.copy(SKY.sunDir).reflect(new THREE.Vector3(0, 1, 0)).negate(); // the sun mirrored in a flat roof
          const facing = 0.45 + 0.55 * Math.max(0, toCam.dot(this.r));
          a = Math.sin(k * Math.PI) * facing * day;
        }
      }
      this.alpha[i] = a;
      if (a > 0.01) any = true;
    }
    this.points.visible = any;
    if (!any) return;
    (this.geo.getAttribute('alpha') as THREE.BufferAttribute).needsUpdate = true;
    this.mat.uniforms.uScale.value = viewportHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
    this.points.removeFromParent();
  }
}
