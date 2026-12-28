# Live FX RC5 · Player’s guide

**SMK-37 Pro** · [Quick start](../README.md) · [Control profiles](profiles.md) · [Install and recover](preflight.md)

## Play the first sound

Start at low volume. Look for **PATCH SELECT** and **PATCH ON**, then play a key. The keyboard starts on A01 with the current A01 voice. The factory fallback is PIANO 1. PATCH stays on when you let go. Tap PATCH once to leave the layer, then once to bring it back. You can play without a computer.

**Seeing PRESETS or the sequencer?** Tap **PATCH** alone once. From PRESETS, STEPS or MIX, this returns to the FM keyboard track and leaves step entry without loading a highlighted preset or starting playback. In the playing view, PATCH toggles the latch. A plain **←** handles normal navigation outside the guide. It can take you to PRESETS. Hold **KNOB BANK** first for a shortcut.

If the keyboard track is no longer FM, PATCH picks the first available FM track. If the project has none, the LCD asks you to use **KNOB BANK + PATCH** to choose a source. The return shortcut does not overwrite your project. Leave an active editor or save dialog first. While the transport or external clock is active, timing information can replace the idle heading.

![PATCH ON, held keys with a drum hit and the momentary KNOB BANK overlay](images/patch.png)

These are RC5 simulator frames. The USB and BLE indicators describe the virtual session in these pictures. On the Pro, check the [link display](bluetooth.md) and the receiving device independently.

## Read notes and chords

Hold C, E and G together. **C C4 E4 G4** means a C major chord followed by its three keys in octave 4. Move the lowest C above the G to see **C/E**. A slash followed by a pitch names the bass. The screen uses sharps and uppercase names such as **MIN**, **MAJ7** and **MIN7B5**. The editor uses mixed case for the same chords.

The display follows physically held pitched keys, including on the STEPS footer. Releasing a key removes it from the list even when the pedal sustains its sound. Drum hits have a separate line on PATCH. If a long note list ends in **+**, more notes are down.

There are 26 exact shapes. They cover major, minor, diminished, augmented, sus2, sus4, 6, minor 6, 7, major 7, minor 7, minor-major 7, half-diminished, diminished 7, 7sus4, 7 flat 5, 7 sharp 5, add9, minor add9, 9, major 9, minor 9, 7 flat 9, 7 sharp 9, 6/9 and minor 6/9. Duplicate octaves count once for recognition. Ambiguous shapes favor a root in the bass, so C–E–G–A reads C6 and A–C–E–G reads A minor 7. Unrecognized combinations show the notes alone.

## Keep help on the screen

1. With **PATCH ON** and step mode off, hold **KNOB BANK**. The first help screen and track colors stay up while you hold it.
2. Keep holding it, tap **←**, then let go of both buttons. **1/3 PLAY** stays open. Keys and pads still play.
3. Tap **→** for **2/3 FX**, again for **3/3 PADS**, and again to start over. Tap **←** by itself to leave. Other navigation or edits can also close the guide.

![Three pinned pages showing PLAY, FX and PADS](images/guide.png)

The **SEMI** value in this example is −02. A fresh start shows 00. In the guide, the arrows navigate help. Exit first if you need their ordinary HOME and SAVE actions.

## Shape the sound

| Control on PATCH | OPEN Live default | Playing tip |
| --- | --- | --- |
| K1–4 | Select and browse banks A, B, C and D | Each bank contains 32 programs. The LCD shows the active slot and name. |
| K5 | FM algorithm | Changes how the operators interact. A small turn can make a large change. |
| K6 | Feedback | Adds edge to the selected voice. |
| K7 | Mono or poly | Use poly for chords and mono for single lines. |
| K8 | Track level | Watch the patch level when switching programs. |
| F1 | Cutoff | Start at the top, then pull down to darken the sound. |
| F2 | Drive | Start at zero and bring it up slightly. |
| F3 | Reverb send | Sets how much of the selected track reaches reverb. |
| F4 | Delay send | Sets the selected track’s echo send. |

