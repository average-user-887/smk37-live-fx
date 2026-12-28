# Live FX RC6D · Playing the SMK-37 Pro

**RC6D 8832b7ec** starts on internal clock. Tap **SEQ REC** from a fresh PATCH to capture a phrase immediately, or follow the four-beat start below. These are simulator captures from the Pro build. [RC6C on hardware](rc6c-hardware.md) is the previous baseline. [RC5](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5) has a [different control map](#if-the-keyboard-still-runs-rc5).

## Record your first loop

1. Start with the amplifier low. For headphones use the audio output. The MIDI OUT jack carries data. PATCH SELECT opens on A01 with master volume **016 / 127**. Turn **K8** from any playing page to adjust it. A digital level cannot predict headphone loudness.
2. Tap **SEQ**. On page **1/3 PLAY**, turn **K2** down three clicks from 64 to **16**. Check **T1 KEYS**. Turn **K3** to hear a different FM voice as you play. K4 changes the internal tempo.
3. **Hold SEQ PLAY, press SEQ REC and release both.** Either button can go first. Both must be down together. Watch **CNT 4 → 3 → 2 → 1**. Start when **REC** appears. This restarts the shared transport at step **01**. The keyboard only admits new local notes for the track in focus during this kind of take.
4. Tap **SEQ REC** to finish the take and leave the loop playing. Tap **NOTE REPEAT** once. Check **T8 PADS**. Set **K2** to 16 there too. A pending length is marked **NEXT** until that track wraps.
5. For a fresh count and a downbeat together, press **PLAY + REC** again. To join the running loop immediately, tap **REC** alone. Play the kit. Tap **REC** to finish. **PLAY** pauses. A single PLAY resumes a paused position.

![Count the beats, start on REC and tap REC again to keep the loop playing](images/rc6-count-in.png)

A counted start preserves the pattern. A solo PLAY or REC tap takes effect when you release the button. New pitched input can replace the chord on the step you play. Drum hits add parts. The transport is shared, so the other tracks also return to their beginnings. For external MIDI clock, start the clock source first. The four-beat shortcut uses the engine’s existing clock and click. It leaves the RHYTHM count setting as you found it.

### Layer samples over drums

1. Tap **SEQ**. Use **NOTE REPEAT** to select **T8 PADS**. Set **K2** to 16. If length will not change, check that the track role is **PROJECT**. For standalone use, set **SYNC → K1 CLOCK → INT** and turn K5 back to PLAY.
2. Hold **SEQ PLAY** and tap **SEQ REC**. Let go. After the four clicks, play the kit. Tap **SEQ REC** to leave the loop playing.
3. Turn **K6 three clicks left** to **T5 PADS**. Look for **SLOT** on K3. Set **K2** to 16 here too. A length change during playback may say **NEXT**. The counted restart applies it on the new downbeat.
4. Hold **SEQ PLAY** and tap **SEQ REC** again. After the count, use pads **01–08** by the knobs. Tap **SEQ REC** once to hear both tracks together. Tap **SEQ PLAY** to pause.

To add a part without restarting the loop, tap **SEQ REC** alone while it plays. On the panel, a counted take follows the focused track. A computer sending on several MIDI channels can record several PROJECT tracks together.

## Save and reopen a project

1. **Finish the take.** Tap REC so the screen shows **NO REC**. From PATCH or SEQ tap the **right arrow →**. If you have the pinned guide open, close it with **←** first. On SOURCE, → applies the chosen engine. Tap SEQ to return before saving.
2. **Choose a destination.** K6 or K7 selects one of 16 USER slots. The large top line shows the slot and the name already there. **EMPTY** is a free slot. K1 moves the underline below **SAVE AS**. K2 changes that letter. Keep a second version by choosing another empty slot.
3. **Write deliberately.** Press **→** to save. If **REPLACE SLOT?** appears, check the top line, then press **→** again to replace that project. **←** backs out without writing. Moving the slot or editing the name cancels a pending confirmation. Edits stay in working memory. Wait for **SAVED**. Playback can continue. To remember the slot as well, stop playback, release keys, pads and sustain, and leave the Pro idle for three seconds before switching off.
4. **Open it later.** Power on to a fresh A01 with the transport stopped. On PATCH, tap **←** for PRESETS. Turn **K1 left** from FACTORY to USER. The browser may still point to the previous slot if you powered down during playback. Turn K6 to find the saved name and number. When the display says **LOADED**, tap **SEQ** to edit without starting playback.
5. **Protect a work in progress.** If the display says **EDITS KEPT**, browsing selects a candidate and leaves your current music in memory. Use **→** to save the current arrangement first. **SEQ PLAY** deliberately loads the selected project over those edits and starts playback.

![Choose an empty slot, check the replacement prompt and reopen the saved loop](images/rc6-projects.png)

**What comes back.** Your project contains the pattern, track lengths, tempo, PROJECT sounds, mix and shared effects. A star in the header flags unsaved edits. LIVE parts retain their separate performance role. Eight sample slots are shared across projects. Keep the original WAVs separately. Master volume, temporary controller bindings and live cutoff or drive gestures are performance settings. Record the audio externally if you want to keep a particular live sweep.

**Try it in Loop Studio.** Use Save →, choose a slot and write. Press **Restart virtual Pro**, choose **← Presets**, then turn K1 left. The virtual slots survive this button only. Closing or reloading that browser tab clears them. The real keyboard stores USER projects in its own flash.

## If length or recording is stuck

**Drums play but nothing records.** Check the track role. With recording stopped, select **T8 PADS** using **NOTE REPEAT**. Hold **KNOB BANK**, tap **PATCH** and release. On **SOURCE**, leave K1 alone. Turn **K2 left to PROJECT**. That change is immediate and can load the project sound in place of the temporary live sound. Tap **SEQ** to return to **1/3 PLAY**, then use **K2** for length. **←** goes to the overview.

**WAIT MIDI.** Every RC6D startup selects **INT**, even with an older saved MIDI clock. To follow a DAW for this session, tap **SEQ**, turn **K5** to **3/3 SYNC** and turn **K1 right** to **MIDI**. K4 chooses the clock input and also selects MIDI. Start the source before the counted take. Turn **K1 left** to **INT** for standalone recording. Rebooting also restores INT.

![RC6D shows a LIVE length, SOURCE with K2 for the role and SYNC for the clock](images/rc6-recovery.png)

**Try again.** A blocked record request takes you to the setting that needs attention. Resolve the role first. If you also need a clock, resolve that next. The track role is saved. The clock choice lasts until you change it or power off. Overlap **PLAY + REC** again for a new count. You can retry directly from SOURCE after choosing PROJECT. This leaves an unconfirmed K1 preview alone. Stopped STEP entry works without a running clock.

![A PROJECT track takes a new length, counts in and stores two drum parts together](images/rc6-ready.png)

### On RC6B

The same recording shortcuts, role switch and sampler apply to **RC6B 84e7c864**. The seven SEQ pages on that version are **1 PLAY**, **2 STEP INFO**, **3 RHYTHM/REC**, **4 LOCKS**, **5 SYNC/LOOP**, **6 MIDI TRK** and **7 MIDI OUT**. From PLAY turn K5 two clicks right for the count or four for the clock. Enable GRID **before** choosing page 2 or 4 on RC6B. Switching GRID on can take you back to PLAY, where a pad changes the pattern.

**Already on RC6 040332b4?** Use the two manual routes above. This version does not open the setup pages for you. After an external clock interruption, **check REC before playing**. If it is on, tap **SEQ REC** to turn it off. A stopped recorder can still write the next note as a step. RC6B automatically disarms the recorder on this transition.

## Choose a way to record

| Starting point | Gesture | Result |
| --- | --- | --- |
| PATCH or overview | Tap SEQ REC | Open SEQ and start live recording on a fresh project. Keys and pads can layer together. |
| PATCH, SEQ, MIX, FM Quick or EFFECTS | Overlap SEQ PLAY and SEQ REC | Restart with a four-beat count, then record the focused part. K6 or NOTE REPEAT moves the focus. |
| Stopped in SEQ | Tap SEQ REC | STEP entry. Play a note, chord or group of pads. The last release advances one step. |
| Playing with NO REC | Tap SEQ REC | Overdub keys and pads at the current position. |
| Counting | Tap either REC or PLAY | Cancel the count and leave recording off. |
| Recording live | Tap REC or PLAY | REC ends the take and keeps playback going. PLAY ends the take and pauses. |
| Idle in SEQ | Hold KNOB BANK, tap NOTE REPEAT | Toggle the 16-step GRID. Do this after ending the take. REC returns to playable pads. |
| Stopped in STEP | Turn K7 | Move the cursor and end step entry. Press REC to continue. |
| Stuck notes | Hold ← and tap SEQ PLAY | Panic, stop and rewind. This also cuts held notes. |

When you start an ordinary take with REC, the keys and pads keep their own track assignments. The default is **T1** for keys and **T8** for pads. Use **NOTE REPEAT** to switch which one the screen edits. In a counted take, the other local part waits until you move focus. This filter applies to new physical key and pad attacks. External MIDI and tracks sharing an input channel still follow OPEN routing. Use separate input channels for independent parts.

## Read the controls

**Tap SEQ to play.** K5 moves between **PLAY**, **RHYTHM** and **SYNC**. It stops at either end. PLAY puts the track length and sound side by side. RHYTHM sets the click and count. SYNC chooses the clock.

**Still seeing 16 squares?** That is the step grid. It stays visible on all seven pages. The outline shows the selected step. A K5 page change puts a large title above the grid for 1.2 seconds. Then the bar ranges return. The larger permanent name below the grid stays visible. Cyan names are the everyday pages. Amber names are advanced pages. On PLAY, K2 says LENGTH. On RHYTHM, K2 says CLICK. On SYNC, K1 says CLOCK. Tap SEQ alone to get back from an advanced page.

![The same two steps before a K5 turn, during the title and after the bar ranges return](images/rc6-titles.png)

![The three everyday pages in the order you reach them with K5](images/rc6-simple.png)

**K1–K4** match the four fields at the bottom of the LCD. **K5** changes the page on multi-page views. **K6** selects a track on the performance views. **K7** follows the screen. **K8** is master. A page may label a dedicated editing function, such as a character position or a slot.

| View | K1 | K2 | K3 | K4 |
| --- | --- | --- | --- | --- |
| PATCH · Banks | A | B | C | D |
| PATCH · Sound, default map | Algorithm | Feedback | Mono / Poly | Track level |
| SEQ · Play | Track level | Length | FM voice, drum, sample slot or note | BPM |
| SEQ · Rhythm | Swing | Click | Count-in | Length |
| SEQ · Sync | Clock | BPM | Length | Clock input |
| EFFECTS · Assigned, default map | Reverb time | Delay feedback | Return | Track level |
| EFFECTS · Shared | Reverb time | Time / division | Feedback | Return |
| EFFECTS · Delay | Sync | Time / division | BPM | Feedback |

The track level affects just one track. If K8 is above zero but the keyboard is quiet, check the selected track’s LEVEL, MUTE, SOLO, role and local routing. T6 and T7 start muted in the blank project. Hold **KNOB BANK** and tap pad **14** or **15** to unmute them.

### Length, meter and count

![FM voice directly on K3, a second track and the rhythm page](images/rc6-sequencer.png)

The grid is **4/4** with four sixteenth-note cells per beat. K2 on the first SEQ page chooses 16, 32, 48 or 64 steps per track, giving one to four bars. There is no 3/4 or 6/8 switch. Different track lengths can loop together. Shortening a track changes its playback boundary. Steps beyond that boundary become available again when you lengthen it.

Turn K5 one click right from PLAY for **2/3 RHYTHM**. K2 controls the metronome and K3 selects OFF or one bar for a normal armed start from the beginning. K4 is another way to set length. **PLAY + REC** gives one count even if the ordinary setting is OFF. Browsing pages preserves an active take. End REC before editing STEP or LOCKS. K7 cannot move the playhead during a running take.

### Advanced controls

Hold **KNOB BANK** first and tap **SEQ**. Release both. K5 now stays in a separate set of four pages. Tap **SEQ** alone to return to PLAY. This shortcut opens a page without changing the saved track role, clock or notes.

![Advanced routing, step detail and locks. SEQ returns to PLAY](images/rc6-advanced.png)

| Page | K1 | K2 | K3 | K4 |
| --- | --- | --- | --- | --- |
| A1 MIDI TRK | Input channel | Output channel | Sequence route | Output port |
| A2 MIDI OUT | Sequence output | Key output | — | — |
| A3 STEP | Velocity | Gate | Probability | Chord |
| A4 LOCKS | Tie | Lock | Value | Note |

For step edits, end REC, then open A3 or A4. Hold **KNOB BANK** and tap **NOTE REPEAT** to enter GRID. Tap a pad to **select** that step. The editor stays open. Use the same shortcut to turn GRID off before returning to PLAY. On the regular SEQ pages, GRID pads **toggle** steps instead.

### Change tracks and instruments

Turn **K6** or hold **KNOB BANK** and tap pads **01–08** to choose T1–T8. The lower pads **09–16** mute or unmute the matching tracks. Changing the track for the keys leaves the pad track assigned separately. Select the kit with NOTE REPEAT before changing its track.

For another **FM sound** on that track, use **K3** on SEQ page 1 with GRID off. The name appears above the grid and the bank code appears below. On PATCH, K1–K4 select a bank and move within its 32 slots. K7 moves within the current bank. **PARA → K7 → PARA** also browses FM programs and returns to SEQ.

For another **engine**, finish recording first. Hold **KNOB BANK** and tap **PATCH**. K1 previews the source. **→** applies it and **←** backs out. **K2 changes the role immediately**, even if you cancel the source preview. Select **PROJECT** to record or change loop length. LIVE plays without recording to the pattern. OFF disables the part. **Switching between a pitched and a drum engine can clear that track’s steps.** Save a copy first. A voice change within FM keeps the pattern.

## Program the drum grid

![The default kick part, a step with layered drums and explicit GRID editing](images/rc6-layers.png)

The kit shares a track. A single cell can contain **11 different 808 parts**, or up to **eight slots** on a sample track. Each cell has one shared velocity. The latest hit on that step sets it.

- To enter a stack while stopped, select T8, tap SEQ REC and press the pads together. Release the last pad to advance.
- To place hits without recording, end REC, then hold KNOB BANK and tap NOTE REPEAT for **GRID**. On SEQ page 1 use K3 to select the part. Press the pads for the steps where you want it. Tapping the same step again removes only that part. OCTAVE − / + switches 16-step groups.
- **K S H O** mean kick, snare, closed hat and open hat. **L M T R C B Y** indicate low, mid and high toms, rim, clap, bell and cymbal. The selected lane is highlighted. The other parts stay visible.
- In GRID on a pitched FM track, K3 edits the note. On **A3 STEP** and **A4 LOCKS** a pad selects a step for editing. Repeat the GRID shortcut to return to playable pads.

## Play and load samples

The SAMPLER is an eight-slot sample player. **SEQ REC records when you trigger a sound and how hard you play.** The actual audio comes from the shared sample bank. You can play the built-in samples without connecting a computer.

1. With REC and GRID off, open **SEQ**. Tap **NOTE REPEAT** if needed so the track says **PADS**. From the factory **T8** turn **K6 three clicks left** to **T5 PADS**. Check for **SLOT** on K3.
2. Tap the **upper row 01–08** by the knobs, starting at the LCD. These eight pads select and play the eight slots. The lower row has no second set of samples. If the keys are assigned to the sampler, use the first eight white keys.
3. Tap **PARA** and strike a pad. **K1 level**, **K2 tune**, **K3 length** and **K4 choke** shape that slot. For variation and velocity filtering hold **PARA** until the full editor opens, release, then turn **K5 right**. Tap SEQ to return.
4. Choose **PROJECT** if needed. Overlap **PLAY + REC** and play the samples after the count. End REC to hear the loop. Turn K6 back to **T8 PADS** for the synthesized 808 in the factory project. Switching focus to T5 leaves the T8 steps intact.

![T5 PADS with slot 01 and the two SAMPLER pages reached through PARA](images/rc6-sampler.png)

### Bring in a WAV

Record the audio on a phone or computer and export a WAV. The full **OPEN Workbench** has the sample tools. Loop Studio is a silent practice panel. No firmware update is needed to change the sounds.

1. In desktop Chrome or Edge, open the matching Workbench, connect the Pro by USB and allow MIDI with SysEx. Open **Projects & sounds → 8-slot sample bank**.
2. Choose **Read device sample bank** first. The browser starts with its own sounds. Open **Sample bank files → Back up browser sample bank** and keep the original `.fm1s` file. Make this backup **before** choosing a WAV. Export can include a pending trim automatically. A project file alone cannot restore the audio.
3. Choose a slot, load the WAV, trim and audition it. Use **Encode & replace browser slot**. To try the edited bank in the browser, choose **Send to simulator**.
4. Check every slot before using **Write device sample bank**. This replaces **all eight sounds for every project** that refers to them. Stay connected through verification. To undo, use **Restore sample bank file** on your saved `.fm1s`, check the browser bank, then write the full bank again.

Allow about **19.5 seconds total** across the eight slots after conversion to 32 kHz mono. Use an uncompressed mono or stereo WAV. The importer accepts 8–192 kHz PCM at 8, 16, 24 or 32 bits and 32-bit float, up to 32 MiB and 120 seconds before trimming.

## Shape the sound

![PATCH SELECT, PATCH SOUND and recognition of a held chord](images/rc6-strip.png)

On a fresh PATCH, F1 is cutoff, F2 drive, F3 reverb send and F4 delay send. Cross the saved position for pickup. Tap **FADER BANK** on a performance page for USB DAW CC20–23 and again for FX. A master adjustment with FADER BANK held consumes its tap. K8 works by itself.

Press the printed **EFFECTS** button. K5 moves through **Assigned**, **Shared** and **Delay**. Turn K1–K4 for the four fields. In Delay, tap SEQ for tempo. Press EFFECTS again to go back. A plain PATCH returns to the FM keyboard when a take is finished.

![Three EFFECTS pages, each with four labeled controls](images/rc6-effects.png)

For manual binding on PATCH, PARA or EFFECTS page 1, hold **KNOB BANK** while turning K1–K4 to change the corresponding fader assignment. Hold **both BANK buttons** while turning K1–K4 to assign the sound knobs. The editor displays both sets of four together. Bindings last until restart. See [profiles](profiles.md) for a repeatable map.

## Keep help on the screen

Hold **KNOB BANK**, tap **←**, then release both with PATCH ON. Turn **K5** in either direction or tap **→** to cycle PLAY, FX, PADS, SEQ and SAVE. **←** exits. Holding KNOB BANK alone shows momentary help and track colors.

![Onboard PLAY and FX shortcuts](images/rc6-guide1.png)
![Onboard PADS, SEQ and SAVE shortcuts](images/rc6-guide2.png)

Hold KNOB BANK first and tap OCTAVE − or + to transpose new pitched keys by one semitone. Hold both OCTAVE buttons with KNOB BANK to reset. Held keys keep their original release pitches. The keyboard recognizes held notes and chords independently of the most recent pad hit. A ready USB or BLE indicator describes the output route. Verify actual receipt in the receiving application.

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

Tap **GLOBE**, turn **K7** on the mixer, then tap **GLOBE** again and return to **PATCH**. Choose **Split Rows** for two moving hues, **Together** for a shared breath, **Rainbow Glow** for steady colors with a single glow or **D1 Shimmer** for a second glint. Allow a few idle seconds for the lighting preference to save. The D1 name refers to the shimmer effect. The old diagnostics remain absent.

## If the keyboard still runs RC5

On RC5 **495fbac4**, tap NOTE REPEAT from PATCH for the kit, then SEQ. **K5 changes track and K6 changes page on RC5.** Go to **3/7 RHYTHM/REC** and turn **K4 left** to shorten that track. Set its role to PROJECT if the length refuses to move. During playback the new length starts at that track’s next loop boundary. K2 sets the click and K3 enables one bar of count-in.

On RC5, start PLAY and then tap REC for live keys and drums. For a normal counted start, rewind with **LEFT + SEQ PLAY**, return to SEQ, enable the count, tap REC, then PLAY in separate taps. For step entry press REC while stopped. With REC off, the old SEQ pads can edit steps. The new two-button take, direct K3 FM voice, K2 length on page 1 and fixed K8 master arrived with RC6.
