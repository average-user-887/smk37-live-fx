// SPDX-License-Identifier: MIT
// Synthetic RGB samples, with no camera, browser, MIDI or network access.
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const html=fs.readFileSync(path.join(__dirname,"..","pad-camera.html"),"utf8");
const [analysis,ui]=html.split('<script id="analysis">')[1].split('</script>');
const {shiftReference,shiftObserver,resultsFor,comparePasses}=vm.runInNewContext(
  analysis+"\n({shiftReference,shiftObserver,resultsFor,comparePasses})",{}, {timeout:1000}
);
const grid=fn=>Array.from({length:16},(_,i)=>fn(i));
const dark=[34,39,41],blue=[44,71,216],green=[57,221,72],white=[194,201,199];
const fields=[white,[214,66,61],green,blue,[193,154,42],dark];
function chase(){
  const pass=resultsFor(Array.from({length:22},(_,k)=>grid(i=>fields[k]||(k-6===i?white:dark))));
  return comparePasses([pass,pass]);
}
const rows=(phase,i)=>(i>>3)===(phase>>1)?blue:dark;
function frame(t,pattern=rows,period=2048){
  const phase=Math.floor(t/period)%4;
  return grid(i=>pattern(phase,i,t).map((v,c)=>v+(t+i*3+c*5)%9-4));
}
function run(offset=0,pattern=rows,period=2048){
  const observer=shiftObserver(shiftReference(chase()));
  for(let t=0;t<=25000;t+=55+t%37){
    const state=observer(t,frame(t+offset,pattern,period));
    if(state.done||state.error)return state;
  }
  assert.fail("Observer did not terminate");
}
test("RC4 locks from either row and infers 14/15 from timing even when both look identical",()=>{
  for(const offset of [0,340,1999,2347,4088,4198,6024,6553,7642]){
    const {done,error}=run(offset);
    assert.ok(done,error);
    assert.equal(done.flagged,false);
    assert.equal(done.windows.length,8);
    assert.equal(done.phaseMs,2048);
    for(const [index,w] of done.windows.entries()){
      assert.equal(w.inferredBlue,14+(index%2));
      assert.ok(w.frames>=6);
      assert.equal(w.rgb.length,16);
      if(index>=2)assert.notEqual(w.row,done.windows[index-2].row);
      if(index%2)assert.equal(w.row,done.windows[index-1].row);
    }
  }
});
test("RC4 detects the modeled green spill into 09 and 08 on odd blue",()=>{
  const wire=[0,8,9,10,11,12,13,14,15,7,6,5,4,3,2,1];
  const {done}=run(974,(phase,i)=>{
    const previous=wire[wire.indexOf(i)-1];
    // In a one-bit delay the preceding pad's low blue bit becomes high green.
    if(phase%2&&previous!==undefined&&(previous>>3)===(phase>>1))return green;
    return rows(phase,i);
  });
  assert.equal(done.flagged,true);
  for(const win of done.windows){
    const expected=win.row==="upper"?9:8;
    assert.deepEqual(win.green.map(p=>p.pad).join(),win.inferredBlue===15?String(expected):"");
    if(win.inferredBlue===15){
      assert.equal(win.green[0].frames,win.frames);
      assert.ok(win.offBlue.length>0);
    }
  }
});
test("RC4 also detects 01 and interior faults including a brief non-green spill",()=>{
  const {done}=run(1960,(phase,i,t)=>{
    if(phase>=2&&i===0)return green;
    if(phase===0&&i===14&&t%8192>=600&&t%8192<880)return white;
    if(phase<2&&i===5)return dark;
    return rows(phase,i);
  });
  assert.equal(done.flagged,true);
  assert.ok(done.windows.some(w=>w.green.some(p=>p.pad===1)));
  assert.ok(done.windows.some(w=>w.offBlue.some(p=>p.pad===6)));
  assert.ok(done.windows.some(w=>w.stray.some(p=>p.pad===15&&p.frames<w.frames)));
  assert.ok(done.windows.every(w=>w.green.every(p=>p.pad!==15)));
});
test("RC4 rejects an incomplete chase, poor reference or clipped color",()=>{
  assert.equal(shiftReference(null),null);
  const a=chase();a.consistent=15;
  assert.equal(shiftReference(a),null);
  for(const [k,pixel] of [[3,dark],[3,[252,252,252]],[2,blue]]){
    const invalid=chase();
    invalid.phases[k].rgb[4]=pixel;
    assert.equal(shiftReference(invalid),null);
  }
});
test("RC4 will not pass dark, frozen, ambiguous, badly timed or interrupted input",()=>{
  for(const pattern of [()=>dark,()=>blue,(_,i)=>rows(0,i),()=>white]){
    assert.match(run(0,pattern).error,/alternating rows/);
  }
  assert.match(run(0,rows,1600).error,/timing/);
  assert.match(run(0,(k,i,t)=>t>5100&&t<5500?white:rows(k,i)).error,/indistinct/);
  const sample=shiftObserver(shiftReference(chase()));
  sample(0,frame(0));
  assert.equal(sample(0,frame(0)).waiting,true);
  assert.match(sample(700,frame(700)).error,/timing/);
});

