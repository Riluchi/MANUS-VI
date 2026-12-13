"""Maintainer tool. Build the bundled offline font from a verified KanjiVG archive."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
import zipfile

from fontTools.pens.basePen import BasePen
from fontTools.svgLib.path import parse_path

REV = "9d7220dfca09107dca2e0b0e45f90f696185e3c3"
ARCHIVE_SHA256 = "d72cc091482dce754e57e074eb0755d0f056f2bfae22369c20805c06fbf42ba2"
HERE = Path(__file__).resolve().parent


class Stroke(BasePen):
    def __init__(self):
        super().__init__(None)
        self.points = []

    def _moveTo(self, p):
        self.points.append(p)

    _lineTo = _moveTo

    def _endPath(self):
        pass

    def _closePath(self):
        self.points.append(self.points[0])

    def _curveToOne(self, a, b, c):
        start = self.points[-1]
        for step in range(1, 13):
            t = step / 12
            u = 1 - t
            self.points.append(tuple(
                u**3 * start[i] + 3*u*u*t*a[i] + 3*u*t*t*b[i] + t**3*c[i]
                for i in (0, 1)))


def simplify(points, tolerance=0.7):
    if len(points) <= 2:
        return points
    x, y = points[0]
    dx, dy = points[-1][0] - x, points[-1][1] - y
    length2 = dx*dx + dy*dy or 1

    def distance(p):
        t = max(0, min(1, ((p[0]-x)*dx + (p[1]-y)*dy) / length2))
        return (p[0]-x-t*dx)**2 + (p[1]-y-t*dy)**2

    index = max(range(1, len(points)-1), key=lambda i: distance(points[i]))
    if distance(points[index]) <= tolerance**2:
        return [points[0], points[-1]]
    return simplify(points[:index+1], tolerance)[:-1] + simplify(points[index:], tolerance)


def build(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != ARCHIVE_SHA256:
        raise ValueError(f"Expected KanjiVG archive for {REV}")
    from tempfile import TemporaryDirectory
    with TemporaryDirectory(dir=HERE) as tmp, zipfile.ZipFile(archive) as src:
        target = Path(tmp) / "kanjivg.jsonl"
        count = 0
        with target.open("wb") as database:
            for name in sorted(src.namelist()):
                match = re.fullmatch(r"kanjivg-[a-f0-9]+/kanji/([a-f0-9]{5})\.svg", name)
                if not match:
                    continue
                paths = []
                for path in ET.fromstring(src.read(name)).iter("{http://www.w3.org/2000/svg}path"):
                    pen = Stroke()
                    parse_path(path.attrib["d"], pen)
                    paths.append(simplify(pen.points))
                if not paths or any(len(p) < 2 for p in paths):
                    raise ValueError(f"Missing or incomplete strokes in {name}")
                record = json.dumps([int(match[1], 16), paths], separators=(",", ":"))
                database.write(record.encode("ascii")+b"\n")
                count += 1
            if count != 6984:
                raise ValueError(f"Unexpected glyph count: {count}")
        target.replace(HERE / target.name)
        license_text = src.read(f"kanjivg-{REV}/COPYING").rstrip(b"\r\n") + b"\n"
        (HERE / "KanjiVG-LICENSE.txt").write_bytes(license_text)
        print(f"Prepared {count} glyphs.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    build(parser.parse_args().archive)
