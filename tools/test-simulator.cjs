// SPDX-License-Identifier: MIT
// Exercise the actual OPEN bridge, sequencer-independent audio and virtual MIDI ports.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
require("../pc/bindings.js");
require("../pc/profile-codec.js");
const binary = fs.readFileSync(process.argv[2]);
const mod = new WebAssembly.Module(binary);
assert.equal(WebAssembly.Module.imports(mod).length, 0);
let e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();

const mem = (addr, n) => new Uint8Array(e.memory.buffer, addr, n);
const read = () => Array.from(mem(e.sim_state(), 168));
const flags = () => e.sim_live_effects();
const patchOn = () => !!(flags() & (1 << 16));
const dawOn = () => !!(flags() & (1 << 25));
const voice = () => (flags() >> 17) & 127;
const fx = () => [flags() & 127, (flags() >> 8) & 127];
const render = n => { while (n-- > 0) e.sim_render(); };
function send(kind, index, value) {
  assert.equal(e.sim_smk37(kind, index, value), 0);
  render(7);
}
function tap(id) { send(0, id, 1); send(0, id, 0); }
const turn = (id, delta) => send(4, id, delta);
const slide = (id, position) => send(7, id, position);
const key = (id, velocity) => send(1, id, velocity);
function drain() {
  const events = [];
  let n;
  while ((n = e.sim_midi_output())) {
    const bytes = Array.from(mem(e.sim_file(), n & 255));
    if (bytes[0] !== 0xf8) events.push([n >> 8, ...bytes]);
  }
  return events;
}
function patch() {
  assert.equal(e.sim_patch_export(), 0);
  return Buffer.from(mem(e.sim_file(), 156));
}
function project() {
  assert.equal(e.sim_export(), 0);
  return Buffer.from(mem(e.sim_file(), 4064));
}
function boot(clear = 3) {
  e.sim_boot(clear);
  e.sim_midi_capture(1);
  assert.equal(read()[0], 0);
  assert.equal(read()[1], 0);
  assert.equal(voice(), 0);
  assert.ok(patchOn() && !dawOn());
  assert.deepEqual(fx(), [127, 0]);
  assert.equal(read()[14], 0);
  assert.equal(read()[12], 0);
  assert.ok(read()[10] > 0);
  drain();
}
function audioBlocks(count) {
  const n = e.sim_block_frames() * 2;
  const samples = new Float32Array(n * count);
  for (let i = 0; i < count; ++i) {
    const ptr = e.sim_render();
    samples.set(new Float32Array(e.memory.buffer, ptr, n), i * n);
  }
  assert.ok(samples.every(x => Number.isFinite(x) && x >= -1 && x < 1));
  return samples;
}
const rms = samples => Math.sqrt(samples.reduce((sum, x) => sum + x*x, 0) / samples.length);
function connectFrame(frame, port = 1) {
  mem(e.sim_file(), frame.length).set(frame);
  e.sim_midi_from(port, frame.length);
  render(14);
  return drain().filter(row => row[1] === 0xf0);
}
function arm(value) {
  for (const id of (value ? [0, 1] : [1, 0])) send(0, id, value);
}

boot();
const bootFlash = e.sim_flash_revision();
assert.equal(e.sim_project_dirty(), 0);
key(12, 100);
const first = rms(audioBlocks(16));
assert.ok(first > 0.00001, "A01 must sound on the very first key");
const saved = patch();
tap(12);
assert.ok(!patchOn());
slide(0,127); slide(0,64);
slide(1,0); slide(1,47);
slide(2,0); slide(2,127);
slide(3,0); slide(3,64);
assert.deepEqual(fx(), [64,47]);
assert.equal(project()[2048+11+209], 0x8f);
tap(12);
assert.ok(patchOn());
turn(4,1);
turn(0, saved[134] > 0 ? -1 : 1);
assert.notEqual(patch()[134], saved[134]);
key(12,0);
const events = drain();
for (const port of [0,1,2]) {
  const performance = events.filter(row => row[0] === port && row[1] < 0xf0);
  assert.deepEqual(performance, [[port,144,60,100],[port,128,60,0]], "one attack and one release");
}
assert.equal(e.sim_flash_revision(), bootFlash);
console.log("PASS A01, first key, PATCH, track sends, BLE/USB/DIN note ownership, no flash writes");

