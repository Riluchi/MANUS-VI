# Drawing recipes · 2D

## 線画

主役が小さくても読み取れる輪郭を先に作る。直線には両端だけを使い、曲線は曲率が高い場所に点を配る。交差、意図した接触、偶然のかすりを区別する。片側を中心軸 `cx` で反転するときは `2*cx-x` を使い、中心線の二重描画を避ける。閉じた筆にも終点の重複分が1点必要。長い曲線を分割するときは前の終点を次の始点に再利用する。

お題では決め手となる特徴を後半に回し、再生の途中でも何を予想できるか検討する。目隠し中はプレビューを作業フォルダーに留める。

Save the following as a temporary script in the workspace. Pass the **directory containing this skill’s pen.py** as its first argument. The drawing is a crescent and a star, composed in top-left coordinates.

```python
from math import cos, pi, sin
from pathlib import Path
import sys

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from traildraw import Board

b = Board()
cx, cy = 450, 500
outer = [(cx + 325*cos(pi/2 + i*pi/44), cy + 325*sin(pi/2 + i*pi/44))
         for i in range(45)]
inner = [(cx - 110*sin(i*pi/32), cy - 325*cos(i*pi/32)) for i in range(1, 33)]
b.line(*outer, *inner)
star = []
for i in range(10):
    angle = -pi/2 + pi*i/5
    r = 156 if i % 2 == 0 else 67
    star.append((690+r*cos(angle), 395+r*sin(angle)))
b.line(*star, star[0])
b.compile().save("night.txt")
```

## 文字・図解

```sh
python -X utf8 scripts/pen.py --flow 受付 予約 発券 入場 -o flow.txt
python -X utf8 scripts/pen.py --input message.txt -o pages.zip
```

長文は UTF-8。複数ページは独立した絵になる。ZIP 内の TXT は各ページごとに検査する。入力に未収録の文字がある場合、作者の意図を確認し、表記変更や個別の線画を検討する。勝手に文字を消さない。

Use `Board.text(value, x, y, height)` for labels and `Board.arrow(start, end, head=16)` for arrows. Check the direction and multiplicity of relations before laying out a diagram. Replace the drawing portion of the script above with this two-table example.

```python
b = Board()
b.table("顧客", 50, 365, 320, ["PK ID"])
b.table("予約", 575, 950, 320, ["PK ID", "FK CUSTOMER_ID"])
b.relationship(365, 575, 448, "1", "0..N")
b.compile().save("relation.txt")
```

## SVG

```sh
python -X utf8 scripts/pen.py --convert sail.svg --tolerance 1.5 -o sail.txt
```

This optional import needs fontTools 4.59.0 in the Python environment. Convert text to paths, flatten clipping and effects, remove embedded images and hide occluded segments before importing. Strokes become centerlines and fills become outlines. The tolerance is in output grid units.

## Credits

The [KanjiVG](https://kanjivg.tagaini.net/) database, © 2009–2026 Ulrich Apel, uses the [CC BY-SA 3.0 license](https://creativecommons.org/licenses/by-sa/3.0/). The included [dictionary](../scripts/traildraw/kanjivg.jsonl) contains 6,984 standard glyphs from [this revision](https://github.com/KanjiVG/kanjivg/tree/9d7220dfca09107dca2e0b0e45f90f696185e3c3), converted to simplified polylines and serialized as JSON Lines. The [full license](../scripts/traildraw/KanjiVG-LICENSE.txt) applies to the adapted data. For drawings that reuse these glyphs, retain attribution and share adapted glyph material under the same terms. Put the credit in the accompanying description, never in D/M/U lines.

> [KanjiVG](https://kanjivg.tagaini.net/) © 2009–2026 Ulrich Apel、筆画を折れ線化・簡略化、[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)

The separately authored grid letters and commands use the [MIT license](../LICENSE).
