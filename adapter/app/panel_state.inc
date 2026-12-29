/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * SMK-37 Pro panel, Live FX RC6E. Rewritten 2026-12-28.
 * Includes OPEN's engine adapters, font and FM operator routing diagrams.
 * The numbered screen IDs are retained for the host ABI only. */
#include "instrument.h"
#include "fm_patch.h"
#include "version.h"
#include "fm1_engine_control.h"
#include "smk37_controls.h"
#include "live_faders.h"
#include "wheel.h"
#include <string.h>
#include "live_labels.h"
/* RGB565. The physical RGB pad engine has its own independent palette. */
enum {
    BACK = 0x0841, PANEL = 0x2966, RULE = 0x39c8,
    TEXT = 0xff9a, DIM = 0xb596, ACCENT = 0xfd64, ALERT = 0xfa49
};
/* Printable ASCII, five columns per glyph, bit 0 at the top.
 * The instrument draws lowercase with the same capital glyph. */
static const uint8_t font[69][5] = {
    {0x00, 0x00, 0x00, 0x00, 0x00}, /* U+0020 */
    {0x00, 0x00, 0x5f, 0x00, 0x00}, /* U+0021 */
    {0x00, 0x07, 0x00, 0x07, 0x00}, /* U+0022 */
    {0x14, 0x7f, 0x14, 0x7f, 0x14}, /* U+0023 */
    {0x24, 0x2a, 0x7f, 0x2a, 0x12}, /* U+0024 */
    {0x63, 0x13, 0x08, 0x64, 0x63}, /* U+0025 */
    {0x36, 0x49, 0x55, 0x22, 0x50}, /* U+0026 */
    {0x00, 0x05, 0x03, 0x00, 0x00}, /* U+0027 */
    {0x00, 0x1c, 0x22, 0x41, 0x00}, /* U+0028 */
    {0x00, 0x41, 0x22, 0x1c, 0x00}, /* U+0029 */
    {0x14, 0x08, 0x3e, 0x08, 0x14}, /* U+002A */
    {0x08, 0x08, 0x3e, 0x08, 0x08}, /* U+002B */
    {0x00, 0x50, 0x30, 0x00, 0x00}, /* U+002C */
    {0x08, 0x08, 0x08, 0x08, 0x08}, /* U+002D */
    {0x00, 0x60, 0x60, 0x00, 0x00}, /* U+002E */
    {0x60, 0x18, 0x06, 0x01, 0x00}, /* U+002F */
    {0x3e, 0x51, 0x49, 0x45, 0x3e}, /* U+0030 */
    {0x00, 0x42, 0x7f, 0x40, 0x00}, /* U+0031 */
    {0x42, 0x61, 0x51, 0x49, 0x46}, /* U+0032 */
    {0x21, 0x41, 0x45, 0x4b, 0x31}, /* U+0033 */
    {0x18, 0x14, 0x12, 0x7f, 0x10}, /* U+0034 */
    {0x27, 0x45, 0x45, 0x45, 0x39}, /* U+0035 */
    {0x3c, 0x4a, 0x49, 0x49, 0x30}, /* U+0036 */
    {0x01, 0x71, 0x09, 0x05, 0x03}, /* U+0037 */
    {0x36, 0x49, 0x49, 0x49, 0x36}, /* U+0038 */
    {0x06, 0x49, 0x49, 0x29, 0x1e}, /* U+0039 */
    {0x00, 0x36, 0x36, 0x00, 0x00}, /* U+003A */
    {0x00, 0x56, 0x36, 0x00, 0x00}, /* U+003B */
    {0x08, 0x14, 0x22, 0x41, 0x00}, /* U+003C */
    {0x14, 0x14, 0x14, 0x14, 0x14}, /* U+003D */
    {0x41, 0x22, 0x14, 0x08, 0x00}, /* U+003E */
    {0x02, 0x01, 0x51, 0x09, 0x06}, /* U+003F */
    {0x32, 0x49, 0x79, 0x41, 0x3e}, /* U+0040 */
    {0x7e, 0x11, 0x11, 0x11, 0x7e}, /* U+0041 */
    {0x7f, 0x49, 0x49, 0x49, 0x36}, /* U+0042 */
    {0x3e, 0x41, 0x41, 0x41, 0x22}, /* U+0043 */
    {0x7f, 0x41, 0x41, 0x22, 0x1c}, /* U+0044 */
    {0x7f, 0x49, 0x49, 0x49, 0x41}, /* U+0045 */
    {0x7f, 0x09, 0x09, 0x09, 0x01}, /* U+0046 */
    {0x3e, 0x41, 0x49, 0x49, 0x7a}, /* U+0047 */
    {0x7f, 0x08, 0x08, 0x08, 0x7f}, /* U+0048 */
    {0x00, 0x41, 0x7f, 0x41, 0x00}, /* U+0049 */
    {0x20, 0x40, 0x41, 0x3f, 0x01}, /* U+004A */
    {0x7f, 0x08, 0x14, 0x22, 0x41}, /* U+004B */
    {0x7f, 0x40, 0x40, 0x40, 0x40}, /* U+004C */
    {0x7f, 0x02, 0x0c, 0x02, 0x7f}, /* U+004D */
    {0x7f, 0x04, 0x08, 0x10, 0x7f}, /* U+004E */
    {0x3e, 0x41, 0x41, 0x41, 0x3e}, /* U+004F */
    {0x7f, 0x09, 0x09, 0x09, 0x06}, /* U+0050 */
    {0x3e, 0x41, 0x51, 0x21, 0x5e}, /* U+0051 */
    {0x7f, 0x09, 0x19, 0x29, 0x46}, /* U+0052 */
    {0x46, 0x49, 0x49, 0x49, 0x31}, /* U+0053 */
    {0x01, 0x01, 0x7f, 0x01, 0x01}, /* U+0054 */
    {0x3f, 0x40, 0x40, 0x40, 0x3f}, /* U+0055 */
    {0x1f, 0x20, 0x40, 0x20, 0x1f}, /* U+0056 */
    {0x3f, 0x40, 0x38, 0x40, 0x3f}, /* U+0057 */
    {0x63, 0x14, 0x08, 0x14, 0x63}, /* U+0058 */
    {0x07, 0x08, 0x70, 0x08, 0x07}, /* U+0059 */
    {0x61, 0x51, 0x49, 0x45, 0x43}, /* U+005A */
    {0x00, 0x7f, 0x41, 0x41, 0x00}, /* U+005B */
    {0x01, 0x06, 0x18, 0x60, 0x00}, /* U+005C */
    {0x00, 0x41, 0x41, 0x7f, 0x00}, /* U+005D */
    {0x04, 0x02, 0x01, 0x02, 0x04}, /* U+005E */
    {0x40, 0x40, 0x40, 0x40, 0x40}, /* U+005F */
    {0x00, 0x01, 0x02, 0x04, 0x00}, /* U+0060 */
    {0x00, 0x08, 0x36, 0x41, 0x00}, /* U+007B */
    {0x00, 0x00, 0x7f, 0x00, 0x00}, /* U+007C */
    {0x00, 0x41, 0x36, 0x08, 0x00}, /* U+007D */
    {0x08, 0x04, 0x08, 0x10, 0x08}, /* U+007E */
};
enum { OVERVIEW, STEPS, FM_EDIT, FM_ENV, FM_LFO, TONE_EDIT, MIX, BLE, PROJECT, NAME, EFFECTS, SOURCE, ACTIONS, STEP_EDIT, RHYTHM, FM_QUICK, PRESET_BROWSER, ARP_EDIT, STARTUP, SCENES };
/* Keep the shipped DSP intact. Both builds use the public control API.
 * pass 1 waits for step 01, 2 owns the downbeat, 3 awaits the wrap. */
