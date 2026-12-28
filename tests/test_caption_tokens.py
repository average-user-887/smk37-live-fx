# SPDX-License-Identifier: MIT
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import pack_labels


class Captions(unittest.TestCase):
    def test_short_name_beside_long_name(self):
        row = '{"SQUARE", "FM",   "SINE", "OFF",     "S/HOLD"};'
        tokens = [m.group() for m in pack_labels.TOKEN.finditer(row)]
        self.assertEqual(tokens, ['"SQUARE"', '"FM"', '"SINE"', '"OFF"', '"S/HOLD"'])
        self.assertEqual([x for x in tokens if pack_labels.TEXT.fullmatch(x)],
                         ['"SQUARE"', '"SINE"', '"OFF"', '"S/HOLD"'])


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


    def test_scoped_lists_and_sizes(self):
        src = ('static const char *const actions[] = {"ALPHA", "BETA", "ALPHA"};\n'
               'enum { N = sizeof actions / sizeof actions[0] };\n'
               'void f(void) { static const char *const actions[2] = {"", "RAW"};\n'
               'static const char *const tips[] = {"RATE Hz", "A,B",};\n'
               'int k = sizeof tips / sizeof *tips; }\n')
        body, pool, tables = pack_labels.pack_lists(src)
        self.assertEqual(tables, [('actions', 0, 3), ('actions', 3, 2), ('tips', 5, 2)])
        self.assertEqual(pool, b'ALPHA\0BETA\0ALPHA\0\0RAW\0RATE Hz\0A,B\0')
        for name, pos, count in tables:
            self.assertIn(f'*const {name} = live_names + {pos};', body)
            self.assertIn(f'live_count_{name} = {count} ', body)
        self.assertIn('N = live_count_actions', body)
        self.assertIn('int k = live_count_tips;', body)
        self.assertNotIn('sizeof', body)

    def test_unrelated_objects_unchanged(self):
        src = ('static const char *const nested[1][1] = {{"HOLD"}};\n'
               'static char *mutable[] = {"RED"};\n'
               '/* static const char *const ignored[] = {"OFF"}; */\n'
               '// static const char *const ignored[] = {"ON"};\n')
        self.assertEqual(pack_labels.pack_lists(src), (src, b"", []))

    def test_reject_unsafe_lists(self):
        for part in ('[2] = {"A"};', '[] = {"A", name};', '[] = {"A" "B"};',
                     '[] = {"A\\0B"};', '[] = {"é"};', '[] = {"A"}; sizeof(names);'):
            with self.subTest(part=part), self.assertRaises(ValueError):
                pack_labels.pack_lists('static const char *const names' + part)

if __name__ == "__main__":
    unittest.main()
