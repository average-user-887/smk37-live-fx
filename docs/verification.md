# Live FX Pro verification

**Live FX RC4 · 28 December 2026.** This candidate has passed offline checks. The D1 reference was installed on one Pro and passed the [diagnostic chase](pad-diagnostics.md#verification-boundary). RC4 has no physical installation, power, audio or recovery result. See the [control specification](spec.md), the [build procedure](build.md) and [Bluetooth diagnostics](bluetooth.md).

## RC4 lighting build

This branch builds on [RC3](https://github.com/average-user-887/smk37-live-fx/tree/v0.1.0-rc.3) and keeps the MIDI assertions adapted from [1ee627f](https://github.com/average-user-887/smk37-live-fx/commit/1ee627f0c5330921c8d72119e5c9af44de4ebf22). RC4 changes the [SPI1 guard and diagnostic controls](rgb-driver.md). The four lighting layouts, saved format, RGB order, scanner, MIDI router, audio output, transfer implementation and SDK are unchanged from RC3. See [the full auto procedure](pad-diagnostics.md#full-auto).

Two clean source preparations produced matching Pro firmware and simulator bytes with Windows PowerShell 5.1. The native application uses 453,508 of 453,921 available bytes, leaving 413 bytes. The SDK reports 247,372 runtime heap bytes. All 128 factory voices and the reserved regions remain intact.

Eleven C suites and the WebAssembly application exercise every light, shortcut priority, all 11 assigned 808 pads, the five silent positions, all 16 pitched pads, and held-note ownership. Diagnostic tests check two cycles across a timer wrap, manual stepping, isolated strikes, reset, no extra MIDI and no simulated storage edits. The PC suite uses virtual MIDI. These checks do not measure electrical output, physical SPI timing, audio headroom or real recovery.

The [retained RC3 lighting checks](../tools/test-rc3.cjs) verify idle animation before the first input, K6 end stops, saved modes after restart, silent diagnostics in each mode, adjacent pad isolation and immediate KNOB BANK takeover. With the earlier D1 simulator they also verify an imported octave setting, rejection of a bad CRC and the effect of downgrading with a non-default mode saved. Only one panel data byte and its checksum differed between the tested records. This does not predict whether a real installer will preserve user content.

The [RC4 simulator check](../tools/test-rc4.cjs) starts before the first physical or virtual keypress. It checks the application USB path, eight blue windows, LCD repaint, 32 silent probes, actual shift colors, one complete 38.4 s split cycle, cancellation, refusal to resume after USB re-enumeration and unchanged storage. The host suite checks the diagnostic timer. The production SPI1 service was also compiled against [register doubles](../adapter/tests/test_rgb.c). It preserves all data after the 256-byte zero prefix. The PI32 link map allocates 0x280 bytes (640) for the RGB buffer. The measured application size includes the new label packing. Host checks covered 296 direct captions and 212 menu strings on two starts. Across 68 ordinary LCD captures from 12 display pages, all pixels matched the RC3 reference.

The unmodified update scripts ran against virtual devices. The forward and reverse runs each passed 26 scenarios, including RC3 to RC4, RC4 to D1, stock V016 restoration, loader resume and rejection of incorrect builds, refused writes and busy targets. Repeated scenarios overlap. The source archive plus pinned kit restored all 179 build inputs byte for byte.

## Build record

| Check | Evidence |
| --- | --- |
| M-VAVE source | [SMK37 OPEN V01, 931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db). The preparation tool verifies the source tree digest and the SDK manifest before applying the adapter. |
| Native toolchain | Official JieLi PI32 2.5.3 distribution, Pro profile, original linker and packager |
| Application | 453,508 bytes, startup entry and application callbacks verified |
| Offline package | Fits 1 MiB. The image area is 471,040 bytes. VM has 32,768 bytes, BTIF has 4,096 bytes and the user area has 536,576 bytes. The SDK reports no board access. |
| Transports | BLE peripheral and central support, USB MIDI, USB audio playback and capture linked. These checks cover the image layout and symbols. |
| Native build ID | `1bfa29e8774d69e449af9872d4f90de2205825a4c7b20eb1a3f6cb748d2844bc` |
| Default Pro package | 492,084 bytes. SHA-256 `58a3257db98fe16e9a183424d8d80806d0799b7e299cd69c0cf9d23488ed264b` |
| Virtual instrument | WASI SDK 27. The test module has no imports. No physical MIDI or radio interface is attached. |
| Simulator SHA-256 | `0170ff27ebccd4152ee27b67f98a853cb721b608e6b37b47052d76ef160674ee` |
| [Corresponding source](https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.4/SMK37-Live-FX-RC4-corresponding-source.zip) | SHA-256 `25063bc533bdee55910beef3fd905d26e9f28b6b11569bddce671f9ced3d55b7` · 174 text files with the build recipe and notices. Nine SDK dependencies come from the pinned manufacturer kit. |

## Windows USB check

The workbench reported firmware and sample bank ready. A fresh connection returned `SMK-37 Pro_8000001` and matched the full RC1 build ID at that time. RC2, D1 and RC3 booted later. RC3 passed four slow chase cycles, then showed unintended changes in normal use. See [the diagnosis and limits](rgb-driver.md). RC4 is still a candidate. The version label alone is shared with other OPEN builds. The [SDK connection check](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/WebUpdate.js#L363-L374) compares the device's reported build with the loaded package.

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
| P10 · Build | 11 C suites, 27 Python cases, 86 PC tests including the editor and synthetic camera browser runs, plus the firmware simulator checks | Target timing, bootloader and power-cycle behavior |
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

The [profile test](../tools/test-boot-profile.cjs) reads the compiled initial map before any assignment change, then checks it again after a soft restart. RC4 was checked with OPEN Live. On RC1, OPEN Live, Motion Lab, Operator Mix and Stage Mix all passed. Each produced a 453,028-byte Pro application with 249,548 bytes of free runtime heap according to the linker report.

## BLE regression

Modeling the Bluetooth state and the MIDI output together exposed a separate reset. The original screen issued a global reset on every lost BLE connection. The routing task now records accepted inbound BLE messages except Active Sensing. A disconnected listener can no longer trigger a global reset on its own. Tests keep USB and DIN playing after an idle or listen-only link is dropped, including a session with unrelated USB input. After the BLE peer supplied notes or sustain the original reset still runs. This conservative fallback can silence other tracks. The router cannot reliably separate remote sustain or transport state after the fact.

A simulated BLE queue that filled between a note attack and its release exposed a router bug. A failed clock tick triggered a stop, controller reset and loss of the original release. The regression test now holds a key through clock-only congestion, permits the queue to recover and verifies a single matching release. Only an SDK queue-full response to a BLE timing tick takes this path. Note and controller failures retain full per-port recovery.

The monitor distinguishes local play requests, accepted attacks, and rejected attacks. It cannot inspect client subscriptions inside the prebuilt SDK or confirm that a phone received a packet.

## Qualification checklist for each unit

1. Confirm the Pro model and identify the installed application and supported recovery procedure. Preserve device-specific settings and calibration. Follow the [backup and recovery notes](factory.md).
2. Retain the exact complete source, notices, build scripts and checksums for the candidate. Keep a known recovery path available. Never infer the model from a loader name alone.
3. With authorization, qualify startup, controls, audio load and transport behavior on a recoverable unit. Verify the effects in both headphones and line output where available. Confirm that shared external playback remains dry.
4. Check every route with separate receivers. Verify a positive note and its matching release. Disconnect with a key held, reconnect and confirm there is no stale note. Exercise protection against accidental controller jumps and verify recovery before considering a public binary release.
