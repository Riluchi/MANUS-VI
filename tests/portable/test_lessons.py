"""Regenerate the two commissioned drawings using only the isolated skills."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


class Workshop(unittest.TestCase):
    def test_illustrations(self):
        with tempfile.TemporaryDirectory() as temp:
            for dimension, script, name, strokes, points in (
                ("2d", "cat", "star-atlas-cat", 127, 1172),
                ("3d", "balloon", "sightseeing-balloon", 53, 749),
            ):
                with self.subTest(work=name):
                    scripts = ROOT / f"skills/manus-vi-{dimension}/scripts"
                    out = Path(temp) / f"{name}.txt"
                    subprocess.run([
                        sys.executable, "-I", "-S", "-B", "-X", "utf8",
                        str(ROOT / f"tools/lessons/{script}.py"), str(scripts), str(out)
                    ], cwd=temp, timeout=30, check=True)
                    expected = ROOT / f"examples/atelier/{name}.txt"
                    self.assertEqual(out.read_bytes(), expected.read_bytes())
                    lines = out.read_text(encoding="ascii").splitlines()
                    self.assertEqual(lines.count("U"), strokes)
                    self.assertEqual(len(lines) - strokes, points)
                    self.assertLessEqual(sum(len(line)+2 for line in lines), 16000)
                    subprocess.run([
                        sys.executable, "-I", "-S", "-B", "-X", "utf8",
                        str(scripts / "pen.py"), str(out), "--preview", str(out.with_suffix(".svg"))
                    ], cwd=temp, timeout=30, check=True, stdout=subprocess.PIPE)
                    self.assertGreater(out.with_suffix(".svg").stat().st_size, 1000)


if __name__ == "__main__":
    unittest.main()
