# Pro pad diagnostics · RC3 and D1

RC3 retains the D1 field and pad chase as an opt-in test. Everyday play starts with [Split Rows](spec.md#pad-lighting) on a fresh panel. The diagnostic display temporarily takes over every LED. It lives in RAM, makes no pad assignments and leaves the saved layout alone. No camera, phone or app is required.

## Run a test

1. Start on **PATCH ON** with step mode off. Release the pads. Hold **KNOB BANK**, tap the **left arrow**, then release both. Press the modifier first. The screen shows **PAD LIGHTS** on the LCD.
2. Watch one complete pass. All 16 LEDs run through **white, red, green, blue, yellow, dark**. Yellow repeats the hue used by the third rainbow column. The dark interval is deliberate.
3. A single white light visits logical pads **01–16**. Each phase lasts 1.024 seconds. The 22 phases repeat every 22.528 seconds. Read the large LCD number and the two-row position marker. Use the LCD end of the instrument as the starting edge when recording the observed position.
4. Tap a pad to hold its detected position in white. The LCD shows the index the scanner reported. Press and release gently to distinguish a wrong index from a wrong LED position. Compare pads 05 and 06 on each row with their neighbors, then check every position.
5. Turn **K1** slowly to step forward or backward through the fields and individual lights. Each nonzero encoder event takes one step and holds. Tap **FADER BANK** for an automatic restart. Tap **left arrow** alone to exit. Normal FX and DAW assignments return with fresh pickup. Panic, a reset or power cycling also clears the test.

The test consumes pad strikes, the encoders and four faders. It sends no test notes or color commands over MIDI. Existing notes still get their releases. Keys, wheels and pedal retain their normal functions, so release them before a silent test. To check track colors, exit the test, then hold KNOB BANK alone. Never tap a pad during that hold unless you intend to change track or mute.

## What to record

Use a fixed camera with the LCD and both rows in view. Reduce exposure until white and yellow are distinguishable. Keep exposure stable if possible. The automatic test uses the live image and records only readings. A local clip is also supported. Never publish images or identifiers as part of a source report.

| Test | Compare |
| --- | --- |
| White, red, green, blue, yellow | The same two dark positions on every field versus only one color. Record the row and position from the LCD end. |
| Dark | Look for a retained prior frame or a light that stays on. |
| Automatic chase | LCD number and marker versus the lit position. Record any consistent offset or skipped light. |
| Manual K1 hold | Check whether a slow, held phase works when the timed phase failed. |
| Tap to isolate | Compare the physical strike, detected number and illuminated pad. These are three separate observations. |
| Normal PATCH | Compare soft and firm strikes, hold two pads, then release them. Hold KNOB BANK alone for two seconds and release. |

A discrepancy between the LCD number and physical light narrows the investigation to the path after the logical color computation. A wrong detected number on a physical tap also warrants an input check. A dark field alone cannot identify a wiring fault. D1 does not change the board scanner, channel order, strip map, SPI speed or update protocol. The built-in 808 mapping has sound on pads 1–11 and five silent positions. The light test covers all 16 regardless of sound assignment.

## Optional camera comparison

Already in **PAD LIGHTS · AUTO**? Leave the keyboard untouched. Open [the local page](../pc/pad-camera.html) in desktop Chrome or Edge, or [bundle it with the D1 simulator](build.md#hands-free-pad-tests).

1. Frame both rows with the LCD on the left and the knobs above the keys. For a sideways view, select **Use camera** and rotate the view on screen first.
2. Select **Run automatic tests** and keep the page visible. It finds a fresh 2 × 8 grid on green, waits for white and a second color, then measures four cycles. Allow about two minutes with synchronization. Select eight passes for a longer run. A timing gap restarts the interrupted pass. Cancel or stop video at any time.
3. The tool saves one local JSON file with each phase, retry count, calibration method and optional simulation results. It never requests audio or MIDI. No image, camera identifier or keyboard setting is exported. Select **Stop video** to release the camera.
4. If the grid cannot be verified, leave AUTO running. Mark **01, 08, 16, 09** on the image. Start at the LCD end of the knob row, go across, down and back along the key row. Refine any marker by clicking near it. Run again to use these points once. A missing lamp should remain a measurable failure. Never assign positions by chase order.

The table displays pass one. Raw RGB readings cover all passes. Each step uses the strongest channel increase over that pad's dark reading. A candidate needs at least 24 levels and 68% of the strongest increase in that step. A position matches only when it is the sole candidate. The five color responses count brightness above dark. Hue warnings are separate and can reflect white balance or overexposure. An exclamation mark indicates disagreement between passes. The software does not read the LCD.

For a short check, set the count and choose **Watch sequence** after marking the corners. For a local MP4 or WebM, pause on a single light before the transition to white. If white is missing, pause at the first WHITE frame on the LCD and choose **White starts now**.

## Verification boundary

On one D1 Pro, six camera passes gave **96/96** unique position matches and **480/480** responses across white, red, green, blue and yellow. The operator saw uniform colors and matching LCD numbers. Thirteen blue readings triggered hue warnings. No position failed. These measurements came from the earlier camera workflow. The new unattended workflow has a separate synthetic test with missing and misrouted lights.

The D1 chase measures slow diagnostic output. It does not certify pad pressure, single-glow timing, fast shimmer, track colors, MIDI routing or power on RC3. Compare a soft and a hard strike at one position, check neighboring pads through a full breath, hold two pads across a hue change, then hold KNOB BANK alone. Release it and confirm the current background returns. Repeat after a cold start in the saved mode.

See [the build record](verification.md) for the exact identity, [build steps](build.md) and [the Pro recovery checklist](preflight.md). The normal OPEN updater verifies the device build. Never identify a candidate from the shared V01 label alone.
