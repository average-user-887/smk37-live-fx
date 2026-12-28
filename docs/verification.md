# RC6B · Pro qualification

**84e7c864 · Offline candidate.** The [RC6 hardware runs](rc6-hardware.md) exposed two issues. RC6B has not been installed or tested on a keyboard. [RC5 evidence](rc5-verification.md) belongs to its own build. Keep the public installer on its released version until the new candidate is checked on a labeled Pro.

## Build record

| Item | Result |
| --- | --- |
| OPEN source | M-VAVE [931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db) |
| Platform | SMK-37 Pro, OPEN V01, family 8 |
| Host | Windows PowerShell 5.1, JieLi PI32 2.5.3, WASI SDK 27 |
| Build ID | `84e7c864bda17ac5d991a72e10ddcc08d734767a0742dae09886aa5fb2947d5c` |
| Pro package | 492,084 bytes |
| Package SHA-256 | `5f0d0f1ef067d27c7116d983141877b5399e33147789175b24a863cbc1068187` |
| WASM SHA-256 | `9adad0d80114bfa66b1757d941d409a3b5b7d4044653b0d1a2dfec429d314933` |
| Internal workbench SHA-256 | `7815f4c32070cb1aba2bc53dbd8bcbbfab85403185f92719607f2493ced83a5d` |
| App / limit | 453,828 / 453,921 bytes, **93 bytes spare** |
| Reported runtime heap | 244,396 bytes |
| Flash | 471,040 system, 32,768 VM, 4,096 BT reservation and 536,576 user bytes in 1 MiB |
| Hardware validation | Pending. SDK reports board access false. |

Two clean preparations had the same 178 files and produced byte-identical firmware, WebAssembly and workbench files. Both passed the [candidate checker](../tools/check_candidate.py). The checker pins 30 critical prepared inputs. The stock reference, loader, updater, scanner, audio output, project transfer, panel driver, layout and SDK stayed unchanged from RC6. Only the screen, packed LCD text, MIDI router and project source inputs changed. The image is 32 bytes smaller. The reported heap is 1,696 bytes smaller. The workbench embeds a reserved future source URL. Keep it private until that exact corresponding source is available.

## Executed offline

| Coverage | Result |
| --- | --- |
| Host C | 11 suites passed, including 24,576 note sets and 1,044 chord labels, RGB timing, caption expansion, volume, dispatch and factory voice decoding |
| Firmware simulator | 13 suites passed, including master, sequencer, pages, counted takes and recorder recovery |
| Board input branch | Same 13 suites passed again with only the simulator’s generic 27-key FM1 translation compiled out to match the Pro routing branch. This still executes on a computer. |
| Continuous sessions | 2,400 takes on the reference simulator and 1,200 on the Pro routing variant. The two runs covered 18,273 seconds of virtual transport and idle time. Only steps 01 and 05 on T1 and T8 were populated. Both ended stopped and disarmed, with zero virtual flash changes after setup. |
| Display equivalence | Compared all 256 glyph inputs, 32 FM diagrams, 55 titles and labels, 264 operator control selections and 46 framebuffer captures against the preview before the layout data was repacked. |
| Starts | 48 virtual cold and saved-settings starts across the current build and earlier comparison images, all on PATCH A01 with no playing or writing |
| Pads | 144 simulated attacks at nine velocities, 144 releases on each of three simulated ports, no storage changes. Additional pair tests cover every combination of two pads. |
| PC panel | 13 deterministic control and framebuffer tests. The guide includes nine reproduced LCD strips. |
| PC suite | All 74 tests passed with no skips, including the Loop Studio fixtures and the single-file editor in isolated headless Chrome. MIDI requests in the browser test were simulated. |
| Editor performance | 128 FM programs, 592 key/channel combinations, 96 mode switches, 4,474 events and 192 DAW CCs |
| Python | 12 discovery tests plus 8 candidate tests and 5 factory tests with explicit inputs. The two discovery skips are the separately invoked input-dependent suites. |
| Transport rehearsal | 26 forward and 26 reverse mock scenarios, including RC6 ↔ RC6B, factory V016 paths and expected aborts. These are checks of transfer logic with inert images, not a physical rollback. |