boot();
const initial = project();
tap(1);
assert.ok(dawOn() && patchOn());
assert.deepEqual(drain(), []);
for (let i=0; i<4; ++i) {
  slide(i,10); slide(i,10);
  assert.deepEqual(drain(), []);
  slide(i,63+i); slide(i,63+i);
  assert.deepEqual(drain(), [[1,176,20+i,63+i]]);
}
assert.deepEqual(project(), initial);
assert.deepEqual(fx(), [127,0]);
tap(1);
assert.ok(!dawOn() && patchOn());
slide(0,40);
assert.deepEqual(fx(), [127,0]);
slide(0,127); slide(0,100);
assert.deepEqual(fx(), [100,0]);
assert.deepEqual(drain(), []);
console.log("PASS USB-only DAW CC20..23, first-contact suppression, duplicate suppression and FX pickup");

boot();
const words = new Set();
for (let bank=0; bank<4; ++bank) {
  turn(bank,-127);
  for (let slot=0;slot<32;++slot) {
    if(slot) turn(bank,1);
    assert.equal(voice(),bank*32+slot);
    words.add(patch().toString("hex"));
  }
  turn(bank,1);
  assert.equal(voice(),bank*32+31);
}
assert.equal(words.size,128);
console.log("PASS 128 unique stock OPEN factory timbres and A–D boundaries");

boot();
for (let i=0; i<16; ++i) {
  assert.equal(e.sim_preset(i),0, "Factory starter " + i);
  render(20);
  assert.equal(voice(),i*8);
  assert.equal(read()[14],0);
  assert.equal(read()[12],0);
  assert.ok(project().subarray(0,2048).every(x=>x===0));
}
console.log("PASS all 16 performance starters with empty sequencers");

boot();
const codec=LiveProfileCodec;
const presets=LiveBindings.presets;
function check(token, req, expected) {
  const replies=connectFrame(req);
  assert.equal(replies.length,1);
  assert.equal(replies[0][0],1);
  const actual=codec.decode(token,replies[0].slice(1));
  assert.deepEqual(codec.profileBytes(actual),codec.profileBytes(expected));
}
check(1,codec.query(1),presets[0]);
const rejected=connectFrame(codec.encode(2,presets[1]));
assert.throws(()=>codec.decode(2,rejected[0].slice(1)),/rejected/);
assert.deepEqual(connectFrame(codec.query(3),2),[]);
arm(1);
assert.ok(!dawOn());
assert.deepEqual(connectFrame(codec.encode(4,presets[1]),2),[]);
check(5,codec.query(5),presets[0]);
check(6,codec.encode(6,presets[1]),presets[1]);
arm(0);
check(7,codec.query(7),presets[1]);
console.log("PASS physical arm, USB readback, BLE silence and atomic profile assignment");

const beforeRestart = e.sim_flash_revision();
boot(2);
check(8,codec.query(8),presets[0]);
assert.equal(e.sim_flash_revision(), beforeRestart);
console.log("PASS soft power cycle, volatile map reset and unchanged flash");

// Compare identical, isolated single-key tests. No audio leaves memory.
function sample(cutoff,drive) {
  e = new WebAssembly.Instance(mod, {}).exports;
  e._initialize();
  boot();
  slide(0,127); slide(0,cutoff);
  slide(1,0); slide(1,drive);
  assert.deepEqual(fx(), [cutoff,drive]);
  render(24);
  key(24,92);
  const x = audioBlocks(96);
  key(24,0);
  let edge=0, energy=0;
  for(let i=2;i<x.length;i+=2) {
    edge+=(x[i]-x[i-2])**2;
    energy+=x[i]**2;
  }
  return {rms:rms(x), edge:edge/energy};
}
const dry=sample(127,0), filtered=sample(0,0), driven=sample(127,100);
assert.ok(filtered.rms < dry.rms && filtered.edge < dry.edge);
assert.ok(driven.rms > dry.rms);
console.log("PASS simulator audio, bounded and responsive to cutoff and drive", {dry,filtered,driven});

// The simulator can model queue acceptance, not radio delivery.
e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();
boot();
const meter = () => {
  const m = e.sim_live_ble();
  return [m & 255, (m >>> 8) & 255, (m >>> 16) & 255, m >>> 24];
};
function ports(ready,busy=0) {
  e.sim_midi_ports(ready,busy);
  render(14);
  return drain();
}
const notesOnly = (events,p) => events.filter(([port,status]) =>
  port===p && (status & 224)===128);
