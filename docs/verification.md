# Live FX RC5 verification

**28 December 2026 · SMK-37 Pro · OPEN Live default profile.** The vendor’s generated certification flags are unchanged.

## Windows USB check

**RC5 preview `5bfce77f`.** The test Pro ran [RC4](https://github.com/average-user-887/smk37-live-fx/tree/v0.1.0-rc.4) before installing the preview through the normal OPEN update path. The full preview ID was read back separately. The player heard all 16 pad positions, saw the last-hit line, and read PAD 08 MIDI 056 and PAD 16 MIDI 044 at the far end of each row. A fresh receive-only USB run covered all 16 expected pitches on channel 10, with 99 attacks, 99 releases, velocities 1–127, two pads held at once and final pressure zero. Seven key attacks and seven releases arrived on channel 1, with up to four keys held. All four DAW controllers CC20–23 reached USB. No unmatched releases or held notes remained.

The player also reached the sequencer and preset browser when trying the PATCH shortcuts. The preview could leave the playing layer off on return. The revised build gives PATCH a direct return, fixes overlapping shortcuts and the SEMI repaint, and adds the PATCH SELECT heading and STEPS note line.

**Release candidate `495fbac4`.** The same physical SMK-37 Pro returned the preview’s full ID immediately before installation. Its model was checked on the instrument. The verified Pro workbench completed the normal USB update through the OTA handoff and automatic reboot. It reported firmware and sample bank ready at 100%. After closing the workbench, a separate read-only USB identity request matched all 32 bytes of the build ID below and reported OPEN idle. The measurements below are from the revised build.

**Exploratory playing on the release build.** Two receive-only USB windows covered the keyboard, pads and timing on one SMK-37 Pro. The player explored the instrument freely. These observations are separate from the scripted simulator tests.

| Input | Observation |
| --- | --- |
| 808 pads, channel 10 | All 16 expected MIDI numbers. Each had matched attacks and releases, including 44 on pad 16. Total 78 attacks and 78 releases, velocities 13–127 and up to three pads down together. Final pressure zero in both windows. |
| Keys, channel 1 | Up to four keys held simultaneously. The first window contained 69 balanced strikes before a partial chord. The second contained 95 balanced strikes after three initial releases. No keys were down at the second checkpoint. |
| Capture boundary | The first window ended mid-chord at 72 attacks and 71 releases. The second opened during play and counted three releases before its first attack. The recorder was unavailable between windows, so the boundary events cannot be paired. |
| Timing | The second window carried 9,579 MIDI clock pulses in about 200 seconds, approximately 48 pulses per second. |

**Controls and display.** The player explored the revised software. The physical session did not follow a controlled shortcut sequence. PATCH SELECT, one-tap return, the help pages, the chord readout and semitone up and reset were verified in the compiled simulator. The USB sample did not establish the three-strike semitone pattern on hardware. Check these on your own unit before relying on them live.

The counts describe the observed sessions. They do not measure analog output, electrical timing or all possible combinations. No camera data, individual key histories, device identifiers or personal content are included in this release.

## Build record

Two clean, independently prepared Pro trees produced byte-identical firmware packages, simulator modules and integrated workbenches. Both used the [pinned M-VAVE OPEN revision](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db), Windows PowerShell 5.1, the native JieLi 2.5.3 toolchain and WASI SDK 27.

| Artifact | Reference |
| --- | --- |
| Pro build ID | `495fbac4bab1813231935b192843ea467971852919c0014e276291724a4bb6aa` |
| Firmware package, 492,084 bytes | SHA-256 `ad6022f77d7fd3c782daaca0ce277803854a86b376590f4a5283303229753729` |
| Pro workbench, 2,665,048 bytes | SHA-256 `d5baadd1aff49a1b2d330c0d75597163bc911763bd85ff0718566f1f476f1c24` |
| Simulator | SHA-256 `e61dea050058c070da7b210b27111664b9d377de487094f80f3ec616f2114974` |
| Factory Pro V016 restore reference | SHA-256 `2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0` |

The embedded firmware, original loader, V016 restore resource and WebAssembly module were compared against their independent references. Reconstructing the [corresponding source](https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.5/SMK37-Live-FX-RC5-corresponding-source.zip) with the pinned development kit reproduced all 178 input files, including nine unchanged manufacturer binary dependencies. A native rebuild from that reconstructed tree matched the two original firmware packages, simulator modules and integrated workbenches byte for byte.

## Space reclaimed

| Pro native application | Bytes | Change |
| --- | ---: | --- |
| RC4 | 453,508 | Previous release |
| Intermediate build with LED diagnostics removed | 452,260 | 1,248 recovered |
| RC5 with the performance additions | 453,636 | 1,376 used, 128 larger than RC4 |

The SDK’s Pro layout permits 453,921 application bytes with the current resources. The remaining margin is **285 bytes**. The runtime heap is 246,732 bytes. The SDK passed startup, SRAM and transport checks. The 471,040-byte image, 32,768-byte VM, 4,096-byte BTIF and 536,576-byte user areas are unchanged.

The four saved lighting modes, [SPI1 timing](rgb-driver.md), scanner, audio output, MIDI router, project format, transfer implementation, SDK and recovery assets are retained. The test-only USB command, periodic diagnostic refresh and light test pages are absent. The manual and remote light benches remain available in the RC4 source history.

## Acceptance results

| Scope | Evidence |
| --- | --- |
| Native host | 11 C suites passed, including dispatch, captions, voice data, lights, SPI, pickup, effects and ownership. All 128 factory VMEM voices were compared byte for byte. |
| Python | 27 cases passed across preparation resources, captions, profiles, USB inventory and candidate identity. |
| PC tools | 60 tests passed in the Node test suite. One optional automated browser test was skipped. In desktop Chrome the extracted kit opened locally. The virtual performance panel showed A01, pad 16 at MIDI 44, +1 and reset, and all three guide pages. The editor loaded Virtual Pro and its shortcut dialog. Audio remained off for that browser check. |
| RC5 simulator | Every pair of 16 drum pads in both release orders, 240 cases on three virtual outputs. Each new trigger produced audio and a matched MIDI pair. Channel pressure returned to zero. |
| Controls and LCD | Pinned guide, release order, panic, semitone limits and bypass, edited notes, pickup, status refresh and shortcut priority. The virtual session rejected the retired light command and still required physical arming for profile replacement. |
| Notes and navigation | All 24,576 pitch-class and bass combinations agreed between the host C and PC editor, including 1,044 recognized chord labels. Fifteen simulator regression cases passed for overlapping controls, both guide and semitone handling, return from STEPS, PRESETS, MIX or drum focus and the two live note displays. An 80-cycle run returned to PATCH with a chord held, navigated help, changed and reset the semitone value and verified every note release on three outputs without persistent writes. |
| [Saved settings and startup](../packaging/test-startup.cjs) | 36 virtual starts passed. Across RC4, the preview and RC5, six starting states were tested twice each. All opened on PATCH ON with A01, zero semitone offset, no auto-play or recording and no change to the copied user storage. |
| Lighting | 16 pads at each velocity from 1 to 127 in the C tests. The simulated performance sequence covered 144 strikes, 16 two-pad holds and 16 track windows with no storage changes. Delayed lighting saves and D1 compatibility were checked in virtual storage. |
| Packaged editor | 128 programs, 131 chord checks, 592 key and channel combinations, 96 mode switches and 192 DAW controller events. Each virtual USB, BLE and DIN output saw 1,087 attacks and 1,087 releases. |
| Offline update and recovery | Four offline sets of 26 scenarios cover RC4 and the RC5 preview to the release build, each reverse direction, V016 migration and restore, resume, refusal, wrong model, busy state, corrupt readback and identity errors. The offline harness recorded all 24 expected completions and all 80 expected stops. No hardware took part in these 104 simulations. |

## Qualification checklist for each unit

A release candidate is appropriate for bench testing. A physical factory rollback, loss of power during an update, independent cold-start and long-duration testing, all BLE and DIN receivers, every user project, pedal and wheel combinations, and analog output under sustained load require separate checks. No interruption or destructive rollback was performed for this release. The simulated audio pass measured no full-scale samples in its test stream. Real analog headroom can differ.

See the [hardware checklist](preflight.md), [build and test commands](build.md), [control specification](spec.md) and [Bluetooth interpretation](bluetooth.md).