### Tests for the new controls

- [Recorder recovery](../tools/test-record-recovery.cjs) covers a saved LIVE drum track with external MIDI clock, both orders of the counted start, an explicit switch to PROJECT and internal clock, MIDI Stop, stopped step entry, changing the role and retrying directly from SOURCE. It interrupts clock at five positions across eight tracks and four lengths, for 160 cases per simulator build. No note may leak into a stopped pattern. A second matrix brackets Stop with 144 pairs, including immediate Continue. Forty cases strike keys and pads at the measured timeout boundary. Twenty-two cases combine a final USB key, Stop and a new local pad. The suite also checks repeated Stop, immediate Start followed by Stop, simulated audio on all three input ports and bursts of up to 256 attacks with matching releases or All Notes Off.
- [Counted take](../tools/test-take.cjs) covers both button orders, both release orders, same-scan input, early strikes, cancel during the count, restarting a running loop, switching focused part, preserving an earlier hit and restoring count OFF or ON. An earlier preview could punch out a running loop when REC went down first. The pair now consumes both button presses. The added matrix covers both orders on 12 views, at rest and during playback. Separate tests check all eight tracks from an existing take and same-scan restarts at 90 and 150 BPM. At 120 BPM the rendered click peaks start about 500 ms apart. Four lead-in beats precede step 01.
- [Sequencer](../tools/test-sequencer.cjs) checks focused key and pad tracks, live layering, last-release advance, all eleven kit lanes on one step, selection of an individual lane, grid editing, muted tracks, role changes and deferred length.
- [Pages](../tools/test-pages.cjs) checks the Banks and Sound controls, three EFFECTS pages, direct FM selection, the GRID exception, all seven SEQ pages during a take and return from PARA and EFFECTS. [Display](../tools/test-display.cjs) compares the actual pixels for held notes, pad status and master level through the effects pages.
- [Master](../tools/test-master.cjs) checks all 128 values in both FX and DAW mode. The virtual held-note RMS ratio was 0.125984 at boot, about −17.99 dB relative to 127. This is a relative digital measurement. It does not establish a safe listening level, the gain of an external amplifier, device power-on transients or actual headphone sound pressure.
- [Startup](../packaging/test-startup.cjs) runs on local simulator files. The [build guide](build.md) explains the standard commands and the [continuous session](build.md#long-recording-test). The separate offline mock transport fixture and historical simulators were local test inputs.

## Next hardware check

Keep the RC6B installer private pending a separate hardware decision. Check the physical Pro label, backup status, stable power, identity and supported recovery path before any approved update. The loader can lack model identification. Loss of USB loader access may require service.

1. With monitoring down, check the exact build ID, boot A01, VOL 016 and K8. Verify silence at zero and bring up the audio output gradually.
2. Check both orders of PLAY + REC, one bar of clicks, step 01, cancellation, pause, overdub and a playing loop with existing hits.
3. Start with T8 LIVE and MIDI clock. Check K2 on T1 and T8, K3 switching voices and parts, moving through the SEQ pages, the drum grid and different loop lengths.
4. Interrupt external clock while counting and recording. Confirm REC turns off. Play once, inspect the stopped pattern for changes, then explicitly arm STEP and verify an intentional edit. Repeat with a final key just before Stop, a hit just after Stop and immediate Continue. Confirm that the last hit before Stop remains, the next hit sounds without recording, and Note Off releases it.
5. Check the real EFFECTS button, K5, master indication, fader pickup and the four help pages. Verify the old panic gesture and each physical note-off.
6. Confirm physical audio, USB, BLE and LED behavior separately. An offline test cannot confirm any of those routes on this keyboard.
