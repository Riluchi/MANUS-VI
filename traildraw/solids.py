"""Y-up wireframes in millimetres, with the pickup on the first drawn edge.

    from traildraw.solids import solid, torus
    solid("box", size=600).save("box.txt")
    torus(size=360, detail=32).save("ring.txt")

Size is the longest bounding-box dimension. Detail is the requested number of
segments per circle. Curves use multiples of eight and simplify at millimetre
scale. Polyhedra keep their exact edges at every detail level.
"""
from math import cos, pi, sin

from . import Drawing, DrawingError
from .spatial import SpatialPen


MIN_SIZE, MAX_SIZE = 8, 999
MIN_DETAIL, MAX_DETAIL = 8, 64
SOLIDS = {
    "box": "直方体",
    "sphere": "球",
    "cube": "立方体",
    "cylinder": "円柱",
    "cone": "円錐",
    "pyramid": "四角錐",
    "torus": "トーラス",
    "prism": "六角柱",
}


def _segments(size, detail):
    if type(size) is not int or not MIN_SIZE <= size <= MAX_SIZE:
        raise DrawingError(f"最大寸法には{MIN_SIZE}～{MAX_SIZE}の整数mmを指定してください。")
    if type(detail) is not int or not MIN_DETAIL <= detail <= MAX_DETAIL:
        raise DrawingError(f"分割数には{MIN_DETAIL}～{MAX_DETAIL}の整数を指定してください。")
    return 8 * min(detail // 8, max(1, size // 16))


def _compile(paths, size):
    # Quantize relative to each bounding-box minimum first. Independently
    # rounding ±(odd size)/2 could otherwise produce an extra millimetre.
    axes = list(zip(*(point for path in paths for point in path)))
    minima = [min(axis) for axis in axes]
    longest = max(max(axis) - lo for axis, lo in zip(axes, minima))

    def quantize(point):
        return tuple(round((v - lo) * size / longest) for v, lo in zip(point, minima))

    first = quantize(paths[0][0])
    pen = SpatialPen()
    for path in paths:
        pen.line(*(tuple(v - base for v, base in zip(quantize(point), first)) for point in path))
    return pen.compile()


def _circle(radius, y, count):
    return [(radius * cos(2*pi*i/count), y, radius * sin(2*pi*i/count)) for i in range(count)]


def _close(points):
    return [*points, points[0]]


def _extrusion(base, height, corners):
    top = [(x, y + height, z) for x, y, z in base]
    return [_close(base), _close(top), *[(base[i], top[i]) for i in corners]]


def _cuboid(size, detail, height, depth):
    _segments(size, detail)
    base = [(0, 0, 0), (1, 0, 0), (1, 0, depth), (0, 0, depth)]
    return _compile(_extrusion(base, height, range(4)), size)


def box(*, size=400, detail=24) -> Drawing:
    """Rectangular box, width:height:depth = 4:3:2."""
    return _cuboid(size, detail, .75, .5)


def cube(*, size=400, detail=24) -> Drawing:
    """Cube with twelve equal edges of the requested length in millimetres."""
    return _cuboid(size, detail, 1, 1)


def prism(*, size=400, detail=24) -> Drawing:
    """Regular hexagonal prism, with one upright per corner."""
    _segments(size, detail)
    return _compile(_extrusion(_circle(.5, 0, 6), .8, range(6)), size)


def pyramid(*, size=400, detail=24) -> Drawing:
    """Square pyramid with four sides meeting at the top."""
    _segments(size, detail)
    base = [(-.5, 0, -.5), (.5, 0, -.5), (.5, 0, .5), (-.5, 0, .5)]
    return _compile([_close(base), *[(corner, (0, 1, 0)) for corner in base]], size)


def cylinder(*, size=400, detail=24) -> Drawing:
    """Two circular rims joined by eight straight axial lines."""
    n = _segments(size, detail)
    return _compile(_extrusion(_circle(.5, 0, n), 1, range(0, n, n//8)), size)


def cone(*, size=400, detail=24) -> Drawing:
    """Circular base with eight surface lines meeting at the tip."""
    n = _segments(size, detail)
    base = _circle(.5, 0, n)
    return _compile([_close(base), *[(base[i], (0, 1, 0)) for i in range(0, n, n//8)]], size)


def sphere(*, size=400, detail=24) -> Drawing:
    """A sphere starting at its south pole, drawn with meridians and parallels."""
    n = _segments(size, detail)
    paths = []
    for longitude in range(8):
        a = 2*pi*longitude/8
        meridian = [(0, -.5, 0)]
        for j in range(1, n//2):
            t = -pi/2 + 2*pi*j/n
            meridian.append((.5*cos(t)*cos(a), .5*sin(t), .5*cos(t)*sin(a)))
        paths.append([*meridian, (0, .5, 0)])
    for t in (-pi/4, 0, pi/4):
        paths.append(_close(_circle(.5*cos(t), .5*sin(t), n)))
    return _compile(paths, size)


def torus(*, size=400, detail=24) -> Drawing:
    """Horizontal torus with four longitudinal loops and radial cross-sections."""
    n = _segments(size, detail)
    tube_segments = max(4, n//2)
    sections = 4 if n == 8 else 8

    def point(a, b):
        radial = .34 + .16*cos(b)
        return (radial*cos(a), .16*sin(b), radial*sin(a))

    paths = [_close([point(2*pi*j/n, i*pi/2) for j in range(n)]) for i in range(4)]
    for i in range(sections):
        a = 2*pi*i/sections
        paths.append(_close([point(a, 2*pi*j/tube_segments) for j in range(tube_segments)]))
    return _compile(paths, size)


_GENERATORS = {fn.__name__: fn for fn in (box, sphere, cube, cylinder, cone, pyramid, torus, prism)}


def solid(name, *, size=400, detail=24) -> Drawing:
    """Build one of the wireframes listed in SOLIDS."""
    if not isinstance(name, str) or name not in _GENERATORS:
        raise DrawingError(f"立体名を選んでください ({', '.join(SOLIDS)})。")
    return _GENERATORS[name](size=size, detail=detail)
