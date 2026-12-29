# SMK-37 Pro · Live FX RC6E

**Switch on and tap SEQ REC.** Count four beats, play on 01 and tap REC again. The loop continues. Tap NOTE REPEAT for the drum kit. Tap REC to layer a beat.

[Player’s guide](docs/play.md) · [Drums](docs/play.md#program-the-drum-grid) · [Samples](docs/play.md#play-and-load-samples) · [Projects](docs/play.md#save-and-reopen-a-project) · [Build](docs/build.md) · [Verification](docs/verification.md)

![The two rows mirror the pads. Small corner numbers leave the middle for pitches, stacked drums or samples.](docs/images/rc6-layers.png)

**Pro candidate `d92ccecf` is ready for a controlled hardware trial.** Two clean builds and the offline checks passed. The [most recent physical trial](docs/rc6c-hardware.md) used RC6C. RC6E has no public installer. If your keyboard runs [RC5](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5), follow the [RC5 controls](docs/preflight.md#first-play-check).

## Make a second version

- **Hold REC** for one pass of the current track. On a running loop, watch ARM change to REC on step 01.
- **Hold NOTE REPEAT** from SEQ PLAY on T8 or T5 for the matrix. K3 picks a lane. The pads edit time.
- **Hold SEQ**, release, then turn K1 right one click for DUP BAR. K2 picks the bar. Stop and confirm twice with GLOBE.
- **From MIX tap →** for SAVE. While stopped turn K3 right for a free destination, then tap GLOBE to save a copy.
- **From MIX tap ← twice** for [eight live scenes](docs/play.md#perform-with-live-scenes). K1 picks a slot, GLOBE stores mutes and solos, pads 01–08 recall them. Scenes last until project load or restart.

![One pass, duplicate bar and Save As on the 240 × 240 display](docs/images/rc6-create.png)

## Where your hands go

| To do this | Use |
| --- | --- |
| Get home | **PATCH**. K1–K4 browse four FM banks. **→** opens four sound parameters. |
| Turn pages | **← →** under the screen, including in help and editors. The title grows briefly in SEQ. |
| Play or record | Tap **SEQ PLAY** to pause or resume. Hold to silence and rewind. Tap **SEQ REC** to record or finish. |
| Change length or voice | Tap **SEQ**. K1 level, K2 length, K3 voice or part, K4 tempo. **→** for swing, click and count. |
| Change tracks | Choose keys or pads with **NOTE REPEAT**. Turn K6 after finishing the take. |
| Edit individual steps | **←** once from SEQ PLAY opens STEP. Tap REC while stopped for step entry. K7 moves the cursor. |
| Toggle steps with pads | Hold **NOTE REPEAT** for GRID. The two rows match the physical pads. Hold again to play sounds. |
| Move pitch or volume | K5 shifts semitones on PATCH. K8 stays master. Power-on volume is 016/127. |
| Mix live | F1 cutoff, F2 drive, F3 reverb, F4 delay. **FX** opens effects and assignments. **FADER BANK** switches FX and USB CC20–23. |
| Find a shortcut | Tap **KNOB BANK**. Browse eleven help pages with the arrows. Tap KNOB BANK again to return. |

![A new project, a chord as played and a sound edit](docs/images/rc6-ready.png)

## From a first take to a saved project

- **Keys.** Start on T1 with the internal clock. A new pattern runs for one bar. Every track can loop independently for one to four bars. Older arrangements keep their recorded lengths.
- **Drums.** One T8 step can hold 11 different drum sounds. The complete stack appears on STEP. If the track says LIVE, [switch its role to PROJECT](docs/play.md#if-length-or-recording-is-stuck).
- **Samples.** From T8 PADS turn K6 left three clicks for T5. Pads 01–08 trigger the shared bank. REC stores hits and velocity. Load audio from a WAV on a computer.
- **Mix.** Tap GLOBE. The upper pads mute, the lower ones solo. FADER BANK selects the four tracks under the controls.
- **Keep it.** From MIX, tap → for SAVE or ← for OPEN. K4 chooses a slot. GLOBE confirms. Check the existing name before a second tap replaces a slot or discards unsaved work. PATCH cancels.
- **MIDI.** Stop, release the notes and hold GLOBE. Tap a printed CHN key to set the keyboard channel, a pad for the pad channel or SYNC above PRE 1 to switch clocks. Each power-up returns to INT.

![The current destination, a replacement decision and a preview of the saved arrangement](docs/images/rc6-projects.png)

## Try the layout offline

The [practice kit](packaging/README.md) runs the Pro's compiled control code. Loop Studio is silent. Its 16 virtual slots survive Restart in the tab. **Export .fm1** before reloading or closing the page. A separate profile editor supports optional audio and MIDI input. The [design](docs/groovebox.md) explains the 240 × 240 display, physical controls and memory budget.

## Development

Built on M-VAVE OPEN V01 with 128 FM programs for the SMK-37 Pro only. See the [control specification](docs/spec.md) and [verification record](docs/verification.md). The [adapter](adapter/README.md) applies to a pinned source archive. The [architecture](docs/architecture.md) covers MIDI and sound ownership. Read [Bluetooth status](docs/bluetooth.md), [factory differences](docs/factory.md) and [community research](docs/community.md). The OPEN demo arrangements are replaced by empty starters. Firmware packaging and recovery tests remain separate from the practice panel.

## Licenses

The independent controls, DSP, note recognition, PC editor and original build and test utilities use the [MIT license](LICENSE). File-level notices apply. The OPEN adapter and modified application use [GPLv3-only with M-VAVE’s SDK linking permission](licenses/m-vave/LICENSE.md). The proprietary engine, recovery resources and third-party components keep their [own terms](licenses/m-vave/THIRD_PARTY.md). Preserve these notices and the matching application source and scripts when redistributing a firmware workbench.

This is a community project. M-VAVE has not certified this firmware.
