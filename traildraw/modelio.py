"""Read static geometry through the local ufbx adapter or the built-in STL parser."""
import math
import os
from pathlib import Path
import struct
import subprocess

from . import DrawingError
from .stl import MAX_CORNERS, MAX_FACES, MAX_VERTICES, read_bytes, read_stl


def _decode_blocks(data):
    vertices, faces, loose_edges = [], [], []
    offset, total_faces, total_corners = 4, 0, 0
    if data[:4] != b"TDM1":
        raise DrawingError("FBX読取器の出力が不正です。")
    while True:
        count, num_faces = struct.unpack_from("<II", data, offset)
        offset += 8
        if count == num_faces == 0:
            break
        base = len(vertices)
        total_faces += num_faces
        if base + count > MAX_VERTICES or total_faces > MAX_FACES:
            raise DrawingError("FBXの頂点数または面数が上限を超えています。")
        for _ in range(count):
            point = struct.unpack_from("<ddd", data, offset)
            if not all(map(math.isfinite, point)):
                raise DrawingError("FBXの座標が有限数ではありません。")
            vertices.append(point)
            offset += 24
        for _ in range(num_faces):
            n, = struct.unpack_from("<I", data, offset)
            offset += 4
            total_corners += n
            if total_corners > MAX_CORNERS:
                raise DrawingError("FBXの面・辺のインデックス数が上限を超えています。")
            indices = struct.unpack_from(f"<{n}I", data, offset)
            if any(i >= count for i in indices):
                raise DrawingError("FBXの頂点参照が不正です。")
            offset += n * 4
            if n >= 2:
                absolute = tuple(i + base for i in indices)
                (loose_edges if n == 2 else faces).append(absolute)
    if offset != len(data) or not (faces or loose_edges):
        raise DrawingError("FBXに描画可能なメッシュ面・辺がありません。")
    return vertices, faces, loose_edges


def _read_fbx(data):
    binary = Path(__file__).with_name("fbx") / ("ufbx-read-win64.exe" if os.name == "nt" else "ufbx-read")
    if not binary.is_file():
        raise DrawingError("FBX読取器がありません。traildraw/fbx/README.md の手順を確認してください。")
    try:
        process = subprocess.run([str(binary)], input=struct.pack("<I", len(data)) + data,
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30,
                                 creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise DrawingError("FBX読取器を実行できないか、30秒を超えました。") from exc
    if process.returncode:
        detail = process.stderr[:256].decode("ascii", "replace")
        raise DrawingError(f"FBXを読み込めませんでした。{detail}")
    try:
        return _decode_blocks(process.stdout)
    except struct.error as exc:
        raise DrawingError("FBX読取器の出力が途中で切れています。") from exc


def read_model(path: Path):
    """Return transformed vertices, polygon index tuples, and loose index pairs."""
    try:
        path = Path(path)
        suffix = path.suffix.lower()
        if suffix not in (".stl", ".fbx"):
            raise DrawingError("STLまたはFBXファイルを指定してください。")
        return read_stl(path) if suffix == ".stl" else _read_fbx(read_bytes(path))
    except (OSError, TypeError) as exc:
        raise DrawingError("モデルファイルを開けません。") from exc
