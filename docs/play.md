# Live FX RC6B · Playing the SMK-37 Pro

This is the guide for the **RC6B preview, build 84e7c864**. See [RC6 hardware notes](rc6-hardware.md) for build 040332b4. The last public installer is [RC5](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5). Its controls differ. See [the RC5 shortcuts](#if-the-keyboard-still-runs-rc5) if you have not changed firmware.

## Record your first loop

1. Start with the amplifier low. For headphones use the audio output. The MIDI OUT jack carries data. PATCH SELECT opens on A01 with master volume **016 / 127**. Turn **K8** from any playing page to adjust it. A digital level cannot predict headphone loudness.
2. Tap **SEQ**. On page **1/7 PLAY**, turn **K2** down three clicks from 64 to **16**. Check **T1 KEYS**. Turn **K3** to hear a different FM voice as you play. K4 changes the internal tempo.
3. **Hold SEQ PLAY, press SEQ REC and release both.** Either button can go first. Both must be down together. Watch **CNT 4 → 3 → 2 → 1**. Start when **REC** appears. This restarts the shared transport at step **01**. The keyboard only admits new local notes for the track in focus during this kind of take.
4. Tap **SEQ REC** to finish the take and leave the loop playing. Tap **NOTE REPEAT** once. Check **T8 PADS**. Set **K2** to 16 there too. A pending length is marked **NEXT** until that track wraps.
5. For a fresh count and a downbeat together, press **PLAY + REC** again. To join the running loop immediately, tap **REC** alone. Play the kit. Tap **REC** to finish. **PLAY** pauses. A single PLAY resumes a paused position.

![Count the beats, start on REC and tap REC again to keep the loop playing](images/rc6-count-in.png)

A counted start preserves the pattern. A solo PLAY or REC tap takes effect when you release the button. New pitched input can replace the chord on the step you play. Drum hits add parts. The transport is shared, so the other tracks also return to their beginnings. For external MIDI clock, start the clock source first. The four-beat shortcut uses the engine’s existing clock and click. It leaves the page 3 count setting as you found it.

## If length or recording is stuck

**Drums play but nothing records.** Check the track role. With recording stopped, select **T8 PADS** using **NOTE REPEAT**. Hold **KNOB BANK**, tap **PATCH** and release. On **SOURCE**, leave K1 alone. Turn **K2 left to PROJECT**. That change is immediate and can load the project sound in place of the temporary live sound. Tap **SEQ** to return to **1/7 PLAY**, then use **K2** for length. **←** goes to the overview.

**WAIT MIDI.** For standalone playing, go to **SEQ**, turn **K5** to **5/7 SYNC/LOOP** and turn **K1 left** until **CLOCK** reads **INT**. Keep MIDI selected when you want to follow a DAW or another clock source. Start that source first.

![RC6B shows a LIVE length, SOURCE with K2 for the role and SYNC for the clock](images/rc6-recovery.png)

**RC6B preview.** A blocked record request takes you to the setting that needs attention. Resolve the role first. If you also need a clock, resolve that next. The instrument keeps both choices until you change them. Overlap **PLAY + REC** again for a new count. You can retry directly from SOURCE after choosing PROJECT. This leaves an unconfirmed K1 preview alone. Stopped STEP entry works without a running clock.

![A PROJECT track takes a new length, counts in and stores two drum parts together](images/rc6-ready.png)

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

**K1–K4** match the four fields at the bottom of the LCD. **K5** changes the page on multi-page views. **K6** selects a track on the performance views. **K7** follows the screen. **K8** is master. A page may label a dedicated editing function, such as a character position or a slot.

| View | K1 | K2 | K3 | K4 |
| --- | --- | --- | --- | --- |
| PATCH · Banks | A | B | C | D |
| PATCH · Sound, default map | Algorithm | Feedback | Mono / Poly | Track level |
| SEQ · Play | Track level | Length | FM voice, drum, sample slot or note | BPM |
| SEQ · Rhythm/Rec | Swing | Click | Count-in | Length |
| SEQ · Sync/Loop | Clock | BPM | Length | Clock input |
| EFFECTS · Assigned, default map | Reverb time | Delay feedback | Return | Track level |
| EFFECTS · Shared | Reverb time | Time / division | Feedback | Return |
| EFFECTS · Delay | Sync | Time / division | BPM | Feedback |

The track level affects just one track. If K8 is above zero but the keyboard is quiet, check the selected track’s LEVEL, MUTE, SOLO, role and local routing. T6 and T7 start muted in the blank project. Hold **KNOB BANK** and tap pad **14** or **15** to unmute them.

### Length, meter and count

![FM voice directly on K3, a second track and the rhythm page](images/rc6-sequencer.png)

The grid is **4/4** with four sixteenth-note cells per beat. K2 on the first SEQ page chooses 16, 32, 48 or 64 steps per track, giving one to four bars. There is no 3/4 or 6/8 switch. Different track lengths can loop together. Shortening a track changes its playback boundary. Steps beyond that boundary become available again when you lengthen it.

Turn K5 two clicks right from page 1 for **3/7 RHYTHM/REC**. K2 controls the metronome and K3 selects OFF or one bar for a normal armed start from the beginning. K4 is another way to set length. **PLAY + REC** gives one count even if the ordinary setting is OFF. Browsing all seven pages preserves an active take. End REC before editing STEP INFO or LOCKS. K7 cannot move the playhead during a running take.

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
- In GRID on a pitched FM track, K3 edits the note. On pages 2 and 4 a pad selects a step for editing. Repeat the GRID shortcut to return to playable pads.

## Shape the sound

![PATCH SELECT, PATCH SOUND and recognition of a held chord](images/rc6-strip.png)

On a fresh PATCH, F1 is cutoff, F2 drive, F3 reverb send and F4 delay send. Cross the saved position for pickup. Tap **FADER BANK** on a performance page for USB DAW CC20–23 and again for FX. A master adjustment with FADER BANK held consumes its tap. K8 works by itself.

Press the printed **EFFECTS** button. K5 moves through **Assigned**, **Shared** and **Delay**. Turn K1–K4 for the four fields. In Delay, tap SEQ for tempo. Press EFFECTS again to go back. A plain PATCH returns to the FM keyboard when a take is finished.

![Three EFFECTS pages, each with four labeled controls](images/rc6-effects.png)

For manual binding on PATCH, PARA or EFFECTS page 1, hold **KNOB BANK** while turning K1–K4 to change the corresponding fader assignment. Hold **both BANK buttons** while turning K1–K4 to assign the sound knobs. The editor displays both sets of four together. Bindings last until restart. See [profiles](profiles.md) for a repeatable map.

## Keep help on the screen

Hold **KNOB BANK**, tap **←**, then release both with PATCH ON. K5 or **→** changes pages. **←** exits. Holding KNOB BANK alone shows momentary help and track colors.

![Onboard PLAY and FX shortcuts](images/rc6-guide1.png)
![Onboard PADS and SEQ shortcuts](images/rc6-guide2.png)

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

On RC5, start PLAY and then tap REC for live keys and drums. For a normal counted start, rewind with **LEFT + SEQ PLAY**, return to SEQ, enable the count, tap REC, then PLAY in separate taps. For step entry press REC while stopped. With REC off, the old SEQ pads can edit steps. The new two-button take, direct K3 FM voice, K2 length on page 1 and fixed K8 master are RC6B features.
