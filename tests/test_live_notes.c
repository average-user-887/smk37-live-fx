/* SPDX-License-Identifier: MIT */
#include "live_notes.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

static void check(const char *expected, const unsigned char *notes, unsigned n)
{
    char box[38];
    memset(box, '!', sizeof box);
    live_notes_text(box + 1, notes, n);
    assert(box[0] == '!' && box[37] == '!');
    assert(memchr(box + 1, 0, 36));
    if (expected) assert(!strcmp(box + 1, expected));
    else {
        size_t length = strlen(box + 1);
        assert(length && length <= 35 && box[length] == '+');
    }
}

#define CASE(label, ...) do { \
    const unsigned char notes[] = {__VA_ARGS__}; \
    check(label, notes, sizeof notes); \
} while (0)

int main(int argc, char **argv)
{
    if (argc == 2 && !strcmp(argv[1], "--chord-matrix")) {
        for (unsigned bass = 48; bass < 60; ++bass) {
            for (unsigned mask = 1; mask < 4096; mask += 2) {
                unsigned char keys[12];
                unsigned count = 0;
                for (unsigned i = 0; i < 12; ++i)
                    if (mask & (1u << i)) keys[count++] = (unsigned char)(bass + i);
                char line[36];
                live_notes_text(line, keys, count);
                puts(line);
            }
        }
        return 0;
    }
    check("", NULL, 0);
    CASE("", 128, 255);
    CASE("C4", 255, 60, 60);
    CASE("C-1 C#-1 G9", 127, 0, 1, 255);
    CASE("C0 B8", 119, 12);
    CASE("C4 G4 C5", 60, 72, 67, 60);
    CASE("C C4 E4 G4", 67, 60, 64);
    CASE("C/E E4 G4 C5", 72, 64, 67);
    CASE("C/G G3 C4 E4 C5", 55, 60, 64, 72);
    CASE("C#MIN C#4 E4 G#4", 61, 64, 68);
    CASE("CDIM C4 D#4 F#4", 60, 63, 66);
    CASE("CAUG C4 E4 G#4", 60, 64, 68);
    CASE("CSUS2 C4 D4 G4", 60, 62, 67);
    CASE("CSUS4 C4 F4 G4", 60, 65, 67);
    CASE("C7 C4 E4 G4 A#4", 60, 64, 67, 70);
    CASE("CMAJ7/B B3 C4 E4 G4", 59, 60, 64, 67);
    CASE("CMIN7 C4 D#4 G4 A#4", 60, 63, 67, 70);
    CASE("CMINMAJ7 C4 D#4 G4 B4", 60, 63, 67, 71);
    CASE("CMIN7B5 C4 D#4 F#4 A#4", 60, 63, 66, 70);
    CASE("CDIM7 C4 D#4 F#4 A4", 60, 63, 66, 69);
    CASE("C6 C4 E4 G4 A4", 60, 64, 67, 69);
    CASE("CMIN6 C4 D#4 G4 A4", 60, 63, 67, 69);
    CASE("C7SUS4 C4 F4 G4 A#4", 60, 65, 67, 70);
    CASE("C7B5 C4 E4 F#4 A#4", 60, 64, 66, 70);
    CASE("C7#5 C4 E4 G#4 A#4", 60, 64, 68, 70);
    CASE("CADD9 C4 E4 G4 D5", 60, 64, 67, 74);
    CASE("CMINADD9 C4 D#4 G4 D5", 60, 63, 67, 74);
    CASE("C9 C4 E4 G4 A#4 D5", 60, 64, 67, 70, 74);
    CASE("CMAJ9 C4 E4 G4 B4 D5", 60, 64, 67, 71, 74);
    CASE("CMIN9 C4 D#4 G4 A#4 D5", 60, 63, 67, 70, 74);
    CASE("C7B9 C4 E4 G4 A#4 C#5", 60, 64, 67, 70, 73);
    CASE("C7#9 C4 E4 G4 A#4 D#5", 60, 64, 67, 70, 75);
    CASE("C6/9 C4 E4 G4 A4 D5", 60, 64, 67, 69, 74);
    CASE("CMIN6/9 C4 D#4 G4 A4 D5", 60, 63, 67, 69, 74);
    CASE("AMIN7/E E4 G4 A4 C5", 64, 67, 69, 72);
    CASE("A# A#3 D4 F4", 58, 62, 65);
    CASE("C4 C#4 D4", 60, 61, 62);
    unsigned char all[37];
    for (unsigned first = 0; first <= 91; ++first) {
        for (unsigned i = 0; i < 37; ++i) all[i] = (unsigned char)(first + i);
        check(NULL, all, 37);
    }
    puts("PASS: held notes, chord labels, inversions and LCD bounds");
    return 0;
}
