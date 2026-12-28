# SPDX-License-Identifier: MIT
"""Build a self-contained, silent SMK-37 Pro RC5 performance panel."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

PC = Path(__file__).resolve().parents[1] / "pc"
# Keep the simulator and matching Pro image identity together at this one pin.
WASM_SHA256, PRO_BUILD_ID = (
    "e61dea050058c070da7b210b27111664b9d377de487094f80f3ec616f2114974",
    "495fbac4bab1813231935b192843ea467971852919c0014e276291724a4bb6aa",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wasm", type=Path, help="Verified build/web/simulator.wasm")
    parser.add_argument("output", type=Path, help="New HTML file to create")
    args = parser.parse_args()
    wasm = args.wasm.read_bytes()
    if hashlib.sha256(wasm).hexdigest() != WASM_SHA256:
        parser.error("Expected the verified RC5 simulator")
    identity = args.wasm.parent.parent / "pro" / "build-identity.json"
    if identity.is_file():
        record = json.loads(identity.read_bytes())
        if record.get("profile") != "pro" or record.get("build_id") != PRO_BUILD_ID:
            parser.error("Adjacent Pro build does not match the RC5 reference")
    html = (PC / "pad-rc5.html").read_text(encoding="utf-8")
    css = (PC / "pad-rc5.css").read_text(encoding="utf-8")
    code = (PC / "pad-rc5.js").read_text(encoding="utf-8")
    if "</script" in code.lower() or "</style" in css.lower():
        parser.error("Unexpected closing tag in embedded source")
    payload = base64.b64encode(wasm).decode("ascii")
    module = (f'<script type="application/octet-stream" id="rc5" data-build="{PRO_BUILD_ID}" '
              f'data-sha256="{WASM_SHA256}">{payload}</script>')
    for tag, replacement in (
        ("script-src 'self' ", "script-src "),
        ("style-src 'self' ", "style-src "),
        ('<link rel="stylesheet" href="pad-rc5.css">', "<style>\n" + css + "</style>"),
        ("<!-- RC5-MODULE -->", module),
        ('<script src="pad-rc5.js"></script>', "<script>\n" + code + "</script>"),
    ):
        if html.count(tag) != 1:
            parser.error("RC5 panel template mismatch")
        html = html.replace(tag, replacement)
    with args.output.open("xb") as handle:
        handle.write(html.encode("utf-8"))
    print("Bundled virtual RC5 panel", PRO_BUILD_ID[:8], "with simulator", WASM_SHA256)


if __name__ == "__main__":
    main()
