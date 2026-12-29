/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
static const char *const fx_pages[] = {
    "FX  LIVE", "FX  SHARED", "FX  DELAY", "MAP PATCH F", "MAP SOUND K", "MAP PARA F", "MAP FX K"
};
static void shared_send_view(void)
{
    /* The two lit rows are derived from the eight actual send pairs. */
    unsigned audible=0;
    for (unsigned t=0;t<8;++t) {
        uint8_t send[2];
        groove_sends_get(t,send);
        unsigned x=39+24*t;
        small_number(x+7,62,t+1,1,t==track?ACCENT:TEXT);
        for (unsigned row=0;row<2;++row) {
            unsigned y=77+31*row;
            unsigned h=(send[row]*24U+7)/15U;
            paint_fill(x,y,20,24,PANEL);
            paint_fill(x,y+24-h,20,h,row==0?TEXT:ACCENT);
            if (send[row]) audible=1;
        }
    }
    plain_text(7,86,"REV");
    accent_text(7,117,"DLY");
    dim_text(7,145,"RETURN");
    meter(54,146,177,frame_effects[3],127);
    hint=!audible?"NO SENDS    F3 REVERB    F4 DELAY":
         !frame_effects[3]?"RETURN OFF    TURN K4":"F3 AND F4 SEND FROM SELECTED TRACK";
}
static void delay_view(void)
{
    /* A fixed two-second ruler. Read the applied delay, including the
     * engine's limit at long clock divisions. Heights illustrate feedback. */
    unsigned ms=(groove_delay_ticks()*80U+220U)/441U;
    char value[14];
    decimal(value,ms,1);
    strcat(value," MS");
    text(7,60,value,2,ACCENT,BACK);
    right(233,64,groove_delay_synced(frame_effects[1])?"BEAT SYNC":"FREE TIME",1,DIM);
    for (unsigned i=0;i<5;++i) paint_fill(8+55*i,86,1,47,RULE);
    paint_fill(7,132,226,1,DIM);
    paint_fill(7,85,3,47,TEXT);
    unsigned h=41;
    for (unsigned i=1;i<=32 && ms && h && ms*i<=2000U;++i) {
        unsigned x=8+(110U*i*ms+500U)/1000U;
        paint_fill(x,132-h,3,h,ACCENT);
        h=h*frame_effects[2]/128U;
    }
    dim_text(7,141,"DRY");
    dim_text(112,141,"1 S");
    right(233,141,"2 S",1,DIM);
    hint=groove_clock_mode()?"MIDI CONTROLS TEMPO":"TAP FX TO SET BPM";
}
static void effects(const struct groove_view *v)
{
    heading(fx_pages[effects_page],effects_page,7);
    if (!effects_page || effects_page>=3) {
        unsigned is_k=effects_page==4 || effects_page==6;
        for (unsigned i=0;i<4;++i) {
            unsigned field=(!effects_page && live_daw) ? 22+i : live_binding(i);
            int raw=live_read_value(field,track,v,frame_patch);
            char id[]="F1", val[12];
            if (is_k) id[0]='K';
            id[1]+=i;
            live_number(val,field,raw);
            unsigned y=60+26*i;
            accent_text(7,y+3,id);
            plain_text(29,y+3,live_target_label(field));
            unsigned top=field==0?31:field==1?7:field==2?48:field==4 || field==5?15:
                field>=9 && field<19?99:field==21?1:127;
            meter(85,y+4,92,raw<0?0:(unsigned)raw,top);
            right(233,y,val,2,TEXT);
        }
        mapped_controls(v,0);
        hint=effects_page ? "K1-4 ASSIGN    HOLD FADER BANK FOR PC" :
            live_daw ? "FADER BANK FOR LIVE FX" : "RIGHT FOR SHARED FX AND MAPPING";
        return;
    }
    const uint8_t *values=frame_effects;
    if (effects_page==2) delay_view();
    else shared_send_view();
    static const char *const shared[4] = {"REV TIME", "DLY TIME", "FEEDBACK", "RETURN"};
    static const char *const delay[4] = {"SYNC", "TIME MS", "BPM", "FEEDBACK"};
    static const char *const division[] = {"1/32T", "1/32", "1/16T", "1/16", "1/8T", "1/16D", "1/8", "1/8D", "1/4"};
    const char *const *labels = effects_page == 2 ? delay : shared;
    for (unsigned i = 0; i < 4; ++i) {
        unsigned value = values[i], synced = groove_delay_synced(values[1]);
        const char *label = labels[i];
        char display[12];
        if (effects_page==2 && !i) strcpy(display,synced?"ON":"OFF");
        else if (i == 1 && synced) {
            label = "DIVISION"; strcpy(display, division[values[1] - GROOVE_DELAY_SYNC]);
        } else if (effects_page == 2 && i == 2 && frame_views[track].clock_mode) {
            strcpy(display, "MIDI");
        } else {
            if (i == 1) value = (groove_delay_ticks() * 80U + 220U) / 441U;
            else if (effects_page == 2) value = i == 2 ? frame_views[track].tempo : values[2];
            decimal(display, (int)value, 1);
        }
        knob(i, label, display, 0);
    }
}

