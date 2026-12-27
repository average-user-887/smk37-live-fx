# SPDX-License-Identifier: MIT
"""Read-only SMK-37 Pro inventory for Windows. Run with Python 3.8+.

Uses WinMM capability queries and Windows Configuration Manager metadata.
No MIDI ports or USB devices are opened. MIDI and USB are independent
observations. A name match alone cannot identify firmware or prove I/O.
"""

import argparse
import ctypes as C
import re
import sys
from ctypes import wintypes as W
from uuid import UUID


MODEL = r"SMK[-_ ]?37[-_ ]?Pro(?![a-z0-9])"
MODEL_RE = re.compile(r"(?<![a-z0-9])" + MODEL, re.I | re.ASCII)
LABEL_RE = re.compile(
    rf"(?:MIDI(?:IN|OUT)[0-9]{{1,2}} \()?{MODEL}(?: (?:Open|Midi|OTG))*\)?",
    re.I | re.ASCII,
)
USB_RE = re.compile(r"USB\\VID_([0-9A-F]{4})&PID_([0-9A-F]{4})(?:&|\\)", re.I)


def public_label(name, include_generic=False):
    """Allow known product labels only. Hide arbitrary prefixes and suffixes."""
    if include_generic and name.casefold() == "usb-midi":
        return "USB-Midi (generic)"
    if not MODEL_RE.search(name):
        return None
    return name if LABEL_RE.fullmatch(name) else "SMK-37 Pro"


_COMMON = [
    ("mid", W.WORD), ("pid", W.WORD), ("version", W.DWORD), ("name", W.WCHAR * 32)
]


class MidiInCaps(C.Structure):
    _fields_ = _COMMON + [("support", W.DWORD)]


class MidiOutCaps(C.Structure):
    _fields_ = _COMMON + [
        ("technology", W.WORD), ("voices", W.WORD), ("notes", W.WORD),
        ("channel_mask", W.WORD), ("support", W.DWORD),
    ]


def midi_endpoints(include_generic=False):
    winmm = C.WinDLL("winmm.dll", winmode=0x800)  # System32 only
    for direction, caps_type in (("In", MidiInCaps), ("Out", MidiOutCaps)):
        count = getattr(winmm, f"midi{direction}GetNumDevs")
        get_caps = getattr(winmm, f"midi{direction}GetDevCapsW")
        get_caps.argtypes = [C.c_size_t, C.POINTER(caps_type), W.UINT]
        for index in range(count()):
            caps = caps_type()
            if get_caps(index, C.byref(caps), C.sizeof(caps)) == 0:
                label = public_label(caps.name, include_generic)
                if label:
                    yield f"MIDI {direction.upper()} [{index}] {label}"


class PropertyKey(C.Structure):
    _fields_ = [("fmtid", C.c_ubyte * 16), ("pid", W.DWORD)]

    def __init__(self, guid, pid):
        super().__init__((C.c_ubyte * 16).from_buffer_copy(UUID(guid).bytes_le), pid)


USB_NAMES = (
    PropertyKey("540b947e-8b40-45bc-a8a2-6a0b894cbda2", 4),   # BusReportedDeviceDesc
    PropertyKey("a45c254e-df1c-4efd-8020-67d146a850e0", 14),  # FriendlyName
    PropertyKey("a45c254e-df1c-4efd-8020-67d146a850e0", 2),   # DeviceDesc
)


def is_pro(cm, node):
    value = C.create_unicode_buffer(512)
    for key in USB_NAMES:
        kind, size = W.ULONG(), W.ULONG(C.sizeof(value))
        result = cm.CM_Get_DevNode_PropertyW(
            node, C.byref(key), C.byref(kind), value, C.byref(size), 0
        )
        if result == 0 and kind.value == 0x12 and MODEL_RE.search(value.value):
            return True
    return False


def usb_label(match, named, include_generic=False):
    """Keep the observed generic USB profile separate from named devices."""
    vid, pid = (s.upper() for s in match.groups())
    if named:
        return f"{vid}:{pid}"
    if include_generic and (vid, pid) == ("3654", "7756"):
        return "3654:7756 (generic)"
    return None


def usb_status(include_generic=False):
    cm = C.WinDLL("cfgmgr32.dll", winmode=0x800)
    flags = 0x100 | 0x1  # CM_GETIDLIST_FILTER_PRESENT | FILTER_ENUMERATOR
    length = W.ULONG()
    if cm.CM_Get_Device_ID_List_SizeW(C.byref(length), "USB", flags):
        raise OSError
    ids = C.create_unicode_buffer(length.value)
    if cm.CM_Get_Device_ID_ListW("USB", ids, length, flags):
        raise OSError
    # Other products can share these IDs. Never print an instance ID or serial.
    for instance in ids[:].split("\0"):
        match = USB_RE.match(instance)
        node = W.ULONG()
        if not match or cm.CM_Locate_DevNodeW(C.byref(node), instance, 0):
            continue
        label = usb_label(match, is_pro(cm, node), include_generic)
        if not label:
            continue
        status, problem = W.ULONG(), W.ULONG()
        if cm.CM_Get_DevNode_Status(C.byref(status), C.byref(problem), node, 0):
            state = "present (status unavailable)"
        elif status.value & 0x400:  # DN_HAS_PROBLEM
            state = f"problem {problem.value}"
        elif status.value & 0x8:  # DN_STARTED
            state = "started"
        else:
            state = "present (not started)"
        yield f"USB {state} {label}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--include-generic", action="store_true",
                        help="also report generic USB-Midi ports and the USB ID seen on RC1")
    args = parser.parse_args()
    if sys.platform != "win32":
        print("Windows required")
        return 1
    if args.include_generic:
        print("Generic entries are independent observations. They cannot identify a model or build.")
    for name, query in (("MIDI", midi_endpoints), ("USB", usb_status)):
        try:
            rows = list(dict.fromkeys(query(args.include_generic)))
            print("\n".join(rows) if rows else f"{name} no matching name")
        except (AttributeError, OSError):
            print(f"{name} inventory unavailable")
    return 0


if __name__ == "__main__":
    sys.exit(main())
