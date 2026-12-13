# MANUS-VI の動作確認

## v1.0.1 ｜ 始点の誤操作防止

[導入と更新手順](world.md) ・ [配布ファイル](https://github.com/Riluchi/MANUS-VI/releases/tag/v1.0.1)

2026年12月13日、Windows で Unity 2022.3.22f1、VRChat SDK Base / Worlds 3.10.6、QvPen 3.3.15 を使用しました。

| 確認対象 | 結果 |
|---|---|
| 旧版での再現 | ClientSim で 3D の始点を掴んだまま Use を送ると、位置が固定され描画が始まりました。保持中の操作盤からの開始も再現しました。 |
| 更新後の操作 | ClientSim で始点を掴んで移動し、Use を3回、操作盤の開始操作、Use 中の Drop を試しました。保持中と手放した直後は0筆のままで、手放した後に **Run text** を押すと指定した位置と向きに立方体が6筆18点で出ました。 |
| パッケージ | 通常版、Creator 版、v1.0.0 の通常版を置いたシーンへの上書き更新を別々に実行。更新では配置済みの台を使い、インポートから再生確認まで保存済みシーンのハッシュは不変でした。3環境で帆船16筆99点、始点を約76 cm動かしてから立方体6筆18点、両モードのテキスト、停止と消去を確認。各筆の点は順に誤差1 mm未満。Creator から書き出した Studio ZIP は配布ファイルと完全一致。 |
| SDK ビルド | 紹介ワールドと上記3環境でローカルビルドを再読込。最終 BuildReport は全て Succeeded、エラー0、警告0。通常版の初回試行は Unity の PlayerLoop 再入で失敗し、同一内容で再試行しました。途中ログの失敗表示だけで合否は判定していません。 |
| 同期方式 | Unity の再起動後も描画担当の UdonBehaviour は Manual のままです。古い Use 表示や同期設定の混入は [検査ツール](../tools/check_station.py) と [回帰試験](../tests/portable/test_station.py) でも検出します。 |
| VRChat の通常ワールド | Windows デスクトップで紹介ワールドのローカル版に入室し QvPen の起動を確認しました。 |
| 別クライアント | 同じ Windows PC の VRChat 3クライアントによる診断用ワールドで、始点をスクリプトで移動・回転。キング34筆775点と描き手の退室後の引き継ぎ、消去、2Dの帆船16筆99点を確認。全11回の点列検査で形状・各筆内の点の順序が一致しました。 |
| 途中参加 | 途中参加側でもキングの位置・向き・全点を復元。3回の観測で線オブジェクトを列挙すると最後の1筆が先頭に来ました。描いた順序での再生は保証していません。 |

**実機レビュー待ち**　HMD の実際のグリップとトリガーの操作、通常ワールドを別々の PC で使ったときの表示と途中参加。VRChat へのワールドのアップロードは行っていません。

**English** — In ClientSim, neither moving the held marker, pressing Use nor dropping it started a drawing. A new panel press after release drew the cube. Both packages and an in-place update passed local SDK builds. Three local VRChat clients reproduced the shapes in a scripted test. The late joiner enumerated the last stroke first. Headset controls and independent PCs await manual review.

---

# v1.0.0 の検証記録

2026年12月13日。Windows PC向けの初回配布版です。判断を分けるため、Unity、VRChatの診断用ローカルワールド、通常のワールドで人が行う操作を別に記録します。

[スタジオ](https://riluchi.github.io/MANUS-VI/) · [ワールドの導入と確認手順](world.md) · [ブラウザ試験](development.md) · [GitHub Actions](https://github.com/Riluchi/MANUS-VI/actions/workflows/studio.yml)

## 検証済み

| 対象 | 結果と確認方法 |
|---|---|
| ブラウザの命令変換 | [Unityの実装](../unity/Assets/AITrail/Runtime/TrailInput.cs)と[比較](../tests/engine/csharp.mjs)した7,144件のうち、7,076件は受理した点列が一致、67件は双方で拒否。16,001文字の1件は貼り付け上限を適用したWeb側だけが拒否 |
| Pythonの命令変換 | [別経路で比較](../tests/portable/compare_parser.py)した1,051件のうち、216件は全点一致、835件は双方で拒否 |
| Webスタジオ | [ブラウザ操作](../tests/ui/browser.mjs)で日英表示、画面幅5種、3D回転、クイズ、分割した日本語、共有リンク、ファイル入出力、異常入力と手動コピーを確認。ローカル配信・単体HTMLの54項目と公開サイトの53項目。クリップボードへの書込みはテスト用に置換 |
| 配布 | [v1.0.0](https://github.com/Riluchi/MANUS-VI/releases/tag/v1.0.0) の9点と照合用ファイルを未ログインで取得し、全て配布元と一致。タグのソース237ファイル、単体HTMLと作例・イベント用ZIPの再生成も照合 |
| スキル | GitHubからタグを指定して公開スキル2個を空の一時フォルダーへ導入。含まれる30ファイルを原本と照合し、[新しい2作品](../examples/atelier/)を生成。CLIの再検査、末尾U欠損や上限超過も確認。[再生成テスト](../tests/portable/test_lessons.py) |
| Drawing Studio | 配布ZIPを別フォルダーで展開して文字、立体、SVG・FBX・STLの作例を変換。WindowsのTk画面で回転、プレビュー、保存、ページ切替、無効化を確認。コピーは模擬 |
| Unity | 2022.3.22f1、VRChat SDK Base / Worlds 3.10.6と同梱UdonSharp、QvPen 3.3.15。紹介シーン、通常版の新規導入、ソースの新規導入の合計12件が単独実行で成功。3環境のWindows向けSDK出力を再読込。各最終BuildReportは Succeeded、エラー0、警告0 |
| Creator | [通常版の全内容と同じことを照合](../tools/creator.py)。3つの追加アセットはEditor専用。空のUnity環境へのインポート、配置、書出し処理、ZIPのSHA-256、同名保存拒否、2D/3Dの再生を確認。OSのフォルダー選択画面は未操作 |
| 位置と順序 | ClientSimで6作と立方体を既存QvPenで描画。各筆内の全点を順に照合し、誤差は1 mm未満。離れた筆は別の線として生成。停止・消去・再実行、3D始点の移動と固定、クイズ中断時に答えを隠す動作、個人の表示切替を確認 |
| 貸出と競合 | ClientSimで模擬した二重貸出・別人による返却・旧世代の要求・一部だけ移譲済みの操作を拒否。模擬退室、時間を進めた失効と再借用を確認 |
| 作品番号 | ClientSimのVRCStringDownloaderが[公開一覧](https://riluchi.github.io/MANUS-VI/codes.txt)の59,519バイトを取得。100001の帆船と300001のキングを読み込み、Runで初めて描線を生成。不正な番号5件、異常な一覧11件、モードや入力・貸出が変わったときの破棄も検証 |
| 自作の一時番号 | [ブラウザでの招待と送信](relay.md)から、ループバックの81,819バイトをClientSimで取得。猫127筆・1,172点と気球53筆・749点は初回ダウンロードと30秒キャッシュを使用。読込時は0筆で、Run後は実QvPenの全点が1 mm未満の誤差で一致。公開サーバーへの常設は行っていない |

## VRChatクライアントで確認した範囲

**通常版**は、紹介シーンを収録したWindows向けローカルビルドから入室し、QvPen 3.3.15が初期化されるところまで確認しました。ここから下の操作試験は、同じPCのVRChatでローカル専用の計測スクリプトを追加した**診断版**です。配布版と同じステーションのイベントを呼び出し、QvPenのLineRendererから線の座標と有効状態を読み取っています。手で貼り付ける操作や人の目での見え方は別に確認します。

### 公開コードを読み込む

1クライアントで実際の[公開作品帖](https://riluchi.github.io/MANUS-VI/codes.txt)を参照し、2Dの100001と3Dの300001を30秒のキャッシュをまたいで個別に要求しました。どちらも入力欄は原本と一致し、読み込んで約2秒待っても線は0筆でした。Runの呼び出し後に帆船16筆99点、キング34筆775点を順番に照合し、全点の誤差は1 mm未満でした。作品間の消去と3Dへの切替も確認しました。この試験単体では他人への同期を判定していません。

### 交代と途中参加

- **2クライアントで完走**。後から入ったBがペンを借り、帆船の16筆・99点がAとBで一致。貸出中のAによる横取り・消去を拒否。Bが絵を残して返却し、Aが借りて消去。両者で空になり、3Dの立方体6筆・18点と原点の位置・向きも一致しました。
- **3人目の途中参加**。別の試行で、帆船完成後にCが入室。16筆・99点と各筆の進む方向が一致しました。Cの線オブジェクトは16筆目、1〜15筆目の順で並びました。途中参加で完成図は復元されても、筆を描いた順序の再現は保証していません。
- **3クライアントで再試行**。初回は途中参加後の3D試験でBが終了したので失敗として記録しています。別の部屋でやり直し、3人とも返却・交代・消去・3D立方体の計測を完了。全員で6筆18点と原点の位置・向きが一致しました。Cの帆船の列挙順に上記の差があり、総合判定は `ORDER_DIFFERENCE` です。

### キングを残したまま管理者が退室する

Aがペンを借りて公開番号300001を取得。始点の位置を約36 cmずらし、向きも変更してから再生しました。ここでは持ち手を離した位置を診断スクリプトで設定しています。人が掴んだ状態の操作性は別の確認項目です。

1. 最初のA・Bがキングの全34筆775点を照合した後、Cが入室。3人で固定した原点の位置・回転、全点と各筆の進む向きが一致しました。Cの列挙順は34筆目、1〜33筆目でした。
2. ペンを借りたままのAを終了。Bが貸出管理を引き継ぎ、Cが新たにペンを取得しました。Aの退室直後とCの借用後も、B・Cともキングの位置・向きと全点を維持。Cの列挙順の差は残りました。
3. Cが消去すると2人とも線が0筆になって固定が解除されました。2Dへ切り替え、帆船の16筆99点を両者で同じ順に確認しました。

### 長い入力と退室時の挙動

| 試験 | 計測したこと |
|---|---|
| クイズ中止 | Bが再生中に返却できないことを確認。3筆で中止し、AとBとも答えが出ず、部分描画を消去 |
| 入力欄と個別非表示 | Bの入力欄に[フクロウ](../examples/Owl.txt)全14,347文字（LF）をセット。Aは描画前に非表示にし、231本すべてが無効。Bは全線が有効。Bの入力から全点検査終了まで約50.6秒。通信時間だけを測った値ではありません |
| 再表示と復元 | Aが表示を戻した後にCが途中参加。3人とも全231筆・1,393点と筆内の方向が一致。Cの列挙順は231筆目、1〜230筆目。ここでも総合判定に順序差を残しました |
| 貸出期限 | BがKeep penで延長してから再び借りられる表示になるまで123.229秒。120秒の期限と返却待ちを含む実測です。3人の画面に対応する線は残り、Bが再度借りて消去 |
| 描画中の退室 | 次のフクロウの描画中にBの診断クライアントを終了。AとCに各30筆が残り、Aが借り直して消去。2人に新しい帆船16筆99点が一致 |

計測値は1台のWindows PCでの観測例です。端末性能や回線による違いがあります。

[抜粋した観測データ](replay.json)には参加者の名前やログ本文を含めていません。長い作品を含む試験では、各筆の座標列を取得順でつないだSHA-256を `enumeration`、辞書順でつないだSHA-256を `geometry` としています。座標の区切りは点内がカンマ、同じ筆の中が `/`、筆と筆の間が `|` です。2Dはボード座標、3Dは固定した原点からのmmです。`pose` は位置mmとクォータニオンの各成分を10万倍した整数です。時刻は各クライアントの計測開始からの経過です。`node --test tests/engine/captures.test.mjs` で元作品と突き合わせられます。このコマンドは記録の再照合だけを行います。

## 未検証・人によるレビュー待ち

- 通常の紹介ワールドでのPCとHMDの操作感、別PC間の描画・交代・途中参加、操作盤のキーボード貼り付け、回線障害後の復帰、異なる環境での到着時間。VRChatへの公開アップロードは保留中です。
- 実機でのスマホ、スタンドアロンVR、独自HTTPS配信先、異なる信頼設定の参加者による作品番号の利用。ブラウザの画面幅試験やClientSimの取得試験はこれらの代用になりません。
- プラグイン版の公式ディレクトリ掲載・審査、各利用環境の自動スキル選択。配布ZIPとGitHub上の単体スキルから試せます。

## 試験中に起きたこと

- UnityのSDKビルド中に途中ログが `Build Finished, Result: Failure.` と表示されるケースがありました。最終のBuildReportと、保存したワールドを開き直して調べた収録シーンの両方を確認しています。
- Unityで複数のClientSim試験を同一実行にまとめると、2件目以降のセットアップ時にSDKの `Texture2DDefaultTextureHolder.ResetTextures` で破棄済みテクスチャへの参照が発生しました。表には各試験を別プロセスで実行した結果を載せています。
- 重いビルドとVRChatを並行した試行でメモリ不足やクライアントの終了が起きました。以後、負荷の高い試験は時間を分けて実行しています。

## English

The station and source were tested in fresh Unity projects. The two-client diagnostic completed the lending, denial, clear and 3D handoff checks on one Windows PC. A third client restored all 16 sail strokes and 99 points in a different object order. The first three-client run lost a participant. All three finished on the next run, with matching cube geometry and origin. A separate trial restored all 231 owl strokes and 1,393 points for a late joiner with the same last-stroke-first enumeration difference. Local hiding, real-time expiry and recovery after the writer quit during drawing were observed. A single-client trial also loaded two published codes without starting a drawing. In a three-client run, the relocated King retained its pose and all 775 points after the original artist and manager left. The late joiner then borrowed the pen, cleared the drawing and replayed a 2D sail. Review the normal world on independent PCs and a headset before publication. The [recorded observations](replay.json) are scoped to the diagnostic local world.
