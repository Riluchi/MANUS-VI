# MANUS-VI Creator

Unityの通常版に、Editor専用のZIP書き出し機能を追加します。導入には [Releases の Creator 版](https://github.com/Riluchi/MANUS-VI/releases/latest/download/MANUS-VI-Creator.unitypackage)を使ってください。[ワールド作者向けの導入手順](../../docs/world.md)

このソースフォルダーには追加のC#、説明書、対応するUnityメタファイルを収録しています。バイナリの `manus-vi-studio.zip.bytes` は配布時に組み込みます。ソースから使う場合は通常版の [Assets](../Assets/) にこの配下のAssetsを重ね、同じリリースの `manus-vi-studio.zip` を `Assets/ManusVI/Editor/manus-vi-studio.zip.bytes` として置いてからUnityで開きます。説明書内の相対パスはUnityへ統合後のものです。

## 内容を照合する

同じバージョンの通常版、Drawing Studio、制作者版の3ファイルを用意します。リポジトリのルートで実行してください。

```sh
python tools/check_station.py MANUS-VI.unitypackage
python tools/creator.py MANUS-VI.unitypackage manus-vi-studio.zip --check MANUS-VI-Creator.unitypackage
```

通常版のアセット本体とメタデータ、Udonプログラムの参照、制作者版の追加分を検査します。Unityのコンパイラー出力を含む配布物全体の検査には同じリリースの `SHA256SUMS` を併用してください。`--check` を `--output` に置き換えると未使用のファイル名で制作者版を作成できます。別のビルドのZIPを組み込む際は `StudioExporter.cs` で照合するSHA-256も更新してください。

The optional Creator package exports a verified Studio ZIP to a chosen folder without launching it or replacing an existing file. There are no runtime additions. The binary payload comes from the same release's Studio ZIP.
