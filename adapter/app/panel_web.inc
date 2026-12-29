/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
#ifdef FM1_HOST_TEST
int groove_screen_preset(unsigned slot)
{
    if (slot >= GROOVE_PROJECT_SLOTS) return GROOVE_PROJECT_INVALID;
    struct groove_view view; current_view(&view);
    slot_ui.preset_slot = slot; slot_ui.preset_bank = 1; preset_refresh();
    /* The workbench confirms replacement before sending this explicit command. */
    return preset_load(view.playing, fm1_millis(), 1);
}
/* Only the offline LCD mirror sees this. No physical MIDI command is added. */
unsigned groove_screen_library(void)
{
    return (slot_ui.project_slot + 1U) | (slot_ui.project_factory << 5) | (slot_ui.name_cursor << 6) |
           (slot_ui.project_reload << 10) | ((project_stored_result == 0) << 11) |
           ((unsigned)groove_project_dirty() << 12) | ((project_stored_result < 0) << 13) |
           ((project_result != 0) << 14);
}
unsigned groove_screen_preset_position(void)
{
    unsigned current = slot_ui.preset_loaded && slot_ui.preset_project_revision == groove_project_revision();
    return slot_ui.preset_current_slot | (slot_ui.preset_current_bank << 8) | (current << 9);
}
/* Web shortcuts enter the same editor and use the same parameter handlers. */
int groove_screen_open(unsigned target)
{
    if (target > ARP_EDIT || target == PROJECT) return -1;
    unsigned quick = target == FM_QUICK;
    if (quick && groove_source_type(track) != GROOVE_DX7) target = TONE_EDIT;
    if ((target == FM_EDIT || target == NAME) &&
        groove_source_type(track) != GROOVE_DX7) {
        if (target == FM_EDIT) target = TONE_EDIT;
        else return -1;
    }
    if (!release_keys()) return -1;
    blocked_keys |= previous_keys;
    live_guide=effects_page=0;
    advanced_edit=!quick && (target==FM_EDIT || target==TONE_EDIT);
    page = target;
    if (target == STEP_EDIT || target == RHYTHM) { page = STEPS; seq_page = target == STEP_EDIT ? 1 : 2; step_follow = 0; }
    else if (page == STEPS) seq_page = 0;
    if (page == ARP_EDIT) arp_page = 0;
    if (page == ACTIONS || (page == STEPS && seq_page == 1)) {
        writing = 0;
        groove_edit_record(0, track, cursor);
    }
    if (quick && page == TONE_EDIT) tone_pages[track][tone_slot()] = 0;
    if (page == FM_ENV && groove_pad_count(track)) drum_parts[track] = (uint8_t)drum;
    action_confirm = slot_ui.name_cursor = 0;
    if (page == OVERVIEW || page == STEPS) music_page = page;
    if (page == SOURCE) { source_preview = groove_source_type(track); source_result = 0; }
    if (page == PRESET_BROWSER) { project_result = 0; preset_refresh(); }
    if (page == BLE) { radio_ui.view = radio_ui.forget = radio_ui.action = 0; radio_ui.result = 0; }
    sync_surface();
    refresh=1;
    return 0;
}
/* Browser hit targets use the same cursor, record and step-edit handlers. */
/* Browser-only targets describe the real display, not an independent copy of
 * the synthesizer. Stale messages are rejected after a control-context change. */
