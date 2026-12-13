"""File conversion shared by the desktop tool and command line."""
from pathlib import Path

from . import DrawingError
from .outlines import mesh_outline


class FileConverter:
    """Keep the last decoded mesh while its pen settings are adjusted."""

    def __init__(self):
        self._cached = None

    def convert(self, path, *, size=400, mode="outline", angle=35, view="iso", tolerance=None):
        path = Path(path)
        suffix = path.suffix.lower()
        if suffix == ".txt":
            from .preflight import decode, read_raw
            return decode(read_raw(path)).for_paste()
        if suffix == ".svg":
            from .svg_import import read_svg
            return read_svg(path, tolerance=1.5 if tolerance is None else tolerance)
        if suffix not in (".fbx", ".stl"):
            raise DrawingError("入力には .txt、.fbx、.stl、.svg を指定してください。")
        from .modelio import read_model
        stat = path.stat()
        key = (path.resolve(), stat.st_mtime_ns, stat.st_size)
        cached = self._cached
        if cached is None or cached[0] != key:
            mesh = read_model(path)
            self._cached = key, mesh
        else:
            mesh = cached[1]
        return mesh_outline(*mesh, size=size, mode=mode, angle=angle, view=view,
                            tolerance=.75 if tolerance is None else tolerance)
