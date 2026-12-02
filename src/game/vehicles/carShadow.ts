import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Your car's own shadow, drawn every frame so it never lags behind. The sun's shadow map is only redrawn
 * every 3 m you move (cheap on tablets), which left your car's shadow up to 3 m behind it; so your car
 * doesn't cast into that map any more, and instead a simple car shape (body, cabin, four wheels) is
 * flattened onto the ground along the sun's direction in the vertex shader. A depth test darkens each
 * pixel only once (the parts overlap); two slightly bigger, fainter copies give it a soft edge. One draw
 * call (three instances; fewer than the car's parts in the shadow map).
 */
export class CarShadow {
  readonly mesh: THREE.InstancedMesh;
  private mat: THREE.ShaderMaterial;

  /** dims: the car's width, length, height (m); sunDir: the shared sun direction (towards the sun). */
  constructor(dims: { width: number; length: number; height: number; bike?: boolean; person?: boolean }, sunDir: THREE.Vector3) {
    const { width: w, length: l, height: h } = dims;
    // Rounded shapes (squashed spheres): their shadow has soft, car-like curves, not box corners.
    const parts: THREE.BufferGeometry[] = dims.person ? [
      // Someone on foot (about 1.7 m): two legs, the body with the arms, and the head.
      new THREE.SphereGeometry(0.5, 10, 8).scale(0.15, 0.85, 0.17).translate(-0.1, 0.43, 0),
      new THREE.SphereGeometry(0.5, 10, 8).scale(0.15, 0.85, 0.17).translate(0.1, 0.43, 0),
      new THREE.SphereGeometry(0.5, 12, 8).scale(0.5, 0.62, 0.26).translate(0, 1.08, 0),
      new THREE.SphereGeometry(0.5, 12, 8).scale(0.3, 0.32, 0.3).translate(0, 1.55, 0),
    ] : dims.bike ? [
      // A bike with its rider: two thin wheels, a thin frame and the rider sitting upright on it.
      new THREE.CylinderGeometry(0.33, 0.33, 0.08, 16).rotateZ(Math.PI / 2).translate(0, 0.33, l * 0.33),
      new THREE.CylinderGeometry(0.33, 0.33, 0.08, 16).rotateZ(Math.PI / 2).translate(0, 0.33, -l * 0.33),
      new THREE.SphereGeometry(0.5, 12, 6).scale(0.18, 0.35, l * 0.7).translate(0, 0.62, 0),
      new THREE.SphereGeometry(0.5, 12, 8).scale(0.42, 0.85, 0.32).translate(0, 1.15, -l * 0.08), // the rider
      new THREE.SphereGeometry(0.5, 10, 6).scale(0.24, 0.26, 0.24).translate(0, 1.7, -l * 0.02), // head (helmet)
    ] : [
      new THREE.SphereGeometry(0.5, 20, 10).scale(w * 0.98, h * 0.55, l * 0.98).translate(0, h * 0.42, 0), // body
      new THREE.SphereGeometry(0.5, 16, 8).scale(w * 0.8, h * 0.5, l * 0.55).translate(0, h * 0.72, -l * 0.05), // cabin
    ];
    for (const p of parts) { p.deleteAttribute('uv'); p.deleteAttribute('normal'); }
    const geo = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
    parts.forEach((p) => p.dispose());
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: sunDir }, uGround: { value: 0 }, uStrength: { value: 0.4 } },
      transparent: true,
      // Each pixel once: all parts land on the same flat plane, so with depth writing and a strict "less"
      // test the first part drawn there wins and the others (at exactly the same depth) are skipped.
      depthWrite: true, depthFunc: THREE.LessDepth,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: `
        uniform vec3 uSun;
        uniform float uGround;
        attribute float aGrow, aAlpha;
        varying float vAlpha;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          // Along the sun's rays down to the ground (a low sun: long, but not endless).
          vec3 s = normalize(uSun);
          float t = (w.y - uGround) / max(s.y, 0.18);
          w.xz -= s.xz * t;
          // Soft edge: the 2nd and 3rd copy are a little bigger (around the object's foot) and fainter;
          // where a smaller copy was already drawn the depth test skips them, so only rings remain.
          vec2 o = modelMatrix[3].xz;
          w.xz = o + (w.xz - o) * aGrow;
          w.y = uGround + 0.07; // just above the road (roads and lines sit a few cm up)
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform float uStrength;
        varying float vAlpha;
        void main() { gl_FragColor = vec4(0.03, 0.05, 0.1, uStrength * vAlpha); }`,
    });
    // Three copies in one draw call: the core, then two soft rings (drawn in this order).
    geo.setAttribute('aGrow', new THREE.InstancedBufferAttribute(new Float32Array([1, 1.06, 1.12]), 1));
    geo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array([1, 0.55, 0.22]), 1));
    this.mesh = new THREE.InstancedMesh(geo, this.mat, 3);
    for (let i = 0; i < 3; i++) this.mesh.setMatrixAt(i, new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** Every frame: the ground under the car and how strong the sun's shadows are now (0..1). */
  update(groundY: number, strength: number) {
    this.mat.uniforms.uGround.value = groundY;
    this.mat.uniforms.uStrength.value = 0.26 * strength;
    this.mesh.visible = strength > 0.02;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.removeFromParent();
  }
}
