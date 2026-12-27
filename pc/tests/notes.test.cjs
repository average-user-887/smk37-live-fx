// SPDX-License-Identifier: MIT
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../notes.js');
const {create, name, recognize} = globalThis.LiveNotes;

const empty = {notes: [], names: [], chord: ''};
const on = (n, ch = 0) => [0x90 | ch, n, 96];
const off = (n, ch = 0) => [0x80 | ch, n, 48];
const cc = (number, value, ch = 0) => [0xb0 | ch, number, value];

test('MIDI pitch spelling and bounds', () => {
  assert.deepEqual([0, 12, 59, 60, 61, 69, 127].map(name),
    ['C-1', 'C0', 'B3', 'C4', 'C#4', 'A4', 'G9']);
  for (const bad of [NaN, Infinity, '60', 128, -1, 60.5, null, undefined]) {
    assert.equal(name(bad), '');
  }
});

test('major and minor triads in all keys and inversions, with octave doubling', () => {
  for (let root = 48; root < 60; root++) {
    for (const third of [3, 4]) {
      const chord = name(root).slice(0, -1) + (third === 3 ? 'm' : '');
      const triad = [root, root + third, root + 7];
      for (let i = 0; i < 3; i++) {
        const bass = triad[0];
        const expected = chord + (i ? '/' + name(bass).slice(0, -1) : '');
        assert.equal(recognize([bass + 12, ...triad, bass].reverse()), expected);
        triad.push(triad.shift() + 12);
      }
    }
  }
});

test('exact chord shapes, lowest bass and ambiguous labels', () => {
  for (const [notes, label] of [
    [[60, 63, 66], 'Cdim'], [[60, 64, 68], 'Caug'],
    [[60, 62, 67], 'Csus2'], [[60, 65, 67], 'Csus4'],
    [[60, 64, 67, 70], 'C7'], [[64, 67, 71, 72], 'Cmaj7/E'],
    [[60, 63, 67, 70], 'Cm7'], [[60, 63, 67, 71], 'CmMaj7'],
    [[60, 63, 66, 70], 'Cm7b5'], [[60, 63, 66, 69], 'Cdim7'],
    [[60, 63, 67, 69], 'Cm6'], [[60, 65, 67, 70], 'C7sus4'],
    [[60, 64, 67, 69], 'C6'], [[57, 60, 64, 67], 'Am7'],
    [[52, 55, 57, 60], 'Am7/E'], [[60, 64, 67, 74], 'Cadd9'],
    [[60, 64, 67, 70, 74], 'C9'], [[60, 64, 67, 71, 74], 'Cmaj9'],
    [[60, 63, 67, 70, 74], 'Cm9'], [[60, 64, 67, 69, 74], 'C6/9']
  ]) assert.equal(recognize(Uint8Array.from(notes)), label);
  assert.equal(recognize(new Set([60, 67, 64])), 'C');
  for (const input of [[], [60], [60, 64], [60, 72, 84], [60, 61, 62],
    [60, 61, 62, 64, 67], [60, 64, 67, 128], ['60', 64, 67], null, {}]) {
    assert.equal(recognize(input), '');
  }
});

test('Web MIDI messages yield sorted independent snapshots and velocity-zero releases', () => {
  const panel = create();
  assert.deepEqual(panel.snapshot(), empty);
  panel.feed(Uint8Array.from(on(67)));
  panel.feed(on(60));
  const result = panel.feed(on(64));
  assert.deepEqual(result, {notes: [60, 64, 67], names: ['C4', 'E4', 'G4'], chord: 'C'});
  result.notes.pop();
  result.names[0] = '';
  assert.deepEqual(panel.snapshot(), {notes: [60, 64, 67], names: ['C4', 'E4', 'G4'], chord: 'C'});
  assert.deepEqual(panel.feed([0x90, 60, 0]), {notes: [64, 67], names: ['E4', 'G4'], chord: ''});
  assert.deepEqual(create().snapshot(), empty);
});

test('overlapping presses, channels and identical notes from different ports', () => {
  const panel = create();
  panel.feed(on(60), 'keys');
  panel.feed(on(60), 'keys');
  panel.feed(on(60, 15), 'keys');
  panel.feed(on(60), 'pads');
  assert.deepEqual(panel.feed(off(60), 'keys').notes, [60]);
  assert.deepEqual(panel.reset('pads').notes, [60]);
  assert.deepEqual(panel.feed(off(60, 15), 'keys').notes, [60]);
  assert.deepEqual(panel.feed(off(60), 'keys'), empty);
  assert.deepEqual(panel.feed(off(60), 'keys'), empty);
});

test('sustain has a 64 threshold, is local to a channel and preserves a re-struck key', () => {
  const panel = create();
  panel.feed(cc(64, 64));
  panel.feed(on(72));
  panel.feed(on(72, 1));
  panel.feed(off(72));
  panel.feed(off(72, 1));
  assert.deepEqual(panel.snapshot().notes, [72]);
  panel.feed(on(72));
  panel.feed(cc(64, 63));
  assert.deepEqual(panel.snapshot().notes, [72]);
  assert.deepEqual(panel.feed(off(72)), empty);
  panel.feed(cc(64, 127), 'A');
  panel.feed(on(56), 'B');
  assert.deepEqual(panel.feed(off(56), 'B'), empty);
});

