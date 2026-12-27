/* SPDX-License-Identifier: GPL-3.0-only */
#include "live_fx_probe.h"
#include <assert.h>
#include <stdio.h>
#define EVENT(kind,id,value,ms,elig) fx_probe_observe(&p,kind,id,value,ms,elig)
int main(void){
    fx_probe p;fx_probe_init(&p,255);
    EVENT(FX_RAW_BUTTON,2,1,0,true);EVENT(FX_RAW_BUTTON,2,0,700,true);
    assert(!p.configured&&!p.intent.overlay&&p.observed==2);
    /* 6 is an arbitrary synthetic routing witness, NOT a hardware PATCH ID. */
    fx_probe_init(&p,6);
    EVENT(FX_RAW_BUTTON,6,1,100,true);EVENT(FX_RAW_BUTTON,6,0,699,true);
    assert(!p.intent.overlay);
    EVENT(FX_RAW_BUTTON,6,1,1000,true);EVENT(FX_RAW_BUTTON,6,1,1200,true);
    EVENT(FX_RAW_BUTTON,6,0,1600,true);assert(p.intent.overlay);
    EVENT(FX_RAW_ENCODER,0,-12,1700,true);assert(p.intent.cutoff==115);
    EVENT(FX_RAW_ENCODER,1,22,1710,true);assert(p.intent.drive==22);
    EVENT(FX_RAW_ENCODER,2,33,1720,true);assert(p.intent.reverb==33);
    EVENT(FX_RAW_ENCODER,3,44,1730,true);assert(p.intent.delay==44);
    EVENT(FX_RAW_ENCODER,4,1,1740,true);assert(p.intent.latch_intent);
    EVENT(FX_RAW_ENCODER,5,99,1750,true);EVENT(FX_RAW_ENCODER,7,99,1750,true);
    assert(p.intent.cutoff==115&&p.intent.drive==22&&p.intent.reverb==33&&p.intent.delay==44);
    EVENT(FX_RAW_BUTTON,6,1,2000,true);EVENT(FX_RAW_BUTTON,8,1,2200,true);
    EVENT(FX_RAW_BUTTON,8,0,2300,true);EVENT(FX_RAW_BUTTON,6,0,2600,true);
    assert(p.intent.overlay&&p.intent.latch_intent);
    EVENT(FX_RAW_BUTTON,6,1,3000,true);EVENT(FX_RAW_KEY,0,0,3100,true);
    EVENT(FX_RAW_BUTTON,6,0,3600,true);assert(p.intent.overlay);
    EVENT(FX_RAW_BUTTON,6,1,4000,true);EVENT(FX_RAW_ENCODER,0,10,4100,true);
    EVENT(FX_RAW_BUTTON,6,0,4600,true);assert(p.intent.overlay&&p.intent.cutoff==115);
    EVENT(FX_RAW_BUTTON,6,1,5000,true);EVENT(FX_RAW_BUTTON,6,0,5600,false);
    assert(!p.intent.overlay&&!p.intent.latch_intent&&!p.pending);
    EVENT(FX_RAW_BUTTON,6,0,5700,true);assert(!p.intent.overlay);
    EVENT(FX_RAW_BUTTON,6,1,UINT32_MAX-299U,true);
    EVENT(FX_RAW_BUTTON,6,0,300,true);assert(p.intent.overlay);
    EVENT(FX_RAW_ENCODER,4,1,310,true);fx_probe_cancel(&p);
    assert(!p.intent.overlay&&!p.intent.latch_intent&&!p.pending&&p.intent.reverb==33);
    EVENT(FX_RAW_BUTTON,6,1,500,true);fx_probe_cancel(&p);EVENT(FX_RAW_BUTTON,6,0,1200,true);
    assert(!p.intent.overlay);
    puts("PASS 17 detached raw observer assertions (synthetic ID only; no event consumption or hardware).");
    return 0;
}
