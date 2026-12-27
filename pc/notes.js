// SPDX-License-Identifier: MIT
// Read-only interpreter for complete Web MIDI messages. No device I/O.
(function () {
  'use strict';

  const pitch = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const isData = n => Number.isInteger(n) && n >= 0 && n < 128;

  function name(n) {
    return isData(n) ? pitch[n % 12] + (Math.floor(n / 12) - 1) : '';
  }

  // Match exact pitch-class sets. Prefer a root in the bass when ambiguous
  // (C6 vs Am7). Otherwise use this order, then the root nearest the bass.
  const shapes = [
    ['', 0, 4, 7], ['m', 0, 3, 7], ['dim', 0, 3, 6], ['aug', 0, 4, 8],
    ['sus4', 0, 5, 7], ['sus2', 0, 2, 7],
    ['7', 0, 4, 7, 10], ['maj7', 0, 4, 7, 11], ['m7', 0, 3, 7, 10],
    ['mMaj7', 0, 3, 7, 11], ['m7b5', 0, 3, 6, 10], ['dim7', 0, 3, 6, 9],
    ['6', 0, 4, 7, 9], ['m6', 0, 3, 7, 9], ['7sus4', 0, 5, 7, 10],
    ['7b5', 0, 4, 6, 10], ['7#5', 0, 4, 8, 10],
    ['add9', 0, 2, 4, 7], ['madd9', 0, 2, 3, 7],
    ['9', 0, 2, 4, 7, 10], ['maj9', 0, 2, 4, 7, 11], ['m9', 0, 2, 3, 7, 10],
    ['7b9', 0, 1, 4, 7, 10], ['7#9', 0, 3, 4, 7, 10],
    ['6/9', 0, 2, 4, 7, 9], ['m6/9', 0, 2, 3, 7, 9]
  ];
  const byMask = new Map(shapes.map(([suffix, ...intervals], rank) => [
    intervals.reduce((mask, interval) => mask | (1 << interval), 0), {suffix, rank}
  ]));

  function recognize(notes) {
    if (!notes || typeof notes[Symbol.iterator] !== 'function') return '';
    let lowest = 128;
    let mask = 0;
    for (const n of notes) {
      if (!isData(n)) return '';
      lowest = Math.min(lowest, n);
      mask |= 1 << (n % 12);
    }
    if (!mask) return '';
    const bass = lowest % 12;
    let bestRank = Infinity;
    let chord = '';
    for (let distance = 0; distance < 12; distance++) {
      const root = (bass + distance) % 12;
      if (!(mask & (1 << root))) continue;
      const relative = ((mask >>> root) | (mask << (12 - root))) & 0xfff;
      const shape = byMask.get(relative);
      if (!shape || shape.rank >= bestRank) continue;
      if (root === bass) return pitch[root] + shape.suffix;
      chord = pitch[root] + shape.suffix + '/' + pitch[bass];
      bestRank = shape.rank;
    }
    return chord;
  }

  function create() {
    // Each input and channel owns its presses and sustain pedal. Zero presses
    // means the key is released but the pedal is still holding the note.
    const sources = new Map();
    let cache;

    function snapshot() {
      if (!cache) {
        const sounding = new Set();
        for (const channels of sources.values()) {
          for (const channel of channels.values()) {
            for (const n of channel.keys.keys()) sounding.add(n);
          }
        }
        const notes = Array.from(sounding).sort((a, b) => a - b);
        cache = {notes, names: notes.map(name), chord: recognize(notes)};
      }
      return {notes: cache.notes.slice(), names: cache.names.slice(), chord: cache.chord};
    }

    function reset(source) {
      if (arguments.length === 0) sources.clear();
      else sources.delete(source);
      cache = undefined;
      return snapshot();
    }

    function feed(bytes, source = 'midi') {
      if (bytes && bytes.length === 1 && bytes[0] === 0xff) return reset(source);
      if (!bytes || bytes.length !== 3) return snapshot();
      const status = bytes[0], a = bytes[1], b = bytes[2];
      if (!Number.isInteger(status) || status < 0x80 || status >= 0xc0 ||
          !isData(a) || !isData(b)) return snapshot();
      const cmd = status & 0xf0;
      const number = status & 15;
      const press = cmd === 0x90 && b !== 0;
      const pedalDown = cmd === 0xb0 && a === 64 && b >= 64;
      let channels = sources.get(source);
      let channel = channels && channels.get(number);
      if (!channel) {
        if (!press && !pedalDown) return snapshot();
        if (!channels) sources.set(source, channels = new Map());
        channels.set(number, channel = {keys: new Map(), pedal: false});
      }

      const keys = channel.keys;
      if (press) {
        keys.set(a, (keys.get(a) || 0) + 1);
      } else if (cmd === 0x80 || cmd === 0x90) {
        const held = keys.get(a);
        if (!held) return snapshot();
        if (held > 1 || channel.pedal) keys.set(a, held - 1);
        else keys.delete(a);
      } else if (cmd === 0xb0 && (a === 64 || a === 121)) {
        // Reset All Controllers releases the pedal but keeps held keys.
        channel.pedal = pedalDown;
        if (!channel.pedal) {
          for (const [n, count] of keys) if (!count) keys.delete(n);
        }
      } else if (cmd === 0xb0 && a === 120) {
        keys.clear(); // All Sound Off overrides sustain.
      } else if (cmd === 0xb0 && a >= 123) {
        // All Notes Off and channel mode changes respect sustain.
        if (channel.pedal) for (const n of keys.keys()) keys.set(n, 0);
        else keys.clear();
      } else {
        return snapshot();
      }

      if (!channel.pedal && !keys.size) channels.delete(number);
      if (!channels.size) sources.delete(source);
      cache = undefined;
      return snapshot();
    }

    return Object.freeze({feed, reset, snapshot});
  }

  globalThis.LiveNotes = Object.freeze({create, name, recognize});
})();
