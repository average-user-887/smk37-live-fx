# OPEN adapter

The build installs [the page and routing patch](page-faders.patch), [control glue](app/live_faders.inc), [performance starters](app/performance_presets.c) and the [factory voice decoder](app/voice_decoder.c) into an independently verified copy of SMK37 OPEN. These files are specific to the Pro application. The original, reusable panel logic, pickup, DSP and note display are under [src](../src/).

## Hardware map

The [vendor panel](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=5), [OPEN scanner](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L201-L220) and a [community board map](https://github.com/genkigenki/fm1-to-smk37/blob/main/docs/01-hardware.md#53-buttons-18-positions-on-rows-5-and-6) agree on the following correspondence. These are scanner IDs inside the application. No public USB CC number can establish an internal scanner identity.

| Printed control | Scanner | OPEN function | Live FX |
| --- | --- | --- | --- |
| PATCH | Button 12, matrix 0x95 | HOME / SRC | Toggle the panel on a performance surface. Retain SHIFT + PATCH for source selection. |
| Left arrow | Button 2 | HOME | Keep HOME even while PATCH is active. |
| FADER BANK | Button 1 | Mixer bank | Choose FX / USB DAW on the playing surface. Keep the two banks on MIX. |
| K1â€“4 | Encoder 0â€“3 | Edit parameters | Select Aâ€“D on PATCH. Use mapped parameters in Quick and track FX. |
| K5â€“8 | Encoder 4â€“7 | SELECT, PAGE, PRESET, MASTER | Edit the selected patch while latched. K8 must never also increase master gain. |
| F1â€“4 | Fader 0â€“3 | Mixer volume | Assigned synth controls or opt-in USB controllers. |
| Pitch and modulation | Fader 4 and 5 | Keyboard wheels | Preserve the vendor wheel path. |

PATCH and left arrow translate to the *same* HOME bit in [upstream](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L23-L28). The adapter handles the printed button before that translation. Calibration and SHIFT chords retain precedence. Physical panel order and detents on any particular unit still require a test.

## Execution

* The BLE clock path counts a queue-full timing tick as a missed tick. Other failures retain per-port recovery. A dropped tick cannot clear the pending Note Off for an already sounding key. The LCD counters use only the results of existing sends. See [Bluetooth diagnostics](../docs/bluetooth.md).

* The scanner's control-task wrapper batches slider and editing-encoder events until the complete queue has been read. Key releases and wheel handling remain immediate. A conflicting navigation gesture cancels pending edits in either event order.
* Dropped control ownership, unavailable sources, external edits and binding changes reset pickup. A program selection supersedes other edits in that scan. The DAW branch targets the configured USB output via OPEN's own router.
* The audio callback filters and saturates the interleaved internal stereo mix. Smoothing state belongs to the audio callback. The panel publishes only two independent, single-byte targets. The full-cutoff, zero-drive bypass preserves the input exactly. Effects cause no dynamic allocation or storage operation.
* The LCD reads a stable control-task snapshot. PATCH latches the panel only. Note onset, sustain, release, pedal, pad pressure and panic retain their existing MIDI ownership.
* The same application changes run behind the simulator. The small web-only readback in the patch exposes control values for the test harness. The firmware exposes no additional BLE commands.

## Retained experiment

The earlier [observer patch](observer-only.patch), [probe](app/live_fx_probe.c) and [intent model](../src/live_fx_intent.c) test a historical hold gesture and a hypothetical note latch. Their host tests are preserved for reference. The active build does not apply the observer patch or compile those files. Applying both patches would conflate two different control designs.

The OPEN-specific changes retain the [application terms](../licenses/m-vave/LICENSE.md) and [SDK and third-party notices](../licenses/m-vave/THIRD_PARTY.md). The independent source and tests carry their own file-level notices.
