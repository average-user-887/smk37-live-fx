// SPDX-License-Identifier: MIT
// A silent test of the actual OPEN simulator module. No system MIDI or audio.
"use strict";
async function exercisePads(bytes, progress=()=>{}) {
  const wasm=new WebAssembly.Module(bytes);
  if(WebAssembly.Module.imports(wasm).length)throw Error("Expected an isolated simulator");
  const e=new WebAssembly.Instance(wasm,{}).exports;
  e._initialize();
  const stats={source:"simulator",physicalInputs:false,padStrikes:0,velocityLevels:[1,16,32,48,64,80,96,112,127],
    physicalPositions:16,bankWindows:0,heldPairs:0,guideHits:0,attacksPerPort:[0,0,0],releasesPerPort:[0,0,0],storageChanges:0};
  function check(ok,why){if(!ok)throw Error(why);}
  const send=(kind,id,value)=>check(e.sim_smk37(kind,id,value)===0,"Rejected control "+[kind,id,value]);
  const frame=()=>Array.from({length:16},(_,i)=>e.sim_live_pad_rgb(i));
  const energy=x=>(x>>16)+((x>>8)&255)+(x&255);
  const same=(a,b)=>a.length===b.length&&a.every((c,i)=>b[i]===c);
  const messages=[];
  function tick(ms){
    const count=Math.ceil(ms*44.1/e.sim_block_frames());
    for(let i=0;i<count;i++){
      e.sim_render();
      let msg;
      while((msg=e.sim_midi_output())){
        const raw=new Uint8Array(e.memory.buffer,e.sim_file(),msg&255);
        if(raw[0]!==248)messages.push([msg>>>8,...raw]);
      }
    }
  }
  function boot(){
    e.sim_boot(3);e.sim_midi_capture(1);tick(2600);
    if(e.sim_live_pad_mode){
      check(e.sim_live_pad_mode()===0&&new Set(frame()).size===2,"Missing split rows at startup");
      button(10,1);button(10,0);send(4,6,3);tick(75);
      button(10,1);button(10,0);tick(2100);
      e.sim_boot(2);e.sim_midi_capture(1);tick(2600);
      check(e.sim_live_pad_mode()===3,"D1 setting did not persist");
    }
    messages.length=0;
  }
  function button(id,v,ms=48){send(0,id,v);tick(ms);}
  function hit(i,v){send(3,i,v);}
  const yieldUI=async name=>{progress(name);await new Promise(r=>setTimeout(r,0));};
  boot();
  const idle=frame(),revision=e.sim_flash_revision();
  const notes=[36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44];
  const expectIsolated=(i,phase)=>{
    const f=frame();
    check(f.every((x,j)=>j===i?energy(x)>energy(idle[i]):x===idle[j]),"Neighbor or missed light at pad "+(i+1)+" during "+phase);
    return energy(f[i]);
  };
  check(new Set(idle).size===8&&same(idle.slice(8),idle.slice(0,8)),"Expected the D1 rainbow at boot");
  for(let i=0;i<16;i++){
    let lastPeak=0;
    for(const velocity of stats.velocityLevels){
      messages.length=0;
      hit(i,velocity);
      const peak=expectIsolated(i,"attack");
      check(peak>=lastPeak,"Velocity inversion at pad "+(i+1));lastPeak=peak;
      tick(80);const dip=expectIsolated(i,"dip");
      tick(48);const glint=expectIsolated(i,"shimmer");
      check(glint>dip&&glint<peak,"Glint timing at pad "+(i+1));
      tick(178);expectIsolated(i,"held");
      hit(i,0);tick(48);expectIsolated(i,"release");tick(245);
      check(same(frame(),idle),"Residual light at pad "+(i+1));
      check(messages.length===6,"Unexpected event count at pad "+(i+1));
      for(let port=0;port<3;port++){
        check(same(messages[port],[port,0x99,notes[i],velocity]),"Wrong virtual attack");
        check(same(messages[3+port],[port,0x89,notes[i],0]),"Wrong virtual release");
        stats.attacksPerPort[port]++;stats.releasesPerPort[port]++;
      }
      stats.padStrikes++;
    }
    await yieldUI("Pad "+(i+1)+" / 16 · velocity and neighbors");
  }
  for(const [a,b] of [[2,10],[2,3],[9,10],[10,11],[1,2],[0,8],[6,7],[14,15]]){
    for(const [i,j] of [[a,b],[b,a]]){
      hit(i,32);hit(j,127);tick(42);
      check(frame().every((x,k)=>(k===i||k===j)?x!==idle[k]:x===idle[k]),"Pair leaked");
      hit(i,0);tick(302);expectIsolated(j,"independent release");hit(j,0);tick(292);
      check(same(frame(),idle),"Pair tail stuck");stats.heldPairs++;
    }
    await yieldUI("Pairs · "+stats.heldPairs+" / 16");
  }
  button(0,1);const tracks=frame();
  check(tracks[0]===0x183030&&tracks[1]===0x041010&&tracks[8]===0x081808,"Wrong track overlay");
  button(0,0);
  const closeHelp=()=>{if(e.sim_panel_stat(7)){button(0,1);button(0,0)}};
  closeHelp();
  for(const ms of [1,8,16,32,60,125,240,500,680]){
    for(const i of [2,10]){
      hit(i,100);tick(12);expectIsolated(i,"pre-bank");
      send(0,0,1);check(same(frame(),tracks),"Delayed KNOB BANK down");
      tick(ms);check(same(frame(),tracks),"Lost KNOB BANK window");
      send(0,0,0);expectIsolated(i,"immediate bank release");
      hit(i,0);tick(320);check(same(frame(),idle),"Late KNOB BANK overlay");
      if(ms>600)check(!e.sim_panel_stat(7),"Hold also opened HELP");
      closeHelp();
      stats.bankWindows++;
    }
    await yieldUI("KNOB BANK · "+ms+" ms");
  }
  messages.length=0;
  button(0,1);button(0,0);
  for(let i=0;i<16;i++){
    hit(i,96);tick(30);hit(i,0);tick(320);
    check((e.sim_live_panel()&3)===1,"Guide closed during pad input");
    check(messages.length===0,"Touching a pad made an edit or sounded in help");
    check(same(frame(),idle),"Stale color during guide");
    messages.length=0;
    stats.guideHits++;
  }
  button(0,1);button(0,0);tick(160);
  check(same(frame(),idle)&&messages.length===0,"Guide navigation emitted MIDI or failed to exit");
  stats.storageChanges=e.sim_flash_revision()-revision;
  check(stats.storageChanges===0,"Unexpected simulated storage mutation");
  return stats;
}
if(typeof module!=="undefined"){
  module.exports=exercisePads;
  if(require.main===module){
    const fs=require("node:fs");
    exercisePads(fs.readFileSync(process.argv[2])).then(s=>console.log(JSON.stringify(s,null,2)))
      .catch(e=>{console.error(e.message);process.exitCode=1;});
  }
}
