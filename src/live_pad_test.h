/* SPDX-License-Identifier: MIT
 * SMK-37 Pro D1 and RC4. No I/O. Called from the control task, never the audio ISR.
 * Phase zero belongs to the normal player. A latched selection uses bit 5.
 */
#ifndef LIVE_PAD_TEST_H
#define LIVE_PAD_TEST_H
#include <stdint.h>

enum {
    LED_WHITE = 1, LED_RED, LED_GREEN, LED_BLUE, LED_YELLOW, LED_DARK,
    LED_FIRST, LED_LAST = LED_FIRST + 15, LED_BITS = 24,
    LED_GLOW = 28, LED_TRACKS, LED_ROWS, LED_HOLD = 32, LED_REMOTE = 64
};
extern uint8_t live_led_step, live_light_mode;

/* Tick once per scan so that no two pixels in one frame see different
 * phases. Unsigned subtraction tolerates the 32-bit millisecond wrap. */
static inline uint8_t live_led_auto(uint32_t now, uint32_t start)
{
    return (uint8_t)(LED_WHITE + (((now - start) >> 10) % LED_LAST));
}

/* The original 22-step D1 cycle stays intact. The optional blue parity
 * probe changes one blue bit at each edge, then exchanges the two rows.
 * The USB-only bench is a RAM session. A lost host cannot strand the panel. */
static inline uint8_t live_led_tick(unsigned step, uint32_t now, uint32_t start)
{
    uint32_t elapsed = now - start;
    unsigned phase = step & (LED_HOLD - 1);
    if ((step & LED_REMOTE) && elapsed >= (phase >= LED_BITS ? 50000U : 180000U)) return 0;
    if ((step & LED_HOLD) || phase >= LED_GLOW) return (uint8_t)step;
    return (uint8_t)((step & LED_REMOTE) | (phase >= LED_BITS ?
        LED_BITS + ((elapsed >> 11) & 3U) : live_led_auto(now, start)));
}

static inline uint8_t live_led_turn(unsigned step, int direction)
{
    unsigned n = step & (LED_HOLD - 1);
    if (n >= LED_BITS) return (uint8_t)(LED_HOLD | LED_BITS | ((n + direction) & 3U));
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
    if (phase >= LED_BITS) return (pad >> 3) == ((phase >> 1) & 1U) ?
        14U + (phase & 1U) : 0;
    if (phase < LED_FIRST) return fields[phase];
    return phase == LED_FIRST + pad ? 0x101010 : 0;
}
#endif
