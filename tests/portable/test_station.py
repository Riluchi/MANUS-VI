"""Regression checks for the station assets that ship beside the Udon source."""
from pathlib import Path
import re
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from tools import check_station


class StationMetadata(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets, _ = check_station.source()

    def corrupt(self, suffix, pattern, replacement):
        assets = self.assets.copy()
        key = "Assets/AITrail/" + suffix
        ref, data, meta = assets[key]
        edited, count = re.subn(pattern, replacement, data, count=1)
        self.assertEqual(count, 1)
        self.assertNotEqual(edited, data)
        assets[key] = ref, edited, meta
        with self.assertRaises(ValueError):
            check_station.check_station_bindings(assets)

    def test_obsolete_origin_action(self):
        self.corrupt("Station/MANUS-VI.prefab", rb"(?m)^  UseText: *''\r?$", b"  UseText: Draw 3D sample")

    def test_stale_player_program(self):
        self.corrupt("Runtime/TrailPlayer.asset", b"behaviourSyncMode: 4", b"behaviourSyncMode: 2")

    def test_unresolved_prefab_sync(self):
        player = self.assets["Assets/AITrail/Runtime/TrailPlayer.asset"][0].encode()
        self.corrupt("Station/MANUS-VI.prefab",
                     rb"_syncMethod: 3(?=\r?\n  serializedProgramAsset: [^\n]*\n  programSource: \{fileID: 11400000, guid: " + player + rb",)",
                     b"_syncMethod: 0")


if __name__ == "__main__":
    unittest.main()
