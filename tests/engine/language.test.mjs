import test from "node:test";
import assert from "node:assert/strict";
import { compile, DrawingError, measureText, normalizeText } from "../../web/engine/index.mjs";
import { GRID } from "../../web/engine/grid.mjs";
import { KANJIVG } from "../../web/engine/glyphs.mjs";

function verify(result) {
  const checked = compile(result.text, { mode: result.mode });
  assert.deepEqual(checked.strokes, result.strokes);
  assert.equal(checked.points, result.points);
  assert.equal(result.crlf, result.text.replaceAll("\n", "\r\n").length);
  assert.ok(!result.text.endsWith("\n"));
}

test("2D shapes use the lower-left origin, preserve close paths and exact ends", () => {
  const result = compile(`# Author coordinates use pen Y.
MODE 2D

line 10 15 12 18
RECT 1 2 3 4
CIRCLE 500 500 150 4
ELLIPSE 500 500 100 20 4
ARC 500 500 100 90 -90 4
BEZIER 0 0 10 20 20 20 30 0 2
POLYLINE 5 5 15 15 20 10
POLYGON 12 20 18 20 15 40 12 20
ARROW 10 30 90 30 10`);
  assert.deepEqual(result.strokes, [
    [[10, 15], [12, 18]],
    [[1, 2], [4, 2], [4, 6], [1, 6], [1, 2]],
    [[650, 500], [500, 650], [350, 500], [500, 350], [650, 500]],
    [[600, 500], [500, 520], [400, 500], [500, 480], [600, 500]],
    [[500, 600], [571, 571], [600, 500], [571, 429], [500, 400]],
    [[0, 0], [15, 15], [30, 0]],
    [[5, 5], [15, 15], [20, 10]],
    [[12, 20], [18, 20], [15, 40], [12, 20]],
    [[10, 30], [90, 30]], [[80, 35], [90, 30], [80, 25]],
  ]);
  verify(result);
});

test("nested modifiers apply to the entire primitive in outer-to-inner copy order", () => {
  const drawing = compile("MIRROR X 500 REPEAT 2 50 25 LINE 10 10 20 20");
  assert.deepEqual(drawing.strokes, [
    [[10, 10], [20, 20]], [[60, 35], [70, 45]],
    [[990, 10], [980, 20]], [[940, 35], [930, 45]],
  ]);
  const mirrored = compile('MIRROR Y 300 TEXT 10 100 42 "A"');
  assert.equal(mirrored.strokes.length, 4);
  assert.deepEqual(mirrored.strokes[0].map(([x, y]) => [x, 600 - y]), mirrored.strokes[2]);
  verify(drawing);
  verify(mirrored);
});

test("eight 3D wireframes have the specified spans and first point at the pickup", () => {
  for (const [shape, dimensions, count] of [
    ["CUBE 10 20 30 251", [251, 251, 251], 6],
    ["BOX 10 20 30 501 202 111", [501, 202, 111], 6],
    ["SPHERE 10 20 30 121", [242, 242, 242], 11],
    ["CYLINDER 10 20 30 90 221", [180, 221, 180], 10],
    ["CONE 10 20 30 120 67", [240, 67, 240], 9],
    ["PRISM 10 20 30 120 180", [240, 180, 208], 8],
    ["PYRAMID 10 20 30 600 110 80", [600, 110, 80], 5],
    ["TORUS 10 20 30 120 30", [300, 60, 300], 12],
  ]) {
    const drawing = compile("MODE 3D\n" + shape);
    assert.equal(drawing.mode, "3d");
    assert.equal(drawing.strokes.length, count, shape);
    assert.deepEqual(drawing.strokes[0][0], [0, 0, 0], shape);
    for (let i = 0; i < 3; i++) {
      const axis = drawing.strokes.flat().map(p => p[i]);
      assert.equal(Math.max(...axis) - Math.min(...axis), dimensions[i], shape);
    }
    verify(drawing);
  }
});

test("3D DSL applies one translation across all components and modifiers", () => {
  const drawing = compile(`REPEAT 2 20 0 0 MIRROR Z 5 LINE 11 23 4 12 25 8
POLYLINE 11 23 6 11 23 1 10 22 3
POLYGON 11 23 5 10 22 3 10 25 10
BEZIER 11 23 4 12 30 6 13 30 8 14 23 10 4`, { mode: "3d" });
  assert.deepEqual(drawing.strokes.slice(0, 5), [
    [[0, 0, 0], [1, 2, 4]], [[0, 0, 2], [1, 2, -2]],
    [[20, 0, 0], [21, 2, 4]], [[20, 0, 2], [21, 2, -2]],
    [[0, 0, 2], [0, 0, -3], [-1, -1, -1]],
  ]);
  assert.deepEqual(drawing.strokes.at(-1).at(-1), [3, 0, 6]);
  verify(drawing);
});

