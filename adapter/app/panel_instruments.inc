/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Engine adapters and instrument ownership. All settings are changed on
 * the control task. The audio path has no dependency on the renderer. */
#ifdef FM1_VIRTUAL_KEYS
static int release_keys_except(uint32_t keep)
{
    for (unsigned key = 0; key < 27; ++key)
        if (key_note[key] != 0xff && !(keep & (1U << key))) {
            if (!post((uint8_t)(0x80 + groove_midi_input_channel(key_track[key])), key_note[key], 0, 3))
                return 0;
            key_note[key] = 0xff;
            project_keys &= ~(1U << key);
        }
    return 1;
}
static int release_keys(void) { return release_keys_except(0); }
static uint32_t held_play_keys(void)
{
    unsigned channels = 0; uint32_t keep = 0;
    for (unsigned t = 0; t < GROOVE_TRACKS; ++t)
        if (groove_track_role(t) == GROOVE_TRACK_PLAY) channels |= 1U << groove_midi_input_channel(t);
    for (unsigned key = 0; key < 27; ++key)
        if (key_note[key] != 0xff && (channels & (1U << groove_midi_input_channel(key_track[key]))))
            keep |= 1U << key;
    return keep;
}
static void clear_virtual_keys(void) { memset(key_note, 0xff, sizeof key_note); }
#else
static int release_keys_except(uint32_t keep) { (void)keep; return 1; }
static int release_keys(void) { return 1; }
static uint32_t held_play_keys(void) { return 0; }
static void clear_virtual_keys(void) {}
#endif
/* This is called after an explicit replacement decision. */
static int preset_load(unsigned start, uint32_t now, unsigned confirmed)
{
    if (groove_project_dirty() && !confirmed) { page = PRESET_BROWSER; return 0; }
    project_result = slot_ui.preset_bank ? groove_factory_load(slot_ui.preset_slot) : groove_project_load_slot(slot_ui.preset_slot);
    if (project_result) { page = PRESET_BROWSER; return project_result; }
    uint32_t keep = held_play_keys();
    /* A physical key can feed Normal and Play together. The project has
     * retired Normal voices; retain its original pitch until key release. */
    if (!release_keys_except(keep)) return -1;
    project_keys = keep;
    blocked_keys |= previous_keys & ~keep;
    slot_ui.preset_loaded = 1;
    slot_ui.preset_project_revision = groove_project_revision();
    slot_ui.preset_current_slot = slot_ui.preset_slot; slot_ui.preset_current_bank = slot_ui.preset_bank;
    writing = cursor = drum = advanced_edit = 0; step_follow = 1;
    memset(operator_page, 0, sizeof operator_page);
    memset(operator_selected, 0, sizeof operator_selected);
    memset(lfo_page, 0, sizeof lfo_page);
    memset(tone_pages, 0, sizeof tone_pages);
    memset(drum_parts, 0, sizeof drum_parts);
    selected_note = groove_pad_count(track) ? groove_pad_note(track, 0) : 60;
    page = music_page = OVERVIEW;
    announce(start ? "LOADED, PLAYING" : "LOADED  SEQ PLAY TO START", now + 2000U);
    if (start) {
        struct groove_view view; current_view(&view);
        /* A live Play session keeps its transport during project replacement.
         * Sending Start again would rewind that clock and restart its ARP. */
        if (!view.playing && !post(0xfa, 0, 0, 1)) return -1;
    }
    return 0;
}
static void toggle_step(unsigned step)
{
    struct groove_view v;
    groove_get_view(track, step, &v);
    unsigned enabled =
        groove_pad_count(track) != 0 ? (v.step.drums & (1U << drum)) != 0 : v.step.velocity != 0;
    if (!groove_pad_count(track) && enabled) selected_note = v.step.note;
    if (groove_track_role(track)) { result("SET ROLE TO PROJECT FOR GRID"); return; }
    if (groove_pad_count(track)) selected_note=groove_pad_note(track,drum);
    groove_sequence_edit(track, step, selected_note, enabled ? 0 : 100);
    cursor = step;
    step_follow = 0;
    if (page != TONE_EDIT && groove_pad_count(track)) drum_parts[track] = (uint8_t)drum;
}
void groove_screen_init(void)
{
    live_labels_init();
    smk37_controls_reset();
    track = cursor = drum = writing = page = fm_group = op = 0;
    memset(live_slots,0,sizeof live_slots);
    live_pass=live_next=scene_slot=music_page=effects_page=live_map=0;
    invalid_list=0;
    scene=lists;
    scene->count=scene->used=0;
    selected_note = 60;
    step_follow = 1;
    transport_seen = 0;
    notice = NULL;
    octave = 0;
    instrument_track[0]=0; instrument_track[1]=7;
    instrument_octave[0]=instrument_octave[1]=0; pad_focus=0;
    source_preview = action = action_confirm = tone_clip_ready = 0;
    seq_banner = seq_page = arp_page = 0;
    panel_modes_seen = 0; fader_feedback_seen = 0;
    previous_buttons = previous_keys = blocked_keys = retry_reset = 0;
    radio_ui.device=radio_ui.input_seen=radio_ui.view=radio_ui.action=0;
    radio_ui.result = source_result = 0;
    radio_ui.forget = radio_ui.stage = radio_ui.seconds = 0;
    radio_ui.stage_since = fm1_millis();
    struct fm1_engine_stats health;
    fm1_engine_stats_read(&health);
    health_ui.output = groove_midi_dropped();
    health_ui.at = fm1_millis(); health_ui.underruns = health.underruns; health_ui.dropped = health.midi_dropped;
    struct fm1_audio_stats dma;
    fm1_audio_stats_read(&dma);
    health_ui.dma = dma.overruns; health_ui.adapted = 0;
    project_result = 0;
    slot_ui.project_reload = slot_ui.project_operation = 0;
    slot_ui.project_slot = slot_ui.project_factory = slot_ui.name_cursor = 0;
    slot_ui.preset_slot = slot_ui.preset_loaded = 0;
    slot_ui.preset_bank = 1;
    slot_ui.preset_current_slot = 0; slot_ui.preset_current_bank = 1;
    advanced_edit=0;
    memset(project_stored,0,sizeof project_stored);
    refresh=1;
    led_cache = button_led_cache = 0;
    clear_virtual_keys(); project_keys = 0;
    memset(operator_page, 0, sizeof operator_page);
    memset(operator_selected, 0, sizeof operator_selected);
    memset(lfo_page, 0, sizeof lfo_page);
    memset(tone_pages, 0, sizeof tone_pages);
    memset(drum_parts, 0, sizeof drum_parts);
    operator_held = operator_long = 0;
    memset(paint_left, FM1_SCREEN_WIDTH, sizeof paint_left);
    memset(paint_right, 0, sizeof paint_right);
    paint_next = paint_priority = 0;
    memset(encoder_direction, 0, sizeof encoder_direction);
    memset(encoder_speed, 0, sizeof encoder_speed);
    fm1_controls_init();
    for (unsigned key = 0; key < 41; ++key) fm1_led_set(key, 0);
    fm1_screen_init();
    live_latched = 1;
    struct fm1_ble_status ble = {0};
    fm1_ble_get_status(&ble);
    draw(&ble);
    paint_flush();
    frame_ms = fm1_millis();
}
static void select_track(int delta)
{
    unsigned before = track;
    track = (unsigned)clamp((int)track + delta, 0, 7);
    unsigned type = groove_source_type(track), pads = groove_pad_count(track);
    /* Only PAD / STEP changes instrument focus. Selecting the Pad track with
     * KEY may audition the same sound, but must not reassign Pad or pin KEY. */
    if (page == FM_QUICK && type != GROOVE_DX7) page = TONE_EDIT;
    if (page == TONE_EDIT && !advanced_edit && type == GROOVE_DX7) page = FM_QUICK;
    if ((type != GROOVE_DX7 && page == FM_EDIT) ||
        (type == GROOVE_DX7 && page == TONE_EDIT)) page = OVERVIEW;
    if (before != track) {
        if(track!=instrument_track[pad_focus]) {
            instrument_track[pad_focus]=(uint8_t)track;
            groove_settings_panel_changed();
        }
        cursor %= groove_sequence_length(track);
        source_result=0;
        drum = drum_parts[track] < pads ? drum_parts[track] : 0;
        if (!pads && groove_pad_count(before)) selected_note = 60;
    }
    if (pads) {
        drum %= pads;
        selected_note = groove_pad_note(track, drum);
    }
}
void groove_screen_tap(uint32_t now)
{
    int bpm = groove_tempo_tap(now);
    if (bpm>0) say_value("TEMPO ",bpm,1);
    else announce(bpm<0?"MIDI CONTROLS TEMPO":"TAP FX AGAIN",now+1500U);
}
static __attribute__((noinline)) void tone_control(const struct fm1_controls *controls, uint32_t key_down)
{
    if (page == TONE_EDIT && groove_source_type(track) == GROOVE_303)
        for (unsigned i = 8; i < 10; ++i)
            if ((key_down & ~blocked_keys) & (1U << edit_keys[i]))
                groove_mono_set(track, i == 8);
    if (groove_pad_count(track) != 0) {
        drum_parts[track] = (uint8_t)clamp(
            (int)drum_parts[track] + controls->encoders[6], 0,
            groove_source_type(track) == GROOVE_808 ? GROOVE_DRUMS - (page == FM_ENV)
                                                    : groove_pad_count(track) - 1);
#ifdef FM1_VIRTUAL_KEYS
        for (unsigned key = 0; key < 27; ++key)
            if ((key_down & ~blocked_keys) & (1U << key))
                smk37_screen_note(track,groove_key_note(track,key,octave));
#endif
        if (drum_parts[track] < groove_pad_count(track)) {
            drum = drum_parts[track];
            selected_note = groove_pad_note(track, drum);
        }
    }
    unsigned slot = tone_slot(), count = groove_tone_count(track, tone_part());
    int direction = page == TONE_EDIT && advanced_edit ? (controls->encoders[1] > 0) - (controls->encoders[1] < 0) : 0;
    if (page==TONE_EDIT && !advanced_edit) tone_pages[track][slot] = 0;
    tone_pages[track][slot] = (uint8_t)clamp(
        (int)tone_pages[track][slot] + direction, 0, (int)((count - 1) / 4));
    for (unsigned col = 0; col < 4; ++col)
        if (controls->encoders[2 + col]) {
            unsigned parameter = tone_parameter(col);
            const fm1_param_t *p =
                groove_tone_parameter(track, tone_part(), parameter);
            if (p)
                groove_tone_edit(
                    track, tone_part(), parameter,
                    p->names ? controls->encoders[2 + col]
                             : fm_encoder_delta(2 + col, controls->encoders[2 + col]));
        }
}
static __attribute__((noinline)) void fm_control(const struct fm1_controls *controls, uint32_t key_down, uint32_t now)
{
    if (page == FM_EDIT) {
        for (unsigned i = 0; i < 10; ++i) {
            uint32_t bit = 1U << edit_keys[i];
            if ((key_down & ~blocked_keys) & bit) {
                if (i < 8)
                    operator_selected[track] = (uint8_t)i;
                else
                    groove_mono_set(track, i == 8);
                if (i < 6) {
                    operator_time[i] = now;
                    operator_held |= 1U << i;
                    operator_long &= ~(1U << i);
                }
            }
            if (i < 6) {
                if (!(controls->keys & bit) || (blocked_keys & bit))
                    operator_held &= ~(1U << i);
                if ((operator_held & ~operator_long & (1U << i)) &&
                    now - operator_time[i] >= 500U) {
                    groove_operator_toggle(track, i);
                    operator_long |= 1U << i;
                }
            }
        }
        op = operator_selected[track];
        unsigned limit = op < 6 ? 5 : op == 6 ? 1 : 0;
        int direction = (controls->encoders[1] > 0) - (controls->encoders[1] < 0);
        operator_page[track][op] = (uint8_t)clamp(
            (int)operator_page[track][op] + direction, 0, (int)limit);
        fm_group = op < 6    ? operator_page[track][op]
                   : op == 6 ? 6 + operator_page[track][op]
                             : 8;
    } else if (page == FM_LFO) {
        lfo_page[track] =
            (uint8_t)clamp((int)lfo_page[track] + controls->encoders[1], 0, 1);
        fm_group = 9 + lfo_page[track];
    }
    for (unsigned col = 0; col < 4; ++col)
        if (controls->encoders[2 + col]) {
            if (page == FM_ENV)
                groove_adsr_edit(track, col,
                                 fm_encoder_delta(2 + col, controls->encoders[2 + col]));
            else
                groove_fm_edit(track, fm_parameter(col),
                               fm_encoder_delta(2 + col, controls->encoders[2 + col]));
        }
}

