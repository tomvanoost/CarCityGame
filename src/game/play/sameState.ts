/**
 * Deep equality for small plain HUD objects (numbers, strings, booleans, null and nested plain
 * objects), without building strings or arrays: the HUD state is compared every frame, so this
 * replaces JSON.stringify (a ~0.5 kB string of garbage per frame).
 */
export function sameState(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  for (const k in x) if (!sameState(x[k], y[k])) return false;
  for (const k in y) if (!(k in x) && y[k] !== undefined) return false;
  return true;
}
