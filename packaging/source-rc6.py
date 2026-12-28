#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build a local RC6B corresponding-source ZIP from a clean Git checkout."""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
sys.path.insert(0, str(PROJECT / 'tools'))
from check_candidate import BUILD, verify
from prepare import read_kit, UPSTREAM

PREFIX = 'SMK37-Live-FX-RC6B/'
ARCHIVE = 'SMK37-Live-FX-RC6B-corresponding-source.zip'


def ensure(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(data):
    return sha256(data).hexdigest()


def validate(name, data):
    path = PurePosixPath(name)
    ensure(not path.is_absolute() and '..' not in path.parts and ':' not in name
           and '\\' not in name and '.git' not in path.parts, 'Unsafe name')
    if name.startswith('project/docs/images/') and name.endswith('.png'):
        ensure(data.startswith(b'\x89PNG\r\n\x1a\n'), 'Invalid screenshot')
        return
    ensure(b'\0' not in data and path.suffix.lower() not in {
        '.fwsc', '.bin', '.boot', '.pdb', '.a', '.exe', '.dll', '.zip', '.env', '.wasm'
    }, 'Unexpected binary ' + name)
    data.decode('utf-8-sig')


def git(*args):
    return subprocess.check_output(['git', *args], cwd=PROJECT)


def project_files():
    ensure(not git('status', '--porcelain', '--untracked-files=normal'),
           'Use a clean project revision')
    revision = git('rev-parse', 'HEAD').decode().strip()
    with ZipFile(BytesIO(git('archive', '--format=zip', revision))) as archive:
        files = {'project/' + name: archive.read(name) for name in archive.namelist()
                 if not name.endswith('/')}
    return revision, files


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('upstream', type=Path, help='Pinned M-VAVE OPEN Git archive ZIP')
    parser.add_argument('tree', type=Path, help='Verified Pro build tree')
    parser.add_argument('directory', type=Path, help='Destination outside the Git and prepared trees')
    args = parser.parse_args()
    dest = args.directory.resolve() / ARCHIVE
    tree = args.tree.resolve()
    ensure(tree.is_dir() and not dest.is_relative_to(tree) and not dest.is_relative_to(PROJECT),
           'Choose separate prepared and output directories')
    verify(tree)
    upstream = read_kit(args.upstream)
    revision, package = project_files()
    inputs = {f.relative_to(tree).as_posix(): f.read_bytes() for f in tree.rglob('*')
              if f.is_file() and f.relative_to(tree).parts[0] != 'build'}
    ensure(len(inputs) == 178, 'Unexpected number of inputs')
    ensure(all(inputs.get(k) == v for k, v in upstream.items() if k.startswith('sdk/')),
           'The SDK must match OPEN exactly')
    manifest = {}
    changes = ['Live FX RC6B for SMK-37 Pro, 28 December 2026', 'Revision ' + revision,
               'Prepared build ' + BUILD, 'M-VAVE OPEN base ' + UPSTREAM, '']
    for name, data in sorted(inputs.items()):
        binary = b'\0' in data
        manifest[name] = {'sha256': digest(data), 'from': 'vendor' if binary else 'source'}
        if binary:
            ensure(data == upstream.get(name), 'Modified binary ' + name)
        else:
            package['source/' + name] = data
        if data != upstream.get(name):
            changes.append(('Modified  ' if name in upstream else 'Added     ') + name)
    for name in sorted(set(upstream) - inputs.keys()):
        changes.append('Omitted   ' + name)
    ensure(sum(i['from'] == 'vendor' for i in manifest.values()) == 9, 'Unexpected SDK inventory')
    package['INPUTS.json'] = (json.dumps(manifest, indent=2, sort_keys=True) + '\n').encode()
    package['CHANGES.txt'] = ('\n'.join(changes) + '\n').encode()
    package['assemble.py'] = (HERE / 'assemble-rc6.py').read_bytes()
    package['README-LIVE-FX.md'] = (HERE / 'source-rc6.md.in').read_bytes()
    for path, data in package.items():
        validate(path, data)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(dest, 'x') as out:
        for path, data in sorted(package.items()):
            info = ZipInfo(PREFIX + path, (2026, 12, 28, 0, 0, 0))
            out.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(dest) as z:
        ensure(len(z.namelist()) == len(package) and z.testzip() is None, 'Invalid archive')
        for path, data in package.items():
            ensure(z.read(PREFIX + path) == data, 'ZIP mismatch ' + path)
    print(f'{dest.name}  {len(package)} files  SHA-256 {digest(dest.read_bytes())}')


if __name__ == '__main__':
    main()
