# SMK-37 Pro · Live FX RC6D

**Switch on and tap SEQ REC to catch an idea.** For a counted start, hold SEQ PLAY and tap SEQ REC. Play when REC appears. Tap REC again to hear the loop continue.

[Player’s guide](docs/play.md) · [Save and reopen](docs/play.md#save-and-reopen-a-project) · [Groovebox design](docs/groovebox.md) · [Build and test](docs/build.md) · [Qualification](docs/verification.md)

![A K5 turn from PLAY to RHYTHM while the same two steps stay on screen](docs/images/rc6-titles.png)

**Pro build `8832b7ec` is ready for a controlled hardware trial.** It has passed native builds and offline checks. The [most recent physical test](docs/rc6c-hardware.md) was on RC6C. RC6D has no public installer. The [published RC5 release](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5) has [different shortcuts](docs/play.md#if-the-keyboard-still-runs-rc5).

## What changed

- **Internal clock at every start.** Even an older saved external clock opens on INT. Follow another device for this session with SEQ, K5 to SYNC, K1 right to MIDI. K1 left returns to INT.
- **Larger page names.** Each actual page change with K5 displays a large title for 1.2 seconds. A double-height label remains below the grid. Cyan marks PLAY, RHYTHM and SYNC. Hold KNOB BANK and tap SEQ for the four amber advanced pages. Tap SEQ alone to return.
- **Project protection.** The SAVE screen shows the destination name and slot. Every occupied slot asks before replacement. Choosing a preset with unsaved edits leaves the current work in memory. A fifth help page covers saving.
- **Practice before you flash.** The [offline kit](packaging/README.md) runs the Pro's compiled control code. Loop Studio is silent. Its 16 practice slots survive the virtual restart button and clear when the tab reloads. The separate profile editor offers optional audio and MIDI input.

## Build a first loop

1. Start with low amplifier volume and connect headphones to the audio output. MIDI OUT carries data. PATCH opens on A01 with master at 016 / 127.
2. Tap **SEQ**. On **1/3 PLAY** choose **T1 KEYS**, turn **K2** down three clicks from 64 to **16**, then choose an FM program with **K3**. K4 sets the tempo.
3. Overlap **PLAY + REC**. Let the four beats pass, play a phrase and tap **REC** again. The loop continues.
4. Tap **NOTE REPEAT** to move to the pad track. Choose **T8 PADS** with K6 if needed. Set its length too. Tap **REC** during playback to overdub. Several drum parts can share a step. Finish with REC.
5. Turn K6 three steps left from T8 for **T5 PADS**. Pads 01–08 trigger the installed [sample slots](docs/play.md#play-and-load-samples). Load WAVs from a computer. The Pro has no microphone or line-input recorder.
6. Press **EFFECTS**. Cross the pickup points to use F1 cutoff, F2 drive, F3 reverb send and F4 delay send. K5 changes effect pages. FADER BANK switches to USB DAW CC20–23 and back.

![Count in, record a drum part and leave the take playing](docs/images/rc6-count-in.png)

**Hearing drums without recorded steps?** Check for LIVE or OFF beside LENGTH. End recording, select the track, hold KNOB BANK and tap PATCH. In SOURCE, leave K1 alone. Set K2 to PROJECT and tap SEQ. The role change can load the project sound. See [recording recovery](docs/play.md#if-length-or-recording-is-stuck).

## Save it and come back

End REC. On PATCH or SEQ tap **→**, choose a slot with **K6**, move the name cursor with K1 and change letters with K2. Tap **→** to save. On **REPLACE SLOT?**, check the existing title. Tap **→** again to replace it or **←** to back out. Wait for **SAVED**. To remember the slot for next time, stop playback, release the keys and pads and leave the Pro idle for three seconds before power-off.

At the next startup, tap **←** from PATCH. Turn **K1 left** to USER, then K6 if you want another slot. On **LOADED**, tap **SEQ** to edit. If you see **EDITS KEPT**, save the current work first. **SEQ PLAY** deliberately loads the selected arrangement over edits.

![Slot choice, overwrite prompt and USER recall](docs/images/rc6-projects.png)

## One layout

| Control | PATCH | SEQ page 1 |
| --- | --- | --- |
| K1–K4 | Four FM banks, then four sound parameters | Level, length, voice or kit part, tempo |
| K5 | Banks ↔ Sound | PLAY ↔ RHYTHM ↔ SYNC |
| K6 | Track | Track |
| K7 | Voice inside the bank | Step when editing |
| K8 | Master volume, boot level 016 / 127 | Master volume |
| EFFECTS | Open Assigned, Shared and Delay | Edit effects and return to SEQ |
| NOTE REPEAT | Switch to the pad part | Swap keys and pads during a take |

**Onboard help.** On PATCH ON with GRID off, hold KNOB BANK, tap ← and release both. K5 or → cycles PLAY, FX, PADS, SEQ and SAVE. Use ← to close the guide. Hold KNOB BANK alone for the temporary shortcut view and track colors.

![The three everyday pages with the permanent label under the grid](docs/images/rc6-simple.png)

## Development

Built on M-VAVE OPEN V01 with 128 FM programs for the SMK-37 Pro only. See the [control specification](docs/spec.md) and [verification record](docs/verification.md). The [adapter](adapter/README.md) applies to a pinned source archive. The [architecture](docs/architecture.md) covers MIDI and sound ownership. Read [Bluetooth status](docs/bluetooth.md), [factory differences](docs/factory.md) and [community research](docs/community.md). The OPEN demo arrangements are replaced by empty starters. Firmware packaging and recovery tests remain separate from the practice panel.

## Licenses

The independent controls, DSP, note recognition, PC editor and original build and test utilities use the [MIT license](LICENSE). File-level notices apply. The OPEN adapter and modified application use [GPLv3-only with M-VAVE’s SDK linking permission](licenses/m-vave/LICENSE.md). The proprietary engine, recovery resources and third-party components keep their [own terms](licenses/m-vave/THIRD_PARTY.md). Preserve these notices and the matching application source and scripts when redistributing a firmware workbench.

This is a community project. M-VAVE has not certified this firmware.
