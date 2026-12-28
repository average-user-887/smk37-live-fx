// SPDX-License-Identifier: MIT
// Read the actual application's RGB values before the hardware strip remap.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const m = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.equal(WebAssembly.Module.imports(m).length, 0);
const e = new WebAssembly.Instance(m, {}).exports;
e._initialize();
const rgb = i => e.sim_live_pad_rgb(i);
const frame = () => Array.from({length: 16}, (_, k) => rgb(k));
const sum = c => (c >> 16) + ((c >> 8) & 255) + (c & 255);
const events = [];
function tick(ms) {
  const blocks = Math.ceil(44.1 * ms / e.sim_block_frames());
  for (let b = 0; b < blocks; b++) {
    e.sim_render();
    let msg;
    while ((msg = e.sim_midi_output())) {
      const bytes = new Uint8Array(e.memory.buffer, e.sim_file(), msg & 255);
      if (bytes[0] !== 248) events.push([msg >>> 8, ...bytes]);
    }
  }
}
function send(kind, index, value) { assert.equal(e.sim_smk37(kind, index, value), 0); }
function boot() {
  e.sim_boot(3);
  e.sim_midi_capture(1);
  tick(2600);
  if (e.sim_live_pad_mode) {
    // Replay the original D1 vectors in its explicit RC3 preset.
    assert.equal(e.sim_live_pad_mode(), 0);
    tap(10); send(4,6,3); tick(75); tap(10); tick(2100);
    e.sim_boot(2); e.sim_midi_capture(1); tick(2600);
    assert.equal(e.sim_live_pad_mode(), 3);
  }
  events.length = 0;
}
const button = (n, v) => { send(0,n,v); tick(55); };
const tap = n => { button(n, 1); button(n, 0); };
const bank = v => button(0, v);
const hit = (n,v) => send(3, n, v);
boot();
const idle = frame();
assert.equal(new Set(idle).size, 8);
assert.deepEqual(idle.slice(0,8), idle.slice(8));
assert.equal(rgb(16), 0);
assert.equal(rgb(65535), 0);
for (let i=0; i<16; i++) {
  for (const v of [1, 64, 127]) {
    hit(i, v);
    const peak = rgb(i);
    assert.ok(sum(peak) > sum(idle[i]));
    send(2, i, 0);
    assert.equal(rgb(i), peak);
    tick(80); const dip = rgb(i);
    tick(48); const glint = rgb(i);
    assert.ok(sum(dip) < sum(glint) && sum(glint) < sum(peak));
    tick(180);
    assert.ok(sum(rgb(i)) > sum(idle[i]));
    hit(i, 0);
    tick(260);
    assert.deepEqual(frame(), idle);
  }
}
hit(0,1); hit(8,127);
assert.ok(sum(rgb(0)) < sum(rgb(8)));
hit(0,0); tick(300);
assert.equal(rgb(0),idle[0]);
assert.notEqual(rgb(8),idle[8]);
hit(8,0); tick(300);
assert.deepEqual(frame(),idle);
console.log("PASS all 16 pads velocity, glint, holds, independent releases");

boot();
const revision = e.sim_flash_revision();
bank(1);const tracks = frame();
assert.equal(tracks[0],0x183030);
assert.equal(tracks[1],0x041010);
assert.equal(tracks[8],0x081808);
bank(0);
assert.deepEqual(frame(),idle);tap(0);
hit(15,100);
bank(1);
assert.deepEqual(frame(),tracks);
hit(15,0); tick(300);
assert.deepEqual(frame(),tracks);
bank(0);assert.deepEqual(frame(),idle);
tap(10);hit(0,120);tick(180);hit(0,0);tick(100);
bank(1);assert.equal(rgb(8),0x301008);bank(0);tap(0);
hit(0,100);tick(100);hit(0,0);tick(150);
bank(1);assert.equal(rgb(8),0x081808);bank(0);tap(0);
tap(12);assert.deepEqual(frame(),idle);assert.equal(e.sim_flash_revision(),revision);
tap(7);bank(1);assert.equal(rgb(7),0x183030);assert.equal(rgb(0),0x041010);bank(0);
assert.deepEqual(frame(),idle);
console.log("PASS KNOB BANK priority, T1 mute/unmute, T8 focus, no flash writes on mixer edit");

