# Live FX RC6E · Playing the SMK-37 Pro

**Pro candidate `d92ccecf`** · This guide matches the redesigned panel. All 57 views below come from the compiled simulator. Physical qualification is pending. See [verification](verification.md) for what has run.

## Record your first loop

1. **Play a key.** A new project starts on PATCH, T1 KEYS, A01 piano, 120 BPM and internal clock. Start with low speaker gain. Turn **K8** gradually and watch VOL at the top. Use the audio output for headphones or speakers. The MIDI OUT jack carries data.
2. **Tap SEQ REC** once. Leave the other transport button alone. Wait for 4, 3, 2, 1. Play when the red REC mark arrives on 01. A new pattern is 16 steps long.
3. **Tap SEQ REC again** to finish. Your loop keeps playing. Missed the first beat? Hold **SEQ PLAY** to stop and rewind. Hold **SEQ** to find Undo.
4. **Tap NOTE REPEAT** for T8 PADS. Hit the upper left pad for kick, the next for snare. Tap **SEQ REC** to overdub the kit on the running loop. Tap it again to finish. The keys and kit each keep their own track.
5. **Turn K6 left three clicks** from T8 to T5 PADS. Try the upper row for samples. Record a pass the same way. To get back to the keyboard sound, tap **PATCH**.
6. **Save a copy.** End the take and stop. Tap **GLOBE**, then **→** once for SAVE. Turn **K4** to an empty slot. Tap **GLOBE** and look for SAVED with the slot number.

![A fresh project, three held keys and the Sound page one arrow away](images/rc6-ready.png)

![A four-beat count, the last beat and the start of recording at step 01](images/rc6-count-in.png)

**Try it in Loop Studio.** The offline panel is silent. Press **1–8** for eight white keys, **Q W E R T Y U I** for the upper pads, **A S D F G H J K** for the lower pads, **0** for REC and **Space** for PLAY. Click the physical controls or drag a knob up and down. Its minus and plus buttons give single clicks. Press **B** for HELP. The LCD runs the firmware simulation.

## Build a variation

**Hold SEQ REC** for one pass. From rest, follow the count if enabled. While playing, wait for **ARM** to change to **REC** at step 01. Recording ends at the next wrap of this track and the loop keeps playing. Tap REC again to finish early. A short tap starts ordinary continuous recording when you release it. End the take before changing length.

**Duplicate a bar.** Stop, hold SEQ and release. Turn K1 one click right from UNDO/REDO to **DUP BAR**. K2 selects the source bar. Read **APPEND BAR** and the destination, then tap GLOBE twice. The current track grows by 16 steps, to a maximum of 64. Chords, layers and parameter locks travel with the bar. This replaces any old hidden steps in the destination. Turn K1 one click left and tap GLOBE to undo immediately.

**Save As.** Stop and tap GLOBE from PATCH. Tap → for SAVE. Turn K3 right to find an empty slot other than the original. Check **FREE** and the slot number. Adjust the name with K1 and K2, then tap GLOBE. K3 left returns to the current slot. K4 switches to manual selection, which can replace an occupied slot after confirmation. A blocked search cannot write. Sample audio is still shared.

![One loop on T8, duplicating bar 1 into bar 2 and a free Save As destination](images/rc6-create.png)

## Read the grid

The two rows mirror the sixteen pads. Start beside the LCD on each row. Steps **01–08** sit by the knobs, **09–16** by the keys. Each tiny number in the top left is an address. The large text in the middle tells you what plays.

![An empty bar, a keyboard part and a drum part with several hits at once](images/rc6-sequencer.png)

- **On keys** the center shows pitch and octave. A small **+** marks a chord. **T** marks a tie when there is no chord symbol. Open STEP to read the chord name.
- **On drums** the letters show the parts. **BD** is kick, **SD** snare and **CH** closed hat. A suffix such as **+2** means two more parts share the step. The STEP heading spells out the whole stack.
- **On samples** S1–S8 identify slots. Several slots can fire together.
- The **short line below the notes** shows velocity. The **outline** marks the edit position. A moving line above the squares marks playback. On drum and sample tracks, amber identifies the selected part. Other active parts stay visible.
- **K7** moves the cursor in SEQ. **OCTAVE − / +** moves by 16 steps within a longer pattern. The little corner addresses follow the current bar.

![The same panel reads as pitches on T1, stacked drums on T8 and sample slots on T5](images/rc6-layers.png)

## Choose a way to record

