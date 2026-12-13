"""Desktop drawing studio for 2D and 3D pen commands."""
from concurrent.futures import ThreadPoolExecutor
from math import cos, pi, sin
from pathlib import Path
import tkinter as tk
from tkinter import filedialog, ttk

from . import DrawingError
from .convert import FileConverter
from .export import save_pages
from .gui import Editor
from .outlines import MODES, VIEWS
from .solids import SOLIDS, solid
from .spatial import chess_king


class Preview(tk.Canvas):
    def __init__(self, parent):
        super().__init__(parent, background="#f8faf9", highlightthickness=0, width=340, height=310)
        self.drawing = None
        self.yaw, self.pitch = .68, .38
        self.cursor = None
        self.bind("<Configure>", lambda _: self.paint())
        self.bind("<ButtonPress-1>", self.press)
        self.bind("<B1-Motion>", self.rotate)
        self.bind("<ButtonRelease-1>", lambda _: setattr(self, "cursor", None))

    def press(self, event):
        self.cursor = event.x, event.y

    def rotate(self, event):
        if self.cursor and self.drawing and len(self.drawing.strokes[0][0]) == 3:
            x, y = self.cursor
            self.yaw += (event.x-x)*.012
            self.pitch = max(-pi/2, min(pi/2, self.pitch+(event.y-y)*.012))
            self.cursor = event.x, event.y
            self.paint()

    def paint(self):
        self.delete("all")
        if self.drawing is None:
            return
        w, h = self.winfo_width(), self.winfo_height()
        if min(w, h) < 5:
            return
        strokes = self.drawing.strokes
        spatial = len(strokes[0][0]) == 3
        if spatial:
            cy, sy = cos(self.yaw), sin(self.yaw)
            cp, sp = cos(self.pitch), sin(self.pitch)
            paths = [[(cy*x-sy*z, cp*y-sp*(sy*x+cy*z)) for x, y, z in stroke] for stroke in strokes]
            xs, ys = zip(*(p for path in paths for p in path))
            left, right, low, high = min(xs), max(xs), min(ys), max(ys)
        else:
            paths = strokes
            left, right, low, high = 0, 999, 0, 999
        zoom = min(max(1, w-56)/max(1, right-left), max(1, h-56)/max(1, high-low))
        cx, cy = (left+right)/2, (low+high)/2
        for index, path in enumerate(paths):
            flat = [v for x, y in path for v in (w/2+(x-cx)*zoom, h/2-(y-cy)*zoom)]
            self.create_line(*flat, width=2, fill="#183f47", capstyle="round", joinstyle="round")
            if not index:
                start = flat[:2]
        if spatial:
            x, y = start
            self.create_oval(x-3, y-3, x+3, y+3, fill="#c56125", outline="")


