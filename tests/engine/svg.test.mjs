import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compile, compileSVG, DrawingError } from "../../web/engine/index.mjs";

const svg = (body, view = "0 0 100 100") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">${body}</svg>`;
const line = '<line x2="100" y2="100"/>';
const fixture = readFileSync(new URL("../../traildraw/examples/curves.svg", import.meta.url), "utf8");

test("the local SVG example preserves separate references, curves and closed contours", () => {
  const result = compileSVG(fixture);
  assert.equal(result.mode, "2d");
  assert.equal(result.strokes.length, 6);
  assert.ok(result.points > 40);
  assert.deepEqual(result.strokes[0][0], result.strokes[0].at(-1));
  assert.deepEqual(result.strokes[5][0], result.strokes[5].at(-1));
  assert.notDeepEqual(result.strokes[3].at(-1), result.strokes[4][0]);
  assert.deepEqual(compile(result.text).strokes, result.strokes);
  assert.match(result.warnings[0], /中心線/);
  assert.throws(() => compileSVG(fixture, { mode: "3d", lang: "en" }), /2D/);
});

test("XML prologue and fences, Y conversion, non-square viewport and transforms", () => {
  const source = `<?xml version="1.0" encoding="UTF-8"?>
  <!-- no rendering -->
  <svg width="2in" height="25.4mm" viewBox="10 -20 200 100">
    <title>A &amp; B</title><desc>線</desc>
    <path d="M10 -20 L210 80"/>
  </svg>`;
  const result = compileSVG("```svg\n" + source + "\n```");
  assert.deepEqual(result.strokes, [[[0, 749], [999, 250]]]);
  const shapes = compileSVG(svg(`<g transform="translate(10,20) scale(2)">
    <line x1="5" y1="10" x2="10" y2="15"/>
    <g transform="rotate(90 10 10)"><line x1="10" y1="10" x2="20" y2="10"/></g>
    </g>
    <path transform="matrix(1 0 0 1 10 0) skewX(45)" d="M0 0 v10"/>`));
  assert.deepEqual(shapes.strokes, [
    [[200, 599], [300, 500]], [[300, 599], [300, 400]], [[100, 999], [200, 899]],
  ]);
  assert.deepEqual(compileSVG('<svg width="100px" height="100px">' + line + "</svg>").strokes, [[[0, 999], [999, 0]]]);
  assert.deepEqual(compileSVG(`<svg width="100" height="50" preserveAspectRatio="none" viewBox="0 0 100 100">${line}</svg>`).strokes, result.strokes);
  for (const view of ["0 0 100 50", "0 0 50 100"])
    assert.throws(() => compileSVG(svg('<line x2="70" y2="70"/>', view), { lang: "en" }), /viewport/);
});

test("relative and absolute curves, compact arc flags and dedicated subpaths", () => {
  const path = `<path d="M5 50 c5 -30 15 -30 20 0 s15 30 20 0 q5 -15 10 0 t10 0 a8 8 0 019 0 M80 50h10v10z"/>`;
  const result = compileSVG(svg(path));
  assert.equal(result.strokes.length, 2);
  assert.ok(result.strokes[0].length > 32);
  assert.deepEqual(result.strokes[0][0], [50, 500]);
  assert.deepEqual(result.strokes[0].at(-1), [739, 500]);
  assert.deepEqual(result.strokes[1][0], result.strokes[1].at(-1));
  const open = compileSVG(svg('<path d="M1 1 A0 2 0 0 0 3 3 z z l4 4"/>'));
  assert.deepEqual(open.strokes, [[[10, 989], [30, 969], [10, 989]], [[10, 989], [50, 949]]]);
  const absolute = compileSVG(svg('<path d="M2e1 50 C30 20 40 20 50 50 S70 80 80 50 Q70 50 60 60 T40 50 A15 20 45 0 1 20 50"/>'));
  assert.deepEqual(absolute.strokes[0][0], absolute.strokes[0].at(-1));
});

test("primitive outlines and centerlines stay distinct, including legacy local links", () => {
  const result = compileSVG(`<svg viewBox="0 0 100 100" xmlns:xlink="http://www.w3.org/1999/xlink">
   <defs><g id="stamp"><line x2="10" y2="10"/></g></defs>
   <use xlink:href="#stamp" x="10" y="20"/>
   <rect width="10" height="15"/><rect x="20" y="20" width="30" height="10" rx="100"/>
   <circle cx="20" cy="50" r="5"/><ellipse cx="50" cy="50" rx="7" ry="20"/>
   <polyline points="10,10 20,25 30,20"/><polygon points="40,40 50,55 60,50"/>
   <path d="M10 10 90 10 50 90" fill="orange"/>
   </svg>`);
  assert.equal(result.strokes.length, 8);
  assert.deepEqual(result.strokes[0], [[100, 799], [200, 699]]);
  assert.ok(result.strokes[2].length > 5);
  assert.deepEqual(result.strokes.map(stroke => JSON.stringify(stroke[0]) === JSON.stringify(stroke.at(-1))),
    [false, true, true, true, true, false, true, false]);
});

