# SPDX-License-Identifier: MIT
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import pack_labels


class Captions(unittest.TestCase):
    def test_short_name_beside_long_name(self):
        row = '{"SQUARE",   "SINE",     "S/HOLD"};'
        tokens = [m.group() for m in pack_labels.TOKEN.finditer(row)]
        self.assertEqual(tokens, ['"SQUARE"', '"SINE"', '"S/HOLD"'])
        self.assertEqual([x for x in tokens if pack_labels.TEXT.fullmatch(x)],
                         ['"SQUARE"', '"S/HOLD"'])


    def test_caption_copies_repeat_deterministically(self):
        raw = (b"PAD LIGHTS\0KNOB BANK\0PAD LIGHTS\0" * 24)
        first = pack_labels.encode(raw)
        self.assertEqual(first, pack_labels.encode(raw))
        self.assertLess(sum(map(len, first)), len(raw) // 3)

    def test_overlapping_run_and_distant_copy(self):
        raw = b"R" * 96 + b"\0PAD LIGHTS\0"
        self.assertEqual(pack_labels.matches(raw)[1][39], 1)
        # Exercise the implicit high bit in a 13-bit distance.
        data = b"PAD LIGHTS\0" + b"Y" * 4096 + b"PAD LIGHTS\0"
        self.assertEqual(pack_labels.matches(data)[-11][11], 4107)
        pack_labels.encode(data)

    def test_reject_unsafe_caption_input(self):
        for raw in [b"", b"bad\x01", b"bad\x1f", b"bad\x80", b"C" * 8193]:
            with self.subTest(length=len(raw)), self.assertRaises(ValueError):
                pack_labels.encode(raw)


if __name__ == "__main__":
    unittest.main()
