# OPEN adapter

The build installs [the page and routing patch](page-faders.patch), [control glue](app/live_faders.inc), [performance starters](app/performance_presets.c) and the [factory voice decoder](app/voice_decoder.c) into an independently verified copy of SMK37 OPEN. These files are specific to the Pro application. The original, reusable panel logic, pickup, DSP and note display are under [src](../src/).

## Hardware map

The [vendor panel](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=5), [OPEN scanner](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L201-L220) and a [community board map](https://github.com/genkigenki/fm1-to-smk37/blob/main/docs/01-hardware.md#53-buttons-18-positions-on-rows-5-and-6) agree on the following correspondence. These are scanner IDs inside the application. No public USB CC number can establish an internal scanner identity.

| Printed control | Scanner | OPEN function | Live FX |
| --- | --- | --- | --- |
| PATCH | Button 12, matrix 0x95 | HOME / SRC | Return to keyboard banks from any playing page. |
| ← and → | Buttons 2 and 3 | HOME and SAVE | Move backward or forward inside the current page group. |
| KNOB BANK | Button 0 | Modifier | Tap for help, hold for track colors. |
| GLOBE | Button 10 | Mixer | MIX, confirm, or hold with a printed CHN key, pad or SYNC. |
| FADER BANK | Button 1 | Mixer bank | Choose FX / USB DAW on the playing surface. Keep the two banks on MIX. |
| K1–4 | Encoder 0–3 | Edit parameters | Select A–D on PATCH. Use mapped parameters in Quick and track FX. |
| K5–8 | Encoder 4–7 | PAGE, SELECT, PRESET, MASTER | Semitones on PATCH, track, contextual edit and master. |
| F1–4 | Fader 0–3 | Mixer volume | Assigned synth controls or opt-in USB controllers. |
| Pitch and modulation | Fader 4 and 5 | Keyboard wheels | Preserve the vendor wheel path. |

PATCH and left arrow translate to the *same* HOME bit in [upstream](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L23-L28). The adapter handles the printed button before that translation. Hold and tap events are mutually exclusive. Physical panel order and detents on any particular unit still require a test.

## Execution

* The BLE clock path counts a queue-full timing tick as a missed tick. Other failures retain per-port recovery. A dropped tick cannot clear the pending Note Off for an already sounding key. The LCD counters use only the results of existing sends. See [Bluetooth diagnostics](../docs/bluetooth.md).

* The scanner's control-task wrapper batches slider and editing-encoder events until the complete queue has been read. Key releases and wheel handling remain immediate. A conflicting navigation gesture cancels pending edits in either event order.
* Dropped control ownership, unavailable sources, external edits and binding changes reset pickup. A program selection supersedes other edits in that scan. The DAW branch targets the configured USB output via OPEN's own router.
* The audio callback filters and saturates the interleaved internal stereo mix. Smoothing state belongs to the audio callback. The panel publishes only two independent, single-byte targets. The full-cutoff, zero-drive bypass preserves the input exactly. Effects cause no dynamic allocation or storage operation.
* The LCD reads a stable control-task snapshot. PATCH latches the panel only. A 24-bit set per key and pad records three MIDI destinations for each of eight potential layers. Losing one port retires its owners, and an arpeggiator takeover retires only that layer. The panel marks local program changes to keep existing external gates until release.
* The routing task is the sole writer of the inbound BLE counter. The control task observes it when the link is down, including delayed callbacks. Only a listening peer with no accepted input beyond Active Sensing skips the global disconnect reset.
* The [caption decoder](app/live_labels.h) unpacks the verified constant labels once into fixed storage. The renderer does no allocation. Host tests compare the C output to the full generated text and the simulator checks link colors, counter changes and return from KNOB BANK help.
* The same application changes run behind the simulator. The small web-only readback in the patch exposes control values for the test harness. The firmware exposes no additional BLE commands.

## Retained experiment

The earlier [observer patch](observer-only.patch), [probe](app/live_fx_probe.c) and [intent model](../src/live_fx_intent.c) test a historical hold gesture and a hypothetical note latch. Their host tests are preserved for reference. The active build does not apply the observer patch or compile those files. Applying both patches would conflate two different control designs.

The OPEN-specific changes retain the [application terms](../licenses/m-vave/LICENSE.md) and [SDK and third-party notices](../licenses/m-vave/THIRD_PARTY.md). The independent source and tests carry their own file-level notices.
