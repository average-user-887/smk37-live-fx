# RC6 on an SMK-37 Pro

**Bench result · 28 December 2026.** The Pro installed [RC6 from e054aa9](https://github.com/average-user-887/smk37-live-fx/tree/e054aa932ad26a003e250bc3d6801681cd500979). Two independent reads after the reboot returned the expected build. RC6 recorded and replayed pitched notes and a full 808 kit. The session exposed two issues. MIDI clock loss could leave REC armed, and an audible drum track could be unavailable for recording with little explanation on screen.

| Item | Observed value |
| --- | --- |
| Target | SMK-37 Pro, OPEN family 8 |
| Build | `040332b401a5bed717ce07bcdf607de79ccb94129ae8091e99c37079d46cbfb3` |
| Package SHA-256 | `9739448654b0aeb6724b3f4547e748260602f75f1ef0f16755fe0731de0e103d` |
| After boot | Master 16 / 127, sample bank ready |
| After testing | REC off, master 16 / 127, no reported audio underruns, overruns, overloads or drops |

## When the kit plays but length stays fixed

On **RC6**, stop recording and select **T8 PADS** with NOTE REPEAT. Hold **KNOB BANK** and tap **PATCH**. Leave K1 alone. Set **K2** to **PROJECT**. This changes the role immediately and can replace a temporary live sound with its project sound. Tap **SEQ** to return to page **1/7** with T8 still selected. Set **K2** to 16, 32, 48 or 64 steps. The left arrow leads back to the overview.

For solo playing, open **SEQ**, turn **K5** to **5/7 SYNC/LOOP** and set **K1** to **INT**. With MIDI clock selected, supply a running external source. Hold **SEQ PLAY** and tap **SEQ REC**, then release both. Play when REC appears after the four beats. If external clock drops, **check REC before playing another note**. Tap REC to disarm it if necessary.

These panel instructions were checked against the matching RC6 simulator. The automated hardware run used the USB input and the standard sequencer transport. It could not turn a physical knob or set the saved track role.

## What reached the hardware

The host provided a transport command, MIDI Start and an external clock at 24 pulses per quarter note. It used temporary data in RAM, read the active sequence back, captured playback events and compared the resulting steps and audio timing. The hardware count used the normal engine with the count enabled in RAM. The physical PLAY + REC gesture and its local focus filter were exercised separately in simulation. USB notes follow their own input routes.

| Tempo | Three measured intervals between four clicks | Step 01 |
| --- | --- | --- |
| 90 BPM | 660, 670, 660 ms | Key and kick |
| 120 BPM | 500, 500, 500 ms | Key and kick |
| 150 BPM | 400, 400, 400 ms | Key and kick |
| 180 BPM | 340, 330, 340 ms | Key and kick |

- **Count boundary.** Markers just before the end of the count at pulse 95 left no cells. The attacks at pulse 97 recorded at step 01. Two drum parts shared step 05. Click timing uses 10 ms USB audio windows.
- **Drum mapping.** All 16 pad pitches produced the expected eleven distinct kit lanes. Five positions are alternate triggers. Playback returned all 16 attacks with the expected velocities and 16 releases. A live punch out and an overdub kept the earlier hits.
- **Loop lengths.** Pairs of 16/32, 48/16 and 64/48 steps wrapped independently at 156 BPM. The largest observed USB event period difference was 6.62 ms. Host scheduling contributes to this number.
- **Audio and lights.** Six isolated drum attacks were present in the digital signal. The speaker check found four clear broadband attacks and two quieter hi-hats in the high band. No clipped samples appeared in those checks. These are relative signal levels. They cannot establish listening loudness. All 16 pads were lit in each of 35 classified frames. An amber indicator appeared during count and record. The camera check measured light changes, without reading LCD text.
- **Restore.** All 512 step cells survived the update. A01 startup changed the active T1 sound and level, and the working tempo and swing returned to 120 and 0. No project slot was saved during the tests. All 15 exported data objects matched the post-boot baseline byte for byte after cleanup.

## Two findings and their limits

**T8 sounded but stayed empty.** Three controlled takes and a channel sweep produced no T8 cells. T1 through T7 accepted data. A T8 marker placed in the project produced no playback attack and a temporary project level change did not reach the live sound. Together these observations point to a LIVE role. The USB interface does not directly report its value. Changing a simulated T8 from LIVE to PROJECT allowed length edits and recording again. For the real drum tests, a byte-identical copy of the T8 kit ran on a recordable T5 in RAM. The original T5 was restored. Physical recording on T8 after a role change remains unverified.

**REC stayed on after clock loss.** Dropping the external clock for 2.4 seconds during either the lead-in or a rolling take left recording armed after playback stopped. The next notes wrote into the stopped pattern. With a normal punch out, the same notes made no edits. The temporary changes were discarded.

The [RC6B follow-up on the same Pro](rc6b-hardware.md) confirmed automatic REC disarm after MIDI clock loss. After switching the T8 role to PROJECT, the same channel 10 test recorded and replayed all 16 pad pitches.
