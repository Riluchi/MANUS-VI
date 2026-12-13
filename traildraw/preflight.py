"""Check real ASCII pen streams. Never repair an incomplete stroke or truncate a file."""
from dataclasses import dataclass
from hashlib import sha256
from math import ceil, isfinite, sqrt
from pathlib import Path
import re

from .core import Drawing, DrawingError, EXTENDED, LETTERING, PARSER_LIMIT, PASTE_LIMIT, lengths


XY = r"(?:0|[1-9][0-9]{0,2})"
XYZ = r"(?:0|-?[1-9][0-9]{0,2})"
COMMANDS = {2: re.compile(r"[DM]" + (" " + XY) * 2),
            3: re.compile(r"[DM]" + (" " + XYZ) * 3)}


@dataclass(frozen=True)
class Checked:
    dimension: int
    strokes: tuple
    data: str

    def stats(self):
        lf, crlf = lengths(self.data)
        return (f"{self.dimension}D strokes={len(self.strokes)} "
                f"points={sum(map(len, self.strokes))} longest={max(map(len, self.strokes))} "
                f"LF={lf} CRLF={crlf}")

    def for_paste(self):
        return Drawing(self.strokes, self.data)


def decode(raw, dimension=None):
    """Validate shape and syntax first so a missing U remains diagnosable above 16k."""
    if not raw or len(raw) > PARSER_LIMIT:
        raise DrawingError(f"Expected 1..{PARSER_LIMIT} ASCII bytes including line breaks")
    try:
        data = raw.decode("ascii").replace("\r\n", "\n")
    except UnicodeDecodeError as exc:
        raise DrawingError("Expected ASCII without BOM") from exc
    rows = data.removesuffix("\n").split("\n")
    if dimension is None:
        dimension = 3 if rows[0].count(" ") == 3 else 2
    if dimension not in COMMANDS:
        raise DrawingError("Dimension must be 2 or 3")
    profile = EXTENDED if dimension == 2 else LETTERING
    strokes, stroke, count = [], [], 0
    for number, row in enumerate(rows, 1):
        prefix = f"Line {number}: "
        if row == "U":
            if len(stroke) < 2:
                raise DrawingError(prefix + "U requires D and at least one M")
            strokes.append(tuple(stroke))
            stroke = []
            continue
        if not COMMANDS[dimension].fullmatch(row):
            axes = "x y (0..999)" if dimension == 2 else "x y z (-999..999)"
            raise DrawingError(prefix + f"Expected D/M {axes} or U, single spaces")
        if (row[0] == "D") == bool(stroke):
            raise DrawingError(prefix + ("Expected M or U" if stroke else "Expected D"))
        p = tuple(map(int, row[2:].split(" ")))
        if dimension == 3 and not count and p != (0, 0, 0):
            raise DrawingError(prefix + "First command must be D 0 0 0")
        if stroke and stroke[-1] == p:
            raise DrawingError(prefix + "Consecutive points must differ")
        count += 1
        if len(stroke) >= 128 or len(strokes) >= profile.strokes or count > profile.points:
            raise DrawingError(prefix + f"Limits: 128 points/stroke, {profile.strokes} strokes, "
                               f"{profile.points} points")
        stroke.append(p)
    if stroke:
        raise DrawingError(f"Line {number}: Missing final U")
    return Checked(dimension, tuple(strokes), "\n".join(rows) + "\n")


def read_raw(path):
    with Path(path).open("rb") as stream:
        return stream.read(PARSER_LIMIT + 1)


def encode(paths):
    return "".join("".join(("M " if i else "D ") + " ".join(map(str, p)) + "\n"
                           for i, p in enumerate(path)) + "U\n" for path in paths)


def _shortcuts(points, limit2):
    """Use monotone projection to preserve traversal. Distances are in grid units or mm."""
    table = []
    for j, end in enumerate(points):
        options = []
        for i in range(j):
            a = points[i]
            d = tuple(x - y for x, y in zip(end, a))
            length2 = sum(x*x for x in d)
            if not length2:
                continue
            last = peak = total = 0
            for p in points[i+1:j]:
                delta = tuple(x - y for x, y in zip(p, a))
                dot = sum(x*y for x, y in zip(delta, d))
                if not last <= dot <= length2:
                    break
                last = dot
                # Subtract only after multiplying to avoid floating-point cancellation.
                error2 = (sum(x*x for x in delta)*length2 - dot*dot)/length2
                if error2 > limit2:
                    break
                peak = max(peak, error2)
                total += error2
            else:
                options.append((i, peak, total))
        table.append(options)
    return table


def _area(points):
    # Twice the signed area in each coordinate plane. A closed contour must
    # keep its dominant orientation even when viewed in projection.
    return [sum(a[i]*b[j] - a[j]*b[i] for a, b in zip(points, points[1:]))
            for i in range(len(points[0])) for j in range(i)]


