// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,data,turn,press,release,tap,hold,wait,key,pad,hit,play,steps,step,arrows,boot,status,labels,has,stats,project,save,user,cursor,source,role,isPad,track,arrive,stepPads}=panel();
for(const pads of [false,true]) {
  boot();
  if(pads)tap(7);
  tap(15);turn(2,3);
  assert.equal(data()[208+track()],64);
  step();tap(17);status(0,1);
  const own=()=>pads?hit(1):play(12),other=()=>pads?play(12):hit(1);
  other();assert.equal(steps(pads?1:8),0n);
  own();assert.equal(cursor(),2);
  turn(7,4);assert.equal(cursor(),6);
  own();assert.equal(steps(track()),0x21n);
  tap(5);assert.equal(cursor(),23);own();
  tap(5,2);assert.equal(cursor(),56);own();tap(17);status(0,0);
  assert.equal(steps(track()),0x21n|(1n<<22n)|(1n<<55n));
  assert.equal(steps(pads?1:8),0n);
}
console.log('PASS STEP keys and pads isolated, K7 skips, OCTAVE jumps, 64 positions');
boot();step();tap(17);play(12);tap(17);save();tap(10);wait(400);
hold(7);assert.ok(stepPads());user();tap(10);
assert.ok(!stepPads());status(0,0);
const bytes=project();hit(1);assert.deepEqual(project(),bytes);assert.equal(steps(1),1n);
assert.ok(!e.sim_project_dirty());
console.log('PASS no stale GRID after OPEN, first hit leaves recalled notes alone');
for(const running of [false,true]) {
  boot();tap(7);
  if(!running)step();
  tap(17);if(running)arrive();
  hit(1);tap(12);status(running,0);
  assert.equal(track(),1);play(12);
  assert.equal(steps(1),0n);assert.notEqual(steps(8),0n);
  boot();tap(7);source();turn(2,1);assert.equal(role(8),1);
  tap(12);tap(17);arrive();play(12);tap(7);
  status(1,0);assert.equal(track(),8);hit(1);
  assert.equal(steps(8),0n);tap(17);status(1,0);has('STOP PLAY    K2 LEFT TO PROJECT');
}
boot();tap(17);tap(7);wait(2700);status(0,0);assert.ok(isPad());
console.log('PASS instrument change ends the take before changing focus, retains a loop, cancels count');
boot();turn(6,1);step();tap(17);play(14);tap(17);turn(7,-1);tap(12);
const t2=project();turn(3,3);assert.deepEqual(project(),t2);
tap(15);turn(3,3);assert.deepEqual(project(),t2);
hold(7);turn(3,1);assert.notDeepEqual(project(),t2);
console.log('PASS K3 never rewrites an invisible pitch, GRID allows deliberate editing');
for(const action of [2,3]) {
  boot();tap(15);turn(2,1);hold(7);tap(5);hit(1);
  assert.equal(steps(1),1n<<16n);
  hold(15);turn(1,action-14);tap(4);tap(10);tap(5);tap(10);
  assert.equal(stats(11),1);assert.equal(steps(1),1n<<16n);
  tap(10);assert.equal(steps(1),0n);
  hold(15);tap(10);assert.equal(steps(1),1n<<16n);
}
console.log('PASS PASTE STEP and PASTE PAGE wait for confirmation, Undo restores the previous bar');