static void cancel_question(void)
{
    slot_ui.project_reload=action_confirm=radio_ui.forget=0;
}
static void sync_surface(void)
{
    live_map=page==EFFECTS && effects_page>=3 ? effects_page-2 : 0;
    if (page!=OVERVIEW || pad_focus || groove_source_type(track)!=GROOVE_DX7) live_latched=live_sound=0;
    else live_latched=1;
    if (page!=STEPS) seq_banner=0;
}
unsigned smk37_live_page(void)
{
    live_map=page==EFFECTS && effects_page>=3 ? effects_page-2 : 0;
    if (page==MIX) return LIVE_MIXER;
    if (page == OVERVIEW) return LIVE_PLAY;
    if (page == FM_QUICK) return LIVE_QUICK;
    if (page == EFFECTS && !effects_page) return LIVE_SENDS;
    if (page == NAME || page == PROJECT || page == PRESET_BROWSER ||
        page == SOURCE || page == SCENES || page == BLE || page == ACTIONS) return LIVE_MENU;
    return LIVE_AUX;
}
unsigned smk37_screen_track(void) { return track; }
int smk37_screen_octave(void) { return octave; }
unsigned smk37_performance_track(unsigned pad)
{ return pad==pad_focus?track:instrument_track[pad]; }
int smk37_performance_octave(unsigned pad)
{ return pad==pad_focus?octave:instrument_octave[pad]; }
unsigned smk37_pad_focus(void) { return pad_focus; }
void smk37_screen_note(unsigned owner,unsigned note)
{
    /* SMK37's chromatic keys bypass FM1's legacy panel-key bitmap. Follow the
     * sounding note without letting the other instrument steal this editor. */
    cancel_question();
    if(owner!=track)return;
    if (page==STEPS || page==OVERVIEW) selected_note=note;
    if (page!=FM_ENV && page!=TONE_EDIT && page!=STEPS && page!=OVERVIEW) return;
    int part=groove_pad_index(track,note);
    if(part<0 || part==drum_parts[track])return;
    drum_parts[track]=(uint8_t)part;drum=(unsigned)part;
    /* Draw and web-context signatures already include the selected part. */
    memset(encoder_direction,0,sizeof encoder_direction);
}
void smk37_panel_preferences_read(uint8_t data[4])
{
    for(unsigned i=0;i<2;++i) {
        data[i]=(uint8_t)smk37_performance_track(i);
        data[i+2]=(uint8_t)(smk37_performance_octave(i)+2);
    }
    /* Legacy panel records have zeros in the two new bits. */
    data[0] |= (uint8_t)(live_light_mode << 3);
}
void smk37_panel_preferences_apply(const uint8_t data[4])
{
    live_light_mode = (data[0] >> 3) & 3U;
    for(unsigned i=0;i<2;++i) {
        /* Keep T1 on the keys at power-up. Respect pad and octave settings. */
        instrument_track[i] = i ? data[i] : 0;
        instrument_octave[i] = (int)data[i+2]-2;
    }
    track=instrument_track[pad_focus];octave=instrument_octave[pad_focus];
    /* Settings may become available after the screen's first frame. */
    if (page == OVERVIEW && !pad_focus && !previous_buttons) live_latched = 1;
    refresh=1;
}
/* A local take belongs to one focused part. Close it before moving the
 * panel to a different part. Keep an existing loop going after punch-out. */
