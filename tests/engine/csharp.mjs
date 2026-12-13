// Optional Windows differential test. Invoked explicitly, outside node --test.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compile, compileSVG, DrawingError } from "../../web/engine/index.mjs";
import { GRID } from "../../web/engine/grid.mjs";
import { KANJIVG } from "../../web/engine/glyphs.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const parser = resolve(process.argv[2] ?? join(root, "unity/Assets/AITrail/Runtime/TrailInput.cs"));
const compiler = join(process.env.WINDIR ?? "", "Microsoft.NET/Framework64/v4.0.30319/csc.exe");
if (process.platform !== "win32" || !existsSync(compiler))
  throw Error("Invoke this check on Windows with the .NET Framework 4 C# compiler installed.");
if (!existsSync(parser)) throw Error("Pass a path to the local TrailInput.cs as the only argument.");

const cases = [], encode = s => Buffer.from(s, "utf8").toString("base64");
function raw(mode, input, parserOnly = false) {
  let expected = null;
  try {
    const result = compile(input, { mode });
    assert.ok(!parserOnly, "Expected a stricter JS paste limit");
    expected = result.text;
  } catch (e) {
    if (!(e instanceof DrawingError)) throw e;
    if (parserOnly) {
      assert.match(e.message, /16000/);
      expected = input;
    }
  }
  cases.push({ mode, input, expected, parserOnly });
}

for (const mode of ["2d", "3d"]) {
  const spatial = mode === "3d";
  const zero = spatial ? "0 0 0" : "0 0";
  const end = spatial ? "-999 999 0" : "999 999";
  const sample = `D ${zero}\nM ${end}\nU`;
  const max = spatial ? 256 : 512;
  const stroke = n => Array.from({ length: n }, (_, i) =>
    (i ? "M " : "D ") + (i % 2 ? (spatial ? "1 0 0" : "1 0") : zero)).join("\n") + "\nU";
  for (const input of [
    sample, sample + "\n", sample.replaceAll("\n", "\r\n"), sample.replace("\n", "\r\n"),
    "", "U", "U 2", "\n" + sample, sample + " ", sample + "\r", sample + "\n\n",
    "\uFEFF" + sample, sample.replace("D", "d"), sample.replace("M", "D"),
    sample.replace("D", "M"), sample.slice(0, -2), sample.replace("M ", "M  "),
    sample.replace("M ", "M\t"), sample.replace("M ", "M\n"), sample.replace(end, zero),
    sample.replace(end, end + " 0"), sample.replace(end, "0 1"), sample + "\nU",
    ...["000", "01", "-0", "-01", "+1", "1e2", "1.0", "３", "-999", "-1000", "1000", "999"]
      .map(x => sample.replace(end, x + (spatial ? " 1 2" : " 1"))),
    stroke(128), stroke(129), Array(max).fill(stroke(2)).join("\n"),
    Array(max + 1).fill(stroke(2)).join("\n"), Array(16).fill(stroke(128)).join("\n") + "\n" + stroke(2),
    "D " + " ".repeat(24575),
  ]) raw(mode, input);
}
raw("3d", "D 1 0 0\nM 1 1 0\nU");
raw("3d", "D 0 0 0\nM 1 1 0\nU\nD 1 1 0\nM -5 -4 -3\nU");
const maxPoints = Array(16).fill("D 0 0\n" + "M 1 0\nM 0 0\n".repeat(63) + "M 1 0\nU").join("\n");
raw("2d", maxPoints);
for (const short of [5, 6]) {
  const boundary = Array.from({ length: 12 }, (_, j) => Array.from({ length: 121 }, (_, i) =>
    `${i ? "M" : "D"} ${!j && i < short ? 10 + i : 100 + i} 100`).join("\n") + "\nU").join("\n");
  raw("2d", boundary, short === 5);
}

for (const instruction of [
  "CIRCLE 200 500 130 127", "MIRROR Y 400 REPEAT 4 100 0 ELLIPSE 100 200 30 90",
  "RECT 100 200 300 450\nARC 500 600 180 -180 160\nARROW 0 0 100 100",
  "BEZIER 0 0 100 300 400 700 999 999", "POLYGON 0 0 40 80 120 30",
  "POLYLINE 10 10 20 20 30 30 10 10", "MODE 3D\nBOX 0 0 0 200 300 250",
  "MODE 3D\nSPHERE 10 10 10 300", "MODE 3D\nTORUS 20 20 10 250 70",
  "MODE 3D\nCYLINDER 0 0 0 330 170", "MODE 3D\nCONE 10 10 10 400 130",
  "MODE 3D\nCUBE 0 0 0 100", "MODE 3D\nPRISM 10 10 10 110 200",
  "MODE 3D\nPYRAMID 0 0 0 360 70 440", "MODE 3D\nLINE 1 2 3 10 -10 -1",
]) {
  for (const optimize of [false, true]) {
    const { text, mode } = compile(instruction, { optimize });
    raw(mode, text);
  }
}
raw("2d", compileSVG(readFileSync(join(root, "traildraw/examples/curves.svg"), "utf8")).text);
const chars = new Set([...Object.keys(GRID), ...Object.keys(KANJIVG).map(code => String.fromCodePoint(code))]);
for (const ch of chars) raw("2d", compile("TEXT 100 300 64 " + JSON.stringify(ch)).text);

const scratch = join(root, ".local/engine");
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, "parser-")), exe = join(work, "ParserHarness.exe");
try {
  execFileSync(compiler, ["/nologo", "/target:exe", "/out:" + exe, parser, join(here, "ParserHarness.cs")],
    { cwd: work, windowsHide: true, stdio: "inherit" });
  const input = cases.map(item => item.mode[0] + encode(item.input)).join("\n") + "\n";
  const rows = execFileSync(exe, [], { cwd: work, windowsHide: true, input, encoding: "utf8",
    timeout: 60000, maxBuffer: 32 * 1024 * 1024 }).trimEnd().split(/\r?\n/);
  assert.equal(rows.length, cases.length);
  let rejected = 0, exceptions = 0;
  for (const [i, item] of cases.entries()) {
    const actual = rows[i].startsWith("!") ? null : Buffer.from(rows[i], "base64").toString("utf8");
    assert.equal(actual, item.expected, "C# mismatch in " + item.mode + " case " + i + " (response " + rows[i].slice(0, 80) + ")");
    if (actual === null) rejected++;
    if (item.parserOnly) exceptions++;
  }
  console.log(`PASS ${cases.length} cases. ${cases.length - rejected - exceptions} identical accepted drawings, ${rejected} identical rejections, ${exceptions} stricter paste-limit rejection.`);
} finally {
  if (existsSync(exe)) unlinkSync(exe);
  rmdirSync(work);
}
