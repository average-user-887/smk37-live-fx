# OPEN APP adapter: detached observer

This separate source-only experimental observer is based on the official M-VAVE [SMK37 OPEN source](https://github.com/m-vave/smk37_open/tree/931d8c0b8c07b0f8ab7a3b4904553a34575e18db), exact commit `931d8c0b8c07b0f8ab7a3b4904553a34575e18db`. It is deliberately inactive and does not change stock control ownership. There is no firmware build, flash instruction, audio processing or validated hardware mapping.

## Exact source seam

The official [scanner](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/board/scan.c#L161-L181) forwards signed relative encoder events. The [control dispatcher](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L246-L253) maps raw 0–6 to common 2,3,4,5,0,1,6; raw 7 is master. [The official browser simulator](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/sdk/Simulator.js#L899-L921) labels these K1–4, SELECT, PAGE, PRESET, MASTER. The fifth proposed effect-control position would therefore require an explicitly scoped reassignment of SELECT, not an assumed dedicated K5.

The official APP [button map](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/smk37_controls.c#L23-L28) and [stock HOME navigation](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/app/screen.c#L2244-L2252) do not establish a model-specific button labelled PATCH. HOME has immediate navigation behavior and other stock gestures. The requested PATCH identity must be positively resolved for the actual model before any active reassignment; this patch does not guess it.

## Scope of the patch

The patch inserts five blocks conditional on `SMK37_LIVE_FX_OBSERVER` into `app/smk37_controls.c`, upstream blob `e44470fa8b993bc316a239a821ec82e5396c1af2`. Removing only these blocks restores the exact original source bytes. This is a source comparison, not a target build or binary equivalence claim.

Even with the observer define, the initial binding is intentionally unconfigured (255), and the eligibility input is false. No event is consumed, no stock MIDI/keyboard path is changed, and no effect is applied. The observer derives detached intent only in the synthetic tests. Reset initializes the shadow state; panic and release cancel it. Physical model compatibility, gesture ownership, internal DSP and voice ownership remain unverified.

## Detached development-computer test

From the repository root, using a standard C99 compiler:

```sh
cc -std=c99 -Wall -Wextra -Werror -pedantic -Isrc -Iadapter/app src/live_fx_intent.c adapter/app/live_fx_probe.c adapter/tests/test_live_fx_probe.c -o /tmp/fx-probe-test
/tmp/fx-probe-test
```

This tests a synthetic button index, not a physical PATCH ID, and checks shadow state only. The original intent test in the root README remains separate.

For reviewing the diff against an independently obtained exact upstream source checkout, `git apply --check /path/to/observer-only.patch` checks the one existing-file modification. The original intent source/header and the two probe files would need to be placed under the upstream `app/` directory in an isolated source experiment. No target build is proposed here.

## Attribution and license

Original detached source and tests: GPL-3.0-only, see the repository's [LICENSE](../LICENSE). The patch is against M-VAVE's GPLv3 APP file, whose existing license notice and SDK linking exception are retained in the modified upstream file. See M-VAVE's exact [LICENSE.md](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/LICENSE.md) and [THIRD_PARTY.md](https://github.com/m-vave/smk37_open/blob/931d8c0b8c07b0f8ab7a3b4904553a34575e18db/THIRD_PARTY.md). No proprietary libraries, SDK or firmware binaries are distributed. This project is independent and not affiliated with M-VAVE.
