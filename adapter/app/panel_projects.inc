/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Browsing is never an instruction to apply, transmit, clear or write.
 * These are the only paths from a GLOBE tap to a project writer. */
static void library_page(int direction)
{
    static const uint8_t order[]={PRESET_BROWSER,MIX,PROJECT,SOURCE,SCENES};
    int at=page==PRESET_BROWSER?0:page==MIX?1:page==PROJECT?2:page==SOURCE?3:4;
    unsigned next=order[(at+direction+5)%5];
    if (writing && next!=MIX) { result("END REC BEFORE PROJECTS"); return; }
    if (next==page) return;
    page=next;
    project_result=source_result=0;
    slot_ui.project_operation=slot_ui.name_cursor=0;
    if (page==PROJECT) {
        slot_ui.project_slot=groove_project_slot();
        slot_ui.project_factory=0;
        project_refresh();
    } else if (page==PRESET_BROWSER) {
        slot_ui.preset_bank=0;
        slot_ui.preset_slot=groove_project_slot();
        preset_refresh();
    } else if (page==SOURCE) source_preview=groove_source_type(track);
}
static void library_edit(const int16_t *k)
{
    if (!k[0] && !k[1] && !k[2] && !k[3]) return;
    cancel_question();
    project_result=0;
    if (page==PROJECT) {
        if (k[2]) {
            unsigned home=groove_project_slot();
            slot_ui.project_slot=home;
            slot_ui.project_operation=k[2]>0?2:0;
            if (k[2]>0 && !transport_seen) {
                for (unsigned i=1;i<GROOVE_PROJECT_SLOTS;++i) {
                    unsigned n=(home+i)%GROOVE_PROJECT_SLOTS;
                    if (groove_project_info(n,project_stored)==GROOVE_PROJECT_EMPTY) {
                        slot_ui.project_slot=n;
                        slot_ui.project_operation=1;
                        break;
                    }
                }
            }
            project_refresh();
        } else if (k[3]) {
            slot_ui.project_operation=0;
            slot_ui.project_slot=clamp((int)slot_ui.project_slot+k[3],0,GROOVE_PROJECT_SLOTS-1);
            project_refresh();
        }
        slot_ui.name_cursor=clamp((int)slot_ui.name_cursor+k[0],0,11);
        if (k[1]) {
            char name[13];
            groove_project_name(name);
            groove_project_rename(slot_ui.name_cursor,edit_character(name[slot_ui.name_cursor],k[1]));
        }
    } else if (page==PRESET_BROWSER) {
        unsigned bank=clamp((int)slot_ui.preset_bank+k[0],0,1);
        if (bank!=slot_ui.preset_bank) slot_ui.preset_slot=bank?0:groove_project_slot();
        slot_ui.preset_bank=bank;
        slot_ui.preset_slot=clamp((int)slot_ui.preset_slot+k[3],0,GROOVE_PROJECT_SLOTS-1);
        preset_refresh();
    } else if (page==NAME) {
        slot_ui.name_cursor=clamp((int)slot_ui.name_cursor+k[0],0,9);
        if (k[1]) {
            uint8_t patch[156];
            if (!groove_fm_copy(track,patch,NULL)) groove_fm_name_edit(track,slot_ui.name_cursor,
                edit_character((char)patch[145+slot_ui.name_cursor],k[1]));
        }
    } else {
        source_preview=clamp((int)source_preview+k[0],0,GROOVE_SOURCES-1);
        if (k[1]) {
            if (transport_seen || writing) { result("STOP BEFORE ROLE CHANGE"); return; }
            source_result=groove_settings_track(track,0,k[1]);
            source_preview=groove_source_type(track);
            result(source_result?"ROLE CHANGE BLOCKED":track_modes[groove_track_role(track)]);
        }
    }
}
static void library_confirm(uint32_t now)
{
    if (writing) { result("END REC BEFORE PROJECTS"); return; }
    if (page==SOURCE) {
        if (transport_seen) { result("STOP BEFORE SOUND CHANGE"); return; }
        if (groove_track_role(track)==GROOVE_TRACK_OFF) { result("K2 LEFT TO ENABLE"); return; }
        if (source_preview!=groove_source_type(track)) {
            if (!action_confirm) { action_confirm=1; return; }
            action_confirm=0;
            source_result=groove_source_set(track,source_preview);
            if (source_result) { result("SOUND CHANGE BLOCKED"); return; }
            memset(tone_pages[track],0,sizeof tone_pages[track]);
            drum_parts[track]=drum=0;
            selected_note=groove_pad_count(track)?groove_pad_note(track,0):60;
        }
        page=music_page;
        result("SOURCE SET");
        return;
    }
    /* A MIDI project import or an intervening edit invalidates consent. */
    unsigned confirmed=slot_ui.project_reload && project_drawn_revision==groove_project_revision();
    uint32_t checksum=preview.checksum;
    char old[13];
    memcpy(old,project_stored,sizeof old);
    project_refresh();
    if (checksum!=preview.checksum || memcmp(old,project_stored,12)) confirmed=0;
    slot_ui.project_reload=0;
    if (project_stored_result<0) {
        project_result=project_stored_result;
        result("READ ERROR    SLOT UNCHANGED");
        return;
    }
    if (page==PRESET_BROWSER) {
        if (transport_seen) { result("STOP PLAY TO OPEN"); return; }
        if (project_stored_result) { project_result=project_stored_result; return; }
        if (groove_project_dirty() && !confirmed) { slot_ui.project_reload=1; return; }
        if (!preset_load(0,now,1)) {
            page=music_page=STEPS;
            seq_page=0;
            say_value("OPENED ",slot_ui.preset_slot+1,2);
        }
        return;
    }
    if (page!=PROJECT) return;
    project_result=0;
    if (slot_ui.project_operation && (slot_ui.project_operation!=1 ||
        project_stored_result!=GROOVE_PROJECT_EMPTY || slot_ui.project_slot==groove_project_slot())) {
        result("NO FREE SLOT    K3 RETRY");
        return;
    }
    if (!project_stored_result && !confirmed) { slot_ui.project_reload=1; return; }
    project_result=groove_project_save_slot(slot_ui.project_slot);
    project_refresh();
    if (project_result) { result("SAVE FAILED"); return; }
    page=music_page;
    say_value("SAVED ",slot_ui.project_slot+1,2);
}
static void bluetooth(const int16_t *k, unsigned apply, const struct fm1_ble_status *ble)
{
    if (radio_ui.view) {
        unsigned count=ble->count>FM1_BLE_MAX_DEVICES?FM1_BLE_MAX_DEVICES:ble->count;
        radio_ui.device=clamp((int)radio_ui.device+k[0],0,count?(int)count-1:0);
        radio_ui.action=clamp((int)radio_ui.action+k[1],0,2);
        if (!apply) return;
        if (!radio_ui.action && !count) { result("NO DEVICE SELECTED"); return; }
        if (!radio_ui.action) radio_ui.result=fm1_ble_connect(radio_ui.device);
        else if (radio_ui.action==1) {
            radio_ui.result=fm1_ble_scan();
            if (!radio_ui.result) radio_ui.device=0;
        } else radio_ui.result=fm1_ble_disconnect();
        result(radio_ui.result?"RADIO BUSY":"REQUEST SENT");
        return;
    }
    unsigned flags=groove_settings_radio_flags(), role=groove_settings_role_value();
    for (unsigned i=0;i<2;++i) {
        if (k[i]>0) flags|=1U<<i;
        if (k[i]<0) flags&=~(1U<<i);
    }
    role=clamp((int)role+k[2],FM1_BLE_PERIPHERAL,FM1_BLE_CENTRAL);
    if (flags!=groove_settings_radio_flags() || role!=groove_settings_role_value())
        radio_ui.result=groove_settings_radio(flags,role);
    radio_ui.action=clamp((int)radio_ui.action+k[3],0,1);
    if (apply && radio_ui.action) {
        if (radio_ui.forget!=1) { radio_ui.forget=1; return; }
        radio_ui.result=fm1_ble_forget_bonds();
        radio_ui.forget=radio_ui.result?0:2;
        radio_ui.action=0;
    } else if (apply) result("RIGHT FOR HOST DEVICES");
}
/* A project shares its chord table across steps. Copy each cell verbatim,
 * including its chord index. Plan locks locally before making any change. */
