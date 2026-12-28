#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Print the one-page Pro RC6D quick reference. No device or network access."""
from argparse import ArgumentParser
from pathlib import Path

from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

INK = '#122D38'
MUTED = '#425F68'
TEAL = '#006F66'
RED = '#AA3B20'
LINE = '#C8D9D9'
PALE = '#E5F4F0'
WARM = '#FBEDE5'
WHITE = '#FFFFFF'
W, H = A4
M = 30
R = W - M
B = R - M


def build(path):
    if path.exists():
        raise FileExistsError(path)
    c = Canvas(str(path), pagesize=A4, invariant=1, pageCompression=1)
    c.setTitle('Four beats to a loop | SMK-37 Pro Live FX RC6D')
    c.setAuthor('Live FX contributors')
    c.setSubject('Sequencer, drum pads, effects and controls for RC6D preview 8832b7ec')

    def label(x, y, s, size=10, color=INK, face='Helvetica', limit=None, middle=False):
        width = stringWidth(s, face, size)
        left = x - width / 2 if middle else x
        if width > (limit if limit else R - left) + 0.1 or left < M - 0.1 or left + width > R + 0.1:
            raise ValueError(f'Text outside column at {x},{y} ({width:.1f} pt): {s}')
        c.setFillColor(HexColor(color))
        c.setFont(face, size)
        c.drawString(left, H - y, s)

    def bold(x, y, s, size=10, color=INK, limit=None, middle=False):
        label(x, y, s, size, color, 'Helvetica-Bold', limit, middle)

    def box(x, y, w, h, color, rad=0):
        c.setFillColor(HexColor(color))
        c.roundRect(x, H - y - h, w, h, rad, stroke=0, fill=1)

    def rule(y):
        box(M, y, B, 0.65, LINE)

    def heading(y, text, tag):
        bold(M, y, text, 15.5)
        width = stringWidth(tag, 'Helvetica-Bold', 9)
        bold(R - width, y - 1, tag, 9, TEAL)

    box(M, 23, 18, 8, TEAL, 1)
    box(M + 21, 23, 8, 8, RED, 1)
    bold(M + 37, 31, 'LIVE FX    /    SMK-37 PRO', 10)
    build_id = 'RC6D PREVIEW    /    8832b7ec'
    bold(R - stringWidth(build_id, 'Helvetica-Bold', 10), 31, build_id, 10, RED)
    bold(M, 67, 'Four beats to a loop', 29)
    label(M, 87, 'Internal clock at startup. Tap SEQ. On 1/3 PLAY, check T1 KEYS. Turn K2 to 16 steps for one bar.', 11)
    box(M, 101, B, 68, INK, 6)
    bold(M + 14, 122, 'Hold SEQ PLAY and press SEQ REC. Release both.', 14, WHITE)
    for i, n in enumerate('4321'):
        x = M + 14 + i * 27
        box(x, 132, 22, 23, '#24515B', 4)
        bold(x + 11, 148, n, 13, WHITE, 22, True)
    box(M + 122, 132, 60, 23, '#BA4025', 4)
    bold(M + 152, 148, 'REC 01', 11, WHITE, 56, True)
    label(M + 195, 142, 'Play on REC. All tracks restart together at step 01.', 10.5, WHITE)
    label(M + 195, 156, 'Only the focused part takes new local hits. REC ends the take.', 10.5, WHITE)
    bold(M, 189, 'Add drums', 11.5, TEAL)
    label(M + 78, 189, 'Tap NOTE REPEAT for T8 PADS. Set its length too. Tap REC as the loop plays.', 10.5)
    label(M + 78, 204, 'Hit the pads, then tap REC to leave the loop rolling. PLAY pauses.', 10.5)
    rule(217)
    heading(240, 'Other ways to record', 'REC BY ITSELF')
    for i, (action, result) in enumerate((
        ('From PATCH', 'Tap REC on a fresh project for a live take with both keys and pads.'),
        ('While playing', 'Tap REC to overdub at the current position. Tap again to leave REC.'),
        ('Stopped in SEQ', 'Tap REC for STEP. Play a chord or stack pads. The last release advances.'),
        ('T5 samples', 'PADS on T8, K6 left 3 clicks. Play 01-08. PARA edits. Use a PC for WAVs.'),
    )):
        bold(M, 260 + 16 * i, action, 10.5, TEAL)
        label(M + 108, 260 + 16 * i, result, 10.5)
    rule(322)
    heading(346, 'Four fields, four knobs', 'K5  PAGE     K6  TRACK     K7  CONTEXT     K8  MASTER')
    offsets = [0, 115, 214, 309, 446, B]
    rows = (
        ('VIEW', 'K1', 'K2', 'K3', 'K4'),
        ('PATCH   Banks', 'Bank A', 'Bank B', 'Bank C', 'Bank D'),
        ('PATCH   Sound', 'Algorithm', 'Feedback', 'Mono / Poly', 'Track level'),
        ('SEQ   1/3 Play', 'Track level', 'Length', 'FM voice / kit part', 'BPM'),
        ('SEQ   2/3 Rhythm', 'Swing', 'Click', 'Count-in', 'Length'),
        ('SEQ   3/3 Sync', 'INT / MIDI', 'BPM', 'Length', 'Clock input'),
    )
    for i, row in enumerate(rows):
        if i == 0 or i % 2:
            box(M, 357 + i * 20, B, 20, INK if i == 0 else '#EFF5F4')
        for j, text in enumerate(row):
            fn = bold if i == 0 or j == 0 else label
            fn(M + offsets[j] + 7, 371 + i * 20, text, 10,
               WHITE if i == 0 else INK, limit=offsets[j + 1] - offsets[j] - 12)
    label(M, 493, 'EFFECTS opens the mix. F1 cutoff, F2 drive, F3 reverb send, F4 delay send. K8 starts at 016 / 127.', 10)
    label(M, 508, '4/4 only. Each PROJECT track loops at 16, 32, 48 or 64 steps. NEXT applies when that track wraps.', 10)
    rule(521)
    heading(544, 'The 808 kit', 'START AT THE LCD END OF EACH ROW')
    pads = [('Kick', 36), ('Snare', 38), ('Low tom', 41), ('Mid tom', 45), ('High tom', 48),
            ('Rim', 37), ('Clap', 39), ('Bell', 56), ('Cymbal', 49), ('Open hat', 46),
            ('Closed hat', 42), ('Kick*', 35), ('Snare*', 40), ('Low tom*', 43),
            ('Cymbal*', 51), ('Closed hat*', 44)]
    for row in range(2):
        top = 554 + 50 * row
        width = (B - 56 + 3) / 8
        color = TEAL if row == 0 else RED
        bold(M, top + 19, 'NEAR', 8.5, color)
        bold(M, top + 32, 'KNOBS' if row == 0 else 'KEYS', 9.5, color)
        for col in range(8):
            i = row * 8 + col
            name, midi = pads[i]
            x = M + 56 + col * width
            center = x + (width - 3) / 2
            box(x, top, width - 3, 46, WARM if row else PALE, 4)
            bold(center, top + 14, f'{i + 1:02}', 11, color, width - 6, True)
            bold(center, top + 27, name, 9, INK, width - 6, True)
            label(center, top + 39, f'MIDI {midi}', 8, MUTED, limit=width - 6, middle=True)
    label(M, 667, '* Alternate triggers share voices with 01, 02, 03, 09 and 11. One step can hold 11 parts at one velocity.', 10)
    bold(M, 685, 'GRID', 10, TEAL)
    label(M + 37, 685, 'End REC. Hold KNOB BANK and tap NOTE REPEAT. K3 picks a lane. Pads toggle steps.', 10)
    label(M + 37, 700, 'OCTAVE switches 16-step groups. Repeat the shortcut to play the kit again.', 10)
    rule(713)
    heading(729, 'Save, reopen and play', 'K5 SHOWS EACH SEQ TITLE FOR 1.2 SECONDS')
    for i, (action, result) in enumerate((
        ('RIGHT after REC', 'K6 slot. K1 position, K2 letter. RIGHT saves. Confirm to replace.'),
        ('LEFT on PATCH', 'K1 left for USER. K6 slot. When LOADED appears, tap SEQ to edit.'),
        ('KNOB BANK + LEFT', 'PATCH help. K5 or RIGHT turns pages. LEFT exits. SAVE is page 5.'),
        ('KNOB BANK + PATCH', 'For LIVE or OFF, turn K2 to PROJECT. Leave K1 alone. Tap SEQ.'),
        ('WAIT MIDI', 'SEQ, K5 to 3/3 SYNC. K1 left to INT. MIDI lasts until power off.'),
        ('KNOB BANK + SEQ', 'Advanced. K5 for MIDI TRK, MIDI OUT, STEP or LOCKS. SEQ returns.'),
        ('LEFT + SEQ PLAY', 'Panic. Stop, cut held notes and rewind the shared transport.'),
    )):
        bold(M, 743 + i * 11.3, action, 9.5, TEAL)
        label(M + 132, 743 + i * 11.3, result, 9.5)
    rule(818)
    label(M, 831, 'Use AUDIO OUT for headphones. Start with low amplifier volume. MIDI OUT carries data.', 9, MUTED)
    bold(R - 25, 831, '1 / 1', 9, MUTED)
    c.showPage()
    c.save()
    doc = PdfReader(str(path))
    if len(doc.pages) != 1:
        raise ValueError('Expected one page')
    words = doc.pages[0].extract_text()
    for word in ('8832b7ec', 'SEQ PLAY', 'SEQ REC', 'K8  MASTER', 'PROJECT', 'WAIT MIDI', '016 / 127', 'NOTE REPEAT', 'KNOB BANK + SEQ', 'T5 samples', '3/3 SYNC', 'LOADED', 'SAVE is page 5'):
        if word not in words:
            raise ValueError(word)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    build(parser.parse_args().output)
