"""Wire-format and paste regressions. All boundary fixtures are synthesized here."""
from hashlib import sha256
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from xml.etree import ElementTree as ET

from traildraw import Board, DrawingError, text_pages
from traildraw.convert import FileConverter
from traildraw.core import lengths
from traildraw.font import glyph
from traildraw.preflight import decode, encode, fit, preview_svg
from traildraw.spatial import SpatialPen, chess_king


ROOT = Path(__file__).resolve().parents[2]


def budget(short):
    # 16 groups of 100 point lines. Each U costs 3 CRLF bytes. Short points save one byte.
    paths = [[((8 if 100*j+i < short else 10)+i%2, 100) for i in range(100)] for j in range(16)]
    return encode(paths).encode("ascii")


def legacy_cut():
    # 14 complete 118-point strokes followed by 117 points.
    # 433 wider X coordinates put the missing U immediately after byte 16,382.
    paths = []
    for j in range(15):
        paths.append([((100 if j*118+i < 433 else 10)+i%2, 900) for i in range(118-int(j == 14))])
    return encode(paths).encode("ascii")


class Commands(unittest.TestCase):
    def test_character_limit_includes_last_newline(self):
        for short, wanted in ((49, 15999), (48, 16000), (47, 16001)):
            data = budget(short)
            for raw in (data, data[:-1], data.replace(b"\n", b"\r\n"), data[:-1].replace(b"\n", b"\r\n")):
                with self.subTest(short=short, length=len(raw)):
                    decoded = decode(raw)
                    self.assertEqual(lengths(decoded.data)[1], wanted)
                    if wanted <= 16000:
                        self.assertEqual(decoded.for_paste().crlf, wanted)
                    else:
                        with self.assertRaisesRegex(DrawingError, "16,000"):
                            decoded.for_paste()

    def test_line_1783_missing_final_u(self):
        raw = legacy_cut()
        self.assertEqual(len(raw), 16384)
        self.assertEqual(raw[16382:], b"U\n")
        with self.assertRaisesRegex(DrawingError, "Line 1783: Missing final U"):
            decode(raw[:16382])
        with self.assertRaisesRegex(DrawingError, "16,000"):
            decode(raw).for_paste()
        with self.assertRaisesRegex(DrawingError, "No fit"):
            fit(decode(raw), 3)  # every step reverses direction

    def test_strict_format_and_dimension(self):
        valid = b"D 0 0\nM 999 1\nU\n"
        spatial = b"D 0 0 0\r\nM -999 999 -1\r\nU"
        self.assertEqual(decode(spatial).for_paste().points, 2)
        for bad in (b"", valid + b"\n", b"\xef\xbb\xbf" + valid, b"D 0 0\nU\n",
                    valid.replace(b"999", b"00"), valid.replace(b"999", b"-1"),
                    valid.replace(b"999", b"1000"), valid.replace(b"999", b"+1"),
                    valid.replace(b"999", b"1.0"), valid.replace(b"M ", b"M  "),
                    valid.replace(b"999 1", b"0 0"), valid.replace(b"M ", b"D "),
                    valid.replace(b"\n", b"\r"), valid+b"U", valid+b"; comment",
                    valid.replace(b"D ", b"M "), valid.replace(b"U", b"U "),
                    spatial.replace(b"-1", b"-0"), spatial.replace(b"-1", b"001"),
                    spatial.replace(b"-1", b"+1"), spatial.replace(b"-1", b"-1000"),
                    spatial.replace(b"0 0 0", b"1 0 0"), spatial.replace(b"-1", b""),
                    valid + spatial, b"x"*24577):
            with self.subTest(raw=bad[:32]), self.assertRaises(DrawingError):
                decode(bad)
        for raw, dim in ((valid, 3), (spatial, 2)):
            with self.assertRaises(DrawingError):
                decode(raw, dim)

    def test_stroke_and_point_boundaries(self):
        for dim, cap, a, b in ((2, 512, (0, 0), (1, 1)), (3, 256, (0, 0, 0), (-1, 1, -1))):
            pair = (a, b)
            self.assertEqual(len(decode(encode([pair]*cap).encode()).strokes), cap)
            with self.assertRaisesRegex(DrawingError, "strokes"):
                decode(encode([pair]*(cap+1)).encode())
            with self.assertRaisesRegex(DrawingError, "128 points"):
                decode(encode([pair*64+(a,)]).encode())
            # Use short numbers to stay below the structural 24,576-byte limit.
            pairs = [(a, (1,)*dim)*64]*16
            self.assertEqual(sum(map(len, decode(encode(pairs).encode()).strokes)), 2048)
            with self.assertRaisesRegex(DrawingError, "2048 points"):
                decode(encode(pairs+[pair]).encode())

    def test_fit_preserves_boundaries_reversals_and_closed_contours(self):
        for dim in (2, 3):
            base = [(0,)*dim, (2,)*dim, (1,)*dim]
            closed = [(0, 0), (50, 0), (25, 60), (0, 0)]
            if dim == 3:
                closed = [(x, 0, -y) for x, y in closed]
            runs = [[(i+100, 200+j) if dim == 2 else (i+100, 200+j, -300)
                     for i in range(30)] for j in range(50 if dim == 2 else 40)]
            source = decode(encode([base, closed, *runs]).encode())
            self.assertGreater(lengths(source.data)[1], 16000)
            fitted, deviation = fit(source, 0)
            self.assertEqual(fitted.strokes[:2], source.strokes[:2])
            self.assertEqual([(s[0], s[-1]) for s in fitted.strokes],
                             [(s[0], s[-1]) for s in source.strokes])
            self.assertEqual(deviation, 0)
            self.assertLessEqual(fitted.for_paste().crlf, 16000)

    def test_real_examples_and_quantized_previews(self):
        cases = (("Owl", 2, 231, 1393, 15971), ("Sail", 2, 16, 99, 1135),
                 ("DemonCore", 2, 244, 1364, 15633), ("King", 3, 34, 775, 10881),
                 ("Snow", 2, 152, 860, 9837), ("Orbit", 3, 59, 854, 12077))
        for name, dim, strokes, points, crlf in cases:
            path = ROOT / "examples" / f"{name}.txt"
            doc = decode(path.read_bytes(), dim).for_paste()
            self.assertEqual((len(doc.strokes), doc.points, doc.crlf), (strokes, points, crlf))
            self.assertEqual(doc, FileConverter().convert(path))
            self.assertEqual(encode(doc.strokes), doc.data)
            svg = ET.fromstring(preview_svg(doc))
            self.assertEqual(len(svg.findall(".//{*}polyline")), strokes*(4 if dim == 3 else 1))
            self.assertNotIn(b"<script", preview_svg(doc))
        self.assertEqual(chess_king().data.encode(), (ROOT / "examples/King.txt").read_bytes())

    def test_editor_enforces_budget_without_truncation(self):
        board = Board()
        for j in range(16):
            board.line(*[(100+i, 200+j) for i in range(100)])
        with self.assertRaisesRegex(DrawingError, "16,000"):
            board.compile()
        pen = SpatialPen()
        pen.line((0, 0, 0), (1, 2, 3))
        for j in range(12):
            pen.line(*[(-100-i, 200+j, -300) for i in range(100)])
        with self.assertRaisesRegex(DrawingError, "16,000"):
            pen.compile()

    def test_paginate_complete_glyphs_and_verify_dictionary(self):
        source = "座席予約。"*50
        pages = text_pages(source)
        self.assertGreater(len(pages), 1)
        self.assertEqual(sum(len(page.strokes) for page in pages), sum(len(glyph(c)) for c in source))
        self.assertTrue(all(decode(p.data.encode(), 2).for_paste() == p for p in pages))
        self.assertEqual(text_pages("ＡＩ　ﾍﾟﾝ１２３"), text_pages("AI　ペン123"))
        with self.assertRaisesRegex(DrawingError, "2行2列"):
            text_pages("あ\nい🪑")
        data = (ROOT / "traildraw/kanjivg.jsonl").read_bytes().replace(b"\r\n", b"\n")
        self.assertEqual(data.count(b"\n"), 6984)
        self.assertEqual(sha256(data).hexdigest(), "a0455040470bb44367c63a2c5648f2ce1db3de4fe8526c4f9c1dcd97c3934481")

    def test_failed_check_and_fit_do_not_mutate(self):
        with TemporaryDirectory() as tmp:
            src = Path(tmp)/"source.txt"
            dest = Path(tmp)/"new.txt"
            src.write_bytes(legacy_cut()[:16382])
            cmd = [sys.executable, "-B", "-S", "-m", "traildraw", "--check", str(src), "--fit", str(dest)]
            result = subprocess.run(cmd, capture_output=True, cwd=ROOT)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b"Line 1783: Missing final U", result.stderr)
            self.assertFalse(dest.exists())
            self.assertEqual(src.read_bytes(), legacy_cut()[:16382])
            src.write_bytes(budget(48))
            dest.write_bytes(b"keep")
            result = subprocess.run(cmd, capture_output=True, cwd=ROOT)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(dest.read_bytes(), b"keep")
            self.assertEqual(src.read_bytes(), budget(48))
