#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Build a local SMK-37 Pro RC6E practice kit. No device or network access."""
from argparse import ArgumentParser
from base64 import b64encode
from hashlib import sha256
from html import escape
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
DOCS = PROJECT / 'docs'
TOOL = PROJECT / 'tools'
PANEL = '01-Loop-Studio.html'
EDITOR = '02-Profile-Editor.html'
CARD = '03-Shortcuts.pdf'
HOME = '00-Start-here.html'
PROFILES = ('open-live', 'stage-mix', 'motion-lab', 'operator-mix')


def ensure(condition, reason):
    if not condition:
        raise ValueError(reason)


def contents(path):
    return path.read_text(encoding='utf-8')


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('xb') as f:
        f.write(data.encode('utf-8') if isinstance(data, str) else data)


def run(tool, *args):
    subprocess.run([sys.executable, '-B', tool, *args], check=True)


def inline(text):
    # This intentionally accepts only the inline syntax in the two local guides.
    text = escape(text).replace('[profiles](profiles.md)', '<a href="#control-profiles">profiles</a>')
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', text)
    text = re.sub(r'`([^`]+)`', r'<code>\1</code>', text)
    ensure('](' not in text and '**' not in text, 'Check a new guide link or style')
    return text


def reference():
    body = contents(DOCS / 'play.md')
    # The version header already appears above the article.
    body = body[body.index('## Record your first loop'):]
    part = contents(DOCS / 'profiles.md').split('## Host protocol boundary', 1)[0]
    part = part.replace('# Control profiles', '## Control profiles', 1)
    part = part.replace('## Workflow', '### Workflow')
    part = part.replace('[supplied preset](../pc/profiles/)', 'preset in the profiles folder')
    lines = (body + '\n' + part).splitlines()
    result = []
    figures = 0
    i = 0
    while i < len(lines):
        s = lines[i]
        i += 1
        if not s:
            continue
        if s.startswith('##'):
            marker, title = s.split(' ', 1)
            n = len(marker)
            slug = re.sub('[^a-z0-9]+', '-', title.lower()).strip('-')
            result.append(f'<h{n} id="{slug}">{inline(title)}</h{n}>')
        elif s.startswith('!['):
            image = re.fullmatch(r'!\[(.+)\]\(images/(rc6-[a-z0-9-]+\.png)\)', s)
            ensure(image, 'Only local RC6E LCD strips are expected')
            alt, filename = image.groups()
            png = (DOCS / 'images' / filename).read_bytes()
            ensure(png.startswith(b'\x89PNG\r\n\x1a\n'), 'Invalid LCD strip')
            width = int.from_bytes(png[16:20], 'big')
            height = int.from_bytes(png[20:24], 'big')
            src = b64encode(png).decode('ascii')
            result.append(f'<figure><div class="film" tabindex="0" role="group" aria-label="Three LCD views"><img alt="{escape(alt)}" src="data:image/png;base64,{src}" '
                          f'style="aspect-ratio:{width}/{height}" loading="lazy">'
                          f'</div><figcaption>{escape(alt)}</figcaption></figure>')
            figures += 1
        elif s.startswith('|'):
            start = i - 1
            while i < len(lines) and lines[i].startswith('|'):
                i += 1
            rows = [[cell.strip() for cell in x[1:-1].split('|')] for x in lines[start:i]]
            ensure(len(rows) >= 3 and all(len(r) == len(rows[0]) for r in rows) and
                   all(re.fullmatch(r':?-{3,}:?', x) for x in rows[1]), 'Malformed table')
            result.append('<div class="scroll" tabindex="0"><table><thead><tr>')
            result.extend(f'<th scope="col">{inline(x)}</th>' for x in rows[0])
            result.append('</tr></thead><tbody>')
            for row in rows[2:]:
                result.append('<tr>' + ''.join('<td>' + inline(x) + '</td>' for x in row) + '</tr>')
            result.append('</tbody></table></div>')
        elif re.match(r'^(\d+\.|[-*]) ', s):
            kind = 'ol' if s[0].isdigit() else 'ul'
            result.append(f'<{kind}>')
            i -= 1
            while i < len(lines) and re.match(r'^(\d+\.|[-*]) ', lines[i]):
                result.append('<li>' + inline(lines[i].split(' ', 1)[1]) + '</li>')
                i += 1
            result.append(f'</{kind}>')
        else:
            result.append('<p>' + inline(s) + '</p>')
    ensure(figures == 21, 'Expected twenty-one real LCD captures')
    template = contents(HERE / 'preview6.html.in')
    ensure(template.count('<!-- REFERENCE -->') == 1, 'Invalid guide template')
    drums = b64encode((DOCS / 'images' / 'rc6-layers.png').read_bytes()).decode('ascii')
    template = template.replace('%%DRUMS%%', drums)
    return template.replace('<!-- REFERENCE -->', '\n'.join(result))


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.links = set()

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        ensure(tag not in {'script', 'iframe', 'object'}, 'Unexpected active guide content')
        if 'id' in values:
            ensure(values['id'] not in self.ids, 'Duplicate ID')
            self.ids.add(values['id'])
        if 'href' in values:
            self.links.add(values['href'])
        if 'src' in values:
            ensure(tag == 'img' and values['src'].startswith('data:image/png;base64,'),
                   'All captures must be embedded')