static unsigned live_pass, last_position, scene_slot, live_next, scene_step, scene_epoch;
extern unsigned live_project_epoch;
static unsigned live_slots[8];
static __attribute__((noinline)) unsigned live_mix(void)
{
    unsigned mix=65536U;
    for (unsigned i=0;i<8;++i) {
        struct groove_view v;
        groove_get_view(i,0,&v);
        mix|=(v.muted | (v.solo<<8))<<i;
    }
    return mix;
}
static void live_launch(void)
{
    unsigned target=live_slots[live_next-1], change=live_mix()^target;
    live_next=0;
    for (unsigned i=0;i<8;++i, change>>=1, target>>=1) {
        /* Setting one flag implicitly clears its opposite. */
        if (change&257U) groove_mix_toggle(i,(target&256U) || (!(target&1U) && (change&256U)));
    }
}
enum { OCT_DOWN, OCT_UP, FX, SCL, ENV, LFO, EDIT, GLO, HOME, SAVE, ARP, SEQ, PLAY, REC };
#define BUTTON(b) (1U << (b))
enum { PANIC=14, TOOLS, DEEP, ARP_SETUP, DAW, TRANSPOSE, HELP, ONE_PASS };
static const uint8_t white_keys[16] = {0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 21, 23, 24, 26};
/* FM1 EDIT key IDs 15,17,19,22,24,27,29,31,34,36 minus 14. */
static const uint8_t edit_keys[10] = {1, 3, 5, 8, 10, 13, 15, 17, 20, 22};
/* Keep row titles and four knob captions in the packed LCD pool.
 * FM parameters 0..20 repeat for each of the six operators. */
