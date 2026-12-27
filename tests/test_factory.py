# SPDX-License-Identifier: MIT
"""Run with python tests/test_factory.py ORIGINAL_OPEN_DIRECTORY_OR_ZIP."""
from hashlib import sha256
from pathlib import Path
import re
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import factory
from prepare import read_kit


class FactoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not hasattr(cls, "source"):
            raise unittest.SkipTest("Supply an original OPEN directory or ZIP")
        if cls.source.is_file():
            cls.files = read_kit(cls.source)
        else:
            cls.files = {name: (cls.source / name).read_bytes()
                         for name in (*factory._PINS, "THIRD_PARTY.md", "app/fm_library.c")}
        cls.raw = bytes.fromhex("".join(re.findall(
            r"0x([a-f0-9]{2})", cls.files["app/factory_dx7.inc"].decode("ascii"))))

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "app").mkdir()
        for name in (*factory._PINS, "THIRD_PARTY.md", "app/fm_library.c"):
            (self.root / name).write_bytes(self.files[name])

    def test_original_table(self):
        self.assertEqual(sha256(self.raw).hexdigest(),
                         "7f097473ecf71d93bd0d4f786d34d90871b70e980bc77a294c7b0da0274c23db")
        self.assertEqual(len({self.raw[i:i+128] for i in range(0, len(self.raw), 128)}), 128)
        factory.compact(self.root, 128)
        for name in factory._PINS:
            self.assertEqual((self.root / name).read_bytes(), self.files[name])

    def test_all_sizes_and_programs(self):
        for count in (32, 48, 64, 80, 96, 128):
            with self.subTest(count=count):
                for name in factory._PINS:
                    (self.root / name).write_bytes(self.files[name])
                factory.compact(self.root, count)
                text = (self.root / "app/factory_dx7_packed.inc").read_text(encoding="ascii")
                decoder = (self.root / "app/fm_factory.c").read_text(encoding="ascii")
                self.assertIn(f"program%{count}U", decoder)
                self.assertEqual(len(factory._array(text, "factory_offsets")), count + 1)
                self.assertEqual(factory._array(text, "factory_pairs"),
                                 factory._array(self.files[factory._PACKED].decode("ascii"), "factory_pairs"))
                voices = factory._unpack(text)
                self.assertEqual(len(voices), count * 128)
                for program in range(128):
                    at = 128 * (program % count)
                    self.assertEqual(voices[at:at+128], self.raw[at:at+128])
                for name in ("app/factory_dx7.inc", "app/fm_library.c", "THIRD_PARTY.md"):
                    self.assertEqual((self.root / name).read_bytes(), self.files[name])

    def test_invalid_count_and_changed_inputs(self):
        for count in (0, 31, 33, 63, 65, 127, 129, "64", 64.0, False):
            with self.assertRaises(ValueError):
                factory.compact(self.root, count)
        for name in factory._PINS:
            path = self.root / name
            path.write_bytes(self.files[name] + b" ")
            with self.assertRaises(ValueError):
                factory.compact(self.root, 64)
            path.write_bytes(self.files[name])
            for checked in factory._PINS:
                self.assertEqual((self.root / checked).read_bytes(), self.files[checked])

    def test_export(self):
        folder = self.root / "private"
        factory.export(self.source, folder)
        with self.assertRaises(FileExistsError):
            factory.export(self.source, folder)
        self.assertEqual((folder / "THIRD_PARTY.md").read_bytes(), self.files["THIRD_PARTY.md"])
        restored = bytearray()
        for label in "ABCD":
            message = (folder / f"OPEN-factory-{label}.syx").read_bytes()
            self.assertEqual(len(message), 4104)
            self.assertEqual(message[:6], bytes.fromhex("f0 43 00 09 20 00"))
            self.assertEqual(message[-1], 247)
            self.assertLess(max(message[1:-1]), 128)
            self.assertEqual(sum(message[6:-1]) % 128, 0)
            restored.extend(message[6:-2])
        self.assertEqual(restored, self.raw)

    def test_no_export_from_compacted_or_modified_tree(self):
        folder = self.root / "private"
        factory.compact(self.root, 64)
        with self.assertRaises(ValueError):
            factory.export(self.root, folder)
        self.assertFalse(folder.exists())


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    FactoryTest.source = Path(sys.argv.pop(1))
    unittest.main()