function strike(n=12) {
  key(n,99);
  key(n,0);
  return drain();
}
function edit(param,delta,expected) {
  e.sim_midi_edit(0,param,delta);
  render(16);
  assert.equal(e.sim_midi_setting(0,param),expected);
  drain();
}
ports(3);
assert.deepEqual(meter(),[0,0,0,3]);
const unplugged = strike();
assert.deepEqual(notesOnly(unplugged,2),[]);
assert.equal(notesOnly(unplugged,1).length,2);
assert.deepEqual(meter(),[1,0,0,3]);
key(15,100);
drain();
assert.deepEqual(notesOnly(ports(7),2),[], "Connecting must not replay a held key");
key(15,0);
assert.deepEqual(notesOnly(drain(),2),[], "No orphan release for a disconnected key");
assert.deepEqual(meter(),[2,0,0,0]);
assert.deepEqual(notesOnly(strike(),2),[[2,144,60,99],[2,128,60,0]]);
assert.deepEqual(meter(),[3,1,0,0]);

// Apply congestion on the attack itself, before the next clock tick.
e.sim_midi_ports(7,4);
const congested = strike();
assert.equal(notesOnly(congested,1).length,2);
assert.deepEqual(notesOnly(congested,2),[]);
assert.deepEqual(meter(),[4,1,1,4]);
assert.deepEqual(notesOnly(ports(7),2),[], "No stale attacks after queue recovery");
assert.equal(notesOnly(strike(),2).length,2);
assert.deepEqual(meter(),[5,2,1,0]);
edit(1,2,2);
assert.deepEqual(notesOnly(strike(),2),[[2,146,60,99],[2,130,60,0]]);
edit(1,7,9);
assert.deepEqual(notesOnly(strike(),2),[[2,153,60,99],[2,137,60,0]]);
assert.deepEqual(meter(),[7,4,1,0]);
edit(4,-1,0);
assert.deepEqual(notesOnly(strike(),2),[]);
assert.deepEqual(meter(),[8,4,1,1]);
edit(4,1,1);
edit(2,-4,3);
const disabled = strike();
assert.equal(notesOnly(disabled,1).length,2);
assert.deepEqual(notesOnly(disabled,2),[]);
assert.deepEqual(meter(),[9,4,1,2]);
edit(2,4,7);
assert.equal(notesOnly(strike(),2).length,2);
assert.deepEqual(meter(),[10,5,1,0]);
// Confirm the RAM counters wrap independently, without saturating the router.
for (let i=0;i<252;i++) assert.equal(notesOnly(strike(),2).length,2);
assert.deepEqual(meter(),[6,1,1,0]);
boot();
ports(7);
assert.deepEqual(meter(),[0,0,0,0]);
console.log("PASS BLE queue diagnostics, CH1/3/10, gating, independent USB, reconnect and busy recovery");

send(3,0,96);send(3,0,0);
const padOut = drain();
for (const port of [1,2]) {
  const padNotes = notesOnly(padOut,port);
  assert.deepEqual(padNotes.map(x=>x[1]),[153,137]);
  assert.equal(padNotes[0][2],padNotes[1][2]);
}
assert.deepEqual(meter(),[1,1,0,0]);
// OPEN clocks can run while the transport is stopped. A full BLE queue
// for only those ticks used to erase an earlier key's pending release.
key(12,99);
assert.deepEqual(notesOnly(drain(),2),[[2,144,60,99]]);
e.sim_midi_ports(7,4);
render(54);
drain();
assert.deepEqual(meter(),[2,2,0,0]);
const afterTicks = ports(7);
assert.deepEqual(afterTicks.filter(row=>row[0]===2),[], "No reset on a dropped BLE clock");
key(12,0);
assert.deepEqual(notesOnly(drain(),2),[[2,128,60,0]]);
assert.deepEqual(meter(),[2,2,0,0]);
console.log("PASS physical pad CH10 and held key release across BLE clock congestion");

