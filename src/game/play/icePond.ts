import * as THREE from 'three';
import type { CityLayout, Collider } from '../city/layout';
import { groundHeight } from './collision';

/** The park pond is frozen on cold mornings, from 5:00 to 8:00 game time. */
/** Height of the ice above the ground (above the lily pads). */
export const ICE = 0.3;

export function pondFrozen(clock: number): boolean {
  const h = ((clock / 60) % 24 + 24) % 24;
  return h >= 5 && h < 8;
}

/**
 * Ice on the park pond on cold mornings: a smooth white-blue disc with a snowy rim. While it is frozen
 * you can walk onto it and slide around on skates (the pond's wall is switched off for people, not for
 * cars). One mesh, only drawn while frozen.
 */
export class IcePond {
  readonly mesh: THREE.Mesh;
  readonly pond: { x: number; z: number; r: number };
  frozen = false;
  private wall: Collider | undefined;

  constructor(L: CityLayout) {
    const pd = L.park.pond;
    this.pond = { x: pd.x, z: pd.z, r: pd.r };
    // The pond's square wall in the collision boxes (marked "water" while frozen: people may walk on).
    this.wall = L.colliders.find((c) => Math.abs(c.x0 - (pd.x - pd.r)) < 0.01 && Math.abs(c.z0 - (pd.z - pd.r)) < 0.01);
    const geo = new THREE.CircleGeometry(pd.r + 0.4, 64, 0, Math.PI * 2).rotateX(-Math.PI / 2);
    // Colors: clear blue ice in the middle, whiter towards the edge (a bit of snow along the bank).
    const pos = geo.getAttribute('position'), col = new Float32Array(pos.count * 3);
    const mid = new THREE.Color('#bfe3f2'), edge = new THREE.Color('#f4f9fc'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getZ(i)) / (pd.r + 0.4);
      c.copy(mid).lerp(edge, Math.pow(d, 3));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.05, envMapIntensity: 1.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.mesh.position.set(pd.x, groundHeight(pd.x, pd.z) + ICE, pd.z);
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** Inside the pond (on the ice when frozen)? */
  inside(x: number, z: number) { return Math.hypot(x - this.pond.x, z - this.pond.z) < this.pond.r; }

  /** Every frame (cheap): freeze or thaw with the game clock. */
  update(clock: number) {
    const f = pondFrozen(clock);
    if (f === this.frozen) return;
    this.frozen = f;
    this.mesh.visible = f;
    if (this.wall) this.wall.water = f;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
    if (this.wall) this.wall.water = false;
  }
}
