/* SPDX-License-Identifier: MIT */
#include "live_notes.h"

/* Each mask is relative to the root. Keep the two arrays in lockstep
 * without pointers or fixed-width suffix slots. Suffixes are
 * walked only when formatting a recognized chord, never in the mixer. */
#define LIVE_CHORDS(X) \
    X(0x091, "") X(0x089, "MIN") X(0x049, "DIM") \
    X(0x111, "AUG") X(0x0a1, "SUS4") X(0x085, "SUS2") \
    X(0x491, "7") X(0x891, "MAJ7") X(0x489, "MIN7") \
    X(0x889, "MINMAJ7") X(0x449, "MIN7B5") X(0x249, "DIM7") \
    X(0x291, "6") X(0x289, "MIN6") X(0x4a1, "7SUS4") \
    X(0x451, "7B5") X(0x511, "7#5") X(0x095, "ADD9") \
    X(0x08d, "MINADD9") X(0x495, "9") X(0x895, "MAJ9") \
    X(0x48d, "MIN9") X(0x493, "7B9") X(0x499, "7#9") \
    X(0x295, "6/9") X(0x28d, "MIN6/9")
#define LIVE_MASK(mask, name) mask,
static const unsigned short shapes[] = { LIVE_CHORDS(LIVE_MASK) };
#undef LIVE_MASK
#define LIVE_NAME(mask, name) name "\0"
static const char suffixes[] = LIVE_CHORDS(LIVE_NAME);
#undef LIVE_NAME
#undef LIVE_CHORDS

static char *pitch(char *p, unsigned pc)
{
    *p++ = "CCDDEFFGGAAB"[pc];
    if ((0x54aU >> pc) & 1U) *p++ = '#';
    return p;
}

unsigned live_notes_format(char out[36], const unsigned char *notes, unsigned count)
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
            if (shape == shapes[j]) {
                best = j;
                chosen = root;
                break;
            }
        }
        if (!i && best < total) break;
    }
    if (best < total) {
        p = pitch(p, chosen);
        const char *suffix = suffixes;
        for (unsigned j = 0; j < best; ++j)
            while (*suffix++) {}
        while (*suffix) *p++ = *suffix++;
        if (chosen != bass % 12) {
            *p++ = '/';
            p = pitch(p, bass % 12);
        }
    }

    unsigned prefix = (unsigned)(p - out);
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
    return prefix;
}

void live_notes_text(char out[36], const unsigned char *notes, unsigned count)
{
    (void)live_notes_format(out, notes, count);
}
