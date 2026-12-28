# SPDX-License-Identifier: MIT
"""Build a self-contained, silent SMK-37 Pro RC6C performance panel."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

PC = Path(__file__).resolve().parents[1] / "pc"
# Keep the simulator and matching Pro image identity together at this one pin.
WASM_SHA256, PRO_BUILD_ID = (
    "6c3bf0080022e86939ee5a3d97f7a4cf1ed4ebcd12ba7e0e99c27c3e07c07b73",
    "a87071544f9c5c5fe6d2897a0bbc7c314b922b2b2db398deecd8f4fa690f16e8",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wasm", type=Path, help="Verified build/web/simulator.wasm")
    parser.add_argument("output", type=Path, help="New HTML file to create")
    args = parser.parse_args()
    wasm = args.wasm.read_bytes()
    if hashlib.sha256(wasm).hexdigest() != WASM_SHA256:
        parser.error("Expected the verified RC6C simulator")
    identity = args.wasm.parent.parent / "pro" / "build-identity.json"
    if identity.is_file():
        record = json.loads(identity.read_bytes())
        if record.get("profile") != "pro" or record.get("build_id") != PRO_BUILD_ID:
            parser.error("Adjacent Pro build does not match the RC6C reference")
    html = (PC / "pad-rc6.html").read_text(encoding="utf-8")
    css = (PC / "pad-rc6.css").read_text(encoding="utf-8")
    code = (PC / "pad-rc6.js").read_text(encoding="utf-8")
    if "</script" in code.lower() or "</style" in css.lower():
        parser.error("Unexpected closing tag in embedded source")
    payload = base64.b64encode(wasm).decode("ascii")
    module = (f'<script type="application/octet-stream" id="rc6" data-build="{PRO_BUILD_ID}" '
              f'data-sha256="{WASM_SHA256}">{payload}</script>')
    for tag, replacement in (
        ("script-src 'self' ", "script-src "),
        ("style-src 'self' ", "style-src "),
        ('<link rel="stylesheet" href="pad-rc6.css">', "<style>\n" + css + "</style>"),
        ("<!-- RC6-MODULE -->", module),
        ('<script src="pad-rc6.js"></script>', "<script>\n" + code + "</script>"),
    ):
        if html.count(tag) != 1:
            parser.error("RC6C panel template mismatch")
        html = html.replace(tag, replacement)
    with args.output.open("xb") as handle:
        handle.write(html.encode("utf-8"))
    print("Bundled virtual RC6C panel", PRO_BUILD_ID[:8], "with simulator", WASM_SHA256)


if __name__ == "__main__":
    main()
