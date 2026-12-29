# Live FX Pro firmware specification

Revision 13 · RC6E d92ccecf · SMK-37 Pro · 28 December 2026

A player can switch on, record the current part with one button, layer drums and samples, adjust effects and save a named arrangement. The [design](groovebox.md) sets the screen geometry, interaction priorities and memory budget. [Playing instructions](play.md) cover each gesture. [Qualification](verification.md) separates simulator results from physical acceptance.

## Pro panel labels

Use the [printed names](https://www.m-vave.com/images/productInfo/smk-37-pro-1.webp). The [panel adapter](../adapter/README.md) handles physical IDs before the upstream HOME translation. No knob controls page navigation.

| Physical control | Short action | Held or contextual action |
| --- | --- | --- |
| KNOB BANK | Open or close HELP in place | Show track colors while held |
| FADER BANK | Switch FX and DAW | MIX switches level groups. A hold on a mapping page can arm a USB profile. |
| ← / → | Wrap one view within the active group | Keep content, transport and edit focus intact |
| OCTAVE − / + | Octave in performance | Move 16 steps in SEQ or the tools cursor |
| ARP | Toggle arpeggiator | Hold for pattern editor |
| NOTE REPEAT | Switch between key and pad focus or leave GRID | Hold to toggle GRID with recording off |
| SCALE / CHORD | FM scaling / envelope | Arrows through related pages and LFO |
| GLOBE | MIX or confirm the labelled command | Only CHN, pad channel and SYNC are settings gestures |
| BT | Bluetooth settings | → opens HOST with explicit actions |
| PATCH | Return home to keyboard banks | → for SOUND |
| PARA | Quick voice parameters | Hold for deep editor |
| FX | Live effects | Tap tempo on DELAY |
| SEQ | Open PLAY | Hold for tools, starting on Undo |
| SEQ PLAY | Pause or resume | Hold for all off, stop and rewind |
| SEQ REC | Take, punch in, punch out or cancel count | Hold for one pass. A tap at rest on STEP opens step entry |

A 600 ms hold consumes the matching tap. Scrolling and browsing never imply a save, an engine change, a load or radio discovery. Arrow keys have no alternate command on a performance page. K8 stays available in HELP.

### Pad lighting

Tap **GLOBE** from PATCH. Turn **K7** on the mixer until the LCD shows the desired layout. The choice stops at either end of the list. Tap **PATCH** to resume the performance layer. On PATCH, K7 moves within the active voice bank. Mixer pad presses can change mute and solo, so return to PATCH before playing the pads.

| K7 setting | Idle | Strike |
| --- | --- | --- |
| Split Rows (default) | Each row breathes in one hue. The second row is half a cycle out of phase and four hues ahead. | Single glow |
| Together | All 16 share one phase and hue. | Single glow |
| Rainbow Glow | Eight steady colors repeated across both rows. | Single glow |
| D1 Shimmer | Same rainbow. | Original dip and second glint, 256 ms release |

One breath lasts 4.8 s. The eight colors repeat every 38.4 s. The hue changes at black, with the other row lit in Split Rows. The logical 0–255 envelope is scaled to a maximum idle RGB component of 15. A hard hit can reach 48. A single glow holds its peak for 48 ms and settles to a held level by 240 ms. The struck hue stays fixed across a row color change. Release fades to the moving idle color over 288 ms. Pressure does not retrigger. The clock uses unsigned deltas across timer wrap.

The light follows the physical pad, even on a silent drum slot. KNOB BANK, step lights and navigation indicators take precedence over performance lights. RC6E keeps the [longer SPI1 reset](rgb-driver.md), LED order and routing from RC4. The integer idle curve has 695 ms of black per row each 4.8 s, with no simultaneous blackout in Split Rows.

**Performance controls.** All 16 physical positions must trigger the default 808 kit. The last five are alternate triggers for existing lanes, with distinct live MIDI numbers when supported by the kit. The LCD retains the last hit independently of the held key line. The [player’s guide](play.md#play-all-16-pads) lists the exact map. Remove the D1 and RC4 light tests, timer and temporary USB control. Reject old light messages without changing a profile.

**Transpose and guide.** Only K5 on PATCH changes the −12 to +12 session offset. Apply it to new physical melodic keys even on other screens. Preserve each pending release pitch, octave behavior, drum and sample triggers. K5 and HELP never commit a preference, send a program change or start transport. Hold PLAY for panic.

**Saving.** RC6E retains bits 3 and 4 of the first track byte in the existing CRC-protected panel record. No sector size or address changes. The existing delayed save runs after edits. Allow a few idle seconds, and remember that storage protection on an overlapping legacy sample bank can prevent saves. A D1 record opens as Split Rows. D1 ignores the panel preference record if a non-default RC3 or later layout set those bits. Select Split Rows and let it save before a downgrade if you want the old reader to accept that record. A firmware transfer can still replace content. Keep independent backups.


## The first screen

**P1 · Play at power-up.** Open PATCH on T1 KEYS and A01, with any stored timbre for that slot. Start stopped on internal clock and volume 16/127, even after an older external-clock preference. Preserve the last slot hint. Loading a saved arrangement is explicit. New tracks start at 16 steps. Reading an existing project preserves its lengths.

**P2 · Physical order.** K1–K4 follow the four visible fields. On PATCH they select and browse banks A–D or the four SOUND assignments. K5 shifts semitones on PATCH. K6 selects the focused track outside a take. K7 moves within a bank or a pattern and selects pad lights on MIX. K8 sets master. Leave unavailable fields visibly inactive. On FM operators the pads select the operator or edit group. End capture before changing its owner.

**P3 · Legibility.** Use warm white, charcoal and amber, with red for recording and warnings. Label state with words and shapes. Keep track, focus, BPM, sync, volume and transport visible during performance. PATCH shows held pitches and a recognized chord. A separate line alternates between channel information and the last physical hit. Keep local USB and BLE eligibility distinct from end-to-end reception.

## RC6E recording and level

**Volume.** Start each power cycle at 16/127. Preserve the 10-bit panel conversion and gain smoothing. K8 remains master in FX, DAW, MIX and help. Volume never selects a page or a project.

**Transport.** REC from rest starts the current PROJECT track at 01. With the new-project default it counts four beats. RHYTHM K3 sets OFF or 1BAR. REC during playback joins in place. REC during an active live take ends recording without stopping playback. PLAY during a take ends the take and pauses. Either cancels a count. Only the stopped STEP page arms step entry. Presses and releases must pair across focus, transpose, route and clock changes.

**Inputs.** Each local take owns one part. Do not silently layer new attacks from the other local part. Finish the take on a focus change and prevent a K6 change while armed. Keep intentional remote MIDI paths separate. On a confirmed external stop, drain, disarm and allow ordinary performance without writing a step. An idle Stop must leave deliberate step entry intact.

**Steps.** SEQ opens PLAY. The arrow ring continues through RHYTHM, SYNC, MIDI TRK, MIDI OUT, LOCKS and STEP. After an arrow change use 3× type for 1.2 seconds, then a permanent 2× title. On the musical pages draw two rows of eight matching the physical pads. Render 01–64 as tiny upper-left addresses without leading zeroes inside cells. Reserve the center for the pitch, stacked drum initials or sample slots. Omit sound text for rests. Draw velocity, edit position, playback and chord or tie indicators separately. Show the complete selected stack above the grid on STEP.

**Editing.** K7 and OCTAVE move the cursor during stopped step entry without writing or abandoning the take. In GRID, PLAY pads toggle the selected lane and STEP or LOCKS pads select a step. Preserve other hits when toggling a lane. Support eleven drum voices on T8, eight sample slots on T5 and chord labels on melody. For a live start while on STEP, tap SEQ first.

**Clock and channels.** Stop, disarm and release held notes and sustain before applying a shortcut. GLOBE captures physical key IDs 0–15 as channels 1–16 and ID 16 as SYNC above PRE 1. Only those legends apply. Pad IDs 0–15 select pad channels. Capture attack and release regardless of release order. Set input and corresponding sequence output on the owner. Shared tracks show SHARED CH. Select the input port separately on SYNC. USB, BLE and DIN output toggles on MIDI TRK are independent global bits.

**Projects.** MIX is one GLOBE tap away. Left opens the library and right opens SAVE. K4 chooses a slot in both. K1/K2 edit the save name. On OPEN use K1 to choose USER or FACTORY. Preview the tempo and track activity without loading. Revalidate the destination and current revision before accepting replacement or discarding edits. Require a second GLOBE tap for either. Block access to the project writer while recording. Leave the user partition and commit protocol intact.

**Sources.** REC on LIVE or OFF directs the player to SOURCE. K2 changes role immediately after stopping. Switching to PROJECT can recall the project sound. K1 only previews a replacement engine until confirmed twice. Record sample triggers and velocity. Keep actual audio in the separate shared sample bank.

## Creating variations

- REC tap begins on release. The 600 ms hold arms a single track pass. The control task samples the SDK record position every poll. Positions 254 and 255 are outside active capture. On playback a falling position opens the take. The next wrap closes recording and preserves playback. Position follows the nearest-step quantizer. Count-in, clock loss and a manual stop use the existing transport guards.
- In PLAY with GRID and a kit or sampler, six visible lanes use one text primitive each. K3 scrolls vertically. A pad edits only the highlighted lane. The full stack remains available on STEP.
- DUP BAR checks the track role, destination and lock budget before length change. K2 selects a 16-step source. A second confirmation appends the copy and replaces dormant cells there. One length checkpoint covers the copy.
- K3 right on SAVE searches while stopped, skips the active slot and accepts only a positive EMPTY result. Confirm rechecks the target. Manual K4 selection and K3 left explicitly leave Save As.
- SCENES is between SOURCE and OPEN. Eight RAM slots remember the mute and solo flags. GLOBE stores and a second confirmation replaces. During playback the pending slot applies when the SDK record position rolls into the next 16-step group. This anticipates the downbeat by up to half a step. The panel calls the standard mix toggles in sequence, so timing and audible transitions require a physical check. Stop cancels pending recall. Successful project loads and imports clear the scene bank.

## Effects and DAW

**P4 · Four physical faders.** F1 is a stereo low-pass filter and F2 is a parallel saturator on the internal synth mix, including its returns. Full cutoff and zero drive are bit-exact bypass. Smooth both controls. Process the synth before summing incoming USB and Bluetooth audio. F3 and F4 use the focused track's native reverb and delay sends (0–15). Preserve the shared FX settings. Never reinterpret a synth edit as an outgoing mixer CC.

**P5 · DAW switch.** On a performance page, tap FADER BANK to switch the four sliders to USB MIDI CC20–23 on the focused track's output channel. Use the existing USB and live-output gates. The switch itself sends nothing. A USB reconnect also requires a fresh fader baseline. A move in DAW mode changes no local sound and sends no BLE or DIN control. Returning to FX restores pickup. Each cold start defaults to FX. On the separate mixer surface OPEN's own banks remain available.

**P6 · Safe pickup.** Do not jump on first observation, when changing targets, or when returning from another mode. Acquire the saved value by matching or crossing it. Show the direction to the target. Re-arm on program, binding, bank, route, readiness or track changes. No sound edit may overwrite a temporary 808 level lock. Ignore invalid inputs. Calibration, panic, page switches and simultaneous navigation take priority.

## Advanced controls

**P7 · Manual assignments.** Use FX pages 4–7 in the order PATCH faders, SOUND knobs, PARA faders and FX knobs. Each page assigns four destinations using K1–K4. Keep bank selection fixed, update assignments only in RAM and reset pickup after rebinding. PATCH uses the four FX fader slots and four Quick knob slots.

**P8 · PC presets.** Accept a versioned profile with two pages of eight assignments. Validate the entire map before applying it. A selected profile can be compiled as a startup default. The optional volatile map protocol runs only on the custom USB application. Writes require FADER BANK alone on a mapping page with help closed. Never send custom frames to a factory keyboard or loader. Keep automatic polling and flash writes out of this protocol.

**P9 · Projects.** Preserve 128 FM programs. Replace demo arrangements with empty playable starters. Keep the existing VM, user data and recovery boundaries.

## MIDI reliability

**P9a · Preserve note ownership.** Keep USB, DIN and BLE delivery independent. Never replay a held note when its port becomes ready. A port that lost its connection must receive no orphan key release after reconnecting. Disconnecting a listen-only BLE peer leaves live notes on USB and DIN alone. After accepted input from BLE other than Active Sensing, keep the safety reset when that peer leaves. A full BLE queue can lose a timing tick without forcing sustained notes off. Preserve per-port recovery for note, controller, transport, offline and other errors. Test the positive-attack count, release count, blocked routes and queue pressure in the simulator. The board test must check actual BLE notifications separately.

## Release criteria

**P10 · Reproducible Pro build.** Verify every upstream source and SDK byte. Use the pinned Pro SDK, original linker, startup, package limits, SRAM placement and transport checks. Compile for the board and exercise the same logic in the browser simulator and host tests. Publish reviewed original code under MIT and identify the OPEN adapter and SDK terms separately. Exclude binaries, user data and machine identifiers from the public tree.

**P11 · Bench qualification.** Distinguish stock USB input evidence, simulator behavior, native link checks and running the candidate on the keyboard. Hardware qualification requires verified backups and recovery, an authorized Pro-only installation, a cold boot, one check per control, audio load and clipping checks, MIDI capture on the selected routes and a recovery rehearsal. Until then this is a development build. No updater is invoked by preparing or testing the source.
