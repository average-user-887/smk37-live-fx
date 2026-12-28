// SPDX-License-Identifier: MIT
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
const e = new WebAssembly.Instance(mod, {}).exports;
e._initialize();
const data = () => Uint8Array.from(new Uint8Array(e.memory.buffer,e.sim_state(),225));
const held = () => e.sim_smk37_instruments();
const keys = () => (held() & 7) + 1;
const pads = () => (held() >> 3 & 7) + 1;
const isPad = () => Boolean(held() & (1<<20));
const stepPads = () => Boolean(e.sim_smk37_state() & 2);
const patch = () => Boolean(e.sim_live_effects() & 65536);
const steps = n => Buffer.from(data().slice(20+(n-1)*20,28+(n-1)*20)).readBigUInt64LE();
const wait = (ms=45) => {
  for (let b=Math.ceil(44.1*ms/e.sim_block_frames()); b > 0; --b) e.sim_render();
};
const dispatch=(kind,id,v,ms)=>{assert.equal(e.sim_smk37(kind,id,v),0);wait(ms)};
const turn=(i,steps=1)=>dispatch(4,i-1,steps,70);
const press=i=>dispatch(0,i,1),release=i=>dispatch(0,i,0);
const tap=i=>{press(i);release(i)};
const bank = cb => { press(0); cb(); release(0); };
const key=(id,v=88)=>dispatch(1,id,v);
const pad=(n,v=98)=>dispatch(3,n-1,v);
const hit=n=>{pad(n);pad(n,0)};
const play=n=>{key(n);key(n,0)};
const reset=()=>{e.sim_boot(3);wait(2650)};
// Press only the physical-panel equivalents. Read back the track masks
// and actual transport. No direct edits to the project or sequencer state.
const track = () => data()[0]+1;
const page = () => data()[1];
const cursor = () => data()[2]+1;
const writing = () => data()[4] === 1;
const playing = () => data()[14] === 1;
const length = t => data()[208+t];
const pending = t => data()[216+t];
const seqName=()=>{
  wait(105);
  const a=e.sim_lcd_targets(), n=e.sim_lcd_count();
  const b=Buffer.from(new Uint8Array(e.memory.buffer,a,n*64));
  const str=i=>b.subarray(i,i+16).toString('ascii').split('\0')[0];
  for(let off=0;off<b.length;off+=64)if(str(off+32)==='SEQ PAGE')return str(off+48);
  throw Error('Missing SEQ page '+data()[1]);
};
const pages=['1/3 PLAY','2/3 RHYTHM','3/3 SYNC','A1/4 MIDI TRK','A2/4 MIDI OUT','A3/4 STEP','A4/4 LOCKS'];
const toRhythm = () => turn(5);
const ctr = () => [track(), keys(), pads(), isPad(), page()];
const mode = () => [playing(),writing()];
const rewind = () => {press(2);tap(16);release(2)};

const count=()=>e.sim_count_in();
const step=n=>data()[15+20*(n-1)];
const arrive=()=>{
  let t=0;
  while (count() && t++<4500) wait(1);
  assert.equal(count(),0);assert.equal(step(track()),0);
};
const pair=(first=16, reverse=false)=>{
  const second=33-first;
  const before=mode();
  press(first);wait(90);
  assert.deepEqual(mode(),before,"first edge leaked into solo transport");
  press(second);assert.deepEqual(mode(),[true,true]);
  assert.ok(count()>=15);
  release(reverse?first:second);release(reverse?second:first);
  assert.ok(count()>=13);assert.equal(page(),1);
};
for(const first of [16,17])for(const reverse of [false,true]) {
  reset();pair(first,reverse);
  assert.equal(track(),1);
  play(12);hit(1);assert.equal(steps(1)|steps(8),0n);
  arrive();
  play(12);hit(1);assert.equal(steps(1),1n);assert.equal(steps(8),0n);
  tap(7);assert.equal(track(),8);play(13);hit(5);
  assert.equal(steps(1),1n);assert.ok(steps(8)>0n);
  tap(17);assert.deepEqual(mode(),[true,false]);
  tap(16);assert.deepEqual(mode(),[false,false]);
}
console.log("PASS both press and release orders, count suppresses entry, focus follows NOTE REPEAT, punch out");
reset();tap(7);tap(15);turn(2,-3);bank(()=>tap(7));
hit(5);assert.equal(steps(8),16n);assert.ok(stepPads());
tap(16);wait(900);assert.ok(step(8)>=6);tap(16);
assert.ok(step(8)>=6);pair(17);
assert.equal(track(),8);assert.ok(!stepPads());assert.equal(step(8),0);
arrive();hit(2);play(12);assert.equal(steps(8),17n);assert.equal(steps(1),0n);
wait(320);pair(16,true);assert.equal(step(8),0);assert.equal(steps(8),17n);
arrive();hit(4);assert.equal(steps(8),17n);tap(16);
assert.deepEqual(mode(),[false,false]);
console.log("PASS T8, return from grid, paused rewind, restart while recording, earlier hits survive, PLAY exits REC");
for (const cancel of [16,17]) {
  reset();tap(15);turn(6,1);pair(17);
  assert.equal(track(),2);wait(350);tap(cancel);wait(2050);
  assert.deepEqual(mode(),[false,false]);assert.equal(count(),0);
  assert.equal(steps(2),0n);
  rewind();tap(15);tap(17);tap(16);assert.equal(count(),0);
}
reset();tap(15);toRhythm();turn(3,1);pair();tap(17);rewind();tap(15);tap(17);tap(16);assert.ok(count()>10);
console.log("PASS PLAY or REC cancels count-in, no late arm, original OFF and ON count settings survive");
reset();tap(15);turn(6);tap(16);wait(315);pair();
arrive();play(12);assert.equal(steps(2),1n);assert.equal(steps(1),0n);
tap(17);tap(16);bank(()=>tap(12));turn(2,1);tap(3);
assert.equal(e.sim_smk37_session(1)&255,1);
press(16);tap(17);release(16);assert.deepEqual(mode(),[false,false]);assert.equal(count(),0);
console.log("PASS running T2 restarts on step 01, LIVE role never arms a counted take");
reset();
const input=(kind,id,v)=>assert.equal(e.sim_smk37(kind,id,v),0);
input(0,16,1);input(0,17,1);
const intervals=[], frames=e.sim_block_frames();
let rising=false, lastCount=0, seen=0;
for(let i=0;i<Math.ceil(44100*2.15/frames);++i) {
  const block=new Float32Array(e.memory.buffer,e.sim_render(),2*frames);
  let live=false;for(const sample of block)live||=Math.abs(sample)>1e-5;
  if(live&&!rising)intervals.push(i*frames/44.1);
  rising=live;
  if(i===14) {input(0,17,0);input(0,16,0);}
  if(lastCount!==count()) {lastCount=count();if(count())seen|=1<<(count()-1);}
}
assert.equal(count(),0);assert.equal(seen&65535,65535);
assert.ok(intervals.length>=4,JSON.stringify(intervals));
for(let i=1;i<4;i++)assert.ok(Math.abs((intervals[i]-intervals[0])-500*i)<12,intervals);
assert.equal(steps(1),0n);
console.log("PASS simultaneous scan, 16 count ticks, 4 measured audio clicks at 120 BPM (ms)",intervals.map(Math.round));