class DrawingPane(ttk.Frame):
    def __init__(self, root, parent, *, files=False):
        super().__init__(parent, padding=16)
        self.root = root
        self.files = files
        self.path = None
        self.drawing = None
        self.pending = self.polling = self.future = None
        self.generation = 0
        self.worker = ThreadPoolExecutor(max_workers=1) if files else None
        self.converter = FileConverter() if files else None
        self.columnconfigure(1, weight=1)
        self.rowconfigure(0, weight=1)
        controls = ttk.Frame(self, padding=(0, 0, 18, 0))
        controls.grid(row=0, column=0, sticky="nw")
        self.controls = controls
        self.options = {}
        self.fields = {}
        self.row = 0
        if files:
            choose_bar = ttk.Frame(controls)
            choose_bar.grid(row=self.row, sticky="ew")
            ttk.Button(choose_bar, text="ファイルを開く…", command=self.choose).pack(side="left")
            examples = ttk.Menubutton(choose_bar, text="作例")
            examples.pack(side="left", padx=(5, 0))
            menu = tk.Menu(examples, tearoff=False)
            examples.configure(menu=menu)
            directory = Path(__file__).with_name("examples")
            for caption, name in (("家 (FBX)", "house-ascii.fbx"), ("四面体 (STL)", "tetrahedron-ascii.stl"),
                                  ("ヨット (SVG)", "curves.svg")):
                menu.add_command(label=caption, command=lambda path=directory/name: self.open_path(path))
            self.row += 1
            self.filename = tk.StringVar(value="TXT ・ FBX ・ STL ・ SVG")
            ttk.Label(controls, textvariable=self.filename, wraplength=235).grid(row=self.row, sticky="w", pady=6)
            self.row += 1
        else:
            self.menu("shape", "立体", {**SOLIDS, "king": "チェスのキング"}, "box")
        self.entry("size", "最長寸法 (mm)", "400")
        if files:
            self.menu("mode", "抽出する線", MODES, "outline")
            self.menu("view", "外周を決める視点", VIEWS, "iso")
            self.entry("angle", "折れ目の角度 (°)", "35")
            self.entry("tolerance", "簡略化の許容誤差", "0.75")
            self.unit = ttk.Label(controls, text="3Dはmm、SVGは999グリッド単位")
            self.unit.grid(row=self.row, sticky="w")
            self.row += 1
        else:
            self.entry("detail", "円の分割数", "24")
        self.preview = Preview(self)
        self.preview.grid(row=0, column=1, sticky="nsew")
        self.hint = ttk.Label(self, text="ドラッグで回転　・　橙の点が描画の始点")
        self.hint.grid(row=1, column=1, sticky="w", pady=6)
        self.status = tk.StringVar()
        ttk.Label(self, textvariable=self.status, wraplength=630).grid(row=2, columnspan=2, sticky="w", pady=8)
        bar = ttk.Frame(self)
        bar.grid(row=3, columnspan=2, sticky="e")
        self.copy_button = ttk.Button(bar, text="描画データをコピー", command=self.copy)
        self.copy_button.pack(side="left", padx=4)
        self.save_button = ttk.Button(bar, text="TXTに保存…", command=self.save)
        self.save_button.pack(side="left")
        for value in self.options.values():
            value.trace_add("write", self.changed)
        self.changed()

    def field(self, key, caption, widget, value):
        ttk.Label(self.controls, text=caption).grid(row=self.row, sticky="w", pady=(7, 2))
        widget.grid(row=self.row+1, sticky="ew")
        self.row += 2
        self.fields[key] = widget
        self.options[key] = value

    def entry(self, key, caption, default):
        value = tk.StringVar(value=default)
        self.field(key, caption, ttk.Entry(self.controls, textvariable=value, width=26), value)

    def menu(self, key, caption, choices, default):
        value = tk.StringVar(value=choices[default])
        menu = ttk.Combobox(self.controls, values=list(choices.values()), textvariable=value, state="readonly", width=23)
        self.field(key, caption, menu, value)

    def choose(self):
        filename = filedialog.askopenfilename(parent=self.root, title="ペンでなぞるファイルを選択",
                                              filetypes=[("筆跡・3Dモデル・SVG", "*.txt *.fbx *.stl *.svg"), ("筆跡", "*.txt"),
                                                         ("FBX", "*.fbx"), ("STL", "*.stl"), ("SVG", "*.svg")])
        if filename:
            self.open_path(filename)

    def open_path(self, path):
        self.path = Path(path)
        self.filename.set(self.path.name)
        self.options["tolerance"].set("1.5" if self.path.suffix.lower() == ".svg" else "0.75")

    def display(self, drawing, message):
        self.drawing = self.preview.drawing = drawing
        self.preview.paint()
        self.status.set(message)
        for button in (self.copy_button, self.save_button):
            button.state(["!disabled"] if drawing else ["disabled"])

    def changed(self, *_):
        self.generation += 1
        if self.pending is not None:
            self.after_cancel(self.pending)
            self.pending = None
        if self.future is not None:
            self.future.cancel()
        if self.polling is not None:
            self.after_cancel(self.polling)
            self.polling = None
        svg = self.files and self.path and self.path.suffix.lower() == ".svg"
        txt = self.files and self.path and self.path.suffix.lower() == ".txt"
        king = not self.files and self.options["shape"].get() == "チェスのキング"
        for key, field in self.fields.items():
            disabled = txt or ((svg and key in ("size", "mode", "view", "angle")) or (king and key in ("size", "detail")))
            field.state(["disabled"] if disabled else ["!disabled"])
        self.hint.configure(text="2D描画面　999 × 999" if svg else "ドラッグで回転　・　橙の点が描画の始点")
        if self.files and self.path is None:
            self.display(None, "変換するファイルを選んでください。")
            return
        self.display(None, "筆跡を生成中…")
        self.pending = self.after(100 if self.files else 35, self.refresh)

    def refresh(self):
        self.pending = None
        value = {k: v.get() for k, v in self.options.items()}
        try:
            if not self.files:
                shape = self.fields["shape"].current()
                names = [*SOLIDS, "king"]
                drawing = (chess_king() if names[shape] == "king" else
                           solid(names[shape], size=int(value["size"]), detail=int(value["detail"])))
                self.ready(drawing)
                return
            options = {"tolerance": float(value["tolerance"])}
            if self.path.suffix.lower() not in (".svg", ".txt"):
                options.update(size=int(value["size"]), angle=float(value["angle"]),
                               mode=list(MODES)[self.fields["mode"].current()],
                               view=list(VIEWS)[self.fields["view"].current()])
            self.future = self.worker.submit(self.converter.convert, self.path, **options)
            self.poll(self.future, self.generation)
        except DrawingError as exc:
            self.display(None, str(exc))
        except ValueError:
            self.display(None, "寸法・分割数は整数、角度・許容誤差は数値で入力してください。")

    def poll(self, future, generation):
        self.polling = None
        if generation != self.generation:
            return
        if not future.done():
            self.polling = self.after(35, self.poll, future, generation)
            return
        try:
            self.ready(future.result())
        except (DrawingError, OSError) as exc:
            self.display(None, str(exc))

    def ready(self, drawing):
        dim = len(drawing.strokes[0][0])
        self.hint.configure(text="2D描画面　999 × 999" if dim == 2 else "ドラッグで回転　・　橙の点が描画の始点")
        self.display(drawing, f"{dim}D　・　{len(drawing.strokes)} 筆　・　{drawing.points:,} 点　・　CRLF {drawing.crlf:,} / 16,000 文字")

    def copy(self):
        if self.drawing:
            try:
                self.root.clipboard_clear()
                self.root.clipboard_append(self.drawing.data)
                self.status.set("描画データをコピーしました。")
            except tk.TclError:
                self.status.set("クリップボードを開けません。TXTに保存できます。")
        return "break"

    def save(self):
        if self.drawing:
            stem = self.path.stem if self.files else self.options["shape"].get()
            if self.files and self.path.suffix.lower() == ".txt":
                stem += "-copy"
            path = filedialog.asksaveasfilename(parent=self.root, initialfile=stem+".txt",
                                                defaultextension=".txt", filetypes=[("描画データ", "*.txt")])
            if path:
                try:
                    save_pages([self.drawing], path, kanjivg=False)
                    self.status.set(f"{Path(path).name} を保存しました。")
                except (DrawingError, OSError) as exc:
                    self.status.set(str(exc))
        return "break"

    def close(self):
        for job in (self.pending, self.polling):
            if job is not None:
                self.after_cancel(job)
        if self.worker:
            self.worker.shutdown(wait=False, cancel_futures=True)


