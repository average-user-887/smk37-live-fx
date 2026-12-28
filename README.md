# SMK-37 Pro · Live FX RC5

Power on at **PATCH SELECT**, play A01 and shape it with the four faders. **Live FX** is independent firmware for the **M-VAVE SMK-37 Pro**. It adds hands-on controls to OPEN V01, with 128 FM voices, programmable knobs, note and chord display, and a shortcut guide you can leave open while you play.

[**Download RC5 for Pro**](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5) · [Player’s guide](docs/play.md) · [Installation and recovery](docs/preflight.md) · [Test record](docs/verification.md) · [Build from source](docs/build.md)

![RC5 simulator screens showing PATCH ON at power-up, a held chord with the latest pad hit, and KNOB BANK help](docs/images/patch.png)

**Release candidate for Pro only.** RC5 `495fbac4` booted on a physical SMK-37 Pro. The workbench verified the firmware and sample bank, and a separate USB read matched the full build ID. The PC received keys and all 16 pad numbers. The scripted shortcut and display checks ran in the simulator. [See which controls were checked](docs/verification.md#windows-usb-check). A physical return to factory firmware remains untested. Back up before any update. Never install on an Elite.

## Try it without flashing

Extract **SMK37-Live-FX-RC5-Pro.zip** from the release. Open **00-Start-here.html** for the playing guide, or [download the printable shortcut card](https://github.com/average-user-887/smk37-live-fx/releases/download/v0.1.0-rc.5/Live-FX-RC5-Shortcuts.pdf).

- **02-RC5-Performance-Panel.html** runs the actual RC5 panel code and LCD locally. Try a pad, change the lighting, transpose or pin the guide. It is silent and requires no hardware permissions.
- **03-RC5-Editor.html** lets you design assignments, preview sounds and export a profile. Choose **Virtual Pro**, enable audio at low volume and play a key. Press **?** for shortcuts. Optional physical MIDI input is receive-only.
- **01-Live-FX-RC5-Pro.html** is the firmware workbench. It can write to a keyboard. [Read the preflight guide](docs/preflight.md) before choosing **Device update**.

## What changed in RC5

**One tap back to playing.** From STEPS, PRESETS or MIX, tap **PATCH** by itself. It goes to the FM keyboard track without loading the highlighted preset. On the playing screen PATCH toggles the layer. The left arrow remains a navigation button outside the guide.

**Read the chord as you play.** The PATCH screen shows held keys alongside the chord name, and the STEPS footer follows the same keys. The firmware and editor recognize 26 chord shapes, including inversions and extended chords. [How to read the note line](docs/play.md#read-notes-and-chords)

**All 16 pads play on the default 808 kit.** The last five give the kick, snare, low tom, cymbal and closed hat a second position. The kit still has 11 distinct voices. The LCD shows the last pad, its MIDI number and velocity alongside the held-key line. [Full pad map and recording behavior](docs/play.md#play-all-16-pads)

**Change key without editing a voice.** Hold **KNOB BANK** and tap **OCTAVE −** or **OCTAVE +** for a semitone. Press both OCTAVE buttons with KNOB BANK held to reset. The offset covers ±12 semitones on new pitched key strikes while PATCH is on.

**Keep the shortcuts in sight.** With PATCH ON and step mode off, hold **KNOB BANK**, tap **←**, then release both. Press **→** to cycle PLAY, FX and PADS. Press **←** to exit. Holding KNOB BANK alone still gives momentary help and track colors.

![The three on-device RC5 help pages rendered by the simulator](docs/images/guide.png)

The three-page guide replaces the light test shortcut. RC5 removes the LED test code, remote test command and camera bench. It keeps the [RC4 driver timing](docs/rgb-driver.md), velocity glow and four saved lighting modes. Removing the diagnostics recovered 1,248 bytes. The new controls, navigation, help and chord display use 1,376 bytes, leaving 285 bytes of application space.

## First minute at the keyboard

| To do this | Use these controls |
| --- | --- |
| Play or leave the performance layer | Tap PATCH once to return from STEPS or PRESETS. On the playing screen, tap it to toggle the latch. |
| Browse voices | Turn K1–4 for banks A–D. Each has 32 slots. |
| Shape a voice | Turn K5–8 for algorithm, feedback, mono/poly and level with the default profile. |
| Shape the mix | F1 cutoff, F2 drive, F3 reverb send, F4 delay send. Cross the displayed target to pick up a slider. |
| Control a DAW | Tap FADER BANK on PATCH for USB CC20–23. Tap again for FX. |
| Reassign controls | Hold KNOB BANK and turn K5–8 to bind F1–4. Also hold FADER BANK to assign the knobs instead. |
| Change pad colors | GLOBE, then K6. Choose Split Rows, Together, Rainbow Glow or D1 Shimmer. Exit MIX and return to PATCH. |
| Stop a stuck note | Press ← and SEQ PLAY together. |

Manual bindings last until restart. The [four profiles and 22 targets](docs/profiles.md) let you design a repeatable startup layout. The [Bluetooth guide](docs/bluetooth.md) explains how to read USB, BLE and the Q counter. Confirmation in a receiving app is a separate check.

## For developers

Start with the [control specification](docs/spec.md), [architecture](docs/architecture.md) and [Pro adapter](adapter/README.md). The [build guide](docs/build.md) pins the source and SDK, explains the identity checks and covers the native and WebAssembly tests. The release includes the matching application source with the installation scripts. [Rebuild the offline kit](packaging/README.md) to generate the guides, editor and verified archive. [Earlier community work](docs/community.md) informed the design.

The 16 OPEN demo arrangements are replaced by empty performance starters. All 128 factory FM fallback voices fit without moving the project, sample or recovery regions. Read [Factory and OPEN differences](docs/factory.md) for the migration tradeoffs.

## Licenses

The independent controls, DSP, note recognition, PC editor and original build and test utilities use the [MIT license](LICENSE). File-level notices apply. The OPEN adapter and modified application use [GPLv3-only with M-VAVE’s SDK linking permission](licenses/m-vave/LICENSE.md). The proprietary engine, recovery resources and third-party components keep their [own terms](licenses/m-vave/THIRD_PARTY.md). Preserve these notices and the matching application source and scripts when redistributing a firmware workbench.

This is a community project. M-VAVE has not certified this release.
