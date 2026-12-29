#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Print the one-page Pro RC6E quick reference. No device or network access."""
from argparse import ArgumentParser
from pathlib import Path

from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

INK = '#201E1D'
PAPER = '#FBF8F1'
GREY = '#57534F'
RULE = '#D5CEC0'
COPPER = '#99420A'
GOLD = '#FFB526'
HOT = '#AC3024'
WHITE = '#FFFFFF'
W, H = A4
M = 30
R = W - M
B = R - M


def build(path):
    if path.exists():
        raise FileExistsError(path)
    c = Canvas(str(path), pagesize=A4, invariant=1, pageCompression=1)
    c.setTitle('From keys to a loop | SMK-37 Pro Live FX RC6E')
    c.setAuthor('Live FX contributors')
    c.setSubject('Sequencer, drum pads, projects, MIDI and sound controls for d92ccecf')

    def rect(x, y, w, h, color):
        c.setFillColor(HexColor(color))
        c.rect(x, H - y - h, w, h, fill=1, stroke=0)

    def label(x, y, s, size=10, color=INK, bold=False, limit=None):
        face = 'Helvetica-Bold' if bold else 'Helvetica'
        width = stringWidth(s, face, size)
        if width > (R - x if limit is None else limit) + 0.1 or x < M - 0.1 or x + width > R + 0.1:
            raise ValueError(f'Text outside column at {x},{y} ({width:.1f} pt): {s}')
        c.setFillColor(HexColor(color))
        c.setFont(face, size)
        c.drawString(x, H - y, s)

    def arrow(x, y, direction, color=INK, length=12):
        c.setLineWidth(1.3)
        c.setStrokeColor(HexColor(color))
        x0 = x if direction > 0 else x + length
        end = x0 + direction * length
        c.line(x0, H - y, end, H - y)
        for corner in (-3.5, 3.5):
            c.line(end - direction * 4, H - y + corner, end, H - y)

    rect(0, 0, W, 130, INK)
    label(M, 31, 'LIVE FX    /    SMK-37 PRO', 10, GOLD, True)
    label(M, 66, 'From keys to a loop', 28, PAPER, True, 302)
    label(M, 87, 'K1 to K4 follow the labels. K8 stays master.', 11, PAPER)
    arrow(M+1, 103, -1, GOLD)
    arrow(M+20, 103, 1, GOLD)
    label(M+41, 107, 'Tap the arrows below the LCD to turn pages.', 10, PAPER)
    # Match the physical two rows. A tiny address leaves the middle for a hit.
    x0 = R-216
    for i, hit in enumerate(('BD', '', 'CH', '', 'SD', '', 'CH', '', 'BD', '', 'CH', '', 'SD', '', 'OH', '')):
        x, y = x0 + 27*(i % 8), 27 + 31*(i//8)
        rect(x, y, 24.7, 28.5, GOLD if hit else '#393837')
        label(x+2, y+6, str(i+1), 5, INK if hit else '#E3DCD2', True)
        if hit:
            label(x+5, y+19, hit, 10, INK, True, 19.7)
            rect(x+3, y+23, 12+(i%3)*3, 1.4, INK)
    label(x0, 106, '01-08 BY KNOBS     /     09-16 BY KEYS', 9, PAPER, True)

    label(M, 155, 'Your first take', 16, INK, True)
    label(R-176, 154, 'T1 KEYS    /    120 BPM    /    16 STEPS', 9, COPPER, True)
    for i, (action, line1, line2) in enumerate((
        ('SEQ REC', 'Tap once. Count four beats.', 'Play on step 01.'),
        ('REC again', 'Finish recording.', 'Your loop keeps playing.'),
        ('NOTE REPEAT', 'T8 PADS. Try kick on 01', 'and snare on 02.'),
        ('REC on the loop', 'Play drums. Tap REC again.', 'K6 left 3 for T5 samples.'),
    )):
        x = M + i * B/4
        rect(x, 167, B/4-5, 2, HOT if i in (0, 3) else RULE)
        label(x, 187, '0'+str(i+1), 9, COPPER, True)
        label(x+19, 187, action, 10.1, INK, True, B/4-23)
        label(x, 203, line1, 9.5, INK, False, B/4-4)
        label(x, 216, line2, 9.5, INK, False, B/4-4)

    col = (B-24)/2
    xr = M + col + 24

    def group(x, y, heading, pairs):
        label(x, y, heading, 15, INK, True, col)
        rect(x, y+8, col, 0.8, RULE)
        for i, (name, action) in enumerate(pairs):
            top = y+25+17*i
            label(x, top, name, 9.1, COPPER, True, 82)
            label(x+85, top, action, 9.55, INK, False, col-85)

    group(M, 251, 'Play & choose sounds', (
        ('PATCH', 'Home. K1 to K4 browse banks A to D.'),
        ('RIGHT', 'SOUND. Edit its four controls.'),
        ('K5 on PATCH', 'Shift semitones. Return to SEMI 00.'),
        ('K6', 'Select a track after ending REC.'),
        ('K7', 'Choose voice or part. In SEQ, step.'),
        ('K8', 'Master. Startup volume is 016 / 127.'),
        ('PARA', 'Tap for quick edits. Hold for detail.'),
        ('KNOB BANK', 'Help. Arrows browse. Tap to return.'),
    ))
    group(xr, 251, 'Transport & timing', (
        ('SEQ PLAY', 'Pause or resume the loop.'),
        ('Hold PLAY', 'Stop, silence notes and rewind.'),
        ('REC or PLAY', 'Cancel during count-in.'),
        ('SEQ', 'Open PLAY. K1 level, K2 length.'),
        ('K3 / K4', 'Voice, part or slot / tempo on INT.'),
        ('RIGHT', 'RHYTHM. K1 swing, K2 click.'),
        ('K3 / K4', 'Count OFF or 1BAR / length.'),
        ('Hold REC', 'One loop. On play, wait for step 01.'),
    ))
    group(M, 431, 'Edit a pattern', (
        ('Hold REPEAT', 'GRID on or off. End REC first.'),
        ('Matrix', 'T8 or T5. K3 lane, pads toggle hits.'),
        ('SEQ then LEFT', 'STEP. GRID pads select a step.'),
        ('REC on STEP', 'Stopped only. Play, release, advance.'),
        ('K7 / OCTAVE', 'Move one step / move 16 steps.'),
        ('Hold SEQ', 'Undo. K1 right once for DUP BAR.'),
        ('DUP BAR', 'Stop. K2 bar. Tap GLOBE twice.'),
    ))
    group(xr, 431, 'Mix & perform', (
        ('FX', 'Live. RIGHT for Shared, then Delay.'),
        ('F1 / F2', 'Cutoff / drive. Cross value to pick up.'),
        ('F3 / F4', 'Reverb / delay sends.'),
        ('FADER BANK', 'FX or DAW. In MIX, group of four.'),
        ('GLOBE', 'MIX. K1 to K4 levels. K7 pad lights.'),
        ('MIX pads', '01-08 mute. 09-16 solo.'),
        ('MIX LEFT twice', 'Scenes. K1 slot, GLOBE stores.'),
        ('Pads 01-08', 'Recall next bar. RAM only.'),
    ))
    group(M, 593, 'Keep a project', (
        ('MIX then RIGHT', 'SAVE. K3 right finds a free slot.'),
        ('K1 / K2', 'Move the cursor / edit a letter.'),
        ('GLOBE', 'Save. Check SAVED and slot number.'),
        ('MIX then LEFT', 'OPEN. K1 bank, K4 slot. Stop first.'),
        ('GLOBE', 'Load. Confirm again to discard edits.'),
        ('SAVE AS', 'Stop first. K4 selects manually.'),
    ))
    group(xr, 593, 'MIDI & sync', (
        ('Stop first', 'Release notes and pedal. Hold GLOBE.'),
        ('Tap CHN 1-16', 'Keys channel. Count black keys too.'),
        ('Tap pad 01-16', 'Pads channel. Then release GLOBE.'),
        ('Tap SYNC', 'INT or MIDI. Second E above PRE 1.'),
        ('SEQ then RIGHT', 'Twice for SYNC. K1 clock input.'),
        ('MIDI TRK', 'K2 USB, K3 BLE, K4 DIN. All tracks.'),
    ))
    rect(M, 725, B, 62, '#F7EEDC')
    label(M+10, 741, 'LIVE or OFF', 9.2, COPPER, True)
    label(M+92, 741, 'Stop. From MIX tap RIGHT twice. On SOURCE use K2 left for PROJECT, then tap SEQ.', 9.6)
    label(M+10, 758, 'WAIT MIDI', 9.2, COPPER, True)
    label(M+92, 758, 'Stop. Hold GLOBE and tap SYNC for INT. Power-on always selects the internal clock.', 9.6)
    label(M+10, 775, 'SAMPLES', 9.2, COPPER, True)
    label(M+92, 775, 'T5 PADS uses 01-08. REC stores hits. Back up the shared audio bank separately.', 9.6)
    label(M, 808, 'RC6E    /    d92ccecf', 9, INK, True)
    label(M+118, 808, 'A hold takes 0.6 seconds. Start low on AUDIO OUT. MIDI OUT carries data.', 9.4, GREY)
    c.showPage()
    c.save()
    doc = PdfReader(str(path))
    if len(doc.pages) != 1:
        raise ValueError('Expected one page')
    words = doc.pages[0].extract_text()
    for word in ('d92ccecf', 'SEQ PLAY', 'SEQ REC', 'PROJECT', 'WAIT MIDI', '016 / 127',
                 'NOTE REPEAT', 'T5 samples', 'SYNC', 'STEP', 'GLOBE', 'KNOB BANK'):
        if word not in words:
            raise ValueError(word)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    build(parser.parse_args().output)
