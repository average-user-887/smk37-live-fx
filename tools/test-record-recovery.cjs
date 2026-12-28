// SPDX-License-Identifier: MIT
// Exercise the compiled UI and MIDI receive path. No project injection,
// no forced track state and no USB hardware access.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();
const data = () => Buffer.from(new Uint8Array(e.memory.buffer, e.sim_state(), 225));
let blocks = 0;
function wait(ms = 46) {
  const count = Math.ceil(44.1 * ms / e.sim_block_frames());
  blocks += count;
  for (let b = count; b > 0; --b) e.sim_render();
}
const boot = (mode = 3) => { e.sim_boot(mode); wait(2680); };
function event(kind, key, value, ms) {
  assert.equal(e.sim_smk37(kind, key, value), 0);
  wait(ms);
}
const button = (n, v) => event(0, n, v);
const tap = n => { button(n, 1); button(n, 0); };
const bank = n => { button(0, 1); tap(n); button(0, 0); };
const turn = (n, ticks) => event(4, n - 1, ticks, 78);
const key = () => { event(1, 12, 44); event(1, 12, 0); };
const pad = () => { event(3, 0, 45); event(3, 0, 0); };
const mask = t => data().readBigUInt64LE(20 + 20 * (t - 1));
const role = t => e.sim_smk37_session(t - 1) & 255;
const page = () => data()[1];
const length = t => data()[208 + t];
const REC = 17, PLAY = 16, SEQ = 15, PATCH = 12, PART = 7, LEFT = 2;
function check(play, rec) {
  const view = data();
  assert.deepEqual([view[14], view[4]], [play, rec], 'transport / record');
}
function pair(first = PLAY) {
  button(first, 1); tap(PLAY + REC - first); button(first, 0);
}
function knobs() {
  wait(130);
  const a = Buffer.from(new Uint8Array(e.memory.buffer, e.sim_knobs(), 128));
  return Array.from({length: 8}, (_, i) =>
    a.subarray(i * 16, (i + 1) * 16).toString('ascii').split('\0')[0]);
}
function midi(...bytes) {
  new Uint8Array(e.memory.buffer, e.sim_file(), bytes.length).set(bytes);
  assert.equal(e.sim_midi(bytes.length), 0);
  wait(6);
}
function ticks(n) {
  while (n--) { midi(248); wait(13); }
}
function external() {
  tap(SEQ); turn(5, 2); turn(1, 1); turn(5, -2);
  assert.equal(data()[16], 1);
}
function arrive() {
  let n = 0;
  while (e.sim_count_in() && n++ < 3700) wait(2);
  assert.equal(e.sim_count_in(), 0);
  assert.equal(data()[15], 0);
}
function setLive() {
  tap(PART); bank(PATCH); turn(2, 1); tap(SEQ);
  assert.equal(role(8), 1);
}

// Recreate the saved combination on the bench through the visible UI.
// Reboot without clearing the simulator's saved settings.
boot(); external(); setLive(); wait(3200); boot(0);
assert.deepEqual([page(), role(8), data()[16]], [0, 1, 0], 'internal on startup, retain saved role');
external(); tap(PART);
const rev = e.sim_flash_revision();
assert.equal(data()[0], 7);
for (const [advance, col] of [[0, 1], [1, 3], [1, 2]]) {
  if (advance) turn(5, advance);
  assert.deepEqual(knobs().slice(col * 2, col * 2 + 2), ['LENGTH', 'LIVE']);
  for (const delta of [-3, -1, 2]) turn(col + 1, delta);
  assert.equal(role(8), 1); assert.equal(length(8), 64);
}
pair(REC); check(0, 0);
assert.equal(page(), 11, 'blocked role opens SOURCE');
tap(LEFT); assert.equal(page(), 0); tap(SEQ); wait(2700);
assert.equal(role(8), 1); assert.equal(e.sim_flash_revision(), rev);
pair(); check(0, 0);
turn(2, -1); tap(SEQ); assert.equal(role(8), 0);
pair(REC); check(0, 0);
assert.deepEqual(knobs().slice(0, 2), ['CLOCK', 'MIDI']);
turn(1, -1); assert.deepEqual(knobs().slice(0, 2), ['CLOCK', 'INT']);
turn(5, -2); turn(2, -3); assert.equal(length(8), 16);
pair(); check(1, 1); assert.ok(e.sim_count_in() >= 13);
pad(); assert.equal(mask(8), 0n); arrive();
pad(); assert.equal(mask(8), 1n); tap(REC); check(1, 0);
console.log('PASS saved LIVE + session MIDI clock, no settings changed on cancel, explicit PROJECT + INT, record T8 at 01');

