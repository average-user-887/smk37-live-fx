# SPDX-License-Identifier: MIT
"""Check or shorten the immutable OPEN fallback timbre table in a build copy.

Usage: python tools/factory.py ORIGINAL_OPEN_DIRECTORY_OR_ZIP NEW_PRIVATE_FOLDER

The command only exports the four *original factory* banks as 32-voice DX7
SysEx files. It cannot read a keyboard, recover personal sounds, or send MIDI.
Use compact(root, count) from the build preparation script, never on a checkout.
Changing the fallback count does not resize or seed storage. In an unsaved
bank, zero-based program p uses the original factory voice p % count.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import re


COUNTS = (32, 48, 64, 80, 96, 128)
_RAW = "app/factory_dx7.inc"
_PACKED = "app/factory_dx7_packed.inc"
_DECODER = "app/fm_factory.c"
# M-VAVE OPEN 931d8c0b8c07b0f8ab7a3b4904553a34575e18db
_PINS = {
    _RAW: "e6e7cf416f58dd31d6344c14b42c3ab471d3ed85b54a9fad9761c8a77aa9c6e2",
    _PACKED: "37a36b66d62c9ed14506925f4ed8be3dedfd22e5cef34d5f39398cbbd7aff1e1",
    _DECODER: "d50ad1100e96353f6028867a150dce19c1cc1ba63061d147261df5815783fbac",
}


def _array(text, name):
    """Read one vendor numeric initializer and verify its stated length."""
    match = re.search(r"\b" + name + r"\[(\d+)\] = \{([^}]*)\};", text)
    if not match:
        raise ValueError(f"Missing array {name}")
    values = tuple(map(int, re.findall(r"\d+", match[2])))
    if len(values) != int(match[1]):
        raise ValueError(f"Incorrect number of values in {name}")
    return values


def _unpack(text):
    """Independently expand pair tokens and undo the six-operator transpose."""
    pairs = _array(text, "factory_pairs")
    offsets = _array(text, "factory_offsets")
    tokens = _array(text, "factory_tokens")
    # The 128 pair symbols refer only to literals and earlier pairs.
    words = [bytes((literal,)) for literal in range(128)]
    for left, right in zip(pairs[::2], pairs[1::2]):
        words.append(words[left] + words[right])
    if offsets[0] != 0 or offsets[-1] != len(tokens):
        raise ValueError("Invalid token span")
    voices = bytearray()
    for start, end in zip(offsets, offsets[1:]):
        fields = b"".join(words[t] for t in tokens[start:end])
        if len(fields) != 128:
            raise ValueError("Expected 128 DX7 VMEM bytes per voice")
        for operator in range(6):
            voices.extend(fields[operator:102:6])
        voices.extend(fields[102:])
    return bytes(voices)


def _verify(files):
    for name, digest in _PINS.items():
        if sha256(files[name]).hexdigest() != digest:
            raise ValueError(f"Expected original OPEN V01 file {name}")
    raw = bytes(int(x, 16) for x in re.findall(rb"0x([a-f0-9]{2})", files[_RAW]))
    if len(raw) != 16384 or max(raw) > 127 or _unpack(files[_PACKED].decode("ascii")) != raw:
        raise ValueError("Packed factory voices differ from the 128 original VMEM records")
    return raw


def _trim(text, name, size):
    """Keep the original dictionary and numeric tokens, adjusting two lengths."""
    values = _array(text, name)[:size]
    rows = (values[i:i + 16] for i in range(0, size, 16))
    body = "".join("    " + ",".join(map(str, row)) + ",\n" for row in rows)
    return re.sub(r"\b" + name + r"\[\d+\] = \{[^}]*\};",
                  lambda _: f"{name}[{size}] = {{\n{body}}};", text, count=1)


def compact(root: Path, count: int) -> None:
    """Edit only two pinned files in a disposable, previously extracted tree."""
    if type(count) is not int or count not in COUNTS:
        raise ValueError(f"Factory fallback count must be one of {COUNTS}")
    root = Path(root)
    files = {name: (root / name).read_bytes() for name in _PINS}
    original = _verify(files)
    if count == 128:
        return
    if (root / ".git").exists():
        raise ValueError("Use a separate extracted build tree")
    for name in (_DECODER, _PACKED):
        path = root / name
        if path.resolve() != root.resolve() / name or path.stat().st_nlink != 1:
            raise ValueError("Use private copies of the original APP files")
    packed = files[_PACKED].decode("ascii")
    end = _array(packed, "factory_offsets")[count]
    packed = _trim(packed, "factory_offsets", count + 1)
    packed = _trim(packed, "factory_tokens", end)
    if _unpack(packed) != original[:count * 128]:
        raise ValueError("Compact factory bank failed round-trip verification")
    decoder = files[_DECODER].decode("ascii")
    if decoder.count("program%128U") != 1:
        raise ValueError("Unexpected fallback decoder")
    decoder = decoder.replace("program%128U", f"program%{count}U")
    notice = f"/* Modified 2026-12-27 for Live FX. First {count} ROM fallback voices, repeated. */\n"
    (root / _PACKED).write_bytes((notice + packed).encode("ascii"))
    (root / _DECODER).write_bytes((notice + decoder).encode("ascii"))


def export(source: Path, destination: Path) -> None:
    """Preserve stock OPEN factory timbres only, never device or saved data."""
    source = Path(source)
    destination = Path(destination)
    if source.is_file():
        # Reuse the full-tree check and ZIP layout of the preparation tool.
        if __package__:
            from .prepare import read_kit
        else:
            from prepare import read_kit
        files = read_kit(source)
    else:
        files = {name: (source / name).read_bytes() for name in (*_PINS, "THIRD_PARTY.md")}
    raw = _verify(files)
    notices = files["THIRD_PARTY.md"]
    if sha256(notices).hexdigest() != "69efb6a6d66c74a86ae5bb5353e95195bf8b2ece9f0491e902a6855477eebdb1":
        raise ValueError("Factory bank export requires the original OPEN notices")
    destination.mkdir(parents=True, exist_ok=False)
    (destination / "THIRD_PARTY.md").write_bytes(notices)
    # Match the default channel and VMEM framing in sdk/WebUpdate.js bankFile().
    for index, label in enumerate("ABCD"):
        bank = raw[index * 4096:(index + 1) * 4096]
        digest = (-sum(bank)) % 128
        frame = bytes.fromhex("f0 43 00 09 20 00") + bank + bytes((digest, 0xF7))
        path = destination / f"OPEN-factory-{label}.syx"
        path.write_bytes(frame)
        if path.read_bytes() != frame:
            raise OSError("Factory bank readback mismatch")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Original OPEN source directory or pinned ZIP")
    parser.add_argument("destination", type=Path, help="New private folder outside any repository")
    args = parser.parse_args()
    export(args.source, args.destination)
    print("Exported OPEN factory banks A-D to disk. Personal sounds are not included.")
