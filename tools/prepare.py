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
    "app/smk37_controls.c": "be6690db1ad35d44e8bb154c5c37180448af9c0a17948a4281ac1a0db07aa05c",
    "app/screen.c": "2f34e13685defecf1595a19987dc95e205b593c1a9064a25b7a372a98bd7c8e5",
    "app/project.c": "db9cb328a947a7bdf9b5bcf7c6300b4af801051e3b1181e76b81350ebd9c86a8",
    "app/midi_router.c": "f29eace8a991ed0b7c2a158f344e0519ba00059d11474e77bb95c78d801fe942",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "app/audio_output.c": "9fc919138db3ca3b80810c4b6178197bf2469767b6eb0a2de00965c224bda266",
    "app/board/panel.c": "3614f2c7cb42b4598ab167a95443104168d6b91f6853f6fbc928674f3c3a7567",
    "web/engine/Simulator.c": "270b42e7a5361db1a10c87515d497b7973b416b1ffb341667cd12f6a0ef559d8",
    "app/board/wheel.inc": "33a86dda7cef49b2937e4962e733c4e26410bbd9ea2cff967531c03ddf01701e"
}


RC3_PATCHED = {
    "app/smk37_controls.c": "2c35ca7c63c9df3e37bdd0f8fa44b57705eb156861e8ef0d57dbca960d28fc20",
    "app/screen.c": "0aae7a4f904865855646a121bf89a5751461d561eb25fa211d785c93883994d5",
    "app/project.c": "38a475c8542cd61f02a31171abc44c9c4d0c9d75b91177fc87054907f926f066",
    "web/engine/Simulator.c": "8c6ada0386035fbb43f68df82bc134d660313e7ca1656b5c835f9eec34a92402",
}


RC4_PATCHED = {
    "web/engine/Simulator.c": "e1db26b2eb9aa5373a673b017fa8fa8c476f55f7d0a97d890160cb9fa1ae1f51",
    "app/board/panel.c": "ca922b4ee013bb36b042a74ad34bd3b2d6c34f593cc0c6fcf2db789f6b226a51",
    "app/smk37_controls.c": "069c374d80f6e76144cc6e8894ed64dc987578caf2da95d295e2c120077f1b33",
    "app/screen.c": "153fbba16801ccf30b685fdefaf42339e3534b03dd29e48cbe0d0210dc369a33",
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
    for name in ("src/live_panel.h", "src/live_pad_lights.h", "src/live_pad_test.h", "src/live_tone.h", "src/live_notes.c", "src/live_notes.h", "src/live_faders.c", "src/live_faders.h", "adapter/app/live_faders.inc", "adapter/app/live_labels.h"):
        shutil.copyfile(ROOT / name, output / "app" / Path(name).name)
    (output / "app/live_mapping.h").write_bytes(header(layout))
    for filename, pins in (("page-faders.patch", PATCHED), ("pad-settings.patch", RC3_PATCHED),
                           ("guard-rgb.patch", RC4_PATCHED)):
        patch = ROOT / "adapter" / filename
        for options in (["--check"], []):
            subprocess.run(["git", "-c", "core.autocrlf=false", "-c", "core.eol=lf", "apply",
                            "--no-index", *options, str(patch)], cwd=output, check=True)
        for name, expected in pins.items():
            if hashlib.sha256((output / name).read_bytes()).hexdigest() != expected:
                raise ValueError(f"Unexpected bytes in {name} after {filename}")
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