test('All Notes Off respects sustain, All Sound Off overrides it, reset releases only the pedal', () => {
  const panel = create();
  for (const control of [123, 124, 125, 126, 127]) {
    panel.feed(cc(64, 127));
    panel.feed(on(48));
    panel.feed(on(48));
    assert.deepEqual(panel.feed(cc(control, 0)).notes, [48]);
    assert.deepEqual(panel.feed(cc(64, 0)), empty);
  }
  panel.feed(cc(64, 127));
  panel.feed(on(63));
  panel.feed(off(63));
  panel.feed(on(70));
  assert.deepEqual(panel.feed(cc(121, 0)).notes, [70]);
  assert.deepEqual(panel.feed(off(70)), empty);
  panel.feed(cc(64, 127));
  panel.feed(on(60));
  panel.feed(on(60, 1));
  panel.feed(off(60));
  assert.deepEqual(panel.feed(cc(120, 0)).notes, [60]);
  assert.deepEqual(panel.feed(off(60, 1)), empty);
});

test('source disconnect, MIDI System Reset and global reset clear the right voices', () => {
  const panel = create();
  panel.feed(on(60), 'a');
  panel.feed(on(61, 15), 'a');
  panel.feed(on(66), 'b');
  panel.feed(on(76));
  assert.deepEqual(panel.feed([0xff], 'a').notes, [66, 76]);
  assert.deepEqual(panel.reset('b').notes, [76]);
  assert.deepEqual(panel.reset(), empty);
  panel.feed(on(100), 'a');
  assert.deepEqual(panel.reset('a'), empty);
});

test('out-of-range, truncated, non-note, feedback and unrelated controls are harmless', () => {
  const panel = create();
  panel.feed(on(60));
  for (const data of [[0x90], [0x90, 1], [0x90, 60, -1], [0x80, 60, 128],
    [0x80, 60, 0, 1], [0x90, 2.5, 90], [0xa0, 60, 60], [0x90, 128, 1],
    [0x190, 64, 80], [0xb0, 7, 0], [0xe0, 0, 64], [0xfe], [0xf8],
    [0xff, 0, 0], [0xf0, 0, 0xf7], [], 'abc', null, {}]) {
    assert.deepEqual(panel.feed(data).notes, [60]);
  }
  assert.deepEqual(panel.feed(off(60)), empty);
});

test('recognition is transposition-invariant for every pitch set and bass', () => {
  const pitch = Array.from({length: 12}, (_, pc) => name(60 + pc).slice(0, -1));
  // Normalize the lowest note to C and enumerate all subsets of the 11 others.
  for (let mask = 1; mask < 4096; mask += 2) {
    const notes = pitch.map((_, pc) => 60 + pc).filter(n => mask & (1 << (n - 60)));
    const label = recognize(notes);
    for (let shift = 0; shift < 12; shift++) {
      const expected = label.replace(/(^|\/)([A-G]#?)/g,
        (_, sep, pc) => sep + pitch[(pitch.indexOf(pc) + shift) % 12]);
      assert.equal(recognize(notes.map(n => n + shift)), expected);
    }
  }
});

test('mixed MIDI ownership matches a separate per-press model', () => {
  const tracker = create(), pedals = new Set();
  let seed = 0xac1285, voices = [];
  function pick(max) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) % max;
  }
  for (let step = 0; step < 10000; step++) {
    const src = pick(7), ch = pick(16), n = pick(128), action = pick(13);
    const route = src * 16 + ch;
    const send = msg => tracker.feed(msg, src);
    if (action < 4) {
      voices.push({route, n, held: true});
      send(on(n, ch));
    } else if (action < 7) {
      const pressed = voices.find(v => v.route === route && v.n === n && v.held);
      if (pressed) pressed.held = false;
      send(off(n, ch));
    } else if (action === 7 || action === 8) {
      if (action === 7) pedals.add(route);
      else pedals.delete(route);
      send(cc(64, action === 7 ? 127 : 0, ch));
    } else if (action === 9) {
      for (const v of voices) if (v.route === route) v.held = false;
      send(cc(123, 0, ch));
    } else if (action === 10) {
      voices = voices.filter(v => v.route !== route);
      send(cc(120, 0, ch));
    } else if (action === 11) {
      voices = voices.filter(v => (v.route >> 4) !== src);
      for (let c = 0; c < 16; c++) pedals.delete(src * 16 + c);
      tracker.reset(src);
    } else {
      send(cc(7, 100, ch));
    }
    voices = voices.filter(v => v.held || pedals.has(v.route));
    const expected = Array.from(new Set(voices.map(v => v.n))).sort((a, b) => a - b);
    assert.deepEqual(tracker.snapshot().notes, expected, 'message ' + step);
  }
});
