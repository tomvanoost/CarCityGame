import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CityLayout } from '../city/layout';
import { groundHeight } from './collision';

/** Money for bringing a pile of library books to the book return box. */
export const BOOK_RETURN_REWARD = 15;

/** A pile of three library books, to carry in your hand (y up, about 25 cm). */
export function bookPileGeometry(): THREE.BufferGeometry {
  const parts = ['#e5484d', '#1f8fe0', '#ffd400'].map((col, i) =>
    paint(new THREE.BoxGeometry(0.2 - i * 0.015, 0.05, 0.15).rotateY((i - 1) * 0.18).translate(0, 0.03 + i * 0.052, 0), col));
  return mergeGeometries(parts)!;
}

/** Price of a postcard at the post office stand (post it in the lake town's letterbox). */
export const POSTCARD_PRICE = 3;

/** A postcard to carry: a little card with a blue sky, green hills and a red stamp (y up, ~15 cm). */
export function postcardGeometry(): THREE.BufferGeometry {
  return mergeGeometries([
    paint(new THREE.BoxGeometry(0.15, 0.1, 0.006).translate(0, 0.08, 0), '#fffaf0'),
    paint(new THREE.BoxGeometry(0.13, 0.05, 0.003).translate(0, 0.095, 0.0045), '#7cc4f2'),
    paint(new THREE.BoxGeometry(0.13, 0.025, 0.003).translate(0, 0.0575, 0.0045), '#5cb85c'),
    paint(new THREE.BoxGeometry(0.025, 0.03, 0.004).translate(0.05, 0.11, 0.006), '#e5484d'),
  ])!;
}

/** Money for each right answer (each question pays once a day). */
export const QUIZ_REWARD = 10;
/** Questions per round. */
export const QUIZ_ROUND = 5;

/**
 * Picture quiz about the game world. The texts are in i18n as `quiz_<n>_q` (question), `quiz_<n>_a`
 * (the right answer) and `quiz_<n>_b` / `quiz_<n>_c` (wrong answers); `emoji` is the picture.
 */
export const QUIZ: { n: number; emoji: string }[] = [
  { n: 1, emoji: '🎈' }, { n: 2, emoji: '🍦' }, { n: 3, emoji: '🛣️' }, { n: 4, emoji: '🚦' },
  { n: 5, emoji: '🐐' }, { n: 6, emoji: '🎣' }, { n: 7, emoji: '🥐' }, { n: 8, emoji: '🌙' },
  { n: 9, emoji: '🏂' }, { n: 10, emoji: '⛽' }, { n: 11, emoji: '🗺️' }, { n: 12, emoji: '💎' },
  { n: 13, emoji: '🚗' }, { n: 14, emoji: '🏁' },
];