static const char *const fm_labels[] = {
    "TUNE/LVL", "DETUNE", "COARSE", "FINE", "OUT LVL",
    "OP RATES", "RATE 1", "RATE 2", "RATE 3", "RATE 4",
    "OP LVLS", "LEVEL 1", "LEVEL 2", "LEVEL 3", "LEVEL 4",
    "SENS/OSC", "AM SENS", "VELOC", "MODE", "",
    "SCALING", "L DEPTH", "R DEPTH", "BREAKPT", "",
    "CURVES", "L CURVE", "R CURVE", "RATE SC", "",
    "PITCH RATE", "RATE 1", "RATE 2", "RATE 3", "RATE 4",
    "PITCH LVLS", "LEVEL 1", "LEVEL 2", "LEVEL 3", "LEVEL 4",
    "COMMON", "ALG", "FDBACK", "OSC SYNC", "TRANS",
    "LFO", "WAVE", "SPEED", "PMD", "AMD",
    "LFO MOD", "DELAY", "P SENS", "LFO SYNC", "OSC SYNC"};
static const uint8_t fm_fields[11][4] = {
    {20, 18, 19, 16},
    {0, 1, 2, 3},
    {4, 5, 6, 7},
    {14, 15, 17, 255},
    {9, 10, 8, 255},
    {11, 12, 13, 255},
    {126, 127, 128, 129},
    {130, 131, 132, 133},
    {134, 135, 136, 144},
    {142, 137, 139, 140},
    {138, 143, 141, 136}};
static const char *const source_names[] = {"DX7 FM", "BASS 303", "DRUM 808", "PSG", "PLUCK", "SAMPLER"};
static const char *const actions[] = {"STEP INFO", "RHYTHM/REC", "COPY STEP", "COPY PAGE", "COPY TRK",
    "PASTE STEP", "PASTE PAGE", "PASTE TRK", "CLEAR STEP", "CLEAR PAGE", "CLEAR TRK",
    "REPEAT TO 32", "REPEAT TO 48", "REPEAT TO 64", "UNDO/REDO", "DUP BAR", "COPY TIMBRE", "PASTE TIMBRE",
    "DX7 NAME", "BLUETOOTH", "STOP ALL/REW", "WHEEL CAL"};
