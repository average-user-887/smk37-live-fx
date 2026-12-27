# SPDX-License-Identifier: MIT
"""Repack only the pinned immutable factory resource. No user bank input."""
import argparse
from collections import Counter
import hashlib
import heapq
from itertools import count
from pathlib import Path
import re

RAW_SHA = "7f097473ecf71d93bd0d4f786d34d90871b70e980bc77a294c7b0da0274c23db"
REPEAT, TAIL, RAW, BRANCH = 128, 129, 130, 131


def rows(patch):
    for i in range(17):
        yield patch[i:102:17]
    for i in range(102, 118):
        yield patch[i:i+1]
    yield patch[118:]


def tokens(row, mode):
    end = len(row)
    if mode & 2:
        while end > 1 and row[end-1] == row[end-2]:
            end -= 1
        if mode & 4 and len(row)-end == 1:
            end += 1
    result = [REPEAT if mode & 1 and i and x == row[i-1] else x
              for i, x in enumerate(row[:end])]
    if end < len(row):
        result.append(TAIL)
    return result


def codebook(samples):
    freq = Counter(samples)
    ordered = sorted(freq, key=lambda x: (x < 128, -freq[x]))
    best = None
    for keep in range(max(1, sum(x >= 128 for x in ordered)), len(ordered)+1):
        ids = count()
        items = [(freq[x], next(ids), x) for x in ordered[:keep]]
        raw = sum(freq[x] for x in ordered[keep:])
        if raw:
            items.append((raw, next(ids), RAW))
        if not 2 <= len(items) <= 125:
            continue
        heapq.heapify(items)
        cost = 7 * raw + 16 * (len(items)-1)
        while len(items) > 1:
            a, _, left = heapq.heappop(items)
            b, _, right = heapq.heappop(items)
            cost += a + b
            heapq.heappush(items, (a + b, next(ids), (left, right)))
        if best is None or cost < best[0]:
            best = cost, items[0][2]
    return best


def flatten(tree):
    table, codes = [], {}

    def visit(node, path):
        if isinstance(node, int):
            codes[node] = path
            return node
        idx = len(table)
        table.extend([0, 0])
        for branch, child in enumerate(node):
            table[idx+branch] = visit(child, path + [branch])
        return BRANCH + idx//2

    visit(tree, [])
    return table, codes


def choices(row, codes):
    """Use only the existing decoder's literals, repeats and row tails."""
    costs = [0] * (len(row) + 1)
    paths = [[] for _ in costs]
    for i in reversed(range(len(row))):
        x = row[i]
        bits = len(codes[x]) if x in codes else 7 + len(codes[RAW]) if RAW in codes else 1000
        costs[i] = bits + costs[i+1]
        paths[i] = [x] + paths[i+1]
        if x == (row[i-1] if i else 0):
            if REPEAT in codes and len(codes[REPEAT]) <= bits:
                costs[i] = len(codes[REPEAT]) + costs[i+1]
                paths[i] = [REPEAT] + paths[i+1]
            if TAIL in codes and len(codes[TAIL]) <= costs[i] and all(c == x for c in row[i:]):
                costs[i] = len(codes[TAIL])
                paths[i] = [TAIL]
    return paths[0]


def fit(samples):
    """Refine the prefix table with its cheapest equivalent rows.

    The decoder initializes the previous field to zero. A leading repeat
    or a tail of zeroes is therefore legal. Keep the cheapest tested tree,
    including edge storage. This never changes the playback decoder.
    """
    best = None
    tested = set()
    for mode in ((0, 1, 2, 3, 7, 8, 9, 10, 11) if len(samples[0]) > 1 else (0,)):
        training = [tokens(row, mode & 7) for row in samples]
        if mode & 8:
            for i, row in enumerate(samples):
                if not any(row):
                    training[i] = [TAIL]
                elif not row[0]:
                    training[i][0] = REPEAT
        for _ in range(8):
            seq = tuple(s for row in training for s in row)
            if seq in tested:
                break
            tested.add(seq)
            _, tree = codebook(seq)
            edges, codes = flatten(tree)
            training = [choices(row, codes) for row in samples]
            price = 8 * len(edges) + sum(len(codes[x]) if x in codes else 7 + len(codes[RAW])
                                           for row in training for x in row)
            if best is None or price < best[0]:
                best = (price, edges, codes)
    return best[1:]


