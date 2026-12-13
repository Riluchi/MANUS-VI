"""Shared wire limits. Count a final CRLF even if a source file omitted it."""
from dataclasses import dataclass
from pathlib import Path

PASTE_LIMIT = 16_000
PARSER_LIMIT = 24_576


def lengths(data):
    lf = data.replace("\r\n", "\n")
    if not lf.endswith("\n"):
        lf += "\n"
    return len(lf), len(lf) + lf.count("\n")


class DrawingError(ValueError):
    """The complete drawing cannot be represented in the selected profile."""


@dataclass(frozen=True)
class Profile:
    coordinate: int
    strokes: int
    points: int
    characters: int


BASIC = Profile(100, 16, 128, 2048)
LETTERING = Profile(999, 256, 2048, PARSER_LIMIT)
EXTENDED = Profile(999, 512, 2048, PARSER_LIMIT)


@dataclass(frozen=True)
class Drawing:
    strokes: tuple
    data: str

    def __post_init__(self):
        if self.crlf > PASTE_LIMIT:
            raise DrawingError(f"CRLF {self.crlf:,} / 16,000 文字。線や曲線の分割数を減らしてください。")

    @property
    def crlf(self):
        return lengths(self.data)[1]

    @property
    def points(self):
        return sum(map(len, self.strokes))

    def save(self, path):
        Path(path).write_bytes(self.data.encode("ascii"))
