/* SPDX-License-Identifier: MIT */
#include "live_faders.h"
#include <assert.h>
#include <stdio.h>

static void sweep(unsigned max)
{
    for (unsigned target = 0; target <= max; ++target) {
        const unsigned p = live_position(target, max);
        assert(p <= 127 && (p * max + 63) / 127 == target);
        for (unsigned first = 0; first <= 127; ++first) {
            live_pickup s = {0};
            assert(live_move(&s, first, target, max) == 0);
            assert(live_move(&s, first, target, max) == 0);
            assert(live_move(&s, p, target, max) == 0);
            assert(s.caught);
            int current = (int)target;
            for (int i = 127; i >= 0; --i) {
                current += live_move(&s, (unsigned)i, (unsigned)current, max);
                assert(current == (int)((i * max + 63) / 127));
            }
        }
    }
}

int main(void)
{
    live_pickup a = {0}, b = {0};
    sweep(31); sweep(7); sweep(48); sweep(15); sweep(127);
    assert(!live_move(&a, 8, 63, 127));
    assert(!live_move(&a, 54, 63, 127) && !a.caught);
    assert(live_move(&a, 77, 63, 127) == 14 && a.caught);
    assert(!live_move(&b, 127, 3, 7) && !b.caught);
    assert(!live_move(&a, 80, 19, 127) && !a.caught);
    assert(!live_move(&a, 60, 19, 127));
    assert(live_move(&a, 9, 19, 127) == -10);
    assert(live_move(&b, 0, 3, 7) == -3);
    assert(!live_move(&a, 128, 9, 127) && !a.seen);
    assert(!live_move(&a, 50, 8, 7) && !a.seen);
    assert(!live_move(&a, 40, 0, 0) && !a.seen);
    assert(!live_move(&a, 40, 0, 128) && !a.seen);
    assert(!live_move(&a, 65, 64, 127) && a.caught);
    assert(live_move(&a, 127, 64, 127) == 63);
    puts("PASS: pickup, quantization, changed targets and invalid values");
    return 0;
}
