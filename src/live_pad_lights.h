/* SPDX-License-Identifier: MIT
 * SMK-37 Pro performance lighting. Input is a physical strike, independent
 * of note routing, pressure, sample availability and sustain.
 */
#ifndef LIVE_PAD_LIGHTS_H
#define LIVE_PAD_LIGHTS_H
#include <stdint.h>

typedef struct {
    uint32_t since, color; /* locked hue, then release color. Zero selects D1. */
    uint8_t strike, tail;
} LivePadLight;

/* Original D1. Logical left-to-right columns, repeated on both rows. Board order and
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

/* RC3 settings use fixed ordinal values in the panel preference record. */
enum { PAD_SPLIT, PAD_TOGETHER, PAD_RAINBOW, PAD_ORIGINAL };
typedef struct {
    uint32_t now, phase;
} LivePadFrame;

static inline void live_pad_clock(LivePadFrame *f, uint32_t now)
{
    /* One frame clock for both rows. Unsigned subtraction tolerates rollover. */
    f->phase = (f->phase + (now - f->now) % 38400U) % 38400U;
    f->now = now;
}

static inline uint32_t live_pad_mix(uint32_t a, uint32_t b, unsigned q)
{
    uint32_t rgb = 0;
    for (unsigned i = 0; i < 24; i += 8) {
        unsigned v = ((a >> i) & 255U) * (256U - q) + ((b >> i) & 255U) * q;
        rgb |= ((v + 128U) >> 8) << i;
    }
    return rgb;
}
static inline unsigned live_ease(unsigned q)
{
    return (q * q * (768U - 2U * q) + 32768U) >> 16;
}

/* Return the background and the hue to use if this pad is struck. */
static inline uint32_t live_background(unsigned mode, unsigned pad,
                                       unsigned phase, uint32_t *hue)
{
    if (mode >= PAD_RAINBOW) {
        uint32_t c = live_pad_rgb(pad, 0);
        *hue = (pad & 7U) == 2 ? 0xffdb00 : c * 17U;
        return c;
    }
    static const uint32_t palette[] = {
        0x00e2ff,0xa646ff,0xff6309,0x14ff98,
        0xff236c,0x2860ff,0xffb512,0x624bff
    };
    unsigned p = phase + 1200U + (mode == PAD_SPLIT && pad >= 8 ? 21600U : 0U);
    *hue = palette[(p / 4800U) & 7U];
    p %= 4800U;
    if (p > 2400U) p = 4800U - p;
    /* 96 ms dark at either end. Smooth cubic approximation to the audition.
     * The sweep is 0..255, scaled down to the established idle drive cap. */
    unsigned pwm = p <= 96U ? 0U : (live_ease((p - 96U) / 9U) * 255U + 128U) >> 8;
    return live_pad_mix(0, *hue, (pwm * 15U + 127U) / 255U);
}

static inline uint32_t live_single_glow(const LivePadLight *p, uint32_t now)
{
    unsigned v = p->strike;
    uint32_t age = now - p->since;
    unsigned q = age <= 48U ? 256U : age >= 240U ? 0U :
        256U - live_ease((age - 48U) * 4U / 3U);
    unsigned peak = 20U + (28U * v + 63U) / 127U;
    unsigned hold = 16U + (14U * v + 63U) / 127U;
    unsigned level = hold + (((peak - hold) * q + 128U) >> 8);
    unsigned white = (level * ((v * v * q) >> 15) + 128U) >> 8;
    return live_pad_mix(0, p->color, level - white) + 0x010101U * white;
}

static inline void live_light_event(LivePadLight *p, unsigned mode, unsigned pad,
                                    unsigned velocity, const LivePadFrame *frame)
{
    if (velocity) {
        p->color = 0;
        if (mode != PAD_ORIGINAL) {
            live_background(mode, pad, frame->phase, &p->color);
            p->strike = (uint8_t)(velocity > 127 ? 127 : velocity);
            p->since = frame->now;
            p->tail = 0;
            return;
        }
    } else if (p->color) {
        if (p->strike) {
            p->color = live_single_glow(p, frame->now);
            p->since = frame->now;
            p->strike = 0;
            p->tail = 1;
        }
        return;
    }
    live_pad_hit(p, velocity, frame->now);
}

static inline uint32_t live_light_pixel(LivePadLight *p, unsigned mode, unsigned pad,
                                        const LivePadFrame *frame)
{
    if (p->strike || p->tail) {
        if (!p->color) {
            unsigned gain = live_pad_gain(p, frame->now);
            if (gain) return live_pad_rgb(pad, gain);
        } else if (p->strike) return live_single_glow(p, frame->now);
    }
    uint32_t hue;
    uint32_t idle = live_background(mode, pad, frame->phase, &hue);
    if (p->color && p->tail) {
        unsigned since = frame->now - p->since;
        if (since < 288U) return live_pad_mix(p->color, idle, live_ease((since * 8U) / 9U));
        p->tail = 0;
    }
    return idle;
}
#endif
