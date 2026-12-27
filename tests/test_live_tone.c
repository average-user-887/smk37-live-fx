/* SPDX-License-Identifier: MIT */
#include "live_tone.h"
#include <assert.h>
#include <limits.h>
#include <stdio.h>
#include <string.h>

live_tone_controls live_tone = LIVE_TONE_CONTROLS_INIT;
enum { FRAMES = 128, WORDS = 2 * FRAMES };

static void fill(int32_t *p, int32_t left, int32_t right)
{
    for (unsigned i = 0; i < WORDS; i += 2) {
        p[i] = left;
        p[i + 1] = right;
    }
}

static void test_bypass_and_slew(void)
{
    live_tone_state s = LIVE_TONE_INIT;
    int32_t pcm[WORDS], expected[WORDS];
    assert(live_tone.cutoff == 127 && live_tone.drive == 0);
    for (int i = 0; i < WORDS; ++i) pcm[i] = i * 65536 - 8388608;
    pcm[WORDS - 1] = 8388607;
    memcpy(expected, pcm, sizeof pcm);
    live_tone_process(&s, NULL, 0, 0, 127);
    live_tone_process(&s, pcm, FRAMES, live_tone.cutoff, live_tone.drive);
    assert(!memcmp(expected, pcm, sizeof pcm));
    assert(s.history[0] == pcm[WORDS - 2] && s.history[1] == pcm[WORDS - 1]);
    live_tone.cutoff = 0;
    live_tone.drive = 127;
    for (unsigned b = 1; b <= 8; ++b) {
        memcpy(pcm, expected, sizeof pcm);
        live_tone_process(&s, pcm, FRAMES, live_tone.cutoff, live_tone.drive);
        assert(s.drive == (b < 8 ? b * 16 : 127));
        assert(s.cutoff == 127 - s.drive);
    }
    for (unsigned b = 0; b < 8; ++b) {
        memcpy(pcm, expected, sizeof pcm);
        live_tone_process(&s, pcm, FRAMES, 127, 0);
    }
    assert(s.cutoff == 127 && !s.drive);
    memcpy(pcm, expected, sizeof pcm);
    live_tone_process(&s, pcm, FRAMES, 127, 0);
    assert(!memcmp(expected, pcm, sizeof pcm));
    live_tone_reset(&s);
    assert(!s.history[0] && !s.history[1] && s.cutoff == 127 && !s.drive);
}

static void test_low_pass(void)
{
    live_tone_state s = LIVE_TONE_INIT;
    int32_t pcm[WORDS];
    s.cutoff = 0;
    fill(pcm, 0, 0);
    pcm[0] = 8388607;
    live_tone_process(&s, pcm, FRAMES, 0, 0);
    assert(pcm[0] == 65536);
    for (unsigned i = 2; i < WORDS; i += 2) {
        assert(pcm[i] >= 0 && pcm[i] < pcm[i - 2]);
        assert(!pcm[i + 1]);
    }
    /* A DC step should settle at the original level with no opposite-side bleed. */
    for (unsigned b = 0; b < 20; ++b) {
        fill(pcm, 0, -4194304);
        live_tone_process(&s, pcm, FRAMES, 0, 0);
    }
    assert(!pcm[WORDS - 2] && pcm[WORDS - 1] == -4194304);
    int32_t guard[6] = {23, 0, 0, 0, 0, -23};
    live_tone_process(&s, guard + 1, 2, 0, 0);
    assert(guard[0] == 23 && guard[5] == -23);
}

static void test_drive_and_bounds(void)
{
    for (unsigned amount = 0; amount <= 127; ++amount) {
        int32_t last = 0;
        for (int32_t x = 0; x <= 8388607; x += 251) {
            const int32_t y = live_tone_shape(x, amount);
            assert(y >= last && y <= 8388607 && y >= x);
            assert(live_tone_shape(-x, amount) == -y);
            if (!amount) assert(y == x);
            last = y;
        }
    }
    assert(live_tone_shape(0, 127) == 0);
    assert(live_tone_shape(1 << 20, 127) > (1 << 20));
    assert(live_tone_shape(1 << 21, 127) == 8388607);
    assert(live_tone_shape(-8388608, 127) == -8388607);
    live_tone_state s = LIVE_TONE_INIT;
    int32_t pcm[WORDS];
    for (unsigned b = 0; b < 64; ++b) {
        fill(pcm, b & 1u ? INT32_MIN : INT32_MAX, b & 1u ? INT32_MAX : INT32_MIN);
        live_tone_process(&s, pcm, FRAMES, UINT_MAX, UINT_MAX);
        for (unsigned i = 0; i < WORDS; ++i)
            assert(pcm[i] >= -8388608 && pcm[i] <= 8388607);
    }
    assert(s.drive == 127 && s.cutoff == 127);
}

int main(void)
{
    test_bypass_and_slew();
    test_low_pass();
    test_drive_and_bounds();
    puts("PASS: Q23 bypass, smoothing, stereo isolation, DC, drive and saturation");
    return 0;
}