def verify_guide(html, out):
    links = Links()
    links.feed(html)
    links.close()
    files = {PANEL, EDITOR, CARD, 'NOTICE.txt'}
    ensure({k for k in links.links if not k.startswith('#')} == files, 'Unexpected guide links')
    for href in links.links:
        if href.startswith('#'):
            ensure(href[1:] in links.ids, 'Missing anchor ' + href)
        else:
            ensure((out / href).is_file(), 'Missing file ' + href)


def archive_kit(dest, archive):
    entries = {p.relative_to(dest).as_posix(): p.read_bytes()
               for p in sorted(dest.rglob('*')) if p.is_file()}
    expected = {PANEL, EDITOR, CARD, HOME, 'NOTICE.txt', 'licenses/LICENSE.md',
                'licenses/THIRD_PARTY.md', 'licenses/LIVE-FX-LICENSE.txt'}
    expected.update('profiles/' + k + '.json' for k in PROFILES)
    ensure(set(entries) == expected, 'Unexpected preview contents')
    lines = [sha256(entries[k]).hexdigest() + '  ' + k + '\n' for k in sorted(entries)]
    entries['SHA256SUMS.txt'] = ''.join(lines).encode()
    write(dest / 'SHA256SUMS.txt', entries['SHA256SUMS.txt'])
    with ZipFile(archive, 'x') as out:
        for name, data in sorted(entries.items()):
            z = ZipInfo('SMK37-Live-FX-RC6E-Preview/' + name, (2026, 12, 28, 0, 0, 0))
            out.writestr(z, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(archive) as check:
        ensure(len(check.namelist()) == len(entries) and check.testzip() is None, 'Invalid ZIP')
        for k, data in entries.items():
            ensure(check.read('SMK37-Live-FX-RC6E-Preview/' + k) == data, 'ZIP mismatch ' + k)
    print(f'{archive.name}  {len(entries)} entries  SHA-256 {sha256(archive.read_bytes()).hexdigest()}')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('tree', type=Path, help='Prepared RC6E directory with the reference build')
    parser.add_argument('dest', type=Path, help='Fresh practice folder outside the prepared tree')
    args = parser.parse_args()
    tree, dest = args.tree.resolve(), args.dest.resolve()
    archive = dest.with_name('SMK37-Live-FX-RC6E-Preview.zip')
    if dest.exists() or archive.exists() or dest.is_relative_to(tree) or not tree.is_dir():
        parser.error('Choose a prepared directory and a fresh destination outside it with room for a new ZIP.')
    run(TOOL / 'check_candidate.py', tree)
    wasm = tree / 'build' / 'web' / 'simulator.wasm'
    guide = reference()
    dest.mkdir(parents=True, exist_ok=False)
    run(TOOL / 'bundle-rc6.py', wasm, dest / PANEL)
    run(TOOL / 'bundle.py', dest / EDITOR, '--simulator', wasm)
    run(HERE / 'card-rc6.py', dest / CARD)
    for name in ('LICENSE.md', 'LIVE-FX-LICENSE.txt', 'THIRD_PARTY.md'):
        write(dest / 'licenses' / name, (tree / name).read_bytes())
    for name in PROFILES:
        file = 'profiles/' + name + '.json'
        write(dest / file, (PROJECT / 'pc' / file).read_bytes())
    write(dest / 'NOTICE.txt',
          'SMK-37 Pro Live FX RC6E preview d92ccecf\n'
          'Open 00-Start-here.html after extraction. No firmware image or installer is included.\n'
          'Loop Studio uses local simulation. The profile editor has optional audio and MIDI input.\n'
          'RC6E is an offline-tested candidate. Hardware qualification is pending.\n\n'
          'Simulator SHA-256  ' + sha256(wasm.read_bytes()).hexdigest() + '\n'
          'Prepared from the M-VAVE OPEN application, revision 931d8c0b8c07b0f8ab7a3b4904553a34575e18db.\n'
          'Live FX independent code is MIT. The OPEN application and adapter are GPLv3 with the\n'
          'manufacturer linking permission. SDK and third-party components keep their own terms.\n'
          'See the licenses folder. Keep the matching source archive with this local preview.\n'
          'Source archive  SMK37-Live-FX-RC6E-corresponding-source.zip\n')
    verify_guide(guide, dest)
    write(dest / HOME, guide)
    archive_kit(dest, archive)


if __name__ == '__main__':
    main()