enum { ACTION_COUNT = sizeof actions / sizeof actions[0] };
static unsigned source_preview, action, action_confirm, tone_clip_ready;
static struct groove_preset tone_clip;
static unsigned track, cursor, selected_note = 60, drum, writing, page, fm_group, op;
static unsigned music_page, effects_page;
static unsigned seq_page, arp_page;
static unsigned seq_banner, panel_modes_seen, refresh;
static uint32_t seq_until, fader_feedback_seen;
static const uint8_t seq_order[] = {0, 2, 4, 5, 6, 3, 1};
static const uint8_t seq_rank[] = {0, 6, 1, 5, 2, 3, 4};
static const char *const seq_pages[] = {"PLAY", "STEP", "RHYTHM", "LOCKS", "SYNC", "MIDI TRK", "MIDI OUT"};
/* The printed CHN and SYNC keys own these choices. Routing stays separate. */
static const uint8_t output_ports[3]={FM1_MIDI_USB,FM1_MIDI_BLE,FM1_MIDI_DIN};
static const char *const output_names[3]={"USB","BLE","DIN"};
static const char *const track_modes[] = {"PROJECT", "LIVE", "OFF"};
static const char *const midi_modes[] = {"LOCAL", "BOTH", "MIDI"};
static const char *const seq_outputs[] = {"OFF", "ON", "CLOCK"};
static int octave;
/* Editing focus never redirects the other physical instrument. */
static uint8_t instrument_track[2];
static int8_t instrument_octave[2];
static unsigned pad_focus;
/* The editor cursor and the visible playback page are independent. Manual
 * paging/editing pins the view; SEQ resumes follow without moving the cursor. */
static unsigned step_follow = 1, transport_seen, waiting_for_clock;
static const char *notice;
static uint32_t notice_until;
static char master_notice[19] = "MASTER ";
static char control_notice[40];
/* Each use samples current state, including edits made earlier this tick. */
static __attribute__((noinline)) void current_view(struct groove_view *v)
{
    groove_get_view(track, cursor, v);
}
static unsigned step_first(const struct groove_view *v)
{
    return ((step_follow && v->playing ? v->play_step : cursor) % v->sequence_length) & ~15U;
}
static uint8_t operator_page[GROOVE_TRACKS][8], operator_selected[GROOVE_TRACKS],
    lfo_page[GROOVE_TRACKS];
static uint8_t tone_pages[GROOVE_TRACKS][GROOVE_PADS + 1], drum_parts[GROOVE_TRACKS];
static uint32_t operator_time[6], operator_held, operator_long;
static uint8_t retry_reset;
/* The Pro dispatches 37 real keys and 16 velocity pads in smk37_controls.
 * Only navigation aliases reach controls.keys. Keep the 27-note FM1 key
 * translator for the generic web test surface, never double-play a pad. */
#if !defined(SMK37_MODEL_PRO) || defined(FM1_OPEN_WEB)
#define FM1_VIRTUAL_KEYS
static uint8_t key_note[27], key_track[27];
#endif
static uint32_t previous_buttons, previous_keys, blocked_keys, frame_ms;
static uint32_t project_keys; /* Held Play pitches across a project remapping. */
static uint32_t encoder_time[7];
static int8_t encoder_direction[7];
static uint8_t encoder_speed[7];
static int source_result;
/* Keep related display state together. These fields are local to the
 * foreground UI and are never serialized or shared with the audio IRQ. */
static struct {
    unsigned device, input_seen, view, action;
    int result;
    unsigned forget, stage, seconds;
    uint32_t stage_since;
} radio_ui;
static struct {
    uint32_t output;
    uint32_t at, underruns, dropped, adapted, dma;
} health_ui;
static int project_result;
static struct {
    unsigned project_reload, project_operation;
    unsigned project_slot, project_factory, name_cursor;
    unsigned preset_slot, preset_bank, preset_loaded;
    unsigned preset_current_slot, preset_current_bank;
    uint32_t preset_project_revision;
} slot_ui;
static unsigned advanced_edit;
static char project_stored[13];
static int project_stored_result;
static uint32_t project_drawn_revision;
/* groove_project_info validates the existing transient project buffer.
 * Summarize it during this call only. No extra reads, apply or retained pointer. */
