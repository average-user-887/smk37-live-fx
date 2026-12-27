# SPDX-License-Identifier: MIT
"""Build a self-contained Live FX editor from local sources, with an optional OPEN simulator."""
from argparse import ArgumentParser
import base64
import hashlib
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
PC = ROOT / "pc"
SCRIPT = re.compile(r'<script defer src="([a-z0-9._-]+\.js)"></script>')
SHEET = '<link rel="stylesheet" href="style.css">'
MAGIC = b"\x00asm\x01\x00\x00\x00"


def local_path(value):
    """Reject URLs and network shares before accessing the filesystem."""
    text = str(value).replace("\\", "/")
    if text.startswith("//") or re.match(r"^[A-Za-z][A-Za-z0-9+.-]+://", text):
        raise ValueError("Choose a local file.")
    return Path(value)


def script(name):
    source = (PC / name).read_text(encoding="utf-8")
    if "</script" in source.lower():
        raise ValueError(f"{name} has a closing script tag. Escape it in the source.")
    return f"<script>\n{source.rstrip()}\n</script>"


def build(simulator=None):
    """Return UTF-8 bytes. No external runtime, install or network requests."""
    html = (PC / "index.html").read_text(encoding="utf-8")
    styles = (PC / "style.css").read_text(encoding="utf-8")
    if html.count(SHEET) != 1 or html.count("</body>") != 1:
        raise ValueError("Unexpected editor template.")
    if "</style" in styles.lower() or re.search(r"@import\b|url\s*\(", styles, re.I):
        raise ValueError("Inline style sheet must be self-contained.")
    html = html.replace(SHEET, f"<style>\n{styles.rstrip()}\n</style>")
    files = SCRIPT.findall(html)
    if files != ["notes.js", "bindings.js", "midi.js", "editor.js"]:
        raise ValueError("Unexpected editor scripts or order.")
    html = SCRIPT.sub("", html)
    if re.search(r'<(?:script|link|img|iframe|audio|video)\b[^>]*\b(?:src|href)\s*=', html, re.I):
        raise ValueError("Unresolved asset in editor template.")
    license_text = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()
    if "--" in license_text:
        raise ValueError("Unexpected comment delimiter in project license.")
    blocks = [f"<!-- Live FX editor license\n{license_text}\n-->"]
    if simulator is not None:
        # Only embed a trusted local build selected on the command line.
        # The browser does not load it until the user turns on the simulator.
        data = local_path(simulator).read_bytes()
        signatures = (b"sim_boot", b"sim_pixels", b"sim_export", b"sim_smk37")
        if not data.startswith(MAGIC) or not all(key in data for key in signatures):
            raise ValueError("Expected a local SMK-37 Pro WebAssembly simulator.")
        # Choose a supported starting profile on earlier simulator builds.
        # The JavaScript adapter verifies the actual module exports at load.
        kind = "patch" if b"sim_live_effects" in data else "classic"
        sha = hashlib.sha256(data).hexdigest()
        encoded = base64.b64encode(data).decode("ascii")
        blocks.append(
            '<script id="simulator-data" type="application/octet-stream" '
            f'data-format="{kind}" data-sha256="{sha}">{encoded}</script>'
        )
        files[-1:-1] = ["profile-codec.js", "audio.js", "simulator.js"]
    # Inline scripts execute immediately. Place them after all of the markup.
    blocks.extend(script(name) for name in files)
    return html.replace("</body>", "\n".join(blocks) + "\n</body>").encode("utf-8")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("destination", nargs="?", help="New .html file to create")
    parser.add_argument("-o", "--output", help="Alternative to the positional destination")
    parser.add_argument("--simulator", help="Optional trusted local Pro simulator.wasm")
    args = parser.parse_args()
    if bool(args.output) == bool(args.destination):
        parser.error("Provide one new .html file, either positionally or with --output.")
    try:
        out = local_path(args.output or args.destination)
        if out.suffix.lower() != ".html":
            raise ValueError("Output must be an .html file.")
        payload = build(args.simulator)
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("xb") as file:
            file.write(payload)
    except FileExistsError:
        parser.error("Output already exists. Choose a new file.")
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(f"{out.name}  {len(payload)} bytes  SHA-256 {hashlib.sha256(payload).hexdigest()}")


if __name__ == "__main__":
    main()
