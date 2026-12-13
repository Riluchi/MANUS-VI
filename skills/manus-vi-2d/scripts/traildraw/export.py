"""Store complete documents with stable encodings and archive member names."""
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from . import DrawingError


def save_pages(pages, destination, *, kanjivg=True):
    path = Path(destination)
    archive = path.suffix.lower() == ".zip"
    if not archive and len(pages) != 1:
        raise DrawingError(f"全{len(pages)}ページです。保存先に .zip を指定してください。")
    if not archive and path.suffix.lower() != ".txt":
        raise DrawingError("保存先の拡張子は .txt または .zip を指定してください。")
    with NamedTemporaryFile(dir=path.parent, delete=False) as f:
        temp = Path(f.name)
    try:
        if archive:
            with ZipFile(temp, "w") as bundle:
                if kanjivg:
                    bundle.comment = (
                        "KanjiVG strokes (c) 2009-2026 Ulrich Apel, converted to polylines. "
                        "https://kanjivg.tagaini.net/ | CC BY-SA 3.0 "
                        "https://creativecommons.org/licenses/by-sa/3.0/"
                    ).encode("ascii")
                for index, page in enumerate(pages, 1):
                    entry = ZipInfo(f"page-{index:03}.txt")
                    bundle.writestr(entry, page.data.encode("ascii"), compress_type=ZIP_DEFLATED)
        else:
            pages[0].save(temp)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)