def encode(voices):
    sets = list(zip(*(rows(v) for v in voices)))
    roots, edges, offsets, bits, books = [], [], [], [], []
    for samples in sets:
        branch, codes = fit(samples)
        roots.append(len(edges)//2)
        edges.extend(branch)
        books.append(codes)
    for patch in voices:
        offsets.append(len(bits))
        for row, codes in zip(rows(patch), books):
            for value in choices(row, codes):
                if value in codes:
                    bits.extend(codes[value])
                else:
                    if value >= 128:
                        raise ValueError("Invalid literal escape")
                    bits.extend(codes[RAW])
                    bits.extend((value >> i) & 1 for i in range(7))
    nbits = len(bits)
    if max(roots) > 255 or max(edges) > 255 or nbits > 65535:
        raise ValueError("ROM field overflow")
    # The final guard byte allows unaligned two-byte reads for 7-bit literals.
    packed = bytearray((nbits + 7)//8 + 1)
    for i, bit in enumerate(bits):
        packed[i//8] |= bit << (i % 8)
    return roots, edges, offsets, packed, nbits


def verify(voices, roots, edges, offsets, packed, nbits):
    deepest = 0
    calls = []
    for program, original in enumerate(voices):
        bit = offsets[program]
        out = bytearray(128)
        for group, fields in enumerate(rows(range(128))):
            i = 0
            while i < len(fields):
                token = BRANCH
                depth = 0
                while token >= BRANCH:
                    idx = 2 * (roots[group] + token - BRANCH)
                    token = edges[idx + ((packed[bit//8] >> (bit % 8)) & 1)]
                    bit += 1
                    depth += 1
                    if depth > 16 or bit > nbits:
                        raise ValueError("Bad decoding tree")
                deepest = max(deepest, depth)
                if token == RAW:
                    word = packed[bit//8] | packed[bit//8 + 1] << 8
                    token = (word >> (bit % 8)) & 127
                    bit += 7
                if token in (REPEAT, TAIL):
                    if 17 <= group < 33:
                        raise ValueError("Bad repeat")
                    copies = 1 if token == REPEAT else len(fields)-i
                    token = out[fields[i-1]] if i else 0
                else:
                    copies = 1
                for _ in range(copies):
                    out[fields[i]] = token
                    i += 1
        if out != original or bit != (offsets + [nbits])[program+1]:
            raise ValueError(f"Program {program} did not round-trip")
        calls.append(bit-offsets[program])
    print(f"128/128 VMEM records verified. Maximum tree depth {deepest}, "
          f"bits per record {min(calls)}..{max(calls)}.")


def array(name, entries, ctype="uint8_t"):
    rows = ["    " + ",".join(str(x) for x in entries[i:i+16]) + ","
            for i in range(0, len(entries), 16)]
    return f"static const {ctype} {name}[{len(entries)}] = {{\n" + "\n".join(rows) + "\n};\n"


def make(original):
    raw = bytes(int(x, 16) for x in re.findall(r"0x([0-9a-f]{2})", original.read_text(encoding="utf-8")))
    if hashlib.sha256(raw).hexdigest() != RAW_SHA:
        raise ValueError("Expected the unchanged OPEN V01 DX7 resource")
    voices = [raw[i:i+128] for i in range(0, len(raw), 128)]
    roots, edges, offsets, packed, nbits = encode(voices)
    verify(voices, roots, edges, offsets, packed, nbits)
    size = len(roots) + len(edges) + 2 * len(offsets) + len(packed)
    print(f"{size} ROM bytes. {9913-size} saved vs. OPEN tables, excluding code/alignment.")
    return """/* SPDX-License-Identifier: Apache-2.0
 * M-VAVE 2026 DX7 factory data. Live FX 2026 lossless prefix packing.
 * Retain the original resource and contributor notices in THIRD_PARTY.md.
 */
""" + array("lf_starts", offsets, "uint16_t") + array("lf_roots", roots) + \
        array("lf_edges", edges) + array("lf_stream", packed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path, help="OPEN app/factory_dx7.inc")
    parser.add_argument("output", type=Path, help="New live_voices.inc")
    args = parser.parse_args()
    text = make(args.original)
    with args.output.open("xb") as dest:
        dest.write(text.encode("ascii"))
