# SPDX-License-Identifier: MIT
"""The generic RC1 USB profile is optional and cannot prove identity."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import usb_inventory as inventory


class InventoryLabels(unittest.TestCase):
    def test_generic_midi_is_opt_in(self):
        self.assertIsNone(inventory.public_label("USB-Midi"))
        self.assertEqual(inventory.public_label("USB-MIDI", True), "USB-Midi (generic)")
        for label in ("USB-Midi Studio", "USB-Audio", "ota-USB-Midi", "Other"):
            self.assertIsNone(inventory.public_label(label, True))

    def test_named_ports_unchanged(self):
        for flag in (True, False):
            self.assertEqual(inventory.public_label("SMK-37 Pro", flag), "SMK-37 Pro")
            self.assertEqual(inventory.public_label("Custom SMK-37 Pro", flag), "SMK-37 Pro")

    def test_generic_usb_never_exposes_suffix(self):
        match = inventory.USB_RE.match(r"USB\VID_3654&PID_7756&MI_03\example")
        self.assertIsNone(inventory.usb_label(match, False))
        self.assertEqual(inventory.usb_label(match, False, True), "3654:7756 (generic)")
        other = inventory.USB_RE.match(r"USB\VID_3654&PID_AA00\example")
        self.assertIsNone(inventory.usb_label(other, False, True))
        self.assertEqual(inventory.usb_label(other, True), "3654:AA00")


if __name__ == "__main__":
    unittest.main()