class Studio:
    def __init__(self, root, *, text_first=False):
        self.root = root
        root.title("MANUS VI · Drawing Studio")
        root.geometry("880x610")
        root.minsize(650, 555)
        self.tabs = ttk.Notebook(root)
        self.tabs.pack(expand=True, fill="both", padx=8, pady=8)
        self.solids = DrawingPane(root, self.tabs)
        self.files = DrawingPane(root, self.tabs, files=True)
        text_frame = ttk.Frame(self.tabs)
        self.text = Editor(root, text_frame)
        for widget, name in ((self.solids, "基本立体"), (self.files, "ファイル変換"), (text_frame, "文字")):
            self.tabs.add(widget, text=name)
        self.tabs.select(text_frame if text_first else self.solids)
        if text_first:
            self.text.input.focus_set()
        root.bind("<Control-Return>", lambda _: self.active().copy())
        root.bind("<Control-s>", lambda _: self.active().save())
        root.protocol("WM_DELETE_WINDOW", self.close)

    def active(self):
        return (self.solids, self.files, self.text)[self.tabs.index("current")]

    def close(self):
        self.files.close()
        self.solids.close()
        self.root.destroy()


def main(*, text_first=False):
    root = tk.Tk()
    Studio(root, text_first=text_first)
    root.mainloop()
