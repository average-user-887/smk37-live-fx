/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
static const char *const live_gates[] = {"ROUTE OK", "KEY OUT OFF", "BLE ROUTE OFF", "BT WAIT", "BT BUSY", "BT OFF", "BT HOST", "BT ADV", "BT LINK"};
static struct fm1_bluetooth_status frame_radio;
static unsigned frame_radio_flags, frame_radio_role;
static __attribute__((noinline)) void draw_ble(const struct fm1_ble_status *status)
{
    static const char *const states[] = {"OFF", "IDLE", "WAIT DEVICE",
        "SCANNING", "LINKING", "FIND MIDI", "LINKED", "MIDI READY", "UNLINKING"};
    static const char *const errors[] = {
        "", "STACK BUSY", "TIMED OUT", "NOT BLE MIDI", "GATT FAILED", "LINK LOST",
        "PAIR FAILED", "KEY MISSING", "PAIR UNSAVED"};
    unsigned on = (frame_radio_flags & GROOVE_RADIO_ON) != 0;
    unsigned midi = frame_radio_flags & GROOVE_RADIO_MIDI ? 1U + frame_radio_role : 0;

    heading(radio_ui.view?"BT  HOST":"BLUETOOTH",radio_ui.view,2);
    const char *state = !on ? "BT OFF" : !frame_radio.ready ? "RADIO NOT READY"
        : status->pending ? "APPLYING"
        : !midi ? "MIDI OFF" : status->state == FM1_BLE_OFF ? "MIDI START"
        : status->state <= FM1_BLE_DISCONNECTING ? states[status->state] : "UNKNOWN";
    char progress[40];
    if (on && frame_radio.ready && (status->pending || status->state == FM1_BLE_SCANNING ||
        status->state == FM1_BLE_CONNECTING || status->state == FM1_BLE_DISCOVERING)) {
        unsigned n = (unsigned)strlen(state);
        memcpy(progress, state, n);
        progress[n++] = ' ';
        decimal(progress + n, (int)radio_ui.seconds, 1);
        n = (unsigned)strlen(progress);
        progress[n++] = 'S'; progress[n] = 0;
        state = progress;
    }
    text(7,61,state,strlen(state)>18?1:2,ACCENT,BACK);
    if (!radio_ui.view) {
        const char *audio = !on || !(frame_radio_flags&GROOVE_RADIO_AUDIO) ? "AUDIO OFF" :
            frame_radio.audio_playing?"AUDIO PLAY":frame_radio.audio_connected?"AUDIO LINKED":"AUDIO WAIT";
        dim_text(7,91,audio);
        knob(0,"RADIO",on?"ON":"OFF",0);
        knob(1,"AUDIO",frame_radio_flags&GROOVE_RADIO_AUDIO?"ON":"OFF",0);
        knob(2,"ROLE",midi==2?"HOST":midi==1?"DEVICE":"OFF",0);
        knob(3,"BONDS",radio_ui.action?"FORGET":"KEEP",radio_ui.action);
        hint=radio_ui.action?"GLOBE REVIEW     PATCH EXIT":"RIGHT FOR HOST DEVICES";
    } else {
        static const char *const host[] = {"CONNECT","SCAN","DISCONNECT"};
        if (status->count && radio_ui.device<status->count && radio_ui.device<FM1_BLE_MAX_DEVICES) {
            const struct fm1_ble_device *item=frame_devices+radio_ui.device;
            char name[23]={0};
            unsigned n=sizeof item->name<22?sizeof item->name:22;
            memcpy(name,item->name,n);
            plain_text(7,96,name[0]?name:"UNNAMED");
            number(175,96,item->rssi,1,1,DIM,BACK);
        } else dim_text(7,96,"NO DEVICES    K2 SCAN    GLOBE");
        dial(0,"DEVICE",status->count?radio_ui.device+1:0,1);
        knob(1,"ACTION",radio_ui.action==2?"DROP":host[radio_ui.action],0);
        hint="GLOBE APPLY    PATCH EXIT";
    }
    const char *error=radio_ui.forget==1?"FORGET PAIRS? GLOBE YES  PATCH NO"
        : radio_ui.forget == 2 && !status->pending && !status->error ? "FORGET ON PC TOO, THEN PAIR"
        : groove_settings_status() ? "SETTINGS UNSAVED: RETRY"
        : radio_ui.result == -2 ? "BUSY: RETRY" : radio_ui.result == -3 ? "RADIO NOT READY"
        : radio_ui.result ? "UNAVAILABLE"
        : status->error <= FM1_BLE_BOND_SAVE_FAILED ? errors[status->error] : "";
    if (!radio_ui.view && !*error) {
        /* Reuse the status row unless an actual radio warning takes priority. */
        memcpy(progress, "IN 000  Q 000  ERR 000  ", 24);
        for (unsigned i = 0; i < 3; ++i) {
            unsigned n = (frame_meter >> (8 * i)) & 255U;
            char *p = progress + (i == 0 ? 3 : i == 1 ? 10 : 19);
            p[0] = '0' + n / 100;
            p[1] = '0' + (n / 10) % 10;
            p[2] = '0' + n % 10;
        }
        strcpy(progress + 24, live_gates[frame_meter >> 24]);
        dim_text(7,137,progress);
    } else if (*error) color_text(7,137,error,ALERT);
}
