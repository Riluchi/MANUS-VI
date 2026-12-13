import math
import unittest
from collections import Counter

from traildraw import DrawingError
from traildraw.outlines import mesh_outline


def edge(a, b):
    return tuple(sorted((a, b)))


def normalized_edges(drawing):
    """Compare shared edges regardless of the selected pickup point or tracing order."""
    minima = tuple(min(axis) for axis in zip(*(point for path in drawing.strokes for point in path)))

    def local(point):
        return tuple(v - lo for v, lo in zip(point, minima))

    return Counter(edge(local(a), local(b)) for path in drawing.strokes for a, b in zip(path, path[1:]))


class OutlineTests(unittest.TestCase):
    def test_two_triangles_weld_flipped_faces_and_keep_boundary(self):
        # Deliberately separate indices for coplanar triangles, with one winding reversed.
        a, b, c, d = (0, 0, 0), (120, 0, 0), (120, 80, 0), (0, 80, 0)
        vertices = [a, b, c, d, c, a]
        faces = [(0, 1, 2), (5, 3, 4)]
        boundary = Counter([edge(a, b), edge(b, c), edge(c, d), edge(d, a)])
        for mode in ("crease", "outline", "silhouette", "wire"):
            with self.subTest(mode=mode):
                drawing = mesh_outline(vertices, faces, size=120, mode=mode, view="front", tolerance=0)
                expected = boundary + (Counter([edge(a, c)]) if mode == "wire" else Counter())
                self.assertEqual(normalized_edges(drawing), expected)
                self.assertTrue(drawing.data.startswith("D 0 0 0\n"))

    def test_cube_crease_and_silhouette(self):
        corners = [(0,0,0), (1,0,0), (1,1,0), (0,1,0),
                   (0,0,1), (1,0,1), (1,1,1), (0,1,1)]
        quads = [(0,3,2,1), (4,5,6,7), (0,1,5,4), (3,7,6,2), (0,4,7,3), (1,2,6,5)]
        triangles = [(a,b,c) for a,b,c,d in quads] + [(a,c,d) for a,b,c,d in quads]
        exterior = Counter(edge(tuple(i*100 for i in a), tuple(i*100 for i in b))
                           for i, a in enumerate(corners) for b in corners[i+1:]
                           if sum(x != y for x, y in zip(a, b)) == 1)
        for mode in ("crease", "outline"):
            self.assertEqual(normalized_edges(mesh_outline(corners, triangles, mode=mode, size=100, tolerance=0)), exterior)
        # Independent exporters may round the height of an otherwise identical
        # bottom corner differently. A submillimetre change must not relocate
        # the pickup to the other end of an entire cube edge.
        slight_drift = [(0, .000001, 0), *corners[1:]]
        self.assertEqual(mesh_outline(corners, quads, size=100),
                         mesh_outline(slight_drift, list(reversed(quads)), size=100))
        wire = normalized_edges(mesh_outline(corners, triangles, mode="wire", size=100, tolerance=0))
        self.assertEqual(sum(wire.values()), 18)  # 12 edges and six face diagonals.
        self.assertEqual(max(wire.values()), 1)
        for view, axis in (("front", 2), ("side", 0), ("top", 1)):
            silhouette = normalized_edges(mesh_outline(corners, triangles, mode="silhouette", view=view, size=100, tolerance=0))
            expected = Counter({e: v for e, v in exterior.items() if all(p[axis] == 0 for p in e)})
            self.assertEqual(silhouette, expected)
        iso = normalized_edges(mesh_outline(corners, triangles, mode="silhouette", view="iso", size=100, tolerance=0))
        self.assertEqual(sum(iso.values()), 6)
        self.assertFalse(iso - exterior)
        with self.assertRaises(DrawingError):
            mesh_outline(corners, triangles, mode="crease", angle=91)

    def test_disconnected_signed_coordinates_and_loose_edges(self):
        a, b, c = (-8,-4,1), (-6,-4,1), (-8,-1,2)
        d, e = (0,1,8), (2,2,9)
        # Duplicated loose edges and a self-loop must not introduce any new segment.
        drawing = mesh_outline([a,b,c,d,e], [(0,1,2)], [(3,4),(4,3),(4,4)], size=100, tolerance=0)
        expected = [tuple((x - lo)*10 for x, lo in zip(p, a)) for p in (a, b, c, d, e)]
        a, b, c, d, e = expected
        self.assertEqual(normalized_edges(drawing), Counter([edge(a,b), edge(b,c), edge(c,a), edge(d,e)]))
        self.assertEqual(sorted(map(len, drawing.strokes)), [2,4])
        self.assertTrue(any(min(p) < 0 for path in drawing.strokes for p in path))
        self.assertEqual(drawing.strokes[0][0], (0,0,0))

    def test_input_and_output_limits(self):
        vertices = [(0,0,0), (1,0,0), (0,1,0)]
        for kwargs in ({"size":7}, {"size":1000}, {"size":8.25}, {"angle":181}, {"angle":math.nan}, {"angle":"35"},
                       {"tolerance":-1}, {"tolerance":math.inf}, {"view":"reverse"}, {"mode":"texture"}):
            with self.subTest(kwargs=kwargs), self.assertRaises(DrawingError):
                mesh_outline(vertices, [(0,1,2)], **kwargs)
        for invalid in ([], [(0,0)], [(0,0,0), (math.inf,0,0)], [(1,1,1)]*3):
            with self.assertRaises(DrawingError):
                mesh_outline(invalid, [])
        for faces, lines in (([(-1,0,1)], []), ([(0,1,3)], []), ([(0,1)], []),
                             ([], [(0,1,2)]), ([], [(False,2)]), ([], [(0,9)])):
            with self.subTest(faces=faces, lines=lines), self.assertRaises(DrawingError):
                mesh_outline(vertices, faces, lines)
        valid = mesh_outline(vertices, [(0,1,2)])
        self.assertEqual(mesh_outline(vertices + [(1e19,0,0)], [(0,1,2)]), valid)

        def disjoint(count):
            positions = [(i,0,0) for i in range(count*2)]
            return mesh_outline(positions, [], [(i,i+1) for i in range(0, count*2, 2)], size=999)

        self.assertEqual(len(disjoint(256).strokes), 256)
        with self.assertRaises(DrawingError):
            disjoint(257)

        def zigzag(count):
            positions = [(i, 9*(i%2), 0) for i in range(count)]
            return mesh_outline(positions, [], [(i,i+1) for i in range(count-1)], size=999, tolerance=0)

        # At 3D command lengths the 16k paste budget runs out before 2048 points.
        with self.assertRaisesRegex(DrawingError, "16,000"):
            zigzag(2033)
        drawing = zigzag(1017)
        self.assertEqual(drawing.points, 1024)
        self.assertTrue(all(len(path) == 128 for path in drawing.strokes))
        self.assertTrue(all(before[-1] == after[0] for before, after in zip(drawing.strokes, drawing.strokes[1:])))
        with self.assertRaises(DrawingError):
            zigzag(2034)


if __name__ == "__main__":
    unittest.main()
