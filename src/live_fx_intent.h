/* SPDX-License-Identifier: GPL-3.0-only
 * Original detached user-interface state contract; no M-VAVE code, audio DSP or device I/O.
 */
#ifndef SMK37_LIVE_FX_INTENT_H
#define SMK37_LIVE_FX_INTENT_H
#include <stdbool.h>
#include <stdint.h>
typedef enum { FX_PASS, FX_CONSUMED, FX_MODE_TOGGLED, FX_LATCH_RELEASE } fx_result;
typedef struct { uint8_t cutoff, drive, reverb, delay; bool overlay, latch_intent; } fx_panel;
void fx_init(fx_panel *p);
/* Adapter confirms isolated PATCH hold; never steals normal short/chord action. */
fx_result fx_patch_release(fx_panel *p, uint32_t held_ms, bool used_other_control, bool eligible_context);
/* Physical logical K1..K8, signed encoder delta; not a guessed MIDI CC. */
fx_result fx_turn(fx_panel *p, uint8_t logical_knob, int16_t delta);
/* Preserve global effect values across preset/patch changes, release latch. */
fx_result fx_patch_changed(fx_panel *p);
/* Panic, transport/source loss/overlay exit: release any adapter-owned held voices. */
fx_result fx_clear_latch(fx_panel *p);
#endif
