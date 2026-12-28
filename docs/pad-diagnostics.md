# Pro pad diagnostics · D1

D1 is a test build for the SMK-37 Pro. It boots into the RC2 performance layout and keeps velocity-sensitive shimmer, held glow, the short release fade and track and mute overlays. A test runs only when requested. It lives in RAM and makes no pad assignments. No camera, phone or app is required.

## Run a test

1. Start on **PATCH ON** with step mode off. Release the pads. Hold **KNOB BANK**, tap the **left arrow**, then release both. Press the modifier first. D1 shows **PAD LIGHTS** on the LCD.
2. Watch one complete pass. All 16 LEDs run through **white, red, green, blue, yellow, dark**. Yellow repeats the hue used by the third rainbow column. The dark interval is deliberate.
3. A single white light visits logical pads **01–16**. Each phase lasts 1.024 seconds. The 22 phases repeat every 22.528 seconds. Read the large LCD number and the two-row position marker. Use the LCD end of the instrument as the starting edge when recording the observed position.
4. Tap a pad to hold its detected position in white. The LCD shows the index the scanner reported. Press and release gently to distinguish a wrong index from a wrong LED position. Test the third column in both rows and compare its neighbors.
5. Turn **K1** slowly to step forward or backward through the fields and individual lights. Each nonzero encoder event takes one step and holds. Tap **FADER BANK** for an automatic restart. Tap **left arrow** alone to exit. Normal FX and DAW assignments return with fresh pickup. Panic, a reset or power cycling also clears the test.

The test consumes pad strikes, the encoders and four faders. It sends no test notes or color commands over MIDI. Existing notes still get their releases. Keys, wheels and pedal retain their normal functions, so release them before a silent test. To check track colors, exit the test, then hold KNOB BANK alone. Never tap a pad during that hold unless you intend to change track or mute.

## What to record

Use a fixed camera with the LCD and both rows in view. Reduce exposure until white and yellow are distinguishable. Keep exposure stable if possible. Capture two complete passes, then try the isolated positions. A recording kept locally is enough. Never publish images or identifiers as part of a source report.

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

Open [pad-camera.html](../pc/pad-camera.html) as a local file in desktop Chrome or Edge. It starts with the camera off. Select **Use camera** for a laptop webcam or a video source already listed by Windows. The page also accepts a local MP4 or WebM clip. It has no network connection, microphone, recording or MIDI interface.

1. Frame the LCD and the entire pad grid. A fixed side view works. Choose **Rotate view 90°** before calibration if useful. Keep the camera and keyboard securely supported and do not move them during a pass. Avoid clipping the white lights.
2. Enter the test and tap one pad to hold it. Click the four corner centers in order. **01** is by the knobs at the LCD end. **08** is the far end of that row. **16** is the far end of the row by the keys. **09** is the LCD end of the key row. This is the measurement convention to compare with the device. Rotation, perspective and mirroring are handled by the four clicks. Check that the 16 markers land on the pad centers. Click near a marker to refine it.
3. The live camera defaults to two passes. Choose **Save readings on completion** to download the results locally. Click **Watch sequence**, wait one second, then tap **FADER BANK** on the keyboard. Leave the page visible for 46 seconds. No further input is needed. A saved clip starts at the selected playback time and defaults to one pass.
4. The page looks for a white rise and a second colored field. If white itself is missing, use **White starts now** at the same time as FADER BANK or on the first WHITE frame of a paused clip. Double-check the LCD throughout. The software does not read the LCD or infer which physical pad you struck.
5. The table shows the first pass, the lit position or positions for each request and the field signals above dark. Low contrast is marked **Unclear**. An asterisk warns of a hue mismatch and an exclamation mark of different observations between passes. The export contains the RGB readings for every phase and both passes if selected. It contains no images, microphone data or device IDs. Select **Stop video** to release the camera.

The numbers are estimates. Exposure, ambient light, an obstructing hand, missed frames or a late display update can affect them. Use a manual K1 hold to check individual positions. A synthetic video test covers a rotated oblique view, two missing lamps, a displaced light and a difference between passes. A real instrument still requires observation.

## Verification boundary

D1 is an offline-verified diagnostic candidate. The original lighting issue and the hardware timing remain open. See [the build record](verification.md) for the exact identity, [build steps](build.md) and [the Pro recovery checklist](preflight.md). The simulator exercises the shared control and LCD logic, not the physical LED bus. The normal OPEN updater verifies the device build. Never identify a candidate from the shared V01 label alone.
