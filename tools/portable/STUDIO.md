# MANUS-VI Drawing Studio

手元の文字やモデルを、VRChat の MANUS-VI 対応ワールドで使えるペンの筆跡に変換します。基本機能はオフラインで動きます。日本語辞書と SVG 変換用の Python モジュールは同梱しています。

## 最初の1枚

1. ZIP 全体を展開し、Python 3.10 以降と Tcl/Tk を用意します。Windows では `OpenStudio.cmd` を開きます。ほかの環境では展開したフォルダーで `python -X utf8 -I -S -B Studio.pyw --studio` を実行します。
2. 「ファイル変換」から `examples/Owl.txt` を開きます。3D を試すときは `examples/King.txt` を選び、プレビューをドラッグして回します。橙色の点が原点です。「文字」では短い日本語、「基本立体」では寸法を指定できます。
3. プレビューと筆数・点数・CRLF 文字数を確認し、「描画データをコピー」を押します。文字はページ単位でコピーできます。
4. ワールドで **Take pen** を押し、**2D board** または **3D origin** を選びます。3D では原点を置きます。入力欄を選択し **Ctrl+A → Backspace → Ctrl+V → Run text**。複数ページは1枚ずつ入れ替えます。使い終わったら **Return pen** で返します。

別のソフトで作った図は「ファイル変換」の作例から始めると、対応する線の意味が分かります。SVG の塗りは輪郭線、線は中心線になります。文字・マスク・破線は取り込み前にパスへ展開してください。STL は右手系 Z 上向きを想定します。FBX は Windows x64 用の `traildraw/fbx/ufbx-read-win64.exe` が同梱された版ならそのまま使えます。ほかの版では[ビルド手順](../../traildraw/fbx/README.md)を参照してください。

## English quick start

Extract the whole ZIP. With Python 3.10+ and Tk, launch `OpenStudio.cmd` on Windows or run the first command below. Choose solids, a local TXT/SVG/STL/FBX file or text. The Windows x64 release can include a compiled FBX reader. Other builds need the [optional adapter](../../traildraw/fbx/README.md). Drag 3D previews to rotate. Copy one drawing, press **Take pen**, select the matching board or movable 3D origin, clear the text field, paste and select **Run text**. Use **Return pen** when finished. Static checks cannot verify live playback or synchronization.

```sh
python -X utf8 -I -S -B Studio.pyw --studio
python -X utf8 -I -S -B Studio.pyw "海辺の朝" -o title.txt
python -X utf8 -I -S -B Studio.pyw --check title.txt --preview title.svg
python -X utf8 -I -S -B Studio.pyw --flow Start Review End -o flow.txt
python -X utf8 -I -S -B Studio.pyw --solid sphere --size 300 -o ball.txt
python -X utf8 -I -S -B Studio.pyw --convert traildraw/examples/curves.svg -o sail-lines.txt
python -X utf8 -I -S -B Studio.pyw --convert traildraw/examples/tetrahedron-ascii.stl -o tetra.txt
python -X utf8 -I -S -B Studio.pyw --convert traildraw/examples/house-ascii.fbx -o house.txt
```

Use fresh output names. For long UTF-8 text use `--input message.txt -o pages.zip`. Each page is independent. The checker counts CRLF including the final newline. For a complete file above 16,000 characters, `--check large.txt --fit small.txt --preview small.svg` tries to simplify intermediate points. Review the result. If the final U is missing, recover the original bytes before simplifying.

## Credits

[Original code](../../LICENSE) · [Example artwork](../../examples/LICENSE.md) · [KanjiVG, fontTools and ufbx](../../traildraw/NOTICE.md). Include the KanjiVG credit in the description of work using its glyphs. Do not add non-command text to the drawing.
