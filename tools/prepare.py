# SPDX-License-Identifier: MIT
"""Prepare one separate Pro source tree. No downloads, builds, or board access."""
from argparse import ArgumentParser
import hashlib
from pathlib import Path
import shutil
from factory import compact, COUNTS
from pack_voices import make as pack_voices
from profiles import compile_profile, header
from pack_labels import pack as pack_labels
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = "931d8c0b8c07b0f8ab7a3b4904553a34575e18db"
TREE = "a14b65ee81ef9064d8d047f5c6caf4ea6360fa0acbab8822d56117924fc544c2"
PATCHED = {
    "app/audio_output.c": "9fc919138db3ca3b80810c4b6178197bf2469767b6eb0a2de00965c224bda266",
    "app/board/panel.c": "55ba9d786a63f7bc2743370cbe04f656a153ccaf0ba0037c34a7ddaff7721673",
    "app/board/wheel.inc": "33a86dda7cef49b2937e4962e733c4e26410bbd9ea2cff967531c03ddf01701e",
    "app/midi_router.c": "214f83e2fd88c556dd1fb0ef73646bd494fdbf851a9ee3f818c56f0a82a91e86",
    "app/project.c": "c0871f95d881427c414ec6d3b464d9c26d7c4f7d5099b0da9637ed0c451ed039",
    "app/screen.c": "53e526ca81f94265b09d5683d35136e46e1dbd14676d671c0d8a4d0c9de0c082",
    "app/smk37_controls.c": "9a53405e0d3b67c62be301d1555efe07bcec5167f28350e42627a7259954d091",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "web/engine/Simulator.c": "3da9c45b5dad44c80268b5fad9ba29d02cb656ca25ddfad26d94efa8e74ed6fa"
}


def read_kit(archive):
    files = {}
    with ZipFile(archive) as kit:
        if sum(item.file_size for item in kit.infolist()) > 64 * 1024 * 1024:
            raise ValueError("Unexpected kit size")
        for item in kit.infolist():
            if item.is_dir():
                continue
            root, _, name = item.filename.partition("/")
            if not root or not name or name in files or "\\" in name or ":" in name or \
                    any(piece in ("", ".", "..") for piece in name.split("/")):
                raise ValueError("Unexpected archive layout")
            files[name] = kit.read(item)
    # Pin every input byte, including the build scripts and SDK manifest.
    digest = hashlib.sha256()
    for name in sorted(files):
        digest.update(name.encode() + b"\0" + hashlib.sha256(files[name]).digest())
    if digest.hexdigest() != TREE:
        raise ValueError(f"Wrong source or SDK bytes. Use git archive at {UPSTREAM}")
    return files


def prepare(archive, output, profile=None, voices=128):
    layout = compile_profile(profile)
    files = read_kit(archive)
    output.mkdir(parents=True, exist_ok=False)
    for name, data in files.items():
        dest = output / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    for name in ("src/live_panel.h", "src/live_pad_lights.h", "src/live_tone.h", "src/live_notes.c", "src/live_notes.h", "src/live_faders.c", "src/live_faders.h", "adapter/app/live_faders.inc", "adapter/app/live_labels.h"):
        shutil.copyfile(ROOT / name, output / "app" / Path(name).name)
    (output / "app/live_mapping.h").write_bytes(header(layout))
    patch = ROOT / "adapter/page-faders.patch"
    for options in (["--check"], []):
        subprocess.run(["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "apply",
                        "--no-index", *options, str(patch)], cwd=output, check=True)
    for name, expected in PATCHED.items():
        if hashlib.sha256((output / name).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Unexpected bytes in {name} after {patch.name}")
    pack_labels(output / "app/screen.c")
    shutil.copyfile(ROOT / "adapter/app/performance_presets.c", output / "app/presets.c")
    if voices == 128:
        packed = pack_voices(output / "app/factory_dx7.inc")
        (output / "app/live_voices.inc").write_bytes(packed.encode("ascii"))
        shutil.copyfile(ROOT / "adapter/app/voice_decoder.c", output / "app/fm_factory.c")
    else:
        compact(output, voices)
    shutil.copyfile(ROOT / "LICENSE", output / "LIVE-FX-LICENSE.txt")
    print("Prepared Pro source only. No compiler or device was invoked.")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Pinned OPEN V01 git archive ZIP with a root folder")
    parser.add_argument("output", type=Path, help="A new directory outside the source checkout")
    parser.add_argument("--profile", type=Path, help="PC editor assignment JSON")
    parser.add_argument("--voices", type=int, choices=COUNTS, default=128,
                        help="Unique factory ROM fallbacks. Saved user slots are unaffected.")
    args = parser.parse_args()
    prepare(args.archive, args.output.resolve(), args.profile, args.voices)
