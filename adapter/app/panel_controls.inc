/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Transport is global. One tap begins a take. The stopped STEP page is
 * the one explicit exception, so a tap on PLAY never edits a single cell. */
static int record_command(unsigned once)
{
    if (writing) {
        live_pass=writing=live_single=0;
        groove_edit_record(0,track,cursor);
        if (groove_sequence_count_in()) {
            result("COUNT CANCELLED");
            return post(0xfc,0,0,1);
        }
        result(transport_seen?"REC OFF   LOOP PLAYING":"STEP ENTRY OFF");
        return 1;
    }
    unsigned step=!once && !transport_seen && page==STEPS && seq_page==1;
    if (groove_track_role(track)) {
        smk37_screen_page(SMK37_PAGE_SOURCE);
        result(transport_seen?"STOP PLAY    K2 LEFT TO PROJECT":"K2 LEFT TO PROJECT    THEN REC");
        return 1;
    }
    if (!step && !transport_seen && waiting_for_clock) {
        page=music_page=STEPS;
        seq_page=4;
        result("WAIT MIDI    GLOBE AND SYNC FOR INT");
        return 1;
    }
    page=music_page=STEPS;
    if (!step) seq_page=0;
    step_follow=!step;
    live_single=1; /* Both panel entry modes own one instrument. */
    if (!step && !transport_seen) cursor=0;
    writing=1;
    live_pass=once?(transport_seen?1:2):0;
    if (live_pass==1) last_position=groove_sequence_record_position(track);
    else groove_edit_record(1,track,cursor);
    if (!step && !transport_seen && !post(0xfa,0,0,1)) {
        live_pass=writing=live_single=0;
        groove_edit_record(0,track,0);
        return 0;
    }
    if (!step && !transport_seen) return 1;
    result(once?"ONE LOOP AT STEP 01":step?"STEP ENTRY ON":"OVERDUB ON");
    return 1;
}
static int play_command(void)
{
    if (transport_seen || writing) {
        live_pass=writing=live_single=0;
        groove_edit_record(0,track,cursor);
    }
    if (!transport_seen && waiting_for_clock) { result("WAIT MIDI    GLOBE AND SYNC FOR INT"); return 1; }
    result(transport_seen ? groove_sequence_count_in()?"COUNT CANCELLED":"PAUSED":"PLAY");
    return post(transport_seen?0xfc:0xfb,0,0,1);
}
static int apply_controls(const struct fm1_controls *controls,uint32_t now,const struct fm1_ble_status *ble)
{
    uint32_t pressed=controls->buttons&~previous_buttons;
    uint32_t old_keys=previous_keys,key_down=controls->keys&~old_keys;
    unsigned old_page=page,old_mode=navigation_mode();
    previous_buttons=controls->buttons;
    previous_keys=controls->keys;
    blocked_keys&=controls->keys;
    int oct_delta=!!(pressed&BUTTON(OCT_UP))-!!(pressed&BUTTON(OCT_DOWN));
    int arrow=controls->encoders[1];
    unsigned motion=encoder_active(controls->encoders);
    if (key_down) cancel_question();
    if (pressed || motion) {
        notice=NULL;
        seq_banner=0;
        if (pressed!=BUTTON(GLO) || motion) cancel_question();
    }
#ifdef SMK37_WHEEL_DEVICE
    if (smk37_cal_step) {
        unsigned cancel=pressed&(BUTTON(HOME)|BUTTON(PANIC));
        if (pressed==BUTTON(GLO) && (writing || !groove_performance_idle(100))) {
            result("STOP AND RELEASE KEYS");
            return 1;
        }
        if (pressed) result(smk37_wheel_step(0,pressed==BUTTON(GLO),!!cancel));
        if (!(pressed&BUTTON(PANIC))) return 1;
    }
#endif
    if (retry_reset) {
        blocked_keys=controls->keys;
        if (!post(0xff,0,0,1)) return 0;
        retry_reset=0;
        clear_virtual_keys(); project_keys=0;
    }
    if (page==OVERVIEW || page==STEPS) music_page=page;
    if (page==NAME && groove_source_type(track)!=GROOVE_DX7) page=OVERVIEW;
    if (pressed&BUTTON(PANIC)) {
        live_pass=writing=live_single=cursor=0;
        groove_edit_record(0,track,0);
        if (!post(0xff,0,0,1)) return 0;
        clear_virtual_keys(); project_keys=0;
        blocked_keys=controls->keys;
        result("ALL OFF    REWOUND");
    } else if (pressed&BUTTON(HELP)) {
        refresh=1;
    } else if (live_guide) {
        /* K8 and note releases are still sampled with the guide open. */
    } else if (pressed&(BUTTON(REC)|BUTTON(ONE_PASS))) {
        if (!record_command(!!(pressed&BUTTON(ONE_PASS)))) return 0;
    } else if (pressed&BUTTON(PLAY)) {
        if (!play_command()) return 0;
    } else if (pressed&BUTTON(DAW)) result(live_daw?"DAW ON   CC 20-23":"FADERS FX");
    else if (pressed&BUTTON(TRANSPOSE)) say_value("SEMI ",live_key_shift,2);
    else if (pressed&BUTTON(SEQ)) {
        page=music_page=STEPS;
        seq_page=0;
        step_follow=1;
    } else if (pressed&BUTTON(TOOLS)) {
        if (writing) result("END REC BEFORE TOOLS");
        else { page=ACTIONS; action=14; }
    } else if (pressed&BUTTON(FX)) {
        if (page==EFFECTS && effects_page==2) groove_screen_tap(now);
        else { page=EFFECTS; effects_page=0; }
    } else if (pressed&BUTTON(ARP)) {
        groove_arp_set(track,!groove_arp_enabled(track));
        result(groove_arp_enabled(track)?"ARP ON    HOLD ARP TO EDIT":"ARP OFF");
    } else if (pressed&BUTTON(ARP_SETUP)) { page=ARP_EDIT; arp_page=0; }
    else if (pressed&(BUTTON(EDIT)|BUTTON(DEEP)|BUTTON(SCL))) {
        advanced_edit=!(pressed&BUTTON(EDIT));
        if (groove_source_type(track)==GROOVE_DX7) {
            page=advanced_edit?FM_EDIT:FM_QUICK;
            op=(pressed&BUTTON(SCL))?0:operator_selected[track];
            operator_selected[track]=op;
            if (pressed&BUTTON(SCL)) operator_page[track][op]=4;
            fm_group=op<6?operator_page[track][op]:op==6?6+operator_page[track][op]:8;
        } else {
            page=TONE_EDIT;
            if (groove_pad_count(track)) drum_parts[track]=(uint8_t)drum;
            if (!advanced_edit) tone_pages[track][tone_slot()]=0;
            if (pressed&BUTTON(SCL)) tone_pages[track][tone_slot()]=groove_source_type(track)==GROOVE_303;
        }
    } else if (pressed&BUTTON(ENV)) {
        page=FM_ENV;
        if (groove_pad_count(track)) drum_parts[track]=drum;
    } else if (arrow) page_arrow(arrow>0?1:-1);
    else if (pressed&BUTTON(GLO)) {
        if (page==SCENES) {
            if (live_next) result("CANCEL QUEUE FIRST");
            else if (live_slots[scene_slot] && !action_confirm) action_confirm=1;
            else {
                live_slots[scene_slot]=live_mix();
                action_confirm=0;
                say_value("STORED SCENE ",scene_slot+1,1);
            }
        } else if (page==PROJECT || page==PRESET_BROWSER || page==SOURCE) library_confirm(now);
        else if (page==ACTIONS) { if (!tools_apply()) return 0; }
        else if (page==BLE) bluetooth(controls->encoders+2,1,ble);
        else {
            page=page==MIX?music_page:MIX;
            if (page==MIX) result("PADS 1-8 MUTE    9-16 SOLO");
        }
    } else if (page==BLE) bluetooth(controls->encoders+2,0,ble);
    else {
        if (oct_delta && page!=STEPS && page!=ACTIONS) {
            octave=clamp(octave+oct_delta,-2,2);
            groove_settings_panel_changed();
            say_value("OCTAVE ",octave,1);
        }
        edit_values(controls,key_down&~blocked_keys,oct_delta,now);
    }
    if (page!=old_page) cancel_question();
    sync_surface();
    if (page!=FM_EDIT) operator_held=operator_long=0;
    if (!writing) live_single=0;
    groove_edit_record(writing && live_pass!=1,track,cursor);
    unsigned mode=navigation_mode();
    if (mode != old_mode || page != old_page) {
        /* Browsing an unsaved arrangement is not a note-off. Keep only the
         * original LIVE keys through preview, confirmation and cancellation.
         * New presses remain navigation keys until the browser closes. */
        uint32_t keep = page == PRESET_BROWSER ? held_play_keys() :
            (old_page == PRESET_BROWSER && page == OVERVIEW ? project_keys : 0);
        blocked_keys |= old_keys & ~keep;
        if (!release_keys_except(keep))
            return 0;
        project_keys = keep;
    }
    if (retry_reset) {
        blocked_keys |= controls->keys;
        if (!post(0xff, 0, 0, 1))
            return 0;
        retry_reset = 0;
        clear_virtual_keys(); project_keys = 0;
    }
    uint32_t keys = controls->keys & ~blocked_keys;
    /* FM1 navigation aliases are generated by pads only. */
    if (page == FM_EDIT)
        for (unsigned i = 0; i < 10; ++i)
            keys &= ~(1U << edit_keys[i]);
    if (page == TONE_EDIT && groove_source_type(track) == GROOVE_303)
        keys &= ~((1U << edit_keys[8]) | (1U << edit_keys[9]));
    if (page==STEPS && !writing && !live_guide) {
        struct groove_view view;
        current_view(&view);
        unsigned first = step_first(&view);
        for (unsigned i = 0; i < 16; ++i)
            if ((key_down & keys) & (1U << white_keys[i])) {
                if (seq_page == 1 || seq_page == 3) { cursor = first + i; step_follow = 0; }
                else toggle_step(first + i);
            }
    }
#ifdef FM1_VIRTUAL_KEYS
    for (unsigned key = 0; key < 27; ++key) {
        /* Unused keys have no pitch to map or release on this control poll. */
        if (key_note[key] == 0xff && !(keys & (1U << key))) continue;
        unsigned note = groove_key_note(track, key, octave);
        if (key_note[key] != 0xff &&
            (!(keys & (1U << key)) || key_track[key] != track ||
             ((mode || key_note[key] != note) && !(project_keys & (1U << key))))) {
            if (!post((uint8_t)(0x80 + groove_midi_input_channel(key_track[key])), key_note[key], 0, 3))
                return 0;
            key_note[key] = 0xff;
            project_keys &= ~(1U << key);
        }
        if (!mode && note < 128 && (keys & (1U << key)) && key_note[key] == 0xff) {
            if (!post((uint8_t)(0x90 + groove_midi_input_channel(track)), (uint8_t)note, 100, 3))
                return 0;
            key_note[key] = (uint8_t)note;
            key_track[key] = (uint8_t)track;
            selected_note = note;
            if (groove_pad_count(track) != 0)
                drum = (unsigned)groove_pad_index(track, note);

        }
    }
#endif
    if (page != TONE_EDIT && groove_pad_count(track)) drum_parts[track] = (uint8_t)drum;
    return 1;
}
/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Read the panel every control tick, independent of LCD frame rate. */
void groove_screen_control(void)
{
    struct fm1_controls controls;
    fm1_controls_read(&controls);
    uint32_t now = fm1_millis(), key_down = controls.keys & ~previous_keys;
    if (notice && (int32_t)(now - notice_until) >= 0) notice = NULL;
    unsigned modes = smk37_fader_bank() | (smk37_pad_steps() << 1);
    if (modes != panel_modes_seen) {
        announce((modes ^ panel_modes_seen) & 2U
            ? modes & 2U ? !seq_page && groove_pad_count(track)?"MATRIX":"GRID ON" : "GRID OFF"
            : modes&1U ? "LEVELS 5-8" : "LEVELS 1-4", now+1100U);
        panel_modes_seen=modes;
    }
    uint32_t feedback = smk37_fader_feedback();
    if (feedback != fader_feedback_seen && (feedback & (1U << 23))) {
        if (feedback & (1U << 22)) {
            unsigned slot = feedback & 7U, field = (feedback >> 3) & 31U;
            int value = (int)((feedback >> 8) & 127U);
            unsigned action = (feedback >> 15) & 7U;
            control_notice[0] = slot < 4 ? 'F' : 'K';
            control_notice[1] = (char)('1' + (slot & 3U));
            control_notice[2] = ' ';
            strcpy(control_notice + 3, live_target_label(field));
            strcpy(control_notice + strlen(control_notice),
                   action == 2 ? " BLOCKED" : action == 3 ? " BOUND" :
                   action == 4 ? " UP TO " : action == 5 ? " DOWN TO " : " ");
            if (action == 1 && field < 3) value += field == 0 ? 1 : field == 2 ? -24 : 0;
            if (action != 2 && action != 3)
                decimal(control_notice + strlen(control_notice), value, 1);
        } else {
            unsigned value = (feedback >> 5) & 127U, target = (feedback >> 12) & 127U;
            const char *action = feedback & (1U << 19) ? value < target ? "UP TO " : "DOWN TO "
                : feedback & (1U << 20) ? "LEVEL " : "MIDI OUT ";
            memcpy(control_notice, "F1 T1 ", 6);
            control_notice[1] = (char)('1' + (feedback & 3U));
            control_notice[4] = (char)('1' + ((feedback >> 2) & 7U));
            strcpy(control_notice + 6, action);
            decimal(control_notice + strlen(control_notice), feedback & (1U << 19) ? target : value, 1);
        }
        announce(control_notice, now + 1600U);
    }
    fader_feedback_seen = feedback;
    unsigned master_changed = groove_master_update(controls.knob);
    if (master_changed && (!notice || notice == master_notice || (int32_t)(now - notice_until) >= 0)) {
        decimal(master_notice + 7, (int)fm1_engine_output_level(), 3);
        announce(master_notice, now + 1200U);
    }
    if (now - health_ui.at >= 500U) {
        struct fm1_engine_stats health;
        fm1_engine_stats_read(&health);
        struct fm1_render_stats audio;
        groove_audio_stats(&audio);
        struct fm1_audio_stats dma;
        fm1_audio_stats_read(&dma);
        unsigned adapted = audio.adapted;
        if (health.underruns != health_ui.underruns || dma.overruns != health_ui.dma) {
            announce("OVERLOAD: FEWER VOICES", now + 2500U);
        } else if (health.midi_dropped != health_ui.dropped) {
            announce("MIDI FULL: NOTES RESET", now + 2500U);
        } else if (groove_midi_dropped() != health_ui.output) {
            announce("TX MIDI FULL: NOTES RESET", now + 2500U);
        } else if (adapted > health_ui.adapted) {
            announce("CPU: VOICES ADAPTED", now + 2500U);
        }
        health_ui.output = groove_midi_dropped();
        health_ui.adapted = adapted;
        health_ui.dma = dma.overruns;
        health_ui.at = now; health_ui.underruns = health.underruns; health_ui.dropped = health.midi_dropped;
    }
    unsigned input_changed = master_changed || controls.buttons != previous_buttons || controls.keys != previous_keys ||
                             encoder_active(controls.encoders);
    struct fm1_ble_status ble = {0};
    fm1_ble_get_status(&ble);
    unsigned stage = ble.state | (ble.pending << 8);
    if (stage != radio_ui.stage) { radio_ui.stage = stage; radio_ui.stage_since = now; }
    radio_ui.seconds = (now - radio_ui.stage_since) / 1000U;
    if (radio_ui.seconds > 999) radio_ui.seconds = 999;
    unsigned linked = ble.state == FM1_BLE_CONNECTED || ble.state == FM1_BLE_READY ||
                      ble.state == FM1_BLE_DISCOVERING;
    /* Losing a listen-only peer must not stop physical notes on USB
     * and DIN. Keep OPEN's reset when BLE actually supplied input.
     * Poll while down too, to catch a late routing callback. */
    if (!linked) {
        unsigned serial = live_ble_input_serial();
        if (serial != radio_ui.input_seen) retry_reset = 1;
        radio_ui.input_seen = serial;
    }
    unsigned was_writing = writing;
    if (scene_epoch!=live_project_epoch) {
        memset(live_slots,0,sizeof live_slots);
        scene_epoch=live_project_epoch;
        live_next=0;
    }
    /* Sample the same nearest-step cursor that timestamps incoming notes,
     * every control poll, independently of LCD refresh or selected view. */
    if (live_pass || live_next) {
        unsigned pos=groove_sequence_record_position(track);
        if (pos<64) {
            if (live_next && (pos&15U)<scene_step) live_launch();
            scene_step=pos&15U;
            if (live_pass==1 && pos<last_position) {
                live_pass=2;
                groove_edit_record(1,track,0);
            }
            if (live_pass==3 && pos<last_position) groove_edit_record(0,track,cursor);
            if (live_pass==2 && pos) live_pass=3;
            last_position=pos;
        }
    }
    writing = live_pass==1 || groove_edit_recording();
    if (!writing) {
        live_pass = live_single = 0;
        if (was_writing && transport_seen) result("REC OFF   LOOP PLAYING");
    }
    if (writing) cursor = groove_edit_cursor();
    unsigned error = groove_edit_error();
    if (error && !notice) { announce(error == 1 ? "REC STOPPED: MIDI QUEUE FULL" : "CHORD MAX: LAST NOTES KEPT", now + 2000U); }
    struct groove_view transport;
    current_view(&transport);
    cursor %= transport.sequence_length;
    if (transport.playing && !transport_seen && !(page == STEPS && seq_page) && page != STEP_EDIT && page != ACTIONS) step_follow = 1;
    /* When an external clock disappears the engine stops, but its edit
     * latch can remain armed. Never turn a running take into step entry.
     * A deliberate REC tap at rest has no falling play edge and stays armed. */
    if (!transport.playing && transport_seen) {
        live_pass=live_next=0;
        if (was_writing || writing) {
            live_pass = live_single = writing = 0;
            groove_edit_record(0, track, cursor);
            announce("STOPPED   REC OFF", now + 2400U);
        }
        if (step_follow) cursor = transport.play_step;
    }
    transport_seen = transport.playing;
    waiting_for_clock = transport.clock_mode && transport.clock_state != GROOVE_CLOCK_LOCKED;
    unsigned old_page = page;
    unsigned boundary =
        controls.buttons != previous_buttons || controls.encoders[0] || controls.encoders[1] || controls.encoders[6];
    if (page==FM_EDIT || page==TONE_EDIT || page==OVERVIEW || page==STEPS)
        boundary|=key_down!=0;
    read_encoders(&controls, now, boundary);
    if (!apply_controls(&controls, now, &ble))
        return;
    /* Input changes do not wait for the animation timer. LCD work is bounded
     * separately and continues on later polls, even between animation frames. */
    if (now - frame_ms >= 33U || page != old_page || input_changed || refresh) {
        frame_ms = now;
        draw(&ble);
    }
    paint_flush();
}
void groove_screen_mmc(unsigned command)
{
    unsigned transport = command == 1 || command == 9 ? 0xfc :
                         command == 2 || command == 3 || command == 6 ? 0xfb : 0;
    if (!transport && command != 7) return;
    live_pass=0;
    writing = command == 6;
    groove_edit_record(writing, track, cursor);
    if (transport) (void)post((uint8_t)transport, 0, 0, 1);
}
