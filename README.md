# SMK-37 Pro · Live FX

A performance-first firmware project for the **M-VAVE SMK-37 Pro**. Switch on, play the first FM voice, reach the four effects without a menu and tap PATCH to change what the encoders do. A PC editor and a hardware-free simulator use the same assignments.

[Control specification](docs/spec.md) · [Test record](docs/verification.md) · [Build guide](docs/build.md) · [Bluetooth diagnostics](docs/bluetooth.md) · [Backup and recovery](docs/factory.md) · [Community projects](docs/community.md)

## RC4 · Pro RGB timing and hands-free tests

**Experimental driver fix.** The [Pro driver](docs/rgb-driver.md) now sends 256 reset bytes before the same 16 GRB colors. RC3 passed a slow chase but showed stray lights in motion. RC4 still needs a physical test.

**Run the [USB light bench](docs/pad-diagnostics.md#full-auto)** after confirming the RC4 build. Start on PATCH ON with the pads released. One action on the PC runs four D1 passes, the blue bit-shift check, 32 soft and firm light probes, the track display and a complete 38.4 s split cycle. It returns to play, releases the camera and reports numeric results. The bench uses temporary USB commands and never installs firmware. The camera-only option works without USB.

**Split Rows** starts two offset, color-cycling rows. A hit brightens just the pad you played. Velocity sets the strength of the single glow. Hold **KNOB BANK** to see track and mute colors.

**Choose a layout.** Tap **GLOBE**, turn **K6** on MIX and read the selection on the LCD. Choose Split Rows, Together, Rainbow Glow or D1 Shimmer. Tap **GLOBE** again and tap **PATCH** to play. Leave a few seconds for the setting to save. K6 on PATCH still controls the assigned sound parameter.

[Try the RC4 virtual panel](docs/build.md#rc4-panel) · [Lighting settings](docs/spec.md#pad-lighting) · [D1 diagnostics](docs/pad-diagnostics.md) · [RC4 build and hashes](docs/verification.md) · [MIDI test contribution](https://github.com/average-user-887/smk37-live-fx/commit/1ee627f0c5330921c8d72119e5c9af44de4ebf22)

**Diagnostics are still included.** On PATCH ON with step mode off, hold **KNOB BANK**, tap **←** and release both. In PAD LIGHTS, tap a pad to isolate it, turn K1 to step, tap → for BIT SHIFT, press FADER BANK to restart D1 and tap ← to exit. One Pro passed the earlier D1 chase over six passes. The [simulator](docs/build.md#rc4-panel) also has a Bit shift button.

**Development status**

The application builds against the real Pro SDK. Host tests and the WebAssembly simulator exercise its controls and audio. RC1 booted on one Pro after migration from V016. The workbench verified the build and sample bank. Faders and encoders moved the displayed controls, and KNOB BANK revealed pad colors. Audio headroom, BLE delivery and physical rollback still need hardware tests. This repository contains source, with no updater payload or automatic keyboard writes. It targets the **SMK-37 Pro** only. Read the [hardware readiness checklist](docs/preflight.md) before considering any board work.

## Play

**Pad response.** Split Rows, Together and Rainbow Glow have a single velocity peak. D1 Shimmer keeps the original second glint. Both rainbow modes have the same colors on both rows. Pressure leaves the initial strike alone. The mixer, menus and sequencer retain their own indicators.

**Hold KNOB BANK for shortcuts.** Hold KNOB BANK alone on PATCH to see help and the track colors. Release the button before playing the pads. [Panel labels and shortcuts](docs/spec.md#pro-panel-labels) · [Windows USB check](docs/verification.md#windows-usb-check)

On a normal start the screen opens on **A01** with PATCH active. Notes sound as soon as the engine is ready. The transport stays stopped. The saved A01 library voice wins over the factory fallback. Saved projects remain available through the project menu.

| Action | Result |
| --- | --- |
| Turn K1, K2, K3 or K4 | Choose a voice within bank A, B, C or D. The first turn steps from the current slot in the new bank. Each bank stops at 01 and 32. |
| Turn K5, K6, K7 or K8 | Set algorithm, feedback, poly/mono or track level. The LCD names the actual targets. |
| Move F1 or F2 | Adjust the low-pass cutoff or drive on the internal synth mix. The neutral positions are F1 all the way up and F2 all the way down. |
| Move F3 or F4 | Adjust the focused track's reverb or delay send. Shared return and time settings remain available on FX. |
| Hold KNOB BANK on PATCH, Quick or track FX | Read the panel shortcuts. Release KNOB BANK to return. Holding it alone changes no assignment or sound. |
| Read USB and BLE | A cyan port name reports an available MIDI output. Green READY means live routing is enabled. Amber MUTE or BUSY means a blocked route or recovery. A gray port name means the SDK lacks that output now. |
| Tap PATCH | Switch between the eight-knob performance layout and the underlying OPEN page. The button latches the controls. Your fingers still own the notes. |
| Tap FADER BANK on a performance page | Switch between FX and USB DAW control. In DAW mode use MIDI Learn on CC20, CC21, CC22 and CC23. |
| Hold KNOB BANK and press PATCH | Open the source selector. Use the left arrow for HOME. |
| Play several keys | Read held pitches and a recognized chord on the LCD. Pedal sustain still works in the engine. |

After an assignment or program change, move a slider to the displayed target or across it. The first reading never changes a setting. This avoids volume and tone jumps when switching contexts. In DAW mode each fader's first sample establishes its baseline. The switch emits no MIDI. Reconnecting USB resets the baseline. Octave and ordinary transport buttons keep PATCH active. Selecting a different synth engine leaves the FM bank controls.

Cutoff and drive process the **internal stereo sum**, including returns, before incoming USB or Bluetooth playback is mixed in. They do not alter audio streamed from the phone or computer. Reverb and delay use real track sends. A muted return can make a send inaudible. FM parameter changes can take effect on the next keypress. Switching programs or mono/poly can reset an internal voice. When K1–4 change the local FM program, an external MIDI note continues until you release its last physical key. Switching the arpeggiator or changing routes can end an external note.

## Make your own layout

1. On PATCH, hold **KNOB BANK** and turn **K5–K8** to bind the corresponding fader. Add **FADER BANK** while holding KNOB BANK to assign that knob instead.
2. On PARA (Quick Edit) or track FX, do the same with **K1–K4**. PATCH pairs the FX faders with the Quick Edit knobs. The bank selectors stay fixed.
3. Choose from 22 targets, including LFO controls and all six operator levels. The LCD shows the assignment and native value. Manual changes are volatile.
4. For repeatable startup assignments, open [the editor](pc/index.html) locally, export a preset and pass it to the build with `--profile`. The [profile guide](docs/profiles.md) explains the two pages, pickup and the USB-only, physically armed RAM protocol.

Press **?** or use the help button for the hardware and computer shortcuts. In the simulator bundle, turn on **Virtual Pro** to use the compiled OPEN application. Click the LCD to enlarge it. Toggle the virtual **USB** or **BLE** link or hold **KNOB BANK** below the LCD. These controls affect only the simulation. The PC MIDI input indicator reports activity from the selected input independently. Sound starts off. Enable sound explicitly and press a key to audition the selected voice. Clearing or hiding the simulator silences it.

The standalone editor can request **MIDI input only** after you opt in. It never opens a MIDI output. The virtual keyboard, faders, profile exchange and LCD in a simulator bundle operate on an isolated local instance. A stock keyboard does not gain onboard effects by opening an HTML file.

## Check a phone connection

The performance screen shows the focused track and channel, separate USB and BLE states, the BLE attack count Q and the current FX or DAW mode. If Bluetooth disconnects while a phone is only listening, notes on other outputs stay held until release. A peer that sent MIDI into the synth can still trigger OPEN's safety reset when it disconnects. Open the Bluetooth page to compare the physical input count with accepted and rejected sends. These counters stay in RAM. The [Bluetooth guide](docs/bluetooth.md) explains how to distinguish a local routing issue from missing notifications on the receiving device.

## Build and test

Use the [build guide](docs/build.md) to prepare a separate checkout with the exact [OPEN V01 source and binary SDK](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db). The Pro compiler builds a local package without contacting the device. The workstation editor can also be used without the SDK.

```sh
python tools/test.py
python tools/bundle.py --help
```

The [stock guide](docs/factory.md) covers factory controller assignments, backups, known recovery boundaries and the distinction between the stock application and OPEN. The [architecture notes](docs/architecture.md) trace the published panel, synthesizer and storage paths. The original, detached [hold-gesture experiment](adapter/README.md) is retained for comparison. It is not in the live dispatcher.

## What changes in OPEN

The development build replaces the startup splash and automatic last-project restore with an immediately playable A01 screen. Its sixteen factory project entries are **empty performance starters**, one every eight voices from A01 through D25. They replace the demo arrangements so all 128 DX7 voices fit. This does not resize the user's project or sample areas. Moving from factory firmware to OPEN is a separate migration that can erase settings and content. Read the recovery notes before considering it.

## Licenses

The independent controls, DSP, note recognition, PC editor and original build and test utilities are under the [MIT license](LICENSE). Prior grants on earlier releases remain valid.

The [OPEN bridge](adapter/) and changes to M-VAVE application files use [GPLv3-only with M-VAVE’s SDK linking permission](licenses/m-vave/LICENSE.md). The combined application remains GPL-covered. The proprietary engine and other third-party components keep their [separate terms](licenses/m-vave/THIRD_PARTY.md). The SDK permission is device-specific. A distributor of a built image or workbench must supply the corresponding application source, required notices and build and installation scripts. A build composed of these parts cannot be relicensed wholesale under MIT.

Independent project. M-VAVE has not certified this build.
