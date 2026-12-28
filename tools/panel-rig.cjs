// SPDX-License-Identifier: MIT
// Only local WASM controls. Key indices follow the physical scanner.
// Pads, knobs and track numbers are 1-based.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const mod = new WebAssembly.Module(fs.readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(mod), []);
function panel(capture=false) {
  const e=new WebAssembly.Instance(mod,{}).exports;
  e._initialize();
  const events=[];
  const stats=i=>e.sim_panel_stat(i);
  const labels=()=>Buffer.from(new Uint8Array(e.memory.buffer,e.sim_panel_text(),stats(2)))
    .toString('ascii').split('\0').slice(0,-1);
  const has=(...words)=>{
    const seen=labels();
    for(const word of words)assert.ok(seen.includes(word),word+' missing in '+seen.join('|'));
  };
  const knobs=()=>{
    const buf=Buffer.from(new Uint8Array(e.memory.buffer,e.sim_knobs(),128));
    return Array.from({length:8},(_,i)=>buf.toString('ascii',16*i,16*i+16).split('\0')[0]);
  };
  const box=(x,y,w,h)=>{
    assert.ok(x>=0 && y>=0 && x+w<=240 && y+h<=240);
    const lcd=new Uint16Array(e.memory.buffer,e.sim_pixels(),57600);
    const rect=[];
    for (let j=y;j<y+h;j++) rect.push(...lcd.subarray(j*240+x,j*240+x+w));
    return rect;
  };
  const data = () => Uint8Array.from(new Uint8Array(e.memory.buffer,e.sim_state(),225));
  const held = () => e.sim_smk37_instruments();
  const keys = () => (held() & 7) + 1;
  const pads = () => (held() >> 3 & 7) + 1;
  const isPad = () => Boolean(held() & (1<<20));
  const stepPads = () => Boolean(e.sim_smk37_state() & 2);
  const patch = () => Boolean(e.sim_live_effects() & 65536);
  const steps = n => Buffer.from(data().slice(20+(n-1)*20,28+(n-1)*20)).readBigUInt64LE();
  const wait=(ms=49)=>{
    for(let i=Math.ceil(44.1*ms/e.sim_block_frames());i>0;i--) {
      e.sim_render();
      if(capture) for(let m;(m=e.sim_midi_output());) {
        const bytes=new Uint8Array(e.memory.buffer,e.sim_file(),m&255);
        if(bytes[0]!==248)events.push([m>>>8,...bytes]);
      }
    }
    assert.equal(stats(0),0,'LCD bounds or capacity error, '+labels().join('|'));
  };
  const dispatch=(kind,id,v,ms)=>{assert.equal(e.sim_smk37(kind,id,v),0);wait(ms)};
  const turn=(i,steps=1)=>dispatch(4,i-1,steps,70);
  const press=i=>dispatch(0,i,1),release=i=>dispatch(0,i,0);
  const tap=(i,n=1)=>{while(n-->0){press(i);release(i)}};
  const hold=(i,ms=670)=>{press(i);wait(ms);release(i)};

  const key=(id,v=88)=>dispatch(1,id,v);
  const pad=(n,v=98)=>dispatch(3,n-1,v);
  const hit=n=>{pad(n);pad(n,0)};
  const play=n=>{key(n);key(n,0)};
  const boot=(mode=3)=>{
    e.sim_boot(mode);
    if(capture)e.sim_midi_capture(1);
    wait(2660);
    events.length=0;
  };
  // Press only the physical-panel equivalents. Read back the track masks
  // and actual transport. No direct edits to the project or sequencer state.
  const track = () => data()[0]+1;
  const page = () => data()[1];
  const cursor = () => data()[2]+1;
  const writing = () => data()[4] === 1;
  const playing = () => data()[14] === 1;
  const length = t => data()[208+t];
  const pending = t => data()[216+t];
  const setup=(id=16,isPad=false,early=false)=>{
    press(10); const trigger=isPad?pad:key;
    trigger(id); if(early)release(10);trigger(id,0);if(!early)release(10);
  };
  const arrive=()=>{
    for(let i=0;e.sim_count_in()&&i<4000;++i) wait(2);
    assert.equal(e.sim_count_in(),0);assert.equal(data()[15],0);
  };
  const guide=()=>stats(7);
  const channel=t=>(e.sim_smk37_session(t-1)>>8)+1;
  const role=t=>e.sim_smk37_session(t-1)&255;
  const status=(running,recording)=>assert.deepEqual([playing(),writing()],[!!running,!!recording]);
  const arrows=(n)=>tap(n<0?2:3,Math.abs(n));
  const user=()=>{tap(10);tap(2);assert.equal(page(),16)};
  const save=()=>{tap(10);tap(3);assert.equal(page(),8)};
  const source=()=>{tap(10);tap(3,2);assert.equal(page(),11)};
  const step=()=>{tap(15);tap(2);assert.equal(stats(3),1)};
  const project=()=>{
    assert.equal(e.sim_export(),0);
    return Buffer.from(new Uint8Array(e.memory.buffer,e.sim_file(),4264));
  };
  boot();
  return {e,events,data,stats,labels,has,knobs,box,wait,boot,dispatch,turn,press,release,
    tap,hold,key,pad,hit,play,setup,arrive,page,track,keys,pads,isPad,stepPads,guide,patch,
    channel,role,steps,status,arrows,user,save,source,step,project,cursor,playing,writing,length,pending};
}
module.exports={panel,assert};
