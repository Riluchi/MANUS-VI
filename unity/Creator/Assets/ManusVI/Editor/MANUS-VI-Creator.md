# MANUS-VI Creator

ワールド用の描画ステーションと、Windows 用の Drawing Studio が含まれます。通常版と同じステーションを使います。VRChat SDK と QvPen は別途導入します。ステーションの設置方法は [MANUS-VI.md](../../AITrail/Station/MANUS-VI.md) をご覧ください。

## Drawing Studio を取り出す

1. Unity の **Tools → MANUS-VI → Export Drawing Studio ZIP...** を選びます。
2. ZIP の保存先フォルダーを選びます。プロジェクト外の書き込み可能な場所をおすすめします。キャンセルした場合は何も保存しません。同名ファイルは上書きしません。
3. 保存した `manus-vi-studio.zip` 全体を展開します。Python 3.10 以降と Tcl/Tk を用意し、Windows では展開先の `OpenStudio.cmd` を自分で開きます。詳しい使い方は ZIP 内の `README.md` にあります。

**動作例**　Drawing Studio で `examples/Owl.txt` を開き、プレビューを確認して「描画データをコピー」を押します。ワールドの **Take pen → 2D board** を選び、入力欄へ貼り付けて **Run text** を押します。立体作品の `examples/King.txt` では **3D origin** を選び、始点を移動してから再生します。

## 書き出しの仕様

ZIP は Unity Editor 専用の `Assets/ManusVI/Editor/manus-vi-studio.zip.bytes` に収録されています。インポート時の自動書き出し、ZIP の展開、アプリの起動、外部への送信はありません。メニュー操作時に SHA-256 を確認して ZIP を保存します。チェックに失敗した場合は Creator 版の全アセットを再度インポートしてください。

エクスポーターと本書は © 2026 Riluchi、[MIT License](../../AITrail/Station/LICENSE.txt) です。Drawing Studio の同梱物の条件は、展開先の `LICENSE`、`licenses/`、`traildraw/NOTICE.md`、`traildraw/fbx/ufbx-LICENSE.txt`、`examples/LICENSE.md` を参照してください。
