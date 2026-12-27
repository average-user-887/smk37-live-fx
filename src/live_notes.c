/* SPDX-License-Identifier: MIT */
#include "live_notes.h"

/* Each set bit denotes a semitone above the root, including the root. */
static const struct { unsigned short mask; char suffix[5]; } shapes[] = {
    {0x091, ""}, {0x089, "MIN"}, {0x049, "DIM"}, {0x111, "AUG"},
    {0x085, "SUS2"}, {0x0a1, "SUS4"}, {0x491, "7"},
    {0x891, "MAJ7"}, {0x489, "MIN7"}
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

    for (unsigned i = 0; classes && i < 12; ++i) {
        unsigned root = (bass + i) % 12;
        unsigned shape = ((classes >> root) | (classes << (12 - root))) & 0xfffU;
        if (!(shape & 1)) continue;
        for (unsigned j = 0; j < sizeof shapes / sizeof shapes[0]; ++j) {
            if (shape != shapes[j].mask) continue;
            p = pitch(p, root);
            for (const char *s = shapes[j].suffix; *s; ++s) *p++ = *s;
            if (i) {
                *p++ = '/';
                p = pitch(p, bass % 12);
            }
            goto list;
        }
    }

list:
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
