import { GRID } from "./grid.mjs";
import { KANJIVG } from "./glyphs.mjs";
import { context } from "./common.mjs";

function glyph(ch, ctx, column) {
  const grid = GRID[ch];
  if (grid) {
    return grid.split(" ").map(row => {
      const path = [];
      for (let i = 0; i < row.length; i += 2)
        path.push([Number(row[i]) * 0.145, 1 - Number(row[i + 1]) / 6]);
      return path;
    });
  }
  const code = ch.codePointAt(0), data = KANJIVG[code];
  if (!data) {
    const label = `U+${code.toString(16).toUpperCase().padStart(4, "0")}`;
    ctx.fail(`未収録の文字「${ch}」(${label}) です。`, `No strokes for “${ch}” (${label}).`, column);
  }
  const bytes = atob(data);
  const paths = [];
  for (let i = 0; i < bytes.length;) {
    const count = bytes.charCodeAt(i++);
    const path = [];
    for (let j = 0; j < count; j++)
      path.push([bytes.charCodeAt(i++) / 218, 1 - bytes.charCodeAt(i++) / 218]);
    paths.push(path);
  }
  return paths;
}

// Normalize the whole line before wrapping so a half-width voicing mark and
// its kana remain one character even when the UI measures individual glyphs.
export function normalizeText(value) {
  return value.replace(/[\uFF01-\uFF9F]/gu, ch => ch.normalize("NFKC")).normalize("NFC");
}

// The same pass computes metrics and optionally emits strokes. Width includes the
// left bearing but not the advance after the last visible glyph.
export function layout(value, size, ctx, draw) {
  if (typeof value !== "string" || value.length > 4096)
    ctx.fail("文字列は 4096 文字までです。", "Provide a string of at most 4096 characters.");
  if (!Number.isFinite(size) || size <= 0 || size > 1e6)
    ctx.fail("文字サイズには正の数を指定してください。", "Use a positive text size up to 1000000.");
  const text = normalizeText(value);
  let next = 0, width = 0, descent = 0, strokes = 0, points = 0, column = 0;
  let usesKanjiVG = false;
  for (const ch of text) {
    column++;
    if (ch === " " || ch === "　") {
      next += (ch === " " ? 0.42 : 1.04) * size;
      continue;
    }
    const paths = glyph(ch, ctx, column);
    usesKanjiVG ||= !GRID[ch];
    for (const path of paths) {
      strokes++;
      points += path.length;
      const scaled = path.map(([x, y]) => {
        const px = next + size * x, py = size * y;
        width = Math.max(width, px);
        descent = Math.max(descent, -py);
        return [px, py];
      });
      draw?.(scaled);
    }
    next += (GRID[ch] ? 0.78 : 1.04) * size;
  }
  return { width, ascent: size, descent, advance: next, strokes, points, usesKanjiVG };
}

export function measureText(value, size = 1, options = {}) {
  return layout(value, size, context(options));
}
