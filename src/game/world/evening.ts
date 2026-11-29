import * as THREE from 'three';
import type { CityLayout } from '../city/layout';
import { groundHeight } from '../play/collision';
import { NIGHT as NIGHT_U, NOISE } from '../city/materials';
import { WEATHER } from './weather';

/**
 * Optional soft evening light (🌙 button in the game): a warm, low sun, a deep-blue sky with a
 * peach horizon, glowing street lamps with pools of light on the sidewalk, and headlights on
 * every car. Everything is fake light (glowing shapes and light textures, no real lamps), so
 * it costs almost nothing on tablets: 2 draw calls for all lamps, 1 per car for headlights.
 */

const EVENING_KEY = 'carcity.evening';
export function loadEvening(): boolean {
  try { return localStorage.getItem(EVENING_KEY) === '1'; } catch { return false; }
}
export function saveEvening(on: boolean) {
  try { localStorage.setItem(EVENING_KEY, on ? '1' : '0'); } catch { /* private mode: only this visit */ }
}

/** The look of each time of day. */
export const DAY = {
  zenith: '#4f9ee8', horizon: '#cfe6f7', sunDir: [0.45, 0.62, 0.35] as const,
  sun: '#fff1dd', sunI: 2.1, hemiSky: '#cfe6ff', hemiGround: '#6b8a55', hemiI: 0.75, env: 0.7,
};
export const EVENING = {
  zenith: '#2e3f7c', horizon: '#f59b72', sunDir: [0.62, 0.2, 0.35] as const,
  sun: '#ffb27a', sunI: 1.5, hemiSky: '#9aa0e0', hemiGround: '#5e5a6c', hemiI: 0.85, env: 0.52,
};

/** Night: a deep blue sky, soft blue moonlight (still friendly, never pitch dark). */
export const NIGHT = {
  zenith: '#0f1a3d', horizon: '#2c3f70', sunDir: [-0.35, 0.55, 0.3] as const,
  sun: '#a9bcff', sunI: 0.55, hemiSky: '#5a6cb0', hemiGround: '#2c2c3e', hemiI: 0.7, env: 0.32,
};

type Look = Omit<typeof DAY, 'sunDir'> & { sunDir: readonly [number, number, number] };
/** Key moments of the day (hour → look); the light blends smoothly between them. */
const DAY_KEYS: [number, Look][] = [[0, NIGHT], [5, NIGHT], [6.2, EVENING], [7.5, DAY], [17, DAY], [18.6, EVENING], [20, NIGHT], [24, NIGHT]];

export interface LightNow {
  zenith: THREE.Color; horizon: THREE.Color; sunDir: THREE.Vector3; sun: THREE.Color; sunI: number;
  hemiSky: THREE.Color; hemiGround: THREE.Color; hemiI: number; env: number;
}

/** The light at a time of day (minutes after midnight), blended between the key moments. */
export function lightAt(minutes: number): LightNow {
  const h = ((minutes / 60) % 24 + 24) % 24;
  let i = 0;
  while (i < DAY_KEYS.length - 2 && h >= DAY_KEYS[i + 1][0]) i++;
  const [h0, a] = DAY_KEYS[i], [h1, b] = DAY_KEYS[i + 1];
  const t = h1 > h0 ? Math.min(1, Math.max(0, (h - h0) / (h1 - h0))) : 0;
  const c = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), t);
  const n = (x: number, y: number) => x + (y - x) * t;
  return {
    zenith: c(a.zenith, b.zenith), horizon: c(a.horizon, b.horizon),
    sunDir: new THREE.Vector3(n(a.sunDir[0], b.sunDir[0]), n(a.sunDir[1], b.sunDir[1]), n(a.sunDir[2], b.sunDir[2])).normalize(),
    sun: c(a.sun, b.sun), sunI: n(a.sunI, b.sunI), hemiSky: c(a.hemiSky, b.hemiSky), hemiGround: c(a.hemiGround, b.hemiGround),
    hemiI: n(a.hemiI, b.hemiI), env: n(a.env, b.env),
  };
}

/** Soft round light texture (white center fading out), shared by all glows. */
let glowTex: THREE.Texture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
const additive = (color: string, opacity: number) => new THREE.MeshBasicMaterial({
  map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
});

/** Shared headlight material: warm white, added on top of what is behind. */
let headMat: THREE.MeshBasicMaterial | null = null;
/** Beam materials (light on the road): your car a bit brighter than the traffic. */
let beamMat: THREE.MeshBasicMaterial | null = null;
let beamMatTraffic: THREE.MeshBasicMaterial | null = null;

/**
 * The light of two headlights on the road, seen from above (the car at the bottom, pointing up): two
 * cones that start narrow at the lamps and fan out, brightest a few meters ahead, fading out far away,
 * with soft edges. Painted once into a canvas.
 */