static int live_duplicate(unsigned t,unsigned step)
{
    unsigned end=groove_sequence_length(t), first=step&~15U;
    if (groove_track_role(t) || step>=end || end>48) return -1;
    struct groove_step cells[16];
    struct groove_sequence_options o;
    groove_sequence_read(t,first,cells,16);
    groove_sequence_options_copy(&o);
    for (unsigned i=0;i<GROOVE_LOCKS;++i)
        if (o.lock[i].track==t && (o.lock[i].step&~15U)==end) o.lock[i].track=255;
    for (unsigned i=0;i<GROOVE_LOCKS;++i) {
        if (o.lock[i].track!=t || (o.lock[i].step&~15U)!=first) continue;
        unsigned j=0;
        while (j<GROOVE_LOCKS && o.lock[j].track!=255) ++j;
        if (j==GROOVE_LOCKS) return -2;
        o.lock[j]=o.lock[i];
        o.lock[j].step+=end-first;
    }
    /* Length owns the undo checkpoint, before either write. */
    groove_sequence_length_set(t,end+16);
    groove_sequence_replace(t,end,cells,16);
    groove_sequence_options_set(&o);
    return 0;
}
static int tools_apply(void)
{
    if (writing) { result("END REC BEFORE TOOLS"); return 1; }
    unsigned operation=action;
    if (action==15 && (transport_seen || groove_sequence_length(track)>=64)) {
        result(transport_seen?"STOP PLAY FIRST":"64 STEPS FULL");
        return 1;
    }
    if (((action>=5 && action<=13)||action==15||action==17) && !action_confirm) {
        action_confirm=1;
        return 1;
    }
    action_confirm=0;
    int r=0;
    if (action<=1) { page=music_page=STEPS; seq_page=action+1; step_follow=0; }
    else if (action <= 4) {
        r = groove_edit_copy(track, cursor, action - 2);
        if (!r) action += 3; /* Select the matching paste command. */
    }
    else if (action <= 7) {
        unsigned wanted = action == 5 ? 1U : action == 6 ? 16U : 64U;
        r = groove_edit_clipboard_count() == wanted ? groove_edit_paste(track, cursor, action - 5) : -3;
    }
    else if (action <= 10) r = groove_edit_clear(track, cursor, action - 8);
    else if (action <= 13) r = groove_edit_repeat(track, (action - 9) * 16);
    else if (action == 14) r = groove_edit_undo();
    else if (action == 15) r = live_duplicate(track,cursor);
    else if (action == 16) { r = groove_timbre_export(track, (uint8_t *)&tone_clip, sizeof tone_clip); tone_clip_ready = !r; }
    else if (action == 17) r = tone_clip_ready ? groove_timbre_import(track, (uint8_t *)&tone_clip, sizeof tone_clip) : -1;
    else if (action == 18) {
        if (groove_source_type(track) == GROOVE_DX7) { page = NAME; slot_ui.name_cursor = 0; }
        else r = -1;
    } else if (action == 19) { page = BLE; radio_ui.view = radio_ui.forget = radio_ui.action = 0; radio_ui.result = 0; }
    else if (action==20) {
        if (!post(0xff,0,0,1)) return 0;
        clear_virtual_keys(); project_keys=0; writing=0; page=OVERVIEW;
    } else {
#ifdef SMK37_WHEEL_DEVICE
        if (!groove_performance_idle(100)) { result("STOP AND RELEASE KEYS"); return 1; }
        const char *msg=smk37_wheel_step(1,0,0);
        if (smk37_cal_step) page=OVERVIEW;
        announce(msg,fm1_millis()+2500U);
#else
        result("WHEEL CAL ON DEVICE");
#endif
        return 1;
    }
    result(r==-3?"COPY SAME TYPE FIRST":r==-2?"CHORD OR LOCK FULL":r?"BLOCKED OR EMPTY":
        operation>=2 && operation<=4?"COPIED    PICK DESTINATION":
        operation==14?"UNDO / REDO OK":"DONE");
    return 1;
}
