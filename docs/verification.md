# RC6C · Pro qualification

**a8707154 · Offline candidate.** [RC6B hardware results](rc6b-hardware.md) confirm T8 capture in PROJECT and the recorder timeout on one Pro. RC6C changes the user interface. The physical checks apply to RC6B. The [public RC5 installer](rc5-verification.md) has its own evidence.

## Build record

| Item | Result |
| --- | --- |
| OPEN source | M-VAVE [931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db) |
| Platform | SMK-37 Pro, OPEN V01, family 8 |
| Host | Windows PowerShell 5.1, JieLi PI32 2.5.3, WASI SDK 27 |
| Build ID | `a87071544f9c5c5fe6d2897a0bbc7c314b922b2b2db398deecd8f4fa690f16e8` |
| Pro package | 492,084 bytes |
| Package SHA-256 | `088803ce269b09e6baf56dd4f91aef186b67dbdfde478b0a6d54396ae32e3c6d` |
| WASM SHA-256 | `6c3bf0080022e86939ee5a3d97f7a4cf1ed4ebcd12ba7e0e99c27c3e07c07b73` |
| Internal workbench SHA-256 | `59ef96b08dbded48054221fa2d03fc177287d4aaf654234930d8d21205085d09` |
| App / limit | 453,604 / 453,921 bytes, **317 bytes spare** |
| Reported runtime heap | 244,236 bytes |
| Flash | 471,040 system, 32,768 VM, 4,096 BT reservation and 536,576 user bytes in 1 MiB |
| Hardware validation | Pending. SDK reports board access false. |

Two clean preparations had the same 178 files and produced byte-identical firmware, WebAssembly and workbench files. Both passed the [candidate checker](../tools/check_candidate.py). The checker pins 30 critical prepared inputs. The stock reference, loader, updater, scanner, audio output, project transfer, panel driver, layout and SDK stayed unchanged from RC6B. The only two changed prepared inputs were `app/screen.c` and `app/live_text.inc`. The image is 224 bytes smaller and the reported runtime heap is 160 bytes smaller. The workbench embeds a reserved future source URL. Keep it private until that exact corresponding source is available.

## Executed offline

| Coverage | Result |
| --- | --- |
| Host C | 11 suites passed, including 24,576 note sets and 1,044 chord labels, RGB timing, caption expansion, volume, dispatch and factory voice decoding |
| Firmware simulator | 14 suites passed, including master, sequencer, pages, counted takes and recorder recovery |
| Board input branch | Same 14 suites passed again with only the simulator’s generic 27-key FM1 translation compiled out to match the Pro routing branch. This still executes on a computer. |
| Continuous sessions | 2,400 takes on the reference simulator and 1,200 on the Pro routing variant. The two runs covered 18,273 seconds of virtual transport and idle time. Only steps 01 and 05 on T1 and T8 were populated. Both ended stopped and disarmed, with zero virtual flash changes after setup. |
| Display equivalence | All 60 rendered PNGs were byte-identical before and after the last menu table compression. The C tests expanded 309 direct captions and 321 menu entries twice. |
| Starts | 60 virtual saved-settings starts using storage from RC6C, RC6B, RC6, RC5 and RC4, all on PATCH A01 with no playing or writing |
| Pads | 144 simulated attacks at nine velocities, 144 releases on each of three simulated ports, no storage changes. Additional pair tests cover every combination of two pads. |
| PC panel | 15 deterministic control and framebuffer tests. The guide includes twelve reproduced LCD strips. |
| PC suite | All 76 tests passed with no skips, including the Loop Studio fixtures and the single-file editor in isolated headless Chrome. MIDI requests in the browser test were simulated. |
| Editor performance | 128 FM programs, 592 key/channel combinations, 96 mode switches, 4,474 events and 192 DAW CCs |
| Python | 12 passing discovery tests plus 8 candidate tests and 5 factory tests with explicit inputs. The two discovery skips are the separately invoked input-dependent suites. |
| Transport rehearsal | 26 forward and 26 reverse mock scenarios, including RC6B ↔ RC6C, factory V016 paths and expected aborts. All images used in that test were inert. A physical rollback was not attempted. |

### Tests for the new controls

