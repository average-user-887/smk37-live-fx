# RC6C on one SMK-37 Pro

**28 December 2026 · a8707154** · [Build record](https://github.com/average-user-887/smk37-live-fx/blob/5023dbf1a241bf7ecdfa8e493878ad90b7294911/docs/verification.md) · [Player’s guide](https://github.com/average-user-887/smk37-live-fx/blob/5023dbf1a241bf7ecdfa8e493878ad90b7294911/docs/play.md) · [Layer T5 over T8](https://github.com/average-user-887/smk37-live-fx/blob/5023dbf1a241bf7ecdfa8e493878ad90b7294911/docs/play.md#layer-samples-over-drums)

The Pro recorded drums on **T8** and triggered samples on **T5**. It also played back both tracks with T1 keys on the same downbeat. The clock timeout worked during count-in and recording. The hardware ran external MIDI clock, T8 had already been set to PROJECT and the master read 016.

These results describe a single Pro. The hardware inputs came from USB MIDI. Pressing local pads and turning the encoders exercise additional code. The simulator tests cover that code.

## What was recorded

| Check | Evidence from the Pro |
| --- | --- |
| T8 kit · channel 10 | Sixteen pad pitches recorded at velocities 17–32. The pattern contained the expected eleven drum parts. Playback returned all sixteen mapped hits in order and sixteen releases. |
| T5 sampler · channel 5 | The original eight-slot bank stayed in place. Each slot recorded on a separate step, played its expected pitch at the recorded velocity and released. The smallest rise over the local USB audio background was 26 dB. |
| Shared start | T1, T5 and T8 each recorded on step 01. The first three USB attacks fell within 1 ms of one another on the receiving computer. That timestamp spread is not an audio latency measurement. |
| Layering | Step 05 held snare and closed hat on T8. Step 09 held slots 3 and 4 on T5. Each stacked cell shares one velocity. The complete take contained ten occupied cells, twelve replayed attacks and twelve matching releases. |
| Other tracks | A separate sweep on sixteen input channels left cells on all eight tracks. Recording a note and hearing an unmuted part are separate checks. |
| Overdub | Punching out kept playback running. Inputs after punch-out did not edit the loop. A later pass added a drum part to the existing step. |

The five alternate T8 triggers map back to their kit part on playback. For example, pad 16 sends 44 and the kit returns 42 for closed hat. The [mapping](https://github.com/average-user-887/smk37-live-fx/blob/5023dbf1a241bf7ecdfa8e493878ad90b7294911/docs/play.md#play-all-16-pads) explains the distinction. T5 records slot triggers and dynamics. The audio itself lives in the sample bank. [Loading a WAV](https://github.com/average-user-887/smk37-live-fx/blob/5023dbf1a241bf7ecdfa8e493878ad90b7294911/docs/play.md#bring-in-a-wav) is a separate operation. No samples were imported in this run.

## Timing and recovery

The host supplied external MIDI clock, Record Strobe and Start. The USB audio envelope identified four click peaks in each counted take. Early test notes at pulse 95 left no cells. The key and kick at pulse 97 landed on step 01 in all four cases.

| BPM | First interval | Second interval | Third interval |
| --- | --- | --- | --- |
| 90 | 660 ms | 670 ms | 660 ms |
| 120 | 500 ms | 500 ms | 500 ms |
| 150 | 400 ms | 400 ms | 400 ms |
| 180 | 340 ms | 330 ms | 330 ms |

- T1 and T8 repeated independently at 156 BPM for length pairs 16/32, 48/16 and 64/48. Each part repeated at the expected period within 8 ms at the receiving host.
- With clock removed near either end of the count or during an active take, the first clear REC readings came about two seconds after the clock stream ended. Starting again did not add notes or lose the earlier hits. A separate T5 and T8 pass preserved a stacked sample cell and kick.
- Six back-to-back Stop trials used a final input on T1, T5 or T8, followed by new inputs on all three tracks. Half included an immediate Continue. Only the last pre-Stop hit was stored and replayed in each trial. A stopped playback check verified that live notes sounded and decayed without creating cells.

## Webcam and audio

The camera saw all sixteen lit pad regions in 37 of 37 frames of a counted take. A second pass interrupted clock during the count and during recording. Across both passes, 59 of 73 frames fell in the timed comparison windows. All 59 showed the expected change in the upper-right LCD indicator between armed and unarmed phases. The analysis used color contrast. The camera did not resolve individual labels or establish which pad was struck.

Six isolated events and six playback groups rose above their local backgrounds on the stereo USB feed. At a 6 dB threshold, all six isolated events and five of the six playback groups also cleared the laptop microphone check. The remaining group measured 5.42 dB above background in the room and 25.53 dB over USB. No clipped samples were detected in these captures. These readings cannot establish absolute speaker volume.

## SEQ pages

![PLAY, RHYTHM and SYNC in the simulator](images/rc6-simple.png)

Both simulator builds passed all fourteen suites. The [page test](../tools/test-simple.cjs) covered the seven titles, K1–K4 fields, K5 stops, both modifier release orders, the return to PLAY, GRID selection on STEP and LOCKS and both sampler PARA views. A two-pass test recorded T8, switched to T5 during playback, shortened the new loop and recorded samples after a second count. Visiting SYNC and LOCKS left both patterns intact. All six expected attacks and releases returned on channels 5 and 10.

### Reading the grid

**The 16 squares stay visible on every SEQ page.** Read the page title directly below the grid at the left. On PLAY, K2 says LENGTH. On RHYTHM it says CLICK. On SYNC, K1 says CLOCK. The outlined square is the step cursor.

After a manual pass through the controls, the webcam showed the grid with step 02 outlined. The final screen was most consistent with PLAY. In three frames, the four lower fields matched the PLAY template more closely than any of the other six reference pages. The comparison used the simulated T1 view with external clock. The captions alone were difficult to distinguish. This supports a return to PLAY. The camera did not follow each intermediate page.

USB transport cannot press KNOB BANK or turn K5 on this build. The complete seven-page traversal ran in simulation. This run did not test Bluetooth, individual physical pad sensors or a hardware rollback.

## Update and restoration

The normal OPEN update from [RC6B](rc6b-hardware.md) returned the [full RC6C build ID](verification.md#build-record) after reboot. Independent USB readbacks agreed. Two backups taken before the update, one after reboot and the final read matched byte for byte across 15 exported payloads. These include the active project, eight track sounds, four sound banks, the sample bank and the live mapping. The separately stored track roles are outside those exports.

All sixteen hardware sessions ended with the original working project restored. The host sent 198 paired test inputs. Final status showed REC off, master 016, external MIDI clock and a ready sample bank. The device reported zero dropped events, underruns, overruns and overloads. Private backups, device identifiers, camera frames and microphone audio are excluded from this repository.

The update and recovery rehearsals ran offline. The live update was forward only. The existing public RC5 installer targets a different build.
