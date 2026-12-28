# Pad lighting audition

This is the original design audition. For the actual RC3 code use the [RC3 virtual panel](build.md#rc3-panel). Both previews work without updating a controller or requesting MIDI, camera or audio access.

Open [the source page](../pc/pad-audition/index.html) from a local checkout. Select **Play demo** for soft and firm strikes, simultaneous pads, staggered releases and the **KNOB BANK** overlay. The same events drive all four previews, so you can switch at any time.

| Layout | Idle | Strike |
| --- | --- | --- |
| Split rows | Two colors half a cycle apart. One row stays visible as the other reaches zero. | Single velocity glow with an optional second glint |
| Together | All 16 change hue at the same dark point. | Same glow, isolated to the hit pad |
| Rainbow glow | D1's fixed rainbow in both rows | Same proposed glow over a familiar background |
| D1 original | D1's fixed rainbow in both rows | Current D1 shimmer and release |

Try **Rainbow glow** and **D1 original** at the same velocity to isolate the change in attack. Try **Split rows** and **Together** to compare the idle motion. The initial setting uses Split rows, 4.8 seconds per cycle, and a single glow.

## Play it

- Hold any pad with a mouse or touch. Keys **Q W E R T Y U I** play the upper row and **A S D F G H J K** play the lower row. The slider sets the next manual velocity. Demo velocities are fixed for repeatability.
- Hold **B** or the on-screen **KNOB BANK** button. The upper pads select tracks. The lower pads toggle mute in the simulation. Release to return to the current lighting phase.
- **Pause idle** freezes breathing while strike envelopes continue. **Second glint** applies to new strikes in the proposed layouts. The original D1 reference retains its own envelope.

## What we can reuse

The [factory manual, pp. 5–7](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=5) documents the RGB pads, the pad velocity curve on GLOBE + K5 and aftertouch on GLOBE + K6. It gives no velocity-to-light formula. The [factory release notes](https://yms-file-store.oss-cn-hongkong.aliyuncs.com/software/firmware/SMK-37Pro/SMK37Pro.txt) give no attack or fade times. The published [OPEN color function](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L334-L344) selects fixed colors for lit, idle, step and track states. OPEN and factory V016 are separate applications.

The local reference uses the [D1 strike model](../src/live_pad_lights.h) and, when bundled, the verified D1 WebAssembly build. The proposed envelopes are original experiments. They do not reconstruct V016. Each hit takes its own velocity, hue and timestamp. Pressure messages are unnecessary for this proposal. Light ownership is independent of audio assignments, including silent slots.

## Proposed timing

Each row traverses an 8-bit 0 → 255 → 0 envelope. A squared sine occupies the middle 96% of a cycle. The first and last 2% are dark, so the palette can advance at the cycle boundary. A change to the period preserves phase. A hit holds its starting hue even while the background changes.

An attack reaches its peak immediately, stays there for 48 ms and settles over 192 ms. The optional glint peaks at 152 ms. Release blends the current hit into the moving idle color over 288 ms. A hard hit gets a paler center. The track overlay takes priority for as long as KNOB BANK is down.

The simulator keeps the complete 8-bit envelope for the optical preview. It also computes a rounded comparison using D1's current channel ceilings of 15 idle and 48 for accents. The full logical sweep does not imply 255 on every physical LED channel. The [OPEN driver](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/panel.c#L47-L73) packs 8-bit colors as GRB and shares the bus with the LCD. It can defer updates. These limits are existing software choices. Actual brightness, current draw, low-end stepping and update timing still need bench verification before adopting the effect.

## Optional D1 reference

For this optional comparison, use a separately built [D1 simulator](https://github.com/average-user-887/smk37-live-fx/blob/v0.1.0-diag.1/docs/build.md), keeping RC3 in its own build directory.

```powershell
$env:LIVE_FX_D1_WASM = (Resolve-Path ../pro-d1/build/web/simulator.wasm).Path
python tools/bundle-pad-audition.py ../Pad-audition.html --wasm $env:LIVE_FX_D1_WASM
$env:LIVE_FX_PAD_HTML = (Resolve-Path ../Pad-audition.html).Path
node --test pc/tests/pad-audition.test.cjs pc/tests/pad-audition-browser.test.cjs
```

With the verified module, **D1 simulator** indicates that the reference colors, track overlay and LCD are coming from the D1 engine. Proposed performance colors are rendered by the host. The unbundled page displays **Light model** and uses a JavaScript reference with a schematic display. Omit `--wasm` to generate a single-file version of that model. The browser test requires Playwright, Chromium and the bundled D1 page. No module is distributed in this source directory.
