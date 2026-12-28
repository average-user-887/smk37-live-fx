# SPDX-License-Identifier: MIT
"""Build a self-contained, no-network D1 / RC3 optical and simulator test page."""
import argparse
import base64
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D1 = "31b889660fd8d8f7fd910c6ddcda3d82416c2332ac4a5d6b608978c579805df3"
RC3 = "0b2e83042e1f3bb96c23294c6680925b737c423f3eb4244e0879f4fdb28fd46c"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wasm", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    wasm = args.wasm.read_bytes()
    digest = hashlib.sha256(wasm).hexdigest()
    if digest not in (D1, RC3):
        parser.error("Expected the verified D1 or RC3 simulator")
    html = (ROOT / "pc/pad-camera.html").read_text(encoding="utf-8")
    if digest == RC3:
        html = html.replace("LIVE FX D1", "LIVE FX RC3").replace("Live FX D1", "Live FX RC3")
        html = html.replace("D1 shows PAD LIGHTS", "RC3 shows PAD LIGHTS")
    script = (ROOT / "tools/test-hands-free.cjs").read_text(encoding="utf-8")
    if "</script" in script.lower():
        parser.error("Invalid closing tag in embedded script")
    for anchor in ('<script id="analysis">', "script-src 'unsafe-inline';"):
        if html.count(anchor) != 1:
            parser.error("Camera template mismatch")
    payload = base64.b64encode(wasm).decode("ascii")
    html = html.replace("script-src 'unsafe-inline';", "script-src 'unsafe-inline' 'wasm-unsafe-eval';")
    html = html.replace('<script id="analysis">',
        '<script id="firmware" type="application/octet-stream">' + payload + '</script>\n'
        '<script>\n' + script + '\n</script>\n<script id="analysis">')
    with args.output.open("xb") as handle:
        handle.write(html.encode("utf-8"))
    print("RC3 simulator" if digest == RC3 else "D1 simulator", digest, "automatic green-field detection")


if __name__ == "__main__":
    main()
