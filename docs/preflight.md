# Installing or recovering Live FX RC5

> This page documents the released RC5 installer only. [RC6C](rc6c-hardware.md) and [RC6B](rc6b-hardware.md) were tested separately on one Pro. The [RC6D qualification record](verification.md) covers the private candidate and remaining checks. Use only a matching installer and guide.

**SMK-37 Pro only.** Check the label on the instrument. A loader name alone cannot identify the hardware. One Pro was updated from RC4 to an RC5 preview, then from that preview to this build. The workbench verified the firmware and sample bank. A separate USB read matched the full build ID. USB captured keys and all 16 pad numbers during free play. Compare IDs when both screens say RC5. See the [actual test record](verification.md) before deciding whether to install it on another unit.

If you only want to explore, open **02-RC5-Performance-Panel.html** or **03-RC5-Editor.html**. Neither page can flash a device. The workbench in **01-Live-FX-RC5-Pro.html** can.

## Before changing anything

1. **Identify the instrument and its current application.** Read SMK-37 Pro on the enclosure. Confirm the installed version and whether you have factory firmware or OPEN. Stop if the model or the supported update route is unclear.
2. **Back up anything you want to keep.** Follow the [factory and OPEN backup guide](factory.md#before-any-device-write). On OPEN include projects, LIVE sounds, all four DX7 banks and the independent sample bank. A project does not contain sample audio. Reopen your backups and keep a second copy.
3. **Keep a recovery copy.** Retain your previous matching workbench and the [official Pro workbench](https://open.m-vave.com/releases/smk37/V01-fa2b726-07f2269d67d5/pro/smk37-workbench). Check the [V016 reference](factory.md#recovery-boundaries). V016 restores the factory software and resources. Your personal material must come from separate backups. An interrupted update that loses the USB loader may require service.
4. **Verify the release.** Get the Pro ZIP and SHA256SUMS.txt from the [RC5 release](https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5). Verify the ZIP digest, extract everything, then verify the workbench against [the reference hashes](verification.md#build-record). On Windows PowerShell, run these commands from the respective folders.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'SMK37-Live-FX-RC5-Pro.zip'
Get-FileHash -Algorithm SHA256 -LiteralPath '01-Live-FX-RC5-Pro.html'
```

5. **Prepare the connection.** Use reliable power and a direct USB data cable. Disconnect other MIDI instruments, stop playback, close DAWs and other MIDI clients, and prevent sleep. Keep the keyboard idle throughout the transfer.

## From RC4 on a Pro

Use this normal OPEN path for an identified RC4 or earlier RC5 preview. A pending transfer must be finished with the same build.

1. Open the extracted **01-Live-FX-RC5-Pro.html** in a desktop browser with Web MIDI and SysEx support. Use Chrome or Edge. If local files are blocked, use a trusted loopback server serving only the extracted release folder. Keep the same URL through the update. Select **Device update**.
2. Click **Connect device** and review the browser’s MIDI permission request. Verify the Pro and the firmware details. The manufacturer’s page title and V01 version refer to the OPEN base. Match the RC5 build ID beginning with `495fbac4`. A factory, unknown or mismatched target needs separate identification.
3. Only after verifying backups, check the backup box and choose **Start update**. Leave migration, factory restore and forced updates closed. Do not disconnect, switch images or navigate away during a write.
4. If the workbench explicitly reports **OTA mode is ready** and asks to reopen, keep power and USB connected. Reopen that exact page. Choose **Connect device** again. Verify the physical label and the single target again before acknowledging the model and resuming **Start update**. An OTA loader label cannot independently certify the hardware.
5. Wait for automatic reboot and completion of the firmware and sample bank checks. The OTA instructions at the top may still describe the earlier handoff. Read the current completion status below the buttons. Once the firmware and sample bank are ready, close the updater. No extra sample initialization is needed for a healthy bank.

## Coming from stock or recovering

Factory-to-OPEN migration is a different procedure and may replace settings, resources or samples. Follow [M-VAVE’s update and recovery instructions](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/README.md#updates-and-recovery) for your exact model and version. Do not force an unknown device or use a Pro package on an Elite.

If a transfer stalls or fails, keep power and USB steady, save the error privately and follow **Help → Device update** in the same version of the workbench. Use the supported resume route only when instructed. **Restore factory V16** is a separate, destructive operation. The offline checks do not prove physical recovery on your device. If the loader is unavailable or the model cannot be identified, stop and contact [M-VAVE support](https://forum.m-vave.com/).

## First play check

At low volume, verify PATCH SELECT, PATCH ON, A01 and a clean key release. Open STEPS or PRESETS and tap PATCH alone to return. Check held notes and a familiar chord. Try the [player’s guide](play.md), 16 drum pads, last-hit line, semitone up and reset, KNOB BANK overlay, fader pickup and FX/DAW switch. Test USB and BLE with independent receivers. Check each saved project and sample you rely on before taking the instrument on stage.
