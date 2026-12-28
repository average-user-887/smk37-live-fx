/* SPDX-License-Identifier: MIT */
/* Host integration test. Run through tools/test.py against a prepared OPEN
 * tree. The dispatcher is real, the screen and synth engine below are stubs. */
#ifdef NDEBUG
#error "Dispatch checks require assertions"
#endif
#include <assert.h>
#include <stdio.h>
#include "live_tone.h"
#include "smk37_controls.c"

live_tone_controls live_tone = LIVE_TONE_CONTROLS_INIT;
static uint32_t test_millis;
uint32_t fm1_millis(void) { return test_millis; }
enum { FOCUS = 2, KEY_TRACK = 1 };
static unsigned page_id, source_id = GROOVE_DX7, local_on = 1;
static unsigned available = 1, role = GROOVE_TRACK_NORMAL, program_id, bad_copy;
static unsigned fx_return_calls, focus = FOCUS;
static unsigned mono, mono_calls, program_calls, source_calls;
static uint8_t effects[4];
static unsigned fm_calls, fx_calls, mixer_calls, cc7_calls, midi_calls;
static unsigned last_track, last_field, cc7_track, cc7_value;
static int last_delta;
static uint8_t voice[156], sends[2], volumes[8] = {80,0,0,0,66};
static uint8_t midi[3], midi_log[128][3];
static unsigned midi_log_count;
static unsigned pad_track = KEY_TRACK, pad_count;
static const uint8_t drum808_notes[11] = {36, 38, 41, 45, 48, 37, 39, 56, 49, 46, 42};

#ifdef SMK37_WHEEL_DEVICE
unsigned smk37_cal_step;
#endif

unsigned smk37_live_page(void) { return page_id; }
unsigned smk37_screen_track(void) { return focus; }
unsigned groove_source_type(unsigned t) { (void)t; return source_id; }
unsigned groove_track_role(unsigned t) { (void)t; return role; }
unsigned groove_midi_setting(unsigned t, unsigned p) { (void)t; return p == 3 ? local_on : 1; }

void groove_get_view(unsigned t, unsigned step, struct groove_view *v)
{
    (void)step;
    assert(t < GROOVE_TRACKS);
    memset(v, 0, sizeof *v);
    v->volume = volumes[t];
    v->type = source_id;
    v->ready = available;
    v->program = program_id;
    v->mono = mono;
}

int groove_fm_copy(unsigned t, uint8_t p[156], struct groove_fm_controls *c)
{
    assert(t == focus);
    if (bad_copy || source_id != GROOVE_DX7) return -1;
    memcpy(p, voice, sizeof voice);
    if (c) {
        memset(c, 0, sizeof *c);
        c->mono = mono;
    }
    return 0;
}

void groove_sends_get(unsigned t, uint8_t v[2])
{
    assert(t == focus);
    memcpy(v, sends, sizeof sends);
}

void groove_effects_get(uint8_t v[4]) { memcpy(v, effects, sizeof effects); }
void groove_effects_edit(unsigned parameter, int delta)
{
    assert(parameter == 0 || parameter == 2 || parameter == 3);
    assert((unsigned)(effects[parameter] + delta) <= 127);
    effects[parameter] += delta;
    if (parameter == 3) ++fx_return_calls;
}

void groove_mono_set(unsigned t, unsigned value)
{
    assert(t == focus && value <= 1);
    mono = value;
    ++mono_calls;
}

void groove_fm_edit(unsigned t, unsigned i, int d)
{
    assert(i < sizeof voice);
    last_track = t; last_field = i; last_delta = d;
    voice[i] += d; ++fm_calls;
}

void groove_sends_edit(unsigned t, unsigned i, int d)
{
    assert(i < 2);
    last_track = t; last_field = i; last_delta = d;
    sends[i] += d; ++fx_calls;
}

void groove_control_edit(unsigned t, int program, int volume, int cutoff)
{
    assert(t < GROOVE_TRACKS && !cutoff);
    last_track = t;
    if (program) {
        assert(t == focus && !volume);
        assert((unsigned)((int)program_id + program) < 128);
        program_id = (unsigned)((int)program_id + program);
        ++program_calls;
        return;
    }
    assert((unsigned)(volumes[t] + volume) <= 127);
    last_delta = volume;
    volumes[t] += volume; ++mixer_calls;
}

/* Observe the router boundary. No MIDI device is opened or sent data. */
void groove_midi_fader(unsigned t, unsigned v)
{
    cc7_track = t; cc7_value = v; ++cc7_calls;
}

