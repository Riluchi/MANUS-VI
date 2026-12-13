# MANUS-VI v1.0.0 の動作確認

2026年12月13日。Windows PC向けの初回配布版です。判断を分けるため、Unity、VRChatの診断用ローカルワールド、通常のワールドで人が行う操作を別に記録します。

[スタジオ](https://riluchi.github.io/MANUS-VI/) · [ワールドの導入と確認手順](world.md) · [ブラウザ試験](development.md) · [GitHub Actions](https://github.com/Riluchi/MANUS-VI/actions/workflows/studio.yml)

## 検証済み

| 対象 | 結果と確認方法 |
|---|---|
| ブラウザの命令変換 | [Unityの実装](../unity/Assets/AITrail/Runtime/TrailInput.cs)と[比較](../tests/engine/csharp.mjs)した7,144件のうち、7,076件は受理した点列が一致、67件は双方で拒否。16,001文字の1件は貼り付け上限を適用したWeb側だけが拒否 |
| Pythonの命令変換 | [別経路で比較](../tests/portable/compare_parser.py)した1,051件のうち、216件は全点一致、835件は双方で拒否 |
| Webスタジオ | [ブラウザ操作](../tests/ui/browser.mjs)で日英表示、画面幅5種、3D回転、クイズ、分割した日本語、共有リンク、ファイル入出力、異常入力と手動コピーを確認。ローカル配信・単体HTMLの54項目と公開サイトの53項目。クリップボードへの書込みはテスト用に置換 |
| スキル | GitHubから公開スキル2個を空の一時フォルダーへ導入。含まれる30ファイルを原本と照合し、[新しい2作品](../examples/atelier/)を生成。CLIの再検査、末尾U欠損や上限超過も確認。[再生成テスト](../tests/portable/test_lessons.py) |
| Drawing Studio | 配布ZIPを別フォルダーで展開して文字、立体、SVG・FBX・STLの作例を変換。WindowsのTk画面で回転、プレビュー、保存、ページ切替、無効化を確認。コピーは模擬 |
| Unity | 2022.3.22f1、VRChat SDK Base / Worlds 3.10.6と同梱UdonSharp、QvPen 3.3.15。紹介シーン、通常版の新規導入、ソースの新規導入の合計12件が単独実行で成功。3環境のWindows向けSDK出力を再読込。各最終BuildReportは Succeeded、エラー0、警告0 |
| Creator | [通常版の全内容と同じことを照合](../tools/creator.py)。3つの追加アセットはEditor専用。空のUnity環境へのインポート、配置、書出し処理、ZIPのSHA-256、同名保存拒否、2D/3Dの再生を確認。OSのフォルダー選択画面は未操作 |
| 位置と順序 | ClientSimで6作と立方体を既存QvPenで描画。各筆内の全点を順に照合し、誤差は1 mm未満。離れた筆は別の線として生成。停止・消去・再実行、3D始点の移動と固定、クイズ中断時に答えを隠す動作、個人の表示切替を確認 |
| 貸出と競合 | ClientSimで模擬した二重貸出・別人による返却・旧世代の要求・一部だけ移譲済みの操作を拒否。模擬退室、時間を進めた失効と再借用を確認 |
| 作品番号 | ClientSimのVRCStringDownloaderが[公開一覧](https://riluchi.github.io/MANUS-VI/codes.txt)の59,519バイトを取得。100001の帆船と300001のキングを読み込み、Runで初めて描線を生成。不正な番号5件、異常な一覧11件、モードや入力・貸出が変わったときの破棄も検証 |
| 自作の一時番号 | [ブラウザでの招待と送信](relay.md)から、ループバックの81,819バイトをClientSimで取得。猫127筆・1,172点と気球53筆・749点は初回ダウンロードと30秒キャッシュを使用。読込時は0筆で、Run後は実QvPenの全点が1 mm未満の誤差で一致。公開サーバーへの常設は行っていない |

## VRChatクライアントで確認した範囲

Windowsの同一PCで、ローカル専用の計測スクリプトを載せた診断シーンを使用しました。操作盤のイベントを呼び出し、各端末でQvPenの同期済みの線を読み取っています。確認対象は表示可能な線の座標です。人の目での見え方は別に確認します。

- **2クライアントで完走**。後から入ったBがペンを借り、帆船の16筆・99点がAとBで一致。貸出中のAによる横取り・消去を拒否。Bが絵を残して返却し、Aが借りて消去。両者で空になり、3Dの立方体6筆・18点と原点の位置・向きも一致しました。
- **3人目の途中参加**。別の試行で、帆船完成後にCが入室。16筆・99点と各筆の進む方向が一致しました。Cの線オブジェクトは16筆目、1〜15筆目の順で並びました。途中参加で完成図は復元されても、筆を描いた順序の再現は保証していません。
- **初回3クライアント試行の制約**。その後の3D試験でBのプロセスが終了したため、この試行全体は失敗に分類しました。2人の完走結果と3人目の復元結果は別の観測です。

[抜粋した観測データ](replay.json)には参加者の名前やログ本文を含めていません。座標の区切りは点内がカンマ、同じ筆の中が `/`、筆と筆の間が `|` です。2Dはボード座標、3Dは固定した原点からのmmです。`pose` は位置mmとクォータニオンの各成分を10万倍した整数です。時刻は各クライアントの計測開始からの経過です。`node --test tests/engine/captures.test.mjs` で元作品と突き合わせられます。このコマンドは記録の再照合だけを行います。

## 未検証・人によるレビュー待ち

- 通常の紹介ワールドでのPCとHMDの操作感、別PC間の描画・交代・途中参加、通信が途切れた後の復帰、実時間の放置、長い作例が全員に届くまでの時間。VRChatへの公開アップロードは保留中です。
- 実機でのスマホ、スタンドアロンVR、独自HTTPS配信先、異なる信頼設定の参加者による作品番号の利用。ブラウザの画面幅試験やClientSimの取得試験はこれらの代用になりません。
- プラグイン版の公式ディレクトリ掲載・審査、各利用環境の自動スキル選択。配布ZIPとGitHub上の単体スキルから試せます。

## 試験中に起きたこと

- UnityのSDKビルド中に途中ログが `Build Finished, Result: Failure.` と表示されるケースがありました。最終のBuildReportと、保存したワールドを開き直して調べた収録シーンの両方を確認しています。
- Unityで複数のClientSim試験を同一実行にまとめると、2件目以降のセットアップ時にSDKの `Texture2DDefaultTextureHolder.ResetTextures` で破棄済みテクスチャへの参照が発生しました。表には各試験を別プロセスで実行した結果を載せています。
- 重いビルドとVRChatを並行した試行でメモリ不足やクライアントの終了が起きました。以後、負荷の高い試験は時間を分けて実行しています。

## English

The station and source were tested in fresh Unity projects. The two-client diagnostic completed the lending, denial, clear and 3D handoff checks on one Windows PC. A third client restored all 16 sail strokes and 99 points in a different object order. That first three-client session later lost a participant and did not finish. Review the normal world on independent PCs and a headset before publication. The [recorded observations](replay.json) are scoped to the diagnostic local world.
