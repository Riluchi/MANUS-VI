"""Check the one-page visitor guide and optionally fix copied Japanese text.

Some Chromium/Noto combinations map common kanji to same-looking dictionary
radicals in the PDF ToUnicode tables. Only fix those text mappings. The glyph
outlines, drawing paths, links and QR image must stay untouched.
"""
import argparse
from io import BytesIO
from pathlib import Path
import re
from unicodedata import normalize

from pypdf import PdfReader, PdfWriter

FILE = Path(__file__).resolve().parents[1] / "output/pdf/MANUS-VI.pdf"
STUDIO = "https://riluchi.github.io/MANUS-VI/"
URLS = {STUDIO, *(STUDIO + "#" + code for code in ("100001", "100002", "300001")),
        "https://github.com/Riluchi/MANUS-VI", "https://creativecommons.org/licenses/by/4.0/"}


def convert(entry):
    char = chr(int(entry[2], 16))
    if not 0x2F00 <= ord(char) <= 0x2FD5:
        return entry[0]
    return entry[1] + ("%04X>" % ord(normalize("NFKC", char))).encode("ascii")


def check(data):
    doc = PdfReader(BytesIO(data))
    if len(doc.pages) != 1:
        raise ValueError("Expected one A4 page")
    page = doc.pages[0]
    if abs(page.mediabox.width - 595) > 1 or abs(page.mediabox.height - 842) > 1:
        raise ValueError("A4 page size")
    text = "".join(page.extract_text().split())
    for word in ("みんなで当てよう", "入力", "中止", "消去", "キング", "指示をコピー",
                 "VRChat用にコピー", "100001", "100002", "300001", "CCBY4.0"):
        if word not in text:
            raise ValueError(f"Missing text: {word}")
    actions = [ref.get_object()["/A"] for ref in page["/Annots"]]
    if any(a["/S"] != "/URI" for a in actions) or {a["/URI"] for a in actions} != URLS:
        raise ValueError("Unexpected visitor links")


def fixed(data):
    writer = PdfWriter(clone_from=BytesIO(data))
    changed = False
    for font in writer.pages[0]["/Resources"]["/Font"].values():
        stream = font.get_object().get("/ToUnicode")
        if not stream:
            continue
        table = stream.get_object()
        before = table.get_data()
        after = re.sub(rb"(?m)^(<[a-fA-F0-9]+>[ \t]+<)(2[fF][0-9a-fA-F]{2})>$", convert, before)
        if after != before:
            table.set_data(after)
            changed = True
    if not changed:
        return data
    output = BytesIO()
    writer.write(output)
    return output.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fix", action="store_true")
    current = FILE.read_bytes()
    output = fixed(current) if parser.parse_args().fix else current
    check(output)
    if current != output:
        FILE.write_bytes(output)
    print("A4, text and six visitor destinations verified")