int groove_midi_local(const uint8_t *m, size_t n)
{
    if (n == 1 && *m == 255) return 0;
    assert(n >= 2 && n <= sizeof midi);
    memset(midi, 0, sizeof midi);
    memcpy(midi, m, n); ++midi_calls;
    if (midi_log_count < 128) memcpy(midi_log[midi_log_count++], midi, sizeof midi);
    return 0;
}

unsigned groove_midi_input_channel(unsigned t) { return t; }
unsigned smk37_performance_track(unsigned pad) { return pad ? pad_track : KEY_TRACK; }
int smk37_performance_octave(unsigned pad) { (void)pad; return 0; }
void groove_midi_poll(void) {}
int fm1_midi_post(const uint8_t *m, size_t n) { (void)m; (void)n; assert(0); return -1; }
unsigned groove_pad_count(unsigned t) { return t == pad_track ? pad_count : 0; }
unsigned groove_pad_note(unsigned t, unsigned p)
{
    if (t == pad_track && pad_count == 11)
        return p < 11 ? drum808_notes[p] : 128;
    return p;
}
static int alias_enabled = 1;
int groove_pad_index(unsigned t, unsigned note)
{
    assert(t == pad_track && pad_count == 11);
    if (!alias_enabled) return -1;
    switch (note) {
        case 35: return 0;
        case 40: return 1;
        case 43: return 2;
        case 51: return 8;
        case 44: return 10;
        default: return -1;
    }
}
unsigned smk37_screen_pad_key(unsigned p) { (void)p; return 255; }
void smk37_screen_note(unsigned t, unsigned n) { (void)t; (void)n; }
void smk37_screen_page(unsigned p) { if (p == SMK37_PAGE_SOURCE) ++source_calls; }
void smk37_screen_shortcut(unsigned p) { (void)p; }
int smk37_patch_home(void)
{
    if (page_id != LIVE_QUICK && page_id != LIVE_SENDS) return 0;
    page_id = LIVE_PLAY;
    return 1;
}
void smk37_screen_pad_mode(unsigned s, unsigned i) { (void)s; (void)i; }
int smk37_screen_pad(unsigned p, unsigned v, unsigned s) { (void)p; (void)v; (void)s; return 0; }

static unsigned daw_count, daw_cc, daw_value;
void live_program_edit(unsigned t, int steps)
{
    assert(t == focus && steps);
    groove_control_edit(t, steps, 0, 0);
}
int live_midi_local(const uint8_t *m, size_t n, uint32_t *routes)
{
    assert(n == 3 && (m[0] & 0xe0) == 0x80 && routes);
    if (m[0] & 0x10) {
        assert(!*routes);
        *routes = 7U;
    } else assert(*routes < 8);
    return groove_midi_local(m, n);
}
static int usb_live = 1;
int live_daw_ready(void) { return usb_live; }
void live_daw_send(unsigned t, unsigned cc, unsigned value)
{
    assert(t == focus && cc >= 20 && cc <= 23 && value < 128);
    ++daw_count;
    daw_cc = cc;
    daw_value = value;
}

static void f1(int position) { smk37_control_event(SMK37_FADER, 0, position); }

static void slide(unsigned id, int value) { smk37_control_event(SMK37_FADER, id, value); }

static const uint8_t legacy_map[16] = {0,1,2,3,0,1,2,3,4,5,3,6,4,5,3,6};

