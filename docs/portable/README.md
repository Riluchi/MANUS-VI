# 手元で描く · Drawing Studio と Codex スキル

[Web Studio](https://riluchi.github.io/MANUS-VI/) と同じワールド用の線画を、ローカルの Python から作れます。VRChat に貼るのは `D`、`M`、`U` の命令だけを収めた TXT です。Web Studio で `MODE 2D` や `MODE 3D` から始まる作図命令を使った場合は、Web 側で変換した TXT を選んでください。

| やりたいこと | [Releases](https://github.com/Riluchi/MANUS-VI/releases) で選ぶファイル | 開き方 |
|---|---|---|
| 手元で文字、SVG、STL、FBX を変換する | `manus-vi-studio.zip` | 全体を展開し、Windows で `OpenStudio.cmd` |
| AI と線画、文字、お題、図解を作る | `manus-vi-2d.zip` | 展開した `manus-vi-2d` フォルダーを Codex の skills に置く |
| AI と立体、ワイヤーフレームを作る | `manus-vi-3d.zip` | 同様に `manus-vi-3d` を設置 |
| 両スキルをまとめて検証する | `manus-vi-plugin.zip` | [プラグイン形式と検証手順](plugin.md) |

## まず1枚

Python 3.10 以降を使います。Studio の画面には Tcl/Tk も必要です。配布 ZIP の中にある [Studio の操作説明](../../tools/portable/STUDIO.md) は、全体を展開したフォルダーを基準に書いてあります。

1. 「ファイル変換」で [Owl.txt](../../examples/Owl.txt) を開きます。**2D・231筆・1,393点・CRLF 15,971文字** と表示されることを確認します。
2. 「描画データをコピー」を押します。ワールドで **Take pen → 2D board** を選びます。
3. 入力欄をクリックし、**Ctrl+A → Backspace → Ctrl+V → Run text** で再生します。作品名のボタンは組み込み見本用です。終了時に **Return pen** で返します。
4. 3D の [King.txt](../../examples/King.txt) は **3D origin** を選び、原点を置いてから再生します。Studio ではドラッグで回転できます。橙色の点が最初の筆の始点です。

## Codex で使う

Codex に次のように依頼します。必要な方だけでも使えます。2D の日本語辞書は同梱されています。スキルから SVG を**読み込む**場合に限り、別途 `fonttools==4.59.0` が必要です。SVG プレビューの**出力**はどちらのスキルも標準ライブラリで動きます。

```text
$skill-installer で Riluchi/MANUS-VI の skills/manus-vi-2d と skills/manus-vi-3d をインストールしてください。
```

手動導入では、個別 ZIP のフォルダーを [公式の個人用スキル置き場](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) の `$HOME/.agents/skills/` に置きます。プロジェクト専用ならリポジトリの `.agents/skills/` を選べます。`skills/manus-vi-2d/SKILL.md` または `skills/manus-vi-3d/SKILL.md` の位置を確認してください。既存の同名フォルダーに混ぜず、更新時は手元の変更を退避してから入れ替えます。

```text
$manus-vi-2d 夜の港を線画クイズにして。答えを伏せ、貼り付け用の01.txtだけ渡して。
$manus-vi-3d 直径350 mmの地球儀をワイヤーフレームで描き、四方向から確認して。
```

各スキルを単独で試すときは、ソースのルートで以下を実行します。ZIP から使う場合は `scripts/pen.py` の場所だけを合わせます。

```sh
python -X utf8 skills/manus-vi-2d/scripts/pen.py --text "星の港" -o title.txt
python -X utf8 skills/manus-vi-2d/scripts/pen.py title.txt --preview title.svg
python -X utf8 skills/manus-vi-3d/scripts/pen.py --solid torus --size 360 --detail 32 -o ring.txt
python -X utf8 skills/manus-vi-3d/scripts/pen.py ring.txt --preview ring.svg
```

## Drawing Studio をソースから使う

ソースのルートから使います。GUI、CLI、両スキルで、貼り付け上限と座標の検査を共有しています。保存先には新しい名前を指定してください。

```sh
python -X utf8 -m traildraw --studio
python -X utf8 -m traildraw --check examples/Owl.txt --preview owl-preview.svg
python -X utf8 -m traildraw --flow 受付 予約 発券 入場 -o flow.txt
python -X utf8 -m traildraw --input message.txt -o pages.zip
python -X utf8 -m traildraw --solid cube --size 320 -o cube.txt
python -X utf8 -m traildraw --convert traildraw/examples/tetrahedron-ascii.stl -o tetra.txt
```

長文は UTF-8 で用意し、ページごとにコピーします。字の途中で切らず改ページします。3D モデルでは最初に `--edges outline` を試し、細かすぎる場合は `--edges silhouette --view front`、または `--angle` と `--tolerance` で線を整理します。視点による外周抽出は、奥側の辺をすべて隠す処理を含みません。

SVG は読み込み時に fontTools が必要です。Windows x64 用読取器を含む Studio ZIP ではそのまま FBX を開けます。ソース版やその他の環境で FBX を扱う場合は、一度 [固定版 ufbx からビルド](../../traildraw/fbx/README.md) してください。

```sh
python -m pip install fonttools==4.59.0
python -X utf8 -m traildraw --convert traildraw/examples/curves.svg --tolerance 1.5 -o curves.txt
python -X utf8 -m traildraw --convert traildraw/examples/house-ascii.fbx --size 400 -o house.txt
```

[2D の作例と図解 API](../../skills/manus-vi-2d/references/drawing.md) · [3D の作例と座標変換](../../skills/manus-vi-3d/references/drawing.md) · [筆画辞書の出典と配布条件](../../traildraw/NOTICE.md)

## 貼り付けの検査

| モード | 座標 | 筆数 | 全点数 |
|---|---|---:|---:|
| 2D board | 左下原点で X・Y 各 0〜999 | 512 | 2,048 |
| 3D origin | 右 X・上 Y・前 Z 各 −999〜999 mm、最初は `D 0 0 0` | 256 | 2,048 |

1筆は `D` と1行以上の `M` で合計2〜128点。最後に単独の `U` を置きます。ASCII・半角スペース1個・整数で書き、ゼロ埋め、連続同一点、空行、コメント、BOM は使いません。Python の `Board` だけは左上原点で作図し、出力時に Y を反転します。

[VRChat の InputField](https://creators.vrchat.com/worlds/udon/ui-events/#inputfield) の上限は16,000文字です。このツールは末尾の改行がない場合も最後の1行分の改行を補って数え、すべての改行を CRLF の2文字として判定します。構文検査の入力上限24,576文字に収まっていても貼り付けで失敗する場合があります。

```sh
python -X utf8 -m traildraw --check large.txt --fit small.txt --max-error 1 --preview small.svg
python -X utf8 -m traildraw --check small.txt
```

`--fit` は構文が正しい絵で上限を超えたとき、筆順と各筆の両端を保ち、進行方向を戻す区間を飛ばさずに中間点を減らします。最大許容誤差は2Dで格子単位、3Dで mm、範囲は0〜3、既定2です。文字や交差はプレビューでも確認してください。許容誤差で収まらない場合は別の絵に分けるか、細部を減らします。

`Line 1783: Missing final U` のような表示は入力が途中で終わったことを示します。末尾の `U` だけを足しても欠けた部分は戻りません。完全な原本を確認し、必要なら上記の手順で軽くします。`PASTE BUDGET OK` が示すのはファイルの静的検査結果です。ワールド内での描画、他者からの見え方、途中参加時の復元にはそれぞれ実機確認が必要です。

## English quick start

Download [Drawing Studio](https://github.com/Riluchi/MANUS-VI/releases) and extract the whole folder. With Python 3.10+ and Tk, open `OpenStudio.cmd` on Windows or run `python -X utf8 -I -S -B Studio.pyw --studio`. Open `examples/Owl.txt` for 2D or `examples/King.txt` for 3D. Drag to rotate. Copy, choose **Take pen**, select **2D board** or **3D origin**, clear the input field and paste, then press **Run text**. Use **Return pen** when finished. For CLI options, use `python -X utf8 -m traildraw --help` at the repository root.

In Codex, ask `$skill-installer` to install `skills/manus-vi-2d` or `skills/manus-vi-3d` from `Riluchi/MANUS-VI`. For manual installation, extract either skill folder under `$HOME/.agents/skills/`. Each skill is independent. The 2D skill includes Japanese strokes. The 3D skill supports solids and STL. Both can generate SVG previews and verify the complete file. See the [release build](build.md) and [plugin notes](plugin.md).