let beamTex: THREE.Texture | null = null;
function beamTexture() {
  if (beamTex) return beamTex;
  const W = 128, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const t = 1 - y / (H - 1); // 0 at the car (bottom row), 1 far ahead (top row)
    // Along the road: rises quickly in front of the bumper, stays bright, fades out towards the end.
    const along = Math.min(1, t / 0.08) * Math.pow(1 - t, 1.6) * (1 + 0.6 * Math.exp(-((t - 0.18) ** 2) / 0.02));
    for (let x = 0; x < W; x++) {
      const u = (x / (W - 1)) * 2 - 1; // -1..1 across
      let v = 0;
      for (const lamp of [-0.26, 0.26]) {
        // Each cone: centered on its lamp near the car, widening ahead (and a little outward).
        const center = lamp * (1 - t * 0.5);
        const half = 0.1 + t * 0.62;
        const d = Math.abs(u - center) / half;
        v += Math.max(0, 1 - d * d);
      }
      const a = Math.min(1, v * 0.75) * along;
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  g.putImageData(img, 0, 0);
  beamTex = new THREE.CanvasTexture(c);
  beamTex.colorSpace = THREE.SRGBColorSpace;
  return beamTex;
}
const beamMaterial = (opacity: number) => new THREE.MeshBasicMaterial({
  map: beamTexture(), color: '#ffe9c4', transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
});

/**
 * Headlights for one car (car faces +Z, stands on y = 0): two glowing lamps at the front corners
 * and the light they throw on the road ahead (a child mesh: two widening cones, ~34 m for your own car,
 * ~20 m for traffic). One draw call each, no real lights (cheap on tablets).
 */
export function headlightRig(length: number, width: number, own = false): THREE.Mesh {
  headMat ??= additive('#ffe7b8', 0.85);
  const front = length / 2;
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    // Glowing lamp: a small camera-independent "puff" (a few crossed quads around the lamp).
    for (const ry of [0, Math.PI / 2]) {
      parts.push(new THREE.PlaneGeometry(0.55, 0.42).rotateY(ry).translate(sx * width * 0.33, 0.68, front + 0.05));
    }
  }
  const geo = mergeGeos(parts);
  const mesh = new THREE.Mesh(geo, headMat);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.name = 'CCG_HEADLIGHTS';
  // The light on the road: starts at the bumper, fans out to ~5 lanes wide far ahead.
  const len = own ? 34 : 20, wide = own ? 11 : 7;
  beamMat ??= beamMaterial(1);
  beamMatTraffic ??= beamMaterial(0.8);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(wide, len).rotateX(-Math.PI / 2).translate(0, 0.06, front - 0.2 + len / 2), own ? beamMat : beamMatTraffic);
  beam.renderOrder = 2;
  beam.frustumCulled = false;
  mesh.add(beam);
  return mesh;
}

