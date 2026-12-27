/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * 2026-12-27 Live FX alternative APP decoder for the immutable OPEN bank.
 * Every code path and record boundary is checked offline by pack_voices.py.
 */
#include "fm_patch.h"
#include "live_voices.inc"

FM1_DSP_CODE void groove_fm_factory(uint8_t patch[156], unsigned program)
{
    uint8_t raw[128];
    unsigned bit = lf_starts[program & 127U];
    for (unsigned g = 0; g < 34; ++g) {
        /* Operator fields first, then 16 global bytes and ten name bytes. */
        const unsigned stride = g < 17 ? 17 : 1;
        unsigned at = g < 17 ? g : g + 85;
        unsigned left = g < 17 ? 6 : g == 33 ? 10 : 1;
        unsigned value = 0;
        const uint8_t *tree = lf_edges + 2U * lf_roots[g];
        do {
            unsigned s = 131;
            do {
                unsigned dir = (lf_stream[bit >> 3] >> (bit & 7U)) & 1U;
                ++bit;
                s = tree[2U * (s - 131U) + dir];
            } while (s >= 131);
            if (s == 130) {
                unsigned k = bit >> 3;
                unsigned pair = lf_stream[k] | (lf_stream[k + 1] << 8);
                value = (pair >> (bit & 7U)) & 127U;
                bit += 7;
            } else if (s < 128) {
                value = s;
            }
            /* 128 repeats one operator field, 129 fills the rest of the row. */
            do {
                raw[at] = (uint8_t)value;
                at += stride;
            } while (--left && s == 129);
        } while (left);
    }
    groove_fm_unpack(patch, raw);
}
