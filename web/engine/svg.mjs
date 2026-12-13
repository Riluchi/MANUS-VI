import { context, LIMITS, unwrap } from "./common.mjs";
import { Pen } from "./pen.mjs";
import { readXML } from "./svg-xml.mjs";
import { length, multiply, numbers, transform, translate, viewport } from "./svg-values.mjs";
import { trace } from "./svg-path.mjs";

function primitive(tag, a, ctx) {
  const get = (key, fallback = 0) => length(a[key], ctx, fallback);
  const positive = key => {
    const value = get(key);
    if (value <= 0)
      ctx.fail(`SVG の ${key} は正の数です。`, `SVG ${key} must be positive.`);
    return value;
  };
  if (tag === "path") return a.d ?? "";
  if (tag === "line") return `M${get("x1")} ${get("y1")} L${get("x2")} ${get("y2")}`;
  if (tag === "polyline" || tag === "polygon") {
    const close = tag === "polygon", values = numbers(a.points ?? "", ctx, LIMITS.expandedPoints * 2);
    if (values.length % 2 || values.length < (close ? 6 : 4))
      ctx.fail("SVG の points には座標の組が必要です。", "Expected coordinate pairs in SVG points.");
    return "M" + values.join(" ") + (close ? " Z" : "");
  }
  if (tag === "rect") {
    const x = get("x"), y = get("y"), w = positive("width"), h = positive("height");
    const rx = Math.min(get("rx", get("ry")), w / 2), ry = Math.min(get("ry", get("rx")), h / 2);
    if (rx < 0 || ry < 0) ctx.fail("角半径は負にできません。", "Corner radii cannot be negative.");
    const right = x + w, bottom = y + h;
    if (!rx || !ry) return `M${x} ${y} H${right} V${bottom} H${x} Z`;
    const corner = `A${rx} ${ry} 0 0 1`;
    return `M${x + rx} ${y} H${right - rx} ${corner} ${right} ${y + ry}
      V${bottom - ry} ${corner} ${right - rx} ${bottom}
      H${x + rx} ${corner} ${x} ${bottom - ry} V${y + ry} ${corner} ${x + rx} ${y} Z`;
  }
  if (tag === "circle" || tag === "ellipse") {
    const cx = get("cx"), cy = get("cy");
    const rx = positive(tag === "circle" ? "r" : "rx"), ry = tag === "circle" ? rx : positive("ry");
    const half = `A${rx} ${ry} 0 0 1`;
    return `M${cx + rx} ${cy} ${half} ${cx - rx} ${cy} ${half} ${cx + rx} ${cy} Z`;
  }
  return null;
}

export function compileSVG(source, options = {}) {
  const ctx = context(options);
  if (ctx.mode === "3d") ctx.fail("SVG は 2D 専用です。", "SVG conversion requires 2D mode.");
  ctx.mode = "2d";
  const root = readXML(unwrap(source, ctx, LIMITS.svg).replace(/\r\n?/g, "\n"), ctx);
  ctx.line = root.line;
  const { matrix: base, marginX, marginY } = viewport(root.attrs, ctx);
  const pen = new Pen(ctx);
  ctx.warn("SVG の中心線と図形の輪郭を変換しました。塗り、色、線幅は反映されません。",
    "Traced SVG centerlines and outlines. Fills, colors and line widths are ignored.");
  const active = new Set();
  let expanded = 0, characters = 0;
  // A non-square SVG has unused margins on the square board. A clipped line
  // must not reappear in those margins just because it fits the larger board.
  function emit(path) {
    for (const [x, y] of path) {
      if (x < marginX - 1e-8 || x > 999 - marginX + 1e-8 ||
          y < marginY - 1e-8 || y > 999 - marginY + 1e-8)
        ctx.fail("線が SVG の表示領域外に出ています。", "A path exceeds the SVG viewport.");
    }
    pen.add(path, true);
  }
  function draw(node, parent) {
    const { tag, attrs, children } = node;
    ctx.line = node.line;
    if (tag === "defs" || tag === "title" || tag === "desc") return;
    if (active.has(node))
      ctx.fail("SVG の use 参照が循環しています。", "Cyclic SVG use reference.");
    if (active.size >= 32 || ++expanded > 4096)
      ctx.fail("SVG の展開量または深さが上限を超えました。", "SVG expansion or depth limit exceeded.");
    active.add(node);
    node.matrix ??= transform(attrs.transform, ctx);
    const matrix = multiply(parent, node.matrix, ctx);
    if (tag === "use") {
      node.move ??= translate(length(attrs.x, ctx, 0), length(attrs.y, ctx, 0));
      draw(node.target, multiply(matrix, node.move, ctx));
    } else if (tag === "svg" || tag === "g") {
      for (const child of children) draw(child, matrix);
    } else {
      node.data ??= primitive(tag, attrs, ctx);
      characters += node.data.length;
      if (characters > LIMITS.svg * 2)
        ctx.fail("展開後の SVG パスが長すぎます。", "Expanded SVG paths are too long.");
      trace(node.data, matrix, emit, ctx);
    }
    active.delete(node);
  }
  draw(root, base);
  return pen.finish();
}