static struct {
    uint32_t checksum;
    uint16_t tempo;
    uint8_t bars[GROOVE_TRACKS], pattern[GROOVE_TRACKS];
} preview;
static void project_refresh(void)
{
    memset(&preview,0,sizeof preview);
    if (slot_ui.project_factory) {
        const char *name = groove_factory_name(slot_ui.project_slot);
        memset(project_stored, ' ', 12);
        if (name) memcpy(project_stored, name, strlen(name));
        project_stored[12] = 0;
        project_stored_result = name ? 0 : GROOVE_PROJECT_INVALID;
    } else {
        project_stored_result = groove_project_info(slot_ui.project_slot, project_stored);
        if (!project_stored_result) {
            const struct groove_project *p=groove_project_scratch();
            preview.tempo=p->tempo;
            preview.checksum=groove_crc32(~0U,p,sizeof *p);
            for (unsigned t=0;t<GROOVE_TRACKS;++t) {
                unsigned n=p->preset[t].sequence_pages;
                preview.bars[t]=n?n:4;
                unsigned drum=p->preset[t].type==GROOVE_808 || p->preset[t].type==GROOVE_SAMPLE;
                for (unsigned i=0;i<16U*preview.bars[t];++i) {
                    const struct groove_step *s=&p->step[t][i];
                    if (drum?s->drums!=0:s->velocity!=0) preview.pattern[t]|=1U<<(i/16);
                }
            }
        }
    }
    project_drawn_revision = groove_project_revision();
}
static void preset_refresh(void)
{
    slot_ui.project_slot = slot_ui.preset_slot;
    slot_ui.project_factory = slot_ui.preset_bank;
    project_refresh();
}
static char edit_character(char old, int delta)
{
    static const char alphabet[] = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-";
    unsigned at = 0;
    if (old >= 'a' && old <= 'z')
        old = (char)(old - 'a' + 'A');
    for (unsigned i = 0; i < sizeof alphabet - 1; ++i)
        if (alphabet[i] == old)
            at = i;
    int n = (int)sizeof alphabet - 1;
    return alphabet[((int)at + delta % n + n) % n];
}
static uint32_t led_cache;
static uint16_t button_led_cache;
static struct groove_view frame_views[GROOVE_TRACKS];
static unsigned frame_meter;
static uint8_t frame_effects[4];
static uint8_t frame_patch[156];
static char frame_fm_names[GROOVE_TRACKS][11];
static struct groove_fm_controls frame_controls;
static struct fm1_ble_device frame_devices[FM1_BLE_MAX_DEVICES];
static uint32_t frame_time;
/* Share frequently used control helpers instead of repeating their bodies
 * in every editor. These run at panel rate, outside the audio/scan paths. */
