# MANUS-VI · ChatGPT / Codex 用プラグイン

`manus-vi-plugin.zip` は両スキルをまとめた **Skills only** の配布候補です。ローカルのパッケージ確認だけでは、ディレクトリへの申請、審査通過、掲載を意味しません。Codex で個別に使う場合は [スキルの導入](README.md) ができます。

## 構成

[OpenAI のパッケージ仕様](https://developers.openai.com/plugins/build/plugins) と [Agent Plugins 1.0.0 のスキーマ](https://agent-plugins.org/schemas/1.0.0/plugin.schema.json) に沿って、[マニフェスト原本](../../plugin/plugin.json) と [正方形 SVG](../../plugin/assets/mark.svg) を両スキルに組み合わせます。ビルド前の `plugin/` フォルダー単体にはスキル本体を置いていません。[配布ビルド](build.md) で次の構成を作ります。

```text
plugin.json
assets/mark.svg
LICENSE
skills/manus-vi-2d/SKILL.md
skills/manus-vi-2d/...
skills/manus-vi-3d/SKILL.md
skills/manus-vi-3d/...
```

- パッケージ名は `manus-vi` です。英語の一覧表示、アイコン、開始例を `extensions.com.openai.interface` に、日本語の説明を `extensions.com.openai.publication.translations` に入れています。
- MCP サーバー、認証情報、割り当て済み ID、フック、外部実行ファイルは含みません。ドラフトの作者名はリポジトリのクレジットに合わせて Riluchi としています。掲載時には提出者が選んだ確認済みの開発者情報が使われます。
- 生成・検査には Python 3.10 以降を実行できる環境が必要です。図形、文字、STL、検査、SVG プレビューは標準ライブラリで動きます。SVG の取り込みには fontTools 4.59.0 を使います。FBX は別配布の Drawing Studio で扱います。
- ヘルパーは指定されたローカルファイルを読み書きします。ChatGPT や Codex の会話に送る情報の取り扱いは、利用環境の設定を確認してください。

## 提出前の確認

1. [ビルドと展開テスト](build.md) を通します。スキル名、実際のコードと説明、ロゴ、版番号、発行者、公開 URL と [配布条件](../../traildraw/NOTICE.md) を確認します。手元でのテストはホスト側のスキル選択やスキャンを代行しません。
2. 実際に提出する場合は、権限を持つ所有者が [OpenAI の提出手順](https://developers.openai.com/plugins/deploy/submission) に従い、組織・プロジェクト・確認済み開発者を選択します。ZIP のルートに `plugin.json` があることを確認し、Skills only としてアップロードします。
3. 自動検査とスキルスキャンの結果を確認し、必要なら [エラー一覧](https://developers.openai.com/plugins/deploy/submission-errors) を参照して修正します。アップロード、提出、公開は別の操作です。公開地域や掲載条件は提出者が判断します。

## English summary

Build the **skills-only** portable plugin ZIP with the [release script](build.md). Uploading, submitting and publishing are separate owner actions. The package contains a root manifest, a square SVG icon and two independent skill directories. No MCP configuration or publisher ID is included. The local verifier exercises Python workflows and selected manifest constraints. A real host installation, dashboard scans and review are separate checks.
