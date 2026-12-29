/* SPDX-License-Identifier: MIT */
#ifndef SMK37_LIVE_FADERS_H
#define SMK37_LIVE_FADERS_H
#include <stdint.h>
#include <stddef.h>

enum live_page { LIVE_MIXER, LIVE_QUICK, LIVE_SENDS, LIVE_PLAY, LIVE_AUX, LIVE_MENU };
typedef struct {
    uint8_t seen, caught, previous, expected;
} live_pickup;

/* One independent state per physical fader. Clear it on owner changes.
 * Returns a signed change in native units. A first sample never edits. */
int live_move(live_pickup *state, unsigned position, unsigned current, unsigned maximum);
unsigned live_position(unsigned current, unsigned maximum);
unsigned smk37_live_page(void);
int smk37_patch_home(void);
void live_begin_scan(void);
/* RAM-only, modulo 256. Physical play requests, SDK-accepted BLE attacks,
 * SDK-rejected attacks and the current output gate, low byte first. */
extern uint8_t live_play_hits;
unsigned live_ble_meter(void);
unsigned live_port_gate(unsigned port);
unsigned live_ready_mask(void);
unsigned live_ble_input_serial(void);
int live_daw_ready(void);
void live_program_edit(unsigned track, int steps);
void live_retire_routes(uint32_t mask);
/* The panel passes a zeroed route set on attack and the remaining set on
 * release. Other local messages leave the optional pointer null. */
int live_midi_local(const uint8_t *m, size_t n, uint32_t *routes);
const char *live_target_label(unsigned index);
const char *live_keys(void);
extern unsigned live_chord_size;
unsigned live_hold(unsigned *elapsed);
enum { LIVE_HELP_PAGES = 11 };
extern unsigned live_latched, live_daw, live_sound, live_single;
/* 1..4 select a group of four binding slots in FX. Zero means play. */
extern unsigned live_map;
extern uint8_t live_light_mode, live_guide, live_pad_id, live_pad_velocity, live_pad_note, live_pad_track;
unsigned live_pad_pitch(unsigned track, unsigned id);
extern int8_t live_key_shift;
void live_daw_send(unsigned track, unsigned cc, unsigned value);
unsigned live_binding(unsigned slot);
struct groove_view;
int live_read_value(unsigned field, unsigned t, const struct groove_view *v, const uint8_t *voice);
int live_profile(const uint8_t *input, unsigned n, uint8_t *out, unsigned *length);
#endif