// Exercise the actual page callbacks in a minimal DOM with 16 synthetic
// samples. An attempt to access a media API fails this test.
function page(){
  let pixels,reads=0,download;
  const ctx={
    fillRect(){},strokeRect(){},fillText(){},
    getImageData(x,y,w){return {data:[...pixels[(x+w/2-20)/20],255]};}
  };
  const make=()=>({
    style:{},disabled:false,value:"1",append(){},replaceChildren(){},
    getContext:()=>ctx,pause(){},load(){},removeAttribute(){},click(){}
  });
  const elements=new Map();
  function byId(id){
    if(!elements.has(id))elements.set(id,make());
    return elements.get(id);
  }
  const world={
    document:{getElementById:byId,createElement:make,addEventListener(){}},
    navigator:{get mediaDevices(){reads++;throw Error("Unexpected camera request");}},
    window:{addEventListener(){}},requestAnimationFrame(){},setTimeout(){},
    Blob,URL:{createObjectURL(blob){download=blob;return "blob:test";}}
  };
  const actions=vm.runInNewContext(analysis+"\n"+ui.split("<script>")[1]+`
    ;({beginShift,stop,reset,sample,feed(report){
      stream={getTracks:()=>[]};
      rememberCenters(Array.from({length:16},(_,i)=>[20+20*i,20]));
      show(report);
      endAuto("D1 complete");
    }})`,world,{timeout:1000});
  return {actions,byId,reads:()=>reads,download:async()=>JSON.parse(await download.text()),
    sample(t){pixels=frame(t);actions.sample(t);}};
}
test("RC4 needs an existing calibrated source, reports once and preserves the D1 download",async()=>{
  const rig=page(),seen=[];
  assert.equal(rig.actions.beginShift(),false);
  assert.equal(rig.byId("shiftStart").disabled,true);
  rig.actions.feed(chase());
  assert.equal(rig.actions.beginShift(result=>seen.push(result)),true);
  assert.equal(rig.actions.beginShift(),false);
  assert.equal(rig.byId("handsFree").disabled,true);
  for(let t=0;t<22000;t+=65)rig.sample(t);
  assert.equal(seen.length,1);
  assert.equal(seen[0].done.flagged,false);
  assert.equal(rig.byId("shiftSave").disabled,false);
  rig.actions.stop();
  assert.equal(rig.actions.beginShift(),false);
  rig.byId("shiftSave").onclick();
  const rows=await rig.download();
  assert.equal(rows.format,"RC4-blue-rows");
  assert.doesNotMatch(JSON.stringify(rows),/deviceId|data:image/);
  rig.byId("save").onclick();
  const d1=await rig.download();
  assert.equal(d1.format,"D1");
  assert.equal(d1.phases.length,22);
  assert.equal(d1.windows,undefined);
  assert.equal(rig.reads(),0);
});
test("RC4 cancellation, grid changes and video loss finish a running callback once",()=>{
  for(const action of ["cancel","reset","stop","gap"]){
    const rig=page(),seen=[];
    rig.actions.feed(chase());
    assert.equal(rig.actions.beginShift(result=>seen.push(result)),true);
    rig.sample(0);
    if(action==="cancel")rig.byId("cancel").onclick();
    else if(action==="gap")rig.sample(420);
    else rig.actions[action]();
    rig.actions.stop();
    assert.equal(seen.length,1);
    assert.ok(seen[0].error);
    assert.equal(rig.byId("shiftSave").disabled,true);
    assert.equal(rig.reads(),0);
  }
});