static __attribute__((noinline)) int clamp(int value, int low, int high)
{
    return value < low ? low : value > high ? high : value;
}
static void move_step(const struct groove_view *view, int delta, int pages)
{
    if (step_follow && view->playing) cursor = view->play_step;
    if (pages) cursor = (unsigned)clamp((int)(cursor / 16) + pages, 0,
        (int)view->sequence_length / 16 - 1) * 16 + (cursor & 15U);
    cursor = (unsigned)clamp((int)cursor + delta, 0, (int)view->sequence_length - 1);
    step_follow = 0;
}
static unsigned navigation_mode(void)
{
    return page == BLE || page == PROJECT || page == PRESET_BROWSER || page == MIX || page == SCENES || page == NAME ||
        (page >= SOURCE && page <= RHYTHM) || (page == STEPS && !writing);
}
static unsigned encoder_active(const int16_t values[7])
{
    for (unsigned i = 0; i < 7; ++i)
        if (values[i])
            return 1;
    return 0;
}
static void read_encoders(const struct fm1_controls *controls, uint32_t now, unsigned boundary)
{
    /* Apply the first detent immediately. A continuing fast turn accelerates
     * only continuous parameters; page/option selectors retain raw detents.
     * Reversal, a pause or a new control context returns to fine adjustment. */
    if (boundary) memset(encoder_direction, 0, sizeof encoder_direction);
    for (unsigned i = 0; i < 7; ++i) {
        int direction = (controls->encoders[i] > 0) - (controls->encoders[i] < 0);
        if (!direction) continue;
        encoder_speed[i] = direction == encoder_direction[i] && now - encoder_time[i] <= 40U
            ? (uint8_t)clamp(encoder_speed[i] + 1, 1, 4) : 1;
        encoder_direction[i] = (int8_t)direction;
        encoder_time[i] = now;
    }
}
#ifdef FM1_HOST_TEST
static unsigned web_fine;
void groove_screen_web_fine(unsigned fine) { web_fine = fine; }
#endif
static int fm_encoder_delta(unsigned encoder, int16_t value)
{
#ifdef FM1_HOST_TEST
    if (web_fine) return value;
#endif
    int amount = value < 0 ? -(int)value : value;
    int gain = amount < 2 ? 1 : amount < 4 ? 2 : amount == 4 ? 3 : 4;
    if (gain < encoder_speed[encoder]) gain = encoder_speed[encoder];
    return value * gain;
}
static int post(uint8_t command, uint8_t a, uint8_t b, unsigned bytes)
{
    const uint8_t message[3] = {command, a, b};
    if (!groove_midi_local(message, bytes))
        return 1;
    retry_reset = 1;
    return 0;
}
static __attribute__((noinline)) void announce(const char *message, uint32_t until)
{ notice=message;notice_until=until; }
static void result(const char *s)
{
    announce(s, fm1_millis() + 1400U);
}
static __attribute__((noinline)) void decimal(char *out, int value, unsigned digits)
{
    unsigned n = value < 0 ? (unsigned)-value : (unsigned)value, length;
    /* All displayed values are within -24..300; minimum width is optional. */
    length = 1;
    for (unsigned v = n; v >= 10; v /= 10)
        ++length;
    if (length < digits)
        length = digits;
    unsigned start = value < 0;
    if (start)
        out[0] = '-';
    out[start + length] = 0;
    while (length) {
        out[start + --length] = (char)('0' + n % 10);
        n /= 10;
    }
}
static __attribute__((noinline)) void say_value(const char *title, int value, unsigned digits)
{
    strcpy(control_notice, title);
    decimal(control_notice + strlen(title), value, digits);
    result(control_notice);
}
static void note_name(unsigned note, char out[12])
{
    static const char names[] = "CCDDEFFGGAAB";
    static const uint16_t sharps = (1U << 1) | (1U << 3) | (1U << 6) | (1U << 8) | (1U << 10);
    unsigned pitch = note % 12, n = 1;
    out[0] = names[pitch];
    if (sharps & (1U << pitch))
        out[n++] = '#';
    char oct[12];
    decimal(oct, (int)(note / 12) - 1, 1);
    strcpy(out + n, oct);
}
#ifdef FM1_HOST_TEST
static uint32_t signature(uint32_t seed, const void *bytes, unsigned n)
{
    const uint8_t *p = bytes;
    for (unsigned i = 0; i < n; ++i)
        seed = seed * 33U + p[i];
    return seed;
}
#endif
#ifdef FM1_HOST_TEST
static char web_knobs[4][2][16];
#endif
static __attribute__((noinline)) void bank_text(char *dst, unsigned bank, unsigned slot)
{
    dst[0] = (char)('A' + bank);
    dst[1] = (char)('0' + slot / 10U);
    dst[2] = (char)('0' + slot % 10U);
    dst[3] = 0;
}
static void step_adjust(unsigned bank, const int16_t *encoders, uint32_t now)
{
    for (unsigned i = 0; i < 4; ++i) if (encoders[2 + i]) {
        unsigned setting = bank * 4 + i;
        if (setting < 7) {
            if (groove_step_setting_edit(track, cursor, setting, encoders[2 + i])) {
                announce("BLOCKED OR CHORD/LOCK FULL", now + 2000U);
            }
        } else if (!groove_pad_count(track)) {
            struct groove_view v; current_view(&v);
            groove_sequence_edit(track, cursor, (unsigned)clamp((int)v.step.note + encoders[2 + i], 0, 127), v.step.velocity);
        }
    }
}
static __attribute__((noinline)) void loop_value(char *value, const struct groove_view *v)
{
    unsigned role = groove_track_role(track);
    if (role) strcpy(value, track_modes[role]);
    else decimal(value, v->next_length, 2);
}
static void sequence_length_adjust(int delta)
{
    if (!delta) return;
    if (live_pass) { result("REC TO FINISH"); return; }
    struct groove_view v; current_view(&v);
    unsigned length = (unsigned)clamp((int)(v.next_length / 16) + delta, 1, 4) * 16U;
    if (groove_track_role(track)) { result("SET ROLE TO PROJECT FOR LENGTH"); return; }
    groove_sequence_length_set(track, length);
    cursor %= groove_sequence_length(track);
    current_view(&v);
    say_value(v.next_length==v.sequence_length?"LENGTH ":"NEXT LENGTH ",v.next_length,2);
}
static unsigned fm_parameter(unsigned col)
{
    unsigned field = fm_fields[fm_group][col];
    return field < 21 ? field + (5 - op) * 21 : field;
}
static void algorithm_draw(unsigned algorithm, unsigned muted);
static unsigned tone_part(void) { return groove_pad_count(track) != 0 ? drum_parts[track] : 0; }
static unsigned tone_slot(void)
{
    return groove_pad_count(track) != 0 ? 1U + drum_parts[track] : 0;
}
/* ENV exposes each engine's actual time/shape controls, without changing
 * its synthesis model. A missing knob is blank rather than a dummy ADSR. */