test("long polylines retain every segment when split, with an explicit warning", () => {
  const points = Array.from({ length: 260 }, (_, i) => `${i},${i % 2}`).join(" ");
  const result = compileSVG(svg(`<polyline points="${points}"/>`, "0 0 259 10"), { lang: "en" });
  assert.deepEqual(result.strokes.map(s => s.length), [128, 128, 6]);
  assert.deepEqual(result.strokes[0].at(-1), result.strokes[1][0]);
  assert.deepEqual(result.strokes[1].at(-1), result.strokes[2][0]);
  assert.match(result.warnings.join(" "), /shared endpoints/);
  assert.equal(result.points, 262);
});

test("reject active, hidden, external or unsupported SVG even beside a valid shape", () => {
  const invalid = [
    "<script>alert(1)</script>", '<image href="missing.png"/>', '<foreignObject><div/></foreignObject>',
    '<g display="none"><image href="dead.png"/></g>', "<defs><script/></defs>",
    '<line onclick="alert(1)" x2="1"/>', '<animate attributeName="x"/>', "<text>Hi</text>",
    '<a href="javascript:evil"><path d="M1 2L3 4"/></a>', '<style>line{stroke:red}</style>',
    '<path style="stroke:url(#id)" d="M0 0 L10 0"/>', '<g mask="url(#mask)"/>',
    '<line stroke-dasharray="1 2" x2="50"/>', '<path stroke="url(#gradient)" d="M0 0L1 1"/>',
    '<path clip-path="url(#clip)" d="M0 0L1 1"/>', '<use href="https://example.invalid/x.svg#i"/>',
    '<use href="data:image/svg+xml,abc"/>', '<use href="//example.invalid"/>', '<use href="&#35;id"/>',
    '<use href="#missing"/>', '<defs><g id="a"><use href="#a"/></g></defs><use href="#a"/>',
    '<g id="same"/><path id="same" d="M1 1L2 2"/>', '<g xmlns="http://www.w3.org/1999/xhtml"/>',
    "<g></svg>", '<path d="M1 1L2 2" d="M1 1L2 2"/>', "<svg/>", "<![CDATA[foo]]>",
  ];
  for (const body of invalid) assert.throws(() => compileSVG(svg(line + body)), DrawingError, body);
  for (const prefix of ["<!DOCTYPE svg>", "<!DOCTYPE svg [<!ENTITY x 'foo'>]>", '<?xml-stylesheet href="data.css"?>'])
    assert.throws(() => compileSVG(prefix + svg(line)), DrawingError, prefix);
  assert.throws(() => compileSVG(svg("\n" + line + "\n<image/>\n"), { lang: "en" }), { line: 3, message: /image/ });
});

test("geometry checks are strict about dimensions, curve arguments and bounds", () => {
  for (const input of [
    "<svg>" + line + "</svg>", svg(line, "0 0 -10 12"), svg(line, "0 0 5"),
    ...["M0 0L5 4X3 3", "M2 2L3,", "M2 2A3 3 0 2 0 9 9", "M2 2A-3 3 0 1 0 9 9",
      "M2 2L1e999 20", "M1 1", "M0 0 C", "M0 0L1 1 L5 7,", "H1", "M0 0L101 10", "M0 0L1e-5 1e-5"]
      .map(data => svg(`<path d="${data}"/>`)),
    svg('<rect width="20" height="10" transform="scale(hi)"/>'),
    svg('<circle cx="20" cy="30" r="-1"/>'), svg('<polygon points="1 1 2 2"/>'),
    svg('<line x2="5%" y2="2"/>'), svg('<line x2="2" transform="scale(1,2,3)"/>'),
    svg('<g transform="translate(1) scale(1e20)"/>'), svg('<rect width="20" height="0"/>'),
  ]) assert.throws(() => compileSVG(input), DrawingError, input);
});

test("bound input, hierarchy, reference expansion, path sampling, output and stroke count", () => {
  assert.throws(() => compileSVG(" ".repeat(524289)), /524288/);
  assert.throws(() => compileSVG(svg("<g>".repeat(32) + line + "</g>".repeat(32))), /32/);
  assert.throws(() => compileSVG(svg("<g/>".repeat(2048) + line)), /2048/);
  assert.throws(() => compileSVG(svg(line.repeat(513))), /512/);
  assert.throws(() => compileSVG(svg('<defs><g id="a">' + "<g/>".repeat(100) + '</g></defs>' +
    '<use href="#a"/>'.repeat(100) + line)), /展開/);
  assert.throws(() => compileSVG(svg('<polyline points="' + "1 2 3 4 ".repeat(4100) + '"/>')), /長/);
  assert.throws(() => compileSVG(svg('<path d="M1 2' + " L3 4 L1 2".repeat(4100) + '"/>')), /多|長/);
  assert.throws(() => compileSVG(svg('<polyline points="' + "1 2 3 4 ".repeat(1025) + '"/>')), /2048/);
  assert.throws(() => compileSVG(svg('<path d="M1 2' + " L3 4 L1 2".repeat(850) + '"/>')), /16000/);
});
