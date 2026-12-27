/* SPDX-License-Identifier: MIT
 * SMK-37 Pro performance lighting. Input is a physical strike, independent
 * of note routing, pressure, sample availability and sustain.
 */
#ifndef LIVE_PAD_LIGHTS_H
#define LIVE_PAD_LIGHTS_H
#include <stdint.h>

typedef struct {
    uint32_t since;
    uint8_t strike, tail;
} LivePadLight;

/* Logical left-to-right columns, repeated on both rows. Board order and
 * RGB-to-GRB conversion belong to the existing driver. No component is
 * greater than 15 at idle, or 48 including the highlight at peak. */
static inline unsigned live_pad_gain(LivePadLight *p, uint32_t now)
{
    /* Unsigned subtraction tolerates rollover. One unit is 16 ms. */
    unsigned age = (now - p->since) >> 4;
    if (p->strike) {
        /* Initial accent, a smaller second glint, then a soft held glow. */
        static const uint8_t shape[] = {32,32,31,27,23,21,23,27,29,27,24,21,19,18};
        unsigned value;
        if (age < sizeof shape) value = shape[age];
        else {
            unsigned phase = (age - sizeof shape) & 63U;
            value = 18U + ((phase < 32U ? phase : 63U - phase) >> 2);
        }
        return (p->strike * value + 16U) >> 5;
    }
    if (!p->tail) return 0;
    /* Keep a very short tap visible even if the LCD owns the bus. */
    if (age >= 16U) { p->tail = 0; return 0; }
    return (p->tail * (16U - age) + 8U) >> 4;
}

static inline void live_pad_hit(LivePadLight *p, unsigned velocity, uint32_t now)
{
    if (velocity) {
        if (velocity > 127) velocity = 127;
        p->tail = 0;
        p->strike = (uint8_t)(8U + ((velocity * 24U + 64U) >> 7));
    } else {
        if (!p->strike) return;
        p->tail = (uint8_t)live_pad_gain(p, now);
        p->strike = 0;
    }
    p->since = now;
}

static inline uint32_t live_pad_rgb(unsigned pad, unsigned extra)
{
    static const uint32_t color[8] = {
        0x0f0001, 0x0f0500, 0x0e0c00, 0x030f00,
        0x000d0f, 0x01040f, 0x08000f, 0x0f0009
    };
    uint32_t rgb = color[pad & 7U];
    if (!extra) return rgb;
    /* Separate packed red/blue from green before fixed-point scaling.
     * The small white glint only touches the strongest accents. */
    unsigned k = 16U + extra;
    uint32_t rb = (((rgb & 0xff00ffU) * k) >> 4) & 0xff00ffU;
    uint32_t g = (((rgb & 0x00ff00U) * k) >> 4) & 0x00ff00U;
    return (rb | g) + (extra > 20U ? (extra - 20U) >> 2 : 0U) * 0x010101U;
}
#endif