static void verify_editors(void)
{
    struct fm1_controls frame;
    smk37_controls_reset();
    assert(!memcmp(bindings, compiled_bindings, sizeof bindings));
    memcpy(bindings, legacy_map, sizeof bindings);
    page_id = LIVE_QUICK;
    slide(1, 0); slide(1, 127);
    assert(last_field == 135 && last_delta == 7 && voice[135] == 7);
    slide(2, 0); slide(2, 127);
    assert(last_field == 144 && last_delta == 48 && voice[144] == 48);
    slide(3, 0); slide(3, 127);
    assert(volumes[FOCUS] == 127 && last_track == FOCUS);
    assert(cc7_calls == 2 && mixer_calls == 3 && fm_calls == 3);
    /* Changing owner, program or engine state cancels the last crossing. */
    focus = 5; f1(0);
    focus = FOCUS; f1(127);
    ++program_id; f1(0);
    bad_copy = 1; f1(127); f1(0);
    bad_copy = 0; f1(0);
    available = 0; f1(127); f1(0);
    available = 1; f1(0);
    role = GROOVE_TRACK_OFF; f1(127); f1(0);
    role = GROOVE_TRACK_NORMAL; f1(0);
    assert(fm_calls == 3 && voice[134] == 31);
    f1(127); f1(0);
    assert(fm_calls == 4 && voice[134] == 0);

    /* A pending SELECT or page button and slider share one scan batch. */
    smk37_control_event(SMK37_ENCODER, 4, 1);
    f1(127);
    smk37_controls_snapshot(&frame);
    assert(frame.encoders[1] == 1 && fm_calls == 4);
    f1(0);
    smk37_control_event(SMK37_BUTTON, 5, 1);
    f1(127);
    smk37_control_event(SMK37_BUTTON, 5, 0);
    smk37_controls_snapshot(&frame);
    assert(fm_calls == 4 && cc7_calls == 2);
    f1(0);
    smk37_cal_step = 1; f1(127); f1(0);
    smk37_cal_step = 0; f1(127);
    assert(fm_calls == 4);
    f1(0);
    smk37_controls_panic(); f1(127);
    assert(fm_calls == 4);

    page_id = LIVE_SENDS;
    slide(1, 0); slide(1, 127);
    assert(sends[1] == 15 && fx_calls == 2);
    slide(2, 127); slide(2, 3);
    assert(volumes[FOCUS] == 3 && mixer_calls == 4);
    source_id = GROOVE_808;
    slide(2, 3); slide(2, 120);
    assert(volumes[FOCUS] == 3 && mixer_calls == 4);
    assert(((smk37_fader_feedback() >> 15) & 7U) == 2);
    slide(3, 0); slide(3, 100);
    assert(effects[3] == 100 && fx_return_calls == 1);
    assert(((smk37_fader_feedback() >> 3) & 31U) == 6);
    assert(fm_calls == 4 && cc7_calls == 2 && midi_calls == 2);
    slide(3, -1); slide(3, 128);
    assert(fx_return_calls == 1);

    /* Switch pages without moving a fader in the intervening frame. */
    page_id = LIVE_MIXER; smk37_controls_snapshot(&frame);
    page_id = LIVE_SENDS; smk37_controls_snapshot(&frame);
    slide(3, 0);
    assert(fx_return_calls == 1);
    page_id = LIVE_MIXER;
    smk37_control_event(SMK37_BUTTON, 5, 1);
    f1(80); f1(127);
    assert(cc7_calls == 2 && mixer_calls == 4);
}

/* Raw buttons as printed on the Pro. Both PATCH and the left arrow map
 * to OPEN's HOME bit. Only the former is allowed to switch knob modes. */
enum { SHIFT_ID = 0, LEFT_ID = 2, PATCH_ID = 12, PARA_ID = 13, HOME_BIT = 1U << 8 };

static void setup_live(unsigned page)
{
    static const uint8_t defaults[16] = {19,20,4,5,0,1,21,3, 19,20,4,5,7,8,6,3};
    smk37_controls_reset();
    memcpy(bindings, defaults, sizeof defaults);
    focus = FOCUS;
    page_id = page;
    source_id = GROOVE_DX7;
    role = GROOVE_TRACK_NORMAL;
    local_on = available = 1;
    program_id = 10;
    mono = bad_copy = smk37_cal_step = 0;
    fm_calls = fx_calls = mixer_calls = cc7_calls = midi_calls = 0;
    mono_calls = program_calls = source_calls = fx_return_calls = 0;
    memset(voice, 0, sizeof voice);
    memset(sends, 0, sizeof sends);
    memset(effects, 0, sizeof effects);
    volumes[focus] = 64;
    live_tone.cutoff = 127;
    live_tone.drive = 0;
}

static unsigned button_frame(unsigned id, int down)
{
    struct fm1_controls frame;
    smk37_control_event(SMK37_BUTTON, id, down);
    smk37_controls_snapshot(&frame);
    return frame.buttons;
}

static void tap_patch(void)
{
    unsigned before = live_latched;
    unsigned down = button_frame(PATCH_ID, 1);
    unsigned up = button_frame(PATCH_ID, 0);
    assert(!((down | up) & HOME_BIT));
    assert(!!live_latched != !!before);
}

static void turn(unsigned index, int delta)
{
    smk37_control_event(SMK37_ENCODER, index, delta);
}

static void verify_fx_faders(void)
{
    /* No edit on the first observation. Cross the saved position before
     * taking over. F3 and F4 are sends for the focused track only. */
    slide(0, 0); slide(1, 127); slide(2, 127); slide(3, 127);
    assert(live_tone.cutoff == 127 && live_tone.drive == 0 && !fx_calls);
    slide(0, 127); slide(0, 39);
    slide(1, 0);   slide(1, 84);
    slide(2, 0);   slide(2, 127);
    slide(3, 0);   slide(3, 64);
    assert(live_tone.cutoff == 39 && live_tone.drive == 84);
    assert(sends[0] == 15 && sends[1] == 8 && fx_calls == 2 && last_track == focus);
    assert(!mixer_calls && !fm_calls && !cc7_calls && !midi_calls);
}

