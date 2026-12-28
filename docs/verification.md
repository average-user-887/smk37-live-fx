# RC6D · Pro qualification

**8832b7ec · Ready for a controlled SMK-37 Pro trial.** The application built twice with matching output. The tests below ran entirely off the instrument. The [last physical trial](rc6c-hardware.md) used RC6C a8707154. The [public RC5 release](rc5-verification.md) has its own evidence.

[What to try](play.md) · [Design decisions](groovebox.md) · [How to reproduce](build.md) · [Physical checklist](#remaining-physical-checks)

## Build record

| Item | Result |
| --- | --- |
| OPEN source | M-VAVE [931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db) |
| Platform | SMK-37 Pro, OPEN V01, family 8 |
| Host | Windows PowerShell 5.1, JieLi PI32 2.5.3, WASI SDK 27 |
| Build ID | `8832b7ec53296b88be88a41037c6182678a9f6747229c14d8ffb78a0fa9921e8` |
| Pro package | 492,084 bytes |
| Package SHA-256 | `a0ac93aebb97bfd9225f04e3ec8217d4f2a4797f0597bb255c701d6e6fd50b69` |
| WASM SHA-256 | `e5b75ec2e389e0b69e9f68311cc8e6970bffb38c264c203821b9faf6d775f628` |
| Internal workbench SHA-256 | `f11f0843fd459dc0b00b3d6ba0f78d216fe59178107c2b2d02a1183371fac12e` |
| App / limit | 453,764 / 453,921 bytes, **157 bytes spare** |
| Reported runtime heap | 243,788 bytes |
| Flash | 471,040 system, 32,768 VM, 4,096 BT reservation and 536,576 user bytes. The last 4,096 bytes of the 1 MiB device remain outside this map. |
| Practice ZIP SHA-256 | `aa846cdf040267e37da68384e6219716a7aa5e618dc42e884e625077cbbf4e1f` |

Two clean preparations matched across 178 files. Firmware, WebAssembly and complete workbench were byte-identical. Both builds passed the [candidate checker](../tools/check_candidate.py). The five changes to the prepared RC6C tree are in `app/screen.c`, `app/live_text.inc`, `app/smk37_controls.c`, `app/project.c` and `web/engine/Simulator.c`. The loader, SDK, update transport, audio engine, flash boundaries and project format are unchanged. The native application grew 160 bytes. Reported runtime heap decreased 448 bytes.

## Executed offline

| Area | Evidence |
| --- | --- |
| [Clock and cold starts](../packaging/test-startup.cjs) | 84 simulated starts from six stored states across seven simulator versions. All returned to PATCH ON A01 without playback or writes. A separate RC6C image with saved MIDI clock and a recording in slot 02 booted on RC6D twice in INT. The recorded project matched on recall. |
| [Title feedback](../tools/test-titles.cjs) | All seven permanent titles and 3× cue glyphs, strip boundaries, rapid K5 changes, clamped ends, cancellation, timeout, grid, running transport and live overdub. All five guide pages and return to PATCH. |
| [Display equivalence](../tools/test-repaint.cjs) | All 117 complete 240 × 240 RGB565 frames matched a separately compiled forced-redraw build. Fourteen strips in the practice guide matched a new render. |
| [Storage](../tools/test-session.cjs) | Named all 16 slots with keys, drums, samples, voices and FX. Compared every 4,264-byte export after restart. Cancels wrote nothing. One explicit replacement preserved all 15 other slots. K1, K2, K6 and K7 disarmed the prompt. Dirty browsing preserved edits. |
| Last-slot preference | Nine additional restarts after completed saves. Slot 02 held the complete project even if the browser still opened at 01. Stopping, releasing notes and waiting three seconds allowed the selector to update. This test never cuts power during a flash write. |
| [Sequencer](../tools/test-sequencer.cjs) | T1 + T8 live, independent parts on one step, all eleven kit sounds in one cell, deferred length, step entry, mute, focused track changes and punch-out. |
| [Count-in](../tools/test-take.cjs) | Both button orders, same scan, cancel, running restart, all eight tracks, 12 starting views. Four clicks at 120 BPM. Separate checks at 90 and 150 BPM. |
| [Sample track](../tools/test-simple.cjs) | T5 on 16 pads and 37 keys, eight trigger pitches, both PARA views and playback. Counted T8 then T5 over a running loop, with queued length and six paired notes. |
| [Recorder recovery](../tools/test-record-recovery.cjs) | 160 clock interruptions, 144 last-hit and post-stop pairs, 40 timeout pairs, 22 USB-to-pad transitions, same-block Stop / Continue, bursts to 256 attacks and fresh STEP after a stop. |
| Two continuous runs | 4,800 takes on the candidate and 2,400 on the Pro routing variant. 36,538 seconds of simulated transport and idle time. Only steps 01 and 05 on T1 and T8 were populated. Both ended stopped and disarmed with zero simulated storage changes after setup. |
| Simulator coverage | 16 suites passed on the candidate. The same 16 passed with generic FM1 virtual key translation disabled for the Pro routing branch. The [build guide](build.md#independent-lcd-comparison) describes both fixtures. |
| C on the host | 11 suites including 24,576 note sets and 1,044 chord labels, RGB timing, caption expansion, volume, dispatch and all 128 original VMEM voices. All 120 pairs of pads were also exercised in the simulator in both release orders. |
| [Master](../tools/test-master.cjs) and render | All 128 settings in FX and DAW modes. At 016, a virtual held note measured 0.125984 times its RMS at 127. The separate performance run rendered 4,497,664 stereo frames with peak 0.125 and zero full-scale samples. Each simulated route saw 1,087 attacks and 1,087 releases. Physical output levels remain unmeasured. |
| PC and editor | 77 tests passed with no skips including 16 panel tests, headless browser checks and mocked MIDI. The performance run exercised 128 programs, 592 key/channel combinations, 96 mode switches, 4,474 events and 192 DAW CCs. |
| [Practice kit](../packaging/test-preview.cjs) | Two identical 13-file ZIPs. The guide, basic and advanced controls, T5, help, save, confirm and recall passed at six widths from 320 to 1,366 pixels. Browser storage lasts only until reload or close. |
| [Sample browser](../packaging/test-samples.cjs) | Stereo 48 kHz WAV to 4,160 mono frames at 32 kHz. Preview accepted, seven other payloads unchanged, invalid bank rejected and original bank restored byte for byte in memory. |
| Python | 12 discovery tests passed. The two input-dependent suites skipped in discovery ran separately with 8 candidate and 5 factory tests passing. |
| Local update rehearsal | 26 scenarios per direction, 52 total. Each direction completed 6 simulated transfers and stopped 20 deliberately invalid or interrupted cases as expected. Includes RC6C ↔ RC6D, loader resume and factory V016. No physical rollback attempted. |

## Remaining physical checks

The private workbench references a future corresponding-source URL. Publish that exact source and its notices before distributing the installer. The mock transport and older firmware trials cannot establish that this image will boot or recover. Loss of USB loader access may require service.

1. Before an approved update, verify the physical Pro label, current build, stable power, project and sample backups, and access to supported recovery. A loader can lack model identification. Keep the amplifier down.
2. After reboot, verify the full RC6D identity, PATCH ON, A01, INT, master 016, transport stopped and the sample bank ready. Check K8 from zero at low monitoring level.
3. Start a take from PATCH. Try PLAY + REC with both switch orders. Layer T1 keys, T8 drums and T5 sample triggers. Check count-in, lengths, punch-out, held notes and USB releases.
4. During playback, turn K5 slowly and rapidly. Check all three ordinary and four advanced titles from playing distance. Watch the permanent label, moving playhead and return of the bar ranges. Check the five help pages, EFFECTS, pickup and panic.
5. Save to a known empty slot. Cancel an overwrite. Stop, let the unit settle, power-cycle and recall the named project from USER. Verify notes, tempo, timbre, shared effects and sample triggers. Test replacement only in a dedicated spare slot.
6. Select MIDI, check loss of clock during count and record, then restart without a host. Verify immediate INT recording and test BLE separately.

Keep the installer private pending the physical trial and review of any failures.
