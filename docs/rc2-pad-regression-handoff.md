# RC2 pad regression — continuation handoff (2026-12-28)

## Status and source of truth
- Public repository: https://github.com/average-user-887/smk37-live-fx
- At handoff, the local checkout was clean on `main`; local HEAD, origin/main and a live remote ref read all matched `b1c3d6c4287646c4373058c03d4eee431f5c004b` (RC2). No uncommitted source, no missing push.
- Previous RC1-related baseline: `248dc8cc81732055e7106bb55ccb9ef756f1bd54`. RC1 booted on a physical SMK-37 Pro after migration from V016; physical pad note delivery was not fully qualified.
- The owner reports broken pads in RC2. The exact symptom (all pads, only last five, LEDs, internal audio, USB MIDI, BLE MIDI, wrong notes, or release events) has not yet been classified. Do not equate lighting with note delivery or assume the hardware scanner is defective.
- This handoff is a documentation-only branch. No source fix, firmware package, device write, flash, release, or hardware test was made by the reviewing assistant.

## Verified source findings
RC2 is one commit ahead of the RC1-related baseline. Compare:
https://github.com/average-user-887/smk37-live-fx/compare/248dc8cc81732055e7106bb55ccb9ef756f1bd54...b1c3d6c4287646c4373058c03d4eee431f5c004b

- RC2 changed pad event/light UI, color animation, screen captions and printed panel labels (see `src/live_pad_lights.h`, `adapter/page-faders.patch`, `adapter/tests/test_dispatch.c`, `tools/test-pad-lights.cjs`, `tools/prepare.py`). The physical ADC scanner and board panel source were not changed relative to the prior baseline.
- Default A01 uses T1 DX7 keys and T8 GROOVE_808 pads (`adapter/app/performance_presets.c` in the prepared OPEN application). The exact upstream OPEN V01 source is pinned at `931d8c0b8c07b0f8ab7a3b4904553a34575e18db`: https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db.
- In the pinned upstream `web/engine/sound.c`, the default groove mapping returns note 128 for pad index >= `GROOVE_DRUMS` (11); the native control `play()` rejects note >=128. So pads 12–16 are unassigned in the default 808 voice, while RC2 deliberately lights all 16. If only the last five glow without sound, that is an expected mapping/visual mismatch, not evidence that the scanner broke. Confirm another appropriate pad mapping before classifying it as a hardware failure.
- If all valid pads fail, the new animation hook is a plausible hardware-only timing regression: repeated LED dirty/update work on SPI1 may starve a control task draining the 256-entry scan queue from SPI2; overflow handling can clear pending events. This is a hypothesis, not a measured cause. Do not alter the ADC scanner or transport to mask it.
- `tools/test-pad-lights.cjs` captures MIDI events but does not assert all expected pad note-on/off events. Existing simulator tests exercise selected pads, not all physically valid pad/channel/velocity/release paths. Offline RC2 pass is not physical validation.

## Next bounded work
1. Establish exact owner symptom and the exact installed RC/build identity before touching hardware. Record valid pads 1–11 and unassigned 12–16 separately; internal sound, USB and BLE independently; velocity, held/released notes and lights. Test on a known mapped track rather than treating all 16 as equivalent on GROOVE_808.
2. Keep the vendor V016 recovery route and RC1 comparison intact. Create an isolated candidate branch from current `main`; do not overwrite existing packages, factory backups, reserved flash layouts or loader/model checks. Do not publish proprietary SDK/firmware, personal logs or credentials.
3. Add a regression test that asserts actual note-on/note-off and velocity/track/channel ownership for *all valid* pad indices while verifying expected silence for unassigned pads and independent lighting. Check no duplicate/stuck notes; held/released behavior should be balanced. Include LED updates under an injected heavy event pattern; observe queue/overflow, don't infer timing from simulation.
4. If the symptom still points to RC2 animation, make a minimal A/B candidate that retains RC2 printed labels and restores only the known prior pad-color/animation hooks. Keep scanner, routing, BLE, synth, firmware model, SDK and memory layout unchanged. Compare before/after host dispatcher and WASM tests; preserve any failure, don't stack unrelated patches.
5. Use the existing offline preparation/build/test instructions in [docs/build.md](../docs/build.md), [docs/verification.md](../docs/verification.md), [docs/preflight.md](../docs/preflight.md), and [docs/factory.md](../docs/factory.md). Generate a newly named Pro candidate with exact build identity and checksum and independently review all changes before proposing a physical test.
6. Physical low-volume note/LED/USB/BLE test, updater operation, and any firmware flash or rollback require fresh owner authorization, confirmed model and appropriate backups/recovery readiness. The public source repo contains no updater payload or automatic keyboard writes. Do not initiate device operations automatically. Do not call a simulator pass a hardware pass.

## Workbench
The official pinned Pro playback/update workbench (vendor firmware and recovery, **not** a custom RC2 package):
https://open.m-vave.com/releases/smk37/V01-fa2b726-07f2269d67d5/pro/smk37-workbench

Custom playback and RC2 workbench bundles were built locally and are not hosted in this source-only repo. The prior temporary HTTP server was closed; use the owner's verified local files, or ask before starting another local server.

— Dottie
