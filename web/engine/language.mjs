import { LIMITS, same } from "./common.mjs";
import { Pen, parseRaw } from "./pen.mjs";
import { arc, arrow, cubic, solid, solids } from "./shapes.mjs";
import { layout } from "./text.mjs";

function numeric(word, ctx) {
  if (typeof word !== "string" || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(word) || Math.abs(Number(word)) > 1e6)
    ctx.fail("数値には絶対値 1000000 以下の十進数を使ってください。", "Use a decimal number with absolute value at most 1000000.");
  return Number(word);
}

function shape(op, values, text, dim, ctx) {
  const spatial = dim === 3;
  const arity = (min, max = min) => {
    if (values.length < min || values.length > max) {
      const range = max === min ? min : `${min}..${max}`;
      ctx.fail(`${op} には ${range} 個の数値が必要です。`, `${op} requires ${range} numbers.`);
    }
  };
  const segments = (n, min) => {
    if (!Number.isInteger(n) || n < min || n > 127)
      ctx.fail(`分割数は ${min}..127 の整数です。`, `Use an integer segment count in ${min}..127.`);
    return n;
  };
  const points = count => Array.from({ length: count }, (_, i) => values.slice(dim * i, dim * (i + 1)));
  if (op !== "TEXT" && text !== undefined)
    ctx.fail("引用符付き文字列は TEXT だけで使えます。", "Only TEXT accepts a quoted string.");
  if (op === "LINE") {
    arity(dim * 2);
    return [points(2)];
  }
  if (op === "POLYLINE" || op === "POLYGON") {
    const count = values.length / dim, polygon = op === "POLYGON";
    if (!Number.isInteger(count) || count < (polygon ? 3 : 2) || count > LIMITS.expandedStroke)
      ctx.fail(`${op} には ${dim} 座標ずつ ${polygon ? 3 : 2}..512 点を指定してください。`,
        `${op} needs ${polygon ? 3 : 2}..512 points of ${dim} coordinates each.`);
    const path = points(count);
    if (polygon && !same(path[0], path.at(-1))) path.push(path[0]);
    return [path];
  }
  if (op === "BEZIER") {
    arity(dim * 4, dim * 4 + 1);
    const n = segments(values[dim * 4] ?? 24, 2);
    return [cubic(points(4), n)];
  }
  if (spatial && solids.has(op)) {
    arity(3 + solids.get(op));
    return solid(op, values, ctx);
  }
  if (!spatial) {
    const [x, y, a, b, c, d] = values;
    if (op === "TEXT") {
      arity(3);
      const paths = [];
      const metrics = layout(text ?? "", a, ctx, path => {
        if (paths.length >= LIMITS.boardStrokes)
          ctx.fail("文字だけで 512 筆を超えます。", "Text alone exceeds 512 strokes.");
        paths.push(path.map(([u, v]) => [x + u, y + v]));
      });
      if (!paths.length)
        ctx.fail('TEXT x y size "文字" と書いてください。', 'Expected TEXT x y size "content".');
      if (metrics.usesKanjiVG) ctx.warn(
        "日本語の筆画は KanjiVG © 2009–2026 Ulrich Apel (CC BY-SA 3.0) の折れ線化・量子化データです。",
        "Strokes adapted from KanjiVG © 2009–2026 Ulrich Apel (CC BY-SA 3.0), sampled and quantized.");
      return paths;
    }
    if (op === "ARROW") {
      arity(4, 5);
      return arrow(values, c, ctx);
    }
    if (op === "RECT") {
      arity(4);
      if (a <= 0 || b <= 0) ctx.fail("幅と高さは正の数です。", "Width and height must be positive.");
      return [[[x, y], [x + a, y], [x + a, y + b], [x, y + b], [x, y]]];
    }
    if (op === "CIRCLE" || op === "ELLIPSE" || op === "ARC") {
      const count = op === "CIRCLE" ? 3 : op === "ELLIPSE" ? 4 : 5;
      arity(count, count + 1);
      if (a <= 0 || (op === "ELLIPSE" && b <= 0))
        ctx.fail("半径は正の数です。", "Radii must be positive.");
      if (op === "ARC") {
        const sweep = c - b;
        if (!sweep || Math.abs(sweep) > 360)
          ctx.fail("始角と終角の差は 0 度を除く ±360 度以内です。", "The angle difference must be nonzero and within ±360 degrees.");
        const n = segments(d ?? Math.max(2, Math.ceil(Math.abs(sweep) * 32 / 360)), Math.abs(sweep) === 360 ? 3 : 2);
        return [arc(x, y, a, a, b, sweep, n)];
      }
      return [arc(x, y, a, op === "CIRCLE" ? a : b, 0, 360, segments(values[count] ?? 32, 3))];
    }
  }
  ctx.fail(`${ctx.mode.toUpperCase()} で使えない命令です (${op.slice(0, 32)})。`,
    `Unsupported ${ctx.mode.toUpperCase()} command (${op.slice(0, 32)}).`);
}

