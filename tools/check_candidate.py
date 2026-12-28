# SPDX-License-Identifier: MIT
"""Read-only comparison with the reviewed Pro / RC5 build.

Accept a local prepared tree or the single candidate file. No device API,
updater, compiler, writes or downloads. Matching files do not qualify a board.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path

BUILD = "495fbac4bab1813231935b192843ea467971852919c0014e276291724a4bb6aa"
PACKAGE = "ad6022f77d7fd3c782daaca0ce277803854a86b376590f4a5283303229753729"
REFERENCE = {
    "app/audio_output.c": "9fc919138db3ca3b80810c4b6178197bf2469767b6eb0a2de00965c224bda266",
    "app/board/panel.c": "55ba9d786a63f7bc2743370cbe04f656a153ccaf0ba0037c34a7ddaff7721673",
    "app/board/scan.c": "cb1ad635bfb723dfe05254a71df7cc17e4d0e1bd59dd3987460e2e99e41982c1",
    "app/board/wheel.inc": "33a86dda7cef49b2937e4962e733c4e26410bbd9ea2cff967531c03ddf01701e",
    "app/fm_factory.c": "d0553c0c206158e46f1386aa8cb95ac62628157dd38e973ce2d7e0a5f04dbfd3",
    "app/live_faders.c": "95e341478a85be48b88c45a6e6dde07ba0f0b36ea3859cdffb376672bd3af1a1",
    "app/live_faders.h": "f044b7988560556cba2ea3ade5e107173930b667cba514436aa720e968190c4e",
    "app/live_faders.inc": "9a31d0a60e689f24ce054df28b94514e8f21ead9fe000e78c167521d0229fff9",
    "app/live_labels.h": "9cc27734df6776dbe48168173bee1c0e529ebd9cd525fc37c243335d646f5e8a",
    "app/live_mapping.h": "48354742d8726f401a32ab7add7f28eec6b4ec72e7dcd9ddbb8439b0fd4c1937",
    "app/live_notes.c": "cbbccef9912b41d0a7489fab7878edc1d6a0b5ea5549de0595c44ecbcfbf7225",
    "app/live_notes.h": "e0afb17a55329e2e89fe56a4800f64691e2d8769909e7a9e07b3bc0de7bbab21",
    "app/live_pad_lights.h": "2b72b88894d3f4ea32bbb8ac9ec45864ec2a3541d342b4a11b95e6be9265e89f",
    "app/live_panel.h": "73b2bf98ff3a5e175a8130101165d5f6956cf7aab935a71e97039639d3eedfc0",
    "app/live_text.inc": "8e6c451e9f8f22032d75e7d416275fcd06ae07792c424396a86cca796ed7a931",
    "app/live_tone.h": "077da5efd6177afcca6664a1dcd5a080c6f77d2c7d47979a94119a5a4504b91e",
    "app/live_voices.inc": "7716cd2aa5cf63a6e4ca83d30b4789a53146843245ce3d8b163a84fcecf0677a",
    "app/midi_router.c": "f29eace8a991ed0b7c2a158f344e0519ba00059d11474e77bb95c78d801fe942",
    "app/presets.c": "dae0b74757593c240cdcb623c34e0e39fa573dba5185b3c6f7b6d49d2b47f4d0",
    "app/project.c": "38a475c8542cd61f02a31171abc44c9c4d0c9d75b91177fc87054907f926f066",
    "app/screen.c": "e0863f08e3c4fb70f91adc31ec3bf11b2a88cfefa233ea533fdac7fff0ba6c6c",
    "app/smk37_controls.c": "5e427e394012057a8f2ac8cc84fee7c68cdd18f47198b4d82b45f4e0425465d5",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "sdk/Build.ps1": "3feed890adb6e1b0e8480ed0d45d93b2432bf20c5c932af9cba8b49fa00643d8",
    "sdk/WebUpdate.js": "3cb80b5a91350d4465054d0b6e011676a6f609a28aa14480a48a7dca53a87f14",
    "sdk/firmware/SMK37-Pro-V16.fwsc": "2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0",
    "sdk/manifest.json": "8d7316e990134a18f3e9ac077723865a06554decb9ccd971ab6a5dfc88f085cf",
    "sdk/tools/pack/ota.bin": "ef1f2db89b011fa53e71df363f0122de0ea896618c53fb53e8da676322004541",
    "tools/Build-Web.ps1": "986373d468d8a8252c674932af44c1eb4f32eb69961cebf87ce19f8f45a6d5cf",
    "web/engine/Simulator.c": "3cbdf8c4609376fa51bd48f7da0d3b03a377c1d201bcb06e8ecd6f17314fb473"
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
    "passed": True, "app_image_bytes": 453636, "runtime_heap_bytes": 246732,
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
            raise ValueError("Obsolete light-test input in the RC5 tree")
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
    print(f"MATCH. Reviewed RC5 Pro {scope}. SHA-256 {PACKAGE}")
    print("HOLD. Hardware qualification and recovery still require a separate check.")


if __name__ == "__main__":
    main()
