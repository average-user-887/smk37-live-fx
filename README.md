# SMK37 Open Live FX

An experimental, detached C99 control-state prototype for an optional live-effects panel on the M-VAVE SMK37 family. The goal is to make the hardware controls useful during playing without replacing the normal patch workflow.

**Status:** source-only prototype. This is not a firmware image or a device updater. It has not been linked against the vendor SDK, run on a keyboard, or verified for either Pro or Elite. There is no firmware download, device I/O, audio DSP, MIDI output, flash write or persistence implementation in this repository.

## Proposed controls

| Control | Intent when the live panel is active |
|---|---|
| PATCH, isolated hold of at least 600 ms | Toggle the panel |
| K1 | Cutoff (0–127) |
| K2 | Drive/distortion amount (0–127) |
| K3 | Reverb wet amount (0–127) |
| K4 | Delay wet amount (0–127) |
| K5 | Clockwise: request note latch; counterclockwise: release |
| K6–K8 | Pass through |

The controls are a design proposal, not a description of stock firmware. FX state is kept in RAM when switching patches. Latch intent is cleared on patch change, panel exit, or explicit panic/loss handling. Actual voice ownership, note-off dispatch and latch behaviour require integration and hardware qualification. No effect is applied by the module itself.

## Test on a development computer

A standard C99 compiler is sufficient. From this directory:

```sh
cc -std=c99 -Wall -Wextra -Werror -pedantic -Isrc src/live_fx_intent.c tests/test_live_fx_intent.c -o /tmp/smk37-live-fx-test
/tmp/smk37-live-fx-test
```

The test covers the opt-in hold boundary, chord and context pass-through, knob isolation, clamping, state continuity and latch-release intent. It does not test sound, firmware, timing on a microcontroller or physical MIDI.

## Future adapter: proposed work, not implemented

The intended reference is M-VAVE's official [SMK37 OPEN source](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db), specifically revision `931d8c0b8c07b0f8ab7a3b4904553a34575e18db`. This independent project is not affiliated with or endorsed by M-VAVE.

1. Inspect the exact, model-specific official control dispatcher. Map validated physical relative encoder events to logical K1–K8; do not assume CC numbers or interchange Pro and Elite mappings.
2. Resolve PATCH gesture ownership before adapting it: the normal short press, combinations and other contexts must retain stock behaviour. Only the isolated, eligible long hold may enter or leave this optional panel.
3. Identify the actual APP-owned mixer seam. Independently validate a neutral signal path against stock before implementing any effect processing. Keep wet sends/returns independent; the numeric state alone is not proof of DSP or audible output.
4. Implement latch with explicit per-voice ownership and release on exit, patch change, panic or source loss. Verify ordinary note release independently; never emit unsolicited controller events.
5. Establish safe defaults, bounded work per audio block and model-specific memory/CPU headroom. No automatic storage writes. Any future persistence needs an explicit format, safe migration and testing.
6. Before device testing, document the exact hardware revision, supported model, recovery path and stock data preservation requirements. A host test is not a hardware safety or compatibility certification.

The official project's [license](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/LICENSE.md) and [third-party notices](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/THIRD_PARTY.md) apply to its own code/SDK. No vendor code, libraries, firmware, presets, or manufacturing assets are included here. If an adapter later uses them, its licensing and distribution conditions need to be reviewed separately.

## License

The original source and tests here are GPL-3.0-only. See [LICENSE](LICENSE). No firmware or proprietary SDK components are distributed.
