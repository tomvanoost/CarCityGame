import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { NIGHT } from '../city/materials';
import { groundHeight } from '../play/collision';

/**
 * Far-away city lights at night: from the highways (or anywhere far out) the city, its towers and the
 * towns become a soft carpet of tiny warm lights, gently twinkling. They shine through the fog (you
 * see the city glow from far away), fade in after sunset and fade out near you (close by, the lit
 * windows themselves take over). One Points object, 1 draw call; hidden by day.
 */
export class CityLights {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;

  constructor(layout: CityLayout) {
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const pos: number[] = [], seed: number[] = [], tint: number[] = [];
    const add = (x: number, z: number, w: number, d: number, h: number, n: number) => {
      const y0 = groundHeight(x, z);
      for (let i = 0; i < n; i++) {
        // On one of the four walls, just outside it (inside the box the walls would hide it).
        const side = Math.floor(rnd() * 4), along = rnd() - 0.5, y = y0 + 2 + rnd() * Math.max(1, h - 3);
        if (side < 2) pos.push(x + along * w, y, z + (side ? 1 : -1) * (d / 2 + 0.4));
        else pos.push(x + (side === 2 ? 1 : -1) * (w / 2 + 0.4), y, z + along * d);
        seed.push(rnd() * 100);
        tint.push(rnd()); // warm yellow .. soft orange .. a few cool white
      }
    };
    for (const b of layout.buildings) add(b.x, b.z, 10 * b.scale, 10 * b.scale, 12 * b.scale, 1 + Math.floor(rnd() * 2));
    for (const t of layout.towers) add(t.x, t.z, t.w, t.d, t.h, Math.min(40, 6 + Math.floor(t.h / 3)));
    for (const b of layout.towns?.buildings ?? []) add(b.x, b.z, b.w, b.d, b.h, 1 + Math.floor(rnd() * 2));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    geo.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1));
    geo.computeBoundingSphere();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uNight: NIGHT, uPx: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `
        attribute float seed, tint;
        uniform float uTime, uNight, uPx;
        varying float vA;
        varying vec3 vCol;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float d = -mv.z;
          // Only far away: close by the buildings' own lit windows are there.
          float far = smoothstep(230.0, 420.0, length(cameraPosition.xz - position.xz));
          // Some windows go off and on now and then; all of them twinkle a little.
          float on = step(0.18, fract(seed * 0.37 + floor(uTime * 0.05 + seed) * 0.61));
          float tw = 0.7 + 0.3 * sin(uTime * (1.5 + fract(seed) * 2.5) + seed * 6.0);
          vA = far * on * tw * smoothstep(0.25, 0.8, uNight);
          vCol = tint < 0.55 ? vec3(1.0, 0.72, 0.32) : tint < 0.92 ? vec3(1.0, 0.55, 0.2) : vec3(0.8, 0.88, 1.0);
          gl_PointSize = uPx * clamp(1300.0 / d, 2.0, 4.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        varying vec3 vCol;
        void main() {
          if (vA < 0.01) discard;
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = vA * 0.9 * (1.0 - smoothstep(0.2, 1.0, r));
          gl_FragColor = vec4(vCol * a, 1.0);
        }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    this.points.visible = false;
  }

  /** Every frame. `pixelRatio`: the renderer's, so the lights keep their size on sharp screens. */
  update(dt: number, pixelRatio: number) {
    this.points.visible = NIGHT.value > 0.25;
    if (!this.points.visible) return;
    this.mat.uniforms.uTime.value += dt;
    this.mat.uniforms.uPx.value = pixelRatio;
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
    this.points.removeFromParent();
  }
}
