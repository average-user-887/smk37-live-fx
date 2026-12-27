/* SPDX-License-Identifier: GPL-3.0-only */
#include "live_fx_probe.h"
#include <limits.h>
void fx_probe_init(fx_probe *p, unsigned patch_id) {
    *p=(fx_probe){0};
    fx_init(&p->intent);
    p->configured=patch_id<18U;
    p->patch_id=p->configured?(uint8_t)patch_id:255U;
}
void fx_probe_cancel(fx_probe *p) {
    p->pending=p->used=false;
    p->intent.overlay=false;
    (void)fx_clear_latch(&p->intent);
}
void fx_probe_observe(fx_probe *p,unsigned kind,unsigned id,
                      int value,uint32_t now,bool eligible) {
    if(p->observed!=UINT32_MAX)++p->observed;
    if(!p->configured)return;
    if(!eligible) {fx_probe_cancel(p);return;}
    if(kind==FX_RAW_BUTTON && id==p->patch_id) {
        if(value) {
            if(!p->pending) {p->pending=true;p->used=false;p->press_ms=now;}
        } else if(p->pending) {
            (void)fx_patch_release(&p->intent,now-p->press_ms,p->used,eligible);
            p->pending=p->used=false;
        }
        return;
    }
    /* Conservative observer: any other event during hold disqualifies it,
       including release, peripheral events and encoder movement. */
    if(p->pending) {p->used=true;return;}
    if(kind==FX_RAW_ENCODER && id<5U && value>=INT16_MIN && value<=INT16_MAX)
        (void)fx_turn(&p->intent,(uint8_t)(id+1U),(int16_t)value);
}
