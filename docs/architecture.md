# SMK-37 Pro control path in OPEN V01

This record follows the unmodified [M-VAVE OPEN V01 source](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#L1-L27) at commit `931d8c0b`. It distinguishes code included in the device build from the browser implementation. No physical measurements or factory firmware disassembly underpin these findings.

## Which firmware?

The [factory manual, EN 03–05](https://mvave.com.br/downloads/manuais-mvave/pdf/midi/004-smk-37-pro.pdf#page=6) describes MIDI Suite controller presets, four physical sliders with two banks and separate PATCH, PARA and FX controls. The manual provides no direct mapping from incoming CC values to those internal edits. In particular, factory PARA uses its third knob for voice mode. OPEN's FM Quick page uses transpose there.

The [device build](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/Build.ps1#L354-L357) compiles application and board code and [links a prebuilt engine](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/Build.ps1#L422-L437). The native sources establish the panel logic and calls across that boundary. The browser's engine provides a readable reference for what happens inside an edit. Native DSP behavior still needs a device test.

## Physical input and ownership

1. **Sample.** The [ADC schedule](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L646-L705) selects four slow inputs on the third multiplexer, PA10. Slots 0–3 become logical IDs 1, 2, 3, 0. [Filtering](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L532-L562) averages eight qualifying samples, discards the low three bits and queues changed positions. After initialization, a sample must differ from the prior ADC baseline by more than [five counts](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/smk37_hw.h#L90-L103). These IDs describe scanner order. Confirm physical labels by moving each slider separately.
2. **Dispatch.** Interrupts feed a [256-entry ring](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L10-L22). The [panel read](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/panel.c#L18-L26) drains it before taking a controls snapshot. On overflow, the [reader](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L768-L792) discards pending messages and triggers panic. Slider IDs 0–3 reach `smk37_control_event` as absolute positions. IDs 4–5 share the event type but take the wheel calibration path. [During calibration](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L187-L205) slider movement updates physical history and re-arms pickup without an edit.
3. **Choose the owner.** The [upstream mixer](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L155-L185) addresses four tracks per bank independently of the visible track. The [screen accessors](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/screen.c#L2878-L2895) distinguish editor focus from the independently assigned key and pad tracks. A patch control should identify its owner before reading or editing a parameter. A focus switch can leave the same physical position pointing at a different sound.

## Pickup and editing

The mixer remembers position per slider and target level per track. A first observation cannot write. A changed target or a [bank switch](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L292-L300) re-arms pickup. Moving within one MIDI step of the target or crossing it releases pickup. The [screen](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/screen.c#L2747-L2765) decodes slider, track, value, target, pickup and local status from the feedback word. Its level labels are mixer-specific.

For a new binding, include track, source, parameter and relevant page or bank in the pickup state. Reset it on reassignment even when two parameters have the same value. Compare positions in a common scale, then quantize once and skip unchanged edits. An old crossing on a different binding gives no evidence that the player has picked up the new target.

The [native FM Quick display](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/screen.c#L1377-L1379) and [edit handlers](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/screen.c#L2565-L2585) expose the following parameter conventions. These are upstream encoder semantics, independent of any proposed slider layout.

| Field | Stored value | Display | Edit operation |
| --- | --- | --- | --- |
| Algorithm | Patch byte 134, 0–31 | 1–32 | FM parameter delta |
| Feedback | Patch byte 135, 0–7 | 0–7 | FM parameter delta |
| Transpose | Patch byte 144, 0–48 | −24 to +24 | FM parameter delta |
| Level | Track volume, 0–127 | 0–127 | Track volume delta |

The indices refer to the **expanded in-memory voice**, never raw firmware offsets. The [application contract](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/instrument.h#L151-L162) puts FM edits in the control callback and describes their effect on subsequent note-ons. The simulator [reads the base value underneath a parameter lock](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/web/engine/sound.c#L1492-L1526), [bounds the delta and marks edits](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/web/engine/sound.c#L1654-L1676). Its [generic cutoff argument](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/web/engine/sound.c#L1303-L1348) applies to the 303 engine. A DX7 filter mapping cannot be inferred from that argument.

## MIDI and storage boundaries

- **MIDI.** Local edits and outgoing messages have [separate gates](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/midi_router.c#L126-L140). After pickup, the mixer can edit volume locally and independently emit [CC7 on the track output channel](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/midi_router.c#L351-L356) to [enabled, ready destinations](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/midi_router.c#L235-L246), including USB. Reusing the mixer send for a patch edit could change external volume. [Incoming short messages](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/midi_router.c#L370-L381) take a separate route through the engine and optional Thru. No return loop is required for a panel edit.
- **Projects.** The [Save action](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/screen.c#L2459-L2478) invokes [slot capture, write and tuning save](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/project.c#L567-L608). The [record writer](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/project.c#L449-L467) writes its commit marker after the payload and reads the sector back. The [voice library](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/fm_library.c#L153-L181) has a separate staged writer. Keep both flash paths out of slider callbacks. [LIVE timbres and sample data](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#L13-L16) need separate handling when [backing up](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#L55-L63).

## RC4 temporary light tests

The [USB bench](../pc/rc4-link.js) is optional. It checks that there is one matching connected USB MIDI pair. It asks for the existing OPEN application identity (17) and capability (49), verifies the Pro product, family 8, normal state, expected loader protocol, geometry, no error and the full 32-byte RC4 build ID. Only then can it send the following five-byte request body to the existing USB application command `0x3e`. Other transports and busy transfers are rejected by OPEN. This extension does not alter OPEN's updater.

| Application body | Purpose | Duration limit from entry |
| --- | --- | --- |
| ASCII `LED4` + byte 1 | Begin a RAM session, run D1 | 180 s |
| Same tag + 24 | Alternate upper and lower blue 14/15 | 50 s |
| Same tag + 28 | Soft and firm light probes | 50 s |
| Same tag + 29 | Render the KNOB BANK overlay | 50 s |
| Same tag + 30 | Play a known Split Rows cycle | 50 s |
| Same tag + 0 | Exit, return to the saved play mode | Immediate |

Values in the table are decimal. A successful response contains the standard status byte, the requested mode, the existing lighting preset (0–3) and selected track (0–7). The PC displays tracks as 1–8. The renderer uses the same pad color functions as normal play. There are no synthetic pad or key events. A separate local WASM instance owns the simulated strike tests.

The start requires PATCH ON, step mode off, no diagnostic session, no held notes, keys or buttons and no conflicting transfer. Follow-up operations require an active remote session. Profile replacements during the session are rejected. The regular physically armed 20-byte profile format and empty read request are unchanged. The keyboard's left arrow exits on its own. The bench attempts exit on completion, cancellation or loss of the visible page. The board timer is the fallback when the host disappears. See the [timing and evidence](rgb-driver.md).

## How to verify

The [simulator entry points](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/web/engine/Simulator.c#L265-L273) accept [event kind 7](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.h#L5-L6), slider IDs 0–3 and values 0–127. Inspect pickup bits 8–11 in the returned state. Exercise first contact, crossing, bank and focus changes, external edits and project reload. Verify that only the intended parameter changes. The simulator bypasses the analog scan and [does not transmit performance MIDI externally](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#L45-L51). Physical ordering, noise, latency, USB traffic, audible response and persistence after power cycling remain hardware checks.
