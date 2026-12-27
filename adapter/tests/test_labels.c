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
        live_labels_init();
        assert(!memcmp(live_text, live_expected, sizeof live_text));
    }
    puts("PASS: expanded LCD captions match every original byte on two starts");
    return 0;
}
