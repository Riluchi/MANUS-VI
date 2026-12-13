import math
import unittest

from traildraw import Drawing, DrawingError, LETTERING
from traildraw import solids


def edges(drawing):
    return [tuple(sorted((a, b))) for path in drawing.strokes for a, b in zip(path, path[1:])]


class SolidTests(unittest.TestCase):
    def test_wire_format_dimensions_and_budgets(self):
        self.assertEqual(set(solids.SOLIDS), {"box", "sphere", "cube", "cylinder", "cone", "pyramid", "torus", "prism"})
        self.assertEqual(list(solids.SOLIDS)[:2], ["box", "sphere"])
        for name in solids.SOLIDS:
            for size in (8, 9, 31, 64, 400, 999):
                for detail in (8, 17, 24, 63, 64):
                    with self.subTest(name=name, size=size, detail=detail):
                        drawing = solids.solid(name, size=size, detail=detail)
                        self.assertIsInstance(drawing, Drawing)
                        self.assertEqual(drawing.strokes[0][0], (0, 0, 0))
                        self.assertTrue(drawing.data.startswith("D 0 0 0\n"))
                        self.assertLessEqual(len(drawing.strokes), LETTERING.strokes)
                        self.assertLessEqual(drawing.points, LETTERING.points)
                        self.assertLessEqual(len(drawing.data.encode("ascii")), LETTERING.characters)
                        rows = iter(drawing.data.splitlines())
                        for path in drawing.strokes:
                            self.assertTrue(2 <= len(path) <= 128)
                            for index, point in enumerate(path):
                                self.assertEqual(len(point), 3)
                                self.assertTrue(all(type(v) is int and abs(v) <= 999 for v in point))
                                command = "D" if index == 0 else "M"
                                self.assertEqual(next(rows), f"{command} {point[0]} {point[1]} {point[2]}")
                            self.assertEqual(next(rows), "U")
                        self.assertIsNone(next(rows, None))
                        axes = zip(*(p for path in drawing.strokes for p in path))
                        self.assertEqual(max(max(axis) - min(axis) for axis in axes), size)
                        segments = edges(drawing)
                        self.assertTrue(all(a != b for a, b in segments))
                        self.assertEqual(len(set(segments)), len(segments))

    def test_polyhedron_edges_and_orientation(self):
        # Both boxes have exactly twelve adjacent-corner edges, with distinct proportions.
        for make, height, depth in ((solids.box, 300, 200), (solids.cube, 400, 400)):
            outline = edges(make(size=400))
            corners = {p for segment in outline for p in segment}
            self.assertEqual(corners, {(x, y, z) for x in (0, 400) for y in (0, height) for z in (0, depth)})
            self.assertEqual(len(outline), 12)
            self.assertTrue(all(sum(i != j for i, j in zip(a, b)) == 1 for a, b in outline))

        pyramid = solids.pyramid(size=400)
        base = {(0, 0, 0), (400, 0, 0), (400, 0, 400), (0, 0, 400)}
        self.assertEqual(len(edges(pyramid)), 8)
        for a, b in edges(pyramid):
            if a in base and b in base:
                self.assertEqual(math.dist(a, b), 400)
            else:
                self.assertIn((200, 400, 200), (a, b))
                self.assertTrue(a in base or b in base)

        prism = solids.prism(size=400)
        self.assertEqual(len(edges(prism)), 18)
        for a, b in edges(prism):
            if a[1] == b[1]:
                self.assertAlmostEqual(math.dist(a, b), 200, delta=1)
            else:
                self.assertEqual((a[0], a[2]), (b[0], b[2]))
                self.assertEqual(abs(a[1] - b[1]), 320)
        for name in ("box", "cube", "pyramid", "prism"):
            self.assertEqual(solids.solid(name, detail=8), solids.solid(name, detail=64))

    def test_curved_paths_stay_on_surface(self):
        for name in ("sphere", "cylinder", "cone", "torus"):
            drawing = solids.solid(name, size=400, detail=64)
            self.assertGreater(drawing.points, solids.solid(name, size=400, detail=8).points)
            paths = drawing.strokes
            for path in paths:
                for x, y, z in path:
                    if name == "sphere":
                        self.assertAlmostEqual(math.dist((x, y, z), (0, 200, 0)), 200, delta=1)
                    elif name == "torus":
                        radial = math.hypot(x + 200, z)
                        self.assertAlmostEqual(math.hypot(radial - 136, y), 64, delta=1)
                    else:
                        radius = 200 if name == "cylinder" else (400 - y)/2
                        self.assertAlmostEqual(math.hypot(x + 200, z), radius, delta=1)
                if name == "torus":
                    self.assertEqual(path[0], path[-1])
                elif name == "sphere" and path[0] != path[-1]:
                    self.assertEqual((path[0], path[-1]), ((0, 0, 0), (0, 400, 0)))
                elif name in ("cone", "cylinder") and path[0] != path[-1]:
                    self.assertEqual(len(path), 2)
                    self.assertEqual((path[0][1], path[-1][1]), (0, 400))
                    if name == "cylinder":
                        self.assertEqual(path[0][::2], path[-1][::2])

    def test_named_functions_and_invalid_input(self):
        for name in solids.SOLIDS:
            fn = getattr(solids, name)
            self.assertEqual(fn(), solids.solid(name))
            for size in (False, "400", 8.5, 7, 1000):
                with self.assertRaises(DrawingError):
                    fn(size=size)
            for detail in (True, "24", 8.5, 7, 65):
                with self.assertRaises(DrawingError):
                    fn(detail=detail)
        for name in ("", "unknown", None, []):
            with self.assertRaises(DrawingError):
                solids.solid(name)


if __name__ == "__main__":
    unittest.main()
