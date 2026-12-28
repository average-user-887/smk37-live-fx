/* SPDX-License-Identifier: MIT
 * Compile the target driver against register doubles. This checks data,
 * ordering, retry and cleanup, never an electrical pulse or a physical LED.
 */
#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include "live_pad_lights.h"
#include "live_pad_test.h"

#define BIT(n) (1U << (n))
static struct { volatile uint32_t CON, BAUD, BUF, ADR, CNT; } spi;
static struct { volatile uint32_t CON1; } map;
#define JL_IOMAP (&map)
#define JL_SPI1 (&spi)
enum { REST = (1U<<17) | (1U<<7), ACK = BIT(14) };
uint8_t live_led_step, live_light_mode;
static uint32_t now, fm1_lcd_timeouts;
static unsigned deselected, waits, sent, fenced, fail;
static int pending;
static uint32_t fm1_millis(void) { return now; }
static int fm1_screen_pending(void) { return pending; }
static void fm1_lcd_deselect(void)
{
    assert(!pending && map.CON1 == REST && spi.BAUD == 4);
    deselected++;
    spi.BUF = 0xff; /* previous LCD transfer ended high */
    spi.CON = 1;
    spi.CNT = 0;
    spi.ADR = 0;
    fenced = waits = 0;
}
static void fm1_device_fence(void)
{
    assert(waits == 0 && spi.CNT == 0 && spi.BAUD == 8);
    assert(map.CON1 == (REST | BIT(4)));
    fenced++;
}
static void fm1_lcd_wait(void);
#include "prepared_rgb.inc"

static void fm1_lcd_wait(void)
{
    assert(deselected && spi.CON == (1 | ACK));
    spi.CON = 1;
    ++waits;
    assert(waits == 1 && fenced == 1 && spi.BAUD == 8);
    assert(map.CON1 == (REST | BIT(4)));
    assert(spi.ADR == (uint32_t)(uintptr_t)rgb_buffer && spi.CNT == 640);
    ++sent;
    if (fail == waits) fm1_lcd_timeouts++;
}
static void service(void)
{
    smk37_rgb_service();
    assert(map.CON1 == REST && spi.BAUD == 4);
}
static uint32_t decoded(unsigned slot)
{
    uint8_t bytes[3]={0};
    for (unsigned j=0;j<24;++j) {
        uint8_t value=rgb_buffer[256+slot*24+j];
        assert(value == 0xc0 || value == 0xf0);
        bytes[j/8]=(uint8_t)(2U * bytes[j/8] + (value == 0xf0));
    }
    return ((unsigned)bytes[1] << 16) | ((unsigned)bytes[0] << 8) | bytes[2];
}
static void verify(const uint32_t expected[16])
{
    static const unsigned wire[]={0,8,9,10,11,12,13,14,15,7,6,5,4,3,2,1};
    for(unsigned i=0;i<256;i++) assert(!rgb_buffer[i]);
    for(unsigned k=0;k<16;k++) assert(decoded(k)==expected[wire[k]]);
}
int main(void)
{
    (void)led_modes;
    map.CON1 = REST;
    spi.BAUD = 4;
    uint32_t expected[16]={0};
    for(unsigned i=0;i<16;++i) smk37_rgb_set(i,0);
    pending=1;service();pending=-2;service();
    assert(!deselected && rgb_dirty);
    pending=0;fail=1;service();
    assert(waits==1 && sent==1 && rgb_dirty);
    fail=0;service();
    assert(waits==1 && sent==2 && !rgb_dirty);
    verify(expected);
    smk37_rgb_set(0,0);
    service();
    assert(sent==2);
    for(unsigned c=0;c<256;c++) {
        for(unsigned i=0;i<16;++i) {
            expected[i]=(c<<16)|(((17*i+c)&255U)<<8)|((31*i+5*c)&255U);
            smk37_rgb_set(i,expected[i]);
        }
        service(); verify(expected);
    }
    /* A large sequence of independent reference packets exercises all
     * nibble values and partial updates in physical wire order. */
    uint32_t seed=1;
    for(unsigned i=0;i<16384;++i) {
        seed=1664525U*seed+1013904223U;
        unsigned pad=seed>>28;
        expected[pad]=seed&0xffffffU;
        smk37_rgb_set(pad,expected[pad]);
        service(); verify(expected);
    }
    /* The low end of the RC3 integer envelope includes black. Keep
     * per-row black separate from a reset/timing failure on the wire. */
    unsigned black[2]={0};
    for(unsigned t=0;t<38400;t++) {
        for(unsigned i=0;i<16;++i) {
            uint32_t hue;
            expected[i]=live_background(PAD_SPLIT,i,t,&hue);
            smk37_rgb_set(i,expected[i]);
        }
        for(unsigned i=0;i<16;++i)assert(expected[i]==expected[i&8U]);
        for(unsigned row=0;row<2;++row)black[row]+=expected[row*8U]==0;
        assert(expected[0] || expected[8]);
        if(t%4800U==4799U) {
            assert(black[0]==695 && black[1]==695);
            black[0]=black[1]=0;
        }
        service(); verify(expected);
    }
    puts("PASS 695 black ticks per 4.8 s per row, no shared blackout in Split Rows");
    for(unsigned phase=24;phase<28;phase++) {
        live_led_step=(uint8_t)(phase|LED_REMOTE);
        for(unsigned i=0;i<16;++i) {
            expected[i]=((i>=8)==(phase>=26)) ? 14U+(phase&1U) : 0U;
            assert(live_led_pixel(live_led_step,i)==expected[i]);
            smk37_rgb_set(i,expected[i]);
        }
        service();verify(expected);
        unsigned prior=sent;
        now+=32; service(); assert(sent==prior+1);
        now+=31; service(); assert(sent==prior+1);
        now+=1; service(); assert(sent==prior+2);
        verify(expected);
    }
    live_led_step=LED_HOLD|LED_BITS;
    unsigned prior=sent;
    now+=1000;service();assert(prior==sent);
    now=UINT32_MAX-1;live_led_step=LED_BITS;service();
    now+=32;service();assert(sent==prior+2);
    puts("PASS SPI1 256-byte reset, LCD deferral, timeout recovery, GRB order and 38,400 Split Rows ticks");
    return 0;
}
