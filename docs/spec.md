# Live FX Pro firmware specification

Revision 11 · RC6D preview · SMK-37 Pro · 28 December 2026

The instrument should be playable as soon as the engine is ready. A player should be able to change voices, shape the sound, see held notes and switch the sliders to a DAW without opening a menu. This document defines acceptance targets. [Verification](verification.md) records the evidence for each target.

See the [RC6D groovebox specification](groovebox.md) for screen geometry, persistence boundaries, memory measurements and proposed follow-up work. [Qualification](verification.md) separates offline results from the next physical trial.

## Pro panel labels

Use the printed names below when playing the Pro. RC6D uses the [printed controls](https://www.m-vave.com/images/productInfo/smk-37-pro-1.webp) in its LCD prompts. The left arrow means back or HOME and the right arrow confirms or saves. The physical KNOB BANK shortcut and its color change have been checked on a Pro. Other aliases follow the [factory panel drawing](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=1), the [scanner](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L202-L217) and [OPEN control names](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/Simulator.js#L916).

| Printed Pro control | Live FX action |
| --- | --- |
| KNOB BANK | Hold for help on PATCH, Quick or track FX. Release to return. |
| KNOB BANK + left arrow | On PATCH ON with step mode off, pin [PLAY, FX, PADS, SEQ and SAVE](play.md#keep-help-on-the-screen). Use K5 or → for the next page and ← to exit. |
| KNOB BANK + OCTAVE − / + | Transpose new pitched key strikes by a semitone. Hold both OCTAVE buttons with KNOB BANK to reset. |
| KNOB BANK + pads 1–8 / 9–16 | Select a track / toggle mute. Release KNOB BANK to play pads. |
| FADER BANK | Switch between FX and USB DAW controls on a performance page. |
| PATCH / KNOB BANK + PATCH | Return to the FM keyboard from STEPS, PRESETS or MIX, or toggle the layer on the playing screen / open the source selector. |
| Left arrow / right arrow | HOME / SAVE in OPEN. |
| PARA / EFFECTS | Open the sound editor / open Assigned, Shared and Delay. |
| NOTE REPEAT / KNOB BANK + NOTE REPEAT | Swap keys and pads / toggle explicit step GRID. |
| CHORD / KNOB BANK + CHORD | ENV / LFO. |
| GLOBE | MIX. Use K7 here to change pad lighting. |
| KNOB BANK + SEQ | Open advanced SEQ pages at MIDI TRK. Turn K5 within the group. Tap SEQ alone to return to PLAY. |

### Pad lighting

Tap **GLOBE** from PATCH. Turn **K7** on the mixer until the LCD shows the desired layout. The choice stops at either end of the list. Tap **GLOBE** again and tap **PATCH** to resume the performance layer. On PATCH, K7 moves within the active voice bank. Mixer pad presses can change mute and solo, so return to PATCH before playing the pads.

| K7 setting | Idle | Strike |
| --- | --- | --- |
| Split Rows (default) | Each row breathes in one hue. The second row is half a cycle out of phase and four hues ahead. | Single glow |
| Together | All 16 share one phase and hue. | Single glow |
| Rainbow Glow | Eight steady colors repeated across both rows. | Single glow |
| D1 Shimmer | Same rainbow. | Original dip and second glint, 256 ms release |

One breath lasts 4.8 s. The eight colors repeat every 38.4 s. The hue changes at black, with the other row lit in Split Rows. The logical 0–255 envelope is scaled to a maximum idle RGB component of 15. A hard hit can reach 48. A single glow holds its peak for 48 ms and settles to a held level by 240 ms. The struck hue stays fixed across a row color change. Release fades to the moving idle color over 288 ms. Pressure does not retrigger. The clock uses unsigned deltas across timer wrap.

The light follows the physical pad, even on a silent drum slot. KNOB BANK, step lights and navigation indicators take precedence over performance lights. RC5 keeps the [longer SPI1 reset](rgb-driver.md), LED order and routing from RC4. The integer idle curve has 695 ms of black per row each 4.8 s, with no simultaneous blackout in Split Rows.

**Performance controls.** All 16 physical positions must trigger the default 808 kit. The last five are alternate triggers for existing lanes, with distinct live MIDI numbers when supported by the kit. The LCD retains the last hit independently of the held key line. The [player’s guide](play.md#play-all-16-pads) lists the exact map. Remove the D1 and RC4 light tests, timer and temporary USB control. Reject old light messages without changing a profile.

**Transpose and guide.** Apply a session offset from −12 to +12 on PATCH ON only. It must leave the original release pitch, octave buttons without a modifier, sample slots and drum triggers intact. Clearing the offset, browsing help or leaving it must never commit a preference, send a program change or start the sequencer. Keep the panic chord available.

**Saving.** RC6D retains bits 3 and 4 of the first track byte in the existing CRC-protected panel record. No sector size or address changes. The existing delayed save runs after edits. Allow a few idle seconds, and remember that storage protection on an overlapping legacy sample bank can prevent saves. A D1 record opens as Split Rows. D1 ignores the panel preference record if a non-default RC3 or later layout set those bits. Select Split Rows and let it save before a downgrade if you want the old reader to accept that record. A firmware transfer can still replace content. Keep independent backups.

## The first screen

**P1 · Play on power-up.** Select the keyboard track, DX7 bank A slot 01, using the saved A01 timbre if present. Start on PATCH SELECT with local keys available, no demo playback, no forced wireless connection and no project chooser. No startup animation delays input. Do not silently restore the last project over the starting voice. Preserve saved projects, voice banks, routing preferences, calibration and sample data. An intentional local mute or unavailable source must have a visible explanation.

**P2 · One tap changes the panel.** With recording off, from STEPS, PRESETS, PARA, EFFECTS or MIX, a plain PATCH returns to the FM keyboard track, falling back to the first FM track. It must leave an all-non-FM project intact and offer source selection. On the playing view PATCH toggles a control layer. Releasing the button does not exit it. A second press restores the underlying controls. A different page exits the layer. The left arrow retains HOME outside the pinned help gesture and guide. KNOB BANK + PATCH opens OPEN's source selector. A key release always belongs to its original key and channel. The layer never sustains a note.

| Printed control | PATCH on | PATCH off on HOME |
| --- | --- | --- |
| K1–K4 | A–D on Banks, four assigned parameters on Sound | OPEN track controls |
| K5 | Select Banks or Sound, or turn the pinned guide | Page where applicable |
| K6 | Track | Track |
| K7 | Current bank slot | Preset |
| K8 | Master level 0–127 | Master |
| F1, F2, F3, F4 | Cutoff, drive, reverb send, delay send | Same effects |
| FADER BANK | Switch FX / DAW | Same switch |

Use the bank's current slot number as a starting point and apply the signed encoder steps, clamped to 1–32. Each bank owns 32 slots. Hold a note across a parameter edit and its release must still produce exactly one corresponding MIDI release. Program changes and mono/poly switches may reset the internal voice. A K1–4 program change must leave a physical key’s existing external note active through key-up, even if the program switch resets the local voice. A key and pad retriggering the same 808 pitch on one track must close the first external gate before sending the second attack when no other track or source shares that gate.

Octave changes and play/pause keep the latch. A quick recording tap enters SEQ. Selecting a non-FM track leaves PATCH. Holding the mixer overlay gives the faders to the mixer once the switch has settled.

**P3 · Readable status.** Show the active bank, slot, voice name, edits, slider mode, assignments and values. Display physical key names and recognize 26 chord shapes, including inversions. The PATCH line and STEPS footer use the same recognition rules as the PC editor. Use held keys for this view. The sustain pedal still belongs to the sound engine. Unknown chords keep their note list. On PATCH and Quick, show the track number, output channel, USB and BLE MIDI availability, route and recovery states, cumulative BLE attack count Q and FX or DAW mode. All three EFFECTS pages retain the held notes, last pad, volume, track and channel. Refresh both links with no panel activity. A ready output never certifies receipt by an app. Hold KNOB BANK to read the shortcut overlay. Releasing it restores the current view, including all held keys, without an extra button press. Preserve calibration and binding feedback. Keep physical play, SDK queue acceptance and failed attempts visible as separate counters on the Bluetooth screen. [Reading the BLE display](bluetooth.md) explains the limits.

## RC6D recording and level

**Volume.** Start each power cycle at 16/127. Map the logical level to the 10-bit panel value with nearest rounding. K8 must change only the master, including from HELP, editor subpages and DAW mode. FADER BANK followed by a K8 turn consumes the tap so it cannot also switch routing. Preserve the independent track level, sound bindings and original note-offs.

**Transport.** On the performance overview, SEQ, MIX, Quick and EFFECTS, commit a clean transport tap on release. Overlapping PLAY and REC starts a focused take in either order. The first edge must not arm a step or emit a stray Continue. Require PROJECT for this shortcut. Reset the recording cursor, arm once and send Start. Let OPEN own the countdown and tick timing. Temporarily enable count only when necessary and restore its previous value after the engine samples it. Avoid changing the undo checkpoint. Cancel with either button during the count. During an active take REC punches out, PLAY also pauses. Preserve the ← + PLAY panic and the PARA + REC name chord.

**Recorder setup.** Show LIVE or OFF in place of an unavailable length. A request to record there opens SOURCE. The player chooses PROJECT with K2. Never commit K1’s engine preview on a retry. If external clock is selected without a lock, direct a stopped live start to SYNC. Respect a deliberate MIDI selection for this session. Every boot starts on INT. Leave deliberate stopped STEP entry available without a clock. A transition from running or counting to stopped disarms recording, so a subsequent note cannot write to a stopped sequence by accident.

**Inputs.** A counted take filters new local attacks by focused track after retiring the previous note owner. Keep physical note-offs intact. This is a panel filter. Channel fan-out and external MIDI still use native engine rules. Ordinary REC retains multitrack keys and pads. NOTE REPEAT changes the focused part without ending the take. An idle REC on the playing overview starts live capture. From stopped SEQ it arms last-release step entry.

**Steps.** In ordinary SEQ, K5 selects PLAY, RHYTHM or SYNC. Hold KNOB BANK and tap SEQ for MIDI TRK, MIDI OUT, STEP and LOCKS. K5 stops at the boundaries of each group. Browsing preserves an active take. During a take, show STEP and LOCKS as read-only. In these two editors, enabling GRID must leave the page in place so pad selection cannot toggle a step. Prevent K7 from moving during a running take. K2 on the first page changes length for the displayed PROJECT track. Show pending length until the next wrap. Support one to four bars of 4/4. K3 chooses an FM voice, drum, sample or note according to source. Explicit GRID restores note editing on FM and drum toggling on the selected lane. Preserve all eleven kit bits, or eight sample bits, when highlighting the current part. GRID and normal pad performance must be distinguishable on the LCD.

**Page feedback.** Show each SEQ title at 2× directly above the four controls. A K5 page change temporarily borrows only the bar-range strip, with a centered 3× inverse title for 1.2 s. The transport, track, step contents and current controls remain visible. Refresh the timer on subsequent changes and restore the ranges without extra input. No delay loops or writes to user storage.

**Session start.** Use INT on every boot without discarding track roles, routing, projects or calibration. Ignore a previously stored MIDI clock flag. Changing the clock alone must never schedule a settings write. Explicitly choosing a clock input on SYNC selects MIDI for this session. Preserve the prior lost-clock and restart behavior.

**Saving and recall.** Block the project save screen while recording. Otherwise require a visible slot and an explicit write. A readable occupied destination always asks for replacement, including the remembered one after reboot. Abort on a storage read error. Changing destination, cursor or letter disarms the prompt. Preset browsing with edits retains the working copy. An explicit load and play can replace edits. Verify a save, cold start, cancelled replacement, recall and edit on all sixteen slots. After a successful save, the loop must be available even when playback prevented the last-slot preference from being flushed.

**Sample track.** Keep the factory T5 sample trigger map and the separate T8 drum kit. Explain the top eight triggers and the computer WAV workflow on the PADS help page. The sequencer records slot triggers and step velocity. The bank is global. Changing a project does not replace the bank.

See the [playing guide](play.md) for gestures and the [verification record](verification.md) for coverage.

## Effects and DAW

**P4 · Four physical faders.** F1 is a stereo low-pass filter and F2 is a parallel saturator on the internal synth mix, including its returns. Full cutoff and zero drive are bit-exact bypass. Smooth both controls. Process the synth before summing incoming USB and Bluetooth audio. F3 and F4 use the focused track's native reverb and delay sends (0–15). Preserve the shared FX settings. Never reinterpret a synth edit as an outgoing mixer CC.

**P5 · DAW switch.** On a performance page, tap FADER BANK to switch the four sliders to USB MIDI CC20–23 on the focused track's output channel. Use the existing USB and live-output gates. The switch itself sends nothing. A USB reconnect also requires a fresh fader baseline. A move in DAW mode changes no local sound and sends no BLE or DIN control. Returning to FX restores pickup. Each cold start defaults to FX. On the separate mixer surface OPEN's own banks remain available.

**P6 · Safe pickup.** Do not jump on first observation, when changing targets, or when returning from another mode. Acquire the saved value by matching or crossing it. Show the direction to the target. Re-arm on program, binding, bank, route, readiness or track changes. No sound edit may overwrite a temporary 808 level lock. Ignore invalid inputs. Calibration, panic, page switches and simultaneous navigation take priority.

## Advanced controls

**P7 · Manual assignments.** On Quick Edit or track FX, hold KNOB BANK and turn K1–4 to assign F1–4. Hold KNOB BANK + FADER BANK and turn K1–4 to assign those encoders. On PATCH, use the same modifiers and K1–4 on either page. The assignments affect the Sound page. PATCH uses the four FX fader slots and four Quick Edit knob slots. Rebinding alters assignments in RAM only. Keep the four bank selectors fixed.

**P8 · PC presets.** Accept a versioned profile with two pages of eight assignments. Validate all 16 before applying any. A chosen profile can be compiled as a startup default. The optional volatile map protocol runs only on the custom USB application. Writes require KNOB BANK + FADER BANK on an eligible surface. Do not contact a factory keyboard or loader with custom frames. There is no background polling or automatic storage write.

**P9 · Projects.** Preserve advanced OPEN pages behind their existing controls. Prefer all 128 independent factory voice fallbacks to demo arrangements. If code space is tight, replace demo projects with silent, playable starting points. Label the tradeoff. Never grow the image by borrowing space from VM, user data or recovery.

## MIDI reliability

**P9a · Preserve note ownership.** Keep USB, DIN and BLE delivery independent. Never replay a held note when its port becomes ready. A port that lost its connection must receive no orphan key release after reconnecting. Disconnecting a listen-only BLE peer leaves live notes on USB and DIN alone. After accepted input from BLE other than Active Sensing, keep the safety reset when that peer leaves. A full BLE queue can lose a timing tick without forcing sustained notes off. Preserve per-port recovery for note, controller, transport, offline and other errors. Test the positive-attack count, release count, blocked routes and queue pressure in the simulator. The board test must check actual BLE notifications separately.

## Release criteria

**P10 · Reproducible Pro build.** Verify every upstream source and SDK byte. Use the pinned Pro SDK, original linker, startup, package limits, SRAM placement and transport checks. Compile for the board and exercise the same logic in the browser simulator and host tests. Publish reviewed original code under MIT and identify the OPEN adapter and SDK terms separately. Exclude binaries, user data and machine identifiers from the public tree.

**P11 · Bench qualification.** Distinguish stock USB input evidence, simulator behavior, native link checks and running the candidate on the keyboard. Hardware qualification requires verified backups and recovery, an authorized Pro-only installation, a cold boot, one check per control, audio load and clipping checks, MIDI capture on the selected routes and a recovery rehearsal. Until then this is a development build. No updater is invoked by preparing or testing the source.
