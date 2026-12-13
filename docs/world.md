# MANUS-VI Station

[スタジオ](https://riluchi.github.io/MANUS-VI/) · [Releases](https://github.com/Riluchi/MANUS-VI/releases)

MANUS-VI があるワールドで、ひとつのペンを順番に使って遊びます。ワールドの紹介シーン「夕凪の線」は検証中です。ここではワールドの公開URLやアップロード済みの状態を案内していません。

![夕凪の線で月夜のフクロウを再生したところ](station.png)

Unity ClientSimでの表示例。配布用ステーションには写真の操作盤やボードを収録しています。周囲の建物と湖畔は紹介ワールド用です。

## ワールド制作者の手順

1. VCC の Worlds プロジェクトを用意します。検証環境は Windows、Unity 2022.3.22f1、VRChat SDK Base / Worlds 3.10.6、[QvPen 3.3.15](https://vpm.ureishi.net/install) です。QvPen とSDKは個別に導入します。旧AI Trail Penと一部のスクリプトやGUIDを共有するので、既存プロジェクトは複製で試してください。
2. [配布用の `MANUS-VI.unitypackage`](https://github.com/Riluchi/MANUS-VI/releases/latest/download/MANUS-VI.unitypackage) を **Assets → Import Package → Custom Package…** から読み込み、**Tools → MANUS-VI → Add Drawing Station** で配置します。ワールド内にSDKのレイヤー・衝突設定とUI用EventSystemが必要です。ペンの待機位置はステーションの7m下です。リスポーン判定の高さを待機位置より下げてください。床が Y=0 なら −12m が目安です。親を含めて拡縮は (1, 1, 1) を保ちます。
   - [制作者版](https://github.com/Riluchi/MANUS-VI/releases/latest/download/MANUS-VI-Creator.unitypackage)を選ぶ場合は通常版の代わりにインポートし、**Tools → MANUS-VI → Export Drawing Studio ZIP...** で保存先を指定します。ZIPをUnityプロジェクトの外に展開し、[Drawing Studioの案内](portable/README.md)に従ってください。どちらの版もワールドで動くスクリプトとPrefabは共通です。
3. Windowsの **Build & Test** から試します。まず紹介ワールドとは別に、ワールド作者が設置したステーションで下記のチェックを行います。

配置・操作の詳細は[同梱ガイド](../unity/Assets/AITrail/Station/MANUS-VI.md)を参照してください。リポジトリの [unity/Assets](../unity/Assets/) はソースから導入する場合のものです。`.meta` も含めてコピーし、配布パッケージとの二重導入を避けてください。

## v1.0.0 から更新するとき

1. ワールドをバックアップして、通常版・制作者版のうち使いたい方を読み込みます。変更されたスクリプト、Udon プログラム、Prefab を一緒に取り込みます。
2. 配置済みの `MANUS-VI.prefab` がリンクされていれば、そのまま使えます。もう一台追加する必要はありません。Unpack 済みの台や独自に上書きした部品は、複製したシーンで新版と設定を比較してください。
3. **Take pen → 3D origin** を選び、始点を掴んで移動・回転しながら Use を押します。手から離しても線が出ないことを確認します。Auto Hold で手に残る場合は Drop を操作します。
4. **Cube** または **King 3D** で初めて描き始め、**Clear** で再配置できれば更新の確認は完了です。入力済みのデータは始点を離してから **Run text** で描きます。保持中の開始操作は予約されません。
5. 既に VRChat にアップロードしたワールドは、SDK から更新すると新しい動作に切り替わります。

## 初めて遊ぶとき

- **Take pen** で借ります。ほかの人が使っている間は待ちます。絵を残して **Return pen** で返却できます。**Hide for me** は自分の画面だけの切替です。
- **Sail / Owl / Snow / Demon Core / King / Orrery** は組み込みの作例です。**Quiz** の答えは描き終わってから確認します。
- 作品帖の番号を使うときは、2D・3Dを先に合わせます。**Load code** は内容を入力欄に読み込む操作です。モードと筆数を確認し、**Run text** を押します。
- 自作データは1回分のTXTを手動で貼れます。3Dの始点は配置専用です。位置と向きを決め、手から離してから操作盤で再生します。中止は **Stop**、消去は **Clear**。前の絵が消えてから次の絵を再生します。

[制作者版の構成と照合方法](../unity/Creator/README.md) ・ [検証記録](verification.md)

[イベントの参加者が自作の絵に一時番号を付ける手順](relay.md)には専用の配信先が必要です。既定のGitHub版で使えるのは公開作品帖の番号です。

## 公開前のチェック

| 条件 | 確認したいこと |
| --- | --- |
| 通常版・PC | 案内が読め、クリックできる。帆船の16筆が分離し、消去後も再生可能 |
| 通常版・HMD | 椅子、手の届く範囲、操作盤の読みやすさ、始点を持った時と離した時の挙動、左右の目での見え方 |
| 2人・別PC | 後から来た人が借りられ、貸出中の別の人が上書きや消去をできない。返却後は絵を残したまま交代できる |
| 切断・放置 | 借主の退室、貸出を管理している人の退室、放置、同時操作から復帰できる |
| 貼り付け | Webのフクロウを入力し、最後が `U` であることを確認。231筆・1,393点。中止、消去、再実行を別々に試す |
| 作品番号 | 100001と300001を正しいモードで読み込む。未登録番号・誤モード・通信不能で下書きが消えない |
| 3D | 置いた始点と向きが他者に一致する。描画後は固定され、消去で再び移動可能 |
| 途中参加 | 完成後に別クライアントから入り、全筆と各筆内の点順を比較。列挙順、復元時間と欠損は別々に記録 |
| 個別の非表示 | 非表示中の人だけが見えなくなり、復帰時に描画が戻る。観測者の絵は変化しない |

[VRChat InputField](https://creators.vrchat.com/worlds/udon/ui-events/#inputfield)の制限に合わせ、Webと配布ツールはCRLF換算で最大16,000文字です。[String Loading](https://creators.vrchat.com/worlds/udon/string-loading/) 用の作品帖は固定URLの `https://riluchi.github.io/MANUS-VI/codes.txt` です。取得先の設定とクライアントの通信環境に左右されます。ローカルの完了表示で他人への同期は判定できません。途中参加の確認は同一インスタンス内で行い、閉じたインスタンスの保存機能とは区別します。

## English

Install the pinned SDK and QvPen in a clean VCC Worlds project, then import the station Unity package. Use **Tools → MANUS-VI → Add Drawing Station**, check the floor, respawn height, SDK layers and UI event system. Use **Build & Test** on PC. Test the borrowing and handoff flow with multiple real participants, including a late joiner, before uploading your world. The ledger coordinates normal players. It is not an access-control boundary for modified clients. No SDK or QvPen binaries are redistributed.
