/* SPDX-License-Identifier: MIT */
#ifndef SMK37_LIVE_NOTES_H
#define SMK37_LIVE_NOTES_H

/* Format a snapshot of up to 37 held keys, omitting 128..255 and duplicates.
 * The caller determines physical versus sustained key ownership. Empty input
 * yields "". A trailing + means additional notes did not fit. Exact pitch-class
 * matches only. For ambiguous sets, prefer root position, then editor order.
 * Spell accidentals as sharps. The LCD shows uppercase letters, so MIN and
 * MAJ7 are distinct. A plain chord letter denotes a major triad. */
void live_notes_text(char out[36], const unsigned char *notes, unsigned count);

/* Returns the exact chord label length, or zero for individual notes.
 * The player can set the label separately, including numeric chords like
 * C7 that would be ambiguous if inferred from the text. */
unsigned live_notes_format(char out[36], const unsigned char *notes, unsigned count);

#endif