static void mixer(void)
{
    /* The wide fader is the saved volume. The slim meter follows the engine
     * level, with a short peak hold for transients between control polls. */
    static const char *const engines[]={"FM","303","808","PSG","PLK","SMP"};
    static uint8_t peaks[GROOVE_TRACKS];
    static uint32_t last[GROOVE_TRACKS];
    heading("MIX",1,5);
    unsigned group=4*smk37_fader_bank();
    for (unsigned i=0;i<8;++i) {
        const struct groove_view *v=frame_views+i;
        unsigned x=6+29*i, h=(v->volume*48U+63U)/127U;
        unsigned off=groove_track_role(i)==GROOVE_TRACK_OFF;
        unsigned color=!v->audible || off?RULE:i==track?ACCENT:DIM;
        center(x+13,60,off?"OFF":engines[v->type],1,i==track?ACCENT:DIM,BACK);
        paint_fill(x,75,16,48,PANEL);
        paint_fill(x,123-h,16,h,color);
        paint_fill(x+18,75,7,48,PANEL);
        unsigned level=v->audible && !off?(v->level*48U+63U)/127U:0;
        if (level>=peaks[i] || frame_time-last[i]>280U || off || !v->audible) {
            peaks[i]=(uint8_t)level;
            last[i]=frame_time;
        }
        paint_fill(x+18,123-level,7,level,ACCENT);
        if (peaks[i]) paint_fill(x+18,123-peaks[i],7,1,TEXT);
        char name[]="T1";
        name[1]+=i;
        center(x+13,131,v->muted?"M":v->solo?"S":name+1,2,
               i==track || v->muted || v->solo ? ACCENT : TEXT,BACK);
        if ((i&4U)==group) dial(i&3U,name,v->volume,1);
    }
    paint_fill(6+29*group,153,112,3,ACCENT);
    hint="< OPEN   PADS MUTE / SOLO   SAVE >";
}
static void scenes_draw(void)
{
    heading("SCENES",4,5);
    unsigned mix=live_mix(), next=live_next;
    for (unsigned i=0;i<8;++i) {
        unsigned x=6+29*i, m=live_slots[i];
        number(x+6,63,i+1,1,2,m?m==mix?ACCENT:TEXT:RULE,BACK);
        if (scene_slot==i) paint_fill(x,82,24,2,ACCENT);
        if (next==i+1) paint_fill(x,87,24,3,ALERT);
    }
    text(7,104,action_confirm?"REPLACE SCENE?":next?"NEXT BAR":"MUTE / SOLO",2,action_confirm?ALERT:TEXT,BACK);
    if (next) number(187,104,next,1,2,ALERT,BACK);
    dim_text(7,140,"RAM ONLY    PAD 1-8 RECALL");
    dial(0,"STORE",scene_slot+1,1);
    hint=action_confirm?"GLOBE YES    PATCH CANCEL":"GLOBE STORE    SAME PAD CANCEL";
}
static void projects(unsigned saving)
{
    if (project_drawn_revision != groove_project_revision()) {
        slot_ui.project_reload=0;
        project_refresh();
    }
    unsigned slot=(saving ? slot_ui.project_slot : slot_ui.preset_slot)+1;
    unsigned warn=slot_ui.project_reload;
    heading(saving?slot_ui.project_operation?"SAVE AS":"SAVE":"OPEN",saving?2:0,5);
    number(7,63,slot,2,3,ACCENT,BACK);
    text(59,67,project_stored_result<0 ? "READ ERROR" :
         project_stored_result==GROOVE_PROJECT_EMPTY?"EMPTY":project_stored,2,TEXT,BACK);
    if (saving) {
        char name[13], letter[2]={0};
        unsigned cursor_pos=slot_ui.name_cursor;
        groove_project_name(name);
        dim_text(7,100,"NAME");
        text(7,116,name,2,TEXT,BACK);
        paint_fill(7+12*cursor_pos,133,10,2,ACCENT);
        letter[0]=name[cursor_pos];
        dial(0,"CURSOR",cursor_pos+1,2);
        knob(1,"LETTER",letter[0]==' ' ? "SPACE" : letter,0);
        knob(2,"SAVE AS",slot_ui.project_operation==2?"BLOCK":slot_ui.project_operation?"FREE":"FIND",0);
        hint=slot_ui.project_operation==2?transport_seen?"STOP PLAY FIRST":"NO FREE SLOT    K3 RETRY":"GLOBE SAVE      PATCH EXIT";
    } else {
        knob(0,"BANK",slot_ui.preset_bank?"FACTORY":"USER",0);
        if (preview.tempo) {
            for (unsigned i=0;i<8;++i) {
                unsigned x=7+16*i;
                small_number(x+3,93,1+i,1,DIM);
                for (unsigned j=0;j<preview.bars[i];++j)
                    paint_fill(x,105+9*j,12,6,(preview.pattern[i]&(1U<<j))?ACCENT:RULE);
            }
            number(157,93,preview.tempo,1,2,TEXT,BACK);
            dim_text(198,97,"BPM");
            dim_text(157,117,"GOLD BLOCK");
            dim_text(157,129,"HAS STEPS");
        } else dim_text(7,109,slot_ui.preset_bank?"FACTORY    BLANK LOOP":"NO PREVIEW");
        if (!warn && !project_result)
            color_text(7,147,groove_project_dirty() ? "UNSAVED CHANGES" : "PREVIEW",DIM);
        hint=transport_seen?"STOP PLAY TO OPEN":"GLOBE OPEN      PATCH EXIT";
    }
    dial(3,"SLOT",slot,2);
    if (warn) {
        color_text(7,147,saving?"REPLACE SLOT?":"DISCARD CURRENT CHANGES?",ALERT);
        hint="GLOBE YES      PATCH CANCEL";
    } else if (project_result) {
        color_text(7,147,project_result==GROOVE_PROJECT_EMPTY ? "EMPTY    PICK AGAIN" :
            project_result==GROOVE_PROJECT_MEMORY ? "LOW MEMORY" :
            project_result==GROOVE_PROJECT_TUNING_SPACE ? "REDUCE SAMPLE BANK" :
            project_result==FM1_FLASH_BUSY?"FLASH BUSY    RETRY":
            saving?"SAVE FAILED":"LOAD FAILED",ALERT);
    }
}
static void source_draw(void)
{
    heading("SOURCE",3,5);
    unsigned role=groove_track_role(track), change=source_preview!=groove_source_type(track);
    text(7,64,source_names[source_preview],3,ACCENT,BACK);
    text(7,104,track_modes[role],2,TEXT,BACK);
    color_text(7,140,change ? "NEW SOUND CAN CLEAR TRACK STEPS" :
        role ? "K2 LEFT LOADS PROJECT SOUND" : "RECORDING AND LENGTH AVAILABLE",change?ALERT:DIM);
    knob(0,"ENGINE",source_names[source_preview],0);
    knob(1,"ROLE",track_modes[role],0);
    hint=action_confirm ? "GLOBE REPLACE SOUND    PATCH CANCEL" :
        role==GROOVE_TRACK_OFF ? "K2 LEFT TO ENABLE" : change ? "GLOBE REVIEW    PATCH EXIT" : "REC START     PATCH EXIT";
}
static void tools_draw(void)
{
    heading("SEQ TOOLS",0,1);
    if (action) dim_text(7,64,actions[action-1]);
    text(7,87,actions[action],2,action_confirm?ALERT:ACCENT,BACK);
    if (action+1<ACTION_COUNT) dim_text(7,120,actions[action+1]);
    dim_text(7,144,action_confirm?"CONFIRM CHANGE?":"OCTAVE -/+ MOVES 16 STEPS");
    dial(0,"ACTION",action+1,2);
    if (action==15) {
        dial(1,"BAR",cursor/16+1,1);
        unsigned bars=groove_sequence_length(track)/16;
        if (bars<4) {
            char dest[]="APPEND BAR 1";
            dest[11]+=bars;
            right(233,92,dest,1,ACCENT);
        } else right(233,92,"FULL",1,ALERT);
    } else dial(1,"STEP",cursor+1,2);
    hint=action_confirm?"GLOBE YES    PATCH CANCEL":"GLOBE APPLY    PATCH EXIT";
}
static void patch_name(void)
{
    heading("VOICE NAME",0,1);
    char name[11]={0};
    for (unsigned i=0;i<10;++i)
        name[i]=frame_patch[145+i]>=32 && frame_patch[145+i]<=126 ? (char)frame_patch[145+i] : '?';
    text(7,85,name,2,TEXT,BACK);
    paint_fill(7+slot_ui.name_cursor*12,102,10,2,ACCENT);
    dial(0,"CURSOR",slot_ui.name_cursor+1,2);
    char letter[2]={name[slot_ui.name_cursor],0};
    knob(1,"LETTER",letter[0]==' '?"SPACE":letter,0);
    hint="PATCH EXIT";
}
