# SMK-37 Pro · Live FX RC6

**Make a loop from the playing screen.** Tap SEQ REC to start with keys and drums, or press SEQ PLAY + SEQ REC together for four beats and a take from step 01 on the selected track. Press REC to finish while the loop keeps playing.

[Player’s guide](docs/play.md) · [Knob map](docs/play.md#read-the-controls) · [Control specification](docs/spec.md) · [Verification](docs/verification.md) · [Build guide](docs/build.md)

![Live FX on the Pro simulator with patch banks, sound controls and a played chord](docs/images/rc6-strip.png)

**Local Pro preview · 040332b4.** Two clean builds agree. This candidate has passed offline checks. The physical keyboard has not been updated to RC6. The current [RC5 Pro release](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5) has a [different control map](docs/play.md#if-the-keyboard-still-runs-rc5). Do not use this build on an Elite.

## One layout

| Control | PATCH | SEQ page 1 |
| --- | --- | --- |
| K1–K4 | Four FM banks, then four sound parameters | Level, length, voice or kit part, tempo |
| K5 | Banks ↔ Sound | Pages 1–7 |
| K6 | Track | Track |
| K7 | Voice inside the bank | Step when editing |
| K8 | Master volume, boot level 016 / 127 | Master volume |
| EFFECTS | Open Assigned, Shared and Delay | Edit effects and return to SEQ |
| NOTE REPEAT | Switch to the pad part | Swap keys and pads during a take |

Start with the amplifier low and use the audio output. MIDI OUT carries data. A digital volume number cannot establish actual headphone loudness.

## The first bar

1. **SEQ** opens page 1. Set **K2** to 16. Turn **K3** on an FM track to find a voice.
2. Hold **SEQ PLAY**, tap **SEQ REC**, then release. Reverse order works as well. Wait for REC after four beats. Play the keys.
3. Tap **REC** to punch out. Tap **NOTE REPEAT** for T8 and set **K2** there too. Add drums with REC during playback, or overlap PLAY + REC for a counted restart.
4. For a lane editor, end the take, hold **KNOB BANK** and tap **NOTE REPEAT**. K3 chooses a drum. A pad toggles that part at that step. Repeat the shortcut to return to playable pads.

![Drum track, layered hits and the explicit grid](docs/images/rc6-layers.png)

The kit can stack eleven parts on one step. The 16 physical pads include five alternate triggers. Each cell has one shared velocity. Tracks can loop over one to four bars of 4/4. The new start gesture rewinds the common transport and keeps existing steps. Pitched input can replace a chord on a step. Ordinary live REC allows keys and drums together. The counted gesture filters local attacks to the part in focus. External MIDI follows its configured routing.

## Help and practice

On PATCH ON, hold **KNOB BANK** and tap **←**. Turn K5 or press → to see PLAY, FX, PADS and SEQ. Press ← to exit. Open **EFFECTS** directly and turn K5 for its three pages. The four faders start on cutoff, drive, reverb send and delay send. Tap FADER BANK for USB DAW CC20–23. Manual assignments last until restart. See [profiles](docs/profiles.md).

![PLAY and FX guide](docs/images/rc6-guide1.png)
![PADS and SEQ guide](docs/images/rc6-guide2.png)

The [preview kit](packaging/README.md) contains a silent Loop Studio, the profile editor and an illustrated guide. Loop Studio runs the matched WebAssembly module, including the LCD and sequencer, with no updater or Web MIDI. The editor offers optional local monitoring and MIDI access separately.

## Development

Built on M-VAVE OPEN V01 with 128 FM programs. The [adapter](adapter/README.md) applies to a pinned source archive. The [architecture](docs/architecture.md) covers MIDI and sound ownership. Read [Bluetooth status](docs/bluetooth.md), [factory differences](docs/factory.md) and [community research](docs/community.md). The OPEN demo arrangements are replaced by empty starters. Firmware packaging and recovery tests remain separate from the practice panel.

## Licenses

The independent controls, DSP, note recognition, PC editor and original build and test utilities use the [MIT license](LICENSE). File-level notices apply. The OPEN adapter and modified application use [GPLv3-only with M-VAVE’s SDK linking permission](licenses/m-vave/LICENSE.md). The proprietary engine, recovery resources and third-party components keep their [own terms](licenses/m-vave/THIRD_PARTY.md). Preserve these notices and the matching application source and scripts when redistributing a firmware workbench.

This is a community project. M-VAVE has not certified this firmware.
