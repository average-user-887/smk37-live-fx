# SMK-37 Pro fader mappings

## Which firmware do you need?

**For a software synth or DAW**, start with the factory firmware. MIDI Suite can assign outgoing messages to the four sliders. FADER BANK selects the second set of four assignments. Use MIDI Learn in the receiving instrument to bind a slider to a parameter. The [SMK-37 Pro manual, page 5](https://mvave.com.br/downloads/manuais-mvave/pdf/midi/004-smk-37-pro.pdf#page=5) documents those messages. It leaves open whether the same assignments can edit arbitrary parameters of the built-in synth.

**For standalone patch editing**, [M-VAVE OPEN V01](https://github.com/m-vave/smk37_open) is a separate firmware with application source, a matching binary SDK and a browser workbench. Its default faders mix tracks 1–4 or 5–8. The app already handles *pickup*. After a bank change or project load, the slider must reach the stored value before it takes control. This protects the sound from a sudden jump.

## How community builds use the four sliders

These are alternative instruments. Each row describes the project's own documentation. The mappings have not been independently tested on hardware here.

| Build | What the player can change | Design idea |
| --- | --- | --- |
| [OberVave](https://github.com/zvenson/obervave/blob/main/SMK37.md#the-faders) | Bank A controls cutoff, resonance, envelope amount and release. Bank B controls chorus, delay, reverb and master level. | Keep tone and effects on separate banks. |
| [MB-1](https://github.com/leonardolopezchavira/minibrute-fm1/blob/main/app/docs/MANUAL.md#on-the-smk-37) | Four banks cover the oscillator mix, filter envelope, amp envelope and a mix of noise and effects. | Show which direction to move each slider to reach its stored value. |
| [ChoralRoot](https://github.com/Quixotic7/ChoralRootFM1/blob/main/SMK37.md) | The same four sends control drive, chorus, delay and reverb for chords in bank A and bass in bank B. | Keep the parameter order fixed when switching parts. |

## What to verify before using a new build

- **Pickup.** Load a patch with a high saved value while its slider is low. Move the slider slightly. The value should stay put until the slider reaches it. Repeat in the opposite direction and after changing banks or tracks.
- **Model.** M-VAVE publishes distinct Pro and Elite packages. The [OPEN recovery notes](https://github.com/m-vave/smk37_open#updates-and-recovery) warn that the loader name alone cannot identify the model.
- **Data.** Keep verified backups from the same keyboard private. The [community hardware notes](https://github.com/fm1-dev/wiki/blob/master/docs/SMK-37.md#flash-and-calibration) report that returning to stock with blank preset storage can erase calibration and pairing data. A [factory firmware download](https://www.m-vave.com/download) cannot recreate a particular keyboard's calibration, presets or wheel settings.
