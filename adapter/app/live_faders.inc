/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Pro adapter included inside the OPEN panel dispatcher.
 * No ADC, Bluetooth, MIDI output or storage access here.
 */
#include "live_faders.h"
#include "live_mapping.h"
#include "live_notes.h"
#include "live_tone.h"
#include "live_panel.h"

#if defined(SMK37_MODEL_ELITE) || (!defined(SMK37_MODEL_PRO) && !defined(FM1_OPEN_WEB))
#error "Live FX targets the SMK-37 Pro and offline simulator only"
#endif

static const uint8_t compiled_bindings[16] = LIVE_MAPPING_DEFAULTS;
static uint8_t bindings[16];
static live_pickup live_slots[4];
static unsigned live_owner, live_pending;
unsigned live_latched, live_daw;
static live_daw_state live_cc;
static unsigned live_usb;

static unsigned live_base(unsigned mode, unsigned slot)
{
    return live_page_base(mode == LIVE_QUICK, live_latched, slot);
}

unsigned live_binding(unsigned slot)
{
    return bindings[live_base(smk37_live_page(), slot) + slot];
}

static void live_clear(void)
{
    memset(live_slots, 0, sizeof live_slots);
    live_owner = 0;
    live_cc.seen = 0;
    pickup = 15;
    target_valid = fader_valid = 0;
}

/* Observe transitions on quiet frames too. Older physical positions must
 * never be used to cross a target belonging to a different owner. */
static unsigned live_sync(void)
{
    unsigned page_id = smk37_live_page();
    unsigned owner = 0;
    /* Reconnect and route changes require a fresh sample on every slider.
     * Observe unplug even when no controls move during the outage. */
    live_usb = live_daw && live_daw_ready();
    if (!live_usb) live_cc.seen = 0;
    if (page_id == LIVE_MIXER || page_id == LIVE_AUX || page_id == LIVE_MENU)
        live_latched = 0;
    if (page_id != LIVE_MIXER && page_id != LIVE_MENU) {
        unsigned t = smk37_screen_track();
        if (live_latched && (t >= GROOVE_TRACKS || groove_source_type(t) != GROOVE_DX7))
            live_latched = 0;
        owner = (page_id == LIVE_AUX ? (1U << 13) : page_id) | (live_latched << 26) | (live_daw << 27);
        if (t < GROOVE_TRACKS) {
            struct groove_view v;
            groove_get_view(t, 0, &v);
            owner |= (t << 2) | (bank << 5) | ((unsigned)v.program << 6)
                  | ((unsigned)v.type << 14) | (groove_track_role(t) << 22)
                  | ((unsigned)!!groove_midi_setting(t, 3) << 24)
                  | ((unsigned)!!v.ready << 25)
                  | ((groove_midi_setting(t, 1) & 15U) << 28);
        }
    }
    if (owner != live_owner) {
        live_clear();
        live_owner = owner;
    }
    return page_id;
}

const char *live_target_label(unsigned index)
{
    static const char labels[][8] = {
        "ALGO","FEEDBK","XPOSE","LEVEL","REV SND","DLY SND","ALL RET",
        "REV TM","DLY FB","LFO SPD","LFO DLY","P DEP","A DEP",
        "OP1 LV","OP2 LV","OP3 LV","OP4 LV","OP5 LV","OP6 LV",
        "CUTOFF","DRIVE","MONO","CC20","CC21","CC22","CC23"
    };
    return index < sizeof labels / sizeof labels[0] ? labels[index] : "";
}

/* USB-only volatile profile import. The caller checks source and any active
 * file transfer. Require a physical two-button hold for every change. */
int live_profile(const uint8_t *input, unsigned n, uint8_t *out, unsigned *length)
{
    static const uint8_t tag[4] = {'L','F','X',1};
    /* RC4. The existing transport gates command 3e to USB and rejects busy
     * transfers. Five-byte LED4 requests cannot change profile data. */
    if (n == 5 && !memcmp(input, "LED4", 4)) {
        unsigned mode = input[4];
        if (mode == LED_WHITE) {
            if (live_led_step || !live_latched || physical_buttons || step_pads || panel.keys)
                return -1;
            for (unsigned i = 0; i < 53; ++i)
                if (held_notes[i].note < 128) return -1;
        } else if (!(live_led_step & LED_REMOTE) || (mode && mode != LED_BITS &&
                   mode != LED_GLOW && mode != LED_TRACKS && mode != LED_ROWS)) return -1;
        live_led_step = mode ? (uint8_t)(LED_REMOTE | mode) : 0;
        live_led_start = fm1_millis();
        out[0] = (uint8_t)mode;
        out[1] = live_light_mode;
        out[2] = (uint8_t)smk37_screen_track();
        *length = 3;
        return 0;
    }
    if (n) {
        if (live_led_step & LED_REMOTE) return -1;
        unsigned current_page = smk37_live_page();
        if (n != 20 || memcmp(input, tag, 4) || physical_buttons != 3 ||
            !current_page || current_page > LIVE_PLAY) return -1;
        for (unsigned i = 4; i < n; ++i) if (input[i] >= LIVE_PARAMETER_COUNT) return -1;
        memcpy(bindings, input + 4, 16);
        live_clear();
    }
    memcpy(out, tag, 4);
    memcpy(out + 4, bindings, 16);
    *length = 20;
    return 0;
}

