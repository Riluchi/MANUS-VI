"""Extract object-space pen strokes from static polygon meshes, in Y-up coordinates."""
from collections import defaultdict
from math import cos, hypot, isfinite, radians

from . import DrawingError, LETTERING
from .spatial import SpatialPen


MODES = {"outline": "外周と折れ目", "silhouette": "指定方向の外周", "crease": "境界と折れ目", "wire": "すべての辺"}
VIEWS = {"iso": "斜め", "front": "正面 (+Z)", "side": "側面 (+X)", "top": "上面 (+Y)"}
_DIRECTIONS = {"iso": (1, .7, 1), "front": (0, 0, 1), "side": (1, 0, 0), "top": (0, 1, 0)}


def _dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def _normal(polygon):
    # Newell's formula also handles n-gons whose first three vertices are collinear.
    x = y = z = 0.
    a = polygon[-1]
    for b in polygon:
        x += (a[1]-b[1])*(a[2]+b[2])
        y += (a[2]-b[2])*(a[0]+b[0])
        z += (a[0]-b[0])*(a[1]+b[1])
        a = b
    length = hypot(x, y, z)
    return (x/length, y/length, z/length) if length else None


def _edge_paths(edges):
    neighbors = defaultdict(list)
    for a, b in sorted(edges):
        neighbors[a].append(b)
        neighbors[b].append(a)

    def walk(start, vertex):
        path = [start]
        while True:
            edges.remove(tuple(sorted((path[-1], vertex))))
            previous = path[-1]
            path.append(vertex)
            choices = neighbors[vertex]
            if vertex == start or len(choices) != 2:
                return path
            vertex = choices[1] if choices[0] == previous else choices[0]

    for start in sorted(neighbors):
        if len(neighbors[start]) != 2:
            for vertex in neighbors[start]:
                if tuple(sorted((start, vertex))) in edges:
                    yield walk(start, vertex)
    for edge in sorted(edges):
        if edge in edges:
            yield walk(*edge)


def _simplify(points, tolerance):
    # Keep one anchor every 128 vertices to bound work on long, jagged contours.
    last = len(points)-1
    keep = set(range(0, last, 128)) | {last}
    anchors = sorted(keep)
    pending = list(zip(anchors, anchors[1:]))
    while pending:
        start, end = pending.pop()
        a, b = points[start], points[end]
        direction = tuple(y-x for x, y in zip(a, b))
        length2 = _dot(direction, direction)
        worst, split = tolerance**2, None
        for i in range(start+1, end):
            delta = tuple(x-y for x, y in zip(points[i], a))
            t = max(0., min(1., _dot(delta, direction)/length2)) if length2 else 0.
            distance2 = sum((d-t*v)**2 for d, v in zip(delta, direction))
            if distance2 > worst:
                worst, split = distance2, i
        if split is not None:
            keep.add(split)
            pending.extend(((start, split), (split, end)))
    return [points[i] for i in sorted(keep)]


def mesh_outline(vertices, faces, loose_edges=(), *, size=400, mode="outline",
                 angle=35, view="iso", tolerance=.75):
    """Fit the longest mesh side to size mm. Anchor the first visible pen stroke."""
    if type(size) is not int or not 8 <= size <= 999:
        raise DrawingError("最長辺は8～999 mmの整数で指定してください。")
    if mode not in MODES or view not in VIEWS:
        raise DrawingError("輪郭モードまたは視点を確認してください。")
    if (not all(isinstance(x, (float, int)) and isfinite(x) for x in (angle, tolerance))
            or not 0 <= angle <= 180 or not 0 <= tolerance <= 32):
        raise DrawingError("折れ目は0～180度、簡略化の許容誤差は0～32 mmです。")
    if not vertices or any(not isinstance(p, (tuple, list)) or len(p) != 3
                           or not all(isinstance(x, (int, float)) and isfinite(x) for x in p) for p in vertices):
        raise DrawingError("有限のXYZ座標を持つモデルが必要です。")
    used = set()
    for elements, is_edge in ((faces, False), (loose_edges, True)):
        for element in elements:
            if ((len(element) != 2 if is_edge else len(element) < 3)
                    or any(type(i) is not int or not 0 <= i < len(vertices) for i in element)):
                raise DrawingError("モデルの面・辺に不正な頂点番号または頂点数があります。")
            used.update(element)
    if not used:
        raise DrawingError("モデルに描ける面・辺がありません。")
    lows = tuple(min(vertices[j][i] for j in used) for i in range(3))
    span = max(max(vertices[j][i] for j in used)-lows[i] for i in range(3))
    if not isfinite(span) or span <= 0:
        raise DrawingError("モデルの寸法を取得できません。")
    # STL commonly repeats vertices per face. Weld at sub-micron resolution
    # before comparing adjacent faces, independently of final pen quantization.
    positions = {j: tuple(round((v-low)/span*size, 6) for v, low in zip(vertices[j], lows)) for j in used}
    def tracing_order(p):
        x, y, z = p
        return round(y), round(x), round(z), y, x, z

    coords = sorted(set(positions.values()), key=tracing_order)
    ids = {p: i for i, p in enumerate(coords)}
    remap = {j: ids[p] for j, p in positions.items()}
    normals = {}
    selected = set()
    crease_limit = cos(radians(angle))-1e-9
    axis = _DIRECTIONS[view]
    for face in faces:
        if len(face) < 3:
            continue
        polygon = [remap[i] for i in face]
        normal = _normal([coords[i] for i in polygon])
        if normal is None:
            continue
        a = polygon[-1]
        for b in polygon:
            if a != b:
                key = (a, b) if a < b else (b, a)
                if key not in normals:
                    normals[key] = (normal, a < b)
                elif normals[key] is None or mode == "wire":
                    selected.add(key)
                    normals[key] = None
                else:
                    other, forward = normals[key]
                    # Correct a flipped adjacent face locally. A coplanar
                    # triangulation seam should never become a crease.
                    aligned = tuple(-v for v in normal) if forward == (a < b) else normal
                    dot = _dot(other, aligned)
                    silhouette = (_dot(other, axis) > 1e-9) != (_dot(aligned, axis) > 1e-9)
                    if ((mode in ("outline", "crease") and dot < crease_limit)
                            or (mode in ("outline", "silhouette") and dot < 1-1e-9 and silhouette)):
                        selected.add(key)
                    normals[key] = None
            a = b
    selected.update(key for key, first in normals.items() if first is not None)
    for a, b in loose_edges:
        if remap[a] != remap[b]:
            selected.add(tuple(sorted((remap[a], remap[b]))))

    pen = SpatialPen()
    origin = None
    point_count = 0
    for path in _edge_paths(selected):
        points = _simplify([coords[i] for i in path], tolerance)
        rounded = []
        for p in points:
            xyz = tuple(map(round, p))
            if not rounded or xyz != rounded[-1]:
                rounded.append(xyz)
        if len(rounded) < 2:
            continue
        if origin is None:
            origin = rounded[0]
        local = [tuple(x-y for x, y in zip(p, origin)) for p in rounded]
        for i in range(0, len(local)-1, 127):
            section = local[i:i+128]
            point_count += len(section)
            pen.line(*section)
        if len(pen.strokes) > LETTERING.strokes or point_count > LETTERING.points:
            raise DrawingError("輪郭が256筆または2,048点を超えます。外周のみを選ぶか、折れ目の角度・許容誤差を上げてください。")
    if not pen.strokes:
        raise DrawingError("この条件で描ける辺がありません。輪郭モード・視点・寸法・許容誤差を変更してください。")
    return pen.compile()
