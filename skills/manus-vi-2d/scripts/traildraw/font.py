"""Single-line glyph geometry. Only requested Japanese glyphs are read from disk."""
from functools import lru_cache
import json
from pathlib import Path
import unicodedata

# Each xy pair is one point. A space lifts the pen. Lowercase descenders use row 8.
GRID = {
    "A": "062046 1434", "B": "060030413223034344353606",
    "C": "4130100105153645", "D": "06002041452506",
    "E": "40000646 0333", "F": "060040 0333", "G": "4130100105153646454323",
    "H": "0006 0343 4046", "I": "0030 1016 0636", "J": "1040 3035160504",
    "K": "0006 400346", "L": "000646", "M": "0600234046", "N": "06004640",
    "O": "103041453616050110", "P": "06003041423303",
    "Q": "103041453616050110 2447", "R": "06003041423303 2346",
    "S": "413010010213334445361605", "T": "0040 2026", "U": "000516364540",
    "V": "002640", "W": "0016223640", "X": "0046 4006", "Y": "002340 2326",
    "Z": "00400646",
    "a": "42321203051535444246", "b": "0006 0413324345351605",
    "c": "4332120305153645", "d": "4046 4433120305153645",
    "e": "04444332120305153645", "f": "1612112030 0333",
    "g": "423212030515364442463817", "h": "0006 0413324346",
    "i": "2021 2326", "j": "3031 33371808", "k": "0006 420446",
    "l": "202536", "m": "0206 041322262423324346", "n": "0206 0413324346",
    "o": "123243453616050312", "p": "0208 0312324345351605",
    "q": "4232120305153644 4248", "r": "0206 04133243",
    "s": "43321203143445361605", "t": "20253645 0242",
    "u": "0205153644434246", "v": "022642", "w": "0216233642",
    "x": "0246 4206", "y": "021636 42361708", "z": "02420646",
    "0": "103041453616050110", "1": "022026 0646", "2": "0110304142030646",
    "3": "001030414233134344353606", "4": "3036 300444", "5": "400003234445361605",
    "6": "403012030515364544332303", "7": "004016",
    "8": "103041423313020110 1333434445361605040313",
    "9": "4333130201103041453616", "(": "30010536", ")": "10414516",
    ",": "2526", ".": "2526", "_": "0646", "-": "0343", "+": "0343 2125",
    ":": "2122 2526", ";": "2122 2517", "/": "0640", "\\": "0046",
    "!": "2024 2526", "?": "01103041422324 2526", "'": "2022",
    '"': "1012 3032", "#": "1016 3036 0242 0444", "$": "413010010213334445361605 2027",
    "%": "0640 0010110100 3545463635", "&": "461201102031220405163643",
    "*": "0145 4105 2026", "=": "0242 0444", "<": "400346", ">": "004306",
    "@": "45361605011030414535333222132333", "[": "30101636", "]": "10303616",
    "^": "032043", "`": "1021", "{": "3021220314242536", "}": "1021224314242516",
    "|": "2026", "~": "0413233443", "キ": "0241 0443 1036", "ー": "0343",
    "「": "401016", "」": "303606", "『": "401016 412125", "』": "303606 212505",
    "【": "30101636 10030516", "】": "10303616 30434536",
    "〈": "301336", "〉": "103316", "《": "301336 402346", "》": "103316 002306",
    "→": "0343 214325", "←": "4303 210325", "↑": "2620 022042",
    "↓": "2026 042644", "×": "0145 4105", "…": "0506 2526 4546",
}
DB_PATH = Path(__file__).with_name("kanjivg.jsonl")


@lru_cache(maxsize=1)
def _index():
    # Build a small index of byte offsets once. Parse only requested outlines.
    offsets = {}
    with DB_PATH.open("rb") as stream:
        while True:
            offset = stream.tell()
            record = stream.readline()
            if not record:
                return offsets
            code = int(record[1:record.index(b",")])
            offsets[code] = offset


def normalize(value):
    # Limit compatibility folding to full/half-width forms. Preserve other characters.
    value = value.replace("\r\n", "\n").replace("\r", "\n")
    return unicodedata.normalize("NFC", "".join(
        unicodedata.normalize("NFKC", ch) if 0xFF01 <= ord(ch) <= 0xFF9F else ch
        for ch in value))


@lru_cache(maxsize=1024)
def glyph(ch):
    """Return immutable strokes in native units, or raise KeyError for a missing glyph."""
    if ch in GRID:
        return tuple(tuple((int(s[i]), int(s[i+1])) for i in range(0, len(s), 2))
                     for s in GRID[ch].split())
    offset = _index().get(ord(ch))
    if offset is None:
        raise KeyError(ch)
    with DB_PATH.open("rb") as stream:
        stream.seek(offset)
        code, paths = json.loads(stream.readline())
    if code != ord(ch):
        raise ValueError("Glyph index mismatch")
    return tuple(tuple(tuple(point) for point in path) for path in paths)


def advance(ch):
    if ch == " ":
        return .42
    if ch == "　":
        return 1.04
    return .78 if ch in GRID else 1.04