static void verify_patch_controls(void)
{
    struct fm1_controls frame;
    setup_live(LIVE_PLAY);
    verify_fx_faders();
    turn(0, 1); turn(4, -2); turn(5, 3); turn(6, -4); turn(7, -5);
    smk37_controls_snapshot(&frame);
    assert(frame.encoders[2] == 1 && frame.encoders[1] == -2);
    assert(frame.encoders[0] == 3 && frame.encoders[6] == -4 && frame.knob == LIVE_VOLUME_ADC(11));
    assert(!program_calls && !fm_calls && !mixer_calls);

    setup_live(LIVE_PLAY);
    tap_patch();
    verify_fx_faders();
    /* Start at A11. Changing bank keeps the slot, then applies the signed
     * movement. Neither end stop may wrap into a neighbouring bank. */
    turn(0, 1); assert(program_id == 11);
    turn(1, -2); assert(program_id == 41);
    turn(2, 2); assert(program_id == 75);
    turn(3, 1); assert(program_id == 108);
    turn(3, 127); assert(program_id == 127);
    turn(1, -127); assert(program_id == 32);
    assert(program_calls == 6);

    turn(4, 1); assert(live_sound);
    turn(0, 3); assert(voice[134] == 3);
    turn(1, 7); assert(voice[135] == 7);
    turn(2, 1); assert(mono == 1);
    turn(2, -1); assert(mono == 0 && mono_calls == 2);
    turn(3, -8); assert(volumes[focus] == 56 && mixer_calls == 1);
    smk37_controls_snapshot(&frame);
    for (unsigned i = 0; i < 7; ++i) assert(!frame.encoders[i]);
    assert(frame.knob == LIVE_VOLUME_ADC(LIVE_BOOT_VOLUME) && !cc7_calls && !midi_calls);
    tap_patch();
    turn(4, 1); turn(7, -1);
    smk37_controls_snapshot(&frame);
    assert(frame.encoders[1] == 1 && frame.knob == LIVE_VOLUME_ADC(15));
    assert(voice[134] == 3 && volumes[focus] == 56);
}

static void verify_patch_routing(void)
{
    setup_live(LIVE_PLAY);
    unsigned left = button_frame(LEFT_ID, 1);
    button_frame(LEFT_ID, 0);
    assert((left & HOME_BIT) && !live_latched);
    button_frame(SHIFT_ID, 1);
    unsigned down = button_frame(PATCH_ID, 1);
    unsigned unshift = button_frame(SHIFT_ID, 0);
    unsigned up = button_frame(PATCH_ID, 0);
    assert(!((down | unshift | up) & HOME_BIT) && !live_latched && source_calls == 1);

    setup_live(LIVE_MIXER);
    down = button_frame(PATCH_ID, 1);
    button_frame(PATCH_ID, 0);
    assert((down & HOME_BIT) && !live_latched);

    setup_live(LIVE_QUICK);
    turn(0, 2); turn(1, 1); turn(2, 1); turn(3, 4);
    assert(voice[134] == 2 && voice[135] == 1 && mono && volumes[focus] == 68);
    /* Deliberately separate the two fader maps. Their factory defaults
     * coincide, so testing only the default would hide a wrong page index. */
    bindings[0] = 0;
    bindings[4] = 1;
    tap_patch();
    turn(1, 3); assert(program_id == 45);
    slide(0, 127); slide(0, 64);
    turn(4, 1); turn(0, 2);
    assert(live_tone.cutoff == 64 && voice[134] == 2 && voice[135] == 3);
    assert(!cc7_calls && !midi_calls);
    button_frame(PARA_ID, 1); button_frame(PARA_ID, 0);
    assert(!live_latched);

    setup_live(LIVE_SENDS);
    turn(0, 5); turn(1, 7); turn(2, 9); turn(3, -8);
    assert(effects[0] == 5 && effects[2] == 7 && effects[3] == 9 && volumes[focus] == 56);
    tap_patch();
    turn(4, 1); turn(0, 4); assert(voice[134] == 4 && effects[0] == 5);
    smk37_controls_panic();
    assert(!live_latched && !cc7_calls && !midi_calls);
}

