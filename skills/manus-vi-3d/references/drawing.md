# Wireframe recipes · 3D

## 基本立体

```sh
python -X utf8 scripts/pen.py --solid cube --size 300 -o cube.txt
python -X utf8 scripts/pen.py --king3d -o king.txt
python -X utf8 scripts/pen.py --convert shape.stl --edges outline --size 420 --angle 35 --tolerance 0.75 -o shape.txt
```

`--solid` accepts `box`, `cube`, `cone`, `cylinder`, `pyramid`, `prism`, `sphere` or `torus`. Size is the longest bounding-box dimension in mm (8–999). Curves use detail 8–64, rounded down to multiples of eight and limited by physical size. The [King artwork](https://github.com/Riluchi/MANUS-VI/tree/main/examples) by Riluchi is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Include that credit separately when sharing its reproduction and note any changes.

## STL

STL の入力は ASCII またはバイナリで最大32 MiB。右手系の Z 上向きを想定し、ペン座標に合わせて Y と Z を入れ替える。`--size` で最長辺を指定する。最初は `--edges outline` で外周と折れ目を確認する。細かい三角形が目立つときは `--edges silhouette --view front` で視点を決める。`--edges crease` は境界と折れ目、`wire` はすべての辺を使う。外周の判定に遮蔽計算は含まれない。見えなくなるはずの奥側の線や穴を断面図と複数方向から確認する。

If the input is FBX, the separate MANUS-VI Drawing Studio can read it with its FBX adapter. This skill only imports STL. Never rename an FBX to STL.

## 自作の線画

Sketch connected paths before counting edges. Preserve corners and use fewer points on straight sections. Each duplicate end/start pair counts twice when splitting a path into strokes. For an extruded shape, close both faces and connect corresponding corners. Use `SpatialPen.lathe` for selected horizontal rings and vertical profiles, leaving open areas between them.

Save this workspace script and pass the directory containing this skill’s `pen.py` as the first argument. The example starts on a square base corner and draws the four ridges of a small canopy.

```python
from pathlib import Path
import sys

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from traildraw.spatial import SpatialPen

base = [(-180, 0, -180), (180, 0, -180), (180, 0, 180), (-180, 0, 180)]
tip = (0, 240, 0)
anchor = base[0]

def local(p):
    return tuple(a - b for a, b in zip(p, anchor))

pen = SpatialPen()
pen.line(*(local(p) for p in [*base, base[0]]))
for corner in base:
    pen.line(local(corner), local(tip))
pen.compile().save("canopy.txt")
```

The result should measure 360 × 240 × 360 mm in X, Y, Z. Count the closed base as five points. Four two-point ridges bring the total to 13 points in five strokes.
