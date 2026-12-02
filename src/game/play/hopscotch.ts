import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

/** Squares in a row along the path (m apart): you hop from the start, square by square, to the end. */
const STEP = 0.65;
const SQUARES = 8;

/** The chalk drawing: 1-2-3 in a row, 4|5 side by side, 6, 7|8, and a half-circle "home" at the end. */
function chalkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 512);
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 4;
  g.lineCap = 'round';
  const row = 512 / (SQUARES + 1.4); // pixels per square (along the path, from the bottom up)
  const box = (x: number, i: number, w: number, label: string) => {
    const y = 512 - (i + 1) * row;
    g.strokeRect(x, y, w, row);
    g.font = `bold ${Math.round(row * 0.5)}px Nunito, Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, x + w / 2, y + row / 2);
  };
  // 1, 2, 3 single; 4|5 double; 6 single; 7|8 double (the hop goes through the middle line).
  box(34, 0, 60, '1'); box(34, 1, 60, '2'); box(34, 2, 60, '3');
  box(4, 3, 60, '4'); box(64, 3, 60, '5'); box(34, 4, 60, '6');
  box(4, 5, 60, '7'); box(64, 5, 60, '8');
  // Home: a half circle at the top.
  g.beginPath();
  g.arc(64, 512 - 6 * row - 2, 58, Math.PI, 0);
  g.stroke();
  // A little chalky roughness: some rubbed-out specks.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + Math.random() * 0.5})`; g.fillRect(Math.random() * 128, Math.random() * 512, 2, 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Hopscotch in the park: a chalk drawing on the path just south of the fountain. Stand at the start and
 * press "🦘 Hinkelen": you hop the squares one by one to "home". One flat decal (1 draw call).
 */
export class Hopscotch {
  readonly mesh: THREE.Mesh;
  /** Where you stand to begin (just before square 1). */
  readonly start: { x: number; z: number };
  /** Home: where the hopping ends. */
  readonly end: { x: number; z: number };

  constructor(L: CityLayout) {
    const f = L.park.fountain;
    // Along the north-south path, going south (+z) from a bit past the fountain.
    const x = f.x, z0 = f.z + 7.5;
    const len = STEP * (SQUARES + 1.4);
    this.start = { x, z: z0 - 0.6 };
    this.end = { x, z: z0 + STEP * (SQUARES + 0.4) };
    const geo = new THREE.PlaneGeometry(1.25, len).rotateX(-Math.PI / 2).rotateY(Math.PI); // square 1 at the start (north)
    const mat = new THREE.MeshStandardMaterial({ map: chalkTexture(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(x, groundHeight(x, z0 + len / 2) + 0.02, z0 + len / 2);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
  }

  dispose() {
    this.mesh.geometry.dispose();
    const m = this.mesh.material as THREE.MeshStandardMaterial;
    m.map?.dispose();
    m.dispose();
    this.mesh.removeFromParent();
  }
}
