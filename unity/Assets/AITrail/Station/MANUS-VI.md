# MANUS-VI

[Webスタジオ](https://riluchi.github.io/MANUS-VI/)で作った線や付属の作例を、VRChatのワールドで専用のQvPenに描かせるステーションです。1台につき1人ずつ操作します。

## ワールド作者向け

1. VCCのWorldsプロジェクトに、[作者のVPM配布元](https://vpm.ureishi.net/install)から [QvPen](https://booth.pm/ja/items/1555789) を導入します。確認に使った組合せはUnity 2022.3.22f1、VRChat SDK Base / Worlds 3.10.6、QvPen 3.3.15です。
2. **Assets → Import Package → Custom Package…** で `MANUS-VI.unitypackage` を読み込みます。既存のAI Trail Penと一部のランタイムを共有します。旧版の改変がある場合は複製したプロジェクトで試してください。
3. ワールドのシーンを開き **Tools → MANUS-VI → Add Drawing Station** を選択します。選択されたルートを床面へ置き、パネルが利用者側を向くように回転します。実寸のまま使うため親を含めてScaleは (1, 1, 1) にします。手動配置は `Assets/AITrail/Station/MANUS-VI.prefab` を使います。
4. 専用ペンの待機位置はステーション床から7 m下です。ワールドのRespawn Heightを待機位置より下に設定してください。床がY=0の場合の例は−12 mです。シーンのVRC Scene Descriptor、UI用EventSystem、SDKレイヤーと衝突設定を確認し、Build & Testで試します。
5. **Take pen**、描画、**Stop**、**Clear**、**Return pen** を2人以上で順番に試します。描画途中の退室、別の参加者への交代、完成後の途中参加も実機で確認してください。Udonの貸出処理は通常操作の競合を抑えるものです。改変クライアントへのアクセス制御ではありません。

## 遊び方

- **Take pen** で借り、Artist欄に自分の名前が表示されるまで待ちます。**Keep pen** は作業時間を延ばします。120秒間操作がないと返却され、描画中は自動延長します。
- **Sail / Owl / Snow / Demon Core** が平面の作例です。**King / Orrery** は立体です。置き場所を変えるときは先に **3D origin** を選び、青い始点を動かして離します。始点は配置専用です。掴む、移動する、Use を押す、離す、のどの操作でも描画は始まりません。離してから操作盤の **Cube**（3D時の **Sail** の位置）、**King**、**Orrery**、**Quiz** または **Run text** を押します。保持中の開始操作は予約されません。
- **Quiz** は現在のモードでランダムに1作選びます。答えは描き終わると表示し、途中で停止した回は伏せたままです。
- **Hide for me** は自分の端末でこのステーションの線を隠します。**Show for me** で再表示します。ほかの人の表示や共有中の線は残ります。
- **Stop** は続きの描画を止めます。**Clear** は共有中の線を消して始点の固定を解除します。作品を残すときは消さずに **Return pen** で返却します。次の方も描き直す前に明示的な消去が必要です。複数人のときは返却後約3秒、消去後約1秒待ってください。

## 自分の作品を描く

**Paste drawing here** にコマンドを貼るか、6桁の作品コードを入れて **Load code** を押します。取得した作品は入力欄に表示されます。モード、筆数、点数を確認して **Run text** で描画します。2Dと3Dの下書きは別々に手元で保持します。

| 例 | 2D board | 3D origin |
| --- | --- | --- |
| 開始 | `D 0 0` | `D 0 0 0` |
| 移動 | `M 999 999` | `M 120 -30 180` |
| 終了 | `U` | `U` |

1行に1命令、半角スペース区切りの整数です。2Dの左下は (0, 0)、右上は (999, 999) です。3Dは最初の点を原点とし、各軸は−999～999 mmです。1筆2～128点、合計2,048点、2Dは512筆、3Dは256筆までです。入力欄の貼り付け上限を考慮し、Windowsの改行を含め16,000文字以内で作ります。

**Load code** のときだけ `https://riluchi.github.io/MANUS-VI/codes.txt` から公開作例の一覧を取得します。入力したコード、貼り付けた絵、プレイヤー名をリクエストに含めません。照合は手元で行います。結果は既定で30秒間保持します。ワールド作者はCurated catalogのCache Secondsを0～300秒に設定できます。0で保持を無効にした場合も、再取得の間隔は10秒以上です。読込に失敗しても貼り付けと内蔵作例は使えます。ワールド作者はCurated catalogのURLをビルド前に指定できます。実行中のURL入力欄はありません。

## 権利表示

プログラムと説明書は © 2026 Riluchi、[MIT License](LICENSE.txt) です。帆船、フクロウ、Demon Core、雪の結晶、キング、天球儀、立方体は Riluchi 作、[MANUS-VI](https://github.com/Riluchi/MANUS-VI/tree/main/examples)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) です。再利用時は作者、出典、ライセンスと変更の有無を記載してください。

VRChat SDKとQvPenは外部依存です。それぞれの配布元の条件が適用されます。このパッケージはステーション用のファイルを収録し、SDKやQvPenのスクリプト、メッシュ、マテリアルは各プロジェクトに導入したものを参照します。