/** Today as "YYYY-MM-DD" (local time): quiz money is earned once a day per question. */
export function today(now = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** A round: `count` different random questions, each with its three answers shuffled (0 = right). */
export function quizRound(count = QUIZ_ROUND) {
  const pool = [...QUIZ].sort(() => Math.random() - 0.5).slice(0, count);
  return pool.map((q) => ({ ...q, order: (['a', 'b', 'c'] as const).slice().sort(() => Math.random() - 0.5) }));
}

function paint(g: THREE.BufferGeometry, color: string) {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 104;
  const g = c.getContext('2d')!;
  g.fillStyle = '#23466e'; g.fillRect(0, 0, 512, 104);
  g.strokeStyle = '#f4d58d'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 92);
  g.fillStyle = '#ffffff'; g.font = '900 50px Nunito, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('📚 BIEB', 256, 54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Picture stories in the reading chair: `pages` pages each. The texts are in i18n as `story_<n>_title`
 * and `story_<n>_<page>` (page 1..pages); `emoji` is each page's picture.
 */
export const STORIES: { n: number; emoji: string[] }[] = [
  { n: 1, emoji: ['🐢🏁', '🐢🚗💨', '🐢🎉'] },
  { n: 2, emoji: ['🦆🌧️', '🦆☂️🐥', '🌈🦆🐥🐥'] },
  { n: 3, emoji: ['🌙⭐', '🚀✨', '🛏️😴'] },
  { n: 4, emoji: ['🐶🎾', '🐶🌳🔍', '🐶🎾💛'] },
];

/** Where the reading chair stands, next to the library (building-local: x, z; it faces +Z). */
const CHAIR = { x: -6.4, z: 2.6 };
/** The town's red letterbox, on the other side of the library (building-local). */
const LETTERBOX = { x: 5.8, z: 3.2 };

/** The little library on the lake town square: brick walls, big windows with bookshelves, steps and a sign. */
export class LibraryBuilding {
  readonly group = new THREE.Group();
  /** The reading chair: where you sit (your hips), where you stand to sit down, and the chair itself. */
  readonly seat = new THREE.Object3D();
  readonly readSpot: { x: number; z: number };
  readonly chair: { x: number; z: number };
  /** Where you stand to post a postcard in the town's letterbox. */
  readonly letterbox: { x: number; z: number };

  constructor(layout: CityLayout) {
    const lb = layout.pois.library;
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color));
    box(9, 5, 7, 0, 2.5, 0, '#b5563f'); // brick walls
    box(9.4, 0.4, 7.4, 0, 5.2, 0, '#e8dcc4'); // cornice
    box(8.6, 0.9, 6.6, 0, 5.85, 0, '#3e4a5a'); // flat roof edge
    // Two big windows full of colorful books, and the door between them.
    for (const x of [-2.6, 2.6]) {
      box(2.6, 2.4, 0.08, x, 2.4, 3.53, '#dfe9f2');
      for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
        const col = ['#e5484d', '#1f8fe0', '#16b862', '#ffd400', '#8e5bd9', '#ff8a2b'][(i + r * 3) % 6];
        box(0.26, 0.55, 0.06, x - 1.05 + i * 0.3, 1.55 + r * 0.75, 3.58, col);
      }
      for (let r = 0; r < 3; r++) box(2.5, 0.06, 0.12, x, 1.25 + r * 0.75, 3.6, '#7a4a2a');
    }
    box(1.5, 2.8, 0.1, 0, 1.4, 3.54, '#2f5d8a'); // door
    box(0.12, 0.12, 0.12, 0.5, 1.4, 3.62, '#f4d58d'); // door knob
    box(2.6, 0.18, 1, 0, 0.09, 4.0, '#c9c2b4'); // steps
    box(2.2, 0.18, 0.6, 0, 0.27, 3.8, '#d6cfc1');
    // A giant open book on the roof.
    for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(1.5, 0.08, 1.9).rotateZ(s * 0.35).translate(s * 0.72, 6.65, 0), '#ffffff'));
    box(0.12, 0.3, 1.9, 0, 6.45, 0, '#e5484d');
    // A cozy reading corner beside the library: a soft armchair on a round rug, a little table with a
    // lamp and a pile of books.
    const cx = CHAIR.x, cz = CHAIR.z;
    parts.push(paint(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 20).translate(cx + 0.4, 0.14, cz + 0.4), '#e9a23b'));
    box(1.2, 0.42, 1.0, cx, 0.21, cz, '#8e5bd9'); // seat base
    box(1.0, 0.16, 0.85, cx, 0.5, cz + 0.05, '#b48cf0'); // cushion
    box(1.2, 0.9, 0.24, cx, 0.75, cz - 0.42, '#8e5bd9'); // back
    for (const s of [-1, 1]) box(0.2, 0.32, 1.0, cx + s * 0.55, 0.58, cz, '#7a49c4'); // arm rests
    for (const [dx, dz] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) box(0.1, 0.08, 0.1, cx + dx, 0.04, cz + dz, '#5a3a1e');
    const tx = cx + 1.25;
    parts.push(paint(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14).translate(tx, 0.62, cz), '#7a4a2a'));
    parts.push(paint(new THREE.CylinderGeometry(0.05, 0.08, 0.6, 8).translate(tx, 0.3, cz), '#5a3a1e'));
    parts.push(paint(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6).translate(tx - 0.08, 0.87, cz - 0.08), '#3e4a5a'));
    parts.push(paint(new THREE.ConeGeometry(0.2, 0.22, 12, 1, true).translate(tx - 0.08, 1.12, cz - 0.08), '#ffe6a3'));
    ['#e5484d', '#1f8fe0', '#16b862'].forEach((col, i) => box(0.3 - i * 0.03, 0.06, 0.22, tx + 0.1, 0.68 + i * 0.06, cz + 0.1, col));
    // A red letterbox on a post on the other side: post your postcard here.
    const lx = LETTERBOX.x, lz = LETTERBOX.z;
    box(0.12, 0.8, 0.12, lx, 0.4, lz, '#5a5f66');
    box(0.6, 0.75, 0.45, lx, 1.15, lz, '#e5484d');
    box(0.68, 0.08, 0.52, lx, 1.56, lz, '#c53035'); // lid
    box(0.36, 0.05, 0.02, lx, 1.3, lz + 0.235, '#1c1d20'); // slot
    box(0.2, 0.12, 0.02, lx, 1.0, lz + 0.235, '#ffffff'); // envelope sign
    this.seat.position.set(cx, 0.62, cz + 0.05);
    this.group.add(this.seat);
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.95), new THREE.MeshStandardMaterial({ map: signTexture(), roughness: 0.6 }));
    sign.position.set(0, 4.3, 3.56);
    this.group.add(mesh, sign);
    this.group.position.set(lb.x, groundHeight(lb.x, lb.z), lb.z);
    this.group.rotation.y = lb.rot;
    const toWorld = (x: number, z: number) => {
      const c = Math.cos(lb.rot), s = Math.sin(lb.rot);
      return { x: lb.x + x * c + z * s, z: lb.z - x * s + z * c };
    };
    this.chair = toWorld(CHAIR.x, CHAIR.z);
    this.readSpot = toWorld(CHAIR.x, CHAIR.z + 1.6);
    this.letterbox = toWorld(LETTERBOX.x, LETTERBOX.z + 1.4);
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
    this.group.removeFromParent();
  }
}
