"""Live editor. The preview reads the same quantized strokes as the exported data."""
import tkinter as tk
from tkinter import filedialog, ttk

from . import DrawingError, text_pages
from .export import save_pages


class Editor:
    def __init__(self, root, parent=None):
        self.root = root
        host = root if parent is None else parent
        if parent is None:
            root.title("MANUS VI · 文字を描く")
            root.geometry("820x570")
            root.minsize(560, 420)
        host.columnconfigure(0, weight=1)
        host.rowconfigure(0, weight=1)
        body = ttk.Frame(host, padding=18)
        body.grid(sticky="nsew")
        body.columnconfigure(0, weight=2, uniform="content")
        body.columnconfigure(1, weight=3, uniform="content")
        body.rowconfigure(1, weight=1)
        ttk.Label(body, text="描く文字").grid(row=0, column=0, sticky="w", pady=(0, 8))
        ttk.Label(body, text="ペンプレビュー").grid(row=0, column=1, sticky="w", padx=(14, 0), pady=(0, 8))
        self.input = tk.Text(body, wrap="char", undo=True, width=16, height=8, padx=10, pady=10,
                             font=("Yu Gothic UI", 14), relief="solid", borderwidth=1)
        self.input.grid(row=1, column=0, sticky="nsew")
        self.canvas = tk.Canvas(body, background="#faf9f5", highlightthickness=0, width=260, height=260)
        self.canvas.grid(row=1, column=1, sticky="nsew", padx=(14, 0))
        self.canvas.bind("<Configure>", lambda _: self.paint())

        self.status = tk.StringVar()
        ttk.Label(body, textvariable=self.status, wraplength=510).grid(
            row=2, column=0, columnspan=2, sticky="w", pady=(10, 6))
        bar = ttk.Frame(body)
        bar.grid(row=3, column=0, columnspan=2, sticky="ew")
        bar.columnconfigure(2, weight=1)
        self.previous = ttk.Button(bar, text="前のページ", command=lambda: self.select(-1))
        self.next = ttk.Button(bar, text="次のページ", command=lambda: self.select(1))
        self.copy_button = ttk.Button(bar, text="このページをコピー", command=self.copy)
        self.save_button = ttk.Button(bar, text="全体を保存", command=self.save)
        for column, button in ((0, self.previous), (1, self.next), (3, self.copy_button), (4, self.save_button)):
            button.grid(row=0, column=column, padx=(0, 4))
        self.pages = []
        self.index = 0
        self.value = None
        self.pending = None
        self.input.bind("<<Modified>>", self.changed)
        if parent is None:
            root.bind("<Control-Return>", lambda _: self.copy())
            root.bind("<Control-s>", lambda _: self.save())
        self.refresh()
        self.input.focus_set()

    def changed(self, _event):
        if self.input.edit_modified():
            self.input.edit_modified(False)
            if self.pending:
                self.root.after_cancel(self.pending)
            self.pending = self.root.after(45, self.refresh)

    def refresh(self):
        if self.pending:
            self.root.after_cancel(self.pending)
            self.pending = None
        value = self.input.get("1.0", "end-1c")
        if self.value == value:
            return bool(self.pages)
        self.value = value
        self.index = 0
        try:
            self.pages = text_pages(value)
        except DrawingError as exc:
            self.pages = []
            self.status.set(str(exc))
        self.show()
        return bool(self.pages)

    def show(self):
        count = len(self.pages)
        for button, enabled in ((self.previous, self.index > 0), (self.next, self.index+1 < count),
                                (self.copy_button, count), (self.save_button, count)):
            button.state(["!disabled"] if enabled else ["disabled"])
        if count:
            doc = self.pages[self.index]
            self.status.set(f"{self.index+1} / {count} ページ　 ·　{len(doc.strokes)} 筆　 ·　{doc.points} 点　 ·　CRLF {doc.crlf:,} / 16,000 文字")
        self.paint()

    def select(self, delta):
        if self.refresh() and 0 <= self.index+delta < len(self.pages):
            self.index += delta
            self.show()

    def paint(self):
        self.canvas.delete("all")
        if not self.pages:
            return
        w, h = self.canvas.winfo_width(), self.canvas.winfo_height()
        side = max(1, min(w, h)-12)
        x0, y0 = (w-side)/2, (h-side)/2
        for path in self.pages[self.index].strokes:
            coords = [v for x, y in path for v in (x0+x/999*side, y0+(999-y)/999*side)]
            self.canvas.create_line(*coords, fill="#162d38", width=max(1.4, side/290),
                                    capstyle="round", joinstyle="round")

    def copy(self):
        if self.refresh():
            try:
                self.root.clipboard_clear()
                self.root.clipboard_append(self.pages[self.index].data)
                self.status.set(f"{self.index+1} / {len(self.pages)} ページの描画データをコピーしました。")
            except tk.TclError:
                self.status.set("クリップボードを開けません。もう一度コピーするか、全体を保存してください。")
        return "break"

    def save(self):
        if self.refresh():
            ext = ".txt" if len(self.pages) == 1 else ".zip"
            name = filedialog.asksaveasfilename(parent=self.root, defaultextension=ext,
                                                initialfile="drawing"+ext, filetypes=[("描画データ", "*"+ext)])
            if name:
                try:
                    save_pages(self.pages, name)
                    self.status.set(f"全{len(self.pages)}ページを保存しました。")
                except (DrawingError, OSError) as exc:
                    self.status.set(str(exc))
        return "break"


def main():
    root = tk.Tk()
    Editor(root)
    root.mainloop()
