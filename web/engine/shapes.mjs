// Independent shape builders return strokes in author coordinates. The caller
// applies all requested copies/reflections before choosing a single 3D origin.
const TAU = 2 * Math.PI;
const sequence = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));
const closed = path => [...path, path[0]];

export function arc(cx, cy, rx, ry, start, sweep, n) {
  const point = i => {
    const a = (start + sweep * i / n) * Math.PI / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  };
  const path = sequence(n, point);
  path.push(Math.abs(sweep) === 360 ? path[0] : point(n));
  return path;
}

export function cubic([p, q, r, s], n) {
  return sequence(n + 1, i => {
    const t = i / n, u = 1 - t;
    return p.map((x, j) => u ** 3 * x + 3 * u * u * t * q[j] + 3 * u * t * t * r[j] + t ** 3 * s[j]);
  });
}

export function arrow([x, y, u, v], head, ctx) {
  const dx = u - x, dy = v - y, length = Math.hypot(dx, dy);
  head ??= Math.min(20, length / 3);
  if (!(head > 0 && head <= length))
    ctx.fail("矢印の先端長は正で、線の長さ以下にしてください。", "Arrowhead length must be positive and fit the shaft.");
  const a = dx * head / length, b = dy * head / length;
  return [[[x, y], [u, v]], [[u - a - b / 2, v - b + a / 2], [u, v], [u - a + b / 2, v - b - a / 2]]];
}

const ring = (r, y, n) => sequence(n, i => [r * Math.cos(i * TAU / n), y, r * Math.sin(i * TAU / n)]);

function sides(base, height, stride, pointed) {
  const top = base.map(([x, y, z]) => [x, y + height, z]);
  const paths = [closed(base)];
  if (!pointed) paths.push(closed(top));
  for (let i = 0; i < base.length; i += stride)
    paths.push([base[i], pointed ? [0, height / 2, 0] : top[i]]);
  return paths;
}

function sphere(r, n) {
  const paths = [];
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    paths.push(sequence(n / 2 + 1, j => {
      if (j === 0) return [0, -r, 0];
      if (j === n / 2) return [0, r, 0];
      const b = j * TAU / n - Math.PI / 2;
      return [r * Math.cos(a) * Math.cos(b), r * Math.sin(b), r * Math.sin(a) * Math.cos(b)];
    }));
  }
  for (const b of [-Math.PI / 4, 0, Math.PI / 4])
    paths.push(closed(ring(r * Math.cos(b), r * Math.sin(b), n)));
  return paths;
}

function torus(major, tube, n) {
  const paths = [];
  function at(a, b) {
    const radius = major + tube * Math.cos(b);
    return [radius * Math.cos(a), tube * Math.sin(b), radius * Math.sin(a)];
  }
  for (let j = 0; j < 4; j++) paths.push(closed(sequence(n, i => at(i * TAU / n, j * TAU / 4))));
  for (let i = 0; i < 8; i++) paths.push(closed(sequence(n / 2, j => at(i * TAU / 8, j * TAU * 2 / n))));
  return paths;
}

export const solids = new Map([
  ["CUBE", 1], ["BOX", 3], ["PYRAMID", 3], ["PRISM", 2],
  ["SPHERE", 1], ["CYLINDER", 2], ["CONE", 2], ["TORUS", 2],
]);

export function solid(op, values, ctx) {
  const [x, y, z, a, b = a, d = a] = values;
  if (values.slice(3).some(v => v <= 0))
    ctx.fail("立体の寸法は正の数にしてください。", "All solid dimensions must be positive.");
  const n = 24;
  let paths;
  if (op === "SPHERE") paths = sphere(a, n);
  else if (op === "TORUS") {
    if (a <= b) ctx.fail("トーラスの主半径は管半径より大きくしてください。", "Major radius must exceed tube radius.");
    paths = torus(a, b, n);
  } else if (op === "CYLINDER" || op === "CONE" || op === "PRISM") {
    const count = op === "PRISM" ? 6 : n;
    paths = sides(ring(a, -b / 2, count), b, count === 6 ? 1 : n / 8, op === "CONE");
  } else {
    const corners = [[-a, -b, -d], [a, -b, -d], [a, -b, d], [-a, -b, d]];
    paths = sides(corners.map(p => p.map(v => v / 2)), b, 1, op === "PYRAMID");
  }
  return paths.map(path => path.map(([u, v, w]) => [x + u, y + v, z + w]));
}
