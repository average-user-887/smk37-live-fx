# SPDX-License-Identifier: MIT
"""Read-only comparison with the reviewed Pro / RC4 build.

Accept a local prepared tree or the single candidate file. No device API,
updater, compiler, writes or downloads. Matching files do not qualify a board.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path

BUILD = "1bfa29e8774d69e449af9872d4f90de2205825a4c7b20eb1a3f6cb748d2844bc"
PACKAGE = "58a3257db98fe16e9a183424d8d80806d0799b7e299cd69c0cf9d23488ed264b"
REFERENCE = {
    "app/board/panel.c": "ca922b4ee013bb36b042a74ad34bd3b2d6c34f593cc0c6fcf2db789f6b226a51",
    "app/board/scan.c": "cb1ad635bfb723dfe05254a71df7cc17e4d0e1bd59dd3987460e2e99e41982c1",
    "app/board/wheel.inc": "33a86dda7cef49b2937e4962e733c4e26410bbd9ea2cff967531c03ddf01701e",
    "app/fm_factory.c": "d0553c0c206158e46f1386aa8cb95ac62628157dd38e973ce2d7e0a5f04dbfd3",
    "app/live_faders.inc": "508b30d5beeb298a3c1f805d097c6d6ac474efb941c2e7ee040c6e47c37ff913",
    "app/live_labels.h": "9cc27734df6776dbe48168173bee1c0e529ebd9cd525fc37c243335d646f5e8a",
    "app/live_mapping.h": "48354742d8726f401a32ab7add7f28eec6b4ec72e7dcd9ddbb8439b0fd4c1937",
    "app/live_pad_lights.h": "2b72b88894d3f4ea32bbb8ac9ec45864ec2a3541d342b4a11b95e6be9265e89f",
    "app/live_pad_test.h": "2c99184be449798a0c5918fa4029c947ccc30bf901bf6f048831833442289000",
    "app/live_text.inc": "2fbb46304aed692340134b8c7e45ec0bdc1ee193bf43376e85f0993dee074cc8",
    "app/live_voices.inc": "7716cd2aa5cf63a6e4ca83d30b4789a53146843245ce3d8b163a84fcecf0677a",
    "app/midi_router.c": "f29eace8a991ed0b7c2a158f344e0519ba00059d11474e77bb95c78d801fe942",
    "app/project.c": "38a475c8542cd61f02a31171abc44c9c4d0c9d75b91177fc87054907f926f066",
    "app/screen.c": "b19b3a69f3cf4f394421dd401c798c09cd2bc1d2780888831f4da2e7c4700382",
    "app/smk37_controls.c": "069c374d80f6e76144cc6e8894ed64dc987578caf2da95d295e2c120077f1b33",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "sdk/WebUpdate.js": "3cb80b5a91350d4465054d0b6e011676a6f609a28aa14480a48a7dca53a87f14",
    "sdk/firmware/SMK37-Pro-V16.fwsc": "2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0",
    "sdk/manifest.json": "8d7316e990134a18f3e9ac077723865a06554decb9ccd971ab6a5dfc88f085cf",
    "sdk/tools/pack/ota.bin": "ef1f2db89b011fa53e71df363f0122de0ea896618c53fb53e8da676322004541",
    "web/engine/Simulator.c": "e1db26b2eb9aa5373a673b017fa8fa8c476f55f7d0a97d890160cb9fa1ae1f51"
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
    "passed": True, "app_image_bytes": 453508, "runtime_heap_bytes": 247372,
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
    print(f"MATCH. Reviewed RC4 Pro {scope}. SHA-256 {PACKAGE}")
    print("HOLD. Hardware qualification and recovery still require a separate check.")


if __name__ == "__main__":
    main()
