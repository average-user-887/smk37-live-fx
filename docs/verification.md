# RC6 · Pro qualification

**040332b4 · Offline candidate.** No RC6 installation or physical test has taken place. [RC5 evidence](rc5-verification.md) belongs to its own build. Keep the public installer on its released version until the new candidate is checked on a labeled Pro.

## Build record

| Item | Result |
| --- | --- |
| OPEN source | M-VAVE [931d8c0](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db) |
| Platform | SMK-37 Pro, OPEN V01, family 8 |
| Host | Windows PowerShell 5.1, JieLi PI32 2.5.3, WASI SDK 27 |
| Build ID | `040332b401a5bed717ce07bcdf607de79ccb94129ae8091e99c37079d46cbfb3` |
| Pro package | 492,084 bytes |
| Package SHA-256 | `9739448654b0aeb6724b3f4547e748260602f75f1ef0f16755fe0731de0e103d` |
| WASM SHA-256 | `bbfe7e8e2b2855ee7412b8f1976172b988fab89f35f9fa5316efc48265701ce7` |
| Internal workbench SHA-256 | `1533e2d2d73a3cf0fec2b473b95aa7c9b23e20faba3fe084cd90111a1f1d09cc` |
| App / limit | 453,860 / 453,921 bytes, **61 bytes spare** |
| Reported runtime heap | 246,092 bytes |
| Flash | 471,040 system, 32,768 VM, 4,096 BT reservation and 536,576 user bytes in 1 MiB |
| Hardware validation | Pending. SDK reports board access false. |

Two clean preparations had the same 178 files and produced byte-identical firmware, WebAssembly and workbench files. Both passed the [candidate checker](../tools/check_candidate.py). The checker pins 30 critical prepared inputs. The stock reference, loader, updater, scanner, audio output, MIDI router, project transfer, panel driver, layout and SDK stayed unchanged from the RC5 baseline. The workbench embeds a reserved future source URL. Keep it private until that exact corresponding source is available.

## Executed offline

| Coverage | Result |
| --- | --- |
| Host C | 11 suites passed, including 24,576 note sets and 1,044 chord labels, RGB timing, caption expansion, volume, dispatch and factory voice decoding |
| Firmware simulator | 12 suites passed, including the 4 RC6 tests for master, sequencer, pages and counted takes |
| Board input branch | Same 12 suites passed again with only the simulator’s generic 27-key FM1 translation compiled out to match the Pro routing branch. This still executes on a computer. |
| Starts | 36 virtual cold and saved-settings starts across the current build and earlier comparison images, all on PATCH A01 with no playing or writing |
| Pads | 144 simulated attacks at nine velocities, 144 releases on each of three simulated ports, no storage changes. Additional pair tests cover every combination of two pads. |
| PC panel | 11 deterministic control and framebuffer tests. A manual Chrome check showed the full instrument and countdown in a laptop window. |
| PC suite | All 72 tests passed with no skips, including the Loop Studio fixtures and the single-file editor in isolated headless Chrome. MIDI requests in the browser test were simulated. |
| Editor performance | 128 FM programs, 592 key/channel combinations, 96 mode switches, 4,474 events and 192 DAW CCs |
| Python | 12 discovery tests plus 8 candidate tests and 5 factory tests with explicit inputs. The two discovery skips are the separately invoked input-dependent suites. |
| Transport rehearsal | 26 forward and 26 reverse mock scenarios, including RC5 ↔ RC6, factory V016 paths and expected aborts. These are checks of transfer logic with inert images, not a physical rollback. |

### Tests for the new controls

- [Counted take](../tools/test-take.cjs) covers both button orders, both release orders, same-scan input, early strikes, cancel during the count, restarting a running loop, switching focused part, preserving an earlier hit and restoring count OFF or ON. An earlier preview could punch out a running loop when REC went down first. The pair now consumes both button presses. The added matrix covers both orders on 12 views, at rest and during playback. Separate tests check all eight tracks from an existing take and same-scan restarts at 90 and 150 BPM. At 120 BPM the rendered click peaks start about 500 ms apart. Four lead-in beats precede step 01.
- [Sequencer](../tools/test-sequencer.cjs) checks focused key and pad tracks, live layering, last-release advance, all eleven kit lanes on one step, selection of an individual lane, grid editing, muted tracks, role changes and deferred length.
- [Pages](../tools/test-pages.cjs) checks the Banks and Sound controls, three EFFECTS pages, direct FM selection, the GRID exception, all seven SEQ pages during a take and return from PARA and EFFECTS. [Display](../tools/test-display.cjs) compares the actual pixels for held notes, pad status and master level through the effects pages.
- [Master](../tools/test-master.cjs) checks all 128 values in both FX and DAW mode. The virtual held-note RMS ratio was 0.125984 at boot, about −17.99 dB relative to 127. This is a relative digital measurement. It does not establish a safe listening level, the gain of an external amplifier, device power-on transients or actual headphone sound pressure.
- [Startup](../packaging/test-startup.cjs) runs on local simulator files. The [build guide](build.md) explains the standard test commands. The separate offline mock transport fixture and historical simulators were local test inputs.

## Next hardware check

Keep RC6 off public distribution pending a separate hardware decision. Check the physical Pro label, backup status, stable power, identity and supported recovery path before any approved update. The loader can lack model identification. Loss of USB loader access may require service.

1. With monitoring down, check the exact build ID, boot A01, VOL 016 and K8. Verify silence at zero and bring up the audio output gradually.
2. Check both orders of PLAY + REC, one bar of clicks, step 01, cancellation, pause, overdub and a playing loop with existing hits.
3. Check K2 on T1 and T8, K3 switching voices and parts, moving through the SEQ pages, the drum grid and different loop lengths.
4. Check the real EFFECTS button, K5, master indication, fader pickup and the four help pages. Verify the old panic gesture and each physical note-off.
5. Confirm physical audio, USB, BLE and LED behavior separately. An offline test cannot confirm any of those routes on this keyboard.
