# The first loop on an SMK-37 Pro

**RC6D · 8832b7ec · product and engineering specification**

The basic test is a musical one. A player should be able to switch on the Pro, catch a phrase, add kick and hats, audition a different voice, bring in delay and come back tomorrow to change a step. Only loading new audio into the sampler needs a computer in this workflow.

[Try the controls](play.md) · [Verification](verification.md) · [Build](build.md) · [Detailed panel rules](spec.md)

## The shortest path

| What the player wants | Action | What confirms it |
| --- | --- | --- |
| Catch an idea now | Start on PATCH and tap SEQ REC | A live take starts on a fresh PROJECT. Keys and pads can play together. |
| Start exactly on beat one | SEQ, K2 down to 16, hold SEQ PLAY and tap SEQ REC | Four beats, then REC on step 01. New local hits follow the focused part. |
| Put drums under the keys | Tap REC to finish. NOTE REPEAT selects the pad part. Choose T8 with K6 if needed. Set its length and tap REC during playback. | T8 PADS. Several kit parts can light the same time step. |
| Add a sample | From T8 PADS, K6 left three steps. Leave GRID off. | T5 PADS with SLOT on K3. The upper eight pads trigger the installed bank. |
| Find a sound | With REC off select T1, then K3 on SEQ PLAY or K1–K4 on PATCH | The program and name change. The loop stays in time. |
| Shape it live | Cross the pickup point on each fader. Press EFFECTS to edit returns and timing. | F1 cutoff, F2 drive, F3 reverb send, F4 delay send. K8 stays master. |
| Keep two versions | End REC. → opens SAVE PROJECT. Choose an empty slot with K6, name it with K1 and K2, then →. | SAVED. Replacing an occupied slot needs an extra →. |
| Continue tomorrow | On fresh PATCH tap ←. K1 left selects USER. Browse with K6. When LOADED appears, tap SEQ. | The pattern reopens at rest. Turn K7 to select a step. |

Check **PROJECT** before recording. LIVE and OFF keep their meaning. Changing a role with K2 in SOURCE can replace a live sound. The instrument asks for the correction and leaves the decision to the player. The internal clock starts each power cycle. A saved pad track or routed MIDI channel can still differ from factory defaults.

## The screen has one job during a take

![A K5 turn on a recorded two-step pattern, followed by the return of the bar ranges](images/rc6-titles.png)

The 240 × 240 display keeps the information that answers “where am I?” in fixed locations. Orange and cyan reinforce the page numbers. The A prefix still distinguishes advanced pages in poor light.

| Vertical pixels, inclusive | What stays visible |
| --- | --- |
| 0–31 | Transport, tempo, position, record state and pending edits |
| 32–42 | Track, keys or pads, voice or kit part, length or pending length |
| 43–65 | Four bar selectors. A successful K5 page change temporarily uses this strip. |
| 72–177 | Sixteen numbered time cells with playhead, selection and contents |
| 178–194 | Permanent 2× title and the page shortcut or selected lock parameter |
| 195–226 | K1–K4 in physical order, four names and four values |
| 231–237 | Action hint or a higher-priority warning |

K5 stops at the ends of PLAY, RHYTHM and SYNC. Hold KNOB BANK and tap SEQ to enter MIDI TRK, MIDI OUT, STEP and LOCKS. SEQ returns to PLAY. An encoder step that changes pages starts a 1,200 ms timer. Further page changes replace the title and restart that timer. A clamped turn adds no new cue. Moving a displayed parameter or leaving SEQ dismisses it. The timer never delays MIDI processing or the transport.

The existing 5 × 7 font renders at two scales. Its permanent ink is 14 pixels tall, and the temporary inverse title is 21 pixels tall. The longest title has 13 characters at an 18-pixel advance, leaving three pixels at either edge. A title never hides a step. Only the affected regions need repainting. The [pixel tests](../tools/test-titles.cjs) compare both scales, the timeout and the restored bars. The [repaint comparison](../tools/test-repaint.cjs) also checks the remaining pixels.

## Saving is part of playing

![The save destination, pending replacement and a clean recall](images/rc6-projects.png)

