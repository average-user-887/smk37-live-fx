/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Engine values retain their own units. Each instrument occupies the same
 * four positions, including sparse controls on one-shot samples. */
/* FM1 algorithm layout drawn with bounded RGB565 primitives. */
/* One byte per operator. Upper nibble indexes column/row, lower
 * nibble indexes branch/feedback. Draw the same 32 diagrams. */
static const uint8_t positions[16] = {0x00, 0x10, 0x11, 0x12, 0x20, 0x21, 0x22, 0x30, 0x31, 0x32, 0x33, 0x40, 0x41, 0x42, 0x50, 0x51};
static const uint8_t connections[] = {0x00, 0x01, 0x02, 0x03, 0x10, 0x11, 0x20, 0x21, 0x30, 0x31, 0x41};
static const uint8_t algorithms[32][6] = {
    {0x40, 0x50, 0x70, 0x80, 0x90, 0xa1}, /* 1 */
    {0x40, 0x51, 0x70, 0x80, 0x90, 0xa0}, /* 2 */
    {0x40, 0x50, 0x60, 0x70, 0x80, 0x91}, /* 3 */
    {0x40, 0x50, 0x60, 0x70, 0x80, 0x93}, /* 4 */
    {0x10, 0x20, 0x40, 0x50, 0x70, 0x81}, /* 5 */
    {0x10, 0x20, 0x40, 0x50, 0x70, 0x82}, /* 6 */
    {0x40, 0x50, 0x70, 0x80, 0xc4, 0xd1}, /* 7 */
    {0x40, 0x50, 0x70, 0x81, 0xc4, 0xd0}, /* 8 */
    {0x40, 0x51, 0x70, 0x80, 0xc4, 0xd0}, /* 9 */
    {0x40, 0x50, 0x61, 0x70, 0x80, 0xc4}, /* 10 */
    {0x40, 0x50, 0x60, 0x70, 0x80, 0xc5}, /* 11 */
    {0x10, 0x21, 0x70, 0x56, 0x80, 0xc4}, /* 12 */
    {0x10, 0x20, 0x70, 0x56, 0x80, 0xc5}, /* 13 */
    {0x40, 0x50, 0x70, 0x80, 0x90, 0xd5}, /* 14 */
    {0x40, 0x51, 0x70, 0x80, 0x90, 0xd4}, /* 15 */
    {0x40, 0x26, 0x50, 0x60, 0x84, 0x91}, /* 16 */
    {0x40, 0x27, 0x50, 0x60, 0x84, 0x90}, /* 17 */
    {0x40, 0x26, 0x51, 0x84, 0x90, 0xa0}, /* 18 */
    {0x10, 0x20, 0x30, 0x40, 0x70, 0x59}, /* 19 */
    {0x10, 0x40, 0x29, 0x70, 0x80, 0xc4}, /* 20 */
    {0x10, 0x40, 0x29, 0x70, 0xb0, 0x88}, /* 21 */
    {0x10, 0x20, 0x40, 0x70, 0xb0, 0x5a}, /* 22 */
    {0x10, 0x40, 0x50, 0x70, 0xb0, 0x89}, /* 23 */
    {0x10, 0x40, 0x70, 0xb0, 0xe0, 0x8a}, /* 24 */
    {0x10, 0x40, 0x70, 0xb0, 0xe0, 0xc9}, /* 25 */
    {0x10, 0x40, 0x50, 0x70, 0x80, 0xc5}, /* 26 */
    {0x10, 0x40, 0x51, 0x70, 0x80, 0xc4}, /* 27 */
    {0x40, 0x50, 0x70, 0x80, 0x91, 0xb4}, /* 28 */
    {0x10, 0x40, 0x70, 0x80, 0xb0, 0xc1}, /* 29 */
    {0x10, 0x40, 0x70, 0x80, 0x91, 0xb0}, /* 30 */
    {0x10, 0x40, 0x70, 0xb0, 0xe0, 0xf1}, /* 31 */
    {0x00, 0x10, 0x40, 0x70, 0xb0, 0xe1}, /* 32 */
};
static void algorithm_draw(unsigned algorithm, unsigned muted)
{
    const uint8_t *layout = algorithms[algorithm & 31U];
    unsigned left = 239, right = 0;
    /* Draw wires first so every destination terminates behind an operator. */
    for (unsigned i = 0; i < 6; ++i) {
        unsigned column = positions[layout[i] >> 4] >> 4, row = positions[layout[i] >> 4] & 15;
        int x = 19 + (int)column * 36, y = 135 - (int)row * 15;
        unsigned branch = connections[layout[i] & 15] >> 4, feedback = connections[layout[i] & 15] & 15;
        int bottom = row ? y + 15 : 153;
        if (!row) {
            if ((unsigned)x < left)
                left = (unsigned)x;
            if ((unsigned)x > right)
                right = (unsigned)x;
        }
        if (branch == 0)
            line(x, y + 12, x, bottom, DIM);
        else {
            line(x, y + 12, x, y + 15, DIM);
            int first = branch == 1 ? x - 36 : branch == 2 ? x + 36 : x;
            int last = branch == 4 ? x + 72 : branch >= 2 ? x + 36 : first;
            line(first < x ? first : x, y + 15, last > x ? last : x, y + 15, DIM);
            for (int dest = first; dest <= last; dest += 36)
                line(dest, y + 15, dest, bottom, DIM);
        }
        if (feedback) {
            int end_y = y + (int)(feedback - 1) * 15 + 12;
            line(x, end_y, x + 17, end_y, ACCENT);
            line(x + 17, end_y, x + 17, y - 4, ACCENT);
            line(x + 17, y - 4, x, y - 4, ACCENT);
            line(x, y - 4, x, y, ACCENT);
        }
    }
    line((int)left, 153, (int)right, 153, DIM);
    dim_text(104, 155, "OUT");
    for (unsigned i = 0; i < 6; ++i) {
        unsigned x = 8 + (positions[layout[i] >> 4] >> 4) * 36, y = 135 - (positions[layout[i] >> 4] & 15) * 15;
        uint16_t bg = muted & (1U << i) ? PANEL : i == op ? ACCENT : DIM;
        paint_fill(x, y, 22, 12, bg);
        number(x + 8, y + 3, i + 1, 1, 1, muted & (1U << i) ? DIM : BACK, bg);
    }
}
static void voice_knobs(void)
{
    const struct groove_fm_controls controls=frame_controls;
    const struct groove_view *v=frame_views+track;
    const uint8_t *patch=frame_patch;
    unsigned visible=page;
    for (unsigned col=0;col<4;++col) {
        char value[12];
        const char *label;
        if (visible == TONE_EDIT || (visible == FM_ENV && v->type != GROOVE_DX7)) {
            unsigned parameter = tone_parameter(col);
            const fm1_param_t *p = groove_tone_parameter(track, tone_part(), parameter);
            label = p ? p->name : "";
            if (!p)
                value[0] = 0;
            else
                tone_label(parameter, patch[parameter], p, value);
        } else if (visible == FM_ENV) {
            static const char *const labels[] = {"ATTACK", "DECAY", "SUSTAIN", "RELEASE"};
            label = labels[col];
            decimal(value, controls.envelope[col], 1);
            strcat(value, "%");
        } else if (visible == FM_EDIT || visible == FM_LFO) {
            unsigned parameter = fm_parameter(col);
            label = fm_labels[5 * fm_group + 1 + col];
            if (parameter == 255)
                value[0] = 0;
            else if (parameter < 126 && parameter % 21 == 17)
                strcpy(value, patch[parameter] ? "FIXED" : "RATIO");
            else if (parameter == 136 || parameter == 141)
                strcpy(value, patch[parameter] ? "ON" : "OFF");
            else if (parameter < 126 && parameter % 21 == 20)
                decimal(value, (int)patch[parameter] - 7, 1);
            else if (parameter < 126 && parameter % 21 == 8)
                note_name(patch[parameter] + 9, value);
            else if (parameter < 126 && (parameter % 21 == 11 || parameter % 21 == 12)) {
                static const char *const curves[] = {"-LN", "-EX", "+EX", "+LN"};
                strcpy(value, curves[patch[parameter] & 3]);
            } else if (parameter == 142) {
                static const char *const waves[] = {"TRI", "SAWDN", "SAWUP", "SQR", "SINE", "S/H"};
                strcpy(value, waves[patch[parameter] % 6]);
            } else
                decimal(value,
                        patch[parameter] + (parameter == 134   ? 1
                                            : parameter == 144 ? -24
                                                               : 0),
                        1);
        } else continue;
        knob(col,label,value,0);
    }
}
/* One illustrative LFO cycle. Shape numbers are in FM order. */
static void wave_view(unsigned shape, unsigned depth)
{
    static const int8_t sine[17]={0,6,12,17,23,27,30,31,32,31,30,27,23,17,12,6,0};
    static const int8_t held[8]={20,-26,15,32,-14,5,-30,20};
    line(7,109,232,109,RULE);
    int last=109;
    for (unsigned i=0;i<=32;++i) {
        int p=(int)i;
        int n=shape==0 ? p<8?4*p:p<24?64-4*p:4*p-128 :
              shape==1?32-2*p:shape==2?2*p-32:shape==3?p<16?32:-32:
              shape==4?(p<16?sine[p]:-sine[p-16]):held[(p>>2)&7];
        int y=109-n*(int)depth/150;
        if (i) {
            int x=7*p;
            if (shape==3 || shape==5) {
                line(x,last,x+7,last,ACCENT);
                if (y!=last) line(x+7,last,x+7,y,ACCENT);
            } else line(x,last,x+7,y,ACCENT);
        }
        last=y;
    }
}
static void track_lfo(void)
{
    const uint8_t *v=frame_patch;
    heading("TRACK LFO",1,2);
    text(7,61,v[2]?"PAN L/R":"TREMOLO",2,TEXT,BACK);
    static const uint8_t order[]={0,3,2,1};
    wave_view(order[v[3]&3],v[1]);
    dim_text(7,139,v[1]?"DEPTH":"DEPTH ZERO IS OFF");
    static const char *const labels[] = {"RATE Hz", "DEPTH", "TARGET", "WAVE"};
    static const char *const waves[] = {"TRI", "SQUARE", "SAW UP", "SAW DOWN"};
    for (unsigned i = 0; i < 4; ++i) {
        char value[12];
        if (!i) {
            unsigned rate = groove_lfo_rate(v[0]);
            char fraction[12]; decimal(value, rate / 100, 1); decimal(fraction, rate % 100, 2);
            strcat(value, "."); strcat(value, fraction);
        } else if (i == 1) { decimal(value, v[i], 1); strcat(value, "%"); }
        else strcpy(value, i == 2 ? (v[i] ? "PAN" : "VOLUME") : waves[v[i]]);
        knob(i, labels[i], value, 0);
    }
}
static void voice_editor(const struct groove_view *v)
{
    const uint8_t *patch=frame_patch;
    const struct groove_fm_controls *controls=&frame_controls;
    if (v->type!=GROOVE_DX7) {
        if (page==FM_LFO) { track_lfo(); return; }
        unsigned slot=tone_slot(), count=groove_tone_count(track,tone_part());
        heading(page==FM_ENV?"ENVELOPE":source_names[v->type],page==FM_ENV?0:tone_pages[track][slot],
            page==FM_ENV?2:advanced_edit?(count+3)/4:1);
        text(7,66,groove_pad_count(track)?groove_pad_label(track,tone_part()):source_names[v->type],2,ACCENT,BACK);
        for (unsigned i=0;i<4;++i) {
            unsigned n=tone_parameter(i);
            const fm1_param_t *param=groove_tone_parameter(track,tone_part(),n);
            if (param) meter(7+58*i,119,51,patch[n],param->max);
        }
        hint=page==FM_ENV?"RIGHT FOR LFO":advanced_edit?"K1-4 EDIT    PATCH EXIT":"HOLD PARA FOR MORE";
        if (v->type==GROOVE_SAMPLE) {
            dim_text(7,140,"SLOTS 1-8    USB IMPORT");
            hint="K7 SLOT     PLAY A PAD";
        }
    } else if (page==FM_EDIT) {
        heading(fm_labels[5*fm_group],operator_page[track][op],op<6?6:op==6?2:1);
        if (fm_group==1 || fm_group==2 || fm_group==6 || fm_group==7) {
            unsigned offset=op==6?126:(5-op)*21;
            if (op==6) accent_text(7,61,"PITCH");
            else { accent_text(7,61,"OP"); small_number(25,61,op+1,1,ACCENT); }
            dim_text(65,61,"HIGH RATE IS FAST");
            int x = 20, last_y = 150 - patch[offset + 7] * 64 / 99;
            /* Schematic widths keep all stages visible: higher RATE is faster.
             * L3 holds until release. This preview is not a millisecond trace. */
            for (unsigned i = 0; i < 4; ++i) {
                if (i == 3) { line(x, last_y, x + 30, last_y, ACCENT); x += 30; }
                int y = 150 - patch[offset + 4 + i] * 64 / 99;
                int next = x + 8 + (99 - patch[offset + i]) * 32 / 99;
                line(x, last_y, next, y, ACCENT);
                paint_fill((unsigned)next - 2, (unsigned)y - 2, 5, 5, TEXT);
                x = next;
                last_y = y;
            }
        } else algorithm_draw(patch[134],controls->operators);
        hint="PADS OP 1-6   7 PITCH   8 COMMON";
    } else if (page==FM_ENV) {
        heading("ENVELOPE",0,3);
        accent_text(7,65,controls->enabled?"ADSR ON":"ADSR OFF");
            /* Match adsr_config_set's millisecond/level mapping. Sustain has
             * an illustrative 400 ms hold; it lasts until the key is released. */
            unsigned a = 8U * controls->envelope[0], d = 100U + 8U * controls->envelope[1];
            unsigned r = 100U + 19U * controls->envelope[3], total = a + d + 400U + r;
            int x1 = 20 + a * 200U / total, x2 = 20 + (a + d) * 200U / total;
            int x3 = 20 + (a + d + 400U) * 200U / total;
            int y = 150 - (100U + 7U * controls->envelope[2]) * 53U / 1000U;
            unsigned color = controls->enabled ? ACCENT : DIM;
            line(20, 150, x1, 86, color); line(x1, 86, x2, y, color);
            line(x2, y, x3, y, color); line(x3, y, 220, 150, color);
        hint="K7 BYPASS     RIGHT FOR LFO";
    } else {
        heading(fm_labels[5*fm_group],lfo_page[track]+1,3);
        static const char *const waves[]={"TRIANGLE","SAW DOWN","SAW UP","SQUARE","SINE","S/HOLD"};
        text(7,61,waves[patch[142]%6],2,TEXT,BACK);
        wave_view(patch[142]%6,100);
        dim_text(7,142,patch[141]?"KEY SYNC ON":"KEY SYNC OFF");
        meter(99,142,133,patch[137],99);
    }
    voice_knobs();
}
static void arp(void)
{
    heading(arp_page?"ARP  HOLD":"ARP  NOTES",arp_page,2);
    text(7,64,groove_arp_enabled(track)?"ARP ON":"ARP OFF",3,ACCENT,BACK);
    dim_text(7,112,arp_page?"RELEASE KEYS FOR NEXT CHORD":
        groove_pad_count(track)?"DRUMS IGNORE RANGE AND GATE":"RATE FOLLOWS PROJECT TEMPO");
    dim_text(7,139,"OUT CH");
    small_number(50,139,groove_midi_setting(track,1)+1,2,TEXT);
        static const char *const rates[] = {"1/4", "1/8", "1/16", "1/32"};
        static const char *const modes[] = {"UP", "DOWN", "UP-DN", "RANDOM"};
        char range[12], gate[12];
        decimal(range, groove_arp_setting(track, 2) + 1, 1); strcat(range, " OCT");
        decimal(gate, (groove_arp_setting(track, 3) + 1) * 25, 1); strcat(gate, "%");
        if (!arp_page) {
            knob(0, "RATE", rates[groove_arp_setting(track, 0)], 0);
            knob(1, "DIRECTION", modes[groove_arp_setting(track, 1)], 0);
            knob(2, "RANGE", groove_pad_count(track) ? "--" : range, 0);
            knob(3, "GATE", groove_pad_count(track) ? "--" : gate, 0);
        } else {
            char swing[12]; decimal(swing, groove_arp_setting(track, 4), 1); strcat(swing, "%");
            knob(0, "SWING", swing, 0);
            knob(1, "HOLD", groove_arp_setting(track, 5) ? "ON" : "OFF", 0);
    }
    hint="ARP ON/OFF    PATCH EXIT";
}
