# Control profiles

The PC editor and firmware share 22 ordered assignments. On RC6D, PATCH opens with K1–K4 on banks A–D. Tap → for the Sound page. Its K1–K4 use the last four Quick assignments. K8 always changes master volume. The editor presents both sets together, keeping the previous JSON order so older maps still work. F1–F4 keep their assignments as you change PATCH pages.

| ID | JSON key | Destination | Native values |
| --- | --- | --- | --- |
| 0 | `algorithm` | FM algorithm | 0–31, shown as 1–32 |
| 1 | `feedback` | FM feedback | 0–7 |
| 2 | `transpose` | FM transpose | 0–48, shown as −24…+24 |
| 3 | `level` | Track level | 0–127, guarded on 808 |
| 4–5 | `reverb_send`, `delay_send` | Track send | 0–15 |
| 6–8 | `return`, `reverb_time`, `delay_feedback` | Shared effects | 0–127 |
| 9–12 | `lfo_speed`, `lfo_delay`, `pitch_depth`, `amp_depth` | FM modulation | 0–99 |
| 13–18 | `op1_level` … `op6_level` | FM operator output | 0–99 |
| 19–20 | `cutoff`, `drive` | Stereo synth bus | 0–127 |
| 21 | `mono` | FM play mode | 0 poly, 1 mono |

The individual FM offsets are expanded voice fields. The six operator records run in reverse order. A filter on the complete internal stereo mix is an independent effect and does not rely on the 303's cutoff field.

## Workflow

* Select the built-in profile closest to the intended performance. Use the menus under each fader and knob to assign another target. Duplicate assignments are legal. After an encoder changes the value, a fader must pick up the new position.
* Export JSON for the firmware build. A profile stores **assignments only**. Voice data, slider positions, preview values and learned host controller numbers are separate. A compiled map is the initial state at power-on. Hardware assignments made during play last for that session.
* For DAW control, use FADER BANK. USB CC20–23 follow the selected track's MIDI output channel. Use the DAW's MIDI Learn feature for each control. Only live output with USB enabled can carry them. No value is sent by the toggle itself. An unconnected USB destination cannot acknowledge reception.
* Tap **FX** and use **← →** for pages 4–7. Turn K1–K4 to assign the four targets listed on the current page. In order, the pages set PATCH faders, SOUND knobs, PARA faders and FX knobs. Tap PATCH or FX to return to performance. Changing an assignment does not write storage.

The fields are `version` (integer 1), `name` (1–32 ASCII letters, digits, spaces, plus, underscore or hyphen), `quick` and `fx` (exactly eight known keys each). Both arrays place four faders before four knobs. Use a [supplied preset](../pc/profiles/) as a starting point. The build tool discards the name and compiles exactly 16 IDs.

## Host protocol boundary

The [codec](../pc/profile-codec.js) is a pure encoder/decoder. The test harness exchanges messages only within a known Live FX WebAssembly instance. The editor does not request SysEx access and does not send to physical devices.

The custom OPEN application supports command `0x3e` inside the existing USB frame. A query has an empty payload. A RAM replacement carries the three ASCII bytes `LFX`, the version byte 1 and the 16 IDs. All IDs, the version and the complete size are validated before applying. A successful response returns the active map. Names and user content stay on the PC. Each new transaction needs a fresh token because OPEN caches retries.

RC6D keeps the existing profile query and physically armed replacement. The five-byte RC4 light command has been removed. The [dispatcher test](../tools/test-rc5.cjs) verifies rejection without changing the map.

The instrument accepts a RAM profile replacement only while **FADER BANK alone** is held on an FX mapping page (4–7) with help closed. Transfers in progress block writes. The custom command is discarded on non-USB transports. The stock application does not implement this extension. **Do not probe a generic loader or unknown device.** The vendor warns that a loader can interpret the manufacturer byte as a download command. See the [upstream workbench](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/WebUpdate.js#L646). A device name alone is insufficient to identify a running custom application.
