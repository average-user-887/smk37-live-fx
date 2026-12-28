/* SPDX-License-Identifier: MIT
 * Portable Live FX controls. No platform, MIDI driver, engine or display dependencies.
 */
#ifndef SMK37_LIVE_PANEL_H
#define SMK37_LIVE_PANEL_H
#include <stdint.h>

/* Restored on every cold boot. This is linear engine gain, not SPL. */
#define LIVE_BOOT_VOLUME 16U
#define LIVE_VOLUME_ADC(v) (((v) * 1023U + 63U) / 127U)

enum live_control_id {
    LIVE_ALGORITHM, LIVE_FEEDBACK, LIVE_TRANSPOSE, LIVE_LEVEL,
    LIVE_REVERB, LIVE_DELAY, LIVE_RETURN, LIVE_REVERB_TIME, LIVE_DELAY_FEEDBACK,
    LIVE_LFO_SPEED, LIVE_LFO_DELAY, LIVE_PITCH_DEPTH, LIVE_AMP_DEPTH,
    LIVE_OP1, LIVE_OP2, LIVE_OP3, LIVE_OP4, LIVE_OP5, LIVE_OP6,
    LIVE_CUTOFF, LIVE_DRIVE, LIVE_MONO, LIVE_PARAMETER_COUNT
};

/* OCT buttons move by a semitone only while KNOB BANK owns the gesture.
 * Pressing both resets the offset. Neither action retunes a held note. */
static inline int live_key_step(int current, unsigned up, unsigned both)
{
    if (both) return 0;
    int next = current + (up ? 1 : -1);
    return next < -12 ? -12 : next > 12 ? 12 : next;
}

/* Return the destination in the 128-slot library, never wrap a bank.
 * A signed encoder step changes the same ordinal in the requested bank. */
static inline unsigned live_program(unsigned current, unsigned bank, int delta)
{
    if (current >= 128 || bank >= 4 || !delta) return current;
    int slot = (int)(current & 31U);
    if (delta < -slot) slot = 0;
    else if (delta > 31 - slot) slot = 31;
    else slot += delta;
    return bank * 32U + (unsigned)slot;
}

/* A PATCH layer pairs the FX faders with the Quick parameters. */
static inline unsigned live_page_base(unsigned quick, unsigned latched, unsigned slot)
{
    return (latched ? slot >= 4 : quick != 0) ? 0U : 8U;
}

static inline unsigned live_rebind(unsigned field, int steps)
{
    if (field >= LIVE_PARAMETER_COUNT) return field;
    if (steps < -(int)field) return 0;
    if (steps >= LIVE_PARAMETER_COUNT - (int)field) return LIVE_PARAMETER_COUNT - 1;
    return (unsigned)((int)field + steps);
}

/* DAW mode never edits the synth. The first report establishes a baseline.
 * Independent validity for each fader avoids turning a switch into a send. */
typedef struct { uint8_t seen, position[4]; } live_daw_state;

static inline int live_cc_move(live_daw_state *d, unsigned id, unsigned value)
{
    if (id > 3 || value > 127) return -1;
    unsigned valid = d->seen & (1U << id);
    unsigned old = d->position[id];
    d->seen |= (uint8_t)(1U << id);
    d->position[id] = (uint8_t)value;
    return valid && old != value ? (int)id + 20 : -1;
}
#endif
