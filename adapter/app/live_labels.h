/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Live FX RC4 display adapter. The immutable prefix table and all copy
 * bounds are checked by tools/pack_labels.py. No incoming data.
 */
#ifndef SMK37_LIVE_LABELS_H
#define SMK37_LIVE_LABELS_H
#include <stdint.h>
#include "live_text.inc"

static void live_labels_init(void)
{
    /* A nonzero control code gives the width of a backward distance.
     * Its next symbol encodes length, followed by the low distance bits.
     * Forward copying deliberately supports overlapping runs. */
    unsigned bit = 0, pos = 0, width = 0;
    while (pos < sizeof live_text) {
        unsigned node = 128;
        while (node >= 128) {
            unsigned side = (live_bits[bit >> 3] >> (bit & 7U)) & 1U;
            ++bit;
            node = live_tree[2U * (node - 128U) + side];
        }
        if (width) {
            unsigned distance = 1;
            while (--width) {
                distance = distance * 2U + ((live_bits[bit >> 3] >> (bit & 7U)) & 1U);
                ++bit;
            }
            for (unsigned left = node - 64U; left; --left) {
                live_text[pos] = live_text[pos - distance];
                ++pos;
            }
        } else if (node && node < 32) width = node;
        else live_text[pos++] = (char)node;
    }
    /* The menu prefix is a verified run of terminated strings. Keep the
     * pointer table in static RAM and rebuild it on every screen init. */
    const char *name = live_text;
    for (unsigned i = 0; i < sizeof live_names / sizeof *live_names; ++i) {
        live_names[i] = name;
        while (*name++) {}
    }
}
#endif
