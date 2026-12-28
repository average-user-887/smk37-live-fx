# SPDX-License-Identifier: MIT
"""Bundle an offline virtual Pro using the verified RC3 simulator."""
import argparse
import base64
import hashlib
from pathlib import Path

PC = Path(__file__).resolve().parents[1] / "pc"
RC3 = "0b2e83042e1f3bb96c23294c6680925b737c423f3eb4244e0879f4fdb28fd46c"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wasm", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    wasm = args.wasm.read_bytes()
    if hashlib.sha256(wasm).hexdigest() != RC3:
        parser.error("Expected the verified RC3 simulator")
    html = (PC / "pad-rc3.html").read_text(encoding="utf-8")
    css = (PC / "pad-audition/instrument.css").read_text(encoding="utf-8")
    code = (PC / "pad-rc3.js").read_text(encoding="utf-8")
    if "</script" in code.lower() or "</style" in css.lower():
        parser.error("Invalid closing tag in embedded file")
    data = base64.b64encode(wasm).decode("ascii")
    for marker, content in (
        ('<link rel="stylesheet" href="pad-audition/instrument.css">', '<style>\n' + css + '</style>'),
        ('<!-- RC3-MODULE -->', '<script type="application/octet-stream" id="rc3">' + data + '</script>'),
        ('<script src="pad-rc3.js"></script>', '<script>\n' + code + '</script>'),
    ):
        if html.count(marker) != 1:
            parser.error("Panel template mismatch")
        html = html.replace(marker, content)
    with args.output.open("xb") as handle:
        handle.write(html.encode("utf-8"))
    print("Bundled virtual RC3 panel with simulator", RC3)


if __name__ == "__main__":
    main()
