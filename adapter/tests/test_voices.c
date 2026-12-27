/* SPDX-License-Identifier: MIT
 * Host-only test. Pass -DFM1_HOST_TEST -I<OPEN>/app -I<OPEN>/app/synth
 * -I<OPEN>/sdk/include and link the replacement fm_factory.c alone.
 */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "fm_patch.h"

static const uint8_t expected[] = {
#include "factory_dx7.inc"
};

/* Capture all VMEM bytes at the boundary, before unpacking discards bits. */
static unsigned calls;
void groove_fm_unpack(uint8_t dst[156], const uint8_t src[128])
{
    memcpy(dst, src, 128);
    ++calls;
}

int main(void)
{
    if (sizeof expected != 128U * 128U) return 1;
    for (unsigned i = 0; i < 256; ++i) {
        uint8_t captured[156];
        unsigned program = (i * 73U) ^ 0x7fU;
        memset(captured, 0xee, sizeof captured);
        groove_fm_factory(captured, program);
        if (calls != i + 1U || memcmp(captured, expected + (program % 128U)*128U, 128)) {
            fprintf(stderr, "Factory data mismatch for program %u\n", program);
            return 1;
        }
    }
    puts("PASS: 128 original VMEM voices, all fields, two shuffled program passes");
    return 0;
}
