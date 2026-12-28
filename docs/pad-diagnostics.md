# Pro pad diagnostics · RC4 and D1

RC4 retains the D1 field and pad chase as an opt-in test. Everyday play starts with [Split Rows](spec.md#pad-lighting) on a fresh panel. The diagnostic display temporarily takes over every LED. It lives in RAM, makes no pad assignments and leaves the saved layout alone. No camera, phone or app is required.

## Full auto

**Use the [RC4 USB bench](build.md#hands-free-pad-tests) after installation.** Tests start from the PC only. The keyboard boots into the normal playable PATCH view. The camera-only page below does not need a connection.

1. With the updater closed, use one RC4 Pro over USB. Leave it on **PATCH ON** with step mode off, all controls released and playback stopped. Keep monitoring volume low.
2. Frame both rows with the LCD on the left and the knobs above the keys in the preview. If the laptop is sideways, use **Preview** and **Rotate view** before the run. The camera starts off. A changed pose calls for fresh calibration.
3. Choose **Run full check**. Allow camera and MIDI/SysEx in your browser if prompted. The bench reads the OPEN identity and requires the exact RC4 build. Keep the page in front and the computer awake. After the countdown leave both devices still. No button presses or pad strikes are required.
4. Allow about 3½ minutes. At the end, check the page for a review flag, the exit acknowledgment and the numeric JSON report. Save another copy if your browser blocks automatic downloads. The bench releases the camera and both MIDI ports.

| Stage | What the keyboard and camera do |
| --- | --- |
| Color and chase | Detect the grid on green and lock to white. Measure four D1 passes, 64 positions and 320 color responses. The embedded simulator separately checks 144 virtual strikes, 16 pairs, 16 bank windows and 16 holds. |
| Bit shift | Alternate the two blue levels on each row. Check eight timed windows for light in the dark row or a weak or nonblue response. See the [bit pattern and wire order](rgb-driver.md#why-these-four-blue-patterns). |
| Single glow | Use the production glow curve with a known blue hue at velocities 24 and 120, once each per position. Check location, spill, return to dark and the difference in peak energy. Light probes are silent. |
| KNOB BANK | Render the real track and mute overlay. Check the brightest upper position against the selected track and look for unstable positions across both rows. |
| Split Rows | Run the actual idle function from a known phase for 38.4 s. Compare each position to both row medians. Check the whole cycle, including edge crossings. |
| Exit | Stop temporary control and compare the reported layout and selected track with the starting values. The previous play layout resumes. |

The browser saves numeric readings and test metadata locally. It does not record video, request a microphone, send notes, write a preset or start an update. The separate **Stop check** action requests exit. The keyboard's **←** can exit independently. An interrupted USB session expires after 180 s in the chase or 50 s in each later stage, measured from entry into that stage. If you see unexplained flashes, stop the test.

The glow scorer records leading frames still showing the previous solid blue row. It excludes only that pattern during the first 140 ms of the first probe. A single bright neighbor still counts. A missing or re-enumerated USB port stops the run, even if the same port name returns.

A review flag needs interpretation. Saturated highlights can hide the difference between strikes. Glare, camera motion, uneven viewing angles or an automatic exposure change can mimic a fault. A bad grid, uncertain timing, inadequate contrast or a missing exit acknowledgment cannot produce a clean result. For a steep angle, use Preview to mark the four pad centers **01, 08, 16, 09** before arming another run. The bench never infers missing physical positions from the expected chase.

The test drives the actual light path while leaving the mechanical contacts alone. It cannot certify pressure, the physical KNOB BANK switch, sound or MIDI input. Test those separately once the optical run has finished and the camera can move.

## Manual test

1. Start on **PATCH ON** with step mode off. Release the pads. Hold **KNOB BANK**, tap the **left arrow**, then release both. Press the modifier first. The screen shows **PAD LIGHTS** on the LCD.
2. Watch one complete pass. All 16 LEDs run through **white, red, green, blue, yellow, dark**. Yellow repeats the hue used by the third rainbow column. The dark interval is deliberate.
3. A single white light visits logical pads **01–16**. Each phase lasts 1.024 seconds. The 22 phases repeat every 22.528 seconds. Read the large LCD number and the two-row position marker. Use the LCD end of the instrument as the starting edge when recording the observed position.
4. Tap a pad to hold its detected position in white. The LCD shows the index the scanner reported. Press and release gently to distinguish a wrong index from a wrong LED position. Compare pads 05 and 06 on each row with their neighbors, then check every position.
5. Turn **K1** slowly to step forward or backward through the fields and individual lights. Each nonzero encoder event takes one step and holds. Tap **FADER BANK** for an automatic restart. Tap **left arrow** alone to exit. Normal FX and DAW assignments return with fresh pickup. Panic, a reset or power cycling also clears the test.
6. For the new manual **BIT SHIFT** test, tap **→** inside PAD LIGHTS. The LCD shows TOP 14, TOP 15, LOW 14 and LOW 15 in turn. Use **K1** to step and hold, **→** to restart the blue pattern, **FADER BANK** for the classic chase or **←** to exit.

The manual test consumes pad strikes, the encoders and four faders. It sends no test notes or color commands over MIDI. Existing notes still get their releases. Keys, wheels and pedal retain their normal functions, so release them before a silent test. To check track colors, exit the test, then hold KNOB BANK alone. Never tap a pad during that hold unless you intend to change track or mute.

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

For a camera-only blue check, finish a clean chase first. Use **→** on the RC4 Pro, then **Check blue rows** in the blue-test panel. The page uses the existing camera grid and dark reference. The standalone page never sends USB commands. Use Full auto when the rig must stay still.

For a short check, set the count and choose **Watch sequence** after marking the corners. For a local MP4 or WebM, pause on a single light before the transition to white. If white is missing, pause at the first WHITE frame on the LCD and choose **White starts now**.

## Verification boundary

On one D1 Pro, six camera passes gave **96/96** unique position matches and **480/480** responses across white, red, green, blue and yellow. The operator saw uniform colors and matching LCD numbers. Thirteen blue readings triggered hue warnings. No position failed. These measurements came from the earlier camera workflow. The new unattended workflow has a separate synthetic test with missing and misrouted lights.

On an RC3 Pro, four automated passes matched **64/64** positions and **320/320** responses before normal play showed intermittent edge colors. A private replay of numeric Split Rows readings flagged 01, 08 and 09. The test pages and public tree contain no private recordings. This establishes an RC3 baseline only.

The D1 chase measures slow diagnostic output. It does not certify pad pressure, single-glow timing, fast shimmer, track colors, MIDI routing or power on RC4. Compare a soft and a hard strike at one position, check neighboring pads through a full breath, hold two pads across a hue change, then hold KNOB BANK alone. Release it and confirm the current background returns. Repeat after a cold start in the saved mode.

See [the build record](verification.md) for the exact identity, [build steps](build.md) and [the Pro recovery checklist](preflight.md). The normal OPEN updater verifies the device build. Never identify a candidate from the shared V01 label alone.
