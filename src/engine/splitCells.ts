import * as THREE from 'three';

/**
 * Splits a merged geometry into square cells (by each triangle's middle), so a mesh spread over the
 * whole map becomes a few meshes that the renderer can skip when they're out of view: in the normal
 * view and, more important, in every shadow update (a single mesh 2 km wide is always "in view" of
 * the shadow camera). Triangles keep all their attributes; each cell gets its own bounding sphere.
 * `offset` shifts the grid (by default half a cell, so roads on round coordinates aren't cut in two).
 */
export function splitCells(geo: THREE.BufferGeometry, cell: number, offset = cell / 2): THREE.BufferGeometry[] {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pos = src.getAttribute('position');
  const names = Object.keys(src.attributes);
  const buckets = new Map<string, number[]>();
  for (let t = 0; t < pos.count; t += 3) {
    const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
    const cz = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
    const key = `${Math.floor((cx + offset) / cell)},${Math.floor((cz + offset) / cell)}`;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = []));
    b.push(t);
  }
  const out: THREE.BufferGeometry[] = [];
  for (const tris of buckets.values()) {
    const g = new THREE.BufferGeometry();
    for (const name of names) {
      const a = src.getAttribute(name) as THREE.BufferAttribute;
      const size = a.itemSize, Arr = a.array.constructor as new (n: number) => THREE.TypedArray;
      const arr = new Arr(tris.length * 3 * size);
      let k = 0;
      for (const t of tris) for (let v = 0; v < 3; v++) for (let c = 0; c < size; c++) arr[k++] = a.array[(t + v) * size + c];
      g.setAttribute(name, new THREE.BufferAttribute(arr, size, a.normalized));
    }
    g.computeBoundingSphere();
    g.computeBoundingBox();
    out.push(g);
  }
  if (src !== geo) src.dispose();
  return out;
}
