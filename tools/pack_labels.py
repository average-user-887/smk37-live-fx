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
TEXT = re.compile(r'"([A-Z0-9 .?!:+=>/<()&\-_,*#%]{3,})"')
ARRAY = re.compile(r'\bchar\s+\w+\s*(?:\[[^]]*\]\s*)+=')
START = '#include "live_labels.h"\n'
END = '#ifdef FM1_HOST_TEST\nint groove_screen_preset('


def codebook(data):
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
    return tree, codes


def matches(data):
    """For each usable length, keep the closest copy in the decoded prefix."""
    found = {}
    result = []
    for i in range(len(data)):
        key = data[i:i+3]
        here = {}
        if len(key) == 3:
            for j in reversed(found.get(key, ())):
                n = 3
                while n < 39 and i+n < len(data) and data[j+n] == data[i+n]:
                    n += 1
                for length in range(len(here)+3, n+1):
                    here[length] = i-j
                if n == 39:
                    break
            found.setdefault(key, []).append(i)
        result.append(here)
    return result


def parse(data, copies, costs):
    """Choose small literals or copies using the current Huffman prices."""
    best = [0] * (len(data)+1)
    steps = [None] * len(data)
    for i in reversed(range(len(data))):
        best[i] = costs[data[i]] + best[i+1]
        for n, distance in copies[i].items():
            width = distance.bit_length()
            cost = costs[width] + costs[64+n] + width-1 + best[i+n]
            if cost < best[i]:
                best[i] = cost
                steps[i] = n, distance
    i = 0
    while i < len(data):
        if steps[i] is None:
            yield data[i], []
            i += 1
        else:
            n, distance = steps[i]
            width = distance.bit_length()
            # Widths 1..13 occupy unused control characters. The next
            # symbol is length+64, sharing frequent uppercase codes.
            # This context is unambiguous. The distance high bit is implicit.
            yield width, []
            yield 64+n, [(distance >> b) & 1 for b in reversed(range(width-1))]
            i += n


def encode(data):
    if not data or len(data) > 8192 or any(0 < c < 32 or c > 127 for c in data):
        raise ValueError("Invalid caption data")
    copies = matches(data)
    costs = [5] * 128
    best = None
    for _ in range(6):
        tokens = list(parse(data, copies, costs))
        tree, codes = codebook([c for c, _ in tokens])
        bits = [b for c, extra in tokens for b in codes[c] + extra]
        size = len(tree) + (len(bits)+7)//8
        if best is None or size < best[0]:
            best = size, tree, bits
        costs = [len(codes[c]) if c in codes else 11 for c in range(128)]
    _, tree, bits = best
    payload = bytearray((len(bits)+7)//8)
    for i, bit in enumerate(bits):
        payload[i//8] |= bit << (i % 8)
    check, pos = bytearray(), 0

    def read_bit():
        nonlocal pos
        if pos >= len(bits):
            raise ValueError("Truncated caption stream")
        pos += 1
        return (payload[(pos-1)//8] >> ((pos-1) % 8)) & 1

    def symbol():
        node = 128
        while node >= 128:
            node = tree[2*(node-128) + read_bit()]
        return node

    while pos < len(bits):
        width = symbol()
        if 1 <= width <= 13:
            length = symbol() - 64
            distance = 1
            for _ in range(width-1):
                distance = distance * 2 + read_bit()
            if not 3 <= length <= 39 or distance > len(check) or len(check)+length > len(data):
                raise ValueError("Invalid caption copy")
            for _ in range(length):
                check.append(check[-distance])
        else:
            check.append(width)
    if check != data or pos != len(bits):
        raise ValueError("Caption round trip failed")
    return bytes(tree), bytes(payload)


# Only replace one-dimensional, constant pointer lists from the pinned
# screen. Skip comments and unrelated quoted tokens, even on the same line.
LIST = re.compile(TOKEN.pattern + r'|/\*[\s\S]*?\*/|//[^\n]*|'
                  r'\bstatic const char \*const (\w+)\[([0-9]*)\]\s*=\s*\{([^;]*)\};')
LABEL = r'"[ !#-\[\]-~]*"'
VALUES = re.compile(rf'\s*{LABEL}(?:\s*,\s*{LABEL})*\s*,?\s*')


def pack_lists(body):
    """Emit the menu names in declaration order. Preserve scope and duplicates."""
    names, lists = [], []

    def replace(item):
        name, count, values = item.groups()
        if not name:
            return item[0]
        if not VALUES.fullmatch(values):
            raise ValueError(f"Expected plain caption literals in {name}")
        entries = [token[0][1:-1] for token in TOKEN.finditer(values)]
        if count and str(len(entries)) != count:
            raise ValueError(f"Unexpected caption count in {name}")
        first = len(names)
        lists.append((name, first, len(entries)))
        names.extend(entries)
        # Keep a local declaration at the original scope. Even a nested
        # table shadowing a global of the same name retains its own extent.
        return (f'static const char *const *const {name} = live_names + {first}; '
                f'enum {{ live_count_{name} = {len(entries)} }};')

    if 'live_names' in body or 'live_count_' in body:
        raise ValueError("Caption list names already in use")
    body = LIST.sub(replace, body)
    # The only array-size expressions in this source. Unknown uses must
    # never quietly switch to sizeof(pointer).
    for expr, name in (('sizeof actions / sizeof actions[0]', 'actions'),
                       ('sizeof tips / sizeof *tips', 'tips')):
        if any(tag == name for tag, _, _ in lists):
            body = body.replace(expr, f'live_count_{name}')
    for name in set(tag for tag, _, _ in lists):
        if re.search(rf'\bsizeof\s*\(?\s*\*?\s*{name}\b', body):
            raise ValueError(f"Unexpected sizeof for caption list {name}")
    pool = b''.join(label.encode("ascii") + b"\0" for label in names)
    return body, pool, lists


def pack(screen):
    source = screen.read_text(encoding="utf-8")
    if source.count(START) != 1 or source.count(END) != 1:
        raise ValueError("Unexpected screen layout")
    before, _, rest = source.partition(START)
    body, _, after = rest.partition(END)
    body, pool, lists = pack_lists(body)
    if not lists:
        raise ValueError("Expected caption lists")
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
        if value not in pool and value not in table:
            table.extend(value)
        for i, start, end in records[label]:
            edits.append((i, start, end, label))
    # The linear prefix rebuilds menu pointers once at startup. Other
    # captions can still share any NUL-terminated suffix in either part.
    if table:
        table = b"\0".join(sorted(table[:-1].split(b"\0"))) + b"\0"
    table = pool + table
    for i, start, end, label in sorted(edits, reverse=True):
        pos = table.find(label.encode("ascii") + b"\0")
        if pos < 0 or lines[i][start:end] != '"' + label + '"' or table[pos:].split(b"\0", 1)[0].decode("ascii") != label:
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
              f"static const char *live_names[{pool.count(0)}];\n"
              + array("live_tree", tree) + array("live_bits", payload)
              + "#ifdef LIVE_TEXT_TEST\n" + array("live_expected", table)
              + f"enum {{ LIVE_NAMES_BYTES = {len(pool)} }};\n#endif\n")
    screen.with_name('live_text.inc').write_bytes(header.encode("ascii"))
    screen.write_bytes((before + START +
                        ''.join(lines) + END + after).encode("utf-8"))
    print(f"{len(records)} direct captions and {pool.count(0)} menu entries verified. "
          f"{len(tree)+len(payload)} ROM bytes, {len(table)} text bytes and "
          f"{pool.count(0)} pointers in static RAM.")