for (const start of ['patch', 'play-first', 'rec-first', 'stopped-step']) {
  boot(); external();
  if (start === 'patch') { tap(PATCH); tap(REC); }
  else {
    if (start === 'stopped-step') { tap(REC); check(0, 1); }
    pair(start === 'rec-first' ? REC : PLAY);
  }
  check(0, 0); assert.equal(e.sim_count_in(), 0);
  assert.deepEqual(knobs().slice(0, 2), ['CLOCK', 'MIDI']);
  key(); pad(); assert.equal(mask(1) | mask(8), 0n);
  ticks(9); check(0, 0);
  pair(); check(1, 1); assert.ok(e.sim_count_in() >= 13);
  ticks(96); assert.ok(e.sim_count_in() > 0);
  ticks(1); assert.equal(e.sim_count_in(), 0);
  key(); assert.equal(mask(1), 1n);
}
console.log('PASS no blind start or background STEP on the SYNC page, retry on live USB clock at pulse 97');

for (const part of [1, 8]) for (const stop of ['during-count', 'during-take', 'usb-stop', 'mmc']) {
  boot(); external(); if (part === 8) tap(PART); ticks(8);
  if (stop === 'mmc') { midi(240, 127, 0, 6, 6, 247); midi(250); }
  else pair();
  ticks(stop === 'during-count' ? 24 : 99); check(1, 1);
  if (stop !== 'during-count') { if (part === 8) pad(); else key(); }
  const saved = [mask(1), mask(8)];
  if (stop === 'usb-stop') midi(252);
  else { wait(1550); check(1, 1); wait(800); assert.equal(data()[17], 2); }
  wait(120); check(0, 0); assert.equal(e.sim_count_in(), 0);
  key(); pad(); midi(144, 60, 27); midi(128, 60, 0); midi(153, 38, 29); midi(137, 38, 0);
  assert.deepEqual([mask(1), mask(8)], saved, 'no hits should leak into step entry');
  ticks(8); check(0, 0);
  pair(REC); check(1, 1); tap(REC); check(0, 0);
}
console.log('PASS local and MMC recording, clock loss during count or rolling, USB Stop, earlier hits and restart');

boot(); external(); ticks(6); wait(2380); tap(REC); check(0, 1);
key(); assert.equal(mask(1), 1n); wait(2520); check(0, 1);
key(); assert.equal(mask(1), 3n); tap(REC); check(0, 0);
boot(); tap(SEQ); setLive(); tap(REC); check(0, 0); assert.equal(page(), 11);
tap(REC); check(0, 0); assert.equal(role(8), 1);
turn(2, 1); assert.equal(role(8), 2); tap(REC); check(0, 0);
turn(2, -2); tap(SEQ); tap(REC); check(0, 1); pad(); assert.equal(mask(8), 1n);
console.log('PASS deliberate step entry without a clock, SOURCE cannot start a hidden take on LIVE or OFF');

for (const first of [PLAY, REC]) {
  boot(); tap(SEQ); setLive(); pair(first);
  assert.equal(page(), 11);
  pair(first); check(0, 0); assert.equal(page(), 11);
  turn(2, -1); assert.equal(role(8), 0);
  pair(first); check(1, 1); assert.ok(e.sim_count_in() > 0);
  arrive(); pad(); assert.equal(mask(8), 1n);
}
console.log('PASS both button orders on SOURCE after a deliberate role correction');

let trials = 0;
for (let t = 1; t <= 8; ++t) {
  for (const size of [16, 32, 48, 64]) {
    for (const pulses of [1, 95, 96, 97, 159]) {
      boot(); external();
      if (t === 8) tap(PART);
      else if (t > 1) turn(6, t - 1);
      assert.equal(data()[0], t - 1);
      if (size !== 64) turn(2, size / 16 - 4);
      assert.equal(length(t), size);
      ticks(4); pair((trials++ & 1) ? PLAY : REC);
      ticks(pulses); check(1, 1);
      assert.equal(!!e.sim_count_in(), pulses < 97);
      wait(2260); check(0, 0);
      assert.equal(e.sim_count_in(), 0);
      key(); pad();
      for (let j = 1; j <= 8; ++j) assert.equal(mask(j), 0n);
      assert.equal(length(t), size);
    }
  }
}
assert.equal(trials, 160);
console.log('PASS 160 clock interruptions across eight tracks, four lengths and five pulse boundaries');


