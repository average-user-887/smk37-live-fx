# Live FX Pro verification

**Live FX RC3 · 28 December 2026.** This candidate has passed offline checks. The D1 reference was installed on one Pro and passed the [diagnostic chase](pad-diagnostics.md#verification-boundary). RC3 has no physical installation, power, audio or recovery result. See the [control specification](spec.md), the [build procedure](build.md) and [Bluetooth diagnostics](bluetooth.md).

## RC3 lighting build

This branch builds on [D1](https://github.com/average-user-887/smk37-live-fx/tree/v0.1.0-diag.1) and keeps the MIDI assertions adapted from [1ee627f](https://github.com/average-user-887/smk37-live-fx/commit/1ee627f0c5330921c8d72119e5c9af44de4ebf22). It adds [four saved lighting layouts](spec.md#pad-lighting), defaults to Split Rows and preserves the original D1 diagnostic controls. The integration keeps the SDK, scanner, strip order, MIDI router, audio output and transfer implementation unchanged from D1.

Two clean source preparations produced matching Pro firmware and simulator bytes with Windows PowerShell 5.1. The native application uses 453,764 of 453,921 available bytes, leaving 157 bytes. The SDK reports 248,940 runtime heap bytes. All 128 factory voices and the reserved regions remain intact.

Ten C suites and the WebAssembly application exercise every light, shortcut priority, all 11 assigned 808 pads, the five silent positions, all 16 pitched pads, and held-note ownership. Diagnostic tests check two cycles across a timer wrap, manual stepping, isolated strikes, reset, no extra MIDI and no simulated storage edits. The PC suite uses virtual MIDI. These checks do not measure electrical output, physical SPI timing, audio headroom or real recovery.

The [RC3 simulator checks](../tools/test-rc3.cjs) verify idle animation before the first input, K6 end stops, saved modes after restart, silent diagnostics in each mode, adjacent pad isolation and immediate KNOB BANK takeover. With the earlier D1 simulator they also verify an imported octave setting, rejection of a bad CRC and the effect of downgrading with a non-default mode saved. Only one panel data byte and its checksum differed between the tested records. This does not predict whether a real installer will preserve user content.

The unmodified update scripts ran against virtual devices. The forward and reverse runs each passed 26 scenarios, including D1 to RC3, RC3 to D1, stock V016 restoration, loader resume and rejection of incorrect builds, refused writes and busy targets. Repeated scenarios overlap. The source archive plus pinned kit restored all 179 build inputs byte for byte.

## Build record

| Check | Evidence |
| --- | --- |
| M-VAVE source | [SMK37 OPEN V01, 931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db). The preparation tool verifies the source tree digest and the SDK manifest before applying the adapter. |
| Native toolchain | Official JieLi PI32 2.5.3 distribution, Pro profile, original linker and packager |
| Application | 453,764 bytes, startup entry and application callbacks verified |
| Offline package | Fits 1 MiB. The image area is 471,040 bytes. VM has 32,768 bytes, BTIF has 4,096 bytes and the user area has 536,576 bytes. The SDK reports no board access. |
| Transports | BLE peripheral and central support, USB MIDI, USB audio playback and capture linked. These checks cover the image layout and symbols. |
| Native build ID | `e507a7b77d42c0230f4f69994df73325cb4e9e5fe56f74295ecbbea2f943771c` |
| Default Pro package | 492,084 bytes. SHA-256 `5bc23b0fd0b347aa140fb6651ca06a3419ec912882a90c77843921b872cf0259` |
| Virtual instrument | WASI SDK 27. The test module has no imports. No physical MIDI or radio interface is attached. |
| Simulator SHA-256 | `0b2e83042e1f3bb96c23294c6680925b737c423f3eb4244e0879f4fdb28fd46c` |
| [Corresponding source](https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.3/SMK37-Live-FX-RC3-corresponding-source.zip) | SHA-256 `153798a85f69caf7f01f0865709361fd9cdbdb9b4dbd8463ce3f19d6ba399e72` · 174 text files with the build recipe and notices. Nine SDK dependencies come from the pinned manufacturer kit. |

## Windows USB check

The workbench reported firmware and sample bank ready. A fresh connection returned `SMK-37 Pro_8000001` and matched the full RC1 build ID at that time. RC2 and D1 booted later. RC3 is still a candidate. The version label alone is shared with other OPEN builds. The [SDK connection check](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/WebUpdate.js#L363-L374) compares the device's reported build with the loaded package.

With the updater closed, Windows showed a healthy composite USB device, one USB-Midi input and one output, and USB-Audio playback and recording endpoints. A model-name search can miss this configuration. To list the generic entries too, run the following command on Windows.

```powershell
python tools/usb_inventory.py --include-generic
```

This optional check reads Windows metadata without opening a MIDI port. It reports generic USB-Midi ports and USB ID `3654:7756` independently. Other devices can share either value. Never select a target for firmware installation from these labels alone.

The player observed on-screen movement from faders and encoders and saw pad colors change while holding KNOB BANK. This confirms visual feedback only. Audio paths, MIDI event delivery and complete panel behavior need separate tests. Factory restore and resuming from the loader were rehearsed offline. No physical rollback was attempted.

## Acceptance results

| Scope | Passed offline | Still requires the instrument |
| --- | --- | --- |
| P1, P9 · Startup | A01, the first key produces audio, stopped transport, 16 empty performance starters, all 128 distinct factory voices. Packed voices match every original field on two shuffled passes. | Cold boot, saved A01 recall and restore on the actual unit |
| P2, P3 · Panel and LCD | PATCH toggle, K1–4 banks, K5–8 parameters, octave and transport retention, non-FM focus, held keys, chord labels, inversions and display bounds | Encoder direction, detents, simultaneous gestures, display contrast and redraw cost |
| P4 · Sound | Bit-exact bypass, smoothing, stereo independence, saturation and bounded simulator audio. An isolated synthetic note had RMS 0.0758 dry, 0.00705 at minimum cutoff and 0.3896 with drive at 100. | Audible response, headroom at full polyphony, CPU budget, clipping and external audio isolation on the board |
| P5, P6 · Faders | Soft pickup, changed owners, calibration and navigation guards, held mixer, USB-only CC20–23 and a fresh baseline on reconnect | ADC noise, travel, physical bank indicator and actual DAW reception |
| P7, P8 · Mapping | All 22 targets, USB-only volatile profile exchange, physical arming, rejection of invalid input, readback, power-cycle reset and no flash mutation in the exercised flows | A known running Live FX application and explicit authorization for a device-side profile transfer |
| P9a · MIDI | Simulated key and pad attacks and releases on channels 1, 3 and 10. Disabled destinations, no stale replay after reconnect, queue saturation, meter rollover and note release after BLE clock congestion. | Radio notification delivery, real transport buffers, host compatibility and latency |
| P10 · Build | 10 C suites, 24 Python cases, 60 JavaScript tests including the editor and synthetic camera browser runs, plus the firmware simulator checks | Target timing, bootloader and power-cycle behavior |
| P11 · Board qualification | Factory image and resource checks, recovery and loader-resume rehearsals | Physical rollback, independent cold boot and the remaining physical checks above |

## Reference comparison

The [package checks](../tests/test_candidate.py) use the default hardware build. The positive case verifies the full build and the standalone file. Negative cases cover a stock reference, a short file, a changed byte, another model, a smaller VM partition and a partial report. Changes exist only in the reader during the test. A match identifies the reviewed files. It confers no installation approval.

## Display and shortcuts

The [display test](../tools/test-display.cjs) reads the actual 240 × 240 RGB565 framebuffer. It checks a link changing without another keypress, separate availability and mute indications, simulated congestion and recovery, output channel changes and the Bluetooth settings page. The KNOB BANK help view restores a held chord and the current controls when released. Changing a link while reading help is reflected on return. The PC editor's separate help and virtual link controls have browser tests with simulated MIDI.

The compressed screen table preserves 418 distinct captions in 2,683 bytes with 5,821 bytes of fixed working space at startup. The C decoder reproduces every byte twice. The repacked 128-voice table uses 7,243 bytes before decoder code and alignment. The C test compares all 128 raw bytes of each voice against the original in two shuffled passes. Both transforms operate on verified build inputs.

## Physical notes and external MIDI

Counting matching attacks and releases alone missed a timing problem. Switching a local FM program used to send releases for every held key. The simulator now checks that a held chord survives all four bank selectors on each virtual output. The low-level router marks a reset queued synchronously by the panel program change and leaves the physical owner's MIDI gate in place. The local synth can still stop a voice when loading another patch. The test also checks an octave overlap, ARP takeover and a BLE disconnect. Real SDK callback timing needs a board check.

With keys and pads on the same 808 track, a second physical hit on the same pitch used to leave a counting receiver with one unmatched attack. The router closes its own earlier gate before the retrigger when no separate owner shares the pitch. All four combinations of press order and release order finish with an empty PC note display. When T1 and T8 share a destination channel and pitch the second physical owner joins the same outgoing gate, so both release orders end correctly. Pattern retriggers remain separate.

Each physical key or pad tracks which outputs heard it for each layer. A port recovering from a disconnect and a track taken over by the arpeggiator both discard only their previous ownership. The original key can stay held through an octave change while a second physical key plays the same pitch. Each port gets one release when its own final owner lets go. All three ports and both release orders were tested.

## Packaged simulator stress test

The [performance test](../tools/test-performance.cjs) verifies the embedded WebAssembly digest, rejects runtime imports and exercises the application without a MIDI or audio device. The default profile passed 4,474 input events. It swept all 128 voices with a chord held through four FX edits, all 592 key and channel combinations, 96 fader mode switches and three sets of 37 simultaneous physical keys with shuffled releases. Each virtual port saw 1,087 matching attacks and releases. Only USB saw the 192 DAW controller messages. All 8,995,328 rendered channel samples were finite and in range. Analog headroom and real-time scheduling still need a board test.

The [profile test](../tools/test-boot-profile.cjs) reads the compiled initial map before any assignment change, then checks it again after a soft restart. OPEN Live, Motion Lab, Operator Mix and Stage Mix all passed. On RC1 each produced a 453,028-byte Pro application with 249,548 bytes of free runtime heap according to the linker report.

## BLE regression

Modeling the Bluetooth state and the MIDI output together exposed a separate reset. The original screen issued a global reset on every lost BLE connection. The routing task now records accepted inbound BLE messages except Active Sensing. A disconnected listener can no longer trigger a global reset on its own. Tests keep USB and DIN playing after an idle or listen-only link is dropped, including a session with unrelated USB input. After the BLE peer supplied notes or sustain the original reset still runs. This conservative fallback can silence other tracks. The router cannot reliably separate remote sustain or transport state after the fact.

A simulated BLE queue that filled between a note attack and its release exposed a router bug. A failed clock tick triggered a stop, controller reset and loss of the original release. The regression test now holds a key through clock-only congestion, permits the queue to recover and verifies a single matching release. Only an SDK queue-full response to a BLE timing tick takes this path. Note and controller failures retain full per-port recovery.

The monitor distinguishes local play requests, accepted attacks, and rejected attacks. It cannot inspect client subscriptions inside the prebuilt SDK or confirm that a phone received a packet.

## Qualification checklist for each unit

1. Confirm the Pro model and identify the installed application and supported recovery procedure. Preserve device-specific settings and calibration. Follow the [backup and recovery notes](factory.md).
2. Retain the exact complete source, notices, build scripts and checksums for the candidate. Keep a known recovery path available. Never infer the model from a loader name alone.
3. With authorization, qualify startup, controls, audio load and transport behavior on a recoverable unit. Verify the effects in both headphones and line output where available. Confirm that shared external playback remains dry.
4. Check every route with separate receivers. Verify a positive note and its matching release. Disconnect with a key held, reconnect and confirm there is no stale note. Exercise protection against accidental controller jumps and verify recovery before considering a public binary release.