- [Packaged preview](../packaging/test-preview.cjs) checks the illustrated guide, page groups, sampler, clock and role prompts, and onboard help in Chromium. Six viewport widths from 320 to 1,366 pixels showed no page overflow. The recovery flow ran at desktop and phone widths.
- [Page groups and samples](../tools/test-simple.cjs) checks every K1–K4 label, both release orders, K5 bounds, non-destructive GRID selection on STEP and LOCKS, eight trigger pitches across all 16 pads and 37 keys on T5, step playback and both PARA views.
- [Browser sample test](../packaging/test-samples.cjs) ran against the RC6B and RC6C Workbenches with MIDI disabled. It encoded a 130 ms selection from a stereo 48 kHz WAV to 4,160 mono frames at 32 kHz. Seven other payloads matched. The simulator accepted the bank. A corrupt backup was rejected and reimporting the original produced identical bytes.
- [Recorder recovery](../tools/test-record-recovery.cjs) covers a saved LIVE drum track with external MIDI clock, both orders of the counted start, an explicit switch to PROJECT and internal clock, MIDI Stop, stopped step entry, changing the role and retrying directly from SOURCE. It interrupts clock at five positions across eight tracks and four lengths, for 160 cases per simulator build. No note may leak into a stopped pattern. A second matrix brackets Stop with 144 pairs, including immediate Continue. Forty cases strike keys and pads at the measured timeout boundary. Twenty-two cases combine a final USB key, Stop and a new local pad. The suite also checks repeated Stop, immediate Start followed by Stop, simulated audio on all three input ports and bursts of up to 256 attacks with matching releases or All Notes Off.
- [Counted take](../tools/test-take.cjs) covers both button orders, both release orders, same-scan input, early strikes, cancel during the count, restarting a running loop, switching focused part, preserving an earlier hit and restoring count OFF or ON. An earlier preview could punch out a running loop when REC went down first. The pair now consumes both button presses. The added matrix covers both orders on 12 views, at rest and during playback. Separate tests check all eight tracks from an existing take and same-scan restarts at 90 and 150 BPM. At 120 BPM the rendered click peaks start about 500 ms apart. Four lead-in beats precede step 01.
- [Sequencer](../tools/test-sequencer.cjs) checks focused key and pad tracks, live layering, last-release advance, all eleven kit lanes on one step, selection of an individual lane, grid editing, muted tracks, role changes and deferred length.
- [Pages](../tools/test-pages.cjs) checks the Banks and Sound controls, three EFFECTS pages, direct FM selection, the GRID exception, all seven pages during a take and return from PARA and EFFECTS. The counted take test visits all seven page titles with REC active. [Display](../tools/test-display.cjs) compares the actual pixels for held notes, pad status and master level through the effects pages.
- [Master](../tools/test-master.cjs) checks all 128 values in both FX and DAW mode. The virtual held-note RMS ratio was 0.125984 at boot, about −17.99 dB relative to 127. This is a relative digital measurement. It does not establish a safe listening level, the gain of an external amplifier, device power-on transients or actual headphone sound pressure.
- [Startup](../packaging/test-startup.cjs) runs on local simulator files. The [build guide](build.md) explains the standard commands and the [continuous session](build.md#long-recording-test). The separate offline mock transport fixture and historical simulators were local test inputs.

## Next hardware check

Keep the RC6C installer private pending a separate hardware decision. Check the physical Pro label, backup status, stable power, identity and supported recovery path before any approved update. The loader can lack model identification. Loss of USB loader access may require service.

1. With monitoring down, check the exact build ID, boot A01, VOL 016 and K8. Verify silence at zero and bring up the audio output gradually.
2. Check both orders of PLAY + REC, one bar of clicks, step 01, cancellation, pause, overdub and a playing loop with existing hits.
3. Check K2 length on T1 and T8 in PROJECT, K3 voice and part changes, different loop lengths and recovery prompts on a spare LIVE track.
4. Interrupt external clock while counting and recording. Confirm REC turns off. Play once, inspect the stopped pattern for changes, then explicitly arm STEP and verify an intentional edit. Repeat with a final key just before Stop, a hit just after Stop and immediate Continue. Confirm that the last hit before Stop remains, the next hit sounds without recording, and Note Off releases it.
5. Check the real EFFECTS button, K5, master indication, fader pickup and the four help pages. Verify the old panic gesture and each physical note-off.
6. Check K5 stops at SYNC. Hold KNOB BANK and tap SEQ. Visit A1–A4, enable GRID in STEP, select a step, turn GRID off and tap SEQ. Verify the pattern stayed intact. Check slot selection on the upper row of T5 and edit with PARA.
7. Confirm physical audio, USB, BLE and LED behavior separately. An offline test cannot confirm any of those routes on this keyboard.
