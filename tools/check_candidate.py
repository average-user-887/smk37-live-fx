# SPDX-License-Identifier: MIT
"""Read-only comparison with the reviewed Pro / RC6E build.

Accept a local prepared tree or the single candidate file. No device API,
updater, compiler, writes or downloads. Matching files do not qualify a board.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path

BUILD = "d92ccecfc77d6de03c092c1b046b837ee14332a92e280c8433251b8ba869d84e"
PACKAGE = "db45e5208752f112bf7f38a5a0c12c028d7947c014f09aa2f0bb72af42062bfc"
REFERENCE = {
    "app/audio_output.c": "9fc919138db3ca3b80810c4b6178197bf2469767b6eb0a2de00965c224bda266",
    "app/board/panel.c": "55ba9d786a63f7bc2743370cbe04f656a153ccaf0ba0037c34a7ddaff7721673",
    "app/board/scan.c": "cb1ad635bfb723dfe05254a71df7cc17e4d0e1bd59dd3987460e2e99e41982c1",
    "app/board/wheel.inc": "c49758a56d1b20b55d75658fef7159fcbe91760c0d646aa24bbd5e4a21aee8ea",
    "app/fm_factory.c": "d0553c0c206158e46f1386aa8cb95ac62628157dd38e973ce2d7e0a5f04dbfd3",
    "app/live_faders.c": "95e341478a85be48b88c45a6e6dde07ba0f0b36ea3859cdffb376672bd3af1a1",
    "app/live_faders.h": "d16d203edaec3eb6b413dcf85d92dfd715474974016361bc61740565c4e0fa58",
    "app/live_faders.inc": "18a746a10cbb503771339300a276fc049603b6076ea2683108968861280186d7",
    "app/live_labels.h": "9cc27734df6776dbe48168173bee1c0e529ebd9cd525fc37c243335d646f5e8a",
    "app/live_mapping.h": "48354742d8726f401a32ab7add7f28eec6b4ec72e7dcd9ddbb8439b0fd4c1937",
    "app/live_notes.c": "2b7f9a6dc2472af08a052ac078b316ade8d65f2d9b78421e7b0ac59fd8c8e441",
    "app/live_notes.h": "3013d2a0ebba0ea6e7ed982f30e88389f882766991adf06339f308f3d0717a2e",
    "app/live_pad_lights.h": "2b72b88894d3f4ea32bbb8ac9ec45864ec2a3541d342b4a11b95e6be9265e89f",
    "app/live_panel.h": "bbfc7dfda4df54876857527fd461543e4c0777a2f8b09b77a8d2e6d1b9d893d7",
    "app/live_text.inc": "5ad49bdda7c58caf33886bbb9fb3a2c452bd2bc2b29ca6d9ebba99b277d9db29",
    "app/live_tone.h": "077da5efd6177afcca6664a1dcd5a080c6f77d2c7d47979a94119a5a4504b91e",
    "app/live_voices.inc": "7716cd2aa5cf63a6e4ca83d30b4789a53146843245ce3d8b163a84fcecf0677a",
    "app/midi_router.c": "214f83e2fd88c556dd1fb0ef73646bd494fdbf851a9ee3f818c56f0a82a91e86",
    "app/presets.c": "5333e24166f38614a54ae24ac2ca924a40ba250aca7b59943edadda85c1786b3",
    "app/project.c": "9fef70e8c1ae7adf04210d5b465c9a3519f80e09c5bbc9d214ed316f0585fcfd",
    "app/screen.c": "86fa9dc2fb9aba40f8bbfd8bf2f6754fe42fe946294fcb0044de94d73d5a8913",
    "app/smk37_controls.c": "5a9be64f456535d6189fe9937ea22799783c818902d5b72fb55067e7017f512b",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "sdk/Build.ps1": "3feed890adb6e1b0e8480ed0d45d93b2432bf20c5c932af9cba8b49fa00643d8",
    "sdk/WebUpdate.js": "3cb80b5a91350d4465054d0b6e011676a6f609a28aa14480a48a7dca53a87f14",
    "sdk/firmware/SMK37-Pro-V16.fwsc": "2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0",
    "sdk/manifest.json": "8d7316e990134a18f3e9ac077723865a06554decb9ccd971ab6a5dfc88f085cf",
    "sdk/tools/pack/ota.bin": "ef1f2db89b011fa53e71df363f0122de0ea896618c53fb53e8da676322004541",
    "tools/Build-Web.ps1": "986373d468d8a8252c674932af44c1eb4f32eb69961cebf87ce19f8f45a6d5cf",
    "web/engine/Simulator.c": "d3e26069733a59e54b42fa7f9d2f012a9a583ca9223ac1562d71319bc46e2e0b",
    "web/engine/sequencer.c": "2791e4081e1e0d481224e5cf3208dc1ce729c165f5c3951c450bd2eda5c26c01"
}
LAYOUT = {
    "flash_bytes": 1048576, "board_access": False, "fits": True,
    "FLASH_BIN_SIZE": 471040, "FLASH_NEED_SIZE": 1044480,
    "VM_START_ADDR": 471040, "VM_END_ADDR": 503808, "VM_REAL_SIZE": 32768,
    "BTIF_RESERVED_START": 503808, "BTIF_RESERVED_END": 507904,
    "USER_RESERVED_START": 507904, "USER_RESERVED_END": 1044480,
    "btif_bytes": 4096, "user_bytes": 536576,
}
CHECKS = {
    "passed": True, "app_image_bytes": 453156, "runtime_heap_bytes": 241868,
    "startup_entry_verified": True, "instrument_ready": True,
    "application_callbacks_verified": True, "registration_tables_verified": True,
    "rtos_abi_verified": True, "audio_callbacks_in_sram": True,
    "bluetooth_and_usb_midi_linked": True, "ble_roles": "peripheral/central",
    "usb_audio_playback_and_capture_linked": True, "board_validation": "not performed",
}


def require(record, fields):
    if not isinstance(record, dict):
        raise ValueError("Malformed report")
    for key, value in fields.items():
        if type(record.get(key)) is not type(value) or record[key] != value:
            raise ValueError(f"Unexpected or missing {key}")


def read(path, limit=2*1024*1024):
    if not path.is_file() or path.stat().st_size > limit:
        raise ValueError(f"Missing or oversized {path.name}")
    return path.read_bytes()


def verify(root):
    folder = root.is_dir()
    target = root / "build/pro"
    image = target / "generated/SMK37_PRO_OPEN.fwsc" if folder else root
    data = read(image, 492084)
    if len(data) != 492084 or sha256(data).hexdigest() != PACKAGE:
        raise ValueError("Different package from the reviewed OPEN Live Pro build")
    if folder:
        if (root / "app/live_pad_test.h").exists():
            raise ValueError("Obsolete light-test input in the RC6E tree")
        for name, digest in REFERENCE.items():
            if sha256(read(root / name)).hexdigest() != digest:
                raise ValueError(f"Different file {name}")
        require(json.loads(read(target / "build-identity.json")),
                {"build_id": BUILD, "profile": "pro", "release_version": "V01"})
        require(json.loads(read(target / "package-report.json")), LAYOUT)
        fw = json.loads(read(target / "firmware-report.json"))
        require(fw, CHECKS)
        require(fw, {"elf_sha256": sha256(read(target / "sdk.elf")).hexdigest()})
    return "package and build reports" if folder else "package bytes only"


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Local Pro build tree or .fwsc file")
    args = parser.parse_args()
    try:
        scope = verify(args.input)
    except (OSError, ValueError) as error:
        parser.exit(1, f"HOLD. Reference comparison failed. {error}\n")
    print(f"MATCH. Reviewed RC6E Pro {scope}. SHA-256 {PACKAGE}")
    print("HOLD. Hardware qualification and recovery still require a separate check.")


if __name__ == "__main__":
    main()
