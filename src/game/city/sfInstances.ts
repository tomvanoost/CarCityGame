import * as THREE from 'three';
import type { KnockTarget } from './knockables';
import { loadGltf } from '../../engine/assets';
import type { Placement } from './layout';
import { SKETCHFAB_CITY } from './sketchfabCity';
import { flatNormals } from '../../engine/flatNormals';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const standardOf = new WeakMap<THREE.Material, THREE.Material>();
/** A plain MeshPhysicalMaterial (no clearcoat, sheen...) as a standard one: shares that shader program. */
function toStandard(m: THREE.Material): THREE.Material {
  const p = m as THREE.MeshPhysicalMaterial;
  if (!p.isMeshPhysicalMaterial || p.clearcoat > 0 || p.sheen > 0 || p.transmission > 0 || p.iridescence > 0 || p.anisotropy > 0) return m;
  let s = standardOf.get(m);
  if (!s) { s = new THREE.MeshStandardMaterial().copy(p as unknown as THREE.MeshStandardMaterial); s.name = p.name; standardOf.set(m, s); }
  return s;
}

/** One drawable part: geometry + material + its transform inside the model (keeps quantized data intact). */
interface Part { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4 }

/** Loads one glb as a list of (geometry, material) parts in model space. */
async function loadParts(url: string): Promise<Part[]> {
  const gltf = await loadGltf(url);
  gltf.scene.updateMatrixWorld(true);
  const parts: Part[] = [];
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // Don't bake the node transform into the geometry: positions are quantized (normalized
    // integers) and would be clipped. The transform goes into the instance matrices instead.
    let g = m.geometry;
    const local = m.matrixWorld.clone();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (mat.name === 'CCG_LOD') {
        // Far trees: colors in the vertices, no normals stored (faceted: per-face normals made here, so it
        // shares the shader program of the other instanced vertex-color materials), leaves seen from both sides.
        const sm = mat as THREE.MeshStandardMaterial;
        sm.vertexColors = true;
        if (!g.getAttribute('normal')) g = m.geometry = flatNormals(g);
        sm.flatShading = false; // (the glTF loader turns it on for geometry without normals)
        sm.side = THREE.DoubleSide;
        sm.needsUpdate = true;
      }
      parts.push({ geometry: g, material: toStandard(mat), local });
    }
  });
  return parts;
}

const TILE = 512, PAD = 8;

/** A part's attribute as plain floats (quantized glTF data dequantized), optionally transformed. */
function floatAttr(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number) {
  const out = new Float32Array(a.count * size);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) out[i * size + c] = a.getComponent(i, c);
  return new THREE.BufferAttribute(out, size);
}

/**
 * Texture atlas for one model: opaque parts that differ only in their textures and color (same
 * roughness, metalness, sides; UVs inside one texture, no tiling) become one part. Their color
 * textures (tinted by the material color; a plain color tile for untextured parts) and normal maps
 * (a flat tile where a part has none) are packed side by side in two atlas textures, with a padded
 * border so mipmaps don't bleed. Each copy of the model is then one draw call (and one shadow draw)
 * less per merged part. Parts that don't fit stay as they are.
 */