static int finish_before_switch(void)
{
    if (!writing) return 1;
    live_pass=writing=live_single=0;
    groove_edit_record(0,track,cursor);
    return !groove_sequence_count_in() || post(0xfc,0,0,1);
}
void smk37_screen_pad_mode(unsigned steps,unsigned swap)
{
    unsigned finish=swap && writing;
    if (finish && !finish_before_switch()) return;
    if (!release_keys()) return;
    blocked_keys|=previous_keys;
    if (swap) {
        instrument_track[pad_focus]=(uint8_t)track;
        instrument_octave[pad_focus]=(int8_t)octave;
        pad_focus^=1;
        select_track((int)instrument_track[pad_focus]-(int)track);
        octave=instrument_octave[pad_focus];
    }
    cancel_question();
    if (steps && (page!=STEPS || (seq_page!=1 && seq_page!=3))) seq_page=0;
    if (swap && page!=STEPS) seq_page=0;
    page=music_page=(writing || steps || page==STEPS)?STEPS:OVERVIEW;
    if (page!=STEPS) seq_page=0;
    sync_surface();
    result(finish ? pad_focus?"REC OFF    PADS SELECTED":"REC OFF    KEYS SELECTED" :
        steps?"GRID ON":swap?pad_focus?"PADS SELECTED":"KEYS SELECTED":"GRID OFF");
}
int smk37_patch_home(void)
{
    unsigned finish=writing && pad_focus;
    if (finish && !finish_before_switch()) return -1;
    if (!release_keys()) return -1;
    blocked_keys|=previous_keys;
    cancel_question();
    if (pad_focus) {
        instrument_octave[1]=(int8_t)octave;
        pad_focus=0;
        octave=instrument_octave[0];
    }
    page=music_page=OVERVIEW;
    select_track((int)instrument_track[0]-(int)track);
    live_sound=seq_page=0;
    sync_surface();
    result(finish?"REC OFF    PATCH":writing?"REC STILL ON   REC TO FINISH":"PATCH");
    return 1;
}
unsigned smk37_screen_pad_key(unsigned pad)
{
    if (pad>=16 || (page==STEPS && (!smk37_pad_steps() || writing))) return 255;
    if (page==FM_EDIT && pad<10) return edit_keys[pad];
    if (page==FM_EDIT || page==TONE_EDIT) return 255;
    return navigation_mode()?white_keys[pad]:255;
}
int smk37_screen_pad(unsigned pad,unsigned velocity,unsigned steps)
{
    (void)velocity;
    if (!steps || writing || page!=STEPS) return 0;
    if (pad>=16) return 1;
    struct groove_view v;
    current_view(&v);
    unsigned next=step_first(&v)+pad;
    if (next>=v.sequence_length) return 1;
    if (seq_page==1 || seq_page==3) { cursor=next; step_follow=0; }
    else toggle_step(next);
    return 1;
}
void smk37_screen_page(unsigned target)
{
    if (!release_keys()) return;
    blocked_keys|=previous_keys;
    cancel_question();
    notice=NULL;
    page=target==SMK37_PAGE_BLUETOOTH?BLE:target==SMK37_PAGE_MIDI?STEPS:SOURCE;
    if (page==BLE) { radio_ui.view=radio_ui.action=0; radio_ui.result=0; }
    else if (page==STEPS) { music_page=STEPS; seq_page=5; }
    else { source_preview=groove_source_type(track); source_result=0; }
    sync_surface();
}
/* The only piano legends that own a settings action are CHN 1..16 and
 * the boxed SYNC directly above PRE 1. Captured releases stay silent. */
void smk37_screen_shortcut(unsigned id)
{
    cancel_question();
    if (id==34) { result("END REC BEFORE GRID"); return; }
    struct groove_view v;
    current_view(&v);
    if (v.playing || writing || groove_edit_recording()) { result("STOP BEFORE MIDI SETUP"); return; }
    if (id>=33 || previous_keys) { result("RELEASE KEYS AND PADS"); return; }
    if (id==16) {
        groove_settings_clock(groove_clock_mode()?GROOVE_CLOCK_INTERNAL:GROOVE_CLOCK_MIDI);
        result(groove_clock_mode()?"SYNC MIDI":"SYNC INT");
        return;
    }
    unsigned pad=id>16, ch=pad?id-17:id, owner=smk37_performance_track(pad);
    int current=(int)groove_midi_input_channel(owner);
    if (groove_settings_track(owner,1,(int)ch-current)) { result("CHANNEL BUSY"); return; }
    groove_settings_midi(owner,1,(int)ch-(int)groove_midi_setting(owner,1));
    say_value(smk37_performance_track(!pad)==owner?"SHARED CH ":pad?"PADS CH ":"KEYS CH ",ch+1,2);
}
