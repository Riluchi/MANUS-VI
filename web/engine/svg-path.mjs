import { same } from "./common.mjs";
import { Cursor, project } from "./svg-values.mjs";

// All approximation distances are measured after applying viewport and group
// transforms. A non-uniform scale must not loosen the board-space bound.
const tolerance = 1;
const midpoint = ([x, y], [u, v]) => [(x + u) / 2, (y + v) / 2];
const reflected = ([x, y], [u, v]) => [2 * x - u, 2 * y - v];

function distance([x, y], [a, b], [u, v]) {
  const dx = u - a, dy = v - b;
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a - t * dx, y - b - t * dy);
}

function curve(a, b, c, d, push, ctx, depth = 0) {
  if (Math.max(distance(b, a, d), distance(c, a, d)) <= tolerance) {
    push(d);
    return;
  }
  if (depth >= 12)
    ctx.fail("SVG 曲線の分割が上限に達しました。", "SVG curve subdivision limit reached.");
  const ab = midpoint(a, b), bc = midpoint(b, c), cd = midpoint(c, d);
  const left = midpoint(ab, bc), right = midpoint(bc, cd), middle = midpoint(left, right);
  curve(a, ab, left, middle, push, ctx, depth + 1);
  curve(middle, right, cd, d, push, ctx, depth + 1);
}

// SVG endpoint-to-centre arc conversion. Split using the operator norm bound of
// the transformed ellipse, and preserve the exact final endpoint.
function ellipseArc(start, end, rx, ry, angle, large, sweep, matrix, push, ctx) {
  if (rx < 0 || ry < 0) ctx.fail("楕円弧の半径が負です。", "Negative SVG arc radius.");
  if (same(start, end)) return;
  if (!rx || !ry) {
    push(project(matrix, end));
    return;
  }
  const a = angle * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const dx = (start[0] - end[0]) / 2, dy = (start[1] - end[1]) / 2;
  const px = cs * dx + sn * dy, py = -sn * dx + cs * dy;
  const factor = Math.max(1, Math.hypot(px / rx, py / ry));
  rx *= factor;
  ry *= factor;
  const scale2 = (px / rx) ** 2 + (py / ry) ** 2;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, 1 / scale2 - 1));
  const cx = k * rx * py / ry, cy = -k * ry * px / rx;
  const [mx, my] = midpoint(start, end);
  const ox = mx + cs * cx - sn * cy, oy = my + sn * cx + cs * cy;
  const first = Math.atan2((py - cy) / ry, (px - cx) / rx);
  const last = Math.atan2((-py - cy) / ry, (-px - cx) / rx);
  let delta = last - first;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  const [m, n, p, q] = matrix;
  const radius = Math.hypot((m * cs + p * sn) * rx, (n * cs + q * sn) * rx,
    (p * cs - m * sn) * ry, (q * cs - n * sn) * ry);
  const step = Math.min(Math.PI / 2, 2 * Math.acos(1 - tolerance / Math.max(tolerance, radius)));
  const count = Math.max(1, Math.ceil(Math.abs(delta) / step));
  if (!Number.isFinite(count) || count > 512)
    ctx.fail("SVG 楕円弧の分割が上限に達しました。", "SVG arc subdivision limit reached.");
  for (let i = 1; i < count; i++) {
    const t = first + delta * i / count;
    const u = rx * Math.cos(t), v = ry * Math.sin(t);
    push(project(matrix, [ox + cs * u - sn * v, oy + sn * u + cs * v]));
  }
  push(project(matrix, end));
}

export function trace(data, matrix, emit, ctx) {
  const input = new Cursor(data, ctx);
  let current = [0, 0], start, cubicControl, quadControl, op, path = [];
  let commands = 0;
  function invalid() { ctx.fail("SVG path の命令と引数を確認してください。先頭は M です。", "Check SVG path commands and arguments. Start with M."); }
  function push(point) {
    if (path.length >= 8192) ctx.fail("SVG パスの点数が多すぎます。", "Too many SVG path points.");
    path.push(point);
  }
  function flush() {
    if (path.length === 1)
      ctx.fail("SVG の移動命令に続く線がありません。", "SVG move has no following segment.");
    if (path.length) emit(path);
    path = [];
  }
  while (input.next() !== undefined) {
    const token = input.take(/[MLHVCSQTAZmlhvcsqtaz]/y);
    if (token) op = token[0];
    if (!op || (!commands && op.toUpperCase() !== "M")) invalid();
    if (++commands > 8192) ctx.fail("SVG パスが長すぎます。", "Too many SVG path commands.");
    const kind = op.toUpperCase(), relative = op !== kind;
    let comma = !token;
    function num(flag = false) {
      const n = input.number(comma, flag);
      comma = true;
      return n;
    }
    const pair = () => [num() + (relative ? current[0] : 0), num() + (relative ? current[1] : 0)];
    const to = point => project(matrix, point);
    if (kind === "Z") {
      if (path.length && !same(current, start)) push(to(start));
      flush();
      current = start;
      op = null;
    } else if (kind === "M") {
      flush();
      start = current = pair();
      push(to(current));
      op = relative ? "l" : "L";
    } else {
      if (!path.length) push(to(current));
      if (kind === "C" || kind === "S") {
        const c1 = kind === "C" ? pair() : reflected(current, cubicControl ?? current);
        const c2 = pair(), end = pair();
        curve(to(current), to(c1), to(c2), to(end), push, ctx);
        cubicControl = c2;
        current = end;
      } else if (kind === "Q" || kind === "T") {
        const control = kind === "Q" ? pair() : reflected(current, quadControl ?? current);
        const end = pair();
        const guide = p => p.map((v, i) => (v + 2 * control[i]) / 3);
        curve(to(current), to(guide(current)), to(guide(end)), to(end), push, ctx);
        quadControl = control;
        current = end;
      } else if (kind === "A") {
        const rx = num(), ry = num(), angle = num(), large = num(true), sweep = num(true), end = pair();
        ellipseArc(current, end, rx, ry, angle, large, sweep, matrix, push, ctx);
        current = end;
      } else {
        if (kind === "L") current = pair();
        else if (kind === "H") current = [num() + (relative ? current[0] : 0), current[1]];
        else if (kind === "V") current = [current[0], num() + (relative ? current[1] : 0)];
        else invalid();
        push(to(current));
      }
    }
    if (kind !== "C" && kind !== "S") cubicControl = undefined;
    if (kind !== "Q" && kind !== "T") quadControl = undefined;
  }
  if (!commands) invalid();
  flush();
}
