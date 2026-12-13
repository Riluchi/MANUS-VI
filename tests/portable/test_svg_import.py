import math
from pathlib import Path
import tempfile
import unittest

from traildraw import DrawingError
from traildraw.svg_import import read_svg
from traildraw.preflight import decode


class SvgTests(unittest.TestCase):
    def drawing(self, markup, *, whole=False, tolerance=1.5):
        if not whole:
            markup = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + markup + "</svg>"
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "図形.svg"
            path.write_text(markup, encoding="utf-8")
            result = read_svg(path, tolerance=tolerance)
        self.assertEqual(decode(result.data.encode("ascii"), 2).strokes, result.strokes)
        return result

    def test_example_file(self):
        example = Path(__file__).resolve().parents[2] / "traildraw/examples" / "curves.svg"
        result = read_svg(example)
        self.assertEqual((len(result.strokes), result.points), (6, 74))
        self.assertEqual(decode(result.data.encode("ascii"), 2).strokes, result.strokes)
        self.assertEqual(result.strokes[-1][0], result.strokes[-1][-1])
        self.assertNotEqual(result.strokes[3][-1], result.strokes[4][0])

    def test_viewbox_uniform_scale_and_center(self):
        result = self.drawing('<svg viewBox="10 -20 200 100"><path fill="none" stroke="red" '
                              'd="M10 -20L210 80"/></svg>', whole=True)
        self.assertEqual(result.strokes, (((0,749),(999,250)),))

    def test_curve_commands_smooth_arc_and_subpaths(self):
        shape = '<path fill="none" stroke="black" d="M5 50 c5 -30 15 -30 20 0 s15 30 20 0 q5 -15 10 0 t10 0 a8 8 0 019 0 M80 50h10v10z"/>'
        fine = self.drawing(shape, tolerance=.7)
        coarse = self.drawing(shape, tolerance=8)
        self.assertEqual(len(fine.strokes), 2)
        self.assertEqual(fine.strokes[0][0], (50,499))
        self.assertEqual(fine.strokes[1][0], fine.strokes[1][-1])
        self.assertGreater(fine.points, coarse.points)

    def test_open_fill_and_stroke(self):
        result = self.drawing('<path d="M10 10 90 10 50 90"/><path d="M10 10 90 10 50 90" stroke="green" fill="none"/>')
        a,b = result.strokes
        self.assertEqual(a, (*b, b[0]))
        self.assertEqual(len(b), 3)

    def test_basic_shapes_and_rounding(self):
        shapes = '<g stroke="black" fill="none"><line x2="90" y2="90"/><rect x="5" y="5" width="10" height="15"/><rect x="20" y="20" width="30" height="10" rx="100"/><circle cx="20" cy="50" r="5"/><ellipse cx="50" cy="50" rx="7" ry="20"/><polyline points="10,10 20,25 30,20"/><polygon points="40,40 50,55 60,50"/></g>'
        paths = self.drawing(shapes).strokes
        self.assertEqual(len(paths),7)
        self.assertEqual([p[0] == p[-1] for p in paths], [False,True,True,True,True,False,True])
        self.assertGreater(len(paths[2]),5)

    def test_hidden_inheritance_opacity_and_local_use(self):
        result = self.drawing('''<defs><path id="i" d="M1 1 l2 0"/></defs>
            <g fill="none" stroke="blue"><g display="none"><image href="missing.png"/></g>
            <g opacity="0"><text>unused</text></g><path style="stroke-opacity:0" d="M7 7 L9 9"/>
            <g visibility="hidden"><path d="M1 1L2 2"/><use visibility="visible" href="#i" x="1"/></g>
            <g stroke="currentColor" color="transparent"><path d="M0 0L1 2"/></g>
            <g transform="translate(10,20) scale(2)"><use href="#i" x="3"/></g></g>''')
        self.assertEqual(result.strokes, (((20,989),(40,989)),((180,779),(220,779))))

    def test_symbol_and_nested_viewports(self):
        result = self.drawing('''<defs><symbol id="s" viewBox="0 0 10 10">
                <path stroke="black" d="M0 0L10 10"/></symbol></defs>
            <use href="#s" x="10" y="10" width="40" height="20"/>
            <svg x="60" y="10" width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMaxYMin meet">
                <line stroke="red" x2="100%" y2="100%"/></svg>''')
        self.assertEqual(result.strokes, (((200,899),(400,699)),((699,899),(799,799))))

    def test_common_exporter_prologue_and_css_cascade(self):
        doc = '''<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN"
        "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
        <svg viewBox="0 0 100 100"><defs><style>
        * { stroke-linejoin: round; } #on { visibility: visible; } line,.hide { visibility: hidden; }
        </style></defs><line x2="10" stroke="red"/><line id="on" class="hide" x2="10" stroke="red"/>
        <line x2="20" stroke="red" style="visibility:visible"/></svg>'''
        self.assertEqual(self.drawing(doc,whole=True).strokes, (((0,999),(100,999)),((0,999),(200,999))))

    def test_transform_rotation_center_matrix_skew_and_units(self):
        result = self.drawing('<svg width="1in" height="25.4mm" viewBox="0 0 100 100"><g stroke="blue">'
            '<line transform="rotate(90 10 10)" x1="10" y1="10" x2="20" y2="10"/>'
            '<line transform="matrix(1 0 0 1 10 0) skewX(45)" x2="0" y2="10"/></g></svg>', whole=True)
        self.assertEqual(result.strokes, (((100,899),(100,799)),((100,999),(200,899))))

    def test_long_stroke_split_preserves_all_points(self):
        pts = " ".join(f"{i},{i%2}" for i in range(260))
        result = self.drawing(f'<svg viewBox="0 0 259 10"><polyline fill="none" stroke="black" points="{pts}"/></svg>', whole=True)
        self.assertEqual([len(p) for p in result.strokes], [128,128,6])
        self.assertEqual(result.strokes[0][-1], result.strokes[1][0])
        self.assertEqual(result.strokes[1][-1], result.strokes[2][0])
        self.assertEqual(result.points, 262)

    def test_reject_unsupplied_geometry_appearance_and_bad_path(self):
        for body in (
            '<text x="2" y="2">A</text>', '<image href="drawing.png"/>',
            '<path d="M0 0L5 4" clip-path="url(#clip)"/>', '<g mask="url(#m)"/>',
            '<style>g > path {display:none}</style>', '<path stroke-dasharray="4 3" d="M1 1L4 4"/>',
            '<path d="M1 1L2 2X3 3"/>', '<path d="M2 2L3,"/>', '<path d="M2 2A3 3 0 2 0 9 9"/>',
            '<path d="M2 2L1e999 20"/>', '<path d="M0 0L20 20" stroke="url(#gradient)"/>',
            '<line x2="101" y2="10" stroke="red"/>', '<use href="https://example.invalid/path.svg#i"/>',
            '<use href="#missing"/>','<defs><g id="a"><use href="#a"/></g></defs><use href="#a"/>',
            '<svg width="5" height="5"><line stroke="blue" x2="10" y2="4"/></svg>',
            '<rect width="20" height="10" transform="scale(hi)"/>'):
            with self.subTest(markup=body), self.assertRaises(DrawingError):
                self.drawing(body)

    def test_bounded_input_and_output(self):
        cases = ('<!DOCTYPE svg><svg/>', '<?xml-stylesheet href="style.css"?><svg/>',
                 '<svg>' + ' '*(2*1024*1024) + '</svg>',
                 '<svg>' + '<g>'*65 + '</g>'*65 + '</svg>',
                 '<svg viewBox="0 0 100 100">' + '<line x2="10" y2="20" stroke="red"/>'*513 + '</svg>',
                 '<svg viewBox="0 0 999 10"><polyline fill="none" stroke="red" points="' +
                 ' '.join(f'{i%999},{i%3}' for i in range(2049)) + '"/></svg>')
        for index, body in enumerate(cases):
            with self.subTest(case=index), self.assertRaises(DrawingError):
                self.drawing(body,whole=True)
        for tolerance in (0,-1,math.nan,math.inf):
            with self.assertRaises(DrawingError):
                self.drawing('<circle cx="20" cy="20" r="5"/>', tolerance=tolerance)

    def test_arc_with_zero_radius_and_continuation_after_close(self):
        result = self.drawing('<path fill="none" stroke="red" d="M1 1 A0 2 0 0 0 3 3 z z l4 4"/>')
        self.assertEqual(result.strokes, (((10,989),(30,969),(10,989)), ((10,989),(50,949))))


if __name__ == "__main__":
    unittest.main()