// Leave gaps shorter than a control tick. Sending Stop through midi()
// would add a render delay and hide the original race.
function sendNow(port, ...bytes) {
  new Uint8Array(e.memory.buffer, e.sim_file(), bytes.length).set(bytes);
  assert.equal(e.sim_midi_from(port, bytes.length), 0);
}
const usb = (...bytes) => sendNow(1, ...bytes);
function setupClock(internal = false) {
  boot();
  // CLOCK OUT normally ignores a remote Stop. Disable it for this test.
  if (internal) {
    e.sim_midi_edit(0,5,-1); assert.equal(e.sim_midi_setting(0,5),0);
    tap(SEQ); tap(PLAY); tap(REC);
  }
  else { external(); ticks(6); pair(); ticks(99); }
  check(1,1);
}
let boundaries=0;
for (const internal of [false,true]) {
  for (const before of [0,1,2,4,8,12]) for (const after of [0,1,2,4,8,12]) {
    for (const resume of [false,true]) {
      setupClock(internal);
      usb(0x90,60,31);
      wait(before);
      usb(0xfc);
      wait(after);
      if (resume) usb(0xfb);
      usb(0x99,36,32);
      usb(0x80,60,0);
      usb(0x89,36,0);
      wait(75);
      check(+resume,0);
      assert.notEqual(mask(1),0n,'lost the final key before stop');
      assert.equal(mask(8),0n,'recorded a drum after stop');
      ++boundaries;
    }
  }
}
console.log('PASS',boundaries,'last-hit and post-stop pairs including same-block Stop / Continue');
for (const source of [0,1,2]) {
  for (const duringCount of [false,true]) for(const blocks of [0,1,2,3,7]) {
    boot(); external(); ticks(6); pair(); ticks(duringCount ? 24 : 99);
    for(let i=0;i<blocks;++i)e.sim_render();
    usb(0xfc);
    sendNow(source,0x90,60,37);sendNow(source,0x80,60,0);
    sendNow(source,0x99,36,28);sendNow(source,0x89,36,0);
    wait(90);check(0,0);
    assert.equal(mask(1)|mask(8),0n);
    tap(REC);check(0,1);usb(0xfc);wait(90);check(0,1);
    key();assert.equal(mask(1),1n);
  }
}
console.log('PASS all three input ports after Stop, deliberate STEP still armed at rest');
for (const local of [false,true]) for(const count of [false,true]) {
  for (const gap of [0,1,2,3,4,5,6,9,13,16]) {
    boot();external();ticks(6);pair();ticks(count?12:99);check(1,1);
    wait(1910);
    let remaining=200;
    while(data()[14] && remaining-- > 0) e.sim_render();
    assert.equal(data()[14],0,'no external clock timeout');
    wait(gap);
    if(local){key();pad();}
    else {usb(0x90,60,31);usb(0x99,36,34);usb(0x80,60,0);usb(0x89,36,0);}
    wait(90);check(0,0);
    assert.equal(mask(1)|mask(8),0n);
  }
}
console.log('PASS 40 input pairs at and just after the actual external-clock timeout');
for(const local of [true,false]) {
  for(const gap of [0,1,2,4,6,10,20]) {
    setupClock();
    usb(0xfc);
    wait(gap);
    if(local)key();
    else {usb(0x90,60,26);usb(0x80,60,0);}
    wait(60);check(0,0);assert.equal(mask(1),0n);
    tap(REC);check(0,1);key();assert.equal(mask(1),1n);
    tap(REC);check(0,0);
  }
}
console.log('PASS local and remote inputs at the instant of Stop, fresh step entry');

for (const internal of [false,true]) for (const gap of [0,1,2,3,4,5,8,12,16,19,24]) {
  boot();
  if (internal) { e.sim_midi_edit(0,5,-1); tap(SEQ); pair(); arrive(); }
  else { external(); ticks(6); pair(); ticks(99); }
  check(1,1);
  const hits = e.sim_live_ble() & 255;
  usb(0x90,60,31); wait(gap); usb(0xfc); pad(); usb(0x80,60,0);
  wait(75); check(0,0);
  assert.notEqual(mask(1),0n,'lost the final key when switching parts');
  assert.equal(mask(8),0n,'local hit edited a stopped track');
  assert.equal(e.sim_live_ble() & 255,hits+1,'old focus swallowed a playable pad');
}
console.log('PASS 22 USB key / Stop / local pad transitions including zero gap');
function peak() {
  let result = 0;
  for (let b = 0; b < 60; ++b) {
    const samples = new Float32Array(e.memory.buffer,e.sim_render(),2*e.sim_block_frames());
    for (const sample of samples) result = Math.max(result,Math.abs(sample));
  }
  return result;
}
for (const port of [0,1,2]) {
  setupClock(); wait(800);
  assert.ok(peak() < 0.0001);
  usb(0xfc);
  sendNow(port,0x90,60,30);
  assert.ok(peak() > 0.001,'delayed Note On should still sound');
  sendNow(port,0x80,60,0); wait(3500);
  assert.ok(peak() < 0.0001,'Note Off should retire the voice');
  assert.equal(mask(1),0n); check(0,0);
}
console.log('PASS post-stop performance is audible and releases on all simulated MIDI inputs');
for (const allOff of [false,true]) for (const n of [4,31,64,100,127,128,129,160,256]) {
  setupClock(); usb(0xfc);
  for (let i=0;i<n;++i) usb(0x90,59+i%3,17);
  // Repeated Note Ons at the same pitch each need a release.
  if (allOff) usb(0xb0,123,0);
  else for (let i=0;i<n;++i) usb(0x80,59+i%3,0);
  wait(3800); check(0,0); assert.equal(mask(1),0n);
  assert.ok(peak() < 0.0001,'held voice after input burst');
  tap(REC); check(0,1); key(); assert.equal(mask(1),1n);
  tap(REC); check(0,0);
}
console.log('PASS bounded input bursts up to 256 attacks and clean recovery after overflow');

