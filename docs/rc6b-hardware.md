# RC6B · SMK-37 Pro hardware run

**T8 recorded and replayed all 16 pad pitches after a role change to PROJECT.** The same USB input on channel 10 had produced live sound with no T8 cells. The external MIDI clock stayed selected throughout. On this Pro the missing steps followed the track role. Changing channels or reflashing between tests was unnecessary.

## Play it on RC6B

1. Tap **SEQ**. Use **NOTE REPEAT** to select **T8 PADS**. If the track says LIVE or OFF, end REC, hold **KNOB BANK** and tap **PATCH**. Leave K1 alone. Set **K2 to PROJECT**, then tap SEQ. The role changes immediately and may load the project sound.
2. On **1/7 PLAY** set **K2** to 16 for a one-bar part. K3 chooses a drum lane. With GRID off, the pads play the kit.
3. For standalone use turn K5 four clicks right to **5/7 SYNC/LOOP** and set K1 to **INT**. For external MIDI clock keep MIDI and start its source first. Return to PLAY. Overlap **SEQ PLAY + SEQ REC**, release both and enter on REC after four beats. Tap REC to finish with playback still running.
4. For samples, start at T8 PADS. Turn K6 three clicks left to **T5 PADS** on the factory project. Play 01–08 on the upper row. [Sampler controls and WAV instructions](play.md#play-and-load-samples) apply to RC6B as well.

RC6B still uses [seven SEQ pages](https://github.com/average-user-887/smk37-live-fx/blob/5023dbf1a241bf7ecdfa8e493878ad90b7294911/docs/play.md#on-rc6b). For a step selection enable GRID before going to STEP INFO or LOCKS. Enabling GRID in the editor on RC6B can return to PLAY where a pad toggles a note.

## Evidence from one Pro

- **Installed build** `84e7c864bda17ac5d991a72e10ddcc08d734767a0742dae09886aa5fb2947d5c`
- **Package SHA-256** `5f0d0f1ef067d27c7116d983141877b5399e33147789175b24a863cbc1068187`
- **Starting build** RC6 `040332b4`. See [the earlier run](rc6-hardware.md) for the original clock-loss fault.
- **Update** used the stock OPEN transport. The first handoff stopped on a stale Windows USB port before transfer. The same Pro loader was identified again on the same connection. The standard path then completed and the rebooted keyboard returned the full RC6B identity. There was no force operation or physical downgrade.

The bench sent low-velocity USB MIDI, machine-control recording commands and 24 pulses per quarter note. It read back the current pattern and measured USB playback. The operator changed the T8 role at the panel. This method checks the device recorder and playback. It cannot certify physical button timing, pad sensitivity, the whole LCD or BLE.

| Direct T8 checks | Observed on RC6B |
| --- | --- |
| Same pattern before and after | T1 remained at steps 03 and 09. T8 changed from empty to kick 01, snare 05 and closed hat 07. The isolated T8 playback window rose from −96.4 to −50.9 dBFS. |
| Four count-ins | At 90, 120, 150 and 180 BPM the four clicks produced intervals of 660/670/660, 500/500/500, 400/400/400 and 330/330/340 ms. T1 and T8 landed on step 01. |
| Sixteen pitches | 16 recorded hits, 16 replay attacks and 16 releases. Five alternate pad notes share existing voices, giving 11 independent 808 parts. Velocities 17 through 32 matched. |
| Overdub | The existing key stayed on T1. Kick and snare shared step 05 on T8 with a single step velocity. The closed hat remained at 13. |
| Independent lengths | T1/T8 pairs of 16/32, 48/16 and 64/48 steps wrapped and replayed at their own periods. |
| Four clock interruptions | Two during count and two during recording. REC was still on at a 1,967–1,968 ms check and off at 1,997 ms after the sender finished its clock burst. No extra step appeared from post-stop input or restart. Treat this as about two seconds, with polling and transport uncertainty. |
| Two explicit Stops | REC was off at the first check, 123 ms after Stop. The pattern stayed intact. |
| Factory sample track | All eight unmodified T5 slots recorded, replayed and released in order. Each USB audio window rose more than 25 dB above its reference. No bank was written. |

The focused battery comprised **15 checks** across four counts, two pitch and layering tests, three loop-length pairs and six transport endings. The role comparison, sample test and all-track input check were separate. All eight tracks stored their assigned inputs after the role change.

## Independent observations and limits

- **Webcam.** In the calibrated pass, 22 phase-matched frames out of 36 showed all 16 pad regions lit. The record indicator changed during count and capture, then returned to idle after loss of clock. The final T8 camera pass had 38 frames but failed the same alignment check. It supplied no visual verdict. The T8 result above comes from device data and USB replay.
- **Audio.** Separate low-level checks captured six timed attacks on USB and through the speaker and laptop microphone. Four room events were clear in the broadband reading. Two quiet hats rose more than 8 dB in the high band. No clipped samples were detected in those captures. These are digital readings and cannot establish room loudness.
- **Restoration.** The bench used temporary patterns and restored the working data. All 15 exported payloads matched byte for byte across six snapshots, including the project, individual track sounds, four sound banks, the sample bank and the profile. The exports exclude the separately stored role. T8 was left at PROJECT. Sync stayed on MIDI, recording was off and master was 016. The last read reported zero underruns, overruns, overloads and dropped events. Private backups, camera frames, audio and raw device logs are excluded from this repository.

The [RC6C hardware run](rc6c-hardware.md) repeated these tests after an update on the same Pro. See [RC6C qualification](verification.md) for the controls checked in simulation.