// K8 is always master. Only PATCH SOUND K4 adjusts the track level.
for (const id of [4,5,6,16,17]) {
  boot();
  const level = read()[10];
  tap(id);
  if(id===17)assert.deepEqual([read()[1],read()[4],read()[14]],[1,1,1]);
  else assert.ok(patchOn(), "PATCH lost after button " + id);
  turn(7,-8);
  assert.equal(e.sim_smk37_state() >>> 16,64);
  assert.equal(read()[10],level);
  if(id!==17){
    turn(4,1);turn(3,-8);
    assert.equal(read()[10],level-8);
    assert.equal(e.sim_smk37_state() >>> 16,64);
  }
}
for (const pad of [1,7]) {
  boot();
  send(0,0,1); send(3,pad,90); send(3,pad,0); send(0,0,0);
  assert.equal(read()[0],pad);
  assert.ok(!patchOn(), "No FM bank controls on a different synth");
}
boot();
send(0,10,1);
// Drain periodic clock traffic while holding the overlay for over 600 ms.
for (let i=0;i<52;i++) {render(10);drain();}
slide(0,0); slide(0,127); slide(0,64);
const mixed=drain();
assert.ok(mixed.some(row=>row[0]===1 && row[1]===176 && row[2]===7 && row[3]===64));
assert.equal(read()[10],64);
send(0,10,0);
boot();
tap(1);
slide(0,0);slide(0,40);
assert.deepEqual(drain(),[[1,176,20,40]]);
ports(5);
slide(0,80);
assert.deepEqual(drain(),[]);
ports(7);
slide(0,81);
assert.deepEqual(drain(),[], "No first-sample jump after USB reconnect");
slide(0,82);
assert.deepEqual(drain(),[[1,176,20,82]]);
ports(5); ports(7);
slide(0,91);
assert.deepEqual(drain(),[], "Reconnect re-arms a stationary fader too");
console.log("PASS PATCH during performance, FM focus, held MIX and USB reconnect pickup");

// Check when a release happens as well as how many there are. Loading
// another local FM patch can reset internal voices. It must not cut off
// an external instrument still controlled by a physical key.
boot();
const noRelease = label => {
  const events = drain();
  for (const p of [0,1,2])
    assert.deepEqual(notesOnly(events,p),[],label + " on port " + p);
};
function expectKeys(expected) {
  const events = drain();
  for (const p of [0,1,2])
    assert.deepEqual(notesOnly(events,p).map(row=>row.slice(1)),expected);
}
for (const n of [12,16,19]) key(n,99);
expectKeys([[144,60,99],[144,64,99],[144,67,99]]);
for (const b of [0,1,2,3]) {
  turn(b,1);
  assert.equal(voice(),32*b+b+1);
  noRelease("K" + (b+1) + " cut a held chord short");
}
tap(5);
key(0,89); key(0,0);
noRelease("Octave overlap must keep the original owner");
for (const n of [19,12,16]) key(n,0);
expectKeys([[128,67,0],[128,60,0],[128,64,0]]);
boot();
key(12,101);
expectKeys([[144,60,101]]);
turn(1,1);
noRelease("A program change is local");
tap(6);
expectKeys([[128,60,0]]);
key(12,0);
noRelease("ARP reset must not release twice");
boot();
key(12,90);
expectKeys([[144,60,90]]);
turn(2,1);
noRelease("Hold before BLE loss");
ports(3);
ports(7);
key(12,0);
const reconnected=drain();
for (const p of [0,1])
  assert.deepEqual(notesOnly(reconnected,p),[[p,128,60,0]]);
assert.deepEqual(notesOnly(reconnected,2),[]);
console.log("PASS held chord across local FM changes, overlap, ARP reset and BLE loss");

// The 808 can put a key and a pad on one channel and pitch. The second
// physical hit must retrigger without leaving count-based receivers held.
require("../pc/notes.js");
for (const padFirst of [true,false]) {
  for (const keyUpFirst of [true,false]) {
    boot();
    send(0,0,1); send(3,7,90); send(3,7,0); send(0,0,0);
    assert.equal(read()[0],7);
    drain();
    const drumKey = v => key(0,v);
    const drumPad = v => send(3,4,v);
    const first = padFirst ? drumPad : drumKey;
    const second = padFirst ? drumKey : drumPad;
    first(90);
    expectKeys([[153,48,90]]);
    const pressed=LiveNotes.create();
    pressed.feed([153,48,90]);
    second(108);
    const again=drain();
    for (const p of [0,1,2])
      assert.deepEqual(notesOnly(again,p).map(row=>row.slice(1)),[[137,48,0],[153,48,108]]);
    for (const row of notesOnly(again,1)) pressed.feed(row.slice(1));
    (keyUpFirst ? drumKey : drumPad)(0);
    noRelease("Other drum trigger still held");
    (keyUpFirst ? drumPad : drumKey)(0);
    const last=drain();
    for (const p of [0,1,2])
      assert.deepEqual(notesOnly(last,p),[[p,137,48,0]]);
    for (const row of notesOnly(last,1)) pressed.feed(row.slice(1));
    assert.deepEqual(pressed.snapshot().notes,[]);
  }
}
console.log("PASS balanced 808 key/pad retriggers in both attack and release orders");

