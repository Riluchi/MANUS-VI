"""Run on an extracted Studio folder. Exercise Tk without changing the user's clipboard."""
from pathlib import Path
import sys
import time
import tkinter as tk
from types import SimpleNamespace
from unittest.mock import patch


def main(folder):
    sys.path.insert(0, str(folder))
    from traildraw.studio import Studio

    root = tk.Tk()
    root.withdraw()
    app = Studio(root)

    def wait_for(predicate):
        deadline = time.monotonic()+10
        while not predicate():
            root.update()
            if time.monotonic() > deadline:
                raise RuntimeError("Tk update timed out: " + app.active().status.get())
            time.sleep(.01)

    try:
        pane = app.solids
        wait_for(lambda: pane.drawing)
        assert pane.drawing.data.startswith("D 0 0 0\n")
        pane.fields["shape"].current(1)
        assert pane.copy_button.instate(["disabled"])
        wait_for(lambda: pane.drawing)
        preview = pane.preview
        with patch.object(preview, "winfo_width", return_value=420), patch.object(preview, "winfo_height", return_value=420):
            preview.paint()
            before = preview.coords(preview.find_all()[0])
            preview.press(SimpleNamespace(x=15, y=25))
            preview.rotate(SimpleNamespace(x=55, y=85))
            assert before != preview.coords(preview.find_all()[0])
        app.tabs.select(app.files)
        pane = app.files
        for name in ("examples/Owl.txt", "examples/King.txt", "traildraw/examples/curves.svg",
                     "traildraw/examples/tetrahedron-ascii.stl"):
            pane.open_path(folder/name)
            wait_for(lambda: pane.drawing)
            assert pane.drawing.crlf <= 16_000
            if name.endswith(".txt"):
                assert pane.fields["size"].instate(["disabled"])
                assert pane.drawing.data == (folder/name).read_text(encoding="ascii")
            with patch.object(root, "clipboard_clear"), patch.object(root, "clipboard_append") as append:
                pane.copy_button.invoke()
                append.assert_called_once_with(pane.drawing.data)
            output = Path(name).name + ".saved.txt"
            with patch("tkinter.filedialog.asksaveasfilename", return_value=output):
                pane.save_button.invoke()
            assert Path(output).read_bytes() == pane.drawing.data.encode("ascii")
        invalid = Path("missing-U.txt")
        invalid.write_bytes(b"D 0 0\nM 1 1\n")
        pane.open_path(invalid)
        wait_for(lambda: "Missing final U" in pane.status.get())
        assert pane.drawing is None and pane.copy_button.instate(["disabled"])
        app.tabs.select(2)
        editor = app.text
        editor.input.insert("1.0", "予約席"*50)
        wait_for(lambda: len(editor.pages) > 1)
        editor.next.invoke()
        assert editor.index == 1 and editor.pages[1].crlf <= 16_000
        editor.input.insert("end", "🪑")
        wait_for(lambda: not editor.pages)
        assert editor.copy_button.instate(["disabled"])
    finally:
        app.close()
    print("OK Tk · rotation, open/preview, save, simulated copy, invalidation, text pagination")


if __name__ == "__main__":
    main(Path(sys.argv[1]).resolve())
