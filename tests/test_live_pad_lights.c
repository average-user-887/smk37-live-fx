/* SPDX-License-Identifier: MIT */
#include <assert.h>
#include <stdio.h>
#include "live_pad_lights.h"

static unsigned energy(uint32_t rgb)
{
    return (rgb >> 16) + ((rgb >> 8) & 255U) + (rgb & 255U);
}

int main(void)
{
    static const uint32_t idle[8] = {
        0x0f0001, 0x0f0500, 0x0e0c00, 0x030f00,
        0x000d0f, 0x01040f, 0x08000f, 0x0f0009
    };
    for (unsigned pad = 0; pad < 16; ++pad) {
        uint32_t base = idle[pad % 8];
        assert(live_pad_rgb(pad, 0) == base);
        unsigned previous = 0;
        for (unsigned v = 1; v <= 127; ++v) {
            LivePadLight light = {0};
            const uint32_t start = UINT32_MAX - 100U;
            live_pad_hit(&light, v, start);
            unsigned attack = live_pad_gain(&light, start);
            unsigned rise = energy(live_pad_rgb(pad, attack));
            assert(rise >= previous && rise > energy(base));
            previous = rise;
            unsigned dip = live_pad_gain(&light, start + 80U);
            unsigned glint = live_pad_gain(&light, start + 128U);
            assert(dip < glint && glint < attack);
            for (unsigned t = 0; t < 1568; t += 16) {
                unsigned glow = live_pad_gain(&light, start + t);
                assert(glow && glow <= attack);
                uint32_t rgb = live_pad_rgb(pad, glow);
                for (unsigned bit = 0; bit <= 16; bit += 8)
                    assert(((rgb >> bit) & 255U) <= 48U);
                assert(energy(rgb) > energy(base));
            }
            uint32_t end = start + 1200U;
            unsigned last = live_pad_gain(&light, end);
            live_pad_hit(&light, 0, end);
            assert(last == live_pad_gain(&light, end));
            live_pad_hit(&light, 0, end + 24U);
            for (unsigned t = 1; t <= 256; ++t) {
                unsigned level = live_pad_gain(&light, end + t);
                assert(level <= last);
                last = level;
            }
            assert(!last && !light.strike && !light.tail);
        }
    }
    LivePadLight fast = {0};
    live_pad_hit(&fast, 127, 0);
    live_pad_hit(&fast, 0, 1);
    assert(live_pad_gain(&fast, 4) == 32);
    live_pad_hit(&fast, 1, 17);
    assert(live_pad_gain(&fast, 17) == 8);
    puts("PASS 16 pads x 127 velocities, glint, glow, release, saturation, rollover and retrigger");
    return 0;
}
