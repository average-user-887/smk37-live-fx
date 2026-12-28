# SPDX-License-Identifier: MIT
"""Read-only comparison with the reviewed Pro / D1 diagnostic build.

Accept a local prepared tree or the single candidate file. No device API,
updater, compiler, writes or downloads. Matching files do not qualify a board.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path

BUILD = "2a005acd52ddf1aa3fd5a1fd7ea5bb472a1e4a4ffae27df3b61854dae55bca26"
PACKAGE = "a88ef93d6f04a8d575cc6dfb848ab37f6d43e68091b52f08bc88355601b17118"
REFERENCE = {
    "app/live_mapping.h": "48354742d8726f401a32ab7add7f28eec6b4ec72e7dcd9ddbb8439b0fd4c1937",
    "app/screen.c": "debd610531618be4521462a10a26cda4a31d6a9ebc47d2e36b121434228afc2d",
    "app/live_text.inc": "8140e90f8248acf0e6451a4ab2ddac78f044e2824942105b36c1d3d90f4af7e8",
    "app/live_voices.inc": "4b687abc490e35083ab16ffbb2e39d5ba23cb077e3fb88e30b7d7bb0a83b0cae",
    "sdk/manifest.json": "8d7316e990134a18f3e9ac077723865a06554decb9ccd971ab6a5dfc88f085cf",
    "sdk/firmware/SMK37-Pro-V16.fwsc": "2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0",
    "app/smk37_controls.c": "be6690db1ad35d44e8bb154c5c37180448af9c0a17948a4281ac1a0db07aa05c",
    "app/live_pad_lights.h": "eb25c25fbec5a340d47cb5462dd5bba9b1f5fc86246fec90b86acbb74d7b70a4",
    "app/board/wheel.inc": "33a86dda7cef49b2937e4962e733c4e26410bbd9ea2cff967531c03ddf01701e",
    "web/engine/Simulator.c": "270b42e7a5361db1a10c87515d497b7973b416b1ffb341667cd12f6a0ef559d8",
    "app/live_pad_test.h": "c65a24f792f5062ddea2844b795a15edf40a673f5de945689bfa0b376571984a",
    "app/live_labels.h": "9b3635802ad43a0fd190f19390c7f68ebd9be68543cfde1d317f76aa369c8658",
    "app/board/panel.c": "3614f2c7cb42b4598ab167a95443104168d6b91f6853f6fbc928674f3c3a7567",
    "app/board/scan.c": "cb1ad635bfb723dfe05254a71df7cc17e4d0e1bd59dd3987460e2e99e41982c1",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "app/midi_router.c": "f29eace8a991ed0b7c2a158f344e0519ba00059d11474e77bb95c78d801fe942"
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
    "passed": True, "app_image_bytes": 453860, "runtime_heap_bytes": 249228,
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
    print(f"MATCH. Reviewed D1 Pro diagnostic {scope}. SHA-256 {PACKAGE}")
    print("HOLD. Hardware qualification and recovery still require a separate check.")


if __name__ == "__main__":
    main()
