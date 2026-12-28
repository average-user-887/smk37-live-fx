# SPDX-License-Identifier: MIT
"""Render this release's trusted Markdown subset into two local-only HTML guides.
No device access, scripting on the pages, remote fonts or dynamic dependencies.
Run from the checkout with Python 3.10+ and a new output directory.
"""
import base64
import html
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
import posixpath

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
BASE = "https://github.com/average-user-887/smk37-live-fx/"
TAG = "v0.1.0-rc.5"
CHAPTERS = {
    "play": "Playing",
    "profiles": "Assignments",
    "bluetooth": "USB & BLE",
    "preflight": "Installation",
    "factory": "Backups",
    "verification": "Test record",
    "build": "Build",
    "spec": "Specification",
    "architecture": "Architecture",
    "rgb-driver": "Pad timing",
    "community": "Community",
}
NAMES = ["Kick", "Snare", "Low tom", "Mid tom", "High tom", "Rim", "Clap", "Bell",
         "Cymbal", "Open hat", "Closed hat", "Kick 2", "Snare 2", "Low tom 2", "Cymbal 2", "Hat 2"]
NOTES = [36, 38, 41, 45, 48, 37, 39, 56, 49, 46, 42, 35, 40, 43, 51, 44]
START = "00-Start-here.html"
MANUAL = "04-RC5-Handbook.html"


def image(name):
    if name not in {"guide", "patch"}:
        raise ValueError(name)
    return base64.b64encode((DOCS / "images" / (name + ".png")).read_bytes()).decode("ascii")


def html_card():
    card = (Path(__file__).parent / "start.html.in").read_text(encoding="utf-8")
    pads = "".join(f'<div class="pad"><b>{i:02}</b><i>{note}</i><span>{name}</span></div>'
                   for i, (name, note) in enumerate(zip(NAMES, NOTES), 1))
    return (card.replace("%%GUIDE%%", image("guide"))
            .replace("%%PATCH%%", image("patch")).replace("%%PADS%%", pads))


def link(url, chapter):
    if url.startswith("https://"):
        return url
    path, _, anchor = url.partition("#")
    if path == "../README.md":
        return START
    if not path or (path.endswith(".md") and "/" not in path and path[:-3] in CHAPTERS):
        return "#" + (path[:-3] if path else chapter) + ("-" + anchor if anchor else "")
    target = posixpath.normpath(posixpath.join("docs", path))
    if target.startswith(("/", "..")) or ":" in target:
        raise ValueError(url)
    return BASE + ("tree/" if path.endswith("/") else "blob/") + TAG + "/" + target + ("#" + anchor if anchor else "")


def inline(text, chapter):
    def item(match):
        if match[1]:
            return "<code>" + html.escape(match[1]) + "</code>"
        if match[2]:
            return "<strong>" + inline(match[2], chapter) + "</strong>"
        if match[3] is not None:
            url = html.escape(link(match[4], chapter), quote=True)
            return '<a href="' + url + '">' + inline(match[3], chapter) + "</a>"
        if match[5]:
            return "<em>" + html.escape(match[5]) + "</em>"
        return html.escape(match[0])

    return re.sub(r"`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^ )]+)\)|\*([^*]+)\*|[<>&]", item, text)


def render(chapter):
    body = [f'<article id="{chapter}">']
    lines = (DOCS / (chapter + ".md")).read_text(encoding="utf-8").splitlines()
    i = 0

    def fmt(text):
        return inline(text, chapter)

    while i < len(lines):
        s = lines[i]
        i += 1
        if not s:
            continue
        if s.startswith("#"):
            part, title = s.split(" ", 1)
            n = len(part) + 1
            slug = re.sub(r"[^\w\- ]", "", title.lower()).replace(" ", "-")
            body.append(f'<h{n} id="{chapter}-{slug}">{fmt(title)}</h{n}>')
        elif s.startswith("```"):
            end = lines.index("```", i)
            code = html.escape("\n".join(lines[i:end]))
            body.append("<pre><code>" + code + "</code></pre>")
            i = end + 1
        elif s.startswith("!["):
            m = re.fullmatch(r"!\[(.*?)\]\(images/(guide|patch)\.png\)", s)
            if not m:
                raise ValueError(s)
            body.append(f'<img src="data:image/png;base64,{image(m[2])}" alt="{html.escape(m[1])}">')
        elif s.startswith("|"):
            cols = s.strip("|").split("|")
            body.append('<div class="wide"><table><thead><tr>' + "".join(
                '<th scope="col">' + fmt(t.strip()) + "</th>" for t in cols) + "</tr></thead><tbody>")
            if not re.fullmatch(r"[ |:\-]+", lines[i]):
                raise ValueError(lines[i])
            i += 1
            while i < len(lines) and lines[i].startswith("|"):
                row = lines[i].strip("|").split("|")
                if len(row) != len(cols):
                    raise ValueError(lines[i])
                body.append("<tr>" + "".join("<td>" + fmt(t.strip()) + "</td>" for t in row) + "</tr>")
                i += 1
            body.append("</tbody></table></div>")
        elif re.match(r"^(?:[*-] |\d+\. )", s):
            num = re.match(r"^(\d+)\. ", s)
            pattern = r"^\d+\. " if num else r"^[*-] "
            body.append(f'<ol start="{num[1]}">' if num else "<ul>")
            i -= 1
            while i < len(lines) and re.match(pattern, lines[i]):
                text = re.sub(pattern, "", lines[i])
                body.append("<li>" + fmt(text.replace("[ ] ", "☐ ")) + "</li>")
                i += 1
            body.append("</ol>" if num else "</ul>")
        else:
            body.append("<p>" + fmt(s) + "</p>")
    body.append('<p><a href="#contents">Back to contents ↑</a></p></article>')
    return "\n".join(body)


class Check(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.anchors = set(), set()

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "iframe", "form", "embed", "object"}:
            raise ValueError(tag)
        for key, value in attrs:
            if key == "id":
                if value in self.ids:
                    raise ValueError(value)
                self.ids.add(value)
            if key == "href" and value.startswith("#"):
                self.anchors.add(value[1:])
            if key == "src" and not value.startswith("data:image/png;base64,"):
                raise ValueError(key)


def handbook():
    contents = "".join(f'<a href="#{key}">{i:02} · {html.escape(title)}</a>'
                       for i, (key, title) in enumerate(CHAPTERS.items(), 1))
    data = (Path(__file__).parent / "manual.html.in").read_text(encoding="utf-8")
    return data.replace("%%INDEX%%", contents).replace("%%CHAPTERS%%", "\n".join(map(render, CHAPTERS)))


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python packaging/guides.py new-directory")
    dest = Path(sys.argv[1])
    pages = {START: html_card(), MANUAL: handbook()}
    for name, page in pages.items():
        check = Check()
        check.feed(page)
        check.close()
        if "%%" in page or check.anchors - check.ids:
            raise ValueError((name, sorted(check.anchors - check.ids)))
    dest.mkdir(parents=True, exist_ok=False)
    for name, page in pages.items():
        (dest / name).write_bytes(page.encode("utf-8"))
    print("Created the RC5 card and offline handbook, with all chapter links verified.")


if __name__ == "__main__":
    main()