function mergeGeos(parts: THREE.BufferGeometry[]) {
  // Plane geometries all have position/normal/uv and an index: concatenate them.
  let vCount = 0, iCount = 0;
  for (const p of parts) { vCount += p.getAttribute('position').count; iCount += p.getIndex()!.count; }
  const pos = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2), idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const p of parts) {
    pos.set(p.getAttribute('position').array as Float32Array, vo * 3);
    uv.set(p.getAttribute('uv').array as Float32Array, vo * 2);
    const ix = p.getIndex()!.array;
    for (let i = 0; i < ix.length; i++) idx[io + i] = ix[i] + vo;
    vo += p.getAttribute('position').count;
    io += ix.length;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/** Glowing lanterns and light pools under every street lamp (hidden during the day). */
export class StreetLamps {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private lamps: { x: number; z: number; glow: THREE.Matrix4; pool: THREE.Matrix4 }[] = [];

  constructor(layout: CityLayout) {
    const lamps = layout.props.filter((p) => p.model.startsWith('Streetlight'));
    const n = Math.max(1, lamps.length);
    // Lantern glow: a camera-facing-ish puff made of two crossed quads.
    const puff = mergeGeos([new THREE.PlaneGeometry(2.2, 2.2), new THREE.PlaneGeometry(2.2, 2.2).rotateY(Math.PI / 2)]);
    const glow = new THREE.InstancedMesh(puff, additive('#ffcf73', 0.95), n);
    // Warm pool of light under the lamp head: out over the curb onto the road (the lamps stand 1.3 m
    // from the curb, facing the road), longer along the road than across it.
    const poolMat = additive('#ffbf66', 0.5);
    poolMat.side = THREE.FrontSide;
    poolMat.polygonOffset = true; poolMat.polygonOffsetFactor = -2; poolMat.polygonOffsetUnits = -4; // on top of the road paint
    const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(14, 11).rotateX(-Math.PI / 2), poolMat, n);
    lamps.forEach((p, i) => {
      const y = groundHeight(p.x, p.z);
      const ox = Math.sin(p.rot), oz = Math.cos(p.rot), px = p.x + ox * 2.4, pz = p.z + oz * 2.4;
      const g = new THREE.Matrix4().makeTranslation(p.x, y + 5.45 * p.scale, p.z);
      // (The plane's long side along the road: across the road is the lamp's facing direction.)
      const q = new THREE.Matrix4().makeRotationY(p.rot + Math.PI / 2).setPosition(px, groundHeight(px, pz) + 0.06, pz);
      glow.setMatrixAt(i, g);
      pool.setMatrixAt(i, q);
      this.lamps.push({ x: p.x, z: p.z, glow: g, pool: q });
    });
    glow.count = pool.count = lamps.length;
    // Puddle reflections: after rain each lamp's light shows as a soft shimmering streak in the puddles,
    // stretching from the lamp towards you (only where the road shader draws a puddle).
    this.reflect = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), this.reflectMat, n);
    lamps.forEach((p, i) => {
      const ox = Math.sin(p.rot), oz = Math.cos(p.rot), px = p.x + ox * 2.2, pz = p.z + oz * 2.2;
      this.reflect.setMatrixAt(i, new THREE.Matrix4().makeTranslation(px, groundHeight(px, pz) + 0.07, pz));
    });
    this.reflect.count = lamps.length;
    this.reflect.frustumCulled = false;
    this.reflect.renderOrder = 2;
    this.reflect.visible = false;
    this.group.add(this.reflect);
    for (const im of [glow, pool]) {
      im.frustumCulled = false;
      im.renderOrder = 2;
      this.group.add(im);
      this.meshes.push(im);
    }
    this.group.visible = false;
  }

  private reflectMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNight: NIGHT_U, uPuddles: WEATHER.puddles, uWet: WEATHER.wet },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    side: THREE.DoubleSide, // laid flat on the road in the vertex shader, so either side can face up
    vertexShader: `
      varying vec3 vWorld;
      varying vec2 vQ;
      void main() {
        // Lying on the road, from the lamp towards the camera: x across (2.4 m), y along (up to 18 m).
        vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec2 toCam = cameraPosition.xz - base.xz;
        float d = length(toCam);
        vec2 f = toCam / max(d, 0.001), r = vec2(f.y, -f.x);
        float len = min(18.0, d * 0.8);
        vec2 xz = base.xz + r * position.x * 2.4 + f * position.y * len;
        vWorld = vec3(xz.x, base.y, xz.y);
        vQ = vec2(position.x * 2.0, position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uNight, uPuddles, uWet;
      varying vec3 vWorld;
      varying vec2 vQ;
      ${NOISE}
      void main() {
        // The same puddles as the road shader.
        float pn = fbm(vWorld.xz * 0.11 + 3.1), pt = 0.7 - 0.08 * uPuddles;
        float puddle = smoothstep(pt, pt + 0.05, pn) * smoothstep(0.0, 0.15, uPuddles);
        // Wet asphalt reflects a little too (a long soft streak); the puddles like a mirror.
        float mirror = max(puddle, 0.35 * smoothstep(0.1, 0.6, uWet));
        if (mirror < 0.01) discard;
        float across = exp(-vQ.x * vQ.x * 4.0);
        float along = pow(1.0 - vQ.y, 0.7) * smoothstep(0.0, 0.05, vQ.y);
        float shimmer = 0.75 + 0.25 * sin(vQ.y * 40.0 - uTime * 3.0 + vWorld.x * 0.7);
        float a = min(1.0, mirror * across * along * shimmer * smoothstep(0.3, 0.8, uNight) * 2.2);
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.45) * a, a);
      }`,
  });
  private reflect: THREE.InstancedMesh;

  /** Every frame: the puddle reflections show only at night when there are puddles. */
  update(dt: number) {
    this.reflect.visible = (WEATHER.puddles.value > 0.05 || WEATHER.wet.value > 0.1) && NIGHT_U.value > 0.3;
    if (this.reflect.visible) this.reflectMat.uniforms.uTime.value += dt;
  }

  /** How dark it is (0 = dusk, 1 = night): the lamps and their pools glow stronger as it gets darker. */
  setDarkness(k: number) {
    (this.meshes[0].material as THREE.MeshBasicMaterial).opacity = 0.7 + 0.25 * k;
    (this.meshes[1].material as THREE.MeshBasicMaterial).opacity = 0.22 + 0.5 * k;
  }

  /** Turns the light of the lamp at (x, z) off while it lies knocked over, and on again. */
  setLit(x: number, z: number, lit: boolean) {
    const i = this.lamps.findIndex((l) => Math.abs(l.x - x) < 0.3 && Math.abs(l.z - z) < 0.3);
    if (i < 0) return;
    const off = new THREE.Matrix4().makeScale(0, 0, 0);
    this.meshes[0].setMatrixAt(i, lit ? this.lamps[i].glow : off);
    this.meshes[1].setMatrixAt(i, lit ? this.lamps[i].pool : off);
    for (const im of this.meshes) im.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.reflect.geometry.dispose(); this.reflectMat.dispose();
    for (const im of this.meshes) { im.geometry.dispose(); (im.material as THREE.Material).dispose(); }
    this.group.removeFromParent();
  }
}

