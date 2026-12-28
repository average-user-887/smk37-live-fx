// SPDX-License-Identifier: MIT
// Pure pixel analysis only. No live camera, device, file picker or browser.
"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const html = fs.readFileSync(path.join(__dirname, "..", "pad-camera.html"), "utf8");
const {observer,gridPoints,comparePasses,locateGreen} = vm.runInNewContext(
  html.split('<script id="analysis">')[1].split('</script>')[0] + "\n({observer,gridPoints,comparePasses,locateGreen})", {},
  {timeout: 1000}
);
test("D1 corner order handles a rotated camera", () => {
  const pts=gridPoints([[850,450],[150,380],[155,280],[855,350]]);
  for (const [k,p] of [[0,[850,450]],[2,[650,430]],[15,[155,280]],[8,[855,350]]])
    assert.deepEqual([...pts[k]],p);
});
const encode = (phase,i) => {
  const colors = [[186,195,191],[190,18,18],[16,190,20],[18,10,193],[196,180,4]];
  return colors[phase] || (i===phase-6 ? [200,195,187] : [0,0,0]);
};
function series(map) {
  const probe=observer();
  for(let t=0;t<27000;t+=67){
    const phase=t<1050?-1:Math.floor((t-1050)/1024);
    const frame=Array.from({length:16},(_,i)=>
      map(phase,i).map((v,c)=>v+20+(i*5+t+7*c)%6));
    const status=probe(t,frame);
    if(status.error)throw Error(status.error);
    if(status.done)return status.done;
  }
  return null;
}
test("D1 recognizes six fields and 16 locations under light noise", () => {
  const result=series(encode);
  assert.equal(result.consistent,16);
  assert.equal(result.quality.length,0);
  assert.equal(result.phases.length,22);
  assert.ok(result.rows.every(row=>row.fields.every(v=>v>160)));
});
test("D1 marks missing LEDs, a neighbor, and an ambiguous pair", () => {
  const result=series((p,i)=>{
    if(i===2||i===10)return [0,0,0];
    if(p===10)return encode(p,i===4?5:i===5?4:i);
    if(p===12&&i===7)return encode(p,6);
    return encode(p,i);
  });
  assert.equal(result.consistent,12);
  for(const p of [2,10]){
    assert.equal(result.rows[p].seen.length,0);
    assert.ok(result.rows[p].fields.every(x=>x<10));
  }
  assert.deepEqual([...result.rows[4].seen],[6]);
  assert.deepEqual([...result.rows[6].seen],[7,8]);
});
test("D1 refuses an interrupted frame stream and ignores a lone glow", () => {
  assert.equal(series((p,i)=>i===1?[145,140,130]:[0,0,0]),null);
  const probe=observer();
  probe(0,Array(16).fill([0,0,0]));
  assert.ok(probe(1000,Array(16).fill([0,0,0])).error);
});
test("D1 rejects a clip that skips white and starts on a colored field", () => {
  for(const p of [1,2,3,4]){
    const probe=observer();
    for(let t=0;t<2700;t+=66){
      const pixels=Array(16).fill(t<800?[24,27,20]:encode(p,0));
      assert.ok(probe(t,pixels).waiting);
    }
  }
});

test("D1 handles absent white on manual start and flags swapped red and blue", () => {
  const sample=observer(true);
  let result;
  for(let t=0;t<24000;t+=65){
    const p=Math.floor(t/1024);
    const k=p===0?5:p===1?3:p===3?1:p;
    const state=sample(t,Array.from({length:16},(_,i)=>encode(k,i)));
    if(state.done){result=state.done;break;}
  }
  assert.equal(result.consistent,16);
  assert.deepEqual([...result.rows[1].colorAlerts],["Red","Blue"]);
  assert.ok(result.quality.some(x=>x.includes("White transition")));
});

test("D1 projects an oblique vertical keyboard through all 16 centers", () => {
  const proj=(u,v)=>[(98+33*u+140*v)/(1+.42*u-.07*v),(52+851*u+33*v)/(1+.42*u-.07*v)];
  const pts=gridPoints([proj(0,0),proj(1,0),proj(1,1),proj(0,1)]);
  assert.equal(pts.length,16);
  pts.forEach(([x,y],i)=>{
    const [u,v]=proj((i%8)/7,i>>3);
    assert.ok(Math.hypot(u-x,v-y)<1e-6);
  });
  assert.equal(gridPoints([[0,1],[2,1],[2,1],[0,2]]).length,0);
});
test("D1 skips an exposure jump and compares two passes with one intermittent pad", () => {
  const sample=observer(false,2);
  let result;
  for(let t=0;t<50000;t+=57){
    const phase=t<3600?-1:Math.floor((t-3600)/1024);
    const frame=Array.from({length:16},(_,i)=>
      phase<0?Array(3).fill(t<1000?14:62):
      (phase===30&&i===2?[0,0,0]:encode(phase%22,i)));
    const state=sample(t,frame);
    if(state.done){result=state.done;break;}
  }
  assert.equal(result.consistent,15);
  assert.deepEqual([...result.unstable],[3]);
  assert.equal(result.passes[0].consistent,16);
  assert.equal(result.passes[1].consistent,15);
});

test("D1 a color warning cannot erase a correct position", () => {
  const clean=series(encode);
  const yellowLooksWhite=series((p,i)=>encode(p===4&&i===5?0:p,i));
  const result=comparePasses([clean,yellowLooksWhite,clean,yellowLooksWhite]);
  assert.equal(result.consistent,16);
  assert.equal(result.matched,64);
  assert.equal(result.responses,320);
  assert.deepEqual([...result.positionChanges],[]);
  assert.deepEqual([...result.hueChanges],[6]);
  assert.equal(result.observations,64);
  const missing=series((p,i)=>p===10&&i===4?[0,0,0]:encode(p,i));
  const failed=comparePasses([clean,missing,clean,yellowLooksWhite]);
  assert.equal(failed.matched,63);
  assert.equal(failed.consistent,15);
  assert.deepEqual([...failed.positionChanges],[5]);
});
test("D1 finds the lit grid through weak green spill and refuses a missing lamp", () => {
  const w=384,h=216,pixels=new Uint8ClampedArray(w*h*4);
  function paint(i,rgb){
    const x=52+(i%8)*38,y=75+(i>>3)*36;
    for(let b=y-11;b<=y+11;++b)for(let a=x-12;a<=x+12;++a)
      pixels.set(rgb,4*(a+b*w));
  }
  for(let x=50;x<320;++x)pixels.set([55,180,118],4*(x+75*w));
  for(let i=0;i<16;++i)paint(i,[128,248,213]);
  const pts=locateGreen(pixels,w,h);
  assert.equal(pts.length,16);
  assert.ok(Math.hypot(pts[10][0]-128,pts[10][1]-111)<1);
  paint(10,[22,21,24]);
  assert.equal(locateGreen(pixels,w,h),null);
});
