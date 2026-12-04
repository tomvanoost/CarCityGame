import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FLOAT_STAND } from '../city/outskirts';
import { groundHeight } from './collision';

const COUNT = 18;
const COLORS = ['#ff4d6d', '#ffd43b', '#4dabf7', '#51cf66', '#ff922b', '#cc5de8'];

/**
 * A line of colorful pennant flags over the beach by the float stand, between two poles, fluttering in the
 * wind (in the vertex shader: the tips swing most). The flags are one InstancedMesh; the poles and the line
 * one small merged mesh.
 */
export class Flags {
  readonly group = new THREE.Group();
  /** The line runs from a to b (x, z), about 3 m up. */
  readonly a: { x: number; z: number };
  readonly b: { x: number; z: number };
  private uTime = { value: 0 };
  private flags: THREE.InstancedMesh;
  /** The poles and the line (they never move: merged with other beach things by the game). */
  readonly poles: THREE.Mesh;

  constructor() {
    this.a = { x: FLOAT_STAND.x - 15, z: FLOAT_STAND.z + 2.5 };
    this.b = { x: FLOAT_STAND.x + 20, z: FLOAT_STAND.z + 2.5 };
    const ya = groundHeight(this.a.x, this.a.z), yb = groundHeight(this.b.x, this.b.z), H = 3.4;
    const along = (t: number) => {
      const x = this.a.x + (this.b.x - this.a.x) * t, z = this.a.z + (this.b.z - this.a.z) * t;
      return new THREE.Vector3(x, ya + (yb - ya) * t + H - 0.9 * (1 - (2 * t - 1) ** 2), z); // sagging in the middle
    };
    // Poles and the line (a chain of thin segments following the sag).
    const parts: THREE.BufferGeometry[] = [];
    const white = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g; };
    for (const [p, y] of [[this.a, ya], [this.b, yb]] as const) parts.push(white(new THREE.CylinderGeometry(0.05, 0.06, H + 0.2, 6).translate(p.x, y + (H + 0.2) / 2, p.z)));
    const N = 24;
    for (let i = 0; i < N; i++) {
      const p0 = along(i / N), p1 = along((i + 1) / N), len = p0.distanceTo(p1);
      const seg = new THREE.CylinderGeometry(0.012, 0.012, len, 4);
      seg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()));
      seg.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
      parts.push(white(seg));
    }
    this.poles = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: 0.7 }));
    parts.forEach((p) => p.dispose());
    this.poles.castShadow = true;
    // One pennant: a triangle hanging down from the line (flat in the x-y plane, both sides lit).
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, -0.55, 0], 3));
    tri.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          // Flutter: the tip (lower down) swings back and forth in the wind, each flag a bit out of step.
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 1.7;
          #else
            float ph = 0.0;
          #endif
          float tip = -position.y / 0.55;
          transformed.z += sin(uTime * 4.5 + ph) * 0.16 * tip + sin(uTime * 9.0 + ph * 1.3) * 0.04 * tip;`);
    };
    mat.customProgramCacheKey = () => 'beachFlags1';
    this.flags = new THREE.InstancedMesh(tri, mat, COUNT);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-(this.b.z - this.a.z), this.b.x - this.a.x));
    for (let i = 0; i < COUNT; i++) {
      const p = along((i + 0.5) / COUNT);
      this.flags.setMatrixAt(i, m.compose(p, q, new THREE.Vector3(1, 1, 1)));
      this.flags.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length]));
    }
    this.flags.castShadow = true;
    this.flags.computeBoundingSphere();
    this.group.add(this.poles, this.flags);
  }

  /** Are you (x, z) walking under the flags? */
  under(x: number, z: number) {
    const lo = Math.min(this.a.x, this.b.x), hi = Math.max(this.a.x, this.b.x);
    return x > lo + 2 && x < hi - 2 && Math.abs(z - (this.a.z + this.b.z) / 2) < 1.5;
  }

  update(dt: number) { this.uTime.value += dt; }

  dispose() {
    for (const o of [this.flags, this.poles]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.flags.dispose();
    this.group.removeFromParent();
  }
}
