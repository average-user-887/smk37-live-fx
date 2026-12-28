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

const state = () => Array.from(data().slice(0,5));
const page = () => data()[1];
const ons = () => [data()[14],data()[4]];
const turnWhileRecording = (n,by=1)=>{
  turn(n,by);assert.deepEqual(ons(),[1,1]);
};
const val = () => {
  wait(115);
  const a=new Uint8Array(e.memory.buffer,e.sim_knobs(),128);
  return Array.from({length:8},(_,i)=>String.fromCharCode(...a.slice(i*16,i*16+16)).split('\0')[0]);
};
const names=()=>val().filter((_,i)=>!(i&1));
const n8=()=>e.sim_smk37_state()>>>16;
reset();
assert.deepEqual(val(),['ACTIVE','A01','BANK','B01','BANK','C01','BANK','D01']);
turn(5);assert.deepEqual(names(),['ALGO','FEEDBK','MONO','LEVEL']);
const before=+val()[1];
turn(1);assert.equal(+val()[1],before+1);
turn(5,-1);turn(2);assert.equal(data()[9],33);
turn(7);assert.equal(data()[9],34);
tap(14);assert.equal(page(),10);assert.deepEqual(names(),['REV TM','DLY FB','ALL RET','LEVEL']);
const fx0=val();turn(1,-2);assert.equal(+val()[1],+fx0[1]-2);
turn(5);assert.deepEqual(names(),['REV TIME','DIVISION','FEEDBACK','RETURN']);assert.equal(+val()[1],+fx0[1]-2);
turn(5);assert.deepEqual(names(),['SYNC','DIVISION','BPM','FEEDBACK']);
turn(8,-16);assert.equal(n8(),0);turn(8,16);assert.equal(n8(),129);
tap(14);assert.equal(page(),0);assert.ok(patch());
tap(14);turn(5);tap(12);assert.ok(patch());assert.equal(page(),0);
console.log("PASS PATCH banks, SOUND and voice jog, EFFECTS assigned/shared/delay, master, return by EFFECTS or PATCH");
reset();tap(15);
assert.deepEqual(names(),["LEVEL","LENGTH","VOICE","BPM"]);
assert.equal(val()[5],"A01");turn(3,32);assert.equal(val()[5],"B01");
assert.equal(data()[9],32);turn(3,-1);assert.equal(val()[5],"A32");
bank(()=>tap(7));assert.equal(names()[2],"NOTE");turn(3,-2);hit(1);assert.equal(steps(1),1n);assert.equal(data()[9],31);
bank(()=>tap(7));assert.equal(names()[2],"VOICE");turn(3);assert.equal(data()[9],32);
assert.equal(steps(1),1n);tap(13);assert.equal(page(),15);turn(7);tap(13);
assert.equal(page(),1);assert.equal(data()[9],33);
console.log("PASS SEQ K3 changes FM voice, GRID K3 tunes notes, PARA jog returns to playing track");
reset();tap(17);play(12);const t=steps(1);assert.ok(t);
const seqName=()=>{
  wait(105);
  const a=e.sim_lcd_targets(), n=e.sim_lcd_count();
  const b=Buffer.from(new Uint8Array(e.memory.buffer,a,n*64));
  const str=i=>b.subarray(i,i+16).toString('ascii').split('\0')[0];
  for(let off=0;off<b.length;off+=64)if(str(off+32)==='SEQ PAGE')return str(off+48);
  throw Error('Missing SEQ page '+data()[1]);
};
const pages=['1/3 PLAY','2/3 RHYTHM','3/3 SYNC','A1/4 MIDI TRK','A2/4 MIDI OUT','A3/4 STEP','A4/4 LOCKS'];
for(let i=0;i<pages.length;++i) {
  if(i===3)bank(()=>tap(15));else if(i)turnWhileRecording(5);
  assert.equal(seqName(),pages[i]);
  assert.deepEqual(ons(),[1,1]);
  if (i===5 || i===6) {
    const frozen=val();
    for(let k=1;k<=4;k++)turnWhileRecording(k);
    assert.deepEqual(val(),frozen);
  }
  assert.equal(steps(1),t);
}
turnWhileRecording(5,-9);assert.equal(seqName(),pages[3]);
tap(15);assert.equal(seqName(),pages[0]);assert.deepEqual(ons(),[1,1]);
turnWhileRecording(7);turnWhileRecording(3);
assert.equal(data()[9],1);tap(14);assert.equal(page(),10);
turnWhileRecording(5);tap(14);assert.equal(page(),1);
tap(13);assert.equal(page(),15);turnWhileRecording(7);tap(13);
assert.equal(data()[9],2);assert.equal(page(),1);assert.deepEqual(ons(),[1,1]);
tap(7);assert.equal(names()[2],'DRUM');hit(1);assert.ok(steps(8)>0n);tap(17);
assert.deepEqual(ons(),[1,0]);
console.log("PASS all seven SEQ pages keep REC, step and lock edits protected, K7 guard, voice, FX and drum changes during playback");
