/* SPDX-License-Identifier: MIT
 * SMK-37 Pro D1. No I/O. Called from the control task, never the audio ISR.
 * Phase zero belongs to the normal player. A latched selection uses bit 5.
 */
#ifndef LIVE_PAD_TEST_H
#define LIVE_PAD_TEST_H
#include <stdint.h>

enum {
    LED_WHITE = 1, LED_RED, LED_GREEN, LED_BLUE, LED_YELLOW, LED_DARK,
    LED_FIRST, LED_LAST = LED_FIRST + 15, LED_HOLD = 32
};
extern uint8_t live_led_step, live_light_mode;

/* Tick once per scan so that no two pixels in one frame see different
 * phases. Unsigned subtraction tolerates the 32-bit millisecond wrap. */
static inline uint8_t live_led_auto(uint32_t now, uint32_t start)
{
    return (uint8_t)(LED_WHITE + (((now - start) >> 10) % LED_LAST));
}

static inline uint8_t live_led_turn(unsigned step, int direction)
{
    unsigned n = step & (LED_HOLD - 1);
    if (direction > 0) n = n == LED_LAST ? LED_WHITE : n + 1;
    if (direction < 0) n = n == LED_WHITE ? LED_LAST : n - 1;
    return (uint8_t)(n | LED_HOLD);
}

static inline uint32_t live_led_pixel(unsigned step, unsigned pad)
{
    /* A white field stays below the RC2 rainbow's summed channel values.
     * Yellow repeats the actual spectrum color at the third column. */
    static const uint32_t fields[] = {
        0, 0x070707, 0x0f0000, 0x000f00, 0x00000f, 0x0e0c00, 0
    };
    unsigned phase = step & (LED_HOLD - 1);
    if (phase < LED_FIRST) return fields[phase];
    return phase == LED_FIRST + pad ? 0x101010 : 0;
}
#endif
