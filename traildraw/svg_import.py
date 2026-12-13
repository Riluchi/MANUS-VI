"""Import local SVG outlines to the square 2D pen grid. Tolerance is in grid units."""
import math
from pathlib import Path
import re
from xml.etree import ElementTree as ET

from . import Board, Drawing, DrawingError, EXTENDED

try:
    from fontTools.misc.transform import Identity
    from fontTools.svgLib.path import parse_path
except ImportError:
    Identity = None


SVG = "http://www.w3.org/2000/svg"
XLINK = "{http://www.w3.org/1999/xlink}href"
NUMBER = re.compile(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
OP = {"M": 2, "L": 2, "H": 1, "V": 1, "Q": 4, "T": 2, "C": 6, "S": 4, "A": 7, "Z": 0}
SHAPES = {"path", "line", "polyline", "polygon", "rect", "circle", "ellipse"}
DEFAULT = {"fill": "black", "stroke": "none", "color": "black", "visibility": "visible",
           "fill-opacity": "1", "stroke-opacity": "1", "stroke-width": "1"}
NON_GEOMETRY = {"fill-rule", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit",
                "stroke-dashoffset", "color", "vector-effect", "shape-rendering", "paint-order"}
EFFECTS = {"clip-path", "mask", "filter", "marker", "marker-start", "marker-mid", "marker-end",
           "stroke-dasharray", "clip", "transform-origin", "transform-box"}
MAX_FILE = 2 * 1024 * 1024
# Common Inkscape/Matplotlib prologue. Remove only this exact declaration;
# its system identifier is never opened. Other declarations reach the rejecting tree builder.
SVG11_DTD = re.compile(
    rb"""<!DOCTYPE\s+svg\s+PUBLIC\s+(["'])-//W3C//DTD SVG 1\.1//EN\1\s+"""
    rb"""(["'])https?://www\.w3\.org/Graphics/SVG/1\.1/DTD/svg11\.dtd\2\s*>"""
)


def _tag(node):
    if node.tag.startswith("{") and not node.tag.startswith("{" + SVG + "}"):
        return ""
    return node.tag.rsplit("}", 1)[-1]


class _Tree(ET.TreeBuilder):
    def __init__(self):
        super().__init__()
        self.nodes = self.depth = 0

    def start(self, tag, attrs):
        self.nodes += 1
        self.depth += 1
        if self.nodes > 10000 or self.depth > 64:
            raise DrawingError("SVGの要素数または入れ子が上限を超えました。")
        return super().start(tag, attrs)

    def end(self, tag):
        self.depth -= 1
        return super().end(tag)

    def doctype(self, name, pubid, system):
        raise DrawingError("SVGのDOCTYPE・外部実体は使用できません。")

    def pi(self, target, text=None):
        if target.lower() == "xml-stylesheet":
            raise DrawingError("外部スタイルシートを読み込めません。スタイルを要素に展開してください。")


def _number(s):
    n = float(s)
    if not math.isfinite(n) or abs(n) > 1e12:
        raise DrawingError("SVGの数値が範囲外です。")
    return n


def _numbers(s):
    out = []
    pos = 0
    for match in NUMBER.finditer(s):
        if s[pos:match.start()].strip() not in ("", ","):
            raise DrawingError("SVGの数値リストが不正です。")
        out.append(_number(match.group()))
        if len(out) > 65536:
            raise DrawingError("SVGの数値リストが上限を超えました。")
        pos = match.end()
    if s[pos:].strip():
        raise DrawingError("SVGの数値リストが不正です。")
    return out


def _length(s, reference=1):
    match = re.fullmatch(rf"({NUMBER.pattern})(px|mm|cm|in|pt|pc|%)?", str(s).strip())
    if not match:
        raise DrawingError(f"SVGの長さまたは単位に対応していません: {str(s)[:50]}")
    return _number(match[1]) * {None: 1, "px": 1, "mm": 96/25.4, "cm": 96/2.54,
                               "in": 96, "pt": 96/72, "pc": 16, "%": reference/100}[match[2]]


def _transform(value):
    result = Identity
    pos = 0
    pattern = re.compile(r"\s*,?\s*([a-zA-Z]+)\s*\(([^()]*)\)")
    value = value.strip()
    while pos < len(value):
        m = pattern.match(value, pos)
        if not m:
            raise DrawingError("SVG transformが不正です。")
        pos = m.end()
        name, n = m[1], _numbers(m[2])
        if name == "matrix" and len(n) == 6:
            result = result.transform(n)
        elif name == "translate" and len(n) in (1, 2):
            result = result.translate(n[0], n[1] if len(n) == 2 else 0)
        elif name == "scale" and len(n) in (1, 2):
            result = result.scale(n[0], n[-1])
        elif name == "rotate" and len(n) in (1, 3):
            x, y = n[1:] if len(n) == 3 else (0, 0)
            result = result.translate(x,y).rotate(math.radians(n[0])).translate(-x,-y)
        elif name in ("skewX", "skewY") and len(n) == 1:
            a = math.radians(n[0])
            result = result.skew(a, 0) if name == "skewX" else result.skew(0, a)
        else:
            raise DrawingError(f"未対応または不正なSVG transform: {name}")
    return result


def _viewbox(node):
    if "viewBox" not in node.attrib:
        return None
    box = _numbers(node.get("viewBox"))
    if len(box) != 4 or min(box[2:]) <= 0:
        raise DrawingError("SVG viewBoxの幅・高さには正の数が必要です。")
    return box


def _view_transform(box, w, h, aspect):
    x, y, bw, bh = box
    sx, sy = w/bw, h/bh
    aspect = aspect.strip()
    if aspect == "none":
        return Identity.scale(sx, sy).translate(-x, -y)
    match = re.fullmatch(r"x(Min|Mid|Max)Y(Min|Mid|Max)(?:\s+(meet|slice))?", aspect)
    if not match:
        raise DrawingError("SVG preserveAspectRatioの値に対応していません。")
    scale = max(sx, sy) if match[3] == "slice" else min(sx, sy)
    align = {"Min": 0, "Mid": .5, "Max": 1}
    return Identity.translate((w-bw*scale)*align[match[1]], (h-bh*scale)*align[match[2]]) \
                   .scale(scale).translate(-x, -y)


def _path_data(d):
    """Validate operands before fontTools, whose tokenizer skips unknown punctuation."""
    result = []
    pos, cmd = 0, ""
    while pos < len(d):
        if d[pos].isspace():
            pos += 1
            continue
        explicit = d[pos] in "MmLlHhVvQqTtCcSsAaZz"
        if explicit:
            cmd = d[pos]
            pos += 1
        if not cmd or (not result and cmd.upper() != "M"):
            raise DrawingError("SVG pathはMで開始し、対応するコマンドを指定してください。")
        kind = cmd.upper()
        if kind == "Z":
            if result[-1] != "Z":
                result.append("Z")
            cmd = ""
            continue
        if result and result[-1] == "Z" and kind != "M":
            result.extend(("m", "0", "0"))
        args = []
        for i in range(OP[kind]):
            while pos < len(d) and d[pos].isspace():
                pos += 1
            if (i or not explicit) and pos < len(d) and d[pos] == ",":
                pos += 1
                while pos < len(d) and d[pos].isspace():
                    pos += 1
            if kind == "A" and i in (3,4):
                if pos >= len(d) or d[pos] not in "01":
                    raise DrawingError("SVG楕円弧のフラグは0または1です。")
                args.append(d[pos])
                pos += 1
            else:
                m = NUMBER.match(d, pos)
                if not m:
                    raise DrawingError(f"SVG pathの {cmd} 命令に不正な座標があります。")
                args.append(str(_number(m.group())))
                pos = m.end()
        if kind == "A" and (float(args[0]) == 0 or float(args[1]) == 0):
            result.extend(("L" if cmd.isupper() else "l", *args[-2:]))
        else:
            result.extend((cmd, *args))
        if kind == "M":
            cmd = "L" if cmd.isupper() else "l"
        if len(result) > 65536:
            raise DrawingError("SVG pathのコマンド数が上限を超えました。")
    return " ".join(result)


def _shape(node, tag, viewport):
    w, h = viewport
    def xy(key, axis, default=0):
        return _length(node.get(key, default), axis)
    if tag == "path":
        return _path_data(node.get("d", ""))
    if tag in ("polyline", "polygon"):
        pts = _numbers(node.get("points", ""))
        if len(pts) % 2:
            raise DrawingError("SVGのpointsはX・Yの組が必要です。")
        return ("M " + " ".join(map(str, pts)) + (" Z" if tag == "polygon" else "")) if pts else ""
    if tag == "line":
        return f"M {xy('x1',w)} {xy('y1',h)} L {xy('x2',w)} {xy('y2',h)}"
    if tag == "rect":
        x, y, width, height = xy("x",w), xy("y",h), xy("width",w), xy("height",h)
        rx = xy("rx",w) if "rx" in node.attrib else xy("ry",h)
        ry = xy("ry",h) if "ry" in node.attrib else rx
        if min(width, height, rx, ry) < 0:
            raise DrawingError("SVG rectの幅・高さ・角丸に負の値があります。")
        if not width or not height:
            return ""
        rx, ry = min(rx, width/2), min(ry, height/2)
        r, b = x+width, y+height
        if not rx or not ry:
            return f"M {x} {y} H {r} V {b} H {x} Z"
        arc = f"A {rx} {ry} 0 0 1"
        return (f"M {x+rx} {y} H {r-rx} {arc} {r} {y+ry} V {b-ry} {arc} {r-rx} {b} "
                f"H {x+rx} {arc} {x} {b-ry} V {y+ry} {arc} {x+rx} {y} Z")
    cx, cy = xy("cx",w), xy("cy",h)
    if tag == "circle":
        rx = ry = xy("r", math.hypot(w,h)/math.sqrt(2))
    else:
        rx, ry = xy("rx",w), xy("ry",h)
    if min(rx, ry) < 0:
        raise DrawingError("SVGの半径に負の値があります。")
    if not rx or not ry:
        return ""
    arc = f"A {rx} {ry} 0 1 0"
    return f"M {cx+rx} {cy} {arc} {cx-rx} {cy} {arc} {cx+rx} {cy} Z"


def _declarations(raw):
    properties = {}
    for declaration in raw.split(";"):
        if declaration.strip():
            key, sep, value = declaration.partition(":")
            key, value = key.strip(), value.strip()
            if (not sep or key not in DEFAULT.keys() | EFFECTS | NON_GEOMETRY | {"display","opacity"}
                    or not value or "!" in value):
                raise DrawingError(f"未対応のSVGスタイル指定: {key}")
            properties[key] = value
    return properties


def _stylesheet(node, rules):
    if node.get("type","text/css") != "text/css" or node.get("media","all") != "all":
        raise DrawingError("条件付きのSVGスタイルシートには対応していません。")
    if len(node.text or "") > 65536:
        raise DrawingError("SVGスタイルシートが上限の64 KiBを超えました。")
    raw = re.sub(r"/\*.*?\*/", "", node.text or "", flags=re.S).strip()
    pos = 0
    pattern = re.compile(r"([^{}]+)\{([^{}]*)\}")
    while pos < len(raw):
        match = pattern.match(raw, pos)
        if not match:
            raise DrawingError("SVGスタイルシートを展開してください。")
        pos = match.end()
        declarations = _declarations(match[2])
        for selector in match[1].split(","):
            selector = selector.strip()
            if not re.fullmatch(r"(?:\*|[.#]?[a-zA-Z_][\w-]*)", selector):
                raise DrawingError("SVGのCSSは要素名、.class、#id、* の単一セレクターを指定できます。")
            # Presentation attributes precede rules. Equal specificity follows document order.
            priority = 3 if selector.startswith("#") else 2 if selector.startswith(".") else int(selector != "*")
            rules.append((priority, selector, declarations))
            if len(rules) > 256:
                raise DrawingError("SVGのCSSセレクターが上限の256個を超えました。")


def _properties(node, inherited, rules):
    props = inherited.copy()
    own = dict(node.attrib)
    if rules:
        selectors = {"*", _tag(node), "#" + node.get("id","")}
        selectors.update("." + c for c in node.get("class","").split())
        for _, selector, declarations in rules:
            if selector in selectors:
                own.update(declarations)
    own.update(_declarations(node.get("style", "")))
    if own.get("display") == "none" or _alpha(own.get("opacity", "1")) == 0:
        return None
    for key in EFFECTS:
        if own.get(key, "none") not in ("none", "normal"):
            raise DrawingError(f"SVGの {key} は事前にパスへ展開してください。")
    if any(key in own for key in ("requiredExtensions", "systemLanguage", "requiredFeatures")):
        raise DrawingError("SVGの条件付き表示には対応していません。")
    for key in DEFAULT:
        if key in own and own[key] != "inherit":
            props[key] = own[key].strip()
    return props


def _alpha(value):
    v = str(value).strip()
    n = _number(v[:-1])/100 if v.endswith("%") else _number(v)
    return max(0, min(n, 1))


def _painted(value, opacity):
    c = value.lower().strip()
    if c in ("none", "transparent") or _alpha(opacity) == 0:
        return False
    if "url(" in c or "var(" in c or c.startswith("context-"):
        raise DrawingError("SVGの参照ペイントは単色または輪郭パスに展開してください。")
    if c.startswith("#") and (len(c) == 5 and c[-1] == "0" or len(c) == 9 and c.endswith("00")):
        return False
    if "/" in c or c.startswith(("rgba(", "hsla(")):
        return _alpha(re.split("[,/]", c.rstrip(")"))[-1]) > 0
    return True


def _distance(p, a, b):
    d = b - a
    if d == 0:
        return abs(p-a)
    u = max(0, min(1, ((p-a)/d).real))
    return abs(p-(a+u*d))


class _Pen:
    def __init__(self, scene, transform, fill, stroke, clips):
        self.scene, self.transform = scene, transform
        self.fill, self.stroke = fill, stroke
        self.clips = clips
        self.path = []

    def point(self, pt):
        p = complex(*self.transform.transformPoint(pt))
        if not (math.isfinite(p.real) and math.isfinite(p.imag)):
            raise DrawingError("SVG変換の座標が範囲外です。")
        return p

    def moveTo(self, p):
        self.path = [self.point(p)]

    def lineTo(self, p):
        self.path.append(self.point(p))

    def curveTo(self, a, b, end):
        self.flatten((self.path[-1], self.point(a), self.point(b), self.point(end)), 0)

    def qCurveTo(self, a, end):
        self.flatten((self.path[-1], self.point(a), self.point(end)), 0)

    def flatten(self, pts, depth):
        if max(_distance(p, pts[0], pts[-1]) for p in pts[1:-1]) <= self.scene.tolerance:
            self.path.append(pts[-1])
            self.scene.curve_points += 1
            if self.scene.curve_points > 32768:
                raise DrawingError("SVG曲線の分割数が上限を超えました。許容誤差を増やしてください。")
            return
        if depth >= 18:
            raise DrawingError("SVG曲線を許容誤差内で分割できません。")
        left, right = [pts[0]], [pts[-1]]
        while len(pts) > 1:
            pts = tuple((a+b)/2 for a,b in zip(pts,pts[1:]))
            left.append(pts[0])
            right.append(pts[-1])
        self.flatten(tuple(left), depth+1)
        self.flatten(tuple(reversed(right)), depth+1)

    def closePath(self):
        self.finish(True)

    def endPath(self):
        self.finish(False)

    def finish(self, closed):
        pts, self.path = self.path, []
        if len(pts) < 2:
            return
        end = next((p for p in pts if p != pts[0]), pts[0])
        area = end != pts[0] and any(abs(((p-pts[0])/(end-pts[0])).imag) > 1e-9 for p in pts[2:])
        if not self.stroke and not (self.fill and area):
            return
        if (closed or self.fill and area) and pts[-1] != pts[0]:
            pts.append(pts[0])
        self.scene.add(pts, self.clips)


class _Scene:
    def __init__(self, root, tolerance):
        self.tolerance, self.board = tolerance, Board()
        self.nodes = self.characters = self.curve_points = self.points = 0
        self.ids = {}
        self.rules = []
        for node in root.iter():
            if _tag(node) == "script":
                raise DrawingError("SVGスクリプトは事前に展開してください。")
            if _tag(node) == "style":
                _stylesheet(node, self.rules)
            if "id" in node.attrib:
                name = node.get("id")
                if name in self.ids:
                    raise DrawingError(f"SVGのidが重複しています: {name[:50]}")
                self.ids[name] = node
        self.rules.sort(key=lambda rule: rule[0])
        box = _viewbox(root)
        w = _length(root.get("width", box[2] if box else 300), box[2] if box else 300)
        h = _length(root.get("height", box[3] if box else 150), box[3] if box else 150)
        if box and "width" in root.attrib and "height" not in root.attrib:
            h = w * box[3] / box[2]
        if box and "height" in root.attrib and "width" not in root.attrib:
            w = h * box[2] / box[3]
        if min(w,h) <= 0:
            raise DrawingError("SVG表示領域の幅・高さには正の数が必要です。")
        scale = 999 / max(w,h)
        x, y = (999-w*scale)/2, (999-h*scale)/2
        self.viewport = (x, y, x+w*scale, y+h*scale)
        xf = Identity.translate(x,y).scale(scale)
        if box:
            xf = xf.transform(_view_transform(box,w,h,root.get("preserveAspectRatio","xMidYMid meet")))
        style = _properties(root, DEFAULT, self.rules)
        if style:
            xf = xf.transform(_transform(root.get("transform","")))
            for child in root:
                self.visit(child, xf, style, tuple(box[2:]) if box else (w,h), ())

    def add(self, path, clips):
        rounded = []
        x0,y0,x1,y1 = self.viewport
        for p in path:
            if not (x0-1e-5 <= p.real <= x1+1e-5 and y0-1e-5 <= p.imag <= y1+1e-5):
                raise DrawingError("図形がSVG表示領域の外にあります。viewBoxを広げるか輪郭を切り抜いてください。")
            for inverse, width, height in clips:
                x, y = inverse.transformPoint((p.real, p.imag))
                if not (-1e-6 <= x <= width+1e-6 and -1e-6 <= y <= height+1e-6):
                    raise DrawingError("入れ子の表示領域による切り抜きは、先に輪郭へ展開してください。")
            point = (round(p.real), round(p.imag))
            if not rounded or point != rounded[-1]:
                rounded.append(point)
        if len(rounded) < 2:
            raise DrawingError("999グリッドに整数化すると一点になる輪郭があります。")
        for start in range(0,len(rounded)-1,127):
            run = rounded[start:start+128]
            self.points += len(run)
            if self.points > EXTENDED.points or len(self.board.strokes) >= EXTENDED.strokes:
                raise DrawingError("SVGの出力が上限（512筆・2,048点）を超えました。簡略化してください。")
            self.board.line(*run)

    def visit(self, node, xf, style, viewport, refs, size=None, clips=(), depth=0):
        self.nodes += 1
        if self.nodes > 12000 or len(refs) > 32 or depth > 96:
            raise DrawingError("SVGの参照展開が上限を超えました。")
        tag = _tag(node)
        if tag in ("", "defs", "title", "desc", "metadata", "style") or tag == "symbol" and size is None:
            return
        self.characters += sum(len(v) for v in node.attrib.values())
        if self.characters > MAX_FILE:
            raise DrawingError("展開後のSVGデータが上限を超えました。")
        style = _properties(node, style, self.rules)
        if style is None:
            return
        xf = xf.transform(_transform(node.get("transform", "")))
        if tag == "use":
            href = node.get("href", node.get(XLINK, ""))
            if not href.startswith("#") or href[1:] not in self.ids:
                raise DrawingError("useは同じSVG内の存在する #id のみ参照できます。")
            if href in refs:
                raise DrawingError("SVG useの循環参照があります。")
            x, y = _length(node.get("x",0),viewport[0]), _length(node.get("y",0),viewport[1])
            self.visit(self.ids[href[1:]], xf.translate(x,y), style, viewport, refs+(href,),
                       (node.get("width"), node.get("height")), clips, depth+1)
            return
        if tag in ("svg","symbol"):
            if tag == "svg":
                x, y = (_length(node.get(k,0),v) for k,v in zip(("x","y"),viewport))
                xf = xf.translate(x,y)
            w,h = (_length(a or node.get(k,v),v) for a,k,v in zip(size or (None,None),("width","height"),viewport))
            if min(w,h) < 0:
                raise DrawingError("入れ子のSVG表示領域に負の幅・高さがあります。")
            if not w or not h:
                return
            if node.get("overflow") != "visible":
                if xf.xx * xf.yy == xf.xy * xf.yx:
                    raise DrawingError("入れ子のSVGの変換行列が縮退しています。")
                clips = clips + ((xf.inverse(), w, h),)
            box = _viewbox(node)
            viewport = (w,h)
            if box:
                xf = xf.transform(_view_transform(box,w,h,node.get("preserveAspectRatio","xMidYMid meet")))
                viewport = tuple(box[2:])
        if tag in ("g","a","symbol","svg"):
            for child in node:
                self.visit(child, xf, style, viewport, refs, clips=clips, depth=depth+1)
            return
        if style["visibility"] in ("hidden", "collapse"):
            return
        if tag not in SHAPES:
            raise DrawingError(f"SVGの <{tag}> は未対応です。パスへ変換してください。")
        if any(_tag(child) not in ("","title","desc","metadata") for child in node):
            raise DrawingError(f"SVGの <{tag}> 内に未対応の表示指定があります。")
        fill_color = style["color"] if style["fill"].lower() == "currentcolor" else style["fill"]
        stroke_color = style["color"] if style["stroke"].lower() == "currentcolor" else style["stroke"]
        fill = _painted(fill_color, style["fill-opacity"])
        stroke = _painted(stroke_color, style["stroke-opacity"]) and _length(style["stroke-width"]) > 0
        if not fill and not stroke:
            return
        d = _shape(node, tag, viewport)
        if d:
            parse_path(d, _Pen(self, xf, fill, stroke, clips))


def read_svg(path: Path, *, tolerance=1.5) -> Drawing:
    """Convert monochrome centerlines/fill outlines; reject geometry requiring unsupported effects."""
    if Identity is None:
        raise DrawingError("SVG入力には fontTools が必要です。python -m pip install fontTools==4.59.0")
    if not isinstance(tolerance, (float,int)) or not math.isfinite(tolerance) or tolerance <= 0:
        raise DrawingError("SVG曲線の許容誤差には有限の正の数を指定してください。")
    try:
        with Path(path).open("rb") as stream:
            source = stream.read(MAX_FILE+1)
        if len(source) > MAX_FILE:
            raise DrawingError("SVGファイルは2 MiBまでです。")
        root = ET.fromstring(SVG11_DTD.sub(b"", source, count=1), parser=ET.XMLParser(target=_Tree()))
        if _tag(root) != "svg":
            raise DrawingError("ルート要素がsvgではありません。")
        return _Scene(root,tolerance).board.compile(EXTENDED)
    except DrawingError:
        raise
    except (OSError, ET.ParseError, ValueError, IndexError, ArithmeticError) as exc:
        raise DrawingError(f"SVGを変換できません: {str(exc)[:160]}") from exc