struct web_target { int32_t x, y, w, h, action, index, owner, raw; char label[16], value[16]; };
static struct web_target web_targets[32];
static unsigned web_target_count;
unsigned groove_screen_web_context(void)
{
    unsigned context[] = {page, track, groove_source_type(track), op, fm_group,
        tone_part(), tone_pages[track][tone_slot()], effects_page,
        radio_ui.view, advanced_edit, live_guide, live_sound, smk37_fader_bank(),
        (page == STEP_EDIT || (page == STEPS && seq_page)) ? cursor : 0, seq_page, arp_page};
    return signature(2166136261U, context, sizeof context);
}
unsigned groove_screen_web_mask(void)
{
    unsigned mask = 0;
    if (live_guide) return 0;
    for (unsigned i=0;i<4;++i)
        if (web_knobs[i][0][0] && web_knobs[i][1][0] && strcmp(web_knobs[i][1],"--"))
            mask|=1U<<i;
    if (page==STEPS && !seq_page && groove_clock_mode()) mask&=~8U;
    if (page == STEPS && seq_page == 4 && groove_clock_mode()) mask &= ~2U;
    if (page == EFFECTS && effects_page == 2 && groove_clock_mode()) mask &= ~4U;
    return mask;
}
static void web_target(unsigned x, unsigned y, unsigned w, unsigned h, unsigned action,
                       unsigned index, unsigned owner, const char *label, int value, const char *display)
{
    if (web_target_count >= 32) return;
    struct web_target *t = &web_targets[web_target_count++];
    memset(t, 0, sizeof *t);
    t->x = x; t->y = y; t->w = w; t->h = h; t->action = action;
    t->index = index; t->owner = owner; t->raw = value;
    unsigned n = (unsigned)strlen(label); if (n > 15) n = 15;
    memcpy(t->label, label, n);
    if (display) { n = (unsigned)strlen(display); if (n > 15) n = 15; memcpy(t->value, display, n); }
    else decimal(t->value, value, 1);
}
static void web_alias(unsigned x, unsigned y, unsigned w, unsigned h, unsigned col)
{
    if (groove_screen_web_mask() & (1U << col))
        web_target(x, y, w, h, 0, col, track, web_knobs[col][0], 0, web_knobs[col][1]);
}
const void *groove_screen_web_targets(void)
{
    /* Browser navigation can change page before the next 33 ms paint tick.
     * Refresh the shared draw metadata before exposing its edit targets. */
    struct fm1_ble_status status = {0}; fm1_ble_get_status(&status); draw(&status);
    web_target_count = 0;
    if (live_guide) return web_targets;
    for (unsigned col=0;col<4;++col) web_alias(6+58*col,166,54,50,col);
    if (page==MIX)
        for (unsigned i=0;i<8;++i)
            web_target(6+29*i,62,25,68,2,0,i,"LEVEL",frame_views[i].volume,NULL);
    return web_targets;
}
unsigned groove_screen_web_target_count(void) { return web_target_count; }
int groove_screen_web_adjust(unsigned context, unsigned action, unsigned index, unsigned owner, int delta)
{
    if (context != groove_screen_web_context()) return 0;
    if (!delta || delta < -127 || delta > 127) return -1;
    /* Validate against the fresh scene. A command for a hidden K-slot,
     * a switched track or a stale mixer cannot leak into a live parameter. */
    groove_screen_web_targets();
    for (unsigned i=0;i<web_target_count;++i) {
        const struct web_target *t=&web_targets[i];
        if ((unsigned)t->action!=action || (unsigned)t->index!=index || (unsigned)t->owner!=owner) continue;
        if (action==0) return (int)index+1; /* Physical K1..K4. */
        if (action==2) { groove_control_edit(owner,0,delta,0); return 0; }
    }
    return -1;
}
const char *groove_screen_web_knobs(void) { return &web_knobs[0][0][0]; }
unsigned groove_screen_web_first(void)
{
    struct groove_view v; current_view(&v); return step_first(&v);
}
int groove_screen_web_step(unsigned step, unsigned toggle)
{
    struct groove_view v; current_view(&v);
    if ((page != OVERVIEW && page != STEPS) || step >= v.sequence_length || toggle > 1) return -1;
    if (!release_keys()) return -1;
    blocked_keys |= previous_keys;
    writing = 0; step_follow = 0; cursor = step;
    if (page == OVERVIEW) seq_page = 0;
    page = music_page = STEPS;
    groove_edit_record(0, track, cursor);
    if (toggle && seq_page != 1 && seq_page != 3) toggle_step(cursor);
    sync_surface();
    refresh=1;
    return 0;
}
/* Read-only panel state for the browser simulator. */
void groove_screen_snapshot(uint8_t state[8])
{
    state[0] = (uint8_t)track;
    state[1] = (uint8_t)page;
    state[2] = (uint8_t)cursor;
    state[3] = (uint8_t)drum;
    state[4] = (uint8_t)writing;
    state[5] = (uint8_t)op;
    state[6] = (uint8_t)fm_group;
    state[7] = (uint8_t)(octave + 24);
}
/* Tests can reconstruct bounded display lists without guessing physical
 * actions from pixel colors. This read-only API is absent from the Pro. */
unsigned groove_panel_stat(unsigned key)
{
    if (key==0) return invalid_list;
    if (key==1) return scene->count;
    if (key==2) return scene->used;
    if (key==3) return seq_page;
    if (key==4) return effects_page;
    if (key==5) return action;
    if (key==6) return seq_banner;
    if (key==7) return live_guide;
    if (key==8) return cursor;
    if (key==9) return drum;
    if (key==10) return selected_note;
    if (key==11) return action_confirm;
    if (key==12) return live_pass;
    if (key==13) return live_next;
    if (key==14) return live_mix();
    if (key==15) return slot_ui.project_operation;
    if (key==16) { struct groove_view v; current_view(&v); return (unsigned)(groove_drum_steps(track,drum)>>step_first(&v)); }
    if (key>=17 && key<25) return live_slots[key-17];
    return 0;
}
const char *groove_panel_text(void) { return scene->pool; }
void groove_panel_refresh(void) { refresh=1; }
#endif