static unsigned tone_parameter(unsigned col)
{
    unsigned type = groove_source_type(track);
    if (page != FM_ENV) return tone_pages[track][tone_slot()] * 4U + col;
    static const uint8_t bass[] = {BASS303_ENVMOD, BASS303_DECAY, BASS303_ACCDEC, BASS303_CUTOFF};
    static const uint8_t pluck[] = {0, 3, 1, 255};
    static const uint8_t sample[] = {2, 3, 255, 255};
    if (type == GROOVE_303) return bass[col];
    if (type == GROOVE_PSG) return col ? 255 : 3;
    if (type == GROOVE_PLUCK) return pluck[col];
    if (type == GROOVE_SAMPLE) return sample[col];
    const char *name = col == 0 ? "Decay" : col == 1 ? "Attack" : col == 2 ? "Tone" : "Tune";
    for (unsigned i = 0; i < groove_tone_count(track, tone_part()); ++i) {
        const fm1_param_t *p = groove_tone_parameter(track, tone_part(), i);
        if (p && !strcmp(p->name, name)) return i;
    }
    return 255;
}
static void tone_label(unsigned parameter, unsigned value, const fm1_param_t *p, char out[12])
{
    unsigned type = groove_source_type(track);
    if (p->names)
        strcpy(out, p->names[value]);
    else
        decimal(out,
                (int)value - (((type == GROOVE_PSG || type == GROOVE_PLUCK) && parameter == 2) ||
                                      (type == GROOVE_SAMPLE && parameter == 1)
                                  ? 24
                                  : 0),
                1);
}
static __attribute__((noinline)) void live_number(char number[12], unsigned field, int value)
{
    if (value < 0) strcpy(number, "--");
    else if (field == 21) strcpy(number, value ? "MONO" : "POLY");
    else decimal(number, value + (field == 0 ? 1 : field == 2 ? -24 : 0), 1);
}
