# MANUS-VI drawing language

[日本語リファレンス](README.md) · [Engine](../../web/engine/index.mjs) · [Tests](../../tests/engine/)

Paste commands into the studio and inspect the preview. **Only the generated D/M/U text goes into VRChat.** Each drawing is one input. This desk calendar uses two nested repeats to draw a grid.

```text
MODE 2D
RECT 170 180 660 620
LINE 170 650 830 650
MIRROR X 500 RECT 300 760 34 95
REPEAT 3 0 115 REPEAT 5 116 0 RECT 225 245 86 80
TEXT 383 682 74 "PLAN"
```

Use one command per line, whitespace between arguments, and literal decimal numbers with absolute value up to 1,000,000. Commands are case-insensitive. Blank lines and whole lines starting with `#` are allowed in the drawing language. A single fenced block is accepted. Brackets around optional arguments are documentation only.

`MODE 2D` or `MODE 3D` may appear once at the start. The mode must match the UI selection. Without either, the language defaults to 2D. Do not mix drawing commands with raw D/M/U.

## 2D board

Start at the bottom left. X increases rightward and Y upward. Both axes run from 0 to 999. Use positive lengths and radii.

| Command | Meaning |
| --- | --- |
| `LINE x1 y1 x2 y2` | One straight stroke |
| `POLYLINE x1 y1 x2 y2 ...` | At least two points |
| `POLYGON x1 y1 x2 y2 x3 y3 ...` | At least three points, automatically closed |
| `RECT x y w h` | Lower-left corner, width, height |
| `CIRCLE cx cy r [n]` | Center, radius, 32 segments by default |
| `ELLIPSE cx cy rx ry [n]` | Center, two radii, 32 segments by default |
| `ARC cx cy r startDeg endDeg [n]` | Degrees from the right, counterclockwise positive. The signed sweep is end minus start, up to 360° in magnitude and never zero |
| `BEZIER x0 y0 x1 y1 x2 y2 x3 y3 [n]` | Start, two control points, end. Defaults to 24 segments |
| `ARROW x1 y1 x2 y2 [head]` | Shaft and arrowhead. The default head length is the smaller of 20 and a third of the shaft length |
| `TEXT x y size "ABC 日本語"` | Left baseline, height and a single JSON-quoted line. Leave up to a third of the height below the baseline for descenders |

Use 3–127 segments for full circles and ellipses, 2–127 for shorter arcs and cubic curves. Arc defaults scale with the sweep at 32 segments per full turn, rounded up with a minimum of two. A text string may contain up to 4,096 UTF-16 units.

`MIRROR X 500 LINE 30 80 160 110` draws the original, then its reflection across x = 500. `REPEAT 3 80 0 CIRCLE 100 200 20` draws three circles with centers at X = 100, 180 and 260. Specify an integer count of 1–64 including the original. Nest up to four modifiers. The outer modifier copies the entire inner result.

## 3D origin

```text
MODE 3D
BOX 0 95 0 320 190 250
PYRAMID 0 250 0 360 120 290
LINE 0 310 0 0 410 0
POLYGON 0 410 0 86 390 0 0 370 0
```

Work in millimeters with X right, Y up and Z forward. The first point becomes the pickup origin. All strokes move by the same translation and must fit within −999..999 on each axis. There is no scaling. For example, a sphere placed first starts at its south pole, so its diameter must fit in 999 mm.

`LINE`, `POLYLINE`, `POLYGON` and `BEZIER` now take triples `x y z`. Use `MIRROR X|Y|Z center` or `REPEAT count dx dy dz` before any 3D primitive. Solids take center coordinates and positive dimensions.

| Command | Wireframe |
| --- | --- |
| `BOX cx cy cz w h d` | Width X, height Y, depth Z |
| `CUBE cx cy cz side` | Cube |
| `PYRAMID cx cy cz w h d` | Rectangular base, apex above the center |
| `SPHERE cx cy cz r` | Meridians and parallels |
| `CYLINDER cx cy cz r h` | Upright cylinder |
| `CONE cx cy cz r h` | Upright cone |
| `PRISM cx cy cz r h` | Hexagonal prism with circumradius r |
| `TORUS cx cy cz majorRadius tubeRadius` | Horizontal ring. Major radius must exceed tube radius |

## Pen limits and raw input

Each stroke starts with `D x y`, continues with one or more `M x y` lines, and ends with `U` on its own line. Add Z for 3D, where the very first command must be `D 0 0 0`. Use uppercase commands, one ASCII space, unpadded integers, LF or CRLF, and at most one final newline. No BOM, blank lines, comments, negative zero, or consecutive duplicate points within a stroke.

