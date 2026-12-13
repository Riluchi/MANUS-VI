"""CLI shared by the Studio and the two independently installable skill directories."""
import argparse
from pathlib import Path
import sys

from . import DrawingError
from .export import save_pages
from .preflight import check_file, decode, new_file, preview_svg, write_new


def _parser(fixed):
    parser = argparse.ArgumentParser(description="MANUS-VI D/M/U · 文字・図形・ファイル変換と貼り付け前検査")
    source = parser.add_mutually_exclusive_group(required=bool(fixed))
    parser.set_defaults(text=None, input=None, flow=None, king3d=False, studio=False, gui=False,
                        solid=None, size=None, detail=None, edges=None, angle=None, view=None)
    if fixed:
        source.add_argument("check", nargs="?", type=Path, help=f"検査する{fixed}DのTXT")
    else:
        source.add_argument("--check", type=Path, metavar="FILE", help="検査する2Dまたは3DのTXT")
        source.add_argument("--studio", action="store_true", help="描画ツールを開く")
        source.add_argument("--gui", action="store_true", help="文字タブから始める")
    if fixed != 3:
        if fixed:
            source.add_argument("--text", help="描く文字")
        else:
            source.add_argument("text", nargs="?", help="描く文字")
        source.add_argument("-i", "--input", help="UTF-8の文章ファイル。標準入力は -")
        source.add_argument("--flow", nargs="+", metavar="工程", help="工程名を枠・矢印付きの図にする")
    if fixed != 2:
        from .outlines import MODES, VIEWS
        from .solids import SOLIDS
        source.add_argument("--king3d", action="store_true", help="チェスのキングを生成する")
        source.add_argument("--solid", choices=SOLIDS, help="基本立体を生成")
        parser.add_argument("--size", type=int, help="3Dの最長寸法 (8～999 mm、既定400)")
        parser.add_argument("--detail", type=int, help="基本立体の円の分割数 (8～64、既定24)")
        parser.add_argument("--edges", choices=MODES, help="モデルから抽出する辺 (既定outline)")
        parser.add_argument("--angle", type=float, help="折れ目の角度 (0～180度、既定35)")
        parser.add_argument("--view", choices=VIEWS, help="外周を抽出する方向 (既定iso)")
    formats = {None: "FBX・STL・SVG", 2: "SVG", 3: "STL"}
    source.add_argument("--convert", type=Path, metavar="FILE", help=formats[fixed]+"を変換")
    parser.add_argument("--tolerance", type=float, help="許容誤差 (3Dはmm、SVGは999グリッド単位)")
    parser.add_argument("-o", "--output", type=Path, help="新規の .txt、複数ページには .zip")
    parser.add_argument("--preview", type=Path, metavar="NEW.svg", help="整数化済みの筆跡を新規SVGで確認")
    parser.add_argument("--fit", type=Path, metavar="NEW.txt", help="検査時に必要なら中間点を減らし別名で保存")
    parser.add_argument("--max-error", type=float, help="--fit の最大許容誤差 (0～3、既定2)")
    return parser


def _generate(args):
    size = 400 if args.size is None else args.size
    if args.solid:
        from .solids import solid
        return [solid(args.solid, size=size, detail=24 if args.detail is None else args.detail)]
    if args.king3d:
        from .spatial import chess_king
        return [chess_king()]
    if args.convert:
        suffix = args.convert.suffix.lower()
        if suffix == ".svg":
            from .svg_import import read_svg
            return [read_svg(args.convert, tolerance=1.5 if args.tolerance is None else args.tolerance)]
        if suffix == ".stl":
            from .stl import read_stl
            vertices = read_stl(args.convert)
        else:
            from .modelio import read_model
            vertices = read_model(args.convert)
        from .outlines import mesh_outline
        return [mesh_outline(*vertices, size=size, mode=args.edges or "outline",
                             view=args.view or "iso", angle=35 if args.angle is None else args.angle,
                             tolerance=.75 if args.tolerance is None else args.tolerance)]
    if args.flow:
        from .layout import flowchart
        return [flowchart(args.flow)]
    from . import text_pages
    value = args.text
    if args.input is not None:
        if args.input == "-":
            raw = sys.stdin.buffer.read(16389)
        else:
            with Path(args.input).open("rb") as stream:
                raw = stream.read(16389)
        if len(raw) > 16388:
            raise DrawingError("入力は一度に4,096文字までです。")
        value = raw.decode("utf-8-sig")
    return text_pages(value)


def main(fixed=None):
    parser = _parser(fixed)
    args = parser.parse_args()
    allowed = {None: (".stl", ".fbx", ".svg"), 2: (".svg",), 3: (".stl",)}
    if args.convert and args.convert.suffix.lower() not in allowed[fixed]:
        parser.error("入力形式を確認してください。対応形式は " + ", ".join(allowed[fixed]))
    mesh = args.convert is not None and args.convert.suffix.lower() in (".stl", ".fbx")
    if args.detail is not None and args.solid is None:
        parser.error("--detail は基本立体の場合に指定してください。")
    if args.size is not None and not (args.solid or mesh):
        parser.error("--size は基本立体・3Dモデルの場合に指定してください。")
    if any(v is not None for v in (args.edges, args.angle, args.view)) and not mesh:
        parser.error("--edges、--angle、--view は3Dモデルの場合に指定してください。")
    if args.tolerance is not None and args.convert is None:
        parser.error("--tolerance は --convert と一緒に指定してください。")
    if args.max_error is not None and args.fit is None:
        parser.error("--max-error は --fit と一緒に指定してください。")
    if args.fit and not args.check:
        parser.error("--fit には検査するファイルが必要です。")
    if args.check and args.output:
        parser.error("検査用TXTを上書きしません。別名保存には --fit を使ってください。")
    try:
        if args.check:
            check_file(args.check, dimension=fixed, preview=args.preview, fit_path=args.fit,
                       max_error=2 if args.max_error is None else args.max_error)
            return
        no_source = all(v is None for v in (args.input, args.text, args.flow, args.convert, args.solid))
        if args.gui or args.studio or (no_source and not args.king3d):
            if args.output or args.preview or fixed:
                parser.error("文字・立体名・変換元などを指定してください。")
            from .studio import main as open_studio
            open_studio(text_first=args.gui)
            return
        pages = _generate(args)
        for page in pages:
            decode(page.data.encode("ascii"), fixed).for_paste()
        if args.preview:
            if len(pages) != 1:
                parser.error("複数ページのプレビューは保存した各ページを個別に検査してください。")
            new_file(args.preview, ".svg")
        if args.output:
            if args.output.exists() or args.output.is_symlink():
                parser.error("出力先が既に存在します。新しい名前を指定してください。")
            save_pages(pages, args.output, kanjivg=not (args.convert or args.solid or args.king3d))
        elif len(pages) == 1:
            sys.stdout.buffer.write(pages[0].data.encode("ascii"))
        else:
            raise DrawingError(f"全{len(pages)}ページです。-o 出力.zip で全ページを保存してください。")
        if args.preview:
            write_new(args.preview, preview_svg(pages[0]))
    except (DrawingError, OSError, UnicodeError) as exc:
        parser.exit(2, f"FAIL: {exc}\n")


if __name__ == "__main__":
    main()
