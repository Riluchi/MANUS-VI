"""Design in top-left coordinates. Quantize once on export."""
from math import cos, hypot, isfinite, pi, sin

from .core import Drawing, DrawingError, EXTENDED, PASTE_LIMIT
from .font import GRID, advance, glyph, normalize


def _glyph(ch):
    try:
        return glyph(ch)
    except KeyError:
        raise DrawingError(f"未収録の文字「{ch}」(U+{ord(ch):04X})") from None
    except (OSError, ValueError) as exc:
        raise DrawingError("同梱の筆画辞書 kanjivg.jsonl を読み込めません。") from exc


class Board:
    """Compose paths using a top-left origin. Export to a bottom-left pen grid."""
    def __init__(self, width=999, height=999):
        if not all(isfinite(v) and v > 0 for v in (width, height)):
            raise DrawingError("キャンバスの幅と高さには正の数を指定してください。")
        self.width = width
        self.height = height
        self.strokes = []

    def line(self, *points):
        self.strokes.append(tuple(points))

    def rectangle(self, left, top, right, bottom):
        self.line((left, top), (right, top), (right, bottom), (left, bottom), (left, top))

    def ellipse(self, cx, cy, rx, ry, segments=32):
        if not (3 <= segments <= 127 and rx > 0 and ry > 0):
            raise DrawingError("楕円には正の半径と3～127の分割数が必要です。")
        ring = [(cx + rx*cos(2*pi*i/segments), cy + ry*sin(2*pi*i/segments))
                for i in range(segments)]
        self.line(*ring, ring[0])

    def arrow(self, start, end, head=16):
        dx, dy = end[0]-start[0], end[1]-start[1]
        length = hypot(dx, dy)
        if length == 0 or not 0 < head <= length:
            raise DrawingError("矢印の先端長を線の長さ以下にしてください。")
        ux, uy = dx/length, dy/length
        x, y = end[0]-head*ux, end[1]-head*uy
        self.line(start, end)
        self.line((x-head*uy/2, y+head*ux/2), end, (x+head*uy/2, y-head*ux/2))

    def text(self, value, x, y, height, *, fixed_advance=None):
        """Place one line. fixed_advance is a multiple of the chosen text height."""
        if not isfinite(height) or height <= 0:
            raise DrawingError("文字の高さには正の数を指定してください。")
        for ch in normalize(value):
            if ch not in (" ", "　"):
                for path in _glyph(ch):
                    if ch in GRID:
                        self.line(*[(x+a*height*.145, y+b*height/6) for a, b in path])
                    else:
                        self.line(*[(x+a*height/109, y+b*height/109) for a, b in path])
            x += height * (advance(ch) if fixed_advance is None else fixed_advance)
        return x

    def table(self, name, left, right, top, rows):
        """ER table with a heading, a divider and one attribute per row."""
        self.rectangle(left, top, right, top+108+62*len(rows))
        self.line((left, top+88), (right, top+88))
        self.text(name, left+20, top+11, 63)
        for i, row in enumerate(rows):
            self.text(row, left+19, top+108+i*62, 27)

    def relationship(self, left, right, y, left_label, right_label):
        self.line((left, y), (right, y))
        self.text(left_label, left+8, y-32, 20)
        self.text(right_label, right-sum(advance(c) for c in right_label)*20-9, y-32, 20)

    def compile(self, profile=EXTENDED):
        if not 1 <= len(self.strokes) <= profile.strokes:
            raise DrawingError(f"筆数 {len(self.strokes)} (許容 1～{profile.strokes})")
        paths, rows = [], []
        total = 0
        for index, raw in enumerate(self.strokes, 1):
            points = []
            for x, y in raw:
                if not (0 <= x <= self.width and 0 <= y <= self.height):
                    raise DrawingError(f"{index}筆目がキャンバスの範囲外です。")
                px = round(x/self.width*profile.coordinate)
                py = (profile.coordinate-round(y) if self.height == profile.coordinate
                      else round((1-y/self.height)*profile.coordinate))
                if not points or points[-1] != (px, py):
                    points.append((px, py))
            if not 2 <= len(points) <= 128:
                raise DrawingError(f"{index}筆目は整数化後に{len(points)}点です (許容 2～128)。")
            total += len(points)
            if total > profile.points:
                raise DrawingError(f"点数が上限の{profile.points}点を超えました。")
            paths.append(tuple(points))
            for i, (px, py) in enumerate(points):
                rows.append(f"{'M' if i else 'D'} {px} {py}\n")
            rows.append("U\n")
        data = "".join(rows)
        if len(data) > profile.characters:
            raise DrawingError(f"出力が上限の{profile.characters}文字を超えました。")
        return Drawing(tuple(paths), data)


def text_pages(value):
    """Lay out text on square pages. Keep each glyph together across page breaks."""
    if len(value) > 4096:
        raise DrawingError("入力は一度に4,096文字までです。")
    pages, lines, line = [], [], ""
    width = strokes = points = 0

    def finish_page():
        nonlocal lines, line, strokes, points, width
        if strokes:
            pages.append([*lines, line])
        lines, line = [], ""
        width = strokes = points = 0

    def new_line():
        nonlocal line, width
        if len(lines) == 5:
            finish_page()
        else:
            lines.append(line)
            line, width = "", 0

    for row, paragraph in enumerate(normalize(value).split("\n"), 1):
        if row > 1:
            new_line()
        for col, ch in enumerate(paragraph, 1):
            try:
                paths = () if ch in (" ", "　") else _glyph(ch)
            except DrawingError as exc:
                raise DrawingError(f"{row}行{col}列 · {exc}") from None
            size = advance(ch)
            if width+size > 12.5:
                new_line()
            npoints = sum(map(len, paths))
            # A point consumes at most 11 bytes (D 999 999 + CRLF), U costs 3.
            # Break *before* the glyph so pagination never slices a character.
            if ((strokes+len(paths))*3 + (points+npoints)*11 > PASTE_LIMIT
                    or strokes+len(paths) > EXTENDED.strokes or points+npoints > EXTENDED.points):
                finish_page()
            line += ch
            width += size
            strokes += len(paths)
            points += npoints
    finish_page()
    if not pages:
        raise DrawingError("描く文字を入力してください。")

    widest = max(sum(advance(ch) for ch in line) for page in pages for line in page)
    rows = max(map(len, pages))
    # Reserve space for Latin descenders and a small inset around every page.
    block_height = (rows-1)*1.52 + 1.34
    height = 910/max(widest, block_height)
    x = (999-widest*height)/2
    top = (999-block_height*height)/2
    result = []
    for page in pages:
        board = Board()
        for i, line in enumerate(page):
            board.text(line, x, top+i*1.52*height, height)
        result.append(board.compile())
    return result
