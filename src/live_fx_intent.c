/* SPDX-License-Identifier: GPL-3.0-only */
#include "live_fx_intent.h"
static uint8_t bounded(uint8_t v, int16_t delta) {
    int32_t n=(int32_t)v+(int32_t)delta;
    return n<0?0:n>127?127:(uint8_t)n;
}
void fx_init(fx_panel *p){*p=(fx_panel){127,0,0,0,false,false};}
fx_result fx_clear_latch(fx_panel *p){if(!p->latch_intent)return FX_PASS;p->latch_intent=false;return FX_LATCH_RELEASE;}
fx_result fx_patch_changed(fx_panel *p){return fx_clear_latch(p);}
fx_result fx_patch_release(fx_panel *p,uint32_t held_ms,bool used_other_control,bool eligible_context){
    if(!eligible_context||used_other_control||held_ms<600U)return FX_PASS;
    p->overlay=!p->overlay;
    if(!p->overlay&&fx_clear_latch(p)==FX_LATCH_RELEASE)return FX_LATCH_RELEASE;
    return FX_MODE_TOGGLED;
}
fx_result fx_turn(fx_panel *p,uint8_t knob,int16_t delta){
    if(!p->overlay||knob<1||knob>5)return FX_PASS;
    if(!delta)return FX_CONSUMED;
    switch(knob){
        case 1:p->cutoff=bounded(p->cutoff,delta);break;
        case 2:p->drive=bounded(p->drive,delta);break;
        case 3:p->reverb=bounded(p->reverb,delta);break;
        case 4:p->delay=bounded(p->delay,delta);break;
        case 5:if(delta>0)p->latch_intent=true;else if(fx_clear_latch(p)==FX_LATCH_RELEASE)return FX_LATCH_RELEASE;break;
    }
    return FX_CONSUMED;
}