const char *live_keys(void)
{
    static char display[36];
    uint8_t notes[37];
    unsigned count = 0;
    for (unsigned i = 0; i < 37; ++i)
        if (held_notes[i].note < 128) notes[count++] = held_notes[i].note;
    if (!count) return NULL;
    live_notes_text(display, notes, count);
    return display;
}

/* Editor reports retain validity and generation from OPEN. Bit 22 marks
 * the alternate format. Fields are slot, target ID, value, and action. */
static void live_notice(unsigned slot, unsigned field, unsigned position,
                        unsigned target, unsigned action)
{
    if (!action) {
        action = position < target ? 4 : 5;
        position = target;
    }
    fader_feedback = ((fader_feedback + (1U << 24)) & 0xff000000U)
        | (1U << 23) | (1U << 22) | slot | (field << 3)
        | (position << 8) | (action << 15);
}

/* IDs 0..18 keep their original wire meanings. The last three fields
 * control the stereo synth bus and the selected FM patch's play mode. */
static const uint8_t offset[] = {134,135,144,0,0,1,3,0,2,137,138,139,140,121,100,79,58,37,16,0,0,0};
static const uint8_t limit[]  = {31,7,48,127,15,15,127,127,127,99,99,99,99,99,99,99,99,99,99,127,127,1};

int live_read_value(unsigned field, unsigned t, const struct groove_view *v,
                    const uint8_t *voice)
{
    uint8_t params[4];
    if (field >= LIVE_PARAMETER_COUNT) {
        unsigned i = field - LIVE_PARAMETER_COUNT;
        return i < 4 && (live_cc.seen & (1U << i)) ? live_cc.position[i] : -1;
    }
    if (!v->ready) return -1;
    if (field == 19) return live_tone.cutoff;
    if (field == 20) return live_tone.drive;
    if (field == 3) return v->type == GROOVE_808 ? -1 : v->volume;
    if (field >= 4 && field <= 8) {
        if (field <= 5) groove_sends_get(t, params);
        else groove_effects_get(params);
        return params[offset[field]];
    }
    if (v->type != GROOVE_DX7) return -1;
    if (field == 21) return v->mono;
    if (voice) return voice[offset[field]];
    uint8_t patch[156];
    return groove_fm_copy(t, patch, NULL) ? -1 : patch[offset[field]];
}

