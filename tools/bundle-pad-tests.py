# SPDX-License-Identifier: MIT
"""Build a self-contained, no-network D1 / RC3 / RC4 optical and simulator test page."""
import argparse
import base64
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D1 = "31b889660fd8d8f7fd910c6ddcda3d82416c2332ac4a5d6b608978c579805df3"
RC3 = "0b2e83042e1f3bb96c23294c6680925b737c423f3eb4244e0879f4fdb28fd46c"

RC4 = "0170ff27ebccd4152ee27b67f98a853cb721b608e6b37b47052d76ef160674ee"
RC4_BUILD = "1bfa29e8774d69e449af9872d4f90de2205825a4c7b20eb1a3f6cb748d2844bc"


def bench(html):
    """Add the explicit USB controller only to the opt-in RC4 bench."""
    def read(name):
        return (ROOT / "pc" / name).read_text(encoding="utf-8").strip()

    def change(old, new):
        nonlocal html
        if html.count(old) != 1:
            raise ValueError(f"Unrecognized camera template near {old!r}")
        html = html.replace(old, new)

    def between(start, end):
        i = html.index(start)
        return html[i:html.index(end, i) + len(end)]

    change("Automatic pad check", "USB light bench")
    change("Hands-free pad check", "USB light bench")
    change("</style>", read("rc4-auto.css") + "\n</style>")
    change(between("<aside>", "</aside>"), read("rc4-auto.html"))
    change("<nav>", '<nav><button id="runBench">Run full check</button>'
           '<button id="stopCheck" disabled>Stop check</button>')
    change(">Use camera<", ">Preview<")
    change(">Stop video<", ">Close preview<")
    change(between("<footer>", "</footer>"),
           "<footer>Local only · USB identity and temporary LED controls · "
           "One numeric report · No microphone, recordings, uploads or firmware installation</footer>")
    change("  if(!watcher)return;\n  const state=watcher(time,values);",
           "  rc4Sample(time,values);\n  if(!watcher)return;\n  const state=watcher(time,values);")
    change("time-lastPaint<55", "time-lastPaint<25")
    change('if($("auto").checked)$("save").click();', "")
    change("No external MIDI.", "Simulator only.")
    change("click Run automatic tests", "click Run full check")
    change("Check your camera permission or open a local clip.", "Check camera permission.")
    change("Mark pad centers, starting with 01.", "Ready for Run full check. Mark corners only if needed.")
    change("canvas.onclick=ev=>{", 'canvas.onclick=ev=>{\n  if(document.body.classList.contains("running"))return;')
    scripts = [f'const RC4_BUILD="{RC4_BUILD}";'] + [
        read("rc4-" + name + ".js") for name in ("link", "optics", "auto")]
    if any("</script" in block.lower() for block in scripts):
        raise ValueError("Invalid script terminator")
    change("</body>", "\n".join(f"<script>\n{x}\n</script>" for x in scripts) + "\n</body>")
    return html


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wasm", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--bench", action="store_true", help="Include temporary RC4 USB LED commands")
    args = parser.parse_args()
    wasm = args.wasm.read_bytes()
    digest = hashlib.sha256(wasm).hexdigest()
    if digest not in (D1, RC3, RC4) or (args.bench and digest != RC4):
        parser.error("Expected a verified D1, RC3 or RC4 simulator. Only RC4 supports --bench.")
    html = (ROOT / "pc/pad-camera.html").read_text(encoding="utf-8")
    label = {D1: "D1", RC3: "RC3", RC4: "RC4"}[digest]
    if digest != D1:
        html = html.replace("LIVE FX D1", "LIVE FX " + label).replace("Live FX D1", "Live FX " + label)
        html = html.replace("D1 shows PAD LIGHTS", label + " shows PAD LIGHTS")
    if args.bench:
        html = bench(html)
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
    print(label, digest, "USB bench" if args.bench else "camera only")


if __name__ == "__main__":
    main()