def _simplify(points, table, limit2):
    costs, prev = [(1, 0)], [-1]
    for options in table[1:]:
        n, error, i = min((costs[i][0]+1, costs[i][1]+total, i)
                          for i, peak, total in options if peak <= limit2)
        costs.append((n, error))
        prev.append(i)
    k, reduced = len(points)-1, []
    while k != -1:
        reduced.append(points[k])
        k = prev[k]
    reduced.reverse()
    if points[0] == points[-1]:
        area = _area(points)
        axis = max(range(len(area)), key=lambda i: abs(area[i]))
        if area[axis]*_area(reduced)[axis] <= 0:
            return points
    return reduced


def fit(checked, max_error):
    """Search actual error levels. Always remeasure the complete candidate."""
    if not isfinite(max_error) or not 0 <= max_error <= 3:
        raise DrawingError("Use --max-error in 0..3 grid units or mm")
    if lengths(checked.data)[1] <= PASTE_LIMIT:
        return checked, 0
    tables = [_shortcuts(p, max_error**2) for p in checked.strokes]
    levels = sorted({peak for t in tables for row in t for _, peak, _ in row})
    best = None
    lo, hi = 0, len(levels)-1
    while lo <= hi:
        mid = (lo+hi)//2
        reduced = [_simplify(p, table, levels[mid]) for p, table in zip(checked.strokes, tables)]
        text = encode(reduced)
        if lengths(text)[1] <= PASTE_LIMIT:
            best = decode(text.encode("ascii"), checked.dimension), sqrt(levels[mid])
            hi = mid-1
        else:
            lo = mid+1
    if best is None:
        raise DrawingError("No fit within tolerance. Reduce detail or split into independent drawings.")
    return best


def preview_svg(drawing):
    """Orthographic views of the final, quantized strokes. No live or external SVG content."""
    paths = drawing.strokes
    spatial = len(paths[0][0]) == 3
    items = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 960" width="960" height="960">',
             '<rect width="960" height="960" fill="#f9fbfa"/>']
    if spatial:
        views = [("ISO", lambda x, y, z: ((x-z)/sqrt(2), (2*y+x+z)/sqrt(6))),
                 ("FRONT X/Y", lambda x, y, z: (x, y)),
                 ("SIDE Z/Y", lambda x, y, z: (z, y)),
                 ("TOP X/Z", lambda x, y, z: (x, z))]
    else:
        views = [("", lambda x, y: (x, y))]
    for index, (title, project) in enumerate(views):
        ox, oy = index % 2 * 480, index // 2 * 480
        projected = [[project(*p) for p in path] for path in paths]
        if spatial:
            xs, ys = zip(*(p for path in projected for p in path))
            cx, cy = (max(xs)+min(xs))/2, (max(ys)+min(ys))/2
            scale = 390/max(1, max(xs)-min(xs), max(ys)-min(ys))
            left, top = ox+240, oy+248
            items.append(f'<text x="{ox+20}" y="{oy+26}" font-size="15" '
                         f'font-family="sans-serif" fill="#43646b">{title}</text>')
        else:
            cx = cy = 499.5
            scale = 936/999
            left = top = 480
        items.append('<g fill="none" stroke="#163f46" stroke-linecap="round" '
                     'stroke-linejoin="round" stroke-width="2">')
        for path in projected:
            xy = " ".join(f"{left+(x-cx)*scale:.3f},{top-(y-cy)*scale:.3f}" for x, y in path)
            items.append(f'<polyline points="{xy}"/>')
        items.append("</g>")
        if spatial:
            items.append(f'<circle cx="{left-cx*scale:.3f}" cy="{top+cy*scale:.3f}" '
                         'r="3.5" fill="#db6529"/>')
    return "\n".join(items+["</svg>", ""]).encode("ascii")


def new_file(path, suffix):
    if path.suffix.lower() != suffix or path.exists() or not path.parent.is_dir():
        raise DrawingError(f"Expected a new {suffix} path with an existing parent: {path}")


def write_new(path, data):
    with path.open("xb") as output:
        output.write(data)


def check_file(path, *, dimension=None, preview=None, fit_path=None, max_error=2):
    raw = read_raw(path)
    checked = decode(raw, dimension)
    if preview:
        new_file(preview, ".svg")
    if fit_path:
        new_file(fit_path, ".txt")
        print("input", checked.stats())
        checked, bound = fit(checked, max_error)
        print(f"deviation <= {ceil(bound*10000)/10000:.4f} grid units or mm")
        raw = checked.data.encode("ascii")
    drawing = checked.for_paste()
    if fit_path:
        write_new(fit_path, raw)
        if read_raw(fit_path) != raw:
            raise DrawingError("Saved TXT differs from validated bytes")
    if preview:
        write_new(preview, preview_svg(drawing))
    print("PASTE BUDGET OK", checked.stats(), "sha256="+sha256(raw).hexdigest())
