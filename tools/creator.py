"""Rebuild or check the Editor-only additions from two trusted release files."""
import argparse
import gzip
import io
from hashlib import sha256
from pathlib import Path
import re
import tarfile

from check_station import UNITY, guid, require, source, check_archive


def append_editor_files(station, studio):
    extension = UNITY / "Creator"
    root = "Assets/ManusVI/Editor/"
    expected = re.search(rb'ExpectedSHA256 = "([a-f0-9]{64})";',
                         (extension / root / "StudioExporter.cs").read_bytes())
    require(expected and sha256(studio).hexdigest() == expected[1].decode(),
            "Select the exact Drawing Studio ZIP for this version of the editor")
    original = gzip.decompress(station)
    stream = io.BytesIO(original)
    with tarfile.open(mode="a", fileobj=stream, format=tarfile.USTAR_FORMAT) as bundle:
        stop = bundle.offset
        guids = {entry.name.partition("/")[0] for entry in bundle}
        for name in ("StudioExporter.cs", "MANUS-VI-Creator.md", "manus-vi-studio.zip.bytes"):
            path = root + name
            data = studio if name.endswith(".bytes") else (extension / path).read_bytes()
            meta = (extension / (path + ".meta")).read_bytes()
            ref = guid(meta)
            require(ref not in guids, name)
            guids.add(ref)
            folder = tarfile.TarInfo(ref)
            folder.type = tarfile.DIRTYPE
            folder.mode = 0o755
            bundle.addfile(folder)
            for suffix, blob in [("asset", data), ("asset.meta", meta), ("pathname", path.encode())]:
                item = tarfile.TarInfo(ref + "/" + suffix)
                item.size = len(blob)
                item.mode = 0o644
                bundle.addfile(item, io.BytesIO(blob))
    require(stream.getvalue()[:stop] == original[:stop], "Original archive entries changed")
    return stream.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("station", type=Path)
    parser.add_argument("studio", type=Path)
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--check", type=Path, help="Compare all archive entries and bytes")
    choice.add_argument("--output", type=Path, help="Create a new Creator package")
    args = parser.parse_args()
    check_archive(args.station, *source())
    raw = append_editor_files(args.station.read_bytes(), args.studio.read_bytes())
    if args.check:
        binary = args.check.read_bytes()
        require(gzip.decompress(binary) == raw, "Creator contents differ")
    else:
        stream = io.BytesIO()
        with gzip.GzipFile(filename="", fileobj=stream, mode="wb", compresslevel=9, mtime=0) as zipped:
            zipped.write(raw)
        binary = stream.getvalue()
        with args.output.open("xb") as output:
            output.write(binary)
    print("Creator package with 3 Editor-only additions. SHA256", sha256(binary).hexdigest())


if __name__ == "__main__":
    main()
