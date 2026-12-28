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

## Verification boundary

D1 is an offline-verified diagnostic candidate. The original lighting issue and the hardware timing remain open. See [the build record](verification.md) for the exact identity, [build steps](build.md) and [the Pro recovery checklist](preflight.md). The simulator exercises the shared control and LCD logic, not the physical LED bus. The normal OPEN updater verifies the device build. Never identify a candidate from the shared V01 label alone.
