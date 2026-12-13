import { same } from "./common.mjs";

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const minus = (a, b) => a.map((v, i) => v - b[i]);

// Lock corners of at least 30 degrees, including reversals. This deliberately
// protects small corners in lettering even if a shortcut is within tolerance.
function corner(a, b, c) {
  const u = minus(b, a), v = minus(c, b), uv = dot(u, v);
  return uv <= 0 || 4 * uv * uv <= 3 * dot(u, u) * dot(v, v);
}

function area(path) {
  const out = [0, 0, 0];
  for (let i = 1; i < path.length; i++) {
    const [x, y, z = 0] = path[i - 1], [u, v, w = 0] = path[i];
    out[0] += y * w - v * z;
    out[1] += z * u - w * x;
    out[2] += x * v - u * y;
  }
  return out;
}

// Iterative, bounded Ramer–Douglas–Peucker. Each accepted chord is checked
// against *all original points* and must traverse them in projection order.
export function simplify(path) {
  if (path.length < 3) return path;
  const keep = new Uint8Array(path.length);
  const stack = [];
  let start = 0;
  for (let end = 1; end < path.length; end++) {
    if (end === path.length - 1 || corner(path[end - 1], path[end], path[end + 1])) {
      keep[start] = keep[end] = 1;
      stack.push([start, end]);
      start = end;
    }
  }
  while (stack.length) {
    const [lo, hi] = stack.pop();
    if (hi - lo < 2) continue;
    const axis = minus(path[hi], path[lo]), length2 = dot(axis, axis);
    let split = 0, last = 0, peak = 1; // Maximum one grid unit or one millimetre.
    if (!length2) split = (lo + hi) >> 1;
    else for (let i = lo + 1; i < hi; i++) {
      const offset = minus(path[i], path[lo]), projection = dot(offset, axis);
      if (projection < last || projection > length2) {
        split = i;
        break;
      }
      last = projection;
      const distance2 = dot(offset, offset) - projection * projection / length2;
      if (distance2 > peak) {
        peak = distance2;
        split = i;
      }
    }
    if (split) {
      keep[split] = 1;
      stack.push([lo, split], [split, hi]);
    }
  }
  const result = path.filter((_, i) => keep[i]);
  if (same(path[0], path.at(-1)) &&
      (result.length < 4 || dot(area(path), area(result)) <= 0)) return path;
  return result;
}
