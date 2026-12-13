"""Rebuild the FBX-only helper from an already downloaded, pinned ufbx checkout."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


FILES = {
    "ufbx.c": "4a956c26a708e40d82ecb0aeaee54da709d5ba7c144c9642174970059bda7e1d",
    "ufbx.h": "f787be529af577efc04f3e3e735844a08556718dbb613d1211c2b313d72895dc",
    "LICENSE": "0dd48ebadf52273c736256325c8f078c03c8bb4facee22a4122de0ad3f615391",
}


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("ufbx_sources", type=Path)
    here = Path(__file__).resolve().parent
    args.add_argument("--output-dir", type=Path, default=here)
    options = args.parse_args()
    source, dest = options.ufbx_sources, options.output_dir
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest) as tmp:
        folder = Path(tmp)
        for name, expected in FILES.items():
            data = (source / name).read_bytes()
            if hashlib.sha256(data).hexdigest() != expected:
                args.exit(1, f"{name}: expected the pinned v0.23.1 source bytes.\n")
            (folder / name).write_bytes(data)
        adapter = (here / "reader.c").read_bytes().replace(b"\r\n", b"\n")
        (folder / "reader.c").write_bytes(adapter)
        if sys.platform == "win32":
            output = "ufbx-read-win64.exe"
            command = ["cl", "/nologo", "/O2", "/MT", "/Brepro", "/std:c11", "/DNDEBUG", "/DUFBX_NO_STDIO",
                       "/D_CRT_SECURE_NO_WARNINGS", "reader.c", "ufbx.c", "/Fe:" + output,
                       "/link", "/Brepro", "/MACHINE:X64"]
        else:
            output = "ufbx-read"
            command = ["cc", "-O2", "-std=c11", "-DNDEBUG", "-DUFBX_NO_STDIO", "reader.c", "ufbx.c",
                       "-lm", "-o", output]
        subprocess.run(command, cwd=folder, check=True)
        shutil.copy2(folder / output, dest / output)
    print(output, hashlib.sha256((dest / output).read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
