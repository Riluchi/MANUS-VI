"""Extract and execute locally built release kits with isolated Python, without site-packages."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tempfile
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from sync_skills import ROOT, SKILLS


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def invoke(work, script, *args, expect=0):
    result = subprocess.run([sys.executable, "-I", "-S", "-B", "-X", "utf8", str(script), *map(str, args)],
                            cwd=work, capture_output=True, timeout=60, encoding="utf8")
    require(result.returncode == expect, f"{script.name} {args}: {result.stderr or result.stdout}")
    return result.stdout if not expect else result.stderr


def extract(archive, destination):
    with ZipFile(archive) as bundle:
        names = set()
        for entry in bundle.infolist():
            path = PurePosixPath(entry.filename)
            require(not path.is_absolute() and ".." not in path.parts and "\\" not in entry.filename
                    and ":" not in entry.filename and entry.filename == str(path)
                    and len(path.parts) <= 20, f"Unexpected archive path: {path}")
            require(entry.filename.lower() not in names, f"Duplicate path: {path}")
            require((entry.external_attr >> 16) == 0o100644, f"Expected regular file: {path}")
            names.add(entry.filename.lower())
        bundle.extractall(destination)


def assert_preview(path, views):
    root = ET.parse(path).getroot()
    require(len(root.findall(".//{*}polyline")) >= views, f"Empty preview: {path.name}")
    require(len(root.findall(".//{*}g")) == views, f"Wrong projection count: {path.name}")


def verify_skill(directory, work, dim):
    script = directory / "scripts/pen.py"
    doc = (directory / "SKILL.md").read_text(encoding="utf8")
    require(f"\nname: {directory.name}\n" in doc, f"Invalid skill name: {directory.name}")
    require((directory / "LICENSE").is_file(), "Missing code license")
    args = ("--text", "夜の港") if dim == 2 else ("--solid", "torus", "--size", "360", "--detail", "32")
    name = work / f"{dim}d.txt"
    preview = name.with_suffix(".svg")
    invoke(work, script, *args, "-o", name)
    result = invoke(work, script, name, "--preview", preview)
    require(f"PASTE BUDGET OK {dim}D" in result, "Missing skill preflight result")
    require(sha256(name.read_bytes()).hexdigest() in result, "Wrong file digest")
    assert_preview(preview, 1 if dim == 2 else 4)
    other = work / f"wrong-{dim}.txt"
    other.write_bytes(b"D 0 0 0\nM 1 1 1\nU\n" if dim == 2 else b"D 0 0\nM 1 1\nU\n")
    require("Line 1:" in invoke(work, script, other, expect=2), "Mixed dimensions not rejected")
    recipe = (directory / "references/drawing.md").read_text(encoding="utf8")
    code = re.search(r"\x60{3}python\n(.*?)\n\x60{3}", recipe, re.S).group(1)
    sample = work/f"sample-{dim}.py"
    sample.write_text(code, encoding="utf8")
    invoke(work, sample, script.parent)
    expected = work / ("night.txt" if dim == 2 else "canopy.txt")
    require(f"PASTE BUDGET OK {dim}D" in invoke(work, script, expected), "Recipe failed")
    if dim == 3:
        invoke(work, script, "--convert", work/"shape.stl", "-o", work/"mesh.txt")
        require("3D strokes=6 points=12" in invoke(work, script, work/"mesh.txt"), "STL failed")


def verify_manifest(plugin):
    manifest = json.loads((plugin / "plugin.json").read_text(encoding="utf8"))
    require(manifest["$schema"] == "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
            "Unexpected Agent Plugins schema")
    require(manifest["name"] == "manus-vi" and "id" not in manifest, "Unexpected plugin identity")
    require({p.name for p in (plugin / "skills").iterdir()} == set(SKILLS), "Unexpected skills")
    interface = manifest["extensions"]["com.openai"]["interface"]
    for key, limit in (("displayName", 30), ("shortDescription", 30), ("longDescription", 4000),
                       ("developerName", 80)):
        require(0 < len(interface[key]) <= limit, f"Invalid listing field: {key}")
    require(len(interface["defaultPrompt"]) <= 3 and
            all(0 < len(p) <= 128 for p in interface["defaultPrompt"]), "Invalid starter prompt")
    for key in ("logo", "composerIcon"):
        path = interface[key]
        require(path.startswith("./") and ".." not in path, f"Unexpected icon path: {key}")
        width, height = map(float, ET.parse(plugin / path).getroot().get("viewBox").split()[-2:])
        require(width == height and width >= 48, "Icon must be square and at least 48 px")


def verify_studio(studio, work, require_reader, gui):
    script = studio / "Studio.pyw"
    for name in ("Owl", "Sail", "King", "DemonCore", "Snow", "Orbit"):
        output = work / (name + ".svg")
        report = invoke(work, script, "--check", studio/f"examples/{name}.txt", "--preview", output)
        require("PASTE BUDGET OK" in report, f"Failed example {name}")
        assert_preview(output, 4 if name in ("King", "Orbit") else 1)
    for title, args in (("text", ["海辺の朝"]), ("flow", ["--flow", "受付", "予約", "入場"]),
                        ("solid", ["--solid", "sphere"]), ("king", ["--king3d"])):
        output = work/(title+"-drawing.txt")
        invoke(work, script, *args, "-o", output)
        require("PASTE BUDGET OK" in invoke(work, script, "--check", output), f"Failed {title}")
    reader = studio / "traildraw/fbx/ufbx-read-win64.exe"
    if require_reader:
        require(os.name == "nt" and reader.is_file(), "Windows x64 Studio reader required")
    examples = ["curves.svg", "tetrahedron-ascii.stl"]
    if reader.is_file() and os.name == "nt":
        examples.append("house-ascii.fbx")
    for name in examples:
        output = work / (name + ".txt")
        invoke(work, script, "--convert", studio / "traildraw/examples" / name, "-o", output)
        require("PASTE BUDGET OK" in invoke(work, script, "--check", output), f"Failed import {name}")
    print("OK Studio · TXT text flow solids previews " + " ".join(examples))
    if gui:
        probe = ROOT / "tests/portable/gui_probe.py"
        print(invoke(work, probe, studio).strip())


def verify(directory, require_reader, gui):
    expected = {f"{name}.zip" for name in (*SKILLS, "manus-vi-plugin", "manus-vi-studio")}
    checksums = (directory / "SHA256SUMS").read_text(encoding="ascii").splitlines()
    require(len(checksums) == len(expected), "Unexpected checksum count")
    for entry in checksums:
        digest, name = entry.split("  ")
        require(name in expected, f"Unknown or duplicate release: {name}")
        expected.remove(name)
        require(sha256((directory / name).read_bytes()).hexdigest() == digest, f"Hash mismatch: {name}")
    with tempfile.TemporaryDirectory(prefix="MANUS VI 検査 ") as tmp:
        root = Path(tmp)
        extract(directory / "manus-vi-studio.zip", root)
        studio = root / "manus-vi-studio"
        for name in SKILLS:
            extract(directory / f"{name}.zip", root / "standalone")
        extract(directory / "manus-vi-plugin.zip", root / "plugin")
        verify_manifest(root / "plugin")
        for folder, source in (("standalone", root / "standalone"), ("plugin", root / "plugin/skills")):
            work = root / f"{folder} results"
            work.mkdir()
            (work/"shape.stl").write_bytes((studio / "traildraw/examples/tetrahedron-ascii.stl").read_bytes())
            for dim, skill in enumerate(SKILLS, 2):
                verify_skill(source/skill, work, dim)
            print(f"OK {folder} · 2D/3D recipes, text/solid/STL generation, checks, previews")
        work = root / "Studio results"
        work.mkdir()
        verify_studio(studio, work, require_reader, gui)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="built release folder with SHA256SUMS")
    parser.add_argument("--require-win64-fbx", action="store_true", help="require the compiled reader and test FBX")
    parser.add_argument("--gui", action="store_true", help="exercise Tk without clipboard writes")
    args = parser.parse_args()
    verify(args.directory, args.require_win64_fbx, args.gui)
