# SPDX-License-Identifier: MIT
"""Compile and run the project's hardware-free C tests."""
from argparse import ArgumentParser
import os
import hashlib
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = ArgumentParser(description=__doc__)
    cc = parser.add_mutually_exclusive_group()
    cc.add_argument("--cc", default=os.environ.get("CC", "cc"), help="C99 compiler executable")
    cc.add_argument("--zig", type=Path, help="Zig 0.14.1 executable, limited to two jobs")
    parser.add_argument("--open", type=Path, help="Prepared OPEN tree for the dispatcher test")
    parser.add_argument("--compare-chords", action="store_true",
                        help="Check all pitch-class sets against the PC editor with Node.js")
    args = parser.parse_args()
    cases = [
        ("intent", ["src/live_fx_intent.c", "tests/test_live_fx_intent.c"]),
        ("observer", ["src/live_fx_intent.c", "adapter/app/live_fx_probe.c",
                      "adapter/tests/test_live_fx_probe.c"]),
        ("notes", ["src/live_notes.c", "tests/test_live_notes.c"]),
        ("lighting", ["tests/test_live_pad_lights.c"]),
        ("panel", ["tests/test_live_panel.c"]),
        ("tone", ["tests/test_live_tone.c"]),
        ("pickup", ["src/live_faders.c", "tests/test_live_faders.c"]),
    ]
    if args.open:
        app = args.open.resolve() / "app"
        for name, origin in [("live_faders.c", "src"), ("live_faders.h", "src"),
                             ("live_panel.h", "src"), ("live_pad_lights.h", "src"), ("live_tone.h", "src"), ("live_notes.c", "src"), ("live_notes.h", "src"),
                             ("live_faders.inc", "adapter/app"), ("live_labels.h", "adapter/app")]:
            if (app / name).read_bytes() != (ROOT / origin / name).read_bytes():
                raise SystemExit("Prepared tree is stale. Use prepare.py with a new output directory.")
        cases.append(("dispatch", [str(app / "live_faders.c"), str(app / "live_notes.c"),
                                   "adapter/tests/test_dispatch.c"]))
        cases.append(("rgb", ["adapter/tests/test_rgb.c"]))
        cases.append(("captions", ["adapter/tests/test_labels.c"]))
        if (app / "live_voices.inc").exists():
            cases.append(("voices", [str(app / "fm_factory.c"), "adapter/tests/test_voices.c"]))
    with TemporaryDirectory(prefix="live-fx-") as tmp:
        for name, sources in cases:
            flags = ["-std=c99", "-Wall", "-Wextra", "-Werror"]
            includes = ["-Isrc", "-Iadapter/app"]
            if name == "rgb":
                # Use the exact target declarations and functions with register doubles.
                from prepare import PATCHED
                board = (app / "board/panel.c").read_bytes()
                if hashlib.sha256(board).hexdigest() != PATCHED["app/board/panel.c"]:
                    raise SystemExit("Prepared RGB driver does not match the reviewed patch.")
                region = board[board.index(b"enum { RGB_RESET"):board.index(b"/* PH8")]
                body = board[board.index(b"void smk37_rgb_set("):]
                (Path(tmp) / "prepared_rgb.inc").write_bytes(region + body)
                includes.insert(0, f"-I{tmp}")
            if name in ("dispatch", "voices", "captions"):
                includes = [f"-I{app}", f"-I{app / 'synth'}", f"-I{app.parent / 'sdk/include'}"]
                flags.extend(["-DSMK37_MODEL_PRO=1", "-Wno-unknown-attributes"])
                if name == "voices":
                    flags.append("-DFM1_HOST_TEST=1")
            else:
                flags.append("-pedantic")
            binary = Path(tmp) / (name + (".exe" if os.name == "nt" else ""))
            if args.zig:
                cmd = [str(args.zig.resolve()), "build-exe", "-j2", "-lc", *includes, "-cflags",
                       *flags, "--", *sources, f"-femit-bin={binary}"]
            else:
                cmd = [args.cc, *flags, *includes, *sources, "-o", str(binary)]
            subprocess.run(cmd, check=True, cwd=ROOT)
            subprocess.run([str(binary)], check=True, cwd=ROOT)
            if name == "notes" and args.compare_chords:
                subprocess.run(["node", "tools/test-chord-match.cjs", str(binary)], check=True, cwd=ROOT)
            print(f"{name} passed", flush=True)
    print(f"{len(cases)} host suites passed. No hardware exercised.")


if __name__ == "__main__":
    main()
