"""Check the Unity source tree and, optionally, a trusted MANUS-VI release archive.

No Unity installation or extraction needed. Generated programs are matched by
GUID. Verify their bytes using the separately published release checksum.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import re
import tarfile

ROOT = Path(__file__).resolve().parents[1]
UNITY = ROOT / "unity"
TRAIL = UNITY / "Assets/AITrail"
NAMES = ("TrailAnchorGrip", "TrailInput", "TrailPlayer", "TrailSpatialAnchor",
         "TrailStationMode", "ManusCatalog", "ManusGallery", "ManusTurn")
SAMPLES = ("DemonCore", "King", "Orbit", "Owl", "Sail", "Snow")
URL = b"https://riluchi.github.io/MANUS-VI/codes.txt"


def require(condition, label):
    if not condition:
        raise ValueError(str(label))


def guid(data):
    match = re.search(rb"^guid: ([a-f0-9]{32})\s*$", data, re.M)
    require(match, "Missing Unity GUID")
    return match[1].decode("ascii")


def check_station_bindings(files):
    """Check the serialized Worlds 3.10.6 component values before exporting a patch."""
    prefab = files["Assets/AITrail/Station/MANUS-VI.prefab"][1]
    components = re.split(rb"(?m)^--- !u!\d+ &-?\d+\s*$", prefab)
    owners = {}
    for name in ("TrailPlayer", "TrailSpatialAnchor", "TrailStationMode", "ManusGallery", "TrailAnchorGrip"):
        stem = f"Assets/AITrail/Runtime/{name}"
        ref, asset, _ = files[stem + ".asset"]
        marker = b"programSource: {fileID: 11400000, guid: " + ref.encode() + b","
        matches = [entry for entry in components if marker in entry]
        require(len(matches) == 1, f"Expected one {name}")
        obj = re.search(rb"m_GameObject: \{fileID: (-?\d+)\}", matches[0])
        require(obj, f"Missing GameObject for {name}")
        owners[name] = obj[1]
        if name != "TrailAnchorGrip":
            # UdonSharp BehaviourSyncMode.Manual = 4, VRChat Networking.SyncType.Manual = 3.
            require(b"[UdonBehaviourSyncMode(BehaviourSyncMode.Manual)]" in files[stem + ".cs"][1], name)
            require(re.search(rb"(?m)^  behaviourSyncMode: 4\r?$", asset), f"Manual program: {name}")
            require(re.search(rb"(?m)^  _syncMethod: 3\r?$", matches[0]), f"Manual instance: {name}")
    grip = owners.pop("TrailAnchorGrip")
    require(len(set(owners.values())) == 1 and grip not in owners.values(), "Separate placement and playback")
    key = b"m_GameObject: {fileID: " + grip + b"}"
    pickups = [entry for entry in components if key in entry and b"  UseText:" in entry]
    require(len(pickups) == 1 and re.search(rb"(?m)^  UseText: *(?:''|\"\")?\r?$", pickups[0]),
            "Origin must have no drawing prompt")


def source():
    ids, files, programs = set(), {}, {}
    for entry in sorted((UNITY / "Assets").rglob("*")):
        require(not entry.is_symlink(), entry)
        if entry.suffix == ".meta":
            require(entry.with_suffix("").exists(), entry)
            continue
        meta = Path(str(entry) + ".meta").read_bytes()
        ref = guid(meta)
        require(ref not in ids, entry)
        ids.add(ref)
        if entry.is_file():
            files[entry.relative_to(UNITY).as_posix()] = (ref, entry.read_bytes(), meta)
    for name in NAMES:
        base = "Assets/AITrail/Runtime/" + name
        ref, data, _ = files[base + ".asset"]
        require(b"sourceCsScript: {fileID: 11500000, guid: " +
                files[base + ".cs"][0].encode() in data, name)
        target = re.search(rb"serializedUdonProgramAsset: \{fileID: \d+, guid: ([a-f0-9]{32})", data)
        require(target and target[1].decode() not in ids, name)
        ids.add(target[1].decode())
        programs[f"Assets/SerializedUdonPrograms/{ref}.asset"] = target[1].decode()
    for name in SAMPLES:
        pen = "Snowflake" if name == "Snow" else name
        require((ROOT / f"examples/{name}.txt").read_bytes() ==
                (TRAIL / f"Station/Gallery/{pen}.txt").read_bytes(), name)
    require((ROOT / "LICENSE").read_text() == (TRAIL / "Station/LICENSE.txt").read_text(), "MIT")
    require(URL in (TRAIL / "Runtime/ManusCatalog.cs").read_bytes(), "URL")
    require(URL in (TRAIL / "Station/MANUS-VI.prefab").read_bytes(), "Prefab URL")
    require(len(files) == 31 and len(programs) == 8, "Review any new dependencies")
    check_station_bindings(files)
    print(f"{len(files)} authored assets, {len(programs)} program references, {len(SAMPLES)} drawings")
    return files, programs


def check_archive(path, files, programs):
    seen, folders, names = set(), set(), set()
    with tarfile.open(path, "r:gz") as tar:
        for entry in tar:
            if entry.isdir():
                require(re.fullmatch("[a-f0-9]{32}", entry.name), entry.name)
                continue
            require(entry.isfile() and entry.name not in names, entry.name)
            names.add(entry.name)
            match = re.fullmatch(r"([a-f0-9]{32})/(asset|asset\.meta|pathname|preview\.png)", entry.name)
            require(match, entry.name)
            folders.add(match[1])
        for ref in folders:
            def read(name):
                return tar.extractfile(f"{ref}/{name}").read()
            where = read("pathname").decode("utf8").rstrip("\0\r\n")
            require(where not in seen, where)
            seen.add(where)
            meta, data = read("asset.meta"), read("asset")
            require(guid(meta) == ref, where)
            if where in programs:
                require(programs[where] == ref and b"serializedProgramCompressedBytes:" in data, where)
            else:
                require(files.get(where) == (ref, data, meta), where)
    require(seen == files.keys() | programs.keys(), "Package file set")
    print(f"{len(seen)} package entries. SHA256 {sha256(path.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, nargs="?")
    args = parser.parse_args()
    expected = source()
    if args.archive:
        check_archive(args.archive, *expected)