boot();
button(7,1);tick(680);button(7,0);tick(80);
const step = frame();
assert.ok(step.every(x => x === 0x100818 || x === 0x183010));
hit(0,110);tick(95);hit(0,0);tick(60);
assert.ok(frame().every(x => x === 0x100818 || x === 0x183010));
bank(1); assert.equal(rgb(0),0x183030);
bank(0);tap(0);tap(7);tick(300);
assert.deepEqual(frame(),idle);
tap(10); tick(100);
assert.ok(frame().every(x => x === 0x040804 || x === 0x183010));
tap(12);tick(300);assert.deepEqual(frame(),idle);
hit(1,90);hit(12,115);e.sim_panic();tick(340);assert.deepEqual(frame(),idle);
hit(4,110);boot();assert.deepEqual(frame(),idle);
console.log("PASS NOTE REPEAT step mode, GLOBE mixer, Home, panic and reboot");

// MIDI regression coverage from 1ee627f with the RC2 lighting assertions.
boot();
// Default A01 pads route to T8 GROOVE_808 (channel 10 -> 0x99/0x89), 11 lanes and five alternate pitches.
const drumNotes = [36, 38, 41, 45, 48, 37, 39, 56, 49, 46, 42, 35, 40, 43, 51, 44];
for (let i = 0; i < 16; i++) {
  for (const v of [1, 64, 127]) {
    events.length = 0;
    hit(i, v);
    tick(80);
    assert.ok(sum(rgb(i)) > sum(idle[i]));
    send(2, i, 0);
    tick(48);
    assert.ok(sum(rgb(i)) > sum(idle[i]));
    hit(i, 0);
    tick(80);
    assert.ok(sum(rgb(i)) > sum(idle[i]));
    assert.deepEqual(events, [
        [0, 0x99, drumNotes[i], v], [1, 0x99, drumNotes[i], v], [2, 0x99, drumNotes[i], v],
        [0, 0x89, drumNotes[i], 0], [1, 0x89, drumNotes[i], 0], [2, 0x89, drumNotes[i], 0]
    ]);
  }
}

events.length = 0;
hit(0, 1); hit(8, 127); tick(50);
assert.ok(sum(rgb(8)) > sum(idle[8]));
hit(0, 0); tick(50);
hit(8, 0); tick(50);
assert.ok(sum(rgb(8)) > sum(idle[8]));
assert.deepEqual(events, [
  [0, 0x99, 36, 1], [1, 0x99, 36, 1], [2, 0x99, 36, 1],
  [0, 0x99, 49, 127], [1, 0x99, 49, 127], [2, 0x99, 49, 127],
  [0, 0x89, 36, 0], [1, 0x89, 36, 0], [2, 0x89, 36, 0],
  [0, 0x89, 49, 0], [1, 0x89, 49, 0], [2, 0x89, 49, 0]
]);
console.log("PASS 808 pads 1-11, alternate hits 12-16, active RGB, independent releases");

// Switch pads to pitched T1 DX7 (channel 1 -> 0x90/0x80) and verify all 16 pads.
boot();
tap(7); send(4,5,-7); tick(95);
events.length = 0;
for (let i = 0; i < 16; i++) {
  hit(i, 96); tick(30); hit(i, 0); tick(30);
  assert.ok(sum(rgb(i)) > sum(idle[i]));
}
assert.equal(events.length, 16 * 6);
for (let i = 0; i < 16; i++) {
  const slice = events.slice(i * 6, (i + 1) * 6);
  assert.deepEqual(slice, [
    [0, 0x90, 48 + i, 96], [1, 0x90, 48 + i, 96], [2, 0x90, 48 + i, 96],
    [0, 0x80, 48 + i, 0], [1, 0x80, 48 + i, 0], [2, 0x80, 48 + i, 0]
  ]);
}
console.log("PASS pitched T1 DX7 routing across all 16 pads");
