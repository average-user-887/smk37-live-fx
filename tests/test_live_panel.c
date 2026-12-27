/* SPDX-License-Identifier: MIT */
#include "live_panel.h"
#include <assert.h>
#include <limits.h>
#include <stdio.h>
#ifdef NDEBUG
#error "Run with assertions enabled"
#endif

int main(void)
{
    for (unsigned p = 0; p < 128; ++p) {
        for (unsigned b = 0; b < 4; ++b) {
            assert(live_program(p,b,0) == p);
            assert(live_program(p,b,INT_MIN) == b*32);
            assert(live_program(p,b,INT_MAX) == b*32+31);
            for (int step = -127; step <= 127; ++step) {
                unsigned next = live_program(p,b,step);
                int slot = (int)(p % 32) + step;
                if (step) {
                    assert(next / 32 == b);
                    assert(next % 32 == (unsigned)(slot < 0 ? 0 : slot > 31 ? 31 : slot));
                }
            }
        }
    }
    assert(live_program(42,4,1) == 42);
    for (unsigned i = 0; i < LIVE_PARAMETER_COUNT; ++i) {
        assert(live_rebind(i,0) == i);
        assert(live_rebind(i,INT_MIN) == 0);
        assert(live_rebind(i,INT_MAX) == LIVE_PARAMETER_COUNT - 1);
    }
    live_daw_state s = {0};
    for (unsigned i = 0; i < 8; ++i) {
        assert(live_page_base(0,0,i) == 8);
        assert(live_page_base(1,0,i) == 0);
        assert(live_page_base(0,1,i) == (i < 4 ? 8U : 0U));
        assert(live_page_base(1,1,i) == (i < 4 ? 8U : 0U));
    }
    assert(live_cc_move(&s, 4, 0) < 0);
    for (unsigned i = 0; i < 4; ++i) {
        assert(live_cc_move(&s,i,128) < 0);
        assert(live_cc_move(&s,i,0) < 0);
        for (unsigned x = 1; x <= 127; ++x) {
            assert(live_cc_move(&s,i,x) == 20+(int)i);
            assert(live_cc_move(&s,i,x) < 0);
        }
    }
    s.seen = 0;
    assert(live_cc_move(&s,3,7) < 0);
    puts("PASS: A-D selection, all wire assignments and USB CC baselines");
    return 0;
}
