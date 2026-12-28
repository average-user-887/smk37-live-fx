/* SPDX-License-Identifier: MIT */
#include <assert.h>
#include <stdio.h>
#include "live_pad_lights.h"

static unsigned energy(uint32_t rgb)
{
    return (rgb >> 16) + ((rgb >> 8) & 255U) + (rgb & 255U);
}

static unsigned brightest(uint32_t rgb)
{
    unsigned v = rgb & 255U;
    for (unsigned bit = 8; bit <= 16; bit += 8)
        if (((rgb >> bit) & 255U) > v) v = (rgb >> bit) & 255U;
    return v;
}

static void check_idle(void)
{
    for (unsigned mode = PAD_SPLIT; mode <= PAD_TOGETHER; mode++) {
        LivePadFrame f = {UINT32_MAX - 100U, 0};
        unsigned black[2] = {0, 0}, peaks[2] = {0, 0};
        uint32_t previous[2] = {0};
        for (unsigned t = 0; t <= 38400U; t++) {
            live_pad_clock(&f, UINT32_MAX - 100U + t);
            assert(f.phase == t % 38400U);
            uint32_t a, b;
            uint32_t up = live_background(mode, 0, f.phase, &a);
            uint32_t down = live_background(mode, 8, f.phase, &b);
            if (mode == PAD_SPLIT) assert((up || down) && a != b);
            else assert(up == down && a == b);
            for (unsigned pad = 0; pad < 16; pad++) {
                uint32_t hue;
                uint32_t c = live_background(mode, pad, f.phase, &hue);
                assert(c == (pad < 8 ? up : down));
                assert(hue == (pad < 8 ? a : b));
                assert(brightest(c) <= 15U);
                if (pad % 8) continue;
                unsigned row = pad / 8;
                if (previous[row] && hue != previous[row]) assert(!c);
                previous[row] = hue;
                black[row] += !c;
                peaks[row] += brightest(c) == 15U;
            }
        }
        assert(black[0] && black[1] && peaks[0] && peaks[1]);
    }
}

static void check_single(unsigned mode, unsigned pad, unsigned phase)
{
    unsigned last = 0;
    for (unsigned v = 1; v <= 127; ++v) {
        const uint32_t t = UINT32_MAX - 64U;
        LivePadFrame f = {t, phase};
        LivePadLight p = {0};
        uint32_t hue;
        live_background(mode, pad, phase, &hue);
        live_light_event(&p, mode, pad, v, &f);
        assert(p.strike == v && p.color == hue);
        const uint32_t peak = live_light_pixel(&p, mode, pad, &f);
        assert(energy(peak) >= last && brightest(peak) > 15U && brightest(peak) <= 48U);
        last = energy(peak);
        unsigned prev = last;
        for (unsigned ms = 1; ms < 300U; ms++) {
            live_pad_clock(&f, t + ms);
            uint32_t rgb = live_light_pixel(&p, mode, pad, &f);
            if (ms <= 48) assert(rgb == peak);
            assert(energy(rgb) <= prev && p.color == hue);
            assert(brightest(rgb) > 15U && brightest(rgb) <= 48U);
            prev = energy(rgb);
        }
        uint32_t hold = live_light_pixel(&p, mode, pad, &f);
        live_pad_clock(&f, t + 5500U);
        assert(live_light_pixel(&p, mode, pad, &f) == hold);
        live_light_event(&p, mode, pad, 0, &f);
        assert(live_light_pixel(&p, mode, pad, &f) == hold);
        live_pad_clock(&f, t + 5632U);
        live_light_event(&p, mode, pad, 0, &f);
        assert(p.since == t + 5500U);
        live_pad_clock(&f, t + 5788U);
        assert(live_light_pixel(&p, mode, pad, &f) == live_background(mode, pad, f.phase, &hue));
        assert(!p.tail && !p.strike);
        live_light_event(&p, mode, pad, 160, &f);
        assert(p.strike == 127);
        live_light_event(&p, mode, pad, 0, &f);
        live_light_event(&p, mode, pad, 2, &f);
        assert(p.strike == 2 && !p.tail);
    }
}

static void check_rc3(void)
{
    check_idle();
    for (unsigned pad = 0; pad < 16; pad++) {
        for (unsigned k = 0; k < 8; k++) {
            check_single(PAD_SPLIT, pad, k * 4800U + 3570U);
            check_single(PAD_TOGETHER, pad, k * 4800U + 3570U);
        }
        check_single(PAD_RAINBOW, pad, 0);
    }
    puts("PASS RC3 idle, single velocity crest, hue lock, moving release and time wrap");
}

int main(void)
{
    check_rc3();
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
