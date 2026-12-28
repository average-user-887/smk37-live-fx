# SMK-37 Pro · Live FX RC6C

**Tap SEQ.** Choose a loop length with **K2** and a sound with **K3**. Hold **SEQ PLAY** and tap **SEQ REC**. Play after the fourth click. Tap REC again to hear your loop continue.

[Player’s guide](docs/play.md) · [Knob map](docs/play.md#read-the-controls) · [Sampler](docs/play.md#play-and-load-samples) · [Layer T5 over T8](docs/play.md#layer-samples-over-drums) · [Hardware results](docs/rc6c-hardware.md) · [Build guide](docs/build.md)

![PLAY, RHYTHM and SYNC in the Live FX RC6C simulator](docs/images/rc6-simple.png)

**RC6C · a8707154 · tested on one Pro.** K5 now stops at the ends of three everyday pages. **KNOB BANK + SEQ** opens MIDI TRK, MIDI OUT, STEP and LOCKS. Turn K5 within this group. Tap **SEQ** to return to PLAY. In the STEP and LOCKS editors, entering GRID keeps the editor on screen so tapping a pad selects a step without changing the pattern.

**What passed on the Pro.** With T8 set to PROJECT, the recorder captured all 16 drum inputs across 11 parts and all eight T5 sample slots. A mixed take replayed keys, drums and samples from the same downbeat. External clock loss cleared REC and preserved the take. The [hardware report](docs/rc6c-hardware.md) separates the USB and camera checks from the seven-page simulator test.

For RC6B use the [older hardware report](docs/rc6b-hardware.md) and [seven-page map](docs/play.md#on-rc6b). The [public RC5 installer](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5) has a [different control map](docs/play.md#if-the-keyboard-still-runs-rc5).

## If drums play but the loop stays empty

- **Length will not move.** Select T8 PADS with NOTE REPEAT. Hold KNOB BANK and tap PATCH. Leave K1 alone. Turn K2 to PROJECT and tap SEQ. K2 now sets the loop length.
- **Waiting for MIDI.** For solo playing, turn K5 to SYNC (3/3 in RC6C or 5/7 in RC6B) and set K1 to INT. To follow external equipment, leave the setting alone and supply clock.
- **Try again.** Hold SEQ PLAY and tap SEQ REC. Wait for REC, then play. If the external clock disappears, RC6B and RC6C turn recording off. On RC6, check REC and disarm it before playing again.

![The RC6C simulator shows a LIVE track, a role change and an external clock wait](docs/images/rc6-recovery.png)

See [length and recording help](docs/play.md#if-length-or-recording-is-stuck) for each build.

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

Start with the amplifier low and use the audio output. MIDI OUT carries data. A digital volume number cannot establish actual headphone loudness.

## The first bar

1. **SEQ** opens page 1. Set **K2** to 16. Turn **K3** on an FM track to find a voice.
2. Hold **SEQ PLAY**, tap **SEQ REC**, then release. Reverse order works as well. Wait for REC after four beats. Play the keys.
3. Tap **REC** to punch out. Tap **NOTE REPEAT** for T8 and set **K2** there too. Add drums with REC during playback, or overlap PLAY + REC for a counted restart.
4. For a lane editor, end the take, hold **KNOB BANK** and tap **NOTE REPEAT**. K3 chooses a drum. A pad toggles that part at that step. Repeat the shortcut to return to playable pads.

![Drum track, layered hits and the explicit grid](docs/images/rc6-layers.png)

The kit can stack eleven parts on one step. The 16 physical pads include five alternate triggers. Each cell has one shared velocity. Tracks can loop over one to four bars of 4/4. The new start gesture rewinds the common transport and keeps existing steps. Pitched input can replace a chord on a step. Ordinary live REC allows keys and drums together. The counted gesture filters local attacks to the part in focus. External MIDI follows its configured routing.

## Sample playback

From **T8 PADS** with GRID off, turn **K6 three clicks left**. On the factory **T5 PADS** track the top row plays eight sample slots. Tap PARA to edit. The sequencer stores triggers. A phone or computer records the audio for a new WAV. Use the full Workbench to [back up the shared bank and import your own sounds](docs/play.md#bring-in-a-wav).

![Sample track and both PARA pages in the RC6C simulator](docs/images/rc6-sampler.png)

## Help and practice

On PATCH ON, hold **KNOB BANK** and tap **←**. Turn K5 or press → to see PLAY, FX, PADS and SEQ. Press ← to exit. Open **EFFECTS** directly and turn K5 for its three pages. The four faders start on cutoff, drive, reverb send and delay send. Tap FADER BANK for USB DAW CC20–23. Manual assignments last until restart. See [profiles](docs/profiles.md).

![PLAY and FX guide](docs/images/rc6-guide1.png)
![PADS and SEQ guide](docs/images/rc6-guide2.png)

The [preview kit](packaging/README.md) contains a silent Loop Studio, the profile editor and an illustrated guide. Loop Studio runs the matched WebAssembly module, including the LCD and sequencer, with no updater or Web MIDI. The editor offers optional local monitoring and MIDI access separately.

## Development

Built on M-VAVE OPEN V01 with 128 FM programs for the SMK-37 Pro only. See the [control specification](docs/spec.md) and [verification record](docs/verification.md). The [adapter](adapter/README.md) applies to a pinned source archive. The [architecture](docs/architecture.md) covers MIDI and sound ownership. Read [Bluetooth status](docs/bluetooth.md), [factory differences](docs/factory.md) and [community research](docs/community.md). The OPEN demo arrangements are replaced by empty starters. Firmware packaging and recovery tests remain separate from the practice panel.

## Licenses

The independent controls, DSP, note recognition, PC editor and original build and test utilities use the [MIT license](LICENSE). File-level notices apply. The OPEN adapter and modified application use [GPLv3-only with M-VAVE’s SDK linking permission](licenses/m-vave/LICENSE.md). The proprietary engine, recovery resources and third-party components keep their [own terms](licenses/m-vave/THIRD_PARTY.md). Preserve these notices and the matching application source and scripts when redistributing a firmware workbench.

This is a community project. M-VAVE has not certified this firmware.
