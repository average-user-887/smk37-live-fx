# SPDX-License-Identifier: MIT
"""Compile constant captions in the hash-pinned OPEN screen into a prefix table.

This is specific to the verified screen source. No network, editor input,
presets or peer data enter the table. The prepared application expands
the table into a fixed buffer once at initialization, never while drawing.
"""
from collections import Counter
import heapq
from itertools import count
import re

# Plain ASCII string literals only. An initialized array, a size expression,
# preprocessor directive, comment or adjacent literal must stay a C literal.
# Consume each whole string before filtering. A short label such as
# "SINE" must never donate its closing quote to the next comma and space.
TOKEN = re.compile(r'"(?:[^"\\]|\\.)*"')
TEXT = re.compile(r'"([A-Z0-9 .?!:+=>/<()&\-_,*#%]{5,})"')
ARRAY = re.compile(r'\bchar\s+\w+\s*(?:\[[^]]*\]\s*)+=')
START = '#include "live_labels.h"\n'
END = '#ifdef FM1_HOST_TEST\nint groove_screen_preset('


def encode(data):
    ids = count()
    freq = Counter(data)
    heap = [(freq[c], next(ids), c) for c in sorted(freq)]
    if not 2 <= len(heap) <= 128 or max(freq) > 127:
        raise ValueError("Invalid caption alphabet")
    heapq.heapify(heap)
    while len(heap) > 1:
        a, _, left = heapq.heappop(heap)
        b, _, right = heapq.heappop(heap)
        heapq.heappush(heap, (a+b, next(ids), (left, right)))
    tree, codes = [], {}

    def visit(node, path):
        if isinstance(node, int):
            codes[node] = path
            return node
        offset = len(tree)
        tree.extend([0, 0])
        for side, child in enumerate(node):
            tree[offset+side] = visit(child, path + [side])
        return 128 + offset//2

    visit(heap[0][2], [])
    bits = [bit for char in data for bit in codes[char]]
    payload = bytearray((len(bits)+7)//8)
    for i, bit in enumerate(bits):
        payload[i//8] |= bit << (i % 8)
    check, pos = bytearray(), 0
    while pos < len(bits):
        node = 128
        while node >= 128:
            node = tree[2*(node-128) + ((payload[pos//8] >> (pos % 8)) & 1)]
            pos += 1
        check.append(node)
    if check != data or pos != len(bits):
        raise ValueError("Caption round trip failed")
    return bytes(tree), bytes(payload)


def pack(screen):
    source = screen.read_text(encoding="utf-8")
    if source.count(START) != 1 or source.count(END) != 1:
        raise ValueError("Unexpected screen layout")
    before, _, rest = source.partition(START)
    body, _, after = rest.partition(END)
    lines = body.splitlines(keepends=True)
    records = {}
    in_comment = in_array = False
    for i, line in enumerate(lines):
        commented = in_comment or '/*' in line or '//' in line
        if '/*' in line:
            in_comment = True
        if '*/' in line:
            in_comment = False
        if in_array or ARRAY.search(line):
            in_array = ';' not in line
            continue
        if commented or line.lstrip().startswith('#') or 'sizeof' in line:
            continue
        if re.search(r'"\s+"', line):
            continue
        for token in TOKEN.finditer(line):
            match = TEXT.fullmatch(line, token.start(), token.end())
            if not match:
                continue
            records.setdefault(match[1], []).append((i, match.start(), match.end()))
    table, edits = bytearray(), []
    for label in sorted(records, key=lambda x: (-len(x), x)):
        value = label.encode("ascii") + b"\0"
        pos = table.find(value)
        if pos < 0:
            pos = len(table)
            table.extend(value)
        for i, start, end in records[label]:
            edits.append((i, start, end, pos, label))
    if not 0 < len(table) <= 8192:
        raise ValueError("Unexpected caption size")
    for i, start, end, pos, label in sorted(edits, reverse=True):
        if lines[i][start:end] != '"' + label + '"' or table[pos:].split(b"\0", 1)[0].decode("ascii") != label:
            raise ValueError("Caption reference mismatch")
        lines[i] = lines[i][:start] + f'(live_text + {pos})' + lines[i][end:]
    tree, payload = encode(table)

    def array(name, data):
        values = ''.join('    ' + ','.join(map(str, data[i:i+16])) + ',\n'
                         for i in range(0, len(data), 16))
        return f'static const uint8_t {name}[] = {{\n{values}}};\n'

    header = ("/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception\n"
              " * Generated from OPEN screen captions and Live FX additions.\n"
              " * Original notices and application terms apply. */\n"
              f"static char live_text[{len(table)}];\n"
              + array("live_tree", tree) + array("live_bits", payload)
              + "#ifdef LIVE_TEXT_TEST\n" + array("live_expected", table) + "#endif\n")
    screen.with_name('live_text.inc').write_bytes(header.encode("ascii"))
    screen.write_bytes((before + START +
                        ''.join(lines) + END + after).encode("utf-8"))
    print(f"{len(records)} unique LCD captions verified. {len(tree)+len(payload)} ROM bytes, "
          f"{len(table)} bytes static RAM.")
