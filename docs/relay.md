# イベントで自作の絵を6桁で渡す

[公開Webスタジオ](https://riluchi.github.io/MANUS-VI/)で誰でも使える番号は、[作品帖の6作品](../README.md#作品を渡す)のものです。ふだんの作品交換は共有リンクかTXTで完結します。ここでは、小規模なイベント主催者が **専用の配信先と、それを参照するワールド** を用意する方法を説明します。GitHub Pages上のスタジオには投稿機能も招待受付もありません。

<table><tr><td width="21%"><img src="relay-mobile.png" alt="スマホ幅で筆跡を送信して作品コードを受け取る"></td><td width="79%"><img src="relay-cat.png" alt="ClientSimで同じ作品コードを使い猫を再生した様子"></td></tr></table>

同じ[猫の点列](../examples/atelier/)を、ブラウザで送信してからUnity ClientSimで再生した記録です。画像内の番号は試験終了とともに失効しました。

## 参加者の使い方

1. 主催者から受け取った招待リンクをスマホかPCで開きます。自分だけの一回券として扱い、SNSには貼らないでください。
2. スタジオで1枚の線画を作り、**6桁の作品コードを発行…** を選びます。確認画面には送信先、モード、筆数が表示されます。キャンセルすれば送信されません。
3. 公開してよい自分の絵なら送信します。送るのは表示中のページの `D/M/U` だけです。元のSVG、ファイル名、プロンプト、AIの回答全文は送りません。**線にした文字も読み取れる** ため個人情報を含めないでください。
4. 対応ワールドで **Take pen → 2D board / 3D origin → 6桁を入力 → Load code**。筆数と点数を確認したら **Run text**。3Dは再生前に始点を置きます。
5. 登録直後に見つからない場合は、少し待って再度 **Load code**。新しい絵を取得できなければ、PC版でTXTを貼り付ける方法もあります。

## 配信の範囲

- 番号は公開作品を指す目印です。固定の `/codes.txt` には6作と有効な投稿の全筆跡が含まれ、**番号を知らない人も全部読めます**。取得したコピーを回収する機能はありません。
- 招待の有効時間は発行から10分で、投稿が成立した時点で失効します。作品は投稿から10分で一覧から外れます。ワールド内の既存の描線、下書き、取得済みのデータは期限後も残る場合があります。
- 参加者がワールドで入力した番号はサーバーに送りません。ワールドは固定URLで一覧を取得し、手元で検索します。読む端末のIPアドレスやアクセス時刻は、通常の通信と同様に配信先から見えます。
- 個々の投稿の利用権は投稿者に残ります。公開作例のCC BY 4.0が投稿に自動で適用されることはありません。権利を確認できない作品は投稿しないでください。

## 主催者が手元で試す

Node.js 22以上を用意します。[イベント用ZIP](https://github.com/Riluchi/MANUS-VI/releases/latest/download/manus-vi-event.zip)を使う場合は、展開してそのフォルダーで `node tools/relay/server.mjs` を実行してください。配信にデータベース、追加のnpmパッケージ、外部APIは使いません。

ソースから起動する場合はリポジトリのルートで次を実行します。

```sh
npm ci --ignore-scripts
npm run offline
npm run relay
```

起動したコンソールで `invite` と入力します。表示されたURLを同じPCで開いて試します。初期設定は `http://127.0.0.1:4225` のみです。スマホや別PCからこのアドレスへは接続できません。コンソールを閉じると一時データも消えます。

| 操作 | 内容 |
|---|---|
| `invite` | 1件分の招待リンクを作る。URL末尾の招待キーを第三者に渡さない |
| `list` | コード、モード、掲載終了時刻をUTCで一覧表示 |
| `remove 482913` | 指定した投稿を早期に取り下げる。組み込みの例は対象外 |
| `cancel` | 未使用の招待をすべて取り消す |
| `quit` | サーバーを終了する |

URLを開いたとき、ブラウザは招待キーをアドレス欄から取り除きます。再読込すると招待表示は失われます。未使用なら元のリンクから開き直せます。送信結果が不明なら主催者の `list` を確認してください。

## 当日の構成

1. 主催者が管理する専用のHTTPSドメインを用意します。例として `PUBLIC_ORIGIN` を `https://ink.example.org` に設定し、同じホストのルート全体をローカルのポート4225へリバースプロキシします。末尾のスラッシュやパスは入れません。上流へ元の `Host`、`Origin` とリクエストの長さを維持してください。プロセスはループバックでのみ待受けます。任意で `PORT` を変えられます。
2. 認証ヘッダー、本文、招待リンクをアクセスログや解析サービスに残さず、一覧のキャッシュを無効にします。公開ホスト側でも適切な通信量制限を行います。主催者用の操作はローカルのコンソールに限定しています。
3. Unityの `MANUS-VI` を展開し、`Curated catalog` の `Catalog Url` に `https://ink.example.org/codes.txt` を指定してからビルドします。標準は30秒キャッシュ、頻繁な入替には0秒を試せます。連続取得には最低10秒の間隔があります。URLは運営するホストに置き換えてください。パネルのQRは常設のGitHub版を指すため、参加者には別途招待リンクを渡します。
4. [VRChatの文字列取得先](https://creators.vrchat.com/worlds/udon/string-loading/#trusted-urls)には `*.github.io` が含まれます。独自ドメインはクライアントの[外部URL設定](https://creators.vrchat.com/worlds/udon/external-urls/)で読み込めない場合があります。変更を希望しない人には、内蔵作例またはPCでの貼り付けを案内してください。
5. テスト参加者と読込、消去、交代、期限切れを確かめてから招待します。招待制の小規模な試験を想定しています。絵の内容を自動判定する機能はありません。公開範囲、監督、通報時の取り下げは主催者が管理してください。

## 上限と試験

1枚を再解析して、規定の座標・筆・点数、末尾改行を含めたCRLF換算16,000字以内、正規形の文字列であることを確認します。保存上限は一時作品16件、一覧全体131,072バイトです。大きな作品が多いと16件に達する前に満杯になります。未使用の招待は32件まで、投稿の受け付けはサーバー全体で10秒に30回までです。

```sh
node --test tests/engine/relay.test.mjs
npx playwright install chromium
node tests/ui/relay.mjs
```

試験では一時的なループバック配信先を作り、送信確認のキャンセル、1回券の競合、サイズ超過、期限切れ、削除、ブラウザと配信結果の一致を調べます。公開インターネット経由の配信・実機の信頼設定は別途確認してください。

## English

The ordinary Pages studio serves a curated gallery. For small hosted events, run the commands above on a dedicated host and enter `invite` in its local terminal. A guest opens the single-use link, checks the preview, and explicitly confirms publication. The entire drawing is public, including text rendered as strokes. Anyone can read the fixed catalog. Invitations and published works each expire after ten minutes. Downloaded copies can persist.

For remote guests, set `PUBLIC_ORIGIN` to the exact dedicated HTTPS origin, proxy its root to the local listener with the original request host and no caching, and set the world's catalog URL to that origin plus `/codes.txt` before building. Test with the intended network and client settings. Use the built-in works and manual paste if the custom domain is blocked. No public relay is operated by the GitHub Pages project.
