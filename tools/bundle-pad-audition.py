# SPDX-License-Identifier: MIT
"""Make an offline lighting study. The optional D1 simulator stays local."""
import argparse
import base64
import hashlib
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "pc/pad-audition"
EXPECTED = "31b889660fd8d8f7fd910c6ddcda3d82416c2332ac4a5d6b608978c579805df3"


def build(wasm=None):
    text = (SOURCE / "index.html").read_text(encoding="utf-8")
    styles = (SOURCE / "instrument.css").read_text(encoding="utf-8")
    style_tag = '<link rel="stylesheet" href="instrument.css">'
    if text.count(style_tag) != 1 or "</style" in styles:
        raise ValueError("Unexpected stylesheet")
    text = text.replace(style_tag, "<style>" + styles + "</style>")
    for script in ("engine.js", "controls.js"):
        code = (SOURCE / script).read_text(encoding="utf-8")
        tag = f'<script src="{script}"></script>'
        if text.count(tag) != 1 or "</script" in code:
            raise ValueError("Unexpected script")
        text = text.replace(tag, "<script>" + code + "</script>")
    data = ""
    if wasm is not None:
        raw = wasm.read_bytes()
        if hashlib.sha256(raw).hexdigest() != EXPECTED:
            raise ValueError("Only the reviewed D1 simulator can be bundled")
        data = ('<script id="sp-d1-module" type="application/octet-stream">' +
                base64.b64encode(raw).decode("ascii") + "</script>")
    tag = "<!-- D1-SIMULATOR -->"
    if text.count(tag) != 1:
        raise ValueError("Simulator slot missing")
    return text.replace(tag, data).replace(" 'self'", "")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--wasm", type=Path, help="Local D1 simulator.wasm for the reference and LCD")
    args = parser.parse_args()
    page = build(args.wasm).encode("utf-8")
    with args.output.open("xb") as file:
        file.write(page)
    print("Bundled", len(page), "bytes", hashlib.sha256(page).hexdigest())
