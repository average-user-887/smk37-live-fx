# Live FX Pro verification

**Development candidate Â· 27 December 2026.** The application has passed the offline Pro build. No candidate firmware has been installed on a physical board. The status below applies to the default 128-voice configuration. See the [control specification](spec.md), the [build procedure](build.md) and [Bluetooth diagnostics](bluetooth.md).

## Build record

| Check | Evidence |
| --- | --- |
| M-VAVE source | [SMK37 OPEN V01, 931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db). The preparation tool verifies the source tree digest and the SDK manifest before applying the adapter. |
| Native toolchain | Official JieLi PI32 2.5.3 distribution, Pro profile, original linker and packager |
| Application | 453,444 bytes, startup entry and application callbacks verified |
| Offline package | Fits 1 MiB. The image area is 471,040 bytes. VM has 32,768 bytes, BTIF has 4,096 bytes and the user area has 536,576 bytes. The SDK reports no board access. |
| Transports | BLE peripheral and central support, USB MIDI, USB audio playback and capture linked. These checks cover the image layout and symbols. |
| Native build ID | `099149f4951ac0172876c39693a0fb7f69cfe99fb294ce5a8e7718e4e4b858ba` |
| Virtual instrument | WASI SDK 27. The test module has no imports. No physical MIDI or radio interface is attached. |

## Acceptance results

| Scope | Passed offline | Still requires the instrument |
| --- | --- | --- |
| P1, P9 Â· Startup | A01, the first key produces audio, stopped transport, 16 empty performance starters, all 128 distinct factory voices. Packed voices match every original field on two shuffled passes. | Cold boot, factory-to-OPEN migration, saved A01 recall and restore on the actual unit |
| P2, P3 Â· Panel and LCD | PATCH toggle, K1â€“4 banks, K5â€“8 parameters, octave and transport retention, non-FM focus, held keys, chord labels, inversions and display bounds | Encoder direction, detents, simultaneous gestures, display contrast and redraw cost |
| P4 Â· Sound | Bit-exact bypass, smoothing, stereo independence, saturation and bounded simulator audio. An isolated synthetic note had RMS 0.0758 dry, 0.00705 at minimum cutoff and 0.3896 with drive at 100. | Audible response, headroom at full polyphony, CPU budget, clipping and external audio isolation on the board |
| P5, P6 Â· Faders | Soft pickup, changed owners, calibration and navigation guards, held mixer, USB-only CC20â€“23 and a fresh baseline on reconnect | ADC noise, travel, physical bank indicator and actual DAW reception |
| P7, P8 Â· Mapping | All 22 targets, USB-only volatile profile exchange, physical arming, rejection of invalid input, readback, power-cycle reset and no flash mutation in the exercised flows | A known running Live FX application and explicit authorization for a device-side profile transfer |
| P9a Â· MIDI | Simulated key and pad attacks and releases on channels 1, 3 and 10. Disabled destinations, no stale replay after reconnect, queue saturation, meter rollover and note release after BLE clock congestion. | Radio notification delivery, real transport buffers, host compatibility and latency |
| P10 Â· Build | 8 C suites, 9 Python cases, 49 JavaScript tests including a muted Chromium interaction test, a separate editor-only browser run and the firmware simulator checks | Target timing, bootloader and power-cycle behavior |
| P11 Â· Board qualification | The stock unit enumerated over USB as `4353:CF4D` with three MIDI inputs and three MIDI outputs. Hardware observations on factory firmware do not validate Live FX. | Verified backups, known recovery on the correct model, authorized installation and every physical check above |

## BLE regression

A simulated BLE queue that filled between a note attack and its release exposed a router bug. A failed clock tick triggered a stop, controller reset and loss of the original release. The regression test now holds a key through clock-only congestion, permits the queue to recover and verifies a single matching release. Only an SDK queue-full response to a BLE timing tick takes this path. Note and controller failures retain full per-port recovery.

The monitor distinguishes local play requests, accepted attacks, and rejected attacks. It cannot inspect client subscriptions inside the prebuilt SDK or confirm that a phone received a packet.

## Before any physical installation

1. Confirm the Pro model and identify the installed application and supported recovery procedure. Preserve device-specific settings and calibration. Follow the [backup and recovery notes](factory.md).
2. Retain the exact complete source, notices, build scripts and checksums for the candidate. Keep a known recovery path available. Never infer the model from a loader name alone.
3. With authorization, qualify startup, controls, audio load and transport behavior on a recoverable unit. Verify the effects in both headphones and line output where available. Confirm that shared external playback remains dry.
4. Check every route with separate receivers. Verify a positive note and its matching release. Disconnect with a key held, reconnect and confirm there is no stale note. Exercise protection against accidental controller jumps and verify recovery before considering a public binary release.
