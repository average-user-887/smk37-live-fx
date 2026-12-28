/* SPDX-License-Identifier: MIT */
#include "live_notes.h"

/* Each set bit denotes a semitone above the root, including the root. */
static const struct { unsigned short mask; char suffix[8]; } shapes[] = {
    {0x091, ""}, {0x089, "MIN"}, {0x049, "DIM"}, {0x111, "AUG"},
    {0x0a1, "SUS4"}, {0x085, "SUS2"}, {0x491, "7"},
    {0x891, "MAJ7"}, {0x489, "MIN7"}, {0x889, "MINMAJ7"},
    {0x449, "MIN7B5"}, {0x249, "DIM7"}, {0x291, "6"},
    {0x289, "MIN6"}, {0x4a1, "7SUS4"}, {0x451, "7B5"},
    {0x511, "7#5"}, {0x095, "ADD9"}, {0x08d, "MINADD9"},
    {0x495, "9"}, {0x895, "MAJ9"}, {0x48d, "MIN9"},
    {0x493, "7B9"}, {0x499, "7#9"}, {0x295, "6/9"}, {0x28d, "MIN6/9"}
};

static char *pitch(char *p, unsigned pc)
{
    *p++ = "CCDDEFFGGAAB"[pc];
    if ((0x54aU >> pc) & 1U) *p++ = '#';
    return p;
}

void live_notes_text(char out[36], const unsigned char *notes, unsigned count)
{
    unsigned char keys[16] = {0};
    unsigned classes = 0, bass = 128;
    char *p = out;
    for (unsigned i = 0; i < count; ++i) {
        unsigned n = notes[i];
        if (n >= 128) continue;
        if (n < bass) bass = n;
        keys[n >> 3] |= (unsigned char)(1U << (n & 7));
        classes |= 1U << (n % 12);
    }

    /* Keep root position first. Otherwise use the editor's chord order
     * so unambiguous inversions and ambiguous voicings agree on both. */
    const unsigned total = sizeof shapes / sizeof *shapes;
    unsigned best = total, chosen = 0;
    for (unsigned i = 0; classes && i < 12; ++i) {
        unsigned root = (bass + i) % 12;
        unsigned shape = ((classes >> root) | (classes << (12 - root))) & 0xfffU;
        if (!(shape & 1)) continue;
        for (unsigned j = 0; j < best; ++j) {
            if (shape == shapes[j].mask) {
                best = j;
                chosen = root;
                break;
            }
        }
        if (!i && best < total) break;
    }
    if (best < total) {
        p = pitch(p, chosen);
        for (const char *s = shapes[best].suffix; *s; ++s) *p++ = *s;
        if (chosen != bass % 12) {
            *p++ = '/';
            p = pitch(p, bass % 12);
        }
    }

    for (unsigned n = bass; n < 128; ++n) {
        if (!((keys[n >> 3] >> (n & 7)) & 1)) continue;
        /* Reserve five bytes for " C#-1", one for + and one for the NUL. */
        if (p > out + 29) { *p++ = '+'; break; }
        if (p != out) *p++ = ' ';
        p = pitch(p, n % 12);
        if (n < 12) { *p++ = '-'; *p++ = '1'; }
        else *p++ = (char)('0' + n / 12 - 1);
    }
    *p = '\0';
}
