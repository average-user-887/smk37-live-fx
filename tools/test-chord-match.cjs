// SPDX-License-Identifier: MIT
// Compare each nonempty pitch-class set at each of its possible bass notes.
'use strict';
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
require('../pc/notes.js');

const output = execFileSync(process.argv[2], ['--chord-matrix'], {
  encoding: 'utf8', maxBuffer: 2 * 1024 * 1024
}).trimEnd().split(/\r?\n/);
let index = 0, named = 0;
for (let bass = 48; bass < 60; ++bass) {
  for (let mask = 1; mask < 4096; mask += 2) {
    const keys = [];
    for (let i = 0; i < 12; ++i) if (mask & (1 << i)) keys.push(bass + i);
    // Expand only a minor suffix. Preserve "dim", "maj" and slash basses.
    let line = LiveNotes.recognize(keys)
      .replace(/^([A-G]#?)m(?!aj)/, '$1MIN').toUpperCase();
    if (line) ++named;
    for (const n of keys) {
      if (line.length > 29) { line += '+'; break; }
      line += (line ? ' ' : '') + LiveNotes.name(n);
    }
    assert.equal(output[index++], line, 'MIDI ' + keys.join(','));
  }
}
assert.equal(index, 24576);
assert.equal(output.length, index);
assert.ok(named > 0);
console.log('PASS', index, 'LCD and editor key sets, including', named, 'chord labels');
