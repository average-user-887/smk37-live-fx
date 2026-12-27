# SMK-37 Pro setup, backup and recovery

**Start with the firmware already on the keyboard.** If the goal is to control a DAW or plug-in, try the factory MIDI assignments first. For direct control of the onboard synth, the [SMK37 OPEN V01 development kit](https://github.com/m-vave/smk37_open) exposes the application code. It runs a different instrument application from the factory firmware. Installing OPEN can overwrite sounds and settings.

## What the factory controls do

The [SMK-37 Pro manual, PDF pages 5–7](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=5) describes two separate kinds of preset.

| Goal | Factory controls |
| --- | --- |
| Choose one of eight MIDI controller presets | Hold **GLOBE** and turn **K1**. |
| Control an external parameter | Configure fader messages in **MidiSuite**. **FADER BANK** switches between faders 1–4 and 5–8. Select the corresponding MIDI input in the host and use its MIDI Learn function. |
| Choose an internal voice | Hold **PATCH** and turn **K1–K4** to browse banks A–D respectively. |
| Edit the internal FM voice | **PARA** assigns **K1–K4** to algorithm, feedback, mono/poly and volume. |
| Edit the internal effects | **FX** assigns **K1–K4** to cutoff, distortion, reverb and delay. |

Before saving a new MIDI preset, record the old assignments and choose a spare slot. Test one fader at a time in a MIDI monitor. Verify the channel, controller number and full travel in both banks. A visible controller message confirms outgoing MIDI. The manual does not establish that arbitrary outgoing CC assignments also change the internal effects.

The [factory software page](https://www.m-vave.com/product?id=smk-37-pro) lists **MidiSuite** for configuration and **M-UPGRADE** for firmware maintenance. The [V016 release notes](https://yms-file-store.oss-cn-hongkong.aliyuncs.com/software/firmware/SMK-37Pro/SMK37Pro.txt) describe the **PATCH** menu's Local Control setting. Check it if the keys transmit MIDI but the internal FM sound is silent.

## What changes under OPEN

In [unmodified OPEN V01](https://github.com/m-vave/smk37_open#smk37-controls), the four faders set track levels. **FADER BANK** selects tracks 1–4 or 5–8. After a bank or project change, a fader takes control when it crosses the stored value. This is called pickup. **EDIT**, **ENV** and **FX** follow the focused instrument. These control names refer to OPEN functions and can differ from the printed labels.

Use the [Pro workbench](https://open.m-vave.com/releases/smk37/V01-fa2b726-07f2269d67d5/pro/smk37-workbench) disconnected to learn the factory-supplied OPEN behavior. Its browser preview has separate storage. It cannot validate custom code absent from that build, the physical faders or recovery on a particular unit.

## Before any device write

Use the [hardware readiness checklist](preflight.md) to record the bench evidence separately from the software tests.

- [ ] Read **SMK-37 Pro** on the enclosure. Record the current firmware family and version where available. USB enumeration or a generic loader name alone cannot establish the exact model and installed version. Keep Elite and other models' packages separate.
- [ ] **On factory firmware**, record the controller presets, channels, internal sounds, edited parameters and sequencer patterns you need. Preserve original voice files. Export data where the current software supports it and photograph settings that lack an export option. The manual describes patch import and does not document a complete device backup. Stop if irreplaceable material cannot be saved.
- [ ] **On OPEN**, save pending edits, then back up each used project slot individually. Export LIVE track voices separately. Read and export each independent DX7 library group A–D as a separate `.syx` file. Back up the sample bank separately as `.fm1s`. Projects omit sample audio. Record routing, clock and other preferences separately.
- [ ] Confirm files are readable outside the browser. Label each by firmware, slot and bank. Keep a second copy away from the workbench. Treat cross-firmware import as unverified.
- [ ] Keep the official Pro recovery package and matching workbench available offline. Compare their version and the package digest below. Confirm the upgrade protocol is supported by the installed firmware before committing to a migration.
- [ ] Use a reliable USB data cable and stable power. Stop playback, close competing MIDI applications and update pages, and isolate the intended keyboard. Allow uninterrupted power through the last verification step.

## Recovery boundaries

The Pro V016 SDK bytes have also been compared with the manufacturer download and the factory block embedded in the official offline Pro workbench. This was an offline file comparison only.

The [vendor recovery guide](https://github.com/m-vave/smk37_open#updates-and-recovery) describes the production-to-OPEN transition as a **force-mode migration**. It can erase data and still requires a compatible USB-MIDI handshake. Stop on a model mismatch or failed identification. A missing port, a busy port and a device that cannot enter the expected protocol need separate diagnosis.

**Restore factory V16** in the Pro workbench restores the matching stock V016 application and factory resources dated 2026-08-12. It does not recreate personal patches, controller presets, OPEN projects, sample banks or an arbitrary older firmware revision. The factory reset menu is a different operation. A working loader and compatible update path are still required. Recovery on modified or unresponsive hardware is unverified.

| Pro recovery reference | Value |
| --- | --- |
| [Vendor package](https://yms-file-store.oss-cn-hongkong.aliyuncs.com/software/firmware/SMK-37Pro/SMK-37%20Pro_016.fwsc) | `SMK-37 Pro_016.fwsc` |
| SDK copy | `SMK37-Pro-V16.fwsc`, 705,252 bytes |
| SHA-256 of SDK copy, checked against the [vendor manifest](https://github.com/m-vave/smk37_open/blob/main/sdk/manifest.json) | `2d98ce72530e71d617384963423820536f094501299e2cfec0a8d3c3fb6bcfb0` |

For an interrupted update, keep the same workbench version available and follow **Help → Device update**. If the device stops responding to the supported protocol, consult [M-VAVE support](https://forum.m-vave.com/) before attempting further writes. After a completed factory restore, wait for resource verification to succeed before power cycling. For an OPEN sampler showing **EMPTY**, check the sample bank first. Writing a replacement bank overwrites all eight slots.

## Publishing a modified build

- [ ] Keep the exact upstream revision with its matching binary SDK and manifest checks. Label the build as independent and Pro-specific. Identify changes and their dates.
- [ ] Retain the [GPLv3-only application license and SDK linking permission](https://github.com/m-vave/smk37_open/blob/main/LICENSE.md), [third-party and SDK notices](https://github.com/m-vave/smk37_open/blob/main/THIRD_PARTY.md#binary-sdk) and applicable component notices. The proprietary engine and recovery binaries have a separate permission limited to M-VAVE SMK37 Pro and Elite devices. Their source is not included.
- [ ] For firmware or a workbench containing firmware, supply the matching application source with modifications, licenses and build and installation scripts. Follow the [vendor packaging instructions](https://github.com/m-vave/smk37_open#build) and point `FM1_SOURCE_URL` to an immutable HTTPS archive of that exact source. A moving branch link cannot identify the release.
- [ ] State which checks actually ran. Distinguish application tests, a successful target build, physical control tests and a tested recovery.