function instruction(row, pen, ctx) {
  const dim = pen.spatial ? 3 : 2;
  let text;
  const quote = row.indexOf('"');
  if (quote >= 0) {
    if (quote === 0 || !/\s/.test(row[quote - 1]))
      ctx.fail("引用符の前に空白が必要です。", "Use a space before the quoted string.");
    try { text = JSON.parse(row.slice(quote)); }
    catch { ctx.fail("TEXT の文字列を二重引用符で囲んでください。", "Use one double-quoted JSON string for TEXT."); }
    row = row.slice(0, quote).trimEnd();
  }
  const tokens = row.split(/\s+/);
  let pos = 0, copies = 1;
  const transforms = [];
  for (;;) {
    const modifier = tokens[pos]?.toUpperCase();
    if (modifier !== "MIRROR" && modifier !== "REPEAT") break;
    if (transforms.length >= 4)
      ctx.fail("複製命令の入れ子は 4 段までです。", "At most four nested modifiers.");
    pos++;
    if (modifier === "MIRROR") {
      const axis = ["X", "Y", "Z"].indexOf(tokens[pos++]?.toUpperCase());
      if (axis < 0 || axis >= dim)
        ctx.fail("MIRROR の軸を確認してください。", "Invalid MIRROR axis for this mode.");
      const center = numeric(tokens[pos++], ctx);
      transforms.push({ count: 2, map: (p, i) => p.map((v, j) => i && axis === j ? 2 * center - v : v) });
      copies *= 2;
    } else {
      const count = numeric(tokens[pos++], ctx);
      if (!Number.isInteger(count) || count < 1 || count > 64)
        ctx.fail("REPEAT の回数は 1..64 の整数です。", "REPEAT count must be an integer in 1..64.");
      const delta = Array.from({ length: dim }, () => numeric(tokens[pos++], ctx));
      transforms.push({ count, map: (p, i) => p.map((v, j) => v + i * delta[j]) });
      copies *= count;
    }
    if (copies > pen.maxStrokes)
      ctx.fail(`複製後の筆数が ${pen.maxStrokes} を超えます。`, `Copies exceed ${pen.maxStrokes} strokes.`);
  }
  const op = tokens[pos++]?.toUpperCase();
  if (!op) ctx.fail("複製対象の命令が必要です。", "Give a command after the modifier.");
  const paths = shape(op, tokens.slice(pos).map(word => numeric(word, ctx)), text, dim, ctx);
  if (pen.strokes.length + paths.length * copies > pen.maxStrokes)
    ctx.fail(`上限は ${pen.maxStrokes} 筆です。`, `Limit is ${pen.maxStrokes} strokes.`);
  // Recursion depth is capped above. No full array of expanded copies is allocated.
  function emit(depth, project) {
    if (depth === transforms.length) {
      for (const path of paths) pen.add(path.map(point => project(point)));
      return;
    }
    const { count, map } = transforms[depth];
    for (let i = 0; i < count; i++) emit(depth + 1, point => project(map(point, i)));
  }
  emit(0, p => p);
}

export function program(source, ctx) {
  const rows = source.replaceAll("\r\n", "\n").split("\n");
  if (rows.at(-1) === "") rows.pop();
  const first = rows.find(row => row.trim()) ?? "";
  if (/^[DMU](?:\s|$)/.test(first.trimStart())) return parseRaw(rows, source.length, ctx);
  const offset = ctx.line;
  let pen, header = false;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].trim();
    ctx.line = offset + i;
    if (!row || row.startsWith("#")) continue;
    const mode = /^MODE\s+(2D|3D)$/i.exec(row);
    if (mode) {
      if (pen || header) ctx.fail("MODE は冒頭に 1 回だけ書けます。", "Use MODE once at the start.");
      if (ctx.mode && ctx.mode !== mode[1].toLowerCase())
        ctx.fail("選択中のモードと MODE が異なります。", "MODE conflicts with the selected mode.");
      ctx.mode = mode[1].toLowerCase();
      header = true;
      continue;
    }
    ctx.mode ??= "2d";
    pen ??= new Pen(ctx);
    instruction(row, pen, ctx);
  }
  if (!pen) ctx.fail("描画命令がありません。", "No drawing commands.");
  return pen.finish();
}
