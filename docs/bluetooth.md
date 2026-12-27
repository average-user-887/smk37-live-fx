# Follow a note from the keyboard to a phone

The stock SMK-37 Pro and Live FX are different instrument applications. Use the instructions for the one that is running.

## Factory keyboard

Hold BT to turn on wireless MIDI. Select **SMK-37 Pro_BLE** inside a BLE MIDI application. The similarly named audio device carries a different service. The [factory manual, pages 2–3](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=3) describes the two connections and automatic reconnection. Make sure a different phone or computer has not reclaimed the keyboard.

A steady LED or an open MIDI port confirms only part of the path. On Android 11 the [system Bluetooth MIDI service](https://github.com/aosp-mirror/platform_frameworks_base/blob/android-11.0.0_r1/media/packages/BluetoothMidiService/src/com/android/bluetoothmidiservice/BluetoothMidiDevice.java#L89-L168) discovers the characteristic, performs an initial read and requests notifications asynchronously. A descriptor write accepted locally still needs a successful completion. A correct subscription still needs the peripheral to send a message.

## Live FX on OPEN

Select **DEVICE** for a phone that connects to the keyboard. Leave Bluetooth on. In the MIDI pages check that KEY OUT is on and OUT PORT includes BLE. For a simple test use the first keyboard track with its arpeggiator off. A saved choice to disable a route survives startup. The connection settings and advertised name differ from stock. See [OPEN MIDI and Bluetooth](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#L43-L53).

## On the performance screen

On PATCH, Quick and track FX, look below the fader bars. The keyboard samples the same port availability as the MIDI router. It keeps both port names visible as other controls change.

| Indicator | What it means |
| --- | --- |
| Cyan USB or BLE | The SDK reports an available MIDI output. A gray port name means the output is unavailable. The name color remains independent of the route setting. |
| READY | The output is available and the live route is enabled. A client still has to receive a note to verify the whole connection. |
| MUTE | KEY OUT or the destination mask prevents live output. The port name still tells you about the link. |
| BUSY | This port has a pending stop or reset. Other destinations have their own recovery state. |
| WAIT | The MIDI output is unavailable. For USB check the host, cable and enumeration. |
| ADV / LINK | BLE is advertising or has a radio link that is not yet a ready MIDI port. |
| OFF / HOST | Bluetooth MIDI is off or the keyboard is waiting in the central role. For a phone connecting to the keyboard, check DEVICE. |
| Q 003 | The SDK has accepted three live attacks for BLE since the last reset or wrap. Q is a cumulative counter, not a queue depth. |
| CH01 / T 1 | The focused track sends on channel 1, and track 1 is selected. Other tracks can use different channels. |
| FX / DAW | Faders control internal assignments or USB CC20–23. The latter requires an available and enabled USB output. |

Hold **KNOB BANK** on the Pro or **SHIFT** in Virtual Pro to see the shortcuts, then release to return. In **Virtual Pro**, USB and BLE below the LCD are simulated switches. They exercise the application's independent output and display states. A selected MIDI input in the editor is separate. Its message count cannot identify the physical transport.

## Bluetooth settings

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
