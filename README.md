<div align="center">

<img src="web/mark.svg" width="62" alt="">

# MANUS-VI

**ひとつのお題を、みんなの見える線に。**

[Webスタジオを開く](https://riluchi.github.io/MANUS-VI/) · [来場者用ガイド PDF](https://riluchi.github.io/MANUS-VI/guide.pdf) · [English](docs/en.md) · [ダウンロード](https://github.com/Riluchi/MANUS-VI/releases) · [描画命令](docs/language/README.md)

</div>

ブラウザで線画を作り、VRChatワールドのトレイルペンで一筆ずつ再生するための制作キットです。2Dの絵と3Dの立体を扱えます。ブラウザの作例・文字・SVG変換にはアカウントもAPIキーも要りません。

[![Webスタジオで月夜のフクロウを選んだ画面](docs/studio.png)](https://riluchi.github.io/MANUS-VI/#100002)

## まず1枚

1. [月夜のフクロウ](https://riluchi.github.io/MANUS-VI/#100002)を開き、左下の再生ボタンを押します。3Dの[天球儀](https://riluchi.github.io/MANUS-VI/#300002)はドラッグで回せます。
2. **VRChat 用にコピー**。対応するワールドの操作盤で **Take pen** を押し、自分の名前が表示されるまで待ちます。前の絵があれば描いた人に確認してから **Clear**。
3. **2D board** または **3D origin** を選択します。3Dでは水色の始点を動かし、手を離してから操作盤で開始します。PCの入力欄で **Ctrl+A → Backspace → Ctrl+V → Run text**。
4. **Stop** で中止、**Clear** で消去。絵を残して交代するには **Return pen**。次の人は消去してから再生できます。

**ワールドを知らない人へ**　このページから試せるのはブラウザのプレビューです。ワールド内での再生には、MANUS-VIを設置したワールドが必要です。紹介ワールド「夕凪の線」は実機レビュー中で、公開ワールドへのリンクはまだありません。

[![夕凪の線でフクロウを描いた様子。Unity ClientSimのゲームカメラ](docs/station.png)](docs/world.md)

*紹介ワールドでの表示例（Unity ClientSim）。周囲の建物と湖は配布ステーションの範囲外です。*

## 何を作りますか

| やりたいこと | 入口 |
|---|---|
| AIを使わず遊びたい | 作品帖で絵を選択。**お題で遊ぶ** なら題名を伏せて再生 |
| 自分のAIで描きたい | **AI で描く** でお題と2D／3Dを選択。指示をコピーして普段のAIへ送り、回答の命令文を戻す |
| 手紙や名前を描きたい | **文字** に入力。長文はページごとに別の絵として書き出す |
| SVGを線にしたい | **読込** にドロップ。静的な図形とパスに対応。[対応範囲](docs/language/README.md) |
| FBXやSTLの稜線を描きたい | Windows用の [Drawing Studio](docs/portable/README.md) |
| Codexから直接描きたい | [2D・3Dスキルの導入](docs/portable/README.md) · [プラグイン版](docs/portable/plugin.md) |
| ワールドに置きたい | [Unity用ステーションの導入と検証](docs/world.md) |
| スマホから6桁で自作の絵を渡したい | 主催者が用意した[招待制イベント](docs/relay.md)で利用 |

### AIを使う人へ

専用のスキルがなくても始められます。お題部分を差し替えて使える [2Dの指示文](prompts/2d-ja.txt) と [3Dの指示文](prompts/3d-ja.txt) を用意しています。AIが書く短い命令をブラウザで点列に変換します。VRChatに貼るときは **VRChat 用にコピー** で得られる `D/M/U` を使います。

例えば、次の5行を「AI で描く」の2D入力欄に貼ると、左右対称の顔を描けます。

```text
MODE 2D
CIRCLE 500 500 355 56
MIRROR X 500 ELLIPSE 381 575 29 49 18
ARC 500 480 188 205 335 22
MIRROR X 500 LINE 316 673 407 697
```

Codexには次の依頼で導入できます。スキルが実行する処理を[ソース](skills/)で確認してからお使いください。

```text
$skill-installer で Riluchi/MANUS-VI の skills/manus-vi-2d と skills/manus-vi-3d をインストールしてください。
```

導入したら、例えば `$manus-vi-2d 夜の港をペンだけで。貼り付けられるTXTを1枚作って` と頼みます。

## 作品を渡す

- **作品帖** は固定リンクまたは下表の6桁で共有できます。対応ワールドでモードを合わせ、番号を入力して **Load code**。内容を確認して **Run text**。ネットワークが使えない場合も組み込みの作品ボタンは使えます。
- **自分の作品** はTXT、またはプレビュー横のリンクボタンで共有します。リンクに含むのはそのページの点列などの再生情報です。リンクを持つ人は全員、絵や書いた文字を読めます。長いリンクが切れる場合はTXTを渡してください。個人の作品が6桁の公開作品帖に自動登録されることはありません。

| 作品 | モード | コード | TXT |
|---|---|---|---|
| [夕凪の帆船](https://riluchi.github.io/MANUS-VI/#100001) | 2D | 100001 | [Sail](examples/Sail.txt) |
| [月夜のフクロウ](https://riluchi.github.io/MANUS-VI/#100002) | 2D | 100002 | [Owl](examples/Owl.txt) |
| [デーモンコア](https://riluchi.github.io/MANUS-VI/#100003) | 2D | 100003 | [DemonCore](examples/DemonCore.txt) |
| [雪の結晶](https://riluchi.github.io/MANUS-VI/#100004) | 2D | 100004 | [Snow](examples/Snow.txt) |
| [チェスのキング](https://riluchi.github.io/MANUS-VI/#300001) | 3D | 300001 | [King](examples/King.txt) |
| [天球儀](https://riluchi.github.io/MANUS-VI/#300002) | 3D | 300002 | [Orbit](examples/Orbit.txt) |

[スキルで作った追加2作品](examples/atelier/)の「星図で眠る猫」と「遊覧気球」には、制作スクリプトとTXTもあります。手を加えてみたい方はここから始められます。

## ダウンロード

| 配布物 | 内容 |
|---|---|
| [オフライン版](https://github.com/Riluchi/MANUS-VI/releases/latest/download/MANUS-VI.html) | HTMLを保存してブラウザで開く。辞書と作例を内蔵 |
| [作品集](https://github.com/Riluchi/MANUS-VI/releases/latest/download/manus-vi-examples.zip) | 全8作品のTXT、AI向け指示文とクレジット |
| [2Dスキル](https://github.com/Riluchi/MANUS-VI/releases/latest/download/manus-vi-2d.zip) ・ [3Dスキル](https://github.com/Riluchi/MANUS-VI/releases/latest/download/manus-vi-3d.zip) | Codexへの個別導入 |
| [Drawing Studio](https://github.com/Riluchi/MANUS-VI/releases/latest/download/manus-vi-studio.zip) | Windows x64用。Python 3.10以上とTcl/Tkが必要 |
| [Unity通常版](https://github.com/Riluchi/MANUS-VI/releases/latest/download/MANUS-VI.unitypackage) ・ [制作者版](https://github.com/Riluchi/MANUS-VI/releases/latest/download/MANUS-VI-Creator.unitypackage) | 通常版はステーション。制作者版は同じステーションとDrawing Studioの書出しメニュー。どちらか片方を導入 |
| [イベント用](https://github.com/Riluchi/MANUS-VI/releases/latest/download/manus-vi-event.zip) | 主催者向け。Node.js 22以上で起動する招待制の一時配信ツール |

[配布物の一覧とSHA-256](https://github.com/Riluchi/MANUS-VI/releases/latest) ・ [検証範囲と残っている確認](docs/verification.md)

## 仕様と配布

- 1筆2〜128点、全体2,048点、改行をCRLFで数えて16,000文字まで。2Dは左下原点、各軸0〜999、512筆まで。3Dは始点を `0 0 0` とする各軸±999 mm、256筆まで。Web版は終端の `U` で終了し、付属のTXTには最後の改行も含むため、表示が2文字異なることがあります。
- 入力データの処理は端末内で完結します。お題を送るAIは各自で選択します。GitHub Pages上のスタジオは、画面の表示に必要なファイルと作品帖を読み込みます。[ローカル実行と検証](docs/development.md)
- 自作コードは [MIT](LICENSE)。作品例は [Riluchi · CC BY 4.0](examples/LICENSE.md)。日本語筆画には [KanjiVG](https://kanjivg.tagaini.net/) © 2009–2026 Ulrich Apel の筆画を折れ線化・簡略化したデータを使用しています。派生した辞書（各スキルの複製とWeb用量子化データを含む）は [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。[依存関係と表記例](traildraw/NOTICE.md)
- VRChat SDKとQvPenは別途導入します。本プロジェクトはVRChat、QvPen、OpenAIの公式製品ではありません。
