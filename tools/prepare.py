# SPDX-License-Identifier: MIT
"""Prepare one separate Pro source tree. No downloads, builds, or board access."""
from argparse import ArgumentParser
import hashlib
from pathlib import Path
import shutil
from factory import compact, COUNTS
from pack_voices import make as pack_voices
from profiles import compile_profile, header
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = "931d8c0b8c07b0f8ab7a3b4904553a34575e18db"
TREE = "a14b65ee81ef9064d8d047f5c6caf4ea6360fa0acbab8822d56117924fc544c2"
PATCHED = {
    "app/smk37_controls.c": "505d2b652fdf9fe9825d684ba995e23a6ccf809c18678c955c67afa5243e43c3",
    "app/screen.c": "e85f91d2b0cd1c4cc1195ccdd0ac6f97171c64978eafab76a971eea6a9418dce",
    "app/project.c": "db9cb328a947a7bdf9b5bcf7c6300b4af801051e3b1181e76b81350ebd9c86a8",
    "app/midi_router.c": "736aa2371471cd29fbb081dd01b2bf62ceffdc2c4cc1716ce02b5758dc886325",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "app/audio_output.c": "9fc919138db3ca3b80810c4b6178197bf2469767b6eb0a2de00965c224bda266",
    "app/board/panel.c": "3614f2c7cb42b4598ab167a95443104168d6b91f6853f6fbc928674f3c3a7567",
    "web/engine/Simulator.c": "2e131cc72d67cac8f0723f7e6cd9163e4ff813f6ef396f847644b3d0b0b79a81"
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
    for name in ("src/live_panel.h", "src/live_tone.h", "src/live_notes.c", "src/live_notes.h", "src/live_faders.c", "src/live_faders.h", "adapter/app/live_faders.inc"):
        shutil.copyfile(ROOT / name, output / "app" / Path(name).name)
    (output / "app/live_mapping.h").write_bytes(header(layout))
    patch = ROOT / "adapter" / "page-faders.patch"
    for options in (["--check"], []):
        subprocess.run(["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "apply",
                        "--no-index", *options, str(patch)], cwd=output, check=True)
    for name, expected in PATCHED.items():
        if hashlib.sha256((output / name).read_bytes()).hexdigest() != expected:
            raise ValueError(f"Unexpected patched bytes in {name}")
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
