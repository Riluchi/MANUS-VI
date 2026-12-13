# ローカルで試す・検証する

## ブラウザ版

Node.js 22 以降を使います。実行時に必要なファイルは [web/](../web/) 内だけです。次のコマンドは既定で `http://127.0.0.1:4173/MANUS-VI/` に開発用サーバーを立てます。Ctrl+C で終了します。

```sh
npm start
```

直接 `index.html` を開くとブラウザがモジュールを読み込めないことがあります。[Releases](https://github.com/Riluchi/MANUS-VI/releases) で配布する単体ファイル `MANUS-VI.html` はスクリプト・文字辞書・作品を一つに収めたオフライン用です。

- 入力はこのページ内で変換します。生成AIへの送信や公開投稿は行いません。外部のAIに指示を渡す場合は各サービスの取扱いを確認してください。
- `#100002` のような作品リンクは公開6桁コードを示します。`#ink1-…` は専用サーバーなしで1枚の座標を渡すリンクです。HTMLのフラグメント中に筆跡を含み、送った相手やブラウザ履歴から読み出せます。秘密情報を含めないでください。検査値はリンク切れの検出用で、作者の認証はしません。リンク先は再検査した筆跡だけを表示し、元の入力ファイルやAI指示は含めません。
- 2Dの表示は左下原点です。3DはVRChatのXYZを元にしたプレビューで、ドラッグは表示する角度だけを変えます。コピー内容は再生位置・回転の影響を受けません。画面の再生速度は目安で、ネットワーク転送時間は再現しません。
- ブラウザでのコピーが許可されないときは手動選択用の本文が開きます。クリップボードの読み取り権限は使いません。

## 再現と検証

```sh
python tools/check_station.py
npm ci --ignore-scripts
npm run check
npm test
npm run offline
npx playwright install chromium
npm run test:ui
node tests/ui/browser.mjs --site
node tests/ui/relay.mjs
```

`npm run check` は作例と命令文テンプレート、`npm test` は変換・境界・共有リンクなどを検証します。`npm run offline` で単体版 `dist/MANUS-VI.html` と公開用 `dist/site/` を生成します。公開版はスクリプトを1本にまとめ、ワールドから読み取る `codes.txt` のURLを維持します。ブラウザ試験は localhost と単体版を比較し、OSのクリップボードを変更しないよう書込みだけをテスト用に置き換えます。`node tests/ui/browser.mjs --live` は公開されたWeb版に対する読取・操作試験です。VRChatへの入力や同期試験は含みません。

[Python版の再現手順](portable/build.md) · [言語とパーサー検査](language/README.md) · [ワールド動作確認](world.md)

## 配布ファイルの更新

- `npm run offline` の後に `python tools/extra_archives.py` で作品集とイベント用ZIPを作ります。`--check` を追加するとローカルで生成済みの2ファイルと照合します。
- [制作者版のパッケージ照合と生成](../unity/Creator/README.md)は、同じバージョンの通常版とWindows版のDrawing Studioを使います。
- ワールドのテストには [VRChat公式のBuild & Test手順](https://creators.vrchat.com/worlds/udon/using-build-test/)も参照してください。

## 作品帖の更新

1. 使用許諾と表記を確かめます。作品のTXTはASCII、LF、単独の `U` の後に改行が1つです。末尾の改行を含めてCRLF換算16,000文字以内にします。作例を [examples](../examples/) に追加し、[catalog.mjs](../web/catalog.mjs) に未使用の6桁、ファイル名、日英のタイトルを登録します。番号を別作品に使い回さないでください。
2. `npm run gallery` で [codes.txt](../web/codes.txt) を再生成します。ヘッダーは `@100001 2D` 形式で1行。直後にその作品の完全な命令文を置きます。全体をASCII 131,072文字までに制限します。番号の重複・不正な構文・長さ超過で検査は失敗します。採用前に公開物と同じ条件でプレビューしてください。
3. 組み込みの6作はUnity側にも個別のTextAssetがあります。元の6作を編集した場合は両方を照合します。Webだけの追加作は重複のない別番号にし、作品数に連動した試験も更新します。作品帖の配信更新とUnityの再ビルドは別工程です。Web新作の番号を使うには、既存のワールドが対応する形式とカタログURLを参照している必要があります。
4. 指示文を直したら `node tools/prompts.mjs` で配布用のテキストを再生成します。`node tools/art.mjs` は Snow と Orbit の2作品だけを再生成します。

## 案内用の1枚を作り直す

[配布用PDF](../output/pdf/MANUS-VI.pdf) は通常のビルドではそのまま使います。作り直す場合は、Chromium と日本語フォントを準備してください。使用例は Noto Sans JP と Python の pypdf 6.21.4 です。

1. `node tools/visitor-guide.mjs --html` でA4のPDFと編集用HTMLを生成します。PDFだけなら `--html` を省略できます。図は実際のフクロウの命令列、QRはステーションの素材を使います。
2. `python tools/verify_handout.py --fix` でコピー時に一部の漢字が部首になる場合の文字対応を直し、日本語、作品番号、全リンク、用紙を確認します。再検査だけなら `--fix` を省略します。
3. PDFを開き、文字が重ならず、QRがスタジオのURLに戻ることを確認します。PDFのみを登録して `npm run offline` を実行します。

GitHub Pagesへ展開するのは `dist/site/` のWeb用ファイル5点と来場者向けPDFの計6点です。GitHub Pagesにアップロード機能やAPIキーを配置していません。開発中の個人用プロジェクト、認証情報、実機ログ、VRChat SDKとQvPenの実体は配布対象外です。
