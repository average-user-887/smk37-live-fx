/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * A knob never feeds the page index. Only the two panel arrows drive
 * encoders[1]. Page changes consume their scan before any value edit. */
static void page_arrow(int dir)
{
    cancel_question();
    if (page==STEPS) {
        seq_page=seq_order[(seq_rank[seq_page]+dir+7)%7];
        seq_banner=seq_page+1;
        seq_until=fm1_millis()+1200U;
    } else if (page==OVERVIEW && live_latched) {
        live_sound^=1;
    } else if (page==EFFECTS) {
        effects_page=(effects_page+7+dir)%7;
    } else if (page==ARP_EDIT) {
        arp_page^=1;
    } else if (page==SCENES || page==MIX || page==PROJECT || page==PRESET_BROWSER || page==SOURCE) {
        library_page(dir);
    } else if (page==BLE) {
        radio_ui.view^=1;
        radio_ui.action=radio_ui.view;
        radio_ui.result=0;
    } else if (page==FM_ENV || page==FM_LFO) {
        unsigned n=groove_source_type(track)==GROOVE_DX7?3:2;
        unsigned rank=(page==FM_ENV?0:lfo_page[track]+1);
        rank=(rank+n+dir)%n;
        page=rank?FM_LFO:FM_ENV;
        lfo_page[track]=rank?rank-1:0;
        fm_group=9+lfo_page[track];
    } else if (page==FM_EDIT) {
        unsigned n=op<6?6:op==6?2:1;
        unsigned next=(operator_page[track][op]+n+dir)%n;
        operator_page[track][op]=next;
        fm_group=op<6?next:op==6?6+next:8;
    } else if (page==TONE_EDIT && advanced_edit) {
        unsigned n=(groove_tone_count(track,tone_part())+3)/4;
        uint8_t *at=&tone_pages[track][tone_slot()];
        if (n) *at=(*at+n+dir)%n;
    }
}
static void tempo(int delta)
{
    if (!delta) return;
    if (groove_clock_mode()) result("MIDI CONTROLS TEMPO");
    else groove_tempo_edit(delta);
}
static void play_controls(const int16_t *k)
{
    if (k[0]) groove_control_edit(track,0,k[0],0);
    sequence_length_adjust(k[1]);
    tempo(k[3]);
    if (!k[2]) return;
    if (groove_pad_count(track)) {
        drum=(unsigned)clamp((int)drum+k[2],0,(int)groove_pad_count(track)-1);
        selected_note=groove_pad_note(track,drum);
    } else if (groove_source_type(track)==GROOVE_DX7 && !smk37_pad_steps()) {
        groove_control_edit(track,k[2],0,0);
    } else if (page!=STEPS || !smk37_pad_steps()) {
        /* Audition only. A rotary turn must never rewrite an invisible cell. */
        selected_note=clamp((int)selected_note+k[2],0,127);
    } else {
        struct groove_view selected; current_view(&selected);
        if (step_follow && selected.playing) { cursor=selected.play_step; current_view(&selected); }
        if (selected.step.velocity) selected_note=selected.step.note;
        step_follow=0;
        selected_note=clamp((int)selected_note+k[2],0,127);
        if (selected.step.velocity && !writing) {
            groove_sequence_edit(track,cursor,selected_note,selected.step.velocity);
            current_view(&selected);
            selected_note=selected.step.note;
        }
    }
}
static void sequence_edit(const struct fm1_controls *c,int oct_delta,uint32_t now)
{
    const int16_t *k=c->encoders+2;
    if ((k[4] || oct_delta) && (!writing || (seq_page==1 && !transport_seen))) {
        struct groove_view v; current_view(&v);
        move_step(&v,k[4],oct_delta);
        if (writing) groove_edit_seek(track,cursor);
    }
    if (!seq_page) play_controls(k);
    else if (seq_page==1 || seq_page==3) {
        if (!writing) step_adjust(seq_page==3,c->encoders,now);
    } else if (seq_page==2) {
        for (unsigned i=0;i<3;++i) if (k[i]) groove_sequence_setting_edit(i,k[i]);
        sequence_length_adjust(k[3]);
    } else if (seq_page==4) {
        if (k[0]) {
            if (writing || transport_seen) result("STOP BEFORE CLOCK INPUT");
            else groove_settings_midi(track,6,k[0]);
        }
        tempo(k[1]);
        sequence_length_adjust(k[2]);
    } else for (unsigned i=0;i<(seq_page==5?4U:2U);++i) if (k[i]) {
        if (writing || transport_seen) { result("STOP BEFORE MIDI SETUP"); break; }
        if (seq_page==5 && i) {
            /* The engine stores one output mask for all tracks. A changed
             * knob owns just one bit. Preserve the other two, even when
             * two controls move during the same panel scan. */
            unsigned bit=1U<<output_ports[i-1];
            unsigned available=fm1_midi_output_ports();
            if (!(available&bit)) { result("PORT NOT AVAILABLE"); continue; }
            unsigned mask=groove_midi_setting(track,2);
            int next=(int)(k[i]>0 ? mask|bit : mask&~bit);
            int delta=next-(int)mask;
            if (!(available&1U)) delta/=2;
            if (delta) groove_settings_midi(track,2,delta);
            unsigned enabled=!!(groove_midi_setting(track,2)&bit);
            strcpy(control_notice,output_names[i-1]);
            strcat(control_notice,enabled?" OUT ON    ALL TRACKS":" OUT OFF    ALL TRACKS");
            result(control_notice);
        } else {
            unsigned parameter=seq_page==5?0:i?4:9;
            groove_settings_midi(track,parameter,k[i]);
            result(seq_page==5?"TRACK ROUTING SET":"MIDI OUTPUT SET");
        }
    }
}
static void edit_values(const struct fm1_controls *c, uint32_t down, int oct_delta, uint32_t now)
{
    const int16_t *k=c->encoders+2;
    if (page==PROJECT || page==PRESET_BROWSER || page==NAME || page==SOURCE) {
        library_edit(k);
        return;
    }
    if (page==SCENES) {
        if (k[0]) scene_slot=clamp((int)scene_slot+k[0],0,7);
        for (unsigned i=0;i<8;++i) if (down&(1U<<white_keys[i])) {
            scene_slot=i;
            action_confirm=0;
            if (!live_slots[i]) result("EMPTY");
            else {
                live_next=live_next==i+1?0:i+1;
                scene_step=groove_sequence_record_position(track)&15U;
                if (live_next && !transport_seen) live_launch();
            }
        }
        return;
    }
    if (page==ACTIONS) {
        if (k[0]) action=clamp((int)action+k[0],0,ACTION_COUNT-1);
        if (k[1] || oct_delta)
            cursor=clamp((int)cursor+k[1]*(action==15?16:1)+16*oct_delta,0,(int)groove_sequence_length(track)-1);
        for (unsigned i=0;i<16;++i) if (down&(1U<<white_keys[i])) {
            cursor=(cursor&~15U)+i;
            action_confirm=0;
        }
        step_follow=0;
        return;
    }
    if (c->encoders[0]) {
        if (writing) result("END REC BEFORE TRACK CHANGE");
        else if (page!=FM_EDIT && page!=FM_LFO && page!=TONE_EDIT) {
            select_track(c->encoders[0]);
            say_value("TRACK ",track+1,1);
        }
    }
    if (page==STEPS) sequence_edit(c,oct_delta,now);
    else if (page==OVERVIEW && !live_latched) play_controls(k);
    else if (page==MIX) {
        for (unsigned i=0;i<4;++i) if (k[i]) groove_control_edit(4*smk37_fader_bank()+i,0,k[i],0);
        if (k[4]) {
            static const char *const modes[]={"PADS SPLIT","PADS TOGETHER","PADS RAINBOW","PADS SHIMMER"};
            unsigned next=clamp(live_light_mode+k[4],0,3);
            if (live_light_mode!=next) { live_light_mode=next; groove_settings_panel_changed(); }
            result(modes[next]);
        }
        for (unsigned i=0;i<16;++i) if (down&(1U<<white_keys[i])) {
            unsigned t=i&7U;
            if (groove_track_role(t)==GROOVE_TRACK_OFF) { result("TRACK OFF"); continue; }
            groove_mix_toggle(t,i>=8);
            struct groove_view v; groove_get_view(t,0,&v);
            say_value(i<8?v.muted?"MUTE T":"UNMUTE T":v.solo?"SOLO T":"SOLO OFF T",t+1,1);
        }
    } else if (page==ARP_EDIT) {
        for (unsigned i=0;i<4;++i) if (k[i]) {
            if (arp_page) { if (i<2) groove_arp_edit(track,i+4,k[i]); }
            else if (groove_pad_count(track) && i>=2) result("MELODIC TRACKS ONLY");
            else groove_arp_edit(track,i,k[i]);
        }
    } else if (page==FM_QUICK) {
        if (k[4]) groove_control_edit(track,k[4],0,0);
    } else if (page==EFFECTS) {
        if (effects_page==2) {
            groove_effects_edit(4,k[0]);
            groove_effects_edit(1,k[1]);
            tempo(k[2]);
            groove_effects_edit(2,k[3]);
        } else if (effects_page==1) {
            for (unsigned i=0;i<4;++i) if (k[i]) groove_effects_edit(i,k[i]);
        }
    } else if (page==FM_LFO && groove_source_type(track)!=GROOVE_DX7) {
        for (unsigned i=0;i<4;++i) if (k[i])
            groove_lfo_edit(track,i,i<2?fm_encoder_delta(2+i,k[i]):k[i]);
    } else if (page==TONE_EDIT || (page==FM_ENV && groove_source_type(track)!=GROOVE_DX7))
        tone_control(c,down);
    else if (page>=FM_EDIT && page<=FM_LFO) {
        fm_control(c,down,now);
        if (page==FM_ENV && k[4]) groove_adsr_enable(track,k[4]>0);
    }
}