function atlasParts(parts: Part[]): Part[] {
  const key = (q: Part) => {
    const m = q.material as THREE.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial || (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial || m.transparent || m.alphaTest > 0) return null;
    if (m.roughnessMap || m.metalnessMap || m.emissiveMap || m.aoMap || m.alphaMap || m.vertexColors) return null;
    if (m.map && !(m.map.image as { width?: number })?.width) return null;
    const uv = q.geometry.getAttribute('uv');
    if (m.map || m.normalMap) {
      if (!uv) return null;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) return null; // tiles: can't share an atlas
      }
    }
    return [m.roughness.toFixed(2), m.metalness.toFixed(2), m.side, m.normalMap ? m.normalScale.x.toFixed(2) : '', m.emissive.getHexString()].join('|');
  };
  const groups = new Map<string, Part[]>();
  const rest: Part[] = [];
  for (const q of parts) {
    const k = key(q);
    if (k === null) { rest.push(q); continue; }
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(q);
  }
  for (const list of groups.values()) {
    if (list.length < 2) { rest.push(...list); continue; }
    const n = list.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    const W = cols * TILE, H = rows * TILE;
    const color = document.createElement('canvas'), normal = document.createElement('canvas');
    color.width = normal.width = W; color.height = normal.height = H;
    const cg = color.getContext('2d')!, ng = normal.getContext('2d')!;
    ng.fillStyle = 'rgb(128,128,255)'; ng.fillRect(0, 0, W, H);
        /** Draws an image into a tile, its edges stretched into the padding first. */
    const blit = (g: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number) => {
      g.drawImage(img, x, y, TILE, TILE);
      g.drawImage(img, x + PAD, y + PAD, TILE - 2 * PAD, TILE - 2 * PAD);
    };
    const geos = list.map((q, i) => {
      const m = q.material as THREE.MeshStandardMaterial;
      const x = (i % cols) * TILE, y = Math.floor(i / cols) * TILE;
      const c = '#' + m.color.getHexString(THREE.SRGBColorSpace);
      if (m.map) {
        blit(cg, m.map.image as CanvasImageSource, x, y);
        if (c !== '#ffffff') { cg.globalCompositeOperation = 'multiply'; cg.fillStyle = c; cg.fillRect(x, y, TILE, TILE); cg.globalCompositeOperation = 'source-over'; }
      } else { cg.fillStyle = c; cg.fillRect(x, y, TILE, TILE); }
      if (m.normalMap) blit(ng, m.normalMap.image as CanvasImageSource, x, y);
      // Geometry in model space, plain floats; UVs moved into the tile.
      const src = q.geometry, g = new THREE.BufferGeometry();
      g.setAttribute('position', floatAttr(src.getAttribute('position'), 3).applyMatrix4(q.local));
      const nrm = src.getAttribute('normal');
      if (nrm) g.setAttribute('normal', floatAttr(nrm, 3).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(q.local)));
      const uvSrc = src.getAttribute('uv'), count = g.getAttribute('position').count, uv = new Float32Array(count * 2);
      for (let k = 0; k < count; k++) {
        const u = uvSrc && (m.map || m.normalMap) ? THREE.MathUtils.clamp(uvSrc.getX(k), 0, 1) : 0.5;
        const v = uvSrc && (m.map || m.normalMap) ? THREE.MathUtils.clamp(uvSrc.getY(k), 0, 1) : 0.5;
        uv[k * 2] = (x + PAD + u * (TILE - 2 * PAD)) / W;
        uv[k * 2 + 1] = (y + PAD + v * (TILE - 2 * PAD)) / H;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (src.index) g.setIndex(Array.from(src.index.array));
      else g.setIndex(Array.from({ length: count }, (_, k) => k));
      if (!nrm) g.computeVertexNormals();
      return g;
    });
    const merged = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) { rest.push(...list); continue; }
    const first = list[0].material as THREE.MeshStandardMaterial;
    const mat = first.clone();
    mat.name = 'CCG_ATLAS';
    mat.color.set('#ffffff');
    const tex = (cv: HTMLCanvasElement, srgb: boolean) => {
      const t = new THREE.CanvasTexture(cv);
      t.flipY = false; // glTF texture convention (UV 0,0 = top left)
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = first.map?.anisotropy ?? 1;
      return t;
    };
    mat.map = tex(color, true);
    mat.normalMap = list.some((q) => (q.material as THREE.MeshStandardMaterial).normalMap) ? tex(normal, false) : null;
    const withNormal = list.find((q) => (q.material as THREE.MeshStandardMaterial).normalMap);
    if (withNormal) mat.normalScale.copy((withNormal.material as THREE.MeshStandardMaterial).normalScale);
    rest.push({ geometry: merged, material: mat, local: new THREE.Matrix4() });
  }
  return rest;
}

const smaller = new WeakMap<THREE.Texture, THREE.Texture>();
/** A copy of a texture at most `max` pixels wide / high (drawn on a canvas), or the texture itself. */
function shrink(t: THREE.Texture, max: number): THREE.Texture {
  const img = t.image as { width?: number; height?: number } | undefined;
  if (!img?.width || !img.height || Math.max(img.width, img.height) <= max) return t;
  let out = smaller.get(t);
  if (!out) {
    const k = max / Math.max(img.width, img.height), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d')!.drawImage(t.image as CanvasImageSource, 0, 0, c.width, c.height);
    out = new THREE.CanvasTexture(c);
    out.flipY = t.flipY;
    out.colorSpace = t.colorSpace;
    out.wrapS = t.wrapS; out.wrapT = t.wrapT;
    out.channel = t.channel;
    out.anisotropy = t.anisotropy;
    smaller.set(t, out);
  }
  return out;
}

/**
 * Trees, pines and bushes: their normal and roughness maps (fine surface detail you only see up close,
 * in leaves that are mostly in motion and shade) at half size, 256 px instead of 512. The color
 * textures stay as they are. ~1 MB less video memory per map.
 */
