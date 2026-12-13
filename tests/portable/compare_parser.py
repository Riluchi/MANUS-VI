"""Optional Windows comparison against a locally supplied, trusted TrailInput.cs."""
import argparse
import base64
from hashlib import sha256
import os
from pathlib import Path
import random
import subprocess
import sys
import tempfile


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
from test_commands import budget, legacy_cut
from traildraw import DrawingError, text_pages
from traildraw.preflight import decode, encode
from traildraw.solids import SOLIDS, solid


def fixtures():
    yield 2, legacy_cut()[:16382]
    yield 2, legacy_cut()
    for short in (47, 48, 49):
        yield 2, budget(short)
    for path in sorted((ROOT / "examples").glob("*.txt")):
        raw = path.read_bytes()
        yield decode(raw).dimension, raw
    for name in SOLIDS:
        for detail in (8, 24, 64):
            yield 3, solid(name, size=512, detail=detail).data.encode()
    for page in text_pages("座席予約。"*50):
        yield 2, page.data.encode()
    rng = random.Random(42)
    for dim, limit in ((2, 512), (3, 256)):
        good = encode([[(0,)*dim, (1,)*dim, (999,)*dim], [(45,)*dim, (2,)*dim]]).encode()
        for data in (good, good.replace(b"\n", b"\r\n"), good[:-1]):
            yield dim, data
        for _ in range(500):
            i = rng.randrange(len(good))
            change = rng.choice((b" ", b"0", b"-", b"", b"9", b"X", b"+", b"\r\n", b"\t", b"\n"))
            yield dim, good[:i]+change+good[i+1:]
        for n in (limit, limit+1):
            yield dim, encode([[(0,)*dim, (1,)*dim]]*n).encode()


def compare(source, compiler):
    cases = list(fixtures())
    wire = b"".join(str(dim).encode()+b"|"+base64.b64encode(raw)+b"\n" for dim, raw in cases)
    with tempfile.TemporaryDirectory() as tmp:
        exe = Path(tmp)/"ParserRunner.exe"
        subprocess.run([compiler, "/nologo", "/target:exe", f"/out:{exe}", source, HERE/"ParserRunner.cs"],
                       cwd=tmp, timeout=60, check=True)
        result = subprocess.run([exe], cwd=tmp, input=wire, capture_output=True, timeout=60, check=True)
    lines = result.stdout.decode("utf8").splitlines()
    if len(lines) != len(cases) or lines[0] != "ERR|Line 1783: Missing final U":
        raise ValueError("Unexpected comparison count or truncation diagnostic")
    valid = 0
    for index, (report, (dim, raw)) in enumerate(zip(lines, cases)):
        try:
            parsed = decode(raw, dim)
        except DrawingError:
            if report.startswith("ERR|"):
                continue
            raise ValueError(f"Case {index}: the C# parser accepted a rejected command sequence")
        paths = ";".join(",".join(" ".join(map(str, p)) for p in stroke) for stroke in parsed.strokes)
        if report != f"OK|{len(parsed.strokes)}|{sum(map(len, parsed.strokes))}|{paths}":
            raise ValueError(f"Case {index}: accepted paths differ")
        valid += 1
    print("TrailInput.cs", sha256(source.read_bytes()).hexdigest())
    print(f"PASS {len(lines)} cases · {valid} identical drawings, {len(lines)-valid} matching rejections")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="trusted C# parser source to compile and run")
    parser.add_argument("--compiler", type=Path,
                        default=Path(os.environ.get("WINDIR", "")) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe")
    args = parser.parse_args()
    compare(args.source.resolve(), args.compiler.resolve())
