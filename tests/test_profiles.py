# SPDX-License-Identifier: MIT
"""Run the compiler-side interchange checks without the OPEN SDK."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from profiles import DEFAULT, TARGETS, compile_profile, decode, header


class ProfileTest(unittest.TestCase):
    def test_wire_order(self):
        self.assertEqual(len(set(TARGETS)), 22)
        self.assertEqual(list(compile_profile()), [19,20,4,5,0,1,21,3,19,20,4,5,7,8,6,3])
        self.assertEqual(compile_profile(ROOT/"pc/profiles/open-live.json"), compile_profile())

    def test_all_builtins(self):
        files = sorted((ROOT/"pc/profiles").glob("*.json"))
        self.assertEqual(len(files), 4)
        for path in files:
            settings = json.loads(path.read_text(encoding="utf-8"))
            with self.subTest(path=path.name):
                slots = compile_profile(path)
                self.assertEqual([TARGETS[i] for i in slots], settings["quick"] + settings["fx"])
                self.assertNotIn(settings["name"].encode(), header(slots))
                self.assertEqual(len(slots), 16)

    def test_reject_invalid_profile(self):
        for diff in ({"version": True}, {"version": 2}, {"name": " "}, {"name": "x"*33},
                     {"name": "a\nb"}, {"quick": ["level"]*7}, {"fx": ["unknown"]*8},
                     {"quick": [None]*8}, {"fx": [0]*8}, {"sideEffect": 1}):
            with self.subTest(fields=list(diff)), self.assertRaises(ValueError):
                decode(json.dumps({**DEFAULT, **diff}))
        for raw in ('{}', 'null', '[]', '{"version": 2, "version": 1}', 'x'*8193):
            with self.subTest(raw=raw[:12]), self.assertRaises(ValueError):
                decode(raw)

    def test_payload_bounds(self):
        for slots in (bytes(15), bytes(17), bytes([22])*16):
            with self.assertRaises(ValueError):
                header(slots)
        with tempfile.TemporaryDirectory() as folder:
            p = Path(folder)/"a.json"
            p.write_bytes(b" "*8193)
            with self.assertRaises(ValueError):
                compile_profile(p)


if __name__ == "__main__":
    unittest.main()
