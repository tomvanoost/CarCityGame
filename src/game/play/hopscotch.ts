import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

export const CHALK_PICTURES = ['sun', 'flower', 'house', 'car'] as const;

const paint = (g: THREE.BufferGeometry, color: string) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
};

/** The four chalk pictures side by side in a 1024×256 canvas (colorful, a bit rough like real chalk). */
function pictureAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d')!;
  g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9;
  const col = (s: string) => { g.strokeStyle = s; g.fillStyle = s; };
  // 0: a sun with rays and a smile.
  g.save(); g.translate(128, 128);
  col('rgba(255,214,60,0.95)'); g.beginPath(); g.arc(0, 0, 48, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 64, Math.sin(a) * 64); g.lineTo(Math.cos(a) * 100, Math.sin(a) * 100); g.stroke(); }
  col('rgba(255,140,60,0.95)'); g.beginPath(); g.arc(-16, -10, 6, 0, Math.PI * 2); g.arc(16, -10, 6, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(0, 6, 24, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  g.restore();
  // 1: a flower with a stem and leaves.
  g.save(); g.translate(384, 128);
  col('rgba(110,210,90,0.95)'); g.beginPath(); g.moveTo(0, 10); g.lineTo(0, 110); g.stroke();
  g.beginPath(); g.ellipse(-24, 70, 22, 10, -0.5, 0, Math.PI * 2); g.ellipse(24, 85, 22, 10, 0.5, 0, Math.PI * 2); g.stroke();
  col('rgba(255,110,170,0.95)');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.arc(Math.cos(a) * 36, -40 + Math.sin(a) * 36, 22, 0, Math.PI * 2); g.stroke(); }
  col('rgba(255,214,60,0.95)'); g.beginPath(); g.arc(0, -40, 18, 0, Math.PI * 2); g.fill();
  g.restore();
  // 2: a house with a roof, a door, a window and a chimney.
  g.save(); g.translate(640, 140);
  col('rgba(120,180,255,0.95)'); g.strokeRect(-70, -30, 140, 110);
  col('rgba(255,90,80,0.95)'); g.beginPath(); g.moveTo(-85, -30); g.lineTo(0, -105); g.lineTo(85, -30); g.closePath(); g.stroke();
  g.strokeRect(36, -95, 18, 34);
  col('rgba(255,214,60,0.95)'); g.strokeRect(-48, -5, 36, 34);
  col('rgba(190,120,255,0.95)'); g.strokeRect(14, 10, 32, 70);
  g.restore();
  // 3: a car with two wheels and windows.
  g.save(); g.translate(896, 140);
  col('rgba(255,120,60,0.95)'); g.beginPath(); g.moveTo(-100, 30); g.lineTo(-100, -5); g.lineTo(-55, -10); g.lineTo(-30, -55); g.lineTo(40, -55); g.lineTo(65, -10); g.lineTo(100, -5); g.lineTo(100, 30); g.closePath(); g.stroke();
  col('rgba(120,200,255,0.95)'); g.beginPath(); g.moveTo(-22, -45); g.lineTo(-40, -12); g.lineTo(0, -12); g.lineTo(0, -45); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(10, -45); g.lineTo(10, -12); g.lineTo(52, -12); g.lineTo(34, -45); g.closePath(); g.stroke();
  col('rgba(240,240,240,0.95)'); g.beginPath(); g.arc(-55, 32, 22, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(55, 32, 22, 0, Math.PI * 2); g.stroke();
  g.restore();
  // Chalky: rub out little specks everywhere.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.5})`; g.fillRect(Math.random() * 1024, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.repeat.set(0.25, 1);
  return t;
}

/**
 * A pot of colored chalk by the hopscotch, and the big chalk picture you draw on the path next to it
 * (one of four: sun, flower, house, car). The pot is one small merged mesh, the picture one decal.
 */
export class ChalkArt {
  readonly group = new THREE.Group();
  /** Where you stand to draw. */
  readonly front: { x: number; z: number };
  private decal: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  private fade = 0;

  constructor(hop: Hopscotch) {
    const e = hop.end;
    // The pot at the side of the path, the picture just past the hopscotch's "home".
    const px = e.x + 1.3, pz = e.z + 0.6;
    const parts: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.13, 0.11, 0.2, 12).translate(0, 0.1, 0), '#4a90d9')];
    ['#ff5a5a', '#ffd23c', '#6ed25a', '#ff7ab6', '#ffffff'].forEach((c, i) => {
      const a = (i / 5) * Math.PI * 2;
      parts.push(paint(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 6).rotateZ(0.25 * Math.cos(a)).rotateX(0.25 * Math.sin(a)).translate(Math.cos(a) * 0.05, 0.25, Math.sin(a) * 0.05), c));
    });
    const pot = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    parts.forEach((g) => g.dispose());
    pot.position.set(px, groundHeight(px, pz), pz);
    pot.castShadow = true;
    this.front = { x: e.x + 0.6, z: pz };
    this.mat = new THREE.MeshStandardMaterial({ map: pictureAtlas(), transparent: true, opacity: 0, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // Reads the right way up for someone coming from the hopscotch (walking south).
    this.decal = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2).rotateY(Math.PI), this.mat);
    const dz = e.z + 2.2;
    this.decal.position.set(e.x, groundHeight(e.x, dz) + 0.02, dz);
    this.decal.renderOrder = 1;
    this.decal.receiveShadow = true;
    this.decal.visible = false;
    this.group.add(pot, this.decal);
  }

  /** Show picture `i` (0..3); `animate`: fade it in as if just drawn. */
  show(i: number, animate: boolean) {
    this.mat.map!.offset.set(i * 0.25, 0);
    this.decal.visible = true;
    this.fade = animate ? 0 : 1;
    this.mat.opacity = this.fade;
  }

  update(dt: number) {
    if (this.fade >= 1) return;
    this.fade = Math.min(1, this.fade + dt / 1.5);
    this.mat.opacity = this.fade;
  }

  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material as THREE.MeshStandardMaterial; mm.map?.dispose(); mm.dispose(); } });
    this.group.removeFromParent();
  }
}
