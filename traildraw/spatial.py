"""3D pen strokes in millimetres, relative to the pickup pose at playback start."""
from math import cos, isfinite, pi, sin

from . import Drawing, DrawingError, LETTERING


class SpatialPen:
    """Local X right, Y up, Z forward. The first pen-down must be at the origin."""
    def __init__(self):
        self.strokes = []

    def line(self, *points):
        self.strokes.append(points)

    def lathe(self, profile, *, rings, meridians=8, segments=40):
        """Revolve a bottom-to-top sequence of (height, radius) around the Y axis."""
        if not (len(profile) >= 2 and 3 <= segments <= 127 and 3 <= meridians <= 64):
            raise DrawingError("回転体の断面と分割数を確認してください。")
        if any(radius <= 0 for _, radius in profile):
            raise DrawingError("回転半径には正の数を指定してください。")
        if any(i < 0 or i >= len(profile) for i in rings):
            raise DrawingError("輪の位置が断面の範囲外です。")

        def point(height, radius, index, count):
            angle = 2*pi*index/count
            return (radius*cos(angle), height, radius*sin(angle))

        for index in rings:
            height, radius = profile[index]
            ring = [point(height, radius, i, segments) for i in range(segments)]
            self.line(*ring, ring[0])
        for i in range(meridians):
            self.line(*(point(y, r, i, meridians) for y, r in profile))

    def extrude(self, outline, front, back):
        """Wireframe of a closed XY outline between two Z planes."""
        if len(outline) < 3 or front == back:
            raise DrawingError("押し出しには輪郭と厚みが必要です。")
        for z in (front, back):
            face = [(x, y, z) for x, y in outline]
            self.line(*face, face[0])
        for x, y in outline:
            self.line((x, y, front), (x, y, back))

    def compile(self):
        if not 1 <= len(self.strokes) <= LETTERING.strokes:
            raise DrawingError("3D図形は1～256筆に収めてください。")
        rows, paths = [], []
        total = 0
        for index, raw in enumerate(self.strokes):
            points = []
            for point in raw:
                if len(point) != 3 or any(not isfinite(v) or abs(v) > 999 for v in point):
                    raise DrawingError("XYZ座標には原点から±999 mm以内の値を指定してください。")
                xyz = tuple(round(v) for v in point)
                if not points or xyz != points[-1]:
                    points.append(xyz)
            if not 2 <= len(points) <= 128:
                raise DrawingError(f"{index+1}筆目は整数化後に{len(points)}点です (許容 2～128)。")
            if index == 0 and points[0] != (0, 0, 0):
                raise DrawingError("最初の筆を始点 (0, 0, 0) から開始してください。")
            total += len(points)
            if total > LETTERING.points:
                raise DrawingError("3D図形の点数が2,048を超えました。")
            paths.append(tuple(points))
            for i, (x, y, z) in enumerate(points):
                rows.append(f"{'M' if i else 'D'} {x} {y} {z}\n")
            rows.append("U\n")
        data = "".join(rows)
        if len(data) > LETTERING.characters:
            raise DrawingError("3D図形の命令が24,576文字を超えました。")
        return Drawing(tuple(paths), data)


def chess_king():
    """Staunton-style king. The first radius runs from the pickup to the base rim."""
    pen = SpatialPen()
    # Turned foot, concave shaft, collar and flared crown, in ascending order.
    profile = [
        (0, 160), (10, 173), (24, 184), (40, 184), (54, 177), (67, 157),
        (80, 152), (92, 155), (102, 149), (116, 134), (145, 118), (176, 101),
        (219, 85), (265, 73), (317, 66), (365, 66), (400, 72), (435, 87),
        (451, 103), (464, 126), (481, 126), (494, 109), (505, 84),
        (519, 75), (539, 77), (565, 87), (603, 103), (636, 117),
        (651, 118), (665, 112), (676, 101), (693, 78), (708, 53), (723, 26),
    ]
    pen.line((0, 0, 0), (160, 0, 0))
    pen.lathe(profile, rings=(0, 2, 4, 7, 9, 19, 20, 23, 27, 29, 33))
    # Broad arms and a short upright over the cap, with front, back and return edges.
    cross = [(-19, 715), (19, 715), (19, 782), (67, 782), (67, 816),
             (19, 816), (19, 885), (-19, 885), (-19, 816), (-67, 816),
             (-67, 782), (-19, 782)]
    pen.extrude(cross, -17, 17)
    return pen.compile()
