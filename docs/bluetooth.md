# Follow a note from the keyboard to a phone

The stock SMK-37 Pro and Live FX are different instrument applications. Use the instructions for the one that is running.

## Factory keyboard

Hold BT to turn on wireless MIDI. Select **SMK-37 Pro_BLE** inside a BLE MIDI application. The similarly named audio device carries a different service. The [factory manual, pages 2–3](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=3) describes the two connections and automatic reconnection. Make sure a different phone or computer has not reclaimed the keyboard.

A steady LED or an open MIDI port confirms only part of the path. On Android 11 the [system Bluetooth MIDI service](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-11.0.0_r1/media/packages/BluetoothMidiService/src/com/android/bluetoothmidiservice/BluetoothMidiDevice.java#L89-L168) discovers the characteristic, performs an initial read and requests notifications asynchronously. A descriptor write accepted locally still needs a successful completion. A correct subscription still needs the peripheral to send a message.

## Live FX on OPEN

Tap **BT**. Set K1 radio to ON and K3 role to **DEVICE** for a phone connecting to the keyboard. K2 controls Bluetooth audio separately. Check **SEQ · MIDI TRK** K3 BLE ON and **MIDI OUT** K2 KEY OUT ON while stopped. Use the first keyboard track with its arpeggiator off. A disabled route can survive a restart. See [OPEN MIDI and Bluetooth](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#L43-L53).

## On the performance screen

PATCH shows USB and BLE. MIDI OUT includes DIN. Read the word beside each port. In the simulator these states describe virtual destinations.

| Indicator | What it means |
| --- | --- |
| READY | The local port and routing permit live output. Verify the note on the receiving device. |
| MUTE | KEY OUT or the destination mask prevents live output. |
| BUSY | A pending stop or reset is being handled on that port. |
| WAIT | The destination is unavailable. For USB check cable, host and enumeration. |
| ADV / LINK | BLE is advertising or has a radio link while MIDI readiness is pending. |
| OFF / HOST | Bluetooth MIDI is disabled or the keyboard is acting as a central. Select DEVICE for a phone. |

Tap KNOB BANK for help, use the arrows to reach MIDI and tap KNOB BANK to leave. Hold GLOBE and tap the desired CHN key or pad while stopped to change a channel.

## Bluetooth settings

Use → for HOST. K1 selects a device, K2 selects the action and GLOBE applies it. Browsing alone never scans. On the first page, leave K4 at KEEP to retain pairings. Forgetting pairings requires a separate confirmation.

Press **BT** to check the role, radio state and counters. An active radio warning takes priority over the counter row.

| Display | What it measures |
| --- | --- |
| IN | Positive play requests reaching the physical key or pad handler. Navigation pads and invalid sample slots do not count. |
| Q | Positive live Note On messages the SDK accepted for BLE. A queued message can still fail downstream. |
| ERR | Positive live Note On messages rejected by the BLE send call. An offline, unrouted or already recovering port can skip an attempt without increasing ERR. |
| KEY OUT OFF / BLE ROUTE OFF | A live-output preference or destination mask blocks the route. |
| BT OFF / BT HOST / BT WAIT | The port is unavailable. Check radio power, role and then the connection state on the Bluetooth screen. |
| BT ADV / BT LINK | The device is advertising or linked while MIDI readiness is pending. |
| BT BUSY | The router is finishing recovery on this port. Other ports are independent. |
| ROUTE OK | Live output is eligible. A positive change in Q confirms local queue acceptance. |

All three counters are in RAM and wrap from 255 to 0. No pitches, velocities, addresses or timestamps are recorded by the meter. Sequencer, arpeggiator and forwarded traffic do not contribute to Q or ERR. Layered tracks, shared note ownership and disabled tracks can make IN and Q differ.

A listener dropping its BLE link should leave physical notes on USB and DIN playing until release. OPEN still requests a safety reset if the departing peer supplied accepted MIDI input other than Active Sensing. A sending peer can therefore interrupt other parts. A panic or explicit route change can also reset note state.

## Interpreting a failure

1. Play one key and one pad, releasing each. Use one receiver at a time. If possible compare with USB input counts during the same window. Several USB endpoints can mirror a single performance.
2. If IN changes without Q, check the gate, selected track, channel routing and ARP. If ERR increases, the local SDK rejected a send. A missed BLE clock tick on a full queue contributes to the router's drop count. It no longer forces an all-sound-off that destroys the pending key release.
3. If Q increases but the receiver stays silent, distinguish a missing subscription from a missing notification. On a test central with consent, check the MIDI characteristic's read result, the notification callback registration, and the client configuration write response and readback. Count callbacks before decoding packets. A valid Note On with positive velocity is the first evidence of playable input. A zero-velocity Note On is a release.
4. Test a second host independently and repeat on battery power. If the second host receives notes, inspect the first host's Bluetooth service. If neither does, investigate the instrument's settings, software version and radio. Keep firmware installation separate from diagnosis.

The [SDK](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/include/fm1.h#L26-L35) exposes readiness and queued, offline and full results. Its native radio implementation is prebuilt. The simulator tests the application and virtual ports. It cannot confirm on-air notifications, radio performance or another device's subscription.