- **Working copy.** Boot opens a fresh performance on A01. The last user slot is a destination hint. It does not imply the RAM project came from that slot.
- **Before a write.** Finish live or step recording. Show the existing name above SAVE AS. Re-read the destination at commit time. A read error blocks the write. Every recognized occupied slot asks for replacement, even the remembered one. The prompt applies only to the current choice. Slot movement, moving the name cursor, changing a character or backing out cancels it.
- **After SAVED.** The project can be saved during playback. The last-slot preference waits for an idle instrument. Stop, release the notes and give it three seconds. If the browser opens on the previous slot, use K6 to find the new name.
- **Loading.** On a clean project, browsing a valid slot loads it. On a dirty project, selection preserves current work. EDITS KEPT offers Save. SEQ PLAY deliberately replaces the edits and starts the chosen project. A plain SEQ on LOADED opens the arrangement for editing. No background autosave runs.
- **Recall boundaries.** The 4,064-byte arrangement and 200-byte tuning extension are unchanged. PROJECT timbres, effects, notes, lengths and tempo travel with the arrangement. The sample bank is global. The project stores sampler triggers and settings. Keep the WAVs and LIVE sounds separately. The performance filter and drive return to their initial values on restart. The new clock rule never rewrites older settings at boot.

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
| App image | 453,604 B | 453,764 B |
| Spare under the 453,921 B application ceiling | 317 B | **157 B** |
| Reported runtime heap | 244,236 B | 243,788 B |
| VM / Bluetooth reservation | 32,768 / 4,096 B | unchanged |
| User storage | 536,576 B | unchanged |
| FM programs | 128 | 128 |

The first RC6D draft needed 454,052 bytes. Grouping related foreground state, reusing the current track view, keeping a single step-field renderer and using four fixed range captions brought the richer version down by 288 bytes. The total increase over RC6C is 160 bytes. No linker boundary moved. The extra heap cannot be spent directly on flash instructions.

The [caption compiler](../tools/pack_labels.py) turns 314 direct captions and 336 menu entries into 3,646 bytes of tables. It expands 8,082 text bytes and 336 pointers once during screen initialization. The 8,192-byte encoder bound leaves 110 bytes of decoded caption space. The [voice encoder](../tools/pack_voices.py) keeps all original programs in 7,243 bytes of tables. Expansion is verified independently. Table sizes exclude decoder code and alignment.

## Proposed next revision

**First recover working space.** Before adding a new hardware menu, measure a compact table for repeated foreground prompts and short numeric labels. A useful target is 1 KiB of net space in the final linked image. Compare two clean builds and the previous release on screen pixels, key latency, voice ownership, flash writes and clock-loss behavior. Abandon any change that trades a stored project, a factory voice or uninterrupted playback for space. The 1 KiB target is a planning goal.

**Then add one performance gesture at a time.** These are proposals outside RC6D.

| Priority | Feature | Proposed behavior and acceptance test |
| --- | --- | --- |
| 1 | Save a variation | From SAVE, offer the next unused USER slot. Stop at a full bank with no implicit replacement. A cancelled action must leave all 16 exports unchanged. |
| 2 | Compare sounds in the loop | On a dedicated PATCH comparison page, hold a comparison control to audition a temporary voice. Release to return to the exact prior patch, including edits. A separate commit keeps the new sound. Test held notes, sustain and changing tracks. |
| 3 | Perform a transition | Preview two snapshots of send levels, then move between them with pickup. Keep master and track roles independent. Start with RAM only, require explicit recall semantics before writing a new format. |
| 4 | Arrange away from the keyboard | Prototype pattern chaining, naming and backup comparison in the desktop editor. Keep the 16-slot format and onboard PLAY page stable. |

Defer new meters, automatic project loading and destructive record modes until each has a defined migration and a usable escape route. RC6D supports four beats per bar, 16–64 steps per track and deliberate saving.

## Acceptance

Use the [test ledger and physical checklist](verification.md) against the exact build ID. The simulator can prove the control transitions and frame contents. Only a physical Pro can establish legibility under stage lighting, scan response, sound levels, timing under load and a real update or rollback.
