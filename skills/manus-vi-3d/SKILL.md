---
name: manus-vi-3d
description: Create, preview and check VRChat MANUS-VI 3D origin pen drawings. Use for spatial AI Trail Pen D/M/U commands in millimetres, wireframe solids, STL edge extraction, origin alignment and paste-size errors. 3Dの筆跡・立体・原点合わせ・貼り付け検査に使う。
---

# MANUS-VI · 3D origin

Deliver one complete ASCII TXT for each object. Resolve `scripts/pen.py` from this file’s directory and use its resolved path with Python 3.10+ from the workspace. The 3D helper needs only the standard library. Write the requested outputs to the workspace.

## 設計する

Use [wireframe recipes](references/drawing.md) for custom geometry, revolved silhouettes or STL conversion. Place the first point on a real edge. Subtract this point from **all** vertices to preserve relative distances. Avoid an extra line from a remote origin to the shape.

- The first instruction must be **D 0 0 0**. All coordinates are signed integer millimetres in the movable origin’s local frame. X points right, Y up, Z forward. Each axis must stay within **−999..999**.
- Each stroke starts with `D x y z`, continues with at least one `M x y z` and ends with `U`. Lift between disconnected edges. Use single spaces. Omit plus signs, leading zeros, negative zero, repeated adjacent points, blank lines, BOM and comments.
- Use **2–128 points per stroke**, including each D, and at most **256 strokes, 2,048 points and 16,000 characters counting CRLF and the final newline**. Measure after rounding, especially for wide negative coordinates.

## 確かめる

```sh
python -X utf8 scripts/pen.py --solid torus --size 360 --detail 32 -o ring.txt
python -X utf8 scripts/pen.py ring.txt --preview ring.svg
```

Check the actual TXT. Expect `PASTE BUDGET OK`. Review the four projections for an unintended stem, asymmetry, incorrect axis conversion, gaps or clutter. The orange point marks the local origin. The views use independent scales.

If curves exceed the character budget, reduce subdivision or try `scripts/pen.py large.txt --fit small.txt --max-error 1 --preview small.svg` with Python. The tolerance is in millimetres. Inspect and recheck the result. Recover a complete source for `Missing final U`. Never reconstruct a missing tail by guessing.

## 渡す

Link the TXT, provide the measured counts and specify where the first point belongs. Select **Take pen → 3D origin**, place the marker, focus the input and use **Ctrl+A → Backspace → Ctrl+V → Run text**. Select **Return pen** when finished. Distinguish file validation, local playback, another client and late join. Report verification as pending if no Python executor was available.
