"""Ready-to-use layouts for recurring diagram requests."""
from . import Board, DrawingError, EXTENDED
from .font import advance, normalize


def flowchart(steps, columns=3, profile=EXTENDED):
    """Lay out a sequence as a left-to-right, then right-to-left flow."""
    labels = [normalize(label).strip() for label in steps]
    if not labels or any(not label or "\n" in label for label in labels):
        raise DrawingError("工程名には1行の文字を指定してください。")
    if not 1 <= columns <= 6:
        raise DrawingError("列数は1～6で指定してください。")
    columns = min(columns, len(labels))
    rows = (len(labels)+columns-1)//columns
    if len(labels)*3-2 > profile.strokes:
        raise DrawingError("工程数が1枚の図の筆数上限を超えています。")
    board = Board()
    cell = min(940/columns, 900/rows)
    left, top = (999-cell*columns)/2, (999-cell*rows)/2
    half_w, half_h = cell*.39, cell*.17
    previous = None
    for i, label in enumerate(labels):
        row, col = divmod(i, columns)
        if row % 2:
            col = columns-1-col
        x, y = left+(col+.5)*cell, top+(row+.5)*cell
        if previous is not None:
            a, b = previous
            if a == x:
                start, end = (a, b+half_h), (x, y-half_h)
            else:
                sign = 1 if x > a else -1
                start, end = (a+sign*half_w, b), (x-sign*half_w, y)
            board.arrow(start, end, cell*.06)
        board.rectangle(x-half_w, y-half_h, x+half_w, y+half_h)
        width = sum(advance(ch) for ch in label)
        size = min(half_h*1.35, half_w*1.8/width)
        board.text(label, x-width*size/2, y-size*.52, size)
        previous = (x, y)
    return board.compile(profile)