static void verify_patch_guards(void)
{
    setup_live(LIVE_PLAY);
    tap_patch();
    local_on = 0;
    turn(0, 1); turn(4, 1); turn(6, 1); turn(7, -1);
    slide(0, 127); slide(0, 0); slide(2, 0); slide(2, 127);
    assert(!program_calls && !fm_calls && !mono_calls && !mixer_calls && !fx_calls);
    assert(live_tone.cutoff == 127 && !cc7_calls && !midi_calls);

    setup_live(LIVE_PLAY);
    tap_patch();
    smk37_cal_step = 1;
    turn(0, 1); turn(4, 1); turn(6, 1); turn(7, -1);
    slide(1, 0); slide(1, 127);
    smk37_cal_step = 0;
    assert(!program_calls && !fm_calls && !mono_calls && !mixer_calls);
    assert(!live_tone.drive && !cc7_calls && !midi_calls);
}

static void verify_rc6_volume(void)
{
    struct fm1_controls frame;
    setup_live(LIVE_PLAY);
    tap_patch();
    unsigned sends_before = daw_count;
    assert(smk37_master_level() == 129 && master == 16);
    for (unsigned daw = 0; daw < 2; ++daw) {
        /* Real scanner, both controls arriving in the very same frame. */
        live_begin_scan();
        smk37_control_event(SMK37_BUTTON, 1, 1);
        turn(7, 3);
        smk37_controls_snapshot(&frame);
        assert(frame.knob == LIVE_VOLUME_ADC(19) && live_latched && live_daw == daw);
        for (int i = 19; i > 0; --i) {
            live_begin_scan();
            turn(7, -1);
            smk37_controls_snapshot(&frame);
            assert(frame.knob == LIVE_VOLUME_ADC((unsigned)i - 1));
        }
        turn(7, -32768); assert(!smk37_master_level());
        for (unsigned i = 1; i <= 127; ++i) {
            turn(7, 1);
            assert(smk37_master_level() == LIVE_VOLUME_ADC(i));
            assert((smk37_master_level()*127U+511U)/1023U == i);
        }
        turn(7, 32767); assert(smk37_master_level() == 1023);
        turn(7, -111);
        button_frame(1,0);
        assert(live_daw == daw && live_latched && smk37_master_level() == 129 && volumes[focus] == 64);
        button_frame(1,1);
        assert(live_daw == daw);
        button_frame(1,0);
        assert(live_daw != daw);
    }
    assert(!mixer_calls && !fm_calls && !cc7_calls && !midi_calls && sends_before == daw_count);
    /* Both BANK buttons rebind K4. K8 remains master in either release order. */
    for (unsigned first = 0; first < 2; ++first) {
        unsigned was = bindings[7];
        button_frame(first,1); button_frame(!first,1);
        turn(3, 1);
        assert(bindings[7] != was && !live_daw && smk37_master_level() == 129);
        button_frame(0,0); turn(7, 7);
        assert(smk37_master_level() == LIVE_VOLUME_ADC(23));
        turn(7,-7); button_frame(1,0);
        assert(!live_daw && smk37_master_level() == 129 && volumes[focus] == 64);
    }
    button_frame(1,1);
    smk37_controls_panic();
    button_frame(1,0);
    assert(!live_bank && !live_daw);
    smk37_controls_reset();
    assert(smk37_master_level() == 129);
    puts("PASS RC6 startup, every volume step, DAW, binding orders, simultaneous scan and panic");
}

static void verify_daw(void)
{
    setup_live(LIVE_PLAY);
    tap_patch();
    button_frame(1,1); button_frame(1,0);
    assert(live_daw && live_latched && !daw_count);
    for (unsigned i = 0; i < 4; ++i) {
        slide(i, 17); slide(i, 17);
        assert(daw_count == i);
        slide(i, 70 + (int)i);
        assert(daw_count == i + 1 && daw_cc == 20 + i && daw_value == i + 70);
    }
    assert(!cc7_calls && !midi_calls && !fx_calls && !mixer_calls);
    assert(live_tone.cutoff == 127 && !live_tone.drive);
    tap_patch();
    assert(live_daw && !live_latched);
    button_frame(1,1); button_frame(1,0);
    assert(!live_daw);
    slide(0,30);
    assert(live_tone.cutoff == 127 && daw_count == 4);
    slide(0,127); slide(0,80);
    assert(live_tone.cutoff == 80 && daw_count == 4);
    button_frame(0,1); button_frame(1,1);
    assert(!live_daw);
    button_frame(1,0); button_frame(0,0);
    button_frame(1,1); button_frame(1,0);
    assert(live_daw);
    smk37_controls_panic();
    assert(!live_daw && !live_latched);
}

