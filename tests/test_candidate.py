# SPDX-License-Identifier: MIT
"""Check the real offline build and refuse mismatches without editing any file."""
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import check_candidate as check

root = None


class Candidate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if root is None:
            raise unittest.SkipTest("Supply the local default Pro build tree")

    def altered(self, name, change):
        read = check.read

        def substitute(path, *args):
            data = read(path, *args)
            return change(data) if path.name == name else data

        with patch.object(check, "read", substitute), self.assertRaises(ValueError):
            check.verify(root)

    def test_exact_candidate(self):
        self.assertEqual(check.verify(root), "package and build reports")
        self.assertEqual(check.verify(root / "build/pro/generated/SMK37_PRO_OPEN.fwsc"),
                         "package bytes only")

    def test_stock_is_different(self):
        with self.assertRaises(ValueError):
            check.verify(root / "sdk/firmware/SMK37-Pro-V16.fwsc")

    def test_truncation(self):
        self.altered("SMK37_PRO_OPEN.fwsc", lambda data: data[:-1])

    def test_corruption(self):
        self.altered("SMK37_PRO_OPEN.fwsc", lambda data: bytes([data[0] ^ 1]) + data[1:])

    def test_performance_source(self):
        for name in ("live_panel.h", "live_faders.h", "live_pad_lights.h", "live_labels.h",
                     "live_text.inc", "panel.c", "scan.c", "live_faders.inc",
                     "Simulator.c", "WebUpdate.js", "ota.bin"):
            with self.subTest(name=name):
                self.altered(name, lambda data: data + b" ")

    def test_profile(self):
        self.altered("build-identity.json",
                     lambda data: json.dumps(dict(json.loads(data), profile="elite")))

    def test_layout(self):
        self.altered("package-report.json",
                     lambda data: json.dumps(dict(json.loads(data), VM_REAL_SIZE=0)))

    def test_incomplete_report(self):
        self.altered("firmware-report.json", lambda data: b'{"passed":true}')


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Supply the local default Pro build tree")
    root = Path(sys.argv.pop())
    unittest.main()
