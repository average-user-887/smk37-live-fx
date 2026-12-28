# SPDX-License-Identifier: MIT
"""Read-only comparison with the reviewed Pro / RC3 build.

Accept a local prepared tree or the single candidate file. No device API,
updater, compiler, writes or downloads. Matching files do not qualify a board.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path

BUILD = "e507a7b77d42c0230f4f69994df73325cb4e9e5fe56f74295ecbbea2f943771c"
PACKAGE = "5bc23b0fd0b347aa140fb6651ca06a3419ec912882a90c77843921b872cf0259"
REFERENCE = {
    "app/live_mapping.h": "48354742d8726f401a32ab7add7f28eec6b4ec72e7dcd9ddbb8439b0fd4c1937",
    "app/screen.c": "b394d26b436db0d46bb634cdd8f3dedec2ae85115210aba90b8ca689d466146a",
    "app/live_text.inc": "977af990a537411e59fe9b49d4ec58f67306b4a1ab5c8154724d1eb8f6d3f0d4",
    "app/live_voices.inc": "7716cd2aa5cf63a6e4ca83d30b4789a53146843245ce3d8b163a84fcecf0677a",
    "sdk/manifest.json": "8d7316e990134a18f3e9ac077723865a06554decb9ccd971ab6a5dfc88f085cf",
    "sdk/firmware/SMK37-Pro-V16.fwsc": "2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0",
    "app/smk37_controls.c": "2c35ca7c63c9df3e37bdd0f8fa44b57705eb156861e8ef0d57dbca960d28fc20",
    "app/live_pad_lights.h": "2b72b88894d3f4ea32bbb8ac9ec45864ec2a3541d342b4a11b95e6be9265e89f",
    "app/board/wheel.inc": "33a86dda7cef49b2937e4962e733c4e26410bbd9ea2cff967531c03ddf01701e",
    "web/engine/Simulator.c": "8c6ada0386035fbb43f68df82bc134d660313e7ca1656b5c835f9eec34a92402",
    "app/live_pad_test.h": "c18b19d4052146c4dcc202687f60d5429aaeb0ae18e38bad0861700a7cffbed5",
    "app/live_labels.h": "4efe349c6b9c2890df7204635d64611d23e72edaf5cbe521f5bca983e466407d",
    "app/board/panel.c": "3614f2c7cb42b4598ab167a95443104168d6b91f6853f6fbc928674f3c3a7567",
    "app/board/scan.c": "cb1ad635bfb723dfe05254a71df7cc17e4d0e1bd59dd3987460e2e99e41982c1",
    "app/transfer.c": "989d1cc54141110857496777bc851951a69420665777e1a1649aeed5772aea4f",
    "app/midi_router.c": "f29eace8a991ed0b7c2a158f344e0519ba00059d11474e77bb95c78d801fe942",
    "app/project.c": "38a475c8542cd61f02a31171abc44c9c4d0c9d75b91177fc87054907f926f066",
    "app/fm_factory.c": "d0553c0c206158e46f1386aa8cb95ac62628157dd38e973ce2d7e0a5f04dbfd3"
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
    "passed": True, "app_image_bytes": 453764, "runtime_heap_bytes": 248940,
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
    print(f"MATCH. Reviewed RC3 Pro {scope}. SHA-256 {PACKAGE}")
    print("HOLD. Hardware qualification and recovery still require a separate check.")


if __name__ == "__main__":
    main()