static void verify_mode_changes(void)
{
    struct fm1_controls frame;
    setup_live(LIVE_PLAY);
    tap_patch();
    const unsigned keep[] = {4,5,6,16,17};
    for (unsigned i = 0; i < sizeof keep / sizeof keep[0]; ++i) {
        button_frame(keep[i],1); button_frame(keep[i],0);
        assert(live_latched);
    }
    turn(4,1); turn(3,-7);
    smk37_controls_snapshot(&frame);
    assert(volumes[focus] == 57 && frame.knob == LIVE_VOLUME_ADC(LIVE_BOOT_VOLUME));
    source_id = GROOVE_303;
    smk37_controls_snapshot(&frame);
    assert(!live_latched);
    setup_live(LIVE_PLAY);
    button_frame(1,1); button_frame(1,0);
    unsigned n = daw_count;
    slide(1,0); slide(1,10);
    assert(daw_count == n+1);
    usb_live = 0;
    slide(1,90);
    smk37_controls_snapshot(&frame);
    usb_live = 1;
    slide(1,91);
    assert(daw_count == n+1);
    slide(1,92);
    assert(daw_count == n+2 && daw_value == 92);
}

static void verify_batch(void)
{
    struct fm1_controls frame;
    setup_live(LIVE_PLAY);
    tap_patch();
    slide(0,127);
    live_begin_scan();
    slide(0,98); turn(4,2);
    smk37_control_event(SMK37_BUTTON,PARA_ID,1);
    smk37_controls_snapshot(&frame);
    assert(live_tone.cutoff == 127 && !fm_calls && !live_latched);
    button_frame(PARA_ID,0);
    tap_patch();
    live_begin_scan();
    turn(0,2); turn(0,1); slide(1,54);
    smk37_controls_snapshot(&frame);
    assert(program_id == 13 && !fm_calls && !live_tone.drive);
    turn(4,1);
    live_begin_scan();
    slide(1,0); turn(0,1); turn(0,2);
    smk37_controls_snapshot(&frame);
    assert(voice[134] == 3 && !live_tone.drive);
    live_begin_scan();
    slide(1,16); slide(1,36);
    smk37_controls_snapshot(&frame);
    assert(live_tone.drive == 36);
    live_begin_scan();
    smk37_control_event(SMK37_BUTTON,LEFT_ID,1);
    slide(1,100); turn(7,-20);
    smk37_controls_snapshot(&frame);
    assert(live_tone.drive == 36 && frame.knob == LIVE_VOLUME_ADC(0));
    button_frame(LEFT_ID,0);

    page_id = LIVE_MENU;
    slide(1,0); slide(1,20);
    turn(0,1);
    smk37_controls_snapshot(&frame);
    assert(frame.encoders[2] == 1 && live_tone.drive == 36 && !cc7_calls);
    page_id = LIVE_AUX;
    slide(1,36); slide(1,9);
    assert(live_tone.drive == 9 && !cc7_calls);
    button_frame(1,1); button_frame(1,0);
    assert(live_daw);
    unsigned count = daw_count;
    slide(0,23); slide(0,67);
    assert(daw_count == count+1 && daw_value == 67 && !cc7_calls);
    bindings[0] = 18;
    smk37_controls_reset();
    assert(!live_daw && !live_latched && !memcmp(bindings,compiled_bindings,16));
}

static void check_pad_glow(void)
{
    smk37_controls_reset();
    struct fm1_controls frame;
    assert(live_light_mode == PAD_SPLIT);
    const unsigned p = 15;
    test_millis = 300;
    smk37_controls_snapshot(&frame);
    uint32_t idle = smk37_pad_color(p, 0);
    smk37_control_event(SMK37_PAD, p, 121);
    uint32_t peak = smk37_pad_color(p, 0);
    assert(peak != idle && smk37_pad_color(16, 0) == 0);
    smk37_control_event(SMK37_PRESSURE, p, 0);
    assert(smk37_pad_color(p, 0) == peak);
    smk37_control_event(SMK37_BUTTON, 0, 1);
    assert(smk37_pad_color(p, 0) == 0x081808);
    smk37_control_event(SMK37_PAD, p, 0);
    test_millis += 300;
    smk37_controls_snapshot(&frame);
    smk37_control_event(SMK37_BUTTON, 0, 0);
    assert(smk37_pad_color(p, 0) == smk37_pad_color(14, 0));
    smk37_control_event(SMK37_PAD, p, 96);
    smk37_controls_panic();
    assert(smk37_pad_color(p, 0) == smk37_pad_color(14, 0));
    smk37_control_event(SMK37_PAD, p, 64);
    smk37_controls_reset();
    assert(smk37_pad_color(p, 0) == smk37_pad_color(14, 0));
}