test("text metrics share layout, normalization and attribution with the renderer", () => {
  const mixed = '夕凪の線 #Ag 23 "B"';
  const box = measureText(mixed);
  const size = Math.min(930 / box.width, 920 / (box.ascent + box.descent));
  const drawing = compile(`TEXT 35 ${35 + size * box.descent} ${size} ${JSON.stringify(mixed)}`);
  assert.equal(box.strokes, drawing.strokes.length);
  assert.ok(box.usesKanjiVG);
  assert.equal(box.ascent, 1);
  assert.ok(Math.abs(box.descent - 1 / 3) < 1e-10);
  assert.ok(box.points >= drawing.points);
  assert.equal(drawing.warnings.length, 1);
  assert.match(drawing.warnings[0], /KanjiVG.*CC BY-SA/);
  assert.equal(measureText(" 　 ").width, 0);
  assert.equal(measureText("ABC").usesKanjiVG, false);
  assert.deepEqual(measureText("ﾊﾟＡか\u3099"), measureText("パAが"));
  assert.equal(normalizeText("ﾊﾟﾝﾀﾞ　Ｃｏｄｅｘ"), "パンダ　Codex");
  assert.throws(() => compile('MODE 2D\nTEXT 30 60 90 "あ🙂"'), { line: 2, column: 2, message: /U\+1F642/ });
  verify(drawing);
});

test("all generated glyphs produce strokes that survive strict raw parsing", () => {
  const codes = Object.keys(KANJIVG);
  assert.equal(codes.length, 6984);
  const chars = new Set([...Object.keys(GRID), ...codes.map(code => String.fromCodePoint(code))]);
  assert.equal(chars.size, 7026);
  for (const ch of chars) {
    const result = compile("TEXT 100 300 64 " + JSON.stringify(ch));
    assert.equal(compile(result.text).text, result.text, ch);
    assert.equal(result.strokes.length, measureText(ch, 64).strokes, ch);
  }
});

test("reject malformed programs, bad numbers, degenerate lines and expansion bombs", () => {
  const invalid = [
    "MODE 3D", "# only", "MODE 2D\nMODE 2D\nLINE 0 0 1 1", "LINE 0 0 1 1\nMODE 2D",
    "MODE 2D\nD 1 2\nM 2 3\nU", "LINE 10 11 12", "LINE 0 0 1.5 2 50", "ARC 50 50 2 0 361",
    "ARC 100 100 10 90 90", "ELLIPSE 5 10 0 4", "CIRCLE 300 300 40 2", "CIRCLE 30 30 1 128",
    "ARROW 10 10 20 20 25", "RECT 10 10 0 5", "POLYGON 10 10 40 10", "POLYLINE 1 2 3 4 5",
    "MIRROR Z 10 LINE 10 20 11 21", "REPEAT -1 0 0 LINE 1 2 3 4", "REPEAT 65 0 0 LINE 1 2 3 4",
    "REPEAT 64 0 0 REPEAT 64 0 0 LINE 1 2 3 4", "MIRROR X 5 ".repeat(5) + "LINE 1 2 3 4",
    "REPEAT 64 0 0 CIRCLE 100 100 30 127\nLINE 0 0 2 2",
    'TEXT 5 5 10 " "', 'TEXT 0 0 20 "unterminated', 'TEXT 0 0 20 "a" "b"', 'TEXT 1 3 6"abc"',
    'TEXT 1 2 3 "' + "a".repeat(4097) + '"', 'LINE 1 2 3 4 "x"', 'TEXT 10 10 2 "漢"',
    "LINE 0 0 .2 .2", "LINE 2 2 3 999.1", "LINE 1 2 3 -1", "CIRCLE 900 900 100",
    ...["1e3", "1e400", "0xff", "1,0", "Infinity", "NaN", "1.2.3", "null"].map(x => "LINE 0 0 1 " + x),
    "BOX 10 20 30 40 50 60", "MODE 3D\nTORUS 0 0 0 10 10", "MODE 3D\nSPHERE 0 0 0 500",
    "MODE 3D\nBOX 0 0 0 -1 2 3", "MODE 3D\nLINE 10 20 30 1010 20 30",
    "MODE 3D\nCIRCLE 50 50 10", "MODE 3D\nARROW 1 2 3 4",
  ];
  for (const source of invalid)
    assert.throws(() => compile(source), DrawingError, source.slice(0, 80));
  assert.throws(() => compile("MODE 3D\nLINE 0 1 2 3 4 5", { mode: "2d", lang: "en" }), /conflicts/);
});
