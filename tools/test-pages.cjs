// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,data,turn,press,release,tap,wait,hold,key,pad,hit,play,steps,step,arrows,boot,status,labels,has,stats,box,guide,patch,setup,user,save,project,arrive,knobs,source,track,page,role,keys,pads,isPad,stepPads,cursor,playing,writing,length,pending}=panel();
const names=()=>knobs().filter((_,i)=>!(i&1));
const n8=()=>e.sim_smk37_state()>>>16;
assert.deepEqual(knobs(),['BANK A','A01','BANK B','B01','BANK C','C01','BANK D','D01']);
tap(3);assert.deepEqual(names(),['ALGO','FEEDBK','MONO','LEVEL']);
const before=+knobs()[1];turn(1);assert.equal(+knobs()[1],before+1);
tap(2);turn(2);assert.equal(data()[9],33);
turn(7);assert.equal(data()[9],34);
tap(14);has('FX  LIVE');assert.deepEqual(names(),['REV TM','DLY FB','ALL RET','LEVEL']);
const fx0=knobs();turn(1,-2);assert.equal(+knobs()[1],+fx0[1]-2);
tap(3);assert.deepEqual(names(),['REV TIME','DIVISION','FEEDBACK','RETURN']);assert.equal(+knobs()[1],+fx0[1]-2);
tap(3);assert.deepEqual(names(),['SYNC','DIVISION','BPM','FEEDBACK']);
turn(8,-16);assert.equal(n8(),0);turn(8,16);assert.equal(n8(),129);
tap(14);assert.equal(stats(4),2);tap(12);assert.ok(patch());
tap(14);tap(3);tap(14);assert.equal(stats(4),0);tap(12);assert.ok(patch());
console.log('PASS PATCH banks, sound, voice jog, FX live/shared/delay, master and return');
boot();tap(15);assert.deepEqual(names(),['LEVEL','LENGTH','VOICE','BPM']);
turn(3,32);assert.equal(knobs()[5],'B01');turn(3,-1);assert.equal(knobs()[5],'A32');
hold(7);assert.equal(names()[2],'NOTE');turn(3,-2);hit(1);assert.equal(steps(1),1n);assert.equal(data()[9],31);
hold(7);assert.equal(names()[2],'VOICE');turn(3);assert.equal(data()[9],32);
assert.equal(steps(1),1n);tap(13);assert.equal(page(),15);turn(7);tap(15);
assert.equal(page(),1);assert.equal(data()[9],33);
console.log('PASS SEQ FM voice, GRID tuning, PARA jog, return to SEQ');
boot();tap(17);arrive();play(12);const t=steps(1);assert.ok(t);
for(const [i,n] of [0,2,4,5,6,3,1].entries()){
  if(i)tap(3);
  assert.equal(stats(3),n);status(1,1);
  turn(5,-9);assert.equal(stats(3),n);
  if(n===1||n===3||n===5||n===6){
    const frozen=project(),settings=[0,1,2,4,9].map(j=>e.sim_midi_setting(0,j));
    for(let k=1;k<=4;k++)turn(k);
    assert.deepEqual(project(),frozen);
    assert.deepEqual([0,1,2,4,9].map(j=>e.sim_midi_setting(0,j)),settings);
  }
  assert.equal(steps(1),t);
}
tap(15);turn(7);turn(3);assert.equal(data()[9],1);
tap(14);tap(3);tap(15);status(1,1);
tap(13);turn(7);tap(15);assert.equal(data()[9],2);status(1,1);
tap(7);status(1,0);assert.equal(names()[2],'DRUM');tap(17);hit(1);assert.ok(steps(8)>0n);tap(17);status(1,0);
console.log('PASS REC on all seven views, step, lock and routing guards, voice changes and T8 punch-in');