function lighterNatureMaps(parts: Part[]): Part[] {
  for (const q of parts) {
    const m = q.material as THREE.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial) continue;
    if (m.normalMap) m.normalMap = shrink(m.normalMap, 256);
    if (m.roughnessMap) m.roughnessMap = shrink(m.roughnessMap, 256);
    if (m.metalnessMap) m.metalnessMap = shrink(m.metalnessMap, 256);
  }
  return parts;
}

/**
 * Draws all copies of the Sketchfab city models with instancing. Each model has a close-up
 * (textured, detailed) and a far version; every copy switches by distance, and copies that are
 * too far away are not drawn. Parts with no copies in view are skipped entirely.
 */
export class SfInstances {
  readonly group = new THREE.Group();
  private sets: {
    near: THREE.InstancedMesh[];
    far: THREE.InstancedMesh[];
    nearLocal: THREE.Matrix4[];
    farLocal: THREE.Matrix4[];
    /** slot: index in near (>= 0), in far (-2 - index), or -1 when hidden. */
    inst: { x: number; z: number; m: THREE.Matrix4; slot: number }[];
    nearDist: number;
    maxDist: number;
  }[] = [];
  private tmp = new THREE.Matrix4();

  /** Adds all placements of one model. nearDist/maxDist: switch and hide distances (m). */
  async add(model: string, placements: { p: Placement; y: number }[], nearDist: number, maxDist: number) {
    const info = SKETCHFAB_CITY[model];
    const [near, far] = await Promise.all([
      loadParts(`/models/city-sf/${model}.glb`).then((parts) => ['tree', 'pine', 'bush'].includes(info.category) ? lighterNatureMaps(parts) : atlasParts(parts)),
      info.lod ? loadParts(`/models/city-sf/${model}_lod.glb`) : Promise.resolve([] as Part[]),
    ]);
    const make = (parts: Part[], shadows: boolean) => parts.map(({ geometry, material }) => {
      const im = new THREE.InstancedMesh(geometry, material, placements.length);
      im.count = 0;
      im.visible = false;
      im.frustumCulled = false;
      im.castShadow = shadows;
      im.receiveShadow = true;
      this.group.add(im);
      return im;
    });
    const inst = placements.map(({ p, y }) => ({
      x: p.x, z: p.z, slot: -1,
      m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot), new THREE.Vector3(p.scale, p.scale, p.scale)),
    }));
    this.sets.push({ near: make(near, true), far: make(far, false), nearLocal: near.map((q) => q.local), farLocal: far.map((q) => q.local), inst, nearDist, maxDist });
  }

  update(cx: number, cy: number, cz: number) {
    const h2 = cy * cy;
    for (const s of this.sets) {
      const n2 = s.nearDist * s.nearDist, m2 = s.maxDist * s.maxDist;
      let kn = 0, kf = 0;
      for (const it of s.inst) {
        const dx = it.x - cx, dz = it.z - cz, d2 = dx * dx + dz * dz + h2;
        if (d2 < n2 || (!s.far.length && d2 < m2)) {
          s.near.forEach((im, i) => im.setMatrixAt(kn, this.tmp.multiplyMatrices(it.m, s.nearLocal[i])));
          it.slot = kn++;
        } else if (d2 < m2) {
          s.far.forEach((im, i) => im.setMatrixAt(kf, this.tmp.multiplyMatrices(it.m, s.farLocal[i])));
          it.slot = -2 - kf++;
        } else it.slot = -1;
      }
      for (const im of s.near) { im.count = kn; im.visible = kn > 0; im.instanceMatrix.needsUpdate = true; }
      for (const im of s.far) { im.count = kf; im.visible = kf > 0; im.instanceMatrix.needsUpdate = true; }
    }
  }

  /** The instance standing at (x, z), to tip it over (null if none). */
  find(x: number, z: number): KnockTarget | null {
    for (const s of this.sets) {
      const it = s.inst.find((q) => Math.abs(q.x - x) < 0.3 && Math.abs(q.z - z) < 0.3);
      if (!it) continue;
      return {
        get: (out) => { out.copy(it.m); },
        set: (m) => {
          it.m.copy(m);
          if (it.slot === -1) return;
          const far = it.slot < -1, k = far ? -2 - it.slot : it.slot;
          (far ? s.far : s.near).forEach((im, i) => {
            im.setMatrixAt(k, this.tmp.multiplyMatrices(it.m, (far ? s.farLocal : s.nearLocal)[i]));
            im.instanceMatrix.needsUpdate = true;
          });
        },
      };
    }
    return null;
  }

  dispose() {
    this.group.removeFromParent();
  }
}
