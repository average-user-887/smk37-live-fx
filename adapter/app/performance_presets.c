/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * Live FX, 2026-12-27. Replacement for the OPEN V01 arrangement generator.
 * Read-only performance starters. No storage, transport or MIDI reconfiguration.
 */
#include "instrument.h"
#include "fm_patch.h"
#include "drum808.h"
#include <string.h>

static const char slots[][4] = {
    "A01", "A09", "A17", "A25", "B01", "B09", "B17", "B25",
    "C01", "C09", "C17", "C25", "D01", "D09", "D17", "D25"
};
_Static_assert(sizeof slots / sizeof slots[0] == GROOVE_FACTORY_PROJECTS &&
               GROOVE_FACTORY_PROJECTS * 8 == FM1_FM_PROGRAMS, "OPEN voice layout");
_Static_assert(GROOVE_TRACKS == 8 && D8_PRESET_BYTES == 209, "OPEN project layout");

const char *groove_factory_name(unsigned index)
{
    return index < GROOVE_FACTORY_PROJECTS ? slots[index] : NULL;
}

int groove_factory_build(unsigned index, struct groove_project *p)
{
    const char *name = groove_factory_name(index);
    if (!name || !p) return GROOVE_PROJECT_INVALID;

    /* Only the caller's snapshot is changed. Leave all steps and sends empty. */
    memset(p, 0, sizeof *p);
    memset(p->name, ' ', sizeof p->name);
    memcpy(p->name, name, 3);
    p->tempo = 120;
    p->mute = 0x7e;  /* T1 keys and T8 pads remain audible. */
    p->effects[0] = 64;
    p->effects[1] = GROOVE_DELAY_DEFAULT;
    p->effects[2] = 48;
    p->effects[3] = 100;
    groove_sequence_defaults(&p->sequence);
    p->sequence.count_in = 1;
    groove_project_arp_defaults(p);

    /* Small, muted expansion tracks. No sampler allocation or bank dependency. */
    for (unsigned t = 0; t < GROOVE_TRACKS; ++t) {
        struct groove_preset *v = &p->preset[t];
        v->sequence_pages = 1; /* A fresh one-bar loop. Saved arrangements keep their length. */
        v->controls.envelope[2] = 100;
        v->volume = 100;
        if (t && t < 7) {
            v->type = GROOVE_PSG;
            v->data[1] = 16;
            v->data[2] = 24;
            v->data[3] = 38;
        }
    }

    /* Read the selected bank position, respecting installed personal banks.
     * The project carries the resulting patch independently of future edits. */
    struct groove_preset *keys = &p->preset[0];
    keys->type = GROOVE_DX7;
    keys->program = (uint8_t)(index * 8U);
    groove_fm_program(keys->data, keys->program);

    /* T8 defaults to channel 10. OPEN retains the player's session routing.
     * The 808 record starts with zero selectors, then two complete variants.
     * Each Sound field must identify its own variant to round-trip correctly. */
    struct groove_preset *pads = &p->preset[7];
    pads->type = GROOVE_808;
    unsigned at = D8_NUM;
    for (unsigned variant = 0; variant < 2; ++variant) {
        for (int part = 0; part <= D8_KIT; ++part) {
            int count = drum808_nparams(part);
            for (int field = 0; field < count; ++field) {
                const fm1_param_t *param = drum808_param(part, field);
                if (!param || at >= D8_PRESET_BYTES) return GROOVE_PROJECT_INVALID;
                pads->data[at++] = !strcmp(param->name, "Sound") ? (uint8_t)variant : param->def;
            }
        }
    }
    if (at != D8_PRESET_BYTES || !groove_project_valid(p)) return GROOVE_PROJECT_INVALID;
    return 0;
}
