import { LIMITS, same } from "./common.mjs";
import { simplify } from "./simplify.mjs";

// Coordinates only become public after all strokes and the CRLF budget pass.
// Relative translation applies once, to all 3D DSL strokes in one drawing.
export class Pen {
  constructor(ctx, raw = false) {
    this.ctx = ctx;
    this.raw = raw;
    this.spatial = ctx.mode === "3d";
    this.maxStrokes = this.spatial ? LIMITS.spatialStrokes : LIMITS.boardStrokes;
    this.strokes = [];
    this.rows = [];
    this.points = this.expanded = this.removed = this.crlf = 0;
  }

  add(path, splitLong = false) {
    const { ctx, spatial } = this;
    const number = this.strokes.length + 1;
    if (number > this.maxStrokes)
      ctx.fail(`筆数の上限は ${this.maxStrokes} 筆です。`, `Limit is ${this.maxStrokes} strokes.`);
    this.expanded += path.length;
    if (this.expanded > LIMITS.expandedPoints || (!splitLong && path.length > LIMITS.expandedStroke))
      ctx.fail("展開後の上限は 8192 点・1 筆 512 点です。", "Expansion exceeds 8192 points or 512 per stroke.");
    const points = [];
    if (spatial && !this.raw && !this.origin) this.origin = path[0];
    for (const point of path) {
      const rounded = point.map((value, i) => {
        const v = this.origin ? value - this.origin[i] : value;
        // Allow round-off at exact bounds of trig-generated arcs.
        if (!Number.isFinite(v) || v < (spatial ? -999 : 0) - 1e-8 || v > 999 + 1e-8) {
          const axis = "XYZ"[i], range = spatial ? "-999..999 mm" : "0..999";
          ctx.fail(`${number}筆目の ${axis} が範囲外です (${range})。`,
            `Stroke ${number} has ${axis} outside ${range}.`);
        }
        return Math.round(v) || 0;
      });
      if (!points.length || !same(rounded, points.at(-1))) points.push(rounded);
    }
    if (points.length < 2)
      ctx.fail(`${number}筆目が整数化で消えます。線を長くしてください。`,
        `Stroke ${number} collapses on the integer grid. Increase its size.`);
    if (splitLong && points.length > LIMITS.perStroke) {
      ctx.warn("長い SVG パスを端点が重なる複数の筆に分けました。",
        "Long SVG paths were split across strokes with shared endpoints.");
      for (let i = 0; i < points.length - 1; i += LIMITS.perStroke - 1)
        this.write(points.slice(i, i + LIMITS.perStroke));
    } else this.write(points);
  }

  write(points) {
    const { ctx } = this, number = this.strokes.length + 1;
    if (number > this.maxStrokes)
      ctx.fail(`上限は ${this.maxStrokes} 筆です。`, `Limit is ${this.maxStrokes} strokes.`);
    const stroke = ctx.optimize ? simplify(points) : points;
    this.removed += points.length - stroke.length;
    if (stroke.length > LIMITS.perStroke)
      ctx.fail(`${number}筆目が ${stroke.length} 点です。1 筆は 128 点までです。`,
        `Stroke ${number} has ${stroke.length} points. Limit is 128 per stroke.`);
    this.points += stroke.length;
    if (this.points > LIMITS.points)
      ctx.fail("合計 2048 点を超えます。分割数か図形を減らしてください。", "More than 2048 points. Reduce detail or shapes.");
    this.strokes.push(stroke);
    for (const [i, point] of stroke.entries()) {
      const row = `${i ? "M" : "D"} ${point.join(" ")}`;
      this.crlf += row.length + 2;
      this.rows.push(row);
    }
    this.crlf += 3;
    this.rows.push("U");
  }

  finish() {
    const { ctx, strokes, points, removed } = this;
    if (!points) ctx.fail("描画できる線がありません。", "No drawable strokes.");
    const crlf = this.crlf - 2; // U ends the file, with no trailing line break.
    if (crlf > LIMITS.crlf) {
      const more = ctx.optimize
        ? ctx.message("図形や分割数を減らしてください。", "Reduce shapes or detail.")
        : ctx.message("点の間引き、または図形の削減を試してください。", "Try optimization or reduce the drawing.");
      ctx.fail(`CRLF 換算で ${crlf} 文字です。上限は 16000 文字です。${more}`,
        `CRLF length is ${crlf}. Limit is 16000 characters. ${more}`);
    }
    if (removed) ctx.warn(`中間点を ${removed} 点削減しました。誤差上限は 1 です。細部を確認してください。`,
      `Removed ${removed} intermediate points within one unit. Check fine details.`);
    return { mode: ctx.mode, text: this.rows.join("\n"), strokes, points, crlf, warnings: [...ctx.warnings] };
  }
}

const boardCoord = /^(?:0|[1-9][0-9]{0,2})$/;
const spatialCoord = /^(?:0|-?[1-9][0-9]{0,2})$/;

// Mirror TrailInput.cs acceptance before any optional simplification.
export function parseRaw(rows, length, ctx) {
  const offset = ctx.line;
  if (length > LIMITS.parser)
    ctx.fail("D/M/U 入力の上限は 24576 文字です。", "Raw input exceeds 24576 characters.");
  ctx.mode ??= rows[0].split(" ").length === 4 ? "3d" : "2d";
  const pen = new Pen(ctx, true);
  const pattern = pen.spatial ? spatialCoord : boardCoord;
  let path = [];
  let total = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    ctx.line = offset + i;
    if (row === "U") {
      if (!path.length) ctx.fail("ペンは既に上がっています。", "Pen is already up.");
      if (path.length < 2) ctx.fail("U の前に M が必要です。", "Add at least one M before U.");
      pen.add(path);
      path = [];
      continue;
    }
    if (row.startsWith("U")) ctx.fail("U は単独で書いてください。", "Use U without coordinates.");
    const [op, ...fields] = row.split(" ");
    if (op !== "D" && op !== "M")
      ctx.fail("空行や余分な空白を除き、D、M、U を使ってください。", "Expected D, M or U without blank lines or extra spaces.");
    if (op === "D" && path.length)
      ctx.fail("次の D の前に U で閉じてください。", "Close the current stroke with U before D.");
    if (op === "M" && !path.length)
      ctx.fail("最初に D が必要です。", "Begin the stroke with D.");
    if (pen.strokes.length >= pen.maxStrokes)
      ctx.fail(`上限は ${pen.maxStrokes} 筆です。`, `Limit is ${pen.maxStrokes} strokes.`);
    if (++total > LIMITS.points) ctx.fail("合計は 2048 点までです。", "Limit is 2048 points.");
    if (path.length >= LIMITS.perStroke) ctx.fail("1 筆は 128 点までです。", "Limit is 128 points per stroke.");
    if (fields.length !== (pen.spatial ? 3 : 2) || fields.some(value => !pattern.test(value))) {
      const format = pen.spatial ? "x y z (-999..999)" : "x y (0..999)";
      ctx.fail(`${op} ${format} を半角空白 1 個とゼロ埋めなしの整数で書いてください。`,
        `Use ${op} ${format} with single spaces and unpadded integers.`);
    }
    const point = fields.map(Number);
    if (pen.spatial && total === 1 && point.some(v => v))
      ctx.fail("3D の始点は D 0 0 0 です。", "First command must be D 0 0 0.");
    if (path.length && same(path.at(-1), point))
      ctx.fail("連続する 2 点は異なる座標にしてください。", "Consecutive points must differ.");
    path.push(point);
  }
  if (path.length) ctx.fail("最後の U がありません。", "Missing final U.");
  return pen.finish();
}