**Pickup.** When a slider points to a different value from its target, follow the direction on the display. Meet or cross the target to take control. This protects the sound after switching a program, changing an assignment or leaving DAW mode. The cutoff and drive process the internal stereo synth mix. The two sends address the focused track.

**DAW.** Tap **FADER BANK** on a performance page to send USB CC20, CC21, CC22 and CC23 on the track’s output channel. Move each slider to give your DAW a value. USB live output must be enabled. Tap again to return to FX. On the mixer, the same button selects mixer banks.

**Bind a slider.** On PATCH, hold **KNOB BANK** first and turn **K5**, **K6**, **K7** or **K8** to choose a new target for **F1**, **F2**, **F3** or **F4** respectively. Release the button before editing. To change the matching knob instead, also hold **FADER BANK** while turning. On PARA Quick and track FX, do this with K1–4. Assignments last until restart. The [editor](profiles.md) helps design and export a startup profile.

## Change key by a semitone

On **PATCH ON**, hold **KNOB BANK** first and tap **OCTAVE −** or **OCTAVE +**. Watch **SEMI** step between −12 and +12. To return to zero, hold **KNOB BANK** and press **both OCTAVE buttons together**, then release. With no modifier the octave buttons keep their normal function.

The change applies to new pitched key strikes. A key held through a change releases at its original pitch. Drum pads, drum keys and sample triggers retain their mapping. Leaving PATCH bypasses this offset and returning restores it. Restarting clears it. This is separate from editing a voice’s stored transpose.

## Play all 16 pads

Count from the LCD end of **each** row. On the 808 kit, each pad has its own live MIDI number. The display remembers the physical pad, MIDI number and velocity of the latest hit while the key line shows held notes and recognized chords.

| Near knobs | Sound | MIDI | Near keys | Sound | MIDI |
| --- | --- | ---: | --- | --- | ---: |
| 01 | Kick | 36 | 09 | Cymbal | 49 |
| 02 | Snare | 38 | 10 | Open hat | 46 |
| 03 | Low tom | 41 | 11 | Closed hat | 42 |
| 04 | Mid tom | 45 | 12 | Alternate kick | 35 |
| 05 | High tom | 48 | 13 | Alternate snare | 40 |
| 06 | Rim | 37 | 14 | Alternate low tom | 43 |
| 07 | Clap | 39 | 15 | Alternate cymbal | 51 |
| 08 | Bell | 56 | 16 | Alternate closed hat | 44 |

The 808 engine has **11 sounds**. Pads 12–16 give you five extra places to play existing voices. In the default kit they share voices with 01, 02, 03, 09 and 11. A different kit mapping can fall back to the original note. The sequencer records the underlying drum lane, so an alternate trigger may play back on its original MIDI number. Samples, pitched pads and steps keep their own layouts.

Tap **GLOBE**, turn **K6** on the mixer, then tap **GLOBE** again and return to **PATCH**. Choose **Split Rows** for two moving hues, **Together** for a shared breath, **Rainbow Glow** for steady colors with a single glow or **D1 Shimmer** for a second glint. Allow a few idle seconds for the lighting preference to save. The D1 name refers to the shimmer effect. RC5 removes the light test pages.

## Useful shortcuts

Hold the first button before tapping the next control.

| Gesture | Result |
| --- | --- |
| KNOB BANK + pads 01–08 | Select a track. |
| KNOB BANK + pads 09–16 | Toggle track mutes. Release KNOB BANK to play again. |
| KNOB BANK + PATCH | Choose the sound source. |
| PARA or FX | Quick Edit or effects. |
| NOTE REPEAT or KNOB BANK + NOTE REPEAT | Pad focus or step mode. |
| CHORD or KNOB BANK + CHORD | Envelope or LFO. |
| KNOB BANK + SEQ | Open the track’s MIDI controls. |
| BT | Check Bluetooth status. |
| ← + SEQ PLAY | Panic if a note is stuck. |

If pads show track colors, release **KNOB BANK**. If pads edit steps, leave step mode. If sliders move in the DAW while local FX stay still, tap **FADER BANK** on PATCH and pick up the targets again. If a track is silent, check its mute, level, source and routing before changing a profile.