/* MIDI assertions adapted from 1ee627f. Cover all physical positions on the Pro. */
static void check_pad_routing(void)
{
    static const uint8_t expected[16] = {36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44};
    static const uint8_t fallback[5] = {36,38,41,49,42};
    source_id = GROOVE_808;
    smk37_controls_reset();
    pad_track = 7;
    pad_count = 11;
    midi_log_count = 0;
    live_play_hits = 0;
    uint32_t hue;
    static const uint8_t velocities[3] = {1, 64, 127};
    for (unsigned p = 0; p < 16; ++p) {
        for (unsigned v = 0; v < 3; ++v) {
            unsigned base = midi_log_count;
            uint8_t prev_hits = live_play_hits;
            smk37_control_event(SMK37_PAD, p, velocities[v]);
            smk37_control_event(SMK37_PAD, p, 0);
            assert(live_play_hits == (uint8_t)(prev_hits + 1));
            assert(midi_log_count == base + 2);
            assert(midi_log[base][0] == 0x97 && midi_log[base][1] == expected[p] && midi_log[base][2] == velocities[v]);
            assert(midi_log[base + 1][0] == 0x87 && midi_log[base + 1][1] == expected[p] && midi_log[base + 1][2] == 0);
            assert(smk37_pad_color(p, 0) != live_background(live_light_mode, p, live_lights.phase, &hue));
        }
    }
    assert(live_pad_id == 16 && live_pad_note == 44 && live_pad_velocity == 127);
    alias_enabled = 0;
    for (unsigned p = 11; p < 16; ++p) {
        unsigned base = midi_log_count;
        smk37_control_event(SMK37_PAD, p, 100);
        smk37_control_event(SMK37_PAD, p, 0);
        assert(midi_log_count == base + 2 && midi_log[base][1] == fallback[p-11]);
        assert(midi_log[base+1][1] == fallback[p-11]);
    }
    alias_enabled = 1;
    source_id = GROOVE_SAMPLE;
    pad_count = 8;
    for (unsigned p = 11; p < 16; ++p)
        assert(live_pad_pitch(pad_track, p) == groove_pad_note(pad_track, p));
    source_id = GROOVE_DX7;

    /* Verify all 16 pads emit balanced Note On/Off on a pitched track. */
    pad_track = KEY_TRACK;
    pad_count = 0;
    midi_log_count = 0;
    for (unsigned p = 0; p < 16; ++p) {
        unsigned base = midi_log_count;
        smk37_control_event(SMK37_PAD, p, 80);
        smk37_control_event(SMK37_PAD, p, 0);
        assert(midi_log_count == base + 2);
        assert(midi_log[base][0] == (0x90 | KEY_TRACK) && midi_log[base][1] == 48 + p && midi_log[base][2] == 80);
        assert(midi_log[base + 1][0] == (0x80 | KEY_TRACK) && midi_log[base + 1][1] == 48 + p && midi_log[base + 1][2] == 0);
    }
    smk37_controls_reset();
}

static void verify_rc5(void)
{
    uint8_t out[24], request[5] = {'L','E','D','4',0};
    unsigned n = 0;
    setup_live(LIVE_PLAY);
    tap_patch();
    for (unsigned i=0; i<128; ++i) {
        request[4]=(uint8_t)i;
        assert(live_profile(request,5,out,&n) < 0);
        assert(n == 0 && live_guide == 0 && live_latched);
    }
    assert(!live_profile(NULL,0,out,&n) && n==20 && !memcmp(out, "LFX\1",4));
    assert(!button_frame(0,1));
    assert(!button_frame(2,1) && live_guide==1);
    /* Release the modifier first. No synthetic home or save. */
    assert(!button_frame(0,0) && !button_frame(2,0));
    for(unsigned i=0; i<10; ++i) {
        assert(!button_frame(3,1) && live_guide==(i+1)%5+1);
        assert(!button_frame(3,0));
    }
    assert(!button_frame(2,1) && !button_frame(2,0) && !live_guide);
    /* The board polls BANK before OCT. If a release and new press
     * debounce together, keep the modified route for this scan only. */
    assert(!button_frame(0,1));
    struct fm1_controls frame;
    live_begin_scan();
    smk37_control_event(SMK37_BUTTON,0,0);
    smk37_control_event(SMK37_BUTTON,5,1);
    smk37_controls_snapshot(&frame);
    assert(!frame.buttons && live_key_shift==1);
    assert(!button_frame(5,0));
    live_begin_scan();
    smk37_control_event(SMK37_BUTTON,4,1);
    smk37_controls_snapshot(&frame);
    assert(frame.buttons == 1 && live_key_shift==1);
    assert(!button_frame(4,0));
    assert(!button_frame(0,1));
    for(unsigned i=0; i<20; ++i) {
        assert(!button_frame(5,1) && !button_frame(5,0));
    }
    assert(live_key_shift==12 && live_latched);
    assert(!button_frame(0,0));
    midi_log_count = 0;
    smk37_control_event(SMK37_KEY,12,100);
    assert(midi_log_count==1 && midi_log[0][1]==72);
    assert(!button_frame(0,1));
    for(unsigned i=0; i<28; ++i) {
        assert(!button_frame(4,1) && !button_frame(4,0));
    }
    assert(live_key_shift==-12 && live_latched);
    smk37_control_event(SMK37_KEY,12,0);
    assert(midi_log_count==2 && midi_log[1][1]==72);
    assert(!button_frame(4,1) && !button_frame(5,1));
    assert(!live_key_shift && !button_frame(0,0));
    assert(!button_frame(5,0) && !button_frame(4,0));
    assert(!button_frame(0,1) && !button_frame(5,1));
    assert(!button_frame(0,0) && !button_frame(5,0));
    assert(live_key_shift==1);
    tap_patch();
    smk37_control_event(SMK37_KEY,0,100);
    smk37_control_event(SMK37_KEY,0,0);
    assert(midi_log[2][1]==48 && midi_log[3][1]==48);
    tap_patch();
    assert(!button_frame(0,1) && !button_frame(2,1));
    assert(!button_frame(2,0) && !button_frame(0,0) && live_guide);
    /* LEFT is the guide exit. Pressing SEQ PLAY while still holding
     * LEFT must deliver the original emergency chord to OPEN. */
    assert(!button_frame(2,1) && !live_guide);
    unsigned both = HOME_BIT | (1U << 12);
    assert((button_frame(16,1) & both) == both);
    button_frame(2,0);button_frame(16,0);
    smk37_controls_panic();
    assert(!live_guide && !live_key_shift && !live_pad_id);
    puts("PASS RC5 guide, transpose boundaries, note ownership and obsolete USB request rejection");
}

