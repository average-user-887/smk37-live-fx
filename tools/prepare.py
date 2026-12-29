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
PANEL = (
    "panel_state.inc",
    "panel_canvas.inc",
    "panel_layout.inc",
    "panel_steps.inc",
    "panel_mix.inc",
    "panel_sound.inc",
    "panel_radio.inc",
    "panel_display.inc",
    "panel_instruments.inc",
    "panel_projects.inc",
    "panel_values.inc",
    "panel_controls.inc",
    "panel_web.inc",
)
PATCHED = {
    "app/audio_output.c": "9fc919138db3ca3b80810c4b6178197bf2469767b6eb0a2de00965c224bda266",
    "app/board/panel.c": "55ba9d786a63f7bc2743370cbe04f656a153ccaf0ba0037c34a7ddaff7721673",
    "app/board/wheel.inc": "c49758a56d1b20b55d75658fef7159fcbe91760c0d646aa24bbd5e4a21aee8ea",
    "app/midi_router.c": "214f83e2fd88c556dd1fb0ef73646bd494fdbf851a9ee3f818c56f0a82a91e86",
    "app/project.c": "9fef70e8c1ae7adf04210d5b465c9a3519f80e09c5bbc9d214ed316f0585fcfd",
    "app/screen.c": "f77e337e5289ca28b275519298ffc5906eae3382da3fc821aaa0c254d1db1f04",
    "app/smk37_controls.c": "5a9be64f456535d6189fe9937ea22799783c818902d5b72fb55067e7017f512b",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "web/engine/edit.c": "806046f11c5bacb4e55a4e76fbe3cdd5be7da82bbb1ad45c1fa1bd488466a691",
    "web/engine/sequencer.c": "2791e4081e1e0d481224e5cf3208dc1ce729c165f5c3951c450bd2eda5c26c01",
    "web/engine/Simulator.c": "d3e26069733a59e54b42fa7f9d2f012a9a583ca9223ac1562d71319bc46e2e0b",
    "web/engine/sound.c": "132ac127628906db5d2dfea9124a2f32f07bcaaff823b6338025878495c5f545"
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
    # Compile one standalone Pro panel translation unit. Check its complete
    # bytes with the other inputs before packing the display captions.
    sources = (ROOT / "adapter" / "app" / f for f in PANEL)
    (output / "app/screen.c").write_bytes(b"\n".join(f.read_bytes() for f in sources))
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
