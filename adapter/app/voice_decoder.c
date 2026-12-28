/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * 2026-12-28 Live FX alternative APP decoder for the immutable OPEN bank.
 * Every code path and record boundary is checked offline by pack_voices.py.
 */
#include "fm_patch.h"
#include "live_voices.inc"

static inline FM1_DSP_CODE unsigned lf_voice_bit(unsigned *cursor)
{
    unsigned bit = (*cursor)++;
    return (lf_stream[bit >> 3] >> (bit & 7U)) & 1U;
}

static inline FM1_DSP_CODE unsigned lf_voice_seven(unsigned bit)
{
    unsigned k = bit >> 3;
    unsigned pair = lf_stream[k] | (lf_stream[k + 1] << 8);
    return (pair >> (bit & 7U)) & 127U;
}

FM1_DSP_CODE void groove_fm_factory(uint8_t patch[156], unsigned program)
{
    uint8_t raw[128];
    unsigned start = lf_starts[program & 127U];
    /* Every delta names a complete record. No recursion or second buffer. */
    unsigned bit = start < LF_FIRST_DELTA ? start : lf_starts[lf_voice_seven(start)];
    unsigned overlay = 0;
    for (;;) {
        for (unsigned g = 0; g < 34; ++g) {
            /* Operator fields first, then 16 global bytes and ten name bytes. */
            const unsigned stride = g < 17 ? 17 : 1;
            unsigned at = g < 17 ? g : g + 85;
            unsigned left = g < 17 ? 6 : g == 33 ? 10 : 1;
            unsigned value = 0;
            const uint8_t *tree = lf_edges + 2U * lf_roots[g];
            if (overlay && !lf_voice_bit(&bit)) continue;
            unsigned mask = overlay && left > 1 && lf_voice_bit(&bit);
            do {
                unsigned s = 131;
                if (mask) {
                    if (lf_voice_bit(&bit)) s = 130;
                    else value = raw[at];
                } else {
                    do {
                        s = tree[2U * (s - 131U) + lf_voice_bit(&bit)];
                    } while (s >= 131);
                }
                if (s == 130) {
                    value = lf_voice_seven(bit);
                    bit += 7;
                } else if (s < 128) {
                    value = s;
                }
                /* 128 repeats one field, 129 fills the rest of the row. */
                do {
                    raw[at] = (uint8_t)value;
                    at += stride;
                } while (--left && s == 129);
            } while (left);
        }
        if (overlay || start < LF_FIRST_DELTA) break;
        bit = start + 7;
        overlay = 1;
    }
    groove_fm_unpack(patch, raw);
}
