// SPDX-License-Identifier: MIT
// Exercise the compiled Pro panel in isolation. No host MIDI or audio sink.
"use strict";
const fs=require("node:fs"), assert=require("node:assert/strict");
require("../pc/bindings.js");
require("../pc/profile-codec.js");
const mod=new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod),[]);
const pitches=[36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44];
let e,events=[];
function tick(n=14) {
  let peak=0;
  while(n--){
    const ptr=e.sim_render();
    for(const x of new Float32Array(e.memory.buffer,ptr,e.sim_block_frames()*2)){
      assert.ok(Number.isFinite(x) && x>=-1 && x<1);
      peak=Math.max(peak,Math.abs(x));
    }
    for(let v;(v=e.sim_midi_output());){
      const m=new Uint8Array(e.memory.buffer,e.sim_file(),v&255);
      if(m[0]!==248) events.push([v>>>8,...m]);
    }
  }
  return peak;
}
function boot(){
  e=new WebAssembly.Instance(mod,{}).exports;
  e._initialize();e.sim_boot(3);e.sim_midi_capture(1);
  tick(460);events=[];
  assert.equal(e.sim_live_panel(),12<<2);
}
const send=(kind,id,v)=>assert.equal(e.sim_smk37(kind,id,v),0);
const b=(id,v)=>{send(0,id,v);tick()};
const tap=id=>{b(id,1);b(id,0)};
const pad=(id,v)=>{send(3,id,v);tick(5)};
const key=(id,v)=>{send(1,id,v);tick(5)};
const read=()=>e.sim_live_panel();
const offset=()=>((read()>>>2)&31)-12;
const guide=()=>(read()&3) | ((read()>>>24)&4);
const octave=()=>(e.sim_smk37_instruments()>>>14)&7;
const patch=()=>!!(e.sim_live_effects() & (1<<16));
const state=()=>new Uint8Array(e.memory.buffer,e.sim_state(),168);
const notes=(p=1)=>events.filter(([port,s])=>port===p&&(s&224)===128).map(m=>m.slice(1));
const clear=()=>{events=[]};
const open=()=>{b(0,1);b(2,1);b(0,0);b(2,0);assert.equal(guide(),1)};
boot();
assert.equal(e.sim_smk37_pad_notes(),65535);
const labels=new Uint8Array(e.memory.buffer,e.sim_smk37_pad_labels(),128);
assert.deepEqual(Array.from({length:5},(_,i)=>Buffer.from(labels.slice((i+11)*8,(i+12)*8)).toString().split("\0")[0]),
                 ["BD2","SD2","LT2","CYM2","CH2"]);
