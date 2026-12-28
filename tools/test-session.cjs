// SPDX-License-Identifier: MIT
// Drive the compiled keyboard through ordinary panel events. Input is local
// to this WebAssembly instance. No firmware communication or host persistence.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();
const data = () => Buffer.from(new Uint8Array(e.memory.buffer, e.sim_state(), 225));
function wait(ms = 46) {
  const count = Math.ceil(44.1 * ms / e.sim_block_frames());
  for (let b = count; b > 0; --b) e.sim_render();
}
const boot = (mode = 3) => { e.sim_boot(mode); wait(2680); };
function event(kind, key, value, ms) {
  assert.equal(e.sim_smk37(kind, key, value), 0);
  wait(ms);
}
const button = (n, v) => event(0, n, v);
const tap = n => { button(n, 1); button(n, 0); };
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
const GLOBE=10;
function open(){ tap(GLOBE); assert.equal(page(),6); tap(LEFT); assert.equal(page(),16); }
function save(){ tap(GLOBE); assert.equal(page(),6); tap(RIGHT); assert.equal(page(),8); }
function external() {
  button(GLOBE,1);event(1,16,56);event(1,16,0);button(GLOBE,0);
  assert.equal(data()[16], 1);
}
function arrive() {
  let n = 0;
  while (e.sim_count_in() && n++ < 3700) wait(2);
  assert.equal(e.sim_count_in(), 0);
  assert.equal(data()[15], 0);
}
const RIGHT = 3;
const flash = () => Buffer.from(new Uint8Array(e.memory.buffer,e.sim_flash(),536576));

const info = () => e.sim_live_library();
const slot = () => info() & 31;
const warning = () => !!(info() & 1024);
const dirty = () => !!e.sim_project_dirty();
const project = () => {
  assert.equal(e.sim_export(), 0);
  // 4,064-byte arrangement, then 200 bytes of tuning and integrity data.
  return Buffer.from(new Uint8Array(e.memory.buffer,e.sim_file(),4264));
};
const equal = (a,b,why) => {
  assert.equal(a.length,b.length);
  const mismatch = a.findIndex((v,i)=>v!==b[i]);
  assert.equal(mismatch,-1,why+' (first differing byte)');
};
function afterPowerOn() {
  check(0,0);
  assert.deepEqual([page(),data()[9],data()[16]],[0,0,0]);
  assert.ok(e.sim_live_effects() & 65536);
}
function stored(slotNo) {
  open();
  assert.equal(info() & 32,0); assert.equal(slot(),slotNo);
  assert.ok(info() & 2048);
  tap(GLOBE); assert.equal(page(),1);
}
boot(); afterPowerOn();
const first = flash();
external(); wait(4800);
equal(flash(),first,'clock only wrote storage');
assert.equal(data()[16],1);
tap(PATCH); tap(14); tap(SEQ); assert.equal(data()[16],1);
boot(2); afterPowerOn(); equal(flash(),first,'restart wrote storage');
tap(REC); check(1,1); arrive(); key(); tap(REC); check(1,0); tap(PLAY);
assert.notEqual(mask(1),0n);
console.log('PASS clock stays MIDI in session, reboots INT without writing, one-tap REC');
for (const part of [1,5,8]) {
  boot(); tap(SEQ);
  if (part!==1) { tap(PART); if(part===5) turn(6,-3); }
  assert.equal(data()[0],part-1); assert.equal(role(part),0);
  const hit=part===1?key:pad;
  turn(2,-4); tap(REC); check(1,1); assert.ok(e.sim_count_in()>=13);
  hit(); assert.equal(mask(part),0n);
  arrive(); hit(); assert.equal(mask(part),1n);
  tap(GLOBE); tap(RIGHT); assert.equal(page(),6); check(1,1);
  tap(REC); tap(PLAY); check(0,0);
  tap(SEQ); tap(LEFT); tap(REC); tap(GLOBE); tap(RIGHT); assert.equal(page(),6); check(0,1); tap(REC);
  tap(RIGHT); assert.equal(page(),8); if (part>1) turn(4,part-1);
  const bytes=project(); tap(GLOBE); wait(3500);
  assert.equal(page(),1); const snapshot=flash(); boot(2); afterPowerOn();
  stored(part); equal(project(),bytes,'T'+part+' through power cycle');
  assert.equal(mask(part),1n);
  equal(flash(),snapshot,'recall wrote flash');
}
console.log('PASS internal count-in and recall on T1, T5, T8, Save blocked in live and step entry');

