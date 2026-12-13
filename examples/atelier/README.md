# 2Dと3Dの制作例

公開した2つのスキルを新しいフォルダーに導入し、それぞれで制作しました。絵の構成はPython、線の分割と文字数検査はスキル内の `traildraw` が担当します。描画に使うファイルはTXTです。PNGは同じ座標列の確認用です。

| [星図で眠る猫](star-atlas-cat.txt) | [遊覧気球](sightseeing-balloon.txt) |
| --- | --- |
| ![星図で眠る猫](star-atlas-cat.png) | ![遊覧気球の4方向プレビュー](sightseeing-balloon.png) |
| 2D · 127筆 · 1,172点 · 13,222字 | 3D · 53筆 · 749点 · 11,157字 |
| [曲線と左右対称の使い方](../../tools/lessons/cat.py) | [曲面の輪郭と始点の決め方](../../tools/lessons/balloon.py) |

文字数は末尾を含めて改行をCRLFとした場合です。気球はワールドで水色の始点を台から持ち上げ、空いている場所で放してから描くと籠までよく見えます。気球の大きさは幅468 × 高さ781 × 奥行468 mmです。始点は球皮の下部開口の右縁で、そこから下に218 mm、上に563 mmの余裕を取ってください。

## 絵を試す

1. 上のTXTを開いて **Download raw file**。 [Webスタジオ](https://riluchi.github.io/MANUS-VI/)の **読込** に渡します。
2. 再生して、気球はドラッグで向きも確認します。**VRChat 用にコピー** を押します。
3. ワールドで **Take pen**。猫は **2D board**、気球は **3D origin** を選びます。入力欄を空にして貼り付け、**Run text**。
4. これらは制作過程も含めた追加作例です。固定の6桁番号は割り当てていません。

## ソースから再生成

Python 3.10以上を使い、リポジトリのルートで次のコマンドを実行します。2Dと3Dのスキルはそれぞれ独立しているため、コマンドを分けています。生成先には新しいファイル名を指定してください。

```sh
python -I -B tools/lessons/cat.py skills/manus-vi-2d/scripts cat.txt
python -I -B tools/lessons/balloon.py skills/manus-vi-3d/scripts balloon.txt
```

Artwork © 2026 Riluchi · [CC BY 4.0](../LICENSE.md). Python code · [MIT](../../LICENSE).
