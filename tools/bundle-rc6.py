# SPDX-License-Identifier: MIT
"""Build a self-contained, silent SMK-37 Pro RC6B performance panel."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

PC = Path(__file__).resolve().parents[1] / "pc"
# Keep the simulator and matching Pro image identity together at this one pin.
WASM_SHA256, PRO_BUILD_ID = (
    "9adad0d80114bfa66b1757d941d409a3b5b7d4044653b0d1a2dfec429d314933",
    "84e7c864bda17ac5d991a72e10ddcc08d734767a0742dae09886aa5fb2947d5c",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wasm", type=Path, help="Verified build/web/simulator.wasm")
    parser.add_argument("output", type=Path, help="New HTML file to create")
    args = parser.parse_args()
    wasm = args.wasm.read_bytes()
    if hashlib.sha256(wasm).hexdigest() != WASM_SHA256:
        parser.error("Expected the verified RC6B simulator")
    identity = args.wasm.parent.parent / "pro" / "build-identity.json"
    if identity.is_file():
        record = json.loads(identity.read_bytes())
        if record.get("profile") != "pro" or record.get("build_id") != PRO_BUILD_ID:
            parser.error("Adjacent Pro build does not match the RC6B reference")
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
            parser.error("RC6B panel template mismatch")
        html = html.replace(tag, replacement)
    with args.output.open("xb") as handle:
        handle.write(html.encode("utf-8"))
    print("Bundled virtual RC6B panel", PRO_BUILD_ID[:8], "with simulator", WASM_SHA256)


if __name__ == "__main__":
    main()
