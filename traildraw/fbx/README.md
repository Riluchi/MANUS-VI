# FBX reader · 読取器

Windows x64 版の配布 ZIP でこのフォルダーに `ufbx-read-win64.exe` があればビルドは不要です。ソースから使う場合は、以下の手順で読取器を一度作ります。STL は Python 標準機能で読めます。

## Build from pinned sources

Use [ufbx v0.23.1 at the pinned commit](https://github.com/ufbx/ufbx/tree/26a482ae66871d7de36eb722aa060bce95bce274). Place the original bytes of `ufbx.c`, `ufbx.h` and `LICENSE` together in a local folder. Disable Git newline conversion for those files. The builder checks SHA-256 before compilation. The reader uses the [MIT alternative](ufbx-LICENSE.txt).

From the Studio or repository root, open an x64 Native Tools Command Prompt for Visual Studio with C++ tools, or use a C11 compiler named `cc` on Linux/macOS.

```sh
python -X utf8 traildraw/fbx/build_reader.py PATH_TO_UFBX
python -X utf8 -m traildraw --convert traildraw/examples/house-ascii.fbx -o house.txt
```

The builder writes `ufbx-read-win64.exe` or `ufbx-read` next to `reader.c`. The Python runtime passes the model bytes to the helper over stdin, waits at most 30 seconds, and accepts only the expected bounded geometry stream. The helper is built without file loading. No external textures or embedded media are needed.

## 変換対象

- ASCII / Binary FBX のスタティックメッシュ、2頂点の面、Line ジオメトリ。親階層と各インスタンスの変換を適用し、左手系・Y 上向きへ変換します。アニメーションや材質は出力しません。
- STL は ASCII / Binary に対応し、右手系 Z 上向きを仮定します。座標軸は X、Z、Y の順でペンへ渡します。
- 32 MiB、20万頂点、20万面、60万インデックスまで。変換後の筆数・点数・文字数にはさらに MANUS-VI の上限があります。細かいモデルは大きな形を残して先に簡略化してください。
