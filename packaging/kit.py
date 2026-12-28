# SPDX-License-Identifier: MIT
"""Assemble a checked Pro kit from the reference build and matching source ZIP."""
from argparse import ArgumentParser
import base64
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import zipfile

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
NAME = 'SMK37-Live-FX-RC5-Pro'
SOURCE = 'SMK37-Live-FX-RC5-corresponding-source.zip'
CARD = 'Live-FX-RC5-Shortcuts.pdf'
WORKBENCH = '01-Live-FX-RC5-Pro.html'
PANEL = '02-RC5-Performance-Panel.html'
EDITOR = '03-RC5-Editor.html'
BUILD = '495fbac4bab1813231935b192843ea467971852919c0014e276291724a4bb6aa'
APP = 'ad6022f77d7fd3c782daaca0ce277803854a86b376590f4a5283303229753729'
PAGE = 'd5baadd1aff49a1b2d330c0d75597163bc911763bd85ff0718566f1f476f1c24'
WASM = 'e61dea050058c070da7b210b27111664b9d377de487094f80f3ec616f2114974'
SOURCE_SHA = '069a6fe682c9a1ce520d4d65f216bf9ad225ceb52d6f83309308be8f35c0447d'
URL = 'https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.5/' + SOURCE


def sha(data):
    return hashlib.sha256(data).hexdigest()


def checked(path, expected):
    data = path.read_bytes()
    if sha(data) != expected:
        raise ValueError(f'Unexpected SHA-256 for {path.name}')
    return data


def write(path, data):
    with path.open('xb') as handle:
        handle.write(data)


def manifest(root, names):
    return ''.join(f'{sha((root / n).read_bytes())}  {n}\n' for n in sorted(names)).encode('utf-8')


def run(script, *args):
    subprocess.run([sys.executable, '-B', script, *args], check=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('prepared', type=Path, help='Prepared Pro tree with a complete SDK build')
    parser.add_argument('source', type=Path, help='Checked corresponding-source archive')
    parser.add_argument('output', type=Path, help='New directory outside the prepared tree')
    args = parser.parse_args()
    pro = args.prepared.resolve()
    out = args.output.resolve()
    if out == pro or pro in out.parents or out.exists():
        parser.error('Choose an unused directory outside the prepared tree')
    run(PROJECT / 'tools/check_candidate.py', pro)
    source = checked(args.source, SOURCE_SHA)
    page = checked(pro / 'build/official-web/pro/SMK37-Open-Source.html', PAGE)
    wasm = pro / 'build/web/simulator.wasm'
    payload = base64.b64encode(checked(wasm, WASM))
    app = checked(pro / 'build/pro/generated/SMK37_PRO_OPEN.fwsc', APP)
    for token in (BUILD.encode(), URL.encode(), payload, base64.b64encode(app)):
        if token not in page:
            raise ValueError('Embedded module, build, source link or package mismatch')
    with zipfile.ZipFile(args.source) as z:
        records = json.loads(z.read('SMK37-Live-FX-RC5/INPUTS.json'))
        if z.testzip() is not None or len(records) != 178:
            raise ValueError('Source inventory mismatch')
        for path, entry in records.items():
            current = checked(pro / path, entry['sha256'])
            if entry['from'] == 'source' and current != z.read('SMK37-Live-FX-RC5/source/' + path):
                raise ValueError(path)
    kit = out / NAME
    run(HERE / 'guides.py', kit)
    run(HERE / 'card.py', kit / CARD)
    run(PROJECT / 'tools/bundle-rc5.py', wasm, kit / PANEL)
    run(PROJECT / 'tools/bundle.py', kit / EDITOR, '--simulator', wasm)
    if any(payload not in (kit / name).read_bytes() for name in (PANEL, EDITOR)):
        raise ValueError('Simulator mismatch')
    write(kit / WORKBENCH, page)
    write(kit / SOURCE, source)
    for name in ('LICENSE.md', 'THIRD_PARTY.md', 'LIVE-FX-LICENSE.txt'):
        write(kit / name, (pro / name).read_bytes())
    (kit / 'profiles').mkdir()
    for profile in ('open-live', 'stage-mix', 'motion-lab', 'operator-mix'):
        name = f'profiles/{profile}.json'
        write(kit / name, (PROJECT / 'pc' / name).read_bytes())
    write(kit / 'README.txt', (HERE / 'player.txt').read_bytes())
    write(kit / 'BUILD-ID.txt', (
        f'SMK-37 Pro Live FX RC5\nBuild ID  {BUILD}\nFirmware SHA-256  {APP}\n'
        f'Workbench SHA-256  {PAGE}\nSimulator SHA-256  {WASM}\nSource  {URL}\n'
    ).encode('utf-8'))
    names = sorted(f.relative_to(kit).as_posix() for f in kit.rglob('*') if f.is_file())
    write(kit / 'SHA256SUMS.txt', manifest(kit, names))
    names.append('SHA256SUMS.txt')
    archive = out / (NAME + '.zip')
    with zipfile.ZipFile(archive, 'x') as z:
        for name in sorted(names):
            meta = zipfile.ZipInfo(NAME + '/' + name, (2026, 12, 28, 0, 0, 0))
            meta.create_system = 3
            meta.external_attr = 0o100644 << 16
            z.writestr(meta, (kit / name).read_bytes(), compress_type=zipfile.ZIP_DEFLATED,
                       compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None or len(z.namelist()) != len(names):
            raise ValueError('Pro ZIP failed verification')
        for name in names:
            if z.read(NAME + '/' + name) != (kit / name).read_bytes():
                raise ValueError('Archived file mismatch')
    write(out / SOURCE, source)
    write(out / CARD, (kit / CARD).read_bytes())
    write(out / 'SHA256SUMS.txt', manifest(out, [SOURCE, CARD, archive.name]))
    print('Local kit verified. Publish and verify the source URL before sharing the workbench.')


if __name__ == '__main__':
    main()