- Each stroke has 2–128 points including D. The total is at most 2,048 points in 512 strokes for 2D or 256 strokes for 3D.
- The [station parser](../../unity/Assets/AITrail/Runtime/TrailInput.cs) allows up to 24,576 raw characters. The studio applies a tighter **16,000-character CRLF paste budget**. Returned text uses LF with no trailing newline. Allow two extra characters if you add a final newline yourself.
- The drawing language is bounded at 65,536 input characters, 8,192 expanded points and 512 expanded points per stroke. Integer quantization drops adjacent duplicates. A collapsed stroke raises an error.
- Optimization is off by default. With optimization on, the engine keeps stroke order, endpoints, reversals and corners of at least 30°. Shortcuts must preserve traversal order and stay within one unit of all original integer samples. Closed loops retain orientation. Check fine gaps and intersections in the preview.

## Local SVG conversion

Use a static [SVG like this](../../traildraw/examples/curves.svg) with a `viewBox` or explicit width and height. Conversion centers the viewport and flips the Y axis. It follows path centerlines and shape outlines, ignoring paint, fills and stroke width. Open paths stay open. Paths over 128 points are split at shared endpoints with a warning.

The parser accepts `svg`, `g`, `defs`, local `use`, `path`, `line`, `polyline`, `polygon`, `rect`, `circle`, `ellipse`, `title` and `desc`. Absolute and relative `M L H V C S Q T A Z` commands and matrix, translation, scale, rotation and skew transforms are supported. Convert text, dashes and clips to simple paths first.

The engine reads a restricted XML grammar without creating a DOM or fetching resources. It rejects scripts, images, DTDs, external references, stylesheets and unsupported tags or attributes. The bounds are 524,288 input characters, 2,048 XML elements, depth 32, 4,096 expanded elements and 8,192 expanded points. Final pen limits still apply.

## JavaScript API

```js
import { compile, compileSVG, measureText, normalizeText } from "./web/engine/index.mjs"

const label = normalizeText("ﾊﾟﾝﾀﾞ")
const metrics = measureText(label, 1, { lang: "en" })
const size = Math.min(800 / metrics.width, 300 / (metrics.ascent + metrics.descent))
const drawing = compile(`TEXT 100 300 ${size} ${JSON.stringify(label)}`, { mode: "2d", lang: "en" })
const diagonal = compileSVG('<svg viewBox="0 0 10 10"><path d="M0 0L10 10"/></svg>')
console.log(drawing.points, drawing.crlf, diagonal.text)
```

Synchronous `compile` and `compileSVG` return `{mode, text, strokes, points, crlf, warnings}`. Strokes are arrays of final integer points. Options are `mode` (`"2d"` or `"3d"`), `optimize` (boolean) and `lang` (`"ja"` by default, or `"en"`). Raw D/M/U mode can be inferred from the coordinate count. `DrawingError` includes `line` and `message`, plus `column` for missing glyphs.

Normalize before wrapping individual characters. `measureText(value, size = 1, options)` returns `width`, `ascent`, `descent`, `advance`, `strokes`, `points` and `usesKanjiVG` before rounding. Width excludes trailing spacing. Advance is the next glyph position.

## Verification and attribution

Run from the repository root with Node.js 22+ and Python 3.9+. The browser engine and these tests require no runtime packages.

```sh
node --test "tests/engine/*.test.mjs"
python docs/language/build_glyphs.py --check
```

On Windows, `node tests/engine/csharp.mjs` uses the .NET Framework 4 C# compiler and the actual station parser, stubbing the UdonSharp base class and sync attribute. The 7,144 cases produced 7,076 identical drawings, 67 matching rejections and one deliberate studio-only rejection at 16,001 CRLF characters. This is a CLR parser check. Unity, ClientSim and live VRChat playback require separate testing.

[KanjiVG](https://kanjivg.tagaini.net/) © 2009–2026 Ulrich Apel. [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [Full license](../../traildraw/KanjiVG-LICENSE.txt) · [Pinned revision](https://github.com/KanjiVG/kanjivg/tree/9d7220dfca09107dca2e0b0e45f90f696185e3c3)

The [source generator](../../traildraw/build_font.py) sampled and simplified 6,984 glyphs. The [browser generator](build_glyphs.py) quantizes them to half units and encodes point counts and XY pairs in [glyphs.mjs](../../web/engine/glyphs.mjs), also CC BY-SA 3.0. When sharing work containing KanjiVG strokes, include the attribution, source, license and adaptations above. The separate [grid strokes](../../web/engine/grid.mjs) take precedence for Latin letters and symbols. Together they cover 7,026 distinct characters.

To regenerate both modules, run `python docs/language/build_glyphs.py`. Input defaults to `traildraw/kanjivg.jsonl` and `traildraw/font.py`. Supply `--source DIRECTORY` for another data folder. If JSONL is absent, the generator supports an existing `kanjivg.sqlite3` in read-only mode.
