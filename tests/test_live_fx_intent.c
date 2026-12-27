/* SPDX-License-Identifier: GPL-3.0-only */
#include "live_fx_intent.h"
#include <assert.h>
#include <limits.h>
#include <stdio.h>
int main(void){
    fx_panel x;fx_init(&x);assert(x.cutoff==127&&x.drive==0&&x.reverb==0&&x.delay==0&&!x.overlay&&!x.latch_intent);
    assert(fx_turn(&x,1,-9)==FX_PASS&&x.cutoff==127);
    assert(fx_patch_release(&x,599,false,true)==FX_PASS&&!x.overlay);
    assert(fx_patch_release(&x,600,true,true)==FX_PASS&&!x.overlay);
    assert(fx_patch_release(&x,600,false,false)==FX_PASS&&!x.overlay);
    assert(fx_patch_release(&x,600,false,true)==FX_MODE_TOGGLED&&x.overlay);
    assert(fx_turn(&x,1,-20)==FX_CONSUMED&&x.cutoff==107);
    assert(fx_turn(&x,2,31)==FX_CONSUMED&&x.drive==31);
    assert(fx_turn(&x,3,44)==FX_CONSUMED&&x.reverb==44);
    assert(fx_turn(&x,4,50)==FX_CONSUMED&&x.delay==50);
    assert(fx_turn(&x,6,9)==FX_PASS&&fx_turn(&x,0,9)==FX_PASS);
    assert(fx_turn(&x,1,INT16_MIN)==FX_CONSUMED&&x.cutoff==0);
    assert(fx_turn(&x,1,INT16_MAX)==FX_CONSUMED&&x.cutoff==127);
    assert(fx_turn(&x,2,0)==FX_CONSUMED&&x.drive==31);
    assert(fx_turn(&x,5,1)==FX_CONSUMED&&x.latch_intent);
    assert(fx_turn(&x,5,-1)==FX_LATCH_RELEASE&&!x.latch_intent);
    assert(fx_turn(&x,5,-1)==FX_CONSUMED&&!x.latch_intent);
    assert(fx_turn(&x,5,1)==FX_CONSUMED&&x.latch_intent);
    assert(fx_patch_changed(&x)==FX_LATCH_RELEASE&&!x.latch_intent&&x.overlay);
    assert(x.cutoff==127&&x.drive==31&&x.reverb==44&&x.delay==50);
    assert(fx_turn(&x,5,1)==FX_CONSUMED&&x.latch_intent);
    assert(fx_patch_release(&x,800,false,true)==FX_LATCH_RELEASE&&!x.overlay&&!x.latch_intent);
    assert(fx_clear_latch(&x)==FX_PASS);
    assert(fx_patch_release(&x,700,false,true)==FX_MODE_TOGGLED&&x.overlay&&x.drive==31);
    assert(fx_turn(&x,5,1)==FX_CONSUMED&&fx_clear_latch(&x)==FX_LATCH_RELEASE&&!x.latch_intent);
    puts("PASS 25 detached UI intent assertions: safe opt-in overlay, knob isolation, saturating bounds, latch-off intent, global FX persist. No audio/hardware/firmware.");return 0;
}
