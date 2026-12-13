---
name: manus-vi-2d
description: Create, preview and check MANUS-VI 2D board drawings for VRChat. Use for AI Trail Pen D/M/U line art, drawing quizzes, Japanese lettering, flowcharts, ER diagrams, SVG paths, paste-size errors and Missing final U. 2Dの線画・お題・日本語・図解の作成と検査に使う。
---

# MANUS-VI · 2D board

Deliver a complete ASCII TXT for each board. Resolve `scripts/pen.py` relative to this file. Run it with Python 3.10+ from the working directory, replacing the script path in these examples with its resolved path. Keep user outputs in the workspace. The helper needs only the standard library except for importing SVG paths.

## 作る

- For original drawings, quizzes, diagrams and lettering, use the [design recipes](references/drawing.md). Design the identifying silhouette and negative space before fine detail. Split hidden lines at occlusions. Ink accumulates in stroke order.
- For a secret quiz, use neutral names such as `01.txt`. Keep the answer, clues, descriptive filenames and previews out of progress updates and delivery until the user requests a reveal.
- The wire grid is **0..999**, X right, Y up. The Python `Board` editor takes top-left coordinates and flips Y at compile time. Use a square canvas to preserve aspect ratio.
- Each stroke starts with `D x y`, continues with one or more `M x y` and ends with a lone `U`. Close a contour by moving back to its first point before lifting. Use single spaces and decimal integers. Omit leading zeros, consecutive duplicate points, empty lines, BOM and comments.
- Limit each stroke to **2–128 points**, including D. Limit the board to **512 strokes, 2,048 points and 16,000 characters counting CRLF and the final newline**.

## 検査する

```sh
python -X utf8 scripts/pen.py --text "夜の港" -o title.txt
python -X utf8 scripts/pen.py title.txt --preview title.svg
```

Reopen **the final file** with the checker. Expect `PASTE BUDGET OK`. Inspect the integer preview for lost gaps, unintended connecting lines and legibility. In a runtime without Python, report that verification is pending. Never claim a check that did not run.

If curves alone exceed the paste budget, try `scripts/pen.py large.txt --fit small.txt --preview small.svg` with Python. This only reduces intermediate points within tolerance. Inspect the result and check it again. If the input ends mid-stroke, recover the complete source. Adding `U` to the cut fragment leaves the rest of the artwork missing. For dense lettering, shorten labels or use independent pages.

## 渡す

Link each TXT and give its measured strokes, points and CRLF count. Include the [KanjiVG credit](references/drawing.md#credits) separately when applicable. For pasted playback, select **Take pen → 2D board**, focus the input, then use **Ctrl+A → Backspace → Ctrl+V → Run text**. For multiple pages, clear the previous drawing and replace the input between pages. Select **Return pen** when finished. Describe static checks, local playback, remote visibility and late join separately.
