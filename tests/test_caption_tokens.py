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


if __name__ == "__main__":
    unittest.main()
