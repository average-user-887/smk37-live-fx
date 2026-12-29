/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
static void leds(const struct groove_view *v, unsigned visible)
{
    uint32_t bits = 0;
    unsigned first = step_first(v), blink = (frame_time / 250U) & 1U;
    if (visible == STEPS && !writing) {
        uint64_t lane =
            groove_pad_count(track) != 0 ? groove_drum_steps(track, drum) : v->active_steps;
        for (unsigned i = 0; i < 16; ++i)
            if ((lane >> (first + i)) & 1U)
                bits |= 1U << white_keys[i];
        if (v->playing && (v->play_step & ~15U) == first)
            bits ^= 1U << white_keys[v->play_step & 15U];
    } else if (visible == PRESET_BROWSER) {
        bits = 1U << white_keys[slot_ui.preset_slot];
    } else if (visible == SCENES) {
        for (unsigned i=0;i<8;++i)
            if (live_slots[i] && (live_next!=i+1 || blink)) bits|=1U<<white_keys[i];
    } else if (visible == MIX) {
        for (unsigned t = 0; t < 8; ++t) {
            if (frame_views[t].muted)
                bits |= 1U << white_keys[t];
            if (frame_views[t].solo)
                bits |= 1U << white_keys[t + 8];
        }
    }
#ifdef FM1_VIRTUAL_KEYS
    else
        for (unsigned key = 0; key < 27; ++key)
            if (key_note[key] != 0xff)
                bits |= 1U << key;
#endif
    if (visible == FM_EDIT) {
        for (unsigned i = 0; i < 10; ++i) bits &= ~(1U << edit_keys[i]);
        for (unsigned i = 0; i < 6; ++i)
            if (!(frame_controls.operators & (1U << i))) bits |= 1U << edit_keys[i];
        if (op < 8) {
            bits &= ~(1U << edit_keys[op]);
            if (!blink) bits |= 1U << edit_keys[op];
        }
        bits |= 1U << edit_keys[frame_controls.mono ? 8 : 9];
    } else if (visible == TONE_EDIT && v->type == GROOVE_303) {
        bits &= ~((1U << edit_keys[8]) | (1U << edit_keys[9]));
        bits |= 1U << edit_keys[v->mono ? 8 : 9];
    }
    uint32_t changed = bits ^ led_cache;
    for (unsigned key = 0; key < 27; ++key)
        if (changed & (1U << key))
            fm1_led_set(key + 14, (bits >> key) & 1U);
    led_cache = bits;
    unsigned step_pages = visible == STEPS || visible == ACTIONS;
    bits = ((step_pages ? first > 0 : octave < 0) << OCT_DOWN)
        | ((step_pages ? first + 16 < v->sequence_length : octave > 0) << OCT_UP)
        | ((visible == OVERVIEW) << HOME) | ((visible == EFFECTS) << FX)
        | ((groove_arp_enabled(track) != 0) << ARP)
        | ((visible == FM_EDIT && (fm_group == 4 || fm_group == 5)) << SCL)
        | ((visible == STEPS || visible == ACTIONS || visible == STEP_EDIT || visible == RHYTHM) << SEQ)
        | ((writing != 0) << REC)
        | ((v->playing != 0) << PLAY) | ((visible == MIX || visible == SCENES || visible == SOURCE || visible == PRESET_BROWSER || visible == PROJECT) << GLO)
        | ((visible == FM_EDIT || visible == TONE_EDIT || visible == FM_QUICK || visible == STEP_EDIT) << EDIT)
        | ((visible == FM_ENV) << ENV) | ((visible == FM_LFO) << LFO)
        ;
    changed = bits ^ button_led_cache;
    for (unsigned key = 0; key < 14; ++key)
        if (changed & (1U << key)) fm1_led_set(key, (bits >> key) & 1U);
    button_led_cache = (uint16_t)bits;
}
static void pad_map(const struct groove_view *v,unsigned kit)
{
    /* Address is physical. K3 selects an engine lane. Alternative MIDI
     * pitches share lanes, so their identities must come from the scanner. */
    unsigned last=live_pad_track==track?live_pad_id:0;
    int part=last ? groove_pad_index(track,live_pad_note):-1;
    unsigned match=last && (kit ? part==(int)drum : 1);
    const char *title=kit ? groove_pad_name(track,drum) :
        v->type==GROOVE_DX7 ? frame_fm_names[track] : source_names[v->type];
    text(7,58,title,strlen(title)>10?1:2,TEXT,BACK);
    if (last) {
        dim_text(141,61,"MIDI    VEL");
        small_number(169,61,live_pad_note,3,ACCENT);
        small_number(214,61,live_pad_velocity,3,TEXT);
    } else right(233,61,kit==8?"USB SAMPLES":kit?"808 KIT":"PITCHED PADS",1,DIM);
    for (unsigned i=0;i<16;++i) {
        unsigned x=6+29*(i&7), y=80+40*(i>>3), note=live_pad_pitch(track,i);
        if (kit==8 && i==8) break;
        unsigned active=match && last==i+1;
        unsigned ink=active?BACK:TEXT, bg=active?ACCENT:PANEL;
        step_paper(x,y,i,active?live_pad_velocity:0,active?BACK:DIM,bg);
        char name[12]={0};
        if (kit) {
            int lane=groove_pad_index(track,note);
            if (lane<0 || (unsigned)lane>=kit) continue;
            part_code(name,kit,(unsigned)lane);
            if (i>=11) text(x+17,y+2,"*",1,active?BACK:ACCENT,bg);
            if (!match && drum==i) frame(x,y,25,34,ACCENT);
        } else if (note<128) note_name(note,name);
        else strcpy(name,"--");
        if (name[2] && !name[3]) add_op(x+1,y+13,24,12,ink,bg,name);
        else center(x+13,y+(name[2]?15:12),name,name[2]?1:2,ink,bg);
    }
    if (kit==8) {
        plain_text(7,124,"01-08    PLAY SAMPLE SLOTS");
        dim_text(7,141,"09-16    UNUSED ON THIS TRACK");
    }
}
static void instrument(const struct groove_view *v)
{
    if (page==OVERVIEW && !live_latched) {
        unsigned kit=groove_pad_count(track);
        heading(pad_focus?"PADS":"KEYS",0,1);
        if (pad_focus) pad_map(v,kit);
        else {
            text(7,62,kit?groove_pad_name(track,drum):source_names[v->type],2,ACCENT,BACK);
            harmony(live_keys());
            dim_text(7,135,kit==8?"C TO C    WHITE KEYS   SLOTS 1-8":"PARA FOR SOUND    SEQ FOR STEPS");
        }
        seq_knobs(v);
        hint=kit==11 && pad_focus?"* ALT NOTE   SAME LANE   REC START":
            "NOTE REPEAT SWAP     SEQ REC START";
    } else {
        unsigned banks=page==OVERVIEW && !live_sound;
        heading(page==FM_QUICK?"PARA":banks?"PATCH":"PATCH SOUND",page==FM_QUICK?0:live_sound,page==FM_QUICK?1:2);
        player(v);
        mapped_controls(v,banks);
        hint=page==FM_QUICK?"HOLD PARA FOR MORE":live_daw?"DAW ON    FADER BANK FOR FX":"SEQ REC TO START     KNOB BANK HELP";
    }
}
static const char *playing_hint(const struct groove_view *v)
{
    if (groove_track_role(track)==GROOVE_TRACK_OFF) return "OFF   GLOBE THEN RIGHT TWICE";
    if (page==STEPS && seq_page>=4 && !smk37_pad_steps()) return hint;
    if (v->clock_mode && v->clock_state!=GROOVE_CLOCK_LOCKED && !v->playing)
        return "WAIT MIDI    GLOBE AND SYNC FOR INT";
    if (frame_count) return "PLAY OR REC CANCELS COUNT";
    if (writing) return page==STEPS?hint:"RECORDING    REC TO FINISH";
    if (groove_track_role(track)==GROOVE_TRACK_PLAY) return "LIVE   REC FOR SOURCE";
    if (!fm1_engine_output_level()) return "MUTED   K8 MASTER";
    if (!v->ready) return "SOURCE NOT READY";
    if (v->muted) return "MUTED   GLOBE THEN PAD 1-8";
    if (!v->audible) return "SOLO ACTIVE   CHECK MIX";
    if (!v->volume) return "LEVEL ZERO   GLOBE FOR MIX";
    if (smk37_performance_track(0)!=smk37_performance_track(1) &&
        groove_midi_input_channel(smk37_performance_track(0))==
        groove_midi_input_channel(smk37_performance_track(1)))
        return "SAME CH    HOLD GLOBE THEN PAD";
    return hint;
}
static void draw(const struct fm1_ble_status *ble)
{
    unsigned visible=page;
    frame_time=fm1_millis();
    if (visible != STEPS || seq_banner != seq_page + 1U ||
        (int32_t)(frame_time - seq_until) >= 0) seq_banner = 0;
    if (notice && (int32_t)(frame_time - notice_until) >= 0) notice = NULL;
    if (visible == BLE) {
        fm1_bluetooth_get_status(&frame_radio);
        frame_radio_flags = groove_settings_radio_flags();
        frame_radio_role = groove_settings_role_value();
        memset(frame_devices, 0, sizeof frame_devices);
        for (unsigned i = 0; i < ble->count && i < FM1_BLE_MAX_DEVICES; ++i)
            fm1_ble_get_device(i, &frame_devices[i]);
    }
    for (unsigned t=0;t<GROOVE_TRACKS;++t) if (t==track || visible==MIX)
        groove_get_view(t,cursor,&frame_views[t]);
    const struct groove_view *v=&frame_views[track];
    if (visible == EFFECTS) groove_effects_get(frame_effects);
    memset(frame_patch, 0, sizeof frame_patch);
    memset(&frame_controls, 0, sizeof frame_controls);
    if (visible == TONE_EDIT || (visible == FM_ENV && groove_source_type(track) != GROOVE_DX7))
        groove_tone_copy(track, tone_part(), frame_patch);
    else if (visible == FM_LFO && groove_source_type(track) != GROOVE_DX7)
        groove_lfo_copy(track, frame_patch);
    else if (v->type==GROOVE_DX7) {
        groove_fm_copy(track,frame_patch,&frame_controls);
        char *name=frame_fm_names[track];
        memcpy(name,frame_patch+145,10);
        unsigned n=10;
        while (n && name[n-1]==' ') --n;
        name[n]=0;
    }
    frame_meter = live_ble_meter();
    if ((frame_meter >> 24) == 3) {
        unsigned mask = GROOVE_RADIO_ON | GROOVE_RADIO_MIDI;
        unsigned gate = (groove_settings_radio_flags() & mask) != mask ? 5 :
            groove_settings_role_value() == FM1_BLE_CENTRAL ? 6 :
            ble->state == FM1_BLE_ADVERTISING ? 7 :
            ble->state == FM1_BLE_CONNECTED ? 8 : 3;
        frame_meter = (frame_meter & 0x00ffffff) | (gate << 24);
    }
    (void)smk37_live_page();
    leds(v,visible);
    struct display_list *before=scene;
    scene=before==lists?lists+1:lists;
    scene->count=scene->used=paint_priority=0;
#ifdef FM1_HOST_TEST
    memset(web_knobs,0,sizeof web_knobs);
#endif
    frame_count=(groove_sequence_count_in()+3U)/4U;
    if (frame_count>4U) frame_count=4U;
    hint="KNOB BANK HELP     PATCH EXIT";
    status_line(v);
#ifdef SMK37_WHEEL_DEVICE
    if (smk37_cal_step) {
        heading("WHEEL CAL",smk37_cal_step-1,3);
        text(7,66,smk37_cal_step==3?"PITCH UP":"PITCH REST",2,TEXT,BACK);
        text(7,102,smk37_cal_step==2?"MOD MAX":"MOD MIN",2,ACCENT,BACK);
        hint="GLOBE NEXT   PATCH EXIT";
    } else
#endif
    if (live_guide) help_draw();
    else {
        switch (page) {
        case OVERVIEW: case FM_QUICK: instrument(v); break;
        case STEPS: sequencer(v); break;
        case MIX: mixer(); break;
        case SCENES: scenes_draw(); break;
        case PROJECT: case PRESET_BROWSER: projects(page==PROJECT); break;
        case EFFECTS: effects(v); break;
        case ARP_EDIT: arp(); break;
        case BLE: draw_ble(ble); break;
        case NAME: patch_name(); break;
        case SOURCE: source_draw(); break;
        case ACTIONS: tools_draw(); break;
        default: voice_editor(v); break;
        }
        if (page==OVERVIEW || page==STEPS || page==FM_QUICK) hint=playing_hint(v);
    }
    message_line();
    commit_list(before);
}
