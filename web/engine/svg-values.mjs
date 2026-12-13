const numberRE = /[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?/y;
const spaces = /[ \t\r\n]+/y;

export class Cursor {
  constructor(input, ctx) {
    this.input = input;
    this.ctx = ctx;
    this.pos = 0;
  }

  take(re) {
    re.lastIndex = this.pos;
    const found = re.exec(this.input);
    if (found) this.pos = re.lastIndex;
    return found;
  }

  next() {
    this.take(spaces);
    return this.input[this.pos];
  }

  number(allowComma = false, flag = false) {
    if (this.next() === "," && allowComma) this.pos++;
    this.take(spaces);
    const found = this.take(flag ? /[01]/y : numberRE);
    const n = Number(found?.[0]);
    if (!Number.isFinite(n) || Math.abs(n) > 1e7)
      this.ctx.fail("SVG の数値、区切り、円弧フラグを確認してください。", "Invalid SVG number, separator or arc flag.");
    return n;
  }
}

export function numbers(input, ctx, limit) {
  const cursor = new Cursor(input, ctx), values = [];
  while (cursor.next() !== undefined) {
    if (values.length >= limit)
      ctx.fail("SVG の数値リストが長すぎます。", "Too many SVG numeric arguments.");
    values.push(cursor.number(values.length > 0));
  }
  return values;
}

export function length(input, ctx, fallback) {
  if (input === undefined && fallback !== undefined) return fallback;
  const cursor = new Cursor(input ?? "", ctx);
  const value = cursor.number();
  const unit = cursor.input.slice(cursor.pos);
  const factor = { "": 1, px: 1, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, pt: 96 / 72, pc: 16 }[unit];
  if (typeof factor !== "number")
    ctx.fail("SVG の単位は px、mm、cm、in、pt、pc を使用してください。", "Use px, mm, cm, in, pt, pc or unitless SVG lengths.");
  return value * factor;
}

export const identity = [1, 0, 0, 1, 0, 0];
export const translate = (x, y) => [1, 0, 0, 1, x, y];
export const project = ([a, b, c, d, x, y], [u, v]) => [a * u + c * v + x, b * u + d * v + y];

export function multiply([a, b, c, d, e, f], [g, h, i, j, k, l], ctx) {
  const result = [
    a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j,
    a * k + c * l + e, b * k + d * l + f,
  ];
  if (!result.every(v => Number.isFinite(v) && Math.abs(v) <= 1e10))
    ctx.fail("SVG 座標変換が大きすぎます。", "SVG transform is too large.");
  return result;
}

export function transform(value, ctx) {
  if (value === undefined) return identity;
  const cursor = new Cursor(value, ctx);
  let count = 0, result = identity;
  function invalid() { ctx.fail("SVG の transform が不正です。", "Invalid SVG transform."); }
  if (!value) invalid();
  while (cursor.next() !== undefined) {
    if (++count > 32) invalid();
    if (count > 1 && cursor.next() === ",") {
      cursor.pos++;
      cursor.next();
    }
    const match = cursor.take(/([a-zA-Z]+)\s*\(([^()]*)\)/y);
    if (!match) invalid();
    const [, name, body] = match, args = numbers(body, ctx, 6);
    const [a, b, c] = args, n = args.length, rad = a * Math.PI / 180;
    const sin = Math.sin(rad), cos = Math.cos(rad);
    let m;
    if (name === "matrix" && n === 6) m = args;
    else if (name === "translate" && (n === 1 || n === 2)) m = translate(a, b ?? 0);
    else if (name === "scale" && (n === 1 || n === 2)) m = [a, 0, 0, b ?? a, 0, 0];
    else if (name === "skewX" && n === 1) m = [1, 0, Math.tan(rad), 1, 0, 0];
    else if (name === "skewY" && n === 1) m = [1, Math.tan(rad), 0, 1, 0, 0];
    else if (name === "rotate" && (n === 1 || n === 3)) {
      m = [cos, sin, -sin, cos, 0, 0];
      if (n === 3) m = multiply(multiply(translate(b, c), m, ctx), translate(-b, -c), ctx);
    } else invalid();
    result = multiply(result, m, ctx);
  }
  return result;
}

export function viewport(attrs, ctx) {
  const box = attrs.viewBox === undefined ? null : numbers(attrs.viewBox, ctx, 4);
  if (box && (box.length !== 4 || box[2] <= 0 || box[3] <= 0))
    ctx.fail("viewBox は x y 幅 高さ の順に、幅・高さを正の数で指定してください。", "Expected viewBox x y width height with positive dimensions.");
  if (!box && (!attrs.width || !attrs.height))
    ctx.fail("SVG には viewBox または width と height が必要です。", "Provide an SVG viewBox or width and height.");
  const width = length(attrs.width, ctx, box?.[2]), height = length(attrs.height, ctx, box?.[3]);
  if (width <= 0 || height <= 0)
    ctx.fail("SVG の幅と高さは正の数です。", "SVG width and height must be positive.");
  const [x, y, w, h] = box ?? [0, 0, width, height];
  const scale = 999 / Math.max(width, height);
  let sx = width / w * scale, sy = height / h * scale;
  if (attrs.preserveAspectRatio !== "none") sx = sy = Math.min(sx, sy);
  // SVG Y points down. Mirror exactly once when entering pen coordinates.
  return {
    matrix: [sx, 0, 0, -sy, (999 - sx * w) / 2 - x * sx, (999 + sy * h) / 2 + y * sy],
    marginX: (999 - width * scale) / 2,
    marginY: (999 - height * scale) / 2,
  };
}