/**
 * Flashing emergency lights for the light bar on the roof (car faces +Z, stands on y = 0): a red glow
 * on the left and a blue one on the right that flash in turn, and a soft colored glow on the road.
 * Fake light only (2 small meshes), hidden while the siren is off.
 */
export class SirenLights {
  readonly group = new THREE.Group();
  private red: THREE.Mesh;
  private blue: THREE.Mesh;
  private pool: THREE.Mesh;
  private t = 0;

  /** colors: [left, right] lamp colors (police red + blue, fire red, ambulance blue). */
  constructor(width: number, height: number, roofZ: number, private colors: [string, string] = ['#ff2a2a', '#2a6bff']) {
    const puff = () => mergeGeos([0, Math.PI / 2, Math.PI / 4, -Math.PI / 4].map((ry) => new THREE.PlaneGeometry(0.9, 0.7).rotateY(ry)));
    this.red = new THREE.Mesh(puff(), additive(colors[0], 0.95));
    this.blue = new THREE.Mesh(puff(), additive(colors[1], 0.95));
    this.red.position.set(width * 0.2, height + 0.02, roofZ);
    this.blue.position.set(-width * 0.2, height + 0.02, roofZ);
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(width * 3.2, width * 4).rotateX(-Math.PI / 2), additive('#ffffff', 0.35));
    this.pool.position.y = 0.05;
    for (const m of [this.red, this.blue, this.pool]) { m.renderOrder = 2; m.frustumCulled = false; this.group.add(m); }
    this.group.visible = false;
  }

  set on(v: boolean) { this.group.visible = v; }
  get on() { return this.group.visible; }

  /** Every frame: red and blue take turns (quick double flash, like real police lights). */
  update(dt: number) {
    if (!this.group.visible) return;
    this.t += dt;
    const phase = this.t % 0.8, left = phase < 0.4, k = phase % 0.4;
    const flash = k < 0.1 || (k > 0.17 && k < 0.27);
    this.red.visible = left && flash;
    this.blue.visible = !left && flash;
    (this.pool.material as THREE.MeshBasicMaterial).color.set(left ? this.colors[0] : this.colors[1]);
    (this.pool.material as THREE.MeshBasicMaterial).opacity = flash ? 0.35 : 0.12;
  }

  dispose() {
    for (const m of [this.red, this.blue, this.pool]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    this.group.removeFromParent();
  }
}

/**
 * Turn signals: orange lamps at the front and rear corners (car faces +Z, the driver's left is +X)
 * that blink on the chosen side, or on both sides (hazard lights). Fake light: 1 small mesh per side, hidden when off.
 */
export class TurnSignals {
  readonly group = new THREE.Group();
  private sides: Record<'left' | 'right', THREE.Mesh>;
  private t = 0;
  side: 'left' | 'right' | 'both' | null = null;

  constructor(length: number, width: number) {
    const mat = additive('#ff8400', 1);
    const make = (sx: number) => {
      const parts: THREE.BufferGeometry[] = [];
      // On the body corners (the width counts the mirrors, so a bit inward), front and rear.
      for (const [z, y] of [[length / 2 - 0.12, 0.72], [-length / 2 + 0.1, 0.9]]) {
        for (const ry of [0, Math.PI / 2]) parts.push(new THREE.PlaneGeometry(0.36, 0.3).rotateY(ry).translate(sx * width * 0.37, y, z));
      }
      const m = new THREE.Mesh(mergeGeos(parts), mat);
      m.renderOrder = 2; m.frustumCulled = false; m.visible = false;
      this.group.add(m);
      return m;
    };
    this.sides = { left: make(1), right: make(-1) };
  }

  /** Every frame; returns true at the moment the lamp switches (for the tick sound). */
  update(dt: number): boolean {
    const was = this.sides.left.visible || this.sides.right.visible;
    this.t = this.side ? this.t + dt : 0;
    const on = !!this.side && this.t % 0.7 < 0.35;
    this.sides.left.visible = on && this.side !== 'right';
    this.sides.right.visible = on && this.side !== 'left';
    return !!this.side && on !== was;
  }

  dispose() {
    this.sides.left.geometry.dispose(); this.sides.right.geometry.dispose();
    (this.sides.left.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