for (const start of [0xfa,0xfb]) for (const gap of [0,1,2,4,10,40]) {
  boot(); external(); ticks(6); tap(REC); check(0,1);
  usb(start); wait(gap); usb(0xfc);
  usb(0x99,36,32); usb(0x89,36,0); wait(90);
  assert.equal(mask(8),0n); check(0,0);
}
for (const resume of [false,true]) for (const gap of [0,1,4,15]) {
  setupClock(); usb(0xfc); wait(gap); if (resume) usb(0xfb);
  usb(0xfc); usb(0x99,36,32); usb(0x89,36,0); wait(150);
  assert.equal(mask(8),0n); check(0,0);
}
console.log('PASS immediate Start or Continue followed by Stop, repeated stops and same-block input');

// Optional continuous-session test. Use one boot and let preference writes
// settle before measuring. No project save or erase should occur in a take.
if (process.argv[3] === '--soak') {
  const runs = Number(process.argv[4] || 2400);
  const swapEvery = Number(process.argv[5] || 1);
  assert.ok(Number.isSafeInteger(runs) && runs >= 12 && runs % 12 === 0);
  assert.ok(swapEvery === 1 || swapEvery === 2);
  boot(); external(); wait(4200); check(0,0);
  const initial = e.sim_flash_revision();
  const firstFrame = blocks;
  const patterns = () => Array.from({length:8},(_,i) => mask(i+1));
  const stops = [0,0,0,0,0,0];
  const elapsed = () => (blocks-firstFrame)*e.sim_block_frames()/44100;
  for (let i=0; i<runs; ++i) {
    if (i % swapEvery === 0) tap(PART);
    const t = data()[0]+1;
    assert.ok(t === 1 || t === 8);
    const strike = t === 1 ? key : pad;
    const how = i % stops.length;
    ++stops[how];
    ticks(7); check(0,0);
    pair((i & 1) ? PLAY : REC);
    assert.ok(e.sim_count_in() > 0);
    const old = patterns();
    ticks(95); strike(); assert.deepEqual(patterns(),old);
    if (how === 0) wait(2200); // Clock loss during the count.
    else {
      ticks(2); assert.equal(e.sim_count_in(),0); check(1,1);
      strike(); ticks(24); strike(); ticks(6);
      assert.equal(mask(t) & 17n,17n);
      switch (how) {
        case 1: wait(2200); break; // Clock loss during a take.
        case 2: usb(252); usb(144,64,23); usb(128,64,0); wait(90); break;
        case 3: usb(252); usb(251); usb(252); pad(); wait(160); break;
        case 4: tap(REC); check(1,0); tap(PLAY); break;
        case 5: tap(PLAY); break;
      }
    }
    wait(150); check(0,0); assert.equal(e.sim_count_in(),0);
    const recorded = patterns();
    key(); pad(); wait(400);
    assert.deepEqual(patterns(),recorded,'stopped input on pass '+i);
    assert.ok(recorded.every((v,k) => (k === 0 || k === 7) ? !(v & ~17n) : v === 0n),
      'unexpected step on pass '+i);
    if ((i+1) % 100 === 0) console.log('Takes',i+1,'simulated seconds',elapsed().toFixed(2));
  }
  wait(4100); check(0,0);
  assert.deepEqual(patterns().map(Number),[17,0,0,0,0,0,0,17]);
  assert.equal(e.sim_flash_revision(),initial,'unexpected simulated storage writes');
  console.log('PASS continuous session',JSON.stringify({
    runs,swapEvery,elapsedSeconds:elapsed(),stops,storageChanges:e.sim_flash_revision()-initial,
    patterns:patterns().map(Number),playing:data()[14],recording:data()[4]
  }));
}
