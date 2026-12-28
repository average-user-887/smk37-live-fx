// SPDX-License-Identifier: MIT
// Virtual panel only. Reads the application's RGB output and in-memory user storage.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
function bench(file) {
  const wasm = new WebAssembly.Module(fs.readFileSync(file));
  assert.equal(WebAssembly.Module.imports(wasm).length, 0);
  const e = new WebAssembly.Instance(wasm, {}).exports;
  e._initialize();
  const messages = [];
  function tick(ms) {
    for (let b = Math.ceil(44.1 * ms / e.sim_block_frames()); b > 0; --b) {
      e.sim_render();
      let msg;
      while ((msg = e.sim_midi_output())) {
        const bytes = new Uint8Array(e.memory.buffer, e.sim_file(), msg & 255);
        if (bytes[0] !== 248) messages.push([msg >>> 8, ...bytes]);
      }
    }
  }
  function boot(clear) {
    e.sim_boot(clear ? 3 : 2);
    e.sim_midi_capture(1);
    tick(2600);
    messages.length = 0;
  }
  const send = (kind, id, v) => assert.equal(e.sim_smk37(kind, id, v), 0);
  const button = (n,v) => { send(0,n,v); tick(55); };
  const tap = n => { button(n,1); button(n,0); };
  const turn = delta => { send(4,5,delta); tick(70); };
  const frame = () => Array.from({length:16}, (_, k) => e.sim_live_pad_rgb(k));
  const memory = () => new Uint8Array(e.memory.buffer, e.sim_flash(), 536576);
  const octave = () => (e.sim_smk37_instruments() >>> 14) & 7;
  return {e, tick, boot, send, button, tap, turn, frame, memory, octave, messages};
}
const {e, tick, boot, send, button, tap, turn, frame, memory, octave, messages} = bench(process.argv[2]);
const sum = c => (c >> 16) + ((c >> 8) & 255) + (c & 255);
const uniform = row => new Set(row).size === 1;
const split = f => uniform(f.slice(0,8)) && uniform(f.slice(8)) && f[0] !== f[8];
const hit = (n,v) => send(3,n,v);
const patchOn = () => Boolean(e.sim_live_effects() & (1 << 16));
const mode = () => e.sim_live_pad_mode();
const revision = () => e.sim_flash_revision();
const mixer = () => new Uint8Array(e.memory.buffer, e.sim_state(), 2)[1] === 6;
boot(true);
assert.equal(mode(),0);
assert.ok(patchOn());
const untouched = frame(), originalRevision = revision();
tick(920);
assert.notDeepEqual(frame(), untouched, "Idle animation needs a first input");
for (let i=0; i<100; ++i) {
  assert.ok(split(frame()) && frame().some(Boolean));
  tick(52);
}
assert.equal(revision(), originalRevision);
assert.deepEqual(messages, []);
console.log("PASS Split rows run before first input, including a full breath with no writes or MIDI");

function select(target) {
  const before = revision();
  tap(10);
  assert.ok(mixer());
  const delta = target - mode();
  if (delta) turn(delta);
  assert.equal(mode(),target);
  assert.equal(revision(),before);
  tap(10);
  assert.ok(!mixer() && !patchOn());
  tap(12);
  assert.ok(patchOn());
  tick(2400);
  if (delta) assert.ok(revision() > before);
  const saved = revision();
  boot(false);
  assert.equal(mode(),target);
  assert.ok(patchOn());
  assert.equal(revision(), saved);
}
for (const target of [0,1,2,3,0]) {
  select(target);
  const before = revision(), first = frame();
  if (target === 0) assert.ok(split(first));
  else if (target === 1) assert.ok(uniform(first));
  else {
    assert.equal(new Set(first).size,8);
    assert.deepEqual(first.slice(0,8), first.slice(8));
  }
  tick(930);
  if (target >= 2) assert.deepEqual(frame(), first);
  else assert.notDeepEqual(frame(), first);
  // All positions, including five empty 808 slots, must track their own pad.
  for (let id=0; id<16; id++) {
    const initial = frame();
    hit(id, 117);
    const struck = frame();
    assert.ok(sum(struck[id]) > sum(initial[id]));
    struck.forEach((v,k) => { if (k !== id) assert.equal(v,initial[k]); });
    send(2,id,0);
    assert.deepEqual(frame(), struck);
    tick(80); const dip = frame()[id];
    tick(48); const later = frame()[id];
    if (target === 3) assert.ok(sum(dip) < sum(later));
    else assert.ok(sum(dip) >= sum(later));
    hit(id,0); tick(325);
    if (target < 2) assert.equal(frame()[id],frame()[id ^ 1]);
    else assert.deepEqual(frame(),initial);
  }
  hit(3,127); hit(4,1);
  assert.ok(sum(frame()[3]) > sum(frame()[4]));
  send(0,0,1);
  assert.equal(frame()[0],0x183030);
  assert.equal(frame()[8],0x081808);
  tick(112);
  send(0,0,0);
  assert.notEqual(frame()[0],0x183030);
  hit(3,0); hit(4,0); tick(340);
  messages.length = 0;
  button(0,1); tap(2); button(0,0);
  assert.deepEqual(frame(), Array(16).fill(0x070707));
  hit(5,106); hit(5,0); tick(1200);
  assert.deepEqual(frame(), Array.from({length:16}, (_,i)=>i===5?0x101010:0));
  tap(1);
  assert.deepEqual(frame(), Array(16).fill(0x070707));
  tap(2); tick(360);
  assert.ok(patchOn());
  assert.equal(mode(),target);
  assert.equal(revision(),before);
  assert.deepEqual(messages,[]);
}
console.log("PASS All four saved modes, single crest vs D1 shimmer, isolation, KNOB BANK and silent diagnostics");
tap(10); turn(-1); assert.equal(mode(),0);
turn(3); turn(1); assert.equal(mode(),3);
const rev = revision();
turn(-1); turn(-1); turn(1);
assert.equal(revision(),rev);
tick(3000); boot(false); assert.equal(mode(),2);
console.log("PASS K6 end stops and delayed storage of the last choice");
if (process.argv[3]) {
  const prior = bench(process.argv[3]);
  assert.equal(typeof prior.e.sim_live_pad_mode,"undefined");
  prior.boot(true);
  const old = prior.octave();
  prior.tap(5); prior.tick(2700); prior.boot(false);
  const changed = prior.octave();
  assert.notEqual(old,changed);
  const legacy = prior.memory().slice();
  memory().set(legacy);
  boot(false);
  assert.equal(mode(),0);
  assert.equal(octave(),changed);
  assert.deepEqual(memory(),legacy);
  select(1);
  assert.equal(octave(),changed);
  const edited = memory().slice();
  const diff = edited.reduce((a,v,i) => { if (v !== legacy[i]) a.push(i); return a; }, []);
  const record = Buffer.from(legacy).lastIndexOf("SKP1");
  assert.ok(record >= legacy.length - 4096);
  assert.equal(edited[record+4] ^ legacy[record+4], 8);
  assert.ok(diff.every(k => k === record+4 || (k >= record+8 && k < record+12)));
  prior.memory().set(edited);
  prior.boot(false);
  assert.equal(prior.octave(),old);
  assert.deepEqual(prior.memory(),edited);
  memory().set(edited); memory()[record+4] ^= 8;
  boot(false);
  assert.equal(mode(),0);
  assert.equal(octave(),old);
  console.log("PASS D1 settings migration and fallback, CRC rejection, only lighting byte and CRC differ");
}
