import test from "node:test";
import assert from "node:assert/strict";
import { compile, DrawingError } from "../../web/engine/index.mjs";

const line2 = "D 0 0\nM 1 1\nU";
const line3 = "D 0 0 0\nM -999 999 1\nU";
const stroke = count => Array.from({ length: count }, (_, i) =>
  `${i ? "M" : "D"} ${i % 2} 0`).join("\n") + "\nU";
const times = (row, count) => Array(count).fill(row).join("\n");

test("raw coordinates stay aligned with canonical LF, CRLF and pen-up commands", () => {
  for (const [mode, text] of [["2d", line2], ["3d", line3]]) {
    for (const end of ["", "\n"]) for (const separator of ["\n", "\r\n"]) {
      const source = (text + end).replaceAll("\n", separator);
      const result = compile(source);
      assert.equal(result.mode, mode);
      assert.equal(result.text, text);
      assert.equal(result.crlf, text.replaceAll("\n", "\r\n").length);
      assert.equal(result.points, 2);
      assert.deepEqual(result.warnings, []);
      assert.deepEqual(result, compile(text, { mode }));
    }
  }
  assert.equal(compile(`${line3}\nD 2 -3 0\nM -2 10 -1\nU`).strokes.length, 2);
});

test("a single fenced block is tolerated, without silently repairing raw input", () => {
  const fence = "```";
  const fenced = `${fence}text\r\n${line2.replaceAll("\n", "\r\n")}\r\n${fence}`;
  assert.equal(compile(fenced).text, line2);
  assert.equal(compile(`\n${fence}manus-vi\nLINE 0 0 1 1\n${fence}\n`).text, line2);
  for (const s of [fenced + "\n" + fenced, fenced + " test", `${fence}\n${line2}`,
    `${fence}\n${line2} \n${fence}`, "text\n" + fenced]) assert.throws(() => compile(s), DrawingError);
  assert.throws(() => compile(`${fence}\nD 0 0\nM 2 3\n${fence}`, { lang: "en" }),
    { line: 3, message: /Missing final U/ });
});

test("strict raw grammar rejects incorrect state, signs, separators and duplicates", () => {
  const invalid = [
    null, "", " ", "\uFEFF" + line2, "\n" + line2, line2 + "\n\n", line2 + " ", line2 + "\r",
    "U", "M 0 0\nU", "D 0 0\nU", "D 0 0\nD 1 1\nU", "D 0 0\nM 1 1", line2 + "\nU",
    "D 0 0\nM 0 0\nU", "D 0 0\n\nM 1 1\nU", "D 0 0\nM 1 2\nU 0 0",
    "D  0 0\nM 1 1\nU", "D 0 0\nM 1 1 \nU", "D 0 0\nM 1\t1\nU", line2 + "\n# comment",
    ...["-1", "+1", "01", "００", "0.2", "1000", "1e1", "-0", "NaN", "0x1"].map(x => `D 0 0\nM ${x} 1\nU`),
    "D 0 1 0\nM 1 2 3\nU", "D 0 0 0\nM -0 1 2\nU", "D 0 0 0\nM 1 2 -1000\nU",
    "D 0 0 0\nM 1 2\nU", "D 0 0 0\nM 0 0 0\nU", "D 0 0 0\nM -03 0 0\nU",
  ];
  for (const source of invalid)
    assert.throws(() => compile(source, { optimize: true }), DrawingError, JSON.stringify(source));
  assert.throws(() => compile(line2, { mode: "3d" }), DrawingError);
  assert.throws(() => compile(line3, { mode: "2d" }), DrawingError);
  assert.throws(() => compile(line2, { optimize: "yes" }), DrawingError);
  assert.throws(() => compile(line2, { mode: "4d" }), DrawingError);
});

test("per-mode stroke, point and parser bounds (before optional reduction)", () => {
  assert.equal(compile(times(line2, 512)).strokes.length, 512);
  assert.throws(() => compile(times(line2, 513)), /512/);
  assert.equal(compile(times(line3, 256)).strokes.length, 256);
  assert.throws(() => compile(times(line3, 257)), /256/);
  const max = times(stroke(128), 16);
  assert.equal(compile(max).points, 2048);
  assert.throws(() => compile(stroke(129), { optimize: true }), /128/);
  assert.throws(() => compile(max + "\n" + line2), /2048/);
  assert.throws(() => compile("D 0 0\n" + " ".repeat(24576)), /24576/);
  assert.throws(() => compile(" ".repeat(65537)), /65536/);
});

test("exact 16000-character paste limit, with a one-character overflow", () => {
  // 12 strokes * (121 points * 11 chars + 3 for U) - 2 final CRLF - six shorter values.
  const source = short => Array.from({ length: 12 }, (_, j) => Array.from({ length: 121 }, (_, i) =>
    `${i ? "M" : "D"} ${!j && i < short ? 10 + i : 100 + i} 100`).join("\n") + "\nU").join("\n");
  assert.equal(compile(source(6)).crlf, 16000);
  assert.throws(() => compile(source(5)), /16001/);
  const optimized = compile(source(5), { optimize: true });
  assert.equal(optimized.points, 24);
  assert.equal(optimized.strokes.length, 12);
  assert.equal(optimized.warnings.length, 1);
  assert.deepEqual(optimized, { ...compile(optimized.text), warnings: optimized.warnings });
});

test("simplification is opt-in and keeps sharp corners, reversals, loops and 3D endpoints", () => {
  for (const source of [
    "POLYLINE 1 1 2 1 3 1 3 2 3 3 3 2 3 1 1 1\nLINE 10 11 12 13",
    "MODE 3D\nPOLYLINE 20 20 20 21 21 21 22 22 22 22 25 25 22 22 22 20 20 20",
    "CIRCLE 300 300 185 96",
  ]) {
    const a = compile(source), b = compile(source, { optimize: true });
    assert.deepEqual(a, compile(source, { optimize: false }));
    assert.equal(a.strokes.length, b.strokes.length);
    for (let i = 0; i < a.strokes.length; i++) {
      const left = a.strokes[i], right = b.strokes[i];
      assert.deepEqual(left[0], right[0]);
      assert.deepEqual(left.at(-1), right.at(-1));
      if (left.length > 3) assert.ok(right.length >= 4);
    }
    assert.equal(compile(b.text).text, b.text);
  }
  assert.deepEqual(compile("POLYLINE 0 0 1 0 2 0 1 0", { optimize: true }).strokes[0],
    [[0, 0], [2, 0], [1, 0]]);
});