for(let i=11;i<16;++i){
  boot();
  const floor=tick(20);
  send(3,i,96);const peak=tick(45);pad(i,0);
  assert.ok(peak>floor+1e-4,"Missing audio on pad "+(i+1));
  assert.equal((read()>>>7)&31,i+1);
  assert.equal((read()>>>12)&127,pitches[i]);
  assert.equal((read()>>>19)&127,96);
  assert.deepEqual(notes(),[[153,pitches[i],96],[137,pitches[i],0]]);
}
console.log("PASS 16 playable pads, alternate labels, independent audio for each alternate, last-hit data");
boot();
let pairs=0;
for(let i=0;i<16;++i) for(let j=i+1;j<16;++j) for(const swap of [false,true]){
  const off=swap?[j,i]:[i,j];
  clear();pad(i,33);pad(j,105);
  pad(off[0],0);pad(off[1],0);
  for(const port of [0,1,2])
    assert.deepEqual(notes(port),[[153,pitches[i],33],[153,pitches[j],105],[137,pitches[off[0]],0],[137,pitches[off[1]],0]]);
  ++pairs;
}
assert.equal(pairs,240);
clear();pad(0,31);pad(8,100);
send(2,0,50);tick();send(2,8,90);tick();
send(2,0,32);tick();pad(8,0);pad(0,0);
for(const port of [0,1,2]) assert.deepEqual(events.filter(x=>x[0]===port&&x[1]===217).map(x=>x[2]),[50,90,32,0]);
console.log("PASS all 120 drum pairs, two release orders, three outputs, channel pressure returns to zero");
boot();
const oct=octave(), revision=e.sim_flash_revision();
open();tap(3);assert.equal(guide(),2);tap(3);assert.equal(guide(),3);
tap(3);assert.equal(guide(),4);tap(3);assert.equal(guide(),5);tap(3);assert.equal(guide(),1);assert.equal(state()[1],0);
assert.deepEqual(events,[]);
key(12,61);pad(15,107);tap(2);assert.equal(guide(),0);assert.ok(patch());
pad(15,0);key(12,0);
assert.deepEqual(notes(),[[144,60,61],[153,44,107],[137,44,0],[128,60,0]]);
clear();key(12,91);b(0,1);
for(let i=1;i<=15;i++){tap(5);assert.equal(offset(),Math.min(12,i))}
b(0,0);key(12,0);key(12,78);key(12,0);
assert.deepEqual(notes(),[[144,60,91],[128,60,0],[144,72,78],[128,72,0]]);
clear();b(0,1);
for(let i=1;i<=27;i++){tap(4);assert.equal(offset(),Math.max(-12,12-i))}
b(0,0);
for(const id of [0,36]){key(id,76);key(id,0)}
pad(11,99);pad(11,0);
assert.deepEqual(notes(),[[144,36,76],[128,36,0],[144,72,76],[128,72,0],[153,35,99],[137,35,0]]);
clear();tap(12);assert.ok(!patch());key(0,73);key(0,0);tap(12);
assert.ok(patch());assert.equal(offset(),-12);key(0,73);key(0,0);
assert.deepEqual(notes(),[[144,48,73],[128,48,0],[144,36,73],[128,36,0]]);
for(const [a,c] of [[4,5],[5,4]]) {
  b(0,1);b(a,1);b(c,1);b(0,0);b(c,0);b(a,0);
  assert.equal(offset(),0);assert.equal(octave(),oct);
}
tick(470);
assert.equal(e.sim_flash_revision(),revision);
console.log("PASS guide pages, modifier-first release, held notes, transpose limits and bypass, no saves");
open();b(2,1);assert.equal(guide(),0);b(16,1);b(16,0);b(2,0);
tick(42);assert.equal(state()[14],0);assert.equal(state()[12],0);
assert.equal(state()[1],0);
console.log("PASS LEFT + SEQ PLAY while exiting guide stays stopped");
boot();
function usb(arr,port=1){
  clear();new Uint8Array(e.memory.buffer,e.sim_file(),arr.length).set(arr);
  e.sim_midi_from(port,arr.length);tick(16);
  return events.filter(x=>x[1]===240).map(x=>x.slice(1));
}
function retired(mode,token){
  const payload=[76,69,68,52,mode],out=[240,125,70,77,2,62,token&127,token>>7];
  let buf=0,n=0;
  for(const x of payload){buf|=x<<n;n+=8;while(n>=7){out.push(buf&127);buf>>>=7;n-=7}}
  if(n)out.push(buf);
  out.push((-out.slice(1).reduce((a,b)=>a+b,0))&127,247);
  return out;
}
const before=LiveProfileCodec.decode(1,usb(LiveProfileCodec.query(1))[0]);
for(const mode of [0,1,24,28,29,30,127]){
  const token=mode+2;
  const responses=usb(retired(mode,token));
  assert.equal(responses.length,1);
  assert.throws(()=>LiveProfileCodec.decode(token,responses[0]),/rejected/);
  assert.deepEqual(usb(retired(mode,token+300),2),[]);
  assert.equal(guide(),0);
  assert.equal(e.sim_live_pad_mode(),0);
}
assert.deepEqual(LiveProfileCodec.decode(500,usb(LiveProfileCodec.query(500))[0]),before);
console.log("PASS retired LED4 messages refused, BLE silent, guarded mapping protocol unchanged");