| What you want | Starting point | Action |
| --- | --- | --- |
| Start on the first beat | Stopped on PATCH or SEQ PLAY | Tap REC. Count-in follows the project setting. |
| Record one pass | Stopped or playing | Hold REC. It ends automatically after this track loops. |
| Join an existing loop | Playing | Tap REC. The current part starts recording in place. |
| Finish without stopping | Recording | Tap REC again. |
| Finish and pause | Recording live | Tap PLAY. |
| Call off the count | Counting | Tap REC or PLAY. |
| Resume or pause | Outside a take | Tap PLAY. |
| Silence and rewind | Including a stuck note | Hold PLAY for 0.6 seconds. |
| Enter one event at a time | Stopped | Tap SEQ, then ← to STEP, then REC. |
| Punch steps with pads | End REC first | Hold NOTE REPEAT for GRID. Hold again to leave. |

**PLAY and REC** here mean the printed **SEQ PLAY** and **SEQ REC** transport buttons. Each works on its own. The separate **SEQ** button only opens the sequencer. A hold takes about 0.6 seconds. Release the button after the longer action appears.

A panel take records the **focused part**. Check T1 KEYS, T8 PADS or T5 PADS at the top before tapping REC. K6 stays locked during a take. Finish the pass before switching parts. A focus switch ends the take or cancels an active count. Tap SEQ to return to PLAY if you were editing steps.

## Read the controls

**← and → below the display** move one page within the current group, wrapping at both ends. The title briefly grows on SEQ changes. A short message at the bottom confirms an action or says why it is blocked. K1–K4 follow the four labels in order. A blank label means there is no setting there.

![Large page names briefly appear while moving from PLAY through RHYTHM, SYNC and MIDI TRK](images/rc6-titles.png)

| Control | Purpose |
| --- | --- |
| PATCH | Return to keyboard banks. Tap → for SOUND. |
| K1–K4 | On PATCH choose and browse FM banks A–D, 32 programs each. On SOUND edit the four assigned parameters. |
| K5 | On PATCH adjust semitones for new melodic key presses. Turn back to SEMI 00 to reset. |
| K6 | Change the focused track. Choose KEYS or PADS first with NOTE REPEAT. |
| K7 | Choose a voice or part in performance, move the cursor in SEQ or change pad lighting in MIX. |
| K8 | Set master volume, including with help open. Power-on level is 016. |
| OCTAVE − / + | Transpose in performance. In SEQ move a bar at a time. |
| KNOB BANK | Tap for help. Hold for the track colors and release to restore the previous lights. |
| FADER BANK | Switch FX and DAW on a performance page. In MIX choose T1–4 or T5–8. |
| SEQ | Open PLAY. Hold for tools. |
| NOTE REPEAT | Switch between keys and pads. Hold for GRID. |
| GLOBE | Open MIX or accept the decision printed on the screen. |
| FX | Open live effects. Tap to set tempo on DELAY. |
| PARA | Open the current sound controls. Hold for the full editor. |
| SCALE / CHORD | On FM, open scaling or the envelope and LFO pages. |
| ARP | Toggle the arpeggiator. Hold to edit its pattern. |
| BT | Open Bluetooth settings. → opens host controls. |

### Length, meter and count

Tap **SEQ** to land on **PLAY**. Turn **K2** for this track's length, **K3** for an FM program, drum part or sample slot and **K4** for tempo on INT. K1 changes the track level. Switch off GRID first to browse FM voices. **K6** changes tracks. The name above the grid tells you which sound you are editing.

![Performance controls, swing and count, then the current clock and its physical key](images/rc6-simple.png)

There are four sixteenth-note cells to a beat, four beats to a bar. Choose **16, 32, 48 or 64** for one to four bars per track. Meter is fixed at **4/4**. Tracks of different lengths loop together. **NEXT LENGTH** means the change is pending. Shortening hides later steps until you extend the loop again. Previously saved projects keep their lengths.

Tap **→** from PLAY for **RHYTHM**. K1 adjusts swing, K2 the click, K3 the count and K4 the length. Choose **1BAR** for four beats before a stopped take or **OFF** to begin immediately. Overdubbing a running loop always joins in place.

### All seven SEQ pages

| SEQ page | K1 | K2 | K3 | K4 |
| --- | --- | --- | --- | --- |
| 1 PLAY | Track level | Length | Voice, drum, slot or GRID pitch | BPM |
| 2 RHYTHM | Swing | Click | Count | Length |
| 3 SYNC | Clock input | BPM | Length | — |
| 4 MIDI TRK | Track routing | USB | BLE | DIN |
| 5 MIDI OUT | Sequence out | Played notes out | — | — |
| 6 LOCKS | Tie | Lock | Value | Note |
| 7 STEP | Velocity | Gate | Probability | Chord |