// A key held on a previous link cannot own a new note on that port.
// Continuously connected ports must still wait for their own last key.
for (const missing of [0,1,2]) {
  for (const oldFirst of [true,false]) {
    boot();
    key(12,101);
    expectKeys([[144,60,101]]);
    ports(7 ^ (1 << missing));
    tap(5);
    ports(7);
    key(0,98);
    const secondDown = drain();
    for (const p of [0,1,2])
      assert.deepEqual(notesOnly(secondDown,p), p === missing ? [[p,144,60,98]] : []);
    key(oldFirst ? 12 : 0,0);
    const firstUp = drain();
    key(oldFirst ? 0 : 12,0);
    const lastUp = drain();
    for (const p of [0,1,2]) {
      const expected = [[p,128,60,0]];
      const early = p === missing && !oldFirst;
      assert.deepEqual(notesOnly(firstUp,p), early ? expected : []);
      assert.deepEqual(notesOnly(lastUp,p), early ? [] : expected);
    }
  }
}
console.log("PASS independent release ownership across all three reconnects and both key orders");


// Preserve healthy ports when a passive subscriber leaves. Actual inbound
// state still requires OPEN's safety reset on disconnect.
{
  function inbound(port, data) {
    mem(e.sim_file(),data.length).set(data);
    assert.equal(e.sim_midi_from(port,data.length),0);
    render(14);
    drain();
  }
  function passiveLoss() {
    key(12,101);
    expectKeys([[144,60,101]]);
    const changed=[...ports(3),...ports(7)];
    assert.deepEqual(changed.filter(([p])=>p!==2),[],
      "Passive BLE loss must leave all unrelated destinations alone");
    assert.deepEqual(notesOnly(changed,2),[]);
    key(12,0);
    assert.deepEqual(drain(),[[0,128,60,0],[1,128,60,0]]);
  }
  boot();
  passiveLoss();
  inbound(2,[0xfe]); // Active sensing has no voice or pedal state.
  passiveLoss();
  inbound(1,[0x90,69,92]);
  passiveLoss();
  inbound(1,[0x80,69,0]);
  for (const data of [[0x90,69,92],[0xb0,64,127]]) {
    boot();
    key(12,101);
    expectKeys([[144,60,101]]);
    inbound(2,data);
    const cleanup=ports(3);
    for (const p of [0,1])
      assert.ok(cleanup.some(([port,s,cc,v])=>port===p && s===176 && cc===120 && v===0),
        "Keep safety cleanup for state sent by the departed peer");
    key(12,0);
    noRelease("No duplicate after inbound disconnect reset");
    ports(7);
    passiveLoss();
  }
}
console.log("PASS listen-only BLE loss, unrelated USB input and safety reset after BLE notes or sustain");

// A melodic voice and the 808 can use separate input channels but share
// one destination channel. They must agree on one external note lifetime.
for (const padFirst of [true,false]) {
  for (const keyUpFirst of [true,false]) {
    boot();
    edit(1,9,9);
    const melodic=v=>key(0,v);
    const drum=v=>send(3,4,v);
    (padFirst ? drum : melodic)(97);
    expectKeys([[153,48,97]]);
    (padFirst ? melodic : drum)(88);
    noRelease("A second track may not retrigger a note it does not own");
    (keyUpFirst ? melodic : drum)(0);
    noRelease("A shared note needs the last release");
    (keyUpFirst ? drum : melodic)(0);
    expectKeys([[137,48,0]]);
  }
}
console.log("PASS T1 and T8 on one external channel, independent attack and release ordering");

// A key whose external gate was retired by the arpeggiator must not
// block a different physical key playing the same pitch after ARP exits.
for (const oldFirst of [true,false]) {
  boot();
  key(12,101);
  expectKeys([[144,60,101]]);
  tap(6);
  expectKeys([[128,60,0]]);
  tap(6);
  drain();
  tap(5);
  key(0,89);
  expectKeys([[144,60,89]]);
  key(oldFirst ? 12 : 0,0);
  expectKeys(oldFirst ? [] : [[128,60,0]]);
  key(oldFirst ? 0 : 12,0);
  expectKeys(oldFirst ? [[128,60,0]] : []);
}
console.log("PASS ARP resets retire exactly their own gate before same-pitch octave overlap");
