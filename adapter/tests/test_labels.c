/* SPDX-License-Identifier: MIT */
#include <assert.h>
#include <stdio.h>
#include <string.h>
#define LIVE_TEXT_TEST
#include "live_labels.h"

int main(void)
{
    assert(sizeof live_text == sizeof live_expected);
    for (unsigned pass = 0; pass < 2; ++pass) {
        memset(live_text, pass ? 0xff : 0x55, sizeof live_text);
        for (unsigned i = 0; i < sizeof live_names / sizeof *live_names; ++i)
            live_names[i] = NULL;
        live_labels_init();
        assert(!memcmp(live_text, live_expected, sizeof live_text));
        size_t pos = 0;
        for (unsigned i = 0; i < sizeof live_names / sizeof *live_names; ++i) {
            assert(pos < LIVE_NAMES_BYTES);
            assert(live_names[i] == live_text + pos);
            pos += strlen((const char *)live_expected + pos) + 1U;
        }
        assert(pos == LIVE_NAMES_BYTES);
    }
    puts("PASS: LCD captions and every menu pointer verified on two starts");
    return 0;
}