Use **←** once from PLAY to go straight to STEP. Another **←** opens LOCKS. A dash on the instrument means a control is unavailable for that sound or step.

## Program the drum grid

A T8 step can hold **11 different drums**. Each pad is a sound in PADS and a time position in GRID. Decide which job you want the pads to do before you start. One velocity belongs to the whole step. The latest hit on that step sets it.

1. With REC off, tap NOTE REPEAT until T8 PADS is selected. If needed, use K6 for T8. Tap **SEQ** and **hold NOTE REPEAT** until **SEQ MATRIX** appears.
2. Turn **K3** to BD for kick. Tap pads 01, 05, 09 and 13 to place four beats. Tap a lit step again to take that kick out.
3. Select SD on K3 for snare. Tap 05 and 13. Kick and snare now share those cells. Changing one part leaves the other in place. Tap PLAY to listen.
4. Tap **←** from PLAY to inspect STEP. A GRID pad here selects a step without toggling it. The heading lists every part. Turn K1 for velocity or K3 for probability. LOCKS also uses pads for selection.
5. Hold NOTE REPEAT again to return to playing sounds. Tap SEQ for PLAY.

**Reading the matrix.** Six rows are visible. K3 scrolls through 11 kit sounds or eight sample slots. The amber row follows K3. Each O is a hit. Dashes mark the first step of each beat when empty. Read the tiny step numbers across the top. OCTAVE moves by 16 steps. Outside GRID the two rows show stacked hits again.

![Matrix on T8, the complete stack at step 13 and a major chord on a keyboard step](images/rc6-grid.png)

### Enter steps without a clock

Stop, leave GRID and open **SEQ**, then **←** for **STEP**. Tap REC. Play and release a key, a chord or several kit pads together. The last release advances one step. Turn **K7** to skip a rest or return to an earlier step while still in step entry. Press REC to finish. Use PLAY to listen. On a pitched track, K3 on the PLAY page edits a selected note only in GRID.

### Correct a take

Finish recording. Hold **SEQ** for tools. The first selection is Undo. Turn K1 to choose an operation. Tap GLOBE to apply. Copy a step, a 16-step page or a track. The matching paste command is selected after copying. Turn K2 to the destination step and check it before you confirm. Paste, clear and repeat need a second GLOBE tap. PATCH leaves the tools.

## Mix, save and reopen

Tap **GLOBE** from a performance page. MIX shows eight levels together. **K1–K4** and the faders adjust the underlined tracks. Use **FADER BANK** for the other four. Pads **01–08** mute T1–8 and **09–16** solo them. Tap the same pad to clear it. A muted part still has steps.

![The mixer, a successful save, then the same pattern after reopening slot 02](images/rc6-memories.png)

### Perform with live scenes

From MIX tap **← twice** to open **SCENES**. K1 picks a slot. Tap GLOBE to store the current mutes and solos. Tap it twice to replace a stored scene. An amber number matches the current mix. The line under a number marks the selected slot.

1. Store the full mix in scene 1. Tap → twice to return to MIX. Mute the drums there. Go back to SCENES and store scene 2.
2. Tap pad 01 or 02. While stopped it recalls immediately. During playback the red line and NEXT BAR show a queued change. Tap the same pad to cancel, another saved pad to replace it, or stop to clear the queue.
3. Save the project to keep the applied project-track mix. The eight scene memories clear when you load a project or restart. They contain only mute and solo flags. Levels, FX and patterns stay in place.

![Scene 1 queued, followed by Help pages 10 and 11 for creating and performing](images/rc6-scenes.png)

### Save and reopen a project

Finish recording. Stop playback before loading. From MIX, **→** goes to SAVE and **←** goes to OPEN. The star beside the active track marks unsaved edits. The project includes the arrangement and sounds. All projects share one sample bank.

