// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,events,data,wait,box,turn,press,release,tap,hold,boot,key,pad,hit,play,setup,page,track,patch,guide,channel,steps,status,labels,has,stats,project,user}=panel(true);
const semi=()=>((e.sim_live_panel()>>>2)&31)-12;
const notes=(expected)=>{
  for (const port of [0,1,2])
    assert.deepEqual(events.filter(([p,s])=>p===port && (s&224)===128)
      .map(row=>row.slice(1)),expected,'wrong note stream on port '+port);
  events.length=0;
};
const clear=()=>{events.length=0};
const digits=()=>box(212,144,21,7);
const zero=digits();
turn(5,-1);assert.equal(semi(),-1);assert.notDeepEqual(digits(),zero);
turn(5);assert.equal(semi(),0);assert.deepEqual(digits(),zero);
for(const c of [0,2,16]){
  const oct=data()[7];press(0);press(c);tap(5);tap(4);release(c);release(0);
  assert.equal(data()[7],oct);assert.equal(semi(),0);status(0,0);
  if(guide())tap(0);
}
tap(0);press(2);press(3);release(2);release(3);
assert.equal(guide(),11);tap(0);assert.ok(!guide() && patch());status(0,0);notes([]);
console.log('PASS K5 semitone reset repaints, overlapping buttons never open SAVE, transpose or start transport');
for(const [id,target] of [[15,1],[2,16],[7,0],[10,6],[14,10],[11,7]]){
  boot();turn(1,1);assert.equal(data()[9],1);
  const flash=e.sim_flash_revision(),rev=e.sim_project_revision();
  if(id===2)user();else tap(id);
  assert.equal(page(),target);clear();tap(12);
  assert.ok(patch());assert.equal(page(),0);assert.equal(data()[9],1);
  assert.equal(e.sim_flash_revision(),flash);assert.equal(e.sim_project_revision(),rev);
  status(0,0);notes([]);
}
boot();hold(7);tap(12);clear();hit(16);play(12);
notes([[153,44,98],[137,44,0],[144,60,88],[128,60,0]]);
for(const seq of [false,true]){
  boot();if(seq)tap(15);
  const text=()=>seq?box(4,223,232,16):box(7,86,227,29);
  const idle=text();
  key(12,90);has('C4');assert.notDeepEqual(text(),idle);key(16,91);key(19,92);
  if(seq)has('C C4 E4 G4');else has('C MAJ','C4 E4 G4');
  key(19,0);key(16,0);key(12,0);
  assert.deepEqual(text(),idle);
  notes([[144,60,90],[144,64,91],[144,67,92],[128,67,0],[128,64,0],[128,60,0]]);
}
console.log('PASS PATCH from each family, GRID exit, held notes and chords on PATCH and SEQ, all note releases');
for(const early of [false,true]){
  boot();tap(5);turn(5,7);assert.equal(semi(),7);
  const voice=e.sim_project_revision();clear();
  for(let n=1;n<=16;++n){
    setup(n-1,false,early);assert.equal(channel(1),n);assert.equal(e.sim_midi_setting(0,1)+1,n);
    has('KEYS CH '+String(n).padStart(2,'0'));
    setup(n,true,early);assert.equal(channel(8),n);assert.equal(e.sim_midi_setting(7,1)+1,n);
    has('PADS CH '+String(n).padStart(2,'0'));assert.equal(channel(1),n);
  }
  setup(16,false,early);assert.equal(data()[16],1);has('SYNC MIDI');
  for(let i=17;i<37;i++)setup(i,false,early);
  assert.equal(channel(1),16);assert.equal(channel(8),16);assert.equal(data()[16],1);
  assert.equal(e.sim_project_revision(),voice);
  setup(16,false,early);assert.equal(data()[16],0);has('SYNC INT');
  notes([]);assert.equal(page(),0);assert.equal(semi(),7);status(0,0);
}
boot();key(12);setup(4);assert.equal(channel(1),1);key(12,0);
notes([[144,60,88],[128,60,0]]);
pad(1);setup(16);assert.equal(data()[16],0);pad(1,0);notes([[153,36,98],[137,36,0]]);
tap(17);setup(16);setup(4);setup(4,true,true);assert.equal(channel(1),1);
assert.equal(channel(8),10);assert.equal(data()[16],0);arriveOrStop();
function arriveOrStop(){tap(17);status(0,0);assert.equal(steps(1),0n);assert.equal(steps(8),0n)}
console.log('PASS all CHN, pad and SYNC legends, both release orders, transposition independent, unused and busy input silent');
boot();turn(1);const flash=e.sim_flash_revision();
for(let i=0;i<80;i++){
  clear();key(12,93);key(16,87);key(19,80);
  if(i%4===0)user();else tap([15,10,15,14][i%4]);
  assert.ok(!patch());tap(12);assert.ok(patch());has('C MAJ','C4 E4 G4');
  tap(0);tap(3,2);tap(2);tap(0);assert.equal(guide(),0);
  turn(5,1);assert.equal(semi(),1);turn(5,-1);assert.equal(semi(),0);
  assert.equal(data()[9],1);key(19,0);key(16,0);key(12,0);
  notes([[144,60,93],[144,64,87],[144,67,80],[128,67,0],[128,64,0],[128,60,0]]);
  assert.equal(e.sim_flash_revision(),flash);
}
console.log('PASS 80 page changes with an edited voice, held chord, help and transpose, no saves');
