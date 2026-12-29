// SPDX-License-Identifier: MIT
// Physical gestures into a silent, isolated instance. No MIDI ports.
'use strict';
const {panel,assert}=require('./panel-rig.cjs');
const rig=panel();
const {e,data,boot,turn,hold,tap,wait,play,hit,stats,has,steps,page,track,knobs,
  length,status,arrive,project,save,user,step,labels,writing}=rig;
const until=(ok,limit)=>{for(let n=0;n<limit&&!ok();n+=4)wait(4);assert.ok(ok(),labels().join('|'))};
for(const t of [8,5]){
  boot();tap(15);tap(7);if(t===5)turn(6,-3);
  assert.equal(track(),t);hold(7);has("SEQ  MATRIX");assert.ok(labels().some(s=>s.startsWith(t===8?'BD ':'S1 ')));
  hit(1);hit(16);assert.equal(stats(16)&65535,32769);
  turn(3);assert.equal(stats(16)&65535,0);
  hit(1);hit(5);assert.equal(stats(16)&65535,17);
  assert.equal(steps(t),32785n);
  turn(3,-1);hit(1);assert.equal(steps(t),32785n);
  turn(3,14);assert.equal(stats(9),t===8?10:7);
  hit(11);assert.equal(stats(16)&65535,1024);
  hold(7);assert.equal(steps(t),33809n);
}
console.log('PASS T8 and T5 stacked hits, independent lanes, scroll and return');
for(const t of [1,8,5]) {
  boot();tap(15);if(t>1)tap(7);if(t===5)turn(6,-3);
  if(t===1)turn(2);
  hold(17);assert.ok(e.sim_count_in());assert.equal(stats(12),2);
  const strike=()=>t===1?play(12):hit(1);
  strike();assert.equal(steps(t),0n);arrive();strike();
  assert.equal(steps(t),1n);assert.equal(stats(12),3);
  wait(t===1?3400:1400);status(1,1);
  until(()=>!writing(),650);status(1,0);assert.equal(stats(12),0);
  wait(450);strike();assert.equal(steps(t),1n);
  hold(17);assert.equal(stats(12),1);strike();assert.equal(steps(t),1n);
  until(()=>stats(12)===2,4200);wait(180);strike();
  assert.notEqual(steps(t),1n);tap(17);status(1,0);assert.equal(stats(12),0);
  hold(17);tap(16);status(0,0);assert.equal(stats(12),0);
}
boot();hold(17);tap(17);wait(2500);status(0,0);
console.log('PASS one loop, count guard, 16/32, live re-arm, early exit and cancel');
boot();tap(15);tap(7);hold(7);hit(1);hit(5);hit(16);hold(7);
const orig=project();
hold(15);turn(1);has('DUP BAR');tap(10);has('CONFIRM CHANGE?');
assert.equal(length(8),16);tap(10);assert.equal(length(8),32);
assert.equal(steps(8),32785n*65537n);
turn(1,-1);tap(10);assert.equal(length(8),16);assert.deepEqual(project(),orig);
turn(1);tap(10,2);tap(10,2);tap(10,2);
assert.equal(length(8),64);const full=project();tap(10);has('64 STEPS FULL');assert.deepEqual(project(),full);
console.log('PASS duplicate appends a bar, confirmation, undo and 64-step limit');
boot();turn(1);save();tap(10);wait(800);const original=project();
step();tap(17);play(12);tap(17);tap(12);const changed=project();
save();turn(3);has('SAVE AS','EMPTY');assert.equal(stats(15),1);
assert.equal(e.sim_live_library()&31,2);tap(10);wait(800);
tap(12);user();turn(4,-1);tap(10);wait(800);assert.deepEqual(project(),original);
tap(12);user();turn(4);tap(10);wait(800);assert.deepEqual(project(),changed);
for(let n=3;n<=16;++n){
  tap(12);save();turn(3);assert.equal(e.sim_live_library()&31,n);tap(10);wait(700);
}
tap(12);save();turn(3);assert.equal(stats(15),2);tap(10);assert.equal(page(),8);has('NO FREE SLOT    K3 RETRY');
console.log('PASS Save As, reopen original and copy, all 16 slots and full-bank refusal');
boot();tap(10);const first=stats(14);tap(2,2);assert.equal(page(),19);has('SCENES');
tap(10);assert.equal(stats(17),first);
tap(3,2);hit(1);hit(10);const other=stats(14);assert.notEqual(first,other);
tap(2,2);turn(1);tap(10);assert.equal(stats(18),other);
hit(1);assert.equal(stats(14),first);hit(2);assert.equal(stats(14),other);
tap(16);wait(300);hit(1);assert.equal(stats(13),1);assert.equal(stats(14),other);
hit(1);assert.equal(stats(13),0);hit(1);
until(()=>!stats(13),2100);assert.equal(stats(14),first);
wait(300);hit(2);tap(16);assert.equal(stats(13),0);assert.equal(stats(14),first);
tap(10);assert.equal(stats(11),1);tap(12);assert.equal(stats(18),other);
boot(2);assert.equal(stats(17)|stats(18),0);
console.log('PASS scene store, mute and solo restore, queue, cancel, stop, replace guard and restart');

boot();tap(15);turn(2);hold(7);tap(5);hit(3);
tap(2,2);hit(3);turn(2);turn(3,10);
const lock=knobs().slice(3,6);assert.notEqual(lock[0],'OFF');
hold(15);turn(1);turn(2,-4);assert.equal(knobs()[3],'1');
turn(2);assert.equal(knobs()[3],'2');tap(10,2);
assert.equal(length(1),48);assert.equal(steps(1),(1n<<18n)|(1n<<34n));
tap(15);tap(2,2);hold(7);turn(7,-64);tap(5,2);hit(3);
assert.equal(stats(8),34);assert.deepEqual(knobs().slice(3,6),lock);
boot();tap(15);hold(7);tap(2,2);
for(let i=1;i<=16;++i){hit(i);turn(2);assert.notEqual(knobs()[3],'OFF')}
const locked=project();hold(15);turn(1);tap(10,2);has('CHORD OR LOCK FULL');
assert.equal(length(1),16);assert.deepEqual(project(),locked);
console.log('PASS duplicate source bar 2 with lock readback and no writes on exhausted lock pool');

for(const action of ['cancel','loss','stop']) {
  boot();tap(15);
  if(action!=='cancel') {const {setup}=rig;setup();assert.equal(data()[16],1)}
  const send=byte=>{new Uint8Array(e.memory.buffer,e.sim_file(),1)[0]=byte;assert.equal(e.sim_midi(1),0);wait(6)};
  if(action==='cancel')tap(16);
  else { send(250);for(let n=0;n<12;n++){send(248);wait(12)} }
  status(1,0);hold(17);assert.equal(stats(12),1,action);
  if(action==='loss')wait(2400);
  else if(action==='cancel'){tap(17);status(1,0);tap(16)}
  else send(252);
  status(0,0);assert.equal(stats(12),0);
  play(12);assert.equal(steps(1),0n);
}
console.log('PASS queued one-loop cancel, transport Stop and external clock timeout');
