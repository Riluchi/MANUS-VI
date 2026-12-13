"""Build release archives from explicit, local source lists. Nothing is uploaded."""
import argparse
from hashlib import sha256
from importlib.metadata import distribution, PackageNotFoundError
from io import BytesIO
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from sync_skills import COMMON, DOCS, GLYPHS, LIB, PLANAR, ROOT, SKILLS, SPATIAL, generated, normalized, sync


HERE = Path(__file__).resolve().parent
EXAMPLES = ("Owl.txt", "Sail.txt", "King.txt", "DemonCore.txt", "Snow.txt", "Orbit.txt", "LICENSE.md")
CONVERTER_EXAMPLES = ("curves.svg", "house-ascii.fbx", "tetrahedron-ascii.stl")
RUNTIME = COMMON + PLANAR + SPATIAL + ("__init__", "__main__", "convert", "gui", "modelio", "studio")
FBX = ("README.md", "reader.c", "build_reader.py", "ufbx-LICENSE.txt")
WIN_READER = "ufbx-read-win64.exe"

# Only the pure Python imports reachable from the SVG parser, including stdlib XML fallback.
FONTTOOLS_MODULES = (
    "__init__ misc/__init__ misc/etree misc/loggingTools misc/textTools misc/transform "
    "pens/__init__ pens/basePen pens/filterPen pens/pointPen pens/recordingPen "
    "pens/reverseContourPen pens/transformPen svgLib/__init__ svgLib/path/__init__ "
    "svgLib/path/arc svgLib/path/parser svgLib/path/shapes"
).split()
FONTTOOLS_FINGERPRINT = "6080d330a207f96ac1e9f5e1a5ebbcacd9a98ad89687fe4c9d4ee7683b17f214"


def svg_dependencies():
    installed = distribution("fonttools")
    if installed.version != "4.59.0":
        raise ValueError(f"Install fonttools==4.59.0 for packaging, found {installed.version}")
    files = {f"fontTools/{mod}.py": normalized(installed.locate_file(f"fontTools/{mod}.py"))
             for mod in FONTTOOLS_MODULES}
    for name in ("LICENSE", "LICENSE.external"):
        entry = next((f for f in installed.files if str(f).endswith(f".dist-info/licenses/{name}")), None)
        if entry is None:
            raise ValueError(f"Expected fontTools license missing: {name}")
        files[f"licenses/fontTools-{name}.txt"] = normalized(installed.locate_file(entry))
    fingerprint = sha256()
    for name, data in sorted(files.items()):
        fingerprint.update(name.encode("ascii") + b"\0" + sha256(data).digest())
    if fingerprint.hexdigest() != FONTTOOLS_FINGERPRINT:
        raise ValueError(f"fontTools source or license fingerprint differs: {fingerprint.hexdigest()}")
    return files


def win_reader(ufbx):
    """Compile in a fresh folder. Never package an existing executable from the working tree."""
    if sys.platform != "win32":
        raise ValueError("--with-win64-fbx requires the Windows x64 MSVC developer environment")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, "-I", "-S", "-B", str(LIB / "fbx/build_reader.py"),
                        str(ufbx.resolve()), "--output-dir", tmp], check=True)
        return (Path(tmp) / WIN_READER).read_bytes()


def studio_files(ufbx):
    files = svg_dependencies()
    files["LICENSE"] = normalized(ROOT / "LICENSE")
    # The source guide sits two levels below its links, the packaged guide at the root.
    files["README.md"] = normalized(HERE / "STUDIO.md").replace(b"](../../", b"](")
    files["Studio.pyw"] = normalized(HERE / "Studio.pyw")
    files["OpenStudio.cmd"] = normalized(HERE / "OpenStudio.cmd").replace(b"\n", b"\r\n")
    for mod in RUNTIME:
        files[f"traildraw/{mod}.py"] = normalized(LIB / f"{mod}.py")
    for name in GLYPHS + ("NOTICE.md",):
        files[f"traildraw/{name}"] = normalized(LIB / name)
    for name in FBX:
        files[f"traildraw/fbx/{name}"] = normalized(LIB / "fbx" / name)
    for name in CONVERTER_EXAMPLES:
        files[f"traildraw/examples/{name}"] = normalized(LIB / "examples" / name)
    for name in EXAMPLES:
        files[f"examples/{name}"] = normalized(ROOT / "examples" / name)
    if ufbx:
        files[f"traildraw/fbx/{WIN_READER}"] = win_reader(ufbx)
    return files


def skill_files(skill):
    base = ROOT / "skills" / skill
    files = {f"{skill}/{name}": normalized(base / name) for name in DOCS}
    files.update({f"{skill}/{name}": data for name, data in generated(skill)})
    return files


def plugin_files(skills):
    files = {name: normalized(ROOT / "plugin" / name) for name in ("plugin.json", "assets/mark.svg")}
    files["LICENSE"] = normalized(ROOT / "LICENSE")
    for content in skills.values():
        files.update({f"skills/{name}": data for name, data in content.items()})
    interface = json.loads(files["plugin.json"])["extensions"]["com.openai"]["interface"]
    for key in ("logo", "composerIcon"):
        if not interface[key].startswith("./") or interface[key][2:] not in files:
            raise ValueError(f"Missing plugin asset: {key}")
    return files


def archive(files):
    output = BytesIO()
    with ZipFile(output, mode="w") as bundle:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    return output.getvalue()


def build(ufbx):
    sync(check=True)
    kits = {name: skill_files(name) for name in SKILLS}
    files = {f"{name}.zip": archive(content) for name, content in kits.items()}
    files["manus-vi-plugin.zip"] = archive(plugin_files(kits))
    studio = studio_files(ufbx)
    files["manus-vi-studio.zip"] = archive({f"manus-vi-studio/{name}": data for name, data in studio.items()})
    files["SHA256SUMS"] = "".join(f"{sha256(data).hexdigest()}  {name}\n"
                                  for name, data in sorted(files.items())).encode("ascii")
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True, help="release directory")
    parser.add_argument("--check", action="store_true", help="compare a fresh build without writing")
    parser.add_argument("--with-win64-fbx", type=Path, metavar="UFBX_DIR",
                        help="build the Windows x64 Studio reader from pinned source files")
    args = parser.parse_args()
    try:
        files = build(args.with_win64_fbx)
        if not args.check:
            args.output.mkdir(parents=True, exist_ok=True)
        for name, data in files.items():
            path = args.output / name
            if args.check:
                if not path.is_file() or data != path.read_bytes():
                    raise ValueError(f"Missing or different release artifact: {name}")
            else:
                with tempfile.NamedTemporaryFile(dir=args.output, delete=False) as out:
                    temp = Path(out.name)
                try:
                    temp.write_bytes(data)
                    temp.replace(path)
                finally:
                    temp.unlink(missing_ok=True)
        print(files["SHA256SUMS"].decode("ascii"), end="")
    except (OSError, ValueError, PackageNotFoundError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"Build failed: {exc}\n")


if __name__ == "__main__":
    main()
