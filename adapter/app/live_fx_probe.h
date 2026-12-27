/* SPDX-License-Identifier: GPL-3.0-only */
#ifndef SMK37_LIVE_FX_PROBE_H
#define SMK37_LIVE_FX_PROBE_H
#include "live_fx_intent.h"
/* CPU-side observer; raw kinds match official smk37_controls.h. No ownership
 * transfer or event suppression. Explicit verified physical PATCH ID required. */
enum { FX_RAW_BUTTON=0, FX_RAW_KEY=1, FX_RAW_PRESSURE=2, FX_RAW_PAD=3,
       FX_RAW_ENCODER=4, FX_RAW_COMBINATION=5, FX_RAW_PEDAL=6, FX_RAW_FADER=7 };
typedef struct {
    fx_panel intent;
    uint32_t press_ms;
    uint32_t observed;
    uint8_t patch_id;
    bool configured, pending, used;
} fx_probe;
void fx_probe_init(fx_probe *p, unsigned confirmed_patch_id);
void fx_probe_cancel(fx_probe *p);
void fx_probe_observe(fx_probe *p, unsigned kind, unsigned id,
                      int value, uint32_t now, bool eligible);
#endif
