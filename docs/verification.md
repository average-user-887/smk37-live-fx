# RC6E · Pro qualification

**d92ccecf · Ready for a controlled SMK-37 Pro trial.** The application built twice with matching output. The tests below ran entirely off the instrument. The [last physical trial](rc6c-hardware.md) used RC6C a8707154. The [public RC5 release](rc5-verification.md) has its own evidence.

[What to try](play.md) · [Design decisions](groovebox.md) · [How to reproduce](build.md) · [Physical checklist](#remaining-physical-checks)

## Build record

| Item | Result |
| --- | --- |
| OPEN source | M-VAVE [931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db) |
| Platform | SMK-37 Pro, OPEN V01, family 8 |
| Host | Windows PowerShell 5.1, JieLi PI32 2.5.3, WASI SDK 27 |
| Build ID | `d92ccecfc77d6de03c092c1b046b837ee14332a92e280c8433251b8ba869d84e` |
| Pro package | 492,084 bytes |
| Package SHA-256 | `db45e5208752f112bf7f38a5a0c12c028d7947c014f09aa2f0bb72af42062bfc` |
| WASM SHA-256 | `29b281167c62d69990c5e31db3a27e928962b2625457108e2009bdfdfe827c10` |
| Internal workbench SHA-256 | `31b3ecdb820088f047a1c4a43b9e2a84077f734ae4b21fd7ae46488835bb3e03` |
| App / limit | 453,156 / 453,921 bytes. Difference 765 bytes before alignment. |
| Allocated image / runtime heap | 453,208 / 241,868 bytes |
| Flash | 471,040 system, 32,768 VM, 4,096 BT reservation and 536,576 user bytes. The last 4,096 bytes of the 1 MiB device remain outside this map. |
| Practice ZIP SHA-256 | `6876c2b57a495d383c478e76e4e245192e28532495a370ed23675fe42b4c8f9e` |

Two independent preparations matched across all 178 inputs. Firmware, simulator and workbench matched byte for byte and both builds passed the [candidate checker](../tools/check_candidate.py). Compared with RC6D, only the prepared screen, controls, project lifecycle, fader header and packed captions differ. The app grew 3,328 bytes and the runtime heap fell 640 bytes. The SDK, loader, synth, project format, USB protocol and flash layout are unchanged.

The native Pro uses the vendor's prebuilt engine. The simulator compiles the reference engine. Both execute the same new application code. One-loop capture and queued scenes use the engine's nearest-step record cursor sampled in the control task. The screen does not drive their timing. Verify downbeats, held notes and audible scene transitions on hardware.

## Executed offline

| Area | Evidence |
| --- | --- |
| [Boot and migration](../packaging/test-startup.cjs) | 36 simulated starts from six stored states across RC6C, RC6D and RC6E. Two starts per state returned to PATCH ON A01 without playback or writes. An RC6C store with saved MIDI clock and a recording in slot 02 booted on RC6E twice in INT. Recall matched the original. |
| [Step grid](../tools/test-titles.cjs) | All 64 tiny corner addresses, empty centers, natural and sharp pitches, velocity bars, seven SEQ titles in both directions, 3× cue and 2× settled text during playback and recording. All eleven help pages and hold versus tap. |
| [Display](../tools/test-repaint.cjs) | 239 complete 240 × 240 RGB565 frames matched a separately compiled forced-redraw build. All 21 strips of three views in the practice guide matched fresh renders. |
| [Bounds](../tools/test-extremes.cjs) | 2,563 knob extremes across six engines and FM operators, plus 20,000 seeded actions per configuration. Observed maxima of 92 drawing commands and 313 copied text bytes within limits of 128 and 512. |
| [Settings gestures](../tools/test-gestures.cjs) | All CHN and pad positions and boxed SYNC, both release orders, transposition independence, unused and busy input suppression. Held chords, stored releases, PATCH return and no saves after 80 page changes. |
| [Routing](../tools/test-routes.cjs) | All eight USB/BLE/DIN output masks with virtual note delivery. Track modes, transport lockout, stale questions, K1–K4 and disabled controls. |
| [Storage](../tools/test-session.cjs) | All 16 named slots with notes, kit, samples, voices and FX. Compared every 4,264-byte project after restart. Cancels left slots unchanged. Replacing one preserved its 15 neighbors. K1, K2 and K4 disarmed confirmation. Nine additional restarts checked delayed slot preference. |
| [Focus](../tools/test-focus.cjs) | STEP on keys and pads, skipping with K7, 16-step jumps, changing parts while armed, cancel during count, safe pitch browsing, paste confirmation, Undo and clearing GRID before project recall. |
| [Sequencer](../tools/test-sequencer.cjs) | Independent lengths, deferred changes, all 11 drum lanes in one step, selection of an individual lane, T1, T2 and T8 on one running loop, punch-out and four unaltered repeats. |
| [Takes](../tools/test-take.cjs) | One-button recording and punch-in from 13 views. Eight focused tracks. Count off and on. Measured count-in at 90, 120 and 150 BPM, including four clicks at 120 BPM. |
| [Sampler](../tools/test-simple.cjs) | Eight T5 slots from 16 pads, 37 keys and STEP playback. Both PARA views, T8 count then T5 over a running loop, deferred length and six paired notes. |
| [Clock recovery](../tools/test-record-recovery.cjs) | 160 clock interruptions, 144 last-hit and post-stop pairs, 40 timeout pairs, 22 USB-to-pad transitions, same-block Stop / Continue, bursts up to 256 attacks and fresh STEP after a stop. |
| [Creation](../tools/test-create.cjs) | Layered drum and sample edits, single-pass and queued recording, duplicate with lock readback and exhaustion, undo, 64-step refusal, Save As on a full bank and scene recall, cancellation and reset. |
| Simulator coverage | 20 suites passed on each of the candidate and a build with generic FM1 virtual key translation disabled. See the [build guide](build.md#independent-lcd-comparison). |
| C on the host | 11 suites including 24,576 note sets and 1,044 chord labels, RGB timing, caption expansion, volume, dispatch and all 128 original VMEM voices. All 120 pairs of pads were also exercised in the simulator in both release orders. |
| [Volume](../tools/test-master.cjs) and render | At 016 a virtual held note measured 0.125984 times its RMS at 127. The mute position gave digital silence. |
| PC and editor | 71 tests passed, zero skips. Loop Studio and profile editor loaded from the packaged HTML. |
| [Practice kit](../packaging/test-preview.cjs) | Two identical 13-file ZIPs. All 21 strips, sequencer pages, FX pages, T8, T5, help, save, confirm and recall at six widths from 320 to 1,366 pixels. |
| [Project file](../packaging/test-loop-project.cjs) | The upstream reader accepted the 4,280-byte .fm1 file. Tested three invalid files, cancel, import, save to slot 02, immediate simulated restart and byte-exact export. A simulated restart lets pending preferences finish. No power-loss test was attempted. |
| [Sample browser](../packaging/test-samples.cjs) | Stereo 48 kHz WAV to 4,160 mono frames at 32 kHz. Preview accepted, seven other payloads unchanged, invalid bank rejected and original bank restored byte for byte in memory. |
| Python | 12 discovery tests passed. The two input-dependent suites skipped in discovery ran separately with 8 candidate and 5 factory tests passing. |
| Local update rehearsal | 26 scenarios per direction, 52 total. Each direction completed 6 simulated transfers and stopped 20 deliberately invalid or interrupted cases as expected. Includes RC6C ↔ RC6E, loader resume and factory V016. No physical rollback attempted. |

## Remaining physical checks

The private workbench references a future corresponding-source URL. Publish that exact source and its notices before distributing the installer. The mock transport and older trials cannot establish that this image will boot or recover. Loss of USB loader access may require service.

1. Before an approved update verify the physical Pro label, current full build ID, stable power, project and sample backups and access to supported recovery. A loader can lack model identification. Keep the amplifier down.
2. After reboot check the full RC6E identity, PATCH, A01, INT, master 016, transport stopped and the sample bank ready. Check K8 from zero at low monitoring level.
3. Start with one REC tap. Count four beats, record T1 keys, finish to playback, add T8 drums and T5 samples in separate passes. Check deferred lengths, clock loss and USB releases. Hold REC from rest and on a running loop. Verify a single pass on 16 and 32 steps, then test early punch-out. Confirm the same beat can hold several drum sounds.
4. Read the tiny addresses at playing distance including steps 49–64. On T8 and T5 inspect the matrix, select K3 lanes and stack hits. Look for an empty center on rests, pitch and sharp on notes, the full drum stack on STEP and an independent playhead. Check both arrows on all seven pages while playing. Verify single holds, Help return, pitch, master, fader pickup, FX, mixer groups and panic.
5. Check every printed CHN key, pad channel and the second E for SYNC with GLOBE. Verify settings gestures do not sound or record. Test port routing and real BLE delivery independently. Restart without a host and confirm immediate INT recording.
6. Duplicate the second bar and undo. Store two scenes, queue one and cancel it, then listen at the next change. Use K3 on SAVE to copy to an empty slot. Reopen original and copy separately. Cancel an overwrite. Stop, release the controls, allow delayed writes, power-cycle and open the saved slot. Compare notes, lengths, tempo, timbre, shared effects and sample triggers. Test replacement only in a dedicated spare slot.

Keep the installer private pending the physical trial and review of any failures.
