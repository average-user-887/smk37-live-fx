// SPDX-License-Identifier: MIT
'use strict';
const {assert,panel}=require('./panel-rig.cjs');
const {e,data,turn,press,release,tap,wait,hold,key,pad,hit,play,steps,step,arrows,boot,status,labels,has,stats,box,guide,patch,setup,user,save,project,arrive,knobs,source,track,page,role,keys,pads,isPad,stepPads,cursor,playing,writing,length,pending}=panel();
const count=()=>e.sim_count_in();
const input=(kind,id,v)=>assert.equal(e.sim_smk37(kind,id,v),0);
const frames=e.sim_block_frames();
for(const cancel of [16,17]){
  boot();tap(17);assert.ok(count()>10);play(12);hit(1);assert.equal(steps(1)|steps(8),0n);
  tap(cancel);wait(2700);status(0,0);assert.equal(count(),0);assert.equal(steps(1)|steps(8),0n);
}
for (const clicks of [0,1,2]) {
  boot();tap(15);tap(3);if(clicks)turn(2,clicks);
  tap(2);
  input(0,17,1);
  const pulses=[],intervals=[];
  let rising=false,lastCount=0;
  for(let i=0;i<Math.ceil(44100*2.08/frames);++i){
    const block=new Float32Array(e.memory.buffer,e.sim_render(),2*frames);
    let live=false;for(const sample of block)live||=Math.abs(sample)>1e-5;
    if(live&&!rising)intervals.push(i*frames/44.1);
    rising=live;
    if(i===14)input(0,17,0);
    if(lastCount!==count()){lastCount=count();if(count())pulses.push(lastCount)}
  }
  assert.equal(count(),0);assert.deepEqual(pulses,Array.from({length:16},(_,i)=>16-i));
  assert.ok(intervals.length>=4,JSON.stringify(intervals));
  for(let i=1;i<4;i++)assert.ok(Math.abs((intervals[i]-intervals[0])-500*i)<12,intervals);
  assert.equal(steps(1),0n);
  console.log('PASS cancel, 16 count ticks and four audio clicks at 120 BPM, click mode',clicks,intervals.map(Math.round));
}
for(const bpm of [90,120,150]){
  boot();tap(15);if(bpm!==120)turn(4,bpm-120);
  assert.equal(data()[18]+256*data()[19],bpm);
  input(0,17,1);let n=0;
  do{
    e.sim_render();n++;
    if(n===10){assert.equal(count(),0);input(0,17,0)}
    assert.ok(n<5000);
  }while(n<12||count());
  const elapsed=(n-10)*frames/44.1; // REC taps commit on release.
  assert.ok(Math.abs(elapsed-240000/bpm)<12,'bar at '+bpm+' BPM lasted '+elapsed);
  status(1,1);assert.equal(data()[15],0);
  play(12);assert.equal(steps(1),1n);tap(17);status(1,0);
  tap(16);tap(17);arrive();assert.equal(steps(1),1n);
  tap(16);status(0,0);hold(16);assert.equal(data()[15],0);
}
console.log('PASS measured count-in at 90, 120 and 150 BPM, restart on 01 and rewind');
for(const enter of [()=>tap(12),()=>tap(3),()=>tap(14),()=>tap(13),()=>tap(11),()=>tap(10),
    user,save,()=>tap(15),()=>{tap(15);tap(3)},()=>tap(0),()=>hold(15),()=>hold(7)]){
  boot();enter();tap(17);status(1,1);assert.ok(count()>=13);assert.equal(page(),1);
  assert.ok(!stepPads());arrive();play(12);assert.equal(steps(1),1n);tap(17);
  status(1,0);tap(12);enter();tap(17);status(1,1);assert.equal(count(),0);tap(17);status(1,0);
}
console.log('PASS one-tap record and real-time punch-in from 13 views');
for(let t=1;t<=8;++t){
  boot();tap(15);
  if(t===5||t===8){tap(7);if(t===5)turn(6,-3)}
  else if(t>1)turn(6,t-1);
  assert.equal(track(),t);tap(3);turn(3,-1);tap(2);tap(17);
  assert.equal(count(),0);status(1,1);
  if(t===5||t===8)hit(1);else play(12);
  tap(17);status(1,0);
  const mask=steps(t);assert.ok(mask);
  play(15);hit(2);
  for(let i=1;i<=8;++i)assert.equal(steps(i),i===t?mask:0n,'unexpected track '+i+' with T'+t+' selected');
  tap(16);tap(3);turn(3);tap(2);tap(17);assert.ok(count()>0);
}
console.log('PASS all eight focused tracks, count off and on, unarmed input after punch-out');
