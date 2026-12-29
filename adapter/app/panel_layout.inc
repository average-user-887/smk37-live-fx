/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * One physical layout. Status 0..19, title 20..50, workspace 51..159,
 * four controls 166..215, temporary result or one resting hint 222..239. */
static const char *hint;
static unsigned frame_count;

static void status_line(const struct groove_view *v)
{
    char s[20];
    paint_fill(0,0,240,20,PANEL);
    strcpy(s,smk37_pad_steps() ? "T1 GRID" : pad_focus ? "T1 PADS" : "T1 KEYS");
    s[1] += track;
    text(7,6,s,1,TEXT,PANEL);
    text(53,6,groove_project_dirty() ? "*" : " ",1,ACCENT,PANEL);
    if (!v->tempo && v->clock_mode) strcpy(s,"---");
    else decimal(s,v->tempo,3);
    strcat(s,!v->clock_mode ? " INT" : v->clock_state == GROOVE_CLOCK_LOCKED ? " MIDI" :
        v->clock_state == GROOVE_CLOCK_LOST ? " LOST" : " WAIT");
    text(63,6,s,1,DIM,PANEL);
    strcpy(s,"VOL ");
    decimal(s+4,fm1_engine_output_level(),3);
    text(120,6,s,1, fm1_engine_output_level()?DIM:ALERT,PANEL);
    paint_fill(120,16,41,2,RULE);
    paint_fill(120,16,(41U*fm1_engine_output_level()+63U)/127U,2,ACCENT);
    unsigned flag = PANEL;
    if (frame_count) {
        strcpy(s,"COUNT ");
        decimal(s+6,frame_count,1);
        flag=ACCENT;
    } else if (writing || v->playing) {
        strcpy(s,live_pass==1 ? "ARM " : writing ? v->playing ? "REC " : "STEP " : "PLAY ");
        decimal(s+strlen(s),1 + (v->playing ? v->play_step : cursor),2);
        strcat(s,"/");
        decimal(s+strlen(s),v->sequence_length,2);
        flag=writing ? ALERT : ACCENT;
    } else strcpy(s,groove_sequence_rewound() ? "STOP" : "PAUSE");
    paint_fill(177,0,63,20,flag);
    center(208,6,s,1,flag == PANEL ? TEXT : BACK,flag);
}
static __attribute__((noinline)) void heading(const char *title, unsigned index, unsigned total)
{
    text(7,28,title,2,TEXT,BACK);
    if (total > 1) {
        char s[12]="< ";
        decimal(s+2,index+1,1);
        strcat(s,"/");
        decimal(s+strlen(s),total,1);
        strcat(s," >");
        right(233,31,s,1,ACCENT);
    }
    paint_fill(7,50,226,1,RULE);
}
static void message_line(void)
{
    unsigned ms,button=live_hold(&ms);
    const char *hold=NULL;
    if (ms>=155U && button) {
        if (button==10) hold="CHN KEY    PAD    SYNC ON PRE 1";
        else if (button==1 && live_map) hold="PC PROFILE ARMED    RELEASE TO END";
        else if (button==6) hold="HOLD FOR ARP EDIT";
        else if (button==7) hold=writing?"END REC BEFORE GRID":smk37_pad_steps()?"HOLD TO LEAVE GRID":"HOLD FOR GRID";
        else if (button==13) hold="HOLD FOR SOUND EDIT";
        else if (button==15) hold="HOLD FOR SEQ TOOLS";
        else if (button==17) hold="HOLD FOR ONE LOOP";
        else if (button==16) hold="HOLD FOR ALL OFF AND REWIND";
    }
    if (hold) {
        center(120,227,hold,1,ACCENT,BACK);
        if (button!=10 && button!=1)
            paint_fill(7,237,226U*(ms>600U?600U:ms)/600U,2,ACCENT);
        return;
    }
    const char *s = notice ? notice : hint;
    if (!s || !s[0]) return;
    unsigned bg = notice ? PANEL : BACK;
    if (notice) paint_fill(0,222,240,18,bg);
    center(120,227,s,1,notice ? ACCENT : DIM,bg);
}
static __attribute__((noinline)) void knob(unsigned col, const char *label, const char *value, unsigned selected)
{
#ifdef FM1_HOST_TEST
    if (col < 4) {
        memset(web_knobs[col], 0, sizeof web_knobs[col]);
        unsigned n = (unsigned)strlen(label); if (n > 15) n = 15;
        memcpy(web_knobs[col][0], label, n);
        n = (unsigned)strlen(value); if (n > 15) n = 15;
        memcpy(web_knobs[col][1], value, n);
    }
#endif
    if (!label || !label[0]) return;
    unsigned x=6+58*col, bg=selected?ACCENT:PANEL, fg=selected?BACK:TEXT;
    char tag[]="K1";
    tag[1]+=(char)col;
    paint_fill(x,166,54,50,bg);
    center(x+27,170,tag,1,selected?BACK:ACCENT,bg);
    center(x+27,182,label,1,fg,bg);
    unsigned z=strlen(value)>4 ? 1U : 2U;
    center(x+27,z==2 ? 196 : 200,value,z,fg,bg);
}
static __attribute__((noinline)) void dial(unsigned n, const char *label, int val, unsigned width)
{
    char s[12];
    decimal(s,val,width);
    knob(n,label,s,0);
}
static void help_draw(void)
{
    static const char *const titles[] = {
        "HELP  PLAY", "HELP  REC", "HELP  PADS", "HELP  FX", "HELP  SAVE", "HELP  MIDI",
        "HELP  GRID", "HELP  TONE", "HELP  MIX", "HELP  CREATE", "HELP  SCENES"
    };
    static const char *const tips[] = {
        "PATCH", "BANKS", "RIGHT", "SOUND", "K5 ON PATCH", "SEMI",
        "K6  K7", "TRK  VOICE", "K8", "MASTER",
        "SEQ REC", "COUNT IN", "REC AGAIN", "LOOP", "REC ON LOOP", "OVERDUB",
        "HOLD PLAY", "REWIND", "HOLD SEQ", "UNDO",
        "NOTE REPEAT", "KEYS PADS", "K6 T8", "DRUM KIT", "K6 T5", "SAMPLES",
        "HOLD REPEAT", "GRID", "SEQ LEFT", "STEP",
        "FADER BANK", "FX OR DAW", "FX 4 TO 7", "MAP K1-4", "GLOBE", "MIX",
        "PADS 1-8", "MUTE", "PADS 9-16", "SOLO",
        "GLOBE RIGHT", "SAVE", "K1  K2", "NAME", "K4", "SLOT",
        "GLOBE LEFT", "OPEN", "PATCH", "EXIT",
        "STOP FIRST", "HOLD GLOBE", "CHN KEY", "KEYS CH", "PAD 1-16", "PADS CH",
        "SYNC KEY", "INT MIDI", "SYNC IS ON", "PRE 1",
        "SEQ LEFT", "STEP", "REC STOPPED", "STEP IN", "K7", "MOVE STEP",
        "OCTAVE -/+", "MOVE 16", "HOLD REPEAT", "GRID PADS",
        "PARA", "QUICK", "HOLD PARA", "EDITOR", "CHORD", "ENV LFO",
        "SCALE", "SCALING", "HOLD ARP", "PATTERN",
        "GLOBE", "LEVELS", "FADER BANK", "GROUP", "K7", "PAD LIGHTS",
        "RIGHT TWICE", "SOURCE", "SOURCE K2", "ROLE",
        "HOLD REC", "ONE LOOP", "HOLD REPEAT", "MATRIX", "K3", "LANE",
        "HOLD SEQ K1+", "DUP BAR", "SAVE K3+", "SAVE AS",
        "MIX LEFT X2", "SCENES", "K1", "SLOT", "GLOBE", "STORE",
        "PADS 1-8", "RECALL", "SAME PAD", "CANCEL"
    };
    unsigned view=live_guide-1;
    heading(titles[view],view,LIVE_HELP_PAGES);
    for (unsigned i=0; i<5; ++i) {
        unsigned y=64+i*31, at=10*view+2*i;
        dim_text(7,y+4,tips[at]);
        right(233,y,tips[at+1],2,i ? TEXT : ACCENT);
    }
    hint="< PAGE >     KNOB BANK CLOSE";
}
static void count_draw(void)
{
    center(120,66,"COUNT IN",2,ACCENT,BACK);
    number(109,91,frame_count,1,4,TEXT,BACK);
    for (unsigned i=0; i<4; ++i) paint_fill(30+i*46,140,41,6,i<frame_count?ACCENT:RULE);
    hint="PLAY OR REC CANCELS COUNT";
}
static void meter(unsigned x, unsigned y, unsigned width, unsigned amount, unsigned maximum)
{
    paint_fill(x,y,width,6,PANEL);
    if (amount > maximum) amount=maximum;
    if (maximum) paint_fill(x,y,(amount*width + maximum/2)/maximum,6,ACCENT);
}
static void name_view(const struct groove_view *v)
{
    char tag[5], name[11]={0};
    if (v->type==GROOVE_DX7) {
        bank_text(tag,v->program>>5,(v->program&31U)+1U);
        memcpy(name,frame_patch+145,10);
        unsigned n=10;
        while (n && name[n-1]==' ') name[--n]=0;
        text(7,61,tag,3,ACCENT,BACK);
        text(72,n<=9?61:65,name,n<=9?3:2,TEXT,BACK);
        if (v->modified) accent_text(60,61,"*");
    } else text(7,61,source_names[v->type],3,ACCENT,BACK);
}
static void harmony(const char *notes)
{
    if (!notes) { dim_text(7,98,"PLAY A NOTE OR CHORD"); return; }
    unsigned n=live_chord_size;
    if (!n) {
        unsigned length=(unsigned)strlen(notes);
        text(7,91,notes,length<13?3:length<=18?2:1,TEXT,BACK);
        return;
    }
    char chord[16];
    if (n>=sizeof chord) n=sizeof chord-1;
    memcpy(chord,notes,n);
    chord[n]=0;
    if (n==1 || (n==2 && chord[1]=='#')) strcat(chord," MAJ");
    const char *keys=notes+n+1;
    unsigned width=(unsigned)strlen(chord);
    unsigned z=width<=6?3:2;
    unsigned x=7+6U*width*z+9;
    if (x+6U*strlen(keys)>234U) {
        text(7,86,chord,2,ACCENT,BACK);
        plain_text(7,105,keys);
    } else {
        text(7,z==3?91:94,chord,z,ACCENT,BACK);
        right(233,98,keys,1,TEXT);
        paint_fill(x-4,92,1,18,RULE);
    }
}
static const char *const links[] = {"READY","MUTE","MUTE","WAIT","BUSY","OFF","HOST","ADV","LINK"};
static void player(const struct groove_view *v)
{
    const char *notes = live_keys();
    name_view(v);
    harmony(notes);
    if (live_pad_id) {
        dim_text(7,120,"PAD    MIDI      VEL");
        small_number(31,120,live_pad_id,2,TEXT);
        small_number(79,120,live_pad_note,3,TEXT);
        small_number(133,120,live_pad_velocity,3,TEXT);
    } else {
        dim_text(7,120,"KEYS CH      PADS CH");
        small_number(55,120,groove_midi_input_channel(smk37_performance_track(0))+1,2,TEXT);
        small_number(133,120,groove_midi_input_channel(smk37_performance_track(1))+1,2,TEXT);
    }
    for (unsigned i=0; i<2; ++i) {
        unsigned gate=i ? frame_meter>>24 : live_port_gate(FM1_MIDI_USB);
        unsigned x=7+78*i;
        color_text(x,144,i?"BLE":"USB",gate?DIM:ACCENT);
        color_text(x+24,144,links[gate<=8?gate:3],gate?DIM:ACCENT);
    }
    char s[12];
    decimal(s,live_key_shift,2);
    dim_text(177,144,"SEMI");
    right(233,144,s,1,TEXT);
}
static void mapped_controls(const struct groove_view *v, unsigned banks)
{
    static const char *const titles[]={"BANK A","BANK B","BANK C","BANK D"};
    for (unsigned i=0;i<4;++i) {
        char val[12];
        if (banks) {
            bank_text(val,i,(v->program&31U)+1U);
            knob(i,titles[i],val,i==(v->program>>5));
        } else {
            unsigned field=live_binding(i+4);
            int raw=field==3 && v->ready ? v->volume : live_read_value(field,track,v,frame_patch);
            live_number(val,field,raw);
            knob(i,live_target_label(field),val,0);
        }
    }
}
