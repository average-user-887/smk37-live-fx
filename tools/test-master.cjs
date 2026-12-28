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
  for (let b=Math.ceil(44.1*ms/e.sim_block_frames()); b > 0; --b) {
    e.sim_render();
    for(let v;(v=e.sim_midi_output());) {
      // Only pre-existing periodic MIDI Clock is allowed in the volume sweep.
      assert.equal(v&255,1);
      assert.equal(new Uint8Array(e.memory.buffer,e.sim_file(),1)[0],0xf8);
    }
  }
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
// Real 240x240 framebuffer, never Web MIDI or an audio sink.
const vol = () => Math.floor(((e.sim_smk37_state()>>>16)*127+511)/1023);
const daw = () => !!(e.sim_live_effects() & (1<<25));
const guide = () => (e.sim_live_panel() & 3) | ((e.sim_live_panel()>>>24)&4);
const px = () => new Uint16Array(e.memory.buffer,e.sim_pixels(),57600);
const area = (x,y,w,h) => {
  const panel = px(), a = [];
  for(let i=0;i<h;i++) a.push(...panel.slice(240*(y+i)+x,240*(y+i)+x+w));
  return a;
};
const digits = () => area(195,167,18,7);
const bar = (n) => {
  assert.equal(vol(),n);
  for (let y=177; y<=179; ++y) {
    const row=area(168,y,64,1);
    for(let i=0;i<64;i++)
      assert.equal(row[i],i*2<n?0x07ff:0x18e3,'Bar at level '+n+' x '+i+' row '+y);
  }
  assert.deepEqual([...new Set(digits())].sort(),[0,0x07ff].sort());
};
const change = n => {press(1);turn(8,n);release(1);wait(90)};
reset();bar(16);
const first = digits(), revision=e.sim_flash_revision();
assert.ok(patch()&&!daw());
const t1 = data()[10], program = data()[9], initial=e.sim_live_effects();
e.sim_midi_capture(1);
for (const mode of [false,true]) {
  const from = vol();
  press(1);
  assert.equal(daw(),mode);turn(8,-127);bar(0);
  assert.notDeepEqual(digits(),first);
  let prev=digits();
  for(let i=1;i<=127;i++) {
    turn(8);bar(i);
    assert.notDeepEqual(digits(),prev);prev=digits();
    assert.ok(patch());assert.equal(daw(),mode);
    assert.equal(data()[10],t1);assert.equal(data()[9],program);
  }
  turn(8,127);bar(127);
  turn(8,from-127);bar(from);release(1);
  assert.deepEqual(digits(),first);
  assert.equal(daw(),mode);
  tap(1);assert.equal(daw(),!mode);
}
assert.equal(e.sim_live_effects(),initial);assert.equal(e.sim_flash_revision(),revision);
assert.equal(e.sim_midi_output(),0);e.sim_midi_capture(0);
console.log("PASS cold boot, master 000..127 in FX and DAW, exact meter pixels, normal tap, no extra MIDI or flash writes");
key(12);key(16);key(19);pad(1);
const notes = area(8,150,224,14), last = area(8,167,145,7);
change(13);bar(29);
assert.deepEqual(area(8,150,224,14),notes);
assert.deepEqual(area(8,167,145,7),last);
assert.equal(data()[10],t1);assert.equal(e.sim_live_effects(),initial);
key(19,0);key(16,0);key(12,0);pad(1,0);
bank(()=>tap(2));
for(let i=1;i<=5;++i){
  assert.equal(guide(),i);
  const old=area(136,42,18,7);
  const body=area(8,64,224,146);
  change(1);
  assert.equal(guide(),i);assert.equal(vol(),29+i);
  assert.notDeepEqual(area(136,42,18,7),old);
  assert.deepEqual(area(8,64,224,146),body);
  tap(3);
}
assert.equal(guide(),1);
turn(5);assert.equal(guide(),2);turn(5,-2);assert.equal(guide(),5);
turn(5);assert.equal(guide(),1);change(-1);tap(2);bar(33);
assert.ok(patch() && !daw());
turn(8,-5);assert.equal(data()[10],t1);bar(28);
turn(8,5);turn(5);turn(4,-5);assert.equal(data()[10],t1-5);bar(33);turn(5,-1);
tap(12);assert.ok(!patch());turn(8,-2);assert.equal(vol(),31);
tap(12);bar(31);tap(15);assert.equal(data()[1],1);turn(8,-3);assert.equal(vol(),28);
tap(12);bar(28);
change(127);bar(127);e.sim_boot(0);wait(2900);assert.equal(vol(),16);
reset();bar(16);
console.log("PASS held chord, last pad, volume on five help pages, bare K8, PATCH return and non-erasing restart");
// Independent instances, identical render schedule and single test key.
// Gain stays entirely inside WASM. Compare after the native smoothing ramp.
function probe(n){
  const u=new WebAssembly.Instance(mod,{}).exports;u._initialize();u.sim_boot(3);
  const input=(k,i,v)=>assert.equal(u.sim_smk37(k,i,v),0);
  const run=b=>{while(b-->0)u.sim_render()};
  run(900);
  input(0,1,1);input(4,7,n-16);input(0,1,0);run(70);
  input(1,12,76);run(3);
  const collect=blocks=>{
    let total=0,max=0;
    while(blocks-->0) {
      const ptr=u.sim_render();
      for(const x of new Float32Array(u.memory.buffer,ptr,u.sim_block_frames()*2)){
        assert.ok(Number.isFinite(x) && Math.abs(x)<1);
        total+=x*x;max=Math.max(max,Math.abs(x));
      }
    }
    return {rms:Math.sqrt(total),max};
  };
  const attack=collect(64);
  input(0,1,1);input(4,7,-127);input(0,1,0);run(24);
  assert.equal(collect(12).max,0);
  input(0,1,1);input(4,7,16);input(0,1,0);run(14);
  assert.ok(collect(12).max>0.00001);
  input(1,12,0);
  return attack;
}
const ref=probe(127),boot=probe(16),muted=probe(0),ratio=boot.rms/ref.rms;
assert.equal(muted.max,0);assert.ok(ref.max>0.001 && ref.max<0.9999);
assert.ok(Math.abs(ratio-16/127)<0.00002,ratio);
console.log('PASS digital ratio '+ratio.toFixed(6)+' ('+(20*Math.log10(ratio)).toFixed(2)+' dB relative to 127), muted silence, restoration on held key');
