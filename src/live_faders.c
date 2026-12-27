/* SPDX-License-Identifier: MIT */
#include "live_faders.h"

unsigned live_position(unsigned current, unsigned maximum)
{
    if (!maximum || maximum > 127 || current > maximum) return 0;
    return (current * 127 + maximum / 2) / maximum;
}

int live_move(live_pickup *s, unsigned position, unsigned current, unsigned maximum)
{
    if (!maximum || maximum > 127 || position > 127 || current > maximum) {
        *s = (live_pickup){0};
        return 0;
    }
    const unsigned next = (position * maximum + 63) / 127;
    const unsigned target = live_position(current, maximum);
    const unsigned before = s->previous;
    const int first = !s->seen || current != s->expected;
    const int near = next == current || (position + 1 >= target && position <= target + 1);
    /* A knob change or a failed write invalidates the old crossing history. */
    if (first) s->caught = 0;
    if (near || (!first && ((before <= target && target <= position) ||
                            (before >= target && target >= position)))) s->caught = 1;
    s->seen = 1;
    s->previous = (uint8_t)position;
    s->expected = (uint8_t)current;
    if (first || !s->caught || before == position || next == current) return 0;
    s->expected = (uint8_t)next;
    return (int)next - (int)current;
}
