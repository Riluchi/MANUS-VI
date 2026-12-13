"""Build deterministic example and optional event archives from public files only."""
import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://github.com/Riluchi/MANUS-VI"
WORKS = ("Sail", "Owl", "DemonCore", "Snow", "King", "Orbit")
LESSONS = ("star-atlas-cat", "sightseeing-balloon")


def read(relative):
    path = ROOT / relative
    if not path.is_file() or path.is_symlink():
        raise ValueError(relative)
    return path.read_bytes()


def examples():
    text = """# MANUS-VI · 8 works / 作品集

作者 Riluchi · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/
https://github.com/Riluchi/MANUS-VI/tree/main/examples

作品名、作者名、上記の出典とライセンス、変更の有無を作品の説明欄などに記載してください。
Credit the artist and the work, link the source and license, and indicate changes.

[Web Studio](https://riluchi.github.io/MANUS-VI/) の「読込」でTXTを開きます。
ワールド用にコピーし、Take pen → モード選択 → 入力 → Run text。3Dは先に始点を置きます。
Import a TXT in Studio. In a compatible world, take the pen, select the mode, place
the 3D origin if needed, paste the commands and press Run text.

|2D board|3D origin|
|---|---|
|100001 Sail|300001 King|
|100002 Owl|300002 Orbit|
|100003 DemonCore|sightseeing-balloon|
|100004 Snow||
|star-atlas-cat||

番号のない追加作例はTXTで試します。気球の籠が隠れないよう始点を台より30cm以上高く置いてください。
Use TXT for the two unnumbered works. Lift the balloon origin above the stand.
The prompts folder contains instructions for an AI of your choice.
"""
    files = {"README.md": text.encode("utf8"), "LICENSE": read("LICENSE"),
             "examples/LICENSE.md": read("examples/LICENSE.md")}
    for name in WORKS:
        file = f"examples/{name}.txt"
        files[file] = read(file)
    for name in LESSONS:
        for ext in ("txt", "png"):
            file = f"examples/atelier/{name}.{ext}"
            files[file] = read(file)
    for mode in ("2d", "3d"):
        for lang in ("ja", "en"):
            file = f"prompts/{mode}-{lang}.txt"
            files[file] = read(file)
    return files


def event():
    # The server imports the same local engine as the hosted browser program.
    # Select files by name instead of recursively packaging a development tree.
    assets = ["LICENSE", "examples/LICENSE.md", "traildraw/KanjiVG-LICENSE.txt",
              "web/catalog.mjs", "web/codes.txt", "tools/relay/guest.mjs",
              "tools/relay/server.mjs", "tools/relay/catalog.mjs"]
    assets.extend("web/engine/" + name + ".mjs" for name in (
        "common", "glyphs", "grid", "index", "language", "pen", "shapes",
        "simplify", "svg", "svg-path", "svg-values", "svg-xml", "text"))
    assets.extend("dist/site/" + name for name in
                  ("index.html", "mark.svg", "app.mjs", "studio.css", "codes.txt"))
    files = {name: read(name) for name in assets}
    if files["web/codes.txt"] != files["dist/site/codes.txt"]:
        raise ValueError("Rebuild the studio with npm run offline")
    if b"manus:ink" not in files["dist/site/app.mjs"]:
        raise ValueError("Stale browser program")
    text = f"""# MANUS-VI · 主催者用 / Event host

Node.js 22+ が必要です。展開後、ここで次のコマンドを実行します。npm install は不要です。
Extract the ZIP. From this directory run the following command with Node.js 22 or later.

```sh
node tools/relay/server.mjs
```

コンソールで invite と入力すると10分間有効な1回券が発行されます。
同じPCから試せます。投稿は一覧に10分間公開され、だれでも全内容を取得できます。
個人情報を含めないでください。サーバーを閉じるには quit と入力します。
スマホで参加する場合は専用のHTTPS配信先と、対応ワールド側のURL設定が必要です。

Type invite for a one-use guest link that expires in ten minutes. Drawings are
public for ten minutes, even without knowing a code. No private information.
Type quit to stop. A dedicated HTTPS host and world configuration are needed
for remote guests. Read the full guide before sharing access.

[主催者ガイド / Hosting guide]({BASE}/blob/main/docs/relay.md)

Original code © 2026 Riluchi · [MIT](LICENSE). Sample drawings [CC BY 4.0](examples/LICENSE.md).
[KanjiVG](https://kanjivg.tagaini.net/) © 2009–2026 Ulrich Apel. Converted, simplified,
quantized stroke data in the bundled browser client and web/engine/glyphs.mjs is
licensed under [CC BY-SA 3.0](traildraw/KanjiVG-LICENSE.txt).
"""
    files["README.md"] = text.encode("utf8")
    return files


def pack(path, files, check):
    data = BytesIO()
    with zipfile.ZipFile(data, "w") as output:
        for filename, content in sorted(files.items()):
            info = zipfile.ZipInfo(path.stem + "/" + filename, (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            output.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    binary = data.getvalue()
    if check:
        if path.read_bytes() != binary:
            raise ValueError("Archive mismatch: " + str(path))
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(binary)
    print(f"{sha256(binary).hexdigest()}  {path.name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    pack(args.output / "manus-vi-examples.zip", examples(), args.check)
    pack(args.output / "manus-vi-event.zip", event(), args.check)
