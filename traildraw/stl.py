"""Read static meshes in pen axes (X right, Y up, Z forward)."""
import io
import math
import re
import struct

from . import DrawingError


MAX_FILE_BYTES = 32 * 1024 * 1024
MAX_VERTICES = 200_000
MAX_FACES = 200_000
MAX_CORNERS = 600_000
_FLOAT = re.compile(rb"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?\Z")
_BINARY_FACET = struct.Struct("<12fH")


def _ascii_triples(words, line_number):
    if len(words) != 3 or any(len(w) > 80 or not _FLOAT.fullmatch(w) for w in words):
        raise DrawingError(f"STL {line_number}行目の座標または法線が不正です。")
    return tuple(float(w) for w in words)


def _ascii_facets(data):
    state = "solid"
    points = []
    for number, line in enumerate(io.BytesIO(data), 1):
        if len(line) > 4096:
            raise DrawingError(f"STL {number}行目が長すぎます。")
        words = line.lower().split()
        if not words:
            continue
        if state == "solid" and words[0] == b"solid":
            state = "facet"
        elif state == "facet" and words[0] == b"endsolid":
            state = "solid"
        elif state == "facet" and words[:2] == [b"facet", b"normal"]:
            normal = _ascii_triples(words[2:], number)
            if not all(map(math.isfinite, normal)):
                raise DrawingError("STLの法線が有限数ではありません。")
            state = "loop"
        elif state == "loop" and words == [b"outer", b"loop"]:
            points = []
            state = "vertex"
        elif state == "vertex" and words[0] == b"vertex":
            points.append(_ascii_triples(words[1:], number))
            if len(points) == 3:
                state = "endloop"
        elif state == "endloop" and words == [b"endloop"]:
            state = "endfacet"
        elif state == "endfacet" and words == [b"endfacet"]:
            yield points
            state = "facet"
        else:
            raise DrawingError(f"STL {number}行目の構文が不正です。")
    if state != "solid":
        raise DrawingError("ASCII STLが途中で切れています。")


def _binary_facets(data):
    for values in _BINARY_FACET.iter_unpack(memoryview(data)[84:]):
        if not all(map(math.isfinite, values[:3])):
            raise DrawingError("STLの法線が有限数ではありません。")
        yield values[3:6], values[6:9], values[9:12]


def _read_stl(data):
    count = struct.unpack_from("<I", data, 80)[0] if len(data) >= 84 else None
    if count is not None and 84 + count * _BINARY_FACET.size == len(data):
        if count > MAX_FACES:
            raise DrawingError("STLの面数が上限を超えています。")
        facets = _binary_facets(data)
    else:
        facets = _ascii_facets(data)
    vertices, faces, lookup = [], [], {}
    for facet in facets:
        if len(faces) >= MAX_FACES:
            raise DrawingError("STLの面数が上限を超えています。")
        indices = []
        for x, y, z in facet:
            if not (math.isfinite(x) and math.isfinite(y) and math.isfinite(z)):
                raise DrawingError("STLの座標が有限数ではありません。")
            # STL has no axes metadata. Assume right-handed Z-up and keep native units.
            point = x, z, y
            index = lookup.get(point)
            if index is None:
                index = len(vertices)
                if index >= MAX_VERTICES:
                    raise DrawingError("STLの頂点数が上限を超えています。")
                lookup[point] = index
                vertices.append(point)
            indices.append(index)
        faces.append((indices[0], indices[2], indices[1]))
    if not faces:
        raise DrawingError("STLに三角形がありません。")
    return vertices, faces, []



def read_bytes(path):
    if not path.is_file():
        raise DrawingError("32 MiB以下の通常ファイルを指定してください。")
    with path.open("rb") as stream:
        data = stream.read(MAX_FILE_BYTES + 1)
    if not data or len(data) > MAX_FILE_BYTES:
        raise DrawingError("モデルファイルが空か、32 MiBを超えています。")
    return data


def read_stl(path):
    return _read_stl(read_bytes(path))