static int live_handle(unsigned slot, int value)
{
    const unsigned mode = live_sync();
    const unsigned rotary = slot >= 4;
    if (rotary && (!mode || mode == LIVE_AUX || mode == LIVE_MENU ||
        (mode == LIVE_PLAY && !live_latched && !(physical_buttons & 1U)))) return 0;
    if (mode == LIVE_MENU) return 1;
    /* Navigation and physical controls arrive in the same scan. The screen
     * applies SELECT/PAGE/PRESET only after reading this batch. */
    if (!mode && physical_buttons == (1U << 10) && !live_pending && !panel.keys)
        return 0; /* The held MIX overlay owns its faders after navigation. */
    if (live_pending || (physical_buttons & ~3U) || panel.keys) {
        live_clear();
        return 1;
    }
    if (!mode) return 0;
    unsigned base = live_base(mode, slot);
    if (physical_buttons & 1U) {
        if (mode == LIVE_AUX) { live_clear(); return 1; }
        if (rotary && value) {
            /* SHIFT chooses the corresponding fader. Hold BANK as well
             * to choose the encoder. Rebinding alone never edits a sound. */
            unsigned dest = (physical_buttons & 2U) ? slot : slot - 4;
            base = live_base(mode, dest);
            unsigned next = live_rebind(bindings[base + dest], value);
            bindings[base + dest] = (uint8_t)next;
            live_notice(dest, (unsigned)next, 0, 0, 3);
        }
        live_clear();
        return 1;
    }
    const unsigned t = smk37_screen_track();
    if (!rotary && live_daw) {
        if (!live_usb) return 1;
        int cc = live_cc_move(&live_cc, slot, (unsigned)value);
        if (cc >= 0 && t < GROOVE_TRACKS) {
            live_daw_send(t, (unsigned)cc, (unsigned)value);
            live_notice(slot, LIVE_PARAMETER_COUNT + slot, (unsigned)value, 0, 1);
        }
        return 1;
    }
    unsigned field = bindings[base + slot];
    unsigned maximum = limit[field], index = offset[field], current;
    struct groove_view v;
    if (t >= GROOVE_TRACKS || groove_track_role(t) == GROOVE_TRACK_OFF ||
        !groove_midi_setting(t, 3)) goto blocked;
    groove_get_view(t, 0, &v);
    if (mode == LIVE_QUICK && !live_latched && v.type != GROOVE_DX7) goto blocked;
    current = (unsigned)live_read_value(field, t, &v, NULL);
    if (current > maximum) goto blocked;
    int delta;
    if (rotary) {
        delta = value < -(int)current ? -(int)current :
                value > (int)(maximum - current) ? (int)(maximum - current) : value;
    } else {
        live_pickup *s = &live_slots[slot];
        unsigned moved = s->seen && s->previous != (unsigned)value;
        delta = live_move(s, (unsigned)value, current, maximum);
        if (s->caught) pickup &= ~(1U << slot);
        else pickup |= 1U << slot;
        if (!moved) return 1;
        if (!s->caught) {
            live_notice(slot, field, (unsigned)value, live_position(current, maximum), 0);
            return 1;
        }
    }
    if (delta) {
        if (field == 19) live_tone.cutoff = (uint8_t)((int)current + delta);
        else if (field == 20) live_tone.drive = (uint8_t)((int)current + delta);
        else if (field == 21) groove_mono_set(t, delta > 0);
        else if (field <= 2 || field >= 9) groove_fm_edit(t, index, delta);
        else if (field == 3) groove_control_edit(t, 0, delta, 0);
        else if (field <= 5) groove_sends_edit(t, index, delta);
        else groove_effects_edit(index, delta);
    }
    live_notice(slot, field, (unsigned)((int)current + delta), 0, 1);
    return 1;

blocked:
    live_notice(slot, field, 0, 0, 2);
    if (!rotary) {
        live_slots[slot] = (live_pickup){0};
        pickup |= 1U << slot;
    }
    return 1;
}

/* A press latches the panel, never a note. Each knob has its own bank.
 * A-D share the current slot, then step within the destination bank. */
static void live_voice(unsigned id, int value)
{
    if (!value || live_pending || physical_buttons || panel.keys) return;
    unsigned t = smk37_screen_track();
    struct groove_view v;
    if (t >= GROOVE_TRACKS || groove_track_role(t) == GROOVE_TRACK_OFF ||
        !groove_midi_setting(t, 3)) return;
    groove_get_view(t, 0, &v);
    if (!v.ready || v.type != GROOVE_DX7) return;
    int target = (int)live_program(v.program, id, value);
    if (target != v.program) {
        live_program_edit(t, target - v.program);
        live_clear();
    }
}

/* Coalesce only sound-shaping controls. Do not delay key / pad releases,
 * transport, the master outside PATCH, or either wheel. */
static struct {
    unsigned active, latched, changed, mask;
    int data[12];
} live_batch;

void live_begin_scan(void)
{
    live_batch.mask = live_batch.changed = 0;
    live_batch.latched = live_latched;
    live_batch.active = 1;
}

static int live_queue(unsigned kind, unsigned id, int value)
{
    unsigned slot;
    if (kind == SMK37_FADER && id < 4) {
        slot = id;
    } else if (kind == SMK37_ENCODER && id < 8 &&
               (id < 4 || live_batch.latched || live_latched)) {
        slot = id + 4;
        if (live_batch.mask & (1U << slot)) value += live_batch.data[slot];
        value = value < -32767 ? -32767 : value > 32767 ? 32767 : value;
    } else {
        if (kind == SMK37_BUTTON || (kind == SMK37_ENCODER && id < 7 && value) ||
            (kind == SMK37_PAD && (physical_buttons & 1U))) live_batch.changed = 1;
        return 0;
    }
    live_batch.data[slot] = value;
    live_batch.mask |= 1U << slot;
    return 1;
}

static void live_finish_scan(void)
{
    live_batch.active = 0;
    if (live_batch.changed || live_pending) {
        if (live_batch.mask) live_clear();
        return;
    }
    /* A bank change supersedes a concurrent fader or parameter edit. */
    unsigned edits = live_batch.mask;
    if (live_latched && (edits & 0xf0U)) edits &= 0xf0U;
    while (edits) {
        unsigned i = (unsigned)__builtin_ctz(edits);
        edits &= edits - 1;
        if (i < 4) smk37_control_event(SMK37_FADER, i, live_batch.data[i]);
        else if (live_batch.data[i]) smk37_control_event(SMK37_ENCODER, i - 4, live_batch.data[i]);
    }
}
