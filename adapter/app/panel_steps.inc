/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Two physical rows. Cells are time slots, never an exclusive drum selector. */
static __attribute__((noinline)) void step_knob(unsigned col, unsigned bank)
{
    static const char *const labels[] = {"VELOCITY", "GATE", "PROB", "CHORD", "TIE", "LOCK", "VALUE", "NOTE"};
    unsigned setting = bank * 4 + col, v = groove_step_setting(track, cursor, setting);
    char value[12];
    if (setting == 1) { decimal(value, v ? v == 15 ? 100 : (v * 100 + 8) / 16 : 50, 1); strcat(value, "%"); }
    else if (setting == 2) { decimal(value, v ? (v * 100 + 4) / 8 : 100, 1); strcat(value, "%"); }
    else if (setting == 3) strcpy(value, groove_sequence_chord_name(v));
    else if (setting == 4) strcpy(value, v ? "ON" : "OFF");
    else if (setting == 5 && !v) strcpy(value, "OFF");
    else if (setting < 7) decimal(value, v, 1);
    else note_name(frame_views[track].step.note, value);
    if (groove_pad_count(track) && (setting == 1 || setting == 3 || setting == 4 || setting == 7)) strcpy(value, "--");
    knob(col, labels[setting], value, 0);
}
static void seq_knobs(const struct groove_view *v)
{
    static const char *const sources[]={"AUTO","USB","BLE","DIN"};
    if (seq_page==1 || seq_page==3) {
        for (unsigned i=0; i<4; ++i) step_knob(i,seq_page==3);
        return;
    }
    if (seq_page>=5) {
        if (seq_page==5) {
            knob(0,"TRACK",midi_modes[groove_midi_setting(track,0)],0);
            unsigned ports=groove_midi_setting(track,2), available=fm1_midi_output_ports();
            for (unsigned i=0;i<3;++i) {
                unsigned bit=1U<<output_ports[i];
                knob(i+1,output_names[i],!(available&bit)?"--":ports&bit?"ON":"OFF",0);
            }
        } else {
            knob(0,"SEQ OUT",seq_outputs[groove_midi_setting(track,9)],0);
            knob(1,"KEY OUT",groove_midi_setting(track,4) ? "ON":"OFF",0);
        }
        return;
    }
    char value[12], length[12];
    loop_value(length,v);
    const char *len=v->next_length!=v->sequence_length ? "NEXT LEN" : "LENGTH";
    if (seq_page==2) {
        static const char *const clicks[]={"OFF","REC","ON"};
        decimal(value,groove_sequence_setting(0),1);
        strcat(value,"%");
        knob(0,"SWING",value,0);
        knob(1,"CLICK",clicks[groove_sequence_setting(1)],0);
        knob(2,"COUNT",groove_sequence_setting(2)?"1BAR":"OFF",0);
        knob(3,len,length,0);
        return;
    }
    if (seq_page==4) {
        knob(0,"CLK IN",sources[groove_midi_setting(track,6)],0);
        knob(2,len,length,0);
    } else {
        dial(0,"LEVEL",v->volume,1);
        knob(1,len,length,0);
        if (groove_pad_count(track)) dial(2,v->type==GROOVE_SAMPLE?"SLOT":"DRUM",drum+1,2);
        else if (v->type==GROOVE_DX7 && !smk37_pad_steps()) {
            bank_text(value,v->program>>5,(v->program&31U)+1U);
            knob(2,"VOICE",value,0);
        } else {
            note_name(selected_note,value);
            knob(2,"NOTE",value,0);
        }
    }
    if (v->clock_mode && !v->tempo) strcpy(value,v->clock_state==GROOVE_CLOCK_LOST?"LOST":"WAIT");
    else decimal(value,v->tempo,1);
    knob(seq_page==4?1:3,v->clock_mode?"MIDI BPM":"BPM",value,0);
}