- **Save.** Choose one of 16 user slots with K4. K1 moves the cursor and K2 changes a letter. Names have up to 12 characters. Check the existing name at the top. Tap GLOBE. An occupied slot asks **REPLACE SLOT?** Tap GLOBE again only if you intend to overwrite it. Wait for **SAVED**.
- **Open.** K1 selects USER or FACTORY and K4 selects the slot. The preview shows its name, BPM and which tracks contain steps in each bar. Browsing leaves the playing project alone. Tap GLOBE to load stopped. If there are unsaved changes, the second tap discards them. PATCH cancels the question.
- **Keep a copy.** After a save, leave the instrument idle for a few seconds so the selected slot preference can settle. In Loop Studio, saved slots survive **Restart** within this tab. Choose **Export .fm1** before you reload or close the tab. Use **Open .fm1** to bring it back, then save to a virtual slot. These files contain the project, without the sample audio.

![Slot 02 empty, a replacement warning and the read-only preview of NIGHT RUN](images/rc6-projects.png)

## If length or recording is stuck

Check the top line and the bottom message before changing a sound.

- **LIVE or OFF.** Select the intended track, stop and release the controls. Tap GLOBE for MIX and → twice for **SOURCE**. Leave K1 alone. Turn **K2 left to PROJECT**. This changes the role immediately and can recall the project sound. Tap SEQ. K2 now sets length and REC can capture this track. A blocked REC can take you straight to SOURCE.
- **WAIT MIDI.** External clock is selected and no usable clock is arriving. Stop, hold **GLOBE** and tap the **SYNC** key above PRE 1 to return to INT. Check the result in the bottom line. External clock loss ends the take. Recheck the transport before starting again.
- **GRID.** The pads are editing time positions. Hold NOTE REPEAT to play sounds again. On STEP, REC from stopped enters individual steps. Tap SEQ first for a normal counted start.
- **Silent playback.** Check the T number, VOL, MIX mute and solo indicators, track level and routing. A short loop on another track may keep repeating while the long one is still playing.

![T8 LIVE blocks recording, PROJECT enables it and WAIT MIDI points to the SYNC key](images/rc6-recovery.png)

### Change instruments

Choose an FM program with the PATCH bank knobs or tap SEQ and turn K3 on the PLAY page. To replace the entire sound engine, save a spare copy first. Changing between pitched and drum engines can clear the track's steps. At rest open SOURCE. **K1 previews the engine name.** Review the choice and tap GLOBE twice to change it. PATCH leaves without applying the preview. K2 is separate and changes the role immediately.

## Play and load samples

**T5 plays stored audio.** REC captures trigger time and velocity. There is no microphone or line-in capture on the Pro. The instrument can play its eight built-in slots without a computer.

1. With REC and GRID off, choose PADS with NOTE REPEAT. From T8 turn K6 left three clicks to T5. K3 should say SLOT.
2. Tap upper pads **01–08** from the LCD end. The lower eight pads have no sample slots. If T5 is assigned to KEYS, play the first eight white keys.
3. Tap **PARA** and choose a slot with K7 or hit its pad. K1 sets level, K2 tune, K3 sample length and K4 choke. For variation and velocity filtering hold PARA, release it and tap →. For the length of the **loop**, tap SEQ and use K2.
4. Return to PLAY with SEQ. Tap REC, play the slots, then tap REC again. The same step can hold several slots. The T8 drum pattern stays on its own track.

![T5 upper-row samples, the four basic slot controls and the second sampler page](images/rc6-sampler.png)

### Bring in a WAV

Record the audio on a phone or computer and export a WAV. The full **OPEN Workbench** has the sample tools. Loop Studio is a silent practice panel. No firmware update is needed to change the sounds.

1. In desktop Chrome or Edge, open the matching Workbench, connect the Pro by USB and allow MIDI with SysEx. Open **Projects & sounds → 8-slot sample bank**.
2. Choose **Read device sample bank** first. The browser starts with its own sounds. Open **Sample bank files → Back up browser sample bank** and keep the original `.fm1s` file. Make this backup **before** choosing a WAV. Export can include a pending trim automatically. A project file alone cannot restore the audio.
3. Choose a slot, load the WAV, trim and audition it. Use **Encode & replace browser slot**. To try the edited bank in the browser, choose **Send to simulator**.
4. Check every slot before using **Write device sample bank**. This replaces **all eight sounds for every project** that refers to them. Stay connected through verification. To undo, use **Restore sample bank file** on your saved `.fm1s`, check the browser bank, then write the full bank again.

Allow about **19.5 seconds total** across the eight slots after conversion to 32 kHz mono. Use an uncompressed mono or stereo WAV. The importer accepts 8–192 kHz PCM at 8, 16, 24 or 32 bits and 32-bit float, up to 32 MiB and 120 seconds before trimming.

## Shape the sound

