# 配布 ZIP の再作成 · Release builds

Python 3.10 以降と fontTools 4.59.0 を使います。配布先への送信やアカウントへの接続は行いません。コマンドはリポジトリのルートで実行してください。

## ソースとスキルの同期

`traildraw/` が共通の実装です。GitHub から単体のスキルを取得した場合も動くよう、各 `skills/*/scripts/` と `skills/*/LICENSE` には必要なファイルを複製しています。スキルの説明、`agents/openai.yaml`、参考資料は各スキル側で編集します。ランタイムやルートのライセンスを変更したら、`python tools/portable/sync_skills.py` で複製を更新します。

```sh
python -m pip install fonttools==4.59.0
python -B -X utf8 tools/portable/sync_skills.py --check
python -B -X utf8 -m unittest discover -s tests/portable
```

日本語辞書は通常再生成する必要がありません。必要な場合のみ [KanjiVG の固定版](https://github.com/KanjiVG/kanjivg/tree/9d7220dfca09107dca2e0b0e45f90f696185e3c3) の ZIP を用意し、`python -B -X utf8 traildraw/build_font.py PATH_TO_ARCHIVE` で再生成します。ビルダーは元 ZIP の SHA-256 を検査し、標準字形の筆画を折れ線にして JSON Lines に保存します。各行は `[十進コードポイント, 筆の配列]` です。再生成後はスキルを同期し、辞書のハッシュを検査してください。[第三者表示](../../traildraw/NOTICE.md)

## Windows x64 版

利用者がコンパイラなしで FBX を扱える版です。[ufbx の固定ソース](../../traildraw/fbx/README.md) の3ファイルを、例えば `.local/ufbx` に用意し、Visual Studio の x64 Native Tools Command Prompt から実行します。

```sh
python -B -X utf8 tools/portable/package.py --output .local/portable/dist --with-win64-fbx .local/ufbx
python -B -X utf8 tools/portable/package.py --output .local/portable/dist --with-win64-fbx .local/ufbx --check
python -B -X utf8 tools/portable/verify.py .local/portable/dist --require-win64-fbx --gui
```

`--with-win64-fbx` は固定ソースを照合してから一時フォルダーで C アダプターをビルドし、Studio ZIP だけに含めます。リポジトリ内の既存の実行ファイルは参照しません。MSVC のバージョンや Python・zlib が異なる場合はビルド結果のハッシュが変わることがあります。

## 読取器を含まない版

以下は C コンパイラ不要です。FBX 読取器は利用者側で別途ビルドできます。

```sh
python -B -X utf8 tools/portable/package.py --output .local/portable/source-dist
python -B -X utf8 tools/portable/package.py --output .local/portable/source-dist --check
python -B -X utf8 tools/portable/verify.py .local/portable/source-dist
```

## C# 解析器との比較（任意）

信頼できるワールドの `TrailInput.cs` と Windows の .NET Framework C# コンパイラが手元にある場合、`python -B -X utf8 tests/portable/compare_parser.py PATH_TO_TRAILINPUT_CS` で実装の構文判定を比較できます。指定した C# をコンパイル・実行するため、出所を確認したファイルだけを使います。UdonSharp の基底型と同期属性だけを代用し、公開作例、日本語、立体、点数上限と決まった乱数で変形した命令列を両方へ渡します。受理した筆と全座標、拒否の一致、1,783行目の `Missing final U` を調べます。入力欄に依存する16,000文字の判定は Python 側の別テストで扱います。

## 出力と判定

- `manus-vi-2d.zip`、`manus-vi-3d.zip` は各スキルを1フォルダーずつ収録します。
- `manus-vi-studio.zip` は GUI、CLI、作例、筆画辞書、SVG 読み込み用の純 Python モジュール、ライセンスを含みます。
- `manus-vi-plugin.zip` は [Agent Plugins 形式](plugin.md) のルートマニフェスト、アイコン、両スキルとライセンスを含みます。
- `SHA256SUMS` は上記4ファイルの照合用です。同一フォルダーでビルドするとこれらの名前のファイルを更新します。`--check` は出力を更新せず、再作成したバイト列と比較します。

`verify.py` は**自分で作成した配布物**を検査します。ZIP ハッシュとエントリー名を照合し、一時フォルダーに展開して各ツールを実行します。Python の `-I -S -B` で作業場所や環境の追加パッケージに依存しない経路を試します。`--gui` は Tk を非表示で起動し、回転、文字の改ページ、ファイル読込、保存、無効な入力を検査します。コピーは模擬動作です。実際の VRChat への貼り付け・同期確認は含みません。

The release builder uses explicit source lists, checks the pinned SVG dependency and verifies synchronized skill copies. The optional Windows adapter is compiled from verified source bytes. Run the build a second time with `--check` to compare all four archives and their checksums, then run the clean-extraction verifier. No publication occurs.