static const char drum_code[11][3]={"BD","SD","LT","MT","HT","RS","CP","CB","CY","OH","CH"};
static void part_code(char *p,unsigned kit,unsigned part)
{
    if (kit==8) { p[0]='S'; p[1]='1'+part; }
    else if (part<11) memcpy(p,drum_code[part],2);
}
static void cell_sound(unsigned x,unsigned y,const struct groove_step *step,
                       unsigned kit,unsigned ink,unsigned bg)
{
    char a[12]={0},b[5]={0};
    if (kit) {
        /* Prefer the selected part. Show up to four full abbreviations,
         * then reserve the last corner for the number of additional layers. */
        unsigned n=0;
        for (unsigned j=0;j<=kit;++j) {
            unsigned part=j?j-1:drum;
            if ((j && part==drum) || !(step->drums&(1U<<part))) continue;
            if (n<4) {
                char *p=n<2?a:b;
                p+=2*(n&1U);
                part_code(p,kit,part);
            }
            n++;
        }
        if (n==1) center(x+13,y+12,a,2,ink,bg);
        else if (n==2) {
            /* Stack the pair. Separating them makes coincident hits legible. */
            center(x+13,y+20,a+2,1,ink,bg);
            a[2]=0;
            center(x+13,y+11,a,1,ink,bg);
        } else {
            if (n>4) { b[2]='+'; b[3]='0'+n-3; }
            center(x+13,y+11,a,1,ink,bg);
            center(x+13,y+20,b,1,ink,bg);
        }
    } else {
        note_name(step->note,a);
        if (a[2] && !a[3]) add_op(x+1,y+13,24,12,ink,bg,a);
        else center(x+13,y+(a[2]?15:12),a,a[2]?1:2,ink,bg);
        if (step->drums&31U) text(x+18,y+3,"+",1,ink,bg);
        else if (step->drums&(1U<<12)) text(x+18,y+3,"T",1,ink,bg);
    }
}
static void grid(const struct groove_view *v)
{
    struct groove_step cells[16];
    unsigned first=step_first(v), kit=groove_pad_count(track);
    groove_sequence_read(track,first,cells,16);
    if (kit && !seq_page && smk37_pad_steps()) {
        /* Six visible lanes, all sixteen steps. Each lane is a single
         * text primitive even on a fully populated page. */
        unsigned top=clamp((int)drum-2,0,(int)kit-6);
        for (unsigned i=0;i<16;++i)
            number(40+12*i,54,first+i+1,2,1,(i&3)?DIM:ACCENT,BACK);
        for (unsigned row=0;row<6;++row) {
            unsigned part=top+row, y=64+16*row;
            char s[20]="   ";
            part_code(s,kit,part);
            for (unsigned i=0;i<16;++i)
                s[i+3]=cells[i].drums&(1U<<part)?'O':(i&3)?'.':'-';
            text(5,y,s,2,part==drum?BACK:TEXT,part==drum?ACCENT:BACK);
        }
        unsigned pos=v->playing?v->play_step:cursor;
        if ((pos&~15U)==first) paint_fill(41+12*(pos&15U),61,10,2,ALERT);
        hint="K3 LANE   PADS 01-16   HOLD REPEAT EXIT";
        return;
    }
    const char *name=kit ? groove_pad_name(track,drum) :
        v->type==GROOVE_DX7 ? frame_fm_names[track] : source_names[v->type];
    if (seq_page==5 || seq_page==6) {
        plain_text(7,62,"IN       OUT");
        number(25,58,1+groove_midi_input_channel(track),2,2,ACCENT,BACK);
        number(86,58,1+groove_midi_setting(track,1),2,2,ACCENT,BACK);
    } else if (seq_page==1 || seq_page==3) {
        char caption[21]="STEP ";
        decimal(caption+5,cursor+1,2);
        accent_text(7,62,caption);
        if (!kit && v->step.velocity) {
            char note[12];
            note_name(v->step.note,note);
            if (!(v->step.drums&31U)) text(63,58,note,2,TEXT,BACK);
            else {
                plain_text(61,62,note);
                plain_text(89,62,groove_sequence_chord_name(v->step.drums&31U));
            }
        } else if (kit && v->step.drums) {
            /* The grid may abbreviate a stack. STEP lists every active lane. */
            unsigned n=0,row=0;
            for (unsigned j=0;j<kit;++j) if (v->step.drums&(1U<<j)) {
                if (n==17) {
                    caption[n]=0;
                    plain_text(54,56,caption);
                    n=0; row=1;
                }
                if (n) caption[n++]=' ';
                part_code(caption+n,kit,j);
                n+=2;
            }
            caption[n]=0;
            plain_text(54,row?67:62,caption);
        } else dim_text(61,62,"EMPTY");
    } else text(7,58,name,strlen(name)>9?1:2,TEXT,BACK);
    static const char *const spans[]={"01-16","17-32","33-48","49-64"};
    right(233,61,spans[first>>4],1,ACCENT);
    right(183,61,smk37_pad_steps()?"GRID":groove_track_role(track)?track_modes[groove_track_role(track)]:
        pad_focus?"PADS":"KEYS",1,ACCENT);
    for (unsigned i=0;i<16;++i) {
        unsigned x=6+29*(i&7), y=80+40*(i>>3), step=first+i;
        unsigned head=v->playing && v->play_step==step;
        unsigned active=kit ? ((cells[i].drums>>drum)&1U) : ((v->active_steps>>step)&1U);
        unsigned occupied=kit ? cells[i].drums!=0 : active;
        unsigned bg=active ? ACCENT : occupied ? RULE : PANEL;
        unsigned ink=active ? BACK : occupied ? TEXT : (i&3) ? 0x7bcf : DIM;
        step_paper(x,y,step,occupied?cells[i].velocity:0,ink,bg);
        if (occupied) cell_sound(x,y,&cells[i],kit,ink,bg);
        if (cursor==step && (!v->playing || !step_follow)) frame(x,y,25,34,TEXT);
        if (head) paint_fill(x,y-4,25,3,writing?ALERT:TEXT);
    }
}
static void key_legend(const struct groove_view *v)
{
    /* Physical C through the second E. Black positions count as keys.
     * The final white key has PRE 1 on the body and SYNC in the box. */
    unsigned sync=seq_page==4;
    unsigned keys=groove_midi_input_channel(smk37_performance_track(0))+1;
    unsigned pads=groove_midi_input_channel(smk37_performance_track(1))+1;
    if (sync) {
        text(7,60,v->clock_mode?"MIDI":"INTERNAL",2,TEXT,BACK);
        right(233,63,v->clock_mode ?
            v->clock_state==GROOVE_CLOCK_LOCKED?"LOCKED":v->clock_state==GROOVE_CLOCK_LOST?"LOST":"WAIT":
            "READY TO PLAY",1,ACCENT);
    } else {
        plain_text(7,64,"KEYS CH");
        number(58,60,keys,2,2,pad_focus?TEXT:ACCENT,BACK);
        plain_text(115,64,"PADS CH");
        number(166,60,pads,2,2,pad_focus?ACCENT:TEXT,BACK);
    }
    static const uint8_t white[]={1,3,5,6,8,10,12,13,15,17};
    for (unsigned i=0;i<10;++i) {
        unsigned n=white[i], x=7+22*i;
        unsigned bg=(sync?n==17:n==keys)?ACCENT:TEXT;
        paint_fill(x,85,n==17?27:21,54,bg);
        if (n==17) text(x+2,126,"SYNC",1,BACK,bg);
        else number(x+(n>=10?5:8),126,n,1,1,BACK,bg);
    }
    for (unsigned i=0;i<9;++i) if (white[i]+2==white[i+1]) {
        unsigned n=white[i]+1, x=21+22*i;
        unsigned bg=!sync && n==keys?ACCENT:BACK;
        paint_fill(x,85,15,34,BACK);
        paint_fill(x+1,85,13,32,bg);
        number(x+(n>=10?2:5),103,n,1,1,bg==BACK?TEXT:BACK,bg);
    }
    dim_text(7,147,sync?"PRE 1   SECOND E   AFTER CHN 16":"COUNT BLACK KEYS    K2-K4 GLOBAL");
    if (v->playing || writing) hint="STOP BEFORE MIDI SETUP";
    else if (!sync) hint="HOLD GLOBE    CHN KEY OR PAD";
}
static void output_view(void)
{
    for (unsigned i=0;i<3;++i) {
        unsigned y=59+24*i;
        unsigned gate=i==1 ? frame_meter>>24 : live_port_gate(output_ports[i]);
        if (gate>8) gate=3;
        text(7,y,output_names[i],2,TEXT,BACK);
        paint_fill(68,y+3,7,7,gate?RULE:ACCENT);
        text(94,y,links[gate],2,gate?DIM:ACCENT,BACK);
    }
    plain_text(7,142,"BLE QUEUE     ERRORS");
    small_number(69,142,(frame_meter>>8)&255U,3,TEXT);
    small_number(139,142,(frame_meter>>16)&255U,3,TEXT);
    hint=transport_seen || writing?"STOP BEFORE MIDI SETUP":"K1 SEQUENCER    K2 PLAYED NOTES";
}
static void sequencer(const struct groove_view *v)
{
    unsigned rank=seq_rank[seq_page];
    if (seq_banner) {
        heading("",rank,7);
        text(7,24,seq_pages[seq_page],3,ACCENT,BACK);
    } else {
        char title[16]="SEQ  ";
        strcat(title,!seq_page && smk37_pad_steps() && groove_pad_count(track)?"MATRIX":seq_pages[seq_page]);
        heading(title,rank,7);
    }
    hint=live_pass==1?"ONE LOOP AT STEP 01":live_pass?"ONE LOOP   AUTO REC OFF":
        writing ? v->playing?"REC TO FINISH    LOOP KEEPS PLAYING":"K7 SKIP    REC TO FINISH" :
        smk37_pad_steps() ? (seq_page==1 || seq_page==3 ? "PADS SELECT A STEP":"PADS TOGGLE STEPS  HOLD REPEAT EXIT") :
        seq_page==3 && groove_step_setting(track,cursor,5) ? groove_lock_parameter_name(track,groove_step_setting(track,cursor,5)-1) :
        seq_page==1 && !v->playing ? "REC STEP ENTRY    K7 STEP" :
        seq_page==4 ? "HOLD GLOBE TAP SYNC ON PRE 1" :
        seq_page==5 ? "GLOBE WITH CHN KEY OR PAD" :
        v->playing ? "REC OVERDUB    HOLD PLAY REWIND" : "REC START     HOLD SEQ TOOLS";
    if (v->playing && !frame_count) {
        unsigned beat=v->play_step/4, total=v->sequence_length/4;
        for (unsigned i=0;i<total;++i) {
            unsigned width=224U/total;
            paint_fill(8+i*width,49,width-2,3,
                i==beat ? writing?ALERT:ACCENT : !(i&3U)?DIM:RULE);
        }
    }
    if (frame_count) count_draw();
    else if (!smk37_pad_steps() && (seq_page==4 || seq_page==5)) key_legend(v);
    else if (!smk37_pad_steps() && seq_page==6) output_view();
    else grid(v);
    if (!writing && !frame_count && !groove_pad_count(track) && seq_page<3) {
        const char *notes=live_keys();
        if (notes) hint=notes;
    }
    seq_knobs(v);
}
