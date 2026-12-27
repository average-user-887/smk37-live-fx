/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * 2026-12-27 Live FX screen adapter. The immutable prefix table is
 * generated and checked by tools/pack_labels.py. No incoming data.
 */
#ifndef SMK37_LIVE_LABELS_H
#define SMK37_LIVE_LABELS_H
#include <stdint.h>
#include "live_text.inc"

static void live_labels_init(void)
{
    /* Expand once at screen startup. No heap, recursion or decoding in
     * the audio callback or display renderer. */
    unsigned bit = 0;
    for (unsigned i = 0; i < sizeof live_text; ++i) {
        unsigned node = 128;
        while (node >= 128) {
            unsigned side = (live_bits[bit >> 3] >> (bit & 7U)) & 1U;
            ++bit;
            node = live_tree[2U * (node - 128U) + side];
        }
        live_text[i] = (char)node;
    }
}
#endif
