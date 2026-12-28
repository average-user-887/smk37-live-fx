# SPDX-License-Identifier: MIT
"""Restore only the nine unchanged vendor SDK components into a fresh source tree.
Usage: python assemble.py path/to/vendor-kit.zip new-directory
The script is offline. It has no USB, MIDI, update or install functionality.
"""
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
from hashlib import sha256
import json
import sys

KIT_SHA = "07f2269d67d5c4a5b130af72f4b7bc5308aa6fc7d7a75442618364f8107a4c3c"
BASE = Path(__file__).resolve().parent

def required(ok, reason):
    if not ok:
        raise SystemExit(reason)

def sha(b):
    return sha256(b).hexdigest()

def main():
    required(len(sys.argv)==3, "Usage: python assemble.py vendor-kit.zip new-directory")
    archive, out = Path(sys.argv[1]), Path(sys.argv[2]).resolve()
    required(not out.exists(), "Use a new empty destination name.")
    spec = json.loads((BASE/'INPUTS.json').read_text(encoding="utf-8"))
    required(len(spec)==178 and sum(r["from"]=="vendor" for r in spec.values())==9, "Unexpected input manifest.")
    required(sha(archive.read_bytes())==KIT_SHA, "The complete M-VAVE development kit does not match the pinned release.")
    files = {}
    with ZipFile(archive) as kit:
        for name, row in spec.items():
            posix = PurePosixPath(name)
            required(bool(name) and posix.as_posix()==name and not posix.is_absolute() and '..' not in posix.parts and '\\' not in name and ':' not in name, "Unsafe input name.")
            if row["from"]=="vendor":
                hits = [n for n in kit.namelist() if n==name or n.endswith('/'+name)]
                required(len(hits)==1, "Missing or ambiguous kit component: "+name)
                data = kit.read(hits[0])
            else:
                required(row["from"]=="source", "Unknown input.")
                data = (BASE/'source'/name).read_bytes()
            required(sha(data)==row["sha256"], "Input mismatch: "+name)
            files[name]=data
    out.mkdir(parents=True,exist_ok=False)
    for name,data in files.items():
        dest=out/name
        dest.parent.mkdir(parents=True,exist_ok=True)
        with dest.open('xb') as f:
            f.write(data)
    print("Verified 178 build inputs including nine manufacturer-supplied components. No board access.")

if __name__=="__main__":
    main()