int main(void)
{
    smk37_controls_reset();
    /* Exercise the previous mapping independently of the bundled profile. */
    memcpy(bindings, legacy_map, sizeof bindings);
    page_id = 1;
    f1(0);
    assert(!fm_calls && !fx_calls && !mixer_calls && !cc7_calls);
    f1(127);
    assert(fm_calls == 1 && last_track == FOCUS && last_field == 134 && last_delta == 31);
    assert(voice[134] == 31);

    local_on = 0;
    f1(0); f1(127);
    local_on = 1;
    source_id = GROOVE_303;
    f1(0); f1(127);
    assert(fm_calls == 1 && !fx_calls && !mixer_calls && !cc7_calls && !midi_calls);

    source_id = GROOVE_DX7;
    page_id = 2;
    f1(0);
    assert(!fx_calls);
    f1(127);
    assert(fx_calls == 1 && last_track == FOCUS && last_field == 0 && last_delta == 15);
    assert(sends[0] == 15 && !sends[1] && !mixer_calls && !cc7_calls && !midi_calls);

    /* A wheel uses the keyboard channel even if the editor focuses another track. */
    smk37_control_event(SMK37_FADER, 4, 92);
    assert(midi_calls == 1 && midi[0] == (0xe0 | KEY_TRACK) && midi[1] == 0 && midi[2] == 92);
    smk37_control_event(SMK37_FADER, 5, 85);
    assert(midi_calls == 2 && midi[0] == (0xb0 | KEY_TRACK) && midi[1] == 1 && midi[2] == 85);

    page_id = 0;
    f1(110); f1(95); f1(80);
    assert(!mixer_calls && !cc7_calls);
    f1(90);
    assert(mixer_calls == 1 && last_track == 0 && last_delta == 10);
    assert(cc7_calls == 1 && cc7_track == 0 && cc7_value == 90);

    smk37_control_event(SMK37_BUTTON, 1, 1);
    smk37_control_event(SMK37_BUTTON, 1, 0);
    assert(smk37_fader_bank() == 1);
    f1(78); f1(66);
    assert(mixer_calls == 1 && cc7_calls == 1);
    f1(75);
    assert(mixer_calls == 2 && last_track == 4 && last_delta == 9);
    assert(cc7_calls == 2 && cc7_track == 4 && cc7_value == 75);
    assert(fm_calls == 1 && fx_calls == 1 && midi_calls == 2);
    verify_editors();
    puts("PASS: OPEN slider dispatch, pickup, local gating, bank routing and wheels");
    verify_patch_controls();
    verify_patch_routing();
    verify_patch_guards();
    verify_daw();
    verify_batch();
    verify_mode_changes();
    puts("PASS: PATCH toggle, A-D banks, K5 pages, K8 master, FX faders, navigation and safety gates");
    check_pad_glow();
    check_pad_routing();
    verify_rc5();
    verify_rc6_volume();
    return 0;
}
