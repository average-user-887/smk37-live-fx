# A playable panel for the SMK-37 Pro

**RC6D · c3204b03 · 28 December 2026.** The [panel contract](spec.md) defines behavior. The [playing guide](play.md) explains it at the keyboard. The [test record](verification.md) separates offline results from the remaining physical trial.

## Begin at the instrument

The first sketch started with an empty 240 × 240 square and a drawing of the two pad rows. The [manufacturer photograph](https://www.m-vave.com/images/productInfo/smk-37-pro-1.webp), [panel manual](https://manualf.oss-cn-hongkong.aliyuncs.com/manual/MIDI-KEYBOARD/SMK-37PRO.pdf#page=6) and [front panel photograph](https://images.squarespace-cdn.com/content/v1/68c405ee5f7cbd3403fe64af/3523dbff-3e18-4f1d-a550-f0f31cfd2486/IMG_0761.jpeg) establish where the fingers land. The boxed SYNC position over PRE 1 was also checked against a physical Pro. Live FX assigns its own actions to these controls.

| Frequency | Interaction | Cost |
| --- | --- | --- |
| Every take | Play, record, finish, switch keys and kit, open FX, get home, open help | One button |
| While playing | Change a visible value or ride a fader | Move the control |
| While editing | Next or previous view | One arrow, wrapping, same direction in every group |
| Occasionally | GRID, full sound editor, arpeggiator editor, tools, rewind | Hold one button for 600 ms |
| Setup | Printed CHN, pad channel or printed SYNC | Hold GLOBE and tap the target at rest |
| Replace content | Save to an occupied slot, load over edits, switch engine, paste, clear | Read the target and confirm twice |

Tap and hold actions are exclusive. A completed hold consumes its release. Onboard help returns to the view beneath it. K8 controls master volume even there. Recording is possible at power-on without first finding a track, clock or menu. New tracks are 16 steps. Existing projects keep their own lengths and count preferences.

## One screen, one task

![The playhead, four controls and a title change share one layout](images/rc6-titles.png)

| Pixels from the top | Job |
| --- | --- |
| 0–19 | Track, keyboard or pad focus, edits, tempo, clock, master and transport. During a take the count and position take precedence. |
| 20–50 | Title and place within the arrow group. Each SEQ change gets a 3× title for 1.2 seconds, then the 2× name stays. |
| 51–159 | The subject of the edit, such as a voice, chord, pattern, mixer, project preview, echo train or LFO waveform. |
| 166–215 | K1–K4 in physical order. Label above value. Unavailable settings have a dash or an empty field. |
| 222–239 | One hint or a temporary result. A blocked action gives a way out. No confirmation covers notes or the playhead. |

Use warm white for current data, graphite for empty positions, amber for selection and red for recording or risk. Position, shape and text carry the meaning alongside color. The physical RGB pad preset is independent. A help page uses the full body for five pairs of large actions and results.

### Space belongs to the music

![T1 keyboard, T8 drum stack and T5 sample triggers in the same step positions](images/rc6-layers.png)

- Each page has two rows of eight. Each step carries a tiny **3 × 5** address in its upper left corner. A rest has an empty center. The outline follows the cursor, a moving strip marks playback and a separate stroke shows velocity.
- A keyboard step shows its pitch with a narrow sharp when needed. A plus marks a chord. A tie can use the same corner. STEP names the chord. The PATCH view reports held keys separately from the last pad.
- A drum or sample cell shows the selected hit first and other active sounds alongside it. Dense steps carry an extra count. STEP names the full stack. An active cell can belong to a different lane from the one currently selected.
- MIX keeps all eight tracks in view. OPEN previews the occupied bars of all eight tracks and the tempo before a load. Changing a selection never loads a project.

### Arrow groups

| Entry | Order to the right |
| --- | --- |
| PATCH | Banks · Sound |
| SEQ | Play · Rhythm · Sync · MIDI Trk · MIDI Out · Locks · Step |
| GLOBE | Mix · Save · Source · Open |
| FX | Live · Shared · Delay · Patch faders · Sound knobs · Para faders · FX knobs |
| KNOB BANK | Play · Rec · Pads · FX · Save · MIDI · Grid · Tone · Mix |
| CHORD on FM | Envelope · LFO · LFO 2 |
| BT | Bluetooth · Host |

Placing STEP to the left of PLAY and OPEN to the left of MIX makes both accessible directly. K5 has one musical purpose on PATCH. Advanced functions stay in the same ring as the everyday ones. The title cue reuses the space above the subject. Changing a page never starts a take, confirms a question, starts a radio scan or writes a slot.

## Saving is part of playing

Stop before opening a project or changing a role. A blocked recording points to SOURCE. K2 changes role directly. K1 previews a sound engine and needs deliberate confirmation before a change. Save a spare version before switching engine families. An occupied slot or a load over edits needs a second GLOBE tap against the same selection and project revision. Recheck the slot immediately before committing. A new gesture invalidates a stale confirmation.

The arrangement and the shared bank have different lifetimes. An exported .fm1 keeps the triggers and sound settings. A separate .fm1s keeps the eight audio assets. In the silent practice panel, Restart keeps the virtual slots. The tab itself is temporary. Export is the durable way to keep a rehearsal.

## What other instruments taught us

| Source | Measured result or design choice | Decision for this Pro |
| --- | --- | --- |
| [Skiff notifications](https://github.com/illuminus5/skiff/blob/8df2d05dd7ded400a22a272ad514db3619814a8b/firmware/src/ui.c#L787-L815) | Very short status messages were easy to miss while playing. Skiff extended them to roughly 1.5 seconds. | Start with 1.2 seconds and keep a permanent name. Judge readability from the playing position. |
| [Stage37 display code](https://github.com/williamteclado/stage37/blob/16543d781d058effd3bbaadadfe55a6cb2fc44ed/app/app.c#L3980-L4042) | The player interface can update just the changed meter bars. | Use the existing screen bands and mark the changed title, fields and bar strip. |
| [Hindsight repaint fixture](https://github.com/gabeduke/smk37-hindsight/blob/f3563c33687d5907306c87622589343da9dba8ca/tools/screen/repaint.txt#L1-L34) | Two rendering paths should reach the same complete frame. | Compare the production framebuffer against a forced full redraw after identical panel gestures. |
| [Skiff size analysis](https://github.com/illuminus5/skiff/blob/8df2d05dd7ded400a22a272ad514db3619814a8b/tools/size_fns.py#L67-L124) | Separates interrupt-reachable functions from foreground candidates and measures the cost of inlining. | Compare native object and final image sizes. Confine layout work to foreground state and keep the audio path unchanged. |
| [Hindsight image budget](https://github.com/gabeduke/smk37-hindsight/blob/f3563c33687d5907306c87622589343da9dba8ca/HINDSIGHT.md#L330-L347) | Removing a transfer path can free space. Reducing the user partition has compatibility implications. | Keep transfer, recovery, voice editing and the full user partition. Make room by sharing UI logic. |
| [Novation Circuit Tracks](https://userguides.novationmusic.com/hc/en-gb/articles/25494448495890-Circuit-Tracks-Learning-the-basics) | Saving is a deliberate second press. | Show the target and require an extra confirmation only for an occupied slot. |

These are comparisons of published designs. The measurements below come from the Live FX Pro build. Results on other models do not establish a Pro memory limit or LCD refresh rate.

## Native memory budget

| Measurement | RC6C | RC6D |
| --- | ---: | ---: |
| App image | 453,604 B | 449,828 B |
| Distance to the 453,921 B application ceiling | 317 B | 4,093 B |
| Reported runtime heap | 244,236 B | 242,508 B |
| VM / Bluetooth reservation | 32,768 / 4,096 B | unchanged |
| User storage | 536,576 B | unchanged |
| FM programs | 128 | 128 |

The linked image shrank by **3,776 bytes**. The heap decreased by **1,728 bytes**. The current native allocation is 449,880 bytes. Package boundaries advance in aligned units. **4,093 bytes is a distance to the ceiling**, subject to alignment and the complete package check after any change. An image below 449,826 bytes can also change the reference storage boundary. Keep the whole flash map under review in both directions.

A full RGB565 framebuffer would use 115,200 bytes. Two bounded display lists instead hold up to 128 drawing commands and 512 copied text bytes each. Compare the two frozen scenes. Mark the old and new extents of every change and rasterize those spans through the existing 16-row DMA path. A separate build redraws everything as a test oracle. No per-frame heap allocation is needed.

[Static caption compression](../tools/pack_labels.py) expands 7,298 bytes of text and 332 menu pointers once at startup. The decoded text is 894 bytes below its 8,192-byte limit. [Voice packing](../tools/pack_voices.py) keeps all 128 programs. Preserve the existing loader, project and sample formats. Keep sound synthesis, MIDI routing and LCD work on their existing scheduling paths.

## Acceptance

Use a real Pro at a playing distance to judge the contrast, two-digit addresses, sharp sign, moving beat marker, track meters and hold timing. Check a counted take, an overdub, a stacked drum step, a sample hit, changing lengths, a confirmed save, a cancelled overwrite and the reopened result. Measure under simultaneous local audio, external clock and MIDI traffic. The [bench list](verification.md#remaining-physical-checks) remains open until those observations exist.