On the standard PATCH profile, **F1 cutoff**, **F2 drive**, **F3 reverb send** and **F4 delay send** stay under your hand. If a fader seems asleep, move it across the stored value to pick it up. Tap FADER BANK in performance to send USB CC20–23 to a DAW. Tap again for the local effects. K8 stays master.

![The fader targets on LIVE, the two rows of sends on SHARED and the repeats on DELAY](images/rc6-effects.png)

- **FX** opens LIVE. With the default map K1–K4 set reverb time, delay feedback, shared return and track level. The faders and these four controls have separate assignments.
- **→** opens SHARED. Read the reverb and delay sends for all eight tracks. Raise the selected send and check the return if you hear no effect.
- **→** again opens DELAY. Set sync, division, tempo and feedback. On internal clock, tap FX in time on this page to set tempo.
- Continue right to pages **4–7**. The first pair assigns PATCH faders and SOUND knobs. The second pair assigns PARA faders and FX knobs. K1–K4 select the four targets on the named page. The changes last for this session. See [profiles](profiles.md) for a repeatable map.

![Choosing destinations for PATCH faders, SOUND knobs and FX knobs](images/rc6-assignments.png)

### Go deeper into a sound

Tap **PARA** for quick edits or hold it for the detailed editor. On an FM track use pads 01–06 to choose an operator, 07 for pitch and 08 for common controls. Tap the arrows through the labelled pages. **SCALE** opens FM scaling. **CHORD** opens the envelope, with LFO controls to the right. **ARP** turns the arpeggiator on or off. Hold ARP to edit it. A different engine shows its own controls.

![The second operator in an FM algorithm, the envelope and the LFO waveform](images/rc6-tone.png)

## Set MIDI and sync

The setup gestures use **GLOBE** with the labels on the instrument. Stop playback and recording. Release the keys, pads and sustain pedal. Hold GLOBE, tap one target, then let go. These gestures stay silent. There is no need to enter a setup page.

| Target while holding GLOBE | Result |
| --- | --- |
| Printed CHN 1–16 | Channel of the keyboard track. Count every semitone from the lowest C, including black keys. |
| Pad 01–16 | Channel of the pad track. Count from the LCD end of the upper row first. |
| Boxed SYNC above PRE 1 | Toggle INT and MIDI clock. It is the second E, immediately after CHN 16. |

The choice sets the track's input and matching sequencer output channel. If both parts point at one track the display says **SHARED CH**. **CHANNEL BUSY** means the selection is unavailable. Octave and semitone transposition do not move the printed targets. Other printed piano-key functions are unused. In Loop Studio hold **Z** and click the desired key or pad.

**INT at power-on** lets you play without a computer. For external sync, select MIDI with the printed SYNC key. Tap SEQ and press → twice for **SYNC** to see the current mode. K1 chooses the clock input. Changing that input leaves the clock mode alone.

![CHN 14 on a black key, a global BLE output change and the output status page](images/rc6-advanced.png)

On **MIDI TRK**, K1 controls the selected track's routing. K2 USB, K3 BLE and K4 DIN independently enable or mute outputs **for all tracks**. On **MIDI OUT**, K1 controls sequencer output and K2 controls played notes. READY describes local status. Confirm reception at the other end. BT opens Bluetooth settings. Moving to HOST does not start a scan. Check the chosen action before confirming it with GLOBE.

## Play all 16 pads

![The last physical pad and its velocity on PATCH, then two live 808 hits on PADS](images/rc6-strip.png)

Count from the LCD end of **each** row. On the 808 kit, each pad has its own live MIDI number. PATCH remembers the physical pad, MIDI number and velocity of the latest hit while the key line shows held notes and recognized chords.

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

In MIX turn **K7** for SPLIT, TOGETHER, RAINBOW or SHIMMER. In SPLIT the rows take turns fading through different colors. A harder hit produces a stronger glow. Tap PATCH to return. Allow a few idle seconds for the light choice to save. Hold KNOB BANK to see track colors and release to return.

## Keep help on the screen

Tap **KNOB BANK** once. Use **← →** to browse the eleven pages. Tap KNOB BANK once more to return to the same screen. K8 still works. Hold KNOB BANK instead of tapping if you only want the temporary track colors.

![Help pages 1–3 cover play, recording and pads](images/rc6-guide1.png)

![Help pages 4–6 cover effects, saving and the printed MIDI settings](images/rc6-guide2.png)

![Help pages 7–9 cover step entry, tone editing and the mixer](images/rc6-guide3.png)