// Fill every user slot from ordinary performance gestures. Include named
// patches, track sound, mixed sends, shared effects, drum and sample cells.
boot();
const saved = [];
for(let i=1;i<=16;i++) {
  tap(SEQ); if(data()[0]) tap(PART);
  assert.equal(data()[0],0); turn(2,-4); assert.equal(length(1),16);
  turn(3,1); turn(4,1);
  tap(14); turn(3,2); turn(4,3); tap(RIGHT); turn(1,-1);turn(3,2);
  tap(SEQ); tap(REC); arrive(); key(); tap(REC);
  tap(PART); if (data()[0]===7) turn(6,-3);
  assert.equal(data()[0],4);tap(REC); pad(); tap(REC);
  turn(6,3); assert.equal(data()[0],7);
  tap(REC); pad(); tap(REC); tap(PLAY);
  save();
  if(i>1)turn(4,1);
  assert.equal(slot(),i); assert.equal(info()&2048,0);
  turn(1,1); turn(2,1);
  saved[i]=project(); assert.equal(saved[i][3852],4);
  if(i>1)assert.ok(!saved[i-1].equals(saved[i]));
  tap(GLOBE); wait(3050); assert.equal(page(),1);assert.equal(dirty(),false);
  const image=flash(); boot(2); afterPowerOn(); assert.equal(mask(1),0n);
  save();assert.equal(slot(),i); tap(GLOBE);
  assert.equal(page(),8); assert.ok(warning());
  tap(PATCH); assert.equal(page(),0); assert.ok(!warning());
  equal(flash(),image,'cancel changed slot '+i);
  stored(i); equal(project(),saved[i],'recall slot '+i);
  equal(flash(),image,'load current slot '+i);
  for(const t of [1,5,8])assert.notEqual(mask(t),0n);
}
console.log('PASS 16 named slots, recorded tracks, sound and FX, reboot, cancel and recall, all 4264 bytes each');
boot(2); stored(16);
save(); const before=flash();
for(const [knob,delta] of [[4,-1],[4,1],[1,1],[2,1]]) {
  tap(GLOBE); assert.ok(warning()); turn(knob,delta);
  assert.ok(!warning()); assert.equal(page(),8);
}
tap(GLOBE);assert.ok(warning());
equal(flash(),before,'destination or name edit bypassed confirmation');
tap(PATCH);assert.ok(dirty());
open();
const edited=project();turn(4,-1);assert.equal(slot(),15);
assert.ok(dirty());equal(project(),edited,'preset scrolling discarded edits');
tap(GLOBE);assert.ok(warning());equal(project(),edited,'dirty open skipped its warning');
tap(SEQ);equal(project(),edited,'SEQ ignored pending edits');
save();assert.equal(slot(),16);tap(GLOBE);assert.ok(warning());
tap(GLOBE);wait(3120);
assert.equal(page(),1);assert.equal(dirty(),false);
assert.ok(!edited.equals(saved[16]));saved[16]=edited;
boot(2);stored(16);equal(project(),edited,'explicit replace did not persist');
for(let i=15;i>=1;--i) {
  open();turn(4,-1);assert.equal(slot(),i);tap(GLOBE);
  assert.equal(page(),1);equal(project(),saved[i],'neighbor changed '+i);
}
console.log('PASS K1, K2, K4 disarm replacement, dirty browse keeps edits, explicit replace leaves 15 neighbors intact');

// The project and the browser's last-slot preference have different lifetimes.
// Simulate a restart after a completed save, never a power cut during a write.
for (const mode of ['playing', 'stopped', 'stop-after-save']) {
  for (const delay of [0, 100, 3050]) {
    boot(); afterPowerOn();
    tap(SEQ); turn(2, -4); tap(PATCH); tap(REC); arrive(); key(); tap(REC);
    check(1, 0); assert.notEqual(mask(1), 0n);
    if (mode === 'stopped') tap(PLAY);
    save(); turn(4, 1);
    assert.equal(slot(), 2); turn(1, 1); turn(2, 1);
    const bytes = project();
    tap(GLOBE); assert.equal(page(), 1); assert.equal(dirty(), false);
    check(mode === 'stopped' ? 0 : 1, 0);
    if (mode === 'stop-after-save') tap(PLAY);
    wait(delay);
    const snapshot = flash();
    boot(2); afterPowerOn();
    equal(flash(), snapshot, 'restart changed user data');
    open();
    const remembered = mode !== 'playing' && delay === 3050;
    assert.equal(slot(), remembered ? 2 : 1, 'last slot ' + mode + ' ' + delay);
    if (!remembered) turn(4, 1);
    assert.equal(slot(), 2); tap(GLOBE); assert.equal(page(),1);
    equal(project(), bytes, 'slot 02 ' + mode + ' ' + delay);
  }
}
console.log('PASS 9 restarts after saving, project survives while playing, slot hint updates after idle');