// Running and stopped transport must accept both press orders, even if
// PLAY is the *second* edge while the song is already playing.
for (const [view, open, id] of [
  ['PATCH',()=>{},0],['MIX',()=>tap(10),6],['FM quick',()=>tap(13),15],
  ['EFFECTS',()=>tap(14),10],['DELAY',()=>{tap(14);turn(5,2)},10],
  ...pages.map((caption,i)=>[caption,()=>{
    if(i<3)tap(15);else bank(()=>tap(15));
    const offset=i<3?i:i-3;if(offset)turn(5,offset);
    assert.equal(seqName(),caption);
  },1])
]) for(const moving of [false,true])for(const first of [16,17]){
  reset();
  if (moving) { tap(16);wait(370);assert.ok(playing()); }
  open();
  assert.equal(page(),id,view);
  const target=track();
  try {pair(first,first===17);} catch(err){throw Error(view+' playing='+moving+' first='+first+': '+err.message);}
  assert.equal(track(),target,view+' changed track');
  arrive();play(12);assert.equal(steps(target),1n,view);
  tap(17);assert.deepEqual(mode(),[true,false]);
}
console.log("PASS counted takes in both orders from 12 views, stopped and running");

// Restart against a live loop at different internal tempos, including
// the same scan for the two switch edges. Measure the actual scheduler.
const tempo=()=>data()[18]+256*data()[19];
for(const adjust of [-30,30]){
  reset();tap(15);turn(4,adjust);
  const bpm=tempo();assert.equal(bpm,120+adjust);
  tap(16);wait(393);
  input(0,16,1);input(0,17,1);
  let ticks=0;
  do{
    e.sim_render();ticks++;
    if(ticks===10){input(0,16,0);input(0,17,0);}
    assert.ok(ticks<5000);
  }while(ticks<12||count());
  const elapsed=ticks*e.sim_block_frames()/44.1;
  assert.ok(Math.abs(elapsed-240000/bpm)<12, 'count at '+bpm+' BPM lasted '+elapsed);
  assert.deepEqual(mode(),[true,true]);
  assert.equal(step(1),0);
  play(12);assert.equal(steps(1),1n);
  tap(17);assert.deepEqual(mode(),[true,false]);
}
console.log("PASS simultaneous restart on a running loop, timed one bar at 90 and 150 BPM");
for(let n=1;n<=8;n++){
  reset();tap(15);
  if(n===8)tap(7);else if(n>1)turn(6,n-1);
  assert.equal(track(),n);
  if(data()[12+20*(n-1)])bank(()=>hit(n+8));
  assert.equal(data()[12+20*(n-1)],0);
  tap(16);tap(17);wait(270);assert.deepEqual(mode(),[true,true]);
  pair(17,true);arrive();
  if(n===8){hit(2);play(12);}else{play(12);hit(2);}
  for(let j=1;j<=8;j++)assert.equal(steps(j),j===n?1n:0n,'record T'+n+' / observed T'+j);
  tap(17);assert.deepEqual(mode(),[true,false]);
  hit(3);play(13);assert.equal(steps(n),1n);
}
console.log("PASS all eight focused tracks from an active take, with no new hits after punch-out");
